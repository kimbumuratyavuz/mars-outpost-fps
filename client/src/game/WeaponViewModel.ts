import * as THREE from 'three';
import type { WeaponId } from '@shared/types';
import { WEAPONS } from '@shared/weapons';
import type { AssetLoader, LoadedAssets } from './AssetLoader';

export class WeaponViewModel {
  private root = new THREE.Group();
  private weaponHolder = new THREE.Group();
  private muzzleFlash: THREE.Group;
  private muzzleLight: THREE.PointLight;
  private loader: AssetLoader;
  private assets: LoadedAssets;

  private currentWeaponId: WeaponId | null = null;
  private recoilZ = 0;
  private recoilPitch = 0;
  private flashTimer = 0;
  private bobPhase = 0;
  private adsBlend = 0;
  private reloadBlend = 0;
  private wasReloading = false;
  private reloadProgress = 0;
  private reloadDur = 1.8;

  private equipT = 0;
  private sprintBlend = 0;
  private crouchBlend = 0;
  private inspectT = 0;
  private wasGrounded = true;
  private lastVelY = 0;
  private airOffset = 0;
  private landDip = 0;
  private swayX = 0;
  private swayY = 0;
  private strafeRoll = 0;
  private knifeSlashT = 0;

  strafeInput = 0;

  constructor(camera: THREE.Camera, loader: AssetLoader, assets: LoadedAssets) {
    this.loader = loader;
    this.assets = assets;

    this.root.add(this.weaponHolder);
    camera.add(this.root);

    // Star-shaped cross-fin tactical muzzle flash + dynamic point light
    this.muzzleFlash = this.buildMuzzleFlashStar();
    this.muzzleFlash.visible = false;
    this.root.add(this.muzzleFlash);

    this.muzzleLight = new THREE.PointLight(0xffb703, 0, 5.5);
    this.root.add(this.muzzleLight);
  }

