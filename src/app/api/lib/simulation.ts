import { State } from '@/lib/types';
import sleep from './sleep';
import { getZipatoState, getZipatoStates } from './zipatoStates';

// How long it takes for Zipato to respond.
export const READ_REQUEST_TIME = 300;
export const COMMAND_REQUEST_TIME = 200;
// How long it takes for a lamp to switch after Zipato has responded.
export const LAMP_SWITCH_TIME = 500;
// How long it takes for a shutter to get from 0% to 100%.
export const SHUTTER_FULL_TRAVEL_TIME = 20 * 1000;

export interface SimulatedState {
  from: string;
  to: string;
  changedAt: number;
  timestamp: string;
}

const isNumeric = (value: string): boolean =>
  typeof value === 'string' && value.trim() !== '' && Number.isFinite(+value);

// Shutters have numeric values and they move gradually, everything else is handled as a lamp.
const getCurrentValue = ({ from, to, changedAt }: SimulatedState): string => {
  const elapsed = Date.now() - changedAt;
  if (!isNumeric(from) || !isNumeric(to)) {
    return elapsed >= LAMP_SWITCH_TIME ? to : from;
  }
  const distance = +to - +from;
  const travelTime = (Math.abs(distance) / 100) * SHUTTER_FULL_TRAVEL_TIME;
  return elapsed >= travelTime
    ? to
    : Math.round(+from + distance * (elapsed / travelTime)).toString();
};

const toState = (uuid: string, state: SimulatedState): State => ({
  uuid,
  value: { value: getCurrentValue(state), timestamp: state.timestamp },
});

const fromState = ({ value: { value, timestamp } }: State): SimulatedState => ({
  from: value,
  to: value,
  changedAt: 0,
  timestamp,
});

// Starts with the real states, after that everything happens only in the memory.
// The states are stored in the global variable because the API routes don't share the modules. Only
// the data is stored there, otherwise the dev server would keep using the old code after a change.
const loadStates = (): Promise<Map<string, SimulatedState>> => {
  if (!global.simulatedStates) {
    global.simulatedStates = getZipatoStates()
      .then((states) => new Map(states.map((s) => [s.uuid, fromState(s)])))
      .catch((ex) => {
        global.simulatedStates = undefined;
        throw ex;
      });
  }
  return global.simulatedStates;
};

const loadStatesWith = async (uuid: string): Promise<Map<string, SimulatedState>> => {
  const states = await loadStates();
  if (!states.has(uuid)) {
    // An invalid uuid fails here with the same error as without the simulation.
    const state = fromState(await getZipatoState(uuid));
    if (!states.has(uuid)) {
      states.set(uuid, state);
    }
  }
  return states;
};

export const getSimulatedStates = async (): Promise<State[]> => {
  const states = await loadStates();
  await sleep(READ_REQUEST_TIME);
  return [...states].map(([uuid, state]) => toState(uuid, state));
};

export const getSimulatedState = async (uuid: string): Promise<State> => {
  const states = await loadStatesWith(uuid);
  await sleep(READ_REQUEST_TIME);
  return toState(uuid, states.get(uuid)!);
};

export const changeSimulatedState = async (uuid: string, value: string): Promise<void> => {
  const states = await loadStatesWith(uuid);
  await sleep(COMMAND_REQUEST_TIME);
  const from = getCurrentValue(states.get(uuid)!);
  const to = String(value);
  const now = Date.now();
  states.set(uuid, { from, to, changedAt: now, timestamp: new Date(now).toISOString() });
  // eslint-disable-next-line no-console
  console.log(`[simulation] state changed, uuid: ${uuid}, currentValue: ${from}, value: ${to}`);
};
