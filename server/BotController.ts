import {
  DEFAULT_MAP_ID,
  getMap,
  hasLineOfSight,
  resolvePlayerCollision,
  type Waypoint,
} from '../shared/mapData.js';
import { hasGrid, isMapBlocked, sampleMapFloorY } from '../shared/mapGrid.js';
import {
  PLAYER_EYE_HEIGHT,
  type AnimState,
  type CaptureZoneState,
  type GameMode,
  type MapId,
  type TeamId,
  type Vec3,
  type WeaponId,
} from '../shared/types.js';
import { WEAPONS } from '../shared/weapons.js';

export interface BotEntity {
  id: string;
  team: TeamId;
  pos: Vec3;
  yaw: number;
  pitch: number;
  alive: boolean;
  weaponId: WeaponId;
  ammo: number;
  reloadUntil: number;
  lastShotAt: number;
  animState: AnimState;
  path: number[];
  strafeDir: number;
  strafeSwitchAt: number;
  nextDecisionAt: number;
  blindUntil?: number;
  bombAction?: boolean;
}

export interface EnemyPerception {
  id: string;
  team: TeamId;
  pos: Vec3;
  alive: boolean;
  crouching: boolean;
}

export interface BombInfoForBot {
  status: 'none' | 'planted' | 'defused' | 'exploded';
  siteId: string;
  pos: Vec3;
  targetSite?: string;
}

function findNearestWaypoint(waypoints: Waypoint[], x: number, z: number): number {
  let best = 0;
  let bestD = Infinity;
  for (const wp of waypoints) {
    const dx = wp.x - x;
    const dz = wp.z - z;
    const d = dx * dx + dz * dz;
    if (d < bestD) {
      bestD = d;
      best = wp.id;
    }
  }
  return best;
}

function bfsPath(waypoints: Waypoint[], startId: number, goalId: number): number[] {
  if (startId === goalId) return [goalId];
  const wpById = new Map<number, Waypoint>();
  for (const w of waypoints) wpById.set(w.id, w);
  const queue: number[] = [startId];
  const cameFrom = new Map<number, number>();
  cameFrom.set(startId, -1);

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (curr === goalId) break;
    const wp = wpById.get(curr) ?? waypoints[curr];
    if (!wp) continue;
    const nbs = [...wp.neighbors];
    for (let i = nbs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [nbs[i], nbs[j]] = [nbs[j], nbs[i]];
    }
    for (const nb of nbs) {
      if (!cameFrom.has(nb)) {
        cameFrom.set(nb, curr);
        queue.push(nb);
      }
    }
  }

  if (!cameFrom.has(goalId)) return [goalId];
  const path: number[] = [];
  let c = goalId;
  while (c !== -1 && c !== startId) {
    path.push(c);
    c = cameFrom.get(c)!;
  }
  path.reverse();
  return path;
}

function pickGoalWaypoint(
  waypoints: Waypoint[],
  bot: BotEntity,
  mode: GameMode,
  zones: CaptureZoneState[],
  enemies: EnemyPerception[],
  bomb?: BombInfoForBot
): number {
  if (mode === 'bomb' && bomb) {
    if (bomb.status === 'planted') {
      if (bot.team === 'omega') {
        const siteWp = waypoints.find((w) => w.zone === bomb.siteId);
        if (siteWp) return siteWp.id;
        return findNearestWaypoint(waypoints, bomb.pos.x, bomb.pos.z);
      } else {
        // Alpha guards defensive perimeter (4m - 13.5m) around planted C4
        const guardCandidates = waypoints.filter((w) => {
          const d = Math.hypot(w.x - bomb.pos.x, w.z - bomb.pos.z);
          return d >= 4.0 && d <= 13.5;
        });
        if (guardCandidates.length > 0) {
          return guardCandidates[Math.floor(Math.random() * guardCandidates.length)].id;
        }
        return findNearestWaypoint(waypoints, bomb.pos.x, bomb.pos.z);
      }
    } else if (bot.team === 'alpha' && bomb.targetSite) {
      const targetWp = waypoints.find((w) => w.zone === bomb.targetSite);
      if (targetWp && Math.random() < 0.88) return targetWp.id;
    }
  }

  const aliveEnemies = enemies.filter((e) => e.alive && e.team !== bot.team);
  if (aliveEnemies.length > 0 && Math.random() < 0.65) {
    const target = aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)];
    return findNearestWaypoint(waypoints, target.pos.x, target.pos.z);
  }

  const midPool = waypoints.filter((w) => w.id >= 4 && w.id <= 12);
  const pool = midPool.length > 0 ? midPool : waypoints;
  return pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)].id : 0;
}

