import * as THREE from "three";
import { Builder, lambert, seeded } from "./builder";
import { STOPS, WAYPOINTS, coast } from "./route";

export type Circle = { x: number; z: number; r: number };

export const createRoute = () =>
  new THREE.CatmullRomCurve3(
    WAYPOINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
    false,
    "catmullrom",
    0.5,
  );

const groundHeight = (x: number, z: number) => {
  const c = coast(x, z);
  return c >= 0.15 ? 0 : -Math.min(((0.15 - c) / 0.15) ** 1.3 * 1.6, 9);
};

export function createIsland() {
  const plane = new THREE.PlaneGeometry(280, 190, 112, 76).rotateX(-Math.PI / 2).translate(0, 0, -6);
  const rand = seeded(7);
  const p = plane.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) + (rand() - 0.5) * 1.3;
    const z = p.getZ(i) + (rand() - 0.5) * 1.3;
    p.setXYZ(i, x, groundHeight(x, z), z);
  }
  const g = plane.toNonIndexed();
  const v = g.attributes.position;
  const colors = new Float32Array(v.count * 3);
  const grass = ["#8fb863", "#86b05c", "#9abf69", "#a4c26c"].map((c) => new THREE.Color(c));
  const sand = ["#efd9a7", "#e8cf9a"].map((c) => new THREE.Color(c));
  for (let i = 0; i < v.count; i += 3) {
    const x = (v.getX(i) + v.getX(i + 1) + v.getX(i + 2)) / 3;
    const z = (v.getZ(i) + v.getZ(i + 1) + v.getZ(i + 2)) / 3;
    const patch = Math.sin(x * 0.09) + Math.cos(z * 0.13 + x * 0.04) + rand() * 1.4;
    const set = coast(x, z) + (rand() - 0.5) * 0.03 < 0.17 ? sand : grass;
    const c = set[Math.abs(Math.floor(patch * 1.2 + 2)) % set.length];
    for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  g.deleteAttribute("uv");
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, lambert());
  mesh.receiveShadow = true;
  return mesh;
}

export function createSea() {
  const time = { value: 0 };
  const material = new THREE.MeshPhongMaterial({ flatShading: true, shininess: 60, specular: "#556677" });
  material.onBeforeCompile = (shader) => {
    shader.uniforms.time = time;
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float time;")
      .replace(
        "#include <begin_vertex>",
        `vec3 transformed = position;
         transformed.y += sin(position.x * .16 + time * .9) * .22 + sin(position.z * .21 - time * .7 + position.x * .07) * .24;`,
      );
  };
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(760, 760, 104, 104).rotateX(-Math.PI / 2),
    material,
  );
  mesh.position.y = -1.35;
  return { mesh, material, time };
}

function ribbon(curve: THREE.CatmullRomCurve3, half: number, y: number, color: string) {
  const steps = 420;
  const position: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i++) {
    const p = curve.getPointAt(i / steps);
    const t = curve.getTangentAt(i / steps);
    position.push(p.x + t.z * half, y, p.z - t.x * half, p.x - t.z * half, y, p.z + t.x * half);
    if (i < steps) {
      const a = i * 2;
      index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(position, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ color, side: THREE.DoubleSide }));
  mesh.receiveShadow = true;
  return mesh;
}

export function createRoad(curve: THREE.CatmullRomCurve3) {
  const group = new THREE.Group();
  group.add(ribbon(curve, 3.5, 0.04, "#dcc795"), ribbon(curve, 2.7, 0.08, "#4b5058"));

  const count = Math.floor(curve.getLength() / 4);
  const dashes = new THREE.InstancedMesh(
    new THREE.BoxGeometry(0.2, 0.02, 1.7),
    new THREE.MeshLambertMaterial({ color: "#fff6dd" }),
    count,
  );
  const dummy = new THREE.Object3D();
  for (let i = 0; i < count; i++) {
    const u = (i + 0.5) / count;
    const t = curve.getTangentAt(u);
    dummy.position.copy(curve.getPointAt(u)).setY(0.1);
    dummy.rotation.y = Math.atan2(t.x, t.z);
    dummy.updateMatrix();
    dashes.setMatrixAt(i, dummy.matrix);
  }
  dashes.receiveShadow = true;
  group.add(dashes);
  return group;
}

/** Keeps greenery off the road, the landmarks and every camera sight line. */
function isClear(x: number, z: number, road: THREE.Vector3[]) {
  if (coast(x, z) < 0.2) return false;
  if (road.some((p) => (p.x - x) ** 2 + (p.z - z) ** 2 < 36)) return false;
  return !STOPS.some(({ road: [rx, rz], landmark: [lx, lz], camera }) => {
    const inView = Math.abs(x - rx) < 19 && z < rz + camera[2] + 3 && z > lz - 7;
    return inView || (x - lx) ** 2 + (z - lz) ** 2 < 150;
  });
}

