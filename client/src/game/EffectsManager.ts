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

interface ActiveImpactBurst {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  isStreak: boolean;
}

interface ActiveDustPuff {
  mesh: THREE.Mesh;
  mat: THREE.MeshBasicMaterial;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  initScale: number;
  endScale: number;
  baseOpacity: number;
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
  private bursts: ActiveImpactBurst[] = [];
  private dustPuffs: ActiveDustPuff[] = [];
  private explosions: ActiveExplosion[] = [];
  private grenadeVisuals = new Map<string, ActiveGrenadeVisual>();
  private droppedVisuals = new Map<string, ActiveDroppedWeaponVisual>();

  private impactGeo = new THREE.SphereGeometry(0.11, 8, 8);
  private sparkStreakGeo = new THREE.BoxGeometry(0.018, 0.018, 0.14);
  private bloodDropGeo = new THREE.BoxGeometry(0.036, 0.036, 0.036);
  private dustPuffGeo = new THREE.SphereGeometry(0.095, 7, 6);
  private grenBodyGeo = new THREE.CylinderGeometry(0.11, 0.12, 0.28, 10);
  private grenLedGeo = new THREE.SphereGeometry(0.065, 8, 8);
  private blastCoreGeo = new THREE.SphereGeometry(1, 16, 12);
  private blastRingGeo = new THREE.RingGeometry(0.65, 1.0, 32);
  private dropRingGeo = new THREE.RingGeometry(0.55, 0.72, 28);

  constructor(scene: THREE.Scene) {
    this.scene = scene;
  }

