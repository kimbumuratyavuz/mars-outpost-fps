import {
  DEFAULT_MAP_ID,
  getMap,
  hasLineOfSight,
  isNearTeamSpawn,
  isValidMapId,
  resolvePlayerCollision,
} from '../shared/mapData.js';
import { isDust2Blocked, sampleDust2FloorY } from '../shared/dust2Grid.js';
import {
  MAX_PLAYERS_PER_TEAM,
  PLAYER_CROUCH_EYE_HEIGHT,
  PLAYER_EYE_HEIGHT,
  PLAYER_MAX_HP,
  type AnimState,
  type CaptureZoneState,
  type ClientMoveInput,
  type ClientShootInput,
  type ClientThrowGrenadeInput,
  type DamageTakenPayload,
  type DroppedWeaponNetState,
  type GameMode,
  type GameSnapshot,
  type GrenadeExplodeBroadcast,
  type GrenadeNetState,
  type GrenadeType,
  type HitConfirmPayload,
  type KillFeedEntry,
  type KillWeaponId,
  type Loadout,
  type MatchEndPayload,
  type PlayerLobbyInfo,
  type PlayerNetState,
  type RoomPeekInfo,
  type RoomSettings,
  type RoomStatePayload,
  type RoomStatus,
  type RoundEndPayload,
  type RoundPhase,
  type ShotBroadcast,
  type SmokeCloudNetState,
  type TeamId,
  type Vec3,
  type WeaponId,
} from '../shared/types.js';
import { DEFAULT_LOADOUT, WEAPONS, isValidWeaponId } from '../shared/weapons.js';
import { stepBotAI, type BotEntity } from './BotController.js';
import { resolveAuthoritativeShot, type CombatTarget } from './CombatSystem.js';

interface PosHistorySample {
  time: number;
  x: number;
  y: number;
  z: number;
  crouching: boolean;
}

interface ServerGrenade {
  id: string;
  ownerId: string;
  team: TeamId;
  grenadeType: GrenadeType;
  pos: Vec3;
  vel: Vec3;
  createdAt: number;
  explodeAt: number;
  fuseSec: number;
}

interface ServerSmokeCloud {
  id: string;
  pos: Vec3;
  radius: number;
  lifeSec: number;
  maxLifeSec: number;
}

interface ServerDroppedWeapon {
  id: string;
  weaponId: WeaponId;
  ammo: number;
  pos: Vec3;
  yaw: number;
  ttlSec: number;
}

const STARTING_GRENADES = 0;
const STARTING_SMOKES = 0;
const STARTING_FLASHES = 0;
const GRENADE_FUSE_SEC = 1.8;
const GRENADE_RADIUS = 8.5;
const GRENADE_MAX_DAMAGE = 115;
const FLASH_RADIUS = 18.0;
const BUY_WINDOW_MS = 18_000;
const BUY_ZONE_RADIUS = 18;
const DROPPED_WEAPON_TTL_SEC = 15;
const PICKUP_RADIUS = 2.6;
const BOMB_PLANT_SEC = 3.0;
const BOMB_DEFUSE_SEC = 4.8;
const BOMB_DEFUSE_KIT_SEC = 2.4;
const BOMB_FUSE_SEC = 35.0;
const BOMB_DEFUSE_RADIUS = 2.6;
const BOMB_LETHAL_RADIUS = 22.0;
const BOMB_EXPLODE_RADIUS = 32.0;
const CS_START_MONEY = 800;
const CS_MAX_MONEY = 16000;
const CS_KILL_REWARD = 300;
const CS_WIN_REWARD = 3250;
const CS_WIN_OBJECTIVE_REWARD = 3500;
const CS_LOSS_BASE = 1400;
const CS_LOSS_STEP = 500;
const CS_PLANT_LOSS_BONUS = 800;
const HE_PRICE = 300;
const SMOKE_PRICE = 300;
const FLASH_PRICE = 200;
const KEVLAR_PRICE = 650;
const KEVLAR_HELMET_PRICE = 1000;
const HELMET_UPGRADE_PRICE = 350;
const DEFUSE_KIT_PRICE = 400;
const SMOKE_RADIUS = 4.8;
const SMOKE_DURATION_SEC = 16.0;

interface BoughtSlotRecord {
  item: WeaponId;
  cost: number;
  prevItem: WeaponId;
  prevHasPrimary: boolean;
  prevAmmo: number;
}

interface BoughtArmorRecord {
  item: 'kevlar' | 'kevlar_helmet';
  cost: number;
  prevArmor: number;
  prevHelmet: boolean;
}

interface BoughtThisRound {
  primary?: BoughtSlotRecord;
  secondary?: BoughtSlotRecord;
  he: number;
  smoke: number;
  flash: number;
  armor?: BoughtArmorRecord;
  defuseKit?: { cost: number; prevHasKit: boolean };
}

interface ServerPlayer {
  id: string;
  sessionId: string;
  nickname: string;
  team: TeamId;
  isBot: boolean;
  loadout: Loadout;
  weaponId: WeaponId;
  hasPrimary: boolean;
  money: number;
  grenades: number;
  smokes: number;
  flashes: number;
  armor: number;
  hasHelmet: boolean;
  hasDefuseKit: boolean;
  boughtThisRound: BoughtThisRound;
  lastGrenadeAt: number;
  ammoByWeapon: Record<string, number>;
  reloadUntil: number;
  lastShotAt: number;
  pos: Vec3;
  yaw: number;
  pitch: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  crouching: boolean;
  animState: AnimState;
  respawnAt: number;
  spawnedAt: number;
  kills: number;
  deaths: number;
  assists: number;
  score: number;
  ping: number;
  history: PosHistorySample[];
  botAI?: BotEntity;
  bombAction?: boolean;
}

export interface RoomEventSink {
  emitToRoom(roomId: string, event: string, payload: unknown): void;
  emitToPlayer(playerId: string, event: string, payload: unknown): void;
  onPlayerKicked?(roomId: string, playerId: string, reason: string): void;
}

const BOT_NAMES = [
  'Nova-AI',
  'Valkyrie-AI',
  'Orion-AI',
  'Atlas-AI',
  'Helios-AI',
  'Vega-AI',
  'Titan-AI',
  'Phoenix-AI',
  'Draco-AI',
  'Kestrel-AI',
];

const BOT_PRIMARY_POOL: WeaponId[] = ['ar_a', 'ar_g', 'uzi_c', 'shotgun_i', 'heavy_f'];

const MODE_DEFAULTS: Record<GameMode, { scoreLimit: number; timeLimitSec: number }> = {
  tdm: { scoreLimit: 35, timeLimitSec: 420 },
  domination: { scoreLimit: 150, timeLimitSec: 480 },
  rounds: { scoreLimit: 5, timeLimitSec: 90 },
  bomb: { scoreLimit: 5, timeLimitSec: 105 },
};

export class GameRoom {
  readonly roomId: string;
  hostId: string;
  status: RoomStatus = 'lobby';
  settings: RoomSettings;
  players = new Map<string, ServerPlayer>();
  scores: Record<TeamId, number> = { alpha: 0, omega: 0 };
  lossStreak: Record<TeamId, number> = { alpha: 0, omega: 0 };
  private bombPlantedThisRound = false;
  timeRemainingSec = 420;
  roundNumber = 0;
  roundPhase: RoundPhase = 'live';
  roundTimerSec = 0;
  zones: CaptureZoneState[] = [];

  private sink: RoomEventSink;
  private kickedSessions = new Map<string, number>(); // sessionId -> expiry timestamp
  private tickHandle: ReturnType<typeof setInterval> | null = null;
  private lastTickAt = Date.now();
  private domScoreAccum = 0;
  private botCounter = 0;
  private killCounter = 0;
  private grenadeCounter = 0;
  private smokeCounter = 0;
  private dropCounter = 0;
  grenades: ServerGrenade[] = [];
  smokeClouds: ServerSmokeCloud[] = [];
  droppedWeapons: ServerDroppedWeapon[] = [];
  bombState = {
    status: 'none' as 'none' | 'planted' | 'defused' | 'exploded',
    siteId: '',
    pos: { x: 0, y: 0, z: 0 } as Vec3,
    timerSec: 0,
    maxTimerSec: BOMB_FUSE_SEC,
    actorId: '',
    actionType: '' as '' | 'plant' | 'defuse',
    actionProgress: 0,
  };

  private resetBombState(): void {
    this.bombState = {
      status: 'none',
      siteId: '',
      pos: { x: 0, y: 0, z: 0 },
      timerSec: 0,
      maxTimerSec: BOMB_FUSE_SEC,
      actorId: '',
      actionType: '',
      actionProgress: 0,
    };
    for (const p of this.players.values()) p.bombAction = false;
  }

  private isRoundMode(): boolean {
    return this.settings.mode === 'rounds' || this.settings.mode === 'bomb';
  }

  constructor(
    roomId: string,
    hostId: string,
    settings: Partial<RoomSettings>,
    sink: RoomEventSink
  ) {
    this.roomId = roomId;
    this.hostId = hostId;
    this.sink = sink;
    const mode: GameMode = settings.mode ?? 'tdm';
    const def = MODE_DEFAULTS[mode];
    const mapId = settings.mapId && isValidMapId(settings.mapId) ? settings.mapId : DEFAULT_MAP_ID;
    this.settings = {
      roomName: (settings.roomName || `Mars Odası ${roomId}`).slice(0, 32),
      mode,
      mapId,
      scoreLimit: settings.scoreLimit ?? def.scoreLimit,
      timeLimitSec: settings.timeLimitSec ?? def.timeLimitSec,
      isPublic: settings.isPublic ?? true,
      maxPerTeam: Math.min(MAX_PLAYERS_PER_TEAM, Math.max(1, settings.maxPerTeam ?? MAX_PLAYERS_PER_TEAM)),
    };
    this.resetZones();
  }

  private resetZones(): void {
    const map = getMap(this.settings.mapId);
    this.zones = map.captureZones.map((z) => ({
      id: z.id,
      label: z.label,
      owner: null,
      progress: 0,
      contested: false,
    }));
  }

  getTeamCount(team: TeamId): number {
    let count = 0;
    for (const p of this.players.values()) {
      if (p.team === team) count++;
    }
    return count;
  }

  getHumanCount(): number {
    let count = 0;
    for (const p of this.players.values()) {
      if (!p.isBot) count++;
    }
    return count;
  }

  private chooseAutoTeam(preferred?: TeamId): TeamId | null {
    const alphaCount = this.getTeamCount('alpha');
    const omegaCount = this.getTeamCount('omega');
    const cap = this.settings.maxPerTeam;

    if (preferred) {
      if (preferred === 'alpha' && alphaCount < cap) return 'alpha';
      if (preferred === 'omega' && omegaCount < cap) return 'omega';
    }
    if (alphaCount < cap && alphaCount <= omegaCount) return 'alpha';
    if (omegaCount < cap) return 'omega';
    if (alphaCount < cap) return 'alpha';
    return null;
  }

  private createAmmoMap(loadout: Loadout): Record<string, number> {
    return {
      [loadout.primary]: WEAPONS[loadout.primary].magSize,
      [loadout.secondary]: WEAPONS[loadout.secondary].magSize,
    };
  }

  private pickSpawn(team: TeamId, indexHint?: number): { pos: Vec3; yaw: number } {
    const spawns = getMap(this.settings.mapId).spawnPoints[team];
    if (indexHint !== undefined) {
      const s = spawns[indexHint % spawns.length];
      return { pos: { ...s.pos }, yaw: s.yaw };
    }
    // Choose spawn farthest from alive enemies
    let best = spawns[0];
    let bestScore = -1;
    for (const sp of spawns) {
      let minEnemyDist = Infinity;
      for (const p of this.players.values()) {
        if (!p.alive || p.team === team) continue;
        const dx = p.pos.x - sp.pos.x;
        const dz = p.pos.z - sp.pos.z;
        const d = Math.sqrt(dx * dx + dz * dz);
        if (d < minEnemyDist) minEnemyDist = d;
      }
      const jitter = Math.random() * 2;
      if (minEnemyDist + jitter > bestScore) {
        bestScore = minEnemyDist + jitter;
        best = sp;
      }
    }
    return { pos: { ...best.pos }, yaw: best.yaw };
  }

  getKickCooldownSec(sessionId: string): number {
    const kickExp = this.kickedSessions.get(sessionId);
    if (kickExp && kickExp > Date.now()) {
      return Math.ceil((kickExp - Date.now()) / 1000);
    }
    return 0;
  }

  isFull(): boolean {
    const cap = this.settings.maxPerTeam;
    return this.getTeamCount('alpha') >= cap && this.getTeamCount('omega') >= cap;
  }

