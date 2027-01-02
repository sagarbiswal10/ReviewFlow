import { fileURLToPath } from 'node:url';
import { NodeIO, PropertyType } from '@gltf-transform/core';
import {
  ALL_EXTENSIONS,
  EXTMeshoptCompression,
  EXTTextureWebP,
} from '@gltf-transform/extensions';
import { dedup, resample, join, prune } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';
await MeshoptEncoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const asset = (name) =>
  fileURLToPath(new URL('../../public/cafe/' + name, import.meta.url));
const doc = await io.read(asset('ReviewFlow-Busy-Cafe-Story.glb'));
const root = doc.getRoot();
// Keep named materials and all animated hierarchies. Merge only static
// siblings in the same room section to retain frustum culling.
const animated = new Set(
  root
    .listAnimations()
    .flatMap((clip) => clip.listChannels().map((c) => c.getTargetNode())),
);
const zones = new Map();
for (const node of root.listScenes()[0].listChildren()) {
  if (
    animated.has(node) ||
    node.getSkin() ||
    node.listChildren().length ||
    !node.getMesh()
  )
    continue;
  const [x, , z] = node.getTranslation();
  const zone = Math.floor(x / 5) + ',' + Math.floor(z / 5);
  if (!zones.has(zone)) zones.set(zone, new Set());
  zones.get(zone).add(node);
}
for (const zone of zones.values()) {
  if (zone.size >= 4)
    await doc.transform(
      join({ filter: (node) => zone.has(node), cleanup: false }),
    );
}
await doc.transform(
  prune({ keepLeaves: true, keepAttributes: true, keepIndices: true }),
  dedup({
    propertyTypes: [
      PropertyType.ACCESSOR,
      PropertyType.TEXTURE,
      PropertyType.MESH,
    ],
  }),
  resample({ tolerance: 0.00001 }),
);
doc.createExtension(EXTTextureWebP).setRequired(true);
for (const image of root.listTextures()) {
  const name = image.getName();
  console.log(name, image.getSize());
  if (/screen|post/.test(name)) continue;
  const size = /rp_.*_dif/.test(name)
    ? 2048
    : /rough|disp|gloss/.test(name)
      ? 512
      : 1024;
  image
    .setImage(
      await sharp(image.getImage())
        .resize(size, size, { fit: 'inside', withoutEnlargement: true })
        .webp({ quality: 88 })
        .toBuffer(),
    )
    .setMimeType('image/webp');
}
doc
  .createExtension(EXTMeshoptCompression)
  .setRequired(true)
  .setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(asset('story-web.glb'), doc);
