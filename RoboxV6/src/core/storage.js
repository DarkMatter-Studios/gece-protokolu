const STATE_KEY = 'robox.v6.state';
const AUDIO_KEY = 'robox.v6.audio';
const STUDENT_KEY = 'robox.v6.student';

export const STUDENT_DEPARTMENTS = [
  'Görsel Yetenek + Müzik',
  'Görsel Yetenek + Resim',
  'Müzik',
  'Resim',
  'Genel Yetenek'
];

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
  constructor(stateKey = STATE_KEY, audioKey = AUDIO_KEY, studentKey = STUDENT_KEY) {
    this.stateKey = stateKey;
    this.audioKey = audioKey;
    this.studentKey = studentKey;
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

  loadStudent() {
    const data = this._read(this.studentKey);
    if (
      data &&
      typeof data.fullName === 'string' &&
      data.fullName.trim() &&
      typeof data.studentNumber === 'string' &&
      data.studentNumber.trim() &&
      STUDENT_DEPARTMENTS.includes(data.department)
    ) {
      return data;
    }
    return null;
  }

  saveStudent(profile) {
    return this._write(this.studentKey, {
      fullName: String(profile?.fullName || '').trim(),
      studentNumber: String(profile?.studentNumber || '').trim(),
      department: String(profile?.department || '').trim(),
      savedAt: Date.now()
    });
  }

  clearStudent() {
    try {
      localStorage.removeItem(this.studentKey);
      return true;
    } catch {
      return false;
    }
  }
}

export const storage = new LocalStorageAdapter();
