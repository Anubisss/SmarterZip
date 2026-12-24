import type { Interactions } from '@google/genai';

import { ChatMessage, DeviceChange } from '../lib/chatTypes';
import { State } from '../lib/types';
import { Device, getHome, getStates, Home } from './apiClient';
import generate from './gemini';
import getSystemInstruction from './systemInstruction';
import { controlDevices, getQuestion, Question, TOOLS } from './tools';

const MAX_MODEL_CALLS = 5;
// The chat waits 90 seconds for the answer (and Gemini calls are retried by the SDK). After that the
// user can send the message again, so a late answer must not control the devices anymore.
const CONTROL_DEADLINE = 60 * 1000;

const describeState = ({ type }: Device, value: string | undefined): string => {
  if (!value) {
    return 'unknown';
  }
  if (type === 'lampSwitch') {
    return value.toLowerCase() === 'true' ? 'on' : 'off';
  }
  return `${100 - +value}% closed`;
};

// The names are repeated here, because the model often doesn't look them up by the ids.
export const describeStates = ({ rooms, devices }: Home, states: State[]): string =>
  devices
    .map((device) => {
      const room = rooms.find((r) => r.id === device.roomId);
      const value = states.find((s) => s.uuid === device.stateUuid)?.value.value;
      return `${device.id} (${room?.name}, ${device.name}): ${describeState(device, value)}`;
    })
    .join('\n');

const toStep = ({ role, text, options }: ChatMessage): Interactions.Step => ({
  type: role === 'user' ? 'user_input' : 'model_output',
  content: [{ type: 'text', text: options ? `${text}\nOptions: ${options.join(', ')}` : text }],
});

// Answers the last message of the user. It doesn't know where the messages come from, so it can be
// used later for voice control too.
const answer = async (
  messages: ChatMessage[],
  onChange: (change: DeviceChange) => void,
): Promise<ChatMessage> => {
  const startedAt = Date.now();
  const [home, states] = await Promise.all([getHome(), getStates()]);
  const { rooms } = home;
  const devices = home.devices.filter((d) => rooms.some((r) => r.id === d.roomId));

  const lastMessage = messages[messages.length - 1];
  const steps: Interactions.Step[] = [
    ...messages.slice(0, -1).map(toStep),
    toStep({
      role: 'user',
      text: `<current_states>\n${describeStates({ rooms, devices }, states)}\n</current_states>\n${lastMessage.text}`,
    }),
  ];
  const systemInstruction = getSystemInstruction({ rooms, devices });

  const execute = async (call: { name: string; arguments: Record<string, unknown> }) => {
    switch (call.name) {
      case 'control_devices':
        return controlDevices(call.arguments, devices, onChange);
      case 'ask_user':
        return getQuestion(call.arguments, devices, states);
      default:
        return { error: 'unknown tool' };
    }
  };

  for (let i = 0; i < MAX_MODEL_CALLS; i++) {
    const interaction = await generate(systemInstruction, steps, TOOLS);
    const newSteps = interaction.steps ?? [];
    const calls = newSteps.filter((s) => s.type === 'function_call');
    if (calls.length === 0) {
      const text = interaction.output_text?.trim();
      if (!text) {
        throw new Error(`empty answer, status: ${interaction.status}`);
      }
      return { role: 'assistant', text };
    }

    if (Date.now() - startedAt > CONTROL_DEADLINE) {
      throw new Error('the model answered too late');
    }

    steps.push(...newSteps);
    let message: ChatMessage | null = null;
    for (const call of calls) {
      const result = await execute(call);
      if (call.name === 'ask_user' && !('error' in result)) {
        message = { role: 'assistant', ...(result as Question) };
      }
      steps.push({
        type: 'function_result',
        name: call.name,
        call_id: call.id,
        result: [{ type: 'text', text: JSON.stringify(result) }],
      });
    }
    if (message) {
      return message;
    }
  }

  throw new Error(`no answer after ${MAX_MODEL_CALLS} model calls`);
};

export default answer;
