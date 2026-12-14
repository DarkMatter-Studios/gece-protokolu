import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { TILE_SIZE } from './facility3d.js';

export class CameraController {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.rotateSpeed = 0.62;
    this.controls.zoomSpeed = 0.85;
    this.controls.panSpeed = 0.65;

    // Strict polar constraints: NEVER dip beneath the ground
    this.controls.minPolarAngle = 0.34;
    this.controls.maxPolarAngle = 1.12;
    this.controls.minDistance = 6.5;
    this.controls.maxDistance = 30;

    this.bounds = { minX: -5, maxX: 5, minZ: -4, maxZ: 4 };
    this.defaultPos = new THREE.Vector3(0, 10.5, 11.5);
    this.defaultTarget = new THREE.Vector3(0, 0.1, 0);
    this.resetting = false;
  }

  /**
   * Computes exact unobstructed-viewport framing using BOTH vertical & horizontal FOV
   * and camera.setViewOffset so the entire diorama centers cleanly in the visible
   * canvas rectangle (subtracting top HUD bar, portrait bottom sheet, or landscape side panel).
   */
  frameLevel(cols, rows, bounds, viewportInfo = { isLandscape: false, sheetState: 'half' }) {
    this.bounds = bounds;
    const fullW = Math.max(1, this.domElement.clientWidth || window.innerWidth);
    const fullH = Math.max(1, this.domElement.clientHeight || window.innerHeight);

    const isLandscape = Boolean(viewportInfo.isLandscape);
    const sheetState = viewportInfo.sheetState || (isLandscape ? 'open' : 'half');

    // Measure or estimate unobstructed canvas rectangle
    const topBar = fullH <= 460 ? 58 : 72;
    let visLeft = 0;
    let visTop = topBar;
    let visRight = fullW;
    let visBottom = fullH;

    if (isLandscape) {
      let panelW = viewportInfo.sheetWidth || 0;
      if (!panelW) {
        if (sheetState === 'collapsed') panelW = 76;
        else if (sheetState === 'expanded') panelW = fullW >= 1024 ? Math.min(620, Math.max(520, fullW * 0.46)) : fullW * 0.6;
        else panelW = fullW >= 1024 ? Math.min(560, Math.max(460, fullW * 0.4)) : fullW * 0.52;
      }
      visRight = Math.max(160, fullW - panelW);
    } else {
      let sheetH = viewportInfo.sheetHeight || 0;
      if (!sheetH) {
        if (sheetState === 'collapsed') sheetH = Math.min(116, fullH * 0.15);
        else if (sheetState === 'expanded') sheetH = fullH * 0.82;
        else sheetH = fullH * 0.52;
      }
      visBottom = Math.max(topBar + 110, fullH - sheetH);
    }

    const visW = Math.max(120, visRight - visLeft);
    const visH = Math.max(100, visBottom - visTop);
    const visCenterX = (visLeft + visRight) * 0.5;
    const visCenterY = (visTop + visBottom) * 0.5;

    // Shift frustum center onto the unobstructed rectangle center
    const shiftX = fullW * 0.5 - visCenterX;
    const shiftY = fullH * 0.5 - visCenterY;
    this.camera.setViewOffset(fullW, fullH, shiftX, shiftY, fullW, fullH);

    // Compute exact distance so the whole diorama fits inside BOTH visW and visH
    const worldW = (cols * TILE_SIZE + 1.4) * 1.06;
    const worldD = (rows * TILE_SIZE + 1.4) * 1.06;

    const vFov = THREE.MathUtils.degToRad(this.camera.fov);
    const hFov = 2 * Math.atan(Math.tan(vFov / 2) * (fullW / fullH));

    // Scale required distance by the fraction of viewport that is unobstructed
    const usableHFrac = Math.max(0.14, visH / fullH);
    const usableWFrac = Math.max(0.18, visW / fullW);

    const elevAngle = 0.74; // ~42 deg cozy isometric elevation
    const projectedDepth = worldD * Math.sin(elevAngle) + 1.4;
    const distForH = (projectedDepth * 0.54) / (Math.tan(vFov / 2) * usableHFrac);
    const distForW = (worldW * 0.56) / (Math.tan(hFov / 2) * usableWFrac);
    const dist = THREE.MathUtils.clamp(Math.max(distForH, distForW) * 1.08, 9.2, 65);

    this.controls.minDistance = Math.max(5.5, Math.min(dist * 0.5, 9));
    this.controls.maxDistance = Math.max(20, dist * 1.65);

    this.defaultTarget.set(0, 0.12, 0.1);
    this.defaultPos.set(
      dist * 0.14,
      dist * Math.sin(elevAngle),
      dist * Math.cos(elevAngle)
    );

    this.camera.position.copy(this.defaultPos);
    this.controls.target.copy(this.defaultTarget);
    this.controls.update();
  }

  reset() {
    this.resetting = true;
  }

  update(dt) {
    if (this.resetting) {
      const k = Math.min(1, dt * 7);
      this.camera.position.lerp(this.defaultPos, k);
      this.controls.target.lerp(this.defaultTarget, k);
      if (
        this.camera.position.distanceTo(this.defaultPos) < 0.05 &&
        this.controls.target.distanceTo(this.defaultTarget) < 0.05
      ) {
        this.resetting = false;
      }
    }
    this.controls.update();
    // Keep OrbitControls target clamped inside diorama bounds
    this.controls.target.x = THREE.MathUtils.clamp(
      this.controls.target.x,
      this.bounds.minX * 0.65,
      this.bounds.maxX * 0.65
    );
    this.controls.target.z = THREE.MathUtils.clamp(
      this.controls.target.z,
      this.bounds.minZ * 0.65,
      this.bounds.maxZ * 0.65
    );
    this.controls.target.y = THREE.MathUtils.clamp(this.controls.target.y, -0.2, 1.4);
  }
}
