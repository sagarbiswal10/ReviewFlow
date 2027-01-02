import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { storyShot } from '../src/components/landing/storyCamera';

test('Café scroll plays forward and backwards on one shared clock', () => {
  for (const aspect of [390 / 786, 1200 / 750]) {
    const camera = new PerspectiveCamera(46, aspect);
    const sample = (t: number) => {
      const time = storyShot(t, camera);
      const values = [
        time,
        ...camera.position.toArray(),
        ...camera.quaternion.toArray(),
        camera.fov,
      ];
      assert.ok(values.every(Number.isFinite));
      return values;
    };
    const frames = Array.from({ length: 541 }, (_, i) => sample(i / 20));
    assert.equal(frames[60][0], 4);
    assert.equal(frames[170][0], 11.55);
    assert.equal(frames[236][0], 28.8);
    for (let i = frames.length - 1; i > 0; i--) {
      assert.ok(frames[i][0] >= frames[i - 1][0]);
      assert.deepEqual(sample(i / 20), frames[i]);
    }
  }
});
