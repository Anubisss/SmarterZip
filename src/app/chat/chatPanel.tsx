'use client';

import React, { FC, FormEvent, useEffect, useRef, useState } from 'react';
import { LuSendHorizontal, LuTrash2, LuX } from 'react-icons/lu';

import useChat, { getRemainingContextTime } from './useChat';

const MAX_TEXT_LENGTH = 1000;
const BUBBLE_CLASS =
  'inline-block max-w-[85%] whitespace-pre-wrap break-words rounded-lg px-3 py-2 text-left';

interface Props {
  url: string;
  isOpen: boolean;
  onClose: () => void;
}

const ChatPanel: FC<Props> = ({ url, isOpen, onClose }) => {
  const { greeting, messages, isConnected, isWaiting, error, send, clear } = useChat(url);
  const [text, setText] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLDivElement>(null);

  const canSend = isConnected && !isWaiting;

  // The options of an old question can't be chosen, because the question isn't sent anymore.
  const [, setExpiredMessage] = useState<number | null>(null);
  const lastMessage = messages[messages.length - 1];
  useEffect(() => {
    if (!lastMessage?.options) return;
    const { timestamp } = lastMessage;
    const timer = setTimeout(
      () => setExpiredMessage(timestamp),
      Math.max(getRemainingContextTime(lastMessage), 0),
    );
    return () => clearTimeout(timer);
  }, [lastMessage]);

  useEffect(() => {
    if (isOpen) {
      endRef.current?.scrollIntoView({ block: 'nearest' });
    }
  }, [isOpen, greeting, messages, isWaiting, error]);

  useEffect(() => {
    if (isOpen && !isWaiting) {
      inputRef.current?.focus();
    }
  }, [isOpen, isWaiting]);

  const sendText = async (textToSend: string) => {
    const isAnswered = await send(textToSend);
    if (!isAnswered) {
      // So it can be sent again.
      setText((current) => current || textToSend);
    }
  };

  const handleSubmit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmedText = text.trim();
    if (!canSend || !trimmedText) return;
    setText('');
    sendText(trimmedText);
  };

  return (
    <div
      role="dialog"
      aria-label="Zipi"
      className={`fixed inset-x-2 bottom-2 z-10 h-[75dvh] flex-col rounded-lg border border-gray-400 bg-white shadow-lg sm:inset-x-auto sm:bottom-4 sm:right-4 sm:h-[32rem] sm:max-h-[90dvh] sm:w-96 dark:border-gray-600 dark:bg-gray-800 dark:text-gray-300 ${isOpen ? 'flex' : 'hidden'}`}
    >
      <div className="flex items-center border-b border-gray-300 px-4 py-3 dark:border-gray-600">
        <h2 className="flex-1 font-semibold">Zipi</h2>
        <button
          type="button"
          onClick={clear}
          disabled={isWaiting || messages.length === 0}
          className="p-1 text-xl text-gray-500 hover:text-gray-400 disabled:opacity-40"
          aria-label="Clear messages"
          title="Clear messages"
        >
          <LuTrash2 />
        </button>
        <button
          type="button"
          onClick={onClose}
          className="ml-2 p-1 text-xl text-gray-500 hover:text-gray-400"
          aria-label="Close assistant"
        >
          <LuX />
        </button>
      </div>

      <div className="flex-1 space-y-3 overflow-y-auto p-4" aria-live="polite">
        {greeting && (
          <div className={`${BUBBLE_CLASS} bg-gray-200 dark:bg-gray-700`}>{greeting}</div>
        )}
        {messages.map((message, index) => (
          <div key={index} className={message.role === 'user' ? 'text-right' : ''}>
            <div
              className={`${BUBBLE_CLASS} ${
                message.role === 'user'
                  ? 'bg-blue-500 text-white dark:bg-blue-800 dark:text-gray-200'
                  : 'bg-gray-200 dark:bg-gray-700'
              }`}
            >
              {message.text}
            </div>
            {message.options && index === messages.length - 1 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {message.options.map((option) => (
                  <button
                    key={option}
                    type="button"
                    disabled={!canSend || !(getRemainingContextTime(message) > 0)}
                    onClick={() => sendText(option)}
                    className="rounded-lg border border-blue-500 px-3 py-1 hover:bg-blue-500 hover:text-white disabled:opacity-40 dark:border-blue-700 dark:hover:bg-blue-800"
                  >
                    {option}
                  </button>
                ))}
              </div>
            )}
          </div>
        ))}
        {isWaiting && (
          <div
            className="h-6 w-6 animate-spin rounded-full border-t-2 border-blue-500"
            data-testid="chat-spinner"
          ></div>
        )}
        {error && <p className="text-sm text-red-500">{error}</p>}
        {!isConnected && <p className="text-sm text-red-500">Connecting to Zipi...</p>}
        <div ref={endRef}></div>
      </div>

      <form
        onSubmit={handleSubmit}
        className="flex items-center border-t border-gray-300 p-3 dark:border-gray-600"
      >
        <input
          ref={inputRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={MAX_TEXT_LENGTH}
          placeholder="Message"
          aria-label="Message"
          className="min-w-0 flex-1 rounded border border-gray-300 p-2 dark:border-gray-600 dark:bg-gray-900"
        />
        <button
          type="submit"
          disabled={!canSend || !text.trim()}
          className="ml-2 p-2 text-2xl text-blue-500 disabled:opacity-40"
          aria-label="Send"
        >
          <LuSendHorizontal />
        </button>
      </form>
    </div>
  );
};

export default ChatPanel;
