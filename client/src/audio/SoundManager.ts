import type { WeaponId } from '@shared/types';
import type { WeaponDef } from '@shared/weapons';

const AUDIO_MANIFEST: Record<string, string> = {
  ar_a: '/assets/audio/ar_a.ogg',
  ar_g: '/assets/audio/ar_g.ogg',
  uzi_c: '/assets/audio/uzi_c.ogg',
  shotgun_i: '/assets/audio/shotgun_i.ogg',
  rifle_a: '/assets/audio/rifle_a.ogg',
  heavy_f: '/assets/audio/heavy_f.ogg',
  gun_a: '/assets/audio/gun_a.ogg',
  gun_b: '/assets/audio/gun_b.ogg',
  reload_rifle: '/assets/audio/reload_rifle.ogg',
  reload_sniper: '/assets/audio/reload_sniper.ogg',
  reload_shotgun: '/assets/audio/reload_shotgun.ogg',
  reload_pistol: '/assets/audio/reload_pistol.ogg',
  empty_click: '/assets/audio/empty_click.ogg',
  step_1: '/assets/audio/step_1.ogg',
  step_2: '/assets/audio/step_2.ogg',
  step_3: '/assets/audio/step_3.ogg',
  step_4: '/assets/audio/step_4.ogg',
  hit: '/assets/audio/hit.ogg',
  headshot: '/assets/audio/headshot.ogg',
  kill: '/assets/audio/kill.ogg',
  damage: '/assets/audio/damage.ogg',
  round_start: '/assets/audio/round_start.ogg',
  round_loss: '/assets/audio/round_loss.ogg',
  explosion: '/assets/audio/explosion.ogg',
  grenade_throw: '/assets/audio/grenade_throw.ogg',
};

const STEP_KEYS = ['step_1', 'step_2', 'step_3', 'step_4'] as const;
const KILL_STREAK_PITCHES = [1.0, 1.12, 1.26, 1.42, 1.59];

export class SoundManager {
  private ctx: AudioContext | null = null;
  private rawCache = new Map<string, ArrayBuffer>();
  private decoded = new Map<string, AudioBuffer>();
  private decodingStarted = false;
  private preloaded = false;
  private killStreak = 0;
  private lastStepIdx = -1;
  volume = 0.6;

  async preload(): Promise<void> {
    if (this.preloaded) return;
    this.preloaded = true;
    await Promise.all(
      Object.entries(AUDIO_MANIFEST).map(async ([key, url]) => {
        try {
          const resp = await fetch(url);
          if (!resp.ok) return;
          const arr = await resp.arrayBuffer();
          this.rawCache.set(key, arr);
        } catch {
          // Ignore individual audio fetch failures
        }
      })
    );
  }

  resetStreak(): void {
    this.killStreak = 0;
  }

  private ensureContext(): AudioContext | null {
    if (this.volume <= 0.001) return null;
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    if (!this.decodingStarted && this.rawCache.size > 0) {
      this.decodingStarted = true;
      this.decodeAllBuffers(this.ctx);
    }
    return this.ctx;
  }

  private decodeAllBuffers(ctx: AudioContext): void {
    for (const [key, raw] of this.rawCache.entries()) {
      if (this.decoded.has(key)) continue;
      // Slice creates a safe copy because decodeAudioData detaches the ArrayBuffer
      ctx
        .decodeAudioData(raw.slice(0))
        .then((buf) => this.decoded.set(key, buf))
        .catch(() => {});
    }
  }

  private playBuffer(
    key: string,
    gainMult = 1.0,
    playbackRate = 1.0
  ): boolean {
    const ctx = this.ensureContext();
    if (!ctx) return false;
    const buf = this.decoded.get(key);
    if (!buf) return false;

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.playbackRate.value = playbackRate;

    const gain = ctx.createGain();
    gain.gain.value = Math.max(0.01, Math.min(1.5, this.volume * gainMult));

    src.connect(gain).connect(ctx.destination);
    src.start(0);
    return true;
  }

  playShot(
    weaponIdOrType: WeaponId | WeaponDef['soundType'],
    distanceScale = 1
  ): void {
    const scale = Math.max(0.08, Math.min(1, distanceScale));
    // Slight pitch jitter makes rapid fire feel punchy and natural
    const jitter = 0.96 + Math.random() * 0.08;

    const keyMap: Record<string, string> = {
      ar: 'ar_a',
      smg: 'uzi_c',
      shotgun: 'shotgun_i',
      sniper: 'rifle_a',
      heavy: 'heavy_f',
      pistol: 'gun_a',
      magnum: 'gun_b',
    };
    const key = keyMap[weaponIdOrType] || weaponIdOrType;
    const gainByWeapon: Record<string, number> = {
      ar_a: 0.72,
      ar_g: 0.8,
      uzi_c: 0.65,
      shotgun_i: 0.9,
      rifle_a: 0.95,
      heavy_f: 0.72,
      gun_a: 0.68,
      gun_b: 0.85,
    };

    const played = this.playBuffer(
      key,
      (gainByWeapon[key] ?? 0.75) * scale,
      jitter
    );
    if (!played) {
      this.playFallbackShot(scale);
    }
  }

  playReload(weaponId?: WeaponId): void {
    let key = 'reload_rifle';
    if (weaponId === 'rifle_a') key = 'reload_sniper';
    else if (weaponId === 'shotgun_i') key = 'reload_shotgun';
    else if (weaponId === 'gun_a' || weaponId === 'gun_b') key = 'reload_pistol';
    this.playBuffer(key, 0.75, 1.0);
  }

  playEmptyClick(): void {
    this.playBuffer('empty_click', 0.55, 1.0);
  }

  playHitmarker(headshot: boolean, killed: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (headshot) {
      // Crisp metallic/crystalline Valorant-style headshot dink
      this.playBuffer('headshot', 0.85, 1.18);
    } else {
      this.playBuffer('hit', 0.62, 1.05);
    }

    if (killed) {
      const pitch =
        KILL_STREAK_PITCHES[
          Math.min(this.killStreak, KILL_STREAK_PITCHES.length - 1)
        ];
      this.killStreak += 1;

      // Iconic Valorant-inspired ascending kill chime + resonant bass hit
      this.playBuffer('kill', 0.92, pitch);
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(520 * pitch, now);
      osc.frequency.exponentialRampToValueAtTime(780 * pitch, now + 0.16);
      g.gain.setValueAtTime(0.2 * this.volume, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      osc.connect(g).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.29);
    }
  }

  playFootstep(): void {
    let idx = Math.floor(Math.random() * STEP_KEYS.length);
    if (idx === this.lastStepIdx) idx = (idx + 1) % STEP_KEYS.length;
    this.lastStepIdx = idx;
    this.playBuffer(STEP_KEYS[idx], 0.34, 0.94 + Math.random() * 0.12);
  }

  playDamage(): void {
    this.playBuffer('damage', 0.72, 0.95 + Math.random() * 0.1);
  }

  playBannerCue(positive = true): void {
    this.playBuffer(positive ? 'round_start' : 'round_loss', 0.75, 1.0);
  }

  playGrenadeThrow(): void {
    this.playBuffer('grenade_throw', 0.65, 1.05);
  }

  playExplosion(distanceScale = 1.0): void {
    const scale = Math.max(0.15, Math.min(1.0, distanceScale));
    this.playBuffer('explosion', 1.15 * scale, 0.92 + Math.random() * 0.14);
  }

  private playFallbackShot(scale: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(55, now + 0.1);
    g.gain.setValueAtTime(0.3 * this.volume * scale, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.12);
  }
}
