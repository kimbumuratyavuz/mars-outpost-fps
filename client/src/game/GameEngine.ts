import * as THREE from 'three';
import { DEFAULT_MAP_ID, getMap } from '@shared/mapData';
import type {
  GameSnapshot,
  GrenadeExplodeBroadcast,
  Loadout,
  MapId,
  PlayerNetState,
  ShotBroadcast,
  TeamId,
  Vec3,
} from '@shared/types';
import { WEAPONS } from '@shared/weapons';
import { SoundManager } from '../audio/SoundManager';
import type { NetworkClient, RespawnPayload } from '../net/NetworkClient';
import { AssetLoader, type LoadedAssets } from './AssetLoader';
import { EffectsManager } from './EffectsManager';
import {
  PlayerController,
  type DeadCameraTarget,
  type LocalPlayerState,
} from './PlayerController';
import { RemotePlayer } from './RemotePlayer';
import { SceneManager } from './SceneManager';
import { WeaponViewModel } from './WeaponViewModel';

export class GameEngine {
  sceneManager: SceneManager;
  assetLoader = new AssetLoader();
  assets: LoadedAssets | null = null;
  sound = new SoundManager();
  effects: EffectsManager;
  controller: PlayerController;
  viewModel: WeaponViewModel | null = null;

  private remotePlayers = new Map<string, RemotePlayer>();
  private menuScene = new THREE.Scene();
  private menuShowcaseOps: RemotePlayer[] = [];
  private menuShowcaseBuilt = false;
  private menuBackdropTex: THREE.Texture | null = null;
  private menuFloorTex: THREE.Texture | null = null;
  private net: NetworkClient;
  private active = false;
  private rafId = 0;
  private lastFrameAt = 0;
  private lastNetSendAt = 0;
  private myTeam: TeamId = 'alpha';
  private latestSnapshot: GameSnapshot | null = null;
  private tempMuzzle = new THREE.Vector3();
  private lastKillerId: string | null = null;
  private lastKillerPos: Vec3 | null = null;
  private diedAt = 0;
  currentMapId: MapId = DEFAULT_MAP_ID;

  onHudUpdate?: (local: LocalPlayerState, snap: GameSnapshot | null) => void;
  onPointerLockChange?: (locked: boolean) => void;

  constructor(container: HTMLElement, net: NetworkClient) {
    this.net = net;
    this.sceneManager = new SceneManager(container);
    this.effects = new EffectsManager(this.sceneManager.scene);
    this.controller = new PlayerController(
      this.sceneManager.camera,
      this.sceneManager.renderer.domElement,
      this.sound
    );

    this.controller.onShoot = (origin, dir, weaponId, ads) => {
      this.sound.playShot(weaponId, 1.0);
      this.viewModel?.triggerFire(weaponId);
      this.net.sendShoot({
        origin,
        dir,
        weaponId,
        ads,
        clientTime: Date.now(),
      });
    };

    this.controller.onReload = () => {
      this.net.sendReload();
    };

    this.controller.onThrowGrenade = (origin, dir) => {
      const meSnap = this.latestSnapshot?.players.find((p) => p.id === this.net.myId);
      if (meSnap && meSnap.grenades <= 0) return;
      this.sound.playGrenadeThrow();
      this.net.sendThrowGrenade({ origin, dir });
    };

    this.controller.onPickupWeapon = () => {
      this.net.sendPickupWeapon();
    };

    this.controller.onInspect = () => {
      this.viewModel?.triggerInspect();
    };

    this.controller.onLookSway = (dx, dy) => {
      this.viewModel?.addLookSway(dx, dy);
    };

    this.controller.onPointerLockChange = (locked) => {
      this.onPointerLockChange?.(locked);
    };
  }

  async initAssets(onProgress?: (pct: number, label: string) => void): Promise<void> {
    if (this.assets) return;
    const [assets] = await Promise.all([
      this.assetLoader.loadAll(onProgress),
      this.sound.preload(),
    ]);
    this.assets = assets;
    this.sceneManager.buildMap(this.assets, this.currentMapId);
    this.viewModel = new WeaponViewModel(
      this.sceneManager.camera,
      this.assetLoader,
      this.assets
    );
    this.viewModel.setWeapon(this.controller.weaponId);
    this.buildMenuShowcase();

    // Start menu showcase render loop over the single static tactical backdrop
    this.lastFrameAt = performance.now();
    this.loop();
  }