function canBotStepTo(
  mapId: string,
  fromX: number,
  fromZ: number,
  x: number,
  z: number,
  curY: number
): number | null {
  if (!hasGrid(mapId)) return curY;
  const midX = (fromX + x) * 0.5;
  const midZ = (fromZ + z) * 0.5;
  if (isMapBlocked(mapId, midX, midZ) || isMapBlocked(mapId, x, z)) return null;
  const midFy = sampleMapFloorY(mapId, midX, midZ);
  if (midFy === null || midFy > curY + 0.65 || curY - midFy > 2.4) return null;
  const fy = sampleMapFloorY(mapId, x, z);
  if (fy === null) return null;
  if (fy > curY + 0.65) return null;
  if (curY - fy > 2.4) return null;
  return fy;
}

function snapBotToFloor(bot: BotEntity, mapId: string): void {
  if (!hasGrid(mapId)) return;
  const fy = sampleMapFloorY(mapId, bot.pos.x, bot.pos.z);
  if (fy !== null) {
    bot.pos.y = fy;
  }
}

function isSmokeBlockingRay(
  a: Vec3,
  b: Vec3,
  smokes: { pos: Vec3; radius: number; lifeSec: number }[]
): boolean {
  if (!smokes || smokes.length === 0) return false;
  const abx = b.x - a.x;
  const aby = b.y - a.y;
  const abz = b.z - a.z;
  const abLenSq = abx * abx + aby * aby + abz * abz;
  if (abLenSq < 0.001) return false;
  for (let i = 0; i < smokes.length; i++) {
    const s = smokes[i];
    if (s.lifeSec <= 0.6) continue;
    const cx = s.pos.x;
    const cy = s.pos.y + 1.55;
    const cz = s.pos.z;
    const rad = s.radius * 0.9;
    const t = Math.max(0, Math.min(1, ((cx - a.x) * abx + (cy - a.y) * aby + (cz - a.z) * abz) / abLenSq));
    const dx = a.x + abx * t - cx;
    const dy = a.y + aby * t - cy;
    const dz = a.z + abz * t - cz;
    if (dx * dx + dy * dy + dz * dz <= rad * rad) return true;
  }
  return false;
}

const botStuckState = new Map<string, { pos: Vec3; checkAt: number; unstuckUntil: number; dirX: number; dirZ: number }>();

