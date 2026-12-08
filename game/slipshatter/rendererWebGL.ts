import { ARCHETYPE_SPECS, SLIP_SHATTER_CONFIG } from './config';
import { drawOverlayPopups } from './rendererCanvas';
import type { GameRenderer, TouchIndicatorState } from './rendererTypes';
import type { SlipShatterSimulation } from './simulation';

// Minimal Mat4 helpers (column-major Float32Array)
function mat4Identity(): Float32Array {
  const m = new Float32Array(16);
  m[0] = m[5] = m[10] = m[15] = 1;
  return m;
}

function mat4Multiply(out: Float32Array, a: Float32Array, b: Float32Array): Float32Array {
  for (let c = 0; c < 4; c++) {
    const b0 = b[c * 4 + 0];
    const b1 = b[c * 4 + 1];
    const b2 = b[c * 4 + 2];
    const b3 = b[c * 4 + 3];
    out[c * 4 + 0] = a[0] * b0 + a[4] * b1 + a[8] * b2 + a[12] * b3;
    out[c * 4 + 1] = a[1] * b0 + a[5] * b1 + a[9] * b2 + a[13] * b3;
    out[c * 4 + 2] = a[2] * b0 + a[6] * b1 + a[10] * b2 + a[14] * b3;
    out[c * 4 + 3] = a[3] * b0 + a[7] * b1 + a[11] * b2 + a[15] * b3;
  }
  return out;
}

function mat4Perspective(fovRad: number, aspect: number, near: number, far: number): Float32Array {
  const f = 1 / Math.tan(fovRad * 0.5);
  const nf = 1 / (near - far);
  const m = new Float32Array(16);
  m[0] = f / aspect;
  m[5] = f;
  m[10] = (far + near) * nf;
  m[11] = -1;
  m[14] = 2 * far * near * nf;
  return m;
}

function mat4LookAt(
  ex: number,
  ey: number,
  ez: number,
  tx: number,
  ty: number,
  tz: number,
  ux: number,
  uy: number,
  uz: number
): Float32Array {
  let fx = tx - ex,
    fy = ty - ey,
    fz = tz - ez;
  const fl = Math.hypot(fx, fy, fz) || 1;
  fx /= fl;
  fy /= fl;
  fz /= fl;

  let rx = fy * uz - fz * uy;
  let ry = fz * ux - fx * uz;
  let rz = fx * uy - fy * ux;
  const rl = Math.hypot(rx, ry, rz) || 1;
  rx /= rl;
  ry /= rl;
  rz /= rl;

  const cuX = ry * fz - rz * fy;
  const cuY = rz * fx - rx * fz;
  const cuZ = rx * fy - ry * fx;

  const m = mat4Identity();
  m[0] = rx;
  m[4] = ry;
  m[8] = rz;
  m[12] = -(rx * ex + ry * ey + rz * ez);
  m[1] = cuX;
  m[5] = cuY;
  m[9] = cuZ;
  m[13] = -(cuX * ex + cuY * ey + cuZ * ez);
  m[2] = -fx;
  m[6] = -fy;
  m[10] = -fz;
  m[14] = fx * ex + fy * ey + fz * ez;
  return m;
}

function mat4Invert(out: Float32Array, m: Float32Array): boolean {
  const a00 = m[0],
    a01 = m[1],
    a02 = m[2],
    a03 = m[3];
  const a10 = m[4],
    a11 = m[5],
    a12 = m[6],
    a13 = m[7];
  const a20 = m[8],
    a21 = m[9],
    a22 = m[10],
    a23 = m[11];
  const a30 = m[12],
    a31 = m[13],
    a32 = m[14],
    a33 = m[15];

  const b00 = a00 * a11 - a01 * a10;
  const b01 = a00 * a12 - a02 * a10;
  const b02 = a00 * a13 - a03 * a10;
  const b03 = a01 * a12 - a02 * a11;
  const b04 = a01 * a13 - a03 * a11;
  const b05 = a02 * a13 - a03 * a12;
  const b06 = a20 * a31 - a21 * a30;
  const b07 = a20 * a32 - a22 * a30;
  const b08 = a20 * a33 - a23 * a30;
  const b09 = a21 * a32 - a22 * a31;
  const b10 = a21 * a33 - a23 * a31;
  const b11 = a22 * a33 - a23 * a32;

  let det = b00 * b11 - b01 * b10 + b02 * b09 + b03 * b08 - b04 * b07 + b05 * b06;
  if (!det) return false;
  det = 1 / det;

  out[0] = (a11 * b11 - a12 * b10 + a13 * b09) * det;
  out[1] = (a02 * b10 - a01 * b11 - a03 * b09) * det;
  out[2] = (a31 * b05 - a32 * b04 + a33 * b03) * det;
  out[3] = (a22 * b04 - a21 * b05 - a23 * b03) * det;
  out[4] = (a12 * b08 - a10 * b11 - a13 * b07) * det;
  out[5] = (a00 * b11 - a02 * b08 + a03 * b07) * det;
  out[6] = (a32 * b02 - a30 * b05 - a33 * b01) * det;
  out[7] = (a20 * b05 - a22 * b02 + a23 * b01) * det;
  out[8] = (a10 * b10 - a11 * b08 + a13 * b06) * det;
  out[9] = (a01 * b08 - a00 * b10 - a03 * b06) * det;
  out[10] = (a30 * b04 - a31 * b02 + a33 * b00) * det;
  out[11] = (a21 * b02 - a20 * b04 - a23 * b00) * det;
  out[12] = (a11 * b07 - a10 * b09 - a12 * b06) * det;
  out[13] = (a00 * b09 - a01 * b07 + a02 * b06) * det;
  out[14] = (a31 * b01 - a30 * b03 - a32 * b00) * det;
  out[15] = (a20 * b03 - a21 * b01 + a22 * b00) * det;
  return true;
}

function compileProgram(gl: WebGL2RenderingContext, vsSrc: string, fsSrc: string): WebGLProgram {
  const compile = (type: number, src: string) => {
    const sh = gl.createShader(type);
    if (!sh) throw new Error('Shader creation failed');
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) || 'unknown';
      gl.deleteShader(sh);
      throw new Error(`Shader error: ${log}`);
    }
    return sh;
  };
  const vs = compile(gl.VERTEX_SHADER, vsSrc);
  const fs = compile(gl.FRAGMENT_SHADER, fsSrc);
  const prog = gl.createProgram();
  if (!prog) throw new Error('Program creation failed');
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  gl.deleteShader(vs);
  gl.deleteShader(fs);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    const log = gl.getProgramInfoLog(prog) || 'link failed';
    gl.deleteProgram(prog);
    throw new Error(`Program link error: ${log}`);
  }
  return prog;
}

