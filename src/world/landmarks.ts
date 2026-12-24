import * as THREE from "three";
import { skillGroups } from "@/data/skills";
import { projects } from "@/data/projects";
import { Builder, labelAtlas, labelTexture, lambert } from "./builder";
import { STOPS, type StopId } from "./route";
import type { Circle } from "./scenery";

export type Prop = {
  mesh: THREE.Mesh;
  half: THREE.Vector3;
  mass: number;
  name?: string;
};

const at = (id: StopId) => STOPS.find((s) => s.id === id)!.landmark;

/** Static landmarks, plus the loose props that take part in the physics simulation. */
export function createLandmarks() {
  const group = new THREE.Group();
  const obstacles: Circle[] = [];
  const props: Prop[] = [];
  const paint = lambert();
  // Shared by every window and lantern; brightened after sunset
  const lit = new THREE.MeshBasicMaterial({ color: "#3b4d5e" });

  const place = (id: StopId, solid: Builder, windows?: Builder) => {
    const [x, z] = at(id);
    const holder = new THREE.Group();
    holder.position.set(x, 0, z);
    holder.add(solid.mesh(paint));
    if (windows) holder.add(windows.mesh(lit, false));
    group.add(holder);
    return holder;
  };
  const wall = (id: StopId, half: number, r: number, dz = 0) => {
    const [x, z] = at(id);
    for (let dx = -half; dx <= half; dx += r) obstacles.push({ x: x + dx, z: z + dz, r });
  };
  const prop = (
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
    size: [number, number, number],
    position: [number, number, number],
    mass: number,
    name?: string,
  ) => {
    const mesh = new THREE.Mesh(geometry, material);
    mesh.castShadow = mesh.receiveShadow = true;
    mesh.position.set(...position);
    group.add(mesh);
    props.push({ mesh, half: new THREE.Vector3(...size).multiplyScalar(0.5), mass, name });
  };

  createLetters(prop, paint);
  createCrates(prop);

  // Kocaeli: the İzmit clock tower and a tour group with its guide
  {
    const solid = new Builder()
      .box(7, 0.5, 7, "#cfc6b2").box(6, 0.4, 6, "#ddd5c3", 0, 0.5)
      .box(4, 4, 4, "#f3ead6", 0, 0.9).box(4.6, 0.35, 4.6, "#c9b896", 0, 4.9)
      .box(3.2, 3.6, 3.2, "#f3ead6", 0, 5.2).box(3.8, 0.3, 3.8, "#c9b896", 0, 8.8)
      .box(2.7, 2.8, 2.7, "#f3ead6", 0, 9.1).box(3.3, 0.3, 3.3, "#c9b896", 0, 11.9)
      .add(new THREE.ConeGeometry(2.2, 3.4, 4), "#5b7f86", 0, 13.9, 0, { ry: Math.PI / 4 })
      .cyl(0.05, 0.05, 1.4, "#f6b90f", 0, 15.4);
    for (const r of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
      const s = Math.sin(r);
      const c = Math.cos(r);
      solid.box(1.3, 2.4, 0.2, "#8a7a5e", s * 2, 1, c * 2, { ry: r });
      solid.add(new THREE.CylinderGeometry(0.98, 0.98, 0.14, 20).rotateX(Math.PI / 2), "#3a3226", s * 1.38, 10.5, c * 1.38, { ry: r });
      solid.add(new THREE.CylinderGeometry(0.84, 0.84, 0.14, 20).rotateX(Math.PI / 2), "#fffdf5", s * 1.43, 10.5, c * 1.43, { ry: r });
      solid.add(new THREE.BoxGeometry(0.1, 0.62, 0.05).translate(0, 0.28, 0), "#2a241b", s * 1.53, 10.5, c * 1.53, { ry: r });
      solid.add(new THREE.BoxGeometry(0.1, 0.44, 0.05).rotateZ(-1.9).translate(0.2, -0.06, 0), "#2a241b", s * 1.53, 10.5, c * 1.53, { ry: r });
    }
    const windows = new Builder();
    for (const x of [-0.8, 0.8]) windows.box(0.6, 1.5, 0.1, "#fff", x, 6.2, 1.6);
    const shirts = ["#1f63b5", "#0c7a4b", "#f6b90f", "#7b4fa0", "#d86a8c", "#fbf3df"];
    shirts.forEach((shirt, i) => {
      const x = 5.2 + (i % 3) * 1.15 + (i > 2 ? 0.5 : 0);
      const z = 3.4 - Math.floor(i / 3) * 1.2;
      solid.cyl(0.3, 0.42, 1.25, shirt, x, 0, z, 8);
      solid.add(new THREE.SphereGeometry(0.32, 8, 6), "#e0ac82", x, 1.55, z);
    });
    // The guide, holding a flag up for the group
    solid.cyl(0.3, 0.42, 1.35, "#e8502f", 4.1, 0, 4.9, 8)
      .add(new THREE.SphereGeometry(0.33, 8, 6), "#e0ac82", 4.1, 1.65, 4.9)
      .cyl(0.04, 0.04, 2.6, "#5b3b22", 4.55, 0.9, 4.9, 5)
      .box(1, 0.6, 0.05, "#f6b90f", 5.05, 2.85, 4.9);
    place("kocaeli", solid, windows);
    wall("kocaeli", 1.5, 3);
  }

  // Anadolu University: campus building wearing a graduation cap
  {
    const solid = new Builder()
      .box(18, 0.4, 9, "#cfc6b2").box(17, 0.4, 8, "#ddd5c3", 0, 0.4)
      .box(15, 5.6, 5.5, "#e9d9bd", 0, 0.8, -0.8).box(16, 0.7, 7.4, "#fbf3df", 0, 6.4)
      .box(16.4, 0.3, 7.8, "#b9552f", 0, 7.1);
    for (let i = 0; i < 6; i++) solid.cyl(0.36, 0.44, 5.6, "#fffaf0", -6.5 + i * 2.6, 0.8, 2.9, 10);
    solid.cyl(1.9, 2.1, 1.5, "#22314a", 0, 7.4, 0, 14)
      .box(5.4, 0.3, 5.4, "#22314a", 0, 8.9, 0, { ry: Math.PI / 4 })
      .cyl(0.25, 0.25, 0.25, "#f6b90f", 0, 9.2)
      .box(2.6, 0.08, 0.12, "#f6b90f", 1.3, 9.22, 0.3)
      .box(0.14, 1.7, 0.14, "#f6b90f", 2.6, 7.6, 0.3);
    const windows = new Builder().box(1.6, 3, 0.1, "#fff", 0, 0.8, 1.98);
    for (const x of [-5.2, -2.6, 2.6, 5.2]) windows.box(1.3, 2.4, 0.1, "#fff", x, 2.2, 1.98);
    place("anadolu", solid, windows);
    wall("anadolu", 6, 4);
  }

  // ETSTur: seaside hotel with a pool
  {
    const solid = new Builder().box(15, 0.4, 7, "#ddd5c3", 0, 0, -2);
    const windows = new Builder();
    for (let f = 0; f < 5; f++) {
      const y = 0.4 + f * 2.2;
      solid.box(13, 2, 5, "#fbf3df", 0, y, -2).box(13.6, 0.2, 6.6, f % 2 ? "#f3c98b" : "#e8894a", 0, y + 2, -1.6);
      for (let c = 0; c < 5; c++) {
        windows.box(1.5, 1.35, 0.1, "#fff", -4.8 + c * 2.4, y + 0.25, 0.52);
        if (f) solid.box(1.9, 0.55, 0.1, "#7fb8c2", -4.8 + c * 2.4, y, 1.62);
      }
    }
    solid.box(6, 1.4, 0.4, "#c8431f", 0, 11.6, 0);
    solid.box(8, 0.35, 4.4, "#fffaf0", 12, 0, 1.5).box(7.2, 0.1, 3.6, "#49bcd0", 12, 0.32, 1.5);
    for (const [x, z, c] of [[8.6, 5.2, "#e8502f"], [12, 5.2, "#f6b90f"], [15.4, 5.2, "#1f63b5"]] as const) {
      solid.cyl(0.05, 0.05, 2, "#fff", x, 0, z, 5).add(new THREE.ConeGeometry(1.3, 0.6, 8), c, x, 2.2, z);
    }
    for (const x of [-9.4, 8]) {
      solid.cyl(0.18, 0.3, 5, "#9a7148", x, 0, 0, 6);
      for (let i = 0; i < 7; i++) {
        solid.add(new THREE.ConeGeometry(0.42, 3, 4).rotateX(Math.PI / 2).translate(0, 0, 1.3).rotateX(0.4), "#4c8053", x, 5.1, 0, { ry: (i / 7) * 6.28 });
      }
    }
    const holder = place("etstur", solid, windows);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 1.2), new THREE.MeshBasicMaterial({ map: labelTexture("OTEL ★★★★★", "#c8431f", 640, 137) }));
    sign.position.set(0, 12.3, 0.22);
    holder.add(sign);
    wall("etstur", 6, 3, -2);
    wall("etstur", 0, 3.4, 1.5);
    const [x, z] = at("etstur");
    obstacles.push({ x: x + 10, z: z + 1.5, r: 2.6 }, { x: x + 14, z: z + 1.5, r: 2.6 });
    const cases: [string, number, number, number][] = [["#c8431f", -6.5, 0.6, 5], ["#1f63b5", -5.2, 0.6, 5.4], ["#0c7a4b", -6, 1.85, 5.1], ["#f6b90f", -4, 0.6, 4.8]];
    for (const [color, dx, y, dz] of cases) {
      const g = new Builder().add(new THREE.BoxGeometry(1.1, 1, 0.6), color).add(new THREE.BoxGeometry(1.12, 0.1, 0.62), "#3a3226").add(new THREE.BoxGeometry(0.4, 0.15, 0.1), "#3a3226", 0, 0.55, 0).geometry();
      prop(g, paint, [1.1, 1.2, 0.6], [x + dx, y, z + dz], 2);
    }
  }

  // Mercanlar Otomotiv: service garage with turning gears and a build server
  const gears: THREE.Mesh[] = [];
  {
    const solid = new Builder()
      .box(18, 0.25, 11, "#b9b7b0", 0, 0, 1)
      .box(15, 5.6, 6.5, "#2c4a66", 0, 0.25, -1.5).box(15.6, 0.5, 7.2, "#f6b90f", 0, 5.8, -1.5)
      .box(2, 3.2, 1, "#20262e", 9, 0.25, 0.4);
    const windows = new Builder();
    for (const x of [-4.4, 0.6]) {
      solid.box(4.2, 4.3, 0.2, "#e9e4d6", x, 0.25, 1.8);
      for (let i = 0; i < 5; i++) solid.box(4.2, 0.07, 0.24, "#a9a598", x, 0.9 + i * 0.75, 1.82);
      windows.box(3.4, 0.6, 0.3, "#fff", x, 3.1, 1.8);
    }
    windows.box(2, 2, 0.1, "#fff", 5.2, 2.2, 1.8);
    for (let i = 0; i < 6; i++) windows.box(1.5, 0.12, 0.1, "#fff", 9, 0.7 + i * 0.42, 0.92);
    for (const [x, n] of [[-9, 4], [-10.6, 2]]) {
      for (let i = 0; i < n; i++) {
        solid.add(new THREE.TorusGeometry(0.55, 0.26, 6, 12).rotateX(Math.PI / 2), "#2b2f34", x, 0.5 + i * 0.52, 2.4);
      }
    }
    const holder = place("mercanlar", solid, windows);
    for (const [x, y, r, teeth] of [[-2.4, 8.4, 1.9, 12], [1.35, 9.2, 1.4, 9]]) {
      const shape = new THREE.Shape();
      for (let i = 0; i < teeth * 4; i++) {
        const a = (i / (teeth * 4)) * Math.PI * 2;
        const q = i % 4 < 2 ? r + 0.38 : r;
        if (i) shape.lineTo(Math.cos(a) * q, Math.sin(a) * q);
        else shape.moveTo(Math.cos(a) * q, Math.sin(a) * q);
      }
      shape.holes.push(new THREE.Path().absarc(0, 0, r * 0.42, 0, Math.PI * 2, true));
      const g = new Builder().add(new THREE.ExtrudeGeometry(shape, { depth: 0.6, bevelEnabled: false }), "#e8502f").mesh(paint);
      g.position.set(x, y, -0.6);
      g.userData.speed = (x < 0 ? 1 : -12 / 9) * 0.5;
      holder.add(g);
      gears.push(g);
    }
    wall("mercanlar", 7, 3.4, -1.5);
    const [x, z] = at("mercanlar");
    const cone = new Builder().add(new THREE.CylinderGeometry(0.08, 0.42, 1.1, 10), "#e8502f").add(new THREE.CylinderGeometry(0.2, 0.29, 0.28, 10), "#fff").add(new THREE.BoxGeometry(1, 0.1, 1), "#e8502f", 0, -0.55, 0).geometry();
    for (let i = 0; i < 6; i++) prop(cone.clone(), paint, [0.9, 1.2, 0.9], [x - 7 + i * 2.8, 0.85, z + 5.6], 1);
  }

  // Projects: roadside billboards showing the real screenshots
  const screens = {} as Record<string, THREE.MeshBasicMaterial>;
  const loader = new THREE.TextureLoader();
  projects.forEach((project, i) => {
    const id = project.key as StopId;
    const w = 17;
    const h = 8.9;
    const solid = new Builder()
      .box(w + 0.9, h + 0.9, 0.5, "#22314a", 0, 2.6, -0.3)
      .box(w + 0.9, 0.14, 1.4, "#7a8794", 0, 2.4, 0.6);
    for (const x of [-5.5, 5.5]) solid.cyl(0.32, 0.4, 3, "#7a8794", x, 0, -0.3, 8);
    const windows = new Builder();
    for (const x of [-6, -2, 2, 6]) {
      solid.box(0.08, 0.08, 1.7, "#7a8794", x, h + 3.7, 0.6);
      windows.box(1.1, 0.16, 0.35, "#fff", x, h + 3.55, 1.4);
    }
    const holder = place(id, solid, windows);
    const material = new THREE.MeshBasicMaterial({ color: project.image ? "#fff" : "#22314a", fog: false });
    if (project.image) {
      loader.load(`/_next/image?url=${encodeURIComponent(project.image)}&w=1200&q=75`, (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = 8;
        // Cover the board without distorting the screenshot
        const image = texture.image as HTMLImageElement;
        const ratio = image.width / image.height / (w / h);
        if (ratio > 1) texture.repeat.x = 1 / ratio;
        else {
          texture.repeat.y = ratio;
          texture.offset.y = 1 - ratio;
        }
        material.map = texture;
        material.needsUpdate = true;
      });
    }
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
    screen.position.set(0, 2.6 + 0.45 + h / 2, 0);
    holder.add(screen);
    holder.rotation.y = i % 2 ? 0.1 : -0.1;
    screens[id] = material;
    wall(id, 6, 1.5);
  });

  // Contact: lighthouse, jetty and mailbox
  const beam = new THREE.Group();
  const beamMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    uniforms: { power: { value: 0 } },
    vertexShader: `varying float v; void main(){ v = uv.y; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
    fragmentShader: `varying float v; uniform float power; void main(){ gl_FragColor = vec4(1., .86, .55, pow(v, 1.6) * .34 * power); }`,
  });
  {
    const solid = new Builder().cyl(4.4, 5.2, 1.2, "#b9b3a4", 0, 0, 0, 9);
    const radius = (y: number) => 2.3 - y * 0.09;
    for (let i = 0; i < 6; i++) {
      solid.cyl(radius((i + 1) * 2), radius(i * 2), 2, i % 2 ? "#d8432b" : "#fffaf0", 0, 1.2 + i * 2, 0, 16);
    }
    solid.cyl(2, 1.7, 0.4, "#22314a", 0, 13.2, 0, 16).cyl(1.7, 1.7, 0.3, "#22314a", 0, 15.3, 0, 16)
      .add(new THREE.ConeGeometry(1.75, 1.3, 16), "#d8432b", 0, 16.2, 0);
    for (let i = 0; i < 6; i++) solid.box(0.12, 1.8, 0.12, "#22314a", Math.cos(i * 1.047) * 1.2, 13.5, Math.sin(i * 1.047) * 1.2);
    // Mailbox beside the road
    solid.box(0.25, 1.6, 0.25, "#7a5636", -7.6, 0, 4.2).box(1, 0.8, 1.7, "#1f63b5", -7.6, 1.6, 4.2)
      .box(0.08, 0.8, 0.12, "#e8502f", -7, 2.1, 4.4).box(0.12, 0.25, 0.5, "#e8502f", -7, 2.8, 4.6);
    for (let i = 0; i < 12; i++) solid.box(3.4, 0.2, 0.9, i % 2 ? "#a47a4e" : "#96703f", 4 + i, 0.1, 6, { ry: Math.PI / 2 });
    const windows = new Builder().cyl(0.9, 0.9, 1.6, "#fff", 0, 13.6, 0, 12).box(0.8, 1.7, 0.2, "#fff", -0.6, 1.3, 2.2);
    const holder = place("contact", solid, windows);
    const cone = new THREE.Mesh(
      new THREE.CylinderGeometry(0.5, 7, 70, 24, 1, true).translate(0, -35, 0).rotateX(-Math.PI / 2),
      beamMaterial,
    );
    beam.position.y = 14.4;
    beam.add(cone);
    holder.add(beam);
    wall("contact", 0, 4.8);
  }

  const dark = new THREE.Color("#3b4d5e");
  const bright = new THREE.Color("#ffd98a");
  return {
    group,
    obstacles,
    props,
    screens,
    beam,
    update(dt: number, night: number) {
      gears.forEach((g) => (g.rotation.z += g.userData.speed * dt));
      lit.color.copy(dark).lerp(bright, THREE.MathUtils.smoothstep(night, 0.05, 0.6));
      beamMaterial.uniforms.power.value = night;
    },
  };
}

type AddProp = (
  geometry: THREE.BufferGeometry,
  material: THREE.Material,
  size: [number, number, number],
  position: [number, number, number],
  mass: number,
  name?: string,
) => void;

/** Bakes the bright face and dark side of an extrusion into vertex colours. */
function twoTone(g: THREE.ExtrudeGeometry) {
  const colors = new Float32Array(g.attributes.position.count * 3);
  for (const { start, count, materialIndex } of g.groups) {
    const c = new THREE.Color(materialIndex ? "#a83219" : "#e8502f");
    for (let i = start; i < start + count; i++) c.toArray(colors, i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.clearGroups();
  return g;
}

/** Free-standing "ATİLLA" letters. The dot of the İ is a separate loose block. */
function createLetters(prop: AddProp, paint: THREE.Material) {
  const h = 5.8;
  const depth = 1.7;
  const glyphs: Record<string, { w: number; points: number[][]; hole?: number[][] }> = {
    A: {
      w: 4.9,
      points: [[0, 0], [0.33, 1], [0.67, 1], [1, 0], [0.71, 0], [0.65, 0.2], [0.35, 0.2], [0.29, 0]],
      hole: [[0.42, 0.42], [0.5, 0.74], [0.58, 0.42]],
    },
    T: { w: 4.1, points: [[0.33, 0], [0.33, 0.75], [0, 0.75], [0, 1], [1, 1], [1, 0.75], [0.67, 0.75], [0.67, 0]] },
    I: { w: 1.5, points: [[0, 0], [0, 1], [1, 1], [1, 0]] },
    L: { w: 3.5, points: [[0, 0], [0, 1], [0.41, 1], [0.41, 0.25], [1, 0.25], [1, 0]] },
  };
  const word = [..."ATILLA"];
  const gap = 0.5;
  const total = word.reduce((sum, c) => sum + glyphs[c].w + gap, -gap);
  const [cx, cz] = at("hero");
  let x = cx - total / 2;
  for (const c of word) {
    const { w, points, hole } = glyphs[c];
    const scaled = (p: number[][]) => p.map(([a, b]) => new THREE.Vector2(a * w, b * h));
    const shape = new THREE.Shape(scaled(points));
    if (hole) shape.holes.push(new THREE.Path(scaled(hole)));
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(-w / 2, -h / 2, -depth / 2);
    prop(new Builder().add(twoTone(g), null).geometry(), paint, [w, h, depth], [x + w / 2, h / 2 + 0.01, cz], 7);
    if (c === "I") {
// The dot gets its own colour, otherwise it blends into the stem it rests on
      const dot = new Builder().add(new THREE.BoxGeometry(1.5, 1.1, depth), "#f6b90f").geometry();
      prop(dot, paint, [1.5, 1.1, depth], [x + w / 2, h + 0.57, cz], 2);
    }
    x += w + gap;
  }
}

/** One crate per skill, stacked as a 6-5-4-3-2 pyramid. */
function createCrates(prop: AddProp) {
  const [cx, cz] = at("about");
  const skills = skillGroups.flatMap((g) => g.skills.map((name) => ({ name, color: g.color })));
  const size: [number, number, number] = [2.75, 1.55, 1.7];
  const atlas = labelAtlas(skills);
  const material = new THREE.MeshLambertMaterial({ map: atlas.texture });
  let i = 0;
  for (let row = 0; row < 5; row++) {
    const columns = 6 - row;
    for (let c = 0; c < columns; c++, i++) {
      prop(atlas.box(i, size), material, size,
        [cx + (c - (columns - 1) / 2) * 2.85, 0.785 + row * 1.56, cz], 1.4, skills[i].name);
    }
  }
}
