import axios from 'axios';

import { State } from '../lib/types';

const BASE_URL = process.env.API_URL;

const getState = async (uuid: string): Promise<State | null> => {
  try {
    const res = await axios.get(`${BASE_URL}/devices/states/${uuid}`);
    return res.data;
  } catch (ex) {
    if (axios.isAxiosError(ex) && ex.response) {
      // eslint-disable-next-line no-console
      console.error(
        `(ERROR)[getState] can't get state, uuid: ${uuid}, status: ${ex.response.status}`,
      );
      return null;
    }
    throw ex;
  }
};

const changeState = async (uuid: string, value: string): Promise<void> => {
  try {
    await axios.put(`${BASE_URL}/devices/states/${uuid}`, {
      value,
    });
  } catch (ex) {
    if (axios.isAxiosError(ex) && ex.response) {
      // eslint-disable-next-line no-console
      console.error(
        `(ERROR)[changeState] can't change state, uuid: ${uuid}, value: ${value}, status: ${ex.response.status}`,
      );
      return;
    }
    throw ex;
  }
};

export { changeState, getState };
