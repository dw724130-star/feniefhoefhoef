/**
 * CheckmatePad — Procedural Web Audio Sound Engine
 * Zero external audio files needed; unlocks automatically on first iPad tap.
 */

class SoundEngine {
  constructor() {
    this.enabled = localStorage.getItem('checkmatepad_sound') !== 'off';
    this.ctx = null;
  }

  unlock() {
    if (!this.enabled) return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.ctx = new AudioCtx();
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  toggle() {
    this.enabled = !this.enabled;
    localStorage.setItem('checkmatepad_sound', this.enabled ? 'on' : 'off');
    if (this.enabled) this.unlock();
    return this.enabled;
  }

  _tone(freq, dur, type = 'sine', gainVal = 0.14, freqEnd = null, delay = 0) {
    if (!this.enabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (freqEnd) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainVal, now + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  move() {
    this._tone(240, 0.075, 'triangle', 0.16, 120);
  }

  capture() {
    this._tone(190, 0.11, 'sawtooth', 0.14, 75);
    this._tone(520, 0.06, 'triangle', 0.09, 260, 0.01);
  }

  check() {
    this._tone(660, 0.12, 'triangle', 0.15, 580);
    this._tone(880, 0.16, 'triangle', 0.12, 740, 0.07);
  }

  portal() {
    this._tone(320, 0.22, 'sine', 0.15, 940);
    this._tone(640, 0.18, 'triangle', 0.08, 220, 0.06);
  }

  midas() {
    this._tone(880, 0.14, 'sine', 0.12);
    this._tone(1320, 0.22, 'sine', 0.12, null, 0.07);
  }

  sniper() {
    this._tone(1200, 0.14, 'sawtooth', 0.16, 140);
    this._tone(110, 0.16, 'square', 0.12, 45, 0.02);
  }

  catapult() {
    this._tone(180, 0.18, 'triangle', 0.16, 520);
    this._tone(120, 0.14, 'sawtooth', 0.13, 55, 0.16);
  }

  horror() {
    this._tone(92, 0.35, 'sawtooth', 0.13, 52);
    this._tone(131, 0.32, 'sine', 0.1, 70, 0.04);
  }

  win() {
    this._tone(523.25, 0.16, 'triangle', 0.14, null, 0);
    this._tone(659.25, 0.16, 'triangle', 0.14, null, 0.1);
    this._tone(783.99, 0.28, 'triangle', 0.16, null, 0.2);
  }

  lose() {
    this._tone(340, 0.2, 'sawtooth', 0.11, 240, 0);
    this._tone(230, 0.32, 'sawtooth', 0.12, 130, 0.15);
  }
}

export const sound = new SoundEngine();
