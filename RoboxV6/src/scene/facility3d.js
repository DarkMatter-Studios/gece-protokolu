import * as THREE from 'three';
import {
  STEP_SPACING,
  CHAPTER_WORLD_STARTS,
  getGroundY,
  stepToWorld,
  buildNightmareMeadowBiome
} from './biomes/nightmareMeadowBiome.js';

export { STEP_SPACING, CHAPTER_WORLD_STARTS, getGroundY, stepToWorld };
export const TILE_SIZE = STEP_SPACING;

function makeMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: opts.flatShading ?? true,
    roughness: opts.roughness ?? 0.82,
    metalness: opts.metalness ?? 0.18,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1
  });
}

function makeMistyRuneTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 128, 128);

  // Soft misty cyan-amber halo
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 58);
  grad.addColorStop(0, 'rgba(186, 238, 255, 0.52)');
  grad.addColorStop(0.5, 'rgba(246, 198, 114, 0.24)');
  grad.addColorStop(1, 'rgba(20, 52, 72, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(64, 64, 58, 0, Math.PI * 2);
  ctx.fill();

  // Subtle glowing '?' rune
  ctx.font = 'bold 64px "Kode Mono", Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(147, 228, 250, 0.95)';
  ctx.shadowBlur = 14;
  ctx.fillStyle = '#e8f8ff';
  ctx.fillText('?', 64, 68);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Facility3D {
  constructor() {
    this.group = new THREE.Group();
    this.biomeGroup = new THREE.Group();
    this.propsGroup = new THREE.Group();
    this.group.add(this.biomeGroup, this.propsGroup);
    this.biomeBuilt = false;

    this.mode = 'linear'; // 'linear' | 'grid'
    this.worldStartStep = 0;
    this.pathLength = 8;
    this.cols = 8;
    this.rows = 1;
    this.bounds = { minX: -40, maxX: 40, minZ: -3.2, maxZ: 3.2 };

    // Biome animated references
    this.grassUniforms = null;
    this.swayFlora = [];
    this.crtTv = null;
    this.godRays = [];
    this.fallingLeaves = [];
    this.dust = null;

    // Linear mode step markers & props
    this.stepMarkers = [];
    this.mistyRunes = [];
    this.tileProps = new Map(); // stepIndex -> prop record
    this.activeStep = 0;

    // Shared / legacy prop arrays
    this.partPickup = null;
    this.parts = [];
    this.gates = [];
    this.barriers = [];
    this.hazards = [];
    this.exits = [];

    // Legacy compatibility refs
    this.relays = [];
    this.doors = [];
    this.presses = [];
    this.antenna = null;
    this.crate = null;
    this.cratePos = new THREE.Vector3();
    this.crateTarget = new THREE.Vector3();

    this._runeTex = null;
  }

  stepToWorld(stepIndex) {
    return stepToWorld(stepIndex, this.pathLength, this.worldStartStep);
  }

  gridToWorld(gx, gy) {
    const x = (gx - (this.cols - 1) / 2) * TILE_SIZE;
    const z = (gy - (this.rows - 1) / 2) * TILE_SIZE;
    return new THREE.Vector3(x, getGroundY(x, z), z);
  }

  clearProps() {
    while (this.propsGroup.children.length) {
      this.propsGroup.remove(this.propsGroup.children[0]);
    }
    this.stepMarkers = [];
    this.mistyRunes = [];
    this.tileProps.clear();
    this.activeStep = 0;

    this.partPickup = null;
    this.parts = [];
    this.gates = [];
    this.barriers = [];
    this.hazards = [];
    this.exits = [];

    this.relays = [];
    this.doors = [];
    this.presses = [];
    this.antenna = null;
    this.crate = null;
  }

  clear() {
    this.clearProps();
    while (this.biomeGroup.children.length) {
      this.biomeGroup.remove(this.biomeGroup.children[0]);
    }
    this.biomeBuilt = false;
    this.grassUniforms = null;
    this.swayFlora = [];
    this.crtTv = null;
    this.godRays = [];
    this.fallingLeaves = [];
    this.dust = null;
  }

  _ensureBiome(chapterIdx) {
    if (this.biomeBuilt) return;
    const biome = buildNightmareMeadowBiome(this.biomeGroup, {
      pathLength: 42,
      levelIndex: chapterIdx
    });
    this._bindBiome(biome);
    this.biomeBuilt = true;
  }

  /**
   * Primary V6 Linear Seamless Side-Scrolling Chapter Builder
   */
  buildChapter(chapter, scenarioIndex = 0, robox = null) {
    this.clearProps();
    this.mode = 'linear';

    const chapterListIdx = Number.isInteger(chapter?.index)
      ? chapter.index
      : (Number.isInteger(chapter?.id) ? Math.max(0, chapter.id - 1) : 0);
    this.worldStartStep = CHAPTER_WORLD_STARTS[Math.min(CHAPTER_WORLD_STARTS.length - 1, Math.max(0, chapterListIdx))] ?? 0;

    const scenario = chapter?.scenarios?.[scenarioIndex] || chapter || {};
    const rawTiles = scenario.tiles || chapter?.tiles || [];
    const mistySet = new Set(scenario.mistyIndices || chapter?.mistyIndices || []);
    this.pathLength = Math.max(1, rawTiles.length || chapter?.length || (chapter?.steps ? chapter.steps + 1 : 8));
    this.cols = this.pathLength;
    this.rows = 1;

    const firstPos = this.stepToWorld(0);
    const lastPos = this.stepToWorld(this.pathLength - 1);
    this.bounds = {
      minX: Math.min(firstPos.x, lastPos.x) - 3.5,
      maxX: Math.max(firstPos.x, lastPos.x) + 3.5,
      minZ: -3.2,
      maxZ: 3.2
    };

    this._ensureBiome(chapterListIdx);

    const limbIdx = Number.isInteger(chapter?.limbStageBefore)
      ? chapter.limbStageBefore
      : chapterListIdx;

    for (let i = 0; i < this.pathLength; i++) {
      const raw = rawTiles[i];
      const kind = typeof raw === 'string'
        ? (raw === 'start' ? 'empty' : raw)
        : (raw?.kind === 'start' ? 'empty' : (raw?.kind || (i === this.pathLength - 1 ? 'exit' : 'empty')));
      const misty = typeof raw === 'object' && raw !== null
        ? Boolean(raw.misty || mistySet.has(i))
        : mistySet.has(i);
      const tile = { kind, misty };
      const pos = this.stepToWorld(i);

      this._buildStepMarker(pos, i, tile);

      if (tile.misty) {
        this._buildMistyOverlay(pos, i);
      }

      if (tile.kind && tile.kind !== 'empty') {
        const prop = this._buildLinearProp(tile.kind, pos, i, robox, limbIdx);
        if (prop) {
          this.tileProps.set(i, prop);
          // If misty, keep prop subtly shrouded until revealed
          if (tile.misty && prop.group) {
            prop.shrouded = true;
            prop.group.scale.setScalar(0.76);
          }
        }
      }
    }
  }

  /**
   * Backward-compatible legacy grid level builder (still rendered on the continuous hillside!)
   */
  build(levelIndex, worldState, robox = null) {
    this.clear();
    this.mode = 'grid';
    const map = worldState?.map || ['#S..P..X#'];
    this.rows = map.length;
    this.cols = map[0].length;
    this.pathLength = this.cols;

    const totalW = this.cols * TILE_SIZE;
    const totalD = this.rows * TILE_SIZE;
    this.bounds = {
      minX: -totalW / 2,
      maxX: totalW / 2,
      minZ: -totalD / 2,
      maxZ: totalD / 2
    };

    const biome = buildNightmareMeadowBiome(this.biomeGroup, {
      pathLength: this.cols,
      cols: this.cols,
      levelIndex
    });
    this._bindBiome(biome);
    this.biomeBuilt = true;

    for (let gy = 0; gy < this.rows; gy++) {
      for (let gx = 0; gx < this.cols; gx++) {
        const ch = map[gy][gx];
        if (ch === '#') continue;
        const pos = this.gridToWorld(gx, gy);

        // Subtle stepping stone along walkable tiles
        this._buildStepMarker(pos, gx + gy * this.cols, { kind: 'empty', misty: false });

        if (ch === 'P') {
          const v5Part = robox?.modules?.[levelIndex] ? robox.pickup(levelIndex) : null;
          this._buildPartPickup(pos, v5Part, -1);
        } else if (ch === 'E') {
          this._buildHazardOrRelay(pos, -1, true);
        } else if (ch === 'D') {
          this._buildGate(pos, -1);
        } else if (ch === 'T') {
          this._buildHazardOrRelay(pos, -1, false);
        } else if (ch === 'X') {
          this._buildExitLantern(pos, -1);
        }
      }
    }

    if (worldState?.box) {
      this._buildCrate(worldState.box[0], worldState.box[1]);
    }

    if (worldState) this.syncState(worldState, true);
  }

  _bindBiome(biome) {
    this.grassUniforms = biome.grassUniforms;
    this.swayFlora = biome.swayFlora;
    this.crtTv = biome.crtTv;
    this.godRays = biome.godRays;
    this.fallingLeaves = biome.fallingLeaves;
    this.dust = biome.dust;
  }

  _buildStepMarker(pos, stepIndex, tile) {
    const g = new THREE.Group();
    g.position.set(pos.x, pos.y + 0.008, pos.z);

    // Subtle weathered mossy stepping stone nestled flush in the grass
    const stoneMat = makeMat(0x3b4a4a, { roughness: 0.92, metalness: 0.06 });
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.024, 7), stoneMat);
    stone.position.y = 0.0;
    stone.rotation.y = stepIndex * 0.9;
    stone.receiveShadow = true;
    g.add(stone);

    // Soft glowing pale-amber or cyan ground ring
    const isSpecial = tile.kind && tile.kind !== 'empty';
    const ringHex = tile.misty
      ? 0x7dd3fc
      : tile.kind === 'hazard'
        ? 0xf59e0b
        : tile.kind === 'exit'
          ? 0xfde68a
          : isSpecial
            ? 0xf5b963
            : 0x9cc7d4;

    const ringMat = new THREE.MeshBasicMaterial({
      color: ringHex,
      transparent: true,
      opacity: isSpecial || tile.misty ? 0.56 : 0.30,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1
    });
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.46, 0.53, 28), ringMat);
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.026;
    g.add(ring);

    this.propsGroup.add(g);
    this.stepMarkers.push({
      stepIndex,
      group: g,
      ring,
      ringMat,
      baseOpacity: isSpecial || tile.misty ? 0.56 : 0.28
    });
  }

  _buildMistyOverlay(pos, stepIndex) {
    if (!this._runeTex) this._runeTex = makeMistyRuneTexture();

    const g = new THREE.Group();
    g.position.set(pos.x, pos.y + 0.06, pos.z);

    // Swirling translucent blue-amber mist wisp ring on the ground
    const wispMat = new THREE.MeshBasicMaterial({
      color: 0x7fd4ee,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    });
    const wisp = new THREE.Mesh(new THREE.TorusGeometry(0.58, 0.065, 6, 20), wispMat);
    wisp.rotation.x = Math.PI / 2;
    wisp.position.y = 0.14;
    g.add(wisp);

    // Floating holographic/misty '?' rune sprite
    const spriteMat = new THREE.SpriteMaterial({
      map: this._runeTex,
      transparent: true,
      opacity: 0.9,
      depthWrite: false
    });
    const rune = new THREE.Sprite(spriteMat);
    rune.position.set(0, 1.08, 0);
    rune.scale.set(0.76, 0.76, 1);
    g.add(rune);

    this.propsGroup.add(g);
    this.mistyRunes.push({
      stepIndex,
      group: g,
      wisp,
      wispMat,
      rune,
      spriteMat,
      revealed: false
    });
  }

  _buildLinearProp(kind, pos, stepIndex, robox, chapterIdx) {
    if (kind === 'part') {
      const modIdx = Math.min(4, Math.max(0, chapterIdx));
      const v5Part = robox?.modules?.[modIdx] ? robox.pickup(modIdx) : null;
      return this._buildPartPickup(pos, v5Part, stepIndex);
    }
    if (kind === 'gate') return this._buildGate(pos, stepIndex);
    if (kind === 'barrier') return this._buildBarrier(pos, stepIndex);
    if (kind === 'hazard') return this._buildHazardOrRelay(pos, stepIndex, false);
    if (kind === 'exit') return this._buildExitLantern(pos, stepIndex);
    return null;
  }

  _buildPartPickup(pos, v5Module = null, stepIndex = -1) {
    const g = new THREE.Group();
    g.position.set(pos.x, pos.y + 0.02, pos.z);

    // Warm amber beacon ring on the ground
    const ringMat = makeMat(0xf5b041, {
      emissive: 0xd97706,
      emissiveIntensity: 1.0,
      transparent: true,
      opacity: 0.85
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.032, 8, 22), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.032;
    g.add(ring);

    // Offset salvaged limb & lantern gently behind path center (z = -0.58) so Robox standing on the tile never clips into it
    const lantern = new THREE.PointLight(0xffb84d, 2.3, 4.8);
    lantern.position.set(0.14, 0.82, -0.58);
    g.add(lantern);

    const item = new THREE.Group();
    item.position.set(0.14, 0.68, -0.58);
    if (v5Module) {
      item.add(v5Module);
    } else {
      const core = new THREE.Mesh(
        new THREE.BoxGeometry(0.44, 0.18, 0.18),
        makeMat(0xe6a83a, { emissive: 0xb45309, emissiveIntensity: 0.45, roughness: 0.4, metalness: 0.35 })
      );
      core.castShadow = true;
      item.add(core);
    }
    g.add(item);

    this.propsGroup.add(g);
    const rec = { kind: 'part', stepIndex, group: g, item, ring, lantern, collected: false };
    this.partPickup = rec;
    this.parts.push(rec);
    return rec;
  }

  _buildGate(pos, stepIndex = -1) {
    // Tall weathered rusted iron forest archway positioned cleanly just before the tile center so Robox never clips when stepping
    const g = new THREE.Group();
    g.position.set(pos.x - 0.56, pos.y, pos.z);

    const ironMat = makeMat(0x2d3a42, { roughness: 0.78, metalness: 0.42 });
    const rustMat = makeMat(0x6e3d2b, { roughness: 0.82, metalness: 0.34 });

    // Tall iron side posts & lintel archway wider than path
    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.35, 0.22), ironMat);
    leftPost.position.set(0, 1.15, -0.92);
    leftPost.castShadow = true;
    g.add(leftPost);

    const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.18, 2.35, 0.22), ironMat);
    rightPost.position.set(0, 1.15, 0.92);
    rightPost.castShadow = true;
    g.add(rightPost);

    const arch = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.18, 2.08), ironMat);
    arch.position.set(0, 2.28, 0);
    arch.castShadow = true;
    g.add(arch);

    // Sliding rusted iron grate bars
    const slab = new THREE.Group();
    slab.position.y = 0.02;
    const frameTop = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.1, 1.66), rustMat);
    frameTop.position.y = 1.9;
    slab.add(frameTop);
    const frameMid = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.08, 1.66), rustMat);
    frameMid.position.y = 0.95;
    slab.add(frameMid);
    for (let b = -3; b <= 3; b++) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 1.98, 6), rustMat);
      bar.position.set(0, 1.0, b * 0.23);
      bar.castShadow = true;
      slab.add(bar);
    }
    g.add(slab);

    // Dim amber lock relay lantern on the front post
    const lockMat = makeMat(0xf59e0b, { emissive: 0xd97706, emissiveIntensity: 1.1 });
    const lockOrb = new THREE.Mesh(new THREE.OctahedronGeometry(0.11, 0), lockMat);
    lockOrb.position.set(0.16, 1.32, 0.92);
    g.add(lockOrb);

    const lockLight = new THREE.PointLight(0xf59e0b, 1.4, 3.8);
    lockLight.position.set(0.28, 1.32, 0.92);
    g.add(lockLight);

    this.propsGroup.add(g);
    const rec = {
      kind: 'gate',
      stepIndex,
      group: g,
      slab,
      lockMat,
      lockLight,
      openAmt: 0,
      targetOpen: 0
    };
    this.gates.push(rec);
    this.doors.push(rec);
    return rec;
  }

  _buildBarrier(pos, stepIndex = -1) {
    // Mossy fallen gnarled forest log placed just BEFORE the step landing spot so Robox vaults cleanly over it
    const g = new THREE.Group();
    g.position.set(pos.x - 0.62, pos.y, pos.z);

    const barkMat = makeMat(0x3a2e24, { roughness: 0.92, metalness: 0.05 });
    const mossMat = makeMat(0x4a6940, { roughness: 0.88, metalness: 0.04 });

    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.24, 1.85, 8), barkMat);
    log.rotation.x = Math.PI / 2;
    log.rotation.z = 0.04;
    log.position.y = 0.22;
    log.castShadow = true;
    log.receiveShadow = true;
    g.add(log);

    // Gnarled broken stub branch on back edge
    const stub = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.095, 0.44, 6), barkMat);
    stub.position.set(0.08, 0.44, -0.52);
    stub.rotation.set(0.4, 0.2, -0.5);
    g.add(stub);

    // Damp moss patches along the fallen log
    for (let i = -1; i <= 1; i++) {
      const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(0.14, 0), mossMat);
      moss.scale.set(1.15, 0.42, 1.5);
      moss.position.set(i * 0.03, 0.41, i * 0.42);
      g.add(moss);
    }

    this.propsGroup.add(g);
    const rec = { kind: 'barrier', stepIndex, group: g };
    this.barriers.push(rec);
    return rec;
  }

  _buildHazardOrRelay(pos, stepIndex = -1, isLegacyRelay = false) {
    // Exposed sparking forest power cable coiled neatly around tile perimeter with back-side junction box
    const g = new THREE.Group();
    g.position.set(pos.x, pos.y + 0.015, pos.z);

    const cableMat = makeMat(0x27333c, { roughness: 0.72, metalness: 0.45 });
    const coil = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.042, 7, 18), cableMat);
    coil.rotation.x = Math.PI / 2;
    coil.position.y = 0.042;
    coil.castShadow = true;
    g.add(coil);

    // Exposed copper/iron junction box tucked neatly behind path so walking across cleared hazard never clips
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.26), makeMat(0x5b3d30, { metalness: 0.42 }));
    box.position.set(0.12, 0.12, -0.56);
    box.rotation.y = 0.28;
    box.castShadow = true;
    g.add(box);

    // Flickering electric arc node above junction box
    const coreMat = makeMat(0x38bdf8, {
      emissive: 0x38bdf8,
      emissiveIntensity: isLegacyRelay ? 0.5 : 1.35
    });
    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11, 0), coreMat);
    orb.position.set(0.08, 0.34, -0.46);
    g.add(orb);

    const light = new THREE.PointLight(0x5eead4, isLegacyRelay ? 0.7 : 2.1, 4.0);
    light.position.set(0.08, 0.5, -0.35);
    g.add(light);

    // Spark particles
    const sparkCount = 14;
    const sGeo = new THREE.BufferGeometry();
    sGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(sparkCount * 3), 3));
    const sparks = new THREE.Points(
      sGeo,
      new THREE.PointsMaterial({
        color: 0x9be9ff,
        size: 0.1,
        transparent: true,
        opacity: isLegacyRelay ? 0 : 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    sparks.position.set(0.08, 0.34, -0.42);
    g.add(sparks);

    this.propsGroup.add(g);
    const rec = {
      kind: 'hazard',
      stepIndex,
      group: g,
      mat: coreMat,
      orb,
      light,
      sparks,
      sparkCount,
      active: !isLegacyRelay,
      powered: !isLegacyRelay
    };
    this.hazards.push(rec);
    if (isLegacyRelay) this.relays.push(rec);
    return rec;
  }

  _buildExitLantern(pos, stepIndex = -1) {
    // Warm luminous forest clearing lantern post / threshold beacon positioned well behind center path
    const g = new THREE.Group();
    g.position.set(pos.x, pos.y, pos.z);

    const postMat = makeMat(0x283238, { roughness: 0.85, metalness: 0.35 });
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.09, 2.35, 7), postMat);
    post.position.set(0.28, 1.16, -0.78);
    post.rotation.z = -0.05;
    post.castShadow = true;
    g.add(post);

    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.07, 0.07), postMat);
    arm.position.set(0.04, 2.24, -0.78);
    g.add(arm);

    const glassMat = makeMat(0xfff1c2, {
      emissive: 0xffc864,
      emissiveIntensity: 1.65,
      roughness: 0.25
    });
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.32, 6), glassMat);
    lamp.position.set(-0.2, 2.02, -0.78);
    g.add(lamp);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.2, 0.14, 6), postMat);
    cap.position.set(-0.2, 2.22, -0.78);
    g.add(cap);

    const light = new THREE.PointLight(0xffd27d, 3.2, 7.5);
    light.position.set(-0.15, 1.95, -0.5);
    g.add(light);

    // Warm threshold ground glow ring
    const padRing = new THREE.Mesh(
      new THREE.TorusGeometry(0.52, 0.032, 8, 24),
      makeMat(0xfde68a, { emissive: 0xf59e0b, emissiveIntensity: 0.9, transparent: true, opacity: 0.8 })
    );
    padRing.rotation.x = Math.PI / 2;
    padRing.position.y = 0.032;
    g.add(padRing);

    this.propsGroup.add(g);
    const rec = { kind: 'exit', stepIndex, group: g, lamp, glassMat, light, padRing, active: false };
    this.exits.push(rec);
    return rec;
  }

  _buildCrate(gx, gy) {
    const pos = this.gridToWorld(gx, gy);
    const g = new THREE.Group();
    g.position.set(pos.x, pos.y + 0.38, pos.z);

    const wood = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.76, 0.82), makeMat(0x523b28, { roughness: 0.92 }));
    wood.castShadow = true;
    wood.receiveShadow = true;
    g.add(wood);

    const bandMat = makeMat(0x283238, { metalness: 0.45 });
    const band1 = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.12, 0.86), bandMat);
    band1.position.y = 0.22;
    const band2 = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.12, 0.86), bandMat);
    band2.position.y = -0.22;
    g.add(band1, band2);

    this.propsGroup.add(g);
    this.crate = g;
    this.cratePos.copy(g.position);
    this.crateTarget.copy(g.position);
  }

  setActiveStep(stepIndex) {
    this.activeStep = stepIndex;
  }

  revealTile(stepIndex) {
    for (const r of this.mistyRunes) {
      if (r.stepIndex === stepIndex) {
        r.revealed = true;
      }
    }
    const prop = this.tileProps.get(stepIndex);
    if (prop && prop.shrouded) {
      prop.shrouded = false;
      prop.group.scale.setScalar(1);
    }
  }

  interactTile(stepIndex, action = 'interact') {
    this.revealTile(stepIndex);
    const prop = this.tileProps.get(stepIndex);
    if (!prop) return null;

    if (prop.kind === 'part') {
      prop.collected = true;
      prop.group.visible = false;
      return prop;
    }
    if (prop.kind === 'gate') {
      prop.targetOpen = 1;
      prop.lockMat.color.setHex(0x38bdf8);
      prop.lockMat.emissive.setHex(0x38bdf8);
      prop.lockLight.color.setHex(0x38bdf8);
      return prop;
    }
    if (prop.kind === 'hazard' && (action === 'wait' || action === 'bekle' || action === 'disarm')) {
      prop.active = false;
      prop.powered = false;
      prop.mat.color.setHex(0x334155);
      prop.mat.emissive.setHex(0x1e3a5f);
      prop.mat.emissiveIntensity = 0.25;
      prop.light.intensity = 0.25;
      return prop;
    }
    if (prop.kind === 'exit') {
      prop.active = true;
      return prop;
    }
    return prop;
  }

  syncFromEngineState(engineState) {
    if (!engineState || !Array.isArray(engineState.tiles)) return;
    this.setActiveStep(engineState.pos ?? 0);
    const revealed = new Set(engineState.revealedIndices || []);

    for (const r of this.mistyRunes) {
      r.revealed = revealed.has(r.stepIndex);
      if (!r.revealed) {
        r.wispMat.opacity = 0.42;
        r.spriteMat.opacity = 0.9;
        r.group.visible = true;
      }
    }

    for (const [stepIndex, prop] of this.tileProps.entries()) {
      const tileKind = engineState.tiles[stepIndex];
      if (prop.shrouded && revealed.has(stepIndex)) {
        prop.shrouded = false;
        prop.group.scale.setScalar(1);
      }
      if (prop.kind === 'part') {
        const stillThere = tileKind === 'part';
        prop.collected = !stillThere;
        prop.group.visible = stillThere;
      } else if (prop.kind === 'gate') {
        const isClosed = tileKind === 'gate';
        prop.targetOpen = isClosed ? 0 : 1;
        prop.lockMat.color.setHex(isClosed ? 0xf59e0b : 0x38bdf8);
        prop.lockMat.emissive.setHex(isClosed ? 0xd97706 : 0x38bdf8);
        prop.lockLight.color.setHex(isClosed ? 0xf59e0b : 0x38bdf8);
      } else if (prop.kind === 'hazard') {
        const isActive = tileKind === 'hazard';
        prop.active = isActive;
        prop.powered = isActive;
        prop.mat.color.setHex(isActive ? 0x38bdf8 : 0x334155);
        prop.mat.emissive.setHex(isActive ? 0x38bdf8 : 0x1e3a5f);
        prop.mat.emissiveIntensity = isActive ? 1.35 : 0.25;
        prop.light.intensity = isActive ? 2.1 : 0.25;
      }
    }
  }

  syncState(worldState, instant = false) {
    if (!worldState) return;
    if (this.partPickup) {
      this.partPickup.group.visible = !worldState.done;
    }
    for (const r of this.relays) {
      r.powered = Boolean(worldState.power);
      r.active = Boolean(worldState.power);
      r.mat.color.setHex(worldState.power ? 0x38bdf8 : 0xf59e0b);
      r.mat.emissive.setHex(worldState.power ? 0x38bdf8 : 0xf59e0b);
      r.mat.emissiveIntensity = worldState.power ? 1.25 : 0.45;
      if (r.light) {
        r.light.color.setHex(worldState.power ? 0x38bdf8 : 0xf59e0b);
        r.light.intensity = worldState.power ? 2.2 : 0.6;
      }
    }
    for (const d of this.doors) {
      d.targetOpen = worldState.open ? 1 : 0;
      if (instant) {
        d.openAmt = d.targetOpen;
        d.slab.position.y = 0.02 + d.openAmt * 2.05;
        d.slab.visible = d.openAmt < 0.96;
      }
    }
    if (this.crate && worldState.box) {
      const target = this.gridToWorld(worldState.box[0], worldState.box[1]);
      this.crateTarget.set(target.x, target.y + 0.38, target.z);
      if (instant) {
        this.cratePos.copy(this.crateTarget);
        this.crate.position.copy(this.crateTarget);
      }
    }
  }

  update(t, rawDt, focusPos = null) {
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    // 1. Grass wind wave + warm spotlight pool centered on Robox
    if (this.grassUniforms) {
      this.grassUniforms.uTime.value = t;
      if (focusPos) {
        this.grassUniforms.uFocusPos.value.lerp(focusPos, 1 - Math.exp(-dt * 6));
      }
    }

    // 2. Gentle sapling sway
    for (const f of this.swayFlora) {
      f.mesh.rotation.z = Math.sin(t * 1.15 + f.phase) * (f.amp || 0.015);
    }

    // 3. Flickering retro CRT TV static & glow
    if (this.crtTv) {
      if (t - this.crtTv.lastTick > 0.09) {
        this.crtTv.lastTick = t;
        this.crtTv.drawStatic(t);
      }
      const flicker = 1.65 + Math.sin(t * 19.3) * 0.16 + Math.sin(t * 31.7) * 0.12;
      this.crtTv.tvLight.intensity = flicker;
      this.crtTv.screenMat.emissiveIntensity = 1.25 + Math.sin(t * 17) * 0.18;
    }

    const focusX = focusPos ? focusPos.x : 0;

    // 4. Soft breathing volumetric god-rays tracking active clearing
    for (const r of this.godRays) {
      r.mat.opacity = r.baseOpacity * (0.88 + 0.12 * Math.sin(t * 0.55 + r.phase));
      r.mesh.position.x = focusX + r.offsetX + Math.sin(t * 0.18 + r.phase) * 0.22;
    }

    // 5. Drifting silhouetted falling leaves tumbling across the blue mist around active clearing
    for (const leaf of this.fallingLeaves) {
      leaf.y -= leaf.fallSpeed * dt;
      if (leaf.y < leaf.minY) {
        leaf.y = leaf.maxY;
      }
      const x = focusX + leaf.relX + Math.sin(t * leaf.swayFreq + leaf.phase) * leaf.swayAmp;
      leaf.mesh.position.set(x, leaf.y, leaf.z);
      leaf.mesh.rotation.x += leaf.spinX * dt;
      leaf.mesh.rotation.y += leaf.spinY * dt;
      leaf.mesh.rotation.z += leaf.spinZ * dt;
    }

    // 6. Floating warm dust motes around active clearing
    if (this.dust) {
      this.dust.position.y = Math.sin(t * 0.42) * 0.16;
      this.dust.position.x = focusX + Math.cos(t * 0.25) * 0.18;
    }

    // 7. Subtle step marker pulse
    for (const m of this.stepMarkers) {
      const isActive = m.stepIndex === this.activeStep;
      const targetOp = isActive ? 0.85 : m.baseOpacity;
      m.ringMat.opacity += (targetOp - m.ringMat.opacity) * (1 - Math.exp(-dt * 8));
      const s = isActive ? 1.08 + Math.sin(t * 4.2) * 0.05 : 1.0;
      m.ring.scale.set(s, s, 1);
    }

    // 8. Misty '?' rune overlay bob & fade-out when revealed
    for (const r of this.mistyRunes) {
      r.wisp.rotation.z = t * 0.9;
      r.rune.position.y = 1.06 + Math.sin(t * 2.4 + r.stepIndex) * 0.09;
      if (r.revealed) {
        r.wispMat.opacity = Math.max(0, r.wispMat.opacity - dt * 1.4);
        r.spriteMat.opacity = Math.max(0, r.spriteMat.opacity - dt * 1.6);
        r.group.visible = r.spriteMat.opacity > 0.01;
      }
    }

    // 9. Salvaged V5 robot part pickup
    for (const p of this.parts) {
      if (!p.group.visible) continue;
      p.item.position.y = 0.62 + Math.sin(t * 2.7 + p.stepIndex) * 0.08;
      p.item.rotation.y = t * 1.15;
      const pulse = 1 + Math.sin(t * 3.1) * 0.07;
      p.ring.scale.set(pulse, pulse, 1);
      p.lantern.intensity = 2.0 + Math.sin(t * 7.5) * 0.24 + Math.sin(t * 13.1) * 0.1;
    }

    // 10. Rusted iron forest gates (sink smoothly out of the way when opened so zero bars touch Robox)
    for (const g of this.gates) {
      g.openAmt += (g.targetOpen - g.openAmt) * (1 - Math.exp(-dt * 6.5));
      g.slab.position.y = 0.02 - g.openAmt * 2.35;
      g.slab.visible = g.openAmt < 0.94;
    }

    // 11. Sparking exposed power cable hazards
    for (const h of this.hazards) {
      h.orb.position.y = 0.34 + Math.sin(t * 4.2) * 0.04;
      if (h.active) {
        h.sparks.material.opacity = 0.72 + Math.sin(t * 24) * 0.22;
        h.light.intensity = 1.65 + Math.sin(t * 27 + h.stepIndex) * 0.65;
        const arr = h.sparks.geometry.attributes.position.array;
        for (let i = 0; i < h.sparkCount; i++) {
          const prog = (t * 2.2 + i * 0.19) % 1;
          const ang = i * 2.1 + t * 3.4;
          arr[i * 3] = Math.cos(ang) * (0.08 + prog * 0.34);
          arr[i * 3 + 1] = prog * 0.68;
          arr[i * 3 + 2] = Math.sin(ang) * (0.08 + prog * 0.34);
        }
        h.sparks.geometry.attributes.position.needsUpdate = true;
      } else {
        h.sparks.material.opacity = Math.max(0, h.sparks.material.opacity - dt * 3);
      }
    }

    // 12. Warm forest clearing exit lantern
    for (const ex of this.exits) {
      const boost = ex.active ? 1.45 : 1.0;
      ex.light.intensity = (3.0 + Math.sin(t * 5.2) * 0.28) * boost;
      ex.padRing.scale.setScalar(1 + Math.sin(t * 2.6) * 0.05);
    }

    // 13. Legacy crate lerp
    if (this.crate) {
      const dist = this.cratePos.distanceTo(this.crateTarget);
      if (dist > 0.002) {
        this.cratePos.lerp(this.crateTarget, 1 - Math.exp(-dt * 11));
        this.crate.position.copy(this.cratePos);
      }
    }
  }
}
