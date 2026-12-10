import {
  PLAYER_CROUCH_HEIGHT,
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  type AABB,
  type CaptureZoneDef,
  type MapId,
  type MapProp,
  type MapRegion,
  type MapWall,
  type TeamId,
  type Vec3,
} from './types.js';

export interface Waypoint {
  id: number;
  x: number;
  z: number;
  neighbors: number[];
  zone?: 'A' | 'B' | 'C';
}

export interface MapTheme {
  skyStops: [number, string][];
  fogColor: number;
  fogDensity: number;
  groundBase: string;
  groundDetailA: string;
  groundDetailB: string;
  gridColor: string;
  wallColor: number;
  wallSecondaryColor: number;
  wallDarkColor: number;
  wallCapColor: number;
  sunColor: number;
  sunIntensity: number;
  hemiSky: number;
  hemiGround: number;
  minimapBg: string;
}

export interface MapDefinition {
  id: MapId;
  name: string;
  tag: string;
  description: string;
  arenaHalfX: number;
  arenaHalfZ: number;
  theme: MapTheme;
  regions: MapRegion[];
  captureZones: CaptureZoneDef[];
  spawnPoints: Record<TeamId, { pos: Vec3; yaw: number }[]>;
  waypoints: Waypoint[];
  walls: MapWall[];
  props: MapProp[];
  colliders: AABB[];
}

export const DEFAULT_MAP_ID: MapId = 'mars_outpost';

function buildColliders(
  props: MapProp[],
  walls: MapWall[],
  halfX: number,
  halfZ: number
): AABB[] {
  const boxes: AABB[] = [];

  for (const w of walls) {
    boxes.push({
      minX: w.x - w.w / 2,
      maxX: w.x + w.w / 2,
      minY: 0,
      maxY: w.h,
      minZ: w.z - w.d / 2,
      maxZ: w.z + w.d / 2,
      kind: 'building',
    });
  }

  for (const prop of props) {
    if (!prop.collider) continue;
    const [hx, hy, hz] = prop.collider.halfExtents;
    const [px, py, pz] = prop.position;
    const offY = prop.collider.offsetY ?? 0;
    boxes.push({
      minX: px - hx,
      maxX: px + hx,
      minY: py + offY,
      maxY: py + offY + hy,
      minZ: pz - hz,
      maxZ: pz + hz,
      kind: prop.collider.kind ?? 'cover',
    });
  }

  const wallH = 16;
  const wallT = 2;
  boxes.push(
    { minX: -halfX - wallT, maxX: -halfX, minY: 0, maxY: wallH, minZ: -halfZ - wallT, maxZ: halfZ + wallT, kind: 'wall' },
    { minX: halfX, maxX: halfX + wallT, minY: 0, maxY: wallH, minZ: -halfZ - wallT, maxZ: halfZ + wallT, kind: 'wall' },
    { minX: -halfX, maxX: halfX, minY: 0, maxY: wallH, minZ: -halfZ - wallT, maxZ: -halfZ, kind: 'wall' },
    { minX: -halfX, maxX: halfX, minY: 0, maxY: wallH, minZ: halfZ, maxZ: halfZ + wallT, kind: 'wall' }
  );

  return boxes;
}

// =========================================================================
// MAP 1: MARS OUTPOST (136m x 88m — Batı ↔ Doğu Büyük Mars Kolonisi)
// =========================================================================
const MARS_WALLS: MapWall[] = [
  // Alpha & Omega Spawn Courtyard Blast Walls (protect spawns with wide 3-lane exits)
  { id: 'm_a_wall_n', x: -46, z: -14, w: 3, h: 4.8, d: 14, accent: 'secondary' },
  { id: 'm_a_wall_s', x: -46, z: 14, w: 3, h: 4.8, d: 14, accent: 'secondary' },
  { id: 'm_o_wall_n', x: 46, z: -14, w: 3, h: 4.8, d: 14, accent: 'secondary' },
  { id: 'm_o_wall_s', x: 46, z: 14, w: 3, h: 4.8, d: 14, accent: 'secondary' },

  // Long Canyon Dividers separating North Cargo Hangar / Mid Drill Plaza / South Solar Basin
  { id: 'm_div_nw', x: -24, z: -18, w: 18, h: 5.2, d: 3.2, accent: 'primary' },
  { id: 'm_div_ne', x: 24, z: -18, w: 18, h: 5.2, d: 3.2, accent: 'primary' },
  { id: 'm_div_sw', x: -24, z: 18, w: 18, h: 5.2, d: 3.2, accent: 'primary' },
  { id: 'm_div_se', x: 24, z: 18, w: 18, h: 5.2, d: 3.2, accent: 'primary' },

  // Hangar A side bulkheads (North)
  { id: 'm_hangar_w', x: -12, z: -34, w: 3, h: 4.6, d: 12, accent: 'dark' },
  { id: 'm_hangar_e', x: 12, z: -34, w: 3, h: 4.6, d: 12, accent: 'dark' },
];

const MARS_PROPS: MapProp[] = [
  // Spawn pads & HQs
  { id: 'm_pad_a', model: 'landingpad_large.gltf', position: [-58, 0, 0], scale: [5.0, 0.3, 5.0] },
  { id: 'm_pad_o', model: 'landingpad_large.gltf', position: [58, 0, 0], scale: [5.0, 0.3, 5.0] },
  { id: 'm_hq_an', model: 'basemodule_A.gltf', position: [-60, 0, -24], rotationY: 0.4, scale: 3.8, collider: { halfExtents: [3.8, 3.8, 3.8], kind: 'building' } },
  { id: 'm_hq_as', model: 'basemodule_B.gltf', position: [-60, 0, 24], rotationY: -0.4, scale: 3.8, collider: { halfExtents: [3.8, 3.8, 3.8], kind: 'building' } },
  { id: 'm_hq_on', model: 'basemodule_C.gltf', position: [60, 0, -24], rotationY: -0.4, scale: 3.8, collider: { halfExtents: [3.8, 3.8, 3.8], kind: 'building' } },
  { id: 'm_hq_os', model: 'basemodule_D.gltf', position: [60, 0, 24], rotationY: 0.4, scale: 3.8, collider: { halfExtents: [3.8, 3.8, 3.8], kind: 'building' } },

  // Center Mid Drill Plaza (Zone B)
  { id: 'm_mid_pad', model: 'landingpad_large.gltf', position: [0, 0, 0], scale: [6.0, 0.25, 6.0] },
  { id: 'm_mid_drill', model: 'drill_structure.gltf', position: [0, 0, 0], scale: 3.4, collider: { halfExtents: [2.2, 5.5, 2.2], kind: 'building' } },
  { id: 'm_mid_truck_w', model: 'spacetruck_large.gltf', position: [-22, 0, -4], rotationY: 0.4, scale: 4.0, collider: { halfExtents: [1.4, 2.1, 1.5], kind: 'vehicle' } },
  { id: 'm_mid_truck_e', model: 'spacetruck_large.gltf', position: [22, 0, 4], rotationY: Math.PI + 0.4, scale: 4.0, collider: { halfExtents: [1.4, 2.1, 1.5], kind: 'vehicle' } },
  { id: 'm_mid_crate_w', model: 'cargo_A_stacked.gltf', position: [-11, 0, 8], scale: 2.5, collider: { halfExtents: [1.2, 2.5, 1.2], kind: 'cover' } },
  { id: 'm_mid_crate_e', model: 'cargo_B_stacked.gltf', position: [11, 0, -8], scale: 2.5, collider: { halfExtents: [1.2, 2.5, 1.2], kind: 'cover' } },

  // North Cargo Hangar (Zone A)
  { id: 'm_a_pad', model: 'landingpad_small.gltf', position: [0, 0, -32], scale: [4.8, 0.25, 4.8] },
  { id: 'm_a_depot_w', model: 'cargodepot_A.gltf', position: [-34, 0, -32], scale: 3.4, collider: { halfExtents: [3.2, 3.6, 3.2], kind: 'building' } },
  { id: 'm_a_depot_e', model: 'cargodepot_B.gltf', position: [34, 0, -32], rotationY: Math.PI, scale: 3.4, collider: { halfExtents: [3.2, 3.4, 3.2], kind: 'building' } },
  { id: 'm_a_cargo_c', model: 'cargo_A_packed.gltf', position: [-4, 0, -28], scale: 2.6, collider: { halfExtents: [0.68, 1.38, 0.68], kind: 'cover' } },
  { id: 'm_a_cont_c', model: 'containers_A.gltf', position: [5, 0, -35], scale: 3.0, collider: { halfExtents: [0.74, 0.6, 0.74], kind: 'cover' } },

  // South Solar Basin & Tunnels (Zone C)
  { id: 'm_c_pad', model: 'landingpad_small.gltf', position: [0, 0, 32], scale: [4.8, 0.25, 4.8] },
  { id: 'm_c_tun_w', model: 'tunnel_straight_A.gltf', position: [-28, 0, 34], scale: 3.8, collider: { halfExtents: [3.6, 2.7, 1.65], kind: 'building' } },
  { id: 'm_c_tun_e', model: 'tunnel_straight_B.gltf', position: [28, 0, 34], scale: 3.8, collider: { halfExtents: [3.6, 2.7, 1.65], kind: 'building' } },
  { id: 'm_c_lander', model: 'lander_A.gltf', position: [0, 0, 24], scale: 3.1, collider: { halfExtents: [2.0, 3.7, 2.0], kind: 'building' } },
  { id: 'm_c_solar_w', model: 'solarpanel.gltf', position: [-14, 0, 31], rotationY: 0.3, scale: 3.8, collider: { halfExtents: [1.5, 1.4, 0.9], kind: 'cover' } },
  { id: 'm_c_solar_e', model: 'solarpanel.gltf', position: [14, 0, 31], rotationY: -0.3, scale: 3.8, collider: { halfExtents: [1.5, 1.4, 0.9], kind: 'cover' } },
  { id: 'm_c_rock_w', model: 'rocks_A.gltf', position: [-40, 0, 30], scale: 3.8, collider: { halfExtents: [1.9, 1.3, 2.0], kind: 'cover' } },
  { id: 'm_c_rock_e', model: 'rocks_A.gltf', position: [40, 0, 30], scale: 3.8, collider: { halfExtents: [1.9, 1.3, 2.0], kind: 'cover' } },

  // Perimeter Martian scenic backdrop
  { id: 'm_bg_1', model: 'windturbine_tall.gltf', position: [-72, 0, -34], scale: 7 },
  { id: 'm_bg_2', model: 'windturbine_tall.gltf', position: [72, 0, 34], scale: 7 },
  { id: 'm_bg_3', model: 'rocks_B.gltf', position: [0, 0, -54], scale: 11 },
  { id: 'm_bg_4', model: 'rocks_B.gltf', position: [0, 0, 54], scale: 11 },
  { id: 'm_bg_5', model: 'lander_B.gltf', position: [-74, 0, 20], scale: 6 },
  { id: 'm_bg_6', model: 'lander_B.gltf', position: [74, 0, -20], scale: 6 },
];

