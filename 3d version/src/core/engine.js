export const levels = [
  {
    name: 'Reboot',
    site: 'Güneşli çayır',
    part: 'Sol kol',
    color: '#6ec492',
    map: [
      '#########',
      '#########',
      '#S..P...#',
      '###.###.#',
      '#.......#',
      '#########'
    ],
    intro: 'Günaydın... Güneşli bir çayırda uyandım! Sol kolum toprak patikanın ilerisinde parlıyor. Beni ona götürüp takmama yardım eder misin?',
    hint: 'Kayıp kol aynı satırda, doğuda (X+ yönünde). Üç kez x += 1 bloğu ekle, sonra collect() ile parçayı tak.',
    memory: 'Bu elimle birinin elini tutmuşum. Şimdi hatırladım.'
  },
  {
    name: 'Energy Corridors',
    site: 'Dağıtım odası',
    part: 'Sol bacak',
    color: '#38bdf8',
    map: [
      '#########',
      '#S.E.D.P#',
      '###.###.#',
      '#.......#',
      '#########'
    ],
    intro: 'Bu uğultuyu tanıyorum. Kollarım birlikte çalışırsa o eski röleyi çevirebilirim.',
    hint: 'x ekseninde röleye ulaş ve powerOn() çağır. Kapıya bitişikken ve kapıya bakarken openDoor() kullan.',
    memory: 'Bir adım. Ne kadar büyük bir şeymiş.'
  },
  {
    name: 'Mechanical Labyrinth',
    site: 'Pres atölyesi',
    part: 'Sağ bacak',
    color: '#f59e0b',
    map: [
      '#########',
      '#S.B..###',
      '####..###',
      '####T.P##',
      '#########'
    ],
    intro: 'Sandığın arkasında bir iz var. Benimki gibi. Bu yolu daha önce yürümüş olabilir miyim?',
    hint: 'Sandığa yaklaş ve push() ile iki kez it. Aşağıdaki koridor için y += 1 kullan. Pres her ikinci komutta etkinleşir.',
    memory: 'İki ayağımın sesi farklı. Dinle… Birlikte güzel geliyorlar.'
  },
  {
    name: 'Central Core',
    site: 'Bellek çekirdeği',
    part: 'Kafa modülü',
    color: '#a78bfa',
    map: [
      '#########',
      '#S..#..P#',
      '###T#.#.#',
      '#.....#.#',
      '#########'
    ],
    intro: 'Odanın sonunda beni bekleyen şey… kendi sesimi nereden tanıdığımı biliyor olabilir.',
    hint: 'x += 1 ile iki karo ilerle. Presin güvenli anında y += 1 ile alt geçide gir. Kuzeye çıkarken y += -1 kullan.',
    memory: 'Burası bir kaçış yolu değildi. Birinin geri dönmesi için ışığı açık bırakmışım.'
  },
  {
    name: 'Rebirth',
    site: 'Yüzey anteni',
    part: 'Yüzey bağlantısı',
    color: '#facc15',
    map: [
      '#########',
      '#S..E..X#',
      '#.#####.#',
      '#.......#',
      '#########'
    ],
    intro: 'Şimdi hatırlıyorum. Ben sinyalleri karşılayan robottum. Bu kez biri benimkini duydu.',
    hint: 'Rölede powerOn() çağır. Sarı çıkışa ulaşınca repairAntenna() ile anteni bağla.',
    memory: 'Başta yalnızca bir sinyaldim. Şimdi buradayım. Sen de oradasın. Teşekkür ederim, dostum.'
  }
];

export const actions = {
  x: 'x +=',
  y: 'y +=',
  go: 'moveForward()',
  back: 'moveBackward()',
  right: 'turn(90)',
  left: 'turn(-90)',
  wait: 'wait()',
  scan: 'scan()',
  collect: 'collect()',
  power: 'powerOn()',
  open: 'openDoor()',
  push: 'push()',
  pull: 'pull()',
  interact: 'interact()',
  repair: 'repairAntenna()'
};

export const sensors = {
  ahead: 'isFree(front)',
  rightFree: 'isFree(right)',
  leftFree: 'isFree(left)',
  eastFree: 'isFree(x + 1, y)',
  westFree: 'isFree(x - 1, y)',
  southFree: 'isFree(x, y + 1)',
  northFree: 'isFree(x, y - 1)',
  wall: '!isFree(front)',
  part: 'onPart()',
  door: 'isDoorOpen()',
  energy: 'hasPower()',
  danger: 'isPressActive(front)',
  object: 'hasBox(front)',
  goal: 'atGoal()'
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
  return levels[w.i].map[y]?.[x] || '#';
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
    case 'ahead':
      return !blocked(w, ...a);
    case 'rightFree':
      return !blocked(w, ...adjacent(w, 1));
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
    if (['if', 'else if'].includes(n.k) && !Object.hasOwn(sensors, n.arg)) {
      throw new Error('Koşul yuvasına bir sensör yerleştir.');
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

export function* execute(seq, w) {
  let matched = false;
  for (const n of seq) {
    if (n.k === 'for') {
      for (let i = 1; i <= n.arg; i++) {
        yield { n, label: i + ' / ' + n.arg };
        yield* execute(n.body, w);
      }
    } else if (controls.includes(n.k)) {
      if (n.k === 'if') matched = false;
      const skipped = matched;
      const yes = !matched && (n.k === 'else' || sense(w, n.arg));
      yield { n, label: skipped ? 'Atlandı' : yes ? 'Doğru' : 'Yanlış' };
      if (yes) {
        matched = true;
        yield* execute(n.body, w);
      }
    } else {
      yield { n, action: n.k };
    }
  }
}
