import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';

import ChatPanel from './chatPanel';

const emitWithAck = jest.fn();
const handlers: Record<string, (arg?: unknown) => void> = {};
const socket = {
  connected: true,
  on: (event: string, handler: () => void) => (handlers[event] = handler),
  timeout: () => ({ emitWithAck }),
  disconnect: jest.fn(),
};

jest.mock('socket.io-client', () => ({ io: () => socket }));

let queryClient: QueryClient;

const renderPanel = () => {
  queryClient = new QueryClient();
  render(
    <QueryClientProvider client={queryClient}>
      <ChatPanel url="http://localhost:6614" isOpen onClose={() => {}} />
    </QueryClientProvider>,
  );
  act(() => handlers.connect());
};

const sendMessage = (text: string) => {
  fireEvent.change(screen.getByLabelText('Message'), { target: { value: text } });
  fireEvent.click(screen.getByLabelText('Send'));
};

beforeEach(() => {
  localStorage.clear();
  emitWithAck.mockReset();
  Element.prototype.scrollIntoView = jest.fn();
});

describe('ChatPanel', () => {
  it('sends the chosen option as an answer', async () => {
    const question = { role: 'assistant', text: 'Which one?', options: ['Sofa', 'Table'] };
    emitWithAck.mockResolvedValueOnce({ message: question });
    emitWithAck.mockResolvedValueOnce({ message: { role: 'assistant', text: 'Sofa is on.' } });
    renderPanel();

    sendMessage('light on');
    fireEvent.click(await screen.findByText('Sofa'));

    expect(await screen.findByText('Sofa is on.')).toBeInTheDocument();
    expect(emitWithAck).toHaveBeenLastCalledWith('chat', [
      { role: 'user', text: 'light on' },
      question,
      { role: 'user', text: 'Sofa' },
    ]);
    expect(screen.queryByText('Table')).not.toBeInTheDocument();
  });

  it('stores 30 messages but sends only the last 7', async () => {
    const stored = Array.from({ length: 30 }, (_, i) => ({
      timestamp: Date.now(),
      role: i % 2 ? 'assistant' : 'user',
      text: `m${i}`,
    }));
    localStorage.setItem('chatMessages', JSON.stringify(stored));
    emitWithAck.mockResolvedValue({ message: { role: 'assistant', text: 'answer' } });
    renderPanel();

    sendMessage('new');
    await screen.findByText('answer');

    expect(emitWithAck.mock.calls[0][1].map((m: { text: string }) => m.text)).toEqual([
      'm24',
      'm25',
      'm26',
      'm27',
      'm28',
      'm29',
      'new',
    ]);
    const messages = JSON.parse(localStorage.getItem('chatMessages')!);
    expect(messages).toHaveLength(30);
    expect(messages[29]).toEqual({
      role: 'assistant',
      text: 'answer',
      timestamp: expect.any(Number),
    });
  });

  it("doesn't send messages older than 60 minutes", async () => {
    const minutesAgo = (minutes: number) => Date.now() - minutes * 60 * 1000;
    localStorage.setItem(
      'chatMessages',
      JSON.stringify([
        { role: 'user', text: 'old', timestamp: minutesAgo(70) },
        { role: 'assistant', text: 'old answer', timestamp: minutesAgo(61) },
        { role: 'user', text: 'recent', timestamp: minutesAgo(59) },
        { role: 'assistant', text: 'recent answer', timestamp: minutesAgo(58) },
      ]),
    );
    emitWithAck.mockResolvedValue({ message: { role: 'assistant', text: 'answer' } });
    renderPanel();

    expect(screen.getByText('old')).toBeInTheDocument();
    sendMessage('new');
    await screen.findByText('answer');

    expect(emitWithAck.mock.calls[0][1]).toEqual([
      { role: 'user', text: 'recent' },
      { role: 'assistant', text: 'recent answer' },
      { role: 'user', text: 'new' },
    ]);
  });

  it('disables the options of an old question', () => {
    jest.useFakeTimers();
    localStorage.setItem(
      'chatMessages',
      JSON.stringify([
        { role: 'user', text: 'light on', timestamp: Date.now() },
        { role: 'assistant', text: 'Which?', options: ['Sofa'], timestamp: Date.now() },
      ]),
    );
    renderPanel();
    expect(screen.getByText('Sofa')).toBeEnabled();

    act(() => jest.advanceTimersByTime(59 * 60 * 1000));
    expect(screen.getByText('Sofa')).toBeEnabled();

    act(() => jest.advanceTimersByTime(60 * 1000));

    expect(screen.getByText('Sofa')).toBeDisabled();
    jest.useRealTimers();
  });

  it("doesn't keep a failed message in the history", async () => {
    emitWithAck.mockResolvedValue({ error: 'Rate limit' });
    renderPanel();

    sendMessage('light on');

    expect(await screen.findByText('Rate limit')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByLabelText('Message')).toHaveValue('light on'));
    expect(localStorage.getItem('chatMessages')).toBe('[]');
  });

  it("doesn't load an unanswered message after a reload", async () => {
    localStorage.setItem(
      'chatMessages',
      JSON.stringify([
        { role: 'user', text: 'light on', timestamp: Date.now() },
        { role: 'assistant', text: 'Done.', timestamp: Date.now() },
        { role: 'user', text: 'close all shutters', timestamp: Date.now() },
      ]),
    );
    emitWithAck.mockResolvedValue({ message: { role: 'assistant', text: 'answer' } });
    renderPanel();

    sendMessage('new');
    await screen.findByText('answer');

    expect(emitWithAck.mock.calls[0][1].map((m: { text: string }) => m.text)).toEqual([
      'light on',
      'Done.',
      'new',
    ]);
  });

  it("shows the greeting but doesn't store or send it", async () => {
    emitWithAck.mockResolvedValue({ message: { role: 'assistant', text: 'answer' } });
    renderPanel();
    act(() => handlers.greeting('Hi! I am Zipi.'));
    expect(screen.getByText('Hi! I am Zipi.')).toBeInTheDocument();

    sendMessage('light on');
    await screen.findByText('answer');

    expect(emitWithAck).toHaveBeenCalledWith('chat', [{ role: 'user', text: 'light on' }]);
    expect(localStorage.getItem('chatMessages')).not.toContain('Zipi');
  });

  it("can't send without a connection", () => {
    renderPanel();
    act(() => handlers.disconnect());

    sendMessage('light on');

    expect(emitWithAck).not.toHaveBeenCalled();
  });

  it('updates the lamps on the home page', async () => {
    renderPanel();
    queryClient.setQueryData(['deviceStates'], [{ uuid: 'u1', value: { value: 'false' } }]);

    await act(async () =>
      handlers.deviceChanged({ type: 'lampSwitch', stateUuid: 'u1', value: 'true' }),
    );

    expect(queryClient.getQueryData(['deviceStates'])).toEqual([
      { uuid: 'u1', value: { value: 'true' } },
    ]);
  });
});
