import { GoogleGenAI, Interactions } from '@google/genai';

import saveLastRequest from './saveLastRequest';

const DEFAULT_MODEL = 'gemini-3.5-flash-lite';
const TIMEOUT = 30 * 1000;
// By default the SDK retries 4 times. That's longer than the chat waits for the answer, and when the
// rate limit is reached it only delays the error and uses up even more requests.
const RETRY_OPTIONS = {
  retries: {
    strategy: 'attempt-count-backoff' as const,
    maxRetries: 1,
    backoff: { initialInterval: 1000, maxInterval: 5000 },
    retryConnectionErrors: true,
  },
  retry_codes: ['408', '5XX'],
};

let client: GoogleGenAI | null = null;

const generate = async (
  systemInstruction: string,
  steps: Interactions.Step[],
  tools: Interactions.Tool[],
): Promise<Interactions.Interaction> => {
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

  const request: Interactions.InteractionCreateParamsNonStreaming = {
    model: process.env.GEMINI_MODEL || DEFAULT_MODEL,
    // Google doesn't have to keep the conversations, the browser sends the needed messages.
    store: false,
    // Without thinking it often overlooks some of the rules, e.g. answers in a wrong language.
    generation_config: { thinking_level: 'low' },
    system_instruction: systemInstruction,
    tools,
    input: steps,
  };
  saveLastRequest(request);
  const interaction = await client.interactions.create(request, {
    timeout_ms: TIMEOUT,
    ...RETRY_OPTIONS,
  });

  const { usage } = interaction;
  // eslint-disable-next-line no-console
  console.log(
    `[gemini] input tokens: ${usage?.total_input_tokens} (cached: ${usage?.total_cached_tokens ?? 0}), output tokens: ${usage?.total_output_tokens}, thinking tokens: ${usage?.total_thought_tokens ?? 0}`,
  );
  return interaction;
};

export default generate;