  private createFallbackBackdropTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 288;
    const ctx = canvas.getContext('2d')!;
    const bg = ctx.createLinearGradient(0, 0, 512, 288);
    bg.addColorStop(0, '#0a121c');
    bg.addColorStop(0.5, '#132030');
    bg.addColorStop(1, '#080e16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, 512, 288);

    const teal = ctx.createRadialGradient(355, 132, 10, 355, 132, 195);
    teal.addColorStop(0, 'rgba(23, 230, 178, 0.24)');
    teal.addColorStop(1, 'rgba(23, 230, 178, 0)');
    ctx.fillStyle = teal;
    ctx.fillRect(0, 0, 512, 288);

    const red = ctx.createRadialGradient(115, 200, 8, 115, 200, 175);
    red.addColorStop(0, 'rgba(255, 70, 85, 0.16)');
    red.addColorStop(1, 'rgba(255, 70, 85, 0)');
    ctx.fillStyle = red;
    ctx.fillRect(0, 0, 512, 288);

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private createStageFloorTexture(): THREE.CanvasTexture {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d')!;
    const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 128);
    grad.addColorStop(0, '#182433');
    grad.addColorStop(0.65, '#0e1620');
    grad.addColorStop(1, '#070c12');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);

    ctx.strokeStyle = 'rgba(130, 175, 205, 0.14)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(128, 128, 46, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(128, 128, 86, 0, Math.PI * 2);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  private buildMenuShowcase(): void {
    if (this.menuShowcaseBuilt || !this.assets) return;
    this.menuShowcaseBuilt = true;

    this.menuScene.background = new THREE.Color(0x0b131d);

    const hemi = new THREE.HemisphereLight(0xdceeff, 0x162230, 0.9);
    this.menuScene.add(hemi);

    const key = new THREE.DirectionalLight(0xfff1dc, 1.7);
    key.position.set(4.5, 7.5, -5.5);
    key.castShadow = true;
    key.shadow.mapSize.width = 1024;
    key.shadow.mapSize.height = 1024;
    key.shadow.camera.near = 1;
    key.shadow.camera.far = 22;
    key.shadow.camera.left = -7;
    key.shadow.camera.right = 7;
    key.shadow.camera.top = 7;
    key.shadow.camera.bottom = -7;
    this.menuScene.add(key);

    const tealRim = new THREE.PointLight(0x2ce8b5, 16, 15, 1.5);
    tealRim.position.set(-1.6, 3.2, 3.4);
    this.menuScene.add(tealRim);

    const coralRim = new THREE.PointLight(0xff5c6a, 10, 12, 1.6);
    coralRim.position.set(3.2, 2.5, 2.2);
    this.menuScene.add(coralRim);

    this.menuFloorTex = this.createStageFloorTexture();
    const floor = new THREE.Mesh(
      new THREE.CylinderGeometry(12, 12, 0.04, 64),
      new THREE.MeshStandardMaterial({
        map: this.menuFloorTex,
        roughness: 0.78,
        metalness: 0.14,
      })
    );
    floor.position.set(-0.6, -0.02, 0.2);
    floor.receiveShadow = true;
    this.menuScene.add(floor);

    const fallbackTex = this.createFallbackBackdropTexture();
    this.menuBackdropTex = fallbackTex;
    const backdropMat = new THREE.MeshBasicMaterial({
      map: fallbackTex,
      side: THREE.DoubleSide,
      fog: false,
    });
    const backdropMesh = new THREE.Mesh(new THREE.PlaneGeometry(58, 32.6), backdropMat);
    backdropMesh.position.set(0, 3.2, 10.5);
    backdropMesh.rotation.y = Math.PI;
    this.menuScene.add(backdropMesh);

    const texLoader = new THREE.TextureLoader();
    texLoader.load(
      '/assets/ui/menu_backdrop.png',
      (loaded) => {
        loaded.colorSpace = THREE.SRGBColorSpace;
        backdropMat.map = loaded;
        backdropMat.needsUpdate = true;
        this.menuBackdropTex?.dispose();
        this.menuBackdropTex = loaded;
      },
      undefined,
      () => {
        // Keep sleek procedural fallback texture if image is missing
      }
    );

    const slots: Array<{
      id: string;
      team: TeamId;
      x: number;
      z: number;
      yaw: number;
      weaponId: 'ar_a' | 'rifle_a' | 'ar_g';
    }> = [
      { id: 'menu_0', team: 'omega', x: -0.9, z: -0.45, yaw: -0.05, weaponId: 'ar_a' },
      { id: 'menu_1', team: 'alpha', x: 0.65, z: 0.35, yaw: 0.22, weaponId: 'rifle_a' },
      { id: 'menu_2', team: 'omega', x: -2.45, z: 0.35, yaw: -0.22, weaponId: 'ar_g' },
    ];

