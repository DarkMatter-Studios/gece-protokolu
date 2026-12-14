import * as THREE from 'three';

function makeMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: opts.roughness ?? 0.82,
    metalness: opts.metalness ?? 0.06,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1
  });
}

function makeAxisBadge(text, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 160;
  canvas.height = 72;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = 'rgba(252, 248, 240, 0.94)';
  ctx.beginPath();
  ctx.roundRect(8, 10, 144, 52, 16);
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = accentHex;
  ctx.stroke();
  ctx.fillStyle = '#2a3430';
  ctx.font = 'bold 30px "Kode Mono", Consolas, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 80, 37);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.48), mat);
  mesh.rotation.x = -Math.PI / 2;
  return mesh;
}

function createBackTree(seed, trunkMat, foliageMats) {
  const g = new THREE.Group();
  const h = 1.05 + (seed % 3) * 0.24;

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.16, h * 0.55, 6), trunkMat);
  trunk.position.y = h * 0.27;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const canopy = new THREE.Group();
  canopy.position.y = h * 0.52;
  const matA = foliageMats[seed % foliageMats.length];
  const matB = foliageMats[(seed + 1) % foliageMats.length];

  if (seed % 2 === 0) {
    // Stylized rounded meadow tree
    const c1 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.46, 0), matA);
    c1.position.y = 0.34;
    c1.castShadow = true;
    canopy.add(c1);
    const c2 = new THREE.Mesh(new THREE.DodecahedronGeometry(0.32, 0), matB);
    c2.position.set(0.24, 0.18, 0.12);
    c2.castShadow = true;
    canopy.add(c2);
  } else {
    // Layered low-poly pine
    const l1 = new THREE.Mesh(new THREE.ConeGeometry(0.48, 0.72, 6), matA);
    l1.position.y = 0.28;
    l1.castShadow = true;
    canopy.add(l1);
    const l2 = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.6, 6), matB);
    l2.position.y = 0.66;
    l2.castShadow = true;
    canopy.add(l2);
  }

  g.add(canopy);
  return { group: g, swayTarget: canopy };
}

function createLowBoulder(seed, rockMat, mossMat) {
  const g = new THREE.Group();
  const r = 0.28 + (seed % 3) * 0.05;
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), rockMat);
  rock.scale.set(1.25, 0.62, 1.05);
  rock.position.y = r * 0.42;
  rock.rotation.set(0.15 * (seed % 4), seed * 0.7, 0.1);
  rock.castShadow = true;
  rock.receiveShadow = true;
  g.add(rock);

  // Small moss cap (stays <= 0.38 total height)
  const moss = new THREE.Mesh(new THREE.DodecahedronGeometry(r * 0.52, 0), mossMat);
  moss.scale.set(1.2, 0.4, 1.0);
  moss.position.set(0.06, r * 0.66, -0.04);
  g.add(moss);

  if (seed % 2 === 0) {
    const pebble = new THREE.Mesh(new THREE.DodecahedronGeometry(0.13, 0), rockMat);
    pebble.scale.set(1.1, 0.65, 1);
    pebble.position.set(-0.34, 0.08, 0.22);
    pebble.castShadow = true;
    g.add(pebble);
  }
  return g;
}

function createLowBush(seed, bushMat, flowerMats) {
  const g = new THREE.Group();
  const puffs = [
    [0, 0.19, 0, 0.28],
    [0.24, 0.14, 0.1, 0.2],
    [-0.22, 0.15, -0.08, 0.21]
  ];
  for (const [x, y, z, r] of puffs) {
    const m = new THREE.Mesh(new THREE.DodecahedronGeometry(r, 0), bushMat);
    m.scale.set(1.05, 0.78, 1.05);
    m.position.set(x, y, z);
    m.castShadow = true;
    m.receiveShadow = true;
    g.add(m);
  }

  // Tiny wildflowers dotted on the bush (<= 0.40 total height)
  const fMat = flowerMats[seed % flowerMats.length];
  for (let i = 0; i < 3; i++) {
    const fl = new THREE.Mesh(new THREE.OctahedronGeometry(0.06, 0), fMat);
    const a = seed + i * 2.1;
    fl.position.set(Math.cos(a) * 0.18, 0.34 - (i % 2) * 0.05, Math.sin(a) * 0.16);
    g.add(fl);
  }
  return g;
}

