// Tiny WebAudio synth: no audio files, every sound is an oscillator.
export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.laserTimer = 0;
  }

  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  tone(freq, dur, type, vol, slideTo) {
    if (this.muted || !this.ctx) return;
    const t0 = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol || 0.08, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  laserTick(dt) {
    this.laserTimer -= dt;
    if (this.laserTimer <= 0) {
      this.laserTimer = 0.09;
      this.tone(880 + Math.random() * 220, 0.06, 'sawtooth', 0.025);
    }
  }

  pickup() { this.tone(520, 0.09, 'triangle', 0.06, 780); }
  sale() { this.tone(660, 0.12, 'sine', 0.09, 990); setTimeout(() => this.tone(990, 0.14, 'sine', 0.08, 1320), 90); }
  discovery() { this.tone(440, 0.25, 'sine', 0.09, 880); setTimeout(() => this.tone(880, 0.3, 'sine', 0.07, 1174), 140); }
  damage() { this.tone(140, 0.22, 'square', 0.1, 70); }
  dock() { this.tone(330, 0.15, 'triangle', 0.08, 495); }
  click() { this.tone(700, 0.05, 'square', 0.04); }
  denied() { this.tone(180, 0.15, 'square', 0.07, 120); }
  win() {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'sine', 0.09), i * 130));
  }
}
