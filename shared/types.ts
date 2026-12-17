export type TeamId = 'alpha' | 'omega';

export type GameMode = 'tdm' | 'rounds' | 'bomb';

export type MapId = 'de_dust2' | 'cs_assault' | 'fy_snow' | 'dm_lowpoly';

export interface SpawnPoint {
  pos: Vec3;
  yaw: number;
}

export type RoomStatus = 'lobby' | 'playing' | 'ended';

export type RoundPhase = 'prep' | 'live' | 'round_end';

export type WeaponId =
  | 'ar_a'
  | 'ar_g'
  | 'uzi_c'
  | 'shotgun_i'
  | 'rifle_a'
  | 'heavy_f'
  | 'gun_a'
  | 'gun_b'
  | 'knife';

export type KillWeaponId = WeaponId | 'grenade' | 'c4';
export type GrenadeType = 'he' | 'smoke' | 'flash';

export type AnimState =
  | 'idle'
  | 'walk'
  | 'run'
  | 'strafe_left'
  | 'strafe_right'
  | 'walk_back'
  | 'crouch'
  | 'jump'
  | 'shoot'
  | 'knife'
  | 'reload'
  | 'switch'
  | 'throw'
  | 'plant'
  | 'defuse'
  | 'death';

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface AABB {
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
  /** Optional tag for debugging / minimap rendering */
  kind?: 'building' | 'cover' | 'platform' | 'wall' | 'vehicle';
}

export interface MapProp {
  id: string;
  model: string;
  position: [number, number, number];
  rotationY?: number;
  scale: number | [number, number, number];
  collider?: {
    halfExtents: [number, number, number];
    offsetY?: number;
    kind?: AABB['kind'];
  };
}

export interface MapWall {
  id: string;
  x: number;
  z: number;
  w: number;
  h: number;
  d: number;
  accent?: 'primary' | 'secondary' | 'dark';
}

export interface MapRegion {
  id: string;
  name: string;
  shortLabel: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  color: string;
  isSite?: boolean;
}

export interface CaptureZoneDef {
  id: 'A' | 'B' | 'C';
  label: string;
  position: Vec3;
  radius: number;
}

export interface CaptureZoneState {
  id: 'A' | 'B' | 'C';
  label: string;
  owner: TeamId | null;
  /** -100 = full omega, 0 = neutral, +100 = full alpha */
  progress: number;
  contested: boolean;
}

export interface Loadout {
  primary: WeaponId;
  secondary: WeaponId;
}

export interface RoomSettings {
  roomName: string;
  mode: GameMode;
  mapId: MapId;
  scoreLimit: number;
  timeLimitSec: number;
  isPublic: boolean;
  maxPerTeam: number; // default 5 (5v5)
}

export interface PlayerLobbyInfo {
  id: string;
  nickname: string;
  team: TeamId;
  isHost: boolean;
  isBot: boolean;
  alive?: boolean;
  loadout: Loadout;
  kills: number;
  deaths: number;
  assists: number;
  score: number;
  ping: number;
}

export interface RoomPeekInfo {
  roomId: string;
  roomName: string;
  status: RoomStatus;
  mode: GameMode;
  mapId: MapId;
  maxPerTeam: number;
  alphaCount: number;
  omegaCount: number;
  alphaPlayers: string[];
  omegaPlayers: string[];
}

export interface RoomSummary {
  roomId: string;
  roomName: string;
  mode: GameMode;
  mapId: MapId;
  status: RoomStatus;
  playerCount: number;
  humanCount: number;
  maxPlayers: number;
  hostName: string;
}

export interface RoomStatePayload {
  roomId: string;
  hostId: string;
  status: RoomStatus;
  settings: RoomSettings;
  players: PlayerLobbyInfo[];
  scores: Record<TeamId, number>;
  timeRemainingSec: number;
  roundNumber: number;
  roundPhase: RoundPhase;
  roundTimerSec: number;
  zones: CaptureZoneState[];
}

export interface GrenadeNetState {
  id: string;
  team: TeamId;
  grenadeType?: GrenadeType;
  x: number;
  y: number;
  z: number;
  fuseRatio: number; // 0 (just thrown) -> 1 (about to explode)
}

