import * as THREE from "three";
import * as CANNON from "cannon-es";
import { createBus } from "./bus";
import { Daylight } from "./daylight";
import { createLandmarks, type Prop } from "./landmarks";
import { FramePacer, QualityGovernor } from "./performance";
import { STOPS, coast, type StopId } from "./route";
import {
  createDrifters, createIsland, createLamps, createMountains, createRoad, createRoute,
  createSea, createTrees, glowTexture, type Circle,
} from "./scenery";
import { tour } from "./store";

const { clamp, damp, lerp, smoothstep } = THREE.MathUtils;
const LAST = STOPS.length - 1;
const BUS_RADIUS = 1.5;
const MAX_SPEED = 24;
const CRUISE_SPEED = 46;
/** Upper limit for rendered pixels, so 4K monitors do not cost four times as much. */
const PIXEL_BUDGET = 2_400_000;

type Loose = Prop & { body: CANNON.Body; home: THREE.Vector3 };

let introPlayed = false;

export class TourWorld {
  /** Driving input: x steers right, y accelerates. Written by the HUD. */
  readonly input = { x: 0, y: 0 };
  /** Called every frame with the position of the bus, for the mini map. */
  onMove: ((x: number, z: number, yaw: number) => void) | null = null;

  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(38, 1, 0.5, 900);
  private daylight: Daylight;
  private curve = createRoute();
  private bus = createBus();
  private sea = createSea();
  private drifters = createDrifters();
  private landmarks = createLandmarks();
  private lamps;
  private obstacles: Circle[];
  private physics = new CANNON.World({ gravity: new CANNON.Vec3(0, -20, 0) });
  private busBody = new CANNON.Body({ type: CANNON.Body.KINEMATIC, mass: 0, allowSleep: false });
  private loose: Loose[];
  private fireworks = createFireworks();
  /** Launched crates that temporarily ignore collisions. */
  private ghosts: { body: CANNON.Body; left: number }[] = [];

  private stopU: number[];
  private cameras: { position: THREE.Vector3; target: THREE.Vector3 }[];
  private samples: THREE.Vector3[];

  private centers: number[] = [];
  private position = new THREE.Vector3();
  private yaw = 0;
  private speed = 0;
  private travel = 0;
  private hours = 0;
  private blend = 1;
  private sinking = 0;
  private eye = new THREE.Vector3(30, 150, 210);
  private target = new THREE.Vector3(0, 0, 0);
  private shift = new THREE.Vector2();
  private pointer = new THREE.Vector2();
  private pointerDirty = false;
  private raycaster = new THREE.Raycaster();
  private mirror: THREE.WebGLRenderTarget[];
  private mirrorCamera = new THREE.PerspectiveCamera(38, 17 / 8.9, 0.5, 900);
  private frame = 0;
  private pacer = new FramePacer();
  private governor = new QualityGovernor();
  private maxRatio: number;
  private disposed = false;
  private started = performance.now();
  private last = this.started;
  private time = 0;
  private abort = new AbortController();
  private observer: ResizeObserver;
  private audio: AudioContext | null = null;