  getPeekInfo(): RoomPeekInfo {
    const alphaPlayers: string[] = [];
    const omegaPlayers: string[] = [];
    for (const p of this.players.values()) {
      const label = p.isBot ? `${p.nickname} [BOT]` : p.nickname;
      if (p.team === 'alpha') alphaPlayers.push(label);
      else omegaPlayers.push(label);
    }
    return {
      roomId: this.roomId,
      roomName: this.settings.roomName,
      status: this.status,
      mode: this.settings.mode,
      mapId: this.settings.mapId,
      maxPerTeam: this.settings.maxPerTeam,
      alphaCount: alphaPlayers.length,
      omegaCount: omegaPlayers.length,
      alphaPlayers,
      omegaPlayers,
    };
  }

  addPlayer(
    playerId: string,
    sessionId: string,
    nickname: string,
    preferredTeam?: TeamId,
    strictTeam = false
  ): { ok: true; player: ServerPlayer } | { ok: false; error: string } {
    // Check kick cooldown
    const left = this.getKickCooldownSec(sessionId);
    if (left > 0) {
      return {
        ok: false,
        error: `Bu odadan atıldınız. ${left} saniye sonra tekrar deneyebilirsiniz.`,
      };
    }

    if (this.isFull()) {
      return { ok: false, error: 'Oda ve takımlar dolu (5v5). Odaya girilemez.' };
    }

    if (strictTeam && preferredTeam) {
      if (this.getTeamCount(preferredTeam) >= this.settings.maxPerTeam) {
        return {
          ok: false,
          error: `${preferredTeam === 'alpha' ? 'ALPHA' : 'OMEGA'} takımı dolu (${this.settings.maxPerTeam}/${this.settings.maxPerTeam}).`,
        };
      }
    }

    const team = this.chooseAutoTeam(preferredTeam);
    if (!team) {
      return { ok: false, error: 'Oda ve takımlar dolu (5v5). Odaya girilemez.' };
    }

    const cleanName = (nickname || 'Pilot').trim().slice(0, 18) || 'Pilot';
    const loadout: Loadout = { ...DEFAULT_LOADOUT };
    const spawn = this.pickSpawn(team);

    // If match already started in round-based mode (bomb / rounds), wait until next round & spectate teammates!
    const waitingNextRound = this.status === 'playing' && this.isRoundMode();
    const isAlive = !waitingNextRound;

    const player: ServerPlayer = {
      id: playerId,
      sessionId,
      nickname: cleanName,
      team,
      isBot: false,
      loadout,
      weaponId: this.isRoundMode() && this.status === 'playing' ? loadout.secondary : loadout.primary,
      hasPrimary: !(this.isRoundMode() && this.status === 'playing'),
      money: CS_START_MONEY,
      grenades: STARTING_GRENADES,
      smokes: STARTING_SMOKES,
      flashes: STARTING_FLASHES,
      armor: 0,
      hasHelmet: false,
      hasDefuseKit: false,
      boughtThisRound: { he: 0, smoke: 0, flash: 0 },
      lastGrenadeAt: 0,
      ammoByWeapon: this.createAmmoMap(loadout),
      reloadUntil: 0,
      lastShotAt: 0,
      pos: spawn.pos,
      yaw: spawn.yaw,
      pitch: 0,
      hp: isAlive ? PLAYER_MAX_HP : 0,
      maxHp: PLAYER_MAX_HP,
      alive: isAlive,
      crouching: false,
      animState: isAlive ? 'idle' : 'death',
      respawnAt: 0,
      spawnedAt: Date.now(),
      kills: 0,
      deaths: 0,
      assists: 0,
      score: 0,
      ping: 0,
      history: [],
    };

    this.players.set(playerId, player);
    if (!this.hostId || !this.players.has(this.hostId)) {
      this.hostId = playerId;
    }

    this.broadcastRoomState();
    return { ok: true, player };
  }

  removePlayer(playerId: string): void {
    const existed = this.players.delete(playerId);
    if (!existed) return;

    // Migrate host if the host left
    if (this.hostId === playerId) {
      const nextHuman = Array.from(this.players.values()).find((p) => !p.isBot);
      this.hostId = nextHuman ? nextHuman.id : '';
    }

    // If no humans remain, stop simulation loop
    if (this.getHumanCount() === 0) {
      this.stopLoop();
      return;
    }

    this.broadcastRoomState();
    if (this.status === 'playing' && this.isRoundMode()) {
      this.checkRoundWinCondition();
    }
  }

  switchTeam(
    playerId: string,
    targetTeam: TeamId
  ): { ok: true } | { ok: false; error: string } {
    const p = this.players.get(playerId);
    if (!p) return { ok: false, error: 'Oyuncu bulunamadı.' };
    if (p.team === targetTeam) return { ok: true };
    if (this.getTeamCount(targetTeam) >= this.settings.maxPerTeam) {
      return { ok: false, error: 'Seçilen takım dolu (Maksimum 5 oyuncu).' };
    }

    const wasAlive = p.alive;
    p.team = targetTeam;
    if (this.status === 'playing') {
      const spawn = this.pickSpawn(targetTeam);
      p.pos = spawn.pos;
      p.yaw = spawn.yaw;
      p.pitch = 0;
      const waitNextRound = this.isRoundMode();
      p.alive = !waitNextRound;
      p.hp = p.alive ? PLAYER_MAX_HP : 0;
      p.animState = p.alive ? 'idle' : 'death';
      p.respawnAt = 0;
      p.spawnedAt = Date.now();
      if (p.alive) {
        this.sink.emitToPlayer(p.id, 'player:respawn', {
          pos: p.pos,
          yaw: p.yaw,
          hp: p.hp,
          weaponId: p.weaponId,
          ammo: p.ammoByWeapon[p.weaponId],
        });
      } else if (wasAlive) {
        this.checkRoundWinCondition();
      }
    }

    this.broadcastRoomState();
    return { ok: true };
  }

  kickPlayer(
    requesterId: string,
    targetPlayerId: string
  ): { ok: true } | { ok: false; error: string } {
    if (requesterId !== this.hostId) {
      return { ok: false, error: 'Yalnızca oda kurucusu oyuncu atabilir.' };
    }
    if (requesterId === targetPlayerId) {
      return { ok: false, error: 'Kendinizi odadan atamazsınız.' };
    }
    const target = this.players.get(targetPlayerId);
    if (!target) {
      return { ok: false, error: 'Oyuncu odada bulunamadı.' };
    }

    if (target.isBot) {
      this.players.delete(targetPlayerId);
      this.broadcastRoomState();
      return { ok: true };
    }

    const reason = 'Oda kurucusu tarafından odadan atıldınız.';
    this.kickedSessions.set(target.sessionId, Date.now() + 30_000);
    this.players.delete(targetPlayerId);

    this.sink.emitToPlayer(targetPlayerId, 'room:kicked', {
      roomId: this.roomId,
      reason,
    });
    this.sink.onPlayerKicked?.(this.roomId, targetPlayerId, reason);
    this.broadcastRoomState();

    if (this.status === 'playing' && this.isRoundMode()) {
      this.checkRoundWinCondition();
    }
    return { ok: true };
  }

  addBot(
    requesterId: string,
    preferredTeam?: TeamId
  ): { ok: true; botId: string } | { ok: false; error: string } {
    if (requesterId !== this.hostId) {
      return { ok: false, error: 'Yalnızca oda kurucusu bot ekleyebilir.' };
    }
    const team = this.chooseAutoTeam(preferredTeam);
    if (!team) {
      return { ok: false, error: 'Oda dolu (5v5 sınırına ulaşıldı).' };
    }

    const botId = `bot_${this.roomId}_${++this.botCounter}`;
    const name = BOT_NAMES[(this.botCounter - 1) % BOT_NAMES.length];
    const primary = BOT_PRIMARY_POOL[(this.botCounter - 1) % BOT_PRIMARY_POOL.length];
    const loadout: Loadout = { primary, secondary: 'gun_a' };
    const spawn = this.pickSpawn(team);

    const botAI: BotEntity = {
      id: botId,
      team,
      pos: { ...spawn.pos },
      yaw: spawn.yaw,
      pitch: 0,
      alive: true,
      weaponId: primary,
      ammo: WEAPONS[primary].magSize,
      reloadUntil: 0,
      lastShotAt: 0,
      animState: 'idle',
      path: [],
      strafeDir: 1,
      strafeSwitchAt: 0,
      nextDecisionAt: 0,
    };

    const player: ServerPlayer = {
      id: botId,
      sessionId: botId,
      nickname: name,
      team,
      isBot: true,
      loadout,
      weaponId: primary,
      hasPrimary: true,
      money: CS_START_MONEY,
      grenades: STARTING_GRENADES,
      smokes: STARTING_SMOKES,
      flashes: STARTING_FLASHES,
      armor: 0,
      hasHelmet: false,
      hasDefuseKit: false,
      boughtThisRound: { he: 0, smoke: 0, flash: 0 },
      lastGrenadeAt: 0,
      ammoByWeapon: this.createAmmoMap(loadout),
      reloadUntil: 0,
      lastShotAt: 0,
      pos: botAI.pos,
      yaw: spawn.yaw,
      pitch: 0,
      hp: PLAYER_MAX_HP,
      maxHp: PLAYER_MAX_HP,
      alive: true,
      crouching: false,
      animState: 'idle',
      respawnAt: 0,
      spawnedAt: Date.now(),
      kills: 0,
      deaths: 0,
      assists: 0,
      score: 0,
      ping: 0,
      history: [],
      botAI,
    };

    this.players.set(botId, player);
    this.broadcastRoomState();
    return { ok: true, botId };
  }

  removeBot(
    requesterId: string,
    botId?: string
  ): { ok: true } | { ok: false; error: string } {
    if (requesterId !== this.hostId) {
      return { ok: false, error: 'Yalnızca oda kurucusu bot kaldırabilir.' };
    }
    if (botId) {
      const p = this.players.get(botId);
      if (!p || !p.isBot) return { ok: false, error: 'Bot bulunamadı.' };
      this.players.delete(botId);
    } else {
      const lastBot = Array.from(this.players.values())
        .reverse()
        .find((p) => p.isBot);
      if (!lastBot) return { ok: false, error: 'Odada bot yok.' };
      this.players.delete(lastBot.id);
    }
    this.broadcastRoomState();
    return { ok: true };
  }

  updateSettings(
    requesterId: string,
    patch: Partial<RoomSettings>
  ): { ok: true } | { ok: false; error: string } {
    if (requesterId !== this.hostId) {
      return { ok: false, error: 'Yalnızca oda kurucusu ayarları değiştirebilir.' };
    }
    if (this.status === 'playing') {
      return { ok: false, error: 'Maç devam ederken ayarlar değiştirilemez.' };
    }

    const modeChanged = patch.mode && patch.mode !== this.settings.mode;
    if (patch.mode && (patch.mode === 'tdm' || patch.mode === 'rounds' || patch.mode === 'bomb')) {
      this.settings.mode = patch.mode;
      if (modeChanged && patch.scoreLimit === undefined && patch.timeLimitSec === undefined) {
        const def = MODE_DEFAULTS[patch.mode];
        this.settings.scoreLimit = def.scoreLimit;
        this.settings.timeLimitSec = def.timeLimitSec;
      }
    }
    if (patch.roomName !== undefined) {
      this.settings.roomName = patch.roomName.trim().slice(0, 32) || this.settings.roomName;
    }
    if (patch.mapId && isValidMapId(patch.mapId)) {
      this.settings.mapId = patch.mapId;
      this.resetZones();
    }
    if (typeof patch.scoreLimit === 'number' && patch.scoreLimit >= 1 && patch.scoreLimit <= 500) {
      this.settings.scoreLimit = Math.round(patch.scoreLimit);
    }
    if (typeof patch.timeLimitSec === 'number' && patch.timeLimitSec >= 30 && patch.timeLimitSec <= 1800) {
      this.settings.timeLimitSec = Math.round(patch.timeLimitSec);
    }
    if (typeof patch.isPublic === 'boolean') {
      this.settings.isPublic = patch.isPublic;
    }

    this.broadcastRoomState();
    return { ok: true };
  }

