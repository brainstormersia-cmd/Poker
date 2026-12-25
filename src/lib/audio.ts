export interface AudioSettings {
  sfxVolume: number; // 0..1
  musicVolume: number; // 0..1
  voiceVolume: number; // 0..1
  muted: boolean;
}

class RoyalAudioEngine {
  private ctx: AudioContext | null = null;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private musicStep = 0;
  private settings: AudioSettings = {
    sfxVolume: 0.7,
    musicVolume: 0.25,
    voiceVolume: 0.85,
    muted: false,
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public updateSettings(next: Partial<AudioSettings>): void {
    this.settings = { ...this.settings, ...next };
    if (this.settings.muted || this.settings.musicVolume <= 0.01) {
      this.stopMusicLoop();
    } else {
      this.startMusicLoop();
    }
  }

  public getSettings(): AudioSettings {
    return { ...this.settings };
  }

  private gainSfx(): number {
    return this.settings.muted ? 0 : this.settings.sfxVolume;
  }

  private noiseBuffer(ctx: AudioContext, durationSec: number): AudioBuffer {
    const length = Math.floor(ctx.sampleRate * durationSec);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  public playCardDeal(): void {
    const vol = this.gainSfx();
    if (vol <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.12);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1600, now);
    filter.frequency.exponentialRampToValueAtTime(3400, now + 0.09);
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18 * vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.11);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
  }

  public playCardFlip(): void {
    const vol = this.gainSfx();
    if (vol <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.08);
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(2200, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.24 * vol, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
  }

  public playShuffle(): void {
    for (let i = 0; i < 6; i++) {
      setTimeout(() => this.playCardDeal(), i * 48);
    }
  }

  public playChipClick(count = 2): void {
    const vol = this.gainSfx();
    if (vol <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    for (let i = 0; i < count; i++) {
      const t = ctx.currentTime + i * 0.045;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const baseFreq = 2600 + Math.random() * 900;
      osc.frequency.setValueAtTime(baseFreq, t);
      osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.52, t + 0.04);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.14 * vol, t + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.055);

      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.06);
    }
  }

  public playCheckKnock(): void {
    const vol = this.gainSfx();
    if (vol <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    for (let i = 0; i < 2; i++) {
      const t = ctx.currentTime + i * 0.11;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(175, t);
      osc.frequency.exponentialRampToValueAtTime(75, t + 0.07);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.32 * vol, t + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);

      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.1);
    }
  }

  public playFold(): void {
    const vol = this.gainSfx();
    if (vol <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noiseBuffer(ctx, 0.18);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1200, now);
    filter.frequency.exponentialRampToValueAtTime(280, now + 0.17);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14 * vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(now);
  }

  public playAllInDramatic(): void {
    const vol = this.gainSfx();
    if (vol <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    // Deep dramatic low brass chord
    [98, 146.83, 196].forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(520, now);
      filter.frequency.exponentialRampToValueAtTime(180, now + 1.1);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.12 * vol, now + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.15);

      osc.connect(filter).connect(gain).connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 1.2);
    });
    this.playChipClick(4);
  }

  public playVictoryFanfare(): void {
    const vol = this.gainSfx();
    if (vol <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    // Warm luxury jazz major-9th arpeggio
    const notes = [261.63, 329.63, 392.0, 493.88, 587.33];
    notes.forEach((freq, idx) => {
      const t = ctx.currentTime + idx * 0.085;
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t);

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.16 * vol, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.9);

      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.95);
    });
  }

  public playTimerTick(): void {
    const vol = this.gainSfx();
    if (vol <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, t);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.09 * vol, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.06);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.07);
  }

  public playHeartbeat(): void {
    const vol = this.gainSfx();
    if (vol <= 0.01) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    [0, 0.19].forEach((offset, i) => {
      const t = ctx.currentTime + offset;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(i === 0 ? 64 : 52, t);
      osc.frequency.exponentialRampToValueAtTime(32, t + 0.14);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.24 * vol, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  }

  public startMusicLoop(): void {
    if (this.musicTimer || this.settings.muted || this.settings.musicVolume <= 0.01) return;
    // Soft lounge jazz progression: Dm9 -> G13 -> Cmaj9 -> A7alt
    const chords = [
      [146.83, 220.0, 261.63, 329.63],
      [196.0, 246.94, 329.63, 349.23],
      [130.81, 196.0, 246.94, 293.66],
      [110.0, 164.81, 196.0, 261.63],
    ];
    this.musicTimer = setInterval(() => {
      if (this.settings.muted || this.settings.musicVolume <= 0.01) {
        this.stopMusicLoop();
        return;
      }
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const chord = chords[this.musicStep % chords.length];
      this.musicStep += 1;
      const now = ctx.currentTime;
      const vol = this.settings.musicVolume * 0.055;
      chord.forEach((freq) => {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        const gain = ctx.createGain();
        gain.gain.setValueAtTime(0.0001, now);
        gain.gain.linearRampToValueAtTime(vol, now + 0.25);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.6);
        osc.connect(gain).connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 2.7);
      });
    }, 2800);
  }

  public stopMusicLoop(): void {
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }
}

export const audioEngine = new RoyalAudioEngine();

export function triggerHaptic(pattern: number | number[] = 18): void {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // ignore unsupported
    }
  }
}
