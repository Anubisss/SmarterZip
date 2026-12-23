import { AxiosInstance } from 'axios';

import ZIPATO_URLS from '../constants/zipatoUrls';
import calculateLoginToken from './calculateLoginToken';
import { ZipatoLoginError } from './zipatoLoginError';

interface SystemZipato {
  name: string;
  uuid: string;
}

const getRequiredEnv = (name: string): string => {
  const value = process.env[name];
  if (!value) {
    throw new ZipatoLoginError(`missing configuration: ${name}`);
  }
  return value;
};

const getAvailableSystems = async (client: AxiosInstance): Promise<string> => {
  const res = await client.get<SystemZipato[]>(ZIPATO_URLS.getSystems);
  return res.data.map((s) => `${s.name} (${s.uuid})`).join(', ');
};

const selectSystem = async (client: AxiosInstance, uuid: string): Promise<void> => {
  let isSelected = false;
  try {
    const res = await client.get(ZIPATO_URLS.selectSystem, { params: { uuid } });
    isSelected = res.data.uuid === uuid;
  } catch {
    // handled below together with the unsuccessful selection
  }

  if (!isSelected) {
    throw new ZipatoLoginError(
      `can't select system: ${uuid}, available systems: ${await getAvailableSystems(client)}`,
    );
  }
};

const zipatoLogin = async (client: AxiosInstance): Promise<void> => {
  const email = getRequiredEnv('ZIPATO_EMAIL');
  const password = getRequiredEnv('ZIPATO_PASSWORD');
  const systemUuid = getRequiredEnv('ZIPATO_SYSTEM_UUID');

  // The logout endpoint provides the nonce for the login.
  const { nonce } = (await client.get(ZIPATO_URLS.logout)).data;
  const token = calculateLoginToken(password, nonce);

  const { data } = await client.get(ZIPATO_URLS.login, { params: { username: email, token } });
  if (!data.success) {
    throw new ZipatoLoginError(data.error ?? 'unknown error');
  }

  await selectSystem(client, systemUuid);
};

export default zipatoLogin;
