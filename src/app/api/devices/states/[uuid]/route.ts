import { NextResponse } from 'next/server';

import createErrorResponse from '@/app/api/lib/createErrorResponse';
import changeState from './changeState';
import getState from './getState';

export const GET = async (req: Request, { params }: { params: Promise<{ uuid: string }> }) => {
  const { uuid } = await params;
  if (!uuid) {
    return NextResponse.json({}, { status: 400 });
  }

  try {
    const state = await getState(uuid);
    return NextResponse.json(state);
  } catch (ex) {
    return createErrorResponse(ex);
  }
};

export const PUT = async (req: Request, { params }: { params: Promise<{ uuid: string }> }) => {
  const { uuid } = await params;
  if (!uuid) {
    return NextResponse.json({}, { status: 400 });
  }

  const { value } = await req.json();

  try {
    await changeState(uuid, value);
    return NextResponse.json({});
  } catch (ex) {
    return createErrorResponse(ex);
  }
};
