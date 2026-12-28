import * as T from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

// Wood fibres follow warped growth rings. Use the same field for colour,
// surface relief and finish so highlights break along the grain.
export function walnut() {
  const size = 512;
  const colour = new Uint8Array(size * size * 4),
    finish = new Uint8Array(colour.length);
  let seed = 897;
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
  for (let y = 0; y < size; y++) {
    const fibre = random() - 0.5;
    for (let x = 0; x < size; x++) {
      const u = (2 * Math.PI * x) / size,
        v = (2 * Math.PI * y) / size;
      const bend =
        Math.sin(u + Math.sin(3 * v)) + 0.47 * Math.sin(2 * u - 4 * v);
      const phase = 34 * v + 3 * bend;
      const ring =
        Math.sin(phase) +
        0.47 * Math.sin(3 * phase) +
        0.18 * Math.cos(9 * phase);
      const grain =
        ring * 0.16 +
        0.27 * fibre +
        0.08 * (random() - 0.5) +
        0.13 * Math.sin(5 * v + bend);
      const i = 4 * (x + y * size);
      colour.set([128 + grain * 83, 69 + grain * 65, 43 + grain * 44, 255], i);
      finish.set([128 + 120 * grain, 182 + 83 * grain, 0, 255], i);
    }
  }
  function texture(data: Uint8Array) {
    const tex = new T.DataTexture(data, size, size);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.generateMipmaps = true;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.magFilter = T.LinearFilter;
    tex.anisotropy = 4;
    tex.needsUpdate = true;
    return tex;
  }
  const map = texture(colour),
    surface = texture(finish);
  map.colorSpace = T.SRGBColorSpace;
  return new T.MeshPhysicalMaterial({
    map,
    roughness: 0.62,
    bumpMap: surface,
    bumpScale: 0.00085,
    roughnessMap: surface,
    clearcoat: 0.21,
    clearcoatRoughness: 0.41,
  });
}

export function timberSlats(scene: T.Scene, wood: T.Material) {
  function row(count: number, length: number, width: number, depth: number) {
    const batch = new T.InstancedMesh(
      new RoundedBoxGeometry(length, width, depth, 1, 0.004),
      wood,
      count,
    );
    batch.castShadow = batch.receiveShadow = true;
    scene.add(batch);
    return batch;
  }
  // Local X is the fibre direction.
  const front = row(97, 0.89, 0.036, 0.04);
  const walls = row(48, 3, 0.045, 0.08);
  const obj = new T.Object3D();
  obj.rotation.z = Math.PI / 2;
  for (let i = 0; i < 145; i++) {
    const wall = i >= 97;
    const j = i - 97;
    obj.rotation.y = wall ? Math.PI / 2 : 0;
    if (wall)
      obj.position.set(j < 24 ? -4.28 : 4.28, 1.5, (j % 24) * 0.31 - 0.72);
    else obj.position.set((i - 48) * 0.06, 0.5, 0.9);
    obj.updateMatrix();
    const batch = wall ? walls : front;
    batch.setMatrixAt(wall ? j : i, obj.matrix);
    batch.setColorAt(
      wall ? j : i,
      new T.Color().setScalar(0.76 + 0.22 * Math.sin(i * 53)),
    );
  }
}

// A folded central vein and a tapered tip give each blade its silhouette.
export function foliage(scene: T.Scene) {
  const geometry = new T.PlaneGeometry(1, 1, 6, 14);
  const pos = geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const u = pos.getX(i) * 2,
      v = pos.getY(i) + 0.5;
    const width = Math.pow(Math.max(0, Math.sin(Math.PI * v)), 0.78);
    pos.setXYZ(i, u * width, v, 0.18 * Math.abs(u) * width - 0.76 * v * v * v);
  }
  geometry.computeVertexNormals();
  const leaves = new T.InstancedMesh(
    geometry,
    new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: 0.41 }),
    116,
  );
  leaves.castShadow = leaves.receiveShadow = true;
  const obj = new T.Object3D();
  let index = 0;
  return (x: number, z: number) => {
    for (let i = 0; i < 29; i++) {
      const angle = i * 2.39996;
      const length = 0.5 + (0.5 + 0.5 * Math.sin(i * 11.71)) * 0.62;
      obj.position.set(
        x + 0.13 * Math.sin(angle),
        0.65,
        z + 0.13 * Math.cos(angle),
      );
      obj.rotation.set(
        -0.18 - 0.37 * Math.cos(i * 2),
        angle,
        0.16 * Math.sin(i),
        'YXZ',
      );
      obj.scale.set(0.055 + 0.042 * length, length, 0.46);
      obj.updateMatrix();
      leaves.setMatrixAt(index, obj.matrix);
      leaves.setColorAt(
        index++,
        new T.Color().setHSL(
          0.245 + 0.06 * Math.sin(i),
          0.46,
          0.19 + 0.07 * Math.cos(i * 3),
        ),
      );
    }
    if (index === leaves.count) scene.add(leaves);
  };
}
