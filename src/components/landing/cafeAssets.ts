import * as T from 'three';
import type { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { HDRLoader } from 'three/examples/jsm/loaders/HDRLoader.js';

const directory = '/cafe/art/';
const models = [
  'chair',
  'table',
  'plant',
  'croissant',
  'cake',
  'china',
  'pendant',
  'lantern',
] as const;
type Model = (typeof models)[number];
const finishes = ['plaster', 'walnut', 'granite'] as const;
type Finish = (typeof finishes)[number];

// Keep the exported quantization transforms intact. The near and simplified
// meshes share material maps, with each variant batched across the entire room.
export async function loadCafeAssets(
  loader: GLTFLoader,
  textures: T.TextureLoader,
) {
  const [sky, files, surfaces] = await Promise.all([
    new HDRLoader().loadAsync(directory + 'night.hdr'),
    Promise.all(
      models.map((name) => loader.loadAsync(directory + name + '.glb')),
    ),
    Promise.all(
      finishes.map((name) =>
        Promise.all(
          ['diff', 'nor_gl', 'arm'].map(async (channel) => {
            const texture = await textures.loadAsync(
              directory + name + '-' + channel + '.webp',
            );
            texture.wrapS = texture.wrapT = T.RepeatWrapping;
            texture.anisotropy = 4;
            if (channel === 'diff') texture.colorSpace = T.SRGBColorSpace;
            return texture;
          }),
        ),
      ),
    ),
  ]);
  sky.mapping = T.EquirectangularReflectionMapping;
  function surface(
    name: Finish,
    u: number,
    v: number,
    roughness: number,
    tint: string,
  ) {
    const [map, normalMap, packed] = surfaces[finishes.indexOf(name)];
    for (const tex of [map, normalMap, packed]) tex.repeat.set(u, v);
    return new T.MeshPhysicalMaterial({
      color: tint,
      map,
      normalMap,
      normalScale: new T.Vector2(0.58, 0.58),
      aoMap: packed,
      roughnessMap: packed,
      roughness,
      metalness: 0,
      clearcoat: name === 'plaster' ? 0 : 0.18,
      clearcoatRoughness: 0.34,
    });
  }
  type Part = { mesh: T.Mesh; matrix: T.Matrix4; far: boolean };
  const library = new Map<string, Part[]>();
  files.forEach(({ scene }, i) => {
    scene.updateMatrixWorld(true);
    scene.traverse((obj) => {
      if (!(obj instanceof T.Mesh)) return;
      const mat = obj.material as T.MeshStandardMaterial;
      const model = models[i];
      let key: string = model;
      if (model === 'china')
        key = obj.name.includes('teapot')
          ? 'pot'
          : obj.name.includes('saucer')
            ? 'saucer'
            : obj.name.includes('plate')
              ? 'plate'
              : 'cup';
      if (model === 'pendant' || model === 'lantern') {
        if (/glass|globe|bulb/i.test(mat.name)) {
          mat.color.set('#ffe5bc');
          mat.emissive.set('#ffd39a');
          mat.emissiveIntensity = model === 'lantern' ? 2 : 3;
          mat.transparent = false;
          mat.opacity = 1;
          mat.depthWrite = true;
        }
      }
      if (model === 'chair') mat.color.multiply(new T.Color('#986799'));
      if (mat.map) mat.map.anisotropy = 4;
      const group = library.get(key) ?? [];
      group.push({
        mesh: obj,
        matrix: obj.matrixWorld.clone(),
        far: obj.name.endsWith('_far'),
      });
      library.set(key, group);
    });
  });
  // Recenter each part of the porcelain service independently.
  for (const [name, parts] of library) {
    if (!['plate', 'saucer', 'cup', 'pot'].includes(name)) continue;
    const bounds = new T.Box3();
    for (const { mesh } of parts) bounds.expandByObject(mesh);
    const center = bounds.getCenter(new T.Vector3());
    for (const p of parts)
      p.matrix.premultiply(
        new T.Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z),
      );
  }
  const placements = new Map<string, T.Object3D[]>();
  function place(
    parent: T.Object3D,
    name: Exclude<Model, 'china'> | 'cup' | 'saucer' | 'plate' | 'pot',
    x: number,
    y: number,
    z: number,
    scale = 1,
    yaw = 0,
  ) {
    const anchor = new T.Object3D();
    anchor.position.set(x, y, z);
    anchor.rotation.y = yaw;
    anchor.scale.setScalar(scale);
    parent.add(anchor);
    const items = placements.get(name) ?? [];
    items.push(anchor);
    placements.set(name, items);
    return anchor;
  }
  function batch(scene: T.Scene) {
    const updates: Array<(eye: T.Vector3) => void> = [];
    const matrix = new T.Matrix4(),
      pos = new T.Vector3();
    for (const [name, items] of placements) {
      const parts = library.get(name)!;
      const lod = parts.some((p) => p.far);
      const draws = parts.map((part) => {
        const obj = new T.InstancedMesh(
          part.mesh.geometry,
          part.mesh.material,
          items.length,
        );
        obj.name = name + (part.far ? ' distant' : '');
        obj.castShadow = !['pendant', 'lantern'].includes(name);
        obj.receiveShadow = true;
        obj.instanceMatrix.setUsage(T.DynamicDrawUsage);
        scene.add(obj);
        return { ...part, obj };
      });
      const range = name === 'chair' || name === 'table' ? 4.6 : 2.8;
      const distant = items.map(() => false);
      const previous = items.map(() => new T.Matrix4());
      let initialized = false;
      updates.push((eye) => {
        let dirty = !initialized;
        items.forEach((anchor, i) => {
          anchor.updateWorldMatrix(true, false);
          pos.setFromMatrixPosition(anchor.matrixWorld);
          const far =
            lod && pos.distanceTo(eye) > range + (distant[i] ? -0.18 : 0.18);
          if (far !== distant[i] || !previous[i].equals(anchor.matrixWorld)) {
            dirty = true;
            distant[i] = far;
            previous[i].copy(anchor.matrixWorld);
          }
        });
        if (!dirty) return;
        initialized = true;
        for (const { obj } of draws) obj.count = 0;
        items.forEach((anchor, i) => {
          for (const d of draws)
            if (d.far === distant[i]) {
              d.obj.setMatrixAt(
                d.obj.count++,
                matrix.multiplyMatrices(anchor.matrixWorld, d.matrix),
              );
            }
        });
        for (const { obj } of draws) {
          obj.visible = obj.count > 0;
          obj.instanceMatrix.needsUpdate = true;
          obj.boundingSphere = null;
        }
      });
    }
    return (eye: T.Vector3) => {
      for (const update of updates) update(eye);
    };
  }
  return {
    place,
    surface,
    sky,
    batch,
    pavingNormal: surfaces[finishes.indexOf('granite')][1],
  };
}
export type CafeAssets = Awaited<ReturnType<typeof loadCafeAssets>>;