const MARS_REGIONS: MapRegion[] = [
  { id: 'alpha_hq', name: 'ALPHA ÜSSÜ', shortLabel: 'ALPHA', minX: -68, maxX: -46, minZ: -44, maxZ: 44, color: 'rgba(23, 230, 178, 0.14)' },
  { id: 'omega_hq', name: 'OMEGA ÜSSÜ', shortLabel: 'OMEGA', minX: 46, maxX: 68, minZ: -44, maxZ: 44, color: 'rgba(255, 70, 85, 0.14)' },
  { id: 'site_a', name: 'A · KARGO HANGARI', shortLabel: 'A HANGAR', minX: -18, maxX: 18, minZ: -44, maxZ: -18, color: 'rgba(56, 189, 248, 0.16)', isSite: true },
  { id: 'mid_plaza', name: 'B · SONDAJ MEYDANI', shortLabel: 'B MID', minX: -20, maxX: 20, minZ: -18, maxZ: 18, color: 'rgba(245, 208, 97, 0.14)', isSite: true },
  { id: 'site_c', name: 'C · GÜNEŞ HAVZASI', shortLabel: 'C GÜNEŞ', minX: -18, maxX: 18, minZ: 18, maxZ: 44, color: 'rgba(249, 115, 22, 0.16)', isSite: true },
  { id: 'north_corridor_w', name: 'KUZEY BATI KORİDORU', shortLabel: 'K-BATI', minX: -46, maxX: -18, minZ: -44, maxZ: -18, color: 'rgba(236, 232, 225, 0.05)' },
  { id: 'north_corridor_e', name: 'KUZEY DOĞU KORİDORU', shortLabel: 'K-DOĞU', minX: 18, maxX: 46, minZ: -44, maxZ: -18, color: 'rgba(236, 232, 225, 0.05)' },
  { id: 'south_corridor_w', name: 'GÜNEY BATI TÜNELİ', shortLabel: 'G-BATI', minX: -46, maxX: -18, minZ: 18, maxZ: 44, color: 'rgba(236, 232, 225, 0.05)' },
  { id: 'south_corridor_e', name: 'GÜNEY DOĞU TÜNELİ', shortLabel: 'G-DOĞU', minX: 18, maxX: 46, minZ: 18, maxZ: 44, color: 'rgba(236, 232, 225, 0.05)' },
];

const MARS_WAYPOINTS: Waypoint[] = [
  { id: 0, x: -56, z: 0, neighbors: [1, 2, 3] },
  { id: 1, x: -46, z: -30, neighbors: [0, 4, 2] },
  { id: 2, x: -34, z: 0, neighbors: [0, 1, 3, 5] },
  { id: 3, x: -46, z: 30, neighbors: [0, 2, 6] },
  { id: 4, x: -20, z: -32, neighbors: [1, 7, 5] },
  { id: 5, x: -14, z: 0, neighbors: [2, 4, 6, 8] },
  { id: 6, x: -20, z: 28, neighbors: [3, 5, 9] },
  { id: 7, x: 0, z: -32, neighbors: [4, 10, 8], zone: 'A' },
  { id: 8, x: 0, z: -10, neighbors: [5, 7, 9, 11], zone: 'B' },
  { id: 9, x: 0, z: 34, neighbors: [6, 8, 12], zone: 'C' },
  { id: 10, x: 20, z: -32, neighbors: [7, 13, 11] },
  { id: 11, x: 14, z: 0, neighbors: [8, 10, 12, 14] },
  { id: 12, x: 20, z: 28, neighbors: [9, 11, 15] },
  { id: 13, x: 46, z: -30, neighbors: [10, 16, 14] },
  { id: 14, x: 34, z: 0, neighbors: [11, 13, 15, 16] },
  { id: 15, x: 46, z: 30, neighbors: [12, 14, 16] },
  { id: 16, x: 56, z: 0, neighbors: [13, 14, 15] },
];

// =========================================================================
// MAP 2: ASCENT VILLAGE (136m x 108m — GÜNEY ↔ KUZEY · VALORANT ASCENT + DESKTOP/14 KÖY!)
// Pure lush Mediterranean countryside village — ZERO sci-fi pods!
// Alpha = Güney (Saldırı) | Omega = Kuzey (Savunma)
// A Site (Batı): BigBarn + Silos | Mid (Merkez): TowerWindmill + Well | B Site (Doğu): OpenBarn + WaterTower
// =========================================================================
const ASCENT_WALLS: MapWall[] = [
  // Stone village walls separating A Courtyard (West) from Mid Plaza (Center) — Tree doorway at z = -12
  { id: 'asc_w_a_mid_n', x: -28, z: -32, w: 3.2, h: 4.8, d: 22, accent: 'primary' },
  { id: 'asc_w_a_mid_s', x: -28, z: 12, w: 3.2, h: 4.8, d: 28, accent: 'primary' },
  { id: 'asc_w_amain_w', x: -56, z: 20, w: 20, h: 4.6, d: 3.2, accent: 'secondary' },
  { id: 'asc_w_a_def', x: -48, z: -34, w: 22, h: 4.6, d: 3.2, accent: 'secondary' },

  // Stone village walls separating Mid Plaza from Market & B Site (East)
  { id: 'asc_w_b_mid_n', x: 28, z: -34, w: 3.2, h: 4.8, d: 18, accent: 'primary' },
  { id: 'asc_w_b_mid_c', x: 28, z: 0, w: 3.2, h: 4.8, d: 18, accent: 'primary' },
  { id: 'asc_w_b_mid_s', x: 28, z: 28, w: 3.2, h: 4.8, d: 14, accent: 'primary' },
  { id: 'asc_w_bmain_n', x: 48, z: 20, w: 22, h: 4.6, d: 3.2, accent: 'secondary' },
  { id: 'asc_w_market_s', x: 40, z: -6, w: 14, h: 4.5, d: 2.8, accent: 'dark' },

  // Mid South & North village arch walls
  { id: 'asc_w_mid_sw', x: -16, z: 32, w: 12, h: 4.4, d: 3.0, accent: 'secondary' },
  { id: 'asc_w_mid_se', x: 16, z: 32, w: 12, h: 4.4, d: 3.0, accent: 'secondary' },
  { id: 'asc_w_mid_nw', x: -16, z: -34, w: 12, h: 4.4, d: 3.0, accent: 'secondary' },
  { id: 'asc_w_mid_ne', x: 16, z: -34, w: 12, h: 4.4, d: 3.0, accent: 'secondary' },
];

