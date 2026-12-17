import { registerMap, type MapDefinition, type Waypoint } from '../mapData.js';
import { registerMapGrid } from '../mapGrid.js';
import { BAKED_MESH_MAPS } from '../newMapsGrids.js';
import type { AABB, GameMode, MapId } from '../types.js';

function makeBoundaryColliders(half: number, extra: AABB[] = []): AABB[] {
  return [
    { minX: -half - 2, maxX: -half, minY: -2, maxY: 20, minZ: -half - 2, maxZ: half + 2, kind: 'wall' },
    { minX: half, maxX: half + 2, minY: -2, maxY: 20, minZ: -half - 2, maxZ: half + 2, kind: 'wall' },
    { minX: -half, maxX: half, minY: -2, maxY: 20, minZ: -half - 2, maxZ: -half, kind: 'wall' },
    { minX: -half, maxX: half, minY: -2, maxY: 20, minZ: half, maxZ: half + 2, kind: 'wall' },
    ...extra,
  ];
}

function buildWaypointGraph(pts: { x: number; y: number; z: number }[]): Waypoint[] {
  return pts.map((p, idx) => {
    const dists = pts
      .map((other, oi) => ({
        oi,
        d: Math.hypot(other.x - p.x, other.z - p.z),
      }))
      .filter((item) => item.oi !== idx && item.d <= 16.0)
      .sort((a, b) => a.d - b.d)
      .slice(0, 4)
      .map((item) => item.oi);
    return { id: idx, x: p.x, y: p.y, z: p.z, neighbors: dists };
  });
}

function registerBakedMap(
  id: 'cs_assault' | 'fy_snow' | 'dm_lowpoly',
  meta: Omit<
    MapDefinition,
    'id' | 'meshMap' | 'modelPath' | 'modelScale' | 'modelOffset' | 'modelFlipYZ' | 'minimapImage' | 'arenaHalfX' | 'arenaHalfZ' | 'spawnPoints' | 'spawnPointsByMode' | 'waypoints' | 'walls' | 'props' | 'colliders' | 'captureZones'
  > & { allowedModes: GameMode[]; extraColliders?: AABB[] }
): void {
  const b = BAKED_MESH_MAPS[id];
  const half = Number((b.width * 0.5).toFixed(2));
  const sp = { alpha: b.alphaSpawns, omega: b.omegaSpawns };
  const spawnPointsByMode: Partial<Record<GameMode, typeof sp>> = {};
  for (const m of meta.allowedModes) {
    spawnPointsByMode[m] = sp;
  }

  registerMapGrid(id, {
    minX: Math.round(b.originX),
    minZ: Math.round(b.originZ),
    w: b.gridCols,
    h: b.gridRows,
    rows: b.grid,
    blockedChar: '1',
    floorBaseY: 0.0,
    floorStepY: 0.2,
  });

  registerMap({
    id: id as MapId,
    ...meta,
    meshMap: true,
    modelPath: `/assets/maps/${id}.glb`,
    modelScale: 1.0,
    modelOffset: { x: 0, y: 0, z: 0 },
    modelFlipYZ: false,
    minimapImage: `/assets/ui/minimap_${id}.png`,
    arenaHalfX: half,
    arenaHalfZ: half,
    captureZones: [],
    spawnPoints: sp,
    spawnPointsByMode,
    waypoints: buildWaypointGraph(b.waypoints),
    walls: [],
    props: [],
    colliders: makeBoundaryColliders(half, meta.extraColliders ?? []),
  });
}