  constructor(
    private canvas: HTMLCanvasElement,
    private reduced: boolean,
  ) {
    const compact = Math.min(window.innerWidth, window.innerHeight) < 640;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.shadowMap.autoUpdate = false;
    this.maxRatio = compact ? 1.5 : 1.75;
    this.daylight = new Daylight(this.scene, compact ? 1024 : 2048);

    const glow = glowTexture();
    const trees = createTrees(this.curve);
    const mountains = createMountains();
    this.lamps = createLamps(this.curve, glow);
    this.obstacles = [...trees.obstacles, ...mountains.obstacles, ...this.lamps.obstacles, ...this.landmarks.obstacles];
    this.scene.add(
      createIsland(), this.sea.mesh, createRoad(this.curve), trees.group, mountains.mesh,
      this.lamps.group, this.landmarks.group, this.drifters.group, this.bus.root, this.fireworks.points,
    );

    this.samples = this.curve.getSpacedPoints(600);
    this.stopU = STOPS.map((s) => this.nearestU(s.road[0], s.road[1]));
    this.cameras = STOPS.map(({ road, landmark, camera, lookY }) => ({
      position: new THREE.Vector3(road[0] + camera[0], camera[1], road[1] + camera[2]),
      target: new THREE.Vector3(landmark[0], lookY, landmark[1]),
    }));
    this.mirror = [0, 1].map(
      () => new THREE.WebGLRenderTarget(compact ? 448 : 720, compact ? 235 : 377, { type: THREE.HalfFloatType }),
    );

    this.loose = this.setupPhysics();
    this.measure();
    this.travel = this.hours = this.scrollPosition();
    this.placeOnRoute(0);
    if (introPlayed || reduced) this.snapCamera();

    const { signal } = this.abort;
    window.addEventListener("resize", () => this.resize(), { signal });
    window.addEventListener("pointermove", (e) => {
      this.setPointer(e);
      this.pointerDirty = e.pointerType === "mouse";
    }, { signal, passive: true });
    canvas.addEventListener("click", (e) => this.click(e), { signal });
    this.observer = new ResizeObserver(() => this.measure());
    this.observer.observe(document.body);

    this.resize();
    void this.warmUp();
  }

  // ---------------------------------------------------------------- Public API

  setMode(mode: "tour" | "drive") {
    this.input.x = this.input.y = 0;
    this.speed = 0;
    if (mode === "tour") {
      this.travel = this.scrollPosition();
      this.blend = 0;
      this.tidy();
      tour.set({ mode, near: null });
    } else {
      tour.set({ mode });
      this.canvas.focus({ preventScroll: true });
    }
  }

  honk() {
    this.bus.hop();
    this.audio ??= new AudioContext();
    const { audio } = this;
    void audio.resume();
    const now = audio.currentTime;
    const gain = audio.createGain();
    gain.connect(audio.destination);
    gain.gain.setValueAtTime(0, now);
    for (const start of [0, 0.2]) {
      gain.gain.linearRampToValueAtTime(0.06, now + start + 0.02);
      gain.gain.setValueAtTime(0.06, now + start + 0.12);
      gain.gain.linearRampToValueAtTime(0, now + start + 0.16);
    }
    for (const hz of [392, 494]) {
      const tone = audio.createOscillator();
      tone.type = "square";
      tone.frequency.value = hz;
      tone.connect(gain);
      tone.start(now);
      tone.stop(now + 0.5);
    }
  }

  /** Puts every loose object back where it started. */
  tidy() {
    for (const { body, home } of this.loose) {
      body.position.set(home.x, home.y, home.z);
      body.quaternion.set(0, 0, 0, 1);
      body.velocity.setZero();
      body.angularVelocity.setZero();
      body.sleep();
    }
  }

  /** Launches the crate that carries the given skill. */
  launch(name: string) {
    const item = this.loose.find((l) => l.name === name);
    if (!item) return;
    // Friction would pin crates at the bottom of the pile, so let this one pass
    // through its neighbours briefly; waking them makes the pile react to the gap
    item.body.collisionResponse = false;
    this.ghosts.push({ body: item.body, left: 0.24 });
    this.loose.forEach(({ body, name: label }) => label && body.wakeUp());
    item.body.velocity.set((Math.random() - 0.5) * 3, 9, 9);
    item.body.angularVelocity.set(Math.random() * 4, Math.random() * 6 - 3, Math.random() * 4 - 2);
  }

  celebrate() {
    this.fireworks.start(this.time, this.position);
  }

  dispose() {
    this.disposed = true;
    this.abort.abort();
    this.observer.disconnect();
    this.renderer.setAnimationLoop(null);
    this.scene.traverse((object) => {
      const { geometry, material } = object as THREE.Mesh;
      geometry?.dispose();
      for (const m of [material].flat()) {
        if (!m) continue;
        (m as THREE.MeshBasicMaterial).map?.dispose();
        m.dispose();
      }
    });
    this.mirror.forEach((m) => m.dispose());
    void this.audio?.close();
    this.renderer.dispose();
  }