function createFallenLog(seed, woodMat, mossMat) {
  const g = new THREE.Group();
  const log = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.86, 7), woodMat);
  log.rotation.z = Math.PI / 2;
  log.rotation.y = ((seed % 5) - 2) * 0.28;
  log.position.y = 0.14;
  log.castShadow = true;
  log.receiveShadow = true;
  g.add(log);

  const tuft = new THREE.Mesh(new THREE.DodecahedronGeometry(0.11, 0), mossMat);
  tuft.scale.set(1.2, 0.55, 1);
  tuft.position.set(0.12, 0.26, 0.04);
  g.add(tuft);
  return g;
}

function createGrassTuft(leafMat, flowerMat = null) {
  const g = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const blade = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 4), leafMat);
    const a = (i / 3) * Math.PI * 2;
    blade.position.set(Math.cos(a) * 0.05, 0.1, Math.sin(a) * 0.05);
    blade.rotation.z = Math.cos(a) * 0.26;
    blade.rotation.x = Math.sin(a) * 0.26;
    g.add(blade);
  }
  if (flowerMat) {
    const fl = new THREE.Mesh(new THREE.OctahedronGeometry(0.05, 0), flowerMat);
    fl.position.set(0, 0.23, 0);
    g.add(fl);
  }
  return g;
}