export interface SmokeCloudNetState {
  id: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  lifeSec: number;
  maxLifeSec: number;
}

export interface DroppedWeaponNetState {
  id: string;
  weaponId: WeaponId;
  ammo: number;
  x: number;
  y: number;
  z: number;
  yaw: number;
  ttlSec: number;
}

export interface ClientThrowGrenadeInput {
  origin: Vec3;
  dir: Vec3;
  grenadeType?: GrenadeType;
}

export interface GrenadeExplodeBroadcast {
  id: string;
  team: TeamId;
  grenadeType?: GrenadeType;
  pos: Vec3;
  radius: number;
}

export interface PlayerNetState {
  id: string;
  nickname: string;
  team: TeamId;
  isBot: boolean;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  crouching: boolean;
  weaponId: WeaponId;
  hasPrimary?: boolean;
  money?: number;
  grenades: number;
  smokes?: number;
  flashes?: number;
  armor?: number;
  hasHelmet?: boolean;
  hasDefuseKit?: boolean;
  refundable?: string[];
  canBuyWeapon: boolean;
  buyTimeLeftSec: number;
  animState: AnimState;
  respawnSec: number;
  kills: number;
  deaths: number;
  score: number;
}

export interface BombNetState {
  status: 'none' | 'planted' | 'defused' | 'exploded';
  siteId: string;
  x: number;
  y: number;
  z: number;
  timerSec: number;
  maxTimerSec: number;
  actorId: string;
  actionType: '' | 'plant' | 'defuse';
  actionProgress: number;
}

export interface GameSnapshot {
  serverTime: number;
  status: RoomStatus;
  mode: GameMode;
  mapId: MapId;
  scores: Record<TeamId, number>;
  timeRemainingSec: number;
  roundNumber: number;
  roundPhase: RoundPhase;
  roundTimerSec: number;
  zones: CaptureZoneState[];
  players: PlayerNetState[];
  grenades: GrenadeNetState[];
  smokeClouds?: SmokeCloudNetState[];
  droppedWeapons: DroppedWeaponNetState[];
  bomb?: BombNetState;
}

export interface ClientMoveInput {
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  crouching: boolean;
  weaponId: WeaponId;
  animState: AnimState;
  clientTime: number;
}

export interface ClientShootInput {
  origin: Vec3;
  dir: Vec3;
  weaponId: WeaponId;
  ads: boolean;
  clientTime: number;
}

export interface ShotBroadcast {
  shooterId: string;
  team: TeamId;
  weaponId: WeaponId;
  origin: Vec3;
  hitPoint: Vec3;
  hitPlayerId?: string;
  headshot?: boolean;
}

export interface HitConfirmPayload {
  targetId: string;
  damage: number;
  headshot: boolean;
  killed: boolean;
  remainingHp: number;
}

export interface DamageTakenPayload {
  attackerId: string;
  attackerPos: Vec3;
  damage: number;
  headshot: boolean;
  hp: number;
}

export interface KillFeedEntry {
  id: string;
  killerId: string;
  killerName: string;
  killerTeam: TeamId;
  victimId: string;
  victimName: string;
  victimTeam: TeamId;
  weaponId: KillWeaponId;
  headshot: boolean;
  timestamp: number;
}

export interface RoundEndPayload {
  winner: TeamId | 'draw';
  roundNumber: number;
  reason: string;
  scores: Record<TeamId, number>;
}

export interface MatchEndPayload {
  winner: TeamId | 'draw';
  mode: GameMode;
  scores: Record<TeamId, number>;
  players: PlayerLobbyInfo[];
  reason: string;
}

export const MAX_PLAYERS_PER_TEAM = 5;
export const MAX_ROOM_PLAYERS = MAX_PLAYERS_PER_TEAM * 2;
export const PLAYER_MAX_HP = 100;
export const PLAYER_EYE_HEIGHT = 1.62;
export const PLAYER_CROUCH_EYE_HEIGHT = 1.05;
export const PLAYER_HEIGHT = 1.85;
export const PLAYER_CROUCH_HEIGHT = 1.25;
export const PLAYER_RADIUS = 0.42;
