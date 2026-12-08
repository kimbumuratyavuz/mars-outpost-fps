import { io, type Socket } from 'socket.io-client';
import type {
  ClientMoveInput,
  ClientShootInput,
  ClientThrowGrenadeInput,
  DamageTakenPayload,
  GameSnapshot,
  GrenadeExplodeBroadcast,
  HitConfirmPayload,
  KillFeedEntry,
  Loadout,
  MatchEndPayload,
  RoomSettings,
  RoomStatePayload,
  RoomSummary,
  RoundEndPayload,
  ShotBroadcast,
  TeamId,
  Vec3,
  WeaponId,
} from '@shared/types';

export interface RespawnPayload {
  pos: Vec3;
  yaw: number;
  hp: number;
  weaponId: WeaponId;
  ammo: number;
}

export interface LoadoutAppliedPayload {
  loadout: Loadout;
  weaponId: WeaponId;
  ammo: number;
  immediate: boolean;
}

export interface NetworkCallbacks {
  onConnect?: (socketId: string) => void;
  onDisconnect?: () => void;
  onRoomsUpdated?: (rooms: RoomSummary[]) => void;
  onRoomState?: (state: RoomStatePayload) => void;
  onKicked?: (data: { roomId: string; reason: string }) => void;
  onMatchStarted?: (state: RoomStatePayload) => void;
  onMatchEnded?: (summary: MatchEndPayload) => void;
  onSnapshot?: (snapshot: GameSnapshot) => void;
  onShot?: (shot: ShotBroadcast) => void;
  onGrenadeExplode?: (blast: GrenadeExplodeBroadcast) => void;
  onHitConfirm?: (hit: HitConfirmPayload) => void;
  onDamage?: (dmg: DamageTakenPayload) => void;
  onKill?: (entry: KillFeedEntry) => void;
  onRespawn?: (data: RespawnPayload) => void;
  onLoadoutApplied?: (data: LoadoutAppliedPayload) => void;
  onLoadoutDenied?: (data: { reason: string }) => void;
  onRoundStart?: (data: { roundNumber: number; prepSec: number; scores: Record<TeamId, number> }) => void;
  onRoundLive?: (data: { roundNumber: number }) => void;
  onRoundEnd?: (data: RoundEndPayload) => void;
  onPing?: (pingMs: number) => void;
}

