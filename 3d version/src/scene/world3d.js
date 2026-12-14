import * as THREE from 'three';
import { Facility3D } from './facility3d.js';
import { Robox3D } from './robox3d.js';
import { CameraController } from './cameraController.js';

export class World3D {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();

    // Warm sunlit sky-to-cream fog for open-air meadow depth
    this.scene.fog = new THREE.FogExp2(0xeaf4f2, 0.014);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(38, w / Math.max(1, h), 0.1, 100);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.display = 'block';
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    container.appendChild(this.renderer.domElement);

    this._setupLights();

    this.facility = new Facility3D();
    this.robox = new Robox3D();
    this.scene.add(this.facility.group);
    this.scene.add(this.robox.root);

    this.cameraCtrl = new CameraController(this.camera, this.renderer.domElement);
    this.cameraCtrl.controls.enabled = false;

    this.lastFrame = performance.now();
    this.elapsed = 0;
    this.rafId = 0;
    this.running = false;
    this.viewportInfo = { isLandscape: w > h && w >= 560, sheetState: 'half' };

    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    window.addEventListener('orientationchange', () => setTimeout(() => this.handleResize(), 120));
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.lastFrame = performance.now();
    });
  }

  _setupLights() {
    // Open-air sky blue to warm meadow-earth hemisphere fill
    const hemi = new THREE.HemisphereLight(0xdff3ff, 0xd8c39a, 1.15);
    this.scene.add(hemi);

    // Warm golden-hour key sunlight
    const sun = new THREE.DirectionalLight(0xfff2d6, 1.55);
    sun.position.set(10, 16, 11);
    sun.castShadow = true;
    sun.shadow.mapSize.set(1024, 1024);
    sun.shadow.camera.near = 2;
    sun.shadow.camera.far = 38;
    const d = 11;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    // Subtle cool sky rim light
    const rim = new THREE.DirectionalLight(0xbbe8f8, 0.35);
    rim.position.set(-9, 7, -8);
    this.scene.add(rim);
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
    if (this.running) {
      this.cameraCtrl.frameLevel(this.facility.cols, this.facility.rows, this.facility.bounds, this.viewportInfo);
    }
  }

  handleResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.cameraCtrl.frameLevel(this.facility.cols, this.facility.rows, this.facility.bounds, this.viewportInfo);
  }

  loadLevel(levelIndex, worldState) {
    this.facility.build(levelIndex, worldState);
    this.robox.setChapterLimbs(levelIndex, worldState.done);
    this.robox.setLookTarget(this.facility.getGoalPosition());
    const pos = this.facility.gridToWorld(worldState.x, worldState.y);
    this.robox.placeInstant(pos, worldState.d);
    this.cameraCtrl.frameLevel(this.facility.cols, this.facility.rows, this.facility.bounds, this.viewportInfo);
  }

  syncStep(prevWorld, nextWorld, action, durationMs) {
    this.facility.syncState(nextWorld, false);
    this.robox.setChapterLimbs(nextWorld.i, nextWorld.done);
    this.robox.setLookTarget(this.facility.getGoalPosition());
    const fromPos = this.facility.gridToWorld(prevWorld.x, prevWorld.y);
    const toPos = this.facility.gridToWorld(nextWorld.x, nextWorld.y);
    this.robox.playStep(fromPos, toPos, prevWorld.d, nextWorld.d, action, durationMs);
  }

  syncInstant(worldState) {
    this.facility.syncState(worldState, true);
    this.robox.setChapterLimbs(worldState.i, worldState.done);
    this.robox.setLookTarget(this.facility.getGoalPosition());
    const pos = this.facility.gridToWorld(worldState.x, worldState.y);
    this.robox.placeInstant(pos, worldState.d);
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
      this.facility.update(this.elapsed, dt);
      this.robox.update(this.elapsed, dt);
      this.cameraCtrl.update(dt);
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
}
