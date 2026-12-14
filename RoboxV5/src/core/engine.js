import tr from '../field/tr.json' with { type: 'json' };
export const levels = [
  {
    name: 'İlk Atış',
    site: 'Hurda sahası',
    part: 'Sol kol',
    color: '#ff352b',
    map: [
      '#########',
      '#########',
      '#S..P...#',
      '###.###.#',
      '#.......#',
      '#########'
    ],
    intro: tr.chapter_1_start,
    hint: 'Üç kez move(1) ekle. Işıklı halkada parçaTak() komutunu çalıştır.',
    memory: tr.chapter_1_memory
  },
  {
    name: 'Kilitli Hat',
    site: 'Eski trafo odası',
    part: 'Sol bacak',
    color: '#ffede3',
    map: [
      '#########',
      '#S.E.D.P#',
      '###.###.#',
      '#.......#',
      '#########'
    ],
    intro: tr.chapter_2_start,
    hint: 'İki kez move(1), ardından güçVer() kullan. Bir adım ilerle, kapıAç() komutunu ver. Üç adım daha at ve parçaTak() kullan.',
    memory: tr.chapter_2_memory
  },
  {
    name: 'Pres',
    site: 'Söküm hattı',
    part: 'Sağ bacak',
    color: '#ff3928',
    map: [
      '#########',
      '#S.B..###',
      '####..###',
      '####T.P##',
      '#########'
    ],
    intro: tr.chapter_3_start,
    hint: 'İlk üç kareyi bir döngüde geç. Her turda sandığın önünde olup olmadığını kontrol et.',
    memory: tr.chapter_3_memory
  },
  {
    name: 'Ayna',
    site: 'Montaj salonu',
    part: 'Kafa modülü',
    color: '#ffefdf',
    map: [
      '#########',
      '#SE.#.DP#',
      '###.#T#.#',
      '#..T..#.#',
      '#########'
    ],
    intro: tr.chapter_4_start,
    hint: 'Parçada olmadığın sürece çevreni yeniden oku. Röleye güç vermen gerekiyor mu? Pres mi, kapı mı, duvar mı var?',
    memory: tr.chapter_4_memory
  }
];

export const actions = {
  x: 'x +=',
  y: 'y +=',
  go: 'move(1)',
  back: 'move(-1)',
  right: 'turn(90°)',
  left: 'turn(-90°)',
  wait: 'wait()',
  scan: 'tara()',
  collect: 'parçaTak()',
  power: 'güçVer()',
  open: 'kapıAç()',
  push: 'it()',
  pull: 'çek()',
  interact: 'etkileş()',
  repair: 'antenOnar()'
};

export const sensors = {
  relay: 'röledeMi()',
  lockedDoor: 'önKapıKilitliMi()',
  leftPath: 'soldaYolVarMı()',
  ahead: 'önBoşMu()',
  rightFree: 'sağBoşMu()',
  leftFree: 'solBoşMu()',
  eastFree: 'doğuBoşMu()',
  westFree: 'batıBoşMu()',
  southFree: 'güneyBoşMu()',
  northFree: 'kuzeyBoşMu()',
  wall: 'önKapalıMı()',
  part: 'parçadaMı()',
  door: 'kapıAçıkMı()',
  energy: 'güçVarMı()',
  danger: 'presAktifMi()',
  object: 'sandıkVarMı()',
  goal: 'hedefteMi()'
};

export const controls = ['if', 'else if', 'else', 'for'];

export const isAxis = (k) => k === 'x' || k === 'y';
export const isStep = (value) => value === -1 || value === 1;

export const dirs = [
  [1, 0],
  [0, 1],
  [-1, 0],
  [0, -1]
];

export function fresh(i) {
  const map = levels[i].map;
  const y = map.findIndex((r) => r.includes('S'));
  const by = map.findIndex((r) => r.includes('B'));
  return {
    i,
    charge: 2**i,
    x: map[y].indexOf('S'),
    y,
    d: 0,
    power: false,
    open: false,
    t: 0,
    box: by < 0 ? null : [map[by].indexOf('B'), by],
    done: false
  };
}

export function tile(w, x = w.x, y = w.y) {
  const base=levels[w.i].map[y]?.[x] || '#';
  if(w.relay)return x===w.relay[0]&&y===w.relay[1]?'E':base==='E'?'.':base;
  return base;
}

