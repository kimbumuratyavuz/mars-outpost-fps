import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { DEFAULT_MAP_ID, getMap, type MapDefinition } from '@shared/mapData';
import type { CaptureZoneState, GameMode, MapId } from '@shared/types';
import type { LoadedAssets } from './AssetLoader';

interface ZoneVisual {
  group: THREE.Group;
  ringMat: THREE.MeshBasicMaterial;
  beamMat: THREE.MeshBasicMaterial;
}

export class SceneManager {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;

  private zoneVisuals = new Map<string, ZoneVisual>();
  private mapGroup = new THREE.Group();
  private environmentGroup = new THREE.Group();
  private meshMapGroup = new THREE.Group();
  private lightsGroup = new THREE.Group();
  private gltfLoader = new GLTFLoader();
  private meshMapCache = new Map<string, THREE.Group>();
  private meshLoadVersion = 0;
  private skyMesh: THREE.Mesh | null = null;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
  private fillLight: THREE.DirectionalLight;
  private currentMapId: MapId | null = null;

  constructor(container: HTMLElement) {
    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.08,
      260
    );
    this.scene.add(this.camera);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;

    container.innerHTML = '';
    container.appendChild(this.renderer.domElement);

    // Core lights (colors updated per map theme)
    this.hemiLight = new THREE.HemisphereLight(0xffdfc8, 0x8f4324, 0.95);
    this.scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xfff1dc, 1.9);
    this.sunLight.position.set(55, 88, -38);
    this.sunLight.castShadow = true;
    this.sunLight.shadow.mapSize.width = 2048;
    this.sunLight.shadow.mapSize.height = 2048;
    this.sunLight.shadow.camera.near = 10;
    this.sunLight.shadow.camera.far = 230;
    this.sunLight.shadow.camera.left = -88;
    this.sunLight.shadow.camera.right = 88;
    this.sunLight.shadow.camera.top = 75;
    this.sunLight.shadow.camera.bottom = -75;
    this.sunLight.shadow.bias = -0.0005;
    this.scene.add(this.sunLight);

    this.fillLight = new THREE.DirectionalLight(0x93c5fd, 0.42);
    this.fillLight.position.set(-45, 28, 35);
    this.scene.add(this.fillLight);

    this.scene.add(this.environmentGroup);
    this.scene.add(this.meshMapGroup);
    this.scene.add(this.lightsGroup);
    this.scene.add(this.mapGroup);

    this.applyMapEnvironment(getMap(DEFAULT_MAP_ID));
    window.addEventListener('resize', this.onResize);
  }

  private parseColor(val: string | number | undefined, fallback: number): THREE.Color {
    if (typeof val === 'number' && Number.isFinite(val)) {
      return new THREE.Color(val);
    }
    if (typeof val === 'string' && val.trim().length > 0) {
      return new THREE.Color(val);
    }
    return new THREE.Color(fallback);
  }

  private resolveWebModelUrl(modelPath: string): string {
    if (modelPath.startsWith('res://')) {
      return '/' + modelPath.slice('res://'.length);
    }
    return modelPath.startsWith('/') || modelPath.startsWith('http')
      ? modelPath
      : '/' + modelPath;
  }

  private onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private applyMapEnvironment(map: MapDefinition): void {
    const t = map.theme;

    // Sky fog, ACES exposure & lights
    const fogColor = this.parseColor(t.fogColor, 0xd97d54);
    this.scene.background = fogColor;
    this.scene.fog = new THREE.FogExp2(fogColor.getHex(), t.fogDensity);
    this.hemiLight.color.setHex(t.hemiSky);
    this.hemiLight.groundColor.setHex(t.hemiGround);
    this.hemiLight.intensity = t.ambientEnergy !== undefined ? Math.max(0.25, t.ambientEnergy * 1.65) : 0.95;
    this.sunLight.color.copy(this.parseColor(t.sunColor, 0xfff1dc));
    this.sunLight.intensity = t.sunIntensity * 1.35;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = t.tonemapExposure ?? 1.08;

    // Position directional sun from pitch/yaw degrees
    const pitchRad = THREE.MathUtils.degToRad(t.sunPitchDeg ?? -48);
    const yawRad = THREE.MathUtils.degToRad(t.sunYawDeg ?? 34);
    const dist = 110;
    const elev = Math.max(0.18, Math.sin(Math.abs(pitchRad)));
    const horiz = Math.cos(Math.abs(pitchRad));
    this.sunLight.position.set(
      Math.sin(yawRad) * horiz * dist,
      elev * dist,
      Math.cos(yawRad) * horiz * dist
    );

    // Replace sky gradient dome
    if (this.skyMesh) {
      this.scene.remove(this.skyMesh);
      this.skyMesh.geometry.dispose();
      const mat = this.skyMesh.material as THREE.MeshBasicMaterial;
      mat.map?.dispose();
      mat.dispose();
    }

    const skyCanvas = document.createElement('canvas');
    skyCanvas.width = 4;
    skyCanvas.height = 256;
    const sCtx = skyCanvas.getContext('2d')!;
    const grad = sCtx.createLinearGradient(0, 0, 0, 256);
    if (t.skyStops && t.skyStops.length >= 2) {
      for (const [stop, color] of t.skyStops) {
        grad.addColorStop(stop, color);
      }
    } else {
      grad.addColorStop(0, t.skyTopColor ?? '#2a6bb8');
      grad.addColorStop(0.55, t.skyHorizonColor ?? '#ebd3b3');
      grad.addColorStop(1, t.groundBottomColor ?? '#86684a');
    }
    sCtx.fillStyle = grad;
    sCtx.fillRect(0, 0, 4, 256);

    const skyTex = new THREE.CanvasTexture(skyCanvas);
    skyTex.colorSpace = THREE.SRGBColorSpace;
    this.skyMesh = new THREE.Mesh(
      new THREE.SphereGeometry(220, 24, 16),
      new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
    );
    this.scene.add(this.skyMesh);

    // Per-map point / spot lights
    this.lightsGroup.clear();
    if (map.lights && map.lights.length > 0) {
      for (const ldef of map.lights) {
        const col = this.parseColor(ldef.color, 0xffcf86);
        const energy = (ldef.energy ?? 2.0) * 8.0;
        const range = ldef.range ?? 14.0;
        const decay = ldef.attenuation ?? 1.5;
        if (ldef.type === 'spot') {
          const sl = new THREE.SpotLight(
            col,
            energy,
            range,
            THREE.MathUtils.degToRad((ldef.spotAngle ?? 52) * 0.5),
            0.35,
            decay
          );
          sl.position.set(ldef.position[0], ldef.position[1], ldef.position[2]);
          sl.castShadow = !!ldef.shadow;
          if (ldef.direction) {
            sl.target.position.set(
              ldef.position[0] + ldef.direction[0],
              ldef.position[1] + ldef.direction[1],
              ldef.position[2] + ldef.direction[2]
            );
            this.lightsGroup.add(sl.target);
          }
          this.lightsGroup.add(sl);
        } else {
          const pl = new THREE.PointLight(col, energy, range, decay);
          pl.position.set(ldef.position[0], ldef.position[1], ldef.position[2]);
          pl.castShadow = !!ldef.shadow;
          this.lightsGroup.add(pl);
        }
      }
    }

    // Clear previous ground, walls & mesh map
    this.environmentGroup.clear();
    this.meshMapGroup.clear();

    // Dynamic team spawn markers anchored to each map's actual spawn locations
    const aSpawn = map.spawnPoints.alpha[0]?.pos;
    const oSpawn = map.spawnPoints.omega[0]?.pos;
    const spawnRingGeo = new THREE.RingGeometry(4.4, 5.2, 36);
    if (aSpawn) {
      const alphaPadRing = new THREE.Mesh(
        spawnRingGeo,
        new THREE.MeshBasicMaterial({ color: 0x17e6b2, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
      );
      alphaPadRing.rotation.x = -Math.PI / 2;
      alphaPadRing.position.set(aSpawn.x, (aSpawn.y ?? 0) + 0.05, aSpawn.z);
      this.environmentGroup.add(alphaPadRing);
    }
    if (oSpawn) {
      const omegaPadRing = new THREE.Mesh(
        spawnRingGeo,
        new THREE.MeshBasicMaterial({ color: 0xff4655, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
      );
      omegaPadRing.rotation.x = -Math.PI / 2;
      omegaPadRing.position.set(oSpawn.x, (oSpawn.y ?? 0) + 0.05, oSpawn.z);
      this.environmentGroup.add(omegaPadRing);
    }

    // If GLB mesh map is configured, load it asynchronously (falling back to procedural if unavailable)
    if (map.meshMap && map.modelPath) {
      this.loadMeshMap(map);
      return;
    }

    this.buildProceduralFallback(map);
  }

  private loadMeshMap(map: MapDefinition): void {
    const version = ++this.meshLoadVersion;
    const url = this.resolveWebModelUrl(map.modelPath!);

    const attachScene = (template: THREE.Group) => {
      if (version !== this.meshLoadVersion) return;
      this.meshMapGroup.clear();
      const root = template.clone(true);
      const sketchfabNode = root.getObjectByName('Sketchfab_model');
      const flipYZ = map.modelFlipYZ ?? !!sketchfabNode;
      const s = map.modelScale ?? 1.0;
      const off = map.modelOffset ?? { x: 0, y: 0, z: 0 };

      if (flipYZ) {
        const target = sketchfabNode ?? (root.children.length === 1 ? root.children[0] : root);
        target.scale.set(s, -s, -s);
        target.position.set(off.x, off.y, off.z);
      } else {
        root.scale.setScalar(s);
        root.position.set(off.x, off.y, off.z);
      }

      root.traverse((obj) => {
        if ((obj as THREE.Mesh).isMesh) {
          const mesh = obj as THREE.Mesh;
          mesh.castShadow = true;
          mesh.receiveShadow = true;
          if (flipYZ) {
            const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
            for (const mat of mats) {
              if (mat) mat.side = THREE.DoubleSide;
            }
          }
        }
      });

      this.meshMapGroup.add(root);
    };

    const cached = this.meshMapCache.get(url);
    if (cached) {
      attachScene(cached);
      return;
    }

    this.gltfLoader
      .loadAsync(url)
      .then((gltf) => {
        this.meshMapCache.set(url, gltf.scene);
        attachScene(gltf.scene);
      })
      .catch((err) => {
        if (version !== this.meshLoadVersion) return;
        console.warn(`SceneManager: GLB map ${url} failed to load, falling back to procedural geometry`, err);
        this.buildProceduralFallback(map);
      });
  }

  private buildProceduralFallback(map: MapDefinition): void {
    const t = map.theme;

    // Procedural themed ground plane
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 512;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = t.groundBase;
    ctx.fillRect(0, 0, 512, 512);

    for (let i = 0; i < 550; i++) {
      const x = Math.random() * 512;
      const y = Math.random() * 512;
      const r = 4 + Math.random() * 22;
      ctx.fillStyle = Math.random() > 0.5 ? t.groundDetailA : t.groundDetailB;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = t.gridColor;
    ctx.lineWidth = 1;
    for (let g = 0; g <= 512; g += 64) {
      ctx.beginPath();
      ctx.moveTo(g, 0);
      ctx.lineTo(g, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, g);
      ctx.lineTo(512, g);
      ctx.stroke();
    }

    const groundTex = new THREE.CanvasTexture(c);
    groundTex.colorSpace = THREE.SRGBColorSpace;
    groundTex.wrapS = THREE.RepeatWrapping;
    groundTex.wrapT = THREE.RepeatWrapping;
    groundTex.repeat.set(22, 18);

    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 300),
      new THREE.MeshStandardMaterial({
        map: groundTex,
        roughness: 0.9,
        metalness: 0.04,
      })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.receiveShadow = true;
    this.environmentGroup.add(ground);

    // Subtle painted site outlines on the floor for named Site regions
    for (const reg of map.regions) {
      if (!reg.isSite) continue;
      const rw = Math.min(20, (reg.maxX - reg.minX) * 0.55);
      const rd = Math.min(18, (reg.maxZ - reg.minZ) * 0.55);
      const cx = (reg.minX + reg.maxX) / 2;
      const cz = (reg.minZ + reg.maxZ) / 2;
      const borderMat = new THREE.MeshBasicMaterial({
        color: 0xece8e1,
        transparent: true,
        opacity: 0.22,
      });
      const edges: [number, number, number, number][] = [
        [cx, cz - rd / 2, rw, 0.35],
        [cx, cz + rd / 2, rw, 0.35],
        [cx - rw / 2, cz, 0.35, rd],
        [cx + rw / 2, cz, 0.35, rd],
      ];
      for (const [ex, ez, ew, ed] of edges) {
        const line = new THREE.Mesh(new THREE.PlaneGeometry(ew, ed), borderMat);
        line.rotation.x = -Math.PI / 2;
        line.position.set(ex, 0.03, ez);
        this.environmentGroup.add(line);
      }
    }

    // Perimeter & Interior Architectural Walls (themed per map)
    const wallMatPrimary = new THREE.MeshStandardMaterial({
      color: t.wallColor,
      roughness: 0.86,
      metalness: 0.06,
    });
    const wallMatSecondary = new THREE.MeshStandardMaterial({
      color: t.wallSecondaryColor,
      roughness: 0.84,
      metalness: 0.1,
    });
    const wallMatDark = new THREE.MeshStandardMaterial({
      color: t.wallDarkColor,
      roughness: 0.72,
      metalness: 0.22,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: t.wallCapColor,
      roughness: 0.65,
      metalness: 0.08,
    });

    const addWall = (
      x: number,
      z: number,
      w: number,
      h: number,
      d: number,
      mat: THREE.Material = wallMatPrimary
    ) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
      m.position.set(x, h / 2, z);
      m.castShadow = true;
      m.receiveShadow = true;
      this.environmentGroup.add(m);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.36, d + 0.22), trimMat);
      cap.position.set(x, h + 0.16, z);
      this.environmentGroup.add(cap);
    };

    // Build all interior architectural corridor & compound walls
    for (const w of map.walls) {
      const mat =
        w.accent === 'dark'
          ? wallMatDark
          : w.accent === 'secondary'
          ? wallMatSecondary
          : wallMatPrimary;
      addWall(w.x, w.z, w.w, w.h, w.d, mat);
    }

    // Outer perimeter border walls
    const hx = map.arenaHalfX;
    const hz = map.arenaHalfZ;
    const h = 5.4;
    const wt = 2.6;
    addWall(-hx - wt / 2, 0, wt, h, hz * 2 + wt * 2, wallMatPrimary);
    addWall(hx + wt / 2, 0, wt, h, hz * 2 + wt * 2, wallMatPrimary);
    addWall(0, -hz - wt / 2, hx * 2, h, wt, wallMatPrimary);
    addWall(0, hz + wt / 2, hx * 2, h, wt, wallMatPrimary);
  }

  buildMap(assets: LoadedAssets, mapId: MapId = DEFAULT_MAP_ID): void {
    if (
      this.currentMapId === mapId &&
      (this.mapGroup.children.length > 0 || this.meshMapGroup.children.length > 0)
    ) {
      return;
    }
    this.currentMapId = mapId;
    const map = getMap(mapId);

    this.applyMapEnvironment(map);
    this.mapGroup.clear();

    for (const prop of map.props) {
      const base = assets.mapModels.get(prop.model);
      if (!base) continue;
      const clone = base.clone(true);
      clone.position.set(prop.position[0], prop.position[1], prop.position[2]);
      if (prop.rotationY) {
        clone.rotation.y = prop.rotationY;
      }
      if (Array.isArray(prop.scale)) {
        clone.scale.set(prop.scale[0], prop.scale[1], prop.scale[2]);
      } else {
        clone.scale.setScalar(prop.scale);
      }
      this.mapGroup.add(clone);
    }

    this.buildCaptureZoneVisuals(map);
  }

  private buildCaptureZoneVisuals(map: MapDefinition): void {
    for (const v of this.zoneVisuals.values()) {
      this.scene.remove(v.group);
    }
    this.zoneVisuals.clear();

    for (const z of map.captureZones) {
      const group = new THREE.Group();
      group.position.set(z.position.x, (z.position.y ?? 0) + 0.08, z.position.z);

      const ringGeo = new THREE.RingGeometry(z.radius - 0.35, z.radius, 48);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xece8e1,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.72,
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.rotation.x = -Math.PI / 2;
      group.add(ring);

      const beamGeo = new THREE.CylinderGeometry(z.radius * 0.14, z.radius * 0.25, 11, 16, 1, true);
      const beamMat = new THREE.MeshBasicMaterial({
        color: 0xece8e1,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      });
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 5.5;
      group.add(beam);

      const badgeTex = this.createZoneBadgeTexture(z.id);
      const badge = new THREE.Sprite(
        new THREE.SpriteMaterial({ map: badgeTex, transparent: true, depthTest: false })
      );
      badge.position.set(0, 4.2, 0);
      badge.scale.set(1.6, 1.6, 1);
      group.add(badge);

      group.visible = false;
      this.scene.add(group);
      this.zoneVisuals.set(z.id, { group, ringMat, beamMat });
    }
  }

  private createZoneBadgeTexture(letter: string): THREE.CanvasTexture {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d')!;
    ctx.fillStyle = 'rgba(15, 25, 35, 0.88)';
    ctx.beginPath();
    ctx.arc(64, 64, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ece8e1';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.fillStyle = '#ece8e1';
    ctx.font = 'bold 64px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(letter, 64, 68);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  updateCaptureZones(mode: GameMode, _zones: CaptureZoneState[]): void {
    const isBomb = mode === 'bomb';
    for (const [zid, vis] of this.zoneVisuals.entries()) {
      const show = isBomb && (zid === 'A' || zid === 'B');
      vis.group.visible = show;
      if (show) {
        vis.ringMat.color.setHex(0xffb020);
        vis.beamMat.color.setHex(0xffb020);
      }
    }
  }

  render(): void {
    this.renderer.render(this.scene, this.camera);
  }

  dispose(): void {
    window.removeEventListener('resize', this.onResize);
    this.renderer.dispose();
  }
}
