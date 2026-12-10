import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomManager } from '../RoomManager.js';
import type { RoomEventSink } from '../GameRoom.js';
import { resolveAuthoritativeShot } from '../CombatSystem.js';
import { WEAPONS } from '../../shared/weapons.js';
import { CAPTURE_ZONES, MAP_LIST, getRegionAt } from '../../shared/mapData.js';

interface RecordedEvent {
  scope: 'room' | 'player';
  target: string;
  event: string;
  payload: unknown;
}

function createTestHarness() {
  const events: RecordedEvent[] = [];
  const sink: RoomEventSink = {
    emitToRoom(roomId, event, payload) {
      events.push({ scope: 'room', target: roomId, event, payload });
    },
    emitToPlayer(playerId, event, payload) {
      events.push({ scope: 'player', target: playerId, event, payload });
    },
  };
  const manager = new RoomManager(sink);
  return { manager, events };
}

test('Room creation without login, join by Room ID, and 5v5 team capacity', () => {
  const { manager } = createTestHarness();

  const created = manager.createRoom('p1', 's1', 'HostPilot', { mode: 'tdm' });
  assert.equal(created.ok, true);
  if (!created.ok) return;

  const roomId = created.room.roomId;
  assert.equal(roomId.length, 6);
  assert.equal(created.room.hostId, 'p1');
  assert.equal(created.room.getTeamCount('alpha'), 1);

  // Fill remaining 9 slots up to 5v5 (10 total)
  for (let i = 2; i <= 10; i++) {
    const joined = manager.joinRoom(roomId, `p${i}`, `s${i}`, `Player${i}`);
    assert.equal(joined.ok, true, `Player ${i} should join`);
  }

  assert.equal(created.room.getTeamCount('alpha'), 5);
  assert.equal(created.room.getTeamCount('omega'), 5);

  // 11th player must be rejected
  const overflow = manager.joinRoom(roomId, 'p11', 's11', 'ExtraPlayer');
  assert.equal(overflow.ok, false);

  // Switching to full team must be rejected
  const sw = created.room.switchTeam('p1', 'omega');
  assert.equal(sw.ok, false);

  manager.disposeAll();
});

test('Host-only Kick, kick rejoin block, and automatic Host migration', () => {
  const { manager, events } = createTestHarness();

  const created = manager.createRoom('host1', 'sh1', 'Komutan');
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const room = created.room;

  const j2 = manager.joinRoom(room.roomId, 'guest2', 'sg2', 'Oyuncu2');
  const j3 = manager.joinRoom(room.roomId, 'guest3', 'sg3', 'Oyuncu3');
  assert.equal(j2.ok, true);
  assert.equal(j3.ok, true);

  // Guest cannot kick Host or another guest
  const badKick = manager.kickPlayer('guest2', 'guest3');
  assert.equal(badKick.ok, false);

  // Host kicks guest2
  const goodKick = manager.kickPlayer('host1', 'guest2');
  assert.equal(goodKick.ok, true);
  assert.equal(room.players.has('guest2'), false);
  assert.ok(
    events.some(
      (e) => e.scope === 'player' && e.target === 'guest2' && e.event === 'room:kicked'
    )
  );

  // Kicked session cannot immediately rejoin
  const blockedRejoin = manager.joinRoom(room.roomId, 'guest2_new', 'sg2', 'Oyuncu2');
  assert.equal(blockedRejoin.ok, false);

  // When Host leaves, guest3 automatically becomes new Host
  manager.leaveRoom('host1');
  assert.equal(room.hostId, 'guest3');

  manager.disposeAll();
});

test('Bot management respects Host auth and 5v5 cap', () => {
  const { manager } = createTestHarness();
  const created = manager.createRoom('host1', 'sh1', 'Host');
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const room = created.room;

  manager.joinRoom(room.roomId, 'guest2', 'sg2', 'Guest');
  // Guest cannot add bots
  assert.equal(room.addBot('guest2').ok, false);

  // Host fills room with 8 bots (total 10 = 5v5)
  for (let i = 0; i < 8; i++) {
    assert.equal(room.addBot('host1').ok, true);
  }
  assert.equal(room.players.size, 10);
  assert.equal(room.addBot('host1').ok, false);

  // Remove a bot
  assert.equal(room.removeBot('host1').ok, true);
  assert.equal(room.players.size, 9);

  manager.disposeAll();
});

