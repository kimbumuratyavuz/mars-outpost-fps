import * as THREE from 'three';
import type { DroppedWeaponNetState, GrenadeNetState, Vec3 } from '@shared/types';
import { WEAPONS } from '@shared/weapons';
import type { AssetLoader, LoadedAssets } from './AssetLoader';

interface ActiveTracer {
  line: THREE.Line;
  mat: THREE.LineBasicMaterial;
  life: number;
  maxLife: number;
}

interface ActiveImpact {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  life: number;
  maxLife: number;
}

interface ActiveExplosion {
  group: THREE.Group;
  core: THREE.Mesh;
  coreMat: THREE.MeshBasicMaterial;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  smoke: THREE.Mesh;
  smokeMat: THREE.MeshBasicMaterial;
  light: THREE.PointLight;
  life: number;
  maxLife: number;
  maxRadius: number;
}

interface ActiveGrenadeVisual {
  group: THREE.Group;
  ledMat: THREE.MeshBasicMaterial;
  targetPos: THREE.Vector3;
  fuseRatio: number;
}

interface ActiveDroppedWeaponVisual {
  group: THREE.Group;
  model: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  ttlSec: number;
}

export class EffectsManager {
  private scene: THREE.Scene;
  private tracers: ActiveTracer[] = [];
  private impacts: ActiveImpact[] = [];
  private explosions: ActiveExplosion[] = [];
  private grenadeVisuals = new Map<string, ActiveGrenadeVisual>();
  private droppedVisuals = new Map<string, ActiveDroppedWeaponVisual>();

