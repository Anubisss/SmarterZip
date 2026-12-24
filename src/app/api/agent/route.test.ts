/**
 * @jest-environment node
 */
import { GET } from './route';

const AGENT_URL = 'https://agent.example.com';

describe('GET /api/agent', () => {
  beforeEach(() => {
    delete process.env.AGENT_PORT;
    delete process.env.AGENT_URL;
  });

  it('returns nulls when nothing is configured', async () => {
    expect(await (await GET()).json()).toEqual({ port: null, url: null });
  });

  it.each([
    ['', '', null, null],
    [' ', ' ', null, null],
    ['7000', '', 7000, null],
    ['', AGENT_URL, null, AGENT_URL],
    ['7000', AGENT_URL, 7000, AGENT_URL],
  ])('port: "%s", url: "%s" -> %s, %s', async (port, url, expectedPort, expectedUrl) => {
    process.env.AGENT_PORT = port;
    process.env.AGENT_URL = url;

    expect(await (await GET()).json()).toEqual({ port: expectedPort, url: expectedUrl });
  });
});
