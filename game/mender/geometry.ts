import type { V3 } from './level';
export type Mesh = 'block' | 'round' | 'spire' | 'ring' | 'rock';
export type Matrix = Float32Array;
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export function unit(v: V3): V3 {
  const d = Math.hypot(...v) || 1;
  return [v[0] / d, v[1] / d, v[2] / d];
}
export function multiply(a: Matrix, b: Matrix) {
  const out = new Float32Array(16);
  for (let col = 0; col < 4; col++)
    for (let row = 0; row < 4; row++) {
      for (let k = 0; k < 4; k++) out[col * 4 + row] += a[k * 4 + row] * b[col * 4 + k];
    }
  return out;
}
// Translation * yaw * pitch * roll * scale, column-major.
export function pose([x, y, z]: V3, [w, h, d]: V3 = [1, 1, 1], pitch = 0, yaw = 0, roll = 0) {
  const c = Math.cos(pitch),
    s = Math.sin(pitch),
    a = Math.cos(yaw),
    b = Math.sin(yaw),
    u = Math.cos(roll),
    v = Math.sin(roll);
  return new Float32Array([
    (a * u + b * s * v) * w,
    c * v * w,
    (-b * u + a * s * v) * w,
    0,
    (-a * v + b * s * u) * h,
    c * u * h,
    (b * v + a * s * u) * h,
    0,
    b * c * d,
    -s * d,
    a * c * d,
    0,
    x,
    y,
    z,
    1,
  ]);
}
export function viewProjection(eye: V3, target: V3, aspect: number, fov: number) {
  const z = unit(sub(eye, target)),
    x = unit(cross([0, 1, 0], z)),
    y = cross(z, x);
  const view = new Float32Array([
    x[0],
    y[0],
    z[0],
    0,
    x[1],
    y[1],
    z[1],
    0,
    x[2],
    y[2],
    z[2],
    0,
    -dot(x, eye),
    -dot(y, eye),
    -dot(z, eye),
    1,
  ]);
  const f = 1 / Math.tan(fov / 2),
    near = 0.08,
    far = 150;
  return multiply(
    new Float32Array([
      f / aspect,
      0,
      0,
      0,
      0,
      f,
      0,
      0,
      0,
      0,
      (far + near) / (near - far),
      -1,
      0,
      0,
      (2 * far * near) / (near - far),
      0,
    ]),
    view,
  );
}
export function project(m: Matrix, p: V3) {
  const at = (i: number) => m[i] * p[0] + m[i + 4] * p[1] + m[i + 8] * p[2] + m[i + 12];
  const w = at(3);
  return { x: (1 + at(0) / w) / 2, y: (1 - at(1) / w) / 2, visible: w > 0 };
}
// Unit meshes centred at the origin. Separate face normals give the stones their cut planes.
export function vertices(mesh: Mesh) {
  const data: number[] = [];
  function tri(a: V3, b: V3, c: V3) {
    let n = unit(cross(sub(b, a), sub(c, a)));
    if (dot(n, a) < 0) n = [-n[0], -n[1], -n[2]];
    for (const p of [a, b, c]) data.push(...p, ...(mesh === 'round' ? unit(p) : n));
  }
  if (mesh === 'block') {
    for (const axis of [0, 1, 2])
      for (const side of [-0.5, 0.5]) {
        const corners = [
          [-0.5, -0.5],
          [0.5, -0.5],
          [0.5, 0.5],
          [-0.5, 0.5],
        ].map(([u, v]) => {
          const p: V3 = [0, 0, 0];
          p[axis] = side;
          p[(axis + 1) % 3] = u;
          p[(axis + 2) % 3] = v;
          return p;
        });
        tri(corners[0], corners[1], corners[2]);
        tri(corners[0], corners[2], corners[3]);
      }
  } else {
    const slices = mesh === 'ring' ? 32 : mesh === 'round' ? 16 : 9,
      bands = mesh === 'ring' ? 8 : mesh === 'round' ? 10 : 3;
    function point(i: number, j: number): V3 {
      const a = (i * 2 * Math.PI) / slices,
        t = j / bands;
      if (mesh === 'ring') {
        const b = t * 2 * Math.PI,
          r = 0.425 + 0.075 * Math.cos(b);
        return [r * Math.cos(a), r * Math.sin(a), 0.075 * Math.sin(b)];
      }
      const phi = t * Math.PI;
      const r =
        mesh === 'round'
          ? Math.sin(phi) * 0.5
          : mesh === 'rock'
            ? [0.025, 0.37, 0.5, 0.43][j]
            : [0.5, 0.34, 0.18, 0.002][j];
      const twist = mesh === 'rock' ? j * 0.16 : 0;
      return [
        r * Math.cos(a + twist),
        mesh === 'round' ? -Math.cos(phi) * 0.5 : t - 0.5,
        r * Math.sin(a + twist),
      ];
    }
    for (let i = 0; i < slices; i++)
      for (let j = 0; j < bands; j++) {
        const a = point(i, j),
          b = point(i + 1, j),
          c = point(i + 1, j + 1),
          d = point(i, j + 1);
        tri(a, b, c);
        tri(a, c, d);
        if (mesh === 'rock' || mesh === 'spire') {
          if (j === 0) tri(a, b, [0, -0.5, 0]);
          if (j === bands - 1) tri(d, c, [0, 0.5, 0]);
        }
      }
  }
  return new Float32Array(data);
}
