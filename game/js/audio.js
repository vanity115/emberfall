// audio.js — synthesized sound for Emberfall: no audio files, just small
// oscillator shapes — a chop, a pick-up pop, a munch, the fire's little
// chime when it is fed, a wolf's growl, a hurt thud, and dawn's chord.

export class SoundKit {
  constructor() {
    this.ctx = null;
    this.enabled = true;
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  blip(from, to, seconds, type = 'square', volume = 0.09, delay = 0) {
    if (!this.ctx || !this.enabled) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(26, to), t + seconds);
    gain.gain.setValueAtTime(volume, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + seconds);
    osc.connect(gain).connect(this.ctx.destination);
    osc.start(t);
    osc.stop(t + seconds);
  }

  click() { this.blip(660, 480, 0.05, 'triangle', 0.06); }
  swing() { this.blip(900, 300, 0.08, 'sine', 0.05); }
  thud() { this.blip(240, 70, 0.12, 'square', 0.14); }
  craft() { this.blip(330, 220, 0.08, 'square', 0.1); this.blip(520, 700, 0.1, 'triangle', 0.07, 0.07); }
  sizzle() { this.blip(1400, 900, 0.16, 'sawtooth', 0.03); this.blip(1200, 800, 0.14, 'sawtooth', 0.03, 0.1); }
  shriek() { this.blip(1500, 2400, 0.35, 'sawtooth', 0.07); this.blip(1900, 900, 0.4, 'sawtooth', 0.05, 0.12); }
  chop() { this.blip(300, 90, 0.09, 'square', 0.13); }
  pick() { this.blip(880, 1320, 0.07, 'sine', 0.08); }
  eat() { this.blip(420, 240, 0.1, 'sine', 0.09); this.blip(380, 220, 0.1, 'sine', 0.08, 0.12); }
  feed() { this.blip(520, 780, 0.12, 'triangle', 0.08); this.blip(700, 990, 0.14, 'triangle', 0.06, 0.08); }
  growl() { this.blip(96, 55, 0.4, 'sawtooth', 0.11); }
  thunder() { this.blip(110, 32, 0.9, 'sawtooth', 0.13); this.blip(64, 28, 1.2, 'square', 0.07, 0.1); }
  hurt() { this.blip(210, 60, 0.18, 'square', 0.15); }
  dawn() { this.blip(392, 392, 0.16, 'triangle', 0.08); this.blip(494, 494, 0.16, 'triangle', 0.08, 0.13); this.blip(587, 587, 0.3, 'triangle', 0.09, 0.26); }
  win() { [523, 659, 784, 1046].forEach((f, i) => this.blip(f, f, 0.22, 'square', 0.07, i * 0.13)); }
}
