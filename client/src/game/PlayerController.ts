import * as THREE from 'three';
import { DEFAULT_MAP_ID, resolvePlayerCollision } from '@shared/mapData';
import {
  PLAYER_CROUCH_EYE_HEIGHT,
  PLAYER_EYE_HEIGHT,
  type AnimState,
  type Loadout,
  type MapId,
  type Vec3,
  type WeaponId,
} from '@shared/types';
import { DEFAULT_LOADOUT, WEAPONS } from '@shared/weapons';
import type { SoundManager } from '../audio/SoundManager';

export interface LocalPlayerState {
  pos: Vec3;
  yaw: number;
  pitch: number;
  hp: number;
  alive: boolean;
  crouching: boolean;
  isMoving: boolean;
  isSprinting: boolean;
  isAds: boolean;
  isReloading: boolean;
  reloadProgress: number;
  weaponId: WeaponId;
  ammo: number;
  maxAmmo: number;
  animState: AnimState;
}

export interface DeadCameraTarget {
  mode: 'killer' | 'spectate';
  pos: Vec3;
}

export class PlayerController {
  pos: Vec3 = { x: -40, y: 0, z: 0 };
  velY = 0;
  grounded = true;
  yaw = -Math.PI / 2;
  pitch = 0;
  hp = 100;
  alive = true;
  frozen = false;
  mapId: MapId = DEFAULT_MAP_ID;

  loadout: Loadout = { ...DEFAULT_LOADOUT };
  weaponId: WeaponId = DEFAULT_LOADOUT.primary;
  ammoByWeapon: Record<string, number> = {};
  reloadingUntil = 0;
  reloadDurationMs = 1800;
  lastShotAt = 0;

  sensitivity = 0.0021;
  pointerLocked = false;
  private fallbackActive = false;
  private mobileActive = false;
  private lastMouseX: number | null = null;
  private lastMouseY: number | null = null;

  // Virtual touch controls state
  touchMoveX = 0; // -1 left .. +1 right
  touchMoveY = 0; // -1 back .. +1 forward
  touchSprinting = false;
  touchCrouching = false;
  touchAds = false;
  private touchFiring = false;
  strafeInput = 0;

  private get inputActive(): boolean {
    return this.pointerLocked || this.fallbackActive || this.mobileActive;
  }

  private keys = new Set<string>();
  private mouseDownLeft = false;
  private queuedClickShot = false;
  private mouseDownRight = false;
  private semiAutoReleased = true;
  private eyeHeight = PLAYER_EYE_HEIGHT;
  private footstepAccum = 0;
  private shootAnimUntil = 0;
  private switchAnimUntil = 0;
  private throwAnimUntil = 0;
  private knifeAnimUntil = 0;
  private camera: THREE.PerspectiveCamera;
  private domElement: HTMLElement;
  private sound: SoundManager;

  onShoot?: (origin: Vec3, dir: Vec3, weaponId: WeaponId, ads: boolean) => void;
  onReload?: () => void;
  onThrowGrenade?: (origin: Vec3, dir: Vec3) => void;
  onPickupWeapon?: () => void;
  onInspect?: () => void;
  onLookSway?: (dx: number, dy: number) => void;
  onPointerLockChange?: (locked: boolean) => void;

  constructor(
    camera: THREE.PerspectiveCamera,
    domElement: HTMLElement,
    sound: SoundManager
  ) {
    this.camera = camera;
    this.domElement = domElement;
    this.sound = sound;
    this.resetAmmo();

    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('wheel', this.onWheel, { passive: true });
    window.addEventListener('contextmenu', this.onContextMenu);
    document.addEventListener('pointerlockchange', this.onPLChange);
  }

  resetAmmo(): void {
    this.ammoByWeapon = {
      [this.loadout.primary]: WEAPONS[this.loadout.primary].magSize,
      [this.loadout.secondary]: WEAPONS[this.loadout.secondary].magSize,
    };
    this.reloadingUntil = 0;
  }

  setLoadout(loadout: Loadout): void {
    this.loadout = { ...loadout };
    if (this.weaponId !== loadout.primary && this.weaponId !== loadout.secondary) {
      this.weaponId = loadout.primary;
    }
    if (this.ammoByWeapon[loadout.primary] === undefined) {
      this.ammoByWeapon[loadout.primary] = WEAPONS[loadout.primary].magSize;
    }
    if (this.ammoByWeapon[loadout.secondary] === undefined) {
      this.ammoByWeapon[loadout.secondary] = WEAPONS[loadout.secondary].magSize;
    }
  }

