import type { PlayerController } from '../game/PlayerController';
import { isMobileOrTouchDevice } from './FullscreenManager';

export type ControlId =
  | 'joystick'
  | 'fire'
  | 'ads'
  | 'jump'
  | 'crouch'
  | 'reload'
  | 'grenade'
  | 'swap'
  | 'shop'
  | 'pickup';

export interface ControlPlacement {
  xPct: number; // 0..100 (% of viewport width, center anchor)
  yPct: number; // 0..100 (% of viewport height, center anchor)
  scale: number; // 0.7..1.5
}

export interface MobileLayoutConfig {
  opacity: number; // 0.35..1.0
  controls: Record<ControlId, ControlPlacement>;
}

const STORAGE_KEY = 'mars_fps_mobile_layout_v1';

export const DEFAULT_MOBILE_LAYOUT: MobileLayoutConfig = {
  opacity: 0.84,
  controls: {
    joystick: { xPct: 14, yPct: 74, scale: 1.0 },
    fire: { xPct: 86, yPct: 72, scale: 1.15 },
    ads: { xPct: 74, yPct: 68, scale: 0.95 },
    jump: { xPct: 89, yPct: 48, scale: 0.95 },
    crouch: { xPct: 77, yPct: 85, scale: 0.9 },
    reload: { xPct: 65, yPct: 85, scale: 0.88 },
    grenade: { xPct: 65, yPct: 66, scale: 0.88 },
    swap: { xPct: 54, yPct: 85, scale: 0.88 },
    shop: { xPct: 14, yPct: 44, scale: 0.88 },
    pickup: { xPct: 50, yPct: 75, scale: 0.95 },
  },
};

const CONTROL_LABELS: Record<ControlId, string> = {
  joystick: 'Hareket Joystick',
  fire: 'Ateş Et',
  ads: 'Nişan (ADS)',
  jump: 'Zıpla',
  crouch: 'Çömel',
  reload: 'Şarjör (R)',
  grenade: 'Bomba (G)',
  swap: 'Silah Değiş',
  shop: 'Silah Seç (B)',
  pickup: 'Yerden Silah Al',
};

export interface TouchControlsHooks {
  onOpenShop: () => void;
  onPickupWeapon?: () => void;
  onTogglePause: () => void;
  onToggleScoreboard: () => void;
  onEditorClosed: () => void;
}

export class TouchControls {
  private root: HTMLElement;
  private lookPad: HTMLElement;
  private editorBar: HTMLElement;
  private controller: PlayerController;
  private hooks: TouchControlsHooks;

  private layout: MobileLayoutConfig;
  private controlEls = new Map<ControlId, HTMLElement>();
  private enabled: boolean;
  private matchPlaying = false;
  private editMode = false;
  private selectedId: ControlId = 'fire';

  // Active multi-touch pointer IDs
  private joyPointerId: number | null = null;
  private joyCenterX = 0;
  private joyCenterY = 0;
  private joyKnobEl: HTMLElement | null = null;

  private lookPointerId: number | null = null;
  private lastLookX = 0;
  private lastLookY = 0;

  private firePointerId: number | null = null;
  private fireStartX = 0;
  private fireStartY = 0;
  private fireLastX = 0;
  private fireLastY = 0;

  // Editor drag state
  private dragId: ControlId | null = null;
  private dragPointerId: number | null = null;

  constructor(
    controller: PlayerController,
    hooks: TouchControlsHooks
  ) {
    this.controller = controller;
    this.hooks = hooks;
    this.root = document.getElementById('mobile-controls')!;
    this.lookPad = document.getElementById('touch-look-pad')!;
    this.editorBar = document.getElementById('hud-editor-bar')!;
    this.enabled = isMobileOrTouchDevice();
    this.layout = this.loadLayout();

    // Register all customizable controls
    const ids: ControlId[] = [
      'joystick',
      'fire',
      'ads',
      'jump',
      'crouch',
      'reload',
      'grenade',
      'swap',
      'shop',
      'pickup',
    ];
    for (const id of ids) {
      const el = document.getElementById(`mc-${id}`);
      if (el) {
        this.controlEls.set(id, el);
        this.wireEditDrag(id, el);
      }
    }
    this.joyKnobEl = document.getElementById('mc-joystick-knob');

    this.wireGameplayInputs();
    this.wireEditorToolbar();
    this.applyLayoutToDOM();
    this.refreshVisibility();
  }

