import { storage } from '../core/storage.js';

function renderCozySoundtrack(audio) {
  const sampleRate = 24000;
  const step = 60 / 106 / 4;
  const bars = [
    { bass: 45, chord: [57, 60, 64, 67], lead: [[0, 76, 2], [3, 72, 2], [6, 74, 2], [8, 76, 4], [14, 79, 2]] },
    { bass: 41, chord: [53, 57, 60, 64], lead: [[0, 77, 3], [4, 76, 2], [7, 72, 2], [10, 69, 4]] },
    { bass: 48, chord: [55, 60, 64, 67], lead: [[0, 72, 2], [3, 76, 2], [6, 79, 2], [8, 81, 4], [14, 79, 2]] },
    { bass: 43, chord: [55, 59, 62, 67], lead: [[0, 74, 3], [4, 71, 3], [8, 74, 3], [12, 76, 3]] },
    { bass: 45, chord: [57, 60, 64, 67], lead: [[0, 76, 2], [3, 72, 2], [6, 76, 2], [8, 81, 4], [14, 84, 2]] },
    { bass: 41, chord: [53, 57, 60, 65], lead: [[0, 84, 3], [4, 81, 3], [8, 77, 2], [11, 76, 3]] },
    { bass: 50, chord: [57, 62, 65, 69], lead: [[0, 77, 2], [3, 74, 2], [6, 72, 2], [8, 74, 4], [14, 77, 2]] },
    { bass: 43, chord: [55, 59, 62, 67], lead: [[0, 79, 3], [4, 74, 3], [8, 71, 2], [11, 72, 2], [14, 71, 1]] }
  ];
  const buffer = audio.createBuffer(1, Math.round(bars.length * 16 * step * sampleRate), sampleRate);
  const samples = buffer.getChannelData(0);
  const tau = Math.PI * 2;

  function voice(start, length, midi, volume, shape) {
    const offset = Math.round(start * step * sampleRate);
    const frames = Math.floor(length * step * sampleRate);
    const cycles = (440 * Math.pow(2, (midi - 69) / 12)) / sampleRate;
    for (let i = 0; i < frames && offset + i < samples.length; i++) {
      const phase = (i * cycles) % 1;
      const env = Math.min(1, i / 220, (frames - i - 1) / 520) * (1 - 0.42 * (i / frames));
      samples[offset + i] += shape(phase) * env * volume;
    }
  }

  const warmPulse = (p) => 0.72 * Math.sin(tau * p) + 0.18 * Math.sin(tau * p * 2) + (p < 0.25 ? 0.14 : -0.06);
  const triangle = (p) => 1 - 4 * Math.abs(p - 0.5);
  const sine = (p) => Math.sin(tau * p);
  const arp = [0, 1, 2, 1, 3, 2, 1, 2];

  bars.forEach(({ bass, chord, lead }, bar) => {
    const start = bar * 16;
    for (let i = 0; i < 16; i += 2) {
      voice(start + i, 1.35, chord[arp[i / 2]], 0.09, triangle);
    }
    for (const beat of [0, 4, 8, 12]) {
      voice(start + beat, 2.7, bass + (beat === 12 ? 7 : 0), 0.2, triangle);
      voice(start + beat, 0.7, 31, 0.1, sine);
    }
    for (const [at, pitch, duration] of lead) {
      voice(start + at, duration * 0.9, pitch, 0.2, warmPulse);
    }
  });
  return buffer;
}

export class AsmrAudioEngine {
  constructor() {
    this.prefs = storage.loadAudio();
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.musicBuffer = null;
    this.musicSource = null;
    this.noiseBuffer = null;

    document.addEventListener('visibilitychange', () => this._syncMusicGain());
  }

