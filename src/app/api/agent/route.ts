import { NextResponse } from 'next/server';

import getAgentPort from '@/lib/getAgentPort';

// The env vars have to be read at runtime, not during the build.
export const dynamic = 'force-dynamic';

// Without a key the agent does nothing, so the chat isn't available. The key itself is never sent to
// the browser.
export const GET = async () => {
  const isAvailable = !!process.env.GEMINI_API_KEY?.trim();
  return NextResponse.json({
    port: isAvailable ? getAgentPort() : null,
    url: (isAvailable && process.env.AGENT_URL?.trim()) || null,
  });
};
