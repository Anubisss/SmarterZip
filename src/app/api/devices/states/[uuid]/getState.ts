import isSimulationEnabled from '@/app/api/lib/isSimulationEnabled';
import { getSimulatedState } from '@/app/api/lib/simulation';
import { getZipatoState } from '@/app/api/lib/zipatoStates';
import { State } from '@/lib/types';

const getState = async (uuid: string): Promise<State> =>
  isSimulationEnabled() ? getSimulatedState(uuid) : getZipatoState(uuid);

export default getState;
