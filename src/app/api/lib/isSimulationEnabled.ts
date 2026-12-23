// Any unexpected value (e.g. "1" or "yes") turns the simulation on, because accidentally controlling
// the real devices is worse than accidentally simulating them.
const isSimulationEnabled = (): boolean => {
  const value = (process.env.SIMULATION_MODE ?? '').trim().toLowerCase();
  return !['', 'false', '0'].includes(value);
};

export default isSimulationEnabled;
