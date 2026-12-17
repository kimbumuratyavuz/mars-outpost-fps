import {
  PLAYER_CROUCH_HEIGHT,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  type AABB,
  type CaptureZoneDef,
  type GameMode,
  type MapId,
  type MapProp,
  type MapRegion,
  type MapWall,
  type TeamId,
  type Vec3,
} from './types.js';
import {
  hasGrid,
  isMapBlocked,
  registerMapGrid,
  sampleMapFloorY,
  type MapGridData,
} from './mapGrid.js';

export { hasGrid, isMapBlocked, registerMapGrid, sampleMapFloorY, type MapGridData };

export interface Waypoint {
  id: number;
  x: number;
  y?: number;
  z: number;
  neighbors: number[];
  zone?: 'A' | 'B' | 'C';
}

export interface MapLightDef {
  type?: 'omni' | 'spot';
  position: [number, number, number];
  color?: string | number;
  energy?: number;
  range?: number;
  attenuation?: number;
  shadow?: boolean;
  direction?: [number, number, number];
  spotAngle?: number;
}

export interface MapTheme {
  skyStops: [number, string][];
  skyTopColor?: string;
  skyHorizonColor?: string;
  groundHorizonColor?: string;
  groundBottomColor?: string;
  fogColor: number | string;
  fogDensity: number;
  groundBase: string;
  groundDetailA: string;
  groundDetailB: string;
  gridColor: string;
  wallColor: number;
  wallSecondaryColor: number;
  wallDarkColor: number;
  wallCapColor: number;
  sunColor: number | string;
  sunIntensity: number;
  sunPitchDeg?: number;
  sunYawDeg?: number;
  ambientColor?: string | number;
  ambientEnergy?: number;
  tonemapExposure?: number;
  glowIntensity?: number;
  ssaoEnabled?: boolean;
  hemiSky: number;
  hemiGround: number;
  minimapBg: string;
}

export interface MapDefinition {
  id: MapId;
  name: string;
  tag: string;
  description: string;
  allowedModes?: GameMode[];
  meshMap?: boolean;
  modelPath?: string;
  modelScale?: number;
  modelOffset?: Vec3;
  modelFlipYZ?: boolean;
  minimapImage?: string;
  ambientSound?: string;
  lights?: MapLightDef[];
  arenaHalfX: number;
  arenaHalfZ: number;
  theme: MapTheme;
  regions: MapRegion[];
  captureZones: CaptureZoneDef[];
  spawnPoints: Record<TeamId, { pos: Vec3; yaw: number }[]>;
  spawnPointsByMode?: Partial<Record<string, Record<TeamId, { pos: Vec3; yaw: number }[]>>>;
  waypoints: Waypoint[];
  walls: MapWall[];
  props: MapProp[];
  colliders: AABB[];
}

export const DEFAULT_MAP_ID: MapId = 'de_dust2';

const DUST2_HALF_X = 58;
const DUST2_HALF_Z = 68;

const DUST2_COLLIDERS: AABB[] = [
  { minX: -DUST2_HALF_X - 2, maxX: -DUST2_HALF_X, minY: 0, maxY: 20, minZ: -DUST2_HALF_Z - 2, maxZ: DUST2_HALF_Z + 2, kind: 'wall' },
  { minX: DUST2_HALF_X, maxX: DUST2_HALF_X + 2, minY: 0, maxY: 20, minZ: -DUST2_HALF_Z - 2, maxZ: DUST2_HALF_Z + 2, kind: 'wall' },
  { minX: -DUST2_HALF_X, maxX: DUST2_HALF_X, minY: 0, maxY: 20, minZ: -DUST2_HALF_Z - 2, maxZ: -DUST2_HALF_Z, kind: 'wall' },
  { minX: -DUST2_HALF_X, maxX: DUST2_HALF_X, minY: 0, maxY: 20, minZ: DUST2_HALF_Z, maxZ: DUST2_HALF_Z + 2, kind: 'wall' },
];