  isEnabled(): boolean {
    return this.enabled;
  }

  isEditing(): boolean {
    return this.editMode;
  }

  setEnabled(flag: boolean): void {
    this.enabled = flag;
    if (!flag) {
      this.controller.resetTouchInputs();
    }
    this.refreshVisibility();
  }

  setMatchPlaying(playing: boolean): void {
    this.matchPlaying = playing;
    if (!playing) {
      this.exitEditMode(false);
      this.controller.resetTouchInputs();
    }
    this.refreshVisibility();
  }

  private pickupNear = false;

  setPickupAvailable(near: boolean): void {
    this.pickupNear = near;
    const el = this.controlEls.get('pickup');
    if (el) {
      el.classList.toggle('hidden', !this.editMode && !(this.enabled && this.matchPlaying && near));
    }
  }

  getPickupButtonRect(): DOMRect | null {
    const el = this.controlEls.get('pickup');
    if (!el || el.classList.contains('hidden')) return null;
    return el.getBoundingClientRect();
  }

  private refreshVisibility(): void {
    const show = this.editMode || (this.enabled && this.matchPlaying);
    this.root.classList.toggle('hidden', !show);
    this.root.classList.toggle('editing', this.editMode);
    this.editorBar.classList.toggle('hidden', !this.editMode);
    this.lookPad.style.pointerEvents = this.editMode ? 'none' : 'auto';
    this.setPickupAvailable(this.pickupNear);
  }

