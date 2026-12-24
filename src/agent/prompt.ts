import fs from 'fs';
import path from 'path';

interface Prompt {
  text: string;
  // Shown in the chat when it's opened, it isn't sent to the model.
  greeting: string | null;
}

// The build copies this directory next to the compiled files.
const PROMPTS_DIR = path.join(__dirname, 'prompts');

const getCustomPromptFile = () =>
  path.join(process.env.CONFIG_PATH || path.join(process.cwd(), 'config'), 'agentPrompt.md');

export const readBuiltInPrompt = (filename: string): string =>
  fs.readFileSync(path.join(PROMPTS_DIR, filename), 'utf-8').trim();

const readCustomPrompt = (): string => {
  try {
    return fs.readFileSync(getCustomPromptFile(), 'utf-8').trim();
  } catch (ex) {
    if ((ex as NodeJS.ErrnoException).code === 'ENOENT') {
      return '';
    }
    throw ex;
  }
};

// The greeting is at the beginning of the file: ---\ngreeting: Hi!\n---
const parsePrompt = (content: string): Prompt => {
  const header = content.match(/^---\r?\n([^]*?)\r?\n---(?:\r?\n|$)/);
  if (!header) {
    return { text: content, greeting: null };
  }
  return {
    text: content.slice(header[0].length).trim(),
    greeting: header[1].match(/^greeting:(.*)$/m)?.[1].trim() || null,
  };
};

export const getPrompt = (): Prompt & { isCustom: boolean } => {
  const customPrompt = parsePrompt(readCustomPrompt());
  return customPrompt.text
    ? { ...customPrompt, isCustom: true }
    : { ...parsePrompt(readBuiltInPrompt('default.md')), isCustom: false };
};

export const describePromptSource = (): string =>
  getPrompt().isCustom
    ? `using the custom prompt: ${getCustomPromptFile()}`
    : `using the default prompt, there is no custom one (or it's empty): ${getCustomPromptFile()}`;
