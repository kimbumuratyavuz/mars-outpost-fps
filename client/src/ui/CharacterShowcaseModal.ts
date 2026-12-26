import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

export interface CharacterCatalogEntry {
  id: string;
  name: string;
  team: 'omega' | 'alpha';
  teamLabel: string;
  path: string;
}

export const CHARACTER_CATALOG: CharacterCatalogEntry[] = [
  { id: 'ct_1', name: 'Asker (CT-1)', team: 'omega', teamLabel: 'OMEGA · CT', path: '/assets/characters/ct_1.glb' },
  { id: 'ct_2', name: 'JÖH (CT-2)', team: 'omega', teamLabel: 'OMEGA · CT', path: '/assets/characters/ct_2.glb' },
  { id: 'ct_3', name: 'PÖH (CT-3)', team: 'omega', teamLabel: 'OMEGA · CT', path: '/assets/characters/ct_3.glb' },
  { id: 'ct_4', name: 'SAT Komando (CT-4)', team: 'omega', teamLabel: 'OMEGA · CT', path: '/assets/characters/ct_4.glb' },
  { id: 't_1', name: 'Savaşçı (T-1)', team: 'alpha', teamLabel: 'ALPHA · TERÖRİST', path: '/assets/characters/t_1.glb' },
  { id: 't_2', name: 'Öncü (T-2)', team: 'alpha', teamLabel: 'ALPHA · TERÖRİST', path: '/assets/characters/t_2.glb' },
  { id: 't_3', name: 'Kadın Operatör (T-3)', team: 'alpha', teamLabel: 'ALPHA · TERÖRİST', path: '/assets/characters/t_3.glb' },
];

export class CharacterShowcaseModal {
  private overlay: HTMLElement;
  private listEl: HTMLElement;
  private stageEl: HTMLElement;
  private nameEl: HTMLElement;
  private teamEl: HTMLElement;

  private renderer: THREE.WebGLRenderer | null = null;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(38, 1, 0.05, 50);
  private pivot = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private clock = new THREE.Clock();
  private loader = new GLTFLoader();
  private cache = new Map<string, { scene: THREE.Group; animations: THREE.AnimationClip[] }>();
  private rafId: number | null = null;

  private isOpen = false;
  private currentId = '';
  private yaw = 0.25;
  private pitch = 0.08;
  private targetYaw = 0.25;
  private targetPitch = 0.08;
  private zoom = 2.85;
  private targetZoom = 2.85;
  private dragging = false;
  private lastX = 0;
  private lastY = 0;
  private idleSec = 0;

  constructor() {
    this.overlay = document.getElementById('characters-modal') as HTMLElement;
    this.listEl = document.getElementById('characters-list') as HTMLElement;
    this.stageEl = document.getElementById('characters-stage') as HTMLElement;
    this.nameEl = document.getElementById('char-preview-name') as HTMLElement;
    this.teamEl = document.getElementById('char-preview-team') as HTMLElement;

    this.setupScene();
    this.renderList();
    this.bindEvents();
  }

