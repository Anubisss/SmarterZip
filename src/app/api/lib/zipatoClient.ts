import axios, { AxiosInstance, isAxiosError } from 'axios';
import { wrapper } from 'axios-cookiejar-support';
import { CookieJar } from 'tough-cookie';

import isSimulationEnabled from './isSimulationEnabled';
import zipatoLogin from './zipatoLogin';
import { ZipatoLoginError } from './zipatoLoginError';

declare module 'axios' {
  interface AxiosRequestConfig {
    zipatoSession?: symbol;
    isZipatoRetry?: boolean;
  }
}

const LOGIN_TIMEOUT = 30 * 1000;
// Avoids hammering Zipato (and maybe locking the account) e.g. when the password is wrong.
const FAILED_LOGIN_COOLDOWN = 60 * 1000;

class ZipatoClient {
  private client: AxiosInstance;
  // Shares the cookies with the client but it doesn't log in automatically.
  private loginClient: AxiosInstance;

  // Identifies the current login, null when logged out.
  private session: symbol | null = null;
  private loginPromise: Promise<symbol> | null = null;
  private failedLogin: { error: Error; at: number } | null = null;

  private constructor() {
    const config = { jar: new CookieJar(), headers: { Accept: 'application/json' } };
    this.client = wrapper(axios.create(config));
    this.loginClient = wrapper(axios.create({ ...config, timeout: LOGIN_TIMEOUT }));

    this.client.interceptors.request.use(async (requestConfig) => {
      // The last line of defense, the simulation must never change the real devices.
      if (isSimulationEnabled() && requestConfig.method?.toLowerCase() !== 'get') {
        throw new Error(`Not allowed in simulation mode: ${requestConfig.method}`);
      }
      requestConfig.zipatoSession = this.session ?? (await this.ensureLoggedIn());
      return requestConfig;
    });

    this.client.interceptors.response.use(undefined, (error: unknown) => {
      if (!isAxiosError(error) || !error.config || error.config.isZipatoRetry) {
        throw error;
      }
      const status = error.response?.status;
      if (status !== 401 && status !== 403) {
        throw error;
      }

      // If the session is already a different one, someone else has logged in since this request
      // was sent, so it's enough to retry.
      if (error.config.zipatoSession === this.session) {
        this.session = null;
      }
      return this.client.request({ ...error.config, isZipatoRetry: true });
    });
  }

  public static getInstance(): ZipatoClient {
    // Since Nextjs has route-based code splitting the singleton instance has to be stored
    // in the global variable. Otherwise each API route handler would create
    // its own instance instead of using the existing global one.
    if (!global.zipatoClient) {
      global.zipatoClient = new ZipatoClient();
    }
    return global.zipatoClient;
  }

  public getClient() {
    return this.client;
  }

  // Parallel requests share the same login, otherwise they would log out each other.
  private ensureLoggedIn(): Promise<symbol> {
    if (!this.loginPromise) {
      this.loginPromise = this.login().finally(() => {
        this.loginPromise = null;
      });
    }
    return this.loginPromise;
  }

  private async login(): Promise<symbol> {
    if (this.failedLogin && Date.now() - this.failedLogin.at < FAILED_LOGIN_COOLDOWN) {
      throw this.failedLogin.error;
    }

    try {
      await zipatoLogin(this.loginClient);
    } catch (ex) {
      const error = new ZipatoLoginError(`Zipato login failed: ${(ex as Error).message}`);
      this.failedLogin = { error, at: Date.now() };
      // eslint-disable-next-line no-console
      console.error(error.message);
      throw error;
    }

    this.failedLogin = null;
    this.session = Symbol('zipatoSession');
    return this.session;
  }
}

export default ZipatoClient;
