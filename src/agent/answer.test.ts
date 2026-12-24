/**
 * @jest-environment node
 */
import { ChatMessage } from '../lib/chatTypes';
import answer from './answer';
import { changeState, Device, getHome, getStates, stopShutter } from './apiClient';
import generate from './gemini';

jest.mock('./apiClient', () => ({
  changeState: jest.fn(),
  getHome: jest.fn(),
  getStates: jest.fn(),
  stopShutter: jest.fn(),
}));
jest.mock('./gemini', () => ({ __esModule: true, default: jest.fn() }));

const lamp = (id: number, name: string): Device => ({
  id,
  name,
  type: 'lampSwitch',
  roomId: 1,
  stateUuid: `u${id}`,
});
const shutter: Device = {
  id: 20,
  name: 'Shutter',
  type: 'shutterSwitch',
  roomId: 1,
  stateUuid: 'u20',
};

const user = (text: string): ChatMessage => ({ role: 'user', text });
const call = (name: string, args: Record<string, unknown>) => ({
  type: 'function_call',
  id: 'call-1',
  name,
  arguments: args,
});
const control = (args: Record<string, unknown>) => call('control_devices', args);

const mockModel = (...responses: unknown[]) => {
  for (const response of responses) {
    jest
      .mocked(generate)
      .mockResolvedValueOnce(
        (typeof response === 'string'
          ? { output_text: response, steps: [{ type: 'model_output' }] }
          : { steps: response }) as Awaited<ReturnType<typeof generate>>,
      );
  }
};
// The steps array is reused between the calls, so it contains everything after the answer.
const getSteps = () => jest.mocked(generate).mock.calls[0][1] as any[];
const getResult = () =>
  JSON.parse(getSteps().find((s) => s.type === 'function_result').result[0].text);

const onChange = jest.fn();

beforeEach(() => {
  jest.mocked(generate).mockReset();
  jest.spyOn(console, 'log').mockImplementation(() => {});
  process.env.CONFIG_PATH = '/nonexistent';
  jest.mocked(changeState).mockResolvedValue();
  jest.mocked(stopShutter).mockResolvedValue('70');
  jest.mocked(getHome).mockResolvedValue({
    rooms: [{ id: 1, name: 'Living room' }],
    devices: [lamp(10, 'Sofa'), lamp(11, 'Table'), shutter],
  });
  jest.mocked(getStates).mockResolvedValue([
    { uuid: 'u10', value: { value: 'true', timestamp: '' } },
    { uuid: 'u11', value: { value: 'false', timestamp: '' } },
    { uuid: 'u20', value: { value: '70', timestamp: '' } },
  ]);
});

