import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { MTLLoader } from 'three/examples/jsm/loaders/MTLLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MAP_LIST } from '@shared/mapData';
import { ALL_WEAPON_IDS, WEAPONS } from '@shared/weapons';
import type { TeamId, WeaponId } from '@shared/types';

export interface LoadedAssets {
  characterScene: THREE.Group;
  agentModels: { alpha: THREE.Group[]; omega: THREE.Group[] };
  characterTexture: THREE.Texture;
  animations: Record<string, THREE.AnimationClip>;
  mapModels: Map<string, THREE.Group>;
  weaponModels: Map<WeaponId, THREE.Group>;
  weaponThumbnails: Map<WeaponId, string>;
  weaponTexture: THREE.Texture;
}

const ANIM_FILES = [
  '/assets/animations/Rig_Medium_General.glb',
  '/assets/animations/Rig_Medium_MovementBasic.glb',
  '/assets/animations/Rig_Medium_MovementAdvanced.glb',
  '/assets/animations/Rig_Medium_CombatRanged.glb',
];

export class AssetLoader {
  private gltfLoader = new GLTFLoader();
  private fbxLoader = new FBXLoader();
  private texLoader = new THREE.TextureLoader();
  private cached: LoadedAssets | null = null;
  private loadingPromise: Promise<LoadedAssets> | null = null;

  async loadAll(onProgress?: (pct: number, label: string) => void): Promise<LoadedAssets> {
    if (this.cached) return this.cached;
    if (this.loadingPromise) return this.loadingPromise;

    this.loadingPromise = this.doLoadAll(onProgress);
    this.cached = await this.loadingPromise;
    return this.cached;
  }

