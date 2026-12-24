import { act, render, screen } from '@testing-library/react';
import React from 'react';

import { useAgent } from '../apiHooks/agent';
import Chat from './chat';

jest.mock('../apiHooks/agent', () => ({ useAgent: jest.fn() }));
jest.mock('./chatPanel', () => ({
  __esModule: true,
  default: ({ url }: { url: string }) => <div>{url}</div>,
}));

const renderChat = (data?: { port: number | null; url: string | null }) => {
  jest.mocked(useAgent).mockReturnValue({ data } as ReturnType<typeof useAgent>);
  render(<Chat />);
};

describe('Chat', () => {
  it.each([[undefined], [{ port: null, url: null }]])('is hidden: %j', (data) => {
    renderChat(data);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it.each([
    [{ port: 7000, url: null }, 'http://localhost:7000'],
    [{ port: null, url: 'https://agent.example.com' }, 'https://agent.example.com'],
    [{ port: 7000, url: 'https://agent.example.com' }, 'https://agent.example.com'],
  ])('connects: %j -> %s', (data, expected) => {
    renderChat(data);
    act(() => screen.getByRole('button').click());

    expect(screen.getByText(expected)).toBeTruthy();
  });
});
