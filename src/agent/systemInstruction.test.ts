/**
 * @jest-environment node
 */
import fs from 'fs';
import os from 'os';
import path from 'path';

import { describePromptSource, getPrompt } from './prompt';
import getSystemInstruction from './systemInstruction';

const DEFAULT_PROMPT = 'Your name is Zipi, you are the friendly assistant';

const home = { rooms: [], devices: [] };
let dir: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-prompt-'));
  process.env.CONFIG_PATH = dir;
});

afterEach(() => fs.rmSync(dir, { recursive: true }));

describe('describePromptSource', () => {
  it('tells which prompt is used', () => {
    const file = path.join(dir, 'agentPrompt.md');
    expect(describePromptSource()).toContain(
      `default prompt, there is no custom one (or it's empty): ${file}`,
    );

    fs.writeFileSync(file, 'Te egy okosotthon vagy.');
    expect(describePromptSource()).toBe(`using the custom prompt: ${file}`);
  });
});

describe('getPrompt', () => {
  it('has a default greeting', () => {
    expect(getPrompt().greeting).toMatch(/^Hi! I'm Zipi/);
  });

  it('separates the greeting from the custom prompt', () => {
    fs.writeFileSync(
      path.join(dir, 'agentPrompt.md'),
      '---\ngreeting: Szia: Zipi vagyok!\n---\n\nTe egy okosotthon vagy.\n',
    );

    expect(getPrompt()).toEqual({
      text: 'Te egy okosotthon vagy.',
      greeting: 'Szia: Zipi vagyok!',
      isCustom: true,
    });
    expect(getSystemInstruction(home)).not.toContain('Szia');
  });

  it("doesn't use the default greeting with a custom prompt", () => {
    fs.writeFileSync(path.join(dir, 'agentPrompt.md'), 'Te egy okosotthon vagy.');

    expect(getPrompt().greeting).toBeNull();
  });
});

describe('getSystemInstruction', () => {
  it('uses the default prompt', () => {
    const instruction = getSystemInstruction(home);

    expect(instruction).toMatch(/^# Devices[^]*# Rules/);
    expect(instruction).toContain(DEFAULT_PROMPT);
    expect(instruction).not.toContain('greeting');
    expect(instruction).not.toContain('more important than anything above');
  });

  it('replaces the default prompt with a custom one, which can override the rules', () => {
    fs.writeFileSync(path.join(dir, 'agentPrompt.md'), 'Te egy okosotthon vagy.\n');

    const instruction = getSystemInstruction(home);

    expect(instruction).not.toContain(DEFAULT_PROMPT);
    expect(instruction).toMatch(
      /^# Devices[^]*# Rules[^]*more important than anything above[^]*\n\nTe egy okosotthon vagy\.$/,
    );
  });

  it('uses the default prompt when the custom one is empty', () => {
    fs.writeFileSync(path.join(dir, 'agentPrompt.md'), '\n');

    expect(getSystemInstruction(home)).toContain(DEFAULT_PROMPT);
  });
});
