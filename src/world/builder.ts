import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

type Transform = { rx?: number; ry?: number; rz?: number };

const paint = (geometry: THREE.BufferGeometry, color: THREE.ColorRepresentation) => {
  const c = new THREE.Color(color);
  const count = geometry.attributes.position.count;
  const data = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) c.toArray(data, i * 3);
  geometry.setAttribute("color", new THREE.BufferAttribute(data, 3));
};

/** Collects coloured primitives and merges them into a single draw call. */
export class Builder {
  private parts: THREE.BufferGeometry[] = [];

  add(
    source: THREE.BufferGeometry,
    color: THREE.ColorRepresentation | null,
    x = 0,
    y = 0,
    z = 0,
    { rx = 0, ry = 0, rz = 0 }: Transform = {},
  ) {
    const g = source.index ? source.toNonIndexed() : source;
    g.deleteAttribute("uv");
    if (color !== null) paint(g, color);
    g.applyMatrix4(
      new THREE.Matrix4()
        .makeRotationFromEuler(new THREE.Euler(rx, ry, rz))
        .setPosition(x, y, z),
    );
    this.parts.push(g);
    return this;
  }

  /** Box positioned by the centre of its base. */
  box(w: number, h: number, d: number, color: THREE.ColorRepresentation, x = 0, y = 0, z = 0, t?: Transform) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, x, y + h / 2, z, t);
  }

  /** Tapered cylinder positioned by the centre of its base. */
  cyl(top: number, bottom: number, h: number, color: THREE.ColorRepresentation, x = 0, y = 0, z = 0, sides = 10) {
    return this.add(new THREE.CylinderGeometry(top, bottom, h, sides), color, x, y + h / 2, z);
  }

  geometry() {
    return mergeGeometries(this.parts);
  }

  mesh(material: THREE.Material, shadow = true) {
    const mesh = new THREE.Mesh(this.geometry(), material);
    mesh.castShadow = shadow;
    mesh.receiveShadow = shadow;
    return mesh;
  }
}

export const lambert = () => new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });

/** Deterministic random numbers so the island looks the same on every visit. */
export function seeded(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function drawLabel(ctx: CanvasRenderingContext2D, text: string, background: string, x: number, y: number, w: number, h: number) {
  ctx.fillStyle = background;
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = h * 0.035;
  ctx.beginPath();
  ctx.roundRect(x + h * 0.07, y + h * 0.07, w - h * 0.14, h - h * 0.14, h * 0.1);
  ctx.stroke();
  const family = getComputedStyle(document.body).fontFamily;
  let size = h * 0.42;
  do {
    ctx.font = `800 ${size}px ${family}`;
    size -= 4;
  } while (ctx.measureText(text).width > w * 0.82);
  ctx.fillStyle = "#fff";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(text, x + w / 2, y + h / 2 + h * 0.03);
}

function canvasTexture(w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  draw(canvas.getContext("2d")!);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export const labelTexture = (text: string, background: string, w: number, h: number) =>
  canvasTexture(w, h, (ctx) => drawLabel(ctx, text, background, 0, 0, w, h));

/**
 * Draws every label into one texture, so all crates share a single material.
 * `box` builds a crate with its label on the front and back faces.
 */
export function labelAtlas(labels: readonly { name: string; color: string }[]) {
  const w = 512;
  const h = 288;
  const columns = 4;
  const rows = Math.ceil(labels.length / columns);
  const width = columns * w;
  const height = rows * h;
  const cell = (i: number) => [(i % columns) * w, Math.floor(i / columns) * h] as const;
  const texture = canvasTexture(width, height, (ctx) =>
    labels.forEach(({ name, color }, i) => drawLabel(ctx, name, color, ...cell(i), w, h)),
  );
  const box = (i: number, size: readonly [number, number, number]) => {
    const g = new THREE.BoxGeometry(...size);
    g.clearGroups();
    const uv = g.attributes.uv;
    const [x, y] = cell(i);
    for (let v = 0; v < uv.count; v++) {
      // Vertices 16-23 are the front and back; other faces sample the plain margin
      const [px, py] = v >= 16 ? [uv.getX(v) * w, (1 - uv.getY(v)) * h] : [8, 8];
      uv.setXY(v, (x + px) / width, 1 - (y + py) / height);
    }
    return g;
  };
  return { texture, box };
}
