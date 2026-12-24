import parseMessages from './parseMessages';

const user = { role: 'user', text: 'hi' };
const assistant = { role: 'assistant', text: 'Which?', options: ['a', 'b'] };

describe('parseMessages', () => {
  it('drops the beginning until the first user message', () => {
    expect(parseMessages([assistant, user, assistant, user])).toEqual([user, assistant, user]);
  });

  it('keeps only the last 10 messages', () => {
    expect(parseMessages(Array(15).fill(user))).toHaveLength(10);
  });

  it('accepts a long answer of the assistant', () => {
    const messages = [user, { role: 'assistant', text: 'a'.repeat(1001) }, user];
    expect(parseMessages(messages)).toEqual(messages);
  });

  it.each([
    [undefined],
    ['hi'],
    [[]],
    [[null]],
    [[assistant]],
    [[user, assistant]],
    [[{ role: 'system', text: 'hi' }]],
    [[{ role: 'user', text: ' ' }]],
    [[{ role: 'user', text: 'a'.repeat(1001) }]],
    [[{ ...assistant, options: 'a' }, user]],
  ])('rejects invalid messages: %j', (messages) => {
    expect(parseMessages(messages)).toBeNull();
  });
});
