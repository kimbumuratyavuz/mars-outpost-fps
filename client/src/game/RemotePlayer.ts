import * as THREE from 'three';
import type { AnimState, PlayerNetState, TeamId, WeaponId } from '@shared/types';
import { WEAPONS } from '@shared/weapons';
import type { AssetLoader, LoadedAssets } from './AssetLoader';

const CHARACTER_SCALE = 0.84;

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
  private weaponHolder = new THREE.Group();
  private currentWeaponId: WeaponId | null = null;

  private loader: AssetLoader;
  private assets: LoadedAssets;

  private targetPos = new THREE.Vector3();
  private targetYaw = 0;
  private targetPitch = 0;
  private hp = 100;
  private maxHp = 100;
  private alive = true;
  private crouching = false;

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
    this.targetYaw = state.yaw;
    this.targetPitch = state.pitch;

    // Clone rigged KayKit Mannequin_Medium
    this.model = loader.cloneCharacter(assets);
    this.model.scale.setScalar(CHARACTER_SCALE);
    this.applyTeamMaterial(state.team);
    this.root.add(this.model);

    // Find left & right hand bones (GLTFLoader strips '.' -> 'handr' / 'handl')
    this.handR = this.findBone(this.model, ['handr', 'hand.r', 'hand_r', 'wristr', 'wrist.r'], 'r');
    this.handL = this.findBone(this.model, ['handl', 'hand.l', 'hand_l', 'wristl', 'wrist.l'], 'l');

    // Keep weaponHolder on root so we align it cleanly between handR & handL every frame
    this.root.add(this.weaponHolder);

    // Setup AnimationMixer with clips from Desktop/11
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

  private applyTeamMaterial(team: TeamId): void {
    const tint = team === 'alpha' ? new THREE.Color(0x2ce8b5) : new THREE.Color(0xff5263);
    const emissive = team === 'alpha' ? new THREE.Color(0x093d32) : new THREE.Color(0x5c111b);

    this.model.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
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
    wModel.position.set(0, 0.03, def.slot === 'secondary' ? 0.1 : 0.08);
    this.weaponHolder.add(wModel);
  }

  private mapAnimStateToClip(anim: AnimState, weaponId: WeaponId): string {
    const isOneHand = WEAPONS[weaponId].slot === 'secondary';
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
    this.alive = state.alive;
    this.crouching = state.crouching;

    // Snap immediately on large teleport (respawn)
    const dx = state.x - this.root.position.x;
    const dz = state.z - this.root.position.z;
    if (dx * dx + dz * dz > 36) {
      this.root.position.set(state.x, state.y, state.z);
    }
    this.targetPos.set(state.x, state.y, state.z);
    this.targetYaw = state.yaw;
    this.targetPitch = state.pitch;

    this.equipWeapon(state.weaponId);
    const clip = this.mapAnimStateToClip(state.alive ? state.animState : 'death', state.weaponId);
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
      // Real dropped weapon entity spawns on the ground for 15s, so hide duplicate held mesh
      this.weaponHolder.visible = false;
      return;
    }
    this.weaponHolder.visible = true;

    this.root.updateMatrixWorld(true);
    const def = WEAPONS[this.currentWeaponId];
    const pitch = Math.max(-0.85, Math.min(0.85, this.targetPitch));

    if (!this.handR) {
      this.weaponHolder.position.set(-0.28, 1.05, 0.35);
      this.weaponHolder.rotation.set(-pitch, 0, 0);
      return;
    }

    // Convert live animated bone world positions into root-local coordinates
    this.handR.getWorldPosition(this.tmpRWorld);
    this.tmpRLocal.copy(this.tmpRWorld);
    this.root.worldToLocal(this.tmpRLocal);

    if (def.slot === 'primary' && this.handL) {
      this.handL.getWorldPosition(this.tmpLWorld);
      this.tmpLLocal.copy(this.tmpLWorld);
      this.root.worldToLocal(this.tmpLLocal);

      const isChestSprint = this.currentClip === 'Running_HoldingRifle';
      if (isChestSprint) {
        // Two-handed rifle carry across chest during sprint
        this.weaponHolder.position.lerpVectors(this.tmpRLocal, this.tmpLLocal, 0.38);
        this.weaponHolder.position.y += 0.03;
        this.tmpAimWorld.copy(this.tmpLWorld);
        this.weaponHolder.up.set(0, 1, 0);
        this.weaponHolder.lookAt(this.tmpAimWorld);
      } else {
        // Combat/aiming/shooting stance: anchor cleanly between right trigger hand & left foregrip,
        // aimed forward along the player's actual yaw & pitch!
        const forwardDist = Math.max(0.28, this.tmpLLocal.z - this.tmpRLocal.z);
        this.weaponHolder.position.set(
          THREE.MathUtils.lerp(this.tmpRLocal.x, this.tmpLLocal.x, 0.42),
          THREE.MathUtils.lerp(this.tmpRLocal.y, this.tmpLLocal.y, 0.5) + 0.05,
          THREE.MathUtils.lerp(this.tmpRLocal.z, this.tmpLLocal.z, 0.42)
        );
        this.tmpAimLocal
          .copy(this.weaponHolder.position)
          .add(
            new THREE.Vector3(
              0,
              Math.sin(pitch) * (forwardDist + 2.0),
              Math.cos(pitch) * (forwardDist + 2.0)
            )
          );
        this.tmpAimWorld.copy(this.tmpAimLocal);
        this.root.localToWorld(this.tmpAimWorld);
        this.weaponHolder.up.set(0, 1, 0);
        this.weaponHolder.lookAt(this.tmpAimWorld);
      }
    } else {
      // Secondary 1-handed pistol held upright in right hand aiming forward
      this.weaponHolder.position.copy(this.tmpRLocal);
      this.weaponHolder.position.y += 0.03;
      this.tmpAimLocal
        .copy(this.weaponHolder.position)
        .add(new THREE.Vector3(0, Math.sin(pitch) * 2.5, Math.cos(pitch) * 2.5));
      this.tmpAimWorld.copy(this.tmpAimLocal);
      this.root.localToWorld(this.tmpAimWorld);
      this.weaponHolder.up.set(0, 1, 0);
      this.weaponHolder.lookAt(this.tmpAimWorld);
    }
  }

  update(dt: number): void {
    // Smooth interpolation toward server position & yaw
    const lerpAlpha = Math.min(1, dt * 15);
    this.root.position.lerp(this.targetPos, lerpAlpha);

    // KayKit Mannequin faces +Z locally; Three.js FPS yaw=0 faces -Z -> +PI offset
    const desiredRotY = this.targetYaw + Math.PI;
    let diff = desiredRotY - this.root.rotation.y;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.root.rotation.y += diff * Math.min(1, dt * 16);

    // Slight visual crouch compression
    const targetScaleY = this.crouching ? CHARACTER_SCALE * 0.76 : CHARACTER_SCALE;
    this.model.scale.y += (targetScaleY - this.model.scale.y) * Math.min(1, dt * 12);

    this.mixer.update(dt);
    this.updateWeaponAlignment();
  }

  dispose(): void {
    this.mixer.stopAllAction();
    this.labelTex.dispose();
  }
}
