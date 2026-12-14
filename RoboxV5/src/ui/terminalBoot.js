const TAU = Math.PI * 2;

function sizeCanvasHiDPI(canvas) {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const w = Math.max(1, Math.round(rect.width * dpr));
  const h = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: rect.width || 240, h: rect.height || 140 };
}

function drawMiniRobox(ctx, cx, cy, scale, t) {
  ctx.save();
  ctx.translate(cx, cy + Math.sin(t * 1.8) * 2);
  ctx.scale(scale, scale);
  ctx.rotate(-0.14);

  // Chassis
  ctx.fillStyle = '#33453d';
  ctx.fillRect(-13, -8, 26, 22);
  ctx.fillStyle = '#e0a943';
  ctx.fillRect(-11, -6, 22, 18);

  // Chest panel
  ctx.fillStyle = '#263832';
  ctx.fillRect(-8, -3, 16, 9);
  ctx.fillStyle = '#e27d52';
  ctx.fillRect(-6, -1, 4, 5);
  ctx.fillStyle = '#7cd1a8';
  ctx.fillRect(0, -1, 6, 2);
  ctx.fillRect(0, 2, 4, 2);

  // Right arm (attached)
  ctx.fillStyle = '#33453d';
  ctx.fillRect(12, -4, 7, 13);
  ctx.fillStyle = '#d4c8a9';
  ctx.fillRect(13, -2, 5, 9);

  // Binocular head silhouette
  ctx.fillStyle = '#33453d';
  ctx.fillRect(-11, -19, 10, 9);
  ctx.fillRect(1, -19, 10, 9);
  ctx.fillStyle = '#e0a943';
  ctx.fillRect(-10, -18, 8, 7);
  ctx.fillRect(2, -18, 8, 7);
  ctx.fillStyle = '#1f2f2b';
  ctx.fillRect(-8, -16, 4, 3);
  ctx.fillRect(4, -16, 4, 3);
  ctx.fillStyle = '#7bd4ec';
  ctx.fillRect(-7, -15.5, 2, 2);
  ctx.fillRect(5, -15.5, 2, 2);

  ctx.restore();
}

