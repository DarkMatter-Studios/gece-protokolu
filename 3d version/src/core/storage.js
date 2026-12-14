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

  _read(key) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  }

  _write(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch {
      return false;
    }
  }

  loadState() {
    return this._read(this.stateKey);
  }

  saveState(state) {
    return this._write(this.stateKey, state);
  }

  clearState() {
    try {
      localStorage.removeItem(this.stateKey);
      return true;
    } catch {
      return false;
    }
  }

  loadAudio() {
    return Object.assign(defaultAudioPrefs(), this._read(this.audioKey) || {});
  }

  saveAudio(prefs) {
    return this._write(this.audioKey, prefs);
  }
}

export const storage = new LocalStorageAdapter();
