import {
  DEFAULT_MAP_ID,
  raycastPlayerHitbox,
  raycastWorld,
} from '../shared/mapData.js';
import type { MapId, TeamId, Vec3 } from '../shared/types.js';
import type { WeaponDef } from '../shared/weapons.js';

export interface CombatTarget {
  id: string;
  team: TeamId;
  alive: boolean;
  crouching: boolean;
  pos: Vec3;
}

export interface PelletHitResult {
  hitPoint: Vec3;
  hitPlayerId?: string;
  headshot: boolean;
  damage: number;
}

export interface ShotResolution {
  pellets: PelletHitResult[];
  damageByTarget: Map<string, { damage: number; headshot: boolean }>;
}

function normalize(v: Vec3): Vec3 {
  const len = Math.sqrt(v.x * v.x + v.y * v.y + v.z * v.z) || 1;
  return { x: v.x / len, y: v.y / len, z: v.z / len };
}

function applySpread(dir: Vec3, spreadRad: number): Vec3 {
  if (spreadRad <= 0) return dir;
  const up: Vec3 = Math.abs(dir.y) > 0.98 ? { x: 1, y: 0, z: 0 } : { x: 0, y: 1, z: 0 };
  const right = normalize({
    x: up.y * dir.z - up.z * dir.y,
    y: up.z * dir.x - up.x * dir.z,
    z: up.x * dir.y - up.y * dir.x,
  });
  const orthoUp = {
    x: dir.y * right.z - dir.z * right.y,
    y: dir.z * right.x - dir.x * right.z,
    z: dir.x * right.y - dir.y * right.x,
  };

  const angle = Math.random() * Math.PI * 2;
  const radius = Math.sqrt(Math.random()) * spreadRad;
  const sx = Math.cos(angle) * radius;
  const sy = Math.sin(angle) * radius;

  return normalize({
    x: dir.x + right.x * sx + orthoUp.x * sy,
    y: dir.y + right.y * sx + orthoUp.y * sy,
    z: dir.z + right.z * sx + orthoUp.z * sy,
  });
}

function computeZoneAndRangeDamage(
  weapon: WeaponDef,
  hitY: number,
  targetBaseY: number,
  crouching: boolean,
  headshot: boolean,
  distance: number
): number {
  if (weapon.id === 'knife') {
    return headshot ? 85 : 42;
  }

  const balancedBase = weapon.damage * 0.68;
  const totalH = crouching ? 1.62 : 2.34;
  const legTopY = targetBaseY + (crouching ? 0.52 : 0.86);

  // En yüksek kafa, orta gövde, en düşük bacak
  let zoneMult = 1.0;
  if (headshot) {
    zoneMult = Math.min(3.4, Math.max(2.0, weapon.headshotMultiplier));
  } else if (hitY <= legTopY && hitY >= targetBaseY - 0.1 && totalH > 0) {
    zoneMult = 0.58;
  }

  // Yakın mesafede daha etkili, uzakta silah sınıfına göre düşen hasar
  let optimalRange = 14.0;
  let minFalloff = 0.52;
  if (weapon.id === 'rifle_a') {
    optimalRange = 45.0;
    minFalloff = 0.85;
  } else if (weapon.id.startsWith('shotgun')) {
    optimalRange = 6.5;
    minFalloff = 0.22;
  } else if (weapon.id.startsWith('uzi') || weapon.id.startsWith('smg') || weapon.id.startsWith('gun')) {
    optimalRange = 10.0;
    minFalloff = 0.42;
  }

  let rangeMult = 1.15;
  if (distance > optimalRange) {
    const t = Math.min(1, Math.max(0, (distance - optimalRange) / 36.0));
    rangeMult = 1.0 + (minFalloff - 1.0) * t;
  }

  return Math.max(4, Math.round(balancedBase * zoneMult * rangeMult));
}

export function resolveAuthoritativeShot(
  shooterId: string,
  shooterTeam: TeamId,
  origin: Vec3,
  rawDir: Vec3,
  weapon: WeaponDef,
  ads: boolean,
  targets: CombatTarget[],
  extraSpread = 0,
  mapId: MapId = DEFAULT_MAP_ID
): ShotResolution {
  const baseDir = normalize(rawDir);
  const spread = (ads ? weapon.spreadAds : weapon.spreadHip) + extraSpread;
  const pellets: PelletHitResult[] = [];
  const damageByTarget = new Map<string, { damage: number; headshot: boolean }>();

  for (let p = 0; p < weapon.pellets; p++) {
    const dir = weapon.pellets > 1 || spread > 0 ? applySpread(baseDir, spread) : baseDir;
    const worldDist = raycastWorld(origin, dir, weapon.range, mapId);

    let closestDist = worldDist;
    let hitTarget: CombatTarget | null = null;
    let isHeadshot = false;

    for (let i = 0; i < targets.length; i++) {
      const target = targets[i];
      if (!target.alive || target.id === shooterId || target.team === shooterTeam) {
        continue;
      }
      const hit = raycastPlayerHitbox(
        origin,
        dir,
        target.pos,
        target.crouching,
        closestDist
      );
      if (hit && hit.dist < closestDist) {
        closestDist = hit.dist;
        hitTarget = target;
        isHeadshot = hit.headshot;
      }
    }

    const hitPoint: Vec3 = {
      x: origin.x + dir.x * closestDist,
      y: origin.y + dir.y * closestDist,
      z: origin.z + dir.z * closestDist,
    };

    if (hitTarget) {
      const dmg = computeZoneAndRangeDamage(
        weapon,
        hitPoint.y,
        hitTarget.pos.y,
        hitTarget.crouching,
        isHeadshot,
        closestDist
      );

      pellets.push({
        hitPoint,
        hitPlayerId: hitTarget.id,
        headshot: isHeadshot,
        damage: dmg,
      });

      const prev = damageByTarget.get(hitTarget.id);
      if (prev) {
        prev.damage += dmg;
        prev.headshot = prev.headshot || isHeadshot;
      } else {
        damageByTarget.set(hitTarget.id, { damage: dmg, headshot: isHeadshot });
      }
    } else {
      pellets.push({
        hitPoint,
        headshot: false,
        damage: 0,
      });
    }
  }

  return { pellets, damageByTarget };
}