function buildUvSphere(rings = 18, segs = 28): { verts: Float32Array; idx: Uint16Array } {
  const verts: number[] = [];
  const idx: number[] = [];
  for (let r = 0; r <= rings; r++) {
    const theta = (r / rings) * Math.PI;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    for (let s = 0; s <= segs; s++) {
      const phi = (s / segs) * Math.PI * 2;
      const x = sinT * Math.cos(phi);
      const y = sinT * Math.sin(phi);
      const z = cosT;
      verts.push(x, y, z);
    }
  }
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segs; s++) {
      const a = r * (segs + 1) + s;
      const b = a + segs + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return { verts: new Float32Array(verts), idx: new Uint16Array(idx) };
}

function buildShardPrism(): { verts: Float32Array; idx: Uint16Array } {
  // Sharp angular beveled 3D crystal shard with flat-shaded face normals
  const pts: Array<[number, number, number]> = [
    [1.15, 0, 0], // front tip
    [-0.75, -0.45, 0.16],
    [-0.75, 0.45, 0.16],
    [-0.55, 0, -0.34],
    [-0.2, 0, 0.44], // top crest bevel
  ];
  const faces: Array<[number, number, number]> = [
    [0, 1, 4],
    [0, 4, 2],
    [0, 3, 1],
    [0, 2, 3],
    [1, 3, 2],
    [1, 2, 4],
  ];
  const verts: number[] = [];
  const idx: number[] = [];
  let vCursor = 0;
  for (const [ia, ib, ic] of faces) {
    const a = pts[ia],
      b = pts[ib],
      c = pts[ic];
    const ux = b[0] - a[0],
      uy = b[1] - a[1],
      uz = b[2] - a[2];
    const vx = c[0] - a[0],
      vy = c[1] - a[1],
      vz = c[2] - a[2];
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;
    for (const p of [a, b, c]) {
      verts.push(p[0], p[1], p[2], nx, ny, nz);
    }
    idx.push(vCursor, vCursor + 1, vCursor + 2);
    vCursor += 3;
  }
  return { verts: new Float32Array(verts), idx: new Uint16Array(idx) };
}