test('Authoritative raycast blocks shots through walls and applies headshot multiplier', () => {
  const sniper = WEAPONS.rifle_a;

  // Clear line of sight across Zone B (x: -10 -> 10 along z = -10)
  const openRes = resolveAuthoritativeShot(
    'shooter',
    'alpha',
    { x: -10, y: 1.62, z: -10 },
    { x: 1, y: 0, z: 0 },
    sniper,
    true,
    [
      {
        id: 'enemy',
        team: 'omega',
        alive: true,
        crouching: false,
        pos: { x: 10, y: 0, z: -10 },
      },
      {
        id: 'ally',
        team: 'alpha',
        alive: true,
        crouching: false,
        pos: { x: 2, y: 0, z: -10 },
      },
    ]
  );

  // Ally ignored (friendly fire off), enemy hit in head (y = 1.62 is inside head [1.43..1.91])
  assert.equal(openRes.damageByTarget.has('ally'), false);
  const hit = openRes.damageByTarget.get('enemy');
  assert.ok(hit, 'Enemy should be hit in open LOS');
  assert.equal(hit.headshot, true);
  assert.ok(hit.damage >= 150, 'Sniper headshot must deal >= 150 damage');

  // Shot blocked by m_div_nw wall at x = -24, z = -18 (w=18, d=3.2)
  const blockedRes = resolveAuthoritativeShot(
    'shooter',
    'alpha',
    { x: -24, y: 1.5, z: -24 },
    { x: 0, y: 0, z: 1 },
    sniper,
    true,
    [
      {
        id: 'enemy_behind_wall',
        team: 'omega',
        alive: true,
        crouching: false,
        pos: { x: -24, y: 0, z: -12 },
      },
    ]
  );
  assert.equal(
    blockedRes.damageByTarget.size,
    0,
    'Shot through building wall must not damage enemy'
  );
});

