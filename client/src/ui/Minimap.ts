import { DEFAULT_MAP_ID, getMap } from '@shared/mapData';
import type { GameSnapshot, MapId, TeamId, Vec3 } from '@shared/types';

export class Minimap {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private minimapImages = new Map<string, HTMLImageElement>();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
  }

  private getMinimapImage(src?: string): HTMLImageElement | null {
    if (!src) return null;
    const webSrc = src.startsWith('res://') ? '/' + src.slice(6) : src;
    let img = this.minimapImages.get(webSrc);
    if (!img) {
      img = new Image();
      img.src = webSrc;
      this.minimapImages.set(webSrc, img);
    }
    return img.complete && img.naturalWidth > 0 ? img : null;
  }

  private toCanvas(x: number, z: number, halfX: number, halfZ: number): [number, number] {
    const pad = 6;
    const w = this.canvas.width - pad * 2;
    const h = this.canvas.height - pad * 2;
    const nx = (x + halfX) / (halfX * 2);
    const nz = (z + halfZ) / (halfZ * 2);
    return [pad + nx * w, pad + nz * h];
  }

  render(
    myPos: Vec3,
    myYaw: number,
    myTeam: TeamId,
    myId: string,
    snap: GameSnapshot | null,
    mapId: MapId = DEFAULT_MAP_ID
  ): void {
    const map = getMap(snap?.mapId || mapId);
    const ctx = this.ctx;
    const w = this.canvas.width;
    const h = this.canvas.height;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = map.theme.minimapBg;
    ctx.fillRect(0, 0, w, h);

    // 0. Draw top-down rendered minimap texture when present
    const mmImg = this.getMinimapImage(map.minimapImage);
    if (mmImg) {
      const pad = 6;
      ctx.drawImage(mmImg, pad, pad, w - pad * 2, h - pad * 2);
    }

    // 1. Draw named Map Regions (shaded zones)
    for (const reg of map.regions) {
      const [rx1, ry1] = this.toCanvas(reg.minX, reg.minZ, map.arenaHalfX, map.arenaHalfZ);
      const [rx2, ry2] = this.toCanvas(reg.maxX, reg.maxZ, map.arenaHalfX, map.arenaHalfZ);
      if (!mmImg || reg.isSite) {
        ctx.fillStyle = reg.color;
        ctx.fillRect(rx1, ry1, rx2 - rx1, ry2 - ry1);
      }
      if (reg.isSite) {
        ctx.strokeStyle = 'rgba(245, 208, 97, 0.55)';
        ctx.lineWidth = 1.2;
        ctx.strokeRect(rx1 + 0.5, ry1 + 0.5, rx2 - rx1 - 1, ry2 - ry1 - 1);
      }
    }

    // 2. Draw map walls & buildings/cover colliders
    for (const box of map.colliders) {
      if (box.kind === 'wall') continue;
      const [x1, y1] = this.toCanvas(box.minX, box.minZ, map.arenaHalfX, map.arenaHalfZ);
      const [x2, y2] = this.toCanvas(box.maxX, box.maxZ, map.arenaHalfX, map.arenaHalfZ);
      ctx.fillStyle =
        box.kind === 'building'
          ? 'rgba(236, 232, 225, 0.52)'
          : 'rgba(251, 146, 60, 0.48)';
      ctx.fillRect(x1, y1, Math.max(2, x2 - x1), Math.max(2, y2 - y1));
    }

    // 3. Draw Region Callout Labels directly on radar
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const reg of map.regions) {
      const [cx, cy] = this.toCanvas(
        (reg.minX + reg.maxX) / 2,
        (reg.minZ + reg.maxZ) / 2,
        map.arenaHalfX,
        map.arenaHalfZ
      );
      ctx.font = reg.isSite ? 'bold 9px Rajdhani, sans-serif' : '700 7.5px Rajdhani, sans-serif';
      ctx.fillStyle = reg.isSite ? 'rgba(236, 232, 225, 0.88)' : 'rgba(236, 232, 225, 0.48)';
      ctx.fillText(reg.shortLabel, cx, cy);
    }

    // 4. Draw Bomb Sites (A / B) when in bomb mode
    if (snap && snap.mode === 'bomb') {
      for (const def of map.captureZones) {
        if (def.id !== 'A' && def.id !== 'B') continue;
        const [zx, zy] = this.toCanvas(
          def.position.x,
          def.position.z,
          map.arenaHalfX,
          map.arenaHalfZ
        );
        ctx.beginPath();
        ctx.arc(zx, zy, 8.5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(245, 208, 97, 0.28)';
        ctx.fill();
        ctx.strokeStyle = '#f5d061';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.fillStyle = '#fff';
        ctx.font = 'bold 9px sans-serif';
        ctx.fillText(def.id, zx, zy + 0.5);
      }
    }

    // 5. Draw other players (teammates always, enemies within 32m radar pulse)
    if (snap) {
      for (const p of snap.players) {
        if (p.id === myId || !p.alive) continue;
        const isFriendly = p.team === myTeam;
        const dx = p.x - myPos.x;
        const dz = p.z - myPos.z;
        const dist = Math.sqrt(dx * dx + dz * dz);
        if (!isFriendly && dist > 32) continue;

        const [px, py] = this.toCanvas(p.x, p.z, map.arenaHalfX, map.arenaHalfZ);
        ctx.beginPath();
        ctx.arc(px, py, isFriendly ? 3.5 : 3.2, 0, Math.PI * 2);
        ctx.fillStyle = isFriendly
          ? myTeam === 'alpha'
            ? '#17e6b2'
            : '#ff4655'
          : '#f5d061';
        ctx.fill();
      }
    }

    // 6. Draw local player arrow & FOV cone
    const [mx, my] = this.toCanvas(myPos.x, myPos.z, map.arenaHalfX, map.arenaHalfZ);
    const dirAngle = Math.atan2(-Math.cos(myYaw), -Math.sin(myYaw));

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(dirAngle);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.arc(0, 0, 15, -0.55, 0.55);
    ctx.closePath();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.18)';
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(5.5, 0);
    ctx.lineTo(-4, -3.5);
    ctx.lineTo(-4, 3.5);
    ctx.closePath();
    ctx.fillStyle = '#ffffff';
    ctx.fill();
    ctx.restore();
  }
}
