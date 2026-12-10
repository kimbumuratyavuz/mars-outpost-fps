import type { RoomPeekInfo, RoomSettings, RoomSummary, TeamId } from '../shared/types.js';
import { GameRoom, type RoomEventSink } from './GameRoom.js';

const ROOM_ID_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class RoomManager {
  private rooms = new Map<string, GameRoom>();
  private playerToRoom = new Map<string, string>();
  private sink: RoomEventSink;

  constructor(sink: RoomEventSink) {
    this.sink = sink;
  }

  generateRoomId(): string {
    for (let attempt = 0; attempt < 30; attempt++) {
      let id = '';
      for (let i = 0; i < 6; i++) {
        id += ROOM_ID_CHARS[Math.floor(Math.random() * ROOM_ID_CHARS.length)];
      }
      if (!this.rooms.has(id)) return id;
    }
    return `M${Date.now().toString(36).slice(-5).toUpperCase()}`;
  }

  createRoom(
    playerId: string,
    sessionId: string,
    nickname: string,
    settings: Partial<RoomSettings> = {}
  ): { ok: true; room: GameRoom } | { ok: false; error: string } {
    // Leave existing room if any
    this.leaveRoom(playerId);

    const roomId = this.generateRoomId();
    const room = new GameRoom(roomId, playerId, settings, this.sink);
    const joined = room.addPlayer(playerId, sessionId, nickname, 'alpha');
    if (!joined.ok) return joined;

    this.rooms.set(roomId, room);
    this.playerToRoom.set(playerId, roomId);
    return { ok: true, room };
  }

  peekRoom(
    roomIdInput: string,
    sessionId: string
  ): { ok: true; info: RoomPeekInfo } | { ok: false; error: string } {
    const roomId = (roomIdInput || '').trim().toUpperCase();
    const room = this.rooms.get(roomId);
    if (!room) {
      return { ok: false, error: `"${roomId}" ID'li oda bulunamadı.` };
    }
    const left = room.getKickCooldownSec(sessionId);
    if (left > 0) {
      return {
        ok: false,
        error: `Bu odadan atıldınız. ${left} saniye sonra tekrar deneyebilirsiniz.`,
      };
    }
    if (room.isFull()) {
      return { ok: false, error: 'Oda ve takımlar dolu (5v5). Odaya girilemez.' };
    }
    return { ok: true, info: room.getPeekInfo() };
  }

  joinRoom(
    roomIdInput: string,
    playerId: string,
    sessionId: string,
    nickname: string,
    preferredTeam?: TeamId,
    strictTeam = false
  ): { ok: true; room: GameRoom; playerAlive: boolean } | { ok: false; error: string } {
    const roomId = (roomIdInput || '').trim().toUpperCase();
    const room = this.rooms.get(roomId);
    if (!room) {
      return { ok: false, error: `"${roomId}" ID'li oda bulunamadı.` };
    }

    this.leaveRoom(playerId);
    const res = room.addPlayer(playerId, sessionId, nickname, preferredTeam, strictTeam);
    if (!res.ok) return res;

    this.playerToRoom.set(playerId, roomId);
    return { ok: true, room, playerAlive: res.player.alive };
  }

  leaveRoom(playerId: string): string | null {
    const roomId = this.playerToRoom.get(playerId);
    if (!roomId) return null;

    this.playerToRoom.delete(playerId);
    const room = this.rooms.get(roomId);
    if (room) {
      room.removePlayer(playerId);
      if (room.getHumanCount() === 0) {
        room.stopLoop();
        this.rooms.delete(roomId);
      }
    }
    return roomId;
  }

  kickPlayer(
    requesterId: string,
    targetPlayerId: string
  ): { ok: true } | { ok: false; error: string } {
    const room = this.getPlayerRoom(requesterId);
    if (!room) return { ok: false, error: 'Bir odada değilsiniz.' };
    const res = room.kickPlayer(requesterId, targetPlayerId);
    if (res.ok) {
      this.playerToRoom.delete(targetPlayerId);
    }
    return res;
  }

  getRoom(roomId: string): GameRoom | undefined {
    return this.rooms.get(roomId.trim().toUpperCase());
  }

  getPlayerRoom(playerId: string): GameRoom | undefined {
    const roomId = this.playerToRoom.get(playerId);
    return roomId ? this.rooms.get(roomId) : undefined;
  }

  getPublicRooms(): RoomSummary[] {
    const list: RoomSummary[] = [];
    for (const room of this.rooms.values()) {
      if (!room.settings.isPublic) continue;
      const host = room.players.get(room.hostId);
      list.push({
        roomId: room.roomId,
        roomName: room.settings.roomName,
        mode: room.settings.mode,
        mapId: room.settings.mapId,
        status: room.status,
        playerCount: room.players.size,
        humanCount: room.getHumanCount(),
        maxPlayers: room.settings.maxPerTeam * 2,
        hostName: host?.nickname ?? 'Host',
      });
    }
    return list;
  }

  disposeAll(): void {
    for (const r of this.rooms.values()) {
      r.stopLoop();
    }
    this.rooms.clear();
    this.playerToRoom.clear();
  }
}