  private async doLoadAll(
    onProgress?: (pct: number, label: string) => void
  ): Promise<LoadedAssets> {
    const uniqueMapModels = Array.from(
      new Set(MAP_LIST.flatMap((m) => m.props.map((p) => p.model)))
    );
    const totalTasks = 2 + ANIM_FILES.length + uniqueMapModels.length + ALL_WEAPON_IDS.length;
    let done = 0;

    const bump = (label: string) => {
      done++;
      onProgress?.(Math.min(100, Math.round((done / totalTasks) * 100)), label);
    };

    // 1. Load textures
    const [characterTexture, weaponTexture] = await Promise.all([
      this.texLoader.loadAsync('/assets/characters/mannequin_texture.png'),
      this.texLoader.loadAsync('/assets/weapons/T_Weapons.png'),
    ]);
    characterTexture.colorSpace = THREE.SRGBColorSpace;
    characterTexture.flipY = false;

    weaponTexture.colorSpace = THREE.SRGBColorSpace;
    weaponTexture.magFilter = THREE.NearestFilter;
    weaponTexture.minFilter = THREE.LinearFilter;
    bump('Dokular yüklendi');

    // 2. Load Mannequin character + 6 Stylized Valorant/Fortnite Blender Agents
    const charGltf = await this.gltfLoader.loadAsync('/assets/characters/Mannequin_Medium.glb');
    const characterScene = charGltf.scene;
    characterScene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });
    const loadAgent = async (url: string): Promise<THREE.Group | null> => {
      try {
        const g = await this.gltfLoader.loadAsync(url);
        g.scene.traverse((o) => {
          if ((o as THREE.Mesh).isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
          }
        });
        g.scene.userData.animations = g.animations ?? [];
        return g.scene;
      } catch {
        return null;
      }
    };
    const [a1, a2, a3, o1, o2, o3, o4] = await Promise.all([
      loadAgent('/assets/characters/t_1.glb'),
      loadAgent('/assets/characters/t_2.glb'),
      loadAgent('/assets/characters/t_3.glb'),
      loadAgent('/assets/characters/ct_1.glb'),
      loadAgent('/assets/characters/ct_2.glb'),
      loadAgent('/assets/characters/ct_3.glb'),
      loadAgent('/assets/characters/ct_4.glb'),
    ]);
    const agentModels = {
      alpha: [a1, a2, a3].filter((x): x is THREE.Group => x !== null),
      omega: [o1, o2, o3, o4].filter((x): x is THREE.Group => x !== null),
    };
    bump('Gerçekçi operatör karakterleri yüklendi');

    // 3. Load Animation packs
    const animations: Record<string, THREE.AnimationClip> = {};
    for (const url of ANIM_FILES) {
      const gltf = await this.gltfLoader.loadAsync(url);
      for (const clip of gltf.animations) {
        animations[clip.name] = clip;
      }
      bump('Animasyon paketleri yükleniyor');
    }

    // 4. Load unique map models across all 3 maps (glTF from 12 + OBJ/MTL from 14)
    const mapModels = new Map<string, THREE.Group>();
    await Promise.all(
      uniqueMapModels.map(async (modelName) => {
        if (modelName.endsWith('.obj')) {
          const basePath = '/assets/village/';
          const fileName = modelName.replace(/^village\//, '');
          const mtlName = fileName.replace(/\.obj$/i, '.mtl');
          const mtlLoader = new MTLLoader();
          mtlLoader.setPath(basePath);
          const materials = await mtlLoader.loadAsync(mtlName);
          materials.preload();

          const objLoader = new OBJLoader();
          objLoader.setMaterials(materials);
          objLoader.setPath(basePath);
          const obj = await objLoader.loadAsync(fileName);
          obj.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const mesh = child as THREE.Mesh;
              mesh.castShadow = true;
              mesh.receiveShadow = true;
              // Convert Phong materials to crisp matte low-poly StandardMaterial
              const toStd = (m: THREE.Material) => {
                const p = m as THREE.MeshPhongMaterial;
                return new THREE.MeshStandardMaterial({
                  color: p.color ? p.color.clone() : new THREE.Color(0xcccccc),
                  roughness: 0.78,
                  metalness: 0.05,
                });
              };
              if (Array.isArray(mesh.material)) {
                mesh.material = mesh.material.map(toStd);
              } else if (mesh.material) {
                mesh.material = toStd(mesh.material);
              }
            }
          });
          mapModels.set(modelName, obj);
        } else {
          const gltf = await this.gltfLoader.loadAsync(`/assets/space/${modelName}`);
          gltf.scene.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              obj.castShadow = true;
              obj.receiveShadow = true;
            }
          });
          mapModels.set(modelName, gltf.scene);
        }
        bump(`Harita modülü: ${modelName}`);
      })
    );

    // 5. Load all 8 FBX weapons from Desktop/13 and normalize their orientation/bounds
    const weaponModels = new Map<WeaponId, THREE.Group>();
    await Promise.all(
      ALL_WEAPON_IDS.map(async (wId) => {
        const def = WEAPONS[wId];
        const rawFbx = await this.fbxLoader.loadAsync(def.fbxFile);
        const normalized = this.normalizeWeaponFBX(rawFbx, weaponTexture);
        weaponModels.set(wId, normalized);
        bump(`Silah modeli: ${def.shortName}`);
      })
    );

    // 6. Render crisp 3D studio thumbnails for every FBX weapon
    const weaponThumbnails = this.generateWeaponThumbnails(weaponModels);

    return {
      characterScene,
      agentModels,
      characterTexture,
      animations,
      mapModels,
      weaponModels,
      weaponThumbnails,
      weaponTexture,
    };
  }

  private generateWeaponThumbnails(
    weaponModels: Map<WeaponId, THREE.Group>
  ): Map<WeaponId, string> {
    const thumbs = new Map<WeaponId, string>();
    const width = 320;
    const height = 148;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        alpha: true,
        antialias: true,
        preserveDrawingBuffer: true,
      });
      renderer.setSize(width, height, false);
      renderer.setPixelRatio(1);
      renderer.setClearColor(0x000000, 0);
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.2;

      const scene = new THREE.Scene();
      const ambient = new THREE.AmbientLight(0xffffff, 1.0);
      scene.add(ambient);

      const keyLight = new THREE.DirectionalLight(0xfff4e6, 2.2);
      keyLight.position.set(2.5, 3.0, 3.2);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.3);
      rimLight.position.set(-2.8, 1.5, -2.0);
      scene.add(rimLight);

      const fillLight = new THREE.DirectionalLight(0xf97316, 0.85);
      fillLight.position.set(0.5, -2.0, 2.0);
      scene.add(fillLight);

      const camera = new THREE.PerspectiveCamera(30, width / height, 0.05, 20);

      for (const [wId, baseModel] of weaponModels.entries()) {
        const clone = baseModel.clone(true);
        // Classic 3/4 side profile pointing right ->
        clone.rotation.set(0.14, -Math.PI * 0.56, 0.05);
        scene.add(clone);
        clone.updateMatrixWorld(true);

        // Auto-fit camera tightly to the rotated weapon bounds
        const box = new THREE.Box3().setFromObject(clone);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const fovRad = THREE.MathUtils.degToRad(camera.fov);
        const fitH = size.y / (2 * Math.tan(fovRad / 2));
        const fitW = size.x / (2 * Math.tan(fovRad / 2) * camera.aspect);
        const dist = Math.max(fitH, fitW) * 1.24 + size.z * 0.55;

        camera.position.set(center.x, center.y + size.y * 0.06, center.z + dist);
        camera.lookAt(center);
        camera.updateProjectionMatrix();

        renderer.render(scene, camera);
        thumbs.set(wId, renderer.domElement.toDataURL('image/png'));
        scene.remove(clone);
      }
    } catch (err) {
      console.warn('Silah önizleme oluşturulamadı:', err);
    } finally {
      if (renderer) {
        renderer.dispose();
        renderer.forceContextLoss();
      }
    }

    return thumbs;
  }

  /**
   * Normalizes an imported FBX weapon so that:
   * - Its material cleanly uses T_Weapons.png
   * - Its longest horizontal axis points forward (-Z)
   * - Its unit length is exactly 1.0m centered around origin
   */
  private normalizeWeaponFBX(
    rawFbx: THREE.Group,
    weaponTexture: THREE.Texture
  ): THREE.Group {
    const wrapper = new THREE.Group();
    const weaponMat = new THREE.MeshStandardMaterial({
      map: weaponTexture,
      roughness: 0.45,
      metalness: 0.25,
    });

    rawFbx.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const mesh = obj as THREE.Mesh;
        mesh.material = weaponMat;
        mesh.castShadow = true;
        mesh.receiveShadow = true;
      }
    });

    // Compute raw bounds
    rawFbx.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rawFbx);
    const size = new THREE.Vector3();
    const center = new THREE.Vector3();
    box.getSize(size);
    box.getCenter(center);

    const maxDim = Math.max(size.x, size.y, size.z, 0.001);
    const scale = 1.0 / maxDim;

    // Recenter raw model
    rawFbx.position.set(-center.x * scale, -center.y * scale, -center.z * scale);
    rawFbx.scale.setScalar(scale);

    // Orient barrel along -Z if model is built along X axis
    const orientGroup = new THREE.Group();
    orientGroup.add(rawFbx);
    if (size.x > size.z * 1.15) {
      orientGroup.rotation.y = Math.PI / 2;
    }

    wrapper.add(orientGroup);
    return wrapper;
  }

  cloneCharacter(assets: LoadedAssets): THREE.Group {
    return SkeletonUtils.clone(assets.characterScene) as THREE.Group;
  }

  cloneAgent(
    assets: LoadedAssets,
    team: TeamId,
    playerId: string
  ): { group: THREE.Group; isStylizedAgent: boolean; animations: THREE.AnimationClip[] } {
    const pool = team === 'alpha' ? assets.agentModels.alpha : assets.agentModels.omega;
    if (pool.length > 0) {
      let hash = 0;
      for (let i = 0; i < playerId.length; i++) {
        hash = (hash * 31 + playerId.charCodeAt(i)) >>> 0;
      }
      const base = pool[hash % pool.length];
      const animations = (base.userData.animations as THREE.AnimationClip[] | undefined) ?? [];
      return { group: SkeletonUtils.clone(base) as THREE.Group, isStylizedAgent: true, animations };
    }
    return { group: this.cloneCharacter(assets), isStylizedAgent: false, animations: [] };
  }

  cloneWeapon(assets: LoadedAssets, weaponId: WeaponId, targetLength: number): THREE.Group {
    const base = assets.weaponModels.get(weaponId);
    if (!base) return new THREE.Group();
    const clone = base.clone(true);
    clone.scale.setScalar(targetLength);
    return clone;
  }
}
