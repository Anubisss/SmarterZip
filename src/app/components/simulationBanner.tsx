'use client';

import React, { FC } from 'react';

import { useSimulation } from '../apiHooks/simulation';

const SimulationBanner: FC = () => {
  const { data } = useSimulation();

  if (!data?.enabled) {
    return null;
  }

  return (
    <div className="bg-yellow-500 px-4 py-1 text-center text-sm font-semibold text-black">
      Simulation mode, the real devices are not controlled
    </div>
  );
};

export default SimulationBanner;
