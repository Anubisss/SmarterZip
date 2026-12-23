import isSimulationEnabled from '@/app/api/lib/isSimulationEnabled';
import { changeSimulatedState } from '@/app/api/lib/simulation';
import { changeZipatoState } from '@/app/api/lib/zipatoStates';

const changeState = async (uuid: string, value: string): Promise<void> =>
  isSimulationEnabled() ? changeSimulatedState(uuid, value) : changeZipatoState(uuid, value);

export default changeState;
