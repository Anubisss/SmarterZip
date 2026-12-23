import type { SimulatedState } from './simulation';
import type ZipatoClient from './zipatoClient';

declare global {
  var simulatedStates: Promise<Map<string, SimulatedState>> | undefined;
  var zipatoClient: ZipatoClient | undefined;
}

export {};
