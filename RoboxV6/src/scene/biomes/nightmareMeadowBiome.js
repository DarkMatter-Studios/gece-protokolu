import * as THREE from 'three';

/**
 * Little Nightmares II Atmospheric Forest Meadow Biome
 * - Continuous undulating sloping forest hillside terrain (zero floating grid slab)
 * - 6,200 GPU-instanced tall golden-olive wind-swaying grass blades with spotlight-pool glow
 * - Multi-depth towering dark tree trunks & bare gnarled saplings dissolving into cyan-blue mist
 * - Weathered broken wooden crates & overturned table perched on the misty back ridge
 * - Half-buried glowing retro CRT TV with flickering static screen nestled in the tall grass
 * - Diagonal volumetric god-ray light shafts, drifting silhouetted falling leaves & warm dust motes
 */

export const STEP_SPACING = 1.9;
export const CHAPTER_WORLD_STARTS = [0, 6, 13, 20, 27, 34];

/**
 * Continuous smooth hillside height function.
 * - Gentle organic undulation along the playable path (z ~ 0)
 * - Rises into a misty ridge behind the path (z < -1.8)
 * - Dips subtly in front of the path (z > 1.8) for low-angle 2.5D cinematic framing
 */
export function getGroundY(x, z = 0) {
  // Subtle natural meadow slope + gentle rolling hill along X
  const alongX = Math.sin(x * 0.12) * 0.14 + Math.cos(x * 0.055 - 0.4) * 0.09;

  // Misty forest ridge rising smoothly behind the playable path (z < -1.5)
  const backDist = Math.max(0, -z - 1.5);
  const backRidge =
    Math.min(2.4, backDist * 0.24 + backDist * backDist * 0.012) +
    Math.sin(x * 0.21 + z * 0.19) * 0.18 * Math.min(1, backDist * 0.25);

  // Subtle dip in the immediate foreground (z > 1.6)
  const frontDist = Math.max(0, z - 1.6);
  const frontDip = -Math.min(0.42, frontDist * 0.075);

  // Gentle hollow rise only past the far left/right ends of the 6-chapter corridor
  const edgeRise = Math.max(0, Math.abs(x) - 50) * 0.03;

  return alongX + backRidge + frontDip + edgeRise;
}

/**
 * Converts a linear chapter step index to a world Vector3 flush on the seamless hillside.
 * When worldStartStep is supplied, chapters sit sequentially along a continuous left-to-right trail.
 */
export function stepToWorld(stepIndex, pathLength = 8, worldStartStep = null) {
  if (Number.isInteger(worldStartStep)) {
    const x = (worldStartStep + stepIndex - 19.5) * STEP_SPACING;
    const z = 0;
    return new THREE.Vector3(x, getGroundY(x, z), z);
  }
  const len = Math.max(1, pathLength || 8);
  const x = (stepIndex - (len - 1) * 0.5) * STEP_SPACING;
  const z = 0;
  return new THREE.Vector3(x, getGroundY(x, z), z);
}