const ASCENT_PROPS: MapProp[] = [
  // --- MID COURTYARD (Zone B): Iconic Stone Windmill Tower + Village Well + Wooden Fences ---
  {
    id: 'asc_mid_windmill',
    model: 'village/TowerWindmill.obj',
    position: [-12, 0, -14],
    rotationY: 0.4,
    scale: 1.15,
    collider: { halfExtents: [2.6, 11.0, 2.6], kind: 'building' },
  },
  {
    id: 'asc_mid_well',
    model: 'village/Well.obj',
    position: [0, 0, -2],
    scale: 1.35,
    collider: { halfExtents: [0.85, 1.5, 0.85], kind: 'cover' },
  },
  {
    id: 'asc_mid_fence_sw',
    model: 'village/Fence.obj',
    position: [-14, 0, 12],
    rotationY: 0.15,
    scale: 1.0,
    collider: { halfExtents: [2.9, 1.15, 0.3], kind: 'cover' },
  },
  {
    id: 'asc_mid_fence_se',
    model: 'village/Fence2.obj',
    position: [13, 0, 14],
    rotationY: -0.2,
    scale: 1.0,
    collider: { halfExtents: [2.9, 1.18, 0.3], kind: 'cover' },
  },
  {
    id: 'asc_mid_coop',
    model: 'village/ChickenCoop.obj',
    position: [14, 0, -18],
    rotationY: -0.5,
    scale: 1.15,
    collider: { halfExtents: [1.3, 1.9, 1.2], kind: 'cover' },
  },

  // --- A SITE (WEST): Big Red Barn + Silo + Wooden Fence Cover ---
  {
    id: 'asc_a_bigbarn',
    model: 'village/BigBarn.obj',
    position: [-52, 0, -16],
    rotationY: Math.PI / 2,
    scale: 1.0,
    collider: { halfExtents: [3.9, 7.2, 3.7], kind: 'building' },
  },
  {
    id: 'asc_a_silo',
    model: 'village/Silo.obj',
    position: [-40, 0, -2],
    scale: 1.1,
    collider: { halfExtents: [1.9, 9.5, 1.85], kind: 'building' },
  },
  {
    id: 'asc_a_fence',
    model: 'village/Fence2.obj',
    position: [-58, 0, 8],
    rotationY: 0,
    scale: 1.0,
    collider: { halfExtents: [2.9, 1.18, 0.3], kind: 'cover' },
  },
  {
    id: 'asc_a_tree_barn',
    model: 'village/SmallBarn.obj',
    position: [-50, 0, -44],
    rotationY: 0,
    scale: 1.0,
    collider: { halfExtents: [2.9, 4.8, 3.0], kind: 'building' },
  },

  // --- B SITE (EAST) & MARKET: OpenBarn Boathouse + WaterTower + Silo_House + Barn ---
  {
    id: 'asc_b_openbarn',
    model: 'village/OpenBarn.obj',
    position: [56, 0, 6],
    rotationY: -Math.PI / 2,
    scale: 1.05,
    collider: { halfExtents: [3.0, 4.7, 2.9], kind: 'building' },
  },
  {
    id: 'asc_b_watertower',
    model: 'village/WaterTower.obj',
    position: [44, 0, 6],
    scale: 1.15,
    collider: { halfExtents: [1.35, 9.0, 1.35], kind: 'cover' },
  },
  {
    id: 'asc_b_market_barn',
    model: 'village/Barn.obj',
    position: [56, 0, -20],
    rotationY: Math.PI,
    scale: 0.95,
    collider: { halfExtents: [3.6, 5.6, 3.8], kind: 'building' },
  },
  {
    id: 'asc_b_silo_house',
    model: 'village/Silo_House.obj',
    position: [38, 0, -22],
    rotationY: Math.PI / 2,
    scale: 0.95,
    collider: { halfExtents: [1.65, 8.5, 2.45], kind: 'building' },
  },
  {
    id: 'asc_b_main_coop',
    model: 'village/ChickenCoop.obj',
    position: [46, 0, 30],
    rotationY: 0.4,
    scale: 1.15,
    collider: { halfExtents: [1.3, 1.9, 1.2], kind: 'cover' },
  },
  {
    id: 'asc_b_main_fence',
    model: 'village/Fence.obj',
    position: [58, 0, 34],
    rotationY: Math.PI / 2,
    scale: 1.0,
    collider: { halfExtents: [0.3, 1.15, 2.9], kind: 'cover' },
  },

  // --- SOUTH ATTACKER & NORTH DEFENDER VILLAGE LANDMARKS ---
  {
    id: 'asc_att_silo',
    model: 'village/Silo.obj',
    position: [-52, 0, 44],
    scale: 1.15,
    collider: { halfExtents: [2.0, 9.8, 1.95], kind: 'building' },
  },
  {
    id: 'asc_def_windmill',
    model: 'village/Windmill.obj',
    position: [52, 0, -44],
    rotationY: -0.4,
    scale: 1.1,
    collider: { halfExtents: [1.3, 10.5, 1.1], kind: 'building' },
  },

  // Scenic Countryside Village Skyline Outside Perimeter
  { id: 'asc_sky_1', model: 'village/TowerWindmill.obj', position: [-80, 0, -34], rotationY: 0.6, scale: 1.6 },
  { id: 'asc_sky_2', model: 'village/BigBarn.obj', position: [82, 0, 34], rotationY: -0.8, scale: 1.4 },
  { id: 'asc_sky_3', model: 'village/Windmill.obj', position: [-78, 0, 32], scale: 1.5 },
  { id: 'asc_sky_4', model: 'village/WaterTower.obj', position: [80, 0, -28], scale: 1.5 },
  { id: 'asc_sky_5', model: 'village/Silo.obj', position: [-18, 0, -64], scale: 1.4 },
  { id: 'asc_sky_6', model: 'village/Barn.obj', position: [22, 0, 66], rotationY: Math.PI, scale: 1.3 },
];

const ASCENT_REGIONS: MapRegion[] = [
  { id: 'asc_att', name: 'GÜNEY ÇİFTLİK ÜSSÜ (SALDIRI)', shortLabel: 'SALDIRI', minX: -68, maxX: 68, minZ: 34, maxZ: 54, color: 'rgba(23, 230, 178, 0.14)' },
  { id: 'asc_def', name: 'KUZEY KÖY ÜSSÜ (SAVUNMA)', shortLabel: 'SAVUNMA', minX: -68, maxX: 68, minZ: -54, maxZ: -34, color: 'rgba(255, 70, 85, 0.14)' },
  { id: 'asc_site_a', name: 'A BÖLGESİ · BÜYÜK AHIR', shortLabel: 'A AHIR', minX: -68, maxX: -28, minZ: -34, maxZ: 18, color: 'rgba(56, 189, 248, 0.17)', isSite: true },
  { id: 'asc_a_main', name: 'A MAIN · ÇİT GEÇİDİ', shortLabel: 'A MAIN', minX: -68, maxX: -28, minZ: 18, maxZ: 34, color: 'rgba(236, 232, 225, 0.06)' },
  { id: 'asc_mid', name: 'DEĞİRMEN & KUYU MEYDANI (MID)', shortLabel: 'MID KUYU', minX: -28, maxX: 28, minZ: -34, maxZ: 34, color: 'rgba(245, 208, 97, 0.13)', isSite: true },
  { id: 'asc_market', name: 'MARKET & SİLO GEÇİDİ', shortLabel: 'MARKET', minX: 28, maxX: 68, minZ: -34, maxZ: -6, color: 'rgba(168, 85, 247, 0.15)' },
  { id: 'asc_site_b', name: 'B BÖLGESİ · SU KULESİ', shortLabel: 'B KULE', minX: 28, maxX: 68, minZ: -6, maxZ: 20, color: 'rgba(249, 115, 22, 0.17)', isSite: true },
  { id: 'asc_b_main', name: 'B MAIN KORİDORU', shortLabel: 'B MAIN', minX: 28, maxX: 68, minZ: 20, maxZ: 34, color: 'rgba(236, 232, 225, 0.06)' },
];