function drawRadar(canvas, t) {
  const { ctx, w, h } = sizeCanvasHiDPI(canvas);
  ctx.clearRect(0, 0, w, h);

  // Soft cream-sage LCD backdrop
  ctx.fillStyle = '#dce2cb';
  ctx.fillRect(0, 0, w, h);

  // Subtle LCD dot grid
  ctx.fillStyle = 'rgba(67, 87, 73, 0.16)';
  for (let x = 8; x < w; x += 10) {
    for (let y = 6; y < h; y += 10) {
      ctx.fillRect(x, y, 1.2, 1.2);
    }
  }

  const cx = w * 0.5;
  const cy = h * 0.52;
  const maxR = Math.min(w, h) * 0.43;

  // Concentric rings
  ctx.strokeStyle = 'rgba(54, 77, 66, 0.28)';
  ctx.lineWidth = 1;
  for (let i = 1; i <= 3; i++) {
    ctx.beginPath();
    ctx.arc(cx, cy, (maxR * i) / 3, 0, TAU);
    ctx.stroke();
  }

  // Degree ticks on outer ring
  ctx.strokeStyle = 'rgba(54, 77, 66, 0.45)';
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * TAU;
    const r0 = maxR * 0.94;
    const r1 = maxR * (i % 4 === 0 ? 1.04 : 0.99);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Crosshair
  ctx.strokeStyle = 'rgba(54, 77, 66, 0.22)';
  ctx.beginPath();
  ctx.moveTo(12, cy);
  ctx.lineTo(w - 12, cy);
  ctx.moveTo(cx, 8);
  ctx.lineTo(cx, h - 8);
  ctx.stroke();

  // Animated radar sweep sector
  const sweepA = t * 1.45;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(sweepA);
  const grad = ctx.createLinearGradient(0, 0, maxR, 0);
  grad.addColorStop(0, 'rgba(65, 117, 94, 0.24)');
  grad.addColorStop(1, 'rgba(65, 117, 94, 0.02)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, maxR, -0.55, 0);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = 'rgba(46, 89, 71, 0.72)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(maxR, 0);
  ctx.stroke();
  ctx.restore();

  // Corner lock brackets
  const bw = maxR * 0.88;
  const bh = maxR * 0.88;
  const x0 = cx - bw / 2;
  const y0 = cy - bh / 2;
  ctx.strokeStyle = '#c8643c';
  ctx.lineWidth = 1.8;
  const arm = 8;
  [
    [x0, y0, 1, 1],
    [x0 + bw, y0, -1, 1],
    [x0, y0 + bh, 1, -1],
    [x0 + bw, y0 + bh, -1, -1]
  ].forEach(([bx, by, dx, dy]) => {
    ctx.beginPath();
    ctx.moveTo(bx + dx * arm, by);
    ctx.lineTo(bx, by);
    ctx.lineTo(bx, by + dy * arm);
    ctx.stroke();
  });

  // Robox icon at center
  const scale = Math.max(0.75, Math.min(1.5, maxR / 44));
  drawMiniRobox(ctx, cx, cy + 2, scale, t);

  // Subtle frequency label
  ctx.fillStyle = 'rgba(46, 68, 58, 0.72)';
  ctx.font = '700 9.5px "Kode Mono", Consolas, monospace';
  ctx.textAlign = 'left';
  ctx.fillText('RX / B1', 10, 16);
  ctx.fillText('86.40 MHz', 10, h - 8);
}

/**
 * Synchronized mechanical gear + ratcheting copper wrench animation.
 * The wrench jaw grips the hexagonal center nut and ratchets forward with
 * the gear teeth (engaging on the drive stroke, smoothly resetting on return).
 */
function drawMechanism(canvas, t, progress) {
  const { ctx, w, h } = sizeCanvasHiDPI(canvas);
  ctx.clearRect(0, 0, w, h);

  ctx.fillStyle = '#dce2cb';
  ctx.fillRect(0, 0, w, h);

  // Subtle dot grid inside LCD
  ctx.fillStyle = 'rgba(67, 87, 73, 0.16)';
  for (let x = 10; x < w; x += 10) {
    for (let y = 10; y < h; y += 10) {
      ctx.fillRect(x, y, 1.2, 1.2);
    }
  }

  const cx = w * 0.44;
  const cy = h * 0.52;
  const rOuter = Math.min(w, h) * 0.34;
  const rInner = rOuter * 0.77;
  const teeth = 12;
  const toothPitch = TAU / teeth;

  // Ratchet cycle: smooth 0..1 phase per stroke
  const cycle = t * 2.2;
  const stepIndex = Math.floor(cycle);
  const localPhase = cycle - stepIndex;
  // Drive phase (0 -> 0.55): wrench & gear advance together by 1 tooth pitch
  // Return phase (0.55 -> 1.0): gear holds with tiny inertia, wrench smoothly returns
  let gearAdvance = 0;
  let wrenchSwing = 0;
  if (localPhase < 0.58) {
    const q = localPhase / 0.58;
    const ease = q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2;
    gearAdvance = ease;
    wrenchSwing = ease;
  } else {
    const q = (localPhase - 0.58) / 0.42;
    const ease = q * q * (3 - 2 * q);
    gearAdvance = 1;
    wrenchSwing = 1 - ease;
  }

  const gearAngle = (stepIndex + gearAdvance) * toothPitch + progress * 0.6;
  const wrenchAngle = -0.52 + wrenchSwing * toothPitch * 1.05;

  // Subtle circular progress arc around the gear
  ctx.strokeStyle = 'rgba(47, 75, 63, 0.18)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter + 9, 0, TAU);
  ctx.stroke();

  ctx.strokeStyle = '#cf6d40';
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(cx, cy, rOuter + 9, -Math.PI / 2, -Math.PI / 2 + progress * TAU);
  ctx.stroke();

  // Spinning dark-slate gear (exact center pivot)
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(gearAngle);

  ctx.fillStyle = '#2d4038';
  ctx.beginPath();
  for (let i = 0; i < teeth; i++) {
    const a0 = i * toothPitch;
    const a1 = a0 + toothPitch * 0.22;
    const a2 = a0 + toothPitch * 0.48;
    const a3 = a0 + toothPitch * 0.72;
    ctx.lineTo(Math.cos(a0) * rInner, Math.sin(a0) * rInner);
    ctx.lineTo(Math.cos(a1) * rOuter, Math.sin(a1) * rOuter);
    ctx.lineTo(Math.cos(a2) * rOuter, Math.sin(a2) * rOuter);
    ctx.lineTo(Math.cos(a3) * rInner, Math.sin(a3) * rInner);
  }
  ctx.closePath();
  ctx.fill();

  // Inner machined flange
  ctx.fillStyle = '#476156';
  ctx.beginPath();
  ctx.arc(0, 0, rInner * 0.72, 0, TAU);
  ctx.fill();

  // Four weight-relief holes rotating with the gear
  ctx.fillStyle = '#dce2cb';
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * TAU;
    ctx.beginPath();
    ctx.arc(Math.cos(a) * rInner * 0.48, Math.sin(a) * rInner * 0.48, rInner * 0.12, 0, TAU);
    ctx.fill();
  }

  // Hexagonal bolt nut in the center (turns with gear)
  const hexR = rInner * 0.28;
  ctx.fillStyle = '#f5f2e6';
  ctx.strokeStyle = '#263832';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU;
    const px = Math.cos(a) * hexR;
    const py = Math.sin(a) * hexR;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();

  // Copper/terracotta wrench gripping the center hex nut cleanly
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(wrenchAngle);

  const jawR = rInner * 0.42;
  const wLen = rOuter * 1.28;

  // Wrench handle with grip slot
  ctx.fillStyle = '#cf6d40';
  ctx.strokeStyle = '#733418';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(jawR * 0.45, -5.5, wLen, 11, 5);
  ctx.fill();
  ctx.stroke();

  // Recessed groove in handle
  ctx.fillStyle = 'rgba(255, 232, 206, 0.35)';
  ctx.beginPath();
  ctx.roundRect(jawR * 0.85, -2, wLen * 0.62, 4, 2);
  ctx.fill();

  // C-jaw gripping the hex nut centered accurately at (0, 0)
  ctx.fillStyle = '#e79b65';
  ctx.beginPath();
  ctx.arc(0, 0, jawR, 0.58, TAU - 0.58);
  ctx.lineTo(-hexR * 0.55, -hexR * 0.82);
  ctx.lineTo(-hexR * 0.55, hexR * 0.82);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Center pin highlight
  ctx.fillStyle = '#2d4038';
  ctx.beginPath();
  ctx.arc(0, 0, hexR * 0.34, 0, TAU);
  ctx.fill();
  ctx.restore();
}

