import * as THREE from 'three';

function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    flatShading: true,
    roughness: opts.roughness ?? 0.62,
    metalness: opts.metalness ?? 0.22,
    emissive: opts.emissive ?? 0x000000,
    emissiveIntensity: opts.emissiveIntensity ?? 0,
    transparent: opts.transparent ?? false,
    opacity: opts.opacity ?? 1
  });
}

function easeInOutCubic(x) {
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function easeOutBack(x) {
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
}

function shortestAngleDelta(fromRad, toRad) {
  let d = (toRad - fromRad) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export class Robox3D {
  constructor() {
    this.root = new THREE.Group();
    this.pelvis = new THREE.Group();
    this.torso = new THREE.Group();
    this.neck = new THREE.Group();
    this.head = new THREE.Group();
    this.leftShoulder = new THREE.Group();
    this.rightShoulder = new THREE.Group();
    this.leftHip = new THREE.Group();
    this.rightHip = new THREE.Group();
    this.antennaMount = new THREE.Group();

    this.eyes = [];
    this.eyelids = [];
    this.chestLedMat = mat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 0.95 });
    this.scanCone = null;
    this.sparkBurst = null;
    this.sparkTimer = 0;

    this.limbs = { leftArm: false, rightArm: true, leftLeg: false, rightLeg: false, head: false, antenna: false };
    this.moveAnim = null;
    this.bonkTimer = 0;
    this.scanTimer = 0;
    this.blinkTimer = 2.4;
    this.headYaw = 0;
    this.headYawVel = 0;
    this.lookTarget = null;

    this._buildRig();
  }

  _buildRig() {
    const mustard = mat(0xebae38, { roughness: 0.56, metalness: 0.14 });
    const ochre = mat(0xcf7e2f, { roughness: 0.68, metalness: 0.16 });
    const weatheredCream = mat(0xe3d4b4, { roughness: 0.64, metalness: 0.12 });
    const slate = mat(0x4b5864, { metalness: 0.42, roughness: 0.48 });
    const darkMetal = mat(0x232d36, { metalness: 0.48, roughness: 0.42 });
    const lensGlass = mat(0x16202a, { metalness: 0.65, roughness: 0.18 });
    const irisGlow = mat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 1.15 });

    this.root.add(this.pelvis);
    this.pelvis.add(this.torso);

    // Compact weathered WALL-E-inspired boxy chassis with beveled trim
    const chassis = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.52, 0.56), mustard);
    chassis.castShadow = true;
    chassis.receiveShadow = true;
    this.torso.add(chassis);

    // Upper rim & lower weathered bumper plate
    const topRim = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, 0.6), weatheredCream);
    topRim.position.y = 0.24;
    topRim.castShadow = true;
    this.torso.add(topRim);

    const lowerPlate = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.15, 0.48), ochre);
    lowerPlate.position.y = -0.14;
    this.torso.add(lowerPlate);

    // Modular mounting socket rings on both sides
    for (const side of [-1, 1]) {
      const socket = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.08, 8), darkMetal);
      socket.rotation.x = Math.PI / 2;
      socket.position.set(0.06, 0.04, side * 0.29);
      this.torso.add(socket);
    }

    // Front chest battery/status gauge (facing +X forward in local space)
    const chestPanel = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.22, 0.34), darkMetal);
    chestPanel.position.set(0.3, 0.06, 0);
    this.torso.add(chestPanel);

    const chestLed = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.06, 0.2), this.chestLedMat);
    chestLed.position.set(0.31, 0.1, 0);
    this.torso.add(chestLed);

    const barMat = mat(0xfbbf24, { emissive: 0xf59e0b, emissiveIntensity: 0.45 });
    for (let i = 0; i < 3; i++) {
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.04, 0.05), barMat);
      bar.position.set(0.31, 0.01, -0.08 + i * 0.08);
      this.torso.add(bar);
    }

    // Slender articulated WALL-E neck
    this.neck.position.set(0.04, 0.28, 0);
    this.torso.add(this.neck);
    const neckBase = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.12, 0.08, 7), ochre);
    neckBase.position.y = 0.04;
    this.neck.add(neckBase);

    const neckStem = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.22, 0.09), slate);
    neckStem.position.set(-0.02, 0.16, 0);
    neckStem.rotation.z = -0.18;
    neckStem.castShadow = true;
    this.neck.add(neckStem);

    // Expressive dual-lens tilted binocular head
    this.head.position.set(0.02, 0.3, 0);
    this.neck.add(this.head);

    const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.09, 0.14), slate);
    bridge.position.set(0.04, 0.04, 0);
    this.head.add(bridge);

    for (const side of [-1, 1]) {
      const pod = new THREE.Group();
      pod.position.set(0.08, 0.06, side * 0.155);
      pod.rotation.x = side * 0.16;

      const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.125, 0.26, 10), weatheredCream);
      barrel.rotation.z = Math.PI / 2;
      barrel.castShadow = true;
      pod.add(barrel);

      const brow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.22), mustard);
      brow.position.y = 0.1;
      pod.add(brow);

      const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.04, 12), lensGlass);
      glass.rotation.z = Math.PI / 2;
      glass.position.x = 0.125;
      pod.add(glass);

      const iris = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.045, 10), irisGlow);
      iris.rotation.z = Math.PI / 2;
      iris.position.x = 0.132;
      pod.add(iris);
      this.eyes.push(iris);

      const glint = new THREE.Mesh(
        new THREE.SphereGeometry(0.018, 6, 6),
        mat(0xffffff, { emissive: 0xffffff, emissiveIntensity: 0.9 })
      );
      glint.position.set(0.155, 0.03, side * -0.02);
      pod.add(glint);

      const lid = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.18, 0.19), slate);
      lid.position.set(0.138, 0.09, 0);
      lid.scale.y = 0.01;
      pod.add(lid);
      this.eyelids.push(lid);

      this.head.add(pod);
    }

    // Antenna mount on head
    this.antennaMount.position.set(-0.04, 0.19, 0);
    this.head.add(this.antennaMount);
    const antRod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.025, 0.24, 5), slate);
    antRod.position.y = 0.12;
    this.antennaMount.add(antRod);
    const antTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 6, 6),
      mat(0xfacc15, { emissive: 0xfacc15, emissiveIntensity: 0.9 })
    );
    antTip.position.y = 0.25;
    this.antennaMount.add(antTip);

    // Modular arms (right z = +0.36, left z = -0.36)
    this.rightShoulder.position.set(0.06, 0.04, 0.36);
    this.leftShoulder.position.set(0.06, 0.04, -0.36);
    this.torso.add(this.rightShoulder);
    this.torso.add(this.leftShoulder);
    this._buildArm(this.rightShoulder, slate, darkMetal, ochre, weatheredCream);
    this._buildArm(this.leftShoulder, slate, darkMetal, ochre, weatheredCream);

    // Grounded mechanical legs / treads (z = ±0.22)
    this.leftHip.position.set(0, -0.26, -0.22);
    this.rightHip.position.set(0, -0.26, 0.22);
    this.pelvis.add(this.leftHip);
    this.pelvis.add(this.rightHip);
    this._buildLeg(this.leftHip, darkMetal, slate, ochre);
    this._buildLeg(this.rightHip, darkMetal, slate, ochre);

    // Soft cyan radar scan cone
    const coneMat = mat(0x38bdf8, { emissive: 0x38bdf8, emissiveIntensity: 0.75, transparent: true, opacity: 0.28 });
    this.scanCone = new THREE.Mesh(new THREE.ConeGeometry(0.68, 1.45, 12, 1, true), coneMat);
    this.scanCone.rotation.z = Math.PI / 2;
    this.scanCone.position.set(0.95, 0.22, 0);
    this.scanCone.visible = false;
    this.torso.add(this.scanCone);

    // Golden sparkle burst on part collection
    const sGeo = new THREE.BufferGeometry();
    const sPos = new Float32Array(28 * 3);
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
    this.sparkBurst = new THREE.Points(
      sGeo,
      new THREE.PointsMaterial({ color: 0xfef08a, size: 0.16, transparent: true, opacity: 0 })
    );
    this.root.add(this.sparkBurst);
  }

  _buildArm(shoulder, slate, darkMetal, ochre, cream) {
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.11, 0.11), slate);
    upper.position.set(0.14, 0, 0);
    upper.castShadow = true;
    shoulder.add(upper);

    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.13, 0.13), ochre);
    cuff.position.set(0.24, 0, 0);
    shoulder.add(cuff);

    const clawA = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.08), cream);
    clawA.position.set(0.35, 0.042, 0);
    shoulder.add(clawA);
    const clawB = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.04, 0.08), darkMetal);
    clawB.position.set(0.35, -0.042, 0);
    shoulder.add(clawB);
  }

  _buildLeg(hip, darkMetal, slate, ochre) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.2, 0.14), slate);
    strut.position.y = -0.1;
    strut.castShadow = true;
    hip.add(strut);

    // Compact tread-style foot pad (bottom at y = -0.22 - 0.07 = -0.29 relative to hip at -0.26 => -0.55)
    const tread = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.19), darkMetal);
    tread.position.set(0.04, -0.22, 0);
    tread.castShadow = true;
    hip.add(tread);

    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.21, 8), ochre);
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(-0.08, -0.22, 0);
    hip.add(wheel);
  }

  setLookTarget(worldVec3) {
    this.lookTarget = worldVec3 ? worldVec3.clone() : null;
  }

  setChapterLimbs(levelIndex, done = false) {
    const unlocked = levelIndex + (done ? 1 : 0);
    this.limbs.rightArm = true;
    this.limbs.leftArm = unlocked >= 1;
    this.limbs.leftLeg = unlocked >= 2;
    this.limbs.rightLeg = unlocked >= 3;
    this.limbs.head = unlocked >= 4;
    this.limbs.antenna = unlocked >= 5;

    this.leftShoulder.visible = this.limbs.leftArm;
    this.rightShoulder.visible = this.limbs.rightArm;
    this.leftHip.visible = this.limbs.leftLeg;
    this.rightHip.visible = this.limbs.rightLeg;
    this.head.scale.setScalar(this.limbs.head ? 1.08 : 0.96);
    this.antennaMount.visible = this.limbs.antenna || levelIndex >= 4;
  }

  legCount() {
    return (this.limbs.leftLeg ? 1 : 0) + (this.limbs.rightLeg ? 1 : 0);
  }

  // Dirt trail top surface is at y = 0.02:
  // 0 legs: chassis bottom = -0.26 -> y = 0.28 sits flush on dirt
  // 1 or 2 legs: tread bottom = -0.55 -> y = 0.57 sits flush on dirt
  baseHeight() {
    return this.legCount() > 0 ? 0.57 : 0.28;
  }

  placeInstant(worldPos, dirIndex) {
    this.moveAnim = null;
    this.root.position.set(worldPos.x, this.baseHeight(), worldPos.z);
    this.root.rotation.y = -dirIndex * (Math.PI / 2);
    this.pelvis.position.set(0, 0, 0);
    this.pelvis.rotation.set(0, 0, 0);
    this.torso.scale.set(1, 1, 1);
    this.leftHip.rotation.set(0, 0, 0);
    this.rightHip.rotation.set(0, 0, 0);
  }

  playStep(fromPos, toPos, fromDir, toDir, action, durationMs) {
    // Shortest-angle interpolation (strictly in [-PI, PI], prevents 270-degree wrap-around spins)
    const fromAngle = this.root.rotation.y;
    const targetCanonical = -toDir * (Math.PI / 2);
    const deltaAngle = shortestAngleDelta(fromAngle, targetCanonical);

    this.moveAnim = {
      from: fromPos.clone(),
      to: toPos.clone(),
      fromAngle,
      toAngle: fromAngle + deltaAngle,
      deltaAngle,
      action,
      elapsed: 0,
      duration: Math.max(0.18, durationMs / 1000)
    };
    if (action === 'scan') this.scanTimer = 0.65;
    if (action === 'collect' || action === 'repair' || action === 'power') {
      this.triggerSparks();
    }
  }

  playBonk() {
    this.bonkTimer = 0.58;
    this.chestLedMat.color.setHex(0xef4444);
    this.chestLedMat.emissive.setHex(0xef4444);
  }

  triggerSparks() {
    this.sparkTimer = 0.85;
    const arr = this.sparkBurst.geometry.attributes.position.array;
    for (let i = 0; i < 28; i++) {
      arr[i * 3] = 0;
      arr[i * 3 + 1] = 0.35;
      arr[i * 3 + 2] = 0;
    }
    this.sparkBurst.geometry.attributes.position.needsUpdate = true;
  }

  update(t, rawDt) {
    const dt = Math.min(0.05, Math.max(0.001, rawDt));

    // Expressive eyelid blink
    this.blinkTimer -= dt;
    const blinking = this.blinkTimer < 0 && this.blinkTimer > -0.13;
    if (this.blinkTimer <= -0.13) this.blinkTimer = 2.4 + Math.random() * 2.8;
    for (const lid of this.eyelids) {
      lid.scale.y = blinking ? 1 : 0.01;
      lid.position.y = blinking ? 0.01 : 0.09;
    }

    // Subtle breathing chest LED pulse (when not in error state)
    if (this.bonkTimer <= 0) {
      this.chestLedMat.emissiveIntensity = 0.82 + Math.sin(t * 2.6) * 0.22;
    }

    if (this.moveAnim) {
      const m = this.moveAnim;
      m.elapsed += dt;
      const q = Math.min(1, m.elapsed / m.duration);
      const ease = easeInOutCubic(q);
      const moving = m.from.distanceToSquared(m.to) > 0.001;
      const turning = Math.abs(m.deltaAngle) > 0.05;

      this.root.position.x = THREE.MathUtils.lerp(m.from.x, m.to.x, ease);
      this.root.position.z = THREE.MathUtils.lerp(m.from.z, m.to.z, ease);
      this.root.position.y = this.baseHeight();
      this.root.rotation.y = THREE.MathUtils.lerp(m.fromAngle, m.toAngle, ease);

      const legs = this.legCount();
      if (moving) {
        const arc = Math.sin(q * Math.PI);
        if (legs === 0) {
          // 0 legs: rhythmic forward arm-reach & chassis scoot with slight forward pitch
          this.pelvis.position.y = arc * 0.045;
          this.pelvis.rotation.z = -arc * 0.14;
          const reach = Math.sin(q * Math.PI * 2);
          this.rightShoulder.rotation.z = 0.28 + reach * 0.68;
          this.leftShoulder.rotation.z = 0.28 - reach * 0.68;
          this.torso.scale.set(1 + arc * 0.04, 1 - arc * 0.04, 1);
        } else if (legs === 1) {
          // 1 leg: bouncy squash-and-stretch hop arc synchronized cleanly to tile travel
          this.pelvis.position.y = arc * 0.28;
          this.pelvis.rotation.x = arc * 0.12;
          const stretch = Math.sin(q * Math.PI) * 0.12 - Math.sin(q * Math.PI * 2) * 0.05;
          this.torso.scale.set(1 - stretch * 0.5, 1 + stretch, 1 - stretch * 0.5);
          this.leftHip.rotation.z = -arc * 0.44;
          this.rightShoulder.rotation.z = arc * 0.52;
          this.leftShoulder.rotation.z = arc * 0.52;
        } else {
          // 2 legs: crisp alternating leg stride + counter-swinging arms + subtle torso bob
          const wave = Math.sin(q * Math.PI * 2);
          this.pelvis.position.y = Math.abs(wave) * 0.085;
          this.pelvis.rotation.z = wave * 0.055;
          this.leftHip.rotation.z = wave * 0.58;
          this.rightHip.rotation.z = -wave * 0.58;
          this.leftShoulder.rotation.z = -wave * 0.48;
          this.rightShoulder.rotation.z = wave * 0.48;
          this.torso.scale.set(1, 1, 1);
        }
      } else if (turning) {
        // Turn anticipation lean
        const lean = Math.sin(q * Math.PI) * Math.sign(m.deltaAngle);
        this.pelvis.rotation.x = lean * 0.12;
        this.pelvis.position.y = Math.sin(q * Math.PI) * 0.04;
      } else if (m.action === 'push' || m.action === 'pull') {
        const lean = Math.sin(q * Math.PI);
        this.pelvis.rotation.z = (m.action === 'push' ? -0.24 : 0.22) * lean;
        this.rightShoulder.rotation.z = 0.55 * lean;
        this.leftShoulder.rotation.z = 0.55 * lean;
      } else if (m.action === 'collect' || m.action === 'repair' || m.action === 'power') {
        // Celebratory happy hop with easeOutBack bounce
        const hop = Math.sin(q * Math.PI);
        const pop = easeOutBack(Math.min(1, q * 1.4));
        this.pelvis.position.y = hop * 0.34;
        this.torso.scale.set(1 + (pop - 1) * 0.08, 1 + hop * 0.1, 1 + (pop - 1) * 0.08);
        this.rightShoulder.rotation.z = 1.25 * hop;
        this.leftShoulder.rotation.z = 1.25 * hop;
      }

      if (q >= 1) {
        this.root.position.set(m.to.x, this.baseHeight(), m.to.z);
        this.root.rotation.y = m.toAngle;
        this.torso.scale.set(1, 1, 1);
        this.moveAnim = null;
      }
    } else {
      // Grounded idle breathing & damped-spring curious head look toward nearest part/goal
      this.root.position.y = this.baseHeight();
      this.pelvis.position.y = Math.sin(t * 2.1) * 0.015;
      const damp = Math.exp(-dt * 10);
      this.pelvis.rotation.z *= damp;
      this.pelvis.rotation.x *= damp;
      this.leftHip.rotation.z *= damp;
      this.rightHip.rotation.z *= damp;
      this.leftShoulder.rotation.z = Math.sin(t * 1.7) * 0.06;
      this.rightShoulder.rotation.z = -Math.sin(t * 1.7) * 0.06;

      let targetHeadYaw = Math.sin(t * 0.8) * 0.22;
      if (this.lookTarget) {
        const dx = this.lookTarget.x - this.root.position.x;
        const dz = this.lookTarget.z - this.root.position.z;
        if (dx * dx + dz * dz > 0.04) {
          const worldYaw = Math.atan2(-dz, dx);
          const relYaw = shortestAngleDelta(this.root.rotation.y, worldYaw);
          targetHeadYaw = THREE.MathUtils.clamp(relYaw, -0.68, 0.68) + Math.sin(t * 0.9) * 0.08;
        }
      }
      // Damped spring head tracking
      const stiffness = 28;
      const damping = 7.5;
      this.headYawVel += ((targetHeadYaw - this.headYaw) * stiffness - this.headYawVel * damping) * dt;
      this.headYaw += this.headYawVel * dt;
      this.head.rotation.y = this.headYaw;
      this.head.rotation.z = Math.sin(t * 1.15) * 0.065;
    }

    // Elastic squash-and-stretch bump recoil + dizzy head shake
    if (this.bonkTimer > 0) {
      this.bonkTimer = Math.max(0, this.bonkTimer - dt);
      const b = this.bonkTimer / 0.58;
      const squash = Math.sin(b * Math.PI * 2.5) * 0.19 * b;
      this.torso.scale.set(1 + squash, 1 - squash, 1 + squash);
      this.pelvis.position.x = -Math.sin(b * Math.PI) * 0.14 * b;
      this.head.rotation.y = Math.sin(b * Math.PI * 6) * 0.48 * b;
      if (this.bonkTimer === 0) {
        this.torso.scale.set(1, 1, 1);
        this.pelvis.position.x = 0;
        this.chestLedMat.color.setHex(0x38bdf8);
        this.chestLedMat.emissive.setHex(0x38bdf8);
      }
    }

    if (this.scanTimer > 0) {
      this.scanTimer = Math.max(0, this.scanTimer - dt);
      this.scanCone.visible = this.scanTimer > 0;
      this.scanCone.rotation.y = Math.sin(this.scanTimer * 14) * 0.55;
    }

    if (this.sparkTimer > 0) {
      this.sparkTimer = Math.max(0, this.sparkTimer - dt);
      const prog = 1 - this.sparkTimer / 0.85;
      const arr = this.sparkBurst.geometry.attributes.position.array;
      for (let i = 0; i < 28; i++) {
        const ang = (i / 28) * Math.PI * 2;
        const r = prog * (0.7 + (i % 4) * 0.26);
        arr[i * 3] = Math.cos(ang) * r;
        arr[i * 3 + 1] = 0.42 + Math.sin(prog * Math.PI) * (0.85 + (i % 3) * 0.28);
        arr[i * 3 + 2] = Math.sin(ang) * r;
      }
      this.sparkBurst.geometry.attributes.position.needsUpdate = true;
      this.sparkBurst.material.opacity = 1 - prog;
    }
  }
}
