import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

type Part = { name?: string; mesh?: number };
type Channel = {
  buffer: number;
  byteOffset?: number;
  byteLength: number;
  count: number;
  byteStride: number;
  mode: string;
  filter?: string;
};
function inspect(name: string) {
  const file = readFileSync('public/cafe/' + name + '.glb');
  assert.equal(file.toString('ascii', 0, 4), 'glTF');
  assert.equal(file.readUInt32LE(8), file.length);
  const end = 20 + file.readUInt32LE(12);
  const doc = JSON.parse(file.toString('utf8', 20, end));
  return { doc, binary: file.subarray(end + 8) };
}

test('Café assets decode with the same Meshopt decoder as the walkthrough', async () => {
  await MeshoptDecoder.ready;
  for (const asset of [
    'story-web',
    'guest',
    'friend',
    'art/waiter',
    'art/grip',
    'art/lantern',
    'art/cake',
    'art/croissant',
    'art/plant',
    'art/pendant',
    'art/table',
    'art/chair',
    'art/china',
  ]) {
    const { doc, binary } = inspect(asset);
    assert.ok(
      doc.extensionsRequired.includes('EXT_meshopt_compression'),
      asset,
    );
    for (const view of doc.bufferViews) {
      const stream: Channel | undefined =
        view.extensions?.EXT_meshopt_compression;
      if (!stream) continue;
      const offset = stream.byteOffset ?? 0;
      assert.ok(offset + stream.byteLength <= binary.length, asset);
      MeshoptDecoder.decodeGltfBuffer(
        new Uint8Array(stream.count * stream.byteStride),
        stream.count,
        stream.byteStride,
        binary.subarray(offset, offset + stream.byteLength),
        stream.mode,
        stream.filter,
      );
    }
  }
});

test('The dinner and departure clips have matching facial and skeletal controls', () => {
  for (const asset of ['guest', 'friend', 'art/waiter']) {
    const { doc } = inspect(asset);
    assert.ok(doc.animations.some((a: Part) => a.name === 'Walk'));
    for (const name of ['LeftHandMiddle1', 'RightHandMiddle1', 'Hips', 'Head'])
      assert.ok(
        doc.nodes.some((n: Part) => n.name === name),
        name,
      );
    for (const shape of [
      'mouthSmile',
      'eyeBlinkLeft',
      'eyeBlinkRight',
      'jawOpen',
    ])
      assert.ok(doc.meshes[0].extras.targetNames.includes(shape), shape);
  }
});

test('Distant room meshes use fewer triangles than the close-up meshes', () => {
  for (const id of ['chair', 'table', 'plant', 'china', 'cake']) {
    const { doc } = inspect('art/' + id);
    const count = (n: Part) =>
      doc.meshes[n.mesh!].primitives.reduce(
        (sum: number, p: { indices: number }) =>
          sum + doc.accessors[p.indices].count,
        0,
      );
    const parts: Part[] = doc.nodes.filter((n: Part) => n.mesh !== undefined);
    for (const part of parts.filter((n) => !n.name!.endsWith('_far'))) {
      const distant = parts.find((n) => n.name === part.name + '_far');
      assert.ok(distant, part.name);
      assert.ok(count(distant) > 0 && count(distant) < count(part), part.name);
    }
  }
});

test('The scan pose includes the sleeve that continues the cropped hand mesh', () => {
  const { doc } = inspect('art/grip');
  const surfaces = new Set<string>();
  for (const node of doc.nodes) {
    if (node.mesh === undefined) continue;
    for (const part of doc.meshes[node.mesh].primitives) {
      if (doc.accessors[part.indices].count > 0)
        surfaces.add(doc.materials[part.material].name);
    }
  }
  assert.ok(surfaces.has('Skin'));
  assert.ok(surfaces.has('Outfit'));
});

test('Blender story includes every timed track and its embedded imagery', () => {
  const { doc, binary } = inspect('story-web');
  assert.equal(doc.images.length, 39);
  for (const image of doc.images) {
    const view = doc.bufferViews[image.bufferView];
    assert.ok(
      view.byteLength &&
        (view.byteOffset ?? 0) + view.byteLength <= binary.length,
    );
  }
  assert.equal(doc.skins.length, 17);
  assert.equal(doc.materials.length, 52);
  const inventory = readFileSync('docs/cafe-animations.csv', 'utf8')
    .trim()
    .split('\n')
    .slice(1);
  assert.equal(inventory.length, 71);
  assert.equal(doc.animations.length, inventory.length);
  for (const [i, line] of inventory.entries()) {
    const [name, , duration, , channels] = line.split(',');
    const clip = doc.animations[i];
    assert.equal(clip.name, name);
    assert.equal(clip.channels.length, Number(channels));
    const times = clip.samplers.map(
      ({ input }: { input: number }) => doc.accessors[input].max[0],
    );
    assert.ok(Math.abs(Math.max(...times) - Number(duration)) < 0.0001, name);
  }
});