export class TerminalBoot {
  constructor(dom) {
    this.dom = dom;
    this.active = true;
    this.loading = false;
    this.portalAnimating = false;
    this.rafId = 0;
    this.t = 0;
    this.lastFrame = 0;
    this.loadElapsed = 0;
    this.loadDuration = 1.15;
    this.preRevealed = false;
    this.onPreReveal = null;
    this.onLoadComplete = null;

    // Restrained 3D pointer tilt state (clamped ±8deg)
    this.targetTiltX = 0;
    this.targetTiltY = 0;
    this.tiltX = 0;
    this.tiltY = 0;
    this.sheenX = 50;
    this.sheenY = 30;
    this.targetSheenX = 50;
    this.targetSheenY = 30;

    this._bindSkip();
    this._bindPointerTilt();
    this.start();
  }

  _bindSkip() {
    this.dom.loadingPanel.addEventListener('click', () => {
      if (this.loading) {
        if (!this.preRevealed) {
          this.preRevealed = true;
          this.onPreReveal?.();
        }
        this.loadElapsed = this.loadDuration;
      }
    });
  }

  _bindPointerTilt() {
    const home = this.dom.homeEl;
    if (!home) return;

    const MAX_TILT = 8;
    const onMove = (e) => {
      if (!this.active || this.loading || this.portalAnimating) return;
      if (e.pointerType === 'touch') return;
      const rect = home.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1; // -1..1
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1; // -1..1
      this.targetTiltY = Math.max(-MAX_TILT, Math.min(MAX_TILT, nx * MAX_TILT));
      this.targetTiltX = Math.max(-MAX_TILT, Math.min(MAX_TILT, -ny * MAX_TILT));
      this.targetSheenX = 50 + nx * 28;
      this.targetSheenY = 35 + ny * 26;
    };

    const onLeave = () => {
      this.targetTiltX = 0;
      this.targetTiltY = 0;
      this.targetSheenX = 50;
      this.targetSheenY = 30;
    };

    home.addEventListener('pointermove', onMove);
    home.addEventListener('pointerleave', onLeave);
    window.addEventListener('blur', onLeave);
  }

  _applyTilt(dt) {
    const dev = this.dom.deviceEl;
    if (!dev || this.portalAnimating) return;

    const goalX = this.loading ? 0 : this.targetTiltX;
    const goalY = this.loading ? 0 : this.targetTiltY;
    const k = 1 - Math.exp(-dt * 9.5);
    this.tiltX += (goalX - this.tiltX) * k;
    this.tiltY += (goalY - this.tiltY) * k;
    this.sheenX += (this.targetSheenX - this.sheenX) * k;
    this.sheenY += (this.targetSheenY - this.sheenY) * k;

    if (Math.abs(this.tiltX) < 0.01) this.tiltX = 0;
    if (Math.abs(this.tiltY) < 0.01) this.tiltY = 0;

    dev.style.setProperty('--tilt-x', `${this.tiltX.toFixed(2)}deg`);
    dev.style.setProperty('--tilt-y', `${this.tiltY.toFixed(2)}deg`);
    dev.style.setProperty('--sheen-x', `${this.sheenX.toFixed(1)}%`);
    dev.style.setProperty('--sheen-y', `${this.sheenY.toFixed(1)}%`);
  }

