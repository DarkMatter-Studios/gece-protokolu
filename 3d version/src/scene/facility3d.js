import * as THREE from 'three';
import { levels } from '../core/engine.js';
import { buildMeadowBiome } from './biomes/meadowBiome.js';

export const TILE_SIZE = 1.35;

function makeMat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: opts.roughness ?? 0.72,
    metalness: opts.metalness ?? 0.16,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1
  });
}

export class Facility3D {
  constructor() {
    this.group = new THREE.Group();
    this.swayFlora = [];
    this.partPickup = null;
    this.partCollectAnim = null;
    this.relays = [];
    this.doors = [];
    this.presses = [];
    this.antenna = null;
    this.crate = null;
    this.cratePos = new THREE.Vector3();
    this.crateTarget = new THREE.Vector3();
    this.dust = null;
    this.cols = 9;
    this.rows = 6;
    this.bounds = { minX: -5, maxX: 5, minZ: -4, maxZ: 4 };
  }

  gridToWorld(gx, gy) {
    return new THREE.Vector3(
      (gx - (this.cols - 1) / 2) * TILE_SIZE,
      0,
      (gy - (this.rows - 1) / 2) * TILE_SIZE
    );
  }

  clear() {
    while (this.group.children.length) {
      this.group.remove(this.group.children[0]);
    }
    this.swayFlora = [];
    this.partPickup = null;
    this.partCollectAnim = null;
    this.relays = [];
    this.doors = [];
    this.presses = [];
    this.antenna = null;
    this.crate = null;
    this.dust = null;
  }

  build(levelIndex, worldState) {
    this.clear();
    const level = levels[levelIndex];
    const map = level.map;
    this.rows = map.length;
    this.cols = map[0].length;

    const totalW = this.cols * TILE_SIZE;
    const totalD = this.rows * TILE_SIZE;
    this.bounds = {
      minX: -totalW / 2,
      maxX: totalW / 2,
      minZ: -totalD / 2,
      maxZ: totalD / 2
    };

    // Modular biome builder (meadowBiome for Chapter 1 + default fallback until Ch 2-5 biomes arrive)
    const biome = buildMeadowBiome(this.group, {
      map,
      rows: this.rows,
      cols: this.cols,
      tileSize: TILE_SIZE,
      gridToWorld: (gx, gy) => this.gridToWorld(gx, gy),
      levelIndex
    });
    this.swayFlora = biome.swayFlora;
    this.dust = biome.dust;

    // Interactive mission objects
    for (let gy = 0; gy < this.rows; gy++) {
      for (let gx = 0; gx < this.cols; gx++) {
        const ch = map[gy][gx];
        if (ch === '#' || ch === '.' || ch === 'S' || ch === 'B') continue;
        const pos = this.gridToWorld(gx, gy);

        if (ch === 'P') {
          this._buildPartPickup(pos, level.color);
        } else if (ch === 'E') {
          this._buildRelay(pos);
        } else if (ch === 'D') {
          this._buildDoor(pos);
        } else if (ch === 'T') {
          this._buildPress(pos);
        } else if (ch === 'X') {
          this._buildAntenna(pos);
        }
      }
    }

    if (worldState.box) {
      this._buildCrate(worldState.box[0], worldState.box[1]);
    }

    this.syncState(worldState, true);
  }