  private getBuyWindowInfo(p: ServerPlayer, now = Date.now()): { canBuy: boolean; timeLeftSec: number } {
    if (this.status !== 'playing') {
      return { canBuy: true, timeLeftSec: 10 };
    }
    if (!p.alive) {
      return { canBuy: false, timeLeftSec: 0 };
    }
    const inSpawnZone = isNearTeamSpawn(p.pos, p.team, this.settings.mapId, BUY_ZONE_RADIUS);
    if (!inSpawnZone) {
      return { canBuy: false, timeLeftSec: 0 };
    }
    if (this.isRoundMode() && this.roundPhase === 'prep') {
      return { canBuy: true, timeLeftSec: 10 };
    }
    const remMs = BUY_WINDOW_MS - (now - p.spawnedAt);
    if (remMs <= 0) {
      return { canBuy: false, timeLeftSec: 0 };
    }
    return { canBuy: true, timeLeftSec: Math.ceil(remMs / 1000) };
  }

  updateLoadout(playerId: string, loadout: Partial<Loadout>): boolean {
    const p = this.players.get(playerId);
    if (!p) return false;

    if (this.status === 'playing') {
      const buyInfo = this.getBuyWindowInfo(p);
      if (!buyInfo.canBuy) {
        if (!p.isBot) {
          this.sink.emitToPlayer(p.id, 'player:loadoutDenied', {
            reason: 'Silah seçimi sadece doğuş alanında ve ilk 10 saniye içinde yapılabilir!',
          });
        }
        return false;
      }
    }

    let changedSlot: 'primary' | 'secondary' | null = null;
    if (loadout.primary && isValidWeaponId(loadout.primary) && WEAPONS[loadout.primary].slot === 'primary') {
      p.loadout.primary = loadout.primary;
      changedSlot = 'primary';
    }
    if (loadout.secondary && isValidWeaponId(loadout.secondary) && WEAPONS[loadout.secondary].slot === 'secondary') {
      p.loadout.secondary = loadout.secondary;
      if (!changedSlot) changedSlot = 'secondary';
    }

    p.weaponId = changedSlot === 'secondary' ? p.loadout.secondary : p.loadout.primary;
    p.ammoByWeapon = this.createAmmoMap(p.loadout);
    p.reloadUntil = 0;

    if (!p.isBot) {
      this.sink.emitToPlayer(p.id, 'player:loadoutApplied', {
        loadout: { ...p.loadout },
        weaponId: p.weaponId,
        ammo: p.ammoByWeapon[p.weaponId],
        immediate: true,
      });
    }
    this.broadcastRoomState();
    return true;
  }

  private getRefundableIds(p: ServerPlayer): string[] {
    const out: string[] = [];
    if (p.boughtThisRound.primary) out.push(p.boughtThisRound.primary.item);
    if (p.boughtThisRound.secondary) out.push(p.boughtThisRound.secondary.item);
    if (p.boughtThisRound.he > 0 && p.grenades > 0) out.push('he');
    if (p.boughtThisRound.smoke > 0 && p.smokes > 0) out.push('smoke');
    if (p.boughtThisRound.flash > 0 && p.flashes > 0) out.push('flash');
    if (p.boughtThisRound.armor) out.push(p.boughtThisRound.armor.item);
    if (p.boughtThisRound.defuseKit && p.hasDefuseKit) out.push('defuse_kit');
    return out;
  }

  private emitLoadoutState(p: ServerPlayer, extra: Record<string, unknown> = {}): void {
    this.sink.emitToPlayer(p.id, 'player:loadoutApplied', {
      loadout: { ...p.loadout },
      weaponId: p.weaponId,
      ammo: p.ammoByWeapon[p.weaponId] ?? WEAPONS[p.weaponId].magSize,
      hasPrimary: p.hasPrimary,
      money: p.money,
      grenades: p.grenades,
      smokes: p.smokes,
      flashes: p.flashes,
      armor: p.armor,
      hasHelmet: p.hasHelmet,
      hasDefuseKit: p.hasDefuseKit,
      refundable: this.getRefundableIds(p),
      immediate: false,
      ...extra,
    });
  }

  handleBuyItem(playerId: string, itemId: string): boolean {
    const p = this.players.get(playerId);
    if (!p || p.isBot) return false;
    const isEcon = this.isRoundMode();

    if (this.status === 'playing') {
      const buyInfo = this.getBuyWindowInfo(p);
      if (!buyInfo.canBuy) {
        this.sink.emitToPlayer(p.id, 'player:loadoutDenied', {
          reason: 'Sadece doğuş alanında ve satın alma süresinde alınabilir!',
        });
        return false;
      }
    }

    if (itemId === 'he' || itemId === 'smoke' || itemId === 'flash') {
      const cur = itemId === 'he' ? p.grenades : itemId === 'smoke' ? p.smokes : p.flashes;
      const boughtCnt =
        itemId === 'he'
          ? p.boughtThisRound.he
          : itemId === 'smoke'
          ? p.boughtThisRound.smoke
          : p.boughtThisRound.flash;
      const unitPrice = itemId === 'he' ? HE_PRICE : itemId === 'smoke' ? SMOKE_PRICE : FLASH_PRICE;
      const maxCap = isEcon ? (itemId === 'flash' ? 2 : 1) : 2;
      if (isEcon && boughtCnt > 0 && cur > 0 && (itemId !== 'flash' || cur >= maxCap)) {
        if (itemId === 'he') {
          p.grenades = Math.max(0, p.grenades - 1);
          p.boughtThisRound.he = Math.max(0, p.boughtThisRound.he - 1);
        } else if (itemId === 'smoke') {
          p.smokes = Math.max(0, p.smokes - 1);
          p.boughtThisRound.smoke = Math.max(0, p.boughtThisRound.smoke - 1);
        } else {
          p.flashes = Math.max(0, p.flashes - 1);
          p.boughtThisRound.flash = Math.max(0, p.boughtThisRound.flash - 1);
        }
        p.money = Math.min(CS_MAX_MONEY, p.money + unitPrice);
        this.emitLoadoutState(p, { refundedItem: itemId, refundAmount: unitPrice });
        return true;
      }

      if (cur >= maxCap) {
        const gLabel = itemId === 'he' ? 'el bombası' : itemId === 'smoke' ? 'smoke' : 'flashbang';
        this.sink.emitToPlayer(p.id, 'player:loadoutDenied', {
          reason: `Zaten maksimum ${gLabel} taşıyorsun!`,
        });
        return false;
      }
      const cost = isEcon ? unitPrice : 0;
      if (isEcon && p.money < cost) {
        if (itemId === 'flash' && p.boughtThisRound.flash > 0 && cur > 0) {
          p.flashes = Math.max(0, p.flashes - 1);
          p.boughtThisRound.flash = Math.max(0, p.boughtThisRound.flash - 1);
          p.money = Math.min(CS_MAX_MONEY, p.money + unitPrice);
          this.emitLoadoutState(p, { refundedItem: 'flash', refundAmount: unitPrice });
          return true;
        }
        this.sink.emitToPlayer(p.id, 'player:loadoutDenied', {
          reason: `Yetersiz para! ($${cost} gerekli)`,
        });
        return false;
      }
      if (isEcon) {
        p.money = Math.max(0, p.money - cost);
        if (itemId === 'he') p.boughtThisRound.he += 1;
        else if (itemId === 'smoke') p.boughtThisRound.smoke += 1;
        else p.boughtThisRound.flash += 1;
      }
      if (itemId === 'he') p.grenades += 1;
      else if (itemId === 'smoke') p.smokes += 1;
      else p.flashes += 1;

      this.emitLoadoutState(p, { boughtItem: itemId });
      return true;
    }

    if (itemId === 'kevlar' || itemId === 'kevlar_helmet') {
      if (isEcon && p.boughtThisRound.armor && p.boughtThisRound.armor.item === itemId) {
        const refA = p.boughtThisRound.armor.cost;
        p.money = Math.min(CS_MAX_MONEY, p.money + refA);
        p.armor = p.boughtThisRound.armor.prevArmor;
        p.hasHelmet = p.boughtThisRound.armor.prevHelmet;
        delete p.boughtThisRound.armor;
        this.emitLoadoutState(p, { refundedItem: itemId, refundAmount: refA });
        return true;
      }
      const wantHelm = itemId === 'kevlar_helmet';
      if ((!wantHelm && p.armor >= 100) || (wantHelm && p.armor >= 100 && p.hasHelmet)) {
        this.sink.emitToPlayer(p.id, 'player:loadoutDenied', { reason: 'Zaten tam zırha sahipsin!' });
        return false;
      }
      let prevCredit = 0;
      let prevArmor = p.armor;
      let prevHelmet = p.hasHelmet;
      if (isEcon && p.boughtThisRound.armor) {
        prevCredit = p.boughtThisRound.armor.cost;
        prevArmor = p.boughtThisRound.armor.prevArmor;
        prevHelmet = p.boughtThisRound.armor.prevHelmet;
      }
      let priceA = 0;
      if (isEcon) {
        priceA = wantHelm
          ? prevArmor >= 100 && !prevHelmet
            ? HELMET_UPGRADE_PRICE
            : KEVLAR_HELMET_PRICE
          : KEVLAR_PRICE;
        if (p.money + prevCredit < priceA) {
          this.sink.emitToPlayer(p.id, 'player:loadoutDenied', {
            reason: `Yetersiz para! ($${priceA} gerekli)`,
          });
          return false;
        }
        p.money = Math.max(0, Math.min(CS_MAX_MONEY, p.money + prevCredit - priceA));
        p.boughtThisRound.armor = { item: itemId, cost: priceA, prevArmor, prevHelmet };
      }
      p.armor = 100;
      p.hasHelmet = wantHelm || prevHelmet;
      this.emitLoadoutState(p, { boughtItem: itemId });
      return true;
    }

    if (itemId === 'defuse_kit') {
      if (p.team !== 'omega') {
        this.sink.emitToPlayer(p.id, 'player:loadoutDenied', {
          reason: 'İmha Kiti sadece CT (OMEGA) takımı içindir!',
        });
        return false;
      }
      if (isEcon && p.boughtThisRound.defuseKit && p.hasDefuseKit) {
        const refD = p.boughtThisRound.defuseKit.cost;
        p.money = Math.min(CS_MAX_MONEY, p.money + refD);
        p.hasDefuseKit = p.boughtThisRound.defuseKit.prevHasKit;
        delete p.boughtThisRound.defuseKit;
        this.emitLoadoutState(p, { refundedItem: 'defuse_kit', refundAmount: refD });
        return true;
      }
      if (p.hasDefuseKit) {
        this.sink.emitToPlayer(p.id, 'player:loadoutDenied', { reason: 'Zaten İmha Kitin var!' });
        return false;
      }
      const costD = isEcon ? DEFUSE_KIT_PRICE : 0;
      if (isEcon && p.money < costD) {
        this.sink.emitToPlayer(p.id, 'player:loadoutDenied', {
          reason: `Yetersiz para! ($${costD} gerekli)`,
        });
        return false;
      }
      if (isEcon) {
        p.money = Math.max(0, p.money - costD);
        p.boughtThisRound.defuseKit = { cost: costD, prevHasKit: false };
      }
      p.hasDefuseKit = true;
      this.emitLoadoutState(p, { boughtItem: 'defuse_kit' });
      return true;
    }

    if (!isValidWeaponId(itemId)) return false;
    const def = WEAPONS[itemId];
    if (def.slot === 'melee') return false;
    if (isEcon && def.team !== 'both' && def.team !== p.team) {
      this.sink.emitToPlayer(p.id, 'player:loadoutDenied', {
        reason: `Bu silah sadece ${def.team === 'alpha' ? 'TERÖRİST (ALPHA)' : 'CT (OMEGA)'} takımı içindir!`,
      });
      return false;
    }

    // Refund if clicking again on a weapon bought this round (or clicking preserved pre-round weapon)!
    const existingRec = def.slot === 'primary' ? p.boughtThisRound.primary : p.boughtThisRound.secondary;
    const clickingPrev =
      !!existingRec &&
      existingRec.prevItem === itemId &&
      (def.slot === 'secondary' || existingRec.prevHasPrimary);
    if (isEcon && existingRec && (existingRec.item === itemId || clickingPrev)) {
      const refund = existingRec.cost;
      const refundedWid = existingRec.item;
      p.money = Math.min(CS_MAX_MONEY, p.money + refund);
      if (def.slot === 'primary') {
        p.hasPrimary = existingRec.prevHasPrimary;
        if (existingRec.prevHasPrimary) {
          p.loadout.primary = existingRec.prevItem;
          p.ammoByWeapon[existingRec.prevItem] = existingRec.prevAmmo;
          p.weaponId = existingRec.prevItem;
        } else {
          p.weaponId = p.loadout.secondary;
        }
        delete p.boughtThisRound.primary;
      } else {
        p.loadout.secondary = existingRec.prevItem;
        p.ammoByWeapon[existingRec.prevItem] = existingRec.prevAmmo;
        p.weaponId = p.hasPrimary ? p.loadout.primary : existingRec.prevItem;
        delete p.boughtThisRound.secondary;
      }
      p.reloadUntil = 0;
      this.emitLoadoutState(p, { refundedItem: refundedWid, refundAmount: refund, immediate: true });
      this.broadcastRoomState();
      return true;
    }

    const alreadyOwned =
      (def.slot === 'primary' && p.hasPrimary && p.loadout.primary === itemId) ||
      (def.slot === 'secondary' && p.loadout.secondary === itemId);
    const cost = !isEcon || alreadyOwned ? 0 : def.price;

    let prevCredit = 0;
    let prevItem: WeaponId = p.loadout[def.slot];
    let prevHasPrimary = p.hasPrimary;
    let prevAmmo = p.ammoByWeapon[prevItem] ?? WEAPONS[prevItem].magSize;
    if (isEcon && existingRec && !alreadyOwned) {
      prevCredit = existingRec.cost;
      prevItem = existingRec.prevItem;
      prevHasPrimary = existingRec.prevHasPrimary;
      prevAmmo = existingRec.prevAmmo;
    }

    if (isEcon && p.money + prevCredit < cost) {
      this.sink.emitToPlayer(p.id, 'player:loadoutDenied', {
        reason: `Yetersiz para! ($${cost} gerekli)`,
      });
      return false;
    }
    if (isEcon && !alreadyOwned) {
      p.money = Math.max(0, Math.min(CS_MAX_MONEY, p.money + prevCredit - cost));
      const newRec: BoughtSlotRecord = { item: itemId, cost, prevItem, prevHasPrimary, prevAmmo };
      if (def.slot === 'primary') p.boughtThisRound.primary = newRec;
      else p.boughtThisRound.secondary = newRec;
    }

    p.loadout[def.slot] = itemId;
    if (def.slot === 'primary') p.hasPrimary = true;
    p.weaponId = itemId;
    p.ammoByWeapon[itemId] = def.magSize;
    p.reloadUntil = 0;

    this.emitLoadoutState(p, { boughtItem: itemId, immediate: true });
    this.broadcastRoomState();
    return true;
  }