export function adjacent(w, offset = 0) {
  const [dx, dy] = dirs[(w.d + offset + 4) % 4];
  return [w.x + dx, w.y + dy];
}

export function blocked(w, x, y) {
  const k = tile(w, x, y);
  return (
    k === '#' ||
    (k === 'D' && !w.open) ||
    (k === 'T' && w.t % 2 === 0) ||
    w.box?.join() === [x, y].join()
  );
}

export function sense(w, s) {
  const a = adjacent(w);
  const k = tile(w);
  switch (s) {
    case 'relay':
      return k==='E';
    case 'lockedDoor':
      return tile(w,...a)==='D'&&!w.open;
    case 'ahead':
      return !blocked(w, ...a);
    case 'rightFree':
      return !blocked(w, ...adjacent(w, 1));
    case 'leftPath':
      return tile(w,...adjacent(w,-1))!=='#';
    case 'leftFree':
      return !blocked(w, ...adjacent(w, -1));
    case 'eastFree':
      return !blocked(w, w.x + 1, w.y);
    case 'westFree':
      return !blocked(w, w.x - 1, w.y);
    case 'southFree':
      return !blocked(w, w.x, w.y + 1);
    case 'northFree':
      return !blocked(w, w.x, w.y - 1);
    case 'wall':
      return blocked(w, ...a);
    case 'part':
      return k === 'P';
    case 'goal':
      return k === 'P' || k === 'X';
    case 'energy':
      return w.power;
    case 'danger':
      return tile(w, ...a) === 'T' && w.t % 2 === 0;
    case 'object':
      return w.box?.join() === a.join();
    case 'door':
      return w.open;
    default:
      return false;
  }
}

export function act(w, cmd, arg) {
  const a = adjacent(w);
  const b = adjacent(w, 2);
  const k = tile(w);
  if (cmd === 'interact') {
    cmd = k === 'P' ? 'collect' : k === 'E' ? 'power' : k === 'X' ? 'repair' : 'open';
  }
  if (isAxis(cmd) || cmd === 'go' || cmd === 'back') {
    if (isAxis(cmd) && !isStep(arg)) {
      throw new Error('Koordinat işlemi için -1 veya 1 kullan.');
    }
    const [x, y] = isAxis(cmd)
      ? [w.x + (cmd === 'x' ? arg : 0), w.y + (cmd === 'y' ? arg : 0)]
      : cmd === 'go'
        ? a
        : b;
    if (blocked(w, x, y)) {
      if(tile(w,x,y)==='T')throw new Error('Pres aşağıda. Önüne dön, presAktifMi() ile kontrol et ve gerekirse wait() kullan.');
      if(tile(w,x,y)==='D')throw new Error(w.power?'Kapıya dön ve kapıAç() kullan.':'Kapı kilitli. Rölenin üzerinde güçVer() kullan.');
      if(w.box?.join()===[x,y].join())throw new Error('Sandığa takıldım. Önümdeyse it() kullanabilirim.');
      throw new Error('Yol kapalı. Burada durdum. Yönümü veya zamanlamayı değiştirelim.');
    }
    if (isAxis(cmd)) {
      w.d = cmd === 'x' ? (arg === 1 ? 0 : 2) : arg === 1 ? 1 : 3;
    }
    [w.x, w.y] = [x, y];
  }
  if (cmd === 'left' || cmd === 'right') {
    w.d = (w.d + (cmd === 'right' ? 1 : 3)) % 4;
  }
  if (cmd === 'power') {
    if (w.i < 1 || k !== 'E') {
      throw new Error('Enerji rölesinin üzerinde olmalıyım.');
    }
    w.power = true;
  }
  if (cmd === 'open') {
    if (!w.power || tile(w, ...a) !== 'D') {
      throw new Error('Önümde bir kapı ve rölede enerji olmalı.');
    }
    w.open = true;
  }
  if (cmd === 'push' || cmd === 'pull') {
    if (w.i < 1 || !sense(w, 'object')) {
      throw new Error('İki kolum ve önümde bir sandık gerekli.');
    }
    if (cmd === 'push') {
      const p = a.map((v, idx) => 2 * v - [w.x, w.y][idx]);
      if (blocked(w, ...p)) {
        throw new Error('Sandığın arkasında yer yok.');
      }
      w.box = p;
      [w.x, w.y] = a;
    } else {
      if (blocked(w, ...b)) {
        throw new Error('Arkam dolu.');
      }
      w.box = [w.x, w.y];
      [w.x, w.y] = b;
    }
  }
  if (cmd === 'collect') {
    if (k !== 'P') {
      throw new Error('Sinyal burada zayıf. Parçanın üzerine gelmeliyim.');
    }
    w.done = true;
  }
  if (cmd === 'repair') {
    if (k !== 'X' || !w.power) {
      throw new Error('Anten için röleden enerji ve çıkışa bağlantı gerekiyor.');
    }
    w.done = true;
  }
  w.t++;
}

