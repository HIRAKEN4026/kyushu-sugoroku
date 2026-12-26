/**
 * Web Audio API を使ったオリジナル効果音シンセ（外部音声ファイル不要）
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private enabled = true;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
    return this.ctx;
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  public toggle(): boolean {
    this.enabled = !this.enabled;
    if (this.enabled) {
      this.playClick();
    }
    return this.enabled;
  }

  /** 小気味よいUIクリック音 */
  public playClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, now);
    osc.frequency.exponentialRampToValueAtTime(980, now + 0.06);
    gain.gain.setValueAtTime(0.09, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  }

  /** サイコロがコロコロ転がる木製風の音 */
  public playDiceTick(step = 0): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const baseFreq = 260 + ((step * 57) % 140);
    osc.type = 'square';
    osc.frequency.setValueAtTime(baseFreq, now);
    osc.frequency.exponentialRampToValueAtTime(baseFreq * 0.45, now + 0.038);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(1100, now);

    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  /** サイコロの出目確定音（ポンッ！） */
  public playDiceLand(value: number): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const pitch = value === 6 ? 784 : 440 + value * 45;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(pitch * 0.85, now);
    osc.frequency.exponentialRampToValueAtTime(pitch, now + 0.05);
    osc.frequency.exponentialRampToValueAtTime(pitch * 1.15, now + 0.14);

    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.24);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.25);

    if (value >= 5) {
      this.playTone(pitch * 1.25, 0.08, 0.18, 'sine', 0.09);
    }
  }

  /** 列車1マス走行音（ガタン・ゴトン） */
  public playTrainStep(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const scheduleClack = (offset: number, freq: number, vol: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now + offset);
      osc.frequency.exponentialRampToValueAtTime(freq * 0.4, now + offset + 0.065);

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq * 2.2, now + offset);
      filter.Q.setValueAtTime(1.8, now + offset);

      gain.gain.setValueAtTime(vol, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.08);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.085);
    };

    // ガタン・ゴトン
    scheduleClack(0, 155, 0.11);
    scheduleClack(0.075, 195, 0.09);
    scheduleClack(0.19, 145, 0.08);
    scheduleClack(0.25, 180, 0.06);
  }

  /** 駅到着時のチャイム（マスの種別で音色を変える） */
  public playNodeStop(type: string): void {
    switch (type) {
      case 'blue':
        this.playArpeggio([523.25, 659.25, 783.99], 0.055, 'triangle', 0.1);
        break;
      case 'red':
        this.playArpeggio([392.0, 349.23, 293.66], 0.065, 'sawtooth', 0.055);
        break;
      case 'yellow':
      case 'card':
        this.playArpeggio([587.33, 739.99, 880.0, 1174.66], 0.05, 'sine', 0.09);
        break;
      case 'property':
        this.playArpeggio([523.25, 659.25, 783.99, 1046.5], 0.06, 'triangle', 0.11);
        break;
      default:
        this.playTone(587.33, 0, 0.12, 'triangle', 0.07);
        break;
    }
  }

  /** 1マスもどる（軽やかな下降音） */
  public playUndo(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(320, now + 0.11);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.14);
  }

  /** いけるかなトグル音 */
  public playCheck(active: boolean): void {
    if (active) {
      this.playArpeggio([587.33, 880.0], 0.05, 'sine', 0.09);
    } else {
      this.playTone(440, 0, 0.09, 'sine', 0.07);
    }
  }

  /** 目的地到着ファンファーレ（オリジナル和音フレーズ） */
  public playGoalFanfare(): void {
    const notes: Array<{ f: number; t: number; d: number }> = [
      { f: 523.25, t: 0.0, d: 0.14 },
      { f: 659.25, t: 0.1, d: 0.14 },
      { f: 783.99, t: 0.2, d: 0.14 },
      { f: 1046.5, t: 0.32, d: 0.38 },
      { f: 783.99, t: 0.44, d: 0.14 },
      { f: 1046.5, t: 0.56, d: 0.55 },
      { f: 1318.5, t: 0.56, d: 0.55 },
    ];
    for (const n of notes) {
      this.playTone(n.f, n.t, n.d, 'triangle', 0.11);
    }
    this.playTone(523.25, 0.56, 0.55, 'sine', 0.09);
  }

  private playTone(
    freq: number,
    delay: number,
    duration: number,
    type: OscillatorType,
    volume: number,
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(volume, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playArpeggio(
    freqs: number[],
    interval: number,
    type: OscillatorType,
    volume: number,
  ): void {
    freqs.forEach((f, i) => {
      this.playTone(f, i * interval, 0.18, type, volume);
    });
  }
}

export const sound = new SoundEngine();
