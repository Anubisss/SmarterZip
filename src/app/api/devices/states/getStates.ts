import { State } from '@/lib/types';
import isSimulationEnabled from '../../lib/isSimulationEnabled';
import { getSimulatedStates } from '../../lib/simulation';
import { getZipatoStates } from '../../lib/zipatoStates';

const getStates = async (): Promise<State[]> =>
  isSimulationEnabled() ? getSimulatedStates() : getZipatoStates();

export default getStates;
