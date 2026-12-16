import { isDust2Blocked, sampleDust2FloorY } from './dust2Grid.js';

export const GRID_ALPHABET =
  '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';

export interface MapGridData {
  minX: number;
  minZ: number;
  w: number;
  h: number;
  rows: string[];
  floorBaseY?: number;
  floorStepY?: number;
  blockedChar?: string;
  alphabet?: string;
}

interface CustomGridSampler {
  isBlocked: (x: number, z: number) => boolean;
  sampleFloorY: (x: number, z: number) => number | null;
}

const mapGrids = new Map<string, MapGridData>();
const customSamplers = new Map<string, CustomGridSampler>();

// Auto-register de_dust2 wrapping dust2Grid.ts for 100% identical behavior
customSamplers.set('de_dust2', {
  isBlocked: isDust2Blocked,
  sampleFloorY: sampleDust2FloorY,
});

export function registerMapGrid(mapId: string, grid: MapGridData): void {
  mapGrids.set(mapId, grid);
}

export function hasGrid(mapId: string): boolean {
  return mapGrids.has(mapId) || customSamplers.has(mapId);
}

export function isMapBlocked(mapId: string, x: number, z: number): boolean {
  const g = mapGrids.get(mapId);
  if (g) {
    const xi = Math.round(x - g.minX);
    const zi = Math.round(z - g.minZ);
    if (xi < 0 || xi >= g.w || zi < 0 || zi >= g.h) return true;
    const row = g.rows[zi];
    if (!row || xi >= row.length) return true;
    const ch = row[xi];
    const blocked = g.blockedChar ?? '#';
    return ch === '.' || ch === blocked;
  }
  const custom = customSamplers.get(mapId);
  if (custom) return custom.isBlocked(x, z);
  return false;
}

export function sampleMapFloorY(mapId: string, x: number, z: number): number | null {
  const g = mapGrids.get(mapId);
  if (g) {
    const xi = Math.round(x - g.minX);
    const zi = Math.round(z - g.minZ);
    if (xi < 0 || xi >= g.w || zi < 0 || zi >= g.h) return null;
    const row = g.rows[zi];
    if (!row || xi >= row.length) return null;
    const ch = row[xi];
    const blocked = g.blockedChar ?? '#';
    if (ch === '.' || ch === blocked) return null;
    const alpha = g.alphabet ?? GRID_ALPHABET;
    const idx = alpha.indexOf(ch);
    if (idx < 0) return null;
    const baseY = g.floorBaseY ?? 0;
    const stepY = g.floorStepY ?? 0.2;
    return baseY + idx * stepY;
  }
  const custom = customSamplers.get(mapId);
  if (custom) return custom.sampleFloorY(x, z);
  return null;
}