export const MAPS: Record<string, MapDefinition> = {
  de_dust2: {
    id: 'de_dust2',
    name: 'Dust 2',
    tag: 'KLASİK CS2 · BOMBA / DM / 5v5',
    description: 'Efsanevi Counter-Strike Dust 2 haritası — Uzun A, Kısa (Catwalk), Orta Kapılar ve B Tünelleri.',
    allowedModes: ['bomb', 'tdm', 'rounds'],
    meshMap: true,
    modelPath: '/assets/maps/de_dust2.glb',
    minimapImage: '/assets/maps/de_dust2_minimap.png',
    ambientSound: 'wind_warm',
    modelScale: 0.0254,
    modelOffset: { x: 8.128, y: 5.5, z: 28.448 },
    modelFlipYZ: true,
    arenaHalfX: DUST2_HALF_X,
    arenaHalfZ: DUST2_HALF_Z,
    theme: {
      skyStops: [
        [0, '#2f6fb8'],
        [0.35, '#6aa4dc'],
        [0.65, '#c9d9e6'],
        [0.85, '#e6d2b2'],
        [1, '#cfa97e'],
      ],
      fogColor: 14467746,
      fogDensity: 0.0016,
      groundBase: '#c2a178',
      groundDetailA: 'rgba(218, 188, 146, 0.16)',
      groundDetailB: 'rgba(154, 120, 82, 0.14)',
      gridColor: 'rgba(255, 240, 215, 0.05)',
      wallColor: 12755320,
      wallSecondaryColor: 11109992,
      wallDarkColor: 5525062,
      wallCapColor: 8612432,
      sunColor: 16774368,
      sunIntensity: 1.35,
      hemiSky: 14807807,
      hemiGround: 10715490,
      minimapBg: '#0f1923',
    },
    regions: [
      { id: 't_spawn', name: 'T ÜSSÜ (ALPHA)', shortLabel: 'T SPAWN', minX: -32, maxX: 14, minZ: 36, maxZ: 64, color: 'rgba(23, 230, 178, 0.14)' },
      { id: 'ct_spawn', name: 'CT ÜSSÜ (OMEGA)', shortLabel: 'CT SPAWN', minX: 2, maxX: 26, minZ: -38, maxZ: -20, color: 'rgba(255, 70, 85, 0.14)' },
      { id: 'site_a', name: 'A · BOMBA BÖLGESİ', shortLabel: 'A SITE', minX: 24, maxX: 52, minZ: -52, maxZ: -24, color: 'rgba(245, 208, 97, 0.16)', isSite: true },
      { id: 'site_b', name: 'B · BOMBA BÖLGESİ', shortLabel: 'B SITE', minX: -52, maxX: -22, minZ: -52, maxZ: -20, color: 'rgba(56, 189, 248, 0.16)', isSite: true },
      { id: 'a_long', name: 'UZUN A (LONG)', shortLabel: 'LONG A', minX: 22, maxX: 54, minZ: -24, maxZ: 36, color: 'rgba(236, 232, 225, 0.06)' },
      { id: 'a_short', name: 'KISA A (CATWALK)', shortLabel: 'SHORT A', minX: 8, maxX: 24, minZ: -24, maxZ: 10, color: 'rgba(236, 232, 225, 0.06)' },
      { id: 'mid', name: 'ORTA (MID)', shortLabel: 'MID', minX: -18, maxX: 10, minZ: -30, maxZ: 36, color: 'rgba(245, 208, 97, 0.10)', isSite: true },
      { id: 'b_tunnels', name: 'B TÜNELLERİ', shortLabel: 'B TÜNEL', minX: -50, maxX: -18, minZ: -20, maxZ: 36, color: 'rgba(236, 232, 225, 0.06)' },
    ],
    captureZones: [
      { id: 'A', label: 'A · Bomba Bölgesi', position: { x: 36.58, y: 7.94, z: -36.58 }, radius: 6.2 },
      { id: 'B', label: 'B · Bomba Bölgesi', position: { x: -31.24, y: 5.5, z: -36.32 }, radius: 6.2 },
      { id: 'C', label: 'C · Orta (Mid)', position: { x: 0.0, y: 4.66, z: 5.59 }, radius: 6.0 },
    ],
    spawnPoints: {
      alpha: [
        { pos: { x: -7.11, y: 8.75, z: 48.77 }, yaw: 0.0 },
        { pos: { x: -12.19, y: 8.75, z: 48.77 }, yaw: 0.0 },
        { pos: { x: -17.27, y: 8.75, z: 48.77 }, yaw: 0.0 },
        { pos: { x: -9.65, y: 8.9, z: 51.82 }, yaw: 0.0 },
        { pos: { x: -19.81, y: 8.9, z: 51.82 }, yaw: 0.0 },
      ],
      omega: [
        { pos: { x: 14.48, y: 2.25, z: -26.16 }, yaw: 1.57 },
        { pos: { x: 11.94, y: 2.25, z: -28.7 }, yaw: 1.57 },
        { pos: { x: 17.02, y: 2.25, z: -28.7 }, yaw: 1.57 },
        { pos: { x: 14.48, y: 2.25, z: -31.24 }, yaw: 1.57 },
        { pos: { x: 18.8, y: 2.25, z: -26.16 }, yaw: 1.57 },
      ],
    },
    spawnPointsByMode: {
      bomb: {
        alpha: [
          { pos: { x: -7.11, y: 8.75, z: 48.77 }, yaw: 0.0 },
          { pos: { x: -12.19, y: 8.75, z: 48.77 }, yaw: 0.0 },
          { pos: { x: -17.27, y: 8.75, z: 48.77 }, yaw: 0.0 },
          { pos: { x: -9.65, y: 8.9, z: 51.82 }, yaw: 0.0 },
          { pos: { x: -19.81, y: 8.9, z: 51.82 }, yaw: 0.0 },
        ],
        omega: [
          { pos: { x: 14.48, y: 2.25, z: -26.16 }, yaw: 1.57 },
          { pos: { x: 11.94, y: 2.25, z: -28.7 }, yaw: 1.57 },
          { pos: { x: 17.02, y: 2.25, z: -28.7 }, yaw: 1.57 },
          { pos: { x: 14.48, y: 2.25, z: -31.24 }, yaw: 1.57 },
          { pos: { x: 18.8, y: 2.25, z: -26.16 }, yaw: 1.57 },
        ],
      },
      rounds: {
        alpha: [
          { pos: { x: -12.19, y: 8.75, z: 48.77 }, yaw: 0.0 },
          { pos: { x: -29.97, y: 8.75, z: 36.07 }, yaw: 0.0 },
          { pos: { x: 18.29, y: 5.5, z: 33.53 }, yaw: 0.0 },
          { pos: { x: -17.27, y: 8.75, z: 48.77 }, yaw: 0.0 },
          { pos: { x: -7.11, y: 8.75, z: 48.77 }, yaw: 0.0 },
        ],
        omega: [
          { pos: { x: 14.48, y: 2.25, z: -26.16 }, yaw: 3.14 },
          { pos: { x: 0.51, y: 2.25, z: -27.43 }, yaw: 3.14 },
          { pos: { x: -22.35, y: 5.5, z: -24.89 }, yaw: 3.14 },
          { pos: { x: 32.26, y: 5.03, z: -28.7 }, yaw: 3.14 },
          { pos: { x: 17.02, y: 2.25, z: -28.7 }, yaw: 3.14 },
        ],
      },
      tdm: {
        alpha: [
          { pos: { x: -7.11, y: 8.75, z: 48.77 }, yaw: 0.0 },
          { pos: { x: -12.19, y: 8.75, z: 48.77 }, yaw: 0.0 },
          { pos: { x: -17.27, y: 8.75, z: 48.77 }, yaw: 0.0 },
          { pos: { x: -29.97, y: 8.75, z: 36.07 }, yaw: 0.0 },
          { pos: { x: 18.29, y: 5.5, z: 33.53 }, yaw: 0.0 },
        ],
        omega: [
          { pos: { x: 14.48, y: 2.25, z: -26.16 }, yaw: 3.14 },
          { pos: { x: 11.94, y: 2.25, z: -28.7 }, yaw: 3.14 },
          { pos: { x: 17.02, y: 2.25, z: -28.7 }, yaw: 3.14 },
          { pos: { x: 0.51, y: 2.25, z: -27.43 }, yaw: 3.14 },
          { pos: { x: -22.35, y: 5.5, z: -24.89 }, yaw: 3.14 },
        ],
      },
    },
    waypoints: [
      { id: 0, x: -12.19, y: 8.75, z: 48.77, neighbors: [1, 2, 3] },
      { id: 1, x: -29.97, y: 8.75, z: 36.07, neighbors: [0, 4] },
      { id: 2, x: 0.0, y: 4.66, z: 5.59, neighbors: [0, 3, 5, 6], zone: 'C' },
      { id: 3, x: 18.29, y: 5.5, z: 33.53, neighbors: [0, 2, 7] },
      { id: 4, x: -36.32, y: 6.31, z: 10.67, neighbors: [1, 8, 9] },
      { id: 5, x: -3.3, y: 2.25, z: -12.19, neighbors: [2, 8, 10] },
      { id: 6, x: 16.26, y: 5.5, z: -10.92, neighbors: [2, 14] },
      { id: 7, x: 29.5, y: 5.5, z: 25.0, neighbors: [3, 11] },
      { id: 8, x: -21.08, y: 2.66, z: -5.84, neighbors: [4, 5] },
      { id: 9, x: -33.78, y: 5.5, z: -13.46, neighbors: [4, 15] },
      { id: 10, x: 0.51, y: 2.25, z: -27.43, neighbors: [5, 12, 16] },
      { id: 11, x: 30.0, y: 5.5, z: 20.5, neighbors: [7, 19] },
      { id: 12, x: -22.35, y: 5.5, z: -24.89, neighbors: [10, 15] },
      { id: 13, x: 43.69, y: 5.5, z: 5.59, neighbors: [19, 17] },
      { id: 14, x: 36.58, y: 7.94, z: -36.58, neighbors: [6, 17, 18], zone: 'A' },
      { id: 15, x: -31.24, y: 5.5, z: -36.32, neighbors: [9, 12], zone: 'B' },
      { id: 16, x: 14.48, y: 2.25, z: -26.16, neighbors: [10, 18] },
      { id: 17, x: 42.42, y: 5.5, z: -23.62, neighbors: [13, 14] },
      { id: 18, x: 32.26, y: 5.03, z: -28.7, neighbors: [14, 16] },
      { id: 19, x: 31.0, y: 5.5, z: 15.0, neighbors: [11, 13] },
    ],
    walls: [],
    props: [],
    colliders: DUST2_COLLIDERS,
  },
};

