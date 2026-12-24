import { ChatMessage } from '../lib/chatTypes';

const MAX_MESSAGES = 10;
// Only for the user. The answers of the model can be longer, and rejecting them would make every
// following message invalid too.
const MAX_USER_TEXT_LENGTH = 1000;

const isMessage = (m: any): m is ChatMessage =>
  (m?.role === 'user' || m?.role === 'assistant') &&
  typeof m.text === 'string' &&
  m.text.trim() !== '' &&
  (m.role === 'assistant' || m.text.length <= MAX_USER_TEXT_LENGTH) &&
  (m.options === undefined ||
    (Array.isArray(m.options) && m.options.every((o: unknown) => typeof o === 'string')));

// Returns null when the messages are invalid.
const parseMessages = (messages: unknown): ChatMessage[] | null => {
  if (!Array.isArray(messages) || !messages.every(isMessage)) {
    return null;
  }
  const lastMessages = messages.slice(-MAX_MESSAGES);
  // The conversation has to start and end with the user.
  const firstUserIndex = lastMessages.findIndex((m) => m.role === 'user');
  if (firstUserIndex === -1 || lastMessages[lastMessages.length - 1].role !== 'user') {
    return null;
  }
  return lastMessages.slice(firstUserIndex);
};

export default parseMessages;
