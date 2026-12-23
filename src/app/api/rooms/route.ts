import { NextResponse } from 'next/server';

import createErrorResponse from '@/app/api/lib/createErrorResponse';
import getRooms from './getRooms';

export const GET = async () => {
  try {
    const rooms = await getRooms();
    return NextResponse.json(rooms);
  } catch (ex) {
    return createErrorResponse(ex);
  }
};
