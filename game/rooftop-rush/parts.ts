import * as T from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

export type Point = [number, number, number];
const up = new T.Vector3(0, 1, 0);

// Batch rigid pieces by moving part. A wheel with spokes, brake discs and
// separate tread blocks still costs one draw call.
export class Parts {
  private pieces: T.BufferGeometry[] = [];

  add(raw: T.BufferGeometry, color: string, p: Point, rotation?: T.Quaternion) {
    const g = raw.index ? raw.toNonIndexed() : raw;
    if (rotation) g.applyQuaternion(rotation);
    g.translate(...p);
    g.deleteAttribute('uv');
    const rgb = new T.Color(color);
    const colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) rgb.toArray(colors, i);
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    this.pieces.push(g);
  }

  box(p: Point, dims: Point, color: string, roll = 0) {
    this.add(new T.BoxGeometry(...dims).rotateZ(roll), color, p);
  }

  ball(p: Point, scale: Point, color: string, roll = 0) {
    this.add(new T.SphereGeometry(1, 16, 12).scale(...scale).rotateZ(roll), color, p);
  }

  tube(a: Point, b: Point, radius: number, color: string, end = radius, sides = 10) {
    const v = new T.Vector3(...a), d = new T.Vector3(...b).sub(v);
    this.add(new T.CylinderGeometry(end, radius, d.length(), sides), color,
      v.addScaledVector(d, 0.5).toArray(), new T.Quaternion().setFromUnitVectors(up, d.normalize()));
  }

  mesh(parent: T.Object3D, unlit = false) {
    const geometry = mergeGeometries(this.pieces);
    this.pieces.length = 0;
    const material = unlit ? new T.MeshBasicMaterial({ vertexColors: true }) :
      new T.MeshLambertMaterial({ vertexColors: true });
    const mesh = new T.Mesh(geometry, material);
    parent.add(mesh);
    return mesh;
  }
}

export function clearScene(group: T.Object3D) {
  group.traverse(o => {
    if (o instanceof T.Mesh) {
      o.geometry.dispose();
      if (o instanceof T.InstancedMesh) o.dispose();
      const mats: T.Material[] = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach(m => m.dispose());
    }
  });
  group.clear();
}
