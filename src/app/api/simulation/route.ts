import { NextResponse } from 'next/server';

import isSimulationEnabled from '../lib/isSimulationEnabled';

// The env var has to be read at runtime, not during the build.
export const dynamic = 'force-dynamic';

export const GET = async () => NextResponse.json({ enabled: isSimulationEnabled() });