  _buildPartPickup(pos, accentColor) {
    const g = new THREE.Group();
    g.position.set(pos.x, 0.03, pos.z);

    // Soft sunlit beacon ring on the dirt trail
    const ringMat = makeMat(0xfbbf24, {
      emissive: 0xf59e0b,
      emissiveIntensity: 0.75,
      transparent: true,
      opacity: 0.85
    });
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 8, 22), ringMat);
    ring.rotation.x = Math.PI / 2;
    ring.position.y = 0.04;
    g.add(ring);

    const innerGlow = new THREE.Mesh(
      new THREE.CircleGeometry(0.38, 16),
      makeMat(0xfef3c7, { emissive: 0xfde68a, emissiveIntensity: 0.45, transparent: true, opacity: 0.35 })
    );
    innerGlow.rotation.x = -Math.PI / 2;
    innerGlow.position.y = 0.025;
    g.add(innerGlow);

    // Unmistakable gleaming mechanical arm/module hovering above the beacon
    const item = new THREE.Group();
    item.position.y = 0.56;
    const joint = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.18, 8),
      makeMat(0xe6a83a, { roughness: 0.38, metalness: 0.35 })
    );
    joint.rotation.z = Math.PI / 2;
    joint.castShadow = true;
    item.add(joint);

    const forearm = new THREE.Mesh(
      new THREE.BoxGeometry(0.46, 0.15, 0.16),
      makeMat(0xf4b63d, { roughness: 0.4, metalness: 0.28 })
    );
    forearm.position.x = 0.14;
    forearm.castShadow = true;
    item.add(forearm);

    const accentBand = new THREE.Mesh(
      new THREE.BoxGeometry(0.12, 0.18, 0.19),
      makeMat(accentColor, { emissive: accentColor, emissiveIntensity: 0.45 })
    );
    accentBand.position.x = 0.08;
    item.add(accentBand);

    const clawMat = makeMat(0x475569, { roughness: 0.42, metalness: 0.55 });
    const clawTop = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.12), clawMat);
    clawTop.position.set(0.4, 0.06, 0);
    const clawBot = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.12), clawMat);
    clawBot.position.set(0.4, -0.06, 0);
    item.add(clawTop, clawBot);

    g.add(item);
    this.group.add(g);
    this.partPickup = { group: g, item, ring, basePos: pos.clone() };
  }

  getGoalPosition() {
    if (this.partPickup && this.partPickup.group.visible) {
      return this.partPickup.basePos;
    }
    if (this.antenna) {
      return this.antenna.group.position;
    }
    return null;
  }

  triggerPartCollect(targetPos) {
    if (!this.partPickup || !this.partPickup.group.visible) return;
    this.partCollectAnim = {
      from: this.partPickup.group.position.clone(),
      to: targetPos.clone(),
      elapsed: 0,
      duration: 0.48
    };
  }

  _buildRelay(pos) {
    const g = new THREE.Group();
    g.position.set(pos.x, 0.02, pos.z);

    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.5, 0.08, 8), makeMat(0x526068));
    pad.position.y = 0.04;
    g.add(pad);

    const coilMat = makeMat(0xf59e0b, { emissive: 0xf59e0b, emissiveIntensity: 0.45 });
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.22, 0.36, 6), coilMat);
    coil.position.set(0.28, 0.22, -0.28);
    coil.castShadow = true;
    g.add(coil);

    const orb = new THREE.Mesh(new THREE.IcosahedronGeometry(0.14, 0), coilMat);
    orb.position.set(0.28, 0.48, -0.28);
    g.add(orb);

    // Rising energy sparks when relay is powered
    const sparkGeo = new THREE.BufferGeometry();
    const sparkPos = new Float32Array(12 * 3);
    sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3));
    const sparkPts = new THREE.Points(
      sparkGeo,
      new THREE.PointsMaterial({ color: 0x67e8f9, size: 0.09, transparent: true, opacity: 0 })
    );
    sparkPts.position.set(0.28, 0.48, -0.28);
    g.add(sparkPts);

    this.group.add(g);
    this.relays.push({ group: g, mat: coilMat, orb, sparks: sparkPts, powered: false });
  }

  _buildDoor(pos) {
    const g = new THREE.Group();
    g.position.set(pos.x, 0.02, pos.z);

    const frameMat = makeMat(0x4a5759, { metalness: 0.32 });
    const leftPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.2), frameMat);
    leftPost.position.set(0, 0.48, -0.52);
    leftPost.castShadow = true;
    g.add(leftPost);
    const rightPost = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.2), frameMat);
    rightPost.position.set(0, 0.48, 0.52);
    rightPost.castShadow = true;
    g.add(rightPost);

    const slabMat = makeMat(0xd67452, { roughness: 0.58, metalness: 0.2 });
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.84, 0.9), slabMat);
    slab.position.y = 0.44;
    slab.castShadow = true;
    g.add(slab);

    this.group.add(g);
    this.doors.push({ group: g, slab, openAmt: 0, targetOpen: 0 });
  }

  _buildPress(pos) {
    const g = new THREE.Group();
    g.position.set(pos.x, 0.02, pos.z);

    const warnMat = makeMat(0xf97316, { emissive: 0xf97316, emissiveIntensity: 0.35, transparent: true, opacity: 0.75 });
    const pad = new THREE.Mesh(new THREE.BoxGeometry(TILE_SIZE * 0.82, 0.04, TILE_SIZE * 0.82), warnMat);
    pad.position.y = 0.02;
    g.add(pad);

    const piston = new THREE.Group();
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.34, 0.9), makeMat(0xdc5848, { roughness: 0.58 }));
    head.castShadow = true;
    piston.add(head);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 1.0, 8), makeMat(0x94a3b8, { metalness: 0.48 }));
    rod.position.y = 0.62;
    piston.add(rod);
    piston.position.y = 1.05;
    g.add(piston);

    this.group.add(g);
    this.presses.push({ group: g, piston, warnMat, targetY: 1.05, active: false });
  }

  _buildAntenna(pos) {
    const g = new THREE.Group();
    g.position.set(pos.x, 0.02, pos.z);

    const padMat = makeMat(0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 0.45 });
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.52, 0.56, 0.09, 8), padMat);
    pad.position.y = 0.04;
    g.add(pad);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 0.9, 6), makeMat(0x64748b, { metalness: 0.4 }));
    mast.position.set(0.32, 0.48, -0.32);
    mast.castShadow = true;
    g.add(mast);

    const dishGroup = new THREE.Group();
    dishGroup.position.set(0.32, 0.96, -0.32);
    const dish = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.22, 8, 1, true), makeMat(0xf8fafc, { roughness: 0.4 }));
    dish.rotation.x = Math.PI * 0.72;
    dishGroup.add(dish);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 6, 6), padMat);
    tip.position.y = 0.14;
    dishGroup.add(tip);
    g.add(dishGroup);

    const ring = new THREE.Mesh(
      new THREE.TorusGeometry(0.45, 0.035, 6, 18),
      makeMat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 0.9, transparent: true, opacity: 0 })
    );
    ring.rotation.x = Math.PI / 2;
    ring.position.set(0.32, 1.0, -0.32);
    g.add(ring);

    this.group.add(g);
    this.antenna = { group: g, dishGroup, ring, active: false };
  }

  _buildCrate(gx, gy) {
    const pos = this.gridToWorld(gx, gy);
    const g = new THREE.Group();
    g.position.set(pos.x, 0.42, pos.z);

    const wood = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.8, 0.84), makeMat(0xc48245, { roughness: 0.84 }));
    wood.castShadow = true;
    wood.receiveShadow = true;
    g.add(wood);

    const bandMat = makeMat(0x475569, { metalness: 0.32 });
    const band1 = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.14, 0.88), bandMat);
    band1.position.y = 0.24;
    g.add(band1);
    const band2 = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.14, 0.88), bandMat);
    band2.position.y = -0.24;
    g.add(band2);

    this.group.add(g);
    this.crate = g;
    this.cratePos.copy(g.position);
    this.crateTarget.copy(g.position);
  }

  syncState(worldState, instant = false) {
    if (this.partPickup) {
      if (instant) {
        this.partCollectAnim = null;
        this.partPickup.group.position.set(this.partPickup.basePos.x, 0.03, this.partPickup.basePos.z);
        this.partPickup.item.scale.setScalar(1);
        this.partPickup.group.visible = !worldState.done;
      } else if (worldState.done && this.partPickup.group.visible && !this.partCollectAnim) {
        const rPos = this.gridToWorld(worldState.x, worldState.y);
        this.triggerPartCollect(rPos);
      } else if (!worldState.done) {
        this.partCollectAnim = null;
        this.partPickup.group.visible = true;
      }
    }
    for (const r of this.relays) {
      r.powered = Boolean(worldState.power);
      if (worldState.power) {
        r.mat.color.setHex(0x22d3ee);
        r.mat.emissive.setHex(0x22d3ee);
        r.mat.emissiveIntensity = 1.1;
      } else {
        r.mat.color.setHex(0xf59e0b);
        r.mat.emissive.setHex(0xf59e0b);
        r.mat.emissiveIntensity = 0.35;
      }
    }
    for (const d of this.doors) {
      d.targetOpen = worldState.open ? 1 : 0;
      if (instant) {
        d.openAmt = d.targetOpen;
        d.slab.position.y = 0.44 - d.openAmt * 0.82;
      }
    }
    const pressActive = worldState.t % 2 === 0;
    for (const p of this.presses) {
      p.active = pressActive;
      p.targetY = pressActive ? 0.24 : 1.12;
      p.warnMat.color.setHex(pressActive ? 0xef4444 : 0x22c55e);
      p.warnMat.emissive.setHex(pressActive ? 0xef4444 : 0x22c55e);
      p.warnMat.emissiveIntensity = pressActive ? 0.9 : 0.25;
      if (instant) p.piston.position.y = p.targetY;
    }
    if (this.crate && worldState.box) {
      const target = this.gridToWorld(worldState.box[0], worldState.box[1]);
      this.crateTarget.set(target.x, 0.42, target.z);
      if (instant) {
        this.cratePos.copy(this.crateTarget);
        this.crate.position.copy(this.crateTarget);
      }
    }
    if (this.antenna) {
      this.antenna.active = Boolean(worldState.done);
    }
  }

  update(t, rawDt) {
    const dt = Math.min(0.05, Math.max(0.001, rawDt));
    for (const f of this.swayFlora) {
      f.mesh.rotation.z = Math.sin(t * 1.65 + f.phase) * (f.amp || 0.05);
    }
    if (this.partPickup && this.partPickup.group.visible) {
      if (this.partCollectAnim) {
        const a = this.partCollectAnim;
        a.elapsed += dt;
        const q = Math.min(1, a.elapsed / a.duration);
        const ease = q < 0.5 ? 2 * q * q : 1 - Math.pow(-2 * q + 2, 2) / 2;
        this.partPickup.group.position.x = THREE.MathUtils.lerp(a.from.x, a.to.x, ease);
        this.partPickup.group.position.z = THREE.MathUtils.lerp(a.from.z, a.to.z, ease);
        this.partPickup.item.position.y = 0.56 + Math.sin(q * Math.PI) * 0.95;
        this.partPickup.item.rotation.y += dt * 10;
        this.partPickup.item.scale.setScalar(Math.max(0.05, 1 - q * 0.72));
        this.partPickup.ring.scale.setScalar(Math.max(0.01, 1 - q));
        if (q >= 1) {
          this.partPickup.group.visible = false;
          this.partCollectAnim = null;
        }
      } else {
        this.partPickup.item.position.y = 0.56 + Math.sin(t * 3.1) * 0.1;
        this.partPickup.item.rotation.y = t * 1.45;
        const pulse = 1 + Math.sin(t * 3.5) * 0.09;
        this.partPickup.ring.scale.set(pulse, pulse, 1);
      }
    }
    for (const r of this.relays) {
      r.orb.position.y = 0.48 + Math.sin(t * 4) * 0.04;
      if (r.sparks) {
        r.sparks.material.opacity = r.powered ? 0.85 : 0;
        if (r.powered) {
          const arr = r.sparks.geometry.attributes.position.array;
          for (let i = 0; i < 12; i++) {
            const p = ((t * 1.6 + i * 0.21) % 1);
            const ang = i * 1.9 + t * 2.5;
            arr[i * 3] = Math.cos(ang) * (0.12 + p * 0.22);
            arr[i * 3 + 1] = p * 0.65;
            arr[i * 3 + 2] = Math.sin(ang) * (0.12 + p * 0.22);
          }
          r.sparks.geometry.attributes.position.needsUpdate = true;
        }
      }
    }
    for (const d of this.doors) {
      d.openAmt += (d.targetOpen - d.openAmt) * (1 - Math.exp(-dt * 8));
      d.slab.position.y = 0.44 - d.openAmt * 0.82;
      d.slab.visible = d.openAmt < 0.96;
    }
    for (const p of this.presses) {
      // Stomp down fast, lift up smoothly, with subtle warning telegraph pulse
      const speed = p.targetY < p.piston.position.y ? 16 : 7;
      p.piston.position.y += (p.targetY - p.piston.position.y) * (1 - Math.exp(-dt * speed));
      if (!p.active) {
        p.piston.position.x = Math.sin(t * 22) * 0.008;
      } else {
        p.piston.position.x = 0;
      }
      p.warnMat.emissiveIntensity = (p.active ? 0.85 : 0.25) + Math.sin(t * 7) * 0.14;
    }
    if (this.crate) {
      const dist = this.cratePos.distanceTo(this.crateTarget);
      if (dist > 0.002) {
        this.cratePos.lerp(this.crateTarget, 1 - Math.exp(-dt * 11));
        this.crate.position.copy(this.cratePos);
        this.crate.rotation.z = Math.sin(t * 18) * Math.min(0.08, dist * 0.2);
      } else {
        this.crate.rotation.z *= Math.exp(-dt * 12);
      }
    }
    if (this.antenna) {
      this.antenna.dishGroup.rotation.y += dt * (this.antenna.active ? 2.6 : 0.45);
      if (this.antenna.active) {
        const phase = (t * 0.9) % 1;
        this.antenna.ring.scale.setScalar(0.5 + phase * 1.9);
        this.antenna.ring.material.opacity = (1 - phase) * 0.85;
      } else {
        this.antenna.ring.material.opacity = 0;
      }
    }
    if (this.dust) {
      this.dust.rotation.y = t * 0.025;
      this.dust.position.y = Math.sin(t * 0.55) * 0.12;
    }
  }
}
