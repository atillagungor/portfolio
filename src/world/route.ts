/** Route data shared by the 3D world and the HTML interface. Units are world metres. */

export type StopId =
  | "hero"
  | "about"
  | "kocaeli"
  | "anadolu"
  | "etstur"
  | "mercanlar"
  | "pocketflow"
  | "commitwrap"
  | "portfolio"
  | "contact";

export type Vec2 = readonly [x: number, z: number];

export type Stop = {
  id: StopId;
  /** Point on the road where the bus pulls over. */
  road: Vec2;
  /** Centre of the landmark the camera frames. */
  landmark: Vec2;
  /** Camera position relative to the road point. */
  camera: readonly [x: number, y: number, z: number];
  /** Height of the camera target above the landmark. */
  lookY: number;
};

export const STOPS: readonly Stop[] = [
  { id: "hero", road: [-62, 34], landmark: [-62, 21], camera: [3, 7, 31], lookY: 4.2 },
  { id: "about", road: [-20, 33], landmark: [-20, 20], camera: [-3, 6.5, 19], lookY: 4 },
  { id: "kocaeli", road: [25, 34], landmark: [25, 20], camera: [4, 6, 21], lookY: 6.5 },
  { id: "anadolu", road: [45, -1], landmark: [45, -15], camera: [6, 8, 23], lookY: 5 },
  { id: "etstur", road: [5, 0], landmark: [5, -14], camera: [-6, 8, 23], lookY: 6 },
  { id: "mercanlar", road: [-38, 0], landmark: [-38, -14], camera: [5, 7, 21], lookY: 4.5 },
  { id: "pocketflow", road: [-45, -36], landmark: [-45, -48], camera: [-4, 5, 20], lookY: 6.5 },
  { id: "commitwrap", road: [-5, -36], landmark: [-5, -48], camera: [-9, 5, 20], lookY: 6.5 },
  { id: "portfolio", road: [35, -36], landmark: [35, -48], camera: [-3, 5, 20], lookY: 6.5 },
  { id: "contact", road: [84, -30], landmark: [97, -36], camera: [-14, 7, 20], lookY: 7.5 },
];

export const WAYPOINTS: readonly Vec2[] = [
  [-86, 35], [-62, 34], [-20, 33], [25, 34], [58, 33], [74, 17], [58, 0], [45, -1],
  [5, 0], [-38, 0], [-62, -2], [-76, -18], [-62, -35], [-45, -36], [-5, -36],
  [35, -36], [62, -36], [84, -30], [90, -27],
];

/** Positive inland, zero near the waterline, negative at sea. */
export function coast(x: number, z: number) {
  const angle = Math.atan2(z + 6, x);
  const wobble =
    Math.sin(angle * 5 + 1.3) * 0.035 + Math.sin(angle * 9) * 0.025 + Math.sin(angle * 17) * 0.012;
  return 1 - (Math.abs(x / 114) ** 3 + Math.abs((z + 6) / 66) ** 3) + wobble;
}

/** Island outline as an SVG path for the mini map. */
export function coastPath() {
  const points: string[] = [];
  for (let i = 0; i < 90; i++) {
    const a = (i / 90) * Math.PI * 2;
    let r = 40;
    while (r < 160 && coast(Math.cos(a) * r, Math.sin(a) * r - 6) > 0.03) r += 1;
    points.push(`${(Math.cos(a) * r).toFixed(1)} ${(Math.sin(a) * r - 6).toFixed(1)}`);
  }
  return `M${points.join("L")}Z`;
}

/** Catmull-Rom waypoints expressed as cubic Bézier segments. */
export function routePath() {
  const p = WAYPOINTS;
  let d = `M${p[0][0]} ${p[0][1]}`;
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(i - 1, 0)];
    const b = p[i];
    const c = p[i + 1];
    const e = p[Math.min(i + 2, p.length - 1)];
    d += `C${b[0] + (c[0] - a[0]) / 6} ${b[1] + (c[1] - a[1]) / 6} ${c[0] - (e[0] - b[0]) / 6} ${c[1] - (e[1] - b[1]) / 6} ${c[0]} ${c[1]}`;
  }
  return d;
}