  private impactGeo = new THREE.SphereGeometry(0.11, 8, 8);
  private grenBodyGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.28, 10);
  private grenLedGeo = new THREE.SphereGeometry(0.065, 8, 8);
  private blastCoreGeo = new THREE.SphereGeometry(1, 16, 12);
  private blastRingGeo = new THREE.RingGeometry(0.65, 1.0, 32);
  private dropRingGeo = new THREE.RingGeometry(0.55, 0.72, 28);

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  spawnTracer(from: Vec3, to: Vec3, colorHex: number, hitPlayer = false): void {
    const start = new THREE.Vector3(from.x, from.y, from.z);
    const end = new THREE.Vector3(to.x, to.y, to.z);
    const geo = new THREE.BufferGeometry().setFromPoints([start, end]);
    const mat = new THREE.LineBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9,
    });
    const line = new THREE.Line(geo, mat);
    this.scene.add(line);
    this.tracers.push({ line, mat, life: 0.085, maxLife: 0.085 });

    const impMat = new THREE.MeshBasicMaterial({
      color: hitPlayer ? 0xff4655 : 0xffd166,
      transparent: true,
      opacity: 0.95,
    });
    const mesh = new THREE.Mesh(this.impactGeo, impMat);
    mesh.position.copy(end);
    this.scene.add(mesh);
    this.impacts.push({ mesh, mat: impMat, life: 0.22, maxLife: 0.22 });
  }

  syncGrenades(grenades: GrenadeNetState[]): void {
    const seen = new Set<string>();
    for (const g of grenades) {
      seen.add(g.id);
      let vis = this.grenadeVisuals.get(g.id);
      if (!vis) {
        const group = new THREE.Group();
        group.position.set(g.x, g.y, g.z);

        const bodyMat = new THREE.MeshStandardMaterial({
          color: 0x263240,
          roughness: 0.4,
          metalness: 0.65,
        });
        const body = new THREE.Mesh(this.grenBodyGeo, bodyMat);
        body.castShadow = true;
        group.add(body);

        const ledMat = new THREE.MeshBasicMaterial({
          color: g.team === 'alpha' ? 0x17e6b2 : 0xff4655,
        });
        const led = new THREE.Mesh(this.grenLedGeo, ledMat);
        led.position.y = 0.15;
        group.add(led);

        this.scene.add(group);
        vis = {
          group,
          ledMat,
          targetPos: new THREE.Vector3(g.x, g.y, g.z),
          fuseRatio: g.fuseRatio,
        };
        this.grenadeVisuals.set(g.id, vis);
      } else {
        vis.targetPos.set(g.x, g.y, g.z);
        vis.fuseRatio = g.fuseRatio;
      }
    }

    for (const [id, vis] of this.grenadeVisuals.entries()) {
      if (!seen.has(id)) {
        this.scene.remove(vis.group);
        vis.ledMat.dispose();
        this.grenadeVisuals.delete(id);
      }
    }
  }

  clearGrenades(): void {
    for (const vis of this.grenadeVisuals.values()) {
      this.scene.remove(vis.group);
      vis.ledMat.dispose();
    }
    this.grenadeVisuals.clear();
  }

  syncDroppedWeapons(
    items: DroppedWeaponNetState[],
    loader: AssetLoader,
    assets: LoadedAssets | null
  ): void {
    if (!assets) return;
    const seen = new Set<string>();

    for (const dw of items) {
      seen.add(dw.id);
      let vis = this.droppedVisuals.get(dw.id);
      if (!vis) {
        const group = new THREE.Group();
        group.position.set(dw.x, 0.04, dw.z);

        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x17e6b2,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.75,
        });
        const ring = new THREE.Mesh(this.dropRingGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        group.add(ring);

        const def = WEAPONS[dw.weaponId];
        const model = loader.cloneWeapon(assets, dw.weaponId, def.tpLength * 1.15);
        model.position.set(0, 0.34, 0);
        model.rotation.set(0.15, dw.yaw, 0.35);
        group.add(model);

        this.scene.add(group);
        vis = { group, model, ringMat, ttlSec: dw.ttlSec };
        this.droppedVisuals.set(dw.id, vis);
      } else {
        vis.ttlSec = dw.ttlSec;
      }
    }

    for (const [id, vis] of this.droppedVisuals.entries()) {
      if (!seen.has(id)) {
        this.scene.remove(vis.group);
        vis.ringMat.dispose();
        this.droppedVisuals.delete(id);
      }
    }
  }

  clearDroppedWeapons(): void {
    for (const vis of this.droppedVisuals.values()) {
      this.scene.remove(vis.group);
      vis.ringMat.dispose();
    }
    this.droppedVisuals.clear();
  }

  spawnExplosion(pos: Vec3, radius: number): void {
    const group = new THREE.Group();
    group.position.set(pos.x, Math.max(0.25, pos.y), pos.z);

    const coreMat = new THREE.MeshBasicMaterial({
      color: 0xffa62b,
      transparent: true,
      opacity: 0.95,
    });
    const core = new THREE.Mesh(this.blastCoreGeo, coreMat);
    group.add(core);

    const smokeMat = new THREE.MeshBasicMaterial({
      color: 0x22262e,
      transparent: true,
      opacity: 0.65,
    });
    const smoke = new THREE.Mesh(this.blastCoreGeo, smokeMat);
    smoke.position.y = 0.6;
    group.add(smoke);

    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xff4655,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.9,
    });
    const ring = new THREE.Mesh(this.blastRingGeo, ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = -Math.max(0.25, pos.y) + 0.08;
    group.add(ring);

    const light = new THREE.PointLight(0xff7b29, 10, radius * 2.5);
    light.position.y = 1.2;
    group.add(light);

    this.scene.add(group);
    this.explosions.push({
      group,
      core,
      coreMat,
      ring,
      ringMat,
      smoke,
      smokeMat,
      light,
      life: 0.65,
      maxLife: 0.65,
      maxRadius: radius,
    });
  }

  update(dt: number): void {
    const nowSec = performance.now() * 0.001;

    // Update active grenades (smooth motion + accelerating warning blink)
    for (const vis of this.grenadeVisuals.values()) {
      vis.group.position.lerp(vis.targetPos, Math.min(1, dt * 18));
      vis.group.rotation.x += dt * 7;
      vis.group.rotation.z += dt * 5;
      const blinkFreq = 6 + vis.fuseRatio * 20;
      const blinkOn = Math.sin(nowSec * blinkFreq * Math.PI) > 0;
      vis.ledMat.color.setHex(blinkOn ? 0xff4655 : 0xffffff);
    }

    // Gentle hover & spin on dropped weapons (blink ring in last 3 seconds)
    for (const dw of this.droppedVisuals.values()) {
      dw.model.rotation.y += dt * 1.4;
      dw.model.position.y = 0.34 + Math.sin(nowSec * 3.2) * 0.06;
      if (dw.ttlSec <= 3) {
        dw.ringMat.opacity = 0.25 + Math.abs(Math.sin(nowSec * 9)) * 0.65;
        dw.ringMat.color.setHex(0xf5d061);
      } else {
        dw.ringMat.opacity = 0.72;
        dw.ringMat.color.setHex(0x17e6b2);
      }
    }

    for (let i = this.tracers.length - 1; i >= 0; i--) {
      const t = this.tracers[i];
      t.life -= dt;
      if (t.life <= 0) {
        this.scene.remove(t.line);
        t.line.geometry.dispose();
        t.mat.dispose();
        this.tracers.splice(i, 1);
      } else {
        t.mat.opacity = (t.life / t.maxLife) * 0.9;
      }
    }

    for (let i = this.impacts.length - 1; i >= 0; i--) {
      const imp = this.impacts[i];
      imp.life -= dt;
      if (imp.life <= 0) {
        this.scene.remove(imp.mesh);
        imp.mat.dispose();
        this.impacts.splice(i, 1);
      } else {
        const k = imp.life / imp.maxLife;
        imp.mat.opacity = k;
        imp.mesh.scale.setScalar(0.5 + (1 - k) * 1.4);
      }
    }

    for (let i = this.explosions.length - 1; i >= 0; i--) {
      const ex = this.explosions[i];
      ex.life -= dt;
      if (ex.life <= 0) {
        this.scene.remove(ex.group);
        ex.coreMat.dispose();
        ex.ringMat.dispose();
        ex.smokeMat.dispose();
        this.explosions.splice(i, 1);
      } else {
        const progress = 1 - ex.life / ex.maxLife;
        const fade = ex.life / ex.maxLife;
        ex.core.scale.setScalar(0.8 + progress * (ex.maxRadius * 0.55));
        ex.coreMat.opacity = Math.max(0, fade * 1.1);
        ex.smoke.scale.setScalar(1.0 + progress * (ex.maxRadius * 0.72));
        ex.smoke.position.y = 0.6 + progress * 2.4;
        ex.smokeMat.opacity = fade * 0.55;
        ex.ring.scale.setScalar(0.5 + progress * ex.maxRadius);
        ex.ringMat.opacity = fade * 0.85;
        ex.light.intensity = fade * 12;
      }
    }
  }
}