const ASCENT_SPAWNS: Record<TeamId, { pos: Vec3; yaw: number }[]> = {
  alpha: [
    { pos: { x: 0, y: 0, z: 45 }, yaw: 0 },
    { pos: { x: -10, y: 0, z: 45 }, yaw: 0 },
    { pos: { x: 10, y: 0, z: 45 }, yaw: 0 },
    { pos: { x: -20, y: 0, z: 44 }, yaw: 0 },
    { pos: { x: 20, y: 0, z: 44 }, yaw: 0 },
  ],
  omega: [
    { pos: { x: 0, y: 0, z: -45 }, yaw: Math.PI },
    { pos: { x: 10, y: 0, z: -45 }, yaw: Math.PI },
    { pos: { x: -10, y: 0, z: -45 }, yaw: Math.PI },
    { pos: { x: 20, y: 0, z: -44 }, yaw: Math.PI },
    { pos: { x: -20, y: 0, z: -44 }, yaw: Math.PI },
  ],
};

const ASCENT_WAYPOINTS: Waypoint[] = [
  { id: 0, x: 0, z: 44, neighbors: [1, 2, 3] },
  { id: 1, x: -36, z: 38, neighbors: [0, 4, 2] },
  { id: 2, x: 0, z: 26, neighbors: [0, 1, 3, 5] },
  { id: 3, x: 36, z: 38, neighbors: [0, 2, 6] },
  { id: 4, x: -40, z: 22, neighbors: [1, 7] },
  { id: 5, x: 0, z: 10, neighbors: [2, 8, 11] },
  { id: 6, x: 34, z: 20, neighbors: [3, 9, 5] },
  { id: 7, x: -42, z: -12, neighbors: [4, 10, 8], zone: 'A' },
  { id: 8, x: 0, z: -14, neighbors: [5, 7, 11, 13], zone: 'B' },
  { id: 9, x: 46, z: 14, neighbors: [6, 12], zone: 'C' },
  { id: 10, x: -36, z: -38, neighbors: [7, 13] },
  { id: 11, x: 18, z: -10, neighbors: [5, 8, 12, 14] },
  { id: 12, x: 47, z: -16, neighbors: [9, 11, 15] },
  { id: 13, x: 0, z: -36, neighbors: [8, 10, 14, 16] },
  { id: 14, x: 20, z: -42, neighbors: [11, 13, 15, 16] },
  { id: 15, x: 40, z: -40, neighbors: [12, 14, 16] },
  { id: 16, x: 0, z: -46, neighbors: [13, 14, 15] },
];

// =========================================================================
// MAP 3: DUST FORTRESS (144m x 100m — GÜNEYBATI ↔ KUZEYDOĞU · CS DUST2 ÇÖL KALESİ!)
// Pure arid sandstone desert fortress — ZERO white sci-fi space modules!
// Uses sandstone fortress walls, desert cliffs, crates, trucks, wooden barricades & desert water tower.
// =========================================================================
const DUST_WALLS: MapWall[] = [
  // --- ICONIC DUST2 MID DOUBLE-DOORS (Center X = 0, Z = -12) ---
  { id: 'd2_mid_door_w', x: -12, z: -12, w: 18, h: 6.0, d: 3.6, accent: 'primary' },
  { id: 'd2_mid_door_e', x: 12, z: -12, w: 18, h: 6.0, d: 3.6, accent: 'primary' },

  // --- B TUNNELS FORTRESS CORRIDOR (West Side) ---
  { id: 'd2_btun_wall_e', x: -32, z: 12, w: 3.6, h: 5.8, d: 28, accent: 'secondary' },
  { id: 'd2_btun_wall_n', x: -52, z: -10, w: 20, h: 5.8, d: 3.6, accent: 'secondary' },
  { id: 'd2_bsite_e', x: -30, z: -34, w: 3.6, h: 6.0, d: 20, accent: 'primary' },

  // --- A LONG & LONG DOORS FORTRESS WALLS (East Side) ---
  { id: 'd2_along_div_s', x: 30, z: 20, w: 3.6, h: 6.0, d: 24, accent: 'primary' },
  { id: 'd2_long_door_w', x: 46, z: 12, w: 14, h: 5.4, d: 3.6, accent: 'dark' },
  { id: 'd2_short_div', x: 30, z: -14, w: 3.6, h: 5.8, d: 22, accent: 'secondary' },
  // Short A sandstone bastion wall
  { id: 'd2_short_bastion', x: 18, z: -26, w: 7.0, h: 4.8, d: 6.0, accent: 'primary' },

  // --- SUICIDE / T-SPAWN STEP WALLS (South) ---
  { id: 'd2_t_wall_w', x: -16, z: 30, w: 14, h: 4.8, d: 3.2, accent: 'dark' },
  { id: 'd2_t_wall_e', x: 14, z: 30, w: 14, h: 4.8, d: 3.2, accent: 'dark' },
];

const DUST_PROPS: MapProp[] = [
  // --- MID DOORS, XBOX & PALM (Zone B) ---
  { id: 'd2_xbox', model: 'cargo_A_stacked.gltf', position: [6, 0, 0], scale: 2.5, collider: { halfExtents: [1.22, 2.5, 1.22], kind: 'cover' } },
  { id: 'd2_palm', model: 'cargo_B_packed.gltf', position: [-10, 0, 14], scale: 2.6, collider: { halfExtents: [0.68, 1.38, 0.68], kind: 'cover' } },
  { id: 'd2_ct_mid_crate', model: 'cargo_A_packed.gltf', position: [-6, 0, -26], scale: 2.5, collider: { halfExtents: [0.64, 1.32, 0.64], kind: 'cover' } },
  { id: 'd2_mid_barricade', model: 'village/Fence.obj', position: [-16, 0, -24], rotationY: 0.25, scale: 1.0, collider: { halfExtents: [2.9, 1.15, 0.3], kind: 'cover' } },

  // --- A SITE (North-East) & A LONG (East) ---
  { id: 'd2_a_boxes', model: 'cargo_B_stacked.gltf', position: [48, 0, -30], scale: 2.6, collider: { halfExtents: [1.26, 2.6, 1.26], kind: 'cover' } },
  { id: 'd2_a_goose_tower', model: 'village/WaterTower.obj', position: [62, 0, -42], scale: 1.2, collider: { halfExtents: [1.4, 9.4, 1.4], kind: 'building' } },
  { id: 'd2_long_car', model: 'spacetruck_large.gltf', position: [56, 0, -6], rotationY: 0.4, scale: 4.0, collider: { halfExtents: [1.4, 2.1, 1.5], kind: 'vehicle' } },
  { id: 'd2_long_pit', model: 'rocks_A.gltf', position: [60, 0, 26], scale: 4.0, collider: { halfExtents: [2.0, 1.4, 2.1], kind: 'cover' } },
  { id: 'd2_long_blue', model: 'cargo_A_packed.gltf', position: [42, 0, 2], scale: 2.6, collider: { halfExtents: [0.68, 1.38, 0.68], kind: 'cover' } },
  { id: 'd2_long_fence', model: 'village/Fence2.obj', position: [38, 0, -38], rotationY: 0, scale: 1.0, collider: { halfExtents: [2.9, 1.18, 0.3], kind: 'cover' } },

  // --- B SITE (North-West) & B TUNNELS (West) ---
  { id: 'd2_b_car', model: 'spacetruck.gltf', position: [-42, 0, -24], rotationY: -0.6, scale: 4.2, collider: { halfExtents: [1.25, 2.0, 1.55], kind: 'vehicle' } },
  { id: 'd2_b_boxes', model: 'cargo_A_stacked.gltf', position: [-54, 0, -34], scale: 2.6, collider: { halfExtents: [1.26, 2.6, 1.26], kind: 'cover' } },
  { id: 'd2_b_back_silo', model: 'village/Silo.obj', position: [-62, 0, -42], scale: 1.15, collider: { halfExtents: [2.0, 9.8, 1.95], kind: 'building' } },
  { id: 'd2_btun_rock', model: 'rocks_A.gltf', position: [-56, 0, 8], rotationY: 0.7, scale: 4.0, collider: { halfExtents: [2.0, 1.4, 2.1], kind: 'cover' } },
  { id: 'd2_btun_crate', model: 'cargo_B_packed.gltf', position: [-44, 0, 22], scale: 2.6, collider: { halfExtents: [0.68, 1.38, 0.68], kind: 'cover' } },
  { id: 'd2_b_well', model: 'village/Well.obj', position: [-60, 0, -20], scale: 1.3, collider: { halfExtents: [0.85, 1.45, 0.85], kind: 'cover' } },

  // Desert Canyon Cliff Backdrop
  { id: 'd2_bg_1', model: 'rocks_B.gltf', position: [-84, 0, -36], scale: 12 },
  { id: 'd2_bg_2', model: 'rocks_B.gltf', position: [84, 0, 36], scale: 12 },
  { id: 'd2_bg_3', model: 'rocks_A.gltf', position: [0, 0, -64], scale: 11 },
  { id: 'd2_bg_4', model: 'rocks_A.gltf', position: [0, 0, 64], scale: 11 },
  { id: 'd2_bg_5', model: 'village/Windmill.obj', position: [-82, 0, 22], scale: 1.6 },
  { id: 'd2_bg_6', model: 'village/WaterTower.obj', position: [84, 0, -28], scale: 1.6 },
];

