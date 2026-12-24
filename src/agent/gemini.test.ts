/**
 * @jest-environment node
 */
import generate from './gemini';

jest.mock('./saveLastRequest');

let fetchMock: jest.SpyInstance;

const mockStatuses = (...statuses: number[]) => {
  fetchMock.mockReset();
  statuses.forEach((status) =>
    fetchMock.mockImplementationOnce(async () =>
      Response.json(
        status === 200
          ? { id: '1', status: 'completed', model: 'm', steps: [], usage: {} }
          : { error: { code: status, message: 'error' } },
        { status },
      ),
    ),
  );
};

beforeEach(() => {
  process.env.GEMINI_API_KEY = 'fake';
  fetchMock = jest.spyOn(global, 'fetch');
  jest.spyOn(console, 'log').mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe('generate', () => {
  it("doesn't retry when the rate limit is reached", async () => {
    mockStatuses(429, 200);

    await expect(generate('', [], [])).rejects.toMatchObject({ status: 429 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('retries once when Gemini is unavailable', async () => {
    mockStatuses(503, 200);
    expect(await generate('', [], [])).toMatchObject({ status: 'completed' });
    expect(fetchMock).toHaveBeenCalledTimes(2);

    mockStatuses(503, 503, 200);
    await expect(generate('', [], [])).rejects.toMatchObject({ status: 503 });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
