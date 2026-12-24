import { Device, DeviceState, Room } from '@/app/home/types';
import { ScheduledTaskDTO } from '@/app/scheduler/types';
import fetchJson from './fetchJson';

export interface AgentInfo {
  // Null when the chat isn't available.
  port: number | null;
  // Only configured when the agent isn't reachable on the hostname of the web client with the port.
  url: string | null;
}

const getBaseUrl = () => {
  if (typeof window === 'undefined') {
    return process.env.API_URL ?? 'http://localhost:3000/api';
  }
  return '/api';
};

export const getScheduledTasks = () =>
  fetchJson<ScheduledTaskDTO[]>(`${getBaseUrl()}/scheduled-tasks`);
export const getRooms = () => fetchJson<Room[]>(`${getBaseUrl()}/rooms`);
export const getDevices = () => fetchJson<Device[]>(`${getBaseUrl()}/devices`);
export const getDeviceStates = () => fetchJson<DeviceState[]>(`${getBaseUrl()}/devices/states`);
export const getDeviceState = (stateUuid: string) =>
  fetchJson<DeviceState>(`${getBaseUrl()}/devices/states/${stateUuid}`);
export const getSimulation = () => fetchJson<{ enabled: boolean }>(`${getBaseUrl()}/simulation`);
export const getAgent = () => fetchJson<AgentInfo>(`${getBaseUrl()}/agent`);