function buildRoundedRailGeometry(halfW: number, halfH: number): { verts: Float32Array; idx: Uint16Array } {
  // Swept double-chamfer border rail matching Concepts 1-6 cleanly
  const r = 1.15;
  const stepsPerCorner = 7;
  const pts: Array<[number, number, number, number]> = []; // x, y, nx, ny
  const corners: Array<[number, number, number]> = [
    [halfW - r, halfH - r, 0],
    [-halfW + r, halfH - r, Math.PI * 0.5],
    [-halfW + r, -halfH + r, Math.PI],
    [halfW - r, -halfH + r, Math.PI * 1.5],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let s = 0; s <= stepsPerCorner; s++) {
      const a = a0 + (s / stepsPerCorner) * (Math.PI * 0.5);
      const nx = Math.cos(a);
      const ny = Math.sin(a);
      pts.push([cx + nx * r, cy + ny * r, nx, ny]);
    }
  }

  // Sleeker dark steel metallic channel + crisp twin cyan highlights matching Concepts 1-6
  const prof: Array<[number, number, number]> = [
    [-0.08, 0.01, 0.08],
    [-0.04, 0.28, 0.92],
    [0.02, 0.34, 0.28],
    [0.08, 0.36, 0.96],
    [0.18, 0.28, 0.22],
    [0.24, 0.02, 0.08],
  ];

  const verts: number[] = [];
  const idx: number[] = [];
  const ringLen = prof.length;

  for (let i = 0; i <= pts.length; i++) {
    const p = pts[i % pts.length];
    for (const [off, z, glow] of prof) {
      verts.push(p[0] + p[2] * off, p[1] + p[3] * off, z, glow);
    }
  }

  for (let i = 0; i < pts.length; i++) {
    for (let j = 0; j < ringLen - 1; j++) {
      const a = i * ringLen + j;
      const b = (i + 1) * ringLen + j;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return { verts: new Float32Array(verts), idx: new Uint16Array(idx) };
}

const FLOOR_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aPos;
uniform mat4 uVP;
out vec2 vWorld;
void main() {
  vWorld = aPos;
  gl_Position = uVP * vec4(aPos.x, -aPos.y, 0.0, 1.0);
}`;

const FLOOR_FS = `#version 300 es
precision highp float;
in vec2 vWorld;
uniform vec2 uHalfSize;
uniform vec4 uLights[12]; // xy world, z radius/power, w mode (0=lime,1=orange,2=cyan)
uniform int uLightCount;
out vec4 outColor;

void main() {
  // Subtle rounded floor containment mask
  vec2 dBox = abs(vWorld) - (uHalfSize + vec2(0.05));
  float outDist = length(max(dBox, 0.0)) + min(max(dBox.x, dBox.y), 0.0);
  float insideMask = 1.0 - smoothstep(-0.08, 0.18, outDist);

  // Outer void background gradient + inside arena charcoal-navy tone
  float bgGrad = clamp((vWorld.y / max(1.0, uHalfSize.y)) * 0.5 + 0.5, 0.0, 1.0);
  vec3 outerCol = mix(vec3(0.055, 0.09, 0.175), vec3(0.028, 0.043, 0.085), bgGrad);
  vec3 arenaCol = mix(vec3(0.058, 0.095, 0.18), vec3(0.036, 0.06, 0.115), bgGrad);

  // Crisp anti-aliased steel-cyan floor grid
  vec2 gridUv = vWorld / 1.75;
  vec2 gridDeriv = max(vec2(0.0001), fwidth(gridUv));
  vec2 gridLines = abs(fract(gridUv - 0.5) - 0.5) / gridDeriv;
  float gridAlpha = 1.0 - min(min(gridLines.x, gridLines.y), 1.0);
  arenaCol += vec3(0.065, 0.19, 0.29) * gridAlpha * 0.45;

  // Dynamic floor bounce light from player orb, shattered shards & rings
  vec3 glowAdd = vec3(0.0);
  for (int i = 0; i < 12; i++) {
    if (i >= uLightCount) break;
    vec4 L = uLights[i];
    float dd = length(vWorld - L.xy);
    float atten = exp(-(dd * dd) / max(0.3, L.z * L.z));
    vec3 lCol = L.w < 0.5 ? vec3(0.32, 0.98, 0.25) : (L.w < 1.5 ? vec3(1.0, 0.42, 0.1) : vec3(0.16, 0.82, 0.94));
    glowAdd += lCol * atten * (L.w < 0.5 ? 0.24 : 0.34);
  }

  vec3 col = mix(outerCol, arenaCol + glowAdd * 0.85, insideMask);
  // Subtle rail rim ambient glow right along the inside edge
  float railProximity = exp(-abs(outDist) * 1.9) * insideMask;
  col += vec3(0.06, 0.36, 0.48) * railProximity * 0.35;

  outColor = vec4(col, 1.0);
}`;

const RAIL_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aVert; // x, y, z, glow
uniform mat4 uVP;
out float vGlow;
void main() {
  vGlow = aVert.w;
  gl_Position = uVP * vec4(aVert.x, -aVert.y, aVert.z, 1.0);
}`;

const RAIL_FS = `#version 300 es
precision highp float;
in float vGlow;
out vec4 outColor;
void main() {
  vec3 steel = vec3(0.055, 0.11, 0.2);
  vec3 cyan = vec3(0.18, 0.88, 0.98);
  vec3 col = mix(steel, cyan * 1.1, pow(vGlow, 1.8));
  outColor = vec4(col, 1.0);
}`;

const SPHERE_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aUnitPos;
layout(location=1) in vec4 aPosRad;   // worldX, worldY, radius, crackDensity
layout(location=2) in vec4 aRot;      // axisX, axisY, angle, kind (0=hazard, 1=player)
layout(location=3) in vec4 aExtra;    // seed, pulse, spawnFrac, unused
uniform mat4 uVP;
out vec3 vNormal;
out vec3 vObjPos;
out float vKind;
out float vCrackDensity;
out float vSeed;
out float vPulse;

vec3 rotateAxis(vec3 v, vec3 axis, float ang) {
  float c = cos(ang);
  float s = sin(ang);
  return v * c + cross(axis, v) * s + axis * dot(axis, v) * (1.0 - c);
}

void main() {
  vec3 rPos = aPosRad.w > 0.0 ? rotateAxis(aUnitPos, normalize(vec3(aRot.x, -aRot.y, 0.12)), aRot.z) : aUnitPos;
  vObjPos = rPos;
  vNormal = normalize(vec3(aUnitPos.x, -aUnitPos.y, aUnitPos.z));
  vKind = aRot.w;
  vCrackDensity = aPosRad.w;
  vSeed = aExtra.x;
  vPulse = aExtra.y;

  float rad = aPosRad.z;
  vec3 worldPos = vec3(aPosRad.x, -aPosRad.y, rad * 0.92) + vec3(aUnitPos.x, -aUnitPos.y, aUnitPos.z) * rad;
  gl_Position = uVP * vec4(worldPos, 1.0);
}`;

const SPHERE_FS = `#version 300 es
precision highp float;
in vec3 vNormal;
in vec3 vObjPos;
in float vKind;
in float vCrackDensity;
in float vSeed;
in float vPulse;
out vec4 outColor;

vec3 hash33(vec3 p) {
  p = vec3(
    dot(p, vec3(127.1, 311.7, 74.7)),
    dot(p, vec3(269.5, 183.3, 246.1)),
    dot(p, vec3(113.5, 271.9, 124.6))
  );
  return fract(sin(p) * 43758.5453123);
}

// Continuous 2x2x2 Worley F2-F1 cellular distance for blazing fast molten crystal cracks
float voronoiEdge(vec3 p) {
  vec3 base = floor(p - 0.5);
  float f1 = 8.0;
  float f2 = 8.0;
  for (int x = 0; x <= 1; x++) {
    for (int y = 0; y <= 1; y++) {
      for (int z = 0; z <= 1; z++) {
        vec3 cell = base + vec3(float(x), float(y), float(z));
        vec3 jitter = cell + 0.5 + (hash33(cell) - 0.5) * 0.72;
        vec3 d = jitter - p;
        float dist = dot(d, d);
        if (dist < f1) {
          f2 = f1;
          f1 = dist;
        } else if (dist < f2) {
          f2 = dist;
        }
      }
    }
  }
  return sqrt(f2) - sqrt(f1);
}

void main() {
  vec3 N = normalize(vNormal);
  vec3 V = normalize(vec3(0.0, -0.35, 0.94));

  if (vKind > 0.5) {
    // Player orb: pure luminous white core transitioning to electric lime-green Fresnel rim
    float ndv = max(0.0, dot(N, V));
    float fresnel = pow(1.0 - ndv, 1.75);
    vec3 core = vec3(1.0, 1.0, 1.0);
    vec3 lime = vec3(0.36, 1.0, 0.22);
    vec3 col = mix(core, lime, smoothstep(0.15, 0.85, fresnel) * 0.85);
    outColor = vec4(col, 1.0);
    return;
  }

  // Glossy crimson-orange lacquer shell with top-left specular & sparse branching magma fissures
  vec3 L = normalize(vec3(-0.56, 0.58, 0.82));
  vec3 H = normalize(L + V);
  float diff = max(0.0, dot(N, L));
  float spec = pow(max(0.0, dot(N, H)), 72.0);
  float specBroad = pow(max(0.0, dot(N, H)), 14.0);
  float rim = pow(1.0 - max(0.0, dot(N, V)), 3.0);

  vec3 darkShell = vec3(0.24, 0.02, 0.008);
  vec3 litShell = vec3(0.86, 0.19, 0.035);
  vec3 albedo = mix(darkShell, litShell, pow(diff, 0.88) * 0.9 + 0.1);
  albedo += vec3(0.95, 0.32, 0.08) * specBroad * 0.22;
  albedo += vec3(0.04, 0.26, 0.38) * rim * 0.32;
  albedo += vec3(1.0, 0.92, 0.85) * spec * 1.05;

  // Coarser Voronoi plates masked organically by 3D region noise -> deep enamel plates on Cruiser/Monolith, dense veins on Seeker
  float isSeeker = smoothstep(1.2, 1.4, vCrackDensity);
  float scale = mix(1.32, 2.25, isSeeker);
  vec3 warpedP = vObjPos * scale + sin(vObjPos.yzx * 3.8 + vSeed) * 0.22 + vec3(vSeed, vSeed * 0.37, vSeed * 0.71);
  float edge = voronoiEdge(warpedP);
  float regionHash = hash33(floor(warpedP * 0.85) + vec3(vSeed * 0.13)).x;
  float maskKeep = mix(smoothstep(0.32, 0.62, regionHash + 0.18), 1.0, isSeeker);

  float crackOuter = (1.0 - smoothstep(0.015, 0.09, edge)) * maskKeep;
  float seamCore = (1.0 - smoothstep(0.0, 0.036, edge)) * maskKeep;

  vec3 crackGlow = mix(vec3(1.0, 0.35, 0.02), vec3(1.0, 0.9, 0.45), seamCore);
  albedo = mix(albedo, crackGlow * (1.28 + vPulse * 0.4), crackOuter * 0.95);

  outColor = vec4(albedo, 1.0);
}`;

const SHARD_VS = `#version 300 es
precision highp float;
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNorm;
layout(location=2) in vec4 aWorld;  // x, y, z, scale
layout(location=3) in vec4 aEuler;  // rx, ry, rz, hot
uniform mat4 uVP;
out vec3 vNormal;
out float vHot;

vec3 rotXYZ(vec3 p, vec3 e) {
  float sx = sin(e.x), cx = cos(e.x);
  float sy = sin(e.y), cy = cos(e.y);
  float sz = sin(e.z), cz = cos(e.z);
  p = vec3(p.x, p.y * cx - p.z * sx, p.y * sx + p.z * cx);
  p = vec3(p.x * cy + p.z * sy, p.y, -p.x * sy + p.z * cy);
  return vec3(p.x * cz - p.y * sz, p.x * sz + p.y * cz, p.z);
}

void main() {
  vec3 rp = rotXYZ(aPos * aWorld.w, aEuler.xyz);
  vec3 rn = normalize(rotXYZ(aNorm, aEuler.xyz));
  vNormal = rn;
  vHot = aEuler.w;
  vec3 wp = vec3(aWorld.x, -aWorld.y, aWorld.z) + vec3(rp.x, -rp.y, rp.z);
  gl_Position = uVP * vec4(wp, 1.0);
}`;

const SHARD_FS = `#version 300 es
precision highp float;
in vec3 vNormal;
in float vHot;
out vec4 outColor;
void main() {
  vec3 L = normalize(vec3(-0.4, 0.5, 0.8));
  float f = abs(dot(normalize(vNormal), L));
  if (vHot > 1.5) {
    // High-speed ChainShard projectile: cyan-white plasma core & bright amber edge
    vec3 col = mix(vec3(1.0, 0.52, 0.12), vec3(0.42, 0.95, 1.0), 0.55 + f * 0.45);
    outColor = vec4(col, 0.96);
    return;
  }
  vec3 deepGlass = vec3(0.85, 0.14, 0.03);
  vec3 rimGlass = vec3(1.0, 0.65, 0.18);
  vec3 col = mix(deepGlass, rimGlass, 0.35 + f * 0.65);
  col += vec3(1.0, 0.92, 0.72) * pow(f, 5.0) * 0.45 * vHot;
  outColor = vec4(col, clamp(vHot * 1.15, 0.15, 0.94));
}`;

const QUAD_VS = `#version 300 es
precision highp float;
layout(location=0) in vec2 aQuad;     // [-1..1]
layout(location=1) in vec4 aXYRadKind; // x, y, radius, kind(0=shadow,1=ring,2=aura,3=spawnRing)
layout(location=2) in vec4 aToneAlpha; // r, g, b, alpha
uniform mat4 uVP;
out vec2 vUv;
out float vKind;
out vec4 vCol;
void main() {
  vUv = aQuad;
  vKind = aXYRadKind.w;
  vCol = aToneAlpha;
  float rad = aXYRadKind.z;
  float z = vKind > 1.5 && vKind < 2.5 ? 0.32 : 0.015;
  vec3 wp = vec3(aXYRadKind.x + aQuad.x * rad, -(aXYRadKind.y + aQuad.y * rad), z);
  gl_Position = uVP * vec4(wp, 1.0);
}`;

const QUAD_FS = `#version 300 es
precision highp float;
in vec2 vUv;
in float vKind;
in vec4 vCol;
out vec4 outColor;
void main() {
  float r = length(vUv);
  if (r > 1.0) discard;
  if (vKind < 0.5) {
    // Soft floor contact shadow
    float a = exp(-r * r * 3.1) * vCol.a;
    outColor = vec4(0.0, 0.0, 0.0, a);
  } else if (vKind < 1.5) {
    // Crisp additive shockwave ring
    float ring = exp(-pow((r - 0.84) * 9.5, 2.0));
    float innerFade = smoothstep(0.45, 0.85, r) * (1.0 - smoothstep(0.92, 1.0, r));
    float a = (ring * 0.85 + innerFade * 0.25) * vCol.a;
    outColor = vec4(vCol.rgb, a);
  } else if (vKind < 2.5) {
    // Additive soft player green glow corona
    float a = exp(-r * r * 3.8) * vCol.a;
    outColor = vec4(vCol.rgb, a);
  } else {
    // Dashed/pulsed spawn telegraph ring
    float ang = atan(vUv.y, vUv.x);
    float dash = step(0.0, sin(ang * 8.0));
    float ring = exp(-pow((r - 0.88) * 14.0, 2.0)) * dash;
    outColor = vec4(vCol.rgb, ring * vCol.a);
  }
}`;

const RIBBON_VS = `#version 300 es
precision highp float;
layout(location=0) in vec4 aPt; // worldX, worldY, worldZ, brightness
layout(location=1) in vec4 aCol; // r, g, b, a
uniform mat4 uVP;
out vec4 vCol;
void main() {
  vCol = vec4(aCol.rgb * aPt.w, aCol.a);
  gl_Position = uVP * vec4(aPt.x, -aPt.y, aPt.z, 1.0);
}`;

const RIBBON_FS = `#version 300 es
precision highp float;
in vec4 vCol;
out vec4 outColor;
void main() {
  outColor = vCol;
}`;

const MAX_SPHERES = 48;
const MAX_SHARD_INST = 340;
const MAX_QUAD_INST = 200;
const MAX_RIBBON_VERTS = 1600;

export class SlipShatterWebGLRenderer implements GameRenderer {
  readonly isWebGL = true;
  private canvas: HTMLCanvasElement;
  private overlay: HTMLCanvasElement;
  private gl: WebGL2RenderingContext;
  private octx: CanvasRenderingContext2D;
  private cssW = 800;
  private cssH = 500;
  private dpr = 1;

  private vp = mat4Identity();
  private invVp = mat4Identity();
  private lastRailW = -1;
  private lastRailH = -1;

  // Programs
  private progFloor: WebGLProgram;
  private progRail: WebGLProgram;
  private progSphere: WebGLProgram;
  private progShard: WebGLProgram;
  private progQuad: WebGLProgram;
  private progRibbon: WebGLProgram;

  // VAOs & Buffers
  private vaoFloor: WebGLVertexArrayObject;
  private vboFloor: WebGLBuffer;
  private vaoRail: WebGLVertexArrayObject;
  private vboRail: WebGLBuffer;
  private iboRail: WebGLBuffer;
  private railIdxCount = 0;

  private vaoSphere: WebGLVertexArrayObject;
  private sphereIdxCount = 0;
  private instSphereData = new Float32Array(MAX_SPHERES * 12);
  private vboSphereInst: WebGLBuffer;

  private vaoShard: WebGLVertexArrayObject;
  private shardIdxCount = 0;
  private instShardData = new Float32Array(MAX_SHARD_INST * 8);
  private vboShardInst: WebGLBuffer;

  private vaoQuad: WebGLVertexArrayObject;
  private instQuadData = new Float32Array(MAX_QUAD_INST * 8);
  private vboQuadInst: WebGLBuffer;

  private vaoRibbon: WebGLVertexArrayObject;
  private ribbonData = new Float32Array(MAX_RIBBON_VERTS * 8);
  private vboRibbon: WebGLBuffer;

  private lightData = new Float32Array(12 * 4);
  private gpuResources: Array<WebGLBuffer | WebGLVertexArrayObject | WebGLProgram> = [];

  constructor(canvas: HTMLCanvasElement, overlay: HTMLCanvasElement) {
    this.canvas = canvas;
    this.overlay = overlay;
    const gl = canvas.getContext('webgl2', {
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    const octx = overlay.getContext('2d');
    if (!gl || !octx) throw new Error('WebGL2 unavailable');
    this.gl = gl;
    this.octx = octx;

    this.progFloor = compileProgram(gl, FLOOR_VS, FLOOR_FS);
    this.progRail = compileProgram(gl, RAIL_VS, RAIL_FS);
    this.progSphere = compileProgram(gl, SPHERE_VS, SPHERE_FS);
    this.progShard = compileProgram(gl, SHARD_VS, SHARD_FS);
    this.progQuad = compileProgram(gl, QUAD_VS, QUAD_FS);
    this.progRibbon = compileProgram(gl, RIBBON_VS, RIBBON_FS);
    this.gpuResources.push(
      this.progFloor,
      this.progRail,
      this.progSphere,
      this.progShard,
      this.progQuad,
      this.progRibbon
    );

    // 1. Floor quad
    this.vaoFloor = gl.createVertexArray()!;
    this.vboFloor = gl.createBuffer()!;
    gl.bindVertexArray(this.vaoFloor);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vboFloor);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-32, -32, 32, -32, -32, 32, -32, 32, 32, -32, 32, 32]),
      gl.STATIC_DRAW
    );
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    // 2. Rail placeholder
    this.vaoRail = gl.createVertexArray()!;
    this.vboRail = gl.createBuffer()!;
    this.iboRail = gl.createBuffer()!;

    // 3. Instanced spheres
    const sph = buildUvSphere(18, 28);
    this.sphereIdxCount = sph.idx.length;
    this.vaoSphere = gl.createVertexArray()!;
    const vboSphGeo = gl.createBuffer()!;
    const iboSph = gl.createBuffer()!;
    this.vboSphereInst = gl.createBuffer()!;
    this.gpuResources.push(vboSphGeo, iboSph, this.vboSphereInst);

    gl.bindVertexArray(this.vaoSphere);
    gl.bindBuffer(gl.ARRAY_BUFFER, vboSphGeo);
    gl.bufferData(gl.ARRAY_BUFFER, sph.verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iboSph);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, sph.idx, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.vboSphereInst);
    gl.bufferData(gl.ARRAY_BUFFER, this.instSphereData.byteLength, gl.DYNAMIC_DRAW);
    for (let k = 0; k < 3; k++) {
      gl.enableVertexAttribArray(1 + k);
      gl.vertexAttribPointer(1 + k, 4, gl.FLOAT, false, 48, k * 16);
      gl.vertexAttribDivisor(1 + k, 1);
    }

    // 4. Instanced 3D beveled crystal shards
    const shd = buildShardPrism();
    this.shardIdxCount = shd.idx.length;
    this.vaoShard = gl.createVertexArray()!;
    const vboShGeo = gl.createBuffer()!;
    const iboSh = gl.createBuffer()!;
    this.vboShardInst = gl.createBuffer()!;
    this.gpuResources.push(vboShGeo, iboSh, this.vboShardInst);

    gl.bindVertexArray(this.vaoShard);
    gl.bindBuffer(gl.ARRAY_BUFFER, vboShGeo);
    gl.bufferData(gl.ARRAY_BUFFER, shd.verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 3, gl.FLOAT, false, 24, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 3, gl.FLOAT, false, 24, 12);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, iboSh);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, shd.idx, gl.STATIC_DRAW);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.vboShardInst);
    gl.bufferData(gl.ARRAY_BUFFER, this.instShardData.byteLength, gl.DYNAMIC_DRAW);
    for (let k = 0; k < 2; k++) {
      gl.enableVertexAttribArray(2 + k);
      gl.vertexAttribPointer(2 + k, 4, gl.FLOAT, false, 32, k * 16);
      gl.vertexAttribDivisor(2 + k, 1);
    }

    // 5. Instanced unit quads (shadows, shock rings, coronas, spawn rings)
    this.vaoQuad = gl.createVertexArray()!;
    const vboQuadGeo = gl.createBuffer()!;
    this.vboQuadInst = gl.createBuffer()!;
    this.gpuResources.push(vboQuadGeo, this.vboQuadInst);

    gl.bindVertexArray(this.vaoQuad);
    gl.bindBuffer(gl.ARRAY_BUFFER, vboQuadGeo);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.vboQuadInst);
    gl.bufferData(gl.ARRAY_BUFFER, this.instQuadData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 0);
    gl.vertexAttribDivisor(1, 1);
    gl.enableVertexAttribArray(2);
    gl.vertexAttribPointer(2, 4, gl.FLOAT, false, 32, 16);
    gl.vertexAttribDivisor(2, 1);

    // 6. Dynamic trail + gap filament ribbons
    this.vaoRibbon = gl.createVertexArray()!;
    this.vboRibbon = gl.createBuffer()!;
    this.gpuResources.push(this.vaoFloor, this.vboFloor, this.vaoRail, this.vboRail, this.iboRail, this.vaoSphere, this.vaoShard, this.vaoQuad, this.vaoRibbon, this.vboRibbon);

    gl.bindVertexArray(this.vaoRibbon);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vboRibbon);
    gl.bufferData(gl.ARRAY_BUFFER, this.ribbonData.byteLength, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 32, 0);
    gl.enableVertexAttribArray(1);
    gl.vertexAttribPointer(1, 4, gl.FLOAT, false, 32, 16);
    gl.bindVertexArray(null);
  }

  private ensureRail(halfW: number, halfH: number): void {
    if (halfW === this.lastRailW && halfH === this.lastRailH) return;
    this.lastRailW = halfW;
    this.lastRailH = halfH;

    const gl = this.gl;
    const g = buildRoundedRailGeometry(halfW, halfH);
    this.railIdxCount = g.idx.length;
    gl.bindVertexArray(this.vaoRail);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.vboRail);
    gl.bufferData(gl.ARRAY_BUFFER, g.verts, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.iboRail);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, g.idx, gl.STATIC_DRAW);
    gl.bindVertexArray(null);
  }

  resize(cssWidth: number, cssHeight: number, dpr: number): void {
    this.cssW = Math.max(1, cssWidth);
    this.cssH = Math.max(1, cssHeight);
    this.dpr = Math.max(1, dpr);

    this.canvas.width = Math.round(this.cssW * this.dpr);
    this.canvas.height = Math.round(this.cssH * this.dpr);
    this.overlay.width = Math.round(this.cssW * this.dpr);
    this.overlay.height = Math.round(this.cssH * this.dpr);
    this.octx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  private updateCamera(sim: SlipShatterSimulation, timeSec: number): void {
    const aspect = this.cssW / this.cssH;
    const fov = 24 * (Math.PI / 180);
    const halfTanY = Math.tan(fov * 0.5);
    const halfTanX = halfTanY * aspect;

    // Fit full arena cleanly with balanced HUD breathing room matching Concepts 1-6
    const reqW = sim.bounds.halfW + 0.85;
    const reqH = sim.bounds.halfH + (sim.bounds.portrait ? 2.15 : 1.55);
    const distY = reqH / halfTanY;
    const distX = reqW / halfTanX;
    const camDist = Math.max(distX, distY) * 1.01;

    const tiltRad = (sim.bounds.portrait ? 20 : 22) * (Math.PI / 180);
    const shakeX = sim.shakeMag > 0.005 ? Math.cos(timeSec * 82) * sim.shakeMag * 0.35 : 0;
    const shakeY = sim.shakeMag > 0.005 ? Math.sin(timeSec * 97) * sim.shakeMag * 0.28 : 0;

    // Center slightly below top HUD strip cleanly
    const targetY = sim.bounds.portrait ? 0.32 : 0.25;
    const eyeX = shakeX;
    const eyeY = targetY - Math.sin(tiltRad) * camDist + shakeY;
    const eyeZ = Math.cos(tiltRad) * camDist;

    const proj = mat4Perspective(fov, aspect, 4, camDist * 3.5);
    const view = mat4LookAt(eyeX, eyeY, eyeZ, shakeX, targetY + shakeY, 0, 0, 1, 0);
    mat4Multiply(this.vp, proj, view);
    mat4Invert(this.invVp, this.vp);
  }

  screenToWorld(cssX: number, cssY: number): { x: number; y: number } {
    const ndcX = (cssX / this.cssW) * 2 - 1;
    const ndcY = 1 - (cssY / this.cssH) * 2;
    const unproj = (nz: number) => {
      const m = this.invVp;
      const x = m[0] * ndcX + m[4] * ndcY + m[8] * nz + m[12];
      const y = m[1] * ndcX + m[5] * ndcY + m[9] * nz + m[13];
      const z = m[2] * ndcX + m[6] * ndcY + m[10] * nz + m[14];
      const w = m[3] * ndcX + m[7] * ndcY + m[11] * nz + m[15];
      return { x: x / w, y: y / w, z: z / w };
    };
    const p0 = unproj(-1);
    const p1 = unproj(1);
    const dz = p1.z - p0.z;
    const t = Math.abs(dz) > 1e-6 ? -p0.z / dz : 0;
    return {
      x: p0.x + t * (p1.x - p0.x),
      y: -(p0.y + t * (p1.y - p0.y)),
    };
  }

  private projectWorld = (wx: number, wy: number, wz = 0): { sx: number; sy: number } => {
    const m = this.vp;
    const y3 = -wy;
    const cx = m[0] * wx + m[4] * y3 + m[8] * wz + m[12];
    const cy = m[1] * wx + m[5] * y3 + m[9] * wz + m[13];
    const cw = m[3] * wx + m[7] * y3 + m[11] * wz + m[15];
    const invW = Math.abs(cw) > 1e-6 ? 1 / cw : 1;
    return {
      sx: (cx * invW * 0.5 + 0.5) * this.cssW,
      sy: (0.5 - cy * invW * 0.5) * this.cssH,
    };
  };

  render(sim: SlipShatterSimulation, timeSec: number, touchHint: TouchIndicatorState): void {
    const gl = this.gl;
    this.ensureRail(sim.bounds.halfW, sim.bounds.halfH);
    this.updateCamera(sim, timeSec);

    gl.clearColor(0.028, 0.043, 0.085, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);

    // Prepare floor bounce lights
    let lCount = 0;
    const pushLight = (x: number, y: number, r: number, type: number) => {
      if (lCount >= 12) return;
      const o = lCount * 4;
      this.lightData[o + 0] = x;
      this.lightData[o + 1] = y;
      this.lightData[o + 2] = r;
      this.lightData[o + 3] = type;
      lCount += 1;
    };
    pushLight(sim.playerX, sim.playerY, 2.35, 0);
    for (const r of sim.rings) {
      if (!r.active) continue;
      const rad = r.r0 + (r.r1 - r.r0) * (1 - r.life / r.maxLife);
      pushLight(r.x, r.y, rad * 0.85, r.tone === 'orange' ? 1 : 2);
    }

    // 1. Floor grid pass
    gl.disable(gl.BLEND);
    gl.depthMask(false);
    gl.useProgram(this.progFloor);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.progFloor, 'uVP'), false, this.vp);
    gl.uniform2f(gl.getUniformLocation(this.progFloor, 'uHalfSize'), sim.bounds.halfW, sim.bounds.halfH);
    gl.uniform4fv(gl.getUniformLocation(this.progFloor, 'uLights'), this.lightData);
    gl.uniform1i(gl.getUniformLocation(this.progFloor, 'uLightCount'), lCount);
    gl.bindVertexArray(this.vaoFloor);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // 2. Gather grounded shadows, shock rings, spawn telegraphs, and player corona
    let qCount = 0;
    const pushQuad = (
      x: number,
      y: number,
      rad: number,
      kind: number,
      r: number,
      g: number,
      b: number,
      a: number
    ) => {
      if (qCount >= MAX_QUAD_INST) return;
      const o = qCount * 8;
      this.instQuadData[o + 0] = x;
      this.instQuadData[o + 1] = y;
      this.instQuadData[o + 2] = rad;
      this.instQuadData[o + 3] = kind;
      this.instQuadData[o + 4] = r;
      this.instQuadData[o + 5] = g;
      this.instQuadData[o + 6] = b;
      this.instQuadData[o + 7] = a;
      qCount += 1;
    };

    // Soft grounded contact shadows opposite top-left studio light
    for (const h of sim.hazards) {
      if (h.state === 'spawning') {
        const f = 1 - h.spawnTimer / SLIP_SHATTER_CONFIG.spawnWarnSec;
        pushQuad(h.x, h.y, h.radius * (1.2 - f * 0.2), 3, 0.2, 0.88, 0.96, 0.25 + f * 0.55);
      } else if (h.state === 'alive') {
        pushQuad(h.x + h.radius * 0.2, h.y + h.radius * 0.22, h.radius * 1.18, 0, 0, 0, 0, 0.55);
      }
    }
    pushQuad(sim.playerX + 0.14, sim.playerY + 0.16, SLIP_SHATTER_CONFIG.playerVisRadius * 1.15, 0, 0, 0, 0, 0.5);

    // Draw shadows + spawn rings (standard alpha)
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    if (qCount > 0) {
      gl.useProgram(this.progQuad);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.progQuad, 'uVP'), false, this.vp);
      gl.bindVertexArray(this.vaoQuad);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vboQuadInst);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instQuadData.subarray(0, qCount * 8));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, qCount);
    }

    // 3. Additive floor glow pass: shock rings + player lime aura + gap filaments + energy trail
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);
    let addQuads = 0;
    const pushAddQuad = (
      x: number,
      y: number,
      rad: number,
      kind: number,
      r: number,
      g: number,
      b: number,
      a: number
    ) => {
      if (addQuads >= MAX_QUAD_INST) return;
      const o = addQuads * 8;
      this.instQuadData[o + 0] = x;
      this.instQuadData[o + 1] = y;
      this.instQuadData[o + 2] = rad;
      this.instQuadData[o + 3] = kind;
      this.instQuadData[o + 4] = r;
      this.instQuadData[o + 5] = g;
      this.instQuadData[o + 6] = b;
      this.instQuadData[o + 7] = a;
      addQuads += 1;
    };

    for (const r of sim.rings) {
      if (!r.active) continue;
      const frac = 1 - r.life / r.maxLife;
      const rad = r.r0 + (r.r1 - r.r0) * frac;
      const alpha = (1 - frac) * 0.92;
      if (r.tone === 'orange') pushAddQuad(r.x, r.y, rad, 1, 1.0, 0.45, 0.12, alpha);
      else pushAddQuad(r.x, r.y, rad, 1, 0.2, 0.92, 1.0, alpha);
    }
    pushAddQuad(sim.playerX, sim.playerY, SLIP_SHATTER_CONFIG.playerVisRadius * 2.15, 2, 0.36, 1.0, 0.22, 0.65);

    if (addQuads > 0) {
      gl.useProgram(this.progQuad);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.progQuad, 'uVP'), false, this.vp);
      gl.bindVertexArray(this.vaoQuad);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vboQuadInst);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instQuadData.subarray(0, addQuads * 8));
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, addQuads);
    }

    // Build trail + candidate gap tension filament ribbons
    let ribVerts = 0;
    const pushRibVert = (x: number, y: number, z: number, bright: number, r: number, g: number, b: number, a: number) => {
      if (ribVerts >= MAX_RIBBON_VERTS) return;
      const o = ribVerts * 8;
      this.ribbonData[o + 0] = x;
      this.ribbonData[o + 1] = y;
      this.ribbonData[o + 2] = z;
      this.ribbonData[o + 3] = bright;
      this.ribbonData[o + 4] = r;
      this.ribbonData[o + 5] = g;
      this.ribbonData[o + 6] = b;
      this.ribbonData[o + 7] = a;
      ribVerts += 1;
    };

    const addSegmentQuad = (
      x0: number,
      y0: number,
      x1: number,
      y1: number,
      z: number,
      w0: number,
      w1: number,
      r: number,
      g: number,
      b: number,
      a0: number,
      a1: number
    ) => {
      const dx = x1 - x0;
      const dy = y1 - y0;
      const len = Math.hypot(dx, dy);
      if (len < 1e-4) return;
      const nx = -dy / len;
      const ny = dx / len;
      // 2 triangles (6 vertices)
      pushRibVert(x0 - nx * w0, y0 - ny * w0, z, 1, r, g, b, a0);
      pushRibVert(x0 + nx * w0, y0 + ny * w0, z, 1, r, g, b, a0);
      pushRibVert(x1 - nx * w1, y1 - ny * w1, z, 1, r, g, b, a1);

      pushRibVert(x0 + nx * w0, y0 + ny * w0, z, 1, r, g, b, a0);
      pushRibVert(x1 + nx * w1, y1 + ny * w1, z, 1, r, g, b, a1);
      pushRibVert(x1 - nx * w1, y1 - ny * w1, z, 1, r, g, b, a1);
    };

    // Cyan gap tension threads: crisp readable slice corridors on close & perfect imminent gaps
    for (const gap of sim.candidateGaps) {
      if (gap.tier === 'normal') continue;
      const strong = gap.tier === 'perfect' || sim.totalSnaps === 0;
      const pulse = 0.74 + 0.26 * Math.sin(timeSec * 12);
      const alpha = (strong ? 0.88 : 0.52) * (0.45 + 0.55 * gap.tension01) * pulse;
      addSegmentQuad(gap.ax, gap.ay, gap.bx, gap.by, 0.35, strong ? 0.11 : 0.06, strong ? 0.11 : 0.06, 0.2, 0.92, 1.0, alpha, alpha);
      addSegmentQuad(gap.ax, gap.ay, gap.bx, gap.by, 0.37, strong ? 0.038 : 0.024, strong ? 0.038 : 0.024, 0.88, 1.0, 1.0, alpha * 0.95, alpha * 0.95);
    }

    // Silky white/lime player energy trail ribbon
    if (sim.trail.length >= 2) {
      for (let i = 0; i < sim.trail.length - 1; i++) {
        const t0 = 1 - i / sim.trail.length;
        const t1 = 1 - (i + 1) / sim.trail.length;
        const p0 = sim.trail[i];
        const p1 = sim.trail[i + 1];
        addSegmentQuad(p0.x, p0.y, p1.x, p1.y, 0.34, 0.34 * t0, 0.34 * t1, 0.36, 1.0, 0.22, 0.52 * t0, 0.52 * t1);
        addSegmentQuad(p0.x, p0.y, p1.x, p1.y, 0.36, 0.13 * t0, 0.13 * t1, 1.0, 1.0, 1.0, 0.82 * t0, 0.82 * t1);
      }
    }

    if (ribVerts > 0) {
      gl.useProgram(this.progRibbon);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.progRibbon, 'uVP'), false, this.vp);
      gl.bindVertexArray(this.vaoRibbon);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vboRibbon);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.ribbonData.subarray(0, ribVerts * 8));
      gl.drawArrays(gl.TRIANGLES, 0, ribVerts);
    }

    // 4. Solid 3D depth-tested geometry pass: Cyan Arena Rail + Hazard Spheres + Player Sphere
    gl.disable(gl.BLEND);
    gl.depthMask(true);

    gl.useProgram(this.progRail);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.progRail, 'uVP'), false, this.vp);
    gl.bindVertexArray(this.vaoRail);
    gl.drawElements(gl.TRIANGLES, this.railIdxCount, gl.UNSIGNED_SHORT, 0);

    // Instanced spheres (hazards + player)
    let sphCount = 0;
    const pushSphere = (
      x: number,
      y: number,
      rad: number,
      crackDens: number,
      ax: number,
      ay: number,
      ang: number,
      kind: number,
      seed: number,
      pulse: number
    ) => {
      if (sphCount >= MAX_SPHERES) return;
      const o = sphCount * 12;
      this.instSphereData[o + 0] = x;
      this.instSphereData[o + 1] = y;
      this.instSphereData[o + 2] = rad;
      this.instSphereData[o + 3] = crackDens;
      this.instSphereData[o + 4] = ax;
      this.instSphereData[o + 5] = ay;
      this.instSphereData[o + 6] = ang;
      this.instSphereData[o + 7] = kind;
      this.instSphereData[o + 8] = seed;
      this.instSphereData[o + 9] = pulse;
      this.instSphereData[o + 10] = 0;
      this.instSphereData[o + 11] = 0;
      sphCount += 1;
    };

    for (const h of sim.hazards) {
      if (h.state !== 'alive') continue;
      const pulse = h.archetype === 'seeker' ? 0.55 + 0.45 * Math.sin(timeSec * 8 + h.seed) : 0.2;
      pushSphere(
        h.x,
        h.y,
        h.radius,
        ARCHETYPE_SPECS[h.archetype].crackDensity,
        h.rotAxisX,
        h.rotAxisY,
        h.rotAngle,
        0,
        h.seed,
        pulse
      );
    }
    if (sim.mode !== 'gameover') {
      pushSphere(sim.playerX, sim.playerY, SLIP_SHATTER_CONFIG.playerVisRadius, 0, 1, 0, 0, 1, 0, 0);
    }

    if (sphCount > 0) {
      gl.useProgram(this.progSphere);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.progSphere, 'uVP'), false, this.vp);
      gl.bindVertexArray(this.vaoSphere);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vboSphereInst);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instSphereData.subarray(0, sphCount * 12));
      gl.drawElementsInstanced(gl.TRIANGLES, this.sphereIdxCount, gl.UNSIGNED_SHORT, 0, sphCount);
    }

    // 5. 3D Tumbling Beveled Crystal Glass Fragments & Chain Shards
    let shCount = 0;
    const pushShardInst = (
      x: number,
      y: number,
      z: number,
      scale: number,
      rx: number,
      ry: number,
      rz: number,
      hot: number
    ) => {
      if (shCount >= MAX_SHARD_INST) return;
      const o = shCount * 8;
      this.instShardData[o + 0] = x;
      this.instShardData[o + 1] = y;
      this.instShardData[o + 2] = z;
      this.instShardData[o + 3] = scale;
      this.instShardData[o + 4] = rx;
      this.instShardData[o + 5] = ry;
      this.instShardData[o + 6] = rz;
      this.instShardData[o + 7] = hot;
      shCount += 1;
    };

    for (const f of sim.fragments) {
      if (!f.active) continue;
      const fade = Math.min(1, (f.life / f.maxLife) * 1.4);
      pushShardInst(f.x, f.y, f.z, f.scale * (0.4 + 0.6 * fade), f.rx, f.ry, f.rz, f.hot * fade);
    }
    for (const sh of sim.shards) {
      if (!sh.active) continue;
      pushShardInst(sh.x, sh.y, 0.45, 0.42, sh.roll, sh.pitch, -sh.yaw, 2.0);
    }

    if (shCount > 0) {
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(this.progShard);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.progShard, 'uVP'), false, this.vp);
      gl.bindVertexArray(this.vaoShard);
      gl.bindBuffer(gl.ARRAY_BUFFER, this.vboShardInst);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.instShardData.subarray(0, shCount * 8));
      gl.drawElementsInstanced(gl.TRIANGLES, this.shardIdxCount, gl.UNSIGNED_SHORT, 0, shCount);
    }

    gl.bindVertexArray(null);
    drawOverlayPopups(this.octx, this.cssW, this.cssH, this.projectWorld, sim, touchHint);
  }

  dispose(): void {
    const gl = this.gl;
    for (const r of this.gpuResources) {
      if (r instanceof WebGLBuffer) gl.deleteBuffer(r);
      else if (r instanceof WebGLVertexArrayObject) gl.deleteVertexArray(r);
      else if (r instanceof WebGLProgram) gl.deleteProgram(r);
    }
    this.gpuResources = [];
  }
}