export const MAP_LIST: MapDefinition[] = Object.values(MAPS);

export function registerMap(def: MapDefinition): void {
  MAPS[def.id] = def;
  const idx = MAP_LIST.findIndex((m) => m.id === def.id);
  if (idx >= 0) {
    MAP_LIST[idx] = def;
  } else {
    MAP_LIST.push(def);
  }
}

export function isValidMapId(id: string): id is MapId {
  return id in MAPS;
}

export function getMap(mapId?: string): MapDefinition {
  return (mapId && MAPS[mapId]) || MAPS[DEFAULT_MAP_ID];
}

export function getMapAllowedModes(mapId?: string): GameMode[] {
  const m = getMap(mapId);
  if (m.allowedModes && m.allowedModes.length > 0) return m.allowedModes;
  return ['bomb', 'tdm', 'rounds'];
}

export function coerceModeForMap(mapId: string, mode: GameMode): GameMode {
  const allowed = getMapAllowedModes(mapId);
  return allowed.includes(mode) ? mode : allowed[0];
}

export function getSpawnPoints(
  mapId: string,
  team: TeamId,
  mode = 'bomb'
): { pos: Vec3; yaw: number }[] {
  const m = getMap(mapId);
  const byMode = m.spawnPointsByMode?.[mode]?.[team];
  if (byMode && byMode.length > 0) return byMode;
  return m.spawnPoints[team];
}

