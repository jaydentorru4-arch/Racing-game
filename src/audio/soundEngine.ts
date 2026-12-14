import { AudioSettings } from '../types/game';

interface MusicPreset {
  tickMs: number;
  bassNotes: number[];
  arpSets: number[][];
  wave: OscillatorType;
}

const TRACK_MUSIC_PRESETS: MusicPreset[] = [
  // 0: Candy Kingdom — bright bubblegum major arps
  {
    tickMs: 145,
    bassNotes: [130.81, 146.83, 164.81, 196.0],
    arpSets: [
      [261.63, 329.63, 392.0, 523.25],
      [293.66, 349.23, 440.0, 587.33],
      [329.63, 392.0, 493.88, 659.25],
      [196.0, 246.94, 293.66, 392.0],
    ],
    wave: 'triangle',
  },
  // 1: Fast Food City — upbeat arcade groove
  {
    tickMs: 138,
    bassNotes: [110.0, 130.81, 98.0, 146.83],
    arpSets: [
      [220, 261.63, 329.63, 440],
      [261.63, 329.63, 392, 523.25],
      [196, 246.94, 293.66, 392],
      [293.66, 349.23, 440, 587.33],
    ],
    wave: 'square',
  },
  // 2: Dessert Desert — warm exotic Phrygian scale
  {
    tickMs: 152,
    bassNotes: [110.0, 116.54, 98.0, 110.0],
    arpSets: [
      [220, 233.08, 277.18, 329.63],
      [233.08, 293.66, 349.23, 466.16],
      [196.0, 233.08, 293.66, 392.0],
      [220, 277.18, 329.63, 440.0],
    ],
    wave: 'triangle',
  },
  // 3: Kitchen Speedway — brisk staccato rhythm
  {
    tickMs: 132,
    bassNotes: [146.83, 130.81, 116.54, 130.81],
    arpSets: [
      [293.66, 349.23, 440, 587.33],
      [261.63, 329.63, 392, 523.25],
      [233.08, 293.66, 349.23, 466.16],
      [261.63, 329.63, 440, 523.25],
    ],
    wave: 'sawtooth',
  },
  // 4: Ice Cream Island — crystalline icy bell tones
  {
    tickMs: 150,
    bassNotes: [164.81, 146.83, 130.81, 146.83],
    arpSets: [
      [329.63, 392.0, 493.88, 659.25],
      [293.66, 369.99, 440.0, 587.33],
      [261.63, 329.63, 392.0, 523.25],
      [293.66, 392.0, 493.88, 587.33],
    ],
    wave: 'sine',
  },
  // 5: Pizza Volcano — fiery driving minor bass
  {
    tickMs: 128,
    bassNotes: [82.41, 98.0, 87.31, 73.42],
    arpSets: [
      [164.81, 196.0, 246.94, 329.63],
      [196.0, 246.94, 293.66, 392.0],
      [174.61, 220.0, 261.63, 349.23],
      [146.83, 196.0, 220.0, 293.66],
    ],
    wave: 'sawtooth',
  },
  // 6: Chocolate Mountain — dramatic alpine synthwave
  {
    tickMs: 140,
    bassNotes: [98.0, 116.54, 130.81, 87.31],
    arpSets: [
      [196.0, 233.08, 293.66, 392.0],
      [233.08, 293.66, 349.23, 466.16],
      [261.63, 311.13, 392.0, 523.25],
      [174.61, 220.0, 261.63, 349.23],
    ],
    wave: 'triangle',
  },
  // 7: Neon Food City — high-BPM cyber overdrive
  {
    tickMs: 118,
    bassNotes: [110.0, 87.31, 98.0, 130.81],
    arpSets: [
      [220.0, 261.63, 329.63, 440.0],
      [174.61, 220.0, 261.63, 349.23],
      [196.0, 246.94, 293.66, 392.0],
      [261.63, 329.63, 392.0, 523.25],
    ],
    wave: 'sawtooth',
  },
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private musicGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private settings: AudioSettings = {
    musicVolume: 0.45,
    sfxVolume: 0.72,
    muted: false,
    touchControlsMode: 'auto',
  };

  private musicTimer: number | null = null;
  private musicStep = 0;
  private isRaceIntensity = false;
  private musicPresetIndex = 0;

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.musicGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.musicGain.connect(this.ctx.destination);
      this.sfxGain.connect(this.ctx.destination);
      this.applyVolumes();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock(): void {
    this.ensureContext();
  }

  public updateSettings(next: AudioSettings): void {
    this.settings = { ...next };
    this.applyVolumes();
  }

  private applyVolumes(): void {
    if (!this.ctx || !this.musicGain || !this.sfxGain) return;
    const now = this.ctx.currentTime;
    const musicVol = this.settings.muted ? 0 : this.settings.musicVolume * 0.25;
    const sfxVol = this.settings.muted ? 0 : this.settings.sfxVolume * 0.55;
    this.musicGain.gain.setTargetAtTime(musicVol, now, 0.03);
    this.sfxGain.gain.setTargetAtTime(sfxVol, now, 0.03);
  }

  public startMusic(raceMode = false, presetIndex = 0): void {
    this.isRaceIntensity = raceMode;
    this.ensureContext();
    if (this.musicPresetIndex !== presetIndex || this.musicTimer === null) {
      this.stopMusic();
      this.musicPresetIndex = presetIndex;
      const preset = TRACK_MUSIC_PRESETS[presetIndex] ?? TRACK_MUSIC_PRESETS[0];

      this.musicTimer = window.setInterval(() => {
        if (!this.ctx || this.ctx.state !== 'running' || !this.musicGain) return;
        if (this.settings.muted || this.settings.musicVolume <= 0.01) return;

        const step = this.musicStep % 16;
        this.musicStep++;

        const chordIndex = Math.floor((this.musicStep / 16) % 4);
        const now = this.ctx.currentTime;

        if (step % 2 === 0) {
          this.playMusicTone(preset.bassNotes[chordIndex], 'sawtooth', now, 0.11, 0.2);
        }

        const arp = preset.arpSets[chordIndex];
        const arpFreq = arp[step % 4] * (this.isRaceIntensity && step % 8 >= 4 ? 2 : 1);
        if (this.isRaceIntensity || step % 2 === 1) {
          this.playMusicTone(arpFreq, preset.wave, now, 0.085, this.isRaceIntensity ? 0.12 : 0.08);
        }

        if (this.isRaceIntensity) {
          if (step % 4 === 0) this.playKick(now, 0.2);
          else if (step % 4 === 2) this.playHat(now, 0.06);
        }
      }, preset.tickMs);
    }
  }

  public setRaceMusicMode(raceMode: boolean, presetIndex = 0): void {
    this.startMusic(raceMode, presetIndex);
  }

  public stopMusic(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private playMusicTone(
    freq: number,
    type: OscillatorType,
    startTime: number,
    duration: number,
    gainLevel: number
  ): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, startTime);

    gain.gain.setValueAtTime(0.001, startTime);
    gain.gain.linearRampToValueAtTime(gainLevel, startTime + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(startTime);
    osc.stop(startTime + duration + 0.02);
  }

  private playKick(startTime: number, gainLevel: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(140, startTime);
    osc.frequency.exponentialRampToValueAtTime(42, startTime + 0.09);
    gain.gain.setValueAtTime(gainLevel, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.11);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(startTime);
    osc.stop(startTime + 0.12);
  }

  private playHat(startTime: number, gainLevel: number): void {
    if (!this.ctx || !this.musicGain) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.03);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.value = 6000;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(gainLevel, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.03);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.musicGain);
    noise.start(startTime);
  }

  private playTone(
    freq: number,
    endFreq: number,
    type: OscillatorType,
    duration: number,
    volume = 0.35
  ): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted || this.settings.sfxVolume <= 0.01) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  public playClick(): void {
    this.playTone(620, 880, 'sine', 0.06, 0.22);
  }

  public playPurchase(): void {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain || this.settings.muted) return;
    this.playTone(523.25, 523.25, 'triangle', 0.09, 0.3);
    setTimeout(() => this.playTone(659.25, 659.25, 'triangle', 0.09, 0.3), 70);
    setTimeout(() => this.playTone(1046.5, 1046.5, 'triangle', 0.18, 0.35), 140);
  }

  public playCountdownBeep(isGo: boolean): void {
    if (isGo) this.playTone(880, 1174.66, 'square', 0.28, 0.32);
    else this.playTone(440, 440, 'triangle', 0.16, 0.3);
  }

  public playCoin(): void {
    this.playTone(987.77, 1318.51, 'sine', 0.11, 0.28);
  }

  public playBoost(): void {
    this.playTone(220, 680, 'sawtooth', 0.18, 0.22);
  }

  public playBoostPad(): void {
    this.playTone(320, 960, 'triangle', 0.22, 0.3);
  }

  public playRamp(): void {
    this.playTone(240, 720, 'sine', 0.2, 0.28);
  }

  public playBumper(): void {
    this.playTone(360, 150, 'square', 0.14, 0.25);
  }

  public playCollision(intensity = 1): void {
    const vol = Math.min(0.32, 0.1 + intensity * 0.18);
    this.playTone(210, 95, 'triangle', 0.08, vol);
  }

  public playObstacleHit(): void {
    this.playTone(160, 55, 'sawtooth', 0.18, 0.32);
  }

  public playWinFanfare(): void {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, idx) => {
      setTimeout(() => this.playTone(n, n, 'triangle', 0.24, 0.35), idx * 105);
    });
  }

  public playFinishChime(): void {
    this.playTone(587.33, 880, 'triangle', 0.25, 0.3);
  }
}

export const soundEngine = new SoundEngine();
