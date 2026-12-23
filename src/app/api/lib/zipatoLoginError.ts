const NAME = 'ZipatoLoginError';

export class ZipatoLoginError extends Error {
  constructor(message: string) {
    super(message);
    this.name = NAME;
  }
}

// Nextjs can bundle this class separately for each API route while the ZipatoClient instance is
// shared between them, so instanceof isn't reliable here.
export const isZipatoLoginError = (ex: unknown): ex is ZipatoLoginError =>
  ex instanceof Error && ex.name === NAME;