export function getRegionAt(pos: Vec3, mapId: string = DEFAULT_MAP_ID): MapRegion | null {
  const m = getMap(mapId);
  for (const r of m.regions) {
    if (pos.x >= r.minX && pos.x <= r.maxX && pos.z >= r.minZ && pos.z <= r.maxZ) {
      return r;
    }
  }
  return null;
}

export function isNearTeamSpawn(
  pos: Vec3,
  team: TeamId,
  mapId: string = DEFAULT_MAP_ID,
  radius = 16,
  mode = 'bomb'
): boolean {
  const spawns = getSpawnPoints(mapId, team, mode);
  const r2 = radius * radius;
  for (const sp of spawns) {
    const dx = pos.x - sp.pos.x;
    const dz = pos.z - sp.pos.z;
    if (dx * dx + dz * dz <= r2) return true;
  }
  return false;
}

export const ARENA_HALF_X = MAPS.de_dust2.arenaHalfX;
export const ARENA_HALF_Z = MAPS.de_dust2.arenaHalfZ;
export const CAPTURE_ZONES = MAPS.de_dust2.captureZones;
export const SPAWN_POINTS = MAPS.de_dust2.spawnPoints;
export const MAP_WAYPOINTS = MAPS.de_dust2.waypoints;
export const MAP_PROPS = MAPS.de_dust2.props;
export const MAP_COLLIDERS = MAPS.de_dust2.colliders;

