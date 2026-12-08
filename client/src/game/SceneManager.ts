import * as THREE from 'three';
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
  private skyMesh: THREE.Mesh | null = null;
  private hemiLight: THREE.HemisphereLight;
  private sunLight: THREE.DirectionalLight;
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

    const fill = new THREE.DirectionalLight(0x93c5fd, 0.42);
    fill.position.set(-45, 28, 35);
    this.scene.add(fill);

    this.scene.add(this.environmentGroup);
    this.scene.add(this.mapGroup);

    this.applyMapEnvironment(getMap(DEFAULT_MAP_ID));
    window.addEventListener('resize', this.onResize);
  }

  private onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private applyMapEnvironment(map: MapDefinition): void {
    const t = map.theme;

    // Sky fog & lights
    this.scene.background = new THREE.Color(t.fogColor);
    this.scene.fog = new THREE.FogExp2(t.fogColor, t.fogDensity);
    this.hemiLight.color.setHex(t.hemiSky);
    this.hemiLight.groundColor.setHex(t.hemiGround);
    this.sunLight.color.setHex(t.sunColor);
    this.sunLight.intensity = t.sunIntensity;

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
    for (const [stop, color] of t.skyStops) {
      grad.addColorStop(stop, color);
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

    // Clear previous ground & walls
    this.environmentGroup.clear();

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
    ctx.lineWidth = map.id === 'ascent_station' ? 2 : 1;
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

    // Dynamic team spawn markers anchored to each map's actual spawn locations
    const aSpawn = map.spawnPoints.alpha[0].pos;
    const oSpawn = map.spawnPoints.omega[0].pos;
    const spawnRingGeo = new THREE.RingGeometry(5.2, 6.2, 36);

    const alphaPadRing = new THREE.Mesh(
      spawnRingGeo,
      new THREE.MeshBasicMaterial({ color: 0x17e6b2, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
    );
    alphaPadRing.rotation.x = -Math.PI / 2;
    alphaPadRing.position.set(aSpawn.x, 0.04, aSpawn.z);
    this.environmentGroup.add(alphaPadRing);

    const omegaPadRing = new THREE.Mesh(
      spawnRingGeo,
      new THREE.MeshBasicMaterial({ color: 0xff4655, side: THREE.DoubleSide, transparent: true, opacity: 0.5 })
    );
    omegaPadRing.rotation.x = -Math.PI / 2;
    omegaPadRing.position.set(oSpawn.x, 0.04, oSpawn.z);
    this.environmentGroup.add(omegaPadRing);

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
      metalness: map.id === 'mars_outpost' ? 0.3 : 0.08,
    });

    // Add stone cobblestone courtyard plaza in Mid for Ascent Village
    if (map.id === 'ascent_station') {
      const plaza = new THREE.Mesh(
        new THREE.PlaneGeometry(52, 62),
        new THREE.MeshStandardMaterial({ color: 0xc2b59b, roughness: 0.92 })
      );
      plaza.rotation.x = -Math.PI / 2;
      plaza.position.set(0, 0.02, 0);
      plaza.receiveShadow = true;
      this.environmentGroup.add(plaza);
    }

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
    if (this.currentMapId === mapId && this.mapGroup.children.length > 0) {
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
      group.position.set(z.position.x, 0.08, z.position.z);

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

  updateCaptureZones(mode: GameMode, zones: CaptureZoneState[]): void {
    const show = mode === 'domination';
    for (const z of zones) {
      const vis = this.zoneVisuals.get(z.id);
      if (!vis) continue;
      vis.group.visible = show;
      if (!show) continue;

      let color = 0xece8e1;
      if (z.contested) {
        color = 0xf5d061;
      } else if (z.owner === 'alpha' || z.progress > 20) {
        color = 0x17e6b2;
      } else if (z.owner === 'omega' || z.progress < -20) {
        color = 0xff4655;
      }
      vis.ringMat.color.setHex(color);
      vis.beamMat.color.setHex(color);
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