registerBakedMap('cs_assault', {
  name: 'CS Assault',
  tag: 'KLASİK CS DEPO · SADECE 5v5 TAKTİKSEL',
  description:
    'Efsanevi Counter-Strike cs_assault haritası — Alpha depo içinde savunmada, Omega CT kamyonu ve üst geçitten baskında.',
  allowedModes: ['rounds'],
  ambientSound: 'wind_warm',
  theme: {
    skyStops: [
      [0, '#1f4472'],
      [0.42, '#4f7aa3'],
      [0.8, '#b3c8d9'],
      [1, '#c8cfd6'],
    ],
    fogColor: 11123915,
    fogDensity: 0.0014,
    groundBase: '#6e737a',
    groundDetailA: 'rgba(180,190,200,0.14)',
    groundDetailB: 'rgba(65,70,78,0.16)',
    gridColor: 'rgba(255,255,255,0.04)',
    wallColor: 9211020,
    wallSecondaryColor: 7434609,
    wallDarkColor: 3815994,
    wallCapColor: 10395294,
    sunColor: 16773334,
    sunIntensity: 1.42,
    ambientColor: '#cfdbe6',
    ambientEnergy: 0.84,
    tonemapExposure: 1.12,
    glowIntensity: 0.22,
    ssaoEnabled: true,
    hemiSky: 12177130,
    hemiGround: 6316128,
    minimapBg: '#101822',
  },
  extraColliders: [
    // Invisible barrier across the chain-link fence gate in front of the warehouse
    { minX: -10.3, maxX: -8.9, minY: 0, maxY: 6.0, minZ: -24.2, maxZ: -16.2, kind: 'wall' },
  ],
  lights: [
    { type: 'omni', position: [10.0, 5.4, -18.0], color: '#fff4e2', energy: 4.5, range: 28 },
    { type: 'omni', position: [21.0, 5.4, -19.0], color: '#fff4e2', energy: 4.5, range: 28 },
    { type: 'omni', position: [10.0, 5.4, -30.0], color: '#ffeccf', energy: 4.5, range: 28 },
    { type: 'omni', position: [24.0, 5.4, -29.0], color: '#ffeccf', energy: 4.5, range: 28 },
    { type: 'omni', position: [25.0, 4.8, -18.0], color: '#fff6e8', energy: 4.2, range: 26 },
    { type: 'omni', position: [4.0, 4.2, -21.0], color: '#e6f3ff', energy: 3.6, range: 22 },
    { type: 'omni', position: [18.0, 4.8, 16.0], color: '#fff3e0', energy: 3.8, range: 26 },
    { type: 'omni', position: [6.0, 4.8, 17.0], color: '#fff5e6', energy: 3.8, range: 26 },
    { type: 'omni', position: [-6.0, 4.8, 15.0], color: '#eef6ff', energy: 3.8, range: 26 },
    { type: 'omni', position: [-16.0, 4.8, 12.0], color: '#fff5e6', energy: 3.6, range: 24 },
    { type: 'omni', position: [24.0, 4.8, 10.0], color: '#fff5e6', energy: 3.6, range: 24 },
    { type: 'omni', position: [12.0, 4.8, 22.0], color: '#fff3e0', energy: 3.4, range: 24 },
  ],
  regions: [
    { id: 'warehouse', name: 'DEPO İÇİ (ALPHA / T)', shortLabel: 'DEPO', minX: 1, maxX: 29, minZ: -38, maxZ: -12, color: 'rgba(23,230,178,0.15)' },
    { id: 'bridge', name: 'ÜST GEÇİT & KONTEYNER', shortLabel: 'KÖPRÜ', minX: -26, maxX: 2, minZ: -24, maxZ: 8, color: 'rgba(245,208,97,0.12)' },
    { id: 'ct_street', name: 'CT SOKAĞI (OMEGA / CT)', shortLabel: 'CT SPAWN', minX: 0, maxX: 28, minZ: 5, maxZ: 26, color: 'rgba(255,70,85,0.15)' },
  ],
});

