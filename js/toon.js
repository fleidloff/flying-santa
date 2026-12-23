import * as T from '../vendor/three/three.module.js';

const PROJECT = 'gl_Position = projectionMatrix * mvPosition;';
const BEND = `#ifndef NO_BEND
  mvPosition.y -= 0.0007 * mvPosition.z * mvPosition.z;
#endif
${PROJECT}`;
T.ShaderChunk.project_vertex = T.ShaderChunk.project_vertex.replace(PROJECT, BEND);
T.ShaderLib.sprite.vertexShader = T.ShaderLib.sprite.vertexShader.replace(PROJECT, BEND);

export const INK = '#2b1a3d';

const steps = new T.DataTexture(new Uint8Array([90, 90, 175, 255]), 4, 1, T.RedFormat);
steps.needsUpdate = true;

export const toon = new T.MeshToonMaterial({ vertexColors: true, gradientMap: steps });
export const snowToon = new T.MeshToonMaterial({ gradientMap: steps });

const drawInk = (shader) => {
  shader.vertexShader = shader.vertexShader
    .replace('#include <common>', '#include <common>\nattribute vec3 ink;')
    .replace('#include <begin_vertex>', `
      #ifdef USE_INSTANCING
        float inkDistance = -(modelViewMatrix * instanceMatrix * vec4(position, 1.0)).z;
      #else
        float inkDistance = -(modelViewMatrix * vec4(position, 1.0)).z;
      #endif
      vec3 transformed = position + ink * clamp(inkDistance * 0.0032, 0.03, 0.13);`);
};
const ink = Object.assign(new T.MeshBasicMaterial({ color: INK, side: T.BackSide }), { onBeforeCompile: drawInk });
const clearToon = new T.MeshToonMaterial({ vertexColors: true, gradientMap: steps, fog: false });
const clearInk = Object.assign(new T.MeshBasicMaterial({ color: INK, side: T.BackSide, fog: false }), { onBeforeCompile: drawInk });

export function inked(geometry, fog = true) {
  const mesh = new T.Mesh(geometry, fog ? toon : clearToon);
  mesh.add(new T.Mesh(geometry.userData.outline, fog ? ink : clearInk));
  return mesh;
}

export function inkedInstances(geometry, count, material = toon, outline = true) {
  const group = new T.Group();
  const mesh = new T.InstancedMesh(geometry, material, count);
  mesh.frustumCulled = false;
  group.add(mesh);
  if (outline) {
    const line = new T.InstancedMesh(geometry.userData.outline, ink, count);
    line.instanceMatrix = mesh.instanceMatrix;
    line.frustumCulled = false;
    group.add(line);
  }
  group.matrices = mesh.instanceMatrix;
  group.setMatrixAt = (i, m) => mesh.setMatrixAt(i, m);
  group.setGeometry = (next) => {
    mesh.geometry.userData.outline.dispose();
    mesh.geometry.dispose();
    mesh.geometry = next;
    group.children[1].geometry = next.userData.outline;
  };
  return group;
}

const at = new T.Object3D();

export function part(geometry, color, { p = [0, 0, 0], r = [0, 0, 0], s = 1, line = true } = {}) {
  at.position.set(...p);
  at.rotation.set(...r);
  if (typeof s === 'number') at.scale.setScalar(s);
  else at.scale.set(...s);
  at.updateMatrix();
  geometry.applyMatrix4(at.matrix);
  return { geometry, color: new T.Color(color), line };
}