  private loadLayout(): MobileLayoutConfig {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<MobileLayoutConfig>;
        const merged: MobileLayoutConfig = {
          opacity:
            typeof parsed.opacity === 'number'
              ? Math.max(0.35, Math.min(1, parsed.opacity))
              : DEFAULT_MOBILE_LAYOUT.opacity,
          controls: { ...DEFAULT_MOBILE_LAYOUT.controls },
        };
        if (parsed.controls) {
          for (const k of Object.keys(DEFAULT_MOBILE_LAYOUT.controls) as ControlId[]) {
            const c = parsed.controls[k];
            if (c && Number.isFinite(c.xPct) && Number.isFinite(c.yPct)) {
              merged.controls[k] = {
                xPct: Math.max(5, Math.min(95, c.xPct)),
                yPct: Math.max(12, Math.min(93, c.yPct)),
                scale: Math.max(0.7, Math.min(1.5, c.scale ?? 1)),
              };
            }
          }
        }
        return merged;
      }
    } catch {
      // ignore storage errors
    }
    return {
      opacity: DEFAULT_MOBILE_LAYOUT.opacity,
      controls: JSON.parse(JSON.stringify(DEFAULT_MOBILE_LAYOUT.controls)),
    };
  }

  private saveLayout(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.layout));
    } catch {
      // ignore
    }
  }

  private applyLayoutToDOM(): void {
    for (const [id, el] of this.controlEls.entries()) {
      const cfg = this.layout.controls[id];
      el.style.left = `${cfg.xPct}%`;
      el.style.top = `${cfg.yPct}%`;
      el.style.transform = `translate(-50%, -50%) scale(${cfg.scale})`;
      el.style.opacity = String(this.layout.opacity);
      el.classList.toggle('edit-selected', this.editMode && this.selectedId === id);
    }
    this.syncEditorSliders();
  }

  private syncEditorSliders(): void {
    const label = document.getElementById('hud-edit-selected-name');
    const sizeSlider = document.getElementById('hud-edit-size') as HTMLInputElement | null;
    const sizeVal = document.getElementById('hud-edit-size-val');
    const opSlider = document.getElementById('hud-edit-opacity') as HTMLInputElement | null;
    const opVal = document.getElementById('hud-edit-opacity-val');

    const cfg = this.layout.controls[this.selectedId];
    if (label) label.textContent = CONTROL_LABELS[this.selectedId];
    if (sizeSlider) sizeSlider.value = String(Math.round(cfg.scale * 100));
    if (sizeVal) sizeVal.textContent = `${Math.round(cfg.scale * 100)}%`;
    if (opSlider) opSlider.value = String(Math.round(this.layout.opacity * 100));
    if (opVal) opVal.textContent = `${Math.round(this.layout.opacity * 100)}%`;
  }

  enterEditMode(): void {
    this.enabled = true;
    this.editMode = true;
    this.controller.exitPointerLock();
    this.refreshVisibility();
    this.applyLayoutToDOM();
  }

  exitEditMode(save: boolean): void {
    if (!this.editMode) return;
    if (save) {
      this.saveLayout();
    } else {
      this.layout = this.loadLayout();
    }
    this.editMode = false;
    this.dragId = null;
    this.dragPointerId = null;
    this.refreshVisibility();
    this.applyLayoutToDOM();
    this.hooks.onEditorClosed();
  }

  resetLayoutToDefault(): void {
    this.layout = {
      opacity: DEFAULT_MOBILE_LAYOUT.opacity,
      controls: JSON.parse(JSON.stringify(DEFAULT_MOBILE_LAYOUT.controls)),
    };
    this.saveLayout();
    this.applyLayoutToDOM();
  }

  private wireEditDrag(id: ControlId, el: HTMLElement): void {
    el.addEventListener('pointerdown', (e) => {
      if (!this.editMode) return;
      e.preventDefault();
      e.stopPropagation();
      this.selectedId = id;
      this.dragId = id;
      this.dragPointerId = e.pointerId;
      el.setPointerCapture?.(e.pointerId);
      this.applyLayoutToDOM();
    });

    el.addEventListener('pointermove', (e) => {
      if (!this.editMode || this.dragId !== id || this.dragPointerId !== e.pointerId) return;
      e.preventDefault();
      const xPct = Math.max(5, Math.min(95, (e.clientX / window.innerWidth) * 100));
      const yPct = Math.max(12, Math.min(93, (e.clientY / window.innerHeight) * 100));
      this.layout.controls[id].xPct = Math.round(xPct * 10) / 10;
      this.layout.controls[id].yPct = Math.round(yPct * 10) / 10;
      this.applyLayoutToDOM();
    });

    const endDrag = (e: PointerEvent) => {
      if (this.dragId === id && this.dragPointerId === e.pointerId) {
        this.dragId = null;
        this.dragPointerId = null;
      }
    };
    el.addEventListener('pointerup', endDrag);
    el.addEventListener('pointercancel', endDrag);
  }

  private wireEditorToolbar(): void {
    const sizeSlider = document.getElementById('hud-edit-size') as HTMLInputElement | null;
    const opSlider = document.getElementById('hud-edit-opacity') as HTMLInputElement | null;

    sizeSlider?.addEventListener('input', () => {
      this.layout.controls[this.selectedId].scale = Number(sizeSlider.value) / 100;
      this.applyLayoutToDOM();
    });

    opSlider?.addEventListener('input', () => {
      this.layout.opacity = Number(opSlider.value) / 100;
      this.applyLayoutToDOM();
    });

    document.getElementById('btn-hud-save')?.addEventListener('click', () => {
      this.exitEditMode(true);
    });

    document.getElementById('btn-hud-reset')?.addEventListener('click', () => {
      this.resetLayoutToDefault();
    });

    document.getElementById('btn-hud-cancel')?.addEventListener('click', () => {
      this.exitEditMode(false);
    });
  }

  private wireGameplayInputs(): void {
    // 1. Right-side touch drag look pad
    this.lookPad.addEventListener('pointerdown', (e) => {
      if (this.editMode || this.lookPointerId !== null) return;
      e.preventDefault();
      this.lookPointerId = e.pointerId;
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
      this.lookPad.setPointerCapture?.(e.pointerId);
    });

    this.lookPad.addEventListener('pointermove', (e) => {
      if (this.editMode || this.lookPointerId !== e.pointerId) return;
      e.preventDefault();
      const dx = e.clientX - this.lastLookX;
      const dy = e.clientY - this.lastLookY;
      this.lastLookX = e.clientX;
      this.lastLookY = e.clientY;
      // Slightly boosted sensitivity feels crisp on touchscreens
      this.controller.applyLookDelta(dx * 1.85, dy * 1.85);
    });

    const endLook = (e: PointerEvent) => {
      if (this.lookPointerId === e.pointerId) {
        this.lookPointerId = null;
      }
    };
    this.lookPad.addEventListener('pointerup', endLook);
    this.lookPad.addEventListener('pointercancel', endLook);

    // 2. Virtual Analog Movement Joystick
    const joyEl = this.controlEls.get('joystick');
    if (joyEl) {
      const maxR = 46;
      joyEl.addEventListener('pointerdown', (e) => {
        if (this.editMode) return;
        e.preventDefault();
        e.stopPropagation();
        this.joyPointerId = e.pointerId;
        const rect = joyEl.getBoundingClientRect();
        this.joyCenterX = rect.left + rect.width / 2;
        this.joyCenterY = rect.top + rect.height / 2;
        joyEl.setPointerCapture?.(e.pointerId);
        this.updateJoystick(e.clientX, e.clientY, maxR);
      });

      joyEl.addEventListener('pointermove', (e) => {
        if (this.editMode || this.joyPointerId !== e.pointerId) return;
        e.preventDefault();
        this.updateJoystick(e.clientX, e.clientY, maxR);
      });

      const resetJoy = (e: PointerEvent) => {
        if (this.joyPointerId !== e.pointerId) return;
        this.joyPointerId = null;
        this.controller.touchMoveX = 0;
        this.controller.touchMoveY = 0;
        this.controller.touchSprinting = false;
        if (this.joyKnobEl) {
          this.joyKnobEl.style.transform = 'translate(-50%, -50%)';
        }
      };
      joyEl.addEventListener('pointerup', resetJoy);
      joyEl.addEventListener('pointercancel', resetJoy);
    }

    // 3. Fire button (hold or tap + drag-to-aim while firing to track moving enemies!)
    const fireEl = this.controlEls.get('fire');
    if (fireEl) {
      fireEl.addEventListener('pointerdown', (e) => {
        if (this.editMode) return;
        e.preventDefault();
        e.stopPropagation();
        this.firePointerId = e.pointerId;
        this.fireStartX = e.clientX;
        this.fireStartY = e.clientY;
        this.fireLastX = e.clientX;
        this.fireLastY = e.clientY;
        fireEl.classList.add('pressed');
        fireEl.setPointerCapture?.(e.pointerId);
        this.controller.setTouchFire(true);
      });
      fireEl.addEventListener('pointermove', (e) => {
        if (this.editMode || this.firePointerId !== e.pointerId) return;
        e.preventDefault();
        const dx = e.clientX - this.fireLastX;
        const dy = e.clientY - this.fireLastY;
        this.fireLastX = e.clientX;
        this.fireLastY = e.clientY;
        this.controller.applyLookDelta(dx * 1.85, dy * 1.85);

        // Subtle floating visual feedback toward thumb while tracking
        const cfg = this.layout.controls.fire;
        const offX = Math.max(-22, Math.min(22, (e.clientX - this.fireStartX) * 0.25));
        const offY = Math.max(-22, Math.min(22, (e.clientY - this.fireStartY) * 0.25));
        fireEl.style.transform = `translate(calc(-50% + ${offX}px), calc(-50% + ${offY}px)) scale(${cfg.scale})`;
      });
      const endFire = (e: PointerEvent) => {
        if (this.firePointerId !== e.pointerId) return;
        this.firePointerId = null;
        fireEl.classList.remove('pressed');
        const cfg = this.layout.controls.fire;
        fireEl.style.transform = `translate(-50%, -50%) scale(${cfg.scale})`;
        this.controller.setTouchFire(false);
      };
      fireEl.addEventListener('pointerup', endFire);
      fireEl.addEventListener('pointercancel', endFire);
    }

    // 4. ADS toggle button
    const adsEl = this.controlEls.get('ads');
    adsEl?.addEventListener('pointerdown', (e) => {
      if (this.editMode) return;
      e.preventDefault();
      e.stopPropagation();
      const active = this.controller.toggleTouchAds();
      adsEl.classList.toggle('active-toggle', active);
    });

    // 5. Jump button
    const jumpEl = this.controlEls.get('jump');
    jumpEl?.addEventListener('pointerdown', (e) => {
      if (this.editMode) return;
      e.preventDefault();
      e.stopPropagation();
      this.controller.triggerJump();
    });

    // 6. Crouch toggle button
    const crouchEl = this.controlEls.get('crouch');
    crouchEl?.addEventListener('pointerdown', (e) => {
      if (this.editMode) return;
      e.preventDefault();
      e.stopPropagation();
      const active = this.controller.toggleTouchCrouch();
      crouchEl.classList.toggle('active-toggle', active);
    });

    // 7. Reload button
    const reloadEl = this.controlEls.get('reload');
    reloadEl?.addEventListener('pointerdown', (e) => {
      if (this.editMode) return;
      e.preventDefault();
      e.stopPropagation();
      this.controller.startReload();
    });

    // 8. Grenade (G) button
    const grenEl = this.controlEls.get('grenade');
    grenEl?.addEventListener('pointerdown', (e) => {
      if (this.editMode) return;
      e.preventDefault();
      e.stopPropagation();
      this.controller.triggerGrenade();
    });

    // 9. Weapon Swap (1/2) button
    const swapEl = this.controlEls.get('swap');
    swapEl?.addEventListener('pointerdown', (e) => {
      if (this.editMode) return;
      e.preventDefault();
      e.stopPropagation();
      this.controller.toggleWeapon();
    });

    // 10. Weapon Shop (B) button
    const shopEl = this.controlEls.get('shop');
    shopEl?.addEventListener('pointerdown', (e) => {
      if (this.editMode) return;
      e.preventDefault();
      e.stopPropagation();
      this.hooks.onOpenShop();
    });

    // 11. Dropped Weapon Pickup button
    const pickupEl = this.controlEls.get('pickup');
    pickupEl?.addEventListener('pointerdown', (e) => {
      if (this.editMode) return;
      e.preventDefault();
      e.stopPropagation();
      if (this.hooks.onPickupWeapon) {
        this.hooks.onPickupWeapon();
      } else {
        this.controller.onPickupWeapon?.();
      }
    });

    // Fixed utility buttons (Pause / Scoreboard)
    document.getElementById('btn-mobile-pause')?.addEventListener('click', () => {
      if (!this.editMode) this.hooks.onTogglePause();
    });
    document.getElementById('btn-mobile-score')?.addEventListener('click', () => {
      if (!this.editMode) this.hooks.onToggleScoreboard();
    });
  }

  private updateJoystick(clientX: number, clientY: number, maxR: number): void {
    const scale = this.layout.controls.joystick.scale;
    const effR = maxR * scale;
    let dx = clientX - this.joyCenterX;
    let dy = clientY - this.joyCenterY;
    const dist = Math.hypot(dx, dy);
    if (dist > effR) {
      dx = (dx / dist) * effR;
      dy = (dy / dist) * effR;
    }

    const nx = dx / effR;
    const ny = -dy / effR; // screen up -> forward (+1)
    this.controller.touchMoveX = Math.abs(nx) < 0.12 ? 0 : nx;
    this.controller.touchMoveY = Math.abs(ny) < 0.12 ? 0 : ny;
    this.controller.touchSprinting = ny > 0.84;

    if (this.joyKnobEl) {
      this.joyKnobEl.style.transform = `translate(calc(-50% + ${dx / scale}px), calc(-50% + ${dy / scale}px))`;
    }
  }
}
