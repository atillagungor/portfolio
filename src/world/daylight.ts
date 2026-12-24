import * as THREE from "three";

type Key = {
  at: number;
  top: string;
  horizon: string;
  sun: string;
  sunPower: number;
  ambient: string;
  bounce: string;
  ambientPower: number;
  sea: string;
  dir: [number, number, number];
  night: number;
};

/** Lighting keyframes; `at` is a position on the route measured in stops. */
const KEYS: Key[] = [
  { at: 0, top: "#5aa3cf", horizon: "#ffd9b0", sun: "#ffd2a0", sunPower: 3, ambient: "#cfe4f5", bounce: "#c9a27c", ambientPower: 1.9, sea: "#3f9fb0", dir: [0.75, 0.5, 0.6], night: 0 },
  { at: 1.5, top: "#2f8fd6", horizon: "#d3eefa", sun: "#fff1d6", sunPower: 3.4, ambient: "#d8edff", bounce: "#a9b87a", ambientPower: 1.9, sea: "#1f93b5", dir: [0.45, 0.9, 0.6], night: 0 },
  { at: 3.5, top: "#2583cf", horizon: "#d9f0f5", sun: "#fff3dc", sunPower: 3.4, ambient: "#d8edff", bounce: "#a9b87a", ambientPower: 1.9, sea: "#1b8fb3", dir: [-0.3, 0.95, 0.6], night: 0 },
  { at: 5, top: "#4a86bd", horizon: "#ffe0a6", sun: "#ffd08a", sunPower: 3.2, ambient: "#d6def0", bounce: "#c79d62", ambientPower: 1.8, sea: "#2d86a3", dir: [-0.8, 0.5, 0.45], night: 0.05 },
  { at: 6, top: "#4d5a9c", horizon: "#ff9d5c", sun: "#ff9a55", sunPower: 2.8, ambient: "#c9b6d8", bounce: "#b5744f", ambientPower: 1.7, sea: "#3c6d95", dir: [-0.85, 0.26, -0.1], night: 0.35 },
  { at: 7, top: "#2e3470", horizon: "#f0705a", sun: "#ff7a50", sunPower: 1.8, ambient: "#a69ad0", bounce: "#7d4f55", ambientPower: 1.5, sea: "#34507f", dir: [-0.8, 0.2, -0.5], night: 0.7 },
  { at: 8, top: "#141b45", horizon: "#6a4a7c", sun: "#93a5e8", sunPower: 1, ambient: "#7f8fd0", bounce: "#3a3a5c", ambientPower: 1.35, sea: "#22366a", dir: [0.3, 0.7, 0.6], night: 1 },
  { at: 9, top: "#070d28", horizon: "#27376b", sun: "#9fb4f0", sunPower: 1.1, ambient: "#6f84c8", bounce: "#2a3252", ambientPower: 1.25, sea: "#142a55", dir: [0.4, 0.8, 0.5], night: 1 },
];

export class Daylight {
  readonly sun = new THREE.DirectionalLight();
  readonly hemi = new THREE.HemisphereLight();
  readonly fog = new THREE.Fog("#fff", 75, 330);
  readonly sea = new THREE.Color();
  readonly dir = new THREE.Vector3();
  night = 0;
  readonly dome: THREE.Mesh<THREE.SphereGeometry, THREE.ShaderMaterial>;

  constructor(scene: THREE.Scene, shadowSize: number) {
    this.dome = new THREE.Mesh(
      new THREE.SphereGeometry(500, 32, 20),
      new THREE.ShaderMaterial({
        side: THREE.BackSide,
        depthWrite: false,
        uniforms: {
          top: { value: new THREE.Color() },
          horizon: { value: new THREE.Color() },
          glow: { value: new THREE.Color() },
          dir: { value: new THREE.Vector3() },
          night: { value: 0 },
        },
        vertexShader: `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
        fragmentShader: `
          varying vec3 vDir; uniform vec3 top, horizon, glow, dir; uniform float night;
          float hash(vec3 p){ return fract(sin(dot(p, vec3(12.98,78.23,37.71))) * 43758.54); }
          void main(){
            vec3 d = normalize(vDir);
            vec3 c = mix(horizon, top, pow(smoothstep(-.02, .55, d.y), .65));
            float s = max(dot(d, normalize(dir)), 0.);
            c += glow * (pow(s, 10.) * .22 + smoothstep(.9985, .9992, s) * .9);
            vec3 cell = floor(d * 130.);
            float star = step(.9972, hash(cell)) * smoothstep(.5, .1, length(fract(d * 130.) - .5));
            c += star * smoothstep(.55, 1., night) * smoothstep(.03, .3, d.y);
            gl_FragColor = vec4(c, 1.);
            #include <colorspace_fragment>
          }`,
      }),
    );
    // Drawn after the solid scene, so only the visible part of the sky is shaded
    this.dome.renderOrder = 1;
    this.dome.frustumCulled = false;

    this.sun.castShadow = true;
    this.sun.shadow.mapSize.setScalar(shadowSize);
    this.sun.shadow.normalBias = 0.12;
    this.sun.shadow.bias = -0.0004;
    Object.assign(this.sun.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 220 });

    scene.fog = this.fog;
    scene.add(this.dome, this.sun, this.sun.target, this.hemi);
  }

  update(position: number, focus: THREE.Vector3, camera: THREE.Vector3) {
    let i = 0;
    while (i < KEYS.length - 2 && KEYS[i + 1].at < position) i++;
    const a = KEYS[i];
    const b = KEYS[i + 1];
    const t = THREE.MathUtils.clamp((position - a.at) / (b.at - a.at), 0, 1);
    const mix = (target: THREE.Color, from: string, to: string) =>
      target.set(from).lerp(scratch.set(to), t);
    const { lerp } = THREE.MathUtils;
    const u = this.dome.material.uniforms;

    mix(u.top.value, a.top, b.top);
    mix(u.horizon.value, a.horizon, b.horizon);
    mix(this.sun.color, a.sun, b.sun);
    mix(this.hemi.color, a.ambient, b.ambient);
    mix(this.hemi.groundColor, a.bounce, b.bounce);
    mix(this.sea, a.sea, b.sea);
    this.sun.intensity = lerp(a.sunPower, b.sunPower, t);
    this.hemi.intensity = lerp(a.ambientPower, b.ambientPower, t);
    this.night = lerp(a.night, b.night, t);
    this.dir.set(...a.dir).lerp(to.set(...b.dir), t).normalize();
    this.fog.color.copy(u.horizon.value);
    u.glow.value.copy(this.sun.color);
    u.dir.value.copy(this.dir);
    u.night.value = this.night;

    this.dome.position.copy(camera);
    this.sun.target.position.copy(focus);
    this.sun.position.copy(focus).addScaledVector(this.dir, 100);
  }
}

const scratch = new THREE.Color();
const to = new THREE.Vector3();