  // --------------------------------------------------------------------- Setup

  private setupPhysics() {
    this.physics.allowSleep = true;
    this.physics.broadphase = new CANNON.SAPBroadphase(this.physics);
    this.physics.defaultContactMaterial.friction = 0.45;
    this.physics.defaultContactMaterial.restitution = 0.15;
    const ground = new CANNON.Body({ mass: 0, shape: new CANNON.Plane() });
    ground.quaternion.setFromEuler(-Math.PI / 2, 0, 0);
    this.physics.addBody(ground);
    this.busBody.addShape(new CANNON.Box(new CANNON.Vec3(1.2, 1.3, 2.5)));
    this.physics.addBody(this.busBody);

    return this.landmarks.props.map((prop) => {
      const { half, mass, mesh } = prop;
      const body = new CANNON.Body({
        mass,
        shape: new CANNON.Box(new CANNON.Vec3(half.x, half.y, half.z)),
        position: new CANNON.Vec3(mesh.position.x, mesh.position.y, mesh.position.z),
        allowSleep: true,
        sleepSpeedLimit: 0.25,
        sleepTimeLimit: 0.6,
        angularDamping: 0.2,
        linearDamping: 0.05,
      });
      this.physics.addBody(body);
      body.sleep();
      return { ...prop, body, home: mesh.position.clone() };
    });
  }

  /** Compiles every shader up front; doing it on first sight would stall the tour. */
  private async warmUp() {
    const { renderer, scene, camera } = this;
    this.landmarks.screens.portfolio.map = this.mirror[0].texture;
    this.landmarks.screens.portfolio.color.set("#fff");
    this.daylight.update(this.hours, this.position, this.eye);
    // Off-screen targets use their own shader variants
    renderer.setRenderTarget(this.mirror[1]);
    renderer.compile(scene, camera);
    renderer.setRenderTarget(null);
    await renderer.compileAsync(scene, camera);
    if (this.disposed) return;
    this.last = this.started = performance.now();
    renderer.setAnimationLoop(this.tick);
  }

