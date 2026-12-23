import { NextResponse } from 'next/server';

import createErrorResponse from '@/app/api/lib/createErrorResponse';
import getStates from './getStates';

export const GET = async () => {
  try {
    const states = await getStates();
    return NextResponse.json(states);
  } catch (ex) {
    return createErrorResponse(ex);
  }
};