export function createTrees(curve: THREE.CatmullRomCurve3) {
  const group = new THREE.Group();
  const obstacles: Circle[] = [];
  const road = curve.getSpacedPoints(220);
  const rand = seeded(42);

  const cypress = new Builder()
    .cyl(0.16, 0.22, 1, "#7a5636")
    .add(new THREE.ConeGeometry(0.95, 5.6, 7), "#3f7048", 0, 3.6, 0)
    .add(new THREE.ConeGeometry(0.8, 2.4, 7), "#4c8053", 0, 1.9, 0)
    .geometry();
  const olive = new Builder()
    .cyl(0.2, 0.32, 1.7, "#7a5636")
    .add(new THREE.IcosahedronGeometry(1.5, 0), "#6f9a55", 0, 2.7, 0)
    .add(new THREE.IcosahedronGeometry(1.05, 0), "#7faa60", 0.9, 2.3, 0.4)
    .add(new THREE.IcosahedronGeometry(0.9, 0), "#628d4c", -0.8, 2.4, -0.4)
    .geometry();
  const rock = new Builder().add(new THREE.DodecahedronGeometry(0.8, 0), "#b9b3a4", 0, 0.3, 0).geometry();

  const material = lambert();
  const dummy = new THREE.Object3D();
  for (const [geometry, total, radius] of [
    [cypress, 150, 0.7],
    [olive, 120, 0.9],
    [rock, 50, 0.8],
  ] as const) {
    const mesh = new THREE.InstancedMesh(geometry, material, total);
    let placed = 0;
    for (let tries = 0; tries < 9000 && placed < total; tries++) {
      const x = (rand() - 0.5) * 220;
      const z = (rand() - 0.5) * 130 - 6;
      if (!isClear(x, z, road)) continue;
      const scale = 0.75 + rand() * 0.65;
      dummy.position.set(x, 0, z);
      dummy.rotation.y = rand() * 6.28;
      dummy.scale.setScalar(scale);
      dummy.updateMatrix();
      mesh.setMatrixAt(placed++, dummy.matrix);
      obstacles.push({ x, z, r: radius * scale });
    }
    mesh.count = placed;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return { group, obstacles };
}

export function createMountains() {
  const b = new Builder();
  const obstacles: Circle[] = [];
  const rand = seeded(3);
  for (const [x, z, r, h] of [
    [-74, -64, 15, 20], [-52, -72, 19, 31], [-24, -76, 17, 25], [6, -74, 20, 35],
    [30, -78, 16, 23], [54, -70, 17, 27], [73, -62, 11, 14],
  ]) {
    const g = new THREE.ConeGeometry(r, h, 9, 5).toNonIndexed();
    const p = g.attributes.position;
    const shift = new Map<string, number>();
    const colors = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      const key = `${p.getX(i).toFixed(1)}|${p.getY(i).toFixed(1)}|${p.getZ(i).toFixed(1)}`;
      if (!shift.has(key)) shift.set(key, 0.82 + rand() * 0.4);
      const s = shift.get(key)!;
      p.setXYZ(i, p.getX(i) * s, p.getY(i) + (s - 1) * h * 0.12, p.getZ(i) * s);
    }
    for (let i = 0; i < p.count; i += 3) {
      const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3 / h + 0.5;
      const c = new THREE.Color(y > 0.72 && h > 22 ? "#fbf8f0" : y > 0.3 ? "#a89a88" : "#7fa05c");
      c.offsetHSL(0, 0, (rand() - 0.5) * 0.04);
      for (let k = 0; k < 3; k++) c.toArray(colors, (i + k) * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    g.computeVertexNormals();
    b.add(g, null, x, h / 2 - 1.5, z);
    obstacles.push({ x, z, r: r * 0.95 });
  }
  return { mesh: b.mesh(lambert()), obstacles };
}

export function glowTexture() {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 64;
  const ctx = canvas.getContext("2d")!;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.25, "rgba(255,255,255,.45)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(canvas);
}

/** Street lamps whose glow is faked with additive sprites instead of real lights. */
export function createLamps(curve: THREE.CatmullRomCurve3, glow: THREE.Texture) {
  const group = new THREE.Group();
  const obstacles: Circle[] = [];
  const poles = new Builder();
  const heads: number[] = [];
  const pools: THREE.Vector3[] = [];
  const count = Math.floor(curve.getLength() / 13);
  for (let i = 1; i < count; i++) {
    const p = curve.getPointAt(i / count);
    const t = curve.getTangentAt(i / count);
    // Always on the inland side of the road, away from the camera
    const side = t.x >= 0 ? 1 : -1;
    const nx = t.z * side;
    const nz = -t.x * side;
    const x = p.x + nx * 4.3;
    const z = p.z + nz * 4.3;
    if (STOPS.some((s) => Math.hypot(s.road[0] - p.x, s.road[1] - p.z) < 12)) continue;
    poles.cyl(0.08, 0.13, 4.6, "#3d4650", x, 0, z, 6);
    poles.box(0.5, 0.18, 0.5, "#3d4650", x - nx * 0.5, 4.5, z - nz * 0.5);
    heads.push(x - nx * 0.5, 4.4, z - nz * 0.5);
    pools.push(new THREE.Vector3(x - nx * 2, 0.14, z - nz * 2));
    obstacles.push({ x, z, r: 0.3 });
  }
  const headGeometry = new THREE.BufferGeometry();
  headGeometry.setAttribute("position", new THREE.Float32BufferAttribute(heads, 3));
  const shared = {
    map: glow,
    color: "#ffc873",
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
  };
  const halo = new THREE.PointsMaterial({ ...shared, size: 4.5 });
  const pool = new THREE.MeshBasicMaterial(shared);
  const discs = new THREE.InstancedMesh(new THREE.PlaneGeometry(13, 13).rotateX(-Math.PI / 2), pool, pools.length);
  pools.forEach((p, i) => discs.setMatrixAt(i, new THREE.Matrix4().setPosition(p)));
  discs.frustumCulled = false;
  group.add(poles.mesh(lambert()), new THREE.Points(headGeometry, halo), discs);
  return {
    group,
    obstacles,
    setNight(n: number) {
      halo.opacity = n;
      pool.opacity = n * 0.42;
    },
  };
}

/** Hot-air balloons, sailing boats and gulls. */
export function createDrifters() {
  const group = new THREE.Group();
  const material = lambert();
  const balloons = [
    [-88, 34, -46, "#e8502f", "#fbf3df"], [-30, 41, -62, "#f6b90f", "#1f63b5"],
    [20, 30, -30, "#0c7a4b", "#fbf3df"], [66, 38, -58, "#c8431f", "#f6b90f"], [-8, 48, -95, "#1f63b5", "#fbf3df"],
  ].map(([x, y, z, a, c], i) => {
    const b = new Builder();
    for (let k = 0; k < 12; k++) {
      b.add(
        new THREE.SphereGeometry(4, 1, 9, (k * Math.PI) / 6, Math.PI / 6, 0, Math.PI * 0.82),
        (k % 2 ? a : c) as string,
      );
    }
    b.cyl(1.9, 0.8, 1.9, a as string, 0, -5, 0, 12).box(1.1, 0.9, 1.1, "#8a5a33", 0, -7, 0);
    for (const [dx, dz] of [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]]) {
      b.box(0.05, 1.4, 0.05, "#5b3b22", dx, -6.2, dz);
    }
    const mesh = b.mesh(material, false);
    mesh.position.set(x as number, y as number, z as number);
    mesh.userData = { y, phase: i * 1.7 };
    group.add(mesh);
    return mesh;
  });

  const boats = [[-105, 66], [40, 74], [128, -20]].map(([x, z], i) => {
    const mesh = new Builder()
      .box(1.8, 0.8, 5, "#fbf3df", 0, 0, 0)
      .box(1.4, 0.3, 4.2, "#8a5a33", 0, 0.75, 0)
      .cyl(0.08, 0.08, 7, "#5b3b22", 0, 0.8, 0.3, 5)
      .add(new THREE.ConeGeometry(2.2, 5.6, 3).scale(0.1, 1, 1), "#fffaf0", 0, 4.6, -0.8)
      .mesh(material);
    mesh.position.set(x, -1.2, z);
    mesh.rotation.y = 1.2 + i;
    group.add(mesh);
    return mesh;
  });

  const wing = new THREE.BufferGeometry();
  wing.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.25, 0, 0, -0.25, 1.3, 0, -0.1], 3));
  const gullMaterial = new THREE.MeshBasicMaterial({ color: "#fff", side: THREE.DoubleSide });
  const gulls = Array.from({ length: 9 }, (_, i) => {
    const bird = new THREE.Group();
    const right = new THREE.Mesh(wing, gullMaterial);
    const left = new THREE.Mesh(wing, gullMaterial);
    left.scale.x = -1;
    bird.add(left, right);
    bird.userData = { left, right, phase: i * 0.7, r: 16 + (i % 4) * 7 };
    group.add(bird);
    return bird;
  });

  return {
    group,
    update(time: number, focus: THREE.Vector3) {
      balloons.forEach((m) => {
        m.position.y = m.userData.y + Math.sin(time * 0.35 + m.userData.phase) * 1.6;
        m.rotation.y = time * 0.05 + m.userData.phase;
      });
      boats.forEach((m, i) => {
        m.rotation.z = Math.sin(time * 0.8 + i) * 0.05;
        m.position.y = -1.3 + Math.sin(time * 0.9 + i * 2) * 0.15;
      });
      gulls.forEach((g) => {
        const a = time * 0.16 + g.userData.phase;
        g.position.set(focus.x + Math.cos(a) * g.userData.r, 14 + Math.sin(a * 2) * 2, focus.z - 14 + Math.sin(a) * g.userData.r);
        g.rotation.y = -a;
        const flap = Math.sin(time * 5 + g.userData.phase * 3) * 0.45;
        g.userData.right.rotation.z = flap;
        g.userData.left.rotation.z = -flap;
      });
    },
  };
}
