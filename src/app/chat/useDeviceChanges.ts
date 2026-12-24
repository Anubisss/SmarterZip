'use client';

import { useQueryClient } from '@tanstack/react-query';
import { useCallback, useEffect, useRef } from 'react';

import { DeviceChange } from '@/lib/chatTypes';
import { getDeviceState } from '../apiHooks/lib/fetchApi';
import { DeviceState } from '../home/types';

const REFRESH_TICKS = 3;
const REFRESH_INTERVAL = 3500;

// Shows the changes made by the agent on the home page. Shutters are refreshed until they stop.
const useDeviceChanges = () => {
  const queryClient = useQueryClient();
  const refreshes = useRef(new Map<string, symbol>());

  useEffect(() => {
    const current = refreshes.current;
    return () => current.clear();
  }, []);

  const setValue = useCallback(
    (uuid: string, value: string) => {
      queryClient.setQueryData<DeviceState[]>(['deviceStates'], (states) =>
        states?.map((s) => (s.uuid === uuid ? { ...s, value: { ...s.value, value } } : s)),
      );
    },
    [queryClient],
  );

  return useCallback(
    async ({ type, stateUuid, value }: DeviceChange) => {
      if (type === 'lampSwitch') {
        setValue(stateUuid, value);
        return;
      }

      // A newer change of the same shutter replaces the previous refresh.
      const refresh = Symbol(stateUuid);
      refreshes.current.set(stateUuid, refresh);
      let values: string[] = [];
      while (values.length < REFRESH_TICKS || new Set(values).size > 1) {
        let currentValue: string;
        try {
          currentValue = (await getDeviceState(stateUuid)).value.value;
        } catch {
          return; // the regular refresh of the home page will show the state
        }
        if (refreshes.current.get(stateUuid) !== refresh) {
          return;
        }
        setValue(stateUuid, currentValue);
        values = [...values, currentValue].slice(-REFRESH_TICKS);
        await new Promise((resolve) => setTimeout(resolve, REFRESH_INTERVAL));
      }
    },
    [setValue],
  );
};

export default useDeviceChanges;
