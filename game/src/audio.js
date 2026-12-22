// Synthesised sound: engine hum, countdown beeps, pickup chimes, boost whoosh
// and a little finish fanfare. Everything is WebAudio oscillators and noise,
// started only after a user gesture; M mutes.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.engineOsc = null;
    this.engineGain = null;
  }

  ensure() {
    if (this.ctx || typeof AudioContext === 'undefined') return;
    this.ctx = new AudioContext();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.engineOsc = this.ctx.createOscillator();
    this.engineOsc.type = 'sawtooth';
    this.engineFilter = this.ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass';
    this.engineFilter.frequency.value = 420;
    this.engineGain = this.ctx.createGain();
    this.engineGain.gain.value = 0;
    this.engineOsc.connect(this.engineFilter).connect(this.engineGain).connect(this.master);
    this.engineOsc.start();
  }

  setEngine(speedRatio, racing) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const freq = 55 + speedRatio * 165;
    this.engineOsc.frequency.setTargetAtTime(freq, t, 0.06);
    this.engineFilter.frequency.setTargetAtTime(320 + speedRatio * 900, t, 0.08);
    this.engineGain.gain.setTargetAtTime(this.muted || !racing ? 0 : 0.035 + speedRatio * 0.05, t, 0.09);
  }

  tone(freq, dur, type = 'sine', vol = 0.16, slideTo = null, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  noise(dur, vol = 0.12, freq = 900) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const gain = this.ctx.createGain();
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t0);
  }

  beep(final) { this.tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.1); }
  pickup() { this.tone(660, 0.12, 'sine', 0.16); this.tone(990, 0.2, 'sine', 0.16, null, 0.09); }
  boost() { this.noise(0.7, 0.16, 1400); this.tone(300, 0.6, 'sawtooth', 0.07, 900); }
  shield() { this.tone(520, 0.35, 'sine', 0.14, 780); }
  bolt() { this.tone(1200, 0.3, 'square', 0.08, 300); }
  spin() { this.tone(700, 0.55, 'triangle', 0.16, 140); this.noise(0.4, 0.08, 600); }
  bump() { this.noise(0.12, 0.14, 240); }
  lap() { this.tone(784, 0.16, 'square', 0.09); this.tone(1046, 0.28, 'square', 0.09, null, 0.14); }
  fanfare() {
    [523, 659, 784, 1046, 784, 1046].forEach((f, i) => this.tone(f, 0.32, 'square', 0.1, null, i * 0.16));
  }
  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }
}
