/**
 * @jest-environment node
 */
import changeState from '../devices/states/[uuid]/changeState';
import getState from '../devices/states/[uuid]/getState';
import getStates from '../devices/states/getStates';
import isSimulationEnabled from './isSimulationEnabled';
import {
  COMMAND_REQUEST_TIME,
  LAMP_SWITCH_TIME,
  READ_REQUEST_TIME,
  SHUTTER_FULL_TRAVEL_TIME,
} from './simulation';
import sleep from './sleep';
import ZipatoClient from './zipatoClient';
import { changeZipatoState, getZipatoState, getZipatoStates } from './zipatoStates';

jest.mock('./sleep');
jest.mock('./zipatoStates');

const timestamp = '2026-01-01T00:00:00.000Z';
const START = new Date('2026-01-02T00:00:00.000Z').getTime();

const wait = (ms: number) => jest.setSystemTime(Date.now() + ms);
const getValue = async (uuid: string) => (await getState(uuid)).value.value;

beforeEach(() => {
  jest.useFakeTimers({ now: START });
  jest.spyOn(console, 'log').mockImplementation(() => {});
  process.env.SIMULATION_MODE = 'true';
  global.simulatedStates = undefined;
  jest.mocked(sleep).mockResolvedValue();
  jest.mocked(getZipatoStates).mockResolvedValue([
    { uuid: 'lamp', value: { value: 'false', timestamp } },
    { uuid: 'shutter', value: { value: '100', timestamp } },
  ]);
});

afterEach(() => {
  delete process.env.SIMULATION_MODE;
  jest.useRealTimers();
  jest.restoreAllMocks();
});

describe('simulation', () => {
  it('starts with the real states and reads them only once', async () => {
    const [states] = await Promise.all([getStates(), getStates(), getState('lamp')]);

    expect(states).toEqual([
      { uuid: 'lamp', value: { value: 'false', timestamp } },
      { uuid: 'shutter', value: { value: '100', timestamp } },
    ]);
    expect(getZipatoStates).toHaveBeenCalledTimes(1);
  });

  it('switches lamps after a short time', async () => {
    await changeState('lamp', 'true');
    wait(LAMP_SWITCH_TIME - 1);
    expect(await getValue('lamp')).toBe('false');

    wait(1);
    expect(await getState('lamp')).toEqual({
      uuid: 'lamp',
      value: { value: 'true', timestamp: new Date(START).toISOString() },
    });
    expect((await getStates()).find((s) => s.uuid === 'lamp')?.value.value).toBe('true');
    expect(changeZipatoState).not.toHaveBeenCalled();
  });

  it('moves shutters gradually', async () => {
    await changeState('shutter', '0');
    expect(await getValue('shutter')).toBe('100');

    wait(SHUTTER_FULL_TRAVEL_TIME / 4);
    expect(await getValue('shutter')).toBe('75');

    wait(SHUTTER_FULL_TRAVEL_TIME);
    expect(await getValue('shutter')).toBe('0');
  });

  it('responds as slowly as Zipato', async () => {
    await getStates();
    await getState('shutter');
    await changeState('shutter', '0');

    expect(jest.mocked(sleep).mock.calls).toEqual([
      [READ_REQUEST_TIME],
      [READ_REQUEST_TIME],
      [COMMAND_REQUEST_TIME],
    ]);
  });

  it('continues from the current position when a moving shutter gets a new command', async () => {
    await changeState('shutter', '0');
    wait(SHUTTER_FULL_TRAVEL_TIME / 2);
    await changeState('shutter', '100');
    expect(await getValue('shutter')).toBe('50');

    wait(SHUTTER_FULL_TRAVEL_TIME / 2);
    expect(await getValue('shutter')).toBe('100');
  });

  it('stops a moving shutter', async () => {
    await changeState('shutter', '0');
    wait(SHUTTER_FULL_TRAVEL_TIME / 4);
    await changeState('shutter', await getValue('shutter'));

    wait(SHUTTER_FULL_TRAVEL_TIME);
    expect(await getValue('shutter')).toBe('75');
  });

  it('tries to read the real states again after an error', async () => {
    jest.mocked(getZipatoStates).mockRejectedValueOnce(new Error('offline'));

    await expect(getStates()).rejects.toThrow('offline');
    expect(await getStates()).toHaveLength(2);
  });

  it('fails like the real API when the device is unknown', async () => {
    jest.mocked(getZipatoState).mockRejectedValue(new Error('not found'));

    await expect(changeState('unknown', 'true')).rejects.toThrow('not found');
  });

  it("doesn't let the Zipato client change anything", async () => {
    const client = ZipatoClient.getInstance().getClient();

    await expect(client.put('http://127.0.0.1:1/', {})).rejects.toThrow(
      'Not allowed in simulation mode: put',
    );
  });
});

describe('isSimulationEnabled', () => {
  it.each([
    [undefined, false],
    ['', false],
    ['false', false],
    ['0', false],
    ['true', true],
    ['TRUE', true],
    ['1', true],
    ['yes', true],
  ])('%s -> %s', (value, expected) => {
    if (value === undefined) {
      delete process.env.SIMULATION_MODE;
    } else {
      process.env.SIMULATION_MODE = value;
    }
    expect(isSimulationEnabled()).toBe(expected);
  });
});
