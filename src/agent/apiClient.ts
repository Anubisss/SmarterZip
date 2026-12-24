import axios from 'axios';

import { State } from '../lib/types';

export interface Room {
  id: number;
  name: string;
}

export interface Device {
  id: number;
  name: string;
  type: 'lampSwitch' | 'shutterSwitch';
  roomId: number;
  stateUuid: string;
}

export interface Home {
  rooms: Room[];
  devices: Device[];
}

const client = axios.create({ baseURL: process.env.API_URL, timeout: 30 * 1000 });

let home: Home | null = null;

// It's slow to get them from Zipato and they don't change while the services are running.
export const getHome = async (): Promise<Home> => {
  if (!home) {
    const [rooms, devices] = await Promise.all([
      client.get<Room[]>('/rooms'),
      client.get<Device[]>('/devices'),
    ]);
    home = { rooms: rooms.data, devices: devices.data };
  }
  return home;
};

export const getStates = async (): Promise<State[]> =>
  (await client.get<State[]>('/devices/states')).data;

export const changeState = async (uuid: string, value: string): Promise<void> => {
  await client.put(`/devices/states/${uuid}`, { value });
};

export const stopShutter = async (uuid: string): Promise<string> =>
  (await client.post<{ value: string }>(`/devices/states/${uuid}/actions/stop`)).data.value;