  private nearestU(x: number, z: number) {
    let best = 0;
    let distance = Infinity;
    this.samples.forEach((p, i) => {
      const d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < distance) [best, distance] = [i, d];
    });
    return best / (this.samples.length - 1);
  }

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const budget = Math.sqrt(PIXEL_BUDGET / Math.max(w * h, 1));
    const ratio = Math.min(window.devicePixelRatio, this.maxRatio, budget);
    this.renderer.setPixelRatio(ratio * this.governor.quality.scale);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.measure();
  }

  /** Caches the document offset at which each stop is centred in the viewport. */
  private measure() {
    this.centers = STOPS.map(({ id }) => {
      const element = document.querySelector<HTMLElement>(`[data-stop="${id}"]`);
      if (!element) return 0;
      const rect = element.getBoundingClientRect();
      return rect.top + window.scrollY + rect.height / 2;
    });
  }

  // ---------------------------------------------------------------- Simulation

  /** Scroll offset expressed in stops, easing so the bus dwells at each one. */
  private scrollPosition() {
    const y = window.scrollY + window.innerHeight / 2;
    let i = 0;
    while (i < LAST - 1 && this.centers[i + 1] < y) i++;
    const f = clamp((y - this.centers[i]) / (this.centers[i + 1] - this.centers[i] || 1), 0, 1);
    return i + smoothstep(f, 0.14, 0.86);
  }

  private routeU(position: number) {
    const i = Math.min(Math.floor(position), LAST - 1);
    return lerp(this.stopU[i], this.stopU[i + 1], position - i);
  }

  private placeOnRoute(dt: number) {
    const goal = this.scrollPosition();
    const previous = this.routeU(this.travel);
    const next = damp(this.travel, goal, this.reduced ? 30 : 4, dt);
    // Cap the pace so long jumps through the menu still read as driving
    const limit = Math.max(CRUISE_SPEED / 40, Math.abs(goal - this.travel) * 1.6) * dt;
    this.travel += this.reduced ? next - this.travel : clamp(next - this.travel, -limit, limit);
    const u = this.routeU(this.travel);
    const point = this.curve.getPointAt(u);
    const tangent = this.curve.getTangentAt(u);
    const yaw = Math.atan2(tangent.x, tangent.z);
    // After free driving, ease back onto the road instead of teleporting
    this.blend = Math.min(1, this.blend + dt * 0.8);
    const k = dt === 0 ? 1 : smoothstep(this.blend, 0, 1);
    this.position.lerp(point, k);
    this.yaw += angleDelta(this.yaw, yaw) * k;
    this.speed = dt ? ((u - previous) * this.curve.getLength()) / dt : 0;
    this.hours = damp(this.hours, this.travel, 6, dt);
    const ahead = this.curve.getTangentAt(Math.min(u + 0.012, 1));
    return clamp(angleDelta(yaw, Math.atan2(ahead.x, ahead.z)) * 3, -1, 1);
  }

  private drive(dt: number) {
    const { x, y } = this.input;
    if (this.sinking > 0) {
      this.sinking -= dt;
      this.position.y = -(1 - Math.max(this.sinking, 0)) * 4;
      if (this.sinking <= 0) this.respawn();
      return 0;
    }
    const braking = y !== 0 && Math.sign(y) !== Math.sign(this.speed);
    this.speed += y * (braking ? 42 : 17) * dt;
    if (y === 0) this.speed = damp(this.speed, 0, 1.3, dt);
    this.speed = clamp(this.speed, -9, MAX_SPEED);
    const grip = clamp(this.speed / 7, -1, 1) * (1 - Math.abs(this.speed) / 70);
    this.yaw -= x * grip * 2.1 * dt;
    this.position.x += Math.sin(this.yaw) * this.speed * dt;
    this.position.z += Math.cos(this.yaw) * this.speed * dt;
    this.position.y = 0;

    for (const { x: ox, z: oz, r } of this.obstacles) {
      const dx = this.position.x - ox;
      const dz = this.position.z - oz;
      const reach = r + BUS_RADIUS;
      const d = Math.hypot(dx, dz);
      if (d < reach && d > 0.001) {
        this.position.x = ox + (dx / d) * reach;
        this.position.z = oz + (dz / d) * reach;
        this.speed *= Math.exp(-5 * dt);
      }
    }
    if (coast(this.position.x, this.position.z) < 0.03) {
      this.sinking = 1;
      this.speed = 0;
    }
    this.checkStops();
    const u = this.nearestU(this.position.x, this.position.z);
    let i = 0;
    while (i < LAST - 1 && this.stopU[i + 1] < u) i++;
    const along = i + clamp((u - this.stopU[i]) / (this.stopU[i + 1] - this.stopU[i]), 0, 1);
    this.hours = damp(this.hours, along, 1.2, dt);
    return -x;
  }

  private respawn() {
    const u = clamp(this.nearestU(this.position.x, this.position.z), 0.03, 0.97);
    const tangent = this.curve.getTangentAt(u);
    this.position.copy(this.curve.getPointAt(u));
    this.yaw = Math.atan2(tangent.x, tangent.z);
    this.bus.hop();
  }

  private checkStops() {
    const stop = STOPS.find(({ road, landmark }) =>
      [road, landmark].some(([x, z]) => Math.hypot(this.position.x - x, this.position.z - z) < 11),
    );
    const near: StopId | null = stop?.id ?? null;
    const { near: current, visited } = tour.get();
    if (near === current) return;
    if (near && !visited.includes(near)) {
      const next = [...visited, near];
      tour.set({ near, visited: next });
      if (next.length === STOPS.length) this.celebrate();
    } else tour.set({ near });
  }

  private stepPhysics(dt: number) {
    const { busBody, position, yaw } = this;
    const q = new THREE.Quaternion().setFromAxisAngle(UP, yaw);
    // Drive the kinematic body through velocity so contacts receive a real push
    const inv = 1 / Math.max(dt, 1 / 120);
    if (Math.hypot(position.x - busBody.position.x, position.z - busBody.position.z) > 4) {
      busBody.position.set(position.x, 1.3, position.z);
    }
    busBody.velocity.set((position.x - busBody.position.x) * inv, 0, (position.z - busBody.position.z) * inv);
    busBody.quaternion.set(q.x, q.y, q.z, q.w);
    busBody.position.y = 1.3 + Math.min(position.y, 0);
    this.ghosts = this.ghosts.filter((ghost) => {
      ghost.left -= dt;
      ghost.body.collisionResponse = ghost.left <= 0;
      return ghost.left > 0;
    });
    this.physics.step(1 / 60, dt, 3);
    for (const { body, mesh } of this.loose) {
      mesh.position.set(body.position.x, body.position.y, body.position.z);
      mesh.quaternion.set(body.quaternion.x, body.quaternion.y, body.quaternion.z, body.quaternion.w);
    }
  }

  // ------------------------------------------------------------------- Camera

  private tourCamera(eye: THREE.Vector3, target: THREE.Vector3) {
    const i = Math.min(Math.floor(this.travel), LAST - 1);
    const f = this.travel - i;
    const portrait = this.camera.aspect < 0.8 ? 1.5 : this.camera.aspect < 1.3 ? 1.2 : 1;
    const arc = Math.sin(f * Math.PI);
    target.lerpVectors(this.cameras[i].target, this.cameras[i + 1].target, f);
    eye.lerpVectors(this.cameras[i].position, this.cameras[i + 1].position, f);
    eye.sub(target).multiplyScalar(portrait).add(target);
    // Between stops the camera climbs and follows the bus
    eye.y += arc * 12;
    eye.z += arc * 10;
    target.lerp(this.position, arc * 0.75);
    if (!this.reduced) {
      eye.x += this.pointer.x * 2.2;
      eye.y += this.pointer.y * 1.1;
    }
  }

  private driveCamera(eye: THREE.Vector3, target: THREE.Vector3) {
    const back = this.camera.aspect < 0.8 ? 19 : 14;
    const sin = Math.sin(this.yaw);
    const cos = Math.cos(this.yaw);
    eye.set(this.position.x - sin * back, back * 0.48, this.position.z - cos * back);
    target.set(this.position.x + sin * 6, 1.6, this.position.z + cos * 6);
  }

  private snapCamera() {
    this.tourCamera(this.eye, this.target);
    introPlayed = true;
  }

  private updateCamera(dt: number) {
    const driving = tour.get().mode === "drive";
    if (driving) this.driveCamera(goalEye, goalTarget);
    else this.tourCamera(goalEye, goalTarget);

    // The opening flight starts high above the island and settles gradually
    const age = (performance.now() - this.started) / 1000;
    let rate = driving ? 4.5 : 5;
    if (!introPlayed) {
      rate = lerp(0.6, 5, smoothstep(age, 0.4, 4.5));
      if (age > 4.5 || window.scrollY > window.innerHeight * 0.5) introPlayed = true;
    }
    if (this.reduced) rate = 60;
    const k = 1 - Math.exp(-rate * dt);
    this.eye.lerp(goalEye, k);
    this.target.lerp(goalTarget, k);
    this.camera.position.copy(this.eye);
    this.camera.lookAt(this.target);

    // Shift the frame so the landmark sits beside the sign, not behind it
    const { clientWidth: w, clientHeight: h } = this.canvas;
    const wide = w >= 900;
    this.shift.x = damp(this.shift.x, driving ? 0 : wide ? -0.19 : 0, 4, dt);
    this.shift.y = damp(this.shift.y, driving ? 0 : wide ? 0 : 0.24, 4, dt);
    this.camera.setViewOffset(w, h, this.shift.x * w, this.shift.y * h, w, h);
  }

  // -------------------------------------------------------------- Interaction

  private setPointer(e: PointerEvent | MouseEvent) {
    this.pointer.set((e.clientX / window.innerWidth) * 2 - 1, 1 - (e.clientY / window.innerHeight) * 2);
  }

  private pick() {
    this.raycaster.setFromCamera(this.pointer, this.camera);
    return this.raycaster.intersectObjects([this.bus.body, ...this.loose.map((l) => l.mesh)], false)[0];
  }

  private click(e: MouseEvent) {
    this.setPointer(e);
    const hit = this.pick();
    if (!hit) return;
    if (hit.object === this.bus.body) return this.honk();
    const item = this.loose.find((l) => l.mesh === hit.object)!;
    const push = this.raycaster.ray.direction.clone().setY(0).normalize().multiplyScalar(7).setY(6);
    const { mass, position } = item.body;
    item.body.wakeUp();
    item.body.applyImpulse(
      new CANNON.Vec3(push.x * mass, push.y * mass, push.z * mass),
      new CANNON.Vec3(hit.point.x - position.x, hit.point.y - position.y, hit.point.z - position.z).scale(0.5),
    );
  }

  /** The lighthouse beam follows the pointer once it is dark. */
  private aimBeam(dt: number) {
    const { beam } = this.landmarks;
    const sway = this.reduced ? 0 : Math.sin(this.time * 0.4) * 0.12;
    const yaw = -0.55 - this.pointer.x * 1.15 + sway;
    const pitch = clamp(this.pointer.y * 0.35, -0.3, 0.35);
    beam.rotation.y = damp(beam.rotation.y, yaw, 3, dt);
    beam.children[0].rotation.x = damp(beam.children[0].rotation.x, -pitch, 3, dt);
  }

  // --------------------------------------------------------------------- Loop

  private tick = () => {
    const now = performance.now();
    if (!this.pacer.due(now)) return;
    const raw = (now - this.last) / 1000;
    this.last = now;
    const dt = Math.min(raw, 0.05);
    this.time += this.reduced ? 0 : dt;
    this.frame++;

    const driving = tour.get().mode === "drive";
    if (!driving) this.position.y = 0;
    const steer = driving ? this.drive(dt) : this.placeOnRoute(dt);
    const { night } = this.daylight;
    this.bus.root.position.copy(this.position);
    this.bus.root.rotation.y = this.yaw;
    this.bus.animate(dt, this.time, this.speed, steer, night);
    this.stepPhysics(dt);
    this.updateCamera(dt);

    focus.copy(this.position).lerp(this.target, driving ? 0 : 0.6).setY(0);
    this.daylight.update(this.hours, focus, this.camera.position);
    this.sea.time.value = this.time;
    this.sea.material.color.copy(this.daylight.sea);
    this.lamps.setNight(night);
    this.landmarks.update(this.reduced ? 0 : dt, night);
    this.drifters.update(this.time, focus);
    this.fireworks.update(this.time, dt);
    this.aimBeam(dt);
    this.onMove?.(this.position.x, this.position.z, this.yaw);

    if (this.pointerDirty) {
      this.pointerDirty = false;
      this.canvas.style.cursor = this.pick() ? "pointer" : "";
    }
    this.scheduleShadows();
    this.renderMirror();
    this.renderer.render(this.scene, this.camera);
    if (this.frame === 2) tour.set({ status: "ready" });
    if (now - this.started > 1500 && this.governor.sample(raw * 1000)) this.resize();
  };

  /** Redraws shadows only as often as the scene actually changes. */
  private scheduleShadows() {
    const moving =
      Math.abs(this.speed) > 0.05 ||
      this.loose.some(({ body }) => body.sleepState !== CANNON.Body.SLEEPING);
    const every = moving ? this.governor.quality.shadowEvery : 6;
    if (this.frame < 3 || this.frame % every === 0) this.renderer.shadowMap.needsUpdate = true;
  }

  /** The portfolio billboard shows the scene itself, billboard included. */
  private renderMirror() {
    if (this.frame % this.governor.quality.mirrorEvery) return;
    const [x, z] = STOPS[8].landmark;
    board.center.set(x, 7.5, z);
    if (this.eye.distanceToSquared(board.center) > 60 ** 2) return;
    this.camera.updateMatrixWorld();
    frustum.setFromProjectionMatrix(
      viewProjection.multiplyMatrices(this.camera.projectionMatrix, this.camera.matrixWorldInverse),
    );
    if (!frustum.intersectsSphere(board)) return;

    const [front, back] = this.mirror;
    this.mirrorCamera.position.copy(this.camera.position);
    this.mirrorCamera.quaternion.copy(this.camera.quaternion);
    this.renderer.setRenderTarget(back);
    this.renderer.render(this.scene, this.mirrorCamera);
    this.renderer.setRenderTarget(null);
    this.landmarks.screens.portfolio.map = back.texture;
    this.mirror = [back, front];
  }
}

