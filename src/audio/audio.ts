/**
 * Son procédural (aucun fichier audio) : pluie, tonnerre, bruitages d'interface
 * et une boucle de jazz feutré. Tout est généré par WebAudio, donc léger sur mobile.
 */
export type Sfx = 'paper' | 'pin' | 'thread' | 'stamp' | 'type' | 'good' | 'bad' | 'step' | 'clue' | 'click';

class AudioEngine {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private ambience: GainNode | null = null;
  private music: GainNode | null = null;
  private enabled = true;
  private volume = 0.7;
  private musicTimer: ReturnType<typeof setInterval> | null = null;
  private thunderTimer: ReturnType<typeof setTimeout> | null = null;
  private noise: AudioBuffer | null = null;

  configure(enabled: boolean, volume: number): void {
    this.enabled = enabled;
    this.volume = volume;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(enabled ? volume : 0, this.ctx.currentTime, 0.2);
  }

  /** Doit être appelé suite à un geste utilisateur (politique des navigateurs). */
  unlock(): void {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    const AC = (globalThis as { AudioContext?: typeof AudioContext; webkitAudioContext?: typeof AudioContext }).AudioContext
      ?? (globalThis as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AC) return;
    const ctx = new AC();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = this.enabled ? this.volume : 0;
    this.master.connect(ctx.destination);
    this.ambience = ctx.createGain();
    this.ambience.gain.value = 0.22;
    this.ambience.connect(this.master);
    this.music = ctx.createGain();
    this.music.gain.value = 0.16;
    this.music.connect(this.master);
    this.noise = this.makeNoise(ctx, 3);
    this.startRain();
    this.scheduleThunder();
    this.startMusic();
    document.addEventListener('visibilitychange', () => {
      if (!this.ctx) return;
      if (document.visibilityState === 'hidden') void this.ctx.suspend();
      else void this.ctx.resume();
    });
  }

  private makeNoise(ctx: AudioContext, seconds: number): AudioBuffer {
    const buf = ctx.createBuffer(1, ctx.sampleRate * seconds, ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.99765 * b0 + w * 0.099046;
      b1 = 0.963 * b1 + w * 0.2965164;
      b2 = 0.57 * b2 + w * 1.0526913;
      d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.18;
    }
    return buf;
  }

  private startRain(): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    src.loop = true;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 600;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 7000;
    src.connect(hp).connect(lp).connect(this.ambience!);
    src.start();
  }

  private scheduleThunder(): void {
    const next = 25000 + Math.random() * 40000;
    this.thunderTimer = setTimeout(() => {
      this.thunder();
      this.scheduleThunder();
    }, next);
  }

  private thunder(): void {
    const ctx = this.ctx;
    if (!ctx || !this.noise) return;
    const t = ctx.currentTime;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(400, t);
    lp.frequency.exponentialRampToValueAtTime(80, t + 3.5);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(1.4, t + 0.4);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 4);
    src.connect(lp).connect(g).connect(this.ambience!);
    src.start(t);
    src.stop(t + 4.2);
  }

  /** Boucle de jazz noir : accords de piano électrique + contrebasse. */
  private startMusic(): void {
    const chords = [
      [57, 60, 64, 67], // Am7
      [50, 53, 57, 60], // Dm7
      [52, 56, 59, 62], // E7
      [57, 60, 64, 67],
      [53, 57, 60, 64], // Fmaj7
      [50, 53, 57, 60],
      [52, 56, 59, 62],
      [52, 55, 59, 62], // Em7
    ];
    const bass = [45, 38, 40, 45, 41, 38, 40, 40];
    const beat = 60 / 68;
    let bar = 0;
    const playBar = () => {
      const ctx = this.ctx;
      if (!ctx || ctx.state !== 'running') return;
      const t = ctx.currentTime + 0.05;
      const ch = chords[bar % chords.length]!;
      ch.forEach((n, i) => this.note(n, t + i * 0.03, beat * 3.6, 0.05, 'triangle'));
      const b = bass[bar % bass.length]!;
      [0, 1, 2, 3].forEach((k) => this.note(b + (k === 2 ? 7 : k === 3 ? 5 : 0), t + k * beat, beat * 0.9, 0.12, 'sine'));
      bar++;
    };
    playBar();
    this.musicTimer = setInterval(playBar, beat * 4 * 1000);
  }

  private note(midi: number, t: number, dur: number, vol: number, type: OscillatorType, dest: AudioNode | null = this.music): void {
    const ctx = this.ctx;
    if (!ctx || !dest) return;
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.value = 440 * Math.pow(2, (midi - 69) / 12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(dest);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private burst(t: number, dur: number, freq: number, q: number, vol: number): void {
    const ctx = this.ctx!;
    const src = ctx.createBufferSource();
    src.buffer = this.noise;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = freq;
    bp.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp).connect(g).connect(this.master!);
    src.start(t, Math.random() * 2);
    src.stop(t + dur + 0.02);
  }

  play(sfx: Sfx): void {
    const ctx = this.ctx;
    if (!ctx || !this.enabled || !this.master) return;
    const t = ctx.currentTime;
    switch (sfx) {
      case 'paper': this.burst(t, 0.25, 3000, 0.6, 0.5); break;
      case 'click': this.burst(t, 0.04, 2500, 2, 0.4); break;
      case 'type': this.burst(t, 0.03, 1800 + Math.random() * 600, 4, 0.5); break;
      case 'step': this.burst(t, 0.12, 300, 1.5, 0.6); this.burst(t + 0.28, 0.12, 280, 1.5, 0.5); break;
      case 'pin': this.note(96, t, 0.12, 0.15, 'sine', this.master); this.burst(t, 0.05, 4000, 3, 0.3); break;
      case 'thread': this.note(67, t, 0.6, 0.18, 'triangle', this.master); this.note(74, t + 0.02, 0.5, 0.08, 'sine', this.master); break;
      case 'stamp': this.note(40, t, 0.3, 0.6, 'sine', this.master); this.burst(t, 0.15, 200, 1, 0.8); break;
      case 'clue': [72, 76, 79, 84].forEach((n, i) => this.note(n, t + i * 0.07, 0.6, 0.09, 'triangle', this.master)); break;
      case 'good': [60, 64, 67, 71, 74].forEach((n, i) => this.note(n, t + i * 0.05, 1.4, 0.08, 'triangle', this.master)); break;
      case 'bad': this.note(46, t, 0.6, 0.2, 'sawtooth', this.master); this.note(47, t, 0.6, 0.12, 'sawtooth', this.master); break;
    }
  }

  dispose(): void {
    if (this.musicTimer) clearInterval(this.musicTimer);
    if (this.thunderTimer) clearTimeout(this.thunderTimer);
    void this.ctx?.close();
    this.ctx = null;
  }
}

export const audio = new AudioEngine();
