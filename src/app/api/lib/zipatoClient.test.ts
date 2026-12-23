/**
 * @jest-environment node
 */
import http from 'http';
import { AddressInfo } from 'net';

import ZIPATO_URLS from '../constants/zipatoUrls';
import calculateLoginToken from './calculateLoginToken';
import ZipatoClient from './zipatoClient';

jest.mock('../constants/zipatoUrls', () => ({ __esModule: true, default: {} }));

const EMAIL = 'foo+bar@example.com';
const PASSWORD = 'password';
const SYSTEM_UUID = 'system-1';

// Fake Zipato API: only one session is valid at a time and the logout invalidates it.
let validSession: string | null;
let sessionCounter: number;
let calls: string[];
let bodies: string[];
let onData: ((res: http.ServerResponse) => boolean) | null;

const count = (path: string) => calls.filter((c) => c === path).length;

const server = http.createServer((req, res) => {
  const url = new URL(req.url!, 'http://localhost');
  const json = (status: number, body: unknown, headers = {}) => {
    res.writeHead(status, { 'Content-Type': 'application/json', ...headers });
    res.end(JSON.stringify(body));
  };
  const isLoggedIn = !!validSession && req.headers.cookie === `JSESSIONID=${validSession}`;
  calls.push(url.pathname);

  let body = '';
  req.on('data', (chunk) => (body += chunk));
  req.on('end', () => {
    switch (url.pathname) {
      case '/logout':
        validSession = null;
        return json(200, { nonce: 'nonce' });
      case '/login':
        if (
          url.searchParams.get('username') !== EMAIL ||
          url.searchParams.get('token') !== calculateLoginToken(PASSWORD, 'nonce')
        ) {
          return json(200, { success: false, error: 'Bad credentials' });
        }
        validSession = `s${++sessionCounter}`;
        return json(200, { success: true }, { 'Set-Cookie': `JSESSIONID=${validSession}; Path=/` });
      case '/systems':
        return json(200, [{ name: 'My home', uuid: SYSTEM_UUID }]);
      case '/select': {
        const uuid = url.searchParams.get('uuid');
        return uuid === SYSTEM_UUID ? json(200, { uuid }) : json(404, {});
      }
      default:
        if (onData?.(res)) {
          return;
        }
        if (!isLoggedIn) {
          return json(401, {});
        }
        bodies.push(body);
        return json(200, { ok: true });
    }
  });
});

let baseUrl: string;
let consoleError: jest.SpyInstance;

const get = (path = '/data') => ZipatoClient.getInstance().getClient().get(`${baseUrl}${path}`);

beforeAll(async () => {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  baseUrl = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  Object.assign(ZIPATO_URLS, {
    logout: `${baseUrl}/logout`,
    login: `${baseUrl}/login`,
    getSystems: `${baseUrl}/systems`,
    selectSystem: `${baseUrl}/select`,
  });
});

afterAll(() => {
  server.closeAllConnections();
  server.close();
});

beforeEach(() => {
  validSession = null;
  sessionCounter = 0;
  calls = [];
  bodies = [];
  onData = null;
  global.zipatoClient = undefined;
  // It can be turned on in the local .env file.
  delete process.env.SIMULATION_MODE;
  process.env.ZIPATO_EMAIL = EMAIL;
  process.env.ZIPATO_PASSWORD = PASSWORD;
  process.env.ZIPATO_SYSTEM_UUID = SYSTEM_UUID;
  consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('ZipatoClient', () => {
  it('logs in once for parallel requests', async () => {
    const responses = await Promise.all([get(), get(), get()]);

    expect(responses.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(calls).toEqual(['/logout', '/login', '/select', '/data', '/data', '/data']);
  });

  it('logs in once again when the session expires', async () => {
    await get();
    validSession = null;
    calls = [];

    const responses = await Promise.all([get(), get(), get()]);

    expect(responses.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(count('/login')).toBe(1);
  });

  it('sends the same body when retrying', async () => {
    await get();
    validSession = null;
    bodies = [];

    await ZipatoClient.getInstance().getClient().put(`${baseUrl}/data`, { value: '20' });

    expect(bodies).toEqual(['{"value":"20"}']);
  });

  it("only retries when a request fails after someone else's login", async () => {
    await get();
    validSession = null;

    let lateResponse: http.ServerResponse | undefined;
    onData = (res) => {
      if (lateResponse) {
        return false;
      }
      lateResponse = res;
      return true;
    };
    const lateResult = get().then((r) => r.status);
    while (!lateResponse) {
      await new Promise((resolve) => setTimeout(resolve, 5));
    }

    await get();
    expect(count('/login')).toBe(2);

    lateResponse.writeHead(401).end();
    expect(await lateResult).toBe(200);
    expect(count('/login')).toBe(2);
  });

  it('retries only once', async () => {
    onData = (res) => {
      res.writeHead(403).end();
      return true;
    };

    await expect(get()).rejects.toMatchObject({ response: { status: 403 } });
    expect(count('/data')).toBe(2);
  });

  it("doesn't retry other errors", async () => {
    onData = (res) => {
      res.writeHead(500).end();
      return true;
    };

    await expect(get()).rejects.toMatchObject({ response: { status: 500 } });
    expect(count('/data')).toBe(1);
    expect(count('/login')).toBe(1);
  });

  it('waits before trying to log in again after a failed login', async () => {
    const now = Date.now();
    const dateNow = jest.spyOn(Date, 'now').mockReturnValue(now);
    process.env.ZIPATO_PASSWORD = 'wrong';

    const error = { name: 'ZipatoLoginError', message: 'Zipato login failed: Bad credentials' };
    await expect(get()).rejects.toMatchObject(error);
    await expect(get()).rejects.toMatchObject(error);
    expect(count('/login')).toBe(1);
    expect(consoleError).toHaveBeenCalledTimes(1);

    process.env.ZIPATO_PASSWORD = PASSWORD;
    dateNow.mockReturnValue(now + 60 * 1000);
    expect((await get()).status).toBe(200);
  });

  it('lists the available systems when the configured one is wrong', async () => {
    process.env.ZIPATO_SYSTEM_UUID = 'wrong';

    await expect(get()).rejects.toThrow('available systems: My home (system-1)');
    expect(count('/data')).toBe(0);
  });

  it('fails without calling Zipato when the configuration is missing', async () => {
    delete process.env.ZIPATO_EMAIL;

    await expect(get()).rejects.toThrow('missing configuration: ZIPATO_EMAIL');
    expect(calls).toEqual([]);
  });
});
