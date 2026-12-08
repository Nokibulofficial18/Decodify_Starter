import { bus } from '@/core/EventBus';
import type { ThemeName } from '@/types';

/**
 * Self-contained Web Audio API chiptune SFX & realm-adaptive background music.
 *
 * Zero external audio files are required:
 *  - instant boot with zero 404 or asset-license risk
 *  - respects browser autoplay policy by unlocking on first user input
 *  - persisted `M` mute toggle (`decodify.muted.v1`)
 *  - safe no-op in Node tests and headless browsers without Web Audio
 */

export type SfxKind =
  | 'jump'
  | 'echoJump'
  | 'land'
  | 'coin'
  | 'shard'
  | 'stomp'
  | 'armorBreak'
  | 'bossHit'
  | 'shockwave'
  | 'spring'
  | 'hurt'
  | 'talk'
  | 'win'
  | 'ui';

const MUTE_KEY = 'decodify.muted.v1';

// MIDI-to-Hz helper
function midiToHz(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

// Realm melodies (MIDI notes; 0 = rest)
const MELODIES: Record<ThemeName, { tempoMs: number; wave: OscillatorType; lead: number[]; bass: number[] }> = {
  meadow: {
    tempoMs: 240,
    wave: 'triangle',
    lead: [72, 74, 76, 79, 81, 79, 76, 74, 72, 76, 79, 84, 81, 79, 76, 0],
    bass: [48, 0, 55, 0, 53, 0, 55, 0, 48, 0, 52, 0, 53, 0, 55, 0],
  },
  cave: {
    tempoMs: 260,
    wave: 'sine',
    lead: [69, 72, 76, 81, 79, 76, 72, 0, 67, 71, 74, 79, 76, 72, 69, 0],
    bass: [45, 0, 52, 0, 48, 0, 52, 0, 43, 0, 50, 0, 45, 0, 52, 0],
  },
  dusk: {
    tempoMs: 225,
    wave: 'triangle',
    lead: [62, 65, 69, 70, 69, 65, 62, 0, 62, 67, 69, 73, 70, 69, 65, 61],
    bass: [38, 38, 0, 45, 39, 0, 45, 0, 38, 38, 0, 43, 37, 0, 45, 0],
  },
  core: {
    tempoMs: 185,
    wave: 'square',
    lead: [64, 67, 71, 72, 71, 67, 76, 75, 71, 67, 64, 67, 72, 71, 66, 64],
    bass: [40, 40, 52, 40, 43, 43, 55, 43, 45, 45, 57, 45, 47, 47, 42, 40],
  },
};

class SoundSystem {
  private ctx: AudioContext | null = null;
  private muted = false;
  private unlocked = false;
  private desiredTheme: ThemeName | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicStep = 0;

  constructor() {
    this.muted = this.readMutePref();
    if (typeof window !== 'undefined') {
      const unlock = () => this.unlockFromGesture();
      window.addEventListener('keydown', unlock, { passive: true });
      window.addEventListener('pointerdown', unlock, { passive: true });
    }
  }

  get isMuted(): boolean {
    return this.muted;
  }

  toggleMute(): boolean {
    this.muted = !this.muted;
    this.saveMutePref(this.muted);
    if (this.muted) {
      this.clearMusicInterval();
    } else if (this.desiredTheme && this.unlocked) {
      this.scheduleMusic(this.desiredTheme);
    }
    bus.emit('audio:muted', { muted: this.muted });
    return this.muted;
  }

  startMusic(theme: ThemeName = 'meadow'): void {
    const restartNeeded = this.desiredTheme !== theme || this.musicTimer === null;
    this.desiredTheme = theme;
    if (this.muted || !this.unlocked || !restartNeeded) return;
    this.scheduleMusic(theme);
  }

  stopMusic(): void {
    this.desiredTheme = null;
    this.clearMusicInterval();
  }

  play(kind: SfxKind): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (!ctx || ctx.state !== 'running') return;

    try {
      const now = ctx.currentTime;
      switch (kind) {
        case 'jump':
          this.sweep(ctx, 'square', 220, 510, now, 0.11, 0.08);
          break;
        case 'echoJump':
          this.sweep(ctx, 'triangle', 420, 880, now, 0.14, 0.11);
          this.sweep(ctx, 'sine', 630, 1180, now + 0.03, 0.13, 0.08);
          break;
        case 'land':
          this.sweep(ctx, 'triangle', 120, 52, now, 0.05, 0.07);
          break;
        case 'coin': {
          const jitter = 0.97 + Math.random() * 0.06;
          this.tone(ctx, 'square', 987.77 * jitter, now, 0.055, 0.07);
          this.tone(ctx, 'square', 1318.5 * jitter, now + 0.055, 0.11, 0.075);
          break;
        }
        case 'shard':
          [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
            this.tone(ctx, 'triangle', freq, now + i * 0.048, 0.14, 0.1);
          });
          break;
        case 'stomp':
          this.sweep(ctx, 'triangle', 260, 85, now, 0.1, 0.12);
          this.sweep(ctx, 'square', 300, 540, now + 0.03, 0.08, 0.06);
          break;
        case 'armorBreak':
          this.sweep(ctx, 'sawtooth', 480, 140, now, 0.14, 0.1);
          this.tone(ctx, 'square', 740, now + 0.03, 0.08, 0.08);
          break;
        case 'bossHit':
          this.sweep(ctx, 'sawtooth', 560, 110, now, 0.18, 0.12);
          this.tone(ctx, 'square', 880, now + 0.04, 0.11, 0.09);
          break;
        case 'shockwave':
          this.sweep(ctx, 'sawtooth', 165, 48, now, 0.2, 0.11);
          break;
        case 'spring':
          this.sweep(ctx, 'triangle', 190, 780, now, 0.19, 0.11);
          break;
        case 'hurt':
          this.sweep(ctx, 'sawtooth', 320, 105, now, 0.22, 0.11);
          break;
        case 'talk':
          this.tone(ctx, 'triangle', 660 + Math.random() * 140, now, 0.045, 0.055);
          break;
        case 'ui':
          this.tone(ctx, 'triangle', 784, now, 0.04, 0.05);
          break;
        case 'win':
          [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((freq, i) => {
            this.tone(ctx, 'triangle', freq, now + i * 0.075, 0.19, 0.1);
          });
          break;
      }
    } catch {
      // Audio playback errors must never interrupt gameplay.
    }
  }

  private unlockFromGesture(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    if (ctx.state === 'suspended') {
      void ctx
        .resume()
        .then(() => {
          this.unlocked = true;
          if (!this.muted && this.desiredTheme && !this.musicTimer) {
            this.scheduleMusic(this.desiredTheme);
          }
        })
        .catch(() => undefined);
    } else {
      this.unlocked = true;
      if (!this.muted && this.desiredTheme && !this.musicTimer) {
        this.scheduleMusic(this.desiredTheme);
      }
    }
  }

  private ensureContext(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;
    const Ctor =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    try {
      this.ctx = new Ctor();
      return this.ctx;
    } catch {
      return null;
    }
  }

  private scheduleMusic(theme: ThemeName): void {
    this.clearMusicInterval();
    const track = MELODIES[theme] ?? MELODIES.meadow;
    this.musicStep = 0;

    this.musicTimer = setInterval(() => {
      if (this.muted) return;
      const ctx = this.ensureContext();
      if (!ctx || ctx.state !== 'running') return;

      const idx = this.musicStep % track.lead.length;
      this.musicStep += 1;
      const now = ctx.currentTime;

      const leadNote = track.lead[idx] ?? 0;
      if (leadNote > 0) {
        this.tone(ctx, track.wave, midiToHz(leadNote), now, track.tempoMs / 1000 * 0.8, 0.036);
      }

      const bassNote = track.bass[idx] ?? 0;
      if (bassNote > 0) {
        this.tone(ctx, 'triangle', midiToHz(bassNote), now, track.tempoMs / 1000 * 0.9, 0.042);
      }
    }, track.tempoMs);
  }

  private clearMusicInterval(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private tone(
    ctx: AudioContext,
    type: OscillatorType,
    freq: number,
    startAt: number,
    duration: number,
    peakGain: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startAt);

    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.linearRampToValueAtTime(peakGain, startAt + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(startAt + duration + 0.01);
  }

  private sweep(
    ctx: AudioContext,
    type: OscillatorType,
    startFreq: number,
    endFreq: number,
    startAt: number,
    duration: number,
    peakGain: number,
  ): void {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, startAt);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), startAt + duration);

    gain.gain.setValueAtTime(peakGain, startAt);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(startAt);
    osc.stop(startAt + duration + 0.01);
  }

  private readMutePref(): boolean {
    try {
      if (typeof localStorage === 'undefined') return false;
      return localStorage.getItem(MUTE_KEY) === '1';
    } catch {
      return false;
    }
  }

  private saveMutePref(muted: boolean): void {
    try {
      if (typeof localStorage === 'undefined') return;
      localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
    } catch {
      // ignore storage errors
    }
  }
}

export const sfx = new SoundSystem();