export function raycastAABB(
  origin: Vec3,
  dir: Vec3,
  box: AABB,
  maxDist: number
): number | null {
  let tmin = 0;
  let tmax = maxDist;

  if (Math.abs(dir.x) < 1e-8) {
    if (origin.x < box.minX || origin.x > box.maxX) return null;
  } else {
    const inv = 1 / dir.x;
    let t1 = (box.minX - origin.x) * inv;
    let t2 = (box.maxX - origin.x) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dir.y) < 1e-8) {
    if (origin.y < box.minY || origin.y > box.maxY) return null;
  } else {
    const inv = 1 / dir.y;
    let t1 = (box.minY - origin.y) * inv;
    let t2 = (box.maxY - origin.y) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  if (Math.abs(dir.z) < 1e-8) {
    if (origin.z < box.minZ || origin.z > box.maxZ) return null;
  } else {
    const inv = 1 / dir.z;
    let t1 = (box.minZ - origin.z) * inv;
    let t2 = (box.maxZ - origin.z) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tmin = Math.max(tmin, t1);
    tmax = Math.min(tmax, t2);
    if (tmin > tmax) return null;
  }

  return tmin >= 0 && tmin <= maxDist ? tmin : null;
}

export function raycastWorld(
  origin: Vec3,
  dir: Vec3,
  maxDist: number,
  mapId: string = DEFAULT_MAP_ID
): number {
  const colliders = getMap(mapId).colliders;
  let closest = maxDist;

  if (hasGrid(mapId)) {
    const step = 0.5;
    // Strict wall & door blocking so bots can never see or shoot through grid walls/doors
    for (let d = 0.75; d < closest - 0.45; d += step) {
      const px = origin.x + dir.x * d;
      const py = origin.y + dir.y * d;
      const pz = origin.z + dir.z * d;
      if (isMapBlocked(mapId, px, pz)) {
        closest = d;
        break;
      }
      const fy = sampleMapFloorY(mapId, px, pz);
      if (fy !== null && py < fy - 0.12) {
        closest = d;
        break;
      }
    }
    return closest;
  }

  if (dir.y < -1e-6 && origin.y > 0) {
    const tGround = -origin.y / dir.y;
    if (tGround >= 0 && tGround < closest) {
      closest = tGround;
    }
  }

  for (let i = 0; i < colliders.length; i++) {
    const t = raycastAABB(origin, dir, colliders[i], closest);
    if (t !== null && t < closest) {
      closest = t;
    }
  }

  return closest;
}