  startMatch(requesterId: string): { ok: true } | { ok: false; error: string } {
    if (requesterId !== this.hostId) {
      return { ok: false, error: 'Yalnızca oda kurucusu maçı başlatabilir.' };
    }
    if (this.players.size < 1) {
      return { ok: false, error: 'Maç başlatmak için oyuncu gerekli.' };
    }

    this.status = 'playing';
    this.scores = { alpha: 0, omega: 0 };
    this.lossStreak = { alpha: 0, omega: 0 };
    this.bombPlantedThisRound = false;
    this.timeRemainingSec = this.settings.timeLimitSec;
    this.roundNumber = 1;
    this.domScoreAccum = 0;
    this.grenades = [];
    this.smokeClouds = [];
    this.droppedWeapons = [];
    this.resetZones();

    for (const p of this.players.values()) {
      p.kills = 0;
      p.deaths = 0;
      p.assists = 0;
      p.score = 0;
      p.money = CS_START_MONEY;
      p.grenades = STARTING_GRENADES;
      p.smokes = STARTING_SMOKES;
      p.flashes = STARTING_FLASHES;
      p.armor = 0;
      p.hasHelmet = false;
      p.hasDefuseKit = false;
      if (this.isRoundMode()) {
        p.hasPrimary = false;
        p.loadout.secondary = 'gun_a';
        p.weaponId = 'gun_a';
        p.alive = false;
      } else {
        if (p.isBot) {
          p.hasPrimary = true;
          p.weaponId = p.loadout.primary;
        } else {
          p.hasPrimary = false;
          p.weaponId = p.loadout.secondary;
        }
      }
    }

    if (this.isRoundMode()) {
      this.startRound(1);
    } else {
      this.roundPhase = 'live';
      this.roundTimerSec = 0;
      this.spawnAllPlayers();
    }

    this.sink.emitToRoom(this.roomId, 'match:started', this.getRoomState());
    this.broadcastRoomState();
    this.startLoop();
    return { ok: true };
  }

  returnToLobby(requesterId: string): { ok: true } | { ok: false; error: string } {
    if (requesterId !== this.hostId) {
      return { ok: false, error: 'Yalnızca oda kurucusu lobiye dönebilir.' };
    }
    this.stopLoop();
    this.status = 'lobby';
    this.scores = { alpha: 0, omega: 0 };
    this.grenades = [];
    this.smokeClouds = [];
    this.droppedWeapons = [];
    this.resetZones();
    this.broadcastRoomState();
    return { ok: true };
  }

  private botAutoBuyCS(p: ServerPlayer): void {
    let money = p.money;
    if (!p.hasPrimary) {
      const order: WeaponId[] =
        p.team === 'alpha'
          ? ['rifle_a', 'ar_g', 'shotgun_i', 'uzi_c']
          : ['rifle_a', 'ar_a', 'shotgun_i', 'uzi_c'];
      for (const wid of order) {
        if (wid === 'rifle_a' && Math.random() > 0.22) continue;
        const price = WEAPONS[wid].price;
        if (money >= price) {
          money -= price;
          p.loadout.primary = wid;
          p.hasPrimary = true;
          break;
        }
      }
    }
    if (!p.hasPrimary && p.loadout.secondary === 'gun_a' && money >= 650 && Math.random() < 0.65) {
      money -= 650;
      p.loadout.secondary = 'gun_b';
    }
    if (p.armor < 60 && money >= KEVLAR_HELMET_PRICE && Math.random() < 0.72) {
      money -= KEVLAR_HELMET_PRICE;
      p.armor = 100;
      p.hasHelmet = true;
    } else if (p.armor < 60 && money >= KEVLAR_PRICE && Math.random() < 0.55) {
      money -= KEVLAR_PRICE;
      p.armor = 100;
    }
    if (p.team === 'omega' && this.settings.mode === 'bomb' && !p.hasDefuseKit && money >= DEFUSE_KIT_PRICE && Math.random() < 0.55) {
      money -= DEFUSE_KIT_PRICE;
      p.hasDefuseKit = true;
    }
    p.money = money;
  }

  private spawnAllPlayers(): void {
    let alphaIdx = 0;
    let omegaIdx = 0;
    const isEcon = this.isRoundMode();
    for (const p of this.players.values()) {
      const survived = p.alive && this.roundNumber > 1;
      const idx = p.team === 'alpha' ? alphaIdx++ : omegaIdx++;
      const spawn = this.pickSpawn(p.team, idx);
      p.pos.x = spawn.pos.x;
      p.pos.y = spawn.pos.y;
      p.pos.z = spawn.pos.z;
      p.yaw = spawn.yaw;
      p.pitch = 0;
      p.hp = PLAYER_MAX_HP;
      p.alive = true;
      p.crouching = false;
      p.respawnAt = 0;
      p.spawnedAt = Date.now();
      p.boughtThisRound = { he: 0, smoke: 0, flash: 0 };
      if (isEcon) {
        if (!survived) {
          p.hasPrimary = false;
          p.loadout.secondary = 'gun_a';
          p.grenades = STARTING_GRENADES;
          p.smokes = STARTING_SMOKES;
          p.flashes = STARTING_FLASHES;
          p.armor = 0;
          p.hasHelmet = false;
          p.hasDefuseKit = false;
        }
        if (p.isBot) this.botAutoBuyCS(p);
        p.weaponId = p.hasPrimary ? p.loadout.primary : p.loadout.secondary;
      } else {
        if (p.isBot) {
          p.hasPrimary = true;
          p.weaponId = p.loadout.primary;
        } else {
          p.hasPrimary = false;
          p.weaponId = p.loadout.secondary;
        }
        p.grenades = STARTING_GRENADES;
        p.smokes = STARTING_SMOKES;
        p.flashes = STARTING_FLASHES;
        p.armor = 0;
        p.hasHelmet = false;
        p.hasDefuseKit = false;
      }
      p.ammoByWeapon = this.createAmmoMap(p.loadout);
      p.reloadUntil = 0;
      p.animState = 'idle';
      p.history = [];
      if (p.botAI) {
        p.botAI.alive = true;
        p.botAI.blindUntil = 0;
        p.botAI.weaponId = p.weaponId;
        p.botAI.ammo = WEAPONS[p.weaponId].magSize;
        p.botAI.reloadUntil = 0;
        p.botAI.path = [];
        p.botAI.yaw = spawn.yaw;
        p.botAI.pitch = 0;
      }
      if (!p.isBot) {
        this.sink.emitToPlayer(p.id, 'player:respawn', {
          pos: { ...p.pos },
          yaw: p.yaw,
          hp: p.hp,
          weaponId: p.weaponId,
          ammo: p.ammoByWeapon[p.weaponId],
          hasPrimary: p.hasPrimary,
          loadout: { ...p.loadout },
          money: p.money,
          grenades: p.grenades,
          smokes: p.smokes,
          flashes: p.flashes,
          armor: p.armor,
          hasHelmet: p.hasHelmet,
          hasDefuseKit: p.hasDefuseKit,
        });
      }
    }
  }

  private startRound(num: number): void {
    this.roundNumber = num;
    this.roundPhase = 'prep';
    this.roundTimerSec = 5.0;
    this.timeRemainingSec = this.settings.timeLimitSec;
    this.bombPlantedThisRound = false;
    this.grenades = [];
    this.smokeClouds = [];
    this.droppedWeapons = [];
    this.resetBombState();
    this.spawnAllPlayers();
    this.sink.emitToRoom(this.roomId, 'round:start', {
      roundNumber: this.roundNumber,
      prepSec: this.roundTimerSec,
      scores: { ...this.scores },
    });
  }

  handleBombAction(playerId: string, active: boolean): void {
    if (this.status !== 'playing' || this.settings.mode !== 'bomb') return;
    const p = this.players.get(playerId);
    if (!p || !p.alive || this.roundPhase !== 'live') {
      if (p) p.bombAction = false;
      return;
    }
    p.bombAction = active;
  }

  private findBombSite(pos: Vec3): string {
    const mapZones = getMap(this.settings.mapId).captureZones;
    for (const z of mapZones) {
      if (z.id !== 'A' && z.id !== 'B') continue;
      const dx = pos.x - z.position.x;
      const dz = pos.z - z.position.z;
      if (dx * dx + dz * dz <= z.radius * z.radius) return z.id;
    }
    return '';
  }

