'use client';

import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';

import {
  ChatMessage,
  ChatResponse,
  ClientToServerEvents,
  ServerToClientEvents,
} from '@/lib/chatTypes';
import useDeviceChanges from './useDeviceChanges';

const STORAGE_KEY = 'chatMessages';
const MAX_STORED_MESSAGES = 30;
// Odd, so the first one is always from the user (the last one is the new message).
const MAX_SENT_MESSAGES = 7;
// Older messages are only shown, they would confuse the model (e.g. a question from yesterday).
const MAX_CONTEXT_AGE = 60 * 60 * 1000;
const RESPONSE_TIMEOUT = 90 * 1000;

export interface StoredMessage extends ChatMessage {
  timestamp: number;
}

export const getRemainingContextTime = ({ timestamp }: StoredMessage): number =>
  timestamp + MAX_CONTEXT_AGE - Date.now();

const getMessagesToSend = (messages: StoredMessage[]): ChatMessage[] =>
  messages
    .filter((m) => getRemainingContextTime(m) > 0)
    .slice(-MAX_SENT_MESSAGES)
    .map(({ role, text, options }) => ({ role, text, options }));

const loadMessages = (): StoredMessage[] => {
  try {
    const messages = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
    if (!Array.isArray(messages)) {
      return [];
    }
    // The page was closed before the answer. Like a failed message it can't stay in the history,
    // otherwise the assistant could execute it together with the next one.
    return messages[messages.length - 1]?.role === 'user' ? messages.slice(0, -1) : messages;
  } catch {
    return [];
  }
};

const useChat = (url: string) => {
  const [messages, setMessages] = useState<StoredMessage[]>(loadMessages);
  // Only shown, it's never stored or sent to the model.
  const [greeting, setGreeting] = useState<string | null>(null);
  const [isConnected, setIsConnected] = useState(false);
  const [isWaiting, setIsWaiting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const socketRef = useRef<Socket<ServerToClientEvents, ClientToServerEvents> | null>(null);
  const handleDeviceChange = useDeviceChanges();

  useEffect(() => {
    const socket: Socket<ServerToClientEvents, ClientToServerEvents> = io(url, {
      transports: ['websocket'],
    });
    socket.on('connect', () => setIsConnected(true));
    socket.on('disconnect', () => setIsConnected(false));
    socket.on('greeting', setGreeting);
    socket.on('deviceChanged', handleDeviceChange);
    socketRef.current = socket;
    return () => {
      socket.disconnect();
    };
  }, [url, handleDeviceChange]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(messages));
  }, [messages]);

  // Returns false when the message wasn't answered.
  const send = async (text: string): Promise<boolean> => {
    const socket = socketRef.current;
    // Without a connection it would be sent (and executed) unexpectedly later.
    if (!socket?.connected || isWaiting) {
      return false;
    }

    const newMessages = [...messages, { role: 'user' as const, text, timestamp: Date.now() }].slice(
      -MAX_STORED_MESSAGES,
    );
    setMessages(newMessages);
    setError(null);
    setIsWaiting(true);

    let response: ChatResponse;
    try {
      response = await socket
        .timeout(RESPONSE_TIMEOUT)
        .emitWithAck('chat', getMessagesToSend(newMessages));
    } catch {
      response = { error: "The assistant didn't answer." };
    }

    setIsWaiting(false);
    if ('error' in response) {
      // Otherwise the assistant could execute the failed request together with the next one.
      setMessages(messages);
      setError(response.error);
      return false;
    }
    setMessages(
      [...newMessages, { ...response.message, timestamp: Date.now() }].slice(-MAX_STORED_MESSAGES),
    );
    return true;
  };

  const clear = () => {
    setMessages([]);
    setError(null);
  };

  return { greeting, messages, isConnected, isWaiting, error, send, clear };
};

export default useChat;
