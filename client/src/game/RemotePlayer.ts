import * as THREE from 'three';
import type { AnimState, PlayerNetState, TeamId, WeaponId } from '@shared/types';
import { WEAPONS } from '@shared/weapons';
import type { AssetLoader, LoadedAssets } from './AssetLoader';

const CHARACTER_SCALE = 0.84;

type WeaponPoseCategory = 'rifle' | 'smg' | 'shotgun' | 'sniper' | 'heavy' | 'pistol' | 'knife';

export class RemotePlayer {
  readonly id: string;
  team: TeamId;
  nickname: string;
  root: THREE.Group;

  private model: THREE.Group;
  private mixer: THREE.AnimationMixer;
  private actions = new Map<string, THREE.AnimationAction>();
  private currentClip = '';

  private handR: THREE.Object3D | null = null;
  private handL: THREE.Object3D | null = null;
  private headBone: THREE.Object3D | null = null;
  private chestBone: THREE.Object3D | null = null;
  private tacticalGearNodes: THREE.Object3D[] = [];
  private gearTeamMats: { vest: THREE.MeshStandardMaterial; visor: THREE.MeshStandardMaterial } | null = null;

  private weaponHolder = new THREE.Group();
  private currentWeaponId: WeaponId | null = null;

  private loader: AssetLoader;
  private assets: LoadedAssets;

  private targetPos = new THREE.Vector3();
  private prevPos = new THREE.Vector3();
  private smoothedVel = new THREE.Vector3();
  private targetYaw = 0;
  private targetPitch = 0;
  private hp = 100;
  private maxHp = 100;
  private alive = true;
  private crouching = false;
  private netAnimState: AnimState = 'idle';

  // Smooth procedural locomotion & combat blending overlays
  private animT = 0;
  private sprintBlend = 0;
  private crouchBlend = 0;
  private jumpBlend = 0;
  private reloadBlend = 0;
  private reloadPhase = 0;
  private recoilKick = 0;
  private knifeSlashT = 0;
  private wasShooting = false;
  private prevYVel = 0;
  private landDip = 0;

  // Reusable scratch vectors for per-frame weapon pose alignment
  private tmpRWorld = new THREE.Vector3();
  private tmpLWorld = new THREE.Vector3();
  private tmpRLocal = new THREE.Vector3();
  private tmpLLocal = new THREE.Vector3();
  private tmpAimLocal = new THREE.Vector3();
  private tmpAimWorld = new THREE.Vector3();

  private labelCanvas: HTMLCanvasElement;
  private labelTex: THREE.CanvasTexture;
  private labelSprite: THREE.Sprite;
  private lastLabelKey = '';