const DUST_REGIONS: MapRegion[] = [
  { id: 'd2_tspawn', name: 'T-SPAWN (GÜNEYBATI)', shortLabel: 'T-SPAWN', minX: -72, maxX: 0, minZ: 30, maxZ: 50, color: 'rgba(23, 230, 178, 0.14)' },
  { id: 'd2_ctspawn', name: 'CT-SPAWN (KUZEY)', shortLabel: 'CT-SPAWN', minX: -30, maxX: 30, minZ: -50, maxZ: -30, color: 'rgba(255, 70, 85, 0.14)' },
  { id: 'd2_site_a', name: 'A BÖLGESİ · GOOSE', shortLabel: 'A SITE', minX: 30, maxX: 72, minZ: -50, maxZ: -16, color: 'rgba(56, 189, 248, 0.17)', isSite: true },
  { id: 'd2_a_long', name: 'A LONG & LONG KAPILARI', shortLabel: 'A LONG', minX: 30, maxX: 72, minZ: -16, maxZ: 50, color: 'rgba(245, 208, 97, 0.12)' },
  { id: 'd2_mid', name: 'ORTA KAPILAR (MID & XBOX)', shortLabel: 'MID DOORS', minX: -30, maxX: 30, minZ: -30, maxZ: 30, color: 'rgba(245, 208, 97, 0.15)', isSite: true },
  { id: 'd2_site_b', name: 'B BÖLGESİ · B ARAÇ', shortLabel: 'B SITE', minX: -72, maxX: -30, minZ: -50, maxZ: -10, color: 'rgba(249, 115, 22, 0.17)', isSite: true },
  { id: 'd2_b_tunnels', name: 'B TÜNELLERİ', shortLabel: 'B TÜNEL', minX: -72, maxX: -30, minZ: -10, maxZ: 30, color: 'rgba(168, 85, 247, 0.12)' },
];

const DUST_SPAWNS: Record<TeamId, { pos: Vec3; yaw: number }[]> = {
  // Alpha (T-Spawn South-West facing North-East)
  alpha: [
    { pos: { x: -36, y: 0, z: 42 }, yaw: -0.4 },
    { pos: { x: -46, y: 0, z: 42 }, yaw: -0.3 },
    { pos: { x: -26, y: 0, z: 42 }, yaw: -0.4 },
    { pos: { x: -54, y: 0, z: 40 }, yaw: 0 },
    { pos: { x: -16, y: 0, z: 42 }, yaw: -0.5 },
  ],
  // Omega (CT-Spawn North facing South)
  omega: [
    { pos: { x: 8, y: 0, z: -42 }, yaw: Math.PI },
    { pos: { x: -2, y: 0, z: -42 }, yaw: Math.PI },
    { pos: { x: 18, y: 0, z: -42 }, yaw: Math.PI },
    { pos: { x: -12, y: 0, z: -42 }, yaw: Math.PI },
    { pos: { x: 26, y: 0, z: -40 }, yaw: Math.PI },
  ],
};

const DUST_WAYPOINTS: Waypoint[] = [
  // T-Spawn & South
  { id: 0, x: -36, z: 40, neighbors: [1, 2, 3] },
  { id: 1, x: -44, z: 12, neighbors: [0, 4, 5] },
  { id: 2, x: 0, z: 36, neighbors: [0, 3, 6] },
  { id: 3, x: 42, z: 36, neighbors: [0, 2, 7] },
  // B Tunnels & B Site
  { id: 4, x: -38, z: -12, neighbors: [1, 8, 5] },
  { id: 5, x: -20, z: 4, neighbors: [1, 4, 6] },
  // Mid & Xbox & Mid Doors
  { id: 6, x: 0, z: 4, neighbors: [2, 5, 9], zone: 'B' },
  // A Long
  { id: 7, x: 60, z: 10, neighbors: [3, 10] },
  // B Site North-West
  { id: 8, x: -48, z: -28, neighbors: [4, 11], zone: 'C' },
  // Mid Doors North & CT Mid
  { id: 9, x: 0, z: -24, neighbors: [6, 11, 12, 13] },
  // A Long North -> A Site
  { id: 10, x: 46, z: -14, neighbors: [7, 14] },
  // CT Spawn -> B Link
  { id: 11, x: -16, z: -38, neighbors: [8, 9, 13] },
  // Short A
  { id: 12, x: 24, z: -36, neighbors: [9, 13, 14] },
  // CT Spawn Center
  { id: 13, x: 8, z: -40, neighbors: [9, 11, 12] },
  // A Site North-East
  { id: 14, x: 52, z: -36, neighbors: [10, 12], zone: 'A' },
];

