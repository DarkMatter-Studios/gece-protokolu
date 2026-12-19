import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

/**
 * Little Nightmares II Low-Angle 2.5D Side-Scrolling Camera Controller
 * - Low, slightly angled perspective looking gently upward into towering misty tree trunks
 * - Smooth damped X-tracking following Robox along the forest meadow path
 * - Exact unobstructed-viewport framing via camera.setViewOffset for Landscape right panel
 *   and Portrait bottom sheet
 */
export class CameraController {
  constructor(camera, domElement) {
    this.camera = camera;
    this.domElement = domElement;

    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.rotateSpeed = 0.48;
    this.controls.zoomSpeed = 0.75;
    this.controls.panSpeed = 0.5;

    // Gentle constraints preserving the Little Nightmares II low-angle 2.5D framing
    this.controls.minPolarAngle = 1.05; // ~60 deg from top (never overhead top-down)
    this.controls.maxPolarAngle = 1.56; // slightly upward/horizon level, NEVER below ground
    this.controls.minAzimuthAngle = -0.45;
    this.controls.maxAzimuthAngle = 0.45;
    this.controls.minDistance = 6.2;
    this.controls.maxDistance = 15.5;

    this.bounds = { minX: -9, maxX: 9, minZ: -3.2, maxZ: 3.2 };
    this.viewportInfo = { isLandscape: true, sheetState: 'open' };

    // Hero tracking state
    this.followX = 0;
    this.followY = 0;
    this.userInteracting = false;
    this.userOrbitOffset = new THREE.Vector3(0, 0, 0);
    this.resetting = false;

    // Base cinematic 2.5D side-view offset (low angle looking slightly upward)
    this.baseCamOffset = new THREE.Vector3(0.55, 1.92, 8.6);
    this.baseLookOffset = new THREE.Vector3(1.15, 1.52, -0.8);

    this.desiredPos = new THREE.Vector3(0.55, 1.92, 8.6);
    this.desiredTarget = new THREE.Vector3(1.15, 1.52, -0.8);

    this.controls.addEventListener('start', () => {
      this.userInteracting = true;
      this.resetting = false;
    });
    this.controls.addEventListener('end', () => {
      this.userInteracting = false;
      this.userOrbitOffset.copy(this.camera.position).sub(this.desiredPos);
    });
  }

  setFollowTarget(x, y = 0, instant = false) {
    this.followX = THREE.MathUtils.clamp(x, this.bounds.minX - 1.5, this.bounds.maxX + 1.5);
    this.followY = y;
    this._computeDesired();

    if (instant) {
      this.userOrbitOffset.set(0, 0, 0);
      this.camera.position.copy(this.desiredPos);
      this.controls.target.copy(this.desiredTarget);
      this.controls.update();
    }
  }

  _computeDesired() {
    const isLandscape = Boolean(this.viewportInfo.isLandscape);
    // Slightly pull back on narrow portrait screens so adjacent steps remain clearly visible
    const zDist = isLandscape ? 8.8 : 10.6;
    const yCam = isLandscape ? 1.88 : 2.18;
    const lookY = isLandscape ? 1.48 : 1.32;
    const leadX = isLandscape ? 1.15 : 0.75;

    this.desiredPos.set(
      this.followX + 0.45,
      this.followY + yCam,
      zDist
    );
    this.desiredTarget.set(
      this.followX + leadX,
      this.followY + lookY,
      -0.85
    );
  }

  /**
   * Applies camera.setViewOffset so the glowing meadow & Robox center cleanly
   * inside the unobstructed canvas rectangle (avoiding top HUD bar + Landscape side panel
   * or Portrait bottom sheet).
   */
  applyViewportOffset(viewportInfo = this.viewportInfo) {
    this.viewportInfo = { ...this.viewportInfo, ...viewportInfo };

    const fullW = Math.max(1, this.domElement.clientWidth || window.innerWidth);
    const fullH = Math.max(1, this.domElement.clientHeight || window.innerHeight);

    const isLandscape = Boolean(this.viewportInfo.isLandscape);
    const sheetState = this.viewportInfo.sheetState || (isLandscape ? 'open' : 'half');

    const topBar = fullH <= 460 ? 52 : 68;
    let visLeft = 0;
    let visTop = topBar;
    let visRight = fullW;
    let visBottom = fullH;

    if (isLandscape) {
      let panelW = this.viewportInfo.sheetWidth || 0;
      if (!panelW) {
        if (sheetState === 'collapsed') panelW = 68;
        else if (sheetState === 'expanded') panelW = fullW >= 1024 ? Math.min(600, Math.max(480, fullW * 0.44)) : fullW * 0.56;
        else panelW = fullW >= 1024 ? Math.min(520, Math.max(420, fullW * 0.38)) : fullW * 0.48;
      }
      visRight = Math.max(180, fullW - panelW);
    } else {
      let sheetH = this.viewportInfo.sheetHeight || 0;
      if (!sheetH) {
        if (sheetState === 'collapsed') sheetH = Math.min(108, fullH * 0.14);
        else if (sheetState === 'expanded') sheetH = fullH * 0.78;
        else sheetH = fullH * 0.48;
      }
      visBottom = Math.max(topBar + 120, fullH - sheetH);
    }

    const visCenterX = (visLeft + visRight) * 0.5;
    const visCenterY = (visTop + visBottom) * 0.5;

    // Place Robox & grass clearing slightly lower in the visible rectangle so towering misty trees shine above
    const artisticDropY = (visBottom - visTop) * 0.08;
    const shiftX = fullW * 0.5 - visCenterX;
    const shiftY = fullH * 0.5 - (visCenterY + artisticDropY);

    this.camera.setViewOffset(fullW, fullH, shiftX, shiftY, fullW, fullH);
    this._computeDesired();
  }

  frameLevel(cols, rows, bounds, viewportInfo = { isLandscape: false, sheetState: 'half' }) {
    if (bounds) this.bounds = bounds;
    this.applyViewportOffset(viewportInfo);
    this.setFollowTarget(this.followX, this.followY, true);
  }

  reset() {
    this.resetting = true;
    this.userOrbitOffset.set(0, 0, 0);
  }

  update(rawDt) {
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    this._computeDesired();

    if (!this.userInteracting) {
      const k = 1 - Math.exp(-dt * (this.resetting ? 7.5 : 4.6));
      if (this.resetting) {
        this.userOrbitOffset.lerp(new THREE.Vector3(0, 0, 0), k);
        if (this.userOrbitOffset.lengthSq() < 0.001) {
          this.userOrbitOffset.set(0, 0, 0);
          this.resetting = false;
        }
      }
      const targetCamPos = this.desiredPos.clone().add(this.userOrbitOffset);
      this.camera.position.lerp(targetCamPos, k);
      this.controls.target.lerp(this.desiredTarget, k);
    }

    this.controls.update();

    // Prevent camera from ever dipping below the hillside grass
    if (this.camera.position.y < this.followY + 0.85) {
      this.camera.position.y = this.followY + 0.85;
    }
  }
}