test('Domination mode captures Zone B and awards victory at scoreLimit', () => {
  const { manager, events } = createTestHarness();
  const created = manager.createRoom('p1', 's1', 'Capper', {
    mode: 'domination',
    scoreLimit: 3,
    timeLimitSec: 300,
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const room = created.room;

  room.startMatch('p1');
  room.stopLoop(); // drive deterministically

  // Move Alpha player directly into Zone B
  const zoneB = CAPTURE_ZONES.find((z) => z.id === 'B')!;
  const p1 = room.players.get('p1')!;
  p1.pos = { x: zoneB.position.x, y: 0, z: zoneB.position.z };

  // Step 5 seconds -> capture completes (24%/s * 5s > 100%)
  for (let i = 0; i < 50; i++) {
    room.tick(0.1);
  }
  const stB = room.zones.find((z) => z.id === 'B')!;
  assert.equal(stB.owner, 'alpha');

  // Step 4 more seconds -> Alpha earns >= 3 points and wins match
  for (let i = 0; i < 40; i++) {
    room.tick(0.1);
  }
  assert.equal(room.status, 'ended');
  assert.ok(events.some((e) => e.event === 'match:ended'));

  manager.disposeAll();
});

test('Rounds mode transitions prep -> live -> round win -> match win', () => {
  const { manager, events } = createTestHarness();
  const created = manager.createRoom('p1', 's1', 'AlphaLead', {
    mode: 'rounds',
    scoreLimit: 1,
    timeLimitSec: 90,
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const room = created.room;

  manager.joinRoom(room.roomId, 'p2', 's2', 'OmegaLead', 'omega');
  room.startMatch('p1');
  room.stopLoop();

  assert.equal(room.roundPhase, 'prep');
  // Advance past 3.5s prep
  for (let i = 0; i < 40; i++) room.tick(0.1);
  assert.equal(room.roundPhase, 'live');

  // Place p1 & p2 facing each other in clear Mid lane (z = -10) and shoot with sniper
  const p1 = room.players.get('p1')!;
  const p2 = room.players.get('p2')!;
  p1.loadout.primary = 'rifle_a';
  p1.weaponId = 'rifle_a';
  p1.ammoByWeapon['rifle_a'] = 6;
  p1.pos = { x: -8, y: 0, z: -10 };
  p2.pos = { x: 8, y: 0, z: -10 };

  room.handlePlayerShoot('p1', {
    origin: { x: -8, y: 1.62, z: -10 },
    dir: { x: 1, y: 0, z: 0 },
    weaponId: 'rifle_a',
    ads: true,
    clientTime: Date.now(),
  });

  assert.equal(p2.alive, false);
  assert.equal(room.scores.alpha, 1);
  assert.equal(room.status, 'ended');
  assert.ok(events.some((e) => e.event === 'round:end'));
  assert.ok(events.some((e) => e.event === 'match:ended'));

  manager.disposeAll();
});

test('B-key weapon selection is ONLY allowed inside spawn area AND within first 10 seconds', () => {
  const { manager, events } = createTestHarness();
  const created = manager.createRoom('p1', 's1', 'ShopTester', { mode: 'tdm' });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const room = created.room;

  room.startMatch('p1');
  room.stopLoop();

  // 1. Inside spawn zone & within first 10s -> ALLOWED & applied immediately
  const ok1 = room.updateLoadout('p1', { primary: 'shotgun_i' });
  const p1 = room.players.get('p1')!;
  assert.equal(ok1, true);
  assert.equal(p1.weaponId, 'shotgun_i');
  assert.equal(p1.ammoByWeapon['shotgun_i'], WEAPONS.shotgun_i.magSize);

  // 2. Outside spawn zone (mid map x=0), even within first 10s -> DENIED
  p1.pos = { x: 0, y: 0, z: 0 };
  const ok2 = room.updateLoadout('p1', { primary: 'rifle_a' });
  assert.equal(ok2, false, 'Weapon swap outside spawn area must be denied');
  assert.equal(p1.weaponId, 'shotgun_i');
  assert.equal(p1.loadout.primary, 'shotgun_i');

  // 3. Back inside spawn zone, but AFTER 10 seconds -> DENIED
  p1.pos = { x: -58, y: 0, z: 0 };
  p1.spawnedAt = Date.now() - 11_000;
  const ok3 = room.updateLoadout('p1', { primary: 'heavy_f' });
  assert.equal(ok3, false, 'Weapon swap after 10 seconds must be denied');
  assert.equal(p1.weaponId, 'shotgun_i');
  assert.ok(events.some((e) => e.event === 'player:loadoutDenied'));

  manager.disposeAll();
});

test('All 3 larger distinct maps have zero blocked gaps, valid spawns/waypoints, and named regions', () => {
  assert.equal(MAP_LIST.length, 3);

  for (const map of MAP_LIST) {
    assert.ok(map.arenaHalfX >= 68, `${map.id} should be a large map`);
    assert.ok(map.regions.length >= 7, `${map.id} should have named regions`);

    const bs = map.colliders.filter((b) => b.kind !== 'wall');
    for (let i = 0; i < bs.length; i++) {
      for (let j = i + 1; j < bs.length; j++) {
        const a = bs[i];
        const b = bs[j];
        const dx = Math.max(0, Math.max(a.minX - b.maxX, b.minX - a.maxX));
        const dz = Math.max(0, Math.max(a.minZ - b.maxZ, b.minZ - a.maxZ));
        const gap = Math.hypot(dx, dz);
        assert.ok(
          gap >= 1.1,
          `Map ${map.id} has tight/overlapping gap (${gap.toFixed(2)}m) between colliders #${i} and #${j}`
        );
      }
    }

    // Verify all spawn points and waypoints are outside static colliders
    for (const team of ['alpha', 'omega'] as const) {
      for (const sp of map.spawnPoints[team]) {
        for (const box of bs) {
          const inside =
            sp.pos.x >= box.minX - 0.5 &&
            sp.pos.x <= box.maxX + 0.5 &&
            sp.pos.z >= box.minZ - 0.5 &&
            sp.pos.z <= box.maxZ + 0.5;
          assert.equal(inside, false, `Spawn ${team} on ${map.id} collides with box`);
        }
      }
    }
    for (const wp of map.waypoints) {
      for (const box of bs) {
        const inside =
          wp.x >= box.minX - 0.5 &&
          wp.x <= box.maxX + 0.5 &&
          wp.z >= box.minZ - 0.5 &&
          wp.z <= box.maxZ + 0.5;
        assert.equal(inside, false, `Waypoint ${wp.id} on ${map.id} collides with box`);
      }
    }
  }

  // Named region callouts check
  assert.equal(getRegionAt({ x: 36, y: 7.94, z: -36 }, 'de_dust2')?.id, 'site_a');
  assert.equal(getRegionAt({ x: -31, y: 5.5, z: -36 }, 'de_dust2')?.id, 'site_b');

  const { manager } = createTestHarness();
  const created = manager.createRoom('h1', 'sh1', 'MapHost', { mapId: 'de_dust2' });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  assert.equal(created.room.settings.mapId, 'de_dust2');

  const updated = created.room.updateSettings('h1', { mapId: 'de_dust2' });
  assert.equal(updated.ok, true);
  assert.equal(created.room.settings.mapId, 'de_dust2');
  assert.equal(created.room.zones[0].label, 'A · Bomba Bölgesi');

  manager.disposeAll();
});

test('G-key frag grenade bounces, detonates after fuse, damages enemies in LOS, and decrements count', () => {
  const { manager, events } = createTestHarness();
  const created = manager.createRoom('p1', 's1', 'Grenadier', { mode: 'tdm', scoreLimit: 5 });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const room = created.room;

  manager.joinRoom(room.roomId, 'p2', 's2', 'TargetEnemy', 'omega');
  room.startMatch('p1');
  room.stopLoop();

  const p1 = room.players.get('p1')!;
  const p2 = room.players.get('p2')!;
  p1.pos = { x: -12, y: 0, z: -10 };
  p2.pos = { x: 4, y: 0, z: -10 };

  assert.equal(p1.grenades, 2);
  const thrown = room.handlePlayerThrowGrenade('p1', {
    origin: { x: -12, y: 1.62, z: -10 },
    dir: { x: 1, y: 0.05, z: 0 },
  });
  assert.equal(thrown, true);
  assert.equal(p1.grenades, 1);
  assert.equal(room.grenades.length, 1);

  // Place grenade right next to enemy and advance fuse past 1.8s
  room.grenades[0].pos = { x: 3.5, y: 0.2, z: -10 };
  room.grenades[0].vel = { x: 0, y: 0, z: 0 };
  for (let i = 0; i < 20; i++) room.tick(0.1);

  assert.equal(room.grenades.length, 0);
  assert.equal(p2.alive, false, 'Enemy near grenade center must be eliminated');
  assert.ok(events.some((e) => e.event === 'combat:grenadeExplode'));
  assert.ok(
    events.some(
      (e) =>
        e.event === 'combat:kill' &&
        (e.payload as { weaponId: string }).weaponId === 'grenade'
    )
  );

  manager.disposeAll();
});

test('Killed player drops weapon with exact ammo for 15s; F pickup swaps and drops old weapon for 15s', () => {
  const { manager } = createTestHarness();
  const created = manager.createRoom('p1', 's1', 'Picker', { mode: 'tdm', scoreLimit: 10 });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const room = created.room;

  manager.joinRoom(room.roomId, 'p2', 's2', 'Victim', 'omega');
  room.startMatch('p1');
  room.stopLoop();

  const p1 = room.players.get('p1')!;
  const p2 = room.players.get('p2')!;

  // Give p2 AR-G Tactical with 11 bullets left, and p1 Sniper with 4 bullets left
  p1.loadout.primary = 'rifle_a';
  p1.weaponId = 'rifle_a';
  p1.ammoByWeapon['rifle_a'] = 4;
  p2.loadout.primary = 'ar_g';
  p2.weaponId = 'ar_g';
  p2.ammoByWeapon['ar_g'] = 11;

  p1.pos = { x: -8, y: 0, z: -10 };
  p2.pos = { x: 8, y: 0, z: -10 };

  // p1 shoots and eliminates p2 (using 1 sniper bullet -> p1 now has 3 bullets left)
  room.handlePlayerShoot('p1', {
    origin: { x: -8, y: 1.62, z: -10 },
    dir: { x: 1, y: 0, z: 0 },
    weaponId: 'rifle_a',
    ads: true,
    clientTime: Date.now(),
  });

  assert.equal(p2.alive, false);
  assert.equal(room.droppedWeapons.length, 1);
  assert.equal(room.droppedWeapons[0].weaponId, 'ar_g');
  assert.equal(room.droppedWeapons[0].ammo, 11);
  assert.equal(room.droppedWeapons[0].ttlSec, 15);

  // Advance 5 seconds (dropped weapon still has 10s left)
  for (let i = 0; i < 50; i++) room.tick(0.1);
  assert.equal(room.droppedWeapons.length, 1);

  // p1 walks over the dropped AR-G and presses F
  p1.pos = { x: 7.5, y: 0, z: -10 };
  const picked = room.handlePlayerPickupWeapon('p1');
  assert.equal(picked, true);
  assert.equal(p1.weaponId, 'ar_g');
  assert.equal(p1.ammoByWeapon['ar_g'], 11, 'Picked weapon must keep exact 11 ammo');

  // p1's old sniper (with 3 bullets left) must now be on the ground with fresh 15s timer
  assert.equal(room.droppedWeapons.length, 1);
  assert.equal(room.droppedWeapons[0].weaponId, 'rifle_a');
  assert.equal(room.droppedWeapons[0].ammo, 3);
  assert.equal(room.droppedWeapons[0].ttlSec, 15);

  // Advance 15.5 seconds -> old dropped sniper expires and disappears
  for (let i = 0; i < 155; i++) room.tick(0.1);
  assert.equal(room.droppedWeapons.length, 0);

  manager.disposeAll();
});

test('Late join into started bomb/rounds match waits until next round and respects full team caps', () => {
  const { manager } = createTestHarness();
  const created = manager.createRoom('p1', 's1', 'Alpha1', {
    mode: 'bomb',
    scoreLimit: 3,
    timeLimitSec: 90,
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const room = created.room;

  // Fill Alpha team to 5/5 (p1 + 4 bots) and put 1 player on Omega
  for (let i = 0; i < 4; i++) assert.equal(room.addBot('p1', 'alpha').ok, true);
  assert.equal(manager.joinRoom(room.roomId, 'p2', 's2', 'Omega1', 'omega').ok, true);

  room.startMatch('p1');
  room.stopLoop();
  // Advance past prep into live round
  for (let i = 0; i < 40; i++) room.tick(0.1);
  assert.equal(room.roundPhase, 'live');

  // Peek room should succeed because Omega still has 4 open slots
  const peek = manager.peekRoom(room.roomId, 's_late');
  assert.equal(peek.ok, true);
  if (peek.ok) {
    assert.equal(peek.info.status, 'playing');
    assert.equal(peek.info.alphaCount, 5);
    assert.equal(peek.info.omegaCount, 1);
  }

  // Strict join to full Alpha team MUST fail
  const blockedAlpha = manager.joinRoom(room.roomId, 'p_late', 's_late', 'LateJoiner', 'alpha', true);
  assert.equal(blockedAlpha.ok, false);

  // Strict join to open Omega team MUST succeed, and player waits dead until next round
  const joinedOmega = manager.joinRoom(room.roomId, 'p_late', 's_late', 'LateJoiner', 'omega', true);
  assert.equal(joinedOmega.ok, true);
  if (joinedOmega.ok) {
    assert.equal(joinedOmega.playerAlive, false);
  }
  const latePlayer = room.players.get('p_late')!;
  assert.equal(latePlayer.team, 'omega');
  assert.equal(latePlayer.alive, false);
  assert.equal(latePlayer.hp, 0);

  // Fill remaining 3 Omega slots -> now 5v5 full -> peekRoom & joinRoom MUST reject new player
  for (let i = 0; i < 3; i++) assert.equal(room.addBot('p1', 'omega').ok, true);
  assert.equal(room.isFull(), true);
  assert.equal(manager.peekRoom(room.roomId, 's_extra').ok, false);
  assert.equal(manager.joinRoom(room.roomId, 'p_extra', 's_extra', 'Overflow').ok, false);

  manager.disposeAll();
});