export const MAPS: Record<MapId, MapDefinition> = {
  mars_outpost: {
    id: 'mars_outpost',
    name: 'Mars Outpost',
    tag: 'KLASİK 3 KORİDOR · 136×88m',
    description: 'Büyük Kızıl Mars kolonisi: Kargo Hangarı, Sondaj Meydanı ve Güneş Havzası.',
    arenaHalfX: 68,
    arenaHalfZ: 44,
    theme: {
      skyStops: [
        [0.0, '#1e1b3a'],
        [0.32, '#5c3352'],
        [0.55, '#b85442'],
        [0.75, '#e28454'],
        [1.0, '#c6683b'],
      ],
      fogColor: 0xd97d54,
      fogDensity: 0.0052,
      groundBase: '#cf6c3e',
      groundDetailA: 'rgba(235, 138, 86, 0.14)',
      groundDetailB: 'rgba(138, 56, 28, 0.14)',
      gridColor: 'rgba(255, 220, 190, 0.06)',
      wallColor: 0xb95830,
      wallSecondaryColor: 0x8f4326,
      wallDarkColor: 0x3b4252,
      wallCapColor: 0x1e293b,
      sunColor: 0xfff1dc,
      sunIntensity: 1.9,
      hemiSky: 0xffdfc8,
      hemiGround: 0x8f4324,
      minimapBg: '#0f1923',
    },
    regions: MARS_REGIONS,
    captureZones: [
      { id: 'A', label: 'A · Kargo Hangarı', position: { x: 0, y: 0, z: -32 }, radius: 6.0 },
      { id: 'B', label: 'B · Güney Havza', position: { x: 0, y: 0, z: 32 }, radius: 6.2 },
      { id: 'C', label: 'C · Sondaj Meydanı', position: { x: 0, y: 0, z: -10 }, radius: 6.0 },
    ],
    spawnPoints: {
      alpha: [
        { pos: { x: -58, y: 0, z: 0 }, yaw: -Math.PI / 2 },
        { pos: { x: -57, y: 0, z: -8 }, yaw: -Math.PI / 2 },
        { pos: { x: -57, y: 0, z: 8 }, yaw: -Math.PI / 2 },
        { pos: { x: -54, y: 0, z: -16 }, yaw: -Math.PI / 2 },
        { pos: { x: -54, y: 0, z: 16 }, yaw: -Math.PI / 2 },
      ],
      omega: [
        { pos: { x: 58, y: 0, z: 0 }, yaw: Math.PI / 2 },
        { pos: { x: 57, y: 0, z: 8 }, yaw: Math.PI / 2 },
        { pos: { x: 57, y: 0, z: -8 }, yaw: Math.PI / 2 },
        { pos: { x: 54, y: 0, z: 16 }, yaw: Math.PI / 2 },
        { pos: { x: 54, y: 0, z: -16 }, yaw: Math.PI / 2 },
      ],
    },
    waypoints: MARS_WAYPOINTS,
    walls: MARS_WALLS,
    props: MARS_PROPS,
    colliders: buildColliders(MARS_PROPS, MARS_WALLS, 68, 44),
  },

  ascent_station: {
    id: 'ascent_station',
    name: 'Ascent Village',
    tag: 'VALORANT TARZI · YEŞİL KÖY · 136×108m',
    description: 'Yeşil Akdeniz köyü (14. klasör): Değirmen Kulesi, Kuyu Meydanı (Mid), Büyük Ahır (A), Market ve Su Kulesi (B).',
    arenaHalfX: 68,
    arenaHalfZ: 54,
    theme: {
      skyStops: [
        [0.0, '#135496'],
        [0.36, '#3f93db'],
        [0.68, '#9fd4f5'],
        [0.88, '#eef6fa'],
        [1.0, '#d9ead3'],
      ],
      fogColor: 0xb9dced,
      fogDensity: 0.0028,
      groundBase: '#638c49',
      groundDetailA: 'rgba(130, 178, 88, 0.22)',
      groundDetailB: 'rgba(72, 108, 52, 0.2)',
      gridColor: 'rgba(210, 224, 188, 0.07)',
      wallColor: 0xd9cbb4,
      wallSecondaryColor: 0xb89f82,
      wallDarkColor: 0x7a4838,
      wallCapColor: 0x8f3a2e,
      sunColor: 0xfffaf0,
      sunIntensity: 2.25,
      hemiSky: 0xe0f2fe,
      hemiGround: 0x4d7339,
      minimapBg: '#122419',
    },
    regions: ASCENT_REGIONS,
    captureZones: [
      { id: 'A', label: 'A · Batı Kanadı', position: { x: -48, y: 0, z: 0 }, radius: 6.2 },
      { id: 'B', label: 'B · Doğu Kanadı', position: { x: 48, y: 0, z: 0 }, radius: 6.2 },
      { id: 'C', label: 'C · Değirmen Meydanı', position: { x: 0, y: 0, z: -12 }, radius: 6.5 },
    ],
    spawnPoints: ASCENT_SPAWNS,
    waypoints: ASCENT_WAYPOINTS,
    walls: ASCENT_WALLS,
    props: ASCENT_PROPS,
    colliders: buildColliders(ASCENT_PROPS, ASCENT_WALLS, 68, 54),
  },

  dust_colony: {
    id: 'dust_colony',
    name: 'Dust Fortress',
    tag: 'CS DUST2 TARZI · ÇÖL KALESİ · 144×100m',
    description: 'Altın kumtaşı CS Dust2 kalesi: A Long, Çift Kapılı Orta Kapılar (Mid & Xbox), B Tünelleri ve A/B Bölgeleri.',
    arenaHalfX: 72,
    arenaHalfZ: 50,
    theme: {
      skyStops: [
        [0.0, '#27578a'],
        [0.36, '#6d9ec2'],
        [0.66, '#dfd9c4'],
        [0.86, '#f4dba9'],
        [1.0, '#e3c083'],
      ],
      fogColor: 0xe6cb96,
      fogDensity: 0.0044,
      groundBase: '#dfbc7e',
      groundDetailA: 'rgba(250, 228, 182, 0.22)',
      groundDetailB: 'rgba(171, 128, 68, 0.18)',
      gridColor: 'rgba(110, 82, 46, 0.06)',
      wallColor: 0xc9a368,
      wallSecondaryColor: 0xa67e46,
      wallDarkColor: 0x6b5336,
      wallCapColor: 0x8a6536,
      sunColor: 0xfff3d4,
      sunIntensity: 2.3,
      hemiSky: 0xfff1d6,
      hemiGround: 0xa68049,
      minimapBg: '#1c170f',
    },
    regions: DUST_REGIONS,
    captureZones: [
      { id: 'A', label: 'A · Doğu Kanadı (A)', position: { x: 44, y: 0, z: 30 }, radius: 6.2 },
      { id: 'B', label: 'B · Batı Kanadı (B)', position: { x: -50, y: 0, z: -18 }, radius: 6.2 },
      { id: 'C', label: 'C · Orta Kapılar (Mid)', position: { x: 0, y: 0, z: 2 }, radius: 6.0 },
    ],
    spawnPoints: DUST_SPAWNS,
    waypoints: DUST_WAYPOINTS,
    walls: DUST_WALLS,
    props: DUST_PROPS,
    colliders: buildColliders(DUST_PROPS, DUST_WALLS, 72, 50),
  },
  facility_bunker: {"id": "facility_bunker", "name": "Kapalı Tesis", "tag": "YERALTI ÜSSÜ", "description": "Tavanlı yeraltı tesisinde odalar, koridorlar ve yakın mesafe C4 operasyonları.", "arenaHalfX": 54, "arenaHalfZ": 42, "theme": {"skyStops": [[0, "#0d131a"], [0.5, "#151f2b"], [1, "#1d2936"]], "fogColor": 1975856, "fogDensity": 0.0055, "groundBase": "#49525c", "groundDetailA": "rgba(130, 145, 160, 0.16)", "groundDetailB": "rgba(38, 44, 52, 0.22)", "gridColor": "rgba(210, 225, 240, 0.08)", "wallColor": 7042692, "wallSecondaryColor": 5397608, "wallDarkColor": 3094338, "wallCapColor": 1975340, "sunColor": 14412542, "sunIntensity": 0.4, "hemiSky": 13358561, "hemiGround": 3359061, "minimapBg": "#18212b"}, "regions": [{"id": "fac_alpha", "name": "ALPHA BRİFİNG ODASI", "shortLabel": "ALPHA", "minX": -54, "maxX": -32, "minZ": -42, "maxZ": 42, "color": "rgba(23, 230, 178, 0.14)"}, {"id": "fac_omega", "name": "OMEGA KOMUTA ODASI", "shortLabel": "OMEGA", "minX": 32, "maxX": 54, "minZ": -42, "maxZ": 42, "color": "rgba(255, 70, 85, 0.14)"}, {"id": "fac_site_a", "name": "A BÖLGESİ (REAKTÖR ODASI)", "shortLabel": "A BÖLGESİ", "minX": -8, "maxX": 32, "minZ": -42, "maxZ": -16, "color": "rgba(255, 176, 32, 0.16)"}, {"id": "fac_site_b", "name": "B BÖLGESİ (KARGO HANGARI)", "shortLabel": "B BÖLGESİ", "minX": -8, "maxX": 32, "minZ": 16, "maxZ": 42, "color": "rgba(255, 176, 32, 0.16)"}, {"id": "fac_mid", "name": "MERKEZ ATRİYUM", "shortLabel": "MERKEZ", "minX": -32, "maxX": 32, "minZ": -16, "maxZ": 16, "color": "rgba(148, 163, 184, 0.12)"}], "captureZones": [{"id": "A", "label": "A BÖLGESİ", "position": {"x": 0, "y": 0, "z": -30}, "radius": 6.4}, {"id": "B", "label": "B BÖLGESİ", "position": {"x": 0, "y": 0, "z": 30}, "radius": 6.4}, {"id": "C", "label": "MERKEZ", "position": {"x": 0, "y": 0, "z": 2}, "radius": 6.0}], "spawnPoints": {"alpha": [{"pos": {"x": -46, "y": 0, "z": 0}, "yaw": -1.5708}, {"pos": {"x": -46, "y": 0, "z": -10}, "yaw": -1.5708}, {"pos": {"x": -46, "y": 0, "z": 10}, "yaw": -1.5708}, {"pos": {"x": -42, "y": 0, "z": -18}, "yaw": -1.5708}, {"pos": {"x": -42, "y": 0, "z": 18}, "yaw": -1.5708}], "omega": [{"pos": {"x": 46, "y": 0, "z": 0}, "yaw": 1.5708}, {"pos": {"x": 46, "y": 0, "z": -10}, "yaw": 1.5708}, {"pos": {"x": 46, "y": 0, "z": 10}, "yaw": 1.5708}, {"pos": {"x": 42, "y": 0, "z": -18}, "yaw": 1.5708}, {"pos": {"x": 42, "y": 0, "z": 18}, "yaw": 1.5708}]}, "waypoints": [{"id": 0, "x": -44, "z": 0, "neighbors": [1, 2, 3]}, {"id": 1, "x": -42, "z": -28, "neighbors": [0, 4]}, {"id": 2, "x": -24, "z": 0, "neighbors": [0, 5, 6]}, {"id": 3, "x": -42, "z": 28, "neighbors": [0, 8]}, {"id": 4, "x": -20, "z": -29, "neighbors": [1, 5, 9]}, {"id": 5, "x": -14, "z": -12, "neighbors": [2, 4, 7, 10]}, {"id": 6, "x": -14, "z": 12, "neighbors": [2, 7, 8, 11]}, {"id": 7, "x": 0, "z": 2, "neighbors": [5, 6, 10, 11], "zone": "C"}, {"id": 8, "x": -20, "z": 29, "neighbors": [3, 6, 13]}, {"id": 9, "x": 0, "z": -30, "neighbors": [4, 10, 14], "zone": "A"}, {"id": 10, "x": 12, "z": -10, "neighbors": [5, 7, 9, 12]}, {"id": 11, "x": 12, "z": 10, "neighbors": [6, 7, 12, 13]}, {"id": 12, "x": 24, "z": 0, "neighbors": [10, 11, 15]}, {"id": 13, "x": 0, "z": 30, "neighbors": [8, 11, 16], "zone": "B"}, {"id": 14, "x": 42, "z": -28, "neighbors": [9, 15]}, {"id": 15, "x": 44, "z": 0, "neighbors": [12, 14, 16]}, {"id": 16, "x": 42, "z": 28, "neighbors": [13, 15]}], "walls": [{"id": "fac_w_a1", "x": -32, "z": -38, "w": 2.2, "h": 5.8, "d": 8, "accent": "primary"}, {"id": "fac_w_a2", "x": -32, "z": -14, "w": 2.2, "h": 5.8, "d": 16, "accent": "primary"}, {"id": "fac_w_a3", "x": -32, "z": 14, "w": 2.2, "h": 5.8, "d": 16, "accent": "primary"}, {"id": "fac_w_a4", "x": -32, "z": 38, "w": 2.2, "h": 5.8, "d": 8, "accent": "primary"}, {"id": "fac_w_o1", "x": 32, "z": -38, "w": 2.2, "h": 5.8, "d": 8, "accent": "primary"}, {"id": "fac_w_o2", "x": 32, "z": -14, "w": 2.2, "h": 5.8, "d": 16, "accent": "primary"}, {"id": "fac_w_o3", "x": 32, "z": 14, "w": 2.2, "h": 5.8, "d": 16, "accent": "primary"}, {"id": "fac_w_o4", "x": 32, "z": 38, "w": 2.2, "h": 5.8, "d": 8, "accent": "primary"}, {"id": "fac_w_n1", "x": -27, "z": -18, "w": 10, "h": 5.8, "d": 2.2, "accent": "secondary"}, {"id": "fac_w_n2", "x": -9, "z": -18, "w": 6, "h": 5.8, "d": 2.2, "accent": "secondary"}, {"id": "fac_w_n3", "x": 24, "z": -18, "w": 14, "h": 5.8, "d": 2.2, "accent": "secondary"}, {"id": "fac_w_s1", "x": -27, "z": 18, "w": 10, "h": 5.8, "d": 2.2, "accent": "secondary"}, {"id": "fac_w_s2", "x": -2, "z": 18, "w": 20, "h": 5.8, "d": 2.2, "accent": "secondary"}, {"id": "fac_w_s3", "x": 24, "z": 18, "w": 14, "h": 5.8, "d": 2.2, "accent": "secondary"}, {"id": "fac_w_mid_w", "x": -8, "z": 0, "w": 2.2, "h": 5.8, "d": 10, "accent": "dark"}, {"id": "fac_w_mid_e", "x": 8, "z": 0, "w": 2.2, "h": 5.8, "d": 10, "accent": "dark"}, {"id": "fac_w_site_a", "x": 5, "z": -33, "w": 2.2, "h": 5.8, "d": 12, "accent": "dark"}, {"id": "fac_w_site_b", "x": 5, "z": 33, "w": 2.2, "h": 5.8, "d": 12, "accent": "dark"}], "props": [], "colliders": [{"minX": -56.6, "maxX": -54.0, "minY": 0, "maxY": 5.8, "minZ": -44.6, "maxZ": 44.6, "kind": "wall"}, {"minX": 54.0, "maxX": 56.6, "minY": 0, "maxY": 5.8, "minZ": -44.6, "maxZ": 44.6, "kind": "wall"}, {"minX": -54.0, "maxX": 54.0, "minY": 0, "maxY": 5.8, "minZ": -44.6, "maxZ": -42.0, "kind": "wall"}, {"minX": -54.0, "maxX": 54.0, "minY": 0, "maxY": 5.8, "minZ": 42.0, "maxZ": 44.6, "kind": "wall"}, {"minX": -33.1, "maxX": -30.9, "minY": 0, "maxY": 5.8, "minZ": -42.0, "maxZ": -34.0, "kind": "building"}, {"minX": -33.1, "maxX": -30.9, "minY": 0, "maxY": 5.8, "minZ": -22.0, "maxZ": -6.0, "kind": "building"}, {"minX": -33.1, "maxX": -30.9, "minY": 0, "maxY": 5.8, "minZ": 6.0, "maxZ": 22.0, "kind": "building"}, {"minX": -33.1, "maxX": -30.9, "minY": 0, "maxY": 5.8, "minZ": 34.0, "maxZ": 42.0, "kind": "building"}, {"minX": 30.9, "maxX": 33.1, "minY": 0, "maxY": 5.8, "minZ": -42.0, "maxZ": -34.0, "kind": "building"}, {"minX": 30.9, "maxX": 33.1, "minY": 0, "maxY": 5.8, "minZ": -22.0, "maxZ": -6.0, "kind": "building"}, {"minX": 30.9, "maxX": 33.1, "minY": 0, "maxY": 5.8, "minZ": 6.0, "maxZ": 22.0, "kind": "building"}, {"minX": 30.9, "maxX": 33.1, "minY": 0, "maxY": 5.8, "minZ": 34.0, "maxZ": 42.0, "kind": "building"}, {"minX": -32.0, "maxX": -22.0, "minY": 0, "maxY": 5.8, "minZ": -19.1, "maxZ": -16.9, "kind": "building"}, {"minX": -12.0, "maxX": -6.0, "minY": 0, "maxY": 5.8, "minZ": -19.1, "maxZ": -16.9, "kind": "building"}, {"minX": 17.0, "maxX": 31.0, "minY": 0, "maxY": 5.8, "minZ": -19.1, "maxZ": -16.9, "kind": "building"}, {"minX": -32.0, "maxX": -22.0, "minY": 0, "maxY": 5.8, "minZ": 16.9, "maxZ": 19.1, "kind": "building"}, {"minX": -12.0, "maxX": 8.0, "minY": 0, "maxY": 5.8, "minZ": 16.9, "maxZ": 19.1, "kind": "building"}, {"minX": 17.0, "maxX": 31.0, "minY": 0, "maxY": 5.8, "minZ": 16.9, "maxZ": 19.1, "kind": "building"}, {"minX": -9.1, "maxX": -6.9, "minY": 0, "maxY": 5.8, "minZ": -5.0, "maxZ": 5.0, "kind": "building"}, {"minX": 6.9, "maxX": 9.1, "minY": 0, "maxY": 5.8, "minZ": -5.0, "maxZ": 5.0, "kind": "building"}, {"minX": 3.9, "maxX": 6.1, "minY": 0, "maxY": 5.8, "minZ": -39.0, "maxZ": -27.0, "kind": "building"}, {"minX": 3.9, "maxX": 6.1, "minY": 0, "maxY": 5.8, "minZ": 27.0, "maxZ": 39.0, "kind": "building"}, {"minX": -20.38, "maxX": -19.62, "minY": 0, "maxY": 5.24, "minZ": -10.38, "maxZ": -9.62, "kind": "building"}, {"minX": -20.38, "maxX": -19.62, "minY": 0, "maxY": 5.24, "minZ": 9.62, "maxZ": 10.38, "kind": "building"}, {"minX": 19.62, "maxX": 20.38, "minY": 0, "maxY": 5.24, "minZ": -10.38, "maxZ": -9.62, "kind": "building"}, {"minX": 19.62, "maxX": 20.38, "minY": 0, "maxY": 5.24, "minZ": 9.62, "maxZ": 10.38, "kind": "building"}, {"minX": -51.08, "maxX": -48.92, "minY": 0, "maxY": 1.06, "minZ": -29.62, "maxZ": -26.38, "kind": "cover"}, {"minX": -51.59, "maxX": -50.41, "minY": 0, "maxY": 2.15, "minZ": -7.22, "maxZ": -4.83, "kind": "cover"}, {"minX": -50.81, "maxX": -49.07, "minY": 0, "maxY": 1.31, "minZ": 12.38, "maxZ": 15.62, "kind": "cover"}, {"minX": 50.33, "maxX": 50.97, "minY": 0, "maxY": 0.88, "minZ": -9.26, "maxZ": -6.74, "kind": "cover"}, {"minX": 50.41, "maxX": 51.59, "minY": 0, "maxY": 2.15, "minZ": 6.83, "maxZ": 9.22, "kind": "cover"}, {"minX": 48.92, "maxX": 51.08, "minY": 0, "maxY": 1.06, "minZ": 26.38, "maxZ": 29.62, "kind": "cover"}, {"minX": -1.55, "maxX": 1.55, "minY": 0, "maxY": 1.02, "minZ": -7.04, "maxZ": -4.96, "kind": "cover"}, {"minX": -1.55, "maxX": 1.55, "minY": 0, "maxY": 1.26, "minZ": 10.11, "maxZ": 11.77, "kind": "cover"}, {"minX": -15.45, "maxX": -14.55, "minY": 0, "maxY": 0.99, "minZ": -0.45, "maxZ": 0.47, "kind": "cover"}, {"minX": 14.41, "maxX": 15.59, "minY": 0, "maxY": 0.77, "minZ": -0.4, "maxZ": 0.41, "kind": "cover"}, {"minX": 15.42, "maxX": 16.58, "minY": 0, "maxY": 0.43, "minZ": -35.59, "maxZ": -34.41, "kind": "cover"}, {"minX": 23.46, "maxX": 24.54, "minY": 0, "maxY": 1.06, "minZ": -26.54, "maxZ": -25.46, "kind": "cover"}, {"minX": 24.96, "maxX": 26.04, "minY": 0, "maxY": 1.06, "minZ": -27.04, "maxZ": -25.96, "kind": "cover"}, {"minX": -11.35, "maxX": -8.65, "minY": 0, "maxY": 0.95, "minZ": -38.96, "maxZ": -38.29, "kind": "cover"}, {"minX": -25.26, "maxX": -22.68, "minY": 0, "maxY": 2.31, "minZ": -39.63, "maxZ": -38.37, "kind": "cover"}, {"minX": 14.13, "maxX": 17.87, "minY": 0, "maxY": 0.4, "minZ": 33.13, "maxZ": 36.87, "kind": "cover"}, {"minX": 24.41, "maxX": 25.59, "minY": 0, "maxY": 0.43, "minZ": 25.41, "maxZ": 26.59, "kind": "cover"}, {"minX": 9.46, "maxX": 10.54, "minY": 0, "maxY": 1.06, "minZ": 25.46, "maxZ": 26.54, "kind": "cover"}, {"minX": -19.62, "maxX": -16.38, "minY": 0, "maxY": 1.06, "minZ": 34.92, "maxZ": 37.08, "kind": "cover"}, {"minX": -10.49, "maxX": -9.51, "minY": 0, "maxY": 1.08, "minZ": 26.51, "maxZ": 27.51, "kind": "cover"}]},
};