  private buildMuzzleFlashStar(): THREE.Group {
    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({
      color: 0xffe46b,
      transparent: true,
      opacity: 0.94,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    // Front-facing 6-point star burst
    const starShape = new THREE.Shape();
    const rays = 6;
    const outerR = 0.11;
    const innerR = 0.025;
    for (let i = 0; i < rays * 2; i++) {
      const a = (i / (rays * 2)) * Math.PI * 2;
      const r = i % 2 === 0 ? outerR : innerR;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) starShape.moveTo(x, y);
      else starShape.lineTo(x, y);
    }
    starShape.closePath();
    const starMesh = new THREE.Mesh(new THREE.ShapeGeometry(starShape), mat);
    group.add(starMesh);

    // 3 longitudinal cross-fins projecting forward along -Z
    const finShape = new THREE.Shape();
    finShape.moveTo(0, 0.015);
    finShape.lineTo(0.042, -0.055);
    finShape.lineTo(0, -0.165);
    finShape.lineTo(-0.042, -0.055);
    finShape.closePath();
    const finGeo = new THREE.ShapeGeometry(finShape);
    finGeo.rotateX(Math.PI / 2);

    for (let j = 0; j < 3; j++) {
      const fin = new THREE.Mesh(finGeo, mat);
      fin.rotation.z = (j * Math.PI) / 3;
      group.add(fin);
    }
    return group;
  }

  setWeapon(weaponId: WeaponId): void {
    if (this.currentWeaponId === weaponId) return;
    this.currentWeaponId = weaponId;
    this.equipT = 1.0;
    this.inspectT = 0;
    this.wasReloading = false;
    this.reloadProgress = 0;
    this.weaponHolder.clear();

    const def = WEAPONS[weaponId];
    this.reloadDur = Math.max(0.45, def.reloadTimeSec);
    const model = this.loader.cloneWeapon(this.assets, weaponId, def.vmLength);
    // Disable shadows & ensure viewmodel renders crisply in front of camera
    model.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = false;
        obj.receiveShadow = false;
      }
    });
    this.weaponHolder.add(model);

    // Position muzzle flash near front of barrel
    const muzzleZ = -def.vmLength * 0.55;
    this.muzzleFlash.position.set(0, 0.04, muzzleZ);
    this.muzzleLight.position.set(0, 0.06, muzzleZ - 0.1);
  }

  triggerDraw(): void {
    this.equipT = 1.0;
    this.inspectT = 0;
  }

  triggerInspect(): void {
    if (this.reloadBlend > 0.12 || this.adsBlend > 0.15) return;
    this.inspectT = 1.0;
  }

  addLookSway(dx: number, dy: number): void {
    this.swayX = Math.max(-0.026, Math.min(0.026, this.swayX - dx * 0.00045));
    this.swayY = Math.max(-0.02, Math.min(0.02, this.swayY + dy * 0.00036));
  }

  triggerFire(weaponId: WeaponId): void {
    this.inspectT = 0;
    if (weaponId === 'knife') {
      this.knifeSlashT = 1.0;
      this.muzzleFlash.visible = false;
      this.muzzleLight.intensity = 0;
      return;
    }
    const def = WEAPONS[weaponId];
    this.recoilZ = Math.min(0.14, this.recoilZ + def.recoilKickZ);
    this.recoilPitch = Math.min(0.22, this.recoilPitch + def.recoilPitch * 3.2);
    this.flashTimer = 0.045;
    this.muzzleFlash.visible = true;
    this.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
    const s = 0.85 + Math.random() * 0.45;
    this.muzzleFlash.scale.set(s, s * (0.88 + Math.random() * 0.24), 0.85 + Math.random() * 0.4);
    this.muzzleLight.intensity = 3.6;
  }

  getMuzzleWorldPos(out: THREE.Vector3): THREE.Vector3 {
    this.muzzleFlash.getWorldPosition(out);
    return out;
  }

  update(
    dt: number,
    isMoving: boolean,
    isSprinting: boolean,
    isAds: boolean,
    isReloading: boolean,
    visible: boolean,
    isCrouching = false,
    isGrounded = true,
    velY = 0,
    reloadProgressArg?: number
  ): void {
    const def = this.currentWeaponId ? WEAPONS[this.currentWeaponId] : null;
    const hideForScope = Boolean(isAds && def?.isSniperScope && this.adsBlend > 0.65);
    this.root.visible = visible && !hideForScope;

    // Equip draw flourish decay (0.28s)
    if (this.equipT > 0) {
      this.equipT = Math.max(0, this.equipT - dt / 0.28);
    }
    const eqCurve = this.equipT * this.equipT;

    // Jump takeoff / airborne inertia / landing dip spring
    if (this.wasGrounded && !isGrounded && velY > 1.2) {
      this.airOffset = 0.026;
      this.landDip = Math.max(this.landDip, -0.014);
    } else if (!this.wasGrounded && isGrounded) {
      const impact = Math.max(0.024, Math.min(0.082, -this.lastVelY * 0.011));
      this.landDip = Math.max(this.landDip, impact);
    }
    if (!isGrounded) {
      const targetAir = Math.max(-0.036, Math.min(0.04, -velY * 0.006));
      this.airOffset += (targetAir - this.airOffset) * Math.min(1, dt * 8.5);
    } else {
      this.airOffset += (0 - this.airOffset) * Math.min(1, dt * 11);
    }
    this.landDip += (0 - this.landDip) * Math.min(1, dt * 11.5);
    this.wasGrounded = isGrounded;
    this.lastVelY = velY;

    // Cancel weapon inspect on combat/sprint actions
    if (isAds || isReloading || isSprinting) {
      this.inspectT = 0;
    } else if (this.inspectT > 0) {
      this.inspectT = Math.max(0, this.inspectT - dt / 1.6);
    }

    if (this.knifeSlashT > 0) {
      this.knifeSlashT = Math.max(0, this.knifeSlashT - dt * 3.8);
    }
    if (this.currentWeaponId === 'knife') {
      this.muzzleFlash.visible = false;
      this.muzzleLight.intensity = 0;
      this.bobPhase += dt * (isMoving ? (isSprinting ? 13.5 : 9.0) : 1.8);
      const kbX = Math.cos(this.bobPhase) * (isMoving ? 0.016 : 0.003);
      const kbY = Math.abs(Math.sin(this.bobPhase)) * (isMoving ? 0.018 : 0.003);
      const slash = Math.sin(this.knifeSlashT * Math.PI);
      let kInsp = 0;
      let kSpin = 0;
      if (this.inspectT > 0) {
        const ip = 1 - this.inspectT;
        kInsp = Math.min(1, ip / 0.18) * Math.min(1, this.inspectT / 0.2);
        kSpin = Math.sin(ip * Math.PI * 2) * 0.45 * kInsp;
      }
      this.root.position.set(
        0.22 + kbX - slash * 0.24 - kInsp * 0.05,
        -0.20 - kbY + slash * 0.05 - eqCurve * 0.18 + this.airOffset - this.landDip + kInsp * 0.03,
        -0.40 - slash * 0.14 + eqCurve * 0.06
      );
      this.root.rotation.set(
        -0.22 - slash * 0.48 - eqCurve * 0.45 - this.landDip * 1.2 + kInsp * 0.18,
        0.18 + slash * 0.72 + eqCurve * 0.25 + kInsp * 0.55 + kSpin,
        0.26 + slash * 0.65 - eqCurve * 0.45 + kInsp * 0.35
      );
      return;
    }

    // ADS interpolation
    const adsTarget = isAds && !isReloading ? 1 : 0;
    this.adsBlend += (adsTarget - this.adsBlend) * Math.min(1, dt * 14);

    // Multi-stage reload progress & blend
    const reloadTarget = isReloading ? 1 : 0;
    this.reloadBlend += (reloadTarget - this.reloadBlend) * Math.min(1, dt * 10);
    if (isReloading) {
      if (reloadProgressArg !== undefined) {
        this.reloadProgress = Math.max(0, Math.min(1, reloadProgressArg));
      } else {
        if (!this.wasReloading) {
          this.reloadProgress = 0;
          this.reloadDur = Math.max(0.45, def?.reloadTimeSec ?? 1.8);
        }
        this.reloadProgress = Math.min(1, this.reloadProgress + dt / this.reloadDur);
      }
    } else {
      this.reloadProgress = 0;
    }
    this.wasReloading = isReloading;

    // Tactical sprint & crouch blends
    const sprintTarget =
      isSprinting && isMoving && !isAds && !isReloading && !isCrouching && isGrounded ? 1 : 0;
    this.sprintBlend += (sprintTarget - this.sprintBlend) * Math.min(1, dt * 10.5);

    const crouchTarget = isCrouching && !isAds && !isReloading ? 1 : 0;
    this.crouchBlend += (crouchTarget - this.crouchBlend) * Math.min(1, dt * 11);

    // Recoil & sway spring recovery
    this.recoilZ += (0 - this.recoilZ) * Math.min(1, dt * 16);
    this.recoilPitch += (0 - this.recoilPitch) * Math.min(1, dt * 14);
    this.swayX += (0 - this.swayX) * Math.min(1, dt * 10);
    this.swayY += (0 - this.swayY) * Math.min(1, dt * 10);
    const targetStrafeRoll = Math.max(-0.055, Math.min(0.055, -this.strafeInput * 0.045));
    this.strafeRoll += (targetStrafeRoll - this.strafeRoll) * Math.min(1, dt * 9);

    // Muzzle flash timer
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.muzzleFlash.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    // Locomotion figure-8 bob
    const bobSpeed = isMoving ? (isSprinting ? 12.8 : isCrouching ? 6.2 : 8.4) : 1.6;
    this.bobPhase += dt * bobSpeed;
    const crouchDamp = 1 - this.crouchBlend * 0.35;
    const bobAmp =
      (isMoving ? (isSprinting ? 0.02 : 0.011) : 0.0024) *
      (1 - this.adsBlend * 0.78) *
      crouchDamp;
    const bobX = (this.sprintBlend > 0.3 ? Math.sin(this.bobPhase) : Math.cos(this.bobPhase)) * bobAmp;
    const bobY =
      Math.abs(this.sprintBlend > 0.3 ? Math.cos(this.bobPhase) : Math.sin(this.bobPhase)) *
      bobAmp *
      (this.sprintBlend > 0.3 ? 1.18 : 1.0);
    const sprintBobRoll = Math.sin(this.bobPhase) * 0.038 * this.sprintBlend;

    // 3-Stage Procedural Reload (stage 1: tilt & mag out -> stage 2: insert mag + bump -> stage 3: rack bolt kick)
    let relX = 0;
    let relY = 0;
    let relZ = 0;
    let relRotX = 0;
    let relRotY = 0;
    let relRotZ = 0;
    if (this.reloadBlend > 0.005) {
      const u = this.reloadProgress;
      const stageEnv = Math.sin(Math.max(0, Math.min(1, u)) * Math.PI);
      const tiltK = Math.min(1, u / 0.14) * Math.min(1, (1 - u) / 0.14);
      let magBump = 0;
      let boltKick = 0;
      if (u >= 0.58 && u <= 0.72) {
        magBump = Math.sin(((u - 0.58) / 0.14) * Math.PI);
      } else if (u >= 0.76 && u <= 0.94) {
        boltKick = Math.sin(((u - 0.76) / 0.18) * Math.PI);
      }
      relX = -0.028 * tiltK * this.reloadBlend;
      relY = (-0.085 * tiltK + magBump * 0.024 - stageEnv * 0.025) * this.reloadBlend;
      relZ = (0.025 * tiltK + boltKick * 0.038) * this.reloadBlend;
      relRotX = (-0.22 * tiltK + magBump * 0.085 + boltKick * 0.095) * this.reloadBlend;
      relRotY = (-0.28 * tiltK - boltKick * 0.06) * this.reloadBlend;
      relRotZ = (0.44 * tiltK - boltKick * 0.14) * this.reloadBlend;
    }

    // Tactical sprint cant
    const isPistol = this.currentWeaponId === 'gun_a' || this.currentWeaponId === 'gun_b';
    const spX = (isPistol ? -0.026 : -0.052) * this.sprintBlend;
    const spY = (isPistol ? -0.04 : -0.052) * this.sprintBlend;
    const spZ = (isPistol ? -0.014 : -0.026) * this.sprintBlend;
    const spRotX = (isPistol ? 0.2 : -0.18) * this.sprintBlend;
    const spRotY = (isPistol ? 0.28 : 0.48) * this.sprintBlend;
    const spRotZ = (isPistol ? 0.16 : 0.28) * this.sprintBlend;

    // Crouch inward tactical cant
    const crX = -0.022 * this.crouchBlend;
    const crY = -0.016 * this.crouchBlend;
    const crZ = 0.014 * this.crouchBlend;
    const crRotX = 0.024 * this.crouchBlend;
    const crRotY = 0.055 * this.crouchBlend;
    const crRotZ = 0.118 * this.crouchBlend;

    // Weapon inspect side-profile tilt (1.6s)
    let inspX = 0;
    let inspY = 0;
    let inspZ = 0;
    let inspRotX = 0;
    let inspRotY = 0;
    let inspRotZ = 0;
    if (this.inspectT > 0) {
      const ip = 1 - this.inspectT;
      const rise = Math.min(1, ip / 0.2);
      const fall = Math.min(1, this.inspectT / 0.22);
      const env = rise * rise * (3 - 2 * rise) * (fall * fall * (3 - 2 * fall));
      const swayTurn = Math.sin(ip * Math.PI * 2) * 0.14;
      const tiltWave = -Math.cos(ip * Math.PI) * 0.09;
      inspX = -0.072 * env;
      inspY = 0.034 * env;
      inspZ = 0.042 * env;
      inspRotX = (0.1 + tiltWave) * env;
      inspRotY = (0.66 + swayTurn) * env;
      inspRotZ = 0.44 * env;
    }

    // Equip draw flourish
    const eqX = 0.015 * eqCurve;
    const eqY = -0.19 * eqCurve;
    const eqZ = 0.065 * eqCurve;
    const eqRotX = -0.42 * eqCurve;
    const eqRotY = 0.18 * eqCurve;
    const eqRotZ = -0.3 * eqCurve;

    const swayScale = 1 - this.adsBlend * 0.72;
    const airScale = 1 - this.adsBlend * 0.65;
    const recoilCrouch = 1 - this.crouchBlend * 0.16;

    // Hip vs ADS anchor
    const hipX = 0.26;
    const hipY = -0.22;
    const hipZ = -0.46;

    const adsX = 0.0;
    const adsY = -0.155;
    const adsZ = -0.34;

    const baseX = THREE.MathUtils.lerp(hipX, adsX, this.adsBlend) + this.swayX * swayScale;
    const baseY =
      THREE.MathUtils.lerp(hipY, adsY, this.adsBlend) +
      this.swayY * swayScale +
      (this.airOffset - this.landDip) * airScale;
    const baseZ = THREE.MathUtils.lerp(hipZ, adsZ, this.adsBlend) + this.recoilZ * recoilCrouch;

    this.root.position.set(
      baseX + bobX + relX + spX + crX + inspX + eqX,
      baseY - bobY + relY + spY + crY + inspY + eqY,
      baseZ + relZ + spZ + crZ + inspZ + eqZ
    );
    this.root.rotation.set(
      this.recoilPitch * recoilCrouch +
        this.swayY * 1.4 * swayScale -
        this.landDip * 1.35 * airScale +
        relRotX +
        spRotX +
        crRotX +
        inspRotX +
        eqRotX,
      this.swayX * 1.6 * swayScale + relRotY + spRotY + crRotY + inspRotY + eqRotY,
      this.strafeRoll * swayScale +
        sprintBobRoll +
        this.landDip * 0.55 * airScale +
        relRotZ +
        spRotZ +
        crRotZ +
        inspRotZ +
        eqRotZ
    );
  }
}
