import type { Interactions } from '@google/genai';

import { DeviceChange } from '../lib/chatTypes';
import { State } from '../lib/types';
import { changeState, Device, stopShutter } from './apiClient';

export interface Question {
  text: string;
  options: string[];
}

const PARALLEL_CHANGES = 5;

const ACTIONS = [
  'lamp_turn_on',
  'lamp_turn_off',
  'shutter_open',
  'shutter_close',
  'shutter_set_closed_percent',
  'shutter_stop',
] as const;
type Action = (typeof ACTIONS)[number];

export const TOOLS: Interactions.Tool[] = [
  {
    type: 'function',
    name: 'control_devices',
    description: 'Does the same action on one or more devices. Returns the result for each device.',
    parameters: {
      type: 'object',
      properties: {
        device_ids: { type: 'array', items: { type: 'integer' }, description: 'Device ids' },
        action: {
          type: 'string',
          enum: ACTIONS,
          description: 'lamp_* actions are only for lamps, shutter_* actions are only for shutters',
        },
        closed_percent: {
          type: 'integer',
          minimum: 0,
          maximum: 100,
          description: 'Only for shutter_set_closed_percent: 0 is fully open, 100 is fully closed',
        },
      },
      required: ['device_ids', 'action'],
    },
  },
  {
    type: 'function',
    name: 'ask_user',
    description: 'Asks the user to choose when the request is ambiguous. The user sees buttons.',
    parameters: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ACTIONS,
          description: 'The action the user wants, leave it out when you ask what to do',
        },
        device_ids: {
          type: 'array',
          items: { type: 'integer' },
          description: 'Ids of all devices the user can mean',
        },
        question: { type: 'string' },
        options: {
          type: 'array',
          items: { type: 'string' },
          description: 'Short labels, e.g. device names',
        },
      },
      required: ['device_ids', 'question', 'options'],
    },
  },
];

// Zipato stores the open percent of the shutters, but everywhere else the closed percent is used.
const getNewValue = (device: Device, action: Action, closedPercent: unknown): string => {
  if (device.type === 'lampSwitch') {
    if (action === 'lamp_turn_on') return 'true';
    if (action === 'lamp_turn_off') return 'false';
    throw new Error(`a lamp can't do this: ${action}`);
  }
  if (action === 'shutter_open') return '100';
  if (action === 'shutter_close') return '0';
  if (action === 'shutter_set_closed_percent') {
    // The model sometimes sends the numbers as strings.
    const percent = typeof closedPercent === 'string' ? parseFloat(closedPercent) : closedPercent;
    if (typeof percent !== 'number' || !Number.isInteger(percent) || percent < 0 || percent > 100) {
      throw new Error('closed_percent must be an integer between 0 and 100');
    }
    return (100 - percent).toString();
  }
  throw new Error(`a shutter can't do this: ${action}`);
};

const controlDevice = async (
  device: Device,
  action: Action,
  closedPercent: unknown,
): Promise<string> => {
  if (device.type === 'shutterSwitch' && action === 'shutter_stop') {
    return stopShutter(device.stateUuid);
  }
  const value = getNewValue(device, action, closedPercent);
  await changeState(device.stateUuid, value);
  return value;
};

export const controlDevices = async (
  args: Record<string, unknown>,
  devices: Device[],
  onChange: (change: DeviceChange) => void,
): Promise<Record<string, string>> => {
  const ids = Array.isArray(args.device_ids) ? [...new Set(args.device_ids.map(Number))] : [];
  if (ids.length === 0) {
    return { error: 'device_ids is empty' };
  }

  const results: Record<string, string> = {};
  const execute = async (id: number) => {
    const device = devices.find((d) => d.id === id);
    if (!device) {
      results[id] = 'error: unknown device id';
      return;
    }
    try {
      const value = await controlDevice(device, args.action as Action, args.closed_percent);
      results[id] = 'ok';
      onChange({ type: device.type, stateUuid: device.stateUuid, value });
    } catch (ex) {
      results[id] = `error: ${(ex as Error).message}`;
    }
  };
  for (let i = 0; i < ids.length; i += PARALLEL_CHANGES) {
    await Promise.all(ids.slice(i, i + PARALLEL_CHANGES).map(execute));
  }

  // eslint-disable-next-line no-console
  console.log(
    `[agent] control_devices: ${JSON.stringify(args)}, results: ${JSON.stringify(results)}`,
  );
  return results;
};

const isAlreadyDone = (device: Device, action: unknown, states: State[]): boolean => {
  const value = states.find((s) => s.uuid === device.stateUuid)?.value.value?.toLowerCase();
  switch (action) {
    case 'lamp_turn_on':
      return value === 'true';
    case 'lamp_turn_off':
      return value === 'false';
    case 'shutter_open':
      return value === '100';
    case 'shutter_close':
      return value === '0';
    default:
      return false;
  }
};

// The model often asks even if there is only one sensible choice (e.g. only one of the lamps is on
// when the user wants to turn it off), so it has to be checked here.
const getNeedlessQuestionError = (
  args: Record<string, unknown>,
  devices: Device[],
  states: State[],
): string | null => {
  const ids = Array.isArray(args.device_ids) ? args.device_ids.map(Number) : [];
  const possibleDevices = devices.filter((d) => ids.includes(d.id));
  // With one device the question can't be about which one, but e.g. how far to close the shutter.
  if (possibleDevices.length < 2) {
    return null;
  }
  const remainingDevices = possibleDevices.filter((d) => !isAlreadyDone(d, args.action, states));
  if (remainingDevices.length === 0) {
    return "Don't ask, all of these devices are already in the requested state. Tell this to the user.";
  }
  if (remainingDevices.length === 1) {
    return `Don't ask, only the device ${remainingDevices[0].id} isn't in the requested state yet. Do the action on it now with control_devices.`;
  }
  return null;
};

export const getQuestion = (
  args: Record<string, unknown>,
  devices: Device[],
  states: State[],
): Question | { error: string } => {
  const options = (Array.isArray(args.options) ? args.options : []).filter(
    (o): o is string => typeof o === 'string' && o.trim() !== '',
  );
  if (typeof args.question !== 'string' || args.question.trim() === '' || options.length === 0) {
    return { error: 'question and options are required' };
  }
  const error = getNeedlessQuestionError(args, devices, states);
  return error ? { error } : { text: args.question, options: [...new Set(options)] };
};
