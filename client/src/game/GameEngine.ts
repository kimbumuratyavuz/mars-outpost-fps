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

    // Start background menu camera orbit immediately so Mars base is visible behind menus!
    this.lastFrameAt = performance.now();
    this.loop();
  }

  setMap(mapId: MapId): void {
    this.currentMapId = mapId;
    this.controller.mapId = mapId;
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
    } else {
      // Cinematic orbit over the active map while in Home/Lobby screens
      const angle = now * 0.00012;
      this.sceneManager.camera.position.set(
        Math.cos(angle) * 62,
        36,
        Math.sin(angle) * 48
      );
      this.sceneManager.camera.lookAt(0, 2, 0);
      if (this.viewModel) {
        this.viewModel.update(dt, false, false, false, false, false);
      }
    }

    this.sceneManager.render();
  };

  dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.sound.stopMapAmbient();
    this.clearRemotePlayers();
    this.controller.dispose();
    this.sceneManager.dispose();
  }
}
