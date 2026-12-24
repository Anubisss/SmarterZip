interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  // Possible answers the user can choose from.
  options?: string[];
}

type ChatResponse = { message: ChatMessage } | { error: string };

interface DeviceChange {
  type: 'lampSwitch' | 'shutterSwitch';
  stateUuid: string;
  value: string;
}

interface ServerToClientEvents {
  greeting: (text: string) => void;
  deviceChanged: (change: DeviceChange) => void;
}

interface ClientToServerEvents {
  chat: (messages: ChatMessage[], callback: (response: ChatResponse) => void) => void;
}

export type { ChatMessage, ChatResponse, ClientToServerEvents, DeviceChange, ServerToClientEvents };
