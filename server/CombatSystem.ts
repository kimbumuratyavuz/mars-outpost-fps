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
  // Build orthonormal basis around dir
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

/**
 * Authoritative hitscan resolution with wall occlusion and head/body hitboxes.
 */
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
      // Gentle distance falloff for shotguns & SMGs
      let falloff = 1.0;
      if (weapon.id === 'shotgun_i' && closestDist > 12) {
        falloff = Math.max(0.35, 1 - (closestDist - 12) / 30);
      } else if (weapon.id === 'uzi_c' && closestDist > 30) {
        falloff = Math.max(0.65, 1 - (closestDist - 30) / 60);
      }

      const dmg = Math.round(
        weapon.damage * (isHeadshot ? weapon.headshotMultiplier : 1) * falloff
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