export const MAP_LIST: MapDefinition[] = Object.values(MAPS);

export function isValidMapId(id: string): id is MapId {
  return id in MAPS;
}

export function getMap(mapId?: MapId): MapDefinition {
  return (mapId && MAPS[mapId]) || MAPS[DEFAULT_MAP_ID];
}

export function getRegionAt(pos: Vec3, mapId: MapId = DEFAULT_MAP_ID): MapRegion | null {
  const map = getMap(mapId);
  for (const r of map.regions) {
    if (pos.x >= r.minX && pos.x <= r.maxX && pos.z >= r.minZ && pos.z <= r.maxZ) {
      return r;
    }
  }
  return null;
}

export function isNearTeamSpawn(
  pos: Vec3,
  team: TeamId,
  mapId: MapId = DEFAULT_MAP_ID,
  radius = 18
): boolean {
  const spawns = getMap(mapId).spawnPoints[team];
  const r2 = radius * radius;
  for (const s of spawns) {
    const dx = pos.x - s.pos.x;
    const dz = pos.z - s.pos.z;
    if (dx * dx + dz * dz <= r2) return true;
  }
  return false;
}

// Backwards-compatible default exports
export const ARENA_HALF_X = MAPS.mars_outpost.arenaHalfX;
export const ARENA_HALF_Z = MAPS.mars_outpost.arenaHalfZ;
export const CAPTURE_ZONES = MAPS.mars_outpost.captureZones;
export const SPAWN_POINTS = MAPS.mars_outpost.spawnPoints;
export const MAP_WAYPOINTS = MAPS.mars_outpost.waypoints;
export const MAP_PROPS = MAPS.mars_outpost.props;
export const MAP_COLLIDERS = MAPS.mars_outpost.colliders;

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
  mapId: MapId = DEFAULT_MAP_ID
): number {
  const colliders = getMap(mapId).colliders;
  let closest = maxDist;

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
  const totalH = crouching ? PLAYER_CROUCH_HEIGHT : PLAYER_HEIGHT;
  const headMinY = playerPos.y + totalH - 0.42;
  const headBox: AABB = {
    minX: playerPos.x - 0.28,
    maxX: playerPos.x + 0.28,
    minY: headMinY,
    maxY: playerPos.y + totalH + 0.06,
    minZ: playerPos.z - 0.28,
    maxZ: playerPos.z + 0.28,
  };

  const bodyBox: AABB = {
    minX: playerPos.x - 0.42,
    maxX: playerPos.x + 0.42,
    minY: playerPos.y,
    maxY: headMinY,
    minZ: playerPos.z - 0.42,
    maxZ: playerPos.z + 0.42,
  };

  const headHit = raycastAABB(origin, dir, headBox, maxDist);
  const bodyHit = raycastAABB(origin, dir, bodyBox, maxDist);

  if (headHit !== null && (bodyHit === null || headHit <= bodyHit + 0.15)) {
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
  mapId: MapId = DEFAULT_MAP_ID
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
  mapId: MapId = DEFAULT_MAP_ID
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