function createSeededRandom(seedInit = 1337) {
  let seed = seedInit >>> 0;
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function makeSoilTexture() {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d');

  // Soft mossy forest peat base
  ctx.fillStyle = '#2c3d35';
  ctx.fillRect(0, 0, 512, 512);

  const rand = createSeededRandom(4207);
  // Mossy earth & sunlit olive patches
  for (let i = 0; i < 240; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const r = 14 + rand() * 44;
    const grad = ctx.createRadialGradient(x, y, 2, x, y, r);
    const mossy = rand() > 0.45;
    grad.addColorStop(0, mossy ? 'rgba(56, 82, 58, 0.48)' : 'rgba(42, 46, 36, 0.45)');
    grad.addColorStop(1, 'rgba(32, 48, 42, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Fine damp earth & golden-moss speckle
  for (let i = 0; i < 3600; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const w = 1 + rand() * 2.5;
    const h = 1 + rand() * 1.6;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(78, 92, 60, 0.28)' : 'rgba(20, 30, 28, 0.30)';
    ctx.fillRect(x, y, w, h);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(18, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCrtStaticTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 96;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;

  const drawStatic = (t) => {
    // Pale luminous cyan-white CRT glow base
    const grad = ctx.createRadialGradient(64, 48, 6, 64, 48, 66);
    grad.addColorStop(0, '#dff8ff');
    grad.addColorStop(0.55, '#8bcce0');
    grad.addColorStop(1, '#265166');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 96);

    // Subtle analog static noise bars
    const shift = Math.floor(t * 28) % 96;
    for (let y = 0; y < 96; y += 3) {
      const a = 0.07 + 0.08 * Math.sin((y + shift) * 0.45);
      ctx.fillStyle = `rgba(12, 30, 44, ${a.toFixed(3)})`;
      ctx.fillRect(0, y, 128, 1.5);
    }

    // Traveling pale horizontal scan bar
    const barY = ((t * 42) % 116) - 10;
    ctx.fillStyle = 'rgba(235, 252, 255, 0.28)';
    ctx.fillRect(0, barY, 128, 8);

    // Subtle dark CRT corner vignette
    const vig = ctx.createRadialGradient(64, 48, 28, 64, 48, 72);
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(6, 16, 24, 0.55)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 128, 96);

    tex.needsUpdate = true;
  };

  drawStatic(0);
  return { tex, drawStatic };
}

function makeGodRayTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 512;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 512);

  // Soft vertical beam tapering smoothly on left/right edges
  const hGrad = ctx.createLinearGradient(0, 0, 256, 0);
  hGrad.addColorStop(0, 'rgba(180, 224, 244, 0)');
  hGrad.addColorStop(0.25, 'rgba(196, 232, 248, 0.14)');
  hGrad.addColorStop(0.5, 'rgba(238, 242, 226, 0.28)');
  hGrad.addColorStop(0.75, 'rgba(196, 232, 248, 0.14)');
  hGrad.addColorStop(1, 'rgba(180, 224, 244, 0)');

  ctx.fillStyle = hGrad;
  ctx.fillRect(0, 0, 256, 512);

  // Vertical fade top & bottom so no hard edges ever show
  ctx.globalCompositeOperation = 'destination-in';
  const vGrad = ctx.createLinearGradient(0, 0, 0, 512);
  vGrad.addColorStop(0, 'rgba(255,255,255,0.85)');
  vGrad.addColorStop(0.35, 'rgba(255,255,255,0.65)');
  vGrad.addColorStop(0.78, 'rgba(255,255,255,0.22)');
  vGrad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = vGrad;
  ctx.fillRect(0, 0, 256, 512);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildHillsideTerrain(group) {
  const geo = new THREE.PlaneGeometry(148, 56, 128, 52);
  geo.rotateX(-Math.PI / 2);

  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    pos.setY(i, getGroundY(x, z));
  }
  geo.computeVertexNormals();

  const soilTex = makeSoilTexture();
  const mat = new THREE.MeshStandardMaterial({
    map: soilTex,
    color: 0x99ae9c,
    roughness: 0.94,
    metalness: 0.02
  });

  const terrain = new THREE.Mesh(geo, mat);
  terrain.receiveShadow = true;
  group.add(terrain);
  return terrain;
}

function buildLushGrassSea(group, pathSpanX) {
  const uniforms = {
    uTime: { value: 0 },
    uFocusPos: { value: new THREE.Vector3(0, 0, 0) }
  };

  // Tapered curved wild grass blade geometry
  const bladeH = 0.78;
  const bladeGeo = new THREE.PlaneGeometry(0.068, bladeH, 1, 4);
  bladeGeo.translate(0, bladeH * 0.5, 0);
  const pos = bladeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const frac = pos.getY(i) / bladeH;
    // Taper to a crisp natural needle tip
    pos.setX(i, pos.getX(i) * (1.0 - Math.pow(frac, 1.35) * 0.94));
    // Natural graceful arch
    pos.setZ(i, frac * frac * 0.18);
  }
  bladeGeo.computeVertexNormals();

  const mat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    roughness: 0.78,
    metalness: 0.02,
    side: THREE.DoubleSide
  });

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uFocusPos = uniforms.uFocusPos;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform float uTime;
         varying float vH;
         varying vec3 vWorldPos;`
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vH = clamp(position.y / ${bladeH.toFixed(2)}, 0.0, 1.0);
         vec4 instOrigin = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
         float bend = vH * vH;
         // Smooth traveling Little Nightmares forest breeze + subtle tip flutter
         float gust = sin(uTime * 1.55 + instOrigin.x * 0.42 + instOrigin.z * 0.34);
         float flutter = 0.36 * sin(uTime * 3.1 + instOrigin.x * 1.12 - instOrigin.z * 0.78);
         float sway = (gust + flutter) * 0.19 + 0.07;
         transformed.x += sway * bend;
         transformed.z += (gust * 0.06) * bend;
         vWorldPos = (modelMatrix * instanceMatrix * vec4(transformed, 1.0)).xyz;`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
         uniform vec3 uFocusPos;
         varying float vH;
         varying vec3 vWorldPos;`
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
         // Elliptical warm spotlight pool centered near Robox & the playable clearing
         vec2 rel = (vWorldPos.xz - uFocusPos.xz) * vec2(0.42, 0.92);
         float dist = length(rel);
         float spot = smoothstep(9.8, 1.4, dist);

         // Soft misty teal roots to warm luminous golden-olive sunlit grass tips
         vec3 shadowRoot = vec3(0.14, 0.23, 0.27);
         vec3 shadowTip  = vec3(0.36, 0.49, 0.38);

         vec3 litRoot    = vec3(0.18, 0.27, 0.21);
         vec3 litMid     = vec3(0.62, 0.68, 0.34);
         vec3 litTip     = vec3(0.96, 0.96, 0.64);

         vec3 shadowCol = mix(shadowRoot, shadowTip, smoothstep(0.08, 0.96, vH));
         vec3 litCol = mix(litRoot, litMid, smoothstep(0.05, 0.52, vH));
         litCol = mix(litCol, litTip, smoothstep(0.45, 0.98, vH));

         diffuseColor.rgb *= mix(shadowCol, litCol, spot);`
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
         vec2 relE = (vWorldPos.xz - uFocusPos.xz) * vec2(0.44, 0.92);
         float spotE = smoothstep(8.2, 1.1, length(relE));
         // Soft backlit golden-olive rim glow on sunlit grass tips
         totalEmissiveRadiance += vec3(0.38, 0.37, 0.16) * (vH * vH) * spotE * 0.78;`
      );
  };

  const rand = createSeededRandom(9007);
  const placements = [];
  const halfX = Math.max(54, pathSpanX * 0.5 + 14);
  const corridorLimit = 43;

  // 1. Dense seamless playable meadow & surrounding clearing (3,600 blades)
  for (let i = 0; i < 3600; i++) {
    const x = (rand() - 0.5) * halfX * 2;
    const z = -4.5 + rand() * 9.0; // z in [-4.5, +4.5]
    const inPathX = Math.abs(x) < corridorLimit;
    // Clear a natural worn forest footpath right along the entire seamless strip so Robox & props stay 100% readable
    const onPath = Math.abs(z) < 0.88 && inPathX;
    if (onPath && rand() < 0.9) continue;

    // Keep foreground camera sightline grass low so blades never obscure Robox's body or step markers
    const inFrontSightline = z >= 0.88 && z < 4.5 && inPathX;
    let scaleH;
    if (onPath) {
      scaleH = 0.15 + rand() * 0.13;
    } else if (inFrontSightline) {
      if (rand() < 0.36) continue;
      scaleH = 0.25 + rand() * 0.22;
    } else {
      scaleH = 0.84 + rand() * 0.78;
    }

    placements.push({
      x,
      z,
      y: getGroundY(x, z) - 0.03,
      sx: 0.78 + rand() * 0.65,
      sy: scaleH,
      ry: rand() * Math.PI * 2,
      lean: (rand() - 0.5) * 0.24
    });
  }

  // 2. Foreground framing grass waves (1,050 blades, z in [3.5, 6.8]) — shorter in corridor sightline, taller far out
  for (let i = 0; i < 1050; i++) {
    const x = (rand() - 0.5) * (halfX * 1.9);
    const z = 3.5 + rand() * 3.3;
    const centerFront = Math.abs(x) < corridorLimit;
    if (centerFront && rand() < 0.48) continue;
    placements.push({
      x,
      z,
      y: getGroundY(x, z) - 0.04,
      sx: 0.85 + rand() * 0.65,
      sy: centerFront ? 0.32 + rand() * 0.25 : 0.85 + rand() * 0.72,
      ry: rand() * Math.PI * 2,
      lean: (rand() - 0.5) * 0.28
    });
  }

  // 3. Misty mid-slope & back ridge grass sweep (1,350 blades, z in [-10.5, -3.6])
  for (let i = 0; i < 1350; i++) {
    const x = (rand() - 0.5) * (halfX * 2.0);
    const z = -10.5 + rand() * 6.9;
    placements.push({
      x,
      z,
      y: getGroundY(x, z) - 0.04,
      sx: 0.95 + rand() * 0.8,
      sy: 0.9 + rand() * 0.9,
      ry: rand() * Math.PI * 2,
      lean: (rand() - 0.5) * 0.22
    });
  }

  const mesh = new THREE.InstancedMesh(bladeGeo, mat, placements.length);
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  for (let i = 0; i < placements.length; i++) {
    const p = placements[i];
    dummy.position.set(p.x, p.y, p.z);
    dummy.rotation.set(p.lean, p.ry, (rand() - 0.5) * 0.16);
    dummy.scale.set(p.sx, p.sy, 1);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);

    const tone = 0.78 + rand() * 0.34;
    col.setRGB(tone, tone * (0.96 + rand() * 0.08), tone * 0.86);
    mesh.setColorAt(i, col);
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false;

  group.add(mesh);
  return uniforms;
}

function buildForestTrees(group, pathSpanX) {
  const rand = createSeededRandom(31415);
  const swayFlora = [];
  const halfSpan = Math.max(54, pathSpanX * 0.5 + 14);
  const placedTrunks = [];

  const canPlace = (x, z, minDist = 1.95) => {
    for (const p of placedTrunks) {
      const dx = p.x - x;
      const dz = p.z - z;
      if (dx * dx + dz * dz < minDist * minDist) return false;
    }
    return true;
  };

  const trunkMatNear = new THREE.MeshStandardMaterial({
    color: 0x1a303f,
    roughness: 0.94,
    metalness: 0.03
  });
  const trunkMatMid = new THREE.MeshStandardMaterial({
    color: 0x243f52,
    roughness: 0.93,
    metalness: 0.02
  });
  const branchMat = new THREE.MeshStandardMaterial({
    color: 0x1d3546,
    roughness: 0.92,
    metalness: 0.02
  });

  const addTrunk = (x, z, rBottom, rTop, height, mat, addBranches = false) => {
    if (!canPlace(x, z, rBottom * 2 + 1.35)) return null;
    placedTrunks.push({ x, z });
    const g = new THREE.Group();
    const y = getGroundY(x, z);
    g.position.set(x, y - 0.35, z);

    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(rTop, rBottom, height, 7),
      mat
    );
    trunk.position.y = height * 0.5;
    trunk.rotation.z = (rand() - 0.5) * 0.09;
    trunk.rotation.x = (rand() - 0.5) * 0.05;
    trunk.castShadow = z > -10;
    trunk.receiveShadow = true;
    g.add(trunk);

    if (addBranches) {
      const branchCount = 2 + Math.floor(rand() * 3);
      for (let b = 0; b < branchCount; b++) {
        const bLen = 1.6 + rand() * 2.4;
        const bGeo = new THREE.CylinderGeometry(rTop * 0.22, rTop * 0.55, bLen, 5);
        const br = new THREE.Mesh(bGeo, branchMat);
        const side = b % 2 === 0 ? 1 : -1;
        br.position.set(
          side * (rTop * 0.6 + bLen * 0.26),
          height * (0.34 + b * 0.14 + rand() * 0.08),
          (rand() - 0.5) * 0.3
        );
        br.rotation.z = -side * (0.52 + rand() * 0.45);
        br.rotation.y = (rand() - 0.5) * 0.6;
        g.add(br);
      }
    }

    group.add(g);
    return g;
  };

  // 1. Far-left & far-right corridor edge-framing silhouettes (never blocking camera sightline)
  const edgeX = [-halfSpan + 1.2, -halfSpan + 4.4, halfSpan - 4.0, halfSpan - 1.0];
  edgeX.forEach((x, idx) => {
    const z = -2.8 - (idx % 2) * 1.4;
    addTrunk(x, z, 0.72 + rand() * 0.32, 0.52 + rand() * 0.18, 17 + rand() * 4, trunkMatNear, true);
  });

  // 2. Midground towering pine-slate trunks across the entire 6-chapter forest
  for (let i = 0; i < 42; i++) {
    const t = i / 41;
    const x = -halfSpan * 1.15 + t * halfSpan * 2.3 + (rand() - 0.5) * 1.8;
    const z = -6.8 - rand() * 6.4;
    const r = 0.42 + rand() * 0.52;
    addTrunk(x, z, r * 1.18, r * 0.78, 16 + rand() * 7, trunkMatMid, rand() > 0.48);
  }

  // Delicate bare forked deciduous saplings along the misty slope (Reference Image 2!)
  for (let i = 0; i < 22; i++) {
    const x = -halfSpan * 0.95 + (i / 21) * halfSpan * 1.9 + (rand() - 0.5) * 1.6;
    const z = -4.2 - rand() * 3.8;
    if (!canPlace(x, z, 1.5)) continue;
    placedTrunks.push({ x, z });
    const sapling = new THREE.Group();
    sapling.position.set(x, getGroundY(x, z) - 0.15, z);

    const h = 4.5 + rand() * 3.4;
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.11, h, 5), branchMat);
    stem.position.y = h * 0.5;
    stem.rotation.z = (rand() - 0.5) * 0.18;
    sapling.add(stem);

    for (let k = 0; k < 4; k++) {
      const twigLen = 1.1 + rand() * 1.4;
      const twig = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.042, twigLen, 4), branchMat);
      const dir = k % 2 === 0 ? 1 : -1;
      twig.position.set(dir * twigLen * 0.25, h * (0.42 + k * 0.14), (rand() - 0.5) * 0.2);
      twig.rotation.z = -dir * (0.45 + rand() * 0.42);
      sapling.add(twig);
    }

    group.add(sapling);
    swayFlora.push({ mesh: sapling, phase: rand() * 6.28, amp: 0.014 });
  }

  // 3. Deep misty background forest wall fading into luminous cyan mist
  for (let i = 0; i < 56; i++) {
    const t = i / 55;
    const x = -halfSpan * 1.3 + t * halfSpan * 2.6 + (rand() - 0.5) * 1.6;
    const z = -13.6 - rand() * 9.2;
    const r = 0.36 + rand() * 0.68;
    addTrunk(x, z, r * 1.15, r * 0.85, 19 + rand() * 7, trunkMatMid, false);
  }

  return swayFlora;
}

function buildBrokenRidgeDebris(group) {
  // Silhouetted weathered wooden crates & overturned table scattered along the misty back ridge (Ref Image 2)
  const woodMat = new THREE.MeshStandardMaterial({
    color: 0x26343d,
    roughness: 0.92,
    metalness: 0.06
  });
  const darkIron = new THREE.MeshStandardMaterial({
    color: 0x1b262e,
    roughness: 0.84,
    metalness: 0.22
  });

  const makeSlattedCrate = (w, h, d) => {
    const g = new THREE.Group();
    const core = new THREE.Mesh(new THREE.BoxGeometry(w * 0.88, h * 0.88, d * 0.88), woodMat);
    g.add(core);
    for (let s = -1; s <= 1; s++) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(w * 1.02, h * 0.18, d * 1.02), darkIron);
      slat.position.y = s * h * 0.34;
      g.add(slat);
    }
    return g;
  };

  // Right-of-center ridge cluster (Ch 1–2 misty slope, matches Ref Image 2 composition)
  const startCh1X = stepToWorld(0, 4, 0).x;
  const ridgeCluster = new THREE.Group();
  const rx = startCh1X + 7.2;
  const rz = -5.8;
  ridgeCluster.position.set(rx, getGroundY(rx, rz) - 0.05, rz);

  // Overturned weathered wooden table
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.12, 0.95), woodMat);
  tableTop.position.set(0, 0.42, 0);
  tableTop.rotation.set(0.18, 0.24, -0.28);
  ridgeCluster.add(tableTop);

  const legOffsets = [[-0.72, -0.35], [0.72, -0.35], [-0.72, 0.35], [0.72, 0.35]];
  legOffsets.forEach(([lx, lz], i) => {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.1, i === 2 ? 0.55 : 0.88, 0.1), woodMat);
    leg.position.set(lx, 0.04, lz);
    leg.rotation.z = -0.22 + (i % 2) * 0.12;
    ridgeCluster.add(leg);
  });

  // Tilted broken wooden crate behind the table
  const crateA = makeSlattedCrate(1.15, 0.82, 0.92);
  crateA.position.set(-1.35, 0.48, -0.85);
  crateA.rotation.set(0.14, 0.42, 0.19);
  ridgeCluster.add(crateA);

  // Smaller half-buried crate to the left
  const crateB = makeSlattedCrate(0.76, 0.58, 0.68);
  crateB.position.set(-2.45, 0.22, 0.35);
  crateB.rotation.set(-0.08, -0.35, -0.15);
  ridgeCluster.add(crateB);

  group.add(ridgeCluster);

  // Secondary misty silhouette crates scattered farther along the seamless ridge
  const extraCrates = [
    { x: startCh1X - 4.2, z: -6.2 },
    { x: stepToWorld(0, 5, CHAPTER_WORLD_STARTS[3]).x + 2.4, z: -6.0 },
    { x: stepToWorld(0, 6, CHAPTER_WORLD_STARTS[5]).x + 1.8, z: -6.4 }
  ];
  extraCrates.forEach((pos, idx) => {
    const crate = makeSlattedCrate(1.15, 0.76, 0.88);
    crate.position.set(pos.x, getGroundY(pos.x, pos.z) + 0.16, pos.z);
    crate.rotation.set(0.1, -0.45 + idx * 0.4, 0.18 - idx * 0.08);
    group.add(crate);
  });
}

function buildRetroCrtTv(group) {
  // Half-buried glowing retro CRT TV nestled in the tall grass behind Ch 1 start (Ref Image 1!)
  const tvGroup = new THREE.Group();
  const tx = stepToWorld(0, 4, 0).x + 0.35;
  const tz = -2.85;
  tvGroup.position.set(tx, getGroundY(tx, tz) + 0.34, tz);
  tvGroup.rotation.set(0.08, 0.34, -0.08);

  const shellMat = new THREE.MeshStandardMaterial({
    color: 0x192229,
    roughness: 0.86,
    metalness: 0.22
  });
  const bezelMat = new THREE.MeshStandardMaterial({
    color: 0x0e1419,
    roughness: 0.74,
    metalness: 0.28
  });

  // Boxy vintage CRT chassis
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.88, 0.84), shellMat);
  body.castShadow = true;
  body.receiveShadow = true;
  tvGroup.add(body);

  // Rear cathode-ray tube housing
  const backBox = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.64, 0.36), shellMat);
  backBox.position.set(0, 0, -0.52);
  tvGroup.add(backBox);

  // Recessed dark screen bezel
  const bezel = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.68, 0.08), bezelMat);
  bezel.position.set(-0.1, 0.02, 0.41);
  tvGroup.add(bezel);

  // Glowing flickering CRT static screen
  const { tex, drawStatic } = makeCrtStaticTexture();
  const screenMat = new THREE.MeshStandardMaterial({
    map: tex,
    emissive: 0x9de6f8,
    emissiveMap: tex,
    emissiveIntensity: 1.45,
    roughness: 0.25,
    metalness: 0.1
  });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.74, 0.58), screenMat);
  screen.position.set(-0.1, 0.02, 0.455);
  tvGroup.add(screen);

  // Side vintage rotary dials
  for (let i = 0; i < 2; i++) {
    const dial = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.05, 10), bezelMat);
    dial.rotation.x = Math.PI / 2;
    dial.position.set(0.45, 0.16 - i * 0.22, 0.43);
    tvGroup.add(dial);
  }

  // Soft flickering cyan-white light casting onto nearby golden grass
  const tvLight = new THREE.PointLight(0x93e4fa, 1.85, 5.2);
  tvLight.position.set(-0.08, 0.14, 0.88);
  tvGroup.add(tvLight);

  group.add(tvGroup);
  return { group: tvGroup, screenMat, tvLight, drawStatic, lastTick: 0 };
}

function buildVolumetricGodRays(group) {
  const tex = makeGodRayTexture();
  const rays = [];

  const configs = [
    { x: 3.4, y: 6.4, z: -3.2, w: 6.2, h: 17.5, rz: 0.34, opacity: 0.48 },
    { x: 0.8, y: 6.8, z: -5.4, w: 7.8, h: 19.0, rz: 0.3, opacity: 0.36 },
    { x: -3.2, y: 6.6, z: -4.2, w: 4.8, h: 16.5, rz: 0.36, opacity: 0.26 }
  ];

  configs.forEach((cfg, idx) => {
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      color: idx === 0 ? 0xfaf4dc : 0xf2f9fc,
      transparent: true,
      opacity: cfg.opacity,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false
    });
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(cfg.w, cfg.h), mat);
    plane.position.set(cfg.x, cfg.y, cfg.z);
    plane.rotation.z = cfg.rz;
    plane.rotation.y = -0.14;
    group.add(plane);
    rays.push({ mesh: plane, mat, offsetX: cfg.x, baseOpacity: cfg.opacity, phase: idx * 1.7 });
  });

  return rays;
}

function buildFallingLeaves(group, pathSpanX) {
  const rand = createSeededRandom(7788);
  const leafShape = new THREE.Shape();
  leafShape.moveTo(0, 0.13);
  leafShape.quadraticCurveTo(0.095, 0.04, 0.06, -0.07);
  leafShape.quadraticCurveTo(0, -0.13, -0.06, -0.07);
  leafShape.quadraticCurveTo(-0.095, 0.04, 0, 0.13);

  const leafGeo = new THREE.ShapeGeometry(leafShape, 4);
  const leafMat = new THREE.MeshBasicMaterial({
    color: 0x1e3240,
    side: THREE.DoubleSide
  });

  const leaves = [];
  const spanX = 32;

  for (let i = 0; i < 42; i++) {
    const mesh = new THREE.Mesh(leafGeo, leafMat);
    const scale = 0.72 + rand() * 1.15;
    mesh.scale.setScalar(scale);

    const relX = (rand() - 0.5) * spanX;
    const x = relX;
    const y = 0.6 + rand() * 8.6;
    const z = -5.2 + rand() * 8.8;
    mesh.position.set(x, y, z);
    mesh.rotation.set(rand() * 6.28, rand() * 6.28, rand() * 6.28);

    group.add(mesh);
    leaves.push({
      mesh,
      relX,
      spanX,
      y,
      z,
      fallSpeed: 0.24 + rand() * 0.34,
      swayAmp: 0.35 + rand() * 0.65,
      swayFreq: 0.6 + rand() * 0.85,
      spinX: (rand() - 0.5) * 1.8,
      spinY: (rand() - 0.5) * 2.1,
      spinZ: (rand() - 0.5) * 1.4,
      phase: rand() * Math.PI * 2,
      minY: getGroundY(x, z) + 0.15,
      maxY: 8.8 + rand() * 2.0
    });
  }

  return leaves;
}

function buildWarmDustMotes(group, pathSpanX) {
  const rand = createSeededRandom(5511);
  const count = 110;
  const positions = new Float32Array(count * 3);
  const spanX = 28;

  for (let i = 0; i < count; i++) {
    positions[i * 3] = (rand() - 0.5) * spanX;
    positions[i * 3 + 1] = 0.4 + rand() * 5.2;
    positions[i * 3 + 2] = -4.2 + rand() * 6.8;
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dust = new THREE.Points(
    geo,
    new THREE.PointsMaterial({
      color: 0xfff0c8,
      size: 0.085,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
      blending: THREE.AdditiveBlending
    })
  );
  group.add(dust);
  return dust;
}

export function buildNightmareMeadowBiome(group, opts = {}) {
  const pathLength = opts.pathLength || opts.cols || 8;
  const pathSpanX = Math.max(76, pathLength * STEP_SPACING);

  buildHillsideTerrain(group);
  const grassUniforms = buildLushGrassSea(group, pathSpanX);
  const swayFlora = buildForestTrees(group, pathSpanX);
  buildBrokenRidgeDebris(group);
  const crtTv = buildRetroCrtTv(group);
  const godRays = buildVolumetricGodRays(group);
  const fallingLeaves = buildFallingLeaves(group, pathSpanX);
  const dust = buildWarmDustMotes(group, pathSpanX);

  return {
    grassUniforms,
    swayFlora,
    crtTv,
    godRays,
    fallingLeaves,
    dust
  };
}