describe('answer', () => {
  it('controls the devices and returns the answer of the model', async () => {
    mockModel([control({ device_ids: [10, 11], action: 'lamp_turn_off' })], 'Done.');

    expect(await answer([user('lights off')], onChange)).toEqual({
      role: 'assistant',
      text: 'Done.',
    });
    expect(jest.mocked(changeState).mock.calls).toEqual([
      ['u10', 'false'],
      ['u11', 'false'],
    ]);
    expect(onChange).toHaveBeenCalledWith({ type: 'lampSwitch', stateUuid: 'u10', value: 'false' });
    expect(getResult()).toEqual({ 10: 'ok', 11: 'ok' });
  });

  it.each([
    [{ action: 'shutter_open' }, '100'],
    [{ action: 'shutter_close' }, '0'],
    [{ action: 'shutter_set_closed_percent', closed_percent: 20 }, '80'],
  ])('converts the shutter action: %j', async (args, value) => {
    mockModel([control({ device_ids: [20], ...args })], 'Ok.');

    await answer([user('shutter')], onChange);

    expect(changeState).toHaveBeenCalledWith('u20', value);
  });

  it('stops a shutter', async () => {
    mockModel([control({ device_ids: [20], action: 'shutter_stop' })], 'Stopped.');

    await answer([user('shutter_stop')], onChange);

    expect(stopShutter).toHaveBeenCalledWith('u20');
    expect(changeState).not.toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith({
      type: 'shutterSwitch',
      stateUuid: 'u20',
      value: '70',
    });
  });

  it.each([
    [{ device_ids: [99], action: 'lamp_turn_on' }],
    [{ device_ids: [10], action: 'shutter_open' }],
    [{ device_ids: [20], action: 'lamp_turn_on' }],
    [{ device_ids: [20], action: 'shutter_set_closed_percent', closed_percent: 120 }],
    [{ device_ids: [20], action: 'shutter_set_closed_percent' }],
    [{ device_ids: [], action: 'lamp_turn_on' }],
    [{ action: 'lamp_turn_on' }],
  ])('rejects invalid tool arguments: %j', async (args) => {
    mockModel([control(args)], 'Sorry.');

    await answer([user('do it')], onChange);

    expect(changeState).not.toHaveBeenCalled();
    expect(onChange).not.toHaveBeenCalled();
    expect(Object.values(getResult())[0]).toMatch(/error|empty/);
  });

  it('reports the failed device to the model', async () => {
    jest.mocked(changeState).mockRejectedValueOnce(new Error('offline'));
    mockModel([control({ device_ids: [10, 11], action: 'lamp_turn_on' })], 'Partly done.');

    await answer([user('lights on')], onChange);

    expect(getResult()).toEqual({ 10: 'error: offline', 11: 'ok' });
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it('returns the question with the options', async () => {
    mockModel([call('ask_user', { question: 'Which one?', options: ['Sofa', 'Table', 'Sofa'] })]);

    expect(await answer([user('light on')], onChange)).toEqual({
      role: 'assistant',
      text: 'Which one?',
      options: ['Sofa', 'Table'],
    });
    expect(generate).toHaveBeenCalledTimes(1);
  });

  it.each([
    // Only the Sofa lamp is on.
    ['lamp_turn_off', [10, 11], /only the device 10/],
    ['lamp_turn_on', [10, 11], /only the device 11/],
  ])("doesn't ask when it's needless: %s %j", async (action, deviceIds, error) => {
    mockModel(
      [
        call('ask_user', {
          action,
          device_ids: deviceIds,
          question: 'Which?',
          options: ['a', 'b'],
        }),
      ],
      'Done.',
    );

    expect(await answer([user('light')], onChange)).toEqual({ role: 'assistant', text: 'Done.' });
    expect(getResult().error).toMatch(error);
  });

  it.each([
    ['shutter_set_closed_percent', [20]],
    ['lamp_turn_on', [10]],
    [undefined, [10, 11]],
  ])("asks when the question isn't about which device: %s %j", async (action, deviceIds) => {
    mockModel([
      call('ask_user', { action, device_ids: deviceIds, question: 'What?', options: ['a', 'b'] }),
    ]);

    expect(await answer([user('set it')], onChange)).toMatchObject({ options: ['a', 'b'] });
    expect(changeState).not.toHaveBeenCalled();
  });

  it('accepts the percent as a string', async () => {
    mockModel(
      [
        control({
          device_ids: ['20'],
          action: 'shutter_set_closed_percent',
          closed_percent: '40',
        }),
      ],
      'Done.',
    );

    await answer([user('shutter 40%')], onChange);

    expect(changeState).toHaveBeenCalledWith(expect.any(String), '60');
  });

  it('asks when several devices can be changed', async () => {
    mockModel([
      call('ask_user', {
        action: 'shutter_set_closed_percent',
        device_ids: [10, 20],
        question: 'Which?',
        options: ['a', 'b'],
      }),
    ]);

    expect(await answer([user('shutter')], onChange)).toMatchObject({ options: ['a', 'b'] });
  });

  it('puts the changing parts to the end of the request', async () => {
    mockModel('Yes.');

    await answer(
      [
        user('light on'),
        { role: 'assistant', text: 'Which one?', options: ['Sofa', 'Table'] },
        user('Sofa'),
      ],
      onChange,
    );

    const [systemInstruction, steps] = jest.mocked(generate).mock.calls[0] as unknown as [
      string,
      any[],
    ];
    expect(systemInstruction).toContain('Room "Living room":\n- id 10: lamp "Sofa"');
    expect(systemInstruction).not.toContain('70');
    expect(steps.map((s) => [s.type, s.content[0].text])).toEqual([
      ['user_input', 'light on'],
      ['model_output', 'Which one?\nOptions: Sofa, Table'],
      [
        'user_input',
        '<current_states>\n10 (Living room, Sofa): on\n11 (Living room, Table): off\n20 (Living room, Shutter): 30% closed\n</current_states>\nSofa',
      ],
    ]);
  });

  it("doesn't control the devices when the model answers too late", async () => {
    const now = Date.now();
    const dateSpy = jest.spyOn(Date, 'now').mockReturnValue(now);
    jest.mocked(generate).mockImplementationOnce(async () => {
      dateSpy.mockReturnValue(now + 61 * 1000);
      return {
        steps: [control({ device_ids: [10], action: 'lamp_turn_off' })],
      } as unknown as Awaited<ReturnType<typeof generate>>;
    });

    try {
      await expect(answer([user('off')], onChange)).rejects.toThrow('too late');
    } finally {
      dateSpy.mockRestore();
    }
    expect(changeState).not.toHaveBeenCalled();
  });

  it('gives up when the model never finishes', async () => {
    jest.mocked(generate).mockResolvedValue({
      steps: [control({ device_ids: [10], action: 'lamp_turn_on' })],
    } as unknown as Awaited<ReturnType<typeof generate>>);

    await expect(answer([user('on')], onChange)).rejects.toThrow('no answer after 5 model calls');
  });
});
