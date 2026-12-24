import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { Builder, labelTexture, lambert } from "./builder";

/** Two-tone tour minibus. Local +Z is the direction of travel. */
export function createBus() {
  const root = new THREE.Group();
  const body = new THREE.Group();
  root.add(body);

  const shell = new Builder()
    .add(new RoundedBoxGeometry(2.3, 1.15, 4.9, 3, 0.3), "#f6b90f", 0, 1.1, 0)
    .add(new RoundedBoxGeometry(2.12, 1.25, 4.5, 3, 0.35), "#fbf3df", 0, 2.05, -0.1)
    .box(2.36, 0.12, 4.7, "#fbf3df", 0, 1.42, 0)
    .box(2.35, 0.22, 0.2, "#d9d4c6", 0, 0.55, 2.42)
    .box(2.35, 0.22, 0.2, "#d9d4c6", 0, 0.55, -2.42)
    // Windscreen, rear window and side windows
    .box(1.8, 0.72, 0.1, "#27384a", 0, 1.72, 2.12)
    .box(1.6, 0.6, 0.1, "#27384a", 0, 1.8, -2.33)
    // Roof rack with luggage
    .box(1.7, 0.08, 3, "#7a5636", 0, 2.72, -0.3)
    .box(0.9, 0.45, 0.7, "#c8431f", -0.35, 2.8, 0.5)
    .box(1.2, 0.35, 0.8, "#1f63b5", 0.1, 2.8, -0.5)
    .box(0.7, 0.55, 0.6, "#8a5a33", -0.3, 2.8, -1.3);
  for (const z of [-1.5, -0.45, 0.6, 1.5]) shell.box(2.18, 0.62, 0.85, "#27384a", 0, 1.75, z);
  const shellMesh = shell.mesh(lambert());
  body.add(shellMesh);

  const plate = new THREE.MeshLambertMaterial({ map: labelTexture("atilla.dev", "#c8431f", 512, 128) });
  for (const side of [-1, 1]) {
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 0.5), plate);
    sign.position.set(side * 1.17, 1.05, 0);
    sign.rotation.y = (side * Math.PI) / 2;
    body.add(sign);
  }

  const headlight = new THREE.MeshBasicMaterial({ color: "#fff3cf" });
  const tail = new THREE.MeshBasicMaterial({ color: "#d3281c" });
  for (const side of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.12, 14).rotateX(Math.PI / 2), headlight);
    lamp.position.set(side * 0.78, 1.05, 2.45);
    const rear = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.4, 0.08), tail);
    rear.position.set(side * 0.9, 1.05, -2.46);
    body.add(lamp, rear);
  }

  const beam = new THREE.SpotLight("#ffe2a8", 0, 34, 0.55, 0.7, 1.4);
  beam.position.set(0, 1.4, 2.4);
  beam.target.position.set(0, 0, 14);
  body.add(beam, beam.target);

  const wheelGeometry = new Builder()
    .add(new THREE.CylinderGeometry(0.5, 0.5, 0.36, 14), "#23272c", 0, 0, 0, { rz: Math.PI / 2 })
    .add(new THREE.CylinderGeometry(0.24, 0.24, 0.4, 6), "#e9e4d6", 0, 0, 0, { rz: Math.PI / 2 })
    .geometry();
  const wheelMaterial = lambert();
  const wheels = [[-1, 1.5], [1, 1.5], [-1, -1.5], [1, -1.5]].map(([x, z]) => {
    const pivot = new THREE.Group();
    const wheel = new THREE.Mesh(wheelGeometry, wheelMaterial);
    wheel.castShadow = true;
    pivot.position.set(x * 1.02, 0.5, z);
    pivot.add(wheel);
    root.add(pivot);
    return { pivot, wheel, front: z > 0 };
  });

  let hop = 0;
  let hopSpeed = 0;
  let pitch = 0;
  let roll = 0;
  let previous = 0;

  return {
    root,
    body: shellMesh,
    hop() {
      if (hop === 0) hopSpeed = 6.5;
    },
    animate(dt: number, time: number, speed: number, steer: number, night: number) {
      hopSpeed -= 22 * dt;
      hop = Math.max(0, hop + hopSpeed * dt);
      if (hop === 0) hopSpeed = 0;
      const k = 1 - Math.exp(-7 * dt);
      const acceleration = THREE.MathUtils.clamp((speed - previous) / Math.max(dt, 0.001), -30, 30);
      previous = speed;
      pitch += (-acceleration * 0.004 - pitch) * k;
      roll += (steer * THREE.MathUtils.clamp(speed / 20, -1, 1) * 0.09 - roll) * k;
      const rattle = Math.min(Math.abs(speed) / 14, 1);
      body.position.y = hop + Math.sin(time * 21) * 0.025 * rattle;
      body.rotation.set(pitch, 0, roll);
      for (const { pivot, wheel, front } of wheels) {
        wheel.rotation.x += (speed * dt) / 0.5;
        pivot.position.y = 0.5 + hop * 0.85;
        if (front) pivot.rotation.y += (steer * 0.45 - pivot.rotation.y) * k;
      }
      beam.intensity = night * 260;
    },
  };
}
