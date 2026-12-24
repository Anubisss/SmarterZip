import { Server } from 'socket.io';

import { ChatResponse, ClientToServerEvents, ServerToClientEvents } from '../lib/chatTypes';
import getAgentPort from '../lib/getAgentPort';
import answer from './answer';
import isAllowedOrigin from './isAllowedOrigin';
import parseMessages from './parseMessages';
import { describePromptSource, getPrompt } from './prompt';

const IDLE_INTERVAL = 60 * 60 * 1000;

const getErrorMessage = (ex: unknown): string =>
  (ex as { status?: number }).status === 429
    ? 'The Gemini rate limit is reached. Try again later.'
    : "The assistant can't answer now. Try again.";

const start = () => {
  if (!process.env.GEMINI_API_KEY?.trim()) {
    // eslint-disable-next-line no-console
    console.log("[start] GEMINI_API_KEY isn't configured, the agent does nothing");
    // The process has to keep running, otherwise Docker would restart it again and again.
    setInterval(() => {}, IDLE_INTERVAL);
    return;
  }
  if (!process.env.API_URL) {
    // eslint-disable-next-line no-console
    console.error('missing configuration: API_URL');
    process.exit(1);
  }

  const io = new Server<ClientToServerEvents, ServerToClientEvents>({
    // CORS doesn't apply to websockets, the origin is checked by allowRequest.
    transports: ['websocket'],
    maxHttpBufferSize: 100 * 1000,
    allowRequest: (req, callback) => {
      const { origin, host } = req.headers;
      const isAllowed = isAllowedOrigin(origin, host);
      if (!isAllowed) {
        // eslint-disable-next-line no-console
        console.error(`(ERROR)[connection] not allowed, origin: ${origin}, host: ${host}`);
      }
      callback(null, isAllowed);
    },
  });

  io.on('connection', (socket) => {
    const { greeting } = getPrompt();
    if (greeting) {
      socket.emit('greeting', greeting);
    }

    socket.on('chat', async (rawMessages, callback) => {
      if (typeof callback !== 'function') {
        return;
      }
      const messages = parseMessages(rawMessages);
      if (!messages) {
        callback({ error: 'Invalid message.' });
        return;
      }

      let isChanged = false;
      let response: ChatResponse;
      try {
        const message = await answer(messages, (change) => {
          isChanged = true;
          socket.emit('deviceChanged', change);
        });
        response = { message };
      } catch (ex) {
        // eslint-disable-next-line no-console
        console.error(`(ERROR)[chat] ${(ex as Error).message}`);
        response = {
          error: isChanged
            ? "Some devices were changed, but the assistant couldn't finish the answer."
            : getErrorMessage(ex),
        };
      }
      callback(response);
    });
  });

  const port = getAgentPort();
  io.listen(port);
  // eslint-disable-next-line no-console
  console.log(`[start] agent is listening on port ${port}`);
  // eslint-disable-next-line no-console
  console.log(`[start] ${describePromptSource()}`);
};

start();