export function validate(seq, depth = 0) {
  if (depth > 8) {
    throw new Error('En fazla sekiz kat iç içe blok kullanabilirsin.');
  }
  let prev = '';
  for (const n of seq) {
    if (!Object.hasOwn(actions, n.k) && !controls.includes(n.k)) {
      throw new Error('Bilinmeyen blok.');
    }
    if (['else', 'else if'].includes(n.k) && !['if', 'else if'].includes(prev)) {
      throw new Error('Bu dalı bir if bloğuna bağla.');
    }
    if (['if', 'else if'].includes(n.k)) {
      if(!Object.hasOwn(sensors,n.arg))throw new Error('Koşul yuvasına bir sensör yerleştir.');
    }
    if (n.k === 'for' && (!Number.isInteger(n.arg) || n.arg < 1 || n.arg > 9)) {
      throw new Error('Döngüye bir tekrar sayısı yerleştir.');
    }
    if (isAxis(n.k) && !isStep(n.arg)) {
      throw new Error(actions[n.k] + ' yuvasına -1 veya 1 bloğunu yerleştir.');
    }
    if (controls.includes(n.k)) {
      if (!n.body?.length) {
        throw new Error('Kontrol bloğunun içine bir komut yerleştir.');
      }
      validate(n.body, depth + 1);
    }
    prev = n.k;
  }
}

// Each iteration has its own address. An action becomes complete only after act() succeeds.
export function* execute(seq, w, history = new Map(), parent = '', loopDepth = 0) {
  let matched = false;
  for (const n of seq) {
    const key = parent + '/' + n.id + ':' + n.k;
    if (n.k === 'for') {
      for (let i = 1; i <= n.arg; i++) {
        const iteration = key + '#' + i;
        if (!history.has(iteration))
          yield { n, label: i + ' / ' + n.arg, key: iteration, value: true };
        yield* execute(n.body, w, history, iteration,loopDepth+1);
        if(w.done)return;
      }
    } else if (controls.includes(n.k)) {
      if (n.k === 'if') matched = false;
      const branch = key + ':' + n.arg + ':' + Number(matched);
      const yes = history.has(branch) ? history.get(branch) :
        !matched && (n.k === 'else' || sense(w,n.arg));
      if (!history.has(branch)) {
        yield { n, label: matched ? 'Atlandı' : yes ? 'Doğru' : 'Yanlış', key: branch, value: yes, loopDepth };
      }
      if (yes) {
        matched = true;
        yield* execute(n.body, w, history, branch,loopDepth);
      }
    } else if (!history.has(key) || history.get(key) !== (n.arg ?? null)) {
      yield { n, action: n.k, key, value: n.arg ?? null };
    }
  }
}

export function restoreWorld(index, saved) {
  const base=fresh(index);
  const valid=(x,y)=>Number.isInteger(x) && Number.isInteger(y) && tile(base,x,y)!=='#';
  if (!saved || saved.i!==index || !valid(saved.x,saved.y) ||
      ![0,1,2,3].includes(saved.d) || !Number.isSafeInteger(saved.t) || saved.t<0 ||
      (base.box && (!Array.isArray(saved.box) || !valid(...saved.box)))) return base;
  return { ...base, charge:Number.isFinite(saved.charge)?Math.max(0,Math.min(base.charge*(saved.done===true?2:1),saved.charge)):base.charge, x:saved.x, y:saved.y, d:saved.d, t:saved.t, power:saved.power===true,
    open:saved.open===true, box:base.box ? saved.box.slice(0,2) : null,
    done:saved.done===true && tile(base,saved.x,saved.y)==='P' };
}
