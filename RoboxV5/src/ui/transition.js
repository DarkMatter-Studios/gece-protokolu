function nextFrame() {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

function wait(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function reducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
}

function waitTransition(el, ms) {
  if (!el || ms <= 0) return Promise.resolve();
  return new Promise((resolve) => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      el.removeEventListener('transitionend', onEnd);
      clearTimeout(timer);
      resolve();
    };
    const onEnd = (e) => {
      if (e.target === el && e.propertyName === 'opacity') finish();
    };
    el.addEventListener('transitionend', onEnd);
    const timer = setTimeout(finish, ms + 60);
  });
}

/**
 * Async element-level cross-fade: smoothly fades an element out, runs swapFn
 * on the next animation frame, then fades the element back in.
 */
const elementTokens = new WeakMap();
export async function crossfadeElement(el, swapFn, { outMs = 150, inMs = 210 } = {}) {
  if (!el) {
    await swapFn?.();
    return;
  }
  const token = (elementTokens.get(el) || 0) + 1;
  elementTokens.set(el, token);

  const reduced = reducedMotion();
  if (reduced) {
    el.classList.remove('xfade-out');
    await swapFn?.();
    return;
  }

  el.style.setProperty('--el-xfade-ms', `${outMs}ms`);
  el.classList.add('xfade-target');
  void el.offsetWidth;
  el.classList.add('xfade-out');
  await waitTransition(el, outMs);
  if (elementTokens.get(el) !== token) return;

  await nextFrame();
  if (elementTokens.get(el) !== token) return;

  await swapFn?.();
  if (elementTokens.get(el) !== token) return;

  await nextFrame();
  if (elementTokens.get(el) !== token) return;

  el.style.setProperty('--el-xfade-ms', `${inMs}ms`);
  el.classList.remove('xfade-out');
}

export class SceneTransition {
  constructor(el) {
    this.el = el;
    this.token = 0;
  }

  /**
   * Full-screen async cross-fade transition:
   * 1. Commit starting state, then smoothly fade out the active scene & raise the veil.
   * 2. Wait for the full fade-out opacity transition to complete.
   * 3. Run the heavy DOM / 3D scene swap asynchronously behind the opaque veil.
   * 4. Wait two animation frames so layout + first WebGL frame render off-veil.
   * 5. Smoothly dissolve the veil away to reveal the new scene.
   */
  async run(swapFn, { outMs = 360, inMs = 460, holdMs = 40 } = {}) {
    const id = ++this.token;
    const reduced = reducedMotion();
    const fadeOut = reduced ? 0 : outMs;
    const fadeIn = reduced ? 0 : inMs;

    if (this.el && fadeOut > 0) {
      // Ensure transition starts cleanly from current state
      this.el.style.setProperty('--xfade-ms', `${fadeOut}ms`);
      document.body.style.setProperty('--scene-xfade-ms', `${fadeOut}ms`);
      void this.el.offsetWidth;
      this.el.classList.add('is-active', 'is-blocking');
      document.body.classList.add('is-xfading');
      await waitTransition(this.el, fadeOut);
      if (id !== this.token) return;
    }

    await nextFrame();
    if (id !== this.token) return;

    await swapFn();
    if (id !== this.token) return;

    if (!reduced && holdMs > 0) {
      await wait(holdMs);
      if (id !== this.token) return;
    }

    // Let layout + WebGL render at least two fresh frames behind the veil
    await nextFrame();
    await nextFrame();
    if (id !== this.token) return;

    if (this.el) {
      this.el.style.setProperty('--xfade-ms', `${fadeIn}ms`);
      document.body.style.setProperty('--scene-xfade-ms', `${fadeIn}ms`);
      void this.el.offsetWidth;
      this.el.classList.remove('is-blocking');
      this.el.classList.remove('is-active');
      document.body.classList.remove('is-xfading');
    }
  }

  /**
   * Smooth dissolve-in from the veil without delaying synchronous DOM state updates
   * (used when exiting opening cinema or triggering instant-persist restarts).
   */
  async reveal(inMs = 440) {
    const id = ++this.token;
    if (!this.el || reducedMotion()) {
      this.el?.classList.remove('is-active', 'is-blocking');
      document.body.classList.remove('is-xfading');
      return;
    }
    this.el.style.setProperty('--xfade-ms', '0ms');
    this.el.classList.add('is-active');
    this.el.classList.remove('is-blocking');
    document.body.classList.add('is-xfading');
    void this.el.offsetWidth;
    await nextFrame();
    await nextFrame();
    if (id !== this.token) return;
    this.el.style.setProperty('--xfade-ms', `${inMs}ms`);
    document.body.style.setProperty('--scene-xfade-ms', `${inMs}ms`);
    void this.el.offsetWidth;
    this.el.classList.remove('is-active');
    document.body.classList.remove('is-xfading');
  }
}