registerBakedMap('fy_snow', {
  name: 'Snow Arena',
  tag: 'CS ICE ARENA · SADECE DEATHMATCH',
  description:
    'Klasik CS fy_iceworld / fy_snow tarzı kar arenası — 4 merkezi taş yapı, siper duvarları ve hızlı Deathmatch çatışması.',
  allowedModes: ['tdm'],
  ambientSound: 'mountain_breeze',
  theme: {
    skyStops: [
      [0, '#1f5799'],
      [0.45, '#78b0e3'],
      [0.82, '#d8eaf7'],
      [1, '#eaf4fb'],
    ],
    fogColor: 14477812,
    fogDensity: 0.0014,
    groundBase: '#dce6ef',
    groundDetailA: 'rgba(255,255,255,0.22)',
    groundDetailB: 'rgba(140,175,205,0.16)',
    gridColor: 'rgba(255,255,255,0.06)',
    wallColor: 12369084,
    wallSecondaryColor: 10395294,
    wallDarkColor: 5263440,
    wallCapColor: 14211288,
    sunColor: 16775404,
    sunIntensity: 1.48,
    hemiSky: 14675963,
    hemiGround: 9807026,
    minimapBg: '#111b27',
  },
  regions: [
    { id: 'alpha_spawn', name: 'KUZEY KAR ÜSSÜ (ALPHA)', shortLabel: 'ALPHA', minX: -20, maxX: 20, minZ: -27, maxZ: -15, color: 'rgba(23,230,178,0.14)' },
    { id: 'mid_snow', name: 'ORTA KAR AVLU', shortLabel: 'ORTA', minX: -18, maxX: 18, minZ: -14, maxZ: 14, color: 'rgba(245,208,97,0.10)' },
    { id: 'omega_spawn', name: 'GÜNEY KAR ÜSSÜ (OMEGA)', shortLabel: 'OMEGA', minX: -20, maxX: 20, minZ: 15, maxZ: 27, color: 'rgba(255,70,85,0.14)' },
  ],
});

registerBakedMap('dm_lowpoly', {
  name: 'Lowpoly Arena',
  tag: 'HIZLI ARENA · SADECE DEATHMATCH',
  description:
    'İki katlı merkez köprü, araç siperleri ve hızlı çatışma hatlarıyla dinamik Lowpoly Deathmatch arenası.',
  allowedModes: ['tdm'],
  ambientSound: 'wind_warm',
  theme: {
    skyStops: [
      [0, '#1e5aa8'],
      [0.44, '#5fa3de'],
      [0.8, '#d8e7f4'],
      [1, '#f2d9bf'],
    ],
    fogColor: 14477038,
    fogDensity: 0.0012,
    groundBase: '#42474f',
    groundDetailA: 'rgba(220,160,90,0.14)',
    groundDetailB: 'rgba(90,105,120,0.14)',
    gridColor: 'rgba(255,255,255,0.05)',
    wallColor: 14258235,
    wallSecondaryColor: 11500338,
    wallDarkColor: 4211785,
    wallCapColor: 15505995,
    sunColor: 16774110,
    sunIntensity: 1.46,
    hemiSky: 14412536,
    hemiGround: 6908265,
    minimapBg: '#131a24',
  },
  lights: [
    { type: 'omni', position: [0, 5.5, 0], color: '#fff0d8', energy: 2.0, range: 24 },
  ],
  regions: [
    { id: 'north_base', name: 'KUZEY ÜSSÜ (ALPHA)', shortLabel: 'ALPHA', minX: -14, maxX: 14, minZ: -27, maxZ: -12, color: 'rgba(23,230,178,0.14)' },
    { id: 'center_bridge', name: 'MERKEZ KÖPRÜ', shortLabel: 'ORTA', minX: -14, maxX: 14, minZ: -11, maxZ: 11, color: 'rgba(245,208,97,0.12)' },
    { id: 'south_base', name: 'GÜNEY ÜSSÜ (OMEGA)', shortLabel: 'OMEGA', minX: -14, maxX: 14, minZ: 12, maxZ: 27, color: 'rgba(255,70,85,0.14)' },
  ],
});
