import { NextResponse } from 'next/server';

import createErrorResponse from '@/app/api/lib/createErrorResponse';
import getDevices from './getDevices';

export const GET = async () => {
  try {
    const devices = await getDevices();
    return NextResponse.json(devices);
  } catch (ex) {
    return createErrorResponse(ex);
  }
};