export function bake(...parts) {
  const position = [];
  const normal = [];
  const color = [];
  const inkDirection = [];
  const index = [];
  const v = new T.Vector3();
  const all = parts.flat(Infinity).filter(Boolean).sort((a, b) => b.line - a.line);
  let inkCount = 0;
  for (const { geometry, color: c, line } of all) {
    const pos = geometry.attributes.position;
    const nor = geometry.attributes.normal;
    const first = position.length / 3;
    const sums = new Map();
    const keys = [];
    for (let i = 0; i < pos.count; i++) {
      position.push(pos.getX(i), pos.getY(i), pos.getZ(i));
      normal.push(nor.getX(i), nor.getY(i), nor.getZ(i));
      color.push(c.r, c.g, c.b);
      const key = [pos.getX(i), pos.getY(i), pos.getZ(i)].map((n) => Math.round(n * 1000)).join();
      keys.push(key);
      if (!sums.has(key)) sums.set(key, new T.Vector3());
      sums.get(key).add(v.fromBufferAttribute(nor, i));
    }
    for (const sum of sums.values()) sum.normalize();
    for (const key of keys) {
      const d = sums.get(key);
      inkDirection.push(line ? d.x : 0, line ? d.y : 0, line ? d.z : 0);
    }
    for (let i = 0; i < (geometry.index ?? pos).count; i++) {
      index.push(first + (geometry.index ? geometry.index.getX(i) : i));
    }
    if (line) inkCount = index.length;
  }
  const out = new T.BufferGeometry();
  out.setAttribute('position', new T.Float32BufferAttribute(position, 3));
  out.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
  out.setAttribute('color', new T.Float32BufferAttribute(color, 3));
  out.setAttribute('ink', new T.Float32BufferAttribute(inkDirection, 3));
  out.setIndex(index);
  const outline = new T.BufferGeometry();
  outline.setAttribute('position', out.attributes.position);
  outline.setAttribute('ink', out.attributes.ink);
  outline.setIndex(out.index);
  outline.setDrawRange(0, inkCount);
  out.userData.outline = outline;
  return out;
}

export function place(parts, { p = [0, 0, 0], r = [0, 0, 0] }) {
  at.position.set(...p);
  at.rotation.set(...r);
  at.scale.setScalar(1);
  at.updateMatrix();
  for (const { geometry } of parts.flat(Infinity)) geometry.applyMatrix4(at.matrix);
  return parts;
}

export const crate = (w, h, d) => new T.BoxGeometry(w, h, d);
export const ball = (r, detail = 18) => new T.SphereGeometry(r, detail, Math.round(detail * 0.7));
export const cylinder = (top, bottom, h, sides = 16) => new T.CylinderGeometry(top, bottom, h, sides);
export const capsule = (r, length) => new T.CapsuleGeometry(r, length, 5, 12);
export const ring = (r, tube, arc = Math.PI * 2) => new T.TorusGeometry(r, tube, 8, 24, arc);
export const tube = (points, r, segments = 24) => new T.TubeGeometry(
  new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p))), segments, r, 8,
);

export function box(w, h, d, r = 0.12) {
  const geometry = new T.BoxGeometry(2, 2, 2, 5, 5, 5);
  const pos = geometry.attributes.position;
  const nor = geometry.attributes.normal;
  const half = [w / 2, h / 2, d / 2];
  const point = new T.Vector3();
  const inner = new T.Vector3();
  const grid = (unit, size) => {
    const k = Math.round((unit + 1) * 2.5);
    return [-size, -size + r * 0.45, -size + r, size - r, size - r * 0.45, size][k];
  };
  for (let i = 0; i < pos.count; i++) {
    point.set(grid(pos.getX(i), half[0]), grid(pos.getY(i), half[1]), grid(pos.getZ(i), half[2]));
    inner.set(...['x', 'y', 'z'].map((axis, n) => T.MathUtils.clamp(point[axis], r - half[n], half[n] - r)));
    point.sub(inner).normalize();
    nor.setXYZ(i, point.x, point.y, point.z);
    point.multiplyScalar(r).add(inner);
    pos.setXYZ(i, point.x, point.y, point.z);
  }
  return geometry;
}

export function slab(draw, depth, bevel = 0.05) {
  const shape = new T.Shape();
  draw(shape);
  return new T.ExtrudeGeometry(shape, {
    depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 14,
  });
}

export const glowTexture = (() => {
  const size = 64;
  const data = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const r = Math.hypot((i % size) - 31.5, Math.floor(i / size) - 31.5) / 32;
    data.set([255, 255, 255, 255 * Math.max(0, 1 - r) ** 1.6], i * 4);
  }
  const texture = new T.DataTexture(data, size, size);
  texture.magFilter = texture.minFilter = T.LinearFilter;
  texture.needsUpdate = true;
  return texture;
})();