  applyImmediateLoadout(loadout: Loadout, weaponId: WeaponId, ammo?: number): void {
    this.loadout = { ...loadout };
    this.weaponId = weaponId;
    this.reloadingUntil = 0;
    if (this.ammoByWeapon[loadout.primary] === undefined) {
      this.ammoByWeapon[loadout.primary] = WEAPONS[loadout.primary].magSize;
    }
    if (this.ammoByWeapon[loadout.secondary] === undefined) {
      this.ammoByWeapon[loadout.secondary] = WEAPONS[loadout.secondary].magSize;
    }
    if (ammo !== undefined) {
      this.ammoByWeapon[weaponId] = ammo;
    }
  }

  spawnAt(pos: Vec3, yaw: number, hp: number, weaponId: WeaponId, ammo?: number): void {
    this.pos = { ...pos };
    this.velY = 0;
    this.grounded = true;
    this.yaw = yaw;
    this.pitch = 0;
    this.hp = hp;
    this.alive = true;
    this.weaponId = weaponId;
    this.resetAmmo();
    if (ammo !== undefined) {
      this.ammoByWeapon[weaponId] = ammo;
    }
  }

  setMobileActive(active: boolean): void {
    this.mobileActive = active;
    if (!active) {
      this.resetTouchInputs();
    }
    this.onPointerLockChange?.(this.inputActive);
  }

  resetTouchInputs(): void {
    this.touchMoveX = 0;
    this.touchMoveY = 0;
    this.touchSprinting = false;
    this.touchFiring = false;
    this.touchAds = false;
  }

  applyLookDelta(dx: number, dy: number): void {
    if (!this.inputActive) return;
    const def = WEAPONS[this.weaponId];
    const adsActive = this.mouseDownRight || this.touchAds;
    const adsScale = adsActive ? (def.isSniperScope ? 0.35 : 0.65) : 1.0;
    this.yaw -= dx * this.sensitivity * adsScale;
    this.pitch -= dy * this.sensitivity * adsScale;
    this.pitch = Math.max(-1.48, Math.min(1.48, this.pitch));
    this.onLookSway?.(dx * 0.7, dy * 0.7);
  }

  setTouchFire(down: boolean): void {
    if (down) {
      this.touchFiring = true;
      this.queuedClickShot = true;
    } else {
      this.touchFiring = false;
      this.semiAutoReleased = true;
    }
  }

  toggleTouchAds(): boolean {
    this.touchAds = !this.touchAds;
    return this.touchAds;
  }

  toggleTouchCrouch(): boolean {
    this.touchCrouching = !this.touchCrouching;
    return this.touchCrouching;
  }

  triggerJump(): void {
    if (this.alive && !this.frozen && this.grounded) {
      this.velY = 6.9;
      this.grounded = false;
      this.sound.playJump();
    }
  }

  triggerGrenade(): void {
    if (this.alive && !this.frozen) {
      const origin: Vec3 = {
        x: this.pos.x,
        y: this.pos.y + this.eyeHeight,
        z: this.pos.z,
      };
      this.throwAnimUntil = performance.now() + 550;
      this.onThrowGrenade?.(origin, this.getForwardDir());
    }
  }

  toggleWeapon(): void {
    if (!this.alive) return;
    const next =
      this.weaponId === this.loadout.primary
        ? this.loadout.secondary
        : this.loadout.primary;
    this.switchWeapon(next);
  }

  requestPointerLock(preferMobile = false): void {
    if (preferMobile) {
      this.mobileActive = true;
      this.onPointerLockChange?.(true);
      return;
    }
    if (document.pointerLockElement === this.domElement) return;
    try {
      const maybePromise = this.domElement.requestPointerLock?.() as unknown as Promise<void> | undefined;
      if (maybePromise && typeof maybePromise.catch === 'function') {
        maybePromise.catch(() => {
          this.enableFallbackMode();
        });
      }
    } catch {
      this.enableFallbackMode();
    }
  }

  private enableFallbackMode(): void {
    this.fallbackActive = true;
    this.lastMouseX = null;
    this.lastMouseY = null;
    this.onPointerLockChange?.(true);
  }

