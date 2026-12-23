import { State } from '@/lib/types';
import ZIPATO_URLS from '../constants/zipatoUrls';
import ZipatoClient from './zipatoClient';

export const getZipatoStates = async (): Promise<State[]> => {
  const res = await ZipatoClient.getInstance().getClient().get(ZIPATO_URLS.getAttributeValues);

  return res.data.map((s: State) => ({
    uuid: s.uuid,
    value: {
      value: s.value.value,
      timestamp: s.value.timestamp,
    },
  }));
};

export const getZipatoState = async (uuid: string): Promise<State> => {
  return (await ZipatoClient.getInstance().getClient().get(ZIPATO_URLS.getAttributeValue(uuid)))
    .data;
};

export const changeZipatoState = async (uuid: string, value: string): Promise<void> => {
  await ZipatoClient.getInstance().getClient().put(ZIPATO_URLS.changeAttributeValue(uuid), {
    value,
  });
};
