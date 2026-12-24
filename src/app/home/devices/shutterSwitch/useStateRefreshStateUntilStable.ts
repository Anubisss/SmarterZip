'use client';

import { useEffect, useState } from 'react';

import { useDeviceState } from '@/app/apiHooks/deviceStates';
import { Device } from '../../types';

const REFRESH_TICKS = 3;
const REFRESH_INTERVAL = 3500;

// Remembers the moving shutters when the user leaves the page, so the refresh continues after coming back.
const movingShutters = new Set<string>();

interface UseStateRefreshStateUntilStableProps {
  device: Device;
}

const useStateRefreshStateUntilStable = ({ device }: UseStateRefreshStateUntilStableProps) => {
  const [previousStates, setPreviousStates] = useState<string[]>([]);
  const [shouldPoll, setShouldPoll] = useState(() => movingShutters.has(device.stateUuid));

  const { data: currentState } = useDeviceState(
    device.stateUuid,
    shouldPoll ? REFRESH_INTERVAL : false,
  );

  useEffect(() => {
    if (currentState !== undefined) {
      setPreviousStates((prev) => {
        const updated = [...prev, currentState.value];
        if (updated.length > REFRESH_TICKS) {
          updated.shift();
        }
        return updated;
      });
    }
  }, [currentState]);

  useEffect(() => {
    if (previousStates.length === REFRESH_TICKS && new Set(previousStates).size === 1) {
      movingShutters.delete(device.stateUuid);
      setShouldPoll(false);
    }
  }, [previousStates, device.stateUuid]);

  const startRefresh = () => {
    movingShutters.add(device.stateUuid);
    setPreviousStates([]);
    setShouldPoll(true);
  };

  return { startRefresh };
};

export default useStateRefreshStateUntilStable;
