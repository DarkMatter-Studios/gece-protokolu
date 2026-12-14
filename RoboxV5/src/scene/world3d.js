import { Cinema } from './cinema.js';
import { END } from '../audio/opening.js';
import * as THREE from 'three';
import {audio} from '../audio/audio.js';
import { Facility3D } from './facility3d.js';
import { Robox3D } from './robox3d.js';
import { CameraController } from './cameraController.js';

function closeUpWeight(q) {
  return THREE.MathUtils.smoothstep(q,0,.32)*(1-THREE.MathUtils.smoothstep(q,.86,1.07));
}

export class World3D {
  constructor(container) {
    this.container = container;
    this.scene = new THREE.Scene();

    // Warm sunlit sky-to-cream fog for open-air meadow depth
    this.scene.fog = new THREE.FogExp2(0x160f10, 0.012);

    const w = container.clientWidth || window.innerWidth;
    const h = container.clientHeight || window.innerHeight;
    this.camera = new THREE.PerspectiveCamera(38, w / Math.max(1, h), 0.1, 100);

    this.renderer = new THREE.WebGLRenderer({
      antialias: true,
      alpha: true,
      powerPreference: 'high-performance'
    });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelLimit || 1.65));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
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

    this.dock = new THREE.Group();
    this.scene.add(this.dock);
    const plinth=new THREE.Mesh(new THREE.CylinderGeometry(1.17,1.24,.18,64),
      new THREE.MeshStandardMaterial({color:0x211e20,metalness:.5}));
    plinth.position.y=-.09;
    plinth.receiveShadow=true;
    this.dock.add(plinth);
    for(const radius of [.89,1.12]) {
      const ring=new THREE.Mesh(new THREE.TorusGeometry(radius,.009,6,96),new THREE.MeshBasicMaterial({color:0xff3026}));
      ring.rotation.x=Math.PI/2;
      this.dock.add(ring);
    }
    this.opening=null;
    this.hangar=true;
    this.hangarYaw=-.37;
    this.hangarPitch=.16;
    this.hangarVelYaw=0;
    this.hangarVelPitch=0;
    this.hangarDragging=false;
    this.hangarResetting=false;
    this.hangarDistance=5;
    this.lastFrame = performance.now();
    this.elapsed = 0;
    this.rafId = 0;
    this.running = false;
    this.viewportInfo = { isLandscape: w > h && w >= 560, sheetState: 'half' };

    this._bindHangarOrbit();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(container);
    window.addEventListener('orientationchange', () => setTimeout(() => this.handleResize(), 120));
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) this.lastFrame = performance.now();
    });
  }

  _setupLights() {
    // Open-air sky blue to warm meadow-earth hemisphere fill
    const hemi = new THREE.HemisphereLight(0xeee9e6, 0x594644, 1.22);
    this.scene.add(hemi);

    // Warm golden-hour key sunlight
    const sun = new THREE.DirectionalLight(0xfff8ed, 2.05);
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
    const rim = new THREE.DirectionalLight(0xff342b, 3.4);
    rim.position.set(-9, 7, -8);
    this.scene.add(rim);
    this.fill=new THREE.PointLight(0xfff6ea,2.7,3.6);
    this.scene.add(this.fill);
  }

  awaken(done) {
    this.opening={time:0,done,film:new Cinema(this.scene),started:false};
    this.cameraCtrl.controls.enabled=false;
  }

  finishOpening() {
    if(!this.opening) return;
    const {done,film}=this.opening;
    film.dispose();
    audio.endReel();
    this.opening=null;
    this.cameraCtrl.controls.enabled=!this.hangar;
    this.robox.root.rotation.z=0;
    this.robox.power(null,0);
    done();
  }

  openingShot(dt) {
    const o=this.opening;
    if(o.started) o.time=audio.reelTime() ?? o.time+Math.min(.3,dt);
    o.film.shoot(this,o.time);
    o.film.draw(this.renderer);
    // Compile the shaders before starting audio. Slow first frames must not consume the intro.
    if(!o.started) {
      audio.beginReel();
      o.started=true;
    }
    if(o.time>=END) this.finishOpening();
  }

  _bindHangarOrbit() {
    const view = document.getElementById('model-view');
    if (!view) return;
    let pointerId = null;
    let lastX = 0;
    let lastY = 0;
    let lastTime = 0;

    view.addEventListener('pointerdown', (e) => {
      if (!this.hangar || this.opening) return;
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      pointerId = e.pointerId;
      lastX = e.clientX;
      lastY = e.clientY;
      lastTime = performance.now();
      this.hangarDragging = true;
      this.hangarResetting = false;
      this.hangarVelYaw = 0;
      this.hangarVelPitch = 0;
      this.hangarYaw = this.robox.root.rotation.y;
      this.robox.setHangarYaw(this.hangarYaw, false);
      view.classList.add('is-dragging');
      try { view.setPointerCapture(e.pointerId); } catch {}
    });

    view.addEventListener('pointermove', (e) => {
      if (!this.hangarDragging || e.pointerId !== pointerId || !this.hangar) return;
      const now = performance.now();
      const dt = Math.max(0.004, (now - lastTime) / 1000);
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      const dYaw = dx * 0.011;
      const dPitch = dy * 0.007;
      this.hangarYaw += dYaw;
      this.hangarPitch = THREE.MathUtils.clamp(this.hangarPitch + dPitch, -0.08, 0.85);
      this.hangarVelYaw = THREE.MathUtils.lerp(
        this.hangarVelYaw,
        THREE.MathUtils.clamp(dYaw / dt, -10, 10),
        0.45
      );
      this.hangarVelPitch = THREE.MathUtils.lerp(
        this.hangarVelPitch,
        THREE.MathUtils.clamp(dPitch / dt, -5, 5),
        0.45
      );
      this.robox.setHangarYaw(this.hangarYaw, false);
      this._updateHangarCamera();
      lastX = e.clientX;
      lastY = e.clientY;
      lastTime = now;
    });

    const endDrag = (e) => {
      if (e.pointerId !== pointerId) return;
      if (performance.now() - lastTime > 80) {
        this.hangarVelYaw = 0;
        this.hangarVelPitch = 0;
      }
      pointerId = null;
      this.hangarDragging = false;
      view.classList.remove('is-dragging');
      try { view.releasePointerCapture(e.pointerId); } catch {}
    };
    view.addEventListener('pointerup', endDrag);
    view.addEventListener('pointercancel', endDrag);

    view.addEventListener('dblclick', () => {
      if (!this.hangar || this.opening) return;
      this.hangarResetting = true;
      this.hangarVelYaw = 0;
      this.hangarVelPitch = 0;
    });
  }

  _updateHangarCamera() {
    const dist = this.hangarDistance || 5;
    const pitch = this.hangarPitch;
    this.camera.position.set(0, 0.82 + dist * Math.sin(pitch), dist * Math.cos(pitch));
    this.camera.lookAt(0, 0.82, 0);
  }

  showHangar() {
    this.followUntil=0;
    this.followWeight=0;
    this.closeUp=null;
    this.hangar=true;
    this.hangarYaw=-.37;
    this.hangarPitch=.16;
    this.hangarVelYaw=0;
    this.hangarVelPitch=0;
    this.hangarDragging=false;
    this.hangarResetting=false;
    this.dock.visible=true;
    this.facility.group.visible=false;
    this.robox.showHangar();
    this.cameraCtrl.controls.enabled=false;
    this.handleResize();
    this.start();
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
    if (this.running && !this.hangar) {
      this.cameraCtrl.frameLevel(this.facility.cols, this.facility.rows, this.facility.bounds, this.viewportInfo);
    }
  }

  handleResize() {
    const w = this.container.clientWidth || window.innerWidth;
    const h = this.container.clientHeight || window.innerHeight;
    this.camera.aspect = w / Math.max(1, h);
    this.camera.updateProjectionMatrix();
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.pixelLimit || 1.65));
    this.renderer.setSize(w, h);
    if(this.hangar) {
      const panel=document.getElementById('model-view').getBoundingClientRect();
      const distance=Math.max(3.32*h/Math.max(1,panel.height),4*h/Math.max(1,panel.width));
      this.hangarDistance=distance;
      this.camera.setViewOffset(w,h,(w-panel.width)/2-panel.left,(h-panel.height)/2-panel.top,w,h);
      this._updateHangarCamera();
      return;
    }
    this.cameraCtrl.frameLevel(this.facility.cols, this.facility.rows, this.facility.bounds, this.viewportInfo);
  }

  loadLevel(levelIndex, worldState) {
    this.followUntil=0;
    this.followWeight=0;
    this.closeUp=null;
    this.hangar=false;
    this.dock.visible=false;
    this.facility.group.visible=true;
    this.cameraCtrl.controls.enabled=true;
    this.facility.build(levelIndex, worldState,this.robox);
    this.robox.setChapterLimbs(levelIndex, worldState.done);
    const pos = this.facility.gridToWorld(worldState.x, worldState.y);
    this.robox.placeInstant(pos, worldState.d);
    this.cameraCtrl.frameLevel(this.facility.cols, this.facility.rows, this.facility.bounds, this.viewportInfo);
  }

  syncStep(prevWorld, nextWorld, action, durationMs) {
    this.facility.syncState(nextWorld, false);
    this.robox.setChapterLimbs(nextWorld.i, nextWorld.done);
    const fromPos = this.facility.gridToWorld(prevWorld.x, prevWorld.y);
    const toPos = this.facility.gridToWorld(nextWorld.x, nextWorld.y);
    if(nextWorld.done) {
      this.closeUp={at:performance.now(),duration:durationMs,point:toPos.clone(),angle:Math.PI/2-nextWorld.d*Math.PI/2};
    }
    if(!fromPos.equals(toPos)) this.followUntil=performance.now()+durationMs+340;
    this.robox.playStep(fromPos, toPos, prevWorld.d, nextWorld.d, action, durationMs);
    if(nextWorld.done && this.facility.partPickup) {
      const item=this.facility.partPickup.item;
      const move=this.robox.move;
      move.pickup=item.getWorldPosition(new THREE.Vector3());
      move.center=item.children[0].userData.center;
    }
  }

  syncInstant(worldState) {
    this.followUntil=0;
    this.followWeight=0;
    this.closeUp=null;
    this.facility.syncState(worldState, true);
    this.robox.setChapterLimbs(worldState.i, worldState.done);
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
      const frameTime=Math.max(.001,(now-this.lastFrame)/1000);
      const dt = Math.min(.05,frameTime);
      // Lower resolution only after sustained slow frames, leaving text at native resolution.
      this.slowFrames=frameTime>.055?(this.slowFrames||0)+1:0;
      if(this.slowFrames>=9 && (this.pixelLimit||1.65)>.78) {
        this.pixelLimit=Math.max(.78,this.renderer.getPixelRatio()*.76);
        this.renderer.setPixelRatio(this.pixelLimit);
        this.slowFrames=0;
      }
      this.lastFrame = now;
      if(this.fieldFrame) {
        this.fieldFrame(Math.min(.18,frameTime));
        return;
      }
      this.elapsed += dt;
      this.facility.update(this.elapsed, dt);
      if (this.hangar && !this.opening) {
        if (this.hangarResetting) {
          const k = Math.min(1, dt * 8);
          const diff = Math.atan2(Math.sin(-0.37 - this.hangarYaw), Math.cos(-0.37 - this.hangarYaw));
          this.hangarYaw += diff * k;
          this.hangarPitch = THREE.MathUtils.lerp(this.hangarPitch, 0.16, k);
          if (Math.abs(diff) < 0.004 && Math.abs(this.hangarPitch - 0.16) < 0.004) {
            this.hangarYaw = -0.37;
            this.hangarPitch = 0.16;
            this.hangarResetting = false;
            this.robox.setHangarYaw(-0.37, true);
          } else {
            this.robox.setHangarYaw(this.hangarYaw, false);
          }
          this._updateHangarCamera();
        } else if (!this.hangarDragging && (Math.abs(this.hangarVelYaw) > 0.002 || Math.abs(this.hangarVelPitch) > 0.002)) {
          this.hangarYaw += this.hangarVelYaw * dt;
          this.hangarPitch = THREE.MathUtils.clamp(this.hangarPitch + this.hangarVelPitch * dt, -0.08, 0.85);
          const decay = Math.exp(-dt * 5.5);
          this.hangarVelYaw *= decay;
          this.hangarVelPitch *= decay;
          if (Math.abs(this.hangarVelYaw) <= 0.002) this.hangarVelYaw = 0;
          if (Math.abs(this.hangarVelPitch) <= 0.002) this.hangarVelPitch = 0;
          this.robox.setHangarYaw(this.hangarYaw, false);
          this._updateHangarCamera();
        }
      }
      this.robox.update(this.elapsed, dt);
      if (!this.hangar) this.cameraCtrl.update(dt);
      let lens=this.camera;
      this.fill.position.copy(this.robox.root.position).add(new THREE.Vector3(.7,1.8,1));
      if(this.opening) { this.openingShot(frameTime); return; }
      else {
        this.robox.power(null,Math.exp(-(this.elapsed%1.45)*9)*.44);
        if(!this.hangar) this.facility.arcs(this.elapsed,null,audio);
      }
      const follow=now<this.followUntil && !this.closeUp && !this.hangar;
      this.followWeight=THREE.MathUtils.damp(this.followWeight||0,follow?1:0,4.2,frameTime);
      if(this.followWeight>.002) {
        const target=this.robox.root.position.clone().setY(.42);
        const dir=this.camera.position.clone().sub(this.cameraCtrl.controls.target);
        const rect=this.viewportInfo, h=this.container.clientHeight;
        const visible=rect.isLandscape?this.container.clientWidth-rect.sheetWidth:h-rect.sheetHeight-72;
        const radius=Math.max(5.8,4.6*h/Math.max(160,visible));
        lens=this.camera.clone();
        lens.position.lerp(target.clone().add(dir.setLength(Math.min(dir.length(),radius))),this.followWeight);
        lens.lookAt(this.cameraCtrl.controls.target.clone().lerp(target,this.followWeight));
      }
      if(this.closeUp) {
        const {at,duration,point,angle}=this.closeUp;
        const q=Math.max(0,(performance.now()-at)/duration);
        const weight=closeUpWeight(q);
        const height=this.robox.stage===4?1.12:this.robox.stage===3?.48+.32*THREE.MathUtils.smoothstep(q,.24,.73):.43;
        const target=point.clone().add(new THREE.Vector3(0,height,0));
        const rect=this.viewportInfo;
        const w=this.container.clientWidth, h=this.container.clientHeight;
        const visibleW=rect.isLandscape?w-rect.sheetWidth:w;
        const visibleH=rect.isLandscape?h-72:h-72-rect.sheetHeight;
        const radius=Math.max(3.2*h/Math.max(110,visibleH),4.1*h/Math.max(150,visibleW));
        const offset=new THREE.Vector3(Math.sin(angle+.35)*.81,.59,Math.cos(angle+.35)*.81);
        lens=lens.clone();
        lens.position.lerp(target.addScaledVector(offset,radius),weight);
        lens.lookAt(this.cameraCtrl.controls.target.clone().lerp(point.clone().setY(height),weight));
        if(q>=1.07) this.closeUp=null;
      }
      this.renderer.render(this.scene, lens);
      if(!this.hangar)this.drawCompass?.(lens);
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