  spawnTracer(from: Vec3, to: Vec3, _colorHex: number, hitPlayer = false): void {
    const end = new THREE.Vector3(to.x, to.y, to.z);
    // Outward bounce normal pointing back toward shooter
    const normal = new THREE.Vector3(from.x - to.x, from.y - to.y, from.z - to.z);
    if (normal.lengthSq() > 1e-4) {
      normal.normalize();
    } else {
      normal.set(0, 1, 0);
    }

    // Impact core flash only (no blue/colored bullet tracer streaks!)
    const impMat = new THREE.MeshBasicMaterial({
      color: hitPlayer ? 0xff4655 : 0xffe07d,
      transparent: true,
      opacity: 0.95,
    });
    const mesh = new THREE.Mesh(this.impactGeo, impMat);
    mesh.position.copy(end);
    this.scene.add(mesh);
    this.impacts.push({ mesh, mat: impMat, life: 0.18, maxLife: 0.18 });

    if (hitPlayer) {
      // Crisp blood droplets + subtle bright armor impact sparks + crimson mist puff
      for (let i = 0; i < 6; i++) {
        while (this.bursts.length >= 48) {
          const old = this.bursts.shift()!;
          this.scene.remove(old.mesh);
          old.mat.dispose();
        }
        const isArmorSpark = i >= 4;
        const bMat = new THREE.MeshBasicMaterial({
          color: isArmorSpark ? 0xffe9b0 : 0xc4121b,
          transparent: true,
          opacity: 0.95,
        });
        const bMesh = new THREE.Mesh(
          isArmorSpark ? this.sparkStreakGeo : this.bloodDropGeo,
          bMat
        );
        bMesh.position.copy(end).addScaledVector(normal, 0.04);
        const s = isArmorSpark ? 0.7 + Math.random() * 0.45 : 0.8 + Math.random() * 0.65;
        bMesh.scale.setScalar(s);
        const vel = normal
          .clone()
          .multiplyScalar(2.0 + Math.random() * 2.6)
          .add(
            new THREE.Vector3(
              (Math.random() - 0.5) * 4.2,
              0.4 + Math.random() * 2.0,
              (Math.random() - 0.5) * 4.2
            )
          );
        if (isArmorSpark && vel.lengthSq() > 0.01) {
          bMesh.lookAt(bMesh.position.clone().add(vel));
        }
        this.scene.add(bMesh);
        const maxLife = isArmorSpark ? 0.22 : 0.34;
        this.bursts.push({ mesh: bMesh, mat: bMat, vel, life: maxLife, maxLife, isStreak: isArmorSpark });
      }
      for (let p = 0; p < 2; p++) {
        while (this.dustPuffs.length >= 36) {
          const old = this.dustPuffs.shift()!;
          this.scene.remove(old.mesh);
          old.mat.dispose();
        }
        const pMat = new THREE.MeshBasicMaterial({
          color: 0xa1141c,
          transparent: true,
          opacity: 0.55,
          depthWrite: false,
        });
        const pMesh = new THREE.Mesh(this.dustPuffGeo, pMat);
        pMesh.position
          .copy(end)
          .addScaledVector(normal, 0.05)
          .add(new THREE.Vector3((Math.random() - 0.5) * 0.12, (Math.random() - 0.3) * 0.12, (Math.random() - 0.5) * 0.12));
        const initScale = 0.6 + Math.random() * 0.35;
        pMesh.scale.setScalar(initScale);
        const vel = normal
          .clone()
          .multiplyScalar(0.6 + Math.random() * 0.9)
          .add(new THREE.Vector3((Math.random() - 0.5) * 0.7, 0.2 + Math.random() * 0.6, (Math.random() - 0.5) * 0.7));
        this.scene.add(pMesh);
        this.dustPuffs.push({
          mesh: pMesh,
          mat: pMat,
          vel,
          life: 0.28,
          maxLife: 0.28,
          initScale,
          endScale: initScale * 2.3,
          baseOpacity: 0.55,
        });
      }
      return;
    }

    // Wall / ground hit: bright warm metallic spark burst + sandstone/stone dust puff
    for (let i = 0; i < 5; i++) {
      while (this.bursts.length >= 48) {
        const old = this.bursts.shift()!;
        this.scene.remove(old.mesh);
        old.mat.dispose();
      }
      const sMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0xffe484 : 0xffb347,
        transparent: true,
        opacity: 0.98,
      });
      const sMesh = new THREE.Mesh(this.sparkStreakGeo, sMat);
      sMesh.position.copy(end).addScaledVector(normal, 0.035);
      const s = 0.65 + Math.random() * 0.6;
      sMesh.scale.set(s, s, s * (0.9 + Math.random() * 0.6));
      const vel = normal
        .clone()
        .multiplyScalar(2.6 + Math.random() * 3.0)
        .add(
          new THREE.Vector3(
            (Math.random() - 0.5) * 4.8,
            0.5 + Math.random() * 2.4,
            (Math.random() - 0.5) * 4.8
          )
        );
      if (vel.lengthSq() > 0.01) {
        sMesh.lookAt(sMesh.position.clone().add(vel));
      }
      this.scene.add(sMesh);
      this.bursts.push({ mesh: sMesh, mat: sMat, vel, life: 0.24, maxLife: 0.24, isStreak: true });
    }

    for (let d = 0; d < 3; d++) {
      while (this.dustPuffs.length >= 36) {
        const old = this.dustPuffs.shift()!;
        this.scene.remove(old.mesh);
        old.mat.dispose();
      }
      const dMat = new THREE.MeshBasicMaterial({
        color: d % 2 === 0 ? 0xc6baa8 : 0xb3a592,
        transparent: true,
        opacity: 0.54,
        depthWrite: false,
      });
      const dMesh = new THREE.Mesh(this.dustPuffGeo, dMat);
      dMesh.position
        .copy(end)
        .addScaledVector(normal, 0.06)
        .add(new THREE.Vector3((Math.random() - 0.5) * 0.14, (Math.random() - 0.3) * 0.12, (Math.random() - 0.5) * 0.14));
      const initScale = 0.65 + Math.random() * 0.45;
      dMesh.scale.setScalar(initScale);
      const vel = normal
        .clone()
        .multiplyScalar(0.7 + Math.random() * 1.1)
        .add(new THREE.Vector3((Math.random() - 0.5) * 0.9, 0.35 + Math.random() * 0.7, (Math.random() - 0.5) * 0.9));
      this.scene.add(dMesh);
      this.dustPuffs.push({
        mesh: dMesh,
        mat: dMat,
        vel,
        life: 0.38,
        maxLife: 0.38,
        initScale,
        endScale: initScale * 2.6,
        baseOpacity: 0.54,
      });
    }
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
        const floorY = Number.isFinite(dw.y) ? dw.y : 0;
        const group = new THREE.Group();
        group.position.set(dw.x, floorY, dw.z);

        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x17e6b2,
          side: THREE.DoubleSide,
          transparent: true,
          opacity: 0.78,
        });
        const ring = new THREE.Mesh(this.dropRingGeo, ringMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.y = 0.04;
        group.add(ring);

        const def = WEAPONS[dw.weaponId];
        const model = loader.cloneWeapon(assets, dw.weaponId, def.tpLength * 1.15);
        model.position.set(0, 0.28, 0);
        model.rotation.set(0.18, dw.yaw, 0.32);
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
      dw.model.rotation.y += dt * 1.15;
      dw.model.position.y = 0.28 + Math.sin(nowSec * 2.8) * 0.045;
      if (dw.ttlSec <= 3) {
        dw.ringMat.opacity = 0.25 + Math.abs(Math.sin(nowSec * 9)) * 0.65;
        dw.ringMat.color.setHex(0xf5d061);
      } else {
        dw.ringMat.opacity = 0.76;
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

    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.life -= dt;
      if (b.life <= 0) {
        this.scene.remove(b.mesh);
        b.mat.dispose();
        this.bursts.splice(i, 1);
      } else {
        b.vel.y -= 14.0 * dt;
        b.mesh.position.addScaledVector(b.vel, dt);
        if (b.isStreak && b.vel.lengthSq() > 0.04) {
          b.mesh.lookAt(b.mesh.position.clone().add(b.vel));
        }
        b.mat.opacity = Math.max(0, b.life / b.maxLife);
      }
    }

    for (let i = this.dustPuffs.length - 1; i >= 0; i--) {
      const dp = this.dustPuffs[i];
      dp.life -= dt;
      if (dp.life <= 0) {
        this.scene.remove(dp.mesh);
        dp.mat.dispose();
        this.dustPuffs.splice(i, 1);
      } else {
        const k = dp.life / dp.maxLife;
        const prog = 1 - k;
        dp.vel.multiplyScalar(Math.max(0, 1 - dt * 3.8));
        dp.vel.y += dt * 0.55;
        dp.mesh.position.addScaledVector(dp.vel, dt);
        dp.mesh.scale.setScalar(THREE.MathUtils.lerp(dp.initScale, dp.endScale, prog));
        dp.mat.opacity = Math.max(0, k * dp.baseOpacity);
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
