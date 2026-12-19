import * as THREE from 'three';
import { Facility3D, STEP_SPACING, getGroundY, stepToWorld } from './facility3d.js';
import { Robox3D } from './robox3d.js';
import { CameraController } from './cameraController.js';

export { STEP_SPACING, getGroundY, stepToWorld };

function makeLuminousMistBackdropTexture() {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Luminous powdery blue-teal sky gradient (#204359 -> #35647e -> #4f849e -> #284d62)
  const bg = ctx.createLinearGradient(0, 0, 0, 512);
  bg.addColorStop(0, '#204359');
  bg.addColorStop(0.34, '#35647e');
  bg.addColorStop(0.68, '#4f849e');
  bg.addColorStop(1, '#284d62');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft luminous misty cyan-blue forest clearing glow (matches both LN2 reference images)
  const rad = ctx.createRadialGradient(540, 270, 30, 540, 270, 460);
  rad.addColorStop(0, 'rgba(176, 222, 242, 0.72)');
  rad.addColorStop(0.45, 'rgba(102, 162, 192, 0.36)');
  rad.addColorStop(1, 'rgba(32, 67, 89, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft distant ghost tree silhouettes dissolved deep in luminous mist
  for (let i = 0; i < 28; i++) {
    const x = (i / 28) * 1024 + Math.sin(i * 4.1) * 18;
    const w = 14 + ((i * 23) % 38);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(26, 56, 76, 0.24)' : 'rgba(38, 72, 94, 0.16)';
    ctx.fillRect(x, 0, w, 512);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class World3D {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();

    // Soft, luminous powdery teal-blue Little Nightmares II sky & exponential fog
    this.scene.background = new THREE.Color(0x264b61);
    this.scene.fog = new THREE.FogExp2(0x2c566e, 0.030);
    this.targetMood = {
      bg: new THREE.Color(0x264b61),
      fog: new THREE.Color(0x2c566e),
      density: 0.030,
      spot: new THREE.Color(0xfff1c4),
      spotI: 11.5,
      hemi: 1.55
    };

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(40, w / Math.max(1, h), 0.1, 130);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.24;
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this._setupLights();
    this._setupMistyBackdrop();

    this.facility = new Facility3D();
    this.robox = new Robox3D();
    this.robox.getGroundY = getGroundY;
    this.scene.add(this.facility.group);
    this.scene.add(this.robox.root);

    this.cameraCtrl = new CameraController(this.camera, this.renderer.domElement);
    this.cameraCtrl.controls.enabled = false;

    this.currentChapter = null;
    this.currentScenarioIndex = 0;
    this.currentStep = 0;

    this.lastFrame = performance.now();
    this.elapsed = 0;
    this.rafId = 0;
    this.running = false;
    this.viewportInfo = { isLandscape: w > h && w >= 560, sheetState: 'half' };

    this._onOrientation = () => setTimeout(() => this.handleResize(), 120);
    this._onVisibility = () => {
      if (!document.hidden) this.lastFrame = performance.now();
    };
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    window.addEventListener('orientationchange', this._onOrientation);
    document.addEventListener('visibilitychange', this._onVisibility);
  }

  _setupLights() {
    // Luminous cool misty blue canopy sky to warm grassy forest floor hemisphere fill
    this.hemi = new THREE.HemisphereLight(0xa4d4ea, 0x3b5244, 1.55);
    this.scene.add(this.hemi);

    // Soft pale daylight/moonlight directional key light slanting from upper-right
    this.moon = new THREE.DirectionalLight(0xebf6fc, 1.65);
    this.moon.position.set(10, 15, 7);
    this.moon.castShadow = true;
    this.moon.shadow.mapSize.set(1024, 1024);
    this.moon.shadow.camera.near = 2;
    this.moon.shadow.camera.far = 42;
    const d = 14;
    this.moon.shadow.camera.left = -d;
    this.moon.shadow.camera.right = d;
    this.moon.shadow.camera.top = d;
    this.moon.shadow.camera.bottom = -d;
    this.moon.shadow.bias = -0.0005;
    this.scene.add(this.moon);
    this.scene.add(this.moon.target);

    // Wide soft warm golden spotlight pool illuminating the clearing around Robox
    this.pathSpot = new THREE.SpotLight(0xfff1c4, 11.5, 32, Math.PI * 0.38, 0.78, 0.9);
    this.pathSpot.position.set(1.5, 10.2, 3.6);
    this.pathSpot.target.position.set(0, 0, 0);
    this.scene.add(this.pathSpot);
    this.scene.add(this.pathSpot.target);

    // Soft cyan-blue rim light from back-left for crisp LN2 silhouette depth
    this.rim = new THREE.DirectionalLight(0x9fdbf2, 1.25);
    this.rim.position.set(-10, 6.5, -8);
    this.scene.add(this.rim);

    // Soft warm hero fill tracking Robox so Robox stands out crisply against the meadow
    this.heroFill = new THREE.PointLight(0xfff3de, 2.35, 6.5);
    this.scene.add(this.heroFill);
  }

  _setupMistyBackdrop() {
    const tex = makeLuminousMistBackdropTexture();
    this.mistBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(140, 44),
      new THREE.MeshBasicMaterial({
        map: tex,
        fog: false,
        depthWrite: false
      })
    );
    this.mistBackdrop.position.set(0, 10.2, -26.5);
    this.scene.add(this.mistBackdrop);
  }

  _applyChapterAtmosphere(levelIndex = 0, instant = true) {
    const moods = [
      { bg: 0x264b61, fog: 0x2c566e, density: 0.030, spot: 0xfff1c4, spotI: 11.5, hemi: 1.55 }, // Ch 1: Soft sunlit misty meadow
      { bg: 0x23475c, fog: 0x295268, density: 0.031, spot: 0xdef5ff, spotI: 11.0, hemi: 1.50 }, // Ch 2: Cool powdery mist clearing
      { bg: 0x25485a, fog: 0x2b5367, density: 0.032, spot: 0xffe4ad, spotI: 11.4, hemi: 1.48 }, // Ch 3: Soft foggy trail
      { bg: 0x224558, fog: 0x285065, density: 0.033, spot: 0xe6e4ff, spotI: 11.2, hemi: 1.46 }, // Ch 4: Pale blue timber ridge
      { bg: 0x244a5e, fog: 0x2b566b, density: 0.031, spot: 0xffe8b8, spotI: 11.6, hemi: 1.54 }, // Ch 5: Glowing spark clearing
      { bg: 0x2c576e, fog: 0x34647c, density: 0.027, spot: 0xfff4c8, spotI: 12.4, hemi: 1.65 }  // Ch 6: Bright dawn threshold
    ];
    const m = moods[Math.max(0, levelIndex) % moods.length] || moods[0];
    this.targetMood.bg.setHex(m.bg);
    this.targetMood.fog.setHex(m.fog);
    this.targetMood.density = m.density;
    this.targetMood.spot.setHex(m.spot);
    this.targetMood.spotI = m.spotI;
    this.targetMood.hemi = m.hemi;

    if (instant) {
      this.scene.background.setHex(m.bg);
      this.scene.fog.color.setHex(m.fog);
      this.scene.fog.density = m.density;
      this.pathSpot.color.setHex(m.spot);
      this.pathSpot.intensity = m.spotI;
      this.hemi.intensity = m.hemi;
    }
  }

  setActive(active) {
    const next = Boolean(active);
    this.cameraCtrl.controls.enabled = next;
    if (next) {
      this.handleResize();
      this.start();
    } else {
      this.pause();
    }
  }

  setViewportInfo(info) {
    this.viewportInfo = { ...this.viewportInfo, ...info };
    this.cameraCtrl.applyViewportOffset(this.viewportInfo);
  }

  handleResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.cameraCtrl.applyViewportOffset(this.viewportInfo);
  }

  resize() {
    this.handleResize();
  }

  // --- V6 LINEAR SIDE-SCROLLING CHAPTER API ---

  loadChapter(chapter, scenarioIndex = 0, { seamless = false } = {}) {
    const prevWorldX = this.robox?.root?.position?.x;
    this.currentChapter = chapter;
    this.currentScenarioIndex = scenarioIndex;
    const idx = Number.isInteger(chapter?.index)
      ? chapter.index
      : (Number.isInteger(chapter?.id) ? Math.max(0, chapter.id - 1) : 0);
    this._applyChapterAtmosphere(idx, !seamless);
    this.facility.buildChapter(chapter, scenarioIndex, this.robox);

    const startStep = chapter?.scenarios?.[scenarioIndex]?.startStep ?? chapter?.startStep ?? 0;
    this.currentStep = startStep;
    this.facility.setActiveStep(startStep);

    const limbStage = Number.isInteger(chapter?.limbStageBefore)
      ? chapter.limbStageBefore
      : (chapter?.limbStage ?? Math.min(4, idx));
    this.setLimbStage(limbStage);

    const pos = this.facility.stepToWorld(startStep);
    this.cameraCtrl.bounds = this.facility.bounds;
    this.cameraCtrl.applyViewportOffset(this.viewportInfo);

    if (seamless && typeof prevWorldX === 'number' && Math.abs(pos.x - prevWorldX) > 0.5) {
      const fromVec = new THREE.Vector3(prevWorldX, getGroundY(prevWorldX, 0), 0);
      this.robox.playStep(fromVec, pos, 0, 0, 'ilerle', 1050);
      this.cameraCtrl.setFollowTarget(pos.x, pos.y, false);
    } else {
      // Dir 0 faces +X (rightward along the side-scrolling path)
      this.robox.placeInstant(pos, 0);
      this.cameraCtrl.setFollowTarget(pos.x, pos.y, true);
    }
  }

  resetToScenario(chapter, scenarioIndex = 0) {
    this.loadChapter(chapter || this.currentChapter, scenarioIndex, { seamless: false });
  }

  syncFromEngineState(engineState) {
    if (!engineState) return;
    this.facility.syncFromEngineState(engineState);
  }

  stepBackTo(engineState, chapter) {
    if (!engineState) return;
    const targetStep = engineState.pos ?? 0;
    const prevStep = this.currentStep;
    const fromPos = this.facility.stepToWorld(prevStep);
    const toPos = this.facility.stepToWorld(targetStep);

    if (chapter && Number.isInteger(chapter.limbStageBefore) && !engineState.partCollected) {
      this.setLimbStage(chapter.limbStageBefore);
    }

    this.facility.syncFromEngineState(engineState);
    if (targetStep !== prevStep) {
      this.robox.playStep(fromPos, toPos, 0, 0, 'ilerle', 380);
    }
    this.currentStep = targetStep;
    this.facility.setActiveStep(targetStep);
  }

  setLimbStage(stage) {
    this.robox.setLimbStage(stage);
  }

  /**
   * Drives Robox & linear scene props from a step execution event.
   * Supports flexible event fields: { type/action, fromStep, toStep, step, targetStep, durationMs, limbStage, ... }
   */
  applyStepEvent(ev) {
    if (!ev) return;
    const action = ev.action || ev.type || 'move';
    const durationMs = ev.durationMs || 520;

    if (Number.isInteger(ev.limbStage)) {
      this.setLimbStage(ev.limbStage);
    }

    if (action === 'bonk' || action === 'error' || ev.bonk) {
      this.robox.playBonk();
      return;
    }

    const fromIdx = Number.isInteger(ev.fromStep) ? ev.fromStep : this.currentStep;
    const toIdx = Number.isInteger(ev.toStep)
      ? ev.toStep
      : Number.isInteger(ev.step)
        ? ev.step
        : fromIdx;

    const fromPos = this.facility.stepToWorld(fromIdx);
    const toPos = this.facility.stepToWorld(toIdx);
    const dir = toIdx < fromIdx ? 2 : 0; // 0 = right (+X), 2 = left (-X)

    if (action === 'reveal' || action === 'scan' || action === 'tara') {
      const target = Number.isInteger(ev.targetStep) ? ev.targetStep : toIdx + 1;
      this.facility.revealTile(target);
      this.robox.playStep(fromPos, fromPos, 0, 0, 'scan', durationMs);
      return;
    }

    if (action === 'interact' || action === 'etkiles' || action === 'collect') {
      const target = Number.isInteger(ev.targetStep) ? ev.targetStep : toIdx;
      const interacted = this.facility.interactTile(target, 'interact');
      const isPart = interacted?.kind === 'part' || action === 'collect';
      const animAction = isPart ? 'collect' : 'power';
      this.robox.playStep(fromPos, toPos, 0, 0, animAction, isPart ? Math.max(durationMs, 1100) : durationMs);
      if (isPart && interacted?.item && this.robox.move) {
        this.robox.move.pickup = interacted.item.getWorldPosition(new THREE.Vector3());
        this.robox.move.center = interacted.item.children[0]?.userData?.center || new THREE.Vector3();
      }
      this.currentStep = toIdx;
      this.facility.setActiveStep(toIdx);
      return;
    }

    if (action === 'wait' || action === 'bekle') {
      const target = Number.isInteger(ev.targetStep) ? ev.targetStep : toIdx + 1;
      this.facility.interactTile(target, 'wait');
      this.facility.interactTile(toIdx, 'wait');
      this.robox.playStep(fromPos, toPos, 0, 0, 'wait', durationMs);
      return;
    }

    if (action === 'vault' || action === 'as') {
      this.facility.revealTile(toIdx);
      this.robox.playStep(fromPos, toPos, dir, 0, 'vault', Math.max(durationMs, 560));
      this.currentStep = toIdx;
      this.facility.setActiveStep(toIdx);
      return;
    }

    // Default forward/backward walk step
    this.facility.revealTile(toIdx);
    this.robox.playStep(fromPos, toPos, dir, 0, action, durationMs);
    this.currentStep = toIdx;
    this.facility.setActiveStep(toIdx);
  }

  // --- LEGACY GRID COMPATIBILITY API (for current main.js until updated) ---

  loadLevel(levelIndex, worldState) {
    this._applyChapterAtmosphere(levelIndex);
    this.facility.build(levelIndex, worldState, this.robox);
    this.robox.setChapterLimbs(levelIndex, worldState.done);
    const pos = this.facility.gridToWorld(worldState.x, worldState.y);
    this.robox.placeInstant(pos, worldState.d);
    this.cameraCtrl.bounds = this.facility.bounds;
    this.cameraCtrl.applyViewportOffset(this.viewportInfo);
    this.cameraCtrl.setFollowTarget(pos.x, pos.y, true);
  }

  syncStep(prevWorld, nextWorld, action, durationMs) {
    this.facility.syncState(nextWorld, false);
    this.robox.setChapterLimbs(nextWorld.i, nextWorld.done);
    const fromPos = this.facility.gridToWorld(prevWorld.x, prevWorld.y);
    const toPos = this.facility.gridToWorld(nextWorld.x, nextWorld.y);
    this.robox.playStep(fromPos, toPos, prevWorld.d, nextWorld.d, action, durationMs);
    if (nextWorld.done && this.facility.partPickup && this.robox.move) {
      const item = this.facility.partPickup.item;
      this.robox.move.pickup = item.getWorldPosition(new THREE.Vector3());
      this.robox.move.center = item.children[0]?.userData?.center || new THREE.Vector3();
    }
  }

  syncInstant(worldState) {
    this.facility.syncState(worldState, true);
    this.robox.setChapterLimbs(worldState.i, worldState.done);
    const pos = this.facility.gridToWorld(worldState.x, worldState.y);
    this.robox.placeInstant(pos, worldState.d);
    this.cameraCtrl.setFollowTarget(pos.x, pos.y, true);
  }

  playBonk() {
    this.robox.playBonk();
  }

  resetCamera() {
    this.cameraCtrl.reset();
  }

  start() {
    if (this.running) return;
    this.running = true;
    this.lastFrame = performance.now();
    const loop = (now) => {
      if (!this.running) {
        this.rafId = 0;
        return;
      }
      this.rafId = requestAnimationFrame(loop);
      if (document.hidden) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
      this.lastFrame = now;
      this.elapsed += dt;

      this.robox.update(this.elapsed, dt);
      this.robox.power(null, Math.exp(-(this.elapsed % 1.45) * 9) * 0.44);

      const rx = this.robox.root.position.x;
      const ry = this.robox.groundY || 0;
      const rz = this.robox.root.position.z;

      this.facility.update(this.elapsed, dt, this.robox.root.position);

      // Smoothly interpolate chapter atmosphere lighting
      if (this.targetMood) {
        const mk = 1 - Math.exp(-dt * 2.4);
        this.scene.background.lerp(this.targetMood.bg, mk);
        this.scene.fog.color.lerp(this.targetMood.fog, mk);
        this.scene.fog.density += (this.targetMood.density - this.scene.fog.density) * mk;
        this.pathSpot.color.lerp(this.targetMood.spot, mk);
        this.pathSpot.intensity += (this.targetMood.spotI - this.pathSpot.intensity) * mk;
        this.hemi.intensity += (this.targetMood.hemi - this.hemi.intensity) * mk;
      }

      // Keep directional moon shadow frustum centered on Robox across the seamless 6-chapter trail
      this.moon.position.set(rx + 10, ry + 15, 7);
      this.moon.target.position.set(rx, ry, 0);
      this.moon.target.updateMatrixWorld();

      // Keep warm hero fill & clearing spotlight pool tracking Robox
      this.heroFill.position.set(rx + 0.5, ry + 1.85, rz + 1.25);
      const spotK = 1 - Math.exp(-dt * 4.5);
      this.pathSpot.position.x += (rx + 2.2 - this.pathSpot.position.x) * spotK;
      this.pathSpot.target.position.x += (rx + 0.4 - this.pathSpot.target.position.x) * spotK;
      this.pathSpot.target.position.y += (ry - this.pathSpot.target.position.y) * spotK;
      this.pathSpot.target.updateMatrixWorld();

      // Smooth low-angle 2.5D side-scrolling camera tracking Robox
      this.cameraCtrl.setFollowTarget(rx, ry, false);
      this.cameraCtrl.update(dt);

      // Keep luminous misty backdrop centered behind camera so seamless horizontal pans never expose an edge
      if (this.mistBackdrop) {
        this.mistBackdrop.position.x = this.camera.position.x;
      }

      this.renderer.render(this.scene, this.camera);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  pause() {
    this.running = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
  }

  dispose() {
    this.pause();
    this.resizeObserver?.disconnect();
    window.removeEventListener('orientationchange', this._onOrientation);
    document.removeEventListener('visibilitychange', this._onVisibility);
    this.cameraCtrl?.controls?.dispose();
    this.renderer?.dispose();
    if (this.renderer?.domElement?.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }
  }
}
