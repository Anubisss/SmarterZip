import fs from 'fs';
import path from 'path';

const FILENAME = 'lastGeminiRequest.json';

// Helps to see what exactly was sent to Gemini. It always contains only the last request.
const saveLastRequest = (request: unknown): void => {
  if (process.env.NODE_ENV === 'production') {
    return;
  }
  try {
    fs.writeFileSync(path.join(process.cwd(), FILENAME), `${JSON.stringify(request, null, 2)}\n`);
  } catch (ex) {
    // eslint-disable-next-line no-console
    console.error(`(ERROR)[saveLastRequest] ${(ex as Error).message}`);
  }
};

export default saveLastRequest;
