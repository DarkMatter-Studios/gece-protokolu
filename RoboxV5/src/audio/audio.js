import { renderOpening } from './opening.js';
import { storage } from '../core/storage.js';

function renderSignalBed(audio) {
  const rate=24000, length=24;
  const buffer=audio.createBuffer(1,rate*length,rate);
  const samples=buffer.getChannelData(0);
  for(let i=0;i<samples.length;i++) {
    const t=i/rate, a=t*Math.PI*2;
    const swell=.45-.32*Math.cos(a/12);
    const pulse=Math.exp(-3*(t%3));
    samples[i]=.13*Math.sin(55*a)+swell*(.13*Math.sin(82.5*a)+.095*Math.sin(110*a+.55*Math.sin(a/8))
      +.07*Math.sin(164.75*a))+.095*pulse*Math.sin(41*a)+.035*Math.sin(247*a)*Math.sin(a/24)**4;
  }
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

    document.addEventListener('visibilitychange', () => {
      this._syncMusicGain();
      if(this.reel) {
        if(document.hidden) this.pauseReel();
        else this.resumeReel();
      }
    });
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
    const target = document.hidden || this.reel ? 0 : this.prefs.music;
    this.musicGain.gain.setTargetAtTime(target, this.ctx.currentTime, 0.05);
  }

  beginReel() {
    this.unlock();
    if (!this.ctx || !this.master) return;
    this.soundtrack ??= renderOpening(this.ctx);
    const gain=this.ctx.createGain();
    gain.gain.value=this.prefs.sfx;
    gain.connect(this.master);
    this.reel={gain,offset:0,source:null};
    this._syncMusicGain();
    this.resumeReel();
  }

  resumeReel() {
    const r=this.reel;
    if(!r || r.source || r.offset>=this.soundtrack.duration) return;
    const src=this.ctx.createBufferSource();
    src.buffer=this.soundtrack;
    src.connect(r.gain);
    src.onended=()=>src.disconnect();
    r.start=this.ctx.currentTime;
    r.source=src;
    src.start(r.start,r.offset);
  }

  reelTime() {
    if(!this.reel || this.ctx.state!=='running') return null;
    const r=this.reel;
    return r.offset+(r.source?this.ctx.currentTime-r.start:0);
  }

  pauseReel() {
    const r=this.reel;
    if(!r?.source) return;
    r.offset+=this.ctx.currentTime-r.start;
    r.source.stop();
    r.source=null;
  }

  endReel() {
    const r=this.reel;
    if(!r) return;
    r.gain.gain.setTargetAtTime(0,this.ctx.currentTime,.014);
    r.source?.stop(this.ctx.currentTime+.08);
    setTimeout(()=>r.gain.disconnect(),150);
    this.reel=null;
    this._syncMusicGain();
  }

  startMusic() {
    if (!this.ctx || !this.musicGain || this.musicSource) return;
    this.musicBuffer ??= renderSignalBed(this.ctx);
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

  playStep(stage,seconds,turn) {
    this.unlock();
    const s=this.prefs.sfx;
    const start=turn?.21*seconds:0;
    const period=(seconds-start)/(stage<3?3:5);
    for(let i=0;i<(stage<3?3:5);i++) {
      const at=start+i*period;
      if(stage<3) {
        const grip=at+period*.29;
        this._tone(135,312,period*.23,s*.064,'triangle',at);
        this._noiseBurst(2300,2,.042,s*.19,grip);
        this._tone(165,66,.092,s*.21,'sine',grip);
        this._noiseBurst(stage===2?480:760,1.1,period*.60,s*.18,grip+.02);
        this._tone(96,49,period*.51,s*.14,'triangle',grip+.03);
        if(stage===2) this._noiseBurst(1260,2,.075,s*.13,at+period*.8);
      } else {
        const hit=at+period*.95;
        this._tone(228,155,period*.6,s*.065,'triangle',at);
        this._tone(i%2?129:145,48,.11,s*.25,'sine',hit);
        this._noiseBurst(940+i%2*220,1.6,.067,s*.18,hit);
      }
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

  crackle(gain=1) {
    const s=this.prefs.sfx*gain;
    this._noiseBurst(3900,1.2,.045,s*.22);
    this._noiseBurst(1800,2,.075,s*.14,.065);
    this._tone(96,52,.11,s*.055,'sawtooth');
    this._noiseBurst(5200,1.7,.026,s*.22,.16);
  }

  discharge() {
    this.crackle(2);
    this._noiseBurst(1350,.8,.17,this.prefs.sfx*.45);
    this._tone(550,52,.44,this.prefs.sfx*.25,'sawtooth');
    this._tone(48,114,.9,this.prefs.sfx*.28);
  }

  heartbeat() {
    const s=this.prefs.sfx;
    this._tone(111,38,.32,s*.64);
    this._noiseBurst(180,1,.15,s*.28);
    this._tone(94,43,.23,s*.44,'sine',.21);
    this._tone(205,104,.1,s*.1,'triangle',.22);
  }

  playModule(removing,seconds) {
    this.unlock();
    const s=this.prefs.sfx;
    const lock=removing?.025:seconds*.74;
    this._noiseBurst(950,1.8,.16,s*.21,removing?.06:0);
    this._tone(removing?460:105,removing?88:490,seconds*.76,s*.1,'triangle');
    this._tone(removing?320:120,removing?80:265,seconds*.63,s*.08,'sawtooth',.08);
    for(const dt of [0,.068]) {
      this._noiseBurst(2800,3,.049,s*.29,lock+dt);
      this._tone(228,57,.13,s*.38,'sine',lock+dt);
    }
    this._tone(removing?490:740,removing?270:740,.18,s*.09,'sine',lock+.14);
  }

  playCollect() {
    this.unlock();
    const s=this.prefs.sfx;
    this._tone(82,330,.48,s*.23,'triangle');
    this._noiseBurst(1240,2,.1,s*.21,.06);
  }

  playBonk() {
    this.unlock();
    const s = this.prefs.sfx;
    this._tone(230, 82, 0.16, s * 0.28, 'triangle');
    this._tone(145, 72, 0.12, s * 0.22, 'sine', 0.06);
  }

  playVictory() {
    this.unlock();
    [110,165,247].forEach((hz,i)=>this._tone(hz,hz,.82,this.prefs.sfx*.17,'sine',i*.135));
  }
}

export const audio = new AsmrAudioEngine();
