import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CafeWalk,
  canWalk,
  distance,
  table,
} from '../src/components/landing/cafeWalk';

test('The guide reaches the couple without cutting through seating from all aisles', () => {
  for (const [x, z] of [
    [0, 14.5],
    [-0.4, 10],
    [-3.75, -4],
    [-3.55, 7],
    [0, -4.1],
    [2.4, 3.2],
    [3.95, 7.75],
    [3.9, -3.6],
    [4.25, 2.28],
  ]) {
    const walk = new CafeWalk();
    Object.assign(walk, { x, z, yaw: Math.PI });
    walk.guide(true);
    for (let i = 0; i < 1200 && walk.settle < 1; i++) {
      const previous = { x: walk.x, z: walk.z };
      walk.advance(1 / 30);
      assert.ok(distance(previous, walk) <= 1.85 / 30 + 1e-6);
      assert.ok(canWalk(walk.x, walk.z), JSON.stringify(walk));
    }
    assert.equal(walk.settle, 1);
    assert.ok(distance(walk, table) < 0.02);
  }
});
test('Free exploration respects the entrance and furniture boundaries and can resume guidance', () => {
  const walk = new CafeWalk();
  walk.guide(false);
  walk.keys.add('KeyD');
  for (let i = 0; i < 120; i++) walk.advance(1 / 60);
  assert.ok(walk.x <= 0.43 && walk.x > 0.3);
  walk.keys.clear();
  walk.keys.add('ArrowUp');
  for (let i = 0; i < 300; i++) walk.advance(1 / 60);
  assert.ok(walk.z < 6);
  walk.look(Math.PI / 2, 10);
  for (let i = 0; i < 60; i++) walk.advance(1 / 60);
  assert.ok(walk.x <= 0.68 && walk.pitch > -Math.PI / 2);
  walk.guide(true);
  assert.equal(walk.keys.size, 0);
  for (let i = 0; i < 500; i++) walk.advance(0.05);
  assert.ok(distance(walk, table) < 0.02);
});
