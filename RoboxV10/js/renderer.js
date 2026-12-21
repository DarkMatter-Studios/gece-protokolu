(function (R) {
  'use strict';
  const { hero, px, light, random, makeCanvas, getObjectSprite } = R.PixelArt;
  const { round, sin, cos, floor } = Math,
    H = 308,
    ground = 238;
  const origins = [0],
    snapshots = R.LEVELS.map(R.GameEngine.initial);
  for (const l of R.LEVELS) origins.push(origins.at(-1) + l.path.length + 4);
  const span = (i) => 8.55 + Math.max(0, R.LEVELS[i].path.length - 6) * 0.82;
  const winterStart = origins[4] + R.LEVELS[4].path.length - 1;
  let winter = 0;
  const track = (i, x) => origins[i] + x * Math.max(0.1, 1 - 4.6 / (R.LEVELS[i].path.length - 1));
  let canvas,
    g,
    W,
    cell,
    camera,
    layers,
    bridge,
    particles,
    prev = 0,
    index = 0,
    pose,
    animation;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dot = (x, y, w, h, color) => px(g, x, y, w, h, color);
  const clamp = (v) => Math.min(Math.max(v, 0), 1);

  function buildBridge() {
    const w = 960,
      c = makeCanvas(w, 70),
      b = c.getContext('2d'),
      rng = random(32);
    const p = (x, y, a, h, col) => px(b, x, y, a, h, col);
    p(0, 0, w, 70, '#160c19');
    for (let x = 0; x < w; x += 48) {
      for (let y = 4; y < 70; y += 14) {
        const shift = (y % 4) * 12;
        const tone = ['#30202a', '#261827', '#3c2429', '#35202b'][floor(rng() * 4)];
        for (const sx of [x + shift, x + shift - w]) {
          p(sx + 1, y, 46, 12, tone);
          p(sx + 2, y, 44, 1, '#58302e');
          p(sx + 2, y + 1, 2, 10, '#42292d');
          for (let i = 0; i < 14; i++)
            p(
              sx + 3 + rng() * 33,
              y + 2 + rng() * 7,
              1 + floor(rng() * 8),
              2,
              rng() < 0.5 ? '#160b162f' : '#7b47321f'
            );
        }
      }
      if (x % 96 === 0) {
        p(x, 11, 15, 60, '#100c16');
        p(x + 2, 12, 11, 48, '#31202b');
        p(x + 2, 15, 2, 48, '#5f3632');
        p(x - 1, 11, 17, 7, '#120c17');
        p(x, 12, 15, 2, '#805042');
        p(x + 5, 19, 5, 5, '#ab5931');
        p(x + 6, 19, 3, 3, '#f89c44');
      }
      p(x, 0, 47, 11, '#170f19');
      p(x + 1, 1, 46, 6, '#834033');
      p(x + 1, 1, 46, 2, '#e58548');
      p(x + 2, 7, 44, 2, '#4b2223');
      for (let i = 0; i < 38; i++)
        p(x + rng() * 44, 1 + rng() * 6, 1 + floor(rng() * 4), 1, rng() < 0.7 ? '#511c22' : '#c4592c');
    }
    return c;
  }

  function init(el) {
    canvas = el;
    g = canvas.getContext('2d', { alpha: false });
    layers = R.makeLandscape();
    bridge = buildBridge();
    const rng = random(715);
    particles = Array.from({ length: 115 }, () => [rng(), rng(), rng(), rng()]);
    pose = { x: 0, cam: 0, span: span(0), motion: 'idle', lift: 0, phase: 0 };
    resize();
    new ResizeObserver(resize).observe(canvas);
    requestAnimationFrame(loop);
  }
  function resize() {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    W = Math.min(1600, round((H * w) / h));

    canvas.width = W;
    canvas.height = H;
    g.imageSmoothingEnabled = false;
    draw(performance.now());
  }
  function reset(i, s) {
    index = i;
    animation = null;
    snapshots[i] = s;
    pose = { x: origins[i] + s.x, cam: track(i, s.x), span: span(i), lift: 0, motion: 'idle', phase: 0 };
  }
  function animate(next, motion, duration, onEnd, cross = false) {
    const i = next.levelId - 1;
    animation = {
      from: pose,
      endX: origins[i] + next.x,
      endCam: track(i, next.x),
      next,
      motion,
      duration,
      onEnd,
      start: performance.now(),
      cross,
    };
  }
  function update(t) {
    if (!animation) return;
    const { from, endX, endCam, next, motion, start, duration, cross } = animation;
    const u = clamp((t - start) / duration),
      v = cross ? u + u * u * (1 - u) : u;
    const x = from.x + (endX - from.x) * v;
    pose = {
      x,
      span: from.span + (span(next.levelId - 1) - from.span) * v,
      cam: from.cam + (endCam - from.cam) * v,
      motion,
      phase: u,
      lift: motion === 'jump' ? sin(u * Math.PI) * 62 : 0,
    };
    if (u >= 0.46 || cross) snapshots[next.levelId - 1] = next;
    if (u < 1) return;
    // Start the next action before painting, carrying over fractional frame time.
    const { onEnd } = animation;
    reset(next.levelId - 1, next);
    onEnd();
    if (animation) {
      animation.start = Math.max(start + duration, t - 40);
      update(t);
    }
  }
  function layer(i, speed) {
    const [img, night] = layers[i],
      width = i === 0 ? img.width : Math.max(1150, Math.min(2500, round(W * 1.68)));
    const dx = round(width * 0.232 - W * 0.47 + (camera * speed * width) / img.width);
    const dusk = winter;
    for (let x = -(((dx % width) + width) % width); x < W; x += width) {
      if (dusk < 1) g.drawImage(img, x, 0, width, H);
      if (dusk > 0) {
        g.globalAlpha = dusk;
        g.drawImage(night, x, 0, width, H);
        g.globalAlpha = 1;
      }
    }
  }

  function hangingLamp(x, y, t) {
    dot(x - 1, 0, 2, y, '#29111a');
    for (let k = 5; k < y; k += 8) dot(x - 2, k, 4, 2, '#41161b');
    dot(x - 4, y - 6, 8, 7, '#170e1b');
    dot(x - 8, y - 3, 16, 4, '#240f19');
    dot(x - 11, y, 22, 3, '#160d15');
    dot(x - 8, y + 3, 16, 21, '#260d16');
    dot(x - 6, y + 3, 12, 18, '#ff5516');
    dot(x - 4, y + 5, 8, 14, '#ffb627');
    dot(x - 2, y + 6, 4, 12, '#fff3a3');
    for (let i = 0; i < 3; i++) dot(x - 7, y + 4 + i * 7, 14, 1, '#ab321a');
    dot(x - 5, y + 23, 10, 3, '#8f2a21');
    dot(x - 2, y + 26, 4, 9, '#a1221b');
    light(g, x, y + 12, 56, '#ff4d09', 0.5 + 0.06 * sin(t * 0.005));
    light(g, x, y + 12, 20, '#ff841b', 0.72);
  }
  function deck(t) {
    const offset = round(camera * cell - W * 0.19);
    const stride = cell;
    for (let x = -(offset % stride) - stride * 1.5; x < W + stride; x += stride) {
      const y = ground - 28;
      dot(x, y, stride + 1, 4, '#230f1b');
      dot(x, y, stride + 1, 1, '#9c442a');
      dot(x, y + 17, stride + 1, 3, '#240e19');
      dot(x, y + 17, stride + 1, 1, '#693026');
      for (let j = 0; j < 5; j++) {
        dot(x + (stride * j) / 5, y + 4, 2, 22, '#24111c');
        dot(x + (stride * j) / 5, y + 5, 1, 10, '#583021');
      }
      dot(x - 4, y - 4, 9, 32, '#1b0e18');
      dot(x - 3, y - 2, 2, 29, '#652f25');
      dot(x - 6, y - 6, 13, 4, '#160e18');
      dot(x - 5, y - 6, 11, 1, '#a95128');
      dot(x - 3, y - 10, 7, 4, '#351722');
      if (winter) {
        g.globalAlpha = winter;
        dot(x,y-2,stride+1,3,'#a4c7e4');
        dot(x,y-3,stride+1,1,'#f0fbff');
        dot(x-5,y-11,11,3,'#def1ff');
        g.globalAlpha = 1;
      }
      dot(x - 1, y - 11, 3, 1, '#fe9a3a');
    }
    for (let x = -(offset % bridge.width) - bridge.width; x < W; x += bridge.width)
      g.drawImage(bridge, x, ground);
    const leaf = ['#480916', '#6f1016', '#a41616', '#d83015', '#fc601d'];
    const first = Math.floor(offset / 64);
    for (let k = first; k <= first + W / 64 + 1; k++) {
      const rng = random(k * 4989);
      for (let i = 0; i < 62; i++) {
        const x = k * 64 + floor(rng() * 64),
          mound = 1 + Math.pow((sin(x * 0.081) + 1) / 2, 3) * 10;
        const y = ground + 2 - rng() * mound + (rng() < 0.1 ? 8 : 0);
        dot(x - offset, y, 2 + rng() * 3, 2, leaf[floor(rng() * 5)]);
      }
    }
    if (winter) {
      g.globalAlpha = winter;
      dot(0, ground-4, W, 12, '#799bc2');
      dot(0, ground-4, W, 9, '#c7dff4');
      for (let i = Math.floor(offset / 4); i <= (offset + W) / 4; i++) {
        const x = i * 4 - offset;
        const drift = round(3 + 2*sin(i*.46) + 2*cos(i*.24));
        dot(x, ground-5-drift, 5, 7+drift,'#dceeff');
        dot(x, ground-5-drift, 5, 3,'#f6fdff');
        if (i%9===0) dot(x,ground+6,2,6+drift,'#8fbce5');
      }
      g.globalAlpha = 1;
    }
    for (const f of [-1.05, 5.95, 9.1, 15.8]) {
      const u = ((((f - camera + 3.5) % 19) + 19) % 19) - 3.5;
      const x = round(u * cell + W * 0.19);
      if (x > -60 && x < W + 60) hangingLamp(x, 75 + round(13 * sin(f * 5)), t);
    }
  }
  function diamond(x, y, r, outer, inner) {
    for (let j = -r; j <= r; j++) {
      const d = r - Math.abs(j);
      dot(x - d, y + j, 2 * d + 1, 1, outer);
      if (d >= 2) dot(x - d + 2, y + j, 2 * d - 3, 1, inner);
    }
  }
  const gateway = makeCanvas(208, 308);
  function portal(x, t, active) {
    const y = ground - 56;
    const pulse = 0.6 + 0.12 * cos(t * 0.004);
    light(g, x, y + 18, 101, '#18e6c5', pulse * 0.54);
    // Stone voussoirs with inset brass edging.
    const colors = [
      '#150e1c',
      '#432533',
      '#9e5434',
      '#ffba58',
      '#552431',
      '#231627',
      '#503035',
      '#854b36',
      '#d38743',
      '#251826',
      '#2d4e48',
      '#79ffe0',
      '#c8ffda',
    ];
    for (let j = -34; j <= 0; j++) {
      for (let d = 34; d >= 22; d--) {
        if (-j > d) continue;
        const w = round(Math.sqrt(d * d - j * j));
        dot(x - w, y + j, 2 * w + 1, 1, colors[34 - d]);
      }
    }
    for (let j = -21; j <= 56; j++) {
      const w = j < 0 ? round(Math.sqrt(21 * 21 - j * j)) : 21;
      dot(x - w, y + j, w * 2 + 1, 1, '#043b48');
      if (w > 1) dot(x - w + 1, y + j, w * 2 - 1, 1, '#096363');
      if (w > 4) dot(x - w + 4, y + j, w * 2 - 7, 1, '#102e40');
      if (w > 8) dot(x - w + 8, y + j, w * 2 - 15, 1, '#101f31');
    }
    for (const side of [-1, 1]) {
      const pillar = x + side * 28;
      colors.forEach((c, k) => dot(x + side * (34 - k), y, 1, 56, c));
      for (const h of [0, 4, 45, 52]) {
        dot(pillar - 9, y + h - 1, 19, 6, '#140d17');
        dot(pillar - 8, y + h, 17, 3, '#895039');
        dot(pillar - 8, y + h, 17, 1, '#edb05a');
      }
      diamond(pillar, y + 22, 5, '#190f1b', '#ac5633');
      diamond(pillar, y + 22, 2, '#91fbcc', '#fff9aa');
      light(g, x + side * 21, y + 25, 18, '#1dfed8', 0.48);
    }
    for (let i = 0; i < 26; i++) {
      const h = (i * 41 + t * 0.023) % 62;
      dot(x + round(sin(i * 85) * 19), ground - h, i % 3 === 0 ? 2 : 1, i % 4 === 0 ? 6 : 2, '#68ffdd9c');
    }
    diamond(x, y - 28, 10, '#130f1e', '#ae6833');
    diamond(x, y - 28, 6, '#ffce6c', '#173543');
    diamond(x, y - 28, 3, '#49ffdb', '#fff4a0');
    light(g, x, y - 28, 22, '#25fdc2', pulse * 0.68);
    dot(x - 24, ground - 2, 49, 3, '#a0ffe6');
    light(g, x, ground - 4, 47, '#0edabe', pulse);
    if (active) {
      const top = y - 57 + round(3 * sin(t * 0.004));
      for (let i = 0; i < 9; i++) {
        dot(x - 9 + i, top + i, 4, 4, '#2c1823');
        dot(x + 6 - i, top + i, 4, 4, '#2c1823');
        dot(x - 9 + i, top + i, 4, 2, '#ffe486');
        dot(x + 6 - i, top + i, 4, 2, '#ffe486');
      }
    }
  }
  function crystal(x, y, t) {
    light(g, x, y, 43, '#ff8c07', 0.68 + 0.13 * sin(t * 0.006));
    for (let j = -18; j <= 18; j++) {
      const w = round((18 - Math.abs(j)) * 0.69);
      dot(x - w - 1, y + j, 2 * w + 3, 1, '#8e381b');
      dot(x - w, y + j, 2 * w + 1, 1, '#fffda1');
      if (w > 1) {
        dot(x - w + 1, y + j, w, 1, j < 0 ? '#fff498' : '#ffb018');
        dot(x + 1, y + j, w - 1, 1, j < 0 ? '#ffb109' : '#f6690e');
        dot(x - 1, y + j, 3, 1, '#fff9cc');
      }
    }
    dot(x - 11, y, 23, 1, '#ffeb6e');
    for (let i = 0; i < 3; i++) {
      const dx = x + round(cos(i * 49 + t * 0.002) * 19),
        dy = y + round(20 * sin(i * 82 + t * 0.002));
      dot(dx - 2, dy, 5, 1, '#fff599');
      dot(dx, dy - 3, 1, 7, '#fffbc0');
    }
  }
  function objects(t) {
    for (let i = 0; i < snapshots.length; i++) {
      const s = snapshots[i];
      const start = round(W * 0.19 + cell * (origins[i] - camera));
      if (start > W + 90 || start + s.items.length * cell < 0) continue;
      s.items.forEach((item, j) => {
        const x = start + round(cell * j),
          y = ground;
        if (x < -80 || x > W + 80) return;
        // Leave a gap between interactive tiles even on a narrow half-screen.
        const fit = Math.min(1, cell / 56);
        g.save();
        g.translate(x, y);
        g.scale(fit, fit);
        g.translate(-x, -y);
        dot(x - 16, y - 2, 32, 7, '#1a101a');
        dot(x - 14, y - 1, 28, 3, '#ae6133');
        dot(x - 11, y - 1, 22, 2, j <= s.x ? '#8bfada' : '#ffde7a');
        diamond(x, y + 5, 4, '#381926', j <= s.x ? '#52bca8' : '#ffb44d');
        const bob = round(3 * sin(t * 0.004));
        const pickup = Math.max(0, 1 - Math.abs(origins[i] + j - pose.x));
        const raise = round(65 * pickup);
        if (item === 'G') {
          const zoom = Math.min(1, cell / (93 * fit));
          // Draw at integer resolution before scaling the entire gateway once.
          const scene = g;
          g = gateway.getContext('2d');
          g.clearRect(0, 0, gateway.width, gateway.height);
          portal(104, t, i === index);
          g = scene;
          const sy = Math.min(1, zoom * 1.14);
          g.drawImage(gateway, x - 104 * zoom, y - ground * sy, 208 * zoom, gateway.height * sy);
        }
        if (item === 'C') crystal(x, y - 39 + bob - raise, t);
        if (item === 'S') {
          g.drawImage(getObjectSprite(floor(t / 210) % 2 ? 'spike1' : 'spike2'), x - 24, y - 46);
          light(g, x, y - 16, 35, '#ff3013', 0.46);
        }
        if (item === 'K') {
          g.drawImage(getObjectSprite('key'), x - 29, y - 63 + bob - raise, 58, 58);
          light(g, x, y - 31 - raise, 34, '#ff9f12', 0.53);
        }
        if (item === 'D') {
          const w = Math.min(48, round(cell * .76 / fit));
          g.drawImage(getObjectSprite(s.open ? 'open' : 'closed'), x - round(w * 0.5), y - 61, w, 61);
        }
        if (item === 'T' && j > s.x) {
          const heat = s.heat[j],
            l = R.LEVELS[i];
          const color = heat > l.hot ? '#ff8048' : heat < l.cold ? '#72d8ff' : '#82f6ae';
          dot(x - 15, y - 43, 30, 39, '#1b1523');
          dot(x - 13, y - 41, 26, 30, color);
          dot(x - 11, y - 39, 22, 26, '#201c2a');
          dot(x - 9, y - 6, 18, 3, color);
          g.fillStyle = color;
          g.font = 'bold 22px "Kode Mono", monospace';
          g.textAlign = 'center';
          g.fillText(heat, x, y - 18);
          light(g, x, y - 20, 36, color, 0.18);
        }
        g.restore();
      });
    }
  }
  function player(t) {
    const x = round(W * 0.19 + (pose.x - camera) * cell),
      y = ground + 1 - round(pose.lift);
    const shadow = round(22 - pose.lift * 0.15);
    dot(x - shadow, ground - 1, shadow * 2, 3, '#100914b0');
    const motion = pose.motion;
    const frame = motion === 'walk' ? floor(pose.x * 8) % 8 :
      motion === 'idle' || motion === 'jump' ? floor(t / 139) % 8 : Math.min(7, floor(pose.phase * 8));
    const s = Math.min(1.28, Math.max(.82, cell / 80));
    const width = round(84 * s),
      height = round(72 * s);
    // Cast the long evening shadow away from the closest bright opening.
    const sunX = W * 0.47 - camera * 7;
    const side = x > sunX ? 1 : -1;
    for (let j = 0; j < 7; j++)
      dot(x - shadow + side * j * 6, ground + j, shadow * 2 - j * 3, 1, '#10091477');
    light(g, x - 6, y - 34, 53, '#ff9c52', 0.14);
    if (['collect', 'warm', 'cool', 'open'].includes(motion))
      light(g, x + 18, y - 20, 34, '#ffbd4a', sin(pose.phase * Math.PI));
    g.drawImage(hero(motion, frame, t % 3650 < 125), x - round(width / 2), y - round(68 * s), width, height);
    if (motion === 'walk') {
      for (let i = 0; i < 6; i++)
        dot(x - 12 - i * 4, ground - 3 - Math.abs(round(sin(i + t * 0.009) * 6)), 3, 2, '#ff98365c');
    }
  }
  function draw(t) {
    if (!W) return;

    // Preserve a readable tile pitch. Pan instead of squeezing a long route.
    const overview = document.body.classList.contains('map-only');
    cell = overview ? W / pose.span : Math.max(46, W / 7.15);
    const follow = Math.min(1, (W * .60) / (4.6 * cell));
    camera = pose.x - (pose.x - pose.cam) * follow;
    // Fade only after the fifth exit and keep winter through the final gate.
    winter = clamp((pose.x - winterStart) / (origins[5] - winterStart));
    winter = winter * winter * (3 - 2 * winter);
    layer(0, 7);
    layer(1, 19);
    layer(2, 37);
    deck(t);
    objects(t);
    player(t);
    layer(3, 122);
    for (const [a, b, c, d] of particles) {
      const x = round(
        ((a * W - ((t * (0.006 + d * 0.012) + camera * (14 + c * 48)) % W) + W) % W) +
          sin(t * 0.001 + b * 52) * 12
      );
      const y = round((b * H + t * (0.009 + c * 0.017)) % H);
      if (winter > d) {
        const fall = round((b * H + t * (.018 + c * .039)) % H);
        const drift = round(x + cos(t*.0015 + b*77) * 7);
        const size = c > .86 ? 3 : c > .36 ? 2 : 1;
        dot(drift,fall,size,size,c > .36 ? '#f5fbffdc' : '#c5e5ffae');
        if (size === 3) dot(drift+1,fall-1,1,5,'#ffffffad');
      } else if (c < 0.48) {
        dot(x, y, 3, 2, '#f44319');
        dot(x + round(sin(t * 0.004 + d * 130) * 2), y + 1, 2, 2, '#a41816');
      } else {
        dot(x, y, 2, 2, '#ffde75');
        if (d > 0.57) light(g, x, y, 6, '#ff820b', 0.45);
      }
    }
  }
  function loop(t) {
    requestAnimationFrame(loop);
    if (document.hidden || (!animation && t - prev < (reduced ? 170 : 32))) return;
    prev = t;
    const animated = !!animation;
    update(t);
    draw(reduced && !animated ? 1500 : t);
  }
  R.Renderer = {
    init,
    reset,
    animate,
    resize,
    position: () => ({ ...pose, winter }),
  };
})(window.Robox);


