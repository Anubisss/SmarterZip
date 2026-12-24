import isAllowedOrigin from './isAllowedOrigin';

describe('isAllowedOrigin', () => {
  it.each([
    ['http://localhost:3000', 'localhost:6614', true],
    ['http://192.168.0.10:6613', '192.168.0.10:6614', true],
    ['https://home.lan.example.com', 'home-agent.lan.example.com', true],
    ['https://home.example.com', 'agent.example.com', true],
    ['https://evil.com', 'localhost:6614', false],
    ['http://localhost.evil.com', 'localhost:6614', false],
    ['https://evil.com', 'agent.example.com', false],
    ['https://agent.example.com.evil.com', 'agent.example.com', false],
    ['https://evil.com', 'example.com', false],
    ['http://192.168.0.11', '192.168.0.10:6614', false],
    ['http://1.168.0.10', '192.168.0.10:6614', false],
    ['null', 'localhost:6614', false],
    [undefined, 'localhost:6614', false],
    ['http://localhost:3000', undefined, false],
  ])('%s -> %s: %s', (origin, host, expected) => {
    expect(isAllowedOrigin(origin, host)).toBe(expected);
  });
});