export function raycastPlayerHitbox(
  origin: Vec3,
  dir: Vec3,
  playerPos: Vec3,
  crouching: boolean,
  maxDist: number
): { dist: number; headshot: boolean } | null {
  // Match Godot RemotePlayer3D mannequin height (CHARACTER_SCALE 1.08 -> 2.38m tall)
  const totalH = crouching ? 1.65 : 2.38;
  const headMinY = playerPos.y + totalH - 0.58;
  const headBox: AABB = {
    minX: playerPos.x - 0.44,
    maxX: playerPos.x + 0.44,
    minY: headMinY,
    maxY: playerPos.y + totalH + 0.12,
    minZ: playerPos.z - 0.44,
    maxZ: playerPos.z + 0.44,
  };

  const bodyBox: AABB = {
    minX: playerPos.x - 0.56,
    maxX: playerPos.x + 0.56,
    minY: playerPos.y - 0.08,
    maxY: headMinY + 0.06,
    minZ: playerPos.z - 0.56,
    maxZ: playerPos.z + 0.56,
  };

  const headHit = raycastAABB(origin, dir, headBox, maxDist);
  const bodyHit = raycastAABB(origin, dir, bodyBox, maxDist);

  if (headHit !== null && (bodyHit === null || headHit <= bodyHit + 0.18)) {
    return { dist: headHit, headshot: true };
  }
  if (bodyHit !== null) {
    return { dist: bodyHit, headshot: false };
  }
  return null;
}

export function resolvePlayerCollision(
  pos: Vec3,
  crouching = false,
  radius = PLAYER_RADIUS,
  mapId: string = DEFAULT_MAP_ID
): boolean {
  const map = getMap(mapId);
  const colliders = map.colliders;
  const height = crouching ? PLAYER_CROUCH_HEIGHT : PLAYER_HEIGHT;
  let grounded = false;

  if (pos.y <= 0) {
    pos.y = 0;
    grounded = true;
  }

  const limX = map.arenaHalfX - radius;
  const limZ = map.arenaHalfZ - radius;
  if (pos.x < -limX) pos.x = -limX;
  if (pos.x > limX) pos.x = limX;
  if (pos.z < -limZ) pos.z = -limZ;
  if (pos.z > limZ) pos.z = limZ;

  if (hasGrid(mapId)) {
    const fy = sampleMapFloorY(mapId, pos.x, pos.z);
    if (fy !== null) {
      if (pos.y <= fy + 0.35 || pos.y < 0.5) {
        pos.y = fy;
        grounded = true;
      }
    }
    return grounded;
  }

  for (let iter = 0; iter < 2; iter++) {
    for (let i = 0; i < colliders.length; i++) {
      const b = colliders[i];
      if (b.kind === 'wall') continue;
      if (pos.y >= b.maxY || pos.y + height <= b.minY) continue;

      const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
      const dx = pos.x - closestX;
      const dz = pos.z - closestZ;
      const distSq = dx * dx + dz * dz;

      if (distSq < radius * radius) {
        if (pos.y >= b.maxY - 0.35 && pos.y <= b.maxY) {
          pos.y = b.maxY;
          grounded = true;
          continue;
        }

        const dist = Math.sqrt(distSq);
        if (dist > 1e-5) {
          const push = radius - dist;
          pos.x += (dx / dist) * push;
          pos.z += (dz / dist) * push;
        } else {
          const penLeft = Math.abs(pos.x - b.minX);
          const penRight = Math.abs(b.maxX - pos.x);
          const penFront = Math.abs(pos.z - b.minZ);
          const penBack = Math.abs(b.maxZ - pos.z);
          const minPen = Math.min(penLeft, penRight, penFront, penBack);
          if (minPen === penLeft) pos.x = b.minX - radius;
          else if (minPen === penRight) pos.x = b.maxX + radius;
          else if (minPen === penFront) pos.z = b.minZ - radius;
          else pos.z = b.maxZ + radius;
        }
      }
    }
  }

  return grounded;
}

export function hasLineOfSight(
  from: Vec3,
  to: Vec3,
  mapId: string = DEFAULT_MAP_ID
): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
  if (dist < 0.01) return true;
  const dir: Vec3 = { x: dx / dist, y: dy / dist, z: dz / dist };
  const worldHit = raycastWorld(from, dir, dist, mapId);
  return worldHit >= dist - 0.15;
}
