import express from 'express';
import http from 'http';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { Server } from 'socket.io';
import type {
  ClientMoveInput,
  ClientShootInput,
  ClientThrowGrenadeInput,
  Loadout,
  RoomSettings,
  TeamId,
} from '../shared/types.js';
import '../shared/maps/index.js';
import { RoomManager } from './RoomManager.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const app = express();
const server = http.createServer(app);

const io = new Server(server, {
  cors: {
    origin: '*',
    methods: ['GET', 'POST'],
  },
  transports: ['websocket', 'polling'],
  pingInterval: 10000,
  pingTimeout: 8000,
});

const roomManager = new RoomManager({
  emitToRoom(roomId, event, payload) {
    io.to(roomId).emit(event, payload);
  },
  emitToPlayer(playerId, event, payload) {
    io.to(playerId).emit(event, payload);
  },
  onPlayerKicked(roomId, playerId) {
    const sock = io.sockets.sockets.get(playerId);
    if (sock) {
      sock.leave(roomId);
    }
  },
});

app.get('/health', (_req, res) => {
  res.json({ ok: true, rooms: roomManager.getPublicRooms().length });
});

app.get('/api/rooms', (_req, res) => {
  res.json(roomManager.getPublicRooms());
});

const clientDistCandidates = [
  path.resolve(__dirname, '../../client/dist'),
  path.resolve(__dirname, '../client/dist'),
];
const clientDist = clientDistCandidates.find((p) => fs.existsSync(p));
if (clientDist) {
  app.use(express.static(clientDist));
  app.get('*', (_req, res) => {
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

io.on('connection', (socket) => {
  const sessionId =
    typeof socket.handshake.auth?.sessionId === 'string' &&
    socket.handshake.auth.sessionId.length > 0
      ? socket.handshake.auth.sessionId.slice(0, 64)
      : socket.id;

  socket.on(
    'room:list',
    (cb?: (rooms: ReturnType<typeof roomManager.getPublicRooms>) => void) => {
      cb?.(roomManager.getPublicRooms());
    }
  );

  socket.on(
    'room:create',
    (
      payload: { nickname: string; settings?: Partial<RoomSettings> },
      cb?: (res: { ok: boolean; error?: string; state?: unknown }) => void
    ) => {
      const prevRoomId = roomManager.getPlayerRoom(socket.id)?.roomId;
      if (prevRoomId) socket.leave(prevRoomId);

      const res = roomManager.createRoom(
        socket.id,
        sessionId,
        payload?.nickname || 'Pilot',
        payload?.settings
      );
      if (!res.ok) {
        cb?.({ ok: false, error: res.error });
        return;
      }
      socket.join(res.room.roomId);
      cb?.({ ok: true, state: res.room.getRoomState() });
      io.emit('rooms:updated', roomManager.getPublicRooms());
    }
  );

  socket.on(
    'room:peek',
    (
      payload: { roomId: string },
      cb?: (res: { ok: boolean; error?: string; info?: unknown }) => void
    ) => {
      const res = roomManager.peekRoom(payload?.roomId, sessionId);
      if (!res.ok) {
        cb?.({ ok: false, error: res.error });
        return;
      }
      cb?.({ ok: true, info: res.info });
    }
  );

  socket.on(
    'room:join',
    (
      payload: { roomId: string; nickname: string; preferredTeam?: TeamId; strictTeam?: boolean },
      cb?: (res: { ok: boolean; error?: string; state?: unknown }) => void
    ) => {
      const prevRoomId = roomManager.getPlayerRoom(socket.id)?.roomId;
      if (prevRoomId) socket.leave(prevRoomId);

      const res = roomManager.joinRoom(
        payload?.roomId,
        socket.id,
        sessionId,
        payload?.nickname || 'Pilot',
        payload?.preferredTeam,
        !!payload?.strictTeam
      );
      if (!res.ok) {
        cb?.({ ok: false, error: res.error });
        return;
      }
      socket.join(res.room.roomId);
      cb?.({ ok: true, state: res.room.getRoomState() });
      if (res.room.status === 'playing' && res.playerAlive) {
        const joinedPlayer = res.room.players.get(socket.id);
        if (joinedPlayer) {
          io.to(socket.id).emit('player:respawn', {
            pos: { ...joinedPlayer.pos },
            yaw: joinedPlayer.yaw,
            hp: joinedPlayer.hp,
            weaponId: joinedPlayer.weaponId,
            ammo: joinedPlayer.ammoByWeapon[joinedPlayer.weaponId],
          });
        }
      }
      io.emit('rooms:updated', roomManager.getPublicRooms());
    }
  );

  socket.on('room:leave', (cb?: (res: { ok: boolean }) => void) => {
    const leftId = roomManager.leaveRoom(socket.id);
    if (leftId) socket.leave(leftId);
    cb?.({ ok: true });
    io.emit('rooms:updated', roomManager.getPublicRooms());
  });

  socket.on(
    'room:switchTeam',
    (
      payload: { team: TeamId },
      cb?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getPlayerRoom(socket.id);
      if (!room) {
        cb?.({ ok: false, error: 'Bir odada değilsiniz.' });
        return;
      }
      const res = room.switchTeam(socket.id, payload?.team);
      cb?.(res);
    }
  );

  socket.on(
    'room:kick',
    (
      payload: { targetPlayerId: string },
      cb?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const res = roomManager.kickPlayer(socket.id, payload?.targetPlayerId);
      cb?.(res);
      io.emit('rooms:updated', roomManager.getPublicRooms());
    }
  );

  socket.on(
    'room:addBot',
    (
      payload: { team?: TeamId },
      cb?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getPlayerRoom(socket.id);
      if (!room) {
        cb?.({ ok: false, error: 'Bir odada değilsiniz.' });
        return;
      }
      const res = room.addBot(socket.id, payload?.team);
      cb?.(res);
      io.emit('rooms:updated', roomManager.getPublicRooms());
    }
  );

  socket.on(
    'room:removeBot',
    (
      payload: { botId?: string },
      cb?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getPlayerRoom(socket.id);
      if (!room) {
        cb?.({ ok: false, error: 'Bir odada değilsiniz.' });
        return;
      }
      const res = room.removeBot(socket.id, payload?.botId);
      cb?.(res);
      io.emit('rooms:updated', roomManager.getPublicRooms());
    }
  );

  socket.on(
    'room:updateSettings',
    (
      patch: Partial<RoomSettings>,
      cb?: (res: { ok: boolean; error?: string }) => void
    ) => {
      const room = roomManager.getPlayerRoom(socket.id);
      if (!room) {
        cb?.({ ok: false, error: 'Bir odada değilsiniz.' });
        return;
      }
      const res = room.updateSettings(socket.id, patch);
      cb?.(res);
      io.emit('rooms:updated', roomManager.getPublicRooms());
    }
  );

  socket.on('room:loadout', (loadout: Partial<Loadout>) => {
    const room = roomManager.getPlayerRoom(socket.id);
    room?.updateLoadout(socket.id, loadout);
  });

  socket.on('room:buyItem', (payload: { itemId?: string }) => {
    const room = roomManager.getPlayerRoom(socket.id);
    if (payload?.itemId) {
      room?.handleBuyItem(socket.id, payload.itemId);
    }
  });

  socket.on(
    'match:start',
    (cb?: (res: { ok: boolean; error?: string }) => void) => {
      const room = roomManager.getPlayerRoom(socket.id);
      if (!room) {
        cb?.({ ok: false, error: 'Bir odada değilsiniz.' });
        return;
      }
      const res = room.startMatch(socket.id);
      cb?.(res);
      io.emit('rooms:updated', roomManager.getPublicRooms());
    }
  );

  socket.on(
    'match:returnLobby',
    (cb?: (res: { ok: boolean; error?: string }) => void) => {
      const room = roomManager.getPlayerRoom(socket.id);
      if (!room) {
        cb?.({ ok: false, error: 'Bir odada değilsiniz.' });
        return;
      }
      const res = room.returnToLobby(socket.id);
      cb?.(res);
      io.emit('rooms:updated', roomManager.getPublicRooms());
    }
  );

  socket.on('player:move', (input: ClientMoveInput) => {
    const room = roomManager.getPlayerRoom(socket.id);
    room?.handlePlayerMove(socket.id, input);
  });

  socket.on('player:shoot', (input: ClientShootInput) => {
    const room = roomManager.getPlayerRoom(socket.id);
    room?.handlePlayerShoot(socket.id, input);
  });

  socket.on('player:reload', () => {
    const room = roomManager.getPlayerRoom(socket.id);
    room?.handlePlayerReload(socket.id);
  });

  socket.on('player:throwGrenade', (input: ClientThrowGrenadeInput) => {
    const room = roomManager.getPlayerRoom(socket.id);
    room?.handlePlayerThrowGrenade(socket.id, input);
  });

  socket.on('player:pickupWeapon', () => {
    const room = roomManager.getPlayerRoom(socket.id);
    room?.handlePlayerPickupWeapon(socket.id);
  });

  socket.on('player:dropWeapon', () => {
    const room = roomManager.getPlayerRoom(socket.id);
    room?.handlePlayerDropWeapon(socket.id);
  });

  socket.on('player:bombAction', (payload: { active?: boolean }) => {
    const room = roomManager.getPlayerRoom(socket.id);
    room?.handleBombAction(socket.id, !!payload?.active);
  });

  socket.on('ping:check', (sentAt: number, cb?: (sentAt: number) => void) => {
    cb?.(sentAt);
  });

  socket.on('ping:report', (pingMs: number) => {
    const room = roomManager.getPlayerRoom(socket.id);
    room?.setPlayerPing(socket.id, pingMs);
  });

  socket.on('disconnect', () => {
    const leftId = roomManager.leaveRoom(socket.id);
    if (leftId) {
      io.emit('rooms:updated', roomManager.getPublicRooms());
    }
  });
});

server.listen(PORT, () => {
  console.log(`[Mars Outpost FPS] Sunucu çalışıyor: http://localhost:${PORT}`);
});