function getOrCreateSessionId(): string {
  const key = 'mars_fps_session_id';
  try {
    let id = sessionStorage.getItem(key);
    if (!id) {
      id = `s_${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
      sessionStorage.setItem(key, id);
    }
    return id;
  } catch {
    return `s_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export class NetworkClient {
  private socket: Socket;
  private cb: NetworkCallbacks;
  private pingTimer: number | null = null;
  myId = '';
  pingMs = 0;

  constructor(callbacks: NetworkCallbacks) {
    this.cb = callbacks;
    this.socket = io({
      transports: ['websocket', 'polling'],
      auth: { sessionId: getOrCreateSessionId() },
    });

    this.socket.on('connect', () => {
      this.myId = this.socket.id || '';
      this.cb.onConnect?.(this.myId);
      this.startPingLoop();
    });

    this.socket.on('disconnect', () => {
      this.stopPingLoop();
      this.cb.onDisconnect?.();
    });

    this.socket.on('rooms:updated', (rooms: RoomSummary[]) => this.cb.onRoomsUpdated?.(rooms));
    this.socket.on('room:state', (state: RoomStatePayload) => this.cb.onRoomState?.(state));
    this.socket.on('room:kicked', (data: { roomId: string; reason: string }) => this.cb.onKicked?.(data));
    this.socket.on('match:started', (state: RoomStatePayload) => this.cb.onMatchStarted?.(state));
    this.socket.on('match:ended', (summary: MatchEndPayload) => this.cb.onMatchEnded?.(summary));
    this.socket.on('game:snapshot', (snap: GameSnapshot) => this.cb.onSnapshot?.(snap));
    this.socket.on('combat:shot', (shot: ShotBroadcast) => this.cb.onShot?.(shot));
    this.socket.on('combat:grenadeExplode', (blast: GrenadeExplodeBroadcast) =>
      this.cb.onGrenadeExplode?.(blast)
    );
    this.socket.on('combat:hitConfirm', (hit: HitConfirmPayload) => this.cb.onHitConfirm?.(hit));
    this.socket.on('combat:damage', (dmg: DamageTakenPayload) => this.cb.onDamage?.(dmg));
    this.socket.on('combat:kill', (entry: KillFeedEntry) => this.cb.onKill?.(entry));
    this.socket.on('player:respawn', (data: RespawnPayload) => this.cb.onRespawn?.(data));
    this.socket.on('player:loadoutApplied', (data: LoadoutAppliedPayload) =>
      this.cb.onLoadoutApplied?.(data)
    );
    this.socket.on('player:loadoutDenied', (data: { reason: string }) =>
      this.cb.onLoadoutDenied?.(data)
    );
    this.socket.on('round:start', (d) => this.cb.onRoundStart?.(d));
    this.socket.on('round:live', (d) => this.cb.onRoundLive?.(d));
    this.socket.on('round:end', (d: RoundEndPayload) => this.cb.onRoundEnd?.(d));
  }

  private startPingLoop(): void {
    this.stopPingLoop();
    this.pingTimer = window.setInterval(() => {
      const sent = performance.now();
      this.socket.emit('ping:check', sent, (echo: number) => {
        this.pingMs = Math.round(performance.now() - echo);
        this.socket.emit('ping:report', this.pingMs);
        this.cb.onPing?.(this.pingMs);
      });
    }, 2500);
  }

  private stopPingLoop(): void {
    if (this.pingTimer !== null) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
  }

  listRooms(): Promise<RoomSummary[]> {
    return new Promise((resolve) => {
      this.socket.emit('room:list', (rooms: RoomSummary[]) => resolve(rooms || []));
    });
  }

  createRoom(
    nickname: string,
    settings?: Partial<RoomSettings>
  ): Promise<{ ok: boolean; error?: string; state?: RoomStatePayload }> {
    return new Promise((resolve) => {
      this.socket.emit('room:create', { nickname, settings }, (res: { ok: boolean; error?: string; state?: RoomStatePayload }) =>
        resolve(res)
      );
    });
  }

  joinRoom(
    roomId: string,
    nickname: string,
    preferredTeam?: TeamId
  ): Promise<{ ok: boolean; error?: string; state?: RoomStatePayload }> {
    return new Promise((resolve) => {
      this.socket.emit(
        'room:join',
        { roomId, nickname, preferredTeam },
        (res: { ok: boolean; error?: string; state?: RoomStatePayload }) => resolve(res)
      );
    });
  }

  leaveRoom(): Promise<void> {
    return new Promise((resolve) => {
      this.socket.emit('room:leave', () => resolve());
    });
  }

  switchTeam(team: TeamId): Promise<{ ok: boolean; error?: string }> {
    return new Promise((resolve) => {
      this.socket.emit('room:switchTeam', { team }, (res: { ok: boolean; error?: string }) =>
        resolve(res)
      );
    });
  }

  kickPlayer(targetPlayerId: string): Promise<{ ok: boolean; error?: string }> {
    return new Promise((resolve) => {
      this.socket.emit('room:kick', { targetPlayerId }, (res: { ok: boolean; error?: string }) =>
        resolve(res)
      );
    });
  }

  addBot(team?: TeamId): Promise<{ ok: boolean; error?: string }> {
    return new Promise((resolve) => {
      this.socket.emit('room:addBot', { team }, (res: { ok: boolean; error?: string }) =>
        resolve(res)
      );
    });
  }

  removeBot(botId?: string): Promise<{ ok: boolean; error?: string }> {
    return new Promise((resolve) => {
      this.socket.emit('room:removeBot', { botId }, (res: { ok: boolean; error?: string }) =>
        resolve(res)
      );
    });
  }

  updateSettings(patch: Partial<RoomSettings>): Promise<{ ok: boolean; error?: string }> {
    return new Promise((resolve) => {
      this.socket.emit('room:updateSettings', patch, (res: { ok: boolean; error?: string }) =>
        resolve(res)
      );
    });
  }

  updateLoadout(loadout: Partial<Loadout>): void {
    this.socket.emit('room:loadout', loadout);
  }

  startMatch(): Promise<{ ok: boolean; error?: string }> {
    return new Promise((resolve) => {
      this.socket.emit('match:start', (res: { ok: boolean; error?: string }) => resolve(res));
    });
  }

  returnToLobby(): Promise<{ ok: boolean; error?: string }> {
    return new Promise((resolve) => {
      this.socket.emit('match:returnLobby', (res: { ok: boolean; error?: string }) => resolve(res));
    });
  }

  sendMove(input: ClientMoveInput): void {
    this.socket.emit('player:move', input);
  }

  sendShoot(input: ClientShootInput): void {
    this.socket.emit('player:shoot', input);
  }

  sendReload(): void {
    this.socket.emit('player:reload');
  }

  sendThrowGrenade(input: ClientThrowGrenadeInput): void {
    this.socket.emit('player:throwGrenade', input);
  }

  sendPickupWeapon(): void {
    this.socket.emit('player:pickupWeapon');
  }
}
