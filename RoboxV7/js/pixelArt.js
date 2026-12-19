window.Robox = window.Robox || {};
window.Robox.PixelArt = (function () {
  'use strict';

  const TILE_SIZE = 48;

  const PALETTE = {
    // Deep shadows & crisp pixel outlines
    outline: '#0a060a',
    shadowDeep: '#130910',
    shadowMid: '#211018',
    shadowWarm: '#341620',

    // Autumn crimson foliage (6-tone ramp)
    leaf0: '#2d080e',
    leaf1: '#4d0e15',
    leaf2: '#75181e',
    leaf3: '#a32425',
    leaf4: '#cf3c2b',
    leaf5: '#eb6436',

    // Sunset / furnace warm amber-gold (4-tone ramp)
    amber0: '#b84b18',
    amber1: '#e87e24',
    amber2: '#ffbe47',
    amber3: '#fff1b8',

    // Weathered industrial steel / slate-blue (5-tone ramp)
    steel0: '#181e26',
    steel1: '#26303c',
    steel2: '#3a4859',
    steel3: '#56687a',
    steel4: '#7d91a3',

    // Antique brass / bronze (5-tone ramp)
    brass0: '#3d2817',
    brass1: '#634427',
    brass2: '#8f673c',
    brass3: '#bd9259',
    brass4: '#e3c389',

    // Warm ivory / parchment (4-tone ramp)
    ivory0: '#75685f',
    ivory1: '#ada093',
    ivory2: '#dfd3c3',
    ivory3: '#f7f0e4',

    // Jade / emerald (open doors, true sensor)
    jade0: '#194a32',
    jade1: '#2f8254',
    jade2: '#6de096',
  };

  // Offscreen cache for static/animated sprites
  const cache = Object.create(null);

  function makeCanvas(w, h) {
    if (typeof document !== 'undefined') {
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      return c;
    }
    return null;
  }

  function px(c, x, y, w, h, color) {
    c.fillStyle = color;
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }

  // Draws an outlined beveled metallic rectangle
  function drawBevelRect(c, x, y, w, h, fill, hi, lo, outline) {
    if (outline) px(c, x, y, w, h, outline);
    const ix = outline ? x + 1 : x;
    const iy = outline ? y + 1 : y;
    const iw = outline ? w - 2 : w;
    const ih = outline ? h - 2 : h;
    px(c, ix, iy, iw, ih, fill);
    px(c, ix, iy, iw, 1, hi);
    px(c, ix, iy, 1, ih, hi);
    px(c, ix, iy + ih - 1, iw, 1, lo);
    px(c, ix + iw - 1, iy, 1, ih, lo);
  }

  function buildKey() {
    const c = makeCanvas(TILE_SIZE, TILE_SIZE);
    if (!c) return null;
    const g = c.getContext('2d');
    // Subtle warm lantern halo
    px(g, 14, 10, 20, 26, 'rgba(255,190,71,0.16)');
    // Ornate golden-brass key
    // Bow (head ring)
    px(g, 16, 10, 16, 14, PALETTE.outline);
    px(g, 17, 11, 14, 12, PALETTE.brass3);
    px(g, 18, 12, 12, 10, PALETTE.amber2);
    px(g, 19, 12, 6, 2, PALETTE.amber3);
    px(g, 21, 14, 6, 6, PALETTE.outline);
    px(g, 22, 15, 4, 4, PALETTE.amber3);
    // Shaft
    px(g, 21, 24, 6, 16, PALETTE.outline);
    px(g, 22, 24, 4, 15, PALETTE.brass3);
    px(g, 23, 24, 2, 14, PALETTE.amber2);
    // Key teeth
    px(g, 26, 31, 7, 4, PALETTE.outline);
    px(g, 26, 32, 6, 2, PALETTE.amber2);
    px(g, 26, 36, 5, 4, PALETTE.outline);
    px(g, 26, 37, 4, 2, PALETTE.amber3);
    return c;
  }

  function buildSpike(frame) {
    const c = makeCanvas(TILE_SIZE, TILE_SIZE);
    if (!c) return null;
    const g = c.getContext('2d');
    const hi = frame === 1;
    // Heavy riveted dark-steel emitter base
    drawBevelRect(g, 3, 36, 42, 10, PALETTE.steel1, PALETTE.steel3, PALETTE.steel0, PALETTE.outline);
    // Warning crimson stripes
    for (let sx = 7; sx < 40; sx += 8) {
      px(g, sx, 39, 4, 4, hi ? PALETTE.leaf5 : PALETTE.leaf3);
    }
    // Three sharp glowing crimson-amber spikes
    const centers = [11, 24, 37];
    centers.forEach(function (cx, idx) {
      const tall = idx === 1 ? 24 : 18;
      for (let h = 0; h < tall; h++) {
        const halfW = Math.max(1, Math.floor(((tall - h) / tall) * 6));
        const y = 36 - h;
        px(g, cx - halfW - 1, y, halfW * 2 + 2, 1, PALETTE.outline);
        px(
          g,
          cx - halfW,
          y,
          halfW * 2,
          1,
          h > tall - 6 ? PALETTE.amber3 : h > tall - 11 ? PALETTE.leaf5 : PALETTE.leaf3
        );
        if (halfW > 1) {
          px(g, cx - halfW + 1, y, 1, 1, PALETTE.amber2);
        }
      }
    });
    // Crackling spark pixels
    px(g, hi ? 16 : 30, hi ? 16 : 20, 2, 2, PALETTE.amber3);
    px(g, hi ? 31 : 17, hi ? 22 : 14, 2, 2, PALETTE.leaf5);
    return c;
  }

  function buildDoor(open) {
    const c = makeCanvas(TILE_SIZE, TILE_SIZE);
    if (!c) return null;
    const g = c.getContext('2d');
    // Outer industrial steel-brass doorframe
    px(g, 4, 0, 40, TILE_SIZE, PALETTE.outline);
    px(g, 5, 0, 5, TILE_SIZE, PALETTE.brass2);
    px(g, 6, 0, 2, TILE_SIZE, PALETTE.brass4);
    px(g, 38, 0, 5, TILE_SIZE, PALETTE.brass1);
    px(g, 10, 0, 28, 6, PALETTE.steel2);
    // Indicator lantern at top
    px(g, 20, 1, 8, 4, PALETTE.outline);
    px(g, 21, 2, 6, 2, open ? PALETTE.jade2 : PALETTE.leaf5);

    if (open) {
      // Open doorway: dark shadowed archway with recessed side bars
      px(g, 10, 6, 28, TILE_SIZE - 6, 'rgba(10,6,10,0.45)');
      px(g, 11, 6, 3, TILE_SIZE - 6, PALETTE.steel1);
      px(g, 34, 6, 3, TILE_SIZE - 6, PALETTE.steel1);
      // Soft jade edge glow
      px(g, 14, 8, 1, TILE_SIZE - 10, 'rgba(109,224,150,0.35)');
      px(g, 33, 8, 1, TILE_SIZE - 10, 'rgba(109,224,150,0.35)');
    } else {
      // Heavy riveted bulkhead gate
      drawBevelRect(
        g,
        10,
        6,
        28,
        TILE_SIZE - 6,
        PALETTE.steel1,
        PALETTE.steel3,
        PALETTE.steel0,
        PALETTE.outline
      );
      // Crossed brass reinforcement bars
      px(g, 11, 22, 26, 4, PALETTE.outline);
      px(g, 12, 23, 24, 2, PALETTE.brass3);
      // Central locking wheel
      px(g, 19, 19, 10, 10, PALETTE.outline);
      px(g, 20, 20, 8, 8, PALETTE.brass2);
      px(g, 22, 22, 4, 4, PALETTE.leaf4);
      px(g, 23, 23, 2, 2, PALETTE.amber3);
    }
    return c;
  }

  function random(seed) {
    return () => {
      seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
      return seed / 4294967296;
    };
  }

  function light(g, x, y, r, color, opacity) {
    const glow = g.createRadialGradient(x, y, 0, x, y, r);
    glow.addColorStop(0, color);
    glow.addColorStop(0.38, color + '71');
    glow.addColorStop(1, color + '00');
    g.save();
    g.globalCompositeOperation = 'lighter';
    g.globalAlpha = opacity;
    g.fillStyle = glow;
    g.fillRect(x - r, y - r, 2 * r, 2 * r);
    g.restore();
  }

  const ink = {
    '#': '#190f21',
    '+': '#41243b',
    s: '#80526a',
    l: '#b88483',
    p: '#edb38a',
    a: '#fff0c2',
    w: '#ffffea',
    f: '#fba365',
    b: '#b94e3a',
    t: '#ffce8b',
    r: '#81162a',
    R: '#c51d27',
    v: '#ff4426',
    o: '#ff8433',
    g: '#ffcb48',
    j: '#237976',
    u: '#124553',
    n: '#152536',
    d: '#392034',
    e: '#713539',
    m: '#0f101e',
    y: '#ffef91',
    z: '#64b9a0',
  };
  // Separate hair, scarf, tunic, hands and articulated legs share one root at the hips.
  function hero(motion, frame, blink) {
    const key = 'lina' + motion + frame + blink;
    if (cache[key]) return cache[key];
    const c = makeCanvas(84, 72),
      g = c.getContext('2d');
    const walk = motion === 'walk',
      jump = motion === 'jump',
      reach = ['collect', 'open', 'warm', 'cool'].includes(motion);
    const phase = (frame * Math.PI) / 4;
    const sway = Math.round(Math.sin(phase));
    const reachPhase = Math.sin((frame / 7) * Math.PI);
    const bob = walk
      ? Math.round(1.4 * Math.cos(2 * phase))
      : jump
        ? -1
        : motion === 'collect'
          ? Math.round(7 * reachPhase)
          : frame < 4
            ? 0
            : 1;
    const lean = walk ? 2 : reach ? Math.round(4 * reachPhase) : motion === 'bump' ? -Math.round(3 * reachPhase) : 0;
    const dot = (x, y, w, h, ch) => px(g, x, y, w, h, ink[ch]);
    function pixels(x, y, lines) {
      lines.forEach((line, j) => {
        for (let i = 0; i < line.length; i++) if (ink[line[i]]) dot(x + i, y + j, 1, 1, line[i]);
      });
    }
    function limb(x, y, xx, yy, size, base, lighter) {
      const dist = Math.max(Math.abs(xx - x), Math.abs(yy - y), 1);
      for (let i = 0; i <= dist; i++) {
        const u = x + ((xx - x) * i) / dist,
          v = y + ((yy - y) * i) / dist;
        dot(u - size - 1, v - size - 1, size * 2 + 3, size * 2 + 3, '#');
        dot(u - size, v - size, size * 2 + 1, size * 2 + 1, base);
        dot(u + size, v - size, 1, size * 2 + 1, lighter);
      }
    }
    function leg(front) {
      const side = front ? 1 : -1;
      const dx = walk ? Math.round(10 * Math.cos(phase) * side) : jump ? side * 9 : side * 4;
      const lift = walk ? Math.round(6 * Math.max(0, -Math.sin(phase) * side)) : jump ? (front ? 6 : 10) : 0;
      const ky = 55 + Math.floor((bob - lift) * 0.6),
        kx = 42 + dx * 0.57 + lift * 0.7 + (reach ? 3 : 0);
      const x = 42 + dx,
        y = 65 - lift;
      limb(42 + side * 2, 48 + bob, kx, ky, 2, front ? 'n' : 'm', '+');
      limb(kx, ky, x, y - 2, 2, front ? 'e' : 'd', front ? 'b' : 's');
      dot(kx - 3, ky + 1, 7, 2, '#');
      dot(kx - 2, ky + 1, 5, 1, front ? 'g' : 's');
      dot(x - 3, y - 1, 10, 4, '#');
      dot(x - 2, y - 1, 7, 2, front ? 'e' : 'd');
      dot(x + 3, y, 3, 1, front ? 'f' : 'b');
      dot(x - 2, y + 1, 8, 1, '+');
    }
    leg(false);
    leg(true);
    g.translate(lean, bob);
    // Wind-blown ponytail and loose bangs
    pixels(15, 6 + sway, [
      '..........#######',
      '........##laaaawaa##',
      '......##paawwwwwwaap#',
      '.....#laaaaaaaaaapppl#',
      '....#lppaaaaapplllsls#',
      '....slpaapplllss++#rrr',
      '...#lpaplss++##...#Rvg#',
      '..#spapls+#.......#rr#',
      '..slppps#..........##',
      '.#slplls#',
      '.#llss+#',
      '#slsp+#',
      's+sl+#',
      '.+s+#',
      '.#s#',
      '.+#',
    ]);
    pixels(29, 5, [
      '..........#######',
      '.......###ppaaaaa##',
      '.....##paawwwwwwwaa##',
      '....#lpaawwwwwwwwwwww#',
      '...#lpaaawwaaaaawwwwaa#',
      '..#spaaapaaaaaapaaaaaaw#',
      '..#laapaaaaaapapaaaaaaaw#',
      '.#slppaaapaaapapppaaaapa#',
      '.#slppapppaalpalplpaappaa',
      '##sllpppplpplsallsllapp#a',
      'Rr#sllpplaalssplsfb#laa#.',
      'vR#sllplpasls+psftttb#pa#',
      'rr#sllllplsl+lfbttttt#..#',
      '.+#sslsspl#l+bbttt##t#',
      '..#s+slss#b#bftttt#mta#',
      '..#s+ss+s#fbfftttt#mta#',
      '..#+ss+#+#bfttffttttt#',
      '...#+ls++#bfffttttttt#',
      '...#sl#+##+bfffttbbt#',
      '...#+#.#r#bbffffttt#',
      '...#..#Rrrrbbb####',
    ]);
    if (blink) {
      dot(47, 18, 3, 3, 't');
      dot(47, 20, 3, 1, '#');
    }
    // Far arm swings opposite to the near arm.
    const swing = walk ? Math.round(Math.cos(phase) * 9) : 0;
    limb(46, 32, 47 + (reach ? 7 : swing), 40, 2, 'n', 'u');
    dot(46 + (reach ? 7 : swing), 41, 5, 4, '#');
    dot(47 + (reach ? 7 : swing), 41, 3, 2, 'b');
    pixels(29, 27, [
      '......##rrrRRRRRR##',
      '.....#rvvvvvoooovvR#',
      '....#RRoovvvvvvvRRr#',
      '....#rRRRRRRRRRrrrg#',
      '...#nurrRRrrr##ugyn#',
      '...#nuuujjuuujjjgun#',
      '..#nuuuujjujuujjgnu#',
      '..#nuujjujjuuujugnu#',
      '..#nujjuujnuuujugnn#',
      '.#nujjuujnuuunugunn#',
      '.#nujjujnuuunnugunn#',
      '.#nujujnnneeeeegeee#',
      '#nuujjnn#ebbbbgagee#',
      '#nujjuunn##dddddd##',
      '#nujuuujunnuuujjju#',
      '#ujunuuujnnuuujjuun#',
      'gjunuuujunnuuujjuunu#',
      'ynnnuujunnnuuujjuuung',
      '.##gugunnnnuuujggggg#',
      '...#gynnnnggggg#####',
      '.....#########',
    ]);
    const hand = reach ? 39 + Math.round(18 * reachPhase) : jump ? 29 : 39 - swing;
    const hy = reach ? 42 + Math.round((motion === 'collect' ? 3 : -8) * reachPhase) : jump ? 34 : 42 - Math.abs(swing) * 0.5;
    limb(37, 33, hand, hy - 2, 2, 'u', 'j');
    dot(hand - 3, hy - 2, 7, 3, '#');
    dot(hand - 2, hy - 2, 5, 1, 'g');
    dot(hand - 2, hy, 5, 4, '#');
    dot(hand - 1, hy, 3, 3, 'e');
    dot(hand + 2, hy, 1, 2, 'f');
    for (let i = 0; i < 31; i++) {
      const h = Math.round(28 + Math.sin(i * 0.22 - phase) * i * 0.16 + (walk ? -i * 0.15 : i * 0.12));
      const w = i > 25 ? Math.max(1, 30 - i) : 5;
      dot(35 - i, h - 1, 1, w + 2, 'r');
      dot(35 - i, h, 1, w, 'R');
      dot(35 - i, h, 1, 1, i % 13 < 7 ? 'v' : 'o');
    }
    return (cache[key] = c);
  }

  function getObjectSprite(name) {
    if (!cache[name]) {
      if (name === 'key') cache[name] = buildKey();
      if (name === 'spike1' || name === 'spike2') cache[name] = buildSpike(name === 'spike1' ? 0 : 1);
      if (name === 'closed' || name === 'open') cache[name] = buildDoor(name === 'open');
    }
    return cache[name];
  }
  return { makeCanvas, random, light, hero, getObjectSprite, px };
})();