  private stepBomb(dt: number): void {
    if (this.status !== 'playing' || this.roundPhase !== 'live') return;
    const b = this.bombState;
    if (b.status === 'planted') {
      b.timerSec = Math.max(0, b.timerSec - dt);
      if (b.timerSec <= 0) {
        b.status = 'exploded';
        b.actorId = '';
        b.actionType = '';
        b.actionProgress = 0;
        this.sink.emitToRoom(this.roomId, 'combat:grenadeExplode', {
          id: 'c4_blast',
          team: 'alpha',
          pos: { x: b.pos.x, y: b.pos.y + 0.4, z: b.pos.z },
          radius: BOMB_LETHAL_RADIUS,
        });
        this.sink.emitToRoom(this.roomId, 'bomb:event', { type: 'exploded', siteId: b.siteId });
        for (const p of this.players.values()) {
          if (!p.alive) continue;
          const dx = p.pos.x - b.pos.x;
          const dy = p.pos.y - b.pos.y;
          const dz = p.pos.z - b.pos.z;
          const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (d <= BOMB_EXPLODE_RADIUS) {
            const dmg =
              d <= BOMB_LETHAL_RADIUS
                ? 999
                : Math.round(90 * (1 - (d - BOMB_LETHAL_RADIUS) / Math.max(1, BOMB_EXPLODE_RADIUS - BOMB_LETHAL_RADIUS)));
            p.hp = Math.max(0, p.hp - dmg);
            if (!p.isBot) {
              this.sink.emitToPlayer(p.id, 'combat:damage', {
                attackerId: 'c4',
                attackerPos: { x: b.pos.x, y: b.pos.y, z: b.pos.z },
                damage: dmg,
                headshot: false,
                hp: p.hp,
              });
            }
            if (p.hp <= 0) {
              p.alive = false;
              p.animState = 'death';
              p.deaths += 1;
              this.sink.emitToRoom(this.roomId, 'combat:kill', {
                id: `c4_${Date.now()}_${p.id}`,
                killerId: 'c4',
                killerName: 'C4 PATLAMA',
                killerTeam: 'alpha',
                victimId: p.id,
                victimName: p.nickname,
                victimTeam: p.team,
                weaponId: 'c4',
                headshot: false,
                timestamp: Date.now(),
              });
            }
          }
        }
        this.endRound('alpha', 'C4 patladı — Alpha takımı turu kazandı!');
        return;
      }
    }
    if (b.status !== 'none' && b.status !== 'planted') return;

    let valid = false;
    if (b.actorId) {
      const ap = this.players.get(b.actorId);
      if (ap && ap.alive && ap.bombAction) {
        if (b.status === 'none' && ap.team === 'alpha' && this.findBombSite(ap.pos) !== '') {
          valid = true;
        } else if (b.status === 'planted' && ap.team === 'omega') {
          const dx = ap.pos.x - b.pos.x;
          const dz = ap.pos.z - b.pos.z;
          if (dx * dx + dz * dz <= BOMB_DEFUSE_RADIUS * BOMB_DEFUSE_RADIUS) valid = true;
        }
      }
    }
    if (!valid) {
      b.actorId = '';
      b.actionType = '';
      b.actionProgress = 0;
      for (const p of this.players.values()) {
        if (!p.alive || !p.bombAction) continue;
        if (b.status === 'none' && p.team === 'alpha' && this.findBombSite(p.pos) !== '') {
          b.actorId = p.id;
          b.actionType = 'plant';
          b.actionProgress = 0;
          valid = true;
          break;
        } else if (b.status === 'planted' && p.team === 'omega') {
          const dx = p.pos.x - b.pos.x;
          const dz = p.pos.z - b.pos.z;
          if (dx * dx + dz * dz <= BOMB_DEFUSE_RADIUS * BOMB_DEFUSE_RADIUS) {
            b.actorId = p.id;
            b.actionType = 'defuse';
            b.actionProgress = 0;
            valid = true;
            break;
          }
        }
      }
    }
    if (!valid) return;
    const act = this.players.get(b.actorId);
    if (!act) return;
    act.crouching = true;
    act.animState = b.actionType || 'plant';
    const dur =
      b.actionType === 'plant'
        ? BOMB_PLANT_SEC
        : act.hasDefuseKit
        ? BOMB_DEFUSE_KIT_SEC
        : BOMB_DEFUSE_SEC;
    b.actionProgress = Math.min(1, b.actionProgress + dt / dur);
    if (b.actionProgress >= 1) {
      act.bombAction = false;
      if (b.actionType === 'plant') {
        const site = this.findBombSite(act.pos) || 'A';
        b.status = 'planted';
        this.bombPlantedThisRound = true;
        b.siteId = site;
        b.pos = { x: act.pos.x, y: act.pos.y, z: act.pos.z };
        b.timerSec = BOMB_FUSE_SEC;
        b.maxTimerSec = BOMB_FUSE_SEC;
        b.actorId = '';
        b.actionType = '';
        b.actionProgress = 0;
        act.score += 150;
        this.sink.emitToRoom(this.roomId, 'bomb:event', { type: 'planted', siteId: site, actorName: act.nickname });
      } else {
        b.status = 'defused';
        b.actorId = '';
        b.actionType = '';
        b.actionProgress = 0;
        act.score += 200;
        this.sink.emitToRoom(this.roomId, 'bomb:event', { type: 'defused', siteId: b.siteId, actorName: act.nickname });
        this.endRound('omega', 'Bomba imha edildi — Omega takımı turu kazandı!');
      }
    }
  }

  handlePlayerMove(playerId: string, input: ClientMoveInput): void {
    if (this.status !== 'playing') return;
    const p = this.players.get(playerId);
    if (!p || p.isBot || !p.alive) return;

    // During rounds prep phase, allow looking/weapon switch but keep player at spawn
    if (this.isRoundMode() && this.roundPhase === 'prep') {
      p.yaw = Number.isFinite(input.yaw) ? input.yaw : p.yaw;
      p.pitch = Math.max(-1.5, Math.min(1.5, Number.isFinite(input.pitch) ? input.pitch : 0));
      p.animState = 'idle';
      return;
    }
    if (this.settings.mode === 'bomb' && this.bombState.actorId === playerId) {
      p.yaw = Number.isFinite(input.yaw) ? input.yaw : p.yaw;
      p.pitch = Math.max(-1.5, Math.min(1.5, Number.isFinite(input.pitch) ? input.pitch : 0));
      p.crouching = true;
      p.animState = this.bombState.actionType || 'plant';
      return;
    }

    // Validate finite numbers and basic anti-teleport clamp
    const nextPos: Vec3 = {
      x: Number.isFinite(input.x) ? input.x : p.pos.x,
      y: Number.isFinite(input.y) ? Math.max(0.2, Math.min(18, input.y)) : p.pos.y,
      z: Number.isFinite(input.z) ? input.z : p.pos.z,
    };

    const dx = nextPos.x - p.pos.x;
    const dz = nextPos.z - p.pos.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    if (dist > 4.5) {
      // Soft clamp unusually large jumps
      nextPos.x = p.pos.x + (dx / dist) * 4.5;
      nextPos.z = p.pos.z + (dz / dist) * 4.5;
    }

    resolvePlayerCollision(nextPos, !!input.crouching, undefined, this.settings.mapId);
    p.pos = nextPos;
    p.yaw = Number.isFinite(input.yaw) ? input.yaw : p.yaw;
    p.pitch = Math.max(-1.52, Math.min(1.52, Number.isFinite(input.pitch) ? input.pitch : 0));
    p.crouching = !!input.crouching;

    if (
      isValidWeaponId(input.weaponId) &&
      (input.weaponId === 'knife' ||
        input.weaponId === p.loadout.primary ||
        input.weaponId === p.loadout.secondary)
    ) {
      if (p.weaponId !== input.weaponId) {
        p.weaponId = input.weaponId;
        p.reloadUntil = 0;
        if (p.ammoByWeapon[p.weaponId] === undefined) {
          p.ammoByWeapon[p.weaponId] = WEAPONS[p.weaponId].magSize;
        }
      }
    }

    p.animState = input.animState || 'idle';

    // Record lag compensation history (keep last 650ms for smooth interpolated rewind)
    const now = Date.now();
    this.recordHistorySample(p, now);
  }

  private recordHistorySample(p: ServerPlayer, now: number): void {
    const last = p.history.length > 0 ? p.history[p.history.length - 1] : null;
    if (last && now - last.time < 15) {
      last.time = now;
      last.x = p.pos.x;
      last.y = p.pos.y;
      last.z = p.pos.z;
      last.crouching = p.crouching;
    } else {
      p.history.push({
        time: now,
        x: p.pos.x,
        y: p.pos.y,
        z: p.pos.z,
        crouching: p.crouching,
      });
    }
    while (p.history.length > 22 || (p.history.length > 2 && now - p.history[0].time > 650)) {
      p.history.shift();
    }
  }

  handlePlayerReload(playerId: string): void {
    if (this.status !== 'playing') return;
    const p = this.players.get(playerId);
    if (!p || !p.alive || p.isBot) return;
    const weapon = WEAPONS[p.weaponId];
    const currentAmmo = p.ammoByWeapon[p.weaponId] ?? weapon.magSize;
    if (currentAmmo >= weapon.magSize) return;
    const now = Date.now();
    if (p.reloadUntil > now) return;
    p.reloadUntil = now + weapon.reloadTimeSec * 1000;
    p.animState = 'reload';
  }

  handlePlayerThrowGrenade(playerId: string, input: ClientThrowGrenadeInput): boolean {
    if (this.status !== 'playing') return false;
    if (this.isRoundMode() && this.roundPhase !== 'live') return false;
    if (this.settings.mode === 'bomb' && this.bombState.actorId === playerId) return false;

    const p = this.players.get(playerId);
    const gtype: GrenadeType =
      input?.grenadeType === 'smoke'
        ? 'smoke'
        : input?.grenadeType === 'flash'
        ? 'flash'
        : 'he';
    if (!p || !p.alive || p.isBot) return false;
    const gCount = gtype === 'smoke' ? p.smokes : gtype === 'flash' ? p.flashes : p.grenades;
    if (gCount <= 0) return false;

    const now = Date.now();
    if (now - p.lastGrenadeAt < 550) return false;

    const dir = input?.dir;
    if (!dir || !Number.isFinite(dir.x) || !Number.isFinite(dir.y) || !Number.isFinite(dir.z)) {
      return false;
    }
    const len = Math.sqrt(dir.x * dir.x + dir.y * dir.y + dir.z * dir.z) || 1;
    const nx = dir.x / len;
    const ny = dir.y / len;
    const nz = dir.z / len;

    if (gtype === 'smoke') {
      p.smokes -= 1;
      if (p.boughtThisRound.smoke > 0) p.boughtThisRound.smoke -= 1;
    } else if (gtype === 'flash') {
      p.flashes -= 1;
      if (p.boughtThisRound.flash > 0) p.boughtThisRound.flash -= 1;
    } else {
      p.grenades -= 1;
      if (p.boughtThisRound.he > 0) p.boughtThisRound.he -= 1;
    }
    p.lastGrenadeAt = now;

    const eyeH = p.crouching ? PLAYER_CROUCH_EYE_HEIGHT : PLAYER_EYE_HEIGHT;
    const speed = gtype === 'smoke' ? 21.5 : gtype === 'flash' ? 23.5 : 22.5;
    const fuseSec = gtype === 'flash' ? 1.45 : GRENADE_FUSE_SEC;
    const g: ServerGrenade = {
      id: `g_${++this.grenadeCounter}`,
      ownerId: p.id,
      team: p.team,
      grenadeType: gtype,
      pos: {
        x: p.pos.x + nx * 0.55,
        y: p.pos.y + eyeH - 0.1,
        z: p.pos.z + nz * 0.55,
      },
      vel: {
        x: nx * speed,
        y: ny * speed + 3.4,
        z: nz * speed,
      },
      createdAt: now,
      explodeAt: now + fuseSec * 1000,
      fuseSec,
    };
    this.grenades.push(g);
    this.sink.emitToRoom(this.roomId, 'combat:grenadeThrown', {
      id: g.id,
      shooterId: p.id,
      team: p.team,
      pos: { ...g.pos },
    });
    return true;
  }

  private spawnDroppedWeapon(weaponId: WeaponId, ammo: number, pos: Vec3, yaw: number): void {
    const def = WEAPONS[weaponId];
    const clampedAmmo = Math.max(0, Math.min(def.magSize, Math.round(ammo)));
    this.droppedWeapons.push({
      id: `dw_${++this.dropCounter}`,
      weaponId,
      ammo: clampedAmmo,
      pos: { x: pos.x, y: 0, z: pos.z },
      yaw,
      ttlSec: DROPPED_WEAPON_TTL_SEC,
    });
  }

