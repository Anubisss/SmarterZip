import fs from 'fs';
import path from 'path';

// The config files are read at runtime (e.g. mounted as a volume). Without turbopackIgnore the whole
// project would be traced and included in the build output.
const CONFIG_DIR =
  process.env.CONFIG_PATH || path.join(/* turbopackIgnore: true */ process.cwd(), 'config');

const readJsonConfig = <T>(filename: string): T => {
  const filePath = path.join(/* turbopackIgnore: true */ CONFIG_DIR, filename);
  const content = fs.readFileSync(filePath, 'utf-8');
  return JSON.parse(content) as T;
};

export const getRoomsConfig = (): { id: number; name: string }[] => readJsonConfig('rooms.json');

export const getDevicesConfig = (): { id: number; name: string }[] =>
  readJsonConfig('devices.json');

export const getIgnoredDevicesConfig = (): number[] => readJsonConfig('ignoredDevices.json');