  unlock() {
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!this.ctx) {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.connect(this.ctx.destination);

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0;
        this.musicGain.connect(this.master);

        this._createNoiseBuffer();
      }
      this.master.gain.setTargetAtTime(this.prefs.master, this.ctx.currentTime, 0.03);
      this._syncMusicGain();
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      this.startMusic();
    } catch {
      // Audio unavailable
    }
  }

  _createNoiseBuffer() {
    const len = Math.floor(this.ctx.sampleRate * 0.18);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    this.noiseBuffer = buf;
  }

  setVolume(channel, value) {
    this.prefs[channel] = Math.min(1, Math.max(0, Number(value) || 0));
    storage.saveAudio(this.prefs);
    if (this.ctx && this.master) {
      this.master.gain.setTargetAtTime(this.prefs.master, this.ctx.currentTime, 0.03);
      this._syncMusicGain();
    }
  }

  toggleMute() {
    this.setVolume('master', this.prefs.master > 0.01 ? 0 : 0.6);
    return this.prefs.master > 0.01;
  }

  _syncMusicGain() {
    if (!this.ctx || !this.musicGain) return;
    const target = document.hidden ? 0 : this.prefs.music;
    this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
  }

  startMusic() {
    if (!this.ctx || !this.musicGain || this.musicSource) return;
    this.musicBuffer ??= renderCozySoundtrack(this.ctx);
    const src = this.ctx.createBufferSource();
    src.buffer = this.musicBuffer;
    src.loop = true;
    src.connect(this.musicGain);
    src.onended = () => src.disconnect();
    src.start();
    this.musicSource = src;
  }

  _tone(hzStart, hzEnd, dur, amp, type = 'sine', delay = 0) {
    if (!this.ctx || !this.master || amp <= 0.0005) return;
    const t = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(hzStart, t);
    if (hzEnd !== hzStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, hzEnd), t + dur);
    }
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + Math.min(0.012, dur * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  _noiseBurst(freq, q, dur, amp, delay = 0) {
    if (!this.ctx || !this.noiseBuffer || !this.master || amp <= 0.0005) return;
    const t = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(freq, t);
    filter.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(amp, t + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.01);
  }

  // ASMR Lego Snap ("Clack"): filtered noise burst + woody/plastic resonant click
  playSnap() {
    this.unlock();
    const s = this.prefs.sfx;
    this._noiseBurst(2300, 3.8, 0.032, s * 0.28);
    this._tone(2150, 920, 0.038, s * 0.2, 'triangle');
    this._tone(640, 880, 0.045, s * 0.12, 'sine', 0.012);
  }

  // Crisp Tactile Lego Plastic Button Click
  playLegoClick() {
    this.unlock();
    const s = this.prefs.sfx;
    this._noiseBurst(2600, 4.2, 0.022, s * 0.22);
    this._tone(1680, 740, 0.028, s * 0.16, 'triangle');
    this._tone(520, 680, 0.03, s * 0.08, 'sine', 0.008);
  }

  // Mechanical Gear / Wrench Boot Whir
  playBootWhir() {
    this.unlock();
    const s = this.prefs.sfx;
    [320, 440, 560, 720].forEach((hz, i) => {
      this._tone(hz, hz * 1.15, 0.09, s * 0.11, 'triangle', i * 0.08);
      this._noiseBurst(1500 + i * 220, 3.0, 0.03, s * 0.08, i * 0.08);
    });
  }

  // Block Detach ("Pop"): soft pitched-down hollow pop
  playPop() {
    this.unlock();
    const s = this.prefs.sfx;
    this._tone(480, 175, 0.07, s * 0.22, 'sine');
    this._noiseBurst(900, 1.8, 0.025, s * 0.1);
  }

  // Drawer / Sheet / Assistant Spring Whoosh
  playWhoosh(opening = true) {
    this.unlock();
    const u = this.prefs.voice;
    this._noiseBurst(opening ? 950 : 620, 1.1, 0.11, u * 0.14);
    this._tone(opening ? 320 : 480, opening ? 540 : 280, 0.09, u * 0.09, 'sine');
  }

  playTick() {
    this.unlock();
    this._tone(1350, 980, 0.024, this.prefs.voice * 0.11, 'triangle');
  }

  playStep(legCount = 2) {
    this.unlock();
    const s = this.prefs.sfx;
    if (legCount === 0) {
      this._noiseBurst(750, 1.5, 0.06, s * 0.14);
      this._tone(190, 130, 0.07, s * 0.14, 'triangle');
    } else if (legCount === 1) {
      this._tone(240, 380, 0.08, s * 0.16, 'sine');
      this._tone(160, 110, 0.06, s * 0.16, 'triangle', 0.08);
    } else {
      this._tone(180, 105, 0.055, s * 0.18, 'triangle');
      this._noiseBurst(1200, 2.2, 0.025, s * 0.1);
    }
  }

  playTurn() {
    this.unlock();
    const s = this.prefs.sfx;
    this._tone(290, 440, 0.11, s * 0.14, 'sawtooth');
  }

  playScan() {
    this.unlock();
    const s = this.prefs.sfx;
    this._tone(580, 1280, 0.22, s * 0.15, 'sine');
    this._tone(1180, 740, 0.16, s * 0.1, 'triangle', 0.12);
  }

  playCollect() {
    this.unlock();
    const s = this.prefs.sfx;
    [523, 659, 784, 1046].forEach((hz, i) => {
      this._tone(hz, hz * 1.02, 0.18, s * 0.2, 'triangle', i * 0.065);
    });
  }

  playBonk() {
    this.unlock();
    const s = this.prefs.sfx;
    this._tone(230, 82, 0.16, s * 0.28, 'triangle');
    this._tone(145, 72, 0.12, s * 0.22, 'sine', 0.06);
  }

  playVictory() {
    this.unlock();
    const s = this.prefs.sfx;
    [523, 659, 784, 987, 1046].forEach((hz, i) => {
      this._tone(hz, hz, 0.24, s * 0.22, 'triangle', i * 0.09);
    });
  }
}

export const audio = new AsmrAudioEngine();