export function stepBotAI(
  bot: BotEntity,
  dt: number,
  now: number,
  mode: GameMode,
  zones: CaptureZoneState[],
  allPlayers: EnemyPerception[],
  canMoveAndShoot: boolean,
  onBotFire: (bot: BotEntity, origin: Vec3, dir: Vec3) => void,
  mapId: MapId = DEFAULT_MAP_ID,
  smokeClouds: { pos: Vec3; radius: number; lifeSec: number }[] = [],
  bomb?: BombInfoForBot
): void {
  if (!bot.alive) {
    bot.animState = 'death';
    bot.bombAction = false;
    return;
  }
  snapBotToFloor(bot, mapId);
  bot.bombAction = false;
  if (!canMoveAndShoot) {
    bot.animState = 'idle';
    return;
  }

  const map = getMap(mapId);
  const waypoints = map.waypoints;
  const weapon = WEAPONS[bot.weaponId];
  const eyePos: Vec3 = {
    x: bot.pos.x,
    y: bot.pos.y + PLAYER_EYE_HEIGHT,
    z: bot.pos.z,
  };
  const botFwdX = -Math.sin(bot.yaw);
  const botFwdZ = -Math.cos(bot.yaw);

  if (bot.reloadUntil > now) {
    bot.animState = 'reload';
  } else if (bot.ammo <= 0) {
    bot.ammo = weapon.magSize;
  }

  let visibleEnemy: EnemyPerception | null = null;
  let visibleDist = 54;
  const isBlinded = (bot.blindUntil ?? 0) > now;

  if (!isBlinded) {
    for (const p of allPlayers) {
      if (!p.alive || p.team === bot.team || p.id === bot.id) continue;
      const dx = p.pos.x - bot.pos.x;
      const dz = p.pos.z - bot.pos.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      if (dist < visibleDist && dist > 0.01) {
        // Bots only see inside their ~130° forward cone unless enemy is very close (< 3.8m)
        const dot = (botFwdX * dx + botFwdZ * dz) / dist;
        const inFov = dot >= 0.42;
        const closeProximity = dist <= 3.8;
        if (!inFov && !closeProximity) continue;

        const targetEye: Vec3 = {
          x: p.pos.x,
          y: p.pos.y + (p.crouching ? 0.9 : 1.35),
          z: p.pos.z,
        };
        if (hasLineOfSight(eyePos, targetEye, mapId) && !isSmokeBlockingRay(eyePos, targetEye, smokeClouds)) {
          visibleDist = dist;
          visibleEnemy = p;
        }
      }
    }
  }

  const moveSpeed = 4.7 * weapon.moveSpeedMult;
  let moved = false;
  const isOmegaDefuser = mode === 'bomb' && bomb?.status === 'planted' && bot.team === 'omega';

  if (visibleEnemy && !(isOmegaDefuser && visibleDist > 7.5)) {
    const dx = visibleEnemy.pos.x - bot.pos.x;
    const dy = (visibleEnemy.pos.y + 1.25) - eyePos.y;
    const dz = visibleEnemy.pos.z - bot.pos.z;
    const horizDist = Math.sqrt(dx * dx + dz * dz) || 1;

    const targetYaw = Math.atan2(-dx, -dz);
    const targetPitch = Math.atan2(dy, horizDist);

    let diff = targetYaw - bot.yaw;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    bot.yaw += diff * Math.min(1, dt * 5.0);
    bot.pitch += (targetPitch - bot.pitch) * Math.min(1, dt * 5.0);

    if (now > bot.strafeSwitchAt) {
      bot.strafeDir = Math.random() < 0.5 ? -1 : 1;
      bot.strafeSwitchAt = now + 900 + Math.random() * 1200;
    }

    const fwdX = -Math.sin(bot.yaw);
    const fwdZ = -Math.cos(bot.yaw);
    const rightX = Math.cos(bot.yaw);
    const rightZ = -Math.sin(bot.yaw);

    let mx = rightX * bot.strafeDir * 0.65;
    let mz = rightZ * bot.strafeDir * 0.65;

    const idealMin = weapon.id === 'shotgun_i' ? 5 : 12;
    const idealMax = weapon.id === 'shotgun_i' ? 14 : 26;
    if (horizDist > idealMax) {
      mx += fwdX * 0.7;
      mz += fwdZ * 0.7;
    } else if (horizDist < idealMin) {
      mx -= fwdX * 0.55;
      mz -= fwdZ * 0.55;
    }

    const mLen = Math.sqrt(mx * mx + mz * mz);
    if (mLen > 0.01) {
      const snx = bot.pos.x + (mx / mLen) * moveSpeed * 0.75 * dt;
      const snz = bot.pos.z + (mz / mLen) * moveSpeed * 0.75 * dt;
      const sfy = canBotStepTo(mapId, bot.pos.x, bot.pos.z, snx, snz, bot.pos.y);
      if (sfy !== null) {
        bot.pos.x = snx;
        bot.pos.z = snz;
        bot.pos.y = sfy;
        moved = true;
      } else {
        bot.strafeDir = -bot.strafeDir;
      }
      resolvePlayerCollision(bot.pos, false, undefined, mapId);
      snapBotToFloor(bot, mapId);
    }

    const minIntervalMs = Math.max((60_000 / weapon.fireRateRpm) * 1.9, 230);
    if (
      Math.abs(diff) < 0.22 &&
      bot.reloadUntil <= now &&
      now - bot.lastShotAt >= minIntervalMs
    ) {
      if (bot.ammo > 0) {
        bot.ammo -= 1;
        bot.lastShotAt = now;
        const botSpread = 0.088;
        const rx = -Math.sin(bot.yaw) * Math.cos(bot.pitch) + (Math.random() - 0.5) * 2 * botSpread;
        const ry = Math.sin(bot.pitch) + (Math.random() - 0.5) * 2 * botSpread;
        const rz = -Math.cos(bot.yaw) * Math.cos(bot.pitch) + (Math.random() - 0.5) * 2 * botSpread;
        const rLen = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1;
        const aimDir: Vec3 = {
          x: rx / rLen,
          y: ry / rLen,
          z: rz / rLen,
        };
        onBotFire(bot, eyePos, aimDir);
        bot.animState = 'shoot';
        if (bot.ammo <= 0) {
          bot.reloadUntil = now + weapon.reloadTimeSec * 1000;
        }
        return;
      }
    }

    if (bot.reloadUntil <= now) {
      bot.animState = moved
        ? bot.strafeDir > 0
          ? 'strafe_right'
          : 'strafe_left'
        : 'idle';
    }
    return;
  }

  // Bomb mode objective interaction when no enemy in immediate sight
  if (mode === 'bomb' && bomb && bomb.status === 'planted') {
    const bdx = bomb.pos.x - bot.pos.x;
    const bdz = bomb.pos.z - bot.pos.z;
    const bdist = Math.hypot(bdx, bdz);
    if (bot.team === 'omega') {
      if (bdist <= 2.35) {
        bot.bombAction = true;
        bot.animState = 'defuse';
        return;
      } else if (bdist < 22.0 && hasLineOfSight(eyePos, { x: bomb.pos.x, y: bomb.pos.y + 0.5, z: bomb.pos.z }, mapId)) {
        const dir2x = bdx / Math.max(0.01, bdist);
        const dir2z = bdz / Math.max(0.01, bdist);
        const tyaw = Math.atan2(-dir2x, -dir2z);
        let dYaw = tyaw - bot.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        bot.yaw += dYaw * Math.min(1, dt * 8.0);
        const nx = bot.pos.x + dir2x * moveSpeed * dt;
        const nz = bot.pos.z + dir2z * moveSpeed * dt;
        const fy = canBotStepTo(mapId, bot.pos.x, bot.pos.z, nx, nz, bot.pos.y);
        if (fy !== null) {
          bot.pos.x = nx;
          bot.pos.z = nz;
          bot.pos.y = fy;
        }
        resolvePlayerCollision(bot.pos, false, undefined, mapId);
        snapBotToFloor(bot, mapId);
        bot.animState = 'run';
        return;
      }
    } else if (bot.team === 'alpha') {
      if (bdist >= 4.2 && bdist <= 9.2 && hasLineOfSight(eyePos, { x: bomb.pos.x, y: bomb.pos.y + 0.5, z: bomb.pos.z }, mapId)) {
        const dir2x = bdx / Math.max(0.01, bdist);
        const dir2z = bdz / Math.max(0.01, bdist);
        const tyaw = Math.atan2(-dir2x, -dir2z);
        let dYaw = tyaw - bot.yaw;
        while (dYaw > Math.PI) dYaw -= Math.PI * 2;
        while (dYaw < -Math.PI) dYaw += Math.PI * 2;
        bot.yaw += dYaw * Math.min(1, dt * 5.0);
        bot.animState = 'idle';
        return;
      }
    }
  }

  if (bot.path.length === 0 || now > bot.nextDecisionAt) {
    const startWp = findNearestWaypoint(waypoints, bot.pos.x, bot.pos.z);
    const goalWp = pickGoalWaypoint(waypoints, bot, mode, zones, allPlayers, bomb);
    bot.path = bfsPath(waypoints, startWp, goalWp);
    bot.nextDecisionAt = now + (mode === 'bomb' && bomb?.status === 'planted' ? 2800 : 7000 + Math.random() * 5000);
  }

  if (bot.path.length > 0) {
    let st = botStuckState.get(bot.id);
    if (!st) {
      st = { pos: { ...bot.pos }, checkAt: now + 650, unstuckUntil: 0, dirX: 0, dirZ: 0 };
      botStuckState.set(bot.id, st);
    }
    if (now >= st.checkAt) {
      const sdx = bot.pos.x - st.pos.x;
      const sdz = bot.pos.z - st.pos.z;
      if (sdx * sdx + sdz * sdz < 0.42 * 0.42) {
        let bestX = Math.cos(Math.random() * Math.PI * 2);
        let bestZ = Math.sin(Math.random() * Math.PI * 2);
        for (let a = 0; a < 12; a++) {
          const ang = (a * Math.PI * 2) / 12 + Math.random() * 0.15;
          const cx = Math.cos(ang);
          const cz = Math.sin(ang);
          if (canBotStepTo(mapId, bot.pos.x, bot.pos.z, bot.pos.x + cx * 1.25, bot.pos.z + cz * 1.25, bot.pos.y) !== null) {
            bestX = cx;
            bestZ = cz;
            break;
          }
        }
        st.dirX = bestX;
        st.dirZ = bestZ;
        st.unstuckUntil = now + 750;
        bot.path = [];
        bot.nextDecisionAt = 0;
      }
      st.pos = { ...bot.pos };
      st.checkAt = now + 650;
    }

    if (now < st.unstuckUntil) {
      const ux = bot.pos.x + st.dirX * moveSpeed * dt;
      const uz = bot.pos.z + st.dirZ * moveSpeed * dt;
      const uy = canBotStepTo(mapId, bot.pos.x, bot.pos.z, ux, uz, bot.pos.y);
      if (uy !== null) {
        bot.pos.x = ux;
        bot.pos.z = uz;
        bot.pos.y = uy;
      }
      resolvePlayerCollision(bot.pos, false, undefined, mapId);
      snapBotToFloor(bot, mapId);
      moved = true;
    } else {
      const wp = waypoints.find((w) => w.id === bot.path[0]) ?? waypoints[bot.path[0]];
      if (!wp) {
        bot.path.shift();
      } else {
        const dx = wp.x - bot.pos.x;
        const dz = wp.z - bot.pos.z;
        const dist = Math.sqrt(dx * dx + dz * dz);

        if (dist < 1.8) {
          bot.path.shift();
        } else {
          const targetYaw = Math.atan2(-dx, -dz);
          let diff = targetYaw - bot.yaw;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          bot.yaw += diff * Math.min(1, dt * 7);
          bot.pitch *= Math.max(0, 1 - dt * 6);

          const dirX = dx / dist;
          const dirZ = dz / dist;
          // Whisker feelers around doorframe corners
          const ang34 = (34 * Math.PI) / 180;
          const lx = dirX * Math.cos(ang34) - dirZ * Math.sin(ang34);
          const lz = dirX * Math.sin(ang34) + dirZ * Math.cos(ang34);
          const rx = dirX * Math.cos(-ang34) - dirZ * Math.sin(-ang34);
          const rz = dirX * Math.sin(-ang34) + dirZ * Math.cos(-ang34);
          const leftBlocked = canBotStepTo(mapId, bot.pos.x, bot.pos.z, bot.pos.x + lx * 0.9, bot.pos.z + lz * 0.9, bot.pos.y) === null;
          const rightBlocked = canBotStepTo(mapId, bot.pos.x, bot.pos.z, bot.pos.x + rx * 0.9, bot.pos.z + rz * 0.9, bot.pos.y) === null;

          let moveX = dirX;
          let moveZ = dirZ;
          if (leftBlocked && !rightBlocked) {
            moveX = rx;
            moveZ = rz;
          } else if (rightBlocked && !leftBlocked) {
            moveX = lx;
            moveZ = lz;
          }

          const nx = bot.pos.x + moveX * moveSpeed * dt;
          const nz = bot.pos.z + moveZ * moveSpeed * dt;
          const directY = canBotStepTo(mapId, bot.pos.x, bot.pos.z, nx, nz, bot.pos.y);
          if (directY !== null) {
            bot.pos.x = nx;
            bot.pos.z = nz;
            bot.pos.y = directY;
          } else {
            const px1 = bot.pos.x + (-dirZ) * moveSpeed * dt;
            const pz1 = bot.pos.z + dirX * moveSpeed * dt;
            const px2 = bot.pos.x + dirZ * moveSpeed * dt;
            const pz2 = bot.pos.z + (-dirX) * moveSpeed * dt;
            const y1 = canBotStepTo(mapId, bot.pos.x, bot.pos.z, px1, pz1, bot.pos.y);
            const y2 = canBotStepTo(mapId, bot.pos.x, bot.pos.z, px2, pz2, bot.pos.y);
            if (y1 !== null) {
              bot.pos.x = px1;
              bot.pos.z = pz1;
              bot.pos.y = y1;
            } else if (y2 !== null) {
              bot.pos.x = px2;
              bot.pos.z = pz2;
              bot.pos.y = y2;
            }
          }
          resolvePlayerCollision(bot.pos, false, undefined, mapId);
          snapBotToFloor(bot, mapId);
          moved = true;
        }
      }
    }
  }

  if (bot.reloadUntil <= now) {
    bot.animState = moved ? 'run' : 'idle';
  }
}
