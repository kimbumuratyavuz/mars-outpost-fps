import * as THREE from 'three';
import type { WeaponId } from '@shared/types';
import { WEAPONS } from '@shared/weapons';
import type { AssetLoader, LoadedAssets } from './AssetLoader';

export class WeaponViewModel {
  private root = new THREE.Group();
  private weaponHolder = new THREE.Group();
  private muzzleFlash: THREE.Mesh;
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

  constructor(camera: THREE.Camera, loader: AssetLoader, assets: LoadedAssets) {
    this.loader = loader;
    this.assets = assets;

    this.root.add(this.weaponHolder);
    camera.add(this.root);

    // Muzzle flash star + point light
    const flashGeo = new THREE.OctahedronGeometry(0.065, 0);
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.95,
    });
    this.muzzleFlash = new THREE.Mesh(flashGeo, flashMat);
    this.muzzleFlash.visible = false;
    this.root.add(this.muzzleFlash);

    this.muzzleLight = new THREE.PointLight(0xffb703, 0, 5);
    this.root.add(this.muzzleLight);
  }

  setWeapon(weaponId: WeaponId): void {
    if (this.currentWeaponId === weaponId) return;
    this.currentWeaponId = weaponId;
    this.weaponHolder.clear();

    const def = WEAPONS[weaponId];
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

  triggerFire(weaponId: WeaponId): void {
    const def = WEAPONS[weaponId];
    this.recoilZ = Math.min(0.14, this.recoilZ + def.recoilKickZ);
    this.recoilPitch = Math.min(0.22, this.recoilPitch + def.recoilPitch * 3.2);
    this.flashTimer = 0.045;
    this.muzzleFlash.visible = true;
    this.muzzleFlash.rotation.z = Math.random() * Math.PI * 2;
    this.muzzleFlash.scale.setScalar(0.85 + Math.random() * 0.45);
    this.muzzleLight.intensity = 3.2;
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
    visible: boolean
  ): void {
    const def = this.currentWeaponId ? WEAPONS[this.currentWeaponId] : null;
    const hideForScope = Boolean(isAds && def?.isSniperScope && this.adsBlend > 0.65);
    this.root.visible = visible && !hideForScope;

    // ADS interpolation
    const adsTarget = isAds && !isReloading ? 1 : 0;
    this.adsBlend += (adsTarget - this.adsBlend) * Math.min(1, dt * 14);

    // Reload tilt interpolation
    const reloadTarget = isReloading ? 1 : 0;
    this.reloadBlend += (reloadTarget - this.reloadBlend) * Math.min(1, dt * 9);

    // Recoil spring recovery
    this.recoilZ += (0 - this.recoilZ) * Math.min(1, dt * 16);
    this.recoilPitch += (0 - this.recoilPitch) * Math.min(1, dt * 14);

    // Muzzle flash timer
    if (this.flashTimer > 0) {
      this.flashTimer -= dt;
      if (this.flashTimer <= 0) {
        this.muzzleFlash.visible = false;
        this.muzzleLight.intensity = 0;
      }
    }

    // Walk bob
    if (isMoving) {
      this.bobPhase += dt * (isSprinting ? 12.5 : 8.5);
    } else {
      this.bobPhase += dt * 1.6;
    }

    const bobAmp = (isMoving ? (isSprinting ? 0.018 : 0.011) : 0.0025) * (1 - this.adsBlend * 0.75);
    const bobX = Math.cos(this.bobPhase) * bobAmp;
    const bobY = Math.abs(Math.sin(this.bobPhase)) * bobAmp;

    // Hip vs ADS anchor
    const hipX = 0.26;
    const hipY = -0.22;
    const hipZ = -0.46;

    const adsX = 0.0;
    const adsY = -0.155;
    const adsZ = -0.34;

    const baseX = THREE.MathUtils.lerp(hipX, adsX, this.adsBlend);
    const baseY = THREE.MathUtils.lerp(hipY, adsY, this.adsBlend) - this.reloadBlend * 0.14;
    const baseZ = THREE.MathUtils.lerp(hipZ, adsZ, this.adsBlend) + this.recoilZ;

    this.root.position.set(baseX + bobX, baseY - bobY, baseZ);
    this.root.rotation.set(
      this.recoilPitch - this.reloadBlend * 0.55,
      -this.reloadBlend * 0.35,
      this.reloadBlend * 0.45
    );
  }
}