    for (const s of slots) {
      const rp = new RemotePlayer(
        {
          id: s.id,
          nickname: '',
          team: s.team,
          isBot: false,
          x: s.x,
          y: 0,
          z: s.z,
          yaw: s.yaw,
          pitch: 0,
          hp: 100,
          maxHp: 100,
          alive: true,
          crouching: false,
          weaponId: s.weaponId,
          grenades: 0,
          canBuyWeapon: false,
          buyTimeLeftSec: 0,
          animState: 'idle',
          respawnSec: 0,
          kills: 0,
          deaths: 0,
          score: 0,
        },
        this.assetLoader,
        this.assets
      );
      rp.root.children.forEach((child) => {
        if (child instanceof THREE.Sprite) {
          child.visible = false;
        }
      });
      this.menuScene.add(rp.root);
      this.menuShowcaseOps.push(rp);
    }
  }

  setMap(mapId: MapId): void {
    this.currentMapId = mapId;
    this.controller.mapId = mapId;
    const scaleMult = mapId === 'de_dust2' ? 1.1 : 1.0;
    for (const rp of this.remotePlayers.values()) {
      rp.setMapScaleMult(scaleMult);
    }
    if (this.assets) {
      this.sceneManager.buildMap(this.assets, mapId);
    }
    if (this.active) {
      this.sound.setMapAmbient(getMap(mapId).ambientSound ?? 'wind_warm');
    }
  }

  setMatchActive(active: boolean, team: TeamId, loadout: Loadout, mapId?: MapId): void {
    if (mapId) this.setMap(mapId);
    this.active = active;
    this.myTeam = team;
    this.controller.setLoadout(loadout);
    if (active) {
      this.sound.setMapAmbient(getMap(this.currentMapId).ambientSound ?? 'wind_warm');
    } else {
      this.sound.stopMapAmbient();
      this.controller.exitPointerLock();
      this.clearRemotePlayers();
      this.effects.clearGrenades();
      this.effects.clearDroppedWeapons();
      this.latestSnapshot = null;
      this.lastKillerId = null;
      this.lastKillerPos = null;
    }
  }

  setLastKiller(killerId: string): void {
    this.lastKillerId = killerId;
    this.diedAt = performance.now();
    const killerSnap = this.latestSnapshot?.players.find((p) => p.id === killerId);
    if (killerSnap) {
      this.lastKillerPos = { x: killerSnap.x, y: killerSnap.y, z: killerSnap.z };
    }
  }

  applyRespawn(data: RespawnPayload): void {
    this.sound.resetStreak();
    this.lastKillerId = null;
    this.lastKillerPos = null;
    this.controller.spawnAt(data.pos, data.yaw, data.hp, data.weaponId, data.ammo);
    this.viewModel?.setWeapon(data.weaponId);
  }

  applySnapshot(snap: GameSnapshot): void {
    if (snap.mapId && snap.mapId !== this.currentMapId) {
      this.setMap(snap.mapId);
    }
    this.latestSnapshot = snap;
    this.sceneManager.updateCaptureZones(snap.mode, snap.zones);
    this.effects.syncGrenades(snap.grenades || []);
    this.effects.syncDroppedWeapons(
      snap.droppedWeapons || [],
      this.assetLoader,
      this.assets
    );

    // Sync local player authoritative HP/alive/freeze status
    const myId = this.net.myId;
    const seenIds = new Set<string>();

    for (const p of snap.players) {
      if (p.id === myId) {
        this.myTeam = p.team;
        this.controller.hp = p.hp;
        this.controller.alive = p.alive;
        this.controller.frozen =
          (snap.mode === 'rounds' || snap.mode === 'bomb') && snap.roundPhase === 'prep';
        continue;
      }

      seenIds.add(p.id);
      let rp = this.remotePlayers.get(p.id);
      if (!rp && this.assets) {
        rp = new RemotePlayer(p, this.assetLoader, this.assets);
        rp.setMapScaleMult(this.currentMapId === 'de_dust2' ? 1.1 : 1.0);
        this.sceneManager.scene.add(rp.root);
        this.remotePlayers.set(p.id, rp);
      }
      rp?.applySnapshot(p, this.myTeam);
    }

    // Remove disconnected/kicked players
    for (const [id, rp] of this.remotePlayers.entries()) {
      if (!seenIds.has(id)) {
        this.sceneManager.scene.remove(rp.root);
        rp.dispose();
        this.remotePlayers.delete(id);
      }
    }
  }

  handleShotBroadcast(shot: ShotBroadcast): void {
    const def = WEAPONS[shot.weaponId];
    const isMe = shot.shooterId === this.net.myId;

    let tracerStart: Vec3 = shot.origin;
    if (isMe && this.viewModel) {
      this.viewModel.getMuzzleWorldPos(this.tempMuzzle);
      tracerStart = {
        x: this.tempMuzzle.x,
        y: this.tempMuzzle.y,
        z: this.tempMuzzle.z,
      };
    } else {
      // Distance-attenuated sound for other players & bots
      const dx = shot.origin.x - this.controller.pos.x;
      const dz = shot.origin.z - this.controller.pos.z;
      const dist = Math.sqrt(dx * dx + dz * dz);
      const atten = Math.max(0.08, 1 - dist / 75);
      this.sound.playShot(shot.weaponId, atten * 0.65);
    }

    this.effects.spawnTracer(
      tracerStart,
      shot.hitPoint,
      def.tracerColor,
      Boolean(shot.hitPlayerId)
    );
  }

  handleGrenadeExplode(blast: GrenadeExplodeBroadcast): void {
    this.effects.spawnExplosion(blast.pos, blast.radius);
    const dx = blast.pos.x - this.controller.pos.x;
    const dz = blast.pos.z - this.controller.pos.z;
    const dist = Math.sqrt(dx * dx + dz * dz);
    const atten = Math.max(0.15, 1 - dist / 85);
    this.sound.playExplosion(atten);
  }

  private getDeadCameraTarget(now: number): DeadCameraTarget | null {
    if (!this.latestSnapshot) return null;

    // Update killer live position if available
    if (this.lastKillerId) {
      const killer = this.latestSnapshot.players.find((p) => p.id === this.lastKillerId);
      if (killer) {
        this.lastKillerPos = { x: killer.x, y: killer.y, z: killer.z };
      }
    }

    const showKillerCam = this.lastKillerPos !== null && now - this.diedAt < 3400;

    if (showKillerCam && this.lastKillerPos) {
      return { mode: 'killer', pos: this.lastKillerPos };
    }

    const teammate = this.latestSnapshot.players.find(
      (p: PlayerNetState) => p.id !== this.net.myId && p.team === this.myTeam && p.alive
    );
    if (teammate) {
      return {
        mode: 'spectate',
        pos: { x: teammate.x, y: teammate.y, z: teammate.z },
      };
    }
    if (this.lastKillerPos) {
      return { mode: 'killer', pos: this.lastKillerPos };
    }
    return null;
  }

  private clearRemotePlayers(): void {
    for (const rp of this.remotePlayers.values()) {
      this.sceneManager.scene.remove(rp.root);
      rp.dispose();
    }
    this.remotePlayers.clear();
  }

  private loop = (): void => {
    this.rafId = requestAnimationFrame(this.loop);
    const now = performance.now();
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameAt) / 1000));
    this.lastFrameAt = now;

    if (this.active) {
      const deadCam = !this.controller.alive ? this.getDeadCameraTarget(now) : null;
      const local = this.controller.update(dt, deadCam);

      if (this.viewModel) {
        this.viewModel.setWeapon(local.weaponId);
        this.viewModel.strafeInput = this.controller.strafeInput;
        this.viewModel.update(
          dt,
          local.isMoving,
          local.isSprinting,
          local.isAds,
          local.isReloading,
          local.alive,
          local.crouching,
          this.controller.grounded,
          this.controller.velY,
          local.reloadProgress
        );
      }

      for (const rp of this.remotePlayers.values()) {
        rp.update(dt);
      }
      this.effects.update(dt);

      // Send local state at ~25 Hz
      if (now - this.lastNetSendAt >= 40) {
        this.lastNetSendAt = now;
        this.net.sendMove({
          x: local.pos.x,
          y: local.pos.y,
          z: local.pos.z,
          yaw: local.yaw,
          pitch: local.pitch,
          crouching: local.crouching,
          weaponId: local.weaponId,
          animState: local.animState,
          clientTime: Date.now(),
        });
      }

      this.onHudUpdate?.(local, this.latestSnapshot);
      this.sceneManager.render();
    } else {
      // Static tactical studio backdrop + grounded squad showcase (no live 3D map clipping)
      const t = now * 0.001;
      const driftX = Math.sin(t * 0.26) * 0.32;
      const driftY = Math.sin(t * 0.42) * 0.04;
      this.sceneManager.camera.position.set(-0.35 + driftX, 1.88 + driftY, -6.4);
      this.sceneManager.camera.lookAt(-0.55 + driftX * 0.2, 1.28, 0.2);
      for (const op of this.menuShowcaseOps) {
        op.update(dt);
      }
      if (this.viewModel) {
        this.viewModel.update(dt, false, false, false, false, false);
      }
      this.sceneManager.renderer.render(this.menuScene, this.sceneManager.camera);
    }
  };

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.sound.stopMapAmbient();
    this.clearRemotePlayers();
    for (const op of this.menuShowcaseOps) {
      this.menuScene.remove(op.root);
      op.dispose();
    }
    this.menuShowcaseOps = [];
    this.menuBackdropTex?.dispose();
    this.menuFloorTex?.dispose();
    this.controller.dispose();
    this.sceneManager.dispose();
  }
}