  _setScreenTransformOrigin() {
    const dev = this.dom.deviceEl;
    const screen = this.dom.screenEl;
    if (!dev || !screen) return;
    const dRect = dev.getBoundingClientRect();
    const sRect = screen.getBoundingClientRect();
    if (!dRect.width || !dRect.height) return;
    const ox = sRect.left + sRect.width * 0.5 - dRect.left;
    const oy = sRect.top + sRect.height * 0.5 - dRect.top;
    dev.style.transformOrigin = `${ox.toFixed(1)}px ${oy.toFixed(1)}px`;
  }

  playPortalZoom(onDone) {
    const dev = this.dom.deviceEl;
    const home = this.dom.homeEl;
    if (!dev || !home) {
      onDone?.();
      return;
    }
    this.portalAnimating = true;
    this.tiltX = 0;
    this.tiltY = 0;
    dev.style.setProperty('--tilt-x', '0deg');
    dev.style.setProperty('--tilt-y', '0deg');

    this._setScreenTransformOrigin();
    home.classList.remove('is-portal-return');
    // Force reflow so transform-origin & leveled tilt are committed before zoom
    void dev.offsetWidth;
    home.classList.add('is-portal-zoom');

    setTimeout(() => {
      this.portalAnimating = false;
      this.stop();
      onDone?.();
    }, 660);
  }

  playPortalReturn(onDone) {
    const dev = this.dom.deviceEl;
    const home = this.dom.homeEl;
    if (!dev || !home) {
      onDone?.();
      return;
    }
    this.portalAnimating = true;
    this.tiltX = 0;
    this.tiltY = 0;
    this.targetTiltX = 0;
    this.targetTiltY = 0;
    dev.style.setProperty('--tilt-x', '0deg');
    dev.style.setProperty('--tilt-y', '0deg');

    home.classList.remove('is-portal-zoom');
    home.classList.add('is-portal-return');
    this._setScreenTransformOrigin();
    void dev.offsetWidth;

    requestAnimationFrame(() => {
      home.classList.remove('is-portal-return');
      setTimeout(() => {
        this.portalAnimating = false;
        dev.style.transformOrigin = '50% 50%';
        onDone?.();
      }, 360);
    });
  }

  start() {
    if (this.rafId) return;
    this.active = true;
    this.lastFrame = performance.now();
    const tick = (now) => {
      if (!this.active) {
        this.rafId = 0;
        return;
      }
      this.rafId = requestAnimationFrame(tick);
      if (document.hidden) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      this.t += dt;

      this._applyTilt(dt);

      if (this.loading) {
        this.loadElapsed += dt;
        const p = Math.min(1, this.loadElapsed / this.loadDuration);
        const pct = Math.round(p * 100);
        this.dom.loadProgress.value = pct;
        this.dom.loadPercent.textContent = `%${pct}`;
        this.dom.loadStatus.textContent =
          p < 0.48
            ? 'Bağlantı kuruluyor...'
            : p < 0.84
              ? 'Sinyal eşitleniyor...'
              : 'Geçit açılıyor...';
        drawMechanism(this.dom.mechCanvas, this.t, p);

        if (p >= 0.84 && !this.preRevealed) {
          this.preRevealed = true;
          this.onPreReveal?.();
        }

        if (p >= 1) {
          const cb = this.onLoadComplete;
          this.onLoadComplete = null;
          this.onPreReveal = null;
          this.loading = false;
          cb?.();
        }
      } else {
        drawRadar(this.dom.radarCanvas, this.t);
      }
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop() {
    this.active = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  beginLoading({ onPreReveal, onComplete }) {
    if (this.loading) return;
    this.loading = true;
    this.preRevealed = false;
    this.loadElapsed = 0;
    this.onPreReveal = onPreReveal || null;
    this.onLoadComplete = onComplete || null;
    this.dom.bootPanel.hidden = true;
    this.dom.loadingPanel.hidden = false;
    this.dom.loadProgress.value = 0;
    this.dom.loadPercent.textContent = '%0';
    this.dom.loadStatus.textContent = 'Bağlantı kuruluyor...';
    this.start();
  }

  resetToBoot() {
    this.loading = false;
    this.preRevealed = false;
    this.onPreReveal = null;
    this.onLoadComplete = null;
    this.dom.homeEl?.classList.remove('is-portal-zoom');
    this.dom.loadingPanel.hidden = true;
    this.dom.bootPanel.hidden = false;
    this.start();
  }
}
