/**
 * @jest-environment node
 */
import fs from 'fs';
import os from 'os';
import path from 'path';

import saveLastRequest from './saveLastRequest';

let dir: string;
let file: string;

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-request-'));
  file = path.join(dir, 'lastGeminiRequest.json');
  jest.spyOn(process, 'cwd').mockReturnValue(dir);
});

afterEach(() => {
  jest.restoreAllMocks();
  fs.rmSync(dir, { recursive: true });
});

describe('saveLastRequest', () => {
  it('keeps only the last request', () => {
    saveLastRequest({ input: 'a much longer first request' });
    saveLastRequest({ input: 'second' });

    expect(JSON.parse(fs.readFileSync(file, 'utf-8'))).toEqual({ input: 'second' });
  });

  it("doesn't save anything in production", () => {
    jest.replaceProperty(process, 'env', { ...process.env, NODE_ENV: 'production' });

    saveLastRequest({ input: 'first' });

    expect(fs.existsSync(file)).toBe(false);
  });
});
