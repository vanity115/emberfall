// audio.js — tiny WebAudio synth for Emberfall: no audio files, every sound is
// an oscillator blip shaped by a gain envelope. Created lazily on the first
// key press or click, so the page never needs autoplay permission up front.

export class SoundBank {
  constructor() {
    this.audio = null;
    this.muted = false;
  }

  unlock() {
    if (this.audio) return;
    try {
      const Ctx = window.AudioContext ?? window.webkitAudioContext;
      this.audio = new Ctx();
    } catch {
      this.audio = null;
    }
  }

  tone(start, end, length, shape = 'sine', loud = 0.08, when = 0) {
    if (!this.audio || this.muted) return;
    const now = this.audio.currentTime + when;
    const osc = this.audio.createOscillator();
    const amp = this.audio.createGain();
    osc.type = shape;
    osc.frequency.setValueAtTime(Math.max(24, start), now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, end), now + length);
    amp.gain.setValueAtTime(loud, now);
    amp.gain.exponentialRampToValueAtTime(0.001, now + length);
    osc.connect(amp);
    amp.connect(this.audio.destination);
    osc.start(now);
    osc.stop(now + length + 0.02);
  }

  chopWood() { this.tone(210, 70, 0.09, 'square', 0.12); }
  gather() { this.tone(740, 1180, 0.07, 'sine', 0.07); }
  munch() { this.tone(430, 250, 0.1, 'sine', 0.09); this.tone(390, 230, 0.1, 'sine', 0.07, 0.11); }
  stoke() { this.tone(520, 820, 0.12, 'triangle', 0.08); this.tone(680, 990, 0.14, 'triangle', 0.05, 0.07); }
  swing() { this.tone(320, 140, 0.08, 'sawtooth', 0.06); }
  thud() { this.tone(150, 60, 0.16, 'square', 0.14); }
  snarl() { this.tone(95, 52, 0.42, 'sawtooth', 0.1); }
  yelp() { this.tone(620, 180, 0.16, 'square', 0.08); }
  hurt() { this.tone(200, 55, 0.18, 'square', 0.14); }
  craft() { this.tone(520, 520, 0.09, 'triangle', 0.07); this.tone(780, 780, 0.11, 'triangle', 0.07, 0.09); }
  sunrise() { this.tone(392, 392, 0.18, 'triangle', 0.07); this.tone(494, 494, 0.18, 'triangle', 0.07, 0.14); this.tone(587, 587, 0.34, 'triangle', 0.08, 0.28); }
  triumph() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, f, 0.24, 'square', 0.06, i * 0.14)); }
  tap() { this.tone(660, 480, 0.05, 'triangle', 0.05); }
}
