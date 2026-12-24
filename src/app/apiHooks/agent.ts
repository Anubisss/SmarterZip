'use client';

import { useQuery } from '@tanstack/react-query';

import { STATIC_DATA_STALE_TIME } from './lib/constants';
import { AgentInfo, getAgent } from './lib/fetchApi';

export const useAgent = () => {
  return useQuery<AgentInfo>({
    queryKey: ['agent'],
    queryFn: getAgent,
    refetchOnWindowFocus: false,
    staleTime: STATIC_DATA_STALE_TIME,
  });
};
