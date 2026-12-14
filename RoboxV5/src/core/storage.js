const STATE_KEY = 'robox.v3.state';
const AUDIO_KEY = 'robox.v3.audio';

export const defaultAudioPrefs = () => ({
  master: 0.6,
  music: 0.24,
  sfx: 0.65,
  voice: 0.45
});

export const defaultStats = () => ({
  runs: 0,
  blocks: 0,
  ifs: 0,
  loops: 0,
  seconds: 0,
  errors: 0
});

/**
 * StorageAdapter interface:
 * Future cloud/Firebase + QR auth adapters only need to implement:
 *   loadState(), saveState(state), clearState(), loadAudio(), saveAudio(prefs)
 */
export class LocalStorageAdapter {
  constructor(stateKey = STATE_KEY, audioKey = AUDIO_KEY) {
    this.stateKey = stateKey;
    this.audioKey = audioKey;
  }

  startTest() { this.sandbox=new Map(); }

  remove(key) {
    if (this.sandbox) return this.sandbox.delete(key);
    try { localStorage.removeItem(key);return true; } catch {return false;}
  }

  _read(key) {
    if(this.sandbox&&key!==this.audioKey)return this.sandbox.get(key)??null;
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  _write(key, value) {
    if(this.sandbox){this.sandbox.set(key,structuredClone(value));return true;}
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  // The first profile can retain the anonymous save slots used by earlier builds.
  get fieldKey() { return 'robox.v3.expedition.1' + this.stateKey.slice(STATE_KEY.length); }

  get hasLegacy() { return !this._read('robox.v3.owner') && !!this._read(STATE_KEY); }

  async selectStudent(number, useLegacy) {
    // Local save selection only. Neither input field is written to persistent storage.
    const saltKey='robox.v3.install';
    let salt=this._read(saltKey);
    if (!salt) {
      salt=Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-');
      if (!this._write(saltKey,salt)) salt='robox-v3';
    }
    const bytes=new TextEncoder().encode(salt+'/'+number);
    let id;
    if (crypto.subtle) {
      const hash=await crypto.subtle.digest('SHA-256',bytes);
      id=Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,'0')).join('');
    } else {
      // Unsecured LAN previews may not expose SubtleCrypto.
      let a=5381,b=2166136261;
      for(const v of bytes){ a=Math.imul(a,33)^v; b=Math.imul(b^v,16777619); }
      id=(a>>>0).toString(36)+'-'+(b>>>0).toString(36);
    }
    let owner=this._read('robox.v3.owner');
    if (!owner && (useLegacy || !this.hasLegacy) && !this._read(STATE_KEY+'.'+id)) {
      this._write('robox.v3.owner',id);
      owner=id;
    }
    this.stateKey=owner===id?STATE_KEY:STATE_KEY+'.'+id;
  }

  loadState() {
    return this._read(this.stateKey);
  }

  saveState(state) {
    return this._write(this.stateKey, state);
  }

  clearState() {
    return this.remove(this.stateKey);
  }

  loadAudio() {
    return Object.assign(defaultAudioPrefs(), this._read(this.audioKey) || {});
  }

  saveAudio(prefs) {
    return this._write(this.audioKey, prefs);
  }
}

export const storage = new LocalStorageAdapter();