  constructor(
    state: PlayerNetState,
    loader: AssetLoader,
    assets: LoadedAssets
  ) {
    this.id = state.id;
    this.team = state.team;
    this.nickname = state.nickname;
    this.loader = loader;
    this.assets = assets;

    this.root = new THREE.Group();
    this.root.position.set(state.x, state.y, state.z);
    this.targetPos.set(state.x, state.y, state.z);
    this.prevPos.set(state.x, state.y, state.z);
    this.targetYaw = state.yaw;
    this.targetPitch = state.pitch;

    // Clone rigged KayKit Mannequin_Medium
    this.model = loader.cloneCharacter(assets);
    this.model.scale.setScalar(CHARACTER_SCALE);
    this.applyTeamMaterial(state.team);
    this.root.add(this.model);

    // Find bones (GLTFLoader strips '.' -> 'handr' / 'handl')
    this.handR = this.findBone(this.model, ['handr', 'hand.r', 'hand_r', 'wristr', 'wrist.r'], 'r');
    this.handL = this.findBone(this.model, ['handl', 'hand.l', 'hand_l', 'wristl', 'wrist.l'], 'l');
    this.headBone = this.findNamedBone(this.model, ['head', 'head_end', 'neck']);
    this.chestBone = this.findNamedBone(this.model, ['chest', 'spine2', 'spine.002', 'spine1', 'spine']);

    // Add tactical helmet/visor & vest accents for crisp team silhouette readability
    this.attachTacticalAccents(state.team);

    // Keep weaponHolder on root so we align it cleanly between handR & handL every frame
    this.root.add(this.weaponHolder);

    // Setup AnimationMixer with clips
    this.mixer = new THREE.AnimationMixer(this.model);
    for (const [name, clip] of Object.entries(assets.animations)) {
      this.actions.set(name, this.mixer.clipAction(clip));
    }

    // Overhead name & health bar sprite
    this.labelCanvas = document.createElement('canvas');
    this.labelCanvas.width = 256;
    this.labelCanvas.height = 68;
    this.labelTex = new THREE.CanvasTexture(this.labelCanvas);
    this.labelTex.colorSpace = THREE.SRGBColorSpace;
    this.labelSprite = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: this.labelTex,
        transparent: true,
        depthTest: false,
      })
    );
    this.labelSprite.position.set(0, 2.25, 0);
    this.labelSprite.scale.set(1.7, 0.45, 1);
    this.labelSprite.visible = false;
    this.root.add(this.labelSprite);

    this.equipWeapon(state.weaponId);
    this.playClip('Ranged_2H_Aiming');
  }

  private findBone(
    root: THREE.Object3D,
    candidates: string[],
    side: 'r' | 'l'
  ): THREE.Object3D | null {
    for (const name of candidates) {
      const found = root.getObjectByName(name);
      if (found) return found;
    }
    const re = new RegExp(`^(hand|wrist)[\\._]?${side}$`, 'i');
    let fallback: THREE.Object3D | null = null;
    root.traverse((obj) => {
      if (!fallback && re.test(obj.name)) {
        fallback = obj;
      }
    });
    return fallback;
  }

  private findNamedBone(root: THREE.Object3D, candidates: string[]): THREE.Object3D | null {
    for (const name of candidates) {
      const found = root.getObjectByName(name);
      if (found) return found;
    }
    const lowers = candidates.map((c) => c.toLowerCase());
    let fallback: THREE.Object3D | null = null;
    root.traverse((obj) => {
      if (!fallback) {
        const ln = obj.name.toLowerCase();
        if (lowers.some((c) => ln === c || ln.includes(c))) {
          fallback = obj;
        }
      }
    });
    return fallback;
  }

  private attachTacticalAccents(team: TeamId): void {
    const accentHex = team === 'alpha' ? 0x17e6b2 : 0xff4655;
    const vestHex = team === 'alpha' ? 0x1e2c2b : 0x2a1d24;

    const vestMat = new THREE.MeshStandardMaterial({
      color: vestHex,
      roughness: 0.58,
      metalness: 0.35,
    });
    const visorMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: new THREE.Color(accentHex),
      emissiveIntensity: 0.9,
      roughness: 0.2,
      metalness: 0.7,
    });
    this.gearTeamMats = { vest: vestMat, visor: visorMat };

    // Tactical helmet dome + glowing visor band
    const helmGroup = new THREE.Group();
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(0.24, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      vestMat
    );
    dome.position.set(0, 0.14, -0.01);
    dome.castShadow = true;
    helmGroup.add(dome);

    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.085, 0.14), visorMat);
    visor.position.set(0, 0.12, 0.17);
    helmGroup.add(visor);

    if (this.headBone) {
      helmGroup.position.set(0, 0.06, 0);
      this.headBone.add(helmGroup);
    } else {
      helmGroup.position.set(0, 1.82, 0);
      this.model.add(helmGroup);
    }
    this.tacticalGearNodes.push(helmGroup);

    // Armored chest vest plate + team accent stripe
    const vestGroup = new THREE.Group();
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.44, 0.32), vestMat);
    plate.castShadow = true;
    vestGroup.add(plate);

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.055, 0.335), visorMat);
    stripe.position.set(0, 0.11, 0);
    vestGroup.add(stripe);

    if (this.chestBone) {
      vestGroup.position.set(0, 0.12, 0);
      this.chestBone.add(vestGroup);
    } else {
      vestGroup.position.set(0, 1.25, 0);
      this.model.add(vestGroup);
    }
    this.tacticalGearNodes.push(vestGroup);
  }

  private applyTeamMaterial(team: TeamId): void {
    const tint = team === 'alpha' ? new THREE.Color(0x2ce8b5) : new THREE.Color(0xff5263);
    const emissive = team === 'alpha' ? new THREE.Color(0x093d32) : new THREE.Color(0x5c111b);

    this.model.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        if (this.tacticalGearNodes.some((g) => g === obj || g.children.includes(obj))) {
          return;
        }
        const mesh = obj as THREE.Mesh;
        const mat = new THREE.MeshStandardMaterial({
          map: this.assets.characterTexture,
          color: tint,
          emissive,
          emissiveIntensity: 0.32,
          roughness: 0.55,
          metalness: 0.12,
        });
        mesh.material = mat;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });

    if (this.gearTeamMats) {
      const accentHex = team === 'alpha' ? 0x17e6b2 : 0xff4655;
      const vestHex = team === 'alpha' ? 0x1e2c2b : 0x2a1d24;
      this.gearTeamMats.vest.color.setHex(vestHex);
      this.gearTeamMats.visor.color.setHex(accentHex);
      this.gearTeamMats.visor.emissive.setHex(accentHex);
    }
  }

  private getWeaponCategory(weaponId: WeaponId | null): WeaponPoseCategory {
    switch (weaponId) {
      case 'knife':
        return 'knife';
      case 'gun_a':
      case 'gun_b':
        return 'pistol';
      case 'uzi_c':
        return 'smg';
      case 'shotgun_i':
        return 'shotgun';
      case 'rifle_a':
        return 'sniper';
      case 'heavy_f':
        return 'heavy';
      default:
        return 'rifle';
    }
  }

  private equipWeapon(weaponId: WeaponId): void {
    if (this.currentWeaponId === weaponId) return;
    this.currentWeaponId = weaponId;
    this.weaponHolder.clear();
    const def = WEAPONS[weaponId];
    const wModel = this.loader.cloneWeapon(
      this.assets,
      weaponId,
      def.tpLength * 1.15
    );
    // Flip so barrel (+Z) points along Object3D.lookAt() direction while top stays +Y
    wModel.rotation.y = Math.PI;
    // Offset slightly forward so grip sits right inside handR palm
    wModel.position.set(0, 0.03, def.slot === 'secondary' || weaponId === 'knife' ? 0.1 : 0.08);
    this.weaponHolder.add(wModel);
  }

  private mapAnimStateToClip(anim: AnimState, weaponId: WeaponId): string {
    const cat = this.getWeaponCategory(weaponId);
    const isOneHand = cat === 'pistol' || cat === 'knife';
    switch (anim) {
      case 'death':
        return 'Death_A';
      case 'shoot':
        return isOneHand ? 'Ranged_1H_Shoot' : 'Ranged_2H_Shoot';
      case 'reload':
        return isOneHand ? 'Ranged_1H_Reload' : 'Ranged_2H_Reload';
      case 'jump':
        return 'Jump_Idle';
      case 'crouch':
      case 'plant':
      case 'defuse':
        return 'Crouching';
      case 'strafe_left':
        return 'Running_Strafe_Left';
      case 'strafe_right':
        return 'Running_Strafe_Right';
      case 'walk_back':
        return 'Walking_Backwards';
      case 'run':
        return isOneHand ? 'Running_A' : 'Running_HoldingRifle';
      case 'idle':
      default:
        return isOneHand ? 'Ranged_1H_Aiming' : 'Ranged_2H_Aiming';
    }
  }

  private playClip(name: string): void {
    const fallback = this.actions.has(name) ? name : 'Idle_A';
    if (this.currentClip === fallback) return;
    const next = this.actions.get(fallback);
    if (!next) return;

    const prev = this.actions.get(this.currentClip);
    next.reset();
    if (fallback === 'Death_A') {
      next.setLoop(THREE.LoopOnce, 1);
      next.clampWhenFinished = true;
    } else {
      next.setLoop(THREE.LoopRepeat, Infinity);
    }
    next.play();
    if (prev && prev !== next) {
      prev.crossFadeTo(next, 0.14, false);
    }
    this.currentClip = fallback;
  }

  applySnapshot(state: PlayerNetState, viewerTeam: TeamId): void {
    if (this.team !== state.team) {
      this.team = state.team;
      this.applyTeamMaterial(state.team);
    }
    this.nickname = state.nickname;
    this.hp = state.hp;
    this.maxHp = state.maxHp;
    const justRespawned = state.alive && !this.alive;
    this.alive = state.alive;
    this.crouching = state.crouching;
    this.netAnimState = state.alive ? state.animState : 'death';

    if (justRespawned) {
      this.landDip = 0;
      this.recoilKick = 0;
      this.reloadBlend = 0;
      this.sprintBlend = 0;
      this.jumpBlend = 0;
    }

    // Snap immediately on large teleport (respawn)
    const dx = state.x - this.root.position.x;
    const dz = state.z - this.root.position.z;
    if (dx * dx + dz * dz > 36) {
      this.root.position.set(state.x, state.y, state.z);
      this.prevPos.set(state.x, state.y, state.z);
      this.smoothedVel.set(0, 0, 0);
    }
    this.targetPos.set(state.x, state.y, state.z);
    this.targetYaw = state.yaw;
    this.targetPitch = state.pitch;

    this.equipWeapon(state.weaponId);
    const clip = this.mapAnimStateToClip(this.netAnimState, state.weaponId);
    this.playClip(clip);

    const isFriendly = state.team === viewerTeam;
    this.labelSprite.visible = state.alive && isFriendly;
    if (isFriendly) {
      this.redrawLabel(true);
    }
  }

  private redrawLabel(isFriendly: boolean): void {
    const key = `${this.nickname}|${this.hp}|${this.team}|${isFriendly}`;
    if (key === this.lastLabelKey) return;
    this.lastLabelKey = key;

    const ctx = this.labelCanvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 68);

    ctx.fillStyle = 'rgba(15, 25, 35, 0.84)';
    ctx.fillRect(14, 6, 228, 54);

    ctx.strokeStyle = this.team === 'alpha' ? '#17e6b2' : '#ff4655';
    ctx.lineWidth = 3;
    ctx.strokeRect(14, 6, 228, 54);

    ctx.fillStyle = isFriendly ? '#ece8e1' : '#ffd1d6';
    ctx.font = 'bold 22px Rajdhani, Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.nickname.slice(0, 16), 128, 32);

    const ratio = Math.max(0, Math.min(1, this.hp / Math.max(1, this.maxHp)));
    ctx.fillStyle = 'rgba(236,232,225,0.16)';
    ctx.fillRect(32, 44, 192, 8);
    ctx.fillStyle = this.team === 'alpha' ? '#17e6b2' : '#ff4655';
    ctx.fillRect(32, 44, Math.round(192 * ratio), 8);

    this.labelTex.needsUpdate = true;
  }

  private updateWeaponAlignment(): void {
    if (!this.currentWeaponId) return;

    if (!this.alive) {
      this.weaponHolder.visible = false;
      return;
    }
    this.weaponHolder.visible = true;

    this.root.updateMatrixWorld(true);
    const cat = this.getWeaponCategory(this.currentWeaponId);
    const pitch = Math.max(-0.85, Math.min(0.85, this.targetPitch));

    if (!this.handR) {
      this.weaponHolder.position.set(-0.28, 1.05 - this.crouchBlend * 0.25, 0.35);
      this.weaponHolder.rotation.set(-pitch, 0, 0);
      return;
    }

    // Convert live animated bone world positions into root-local coordinates
    this.handR.getWorldPosition(this.tmpRWorld);
    this.tmpRLocal.copy(this.tmpRWorld);
    this.root.worldToLocal(this.tmpRLocal);

    const recoilBack = this.recoilKick * (cat === 'shotgun' || cat === 'sniper' ? 0.08 : 0.045);
    const relBump =
      this.reloadBlend > 0.05
        ? Math.sin(Math.max(0, Math.min(1, (this.reloadPhase % (Math.PI * 2)) / (Math.PI * 2))) * Math.PI) * 0.03
        : 0;

    if (cat === 'knife') {
      const slash = Math.sin(this.knifeSlashT * Math.PI);
      this.weaponHolder.position.copy(this.tmpRLocal);
      this.weaponHolder.position.x += slash * 0.18;
      this.weaponHolder.position.y += 0.02 + slash * 0.08;
      this.weaponHolder.position.z += 0.05 + slash * 0.16;
      this.tmpAimLocal
        .copy(this.weaponHolder.position)
        .add(new THREE.Vector3(slash * 0.9 - 0.15, Math.sin(pitch) + slash * 0.3, Math.cos(pitch) * 1.4));
      this.tmpAimWorld.copy(this.tmpAimLocal);
      this.root.localToWorld(this.tmpAimWorld);
      this.weaponHolder.up.set(0, 1, 0);
      this.weaponHolder.lookAt(this.tmpAimWorld);
      return;
    }

    if (cat !== 'pistol' && this.handL) {
      this.handL.getWorldPosition(this.tmpLWorld);
      this.tmpLLocal.copy(this.tmpLWorld);
      this.root.worldToLocal(this.tmpLLocal);

      const isChestSprint = this.currentClip === 'Running_HoldingRifle' && this.sprintBlend > 0.35;
      if (isChestSprint) {
        // Two-handed tactical rifle carry across chest during sprint
        this.weaponHolder.position.lerpVectors(this.tmpRLocal, this.tmpLLocal, 0.38);
        this.weaponHolder.position.y += cat === 'heavy' ? -0.02 : 0.03;
        this.tmpAimWorld.copy(this.tmpLWorld);
        this.weaponHolder.up.set(0, 1, 0);
        this.weaponHolder.lookAt(this.tmpAimWorld);
      } else {
        // Category-tuned two-hand grip anchor between trigger hand & support hand
        const handLerp = cat === 'smg' ? 0.30 : cat === 'sniper' ? 0.48 : cat === 'heavy' ? 0.44 : 0.40;
        const yLift = cat === 'heavy' ? -0.01 : cat === 'sniper' ? 0.07 : cat === 'shotgun' ? 0.055 : 0.048;
        const forwardDist = Math.max(0.28, this.tmpLLocal.z - this.tmpRLocal.z);
        this.weaponHolder.position.set(
          THREE.MathUtils.lerp(this.tmpRLocal.x, this.tmpLLocal.x, handLerp),
          THREE.MathUtils.lerp(this.tmpRLocal.y, this.tmpLLocal.y, 0.5) + yLift + relBump,
          THREE.MathUtils.lerp(this.tmpRLocal.z, this.tmpLLocal.z, handLerp) - recoilBack
        );
        const relYaw = this.reloadBlend * 0.42;
        const relPitch = this.reloadBlend * 0.25 + this.recoilKick * (cat === 'shotgun' || cat === 'sniper' ? 0.14 : 0.06);
        this.tmpAimLocal
          .copy(this.weaponHolder.position)
          .add(
            new THREE.Vector3(
              Math.sin(relYaw) * (forwardDist + 1.8),
              Math.sin(pitch + relPitch) * (forwardDist + 2.0),
              Math.cos(pitch + relPitch) * Math.cos(relYaw) * (forwardDist + 2.0)
            )
          );
        this.tmpAimWorld.copy(this.tmpAimLocal);
        this.root.localToWorld(this.tmpAimWorld);
        this.weaponHolder.up.set(0, 1, 0);
        this.weaponHolder.lookAt(this.tmpAimWorld);
      }
    } else {
      // Tactical pistol hold in right hand with crisp recoil flip & reload tilt
      this.weaponHolder.position.copy(this.tmpRLocal);
      this.weaponHolder.position.y += 0.035 + relBump;
      this.weaponHolder.position.z -= recoilBack;
      const kickPitch = this.recoilKick * (this.currentWeaponId === 'gun_b' ? 0.24 : 0.11);
      const relYaw = this.reloadBlend * 0.36;
      this.tmpAimLocal
        .copy(this.weaponHolder.position)
        .add(
          new THREE.Vector3(
            Math.sin(relYaw) * 2.2,
            Math.sin(pitch + kickPitch + this.reloadBlend * 0.22) * 2.5,
            Math.cos(pitch + kickPitch) * 2.5
          )
        );
      this.tmpAimWorld.copy(this.tmpAimLocal);
      this.root.localToWorld(this.tmpAimWorld);
      this.weaponHolder.up.set(0, 1, 0);
      this.weaponHolder.lookAt(this.tmpAimWorld);
    }
  }

  update(dt: number): void {
    this.animT += dt;

    // Smooth interpolation toward server position & yaw
    const lerpAlpha = Math.min(1, dt * 15);
    this.root.position.lerp(this.targetPos, lerpAlpha);

    // Velocity tracking for walk vs sprint & landing detection
    const invDt = 1 / Math.max(0.001, dt);
    const instVx = (this.root.position.x - this.prevPos.x) * invDt;
    const instVy = (this.root.position.y - this.prevPos.y) * invDt;
    const instVz = (this.root.position.z - this.prevPos.z) * invDt;
    this.prevPos.copy(this.root.position);
    const vAlpha = Math.min(1, dt * 12);
    this.smoothedVel.x += (instVx - this.smoothedVel.x) * vAlpha;
    this.smoothedVel.y += (instVy - this.smoothedVel.y) * vAlpha;
    this.smoothedVel.z += (instVz - this.smoothedVel.z) * vAlpha;

    // Detect landing to trigger natural knee compression dip
    if (this.prevYVel < -2.2 && this.smoothedVel.y > -0.6 && this.alive) {
      this.landDip = Math.max(0.05, Math.min(0.20, -this.prevYVel * 0.045));
    }
    this.prevYVel = this.smoothedVel.y;
    this.landDip += (0 - this.landDip) * Math.min(1, dt * 10);

    // KayKit Mannequin faces +Z locally; Three.js FPS yaw=0 faces -Z -> +PI offset
    const desiredRotY = this.targetYaw + Math.PI;
    let diff = desiredRotY - this.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.root.rotation.y += diff * Math.min(1, dt * 16);

    const hspeed = Math.hypot(this.smoothedVel.x, this.smoothedVel.z);
    const isShooting = this.alive && this.netAnimState === 'shoot';
    if (isShooting && !this.wasShooting) {
      this.recoilKick = 1.0;
      if (this.currentWeaponId === 'knife') {
        this.knifeSlashT = 1.0;
      }
    } else if (isShooting) {
      this.recoilKick = Math.max(this.recoilKick, 0.4 + 0.3 * Math.sin(this.animT * 34));
    }
    this.wasShooting = isShooting;
    this.recoilKick = Math.max(0, this.recoilKick - dt * 7.2);
    this.knifeSlashT = Math.max(0, this.knifeSlashT - dt * 4.2);

    const isReloading = this.alive && this.netAnimState === 'reload';
    this.reloadBlend += ((isReloading ? 1 : 0) - this.reloadBlend) * Math.min(1, dt * 10);
    if (isReloading) {
      this.reloadPhase += dt * 3.8;
    } else {
      this.reloadPhase = 0;
    }

    const wantCrouch =
      this.alive &&
      (this.crouching ||
        this.netAnimState === 'crouch' ||
        this.netAnimState === 'plant' ||
        this.netAnimState === 'defuse');
    this.crouchBlend += ((wantCrouch ? 1 : 0) - this.crouchBlend) * Math.min(1, dt * 12);

    const wantJump = this.alive && this.netAnimState === 'jump';
    this.jumpBlend += ((wantJump ? 1 : 0) - this.jumpBlend) * Math.min(1, dt * 11);

    const sprintTarget =
      this.alive && !wantCrouch && !wantJump && !isShooting && !isReloading && hspeed > 5.5
        ? Math.min(1, (hspeed - 5.2) / 2.2)
        : 0;
    this.sprintBlend += (sprintTarget - this.sprintBlend) * Math.min(1, dt * 9);

    // Smooth visual crouch compression, jump lift & landing compression dip
    const targetScaleY =
      CHARACTER_SCALE * (1 - this.crouchBlend * 0.24 - this.landDip * 0.55 + this.jumpBlend * 0.04);
    this.model.scale.y += (targetScaleY - this.model.scale.y) * Math.min(1, dt * 14);
    this.model.position.y = -this.landDip * 0.35;

    // Subtle forward sprint lean & shoot recoil kickback on upper body silhouette
    const targetLeanX = this.alive
      ? this.sprintBlend * 0.13 + this.crouchBlend * 0.06 - this.recoilKick * 0.055
      : 0;
    this.model.rotation.x += (targetLeanX - this.model.rotation.x) * Math.min(1, dt * 12);

    // Scale locomotion playback cadence cleanly with actual movement speed
    const activeAction = this.actions.get(this.currentClip);
    if (activeAction && this.alive) {
      if (
        this.currentClip === 'Running_HoldingRifle' ||
        this.currentClip === 'Running_A' ||
        this.currentClip === 'Running_Strafe_Left' ||
        this.currentClip === 'Running_Strafe_Right' ||
        this.currentClip === 'Walking_Backwards'
      ) {
        activeAction.timeScale = Math.max(0.7, Math.min(1.42, hspeed / 5.4));
      } else {
        activeAction.timeScale = 1.0;
      }
    }

    this.mixer.update(dt);
    this.updateWeaponAlignment();
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.labelTex.dispose();
    if (this.gearTeamMats) {
      this.gearTeamMats.vest.dispose();
      this.gearTeamMats.visor.dispose();
      this.gearTeamMats = null;
    }
    for (const node of this.tacticalGearNodes) {
      node.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          (obj as THREE.Mesh).geometry.dispose();
        }
      });
    }
    this.tacticalGearNodes = [];
  }
}