  exitPointerLock(): void {
    this.fallbackActive = false;
    this.mobileActive = false;
    this.resetTouchInputs();
    this.keys.clear();
    this.mouseDownLeft = false;
    this.mouseDownRight = false;
    if (document.pointerLockElement === this.domElement) {
      document.exitPointerLock?.();
    }
  }

  private onPLChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.domElement;
    if (this.pointerLocked) {
      this.fallbackActive = false;
    } else if (!this.fallbackActive) {
      this.keys.clear();
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
    }
    this.onPointerLockChange?.(this.inputActive);
  };

  private onContextMenu = (e: MouseEvent): void => {
    if (this.inputActive) e.preventDefault();
  };

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === 'Escape' && this.fallbackActive) {
      this.fallbackActive = false;
      this.keys.clear();
      this.mouseDownLeft = false;
      this.mouseDownRight = false;
      this.onPointerLockChange?.(false);
      return;
    }
    if (!this.inputActive) return;
    this.keys.add(e.code);
    if (e.code === 'Digit1') this.switchWeapon(this.loadout.primary);
    else if (e.code === 'Digit2') this.switchWeapon(this.loadout.secondary);
    else if (e.code === 'KeyR') this.startReload();
    else if (e.code === 'KeyG' && !e.repeat && this.alive && !this.frozen) {
      const origin: Vec3 = {
        x: this.pos.x,
        y: this.pos.y + this.eyeHeight,
        z: this.pos.z,
      };
      this.throwAnimUntil = performance.now() + 550;
      this.onThrowGrenade?.(origin, this.getForwardDir());
    } else if (e.code === 'KeyF' && !e.repeat && this.alive) {
      this.onPickupWeapon?.();
    } else if (e.code === 'KeyI' && !e.repeat && this.alive && !this.frozen) {
      this.onInspect?.();
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.inputActive) return;
    const def = WEAPONS[this.weaponId];
    const adsScale = this.mouseDownRight ? (def.isSniperScope ? 0.35 : 0.65) : 1.0;

    let dx = e.movementX;
    let dy = e.movementY;
    if (!this.pointerLocked && this.fallbackActive) {
      if (this.lastMouseX !== null && this.lastMouseY !== null) {
        dx = e.clientX - this.lastMouseX;
        dy = e.clientY - this.lastMouseY;
      } else {
        dx = 0;
        dy = 0;
      }
      this.lastMouseX = e.clientX;
      this.lastMouseY = e.clientY;
    }

    this.yaw -= dx * this.sensitivity * adsScale;
    this.pitch -= dy * this.sensitivity * adsScale;
    this.pitch = Math.max(-1.48, Math.min(1.48, this.pitch));
    this.onLookSway?.(dx, dy);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (!this.inputActive) return;
    if (e.button === 0) {
      this.mouseDownLeft = true;
      this.queuedClickShot = true;
    } else if (e.button === 2) {
      this.mouseDownRight = true;
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDownLeft = false;
      this.semiAutoReleased = true;
    } else if (e.button === 2) {
      this.mouseDownRight = false;
    }
  };

  private onWheel = (): void => {
    if (!this.inputActive || !this.alive) return;
    const next =
      this.weaponId === this.loadout.primary
        ? this.loadout.secondary
        : this.loadout.primary;
    this.switchWeapon(next);
  };

  switchWeapon(id: WeaponId): void {
    if (this.weaponId === id) return;
    this.weaponId = id;
    this.reloadingUntil = 0;
    this.switchAnimUntil = performance.now() + 420;
    if (this.ammoByWeapon[id] === undefined) {
      this.ammoByWeapon[id] = WEAPONS[id].magSize;
    }
    if (this.alive) {
      this.sound.playWeaponDraw();
    }
  }

  startReload(): void {
    if (!this.alive) return;
    const now = performance.now();
    if (this.reloadingUntil > now) return;
    const def = WEAPONS[this.weaponId];
    const curr = this.ammoByWeapon[this.weaponId] ?? def.magSize;
    if (curr >= def.magSize) return;

    this.reloadDurationMs = def.reloadTimeSec * 1000;
    this.reloadingUntil = now + this.reloadDurationMs;
    this.sound.playReload(this.weaponId);
    this.onReload?.();
  }

  getForwardDir(): Vec3 {
    return {
      x: -Math.sin(this.yaw) * Math.cos(this.pitch),
      y: Math.sin(this.pitch),
      z: -Math.cos(this.yaw) * Math.cos(this.pitch),
    };
  }

  update(dt: number, deadCam?: DeadCameraTarget | null): LocalPlayerState {
    const now = performance.now();
    const def = WEAPONS[this.weaponId];

    // Finish reload
    if (this.reloadingUntil > 0 && now >= this.reloadingUntil) {
      this.ammoByWeapon[this.weaponId] = def.magSize;
      this.reloadingUntil = 0;
    }

    const isReloading = this.reloadingUntil > now;
    const isAdsHeld = this.mouseDownRight || this.touchAds;
    const crouching =
      this.alive &&
      this.inputActive &&
      (this.keys.has('ControlLeft') || this.keys.has('KeyC') || this.touchCrouching);

    let isMoving = false;
    let isSprinting = false;
    let animState: AnimState = this.alive ? 'idle' : 'death';

    if (this.alive && this.inputActive && !this.frozen) {
      const keyFwd = (this.keys.has('KeyW') ? 1 : 0) - (this.keys.has('KeyS') ? 1 : 0);
      const keyStrafe = (this.keys.has('KeyD') ? 1 : 0) - (this.keys.has('KeyA') ? 1 : 0);
      const fwd = Math.abs(this.touchMoveY) > 0.08 ? this.touchMoveY : keyFwd;
      const strafe = Math.abs(this.touchMoveX) > 0.08 ? this.touchMoveX : keyStrafe;
      this.strafeInput = strafe;
      isMoving = Math.abs(fwd) > 0.08 || Math.abs(strafe) > 0.08;
      isSprinting =
        (this.keys.has('ShiftLeft') || this.touchSprinting) &&
        fwd > 0.35 &&
        !crouching &&
        !isAdsHeld &&
        !isReloading;

      const baseSpeed = crouching ? 3.5 : isSprinting ? 8.6 : isAdsHeld ? 4.3 : 6.2;
      const speed = baseSpeed * def.moveSpeedMult;

      if (isMoving) {
        const fwdX = -Math.sin(this.yaw);
        const fwdZ = -Math.cos(this.yaw);
        const rightX = Math.cos(this.yaw);
        const rightZ = -Math.sin(this.yaw);

        let mx = fwdX * fwd + rightX * strafe;
        let mz = fwdZ * fwd + rightZ * strafe;
        const len = Math.sqrt(mx * mx + mz * mz);
        const mag = Math.min(1, len);
        if (len > 1e-4) {
          mx = (mx / len) * mag;
          mz = (mz / len) * mag;
        }

        this.pos.x += mx * speed * dt;
        this.pos.z += mz * speed * dt;

        // Footstep rhythm
        if (this.grounded) {
          this.footstepAccum += dt * (isSprinting ? 3.2 : 2.3);
          if (this.footstepAccum >= 1) {
            this.footstepAccum = 0;
            this.sound.playFootstep();
          }
        }
      }

      // Jump
      if (this.keys.has('Space') && this.grounded) {
        this.velY = 6.9;
        this.grounded = false;
        this.sound.playJump();
      }

      // Gravity
      const wasGrounded = this.grounded;
      const preLandVelY = this.velY;
      this.velY -= 19.5 * dt;
      this.pos.y += this.velY * dt;

      const hitGround = resolvePlayerCollision(this.pos, crouching, undefined, this.mapId);
      if (hitGround && this.velY <= 0) {
        if (!wasGrounded && preLandVelY < -3.8) {
          this.sound.playLand();
        }
        this.velY = 0;
        this.grounded = true;
      } else if (!hitGround) {
        this.grounded = false;
      }

      // Firing logic (mouse OR touch fire)
      const fireHeld = this.mouseDownLeft || this.touchFiring;
      if ((fireHeld || this.queuedClickShot) && !isReloading) {
        const canFire = def.automatic || this.semiAutoReleased || this.queuedClickShot;
        const intervalMs = 60_000 / def.fireRateRpm;
        if (canFire && now - this.lastShotAt >= intervalMs) {
          this.queuedClickShot = false;
          const ammo = this.ammoByWeapon[this.weaponId] ?? def.magSize;
          if (ammo > 0) {
            this.ammoByWeapon[this.weaponId] = ammo - 1;
            this.lastShotAt = now;
            this.semiAutoReleased = false;
            this.shootAnimUntil = now + (this.weaponId === 'knife' ? 280 : 180);
            if (this.weaponId === 'knife') {
              this.knifeAnimUntil = now + 360;
            }

            const origin: Vec3 = {
              x: this.pos.x,
              y: this.pos.y + this.eyeHeight,
              z: this.pos.z,
            };
            const dir = this.getForwardDir();
            this.onShoot?.(origin, dir, this.weaponId, isAdsHeld);

            // Apply tactile camera recoil
            this.pitch = Math.min(1.48, this.pitch + def.recoilPitch * (isAdsHeld ? 0.65 : 1));
            this.yaw += (Math.random() - 0.5) * def.recoilPitch * 0.45;

            if (this.ammoByWeapon[this.weaponId] <= 0) {
              this.startReload();
            }
          } else {
            this.startReload();
          }
        }
      }

      // Determine network animState (walk, run, jump, crouch, reload, switch, throw, knife, shoot, death)
      if (now < this.throwAnimUntil) animState = 'throw';
      else if (now < this.knifeAnimUntil) animState = 'knife';
      else if (isReloading) animState = 'reload';
      else if (now < this.switchAnimUntil) animState = 'switch';
      else if (now < this.shootAnimUntil) animState = 'shoot';
      else if (!this.grounded) animState = 'jump';
      else if (crouching) animState = 'crouch';
      else if (fwd < 0) animState = 'walk_back';
      else if (strafe < 0 && fwd === 0) animState = 'strafe_left';
      else if (strafe > 0 && fwd === 0) animState = 'strafe_right';
      else if (isMoving) animState = isSprinting ? 'run' : 'walk';
      else animState = 'idle';
    }

    // Smooth camera height & FOV
    const targetEye = crouching ? PLAYER_CROUCH_EYE_HEIGHT : PLAYER_EYE_HEIGHT;
    this.eyeHeight += (targetEye - this.eyeHeight) * Math.min(1, dt * 14);

    const targetFov =
      !this.alive && deadCam?.mode === 'killer'
        ? 50
        : this.alive && isAdsHeld && !isReloading
        ? def.adsFov
        : 75;
    if (Math.abs(this.camera.fov - targetFov) > 0.05) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, dt * 15);
      this.camera.updateProjectionMatrix();
    }

    // Position camera (first-person when alive, killer death-cam or teammate orbit when dead)
    if (this.alive) {
      this.camera.position.set(
        this.pos.x,
        this.pos.y + this.eyeHeight,
        this.pos.z
      );
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = this.yaw;
      this.camera.rotation.x = this.pitch;
      this.camera.rotation.z = 0;
    } else if (deadCam?.mode === 'killer') {
      // Smoothly elevate slightly from death spot and focus directly on the killer
      const desiredCamX = this.pos.x;
      const desiredCamY = this.pos.y + 2.35;
      const desiredCamZ = this.pos.z;
      this.camera.position.lerp(
        new THREE.Vector3(desiredCamX, desiredCamY, desiredCamZ),
        Math.min(1, dt * 6)
      );
      this.camera.lookAt(
        deadCam.pos.x,
        deadCam.pos.y + 1.25,
        deadCam.pos.z
      );
    } else if (deadCam?.mode === 'spectate') {
      const orbitAngle = now * 0.0005;
      this.camera.position.set(
        deadCam.pos.x + Math.sin(orbitAngle) * 5.5,
        deadCam.pos.y + 3.4,
        deadCam.pos.z + Math.cos(orbitAngle) * 5.5
      );
      this.camera.lookAt(deadCam.pos.x, deadCam.pos.y + 1.3, deadCam.pos.z);
    } else {
      // Tactical aerial view over death location
      this.camera.position.set(this.pos.x, this.pos.y + 5.5, this.pos.z + 6.5);
      this.camera.lookAt(this.pos.x, this.pos.y + 1.0, this.pos.z);
    }

    return {
      pos: { ...this.pos },
      yaw: this.yaw,
      pitch: this.pitch,
      hp: this.hp,
      alive: this.alive,
      crouching,
      isMoving,
      isSprinting,
      isAds: this.alive && isAdsHeld && !isReloading,
      isReloading,
      reloadProgress: isReloading
        ? 1 - (this.reloadingUntil - now) / this.reloadDurationMs
        : 0,
      weaponId: this.weaponId,
      ammo: this.ammoByWeapon[this.weaponId] ?? def.magSize,
      maxAmmo: def.magSize,
      animState,
    };
  }

  dispose(): void {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('wheel', this.onWheel);
    window.removeEventListener('contextmenu', this.onContextMenu);
    document.removeEventListener('pointerlockchange', this.onPLChange);
  }
}
