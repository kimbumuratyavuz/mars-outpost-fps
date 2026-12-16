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
  private ambientBuffers = new Map<string, AudioBuffer>();
  private ambientSrc: AudioBufferSourceNode | null = null;
  private ambientGain: GainNode | null = null;
  private wantedAmbientKey: string | null = null;
  private activeAmbientKey: string | null = null;
  private lastDrawAt = -1000;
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
    if (this.wantedAmbientKey && this.activeAmbientKey !== this.wantedAmbientKey) {
      this.startAmbientInternal(this.ctx, this.wantedAmbientKey);
    }
    if (this.ambientGain) {
      this.ambientGain.gain.value = Math.max(0.001, Math.min(0.45, this.volume * 0.16));
    }
    return this.ctx;
  }

  setMapAmbient(ambientKey: string): void {
    const key =
      ambientKey === 'city_night' || ambientKey === 'mountain_breeze' || ambientKey === 'wind_warm'
        ? ambientKey
        : 'wind_warm';
    this.wantedAmbientKey = key;
    if (this.ctx && this.ctx.state !== 'closed') {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      this.startAmbientInternal(this.ctx, key);
    }
  }

  stopMapAmbient(): void {
    this.wantedAmbientKey = null;
    this.activeAmbientKey = null;
    if (this.ambientSrc) {
      try {
        this.ambientSrc.stop();
        this.ambientSrc.disconnect();
      } catch {
        // Ignore already stopped source
      }
      this.ambientSrc = null;
    }
    if (this.ambientGain) {
      this.ambientGain.disconnect();
      this.ambientGain = null;
    }
  }

  private startAmbientInternal(ctx: AudioContext, key: string): void {
    if (this.activeAmbientKey === key && this.ambientSrc) {
      if (this.ambientGain) {
        this.ambientGain.gain.value = Math.max(0.001, Math.min(0.45, this.volume * 0.16));
      }
      return;
    }
    if (this.ambientSrc) {
      try {
        this.ambientSrc.stop();
        this.ambientSrc.disconnect();
      } catch {
        // Ignore
      }
      this.ambientSrc = null;
    }
    if (this.ambientGain) {
      this.ambientGain.disconnect();
      this.ambientGain = null;
    }

    let buf = this.ambientBuffers.get(key);
    if (!buf) {
      buf = this.buildProceduralAmbient(ctx, key);
      this.ambientBuffers.set(key, buf);
    }

    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;

    const gain = ctx.createGain();
    gain.gain.value = Math.max(0.001, Math.min(0.45, this.volume * 0.16));
    src.connect(gain).connect(ctx.destination);
    src.start(0);

    this.ambientSrc = src;
    this.ambientGain = gain;
    this.activeAmbientKey = key;
  }

  private buildProceduralAmbient(ctx: AudioContext, key: string): AudioBuffer {
    const sr = 16000;
    const dur = 3.6;
    const samples = Math.floor(sr * dur);
    const buf = ctx.createBuffer(1, samples, sr);
    const out = buf.getChannelData(0);

    let seed = 1337;
    for (let i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) | 0;
    const nextRand = (): number => {
      seed = (seed * 1664525 + 1013904223) | 0;
      return ((seed >>> 0) / 4294967296) * 2 - 1;
    };

    let lp1 = 0;
    let lp2 = 0;
    for (let i = 0; i < samples; i++) {
      const t = i / sr;
      const u = t / dur;
      const white = nextRand();
      let v = 0;
      if (key === 'city_night') {
        lp1 = lp1 * 0.94 + white * 0.06;
        lp2 = lp2 * 0.985 + lp1 * 0.015;
        const swell = 0.72 + 0.28 * Math.sin(u * Math.PI * 2);
        const hum =
          (Math.sin(t * 68 * Math.PI * 2) * 0.08 +
            Math.sin(t * 102 * Math.PI * 2) * 0.045 +
            Math.sin(t * 136 * Math.PI * 2) * 0.025) *
          swell;
        const breeze =
          (lp1 * 0.55 + lp2 * 1.45) * (0.78 + 0.22 * Math.sin(u * Math.PI * 4 + 0.6));
        v = breeze * 0.85 + hum;
      } else if (key === 'mountain_breeze') {
        lp1 = lp1 * 0.84 + white * 0.16;
        lp2 = lp2 * 0.96 + lp1 * 0.04;
        const hp = lp1 - lp2;
        const gust =
          0.62 + 0.38 * Math.sin(u * Math.PI * 2) * Math.sin(u * Math.PI * 4 + 0.4);
        const ridge =
          Math.sin(t * 210 * Math.PI * 2) * 0.018 * (0.5 + 0.5 * Math.sin(u * Math.PI * 2));
        v = (hp * 0.62 + lp2 * 1.35) * gust + ridge;
      } else {
        lp1 = lp1 * 0.91 + white * 0.09;
        lp2 = lp2 * 0.978 + lp1 * 0.022;
        const swell = 0.7 + 0.3 * Math.sin(u * Math.PI * 2 + 0.3);
        const warmAir = Math.sin(t * 145 * Math.PI * 2) * 0.022 * swell;
        v = (lp1 * 0.45 + lp2 * 1.85) * swell + warmAir;
      }
      out[i] = Math.max(-0.92, Math.min(0.92, v * 0.95));
    }

    // Seamless crossfade across loop seam
    const fadeN = Math.min(Math.floor(sr * 0.28), Math.floor(samples / 4));
    for (let i = 0; i < fadeN; i++) {
      const a = i / fadeN;
      const tailIdx = samples - fadeN + i;
      out[i] = out[tailIdx] * (1 - a) + out[i] * a;
    }
    return buf;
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

  playWeaponDraw(): void {
    const nowMs = performance.now();
    if (nowMs - this.lastDrawAt < 65) return;
    this.lastDrawAt = nowMs;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    // Crisp metallic latch + cloth foley
    const osc1 = ctx.createOscillator();
    const g1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(1950, now + 0.03);
    osc1.frequency.exponentialRampToValueAtTime(920, now + 0.075);
    g1.gain.setValueAtTime(0.001, now);
    g1.gain.linearRampToValueAtTime(0.14 * this.volume, now + 0.035);
    g1.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc1.connect(g1).connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.095);

    const osc2 = ctx.createOscillator();
    const g2 = ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(1480, now + 0.095);
    osc2.frequency.exponentialRampToValueAtTime(2400, now + 0.13);
    g2.gain.setValueAtTime(0.001, now + 0.08);
    g2.gain.linearRampToValueAtTime(0.11 * this.volume, now + 0.1);
    g2.gain.exponentialRampToValueAtTime(0.001, now + 0.15);
    osc2.connect(g2).connect(ctx.destination);
    osc2.start(now + 0.08);
    osc2.stop(now + 0.155);
  }

  playJump(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.exponentialRampToValueAtTime(175, now + 0.09);
    g.gain.setValueAtTime(0.15 * this.volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.11);
  }

  playLand(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(125, now);
    osc.frequency.exponentialRampToValueAtTime(42, now + 0.12);
    g.gain.setValueAtTime(0.28 * this.volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(g).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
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
