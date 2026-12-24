import { Home } from './apiClient';
import { getPrompt, readBuiltInPrompt } from './prompt';

const DEVICE_TYPES = { lampSwitch: 'lamp', shutterSwitch: 'shutter' };

const CUSTOM_PROMPT_HEADER = `# Instructions of the home owner

These are more important than anything above. When they contradict a rule, follow these.`;

const describeHome = ({ rooms, devices }: Home): string =>
  rooms
    .map((room) => ({ room, devices: devices.filter((d) => d.roomId === room.id) }))
    .filter((r) => r.devices.length > 0)
    .map(({ room, devices: roomDevices }) =>
      [
        `Room "${room.name}":`,
        ...roomDevices.map((d) => `- id ${d.id}: ${DEVICE_TYPES[d.type]} "${d.name}"`),
      ].join('\n'),
    )
    .join('\n');

// It must not contain anything that changes between the requests (e.g. states or the time),
// because Gemini can cache only an unchanged beginning of the requests.
const getSystemInstruction = (home: Home): string => {
  const { text, isCustom } = getPrompt();
  // These belong to the tools, so they are always needed.
  const rules = readBuiltInPrompt('rules.md');
  const devices = `# Devices\n\n${describeHome(home)}`;
  const prompt = isCustom ? `${CUSTOM_PROMPT_HEADER}\n\n${text}` : text;

  // The order matters, because the model follows the end better. With the devices at the end it often
  // answered in the language of their names, and between the rules and the prompt they made it forget
  // to ask for the room. A custom prompt has to be the last one to be able to override the rules.
  return [devices, rules, prompt].join('\n\n');
};

export default getSystemInstruction;
