// Panoramas are drawn just once, with matching edges at x = 0 and x = width.
// The camera samples them at different depths. All coordinates are art pixels.
(function (R) {
  'use strict';
  const { makeCanvas, light, random } = R.PixelArt;
  const W = 1792,
    H = 256;
  const round = Math.round,
    sin = Math.sin,
    cos = Math.cos,
    tau = Math.PI * 2;
  function panorama(seed, paint) {
    const canvas = makeCanvas(W, H),
      g = canvas.getContext('2d');
    const rng = random(seed),
      r = (a, b) => a + Math.floor(rng() * (b - a + 1));
    const fill = (x, y, w, h, color) => {
      g.fillStyle = color;
      x = round(x);
      y = round(y);
      g.fillRect(x, y, w, h);
      if (x < 0) g.fillRect(x + W, y, w, h);
      if (x + w > W) g.fillRect(x - W, y, w, h);
    };
    function oval(x, y, w, h, color) {
      for (let j = -h; j <= h; j++) {
        const d = round(w * Math.sqrt(1 - (j * j) / (h * h)));
        fill(x - d, y + j, 2 * d + 1, 1, color);
      }
    }
    function spray(x, y, w, h, palette, density = 1) {
      for (let i = 0; i < w * h * 0.25 * density; i++) {
        const a = rng() * tau,
          f = Math.sqrt(rng()),
          dx = round(w * f * cos(a)),
          dy = round(h * f * sin(a));
        const k = Math.min(
          palette.length - 1,
          Math.max(0, Math.floor((0.42 - (0.48 * dy) / h + rng() * 0.43 - 0.16) * palette.length))
        );
        const c = palette[k];
        const sx = x + dx,
          sy = y + dy;
        fill(sx, sy, r(2, 5), r(1, 3), c);
        if (i % 2 === 0) fill(sx + 1, sy - 1, 1, 4, c);
        if (i % 4 === 0) fill(sx - 2, sy + 1, 2, 1, c);
      }
    }
    function skyline(x, y, n, color, glint) {
      fill(x - 1, y - 12, 2, 17, color);
      for (let i = 0; i < n; i++) {
        const w = 6 + 3 * i,
          yy = y + i * 9;
        for (let dx = -w; dx <= w; dx++) {
          const a = Math.abs(dx) / w;
          fill(x + dx, yy + Math.floor(5 * Math.sqrt(a) - 2 * a ** 10), 1, 3, color);
        }
        fill(x - w, yy + 5, w * 2 + 1, 1, color);
        fill(x - w + 4, yy + 6, 2 * w - 7, 5, color);
        for (let j = -w + 6; j < w - 4; j += 4) if (rng() > 0.4) fill(x + j, yy + 7, 2, 3, glint);
      }
      fill(x - 6, y + n * 9, 13, 60, color);
    }
    function sky() {
      const grad = g.createLinearGradient(0, 0, 0, 220);
      ['#391530', '#ab3040', '#fb5b35', '#ffa44e', '#fb6140', '#7b2633'].forEach((c, i) =>
        grad.addColorStop(i / 5, c)
      );
      g.fillStyle = grad;
      g.fillRect(0, 0, W, H);
      for (const x of [413, 1300]) {
        light(g, x, 99, 184, '#ffb13b', 0.85);
        light(g, x, 99, 92, '#ffdc60', 1);
        light(g, x, 99, 48, '#fff29a', 1);
        oval(x, 99, 29, 29, '#fff7af');
      }
      for (let i = 0; i < 430; i++) {
        const x = r(0, W),
          y = r(5, 156);
        fill(x, y, r(6, 82), r(1, 2), '#ffce841f');
        if (i % 6 === 0) fill(x + 15, y - 2, r(7, 33), 2, '#9a20301a');
      }
      for (let j = 0; j < 3; j++) {
        const shade = ['#da5439', '#b73a36', '#882736'][j];
        for (let x = 0; x < W; x++) {
          const u = (x / W) * tau;
          const y = round(
            136 +
              j * 19 +
              sin(u * 2 - 1) * 9 +
              sin(u * 11 + j * 8) * 9 +
              sin(u * 30 + 3 * j) * 3 +
              sin(u * 67) * 2
          );
          fill(x, y - r(0, 3), 1, 120, shade);
        }
        for (let x = 0; x < W; x += r(9, 26)) {
          const y = 148 + j * 19 + r(-12, 7);
          fill(x, y, 2, 45, shade);
          for (let i = 1; i < 17; i++) fill(x - round(i * 0.28), y + i * 2, round(0.6 * i) + 1, 2, shade);
        }
      }
      skyline(507, 77, 5, '#ac3c32', '#ffab4c');
      skyline(555, 106, 3, '#a33731', '#ffae42');
      skyline(316, 113, 3, '#bb4232', '#ffbb58');
      skyline(1200, 77, 6, '#9b3231', '#ffc56d');
      skyline(1138, 110, 3, '#9b3231', '#ffc56d');
      for (let x = 0; x < W; x += 13) {
        const y = 159 + round(8 * sin((tau * 9 * x) / W));
        fill(x, y, 14, 3, '#782331');
        fill(x, y - 4, 1, 5, '#782331');
        fill(x, y - 4, 13, 1, '#782331');
        if (x % 3 === 0) fill(x, y, 5, 54, '#782331');
      }
      for (let i = 0; i < 11; i++) {
        const x = r(444, 485),
          y = r(69, 99);
        fill(x - 2, y, 2, 1, '#8f3527');
        fill(x, y + 1, 1, 1, '#8f3527');
        fill(x + 1, y, 2, 1, '#8f3527');
      }
    }
    function branch(x, y, dx, dy, w, colors, bend = 0) {
      const len = round(Math.hypot(dx, dy));
      for (let i = 0; i <= len; i++) {
        const f = i / len,
          sx = x + f * dx + bend * sin(f * 3.14),
          sy = y + f * dy;
        const d = Math.max(1, round(w * (1 - 0.79 * f)));
        fill(sx - d, sy - d, d * 2, d * 2, colors[0]);
        if (w > 3) {
          const edge = x % 896 < 420 ? sx + d : sx - d;
          fill(edge, sy - d, 1, d * 2, colors[1]);
          if (i % 4 === 0) fill(edge - 2, sy - d, 1, 2, colors[2]);
        }
      }
    }
    function forest() {
      ruins();
      const bark = ['#671b2b', '#ae342e', '#d53a20'];
      for (let i = 0; i < 95; i++) {
        const x = r(0, W),
          h = r(78, 184);
        const d = Math.abs((x % 896) - 417);
        if (d < 123 || (d < 165 && rng() > 0.17)) continue;
        branch(x, 210, r(-33, 33), -h, r(2, 9), bark, r(-12, 12));
        branch(x, 153, r(-60, 60), -r(18, 63), r(1, 4), bark);
        spray(x, 202 - h, 48, 22, ['#7b1726', '#a92124', '#cc3425', '#f75927']);
      }
      for (let i = 0; i < 130; i++) {
        const x = r(0, W);
        spray(x, r(170, 202), r(10, 46), r(8, 26), ['#4a1223', '#6f1421', '#a92526', '#ed4523']);
      }
      for (const origin of [412, 1300]) {
        for (let i = 0; i < 32; i++) {
          const x = origin + r(-175, 220),
            width = r(2, 28);
          for (let y = 0; y < 198; y++) fill(x - y * 0.58, y, width, 1, '#ffbc5b0c');
        }
      }
    }
    function trees() {
      const dark = ['#210d1a', '#711c21', '#aa3521'],
        mid = ['#3b1120', '#992921', '#b93923'];
      const leaves = ['#3f0b19', '#77111b', '#a81a1b', '#d92c1c', '#ff5620'];
      for (const [x, side, thick] of [
        [64, 1, 47],
        [172, 1, 26],
        [735, -1, 39],
        [820, -1, 51],
        [1064, 1, 38],
        [1446, -1, 25],
        [1593, -1, 55],
      ]) {
        const sway = r(-45, 44);
        const trunk = (y) => x + side * (42 * sin((y + 4) * 0.021) + (sway * y) / 205);
        const bark = thick > 35 ? dark : mid;
        for (let i = 0; i < 15; i++) {
          const y = r(24, 146),
            dx = side * r(-89, 140);
          branch(trunk(y), y, dx, -r(25, 91), r(4, 13), bark, -dx * 0.24);
          branch(trunk(y) + dx * 0.55, y - 26, dx * 0.7, -r(22, 44), r(2, 5), bark);
          spray(trunk(y) + dx, y - 64, 50, r(13, 33), leaves);
        }
        for (let y = -1; y < 208; y++) {
          const xx = trunk(y),
            w = round(thick * (0.46 + y * 0.002 + Math.max(0, y - 164) * 0.014) + sin(y * 0.065) * 4);
          fill(xx - w, y, w * 2, 1, bark[0]);
          for (let j = 0; j < 9; j++) {
            const t = sin(y * 0.069 + j) * 2 + sin(y * 0.02 + j) * 5;
            const bx = xx + side * (w - 1 - j * 5 + t * 0.6);
            fill(bx, y, r(1, 3), 1, j === 0 ? bark[2] : j < 3 ? bark[1] : '#180c1777');
          }
        }
        for (let i = 0; i < 13; i++) spray(x + r(-88, 93), r(173, 208), 39, 18, leaves);
      }
      // Cascading maple tendrils, lit from the clearing below.
      for (let x = 0; x < W; x += r(5, 14)) {
        const cover = 1 - Math.max(0, cos((tau * (x - 412)) / 896));
        const depth = round(6 + cover * 46 + 12 * sin(x * 0.037) + r(-7, 8));
        const end = depth + r(2, 56);
        const wiggle = r(0, 5);
        for (let y = 0; y < end; y++) {
          const sx = x + round(wiggle * sin(y * 0.105 + x));
          fill(sx, y, 1, 1, '#60131c');
          if (rng() > 0.41) {
            const side = rng() > 0.5 ? 1 : -1;
            const c = leaves[r(0, y > end - 12 ? 4 : 3)];
            fill(sx + side * 2, y, 3, 3, c);
            fill(sx + side * 3, y + 2, 2, 3, c);
            fill(sx + side * 4, y + 4, 1, 2, c);
          }
        }
        oval(x, 0, 20, Math.max(1, depth), '#300912');
        spray(x, depth, 25, r(7, 19), ['#230b15', '#440c16', '#660d15', '#a41118', '#ca2618']);
      }
      // Break up the solid mass of deep shade with small overlapping sprays.
      for (let x = 0; x < W; x += r(4, 13)) {
        const h = round(6 + 26 * (1 - Math.max(0, cos((tau * (x - 412)) / 896))));
        spray(x, r(1, h), r(12, 24), r(8, 17), ['#150914', '#200912', '#350916', '#490b19', '#610e19']);
      }
      for (let i = 0; i < 170; i++) {
        const x = r(0, W);
        spray(x, r(194, 214), r(10, 27), r(7, 17), ['#290c18', '#481020', '#74111d', '#ab211d']);
      }
    }
    function ruins() {
      // A different landmark ahead of each clearing, on the middle depth plane.
      for (const [cx, cy, size] of [
        [911, 56, 123],
        [1521, 86, 89],
      ]) {
        for (let a = 0; a <= 400; a++) {
          const u = (a / 400) * Math.PI;
          for (const j of [0, 5, 16, 19]) {
            const x = cx + (size + j) * cos(u),
              y = cy - (size + j) * sin(u) + 68;
            fill(x, y, 3, 3, j === 5 ? '#af5934' : '#401725');
            if (j === 0 && a % 10 === 0) {
              const dx = round(cos(u) * 16),
                dy = round(-sin(u) * 16);
              branch(x, y, dx, dy, 1, ['#541f28']);
            }
          }
        }
        for (const side of [1, -1]) {
          const x = cx + side * size;
          fill(x - 3, cy + 68, 9, 95, '#431824');
          fill(x, cy + 68, 1, 83, '#ae4a2b');
          fill(x + side * 19, cy + 68, 4, 95, '#411827');
          fill(x - 8, cy + 65, 18, 6, '#351321');
          fill(x - 8, cy + 68, 18, 1, '#8f402d');
        }
      }
    }
    function foreground() {
      for (let x = 0; x < W; x += r(6, 18)) {
        const h = round(11 + 6 * sin(x * 0.045) + 5 * sin(x * 0.087));
        spray(x, H - h + 6, 25, 13, ['#240917', '#580f1e', '#9b1820', '#ce261b']);
        spray(x, H - h + 14, 31, 16, ['#0b0913', '#160912', '#30091a', '#550d1b'], 2);
      }
    }
    ({ sky, forest, trees, foreground })[paint]();
    return canvas;
  }
  // Prepare the moonlit palette once. Camera distance drives the daylight blend.
  function moonlight(day, layer) {
    const night = makeCanvas(W, H),
      g = night.getContext('2d');
    g.drawImage(day, 0, 0);
    const image = g.getImageData(0, 0, W, H),
      data = image.data;
    const ramp = [
      [5, 6, 20],
      [14, 28, 54],
      [25, 51, 85],
      [47, 83, 125],
      [80, 122, 168],
      [112, 164, 201],
      [160, 207, 232],
      [182, 227, 230],
      [255, 248, 223],
    ];
    for (let i = 0; i < data.length; i += 4) {
      const shade = (data[i] * 0.46 + data[i + 1] * 0.4 + data[i + 2] * 0.14) / 32;
      const j = Math.floor(shade),
        f = shade - j;
      for (let ch = 0; ch < 3; ch++) data[i + ch] = ramp[j][ch] * (1 - f) + ramp[j + 1][ch] * f;
    }
    g.putImageData(image, 0, 0);
    const rng = random(454 + layer);
    if (layer === 1) {
      // Snow-covered firs behind the railings.
      for (let x = 0; x < W; x += 31 + Math.floor(rng()*40)) {
        const h = 63 + Math.floor(rng()*76);
        for (let tier = 9; tier >= 0; tier--) {
          const radius = 4 + tier * 3;
          const y = 202 - h + Math.floor(tier*h/11);
          for (let dx = -radius; dx <= radius; dx+=2) {
            const sy = y + Math.floor(Math.abs(dx)*.86 + rng()*4);
            g.fillStyle = '#163455';
            g.fillRect(x+dx,sy,3,8+Math.floor(rng()*6));
            g.fillStyle = '#7396bc';
            g.fillRect(x+dx,sy,3,5);
            g.fillStyle = dx<0 ? '#e6f7ff' : '#adcee8';
            g.fillRect(x+dx,sy,3,1+Math.floor(rng()*3));
          }
        }
      }
    }
    if (layer >= 2) {
      // Collect snow on exposed horizontal edges of each silhouette.
      for (let x=0; x<W; x+=2) {
        for (let y=6; y<H; y++) {
          const i = (y*W+x)*4+3;
          if (data[i]<200 || data[i-4*W]>30 || data[i-8*W]>30) continue;
          g.fillStyle = '#86aed4';
          g.fillRect(x,y-1,3,4);
          g.fillStyle = '#deefff';
          g.fillRect(x,y-2,3,2);
          y+=7;
        }
      }
    }
    return night;
  }
  R.makeLandscape = () =>
    ['sky', 'forest', 'trees', 'foreground'].map((name, i) => {
      const day = panorama(i + 72, name);
      return [day, moonlight(day, i)];
    });
})(window.Robox);