  handlePlayerPickupWeapon(playerId: string): boolean {
    if (this.status !== 'playing') return false;
    const p = this.players.get(playerId);
    if (!p || !p.alive || p.isBot) return false;

    // Find closest dropped weapon within PICKUP_RADIUS
    let bestIdx = -1;
    let bestDistSq = PICKUP_RADIUS * PICKUP_RADIUS;
    for (let i = 0; i < this.droppedWeapons.length; i++) {
      const dw = this.droppedWeapons[i];
      const dx = dw.pos.x - p.pos.x;
      const dz = dw.pos.z - p.pos.z;
      const d2 = dx * dx + dz * dz;
      if (d2 <= bestDistSq) {
        bestDistSq = d2;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) return false;

    const picked = this.droppedWeapons.splice(bestIdx, 1)[0];
    const slot = WEAPONS[picked.weaponId].slot;
    if (slot === 'melee') return false;
    if (slot === 'primary') {
      if (p.hasPrimary) {
        const oldWeaponId = p.loadout.primary;
        const oldAmmo = p.ammoByWeapon[oldWeaponId] ?? WEAPONS[oldWeaponId].magSize;
        this.spawnDroppedWeapon(oldWeaponId, oldAmmo, p.pos, p.yaw);
      }
      p.hasPrimary = true;
    } else {
      const oldWeaponId = p.loadout.secondary;
      const oldAmmo = p.ammoByWeapon[oldWeaponId] ?? WEAPONS[oldWeaponId].magSize;
      this.spawnDroppedWeapon(oldWeaponId, oldAmmo, p.pos, p.yaw);
    }

    // Equip the picked-up weapon with its exact preserved remaining ammo
    p.loadout[slot] = picked.weaponId;
    p.weaponId = picked.weaponId;
    p.ammoByWeapon[picked.weaponId] = picked.ammo;
    p.reloadUntil = 0;

    this.sink.emitToPlayer(p.id, 'player:loadoutApplied', {
      loadout: { ...p.loadout },
      weaponId: p.weaponId,
      ammo: picked.ammo,
      hasPrimary: p.hasPrimary,
      money: p.money,
      grenades: p.grenades,
      smokes: p.smokes,
      immediate: true,
    });
    this.broadcastRoomState();
    return true;
  }

  private stepDroppedWeapons(dt: number): void {
    for (let i = this.droppedWeapons.length - 1; i >= 0; i--) {
      this.droppedWeapons[i].ttlSec -= dt;
      if (this.droppedWeapons[i].ttlSec <= 0) {
        this.droppedWeapons.splice(i, 1);
      }
    }
  }

  private stepGrenades(dt: number, now: number): void {
    if (this.grenades.length === 0) return;
    const map = getMap(this.settings.mapId);
    const colliders = map.colliders;
    const r = 0.18;

    for (let i = this.grenades.length - 1; i >= 0; i--) {
      const g = this.grenades[i];
      g.vel.y -= 21 * dt;

      const prevX = g.pos.x;
      const prevZ = g.pos.z;

      g.pos.x += g.vel.x * dt;
      g.pos.y += g.vel.y * dt;
      g.pos.z += g.vel.z * dt;

      // Floor bounce (use Dust 2 real floor elevation so grenades never fall under the map!)
      const floorY =
        this.settings.mapId === 'de_dust2'
          ? (sampleDust2FloorY(g.pos.x, g.pos.z) ?? sampleDust2FloorY(prevX, prevZ) ?? 0)
          : 0;
      if (g.pos.y < floorY + r) {
        g.pos.y = floorY + r;
        if (Math.abs(g.vel.y) > 1.2) {
          g.vel.y = -g.vel.y * 0.45;
        } else {
          g.vel.y = 0;
        }
        g.vel.x *= 0.72;
        g.vel.z *= 0.72;
      }

      // Dust 2 wall bounce
      if (this.settings.mapId === 'de_dust2' && isDust2Blocked(g.pos.x, g.pos.z)) {
        const hitX = isDust2Blocked(g.pos.x, prevZ);
        const hitZ = isDust2Blocked(prevX, g.pos.z);
        if (hitX) {
          g.pos.x = prevX;
          g.vel.x = -g.vel.x * 0.52;
        }
        if (hitZ) {
          g.pos.z = prevZ;
          g.vel.z = -g.vel.z * 0.52;
        }
        if (!hitX && !hitZ) {
          g.pos.x = prevX;
          g.pos.z = prevZ;
          g.vel.x = -g.vel.x * 0.52;
          g.vel.z = -g.vel.z * 0.52;
        }
      }

      // Arena perimeter bounce
      if (g.pos.x < -map.arenaHalfX + r) {
        g.pos.x = -map.arenaHalfX + r;
        g.vel.x = Math.abs(g.vel.x) * 0.55;
      } else if (g.pos.x > map.arenaHalfX - r) {
        g.pos.x = map.arenaHalfX - r;
        g.vel.x = -Math.abs(g.vel.x) * 0.55;
      }
      if (g.pos.z < -map.arenaHalfZ + r) {
        g.pos.z = -map.arenaHalfZ + r;
        g.vel.z = Math.abs(g.vel.z) * 0.55;
      } else if (g.pos.z > map.arenaHalfZ - r) {
        g.pos.z = map.arenaHalfZ - r;
        g.vel.z = -Math.abs(g.vel.z) * 0.55;
      }

      // Bounce off map walls & props
      for (let c = 0; c < colliders.length; c++) {
        const b = colliders[c];
        if (b.kind === 'wall') continue;
        if (g.pos.y + r < b.minY || g.pos.y - r > b.maxY) continue;
        if (
          g.pos.x + r > b.minX &&
          g.pos.x - r < b.maxX &&
          g.pos.z + r > b.minZ &&
          g.pos.z - r < b.maxZ
        ) {
          // Reflect along axis of entry
          const wasOutX = prevX + r <= b.minX || prevX - r >= b.maxX;
          const wasOutZ = prevZ + r <= b.minZ || prevZ - r >= b.maxZ;
          if (wasOutX && !wasOutZ) {
            g.pos.x = prevX < b.minX ? b.minX - r : b.maxX + r;
            g.vel.x = -g.vel.x * 0.52;
          } else if (wasOutZ && !wasOutX) {
            g.pos.z = prevZ < b.minZ ? b.minZ - r : b.maxZ + r;
            g.vel.z = -g.vel.z * 0.52;
          } else {
            g.pos.y = b.maxY + r;
            g.vel.y = Math.abs(g.vel.y) * 0.45;
          }
        }
      }

      // Fuse countdown using simulated dt so deterministic tests work cleanly
      g.fuseSec -= dt;
      if (g.fuseSec <= 0 || now >= g.explodeAt) {
        this.detonateGrenade(g);
        this.grenades.splice(i, 1);
      }
    }
  }

  private applyArmorDamage(victim: ServerPlayer, rawDmg: number, headshot: boolean, weaponId: string): number {
    if (victim.armor <= 0) return rawDmg;
    if (headshot && !victim.hasHelmet) return rawDmg;
    const mult = weaponId === 'knife' ? 0.85 : headshot ? 0.65 : 0.68;
    const hpDmg = Math.max(1, Math.round(rawDmg * mult));
    const armLoss = Math.max(1, Math.round(rawDmg * 0.35));
    victim.armor = Math.max(0, victim.armor - armLoss);
    if (victim.armor <= 0) victim.hasHelmet = false;
    return hpDmg;
  }

  private detonateGrenade(g: ServerGrenade): void {
    if (g.grenadeType === 'flash') {
      const flashOrigin: Vec3 = { x: g.pos.x, y: g.pos.y + 0.35, z: g.pos.z };
      const flashPayload: GrenadeExplodeBroadcast = {
        id: g.id,
        team: g.team,
        grenadeType: 'flash',
        pos: flashOrigin,
        radius: FLASH_RADIUS,
      };
      this.sink.emitToRoom(this.roomId, 'combat:grenadeExplode', flashPayload);
      const now = Date.now();
      for (const v of this.players.values()) {
        if (!v.alive || !v.isBot || !v.botAI) continue;
        const bEye: Vec3 = { x: v.pos.x, y: v.pos.y + PLAYER_EYE_HEIGHT, z: v.pos.z };
        const dx = flashOrigin.x - bEye.x;
        const dy = flashOrigin.y - bEye.y;
        const dz = flashOrigin.z - bEye.z;
        const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (dist > FLASH_RADIUS) continue;
        if (!hasLineOfSight(flashOrigin, bEye, this.settings.mapId)) continue;
        const fx = -Math.sin(v.yaw);
        const fz = -Math.cos(v.yaw);
        const dot = (fx * dx + fz * dz) / Math.max(0.01, dist);
        const durMs = (dot > -0.15 ? 3200 : 1400) * Math.max(0.35, Math.min(1, 1 - dist / (FLASH_RADIUS * 1.25)));
        v.botAI.blindUntil = Math.max(v.botAI.blindUntil ?? 0, now + durMs);
      }
      return;
    }
    if (g.grenadeType === 'smoke') {
      this.smokeClouds.push({
        id: `sm_${++this.smokeCounter}`,
        pos: { ...g.pos },
        radius: SMOKE_RADIUS,
        lifeSec: SMOKE_DURATION_SEC,
        maxLifeSec: SMOKE_DURATION_SEC,
      });
      const smokePayload: GrenadeExplodeBroadcast = {
        id: g.id,
        team: g.team,
        grenadeType: 'smoke',
        pos: { ...g.pos },
        radius: SMOKE_RADIUS,
      };
      this.sink.emitToRoom(this.roomId, 'combat:grenadeExplode', smokePayload);
      return;
    }

    const blastPayload: GrenadeExplodeBroadcast = {
      id: g.id,
      team: g.team,
      grenadeType: 'he',
      pos: { ...g.pos },
      radius: GRENADE_RADIUS,
    };
    this.sink.emitToRoom(this.roomId, 'combat:grenadeExplode', blastPayload);

    const owner = this.players.get(g.ownerId);
    const blastOrigin: Vec3 = { x: g.pos.x, y: g.pos.y + 0.35, z: g.pos.z };

    for (const victim of this.players.values()) {
      if (!victim.alive) continue;
      const isSelf = victim.id === g.ownerId;
      // No friendly fire on teammates
      if (victim.team === g.team && !isSelf) continue;

      const targetCenter: Vec3 = {
        x: victim.pos.x,
        y: victim.pos.y + 1.0,
        z: victim.pos.z,
      };
      const dx = targetCenter.x - blastOrigin.x;
      const dy = targetCenter.y - blastOrigin.y;
      const dz = targetCenter.z - blastOrigin.z;
      const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (dist > GRENADE_RADIUS) continue;

      // Wall occlusion prevents blasting through thick walls
      if (!hasLineOfSight(blastOrigin, targetCenter, this.settings.mapId)) {
        continue;
      }

      const falloff =
        dist <= 2.2
          ? 1.0
          : Math.max(0.18, 1 - (dist - 2.2) / (GRENADE_RADIUS - 2.2));
      let rawDmg = Math.round(GRENADE_MAX_DAMAGE * falloff);
      if (isSelf) rawDmg = Math.round(rawDmg * 0.45);
      if (rawDmg <= 0) continue;
      const dmg = this.applyArmorDamage(victim, rawDmg, false, 'grenade');

      victim.hp = Math.max(0, victim.hp - dmg);
      const killed = victim.hp <= 0;

      if (owner && !owner.isBot && !isSelf) {
        const confirm: HitConfirmPayload = {
          targetId: victim.id,
          damage: dmg,
          headshot: false,
          killed,
          remainingHp: victim.hp,
        };
        this.sink.emitToPlayer(owner.id, 'combat:hitConfirm', confirm);
      }

      if (!victim.isBot) {
        const dmgPayload: DamageTakenPayload = {
          attackerId: g.ownerId,
          attackerPos: { ...g.pos },
          damage: dmg,
          headshot: false,
          hp: victim.hp,
        };
        this.sink.emitToPlayer(victim.id, 'combat:damage', dmgPayload);
      }

      if (killed && owner) {
        this.handleKill(owner, victim, 'grenade', false);
      }
    }
  }

  private getLagCompensatedPos(
    target: ServerPlayer,
    rewindMs: number,
    now = Date.now()
  ): { pos: Vec3; crouching: boolean } {
    if (target.history.length === 0 || rewindMs <= 0) {
      return { pos: target.pos, crouching: target.crouching };
    }
    const clampedRewind = Math.min(300, Math.max(0, rewindMs));
    const targetTime = now - clampedRewind;

    // Interpolate between newest history sample and live position if targetTime is after newest sample
    const newest = target.history[target.history.length - 1];
    if (targetTime >= newest.time) {
      const span = Math.max(1, now - newest.time);
      const u = Math.max(0, Math.min(1, (targetTime - newest.time) / span));
      return {
        pos: {
          x: newest.x + (target.pos.x - newest.x) * u,
          y: newest.y + (target.pos.y - newest.y) * u,
          z: newest.z + (target.pos.z - newest.z) * u,
        },
        crouching: u >= 0.5 ? target.crouching : newest.crouching,
      };
    }

    // Linearly interpolate between bracketing history samples
    for (let i = target.history.length - 2; i >= 0; i--) {
      const a = target.history[i];
      const b = target.history[i + 1];
      if (a.time <= targetTime && targetTime <= b.time) {
        const span = Math.max(1, b.time - a.time);
        const u = Math.max(0, Math.min(1, (targetTime - a.time) / span));
        return {
          pos: {
            x: a.x + (b.x - a.x) * u,
            y: a.y + (b.y - a.y) * u,
            z: a.z + (b.z - a.z) * u,
          },
          crouching: u >= 0.5 ? b.crouching : a.crouching,
        };
      }
    }

    const oldest = target.history[0];
    return {
      pos: { x: oldest.x, y: oldest.y, z: oldest.z },
      crouching: oldest.crouching,
    };
  }

  handlePlayerShoot(playerId: string, input: ClientShootInput): void {
    if (this.status !== 'playing') return;
    if (this.isRoundMode() && this.roundPhase !== 'live') return;

    const shooter = this.players.get(playerId);
    if (!shooter || !shooter.alive || shooter.isBot) return;

    const now = Date.now();
    if (shooter.reloadUntil > now) return;

    const weaponId =
      isValidWeaponId(input.weaponId) &&
      (input.weaponId === 'knife' ||
        input.weaponId === shooter.loadout.primary ||
        input.weaponId === shooter.loadout.secondary)
        ? input.weaponId
        : shooter.weaponId;
    shooter.weaponId = weaponId;
    const weapon = WEAPONS[weaponId];

    // Finish pending reload if expired
    if (shooter.reloadUntil > 0 && shooter.reloadUntil <= now) {
      shooter.ammoByWeapon[weaponId] = weapon.magSize;
      shooter.reloadUntil = 0;
    }

    const minIntervalMs = (60_000 / weapon.fireRateRpm) * 0.85;
    if (now - shooter.lastShotAt < minIntervalMs) return;

    if (weaponId !== 'knife') {
      const ammo = shooter.ammoByWeapon[weaponId] ?? weapon.magSize;
      if (ammo <= 0) return;
      shooter.ammoByWeapon[weaponId] = ammo - 1;
    }
    shooter.lastShotAt = now;

    // Server-anchored eye origin with safe corner-peek reconciliation (prevents wall-clipping stale shots!)
    const eyeH = shooter.crouching ? PLAYER_CROUCH_EYE_HEIGHT : PLAYER_EYE_HEIGHT;
    const serverOrigin: Vec3 = {
      x: shooter.pos.x,
      y: shooter.pos.y + eyeH,
      z: shooter.pos.z,
    };
    let shotOrigin: Vec3 = serverOrigin;
    if (
      input.origin &&
      Number.isFinite(input.origin.x) &&
      Number.isFinite(input.origin.y) &&
      Number.isFinite(input.origin.z)
    ) {
      let ox = input.origin.x - serverOrigin.x;
      const oy = Math.max(-0.40, Math.min(0.40, input.origin.y - serverOrigin.y));
      let oz = input.origin.z - serverOrigin.z;
      const hDist = Math.sqrt(ox * ox + oz * oz);
      if (hDist > 0.75) {
        const sc = 0.75 / hDist;
        ox *= sc;
        oz *= sc;
      }
      const candidate: Vec3 = {
        x: serverOrigin.x + ox,
        y: serverOrigin.y + oy,
        z: serverOrigin.z + oz,
      };
      if (hDist < 0.05 || hasLineOfSight(serverOrigin, candidate, this.settings.mapId)) {
        shotOrigin = candidate;
      }
    }

    // Account for half RTT + client interpolation buffer (~68ms) across BOTH humans and bots
    const interpCompensationMs = 68;
    const rewindMs = Math.min(300, Math.max(0, shooter.ping * 0.5 + interpCompensationMs));
    const targets: CombatTarget[] = [];
    for (const other of this.players.values()) {
      const comp = this.getLagCompensatedPos(other, rewindMs, now);
      targets.push({
        id: other.id,
        team: other.team,
        alive: other.alive,
        crouching: comp.crouching,
        pos: comp.pos,
      });
    }

    const res = resolveAuthoritativeShot(
      shooter.id,
      shooter.team,
      shotOrigin,
      input.dir,
      weapon,
      !!input.ads,
      targets,
      0,
      this.settings.mapId
    );

    this.applyShotResults(shooter, shotOrigin, weaponId, res);
  }

  private applyShotResults(
    shooter: ServerPlayer,
    origin: Vec3,
    weaponId: WeaponId,
    res: ReturnType<typeof resolveAuthoritativeShot>
  ): void {
    // Broadcast tracers to all players (cap shotgun broadcast to 4 representative tracers for bandwidth)
    const step = res.pellets.length > 4 ? 2 : 1;
    for (let i = 0; i < res.pellets.length; i += step) {
      const pel = res.pellets[i];
      const shotMsg: ShotBroadcast = {
        shooterId: shooter.id,
        team: shooter.team,
        weaponId,
        origin,
        hitPoint: pel.hitPoint,
        hitPlayerId: pel.hitPlayerId,
        headshot: pel.headshot,
      };
      this.sink.emitToRoom(this.roomId, 'combat:shot', shotMsg);
    }

    // Apply aggregated damage per victim
    for (const [victimId, dmgInfo] of res.damageByTarget.entries()) {
      const victim = this.players.get(victimId);
      if (!victim || !victim.alive) continue;

      const dmg = this.applyArmorDamage(victim, dmgInfo.damage, dmgInfo.headshot, weaponId);
      victim.hp = Math.max(0, victim.hp - dmg);
      const killed = victim.hp <= 0;

      if (!shooter.isBot) {
        const confirm: HitConfirmPayload = {
          targetId: victim.id,
          damage: dmg,
          headshot: dmgInfo.headshot,
          killed,
          remainingHp: victim.hp,
        };
        this.sink.emitToPlayer(shooter.id, 'combat:hitConfirm', confirm);
      }

      if (!victim.isBot) {
        const dmgPayload: DamageTakenPayload = {
          attackerId: shooter.id,
          attackerPos: { ...shooter.pos },
          damage: dmg,
          headshot: dmgInfo.headshot,
          hp: victim.hp,
        };
        this.sink.emitToPlayer(victim.id, 'combat:damage', dmgPayload);
      }

      if (killed) {
        this.handleKill(shooter, victim, weaponId, dmgInfo.headshot);
      }
    }
  }

  private handleKill(
    killer: ServerPlayer,
    victim: ServerPlayer,
    weaponId: KillWeaponId,
    headshot: boolean
  ): void {
    victim.alive = false;
    victim.hp = 0;
    victim.armor = 0;
    victim.hasHelmet = false;
    victim.hasDefuseKit = false;
    victim.deaths += 1;
    victim.animState = 'death';
    if (victim.botAI) {
      victim.botAI.alive = false;
    }

    // Drop victim's active weapon (never drop knife!) with its exact remaining ammo for 15 seconds
    const dropWid: WeaponId =
      victim.weaponId === 'knife'
        ? victim.hasPrimary
          ? victim.loadout.primary
          : victim.loadout.secondary
        : victim.weaponId;
    const droppedAmmo = victim.botAI
      ? victim.botAI.ammo
      : victim.ammoByWeapon[dropWid] ?? WEAPONS[dropWid].magSize;
    this.spawnDroppedWeapon(dropWid, droppedAmmo, victim.pos, victim.yaw);

    killer.kills += 1;
    killer.score += headshot ? 125 : 100;
    if (this.isRoundMode() && killer.id !== victim.id) {
      killer.money = Math.min(CS_MAX_MONEY, killer.money + CS_KILL_REWARD);
    }

    if (!this.isRoundMode()) {
      victim.respawnAt = Date.now() + 4000;
    } else {
      victim.respawnAt = 0;
    }

    const entry: KillFeedEntry = {
      id: `k_${++this.killCounter}`,
      killerId: killer.id,
      killerName: killer.nickname,
      killerTeam: killer.team,
      victimId: victim.id,
      victimName: victim.nickname,
      victimTeam: victim.team,
      weaponId,
      headshot,
      timestamp: Date.now(),
    };
    this.sink.emitToRoom(this.roomId, 'combat:kill', entry);

    if (this.settings.mode === 'tdm') {
      this.scores[killer.team] += 1;
      if (this.scores[killer.team] >= this.settings.scoreLimit) {
        this.finishMatch(
          killer.team,
          `${killer.team === 'alpha' ? 'ALPHA' : 'OMEGA'} takımı ${this.settings.scoreLimit} öldürmeye ulaştı!`
        );
      }
    } else if (this.isRoundMode()) {
      this.checkRoundWinCondition();
    }
  }

  private checkRoundWinCondition(): void {
    if (this.status !== 'playing' || !this.isRoundMode() || this.roundPhase !== 'live') {
      return;
    }
    let alphaAlive = 0;
    let omegaAlive = 0;
    let alphaTotal = 0;
    let omegaTotal = 0;
    for (const p of this.players.values()) {
      if (p.team === 'alpha') {
        alphaTotal++;
        if (p.alive) alphaAlive++;
      } else {
        omegaTotal++;
        if (p.alive) omegaAlive++;
      }
    }

    if (alphaTotal > 0 && omegaTotal > 0) {
      const planted = this.settings.mode === 'bomb' && this.bombState.status === 'planted';
      if (alphaAlive === 0 && omegaAlive === 0) {
        this.endRound(planted ? 'alpha' : 'draw', planted ? 'C4 kurulu — Alpha kazandı!' : 'İki takım da aynı anda elendi.');
      } else if (omegaAlive === 0) {
        this.endRound('alpha', 'Alpha takımı tüm rakipleri eledi!');
      } else if (alphaAlive === 0 && !planted) {
        this.endRound('omega', 'Omega takımı tüm rakipleri eledi!');
      }
    }
  }

  private endRound(winner: TeamId | 'draw', reason: string): void {
    if (this.roundPhase === 'round_end') return;
    this.roundPhase = 'round_end';
    this.roundTimerSec = 3.5;

    if (winner !== 'draw') {
      this.scores[winner] += 1;
      const loser: TeamId = winner === 'alpha' ? 'omega' : 'alpha';
      this.lossStreak[winner] = 0;
      this.lossStreak[loser] = (this.lossStreak[loser] || 0) + 1;
      const objWin = reason.includes('patladı') || reason.includes('imha');
      const winBonus = objWin ? CS_WIN_OBJECTIVE_REWARD : CS_WIN_REWARD;
      const loseBonus = CS_LOSS_BASE + CS_LOSS_STEP * Math.min(4, Math.max(0, this.lossStreak[loser] - 1));
      for (const p of this.players.values()) {
        if (p.team === winner) {
          p.money = Math.min(CS_MAX_MONEY, p.money + winBonus);
        } else {
          const extra = p.team === 'alpha' && this.bombPlantedThisRound ? CS_PLANT_LOSS_BONUS : 0;
          p.money = Math.min(CS_MAX_MONEY, p.money + loseBonus + extra);
        }
      }
    }

    const payload: RoundEndPayload = {
      winner,
      roundNumber: this.roundNumber,
      reason,
      scores: { ...this.scores },
    };
    this.sink.emitToRoom(this.roomId, 'round:end', payload);

    if (winner !== 'draw' && this.scores[winner] >= this.settings.scoreLimit) {
      this.finishMatch(
        winner,
        `${winner === 'alpha' ? 'ALPHA' : 'OMEGA'} takımı ${this.settings.scoreLimit} tur kazanarak galip geldi!`
      );
    }
  }

  private finishMatch(winner: TeamId | 'draw', reason: string): void {
    this.status = 'ended';
    this.stopLoop();

    const payload: MatchEndPayload = {
      winner,
      mode: this.settings.mode,
      scores: { ...this.scores },
      players: this.getLobbyPlayers(),
      reason,
    };
    this.sink.emitToRoom(this.roomId, 'match:ended', payload);
    this.broadcastRoomState();
  }

  private startLoop(): void {
    this.stopLoop();
    this.lastTickAt = Date.now();
    this.tickHandle = setInterval(() => this.tick(), 50); // 20 Hz
  }

  stopLoop(): void {
    if (this.tickHandle) {
      clearInterval(this.tickHandle);
      this.tickHandle = null;
    }
  }

  /** Exposed publicly for deterministic automated testing */
  tick(customDtSec?: number): void {
    if (this.status !== 'playing') return;

    const now = Date.now();
    const dt = customDtSec ?? Math.min(0.15, (now - this.lastTickAt) / 1000);
    this.lastTickAt = now;

    // 1. Finish expired reloads & handle TDM/Domination respawns
    for (const p of this.players.values()) {
      if (p.reloadUntil > 0 && p.reloadUntil <= now) {
        p.ammoByWeapon[p.weaponId] = WEAPONS[p.weaponId].magSize;
        p.reloadUntil = 0;
      }

      if (!p.alive && p.respawnAt > 0 && now >= p.respawnAt) {
        const spawn = this.pickSpawn(p.team);
        p.pos.x = spawn.pos.x;
        p.pos.y = spawn.pos.y;
        p.pos.z = spawn.pos.z;
        p.yaw = spawn.yaw;
        p.pitch = 0;
        p.hp = PLAYER_MAX_HP;
        p.alive = true;
        p.crouching = false;
        p.respawnAt = 0;
        p.spawnedAt = now;
        p.hasPrimary = p.isBot ? true : false;
        p.weaponId = p.isBot ? p.loadout.primary : p.loadout.secondary;
        p.grenades = STARTING_GRENADES;
        p.smokes = STARTING_SMOKES;
        p.flashes = STARTING_FLASHES;
        p.armor = 0;
        p.hasHelmet = false;
        p.hasDefuseKit = false;
        p.ammoByWeapon = this.createAmmoMap(p.loadout);
        p.reloadUntil = 0;
        p.animState = 'idle';
        if (p.botAI) {
          p.botAI.alive = true;
          p.botAI.weaponId = p.weaponId;
          p.botAI.ammo = WEAPONS[p.weaponId].magSize;
          p.botAI.reloadUntil = 0;
          p.botAI.path = [];
        }
        if (!p.isBot) {
          this.sink.emitToPlayer(p.id, 'player:respawn', {
            pos: { ...p.pos },
            yaw: p.yaw,
            hp: p.hp,
            weaponId: p.weaponId,
            ammo: p.ammoByWeapon[p.weaponId],
          });
        }
      }
    }

    // 2. Step Active Grenades, Smoke Clouds & Dropped Weapons
    this.stepGrenades(dt, now);
    for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
      this.smokeClouds[i].lifeSec -= dt;
      if (this.smokeClouds[i].lifeSec <= 0) {
        this.smokeClouds.splice(i, 1);
      }
    }
    this.stepDroppedWeapons(dt);

    // 3. Step AI Bots
    const canCombat = !this.isRoundMode() || this.roundPhase === 'live';
    const perception = Array.from(this.players.values()).map((p) => ({
      id: p.id,
      team: p.team,
      pos: p.pos,
      alive: p.alive,
      crouching: p.crouching,
    }));

    for (const p of this.players.values()) {
      if (!p.isBot || !p.botAI) continue;
      stepBotAI(
        p.botAI,
        dt,
        now,
        this.settings.mode,
        this.zones,
        perception,
        canCombat,
        (bot, origin, dir) => {
          const weapon = WEAPONS[bot.weaponId];
          const targets: CombatTarget[] = Array.from(this.players.values()).map((t) => ({
            id: t.id,
            team: t.team,
            alive: t.alive,
            crouching: t.crouching,
            pos: t.pos,
          }));
          // Bots have slight human-like aim inaccuracy (0.048 rad)
          const res = resolveAuthoritativeShot(
            p.id,
            p.team,
            origin,
            dir,
            weapon,
            false,
            targets,
            0.048,
            this.settings.mapId
          );
          this.applyShotResults(p, origin, bot.weaponId, res);
        },
        this.settings.mapId,
        this.smokeClouds
      );
      p.yaw = p.botAI.yaw;
      p.pitch = p.botAI.pitch;
      p.animState = p.botAI.animState;
    }

    // Record lag compensation history for ALL alive players (both bots and humans) every tick!
    for (const p of this.players.values()) {
      if (p.alive) {
        this.recordHistorySample(p, now);
      }
    }

    // 3. Mode-specific timers & scoring
    if (this.settings.mode === 'domination') {
      this.stepDomination(dt);
    } else if (this.settings.mode === 'bomb') {
      this.stepBomb(dt);
    }

    if (this.isRoundMode()) {
      if (this.roundPhase === 'prep') {
        this.roundTimerSec -= dt;
        if (this.roundTimerSec <= 0) {
          this.roundPhase = 'live';
          this.roundTimerSec = 0;
          // Start the 10-second buy countdown when the round goes live
          for (const pl of this.players.values()) {
            pl.spawnedAt = now;
          }
          this.sink.emitToRoom(this.roomId, 'round:live', {
            roundNumber: this.roundNumber,
          });
        }
      } else if (this.roundPhase === 'live') {
        const planted = this.settings.mode === 'bomb' && this.bombState.status === 'planted';
        if (!planted) {
          this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dt);
          if (this.timeRemainingSec <= 0) {
            if (this.settings.mode === 'bomb') {
              this.endRound('omega', 'Süre doldu — Bomba kurulmadı! Omega kazandı.');
            } else {
              let aAlive = 0;
              let oAlive = 0;
              for (const p of this.players.values()) {
                if (!p.alive) continue;
                if (p.team === 'alpha') aAlive++;
                else oAlive++;
              }
              if (aAlive > oAlive) this.endRound('alpha', 'Süre doldu — Alpha daha fazla oyuncuyla ayakta!');
              else if (oAlive > aAlive) this.endRound('omega', 'Süre doldu — Omega daha fazla oyuncuyla ayakta!');
              else this.endRound('draw', 'Süre doldu — Beraberlik!');
            }
          }
        }
      } else if (this.roundPhase === 'round_end') {
        this.roundTimerSec -= dt;
        if (this.roundTimerSec <= 0 && this.status === 'playing') {
          this.startRound(this.roundNumber + 1);
        }
      }
    } else {
      // TDM & Domination match countdown
      this.timeRemainingSec = Math.max(0, this.timeRemainingSec - dt);
      if (this.timeRemainingSec <= 0 && this.status === 'playing') {
        const winner: TeamId | 'draw' =
          this.scores.alpha > this.scores.omega
            ? 'alpha'
            : this.scores.omega > this.scores.alpha
            ? 'omega'
            : 'draw';
        this.finishMatch(winner, 'Maç süresi doldu!');
        return;
      }
    }

