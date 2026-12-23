import { isAxiosError } from 'axios';
import { NextResponse } from 'next/server';

import { isZipatoLoginError } from './zipatoLoginError';

const createErrorResponse = (ex: unknown) => {
  if (isZipatoLoginError(ex)) {
    return NextResponse.json({ error: ex.message }, { status: 502 });
  }
  if (isAxiosError(ex) && ex.response) {
    return NextResponse.json({}, { status: ex.response.status });
  }
  return NextResponse.json({ error: 'Unhandled error' }, { status: 500 });
};

export default createErrorResponse;