  private setupScene(): void {
    this.scene.background = new THREE.Color(0x0b121b);
    this.scene.add(new THREE.AmbientLight(0xc7dcf4, 0.85));

    const key = new THREE.DirectionalLight(0xfff3de, 1.8);
    key.position.set(2.5, 4.0, 3.0);
    this.scene.add(key);

    const rim = new THREE.DirectionalLight(0x38bdf8, 1.1);
    rim.position.set(-2.5, 2.0, -3.0);
    this.scene.add(rim);

    const fill = new THREE.DirectionalLight(0xe2e8f0, 0.6);
    fill.position.set(0, -1.5, 2.5);
    this.scene.add(fill);

    const ringGeo = new THREE.CylinderGeometry(0.72, 0.76, 0.04, 48);
    const ringMat = new THREE.MeshStandardMaterial({
      color: 0x172436,
      metalness: 0.65,
      roughness: 0.35,
      emissive: 0x0ea5e9,
      emissiveIntensity: 0.28,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.y = -0.02;
    this.scene.add(ring);

    this.pivot.position.y = 0.92;
    this.scene.add(this.pivot);
  }

  private ensureRenderer(): void {
    if (this.renderer) return;
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.stageEl.prepend(this.renderer.domElement);
    this.resize();
  }

  private resize = (): void => {
    if (!this.renderer || !this.isOpen) return;
    const w = Math.max(200, this.stageEl.clientWidth);
    const h = Math.max(200, this.stageEl.clientHeight);
    this.renderer.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  };

  private renderList(): void {
    this.listEl.innerHTML = '';
    const groups: Array<{ title: string; cls: string; items: CharacterCatalogEntry[] }> = [
      { title: 'OMEGA TİMİ (CT)', cls: 'omega', items: CHARACTER_CATALOG.filter((c) => c.team === 'omega') },
      { title: 'ALPHA TİMİ (TERÖRİST)', cls: 'alpha', items: CHARACTER_CATALOG.filter((c) => c.team === 'alpha') },
    ];
    for (const g of groups) {
      const hdr = document.createElement('div');
      hdr.className = `char-group-title ${g.cls}`;
      hdr.textContent = g.title;
      this.listEl.appendChild(hdr);

      for (const entry of g.items) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'char-list-btn';
        btn.dataset.charId = entry.id;
        btn.textContent = entry.name;
        btn.addEventListener('click', () => void this.selectCharacter(entry.id));
        this.listEl.appendChild(btn);
      }
    }
  }

  private bindEvents(): void {
    document.getElementById('btn-characters-close')?.addEventListener('click', () => this.close());
    window.addEventListener('resize', this.resize);

    this.stageEl.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.idleSec = 0;
      this.stageEl.setPointerCapture(e.pointerId);
    });
    this.stageEl.addEventListener('pointermove', (e) => {
      if (!this.dragging) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      this.idleSec = 0;
      this.targetYaw += dx * 0.0085;
      this.targetPitch = Math.max(-0.55, Math.min(0.75, this.targetPitch + dy * 0.0065));
    });
    const endDrag = () => {
      this.dragging = false;
    };
    this.stageEl.addEventListener('pointerup', endDrag);
    this.stageEl.addEventListener('pointercancel', endDrag);
    this.stageEl.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.targetZoom = Math.max(1.55, Math.min(4.4, this.targetZoom + Math.sign(e.deltaY) * 0.22));
    }, { passive: false });
  }

  open(defaultId = 'ct_1'): void {
    this.isOpen = true;
    this.overlay.classList.add('visible');
    this.ensureRenderer();
    this.resize();
    this.clock.start();
    void this.selectCharacter(defaultId);
    if (this.rafId === null) {
      this.tick();
    }
  }

  close(): void {
    this.isOpen = false;
    this.overlay.classList.remove('visible');
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  async selectCharacter(charId: string): Promise<void> {
    const entry = CHARACTER_CATALOG.find((c) => c.id === charId) ?? CHARACTER_CATALOG[0];
    this.currentId = entry.id;
    this.nameEl.textContent = entry.name;
    this.teamEl.textContent = entry.teamLabel;
    this.teamEl.className = `char-preview-team ${entry.team}`;

    this.listEl.querySelectorAll<HTMLButtonElement>('.char-list-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.charId === entry.id);
    });

    this.targetYaw = 0.25;
    this.targetPitch = 0.08;
    this.yaw = 0.25;
    this.pitch = 0.08;
    this.targetZoom = 2.85;
    this.zoom = 2.85;
    this.idleSec = 0;

    let asset = this.cache.get(entry.id);
    if (!asset) {
      const gltf = await this.loader.loadAsync(entry.path);
      asset = { scene: gltf.scene, animations: gltf.animations };
      this.cache.set(entry.id, asset);
    }
    if (this.currentId !== entry.id) return;

    this.pivot.clear();
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer = null;
    }

    const model = asset.scene;
    model.position.set(0, -0.92, 0);
    this.pivot.add(model);

    const idle = asset.animations.find((a) => a.name === 'Idle_Stand')
      ?? asset.animations.find((a) => a.name === 'Walking')
      ?? asset.animations[0];
    if (idle) {
      this.mixer = new THREE.AnimationMixer(model);
      this.mixer.clipAction(idle).play();
    }
  }

  private tick = (): void => {
    if (!this.isOpen) return;
    this.rafId = requestAnimationFrame(this.tick);
    const dt = Math.min(0.05, this.clock.getDelta());
    if (this.mixer) this.mixer.update(dt);

    this.idleSec += dt;
    if (!this.dragging && this.idleSec > 2.0) {
      this.targetYaw += dt * 0.35;
    }

    this.yaw += (this.targetYaw - this.yaw) * Math.min(1, dt * 14);
    this.pitch += (this.targetPitch - this.pitch) * Math.min(1, dt * 14);
    this.zoom += (this.targetZoom - this.zoom) * Math.min(1, dt * 12);

    this.pivot.rotation.set(this.pitch, this.yaw, 0);
    this.camera.position.set(0, 0.92, this.zoom);
    this.camera.lookAt(0, 0.92, 0);

    this.renderer?.render(this.scene, this.camera);
  };
}