    // 4. Broadcast Snapshot
    if (this.status === 'playing') {
      this.sink.emitToRoom(this.roomId, 'game:snapshot', this.buildSnapshot(now));
    }
  }

  private stepDomination(dt: number): void {
    const mapZones = getMap(this.settings.mapId).captureZones;
    for (let i = 0; i < mapZones.length; i++) {
      const def = mapZones[i];
      const z = this.zones[i];
      let alphaIn = 0;
      let omegaIn = 0;

      for (const p of this.players.values()) {
        if (!p.alive) continue;
        const dx = p.pos.x - def.position.x;
        const dz = p.pos.z - def.position.z;
        if (dx * dx + dz * dz <= def.radius * def.radius) {
          if (p.team === 'alpha') alphaIn++;
          else omegaIn++;
        }
      }

      z.contested = alphaIn > 0 && omegaIn > 0;
      if (!z.contested && (alphaIn > 0 || omegaIn > 0)) {
        const rate = 24 * Math.min(3, Math.max(alphaIn, omegaIn)) * dt;
        if (alphaIn > 0) {
          z.progress = Math.min(100, z.progress + rate);
          if (z.progress >= 100 && z.owner !== 'alpha') {
            z.owner = 'alpha';
            for (const p of this.players.values()) {
              if (p.alive && p.team === 'alpha') {
                const dx = p.pos.x - def.position.x;
                const dz = p.pos.z - def.position.z;
                if (dx * dx + dz * dz <= def.radius * def.radius) p.score += 150;
              }
            }
          }
        } else if (omegaIn > 0) {
          z.progress = Math.max(-100, z.progress - rate);
          if (z.progress <= -100 && z.owner !== 'omega') {
            z.owner = 'omega';
            for (const p of this.players.values()) {
              if (p.alive && p.team === 'omega') {
                const dx = p.pos.x - def.position.x;
                const dz = p.pos.z - def.position.z;
                if (dx * dx + dz * dz <= def.radius * def.radius) p.score += 150;
              }
            }
          }
        }
      }
    }

    // Award points every 1.0s per owned zone
    this.domScoreAccum += dt;
    if (this.domScoreAccum >= 1.0) {
      const ticks = Math.floor(this.domScoreAccum);
      this.domScoreAccum -= ticks;
      for (const z of this.zones) {
        if (z.owner === 'alpha') this.scores.alpha += ticks;
        else if (z.owner === 'omega') this.scores.omega += ticks;
      }

      if (this.scores.alpha >= this.settings.scoreLimit) {
        this.finishMatch('alpha', `ALPHA takımı ${this.settings.scoreLimit} bölge puanına ulaştı!`);
      } else if (this.scores.omega >= this.settings.scoreLimit) {
        this.finishMatch('omega', `OMEGA takımı ${this.settings.scoreLimit} bölge puanına ulaştı!`);
      }
    }
  }

  private buildSnapshot(now: number): GameSnapshot {
    const players: PlayerNetState[] = [];
    for (const p of this.players.values()) {
      const buyInfo = this.getBuyWindowInfo(p, now);
      players.push({
        id: p.id,
        nickname: p.nickname,
        team: p.team,
        isBot: p.isBot,
        x: Math.round(p.pos.x * 100) / 100,
        y: Math.round(p.pos.y * 100) / 100,
        z: Math.round(p.pos.z * 100) / 100,
        yaw: Math.round(p.yaw * 1000) / 1000,
        pitch: Math.round(p.pitch * 1000) / 1000,
        hp: p.hp,
        maxHp: p.maxHp,
        alive: p.alive,
        crouching: p.crouching,
        weaponId: p.weaponId,
        hasPrimary: p.hasPrimary,
        money: p.money,
        grenades: p.grenades,
        smokes: p.smokes,
        flashes: p.flashes,
        armor: p.armor,
        hasHelmet: p.hasHelmet,
        hasDefuseKit: p.hasDefuseKit,
        refundable: buyInfo.canBuy ? this.getRefundableIds(p) : [],
        canBuyWeapon: buyInfo.canBuy,
        buyTimeLeftSec: buyInfo.timeLeftSec,
        animState: p.animState,
        respawnSec: !p.alive && p.respawnAt > now ? Math.ceil((p.respawnAt - now) / 1000) : 0,
        kills: p.kills,
        deaths: p.deaths,
        score: p.score,
      });
    }

    const grenades: GrenadeNetState[] = this.grenades.map((g) => ({
      id: g.id,
      team: g.team,
      grenadeType: g.grenadeType,
      x: Math.round(g.pos.x * 100) / 100,
      y: Math.round(g.pos.y * 100) / 100,
      z: Math.round(g.pos.z * 100) / 100,
      fuseRatio: Math.max(0, Math.min(1, 1 - g.fuseSec / GRENADE_FUSE_SEC)),
    }));

    const smokeClouds: SmokeCloudNetState[] = this.smokeClouds.map((s) => ({
      id: s.id,
      x: Math.round(s.pos.x * 100) / 100,
      y: Math.round(s.pos.y * 100) / 100,
      z: Math.round(s.pos.z * 100) / 100,
      radius: s.radius,
      lifeSec: Math.round(s.lifeSec * 10) / 10,
      maxLifeSec: s.maxLifeSec,
    }));

    const droppedWeapons: DroppedWeaponNetState[] = this.droppedWeapons.map((dw) => ({
      id: dw.id,
      weaponId: dw.weaponId,
      ammo: dw.ammo,
      x: Math.round(dw.pos.x * 100) / 100,
      y: Math.round(dw.pos.y * 100) / 100,
      z: Math.round(dw.pos.z * 100) / 100,
      yaw: Math.round(dw.yaw * 100) / 100,
      ttlSec: Math.max(0, Math.ceil(dw.ttlSec)),
    }));

    return {
      serverTime: now,
      status: this.status,
      mode: this.settings.mode,
      mapId: this.settings.mapId,
      scores: { ...this.scores },
      timeRemainingSec: Math.ceil(this.timeRemainingSec),
      roundNumber: this.roundNumber,
      roundPhase: this.roundPhase,
      roundTimerSec: Math.ceil(this.roundTimerSec),
      zones: this.zones.map((z) => ({ ...z })),
      players,
      grenades,
      smokeClouds,
      droppedWeapons,
      bomb: {
        status: this.bombState.status,
        siteId: this.bombState.siteId,
        x: this.bombState.pos.x,
        y: this.bombState.pos.y,
        z: this.bombState.pos.z,
        timerSec: this.bombState.timerSec,
        maxTimerSec: this.bombState.maxTimerSec,
        actorId: this.bombState.actorId,
        actionType: this.bombState.actionType,
        actionProgress: this.bombState.actionProgress,
      },
    };
  }

  getLobbyPlayers(): PlayerLobbyInfo[] {
    return Array.from(this.players.values()).map((p) => ({
      id: p.id,
      nickname: p.nickname,
      team: p.team,
      isHost: p.id === this.hostId,
      isBot: p.isBot,
      alive: p.alive,
      loadout: { ...p.loadout },
      kills: p.kills,
      deaths: p.deaths,
      assists: p.assists,
      score: p.score,
      ping: p.ping,
    }));
  }

  getRoomState(): RoomStatePayload {
    return {
      roomId: this.roomId,
      hostId: this.hostId,
      status: this.status,
      settings: { ...this.settings },
      players: this.getLobbyPlayers(),
      scores: { ...this.scores },
      timeRemainingSec: Math.ceil(this.timeRemainingSec),
      roundNumber: this.roundNumber,
      roundPhase: this.roundPhase,
      roundTimerSec: Math.ceil(this.roundTimerSec),
      zones: this.zones.map((z) => ({ ...z })),
    };
  }

  broadcastRoomState(): void {
    this.sink.emitToRoom(this.roomId, 'room:state', this.getRoomState());
  }

  setPlayerPing(playerId: string, pingMs: number): void {
    const p = this.players.get(playerId);
    if (p) p.ping = Math.max(0, Math.min(999, Math.round(pingMs)));
  }
}
