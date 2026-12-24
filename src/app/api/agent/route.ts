import { NextResponse } from 'next/server';

// The env vars have to be read at runtime, not during the build.
export const dynamic = 'force-dynamic';

// The chat is available when at least one of them is configured.
export const GET = async () =>
  NextResponse.json({
    port: Number(process.env.AGENT_PORT) || null,
    url: process.env.AGENT_URL?.trim() || null,
  });