export function buildMeadowBiome(group, { map, rows, cols, tileSize, gridToWorld, levelIndex }) {
  const swayFlora = [];
  const totalW = cols * tileSize;
  const totalD = rows * tileSize;

  // Sculpted chamfered floating island base:
  // Vibrant meadow turf lip over layered warm terracotta soil & deep stone strata
  const turfBaseMat = makeMat(0x6fb15a, { roughness: 0.88 });
  const soilTopMat = makeMat(0xb67b4d, { roughness: 0.92 });
  const soilDeepMat = makeMat(0x7c553b, { roughness: 0.94 });

  const turfLip = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.68, 0.22, totalD + 0.68), turfBaseMat);
  turfLip.position.y = -0.14;
  turfLip.receiveShadow = true;
  turfLip.castShadow = true;
  group.add(turfLip);

  const soilMid = new THREE.Mesh(new THREE.BoxGeometry(totalW + 0.42, 0.42, totalD + 0.42), soilTopMat);
  soilMid.position.y = -0.44;
  soilMid.receiveShadow = true;
  soilMid.castShadow = true;
  group.add(soilMid);

  const soilBottom = new THREE.Mesh(new THREE.BoxGeometry(totalW - 0.1, 0.34, totalD - 0.1), soilDeepMat);
  soilBottom.position.y = -0.78;
  soilBottom.castShadow = true;
  group.add(soilBottom);

  // Unobstructed ground-level coordinate rim markers
  const xBadge = makeAxisBadge('X →', '#2c82a8');
  xBadge.position.set(totalW / 2 - 0.55, 0.03, totalD / 2 + 0.52);
  group.add(xBadge);

  const yBadge = makeAxisBadge('Y ↓', '#c97b2b');
  yBadge.position.set(-totalW / 2 - 0.6, 0.03, totalD / 2 - 0.35);
  group.add(yBadge);

  // Natural meadow materials
  const grassA = makeMat(0x74b85b, { roughness: 0.9 });
  const grassB = makeMat(0x68ab52, { roughness: 0.9 });
  const dirtA = makeMat(0xd9be93, { roughness: 0.92 });
  const dirtB = makeMat(0xcfb184, { roughness: 0.92 });
  const stoneMat = makeMat(0xa5a99e, { roughness: 0.85 });
  const rockMat = makeMat(0x8c9288, { roughness: 0.86 });
  const mossMat = makeMat(0x5fa14c, { roughness: 0.82 });
  const woodMat = makeMat(0x8e623f, { roughness: 0.88 });
  const foliageMats = [
    makeMat(0x4f9446, { roughness: 0.82 }),
    makeMat(0x62ab52, { roughness: 0.82 }),
    makeMat(0x7abf5c, { roughness: 0.82 })
  ];
  const flowerMats = [
    makeMat(0xf7d154, { roughness: 0.6 }),
    makeMat(0xf48c72, { roughness: 0.6 }),
    makeMat(0xfff9eb, { roughness: 0.6 })
  ];

  const grassTileGeo = new THREE.BoxGeometry(tileSize * 0.99, 0.14, tileSize * 0.99);
  const dirtTileGeo = new THREE.BoxGeometry(tileSize * 0.92, 0.1, tileSize * 0.92);

  for (let gy = 0; gy < rows; gy++) {
    for (let gx = 0; gx < cols; gx++) {
      const ch = map[gy][gx];
      const pos = gridToWorld(gx, gy);
      const seed = gx * 37 + gy * 19 + levelIndex * 13;

      if (ch === '#') {
        // Open-air meadow grass boundary tile (never a tall gray cube!)
        const gTile = new THREE.Mesh(grassTileGeo, (gx + gy) % 2 === 0 ? grassA : grassB);
        gTile.position.set(pos.x, -0.04, pos.z);
        gTile.receiveShadow = true;
        group.add(gTile);

        const isBackRim = gy === 0;
        if (isBackRim) {
          // STRICT FRONT-SIGHTLINE RULE: Taller trees/ruins ONLY on the north/back outer rim
          if (seed % 3 !== 0) {
            const { group: tree, swayTarget } = createBackTree(seed, woodMat, foliageMats);
            tree.position.set(pos.x + ((seed % 3) - 1) * 0.12, 0.02, pos.z - 0.08);
            group.add(tree);
            swayFlora.push({ mesh: swayTarget, phase: seed, amp: 0.045 });
          } else {
            const boulder = createLowBoulder(seed, rockMat, mossMat);
            boulder.scale.setScalar(1.18);
            boulder.position.set(pos.x, 0.02, pos.z);
            group.add(boulder);
          }
        } else {
          // Interior & Front/South boundary tiles: strictly low-profile (height <= 0.44 units)
          const variant = seed % 4;
          if (variant === 0) {
            const rock = createLowBoulder(seed, rockMat, mossMat);
            rock.position.set(pos.x, 0.02, pos.z);
            group.add(rock);
          } else if (variant === 1) {
            const bush = createLowBush(seed, foliageMats[seed % foliageMats.length], flowerMats);
            bush.position.set(pos.x, 0.02, pos.z);
            group.add(bush);
            swayFlora.push({ mesh: bush, phase: seed, amp: 0.035 });
          } else if (variant === 2) {
            const log = createFallenLog(seed, woodMat, mossMat);
            log.position.set(pos.x, 0.02, pos.z);
            group.add(log);
          } else {
            // Low mossy boulder + wildflowers cluster
            const rock = createLowBoulder(seed, rockMat, mossMat);
            rock.scale.setScalar(0.85);
            rock.position.set(pos.x - 0.16, 0.02, pos.z + 0.08);
            group.add(rock);
            const tuft = createGrassTuft(foliageMats[2], flowerMats[seed % flowerMats.length]);
            tuft.position.set(pos.x + 0.24, 0.02, pos.z - 0.14);
            group.add(tuft);
            swayFlora.push({ mesh: tuft, phase: seed + 2, amp: 0.07 });
          }
        }
        continue;
      }

      // Walkable packed-earth / sandy dirt trail inset softly into grass
      const grassBase = new THREE.Mesh(grassTileGeo, (gx + gy) % 2 === 0 ? grassA : grassB);
      grassBase.position.set(pos.x, -0.07, pos.z);
      grassBase.receiveShadow = true;
      group.add(grassBase);

      const dirt = new THREE.Mesh(dirtTileGeo, (gx + gy) % 2 === 0 ? dirtA : dirtB);
      dirt.position.set(pos.x, -0.03, pos.z);
      dirt.receiveShadow = true;
      group.add(dirt);

      // Subtle recessed stepping stone on alternating path tiles
      if ((gx + gy) % 2 === 0) {
        const stone = new THREE.Mesh(
          new THREE.CylinderGeometry(0.28 + (seed % 3) * 0.04, 0.32 + (seed % 3) * 0.04, 0.04, 7),
          stoneMat
        );
        stone.position.set(pos.x + ((seed % 3) - 1) * 0.1, 0.015, pos.z + ((seed % 2) - 0.5) * 0.12);
        stone.rotation.y = seed * 0.5;
        stone.receiveShadow = true;
        group.add(stone);
      }

      // Tiny wildflower/grass edge tuft on occasional walkable corners
      if (ch === '.' && seed % 5 === 0) {
        const tuft = createGrassTuft(foliageMats[1], seed % 10 === 0 ? flowerMats[seed % flowerMats.length] : null);
        tuft.scale.setScalar(0.75);
        tuft.position.set(pos.x + 0.52, 0.02, pos.z - 0.5);
        group.add(tuft);
        swayFlora.push({ mesh: tuft, phase: seed, amp: 0.08 });
      }
    }
  }

  // Sunlit pollen motes floating gently over the clearing
  const count = 46;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * (totalW + 2.4);
    positions[i * 3 + 1] = 0.45 + Math.random() * 2.8;
    positions[i * 3 + 2] = (Math.random() - 0.5) * (totalD + 2.4);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const dust = new THREE.Points(
    dustGeo,
    new THREE.PointsMaterial({
      color: 0xfff8d6,
      size: 0.085,
      transparent: true,
      opacity: 0.72
    })
  );
  group.add(dust);

  return { swayFlora, dust };
}