const UP = new THREE.Vector3(0, 1, 0);
const goalEye = new THREE.Vector3();
const goalTarget = new THREE.Vector3();
const focus = new THREE.Vector3();
const probe = new THREE.Vector3();
const board = new THREE.Sphere(new THREE.Vector3(), 10);
const frustum = new THREE.Frustum();
const viewProjection = new THREE.Matrix4();

const angleDelta = (from: number, to: number) =>
  THREE.MathUtils.euclideanModulo(to - from + Math.PI, Math.PI * 2) - Math.PI;

function createFireworks() {
  const BURSTS = 9;
  const SPARKS = 70;
  const count = BURSTS * SPARKS;
  const positions = new Float32Array(count * 3).fill(-999);
  const colors = new Float32Array(count * 3);
  const velocity = new Float32Array(count * 3);
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  const material = new THREE.PointsMaterial({ size: 1.3, map: glowTexture(), vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const points = new THREE.Points(geometry, material);
  points.frustumCulled = false;
  points.visible = false;
  const origin = new THREE.Vector3();
  let start = -1;
  let fired = BURSTS;

  const burst = (n: number) => {
    const c = new THREE.Color().setHSL((n * 0.29) % 1, 0.9, 0.62);
    const cx = origin.x + (Math.random() - 0.5) * 40;
    const cy = 17 + Math.random() * 9;
    const cz = origin.z + (Math.random() - 0.5) * 40;
    for (let i = n * SPARKS; i < (n + 1) * SPARKS; i++) {
      const v = probe.randomDirection().multiplyScalar(7 + Math.random() * 4);
      v.toArray(velocity, i * 3);
      c.toArray(colors, i * 3);
      positions.set([cx, cy, cz], i * 3);
    }
  };

  return {
    points,
    start(time: number, at: THREE.Vector3) {
      origin.copy(at);
      start = time;
      fired = 0;
      positions.fill(-999);
      points.visible = true;
    },
    update(time: number, dt: number) {
      if (start < 0) return;
      while (fired < BURSTS && time - start > fired * 0.45) burst(fired++);
      for (let i = 0; i < count; i++) {
        velocity[i * 3 + 1] -= 4 * dt;
        for (let k = 0; k < 3; k++) {
          velocity[i * 3 + k] *= 1 - 0.7 * dt;
          positions[i * 3 + k] += velocity[i * 3 + k] * dt;
        }
      }
      for (let i = 0; i < count * 3; i++) colors[i] *= Math.exp(-0.9 * dt);
      geometry.attributes.position.needsUpdate = true;
      geometry.attributes.color.needsUpdate = true;
      if (time - start > 9) {
        start = -1;
        points.visible = false;
      }
    },
  };
}
