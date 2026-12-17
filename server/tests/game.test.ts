import test from 'node:test';
import assert from 'node:assert/strict';
import { RoomManager } from '../RoomManager.js';
import type { RoomEventSink } from '../GameRoom.js';
import { resolveAuthoritativeShot } from '../CombatSystem.js';
import { WEAPONS } from '../../shared/weapons.js';
import '../../shared/maps/index.js';
import { CAPTURE_ZONES, MAP_LIST, getMap, getRegionAt, getSpawnPoints, hasGrid, isMapBlocked, sampleMapFloorY } from '../../shared/mapData.js';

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

test('Room creation defaults to bomb mode, joins by Room ID, and enforces 5v5 capacity', () => {
  const { manager } = createTestHarness();

  const created = manager.createRoom('p1', 's1', 'HostPilot');
  assert.equal(created.ok, true);
  if (!created.ok) return;

  assert.equal(created.room.settings.mode, 'bomb');
  assert.equal(created.room.settings.scoreLimit, 5);
  assert.equal(created.room.settings.timeLimitSec, 105);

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

  // Settings switch between bomb and rounds applies mode defaults
  const toRounds = created.room.updateSettings('p1', { mode: 'rounds' });
  assert.equal(toRounds.ok, true);
  assert.equal(created.room.settings.mode, 'rounds');
  assert.equal(created.room.settings.timeLimitSec, 90);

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

test('Authoritative raycast hits enemies in open LOS, ignores allies, and applies headshot multiplier', () => {
  const sniper = WEAPONS.rifle_a;

  // Clear flat T-spawn plateau on de_dust2 (x: -17 -> -7 at y = 8.75, z = 48.77)
  // Head hitbox is [playerPos.y + 1.80 .. playerPos.y + 2.50]
  const openRes = resolveAuthoritativeShot(
    'shooter',
    'alpha',
    { x: -17.27, y: 8.75 + 2.05, z: 48.77 },
    { x: 1, y: 0, z: 0 },
    sniper,
    true,
    [
      {
        id: 'enemy',
        team: 'omega',
        alive: true,
        crouching: false,
        pos: { x: -7.11, y: 8.75, z: 48.77 },
      },
      {
        id: 'ally',
        team: 'alpha',
        alive: true,
        crouching: false,
        pos: { x: -12.19, y: 8.75, z: 48.77 },
      },
    ],
    0,
    'de_dust2'
  );

  // Ally ignored (friendly fire off), enemy hit in head
  assert.equal(openRes.damageByTarget.has('ally'), false);
  const hit = openRes.damageByTarget.get('enemy');
  assert.ok(hit, 'Enemy should be hit in open LOS');
  assert.equal(hit.headshot, true);
  assert.ok(hit.damage >= 100, 'Sniper headshot must deal lethal >= 100 damage');
});

test('Bomb mode (Bomba İmha): Alpha plants C4 on Site A and Omega defuses to win round', () => {
  const { manager, events } = createTestHarness();
  const created = manager.createRoom('p1', 's1', 'Planter', {
    mode: 'bomb',
    scoreLimit: 1,
    timeLimitSec: 105,
  });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const room = created.room;

  manager.joinRoom(room.roomId, 'p2', 's2', 'Defuser', 'omega');
  room.startMatch('p1');
  room.stopLoop();

  assert.equal(room.roundPhase, 'prep');
  // Advance past 5.0s prep
  for (let i = 0; i < 55; i++) room.tick(0.1);
  assert.equal(room.roundPhase, 'live');

  // Place Alpha inside Bomb Site A and hold plant action for 3.2s
  const siteA = CAPTURE_ZONES.find((z) => z.id === 'A')!;
  const p1 = room.players.get('p1')!;
  const p2 = room.players.get('p2')!;
  p1.pos = { x: siteA.position.x, y: siteA.position.y, z: siteA.position.z };
  p2.pos = { x: siteA.position.x + 1.2, y: siteA.position.y, z: siteA.position.z };

  room.handleBombAction('p1', true);
  for (let i = 0; i < 35; i++) room.tick(0.1);
  assert.equal(room.bombState.status, 'planted');
  assert.equal(room.bombState.siteId, 'A');
  assert.ok(events.some((e) => e.event === 'bomb:event'));

  // Omega defuses C4 (4.8s without kit) -> Omega wins round & match
  room.handleBombAction('p2', true);
  for (let i = 0; i < 52; i++) room.tick(0.1);
  assert.equal(room.bombState.status, 'defused');
  assert.equal(room.scores.omega, 1);
  assert.equal(room.status, 'ended');
  assert.ok(events.some((e) => e.event === 'match:ended'));

  manager.disposeAll();
});

test('Rounds mode (Ölüm Kalım): transitions prep -> live -> round win -> match win', () => {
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
  for (let i = 0; i < 55; i++) room.tick(0.1);
  assert.equal(room.roundPhase, 'live');

  // Place p1 & p2 facing each other on open T-spawn plateau and shoot with sniper
  const p1 = room.players.get('p1')!;
  const p2 = room.players.get('p2')!;
  p1.loadout.primary = 'rifle_a';
  p1.hasPrimary = true;
  p1.weaponId = 'rifle_a';
  p1.ammoByWeapon['rifle_a'] = 6;
  p1.pos = { x: -17.27, y: 8.75, z: 48.77 };
  p2.pos = { x: -7.11, y: 8.75, z: 48.77 };
  p2.history = [];

  room.handlePlayerShoot('p1', {
    origin: { x: -17.27, y: 8.75 + 2.0, z: 48.77 },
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

test('Buy window allows loadout/item purchases inside spawn during prep/buy window and denies outside/expired', () => {
  const { manager, events } = createTestHarness();
  const created = manager.createRoom('p1', 's1', 'ShopTester', { mode: 'bomb' });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const room = created.room;

  room.startMatch('p1');
  room.stopLoop();

  const p1 = room.players.get('p1')!;
  const spawnPos = { ...p1.pos };

  // 1. Inside spawn zone during prep -> ALLOWED
  const ok1 = room.updateLoadout('p1', { primary: 'shotgun_i' });
  assert.equal(ok1, true);
  assert.equal(p1.weaponId, 'shotgun_i');
  assert.equal(p1.ammoByWeapon['shotgun_i'], WEAPONS.shotgun_i.magSize);

  // Advance to live phase
  for (let i = 0; i < 55; i++) room.tick(0.1);
  assert.equal(room.roundPhase, 'live');

  // 2. Outside spawn zone (far away at Site A) -> DENIED
  p1.pos = { x: 36.58, y: 7.94, z: -36.58 };
  const ok2 = room.updateLoadout('p1', { primary: 'rifle_a' });
  assert.equal(ok2, false, 'Weapon swap outside spawn area must be denied');
  assert.equal(p1.weaponId, 'shotgun_i');

  // 3. Back inside spawn zone, but AFTER 18s buy window -> DENIED
  p1.pos = spawnPos;
  p1.spawnedAt = Date.now() - 20_000;
  const ok3 = room.updateLoadout('p1', { primary: 'heavy_f' });
  assert.equal(ok3, false, 'Weapon swap after buy window expires must be denied');
  assert.equal(p1.weaponId, 'shotgun_i');
  assert.ok(events.some((e) => e.event === 'player:loadoutDenied'));

  manager.disposeAll();
});

test('All 4 registered maps have valid grids, mode spawns, waypoints, regions, and per-map mode enforcement', () => {
  const expectedIds = ['de_dust2', 'cs_assault', 'fy_snow', 'dm_lowpoly'] as const;
  assert.equal(MAP_LIST.length, expectedIds.length);
  for (const id of expectedIds) {
    const map = getMap(id);
    assert.equal(map.id, id, `Map ${id} must be registered`);
    assert.equal(hasGrid(id), true, `${id} must register a 1m walkable grid`);
    assert.ok(map.arenaHalfX >= 25, `${id} should have valid arenaHalfX`);
    assert.ok(map.regions.length >= 3, `${id} should have named regions`);
    assert.ok(map.waypoints.length >= 20, `${id} needs rich bot waypoints`);
    if (id === 'de_dust2') {
      assert.ok(map.captureZones.some((z) => z.id === 'A'), `${id} needs bomb site A`);
      assert.ok(map.captureZones.some((z) => z.id === 'B'), `${id} needs bomb site B`);
    }

    const modes = map.allowedModes ?? ['bomb', 'tdm', 'rounds'];
    for (const mode of modes) {
      for (const team of ['alpha', 'omega'] as const) {
        const spawns = getSpawnPoints(id, team, mode);
        assert.ok(spawns.length >= 5, `${id} ${mode}/${team} needs >= 5 spawns`);
        for (const sp of spawns) {
          assert.equal(
            isMapBlocked(id, sp.pos.x, sp.pos.z),
            false,
            `${id} ${mode}/${team} spawn (${sp.pos.x}, ${sp.pos.z}) must be walkable`
          );
          assert.notEqual(
            sampleMapFloorY(id, sp.pos.x, sp.pos.z),
            null,
            `${id} ${mode}/${team} spawn must sample floor height`
          );
        }
      }
    }
  }

  const d2 = getMap('de_dust2');
  const siteA = d2.captureZones.find((z) => z.id === 'A')!;
  const siteB = d2.captureZones.find((z) => z.id === 'B')!;
  assert.equal(getRegionAt(siteA.position, 'de_dust2')?.id, 'site_a');
  assert.equal(getRegionAt(siteB.position, 'de_dust2')?.id, 'site_b');

  // Verify per-map mode restrictions
  const { manager } = createTestHarness();
  const snowRoom = manager.createRoom('h_snow', 'sh_snow', 'Host', { mapId: 'fy_snow', mode: 'bomb' });
  assert.equal(snowRoom.ok, true);
  if (snowRoom.ok) assert.equal(snowRoom.room.settings.mode, 'tdm', 'fy_snow must enforce Deathmatch (tdm)');

  const lpRoom = manager.createRoom('h_lp', 'sh_lp', 'Host', { mapId: 'dm_lowpoly', mode: 'rounds' });
  assert.equal(lpRoom.ok, true);
  if (lpRoom.ok) assert.equal(lpRoom.room.settings.mode, 'tdm', 'dm_lowpoly must enforce Deathmatch (tdm)');

  const assaultRoom = manager.createRoom('h_as', 'sh_as', 'Host', { mapId: 'cs_assault', mode: 'tdm' });
  assert.equal(assaultRoom.ok, true);
  if (assaultRoom.ok) assert.equal(assaultRoom.room.settings.mode, 'rounds', 'cs_assault must enforce 5v5 Tactical (rounds)');

  for (const m of ['bomb', 'tdm', 'rounds'] as const) {
    const d2Room = manager.createRoom(`h_d2_${m}`, `sh_d2_${m}`, 'Host', { mapId: 'de_dust2', mode: m });
    assert.equal(d2Room.ok, true);
    if (d2Room.ok) assert.equal(d2Room.room.settings.mode, m, `de_dust2 must allow ${m}`);
  }

  manager.disposeAll();
});

test('Frag grenade bought in economy bounces, detonates after fuse, and damages enemies in LOS', () => {
  const { manager, events } = createTestHarness();
  const created = manager.createRoom('p1', 's1', 'Grenadier', { mode: 'rounds', scoreLimit: 5 });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const room = created.room;

  manager.joinRoom(room.roomId, 'p2', 's2', 'TargetEnemy', 'omega');
  room.startMatch('p1');
  room.stopLoop();

  const p1 = room.players.get('p1')!;
  const p2 = room.players.get('p2')!;

  // Buy HE grenade during prep ($300 out of $800 starting cash)
  assert.equal(room.handleBuyItem('p1', 'he'), true);
  assert.equal(p1.grenades, 1);

  // Advance past prep
  for (let i = 0; i < 55; i++) room.tick(0.1);
  assert.equal(room.roundPhase, 'live');

  // Place p1 and p2 on valid open T-Spawn plateau on modern Dust 2
  const spA = getSpawnPoints('de_dust2', 'alpha', 'bomb')[0].pos;
  p1.pos = { x: spA.x - 2.0, y: spA.y, z: spA.z };
  p2.pos = { x: spA.x + 2.0, y: spA.y, z: spA.z };
  p2.hp = 55;

  const thrown = room.handlePlayerThrowGrenade('p1', {
    origin: { x: p1.pos.x, y: p1.pos.y + 1.62, z: p1.pos.z },
    dir: { x: 1, y: 0.05, z: 0 },
  });
  assert.equal(thrown, true);
  assert.equal(p1.grenades, 0);
  assert.equal(room.grenades.length, 1);

  // Place grenade right next to enemy and advance fuse past 1.8s
  room.grenades[0].pos = { x: p2.pos.x - 0.35, y: p2.pos.y + 0.25, z: p2.pos.z };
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

test('Dropped weapon preserves floor Y, blocks vertical ceiling pickups, and swaps exact ammo on pickup', () => {
  const { manager } = createTestHarness();
  const created = manager.createRoom('p1', 's1', 'Picker', { mode: 'rounds', scoreLimit: 10 });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const room = created.room;

  manager.joinRoom(room.roomId, 'p2', 's2', 'Victim', 'omega');
  manager.joinRoom(room.roomId, 'p3', 's3', 'OmegaBackup', 'omega');
  room.startMatch('p1');
  room.stopLoop();

  // Advance past prep
  for (let i = 0; i < 55; i++) room.tick(0.1);

  const p1 = room.players.get('p1')!;
  const p2 = room.players.get('p2')!;

  p1.loadout.primary = 'rifle_a';
  p1.hasPrimary = true;
  p1.weaponId = 'rifle_a';
  p1.ammoByWeapon['rifle_a'] = 4;
  p2.loadout.primary = 'ar_g';
  p2.hasPrimary = true;
  p2.weaponId = 'ar_g';
  p2.ammoByWeapon['ar_g'] = 11;

  p1.pos = { x: -17.27, y: 8.75, z: 48.77 };
  p2.pos = { x: -7.11, y: 8.75, z: 48.77 };
  p2.history = [];

  room.handlePlayerShoot('p1', {
    origin: { x: -17.27, y: 8.75 + 2.0, z: 48.77 },
    dir: { x: 1, y: 0, z: 0 },
    weaponId: 'rifle_a',
    ads: true,
    clientTime: Date.now(),
  });

  assert.equal(p2.alive, false);
  assert.equal(room.droppedWeapons.length, 1);
  assert.equal(room.droppedWeapons[0].weaponId, 'ar_g');
  assert.equal(room.droppedWeapons[0].ammo, 11);
  assert.equal(room.droppedWeapons[0].pos.y, 8.75, 'Dropped weapon must preserve victim floor Y');
  assert.equal(room.droppedWeapons[0].ttlSec, 22);

  // Attempting to pick up from a different vertical floor (dy > 2.2m) must be rejected
  p1.pos = { x: -7.3, y: 4.5, z: 48.77 };
  assert.equal(room.handlePlayerPickupWeapon('p1'), false, 'Should not pick up weapon through floor/ceiling');

  // Walking over the dropped AR-G on the same floor picks it up and drops old sniper at floor Y
  p1.pos = { x: -7.3, y: 8.75, z: 48.77 };
  const picked = room.handlePlayerPickupWeapon('p1');
  assert.equal(picked, true);
  assert.equal(p1.weaponId, 'ar_g');
  assert.equal(p1.ammoByWeapon['ar_g'], 11, 'Picked weapon must keep exact 11 ammo');

  assert.equal(room.droppedWeapons.length, 1);
  assert.equal(room.droppedWeapons[0].weaponId, 'rifle_a');
  assert.equal(room.droppedWeapons[0].ammo, 3);
  assert.equal(room.droppedWeapons[0].pos.y, 8.75);
  assert.equal(room.droppedWeapons[0].ttlSec, 22);

  // Advance 22.5 seconds -> old dropped sniper expires and disappears
  for (let i = 0; i < 225; i++) room.tick(0.1);
  assert.equal(room.droppedWeapons.length, 0);

  manager.disposeAll();
});

test('5v5 match start assigns distinct non-overlapping spawn points per teammate', () => {
  const { manager } = createTestHarness();
  const created = manager.createRoom('p1', 's1', 'Lead', { mode: 'bomb', mapId: 'de_dust2' });
  assert.equal(created.ok, true);
  if (!created.ok) return;
  const room = created.room;

  for (let i = 0; i < 9; i++) assert.equal(room.addBot('p1').ok, true);
  room.startMatch('p1');
  room.stopLoop();

  const map = getMap('de_dust2');
  for (const team of ['alpha', 'omega'] as const) {
    const teamPlayers = Array.from(room.players.values()).filter((p) => p.team === team);
    assert.equal(teamPlayers.length, 5);
    const keys = new Set(teamPlayers.map((p) => `${p.pos.x.toFixed(2)},${p.pos.y.toFixed(2)},${p.pos.z.toFixed(2)}`));
    const expectedDistinct = Math.min(teamPlayers.length, map.spawnPoints[team].length);
    assert.equal(keys.size, expectedDistinct, `All ${team} players should occupy unique spawn slots`);
  }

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
  // Advance past 5.0s prep into live round
  for (let i = 0; i < 55; i++) room.tick(0.1);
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
