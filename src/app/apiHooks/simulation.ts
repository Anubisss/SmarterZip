'use client';

import { useQuery } from '@tanstack/react-query';

import { REFRESH_SIMULATION_INTERVAL } from './lib/constants';
import { getSimulation } from './lib/fetchApi';

export const useSimulation = () => {
  return useQuery<{ enabled: boolean }>({
    queryKey: ['simulation'],
    queryFn: getSimulation,
    refetchInterval: REFRESH_SIMULATION_INTERVAL,
  });
};
