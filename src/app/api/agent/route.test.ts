/**
 * @jest-environment node
 */
import { GET } from './route';

describe('GET /api/agent', () => {
  beforeEach(() => {
    delete process.env.AGENT_URL;
  });

  it.each([
    ['6614', 'key', 6614],
    ['6614', '', null],
    ['6614', ' ', null],
    ['7000', 'key', 7000],
    ['', 'key', 6614],
    ['', '', null],
  ])('port: "%s", key: "%s" -> %s', async (port, key, expected) => {
    process.env.AGENT_PORT = port;
    process.env.GEMINI_API_KEY = key;

    expect(await (await GET()).json()).toEqual({ port: expected, url: null });
  });

  it('returns the configured url only when the agent is available', async () => {
    process.env.AGENT_URL = 'https://agent.example.com';
    process.env.AGENT_PORT = '';

    process.env.GEMINI_API_KEY = 'key';
    expect(await (await GET()).json()).toEqual({ port: 6614, url: 'https://agent.example.com' });

    process.env.GEMINI_API_KEY = '';
    expect(await (await GET()).json()).toEqual({ port: null, url: null });
  });
});
