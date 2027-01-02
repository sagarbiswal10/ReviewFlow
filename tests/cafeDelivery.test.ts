import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadCafeData } from '../src/components/landing/loadCafeData';

const url = 'https://example.org/cafe/story-web.glb';
const model = new Uint8Array([
  103, 108, 84, 70, 2, 0, 0, 0, 16, 0, 0, 0, 0, 1, 2, 3,
]);
const parts = [
  { url: '/assets/a.bin', size: 8 },
  { url: '/assets/b.bin', size: 8 },
];

test('Café assembles static parts in file order even when they arrive in reverse', async (t) => {
  t.mock.method(globalThis, 'fetch', async (path: string) => {
    if (path === parts[0].url) {
      await new Promise((resolve) => setTimeout(resolve, 10));
      return new Response(model.slice(0, 8));
    }
    assert.equal(path, parts[1].url);
    return new Response(model.slice(8));
  });
  const result = await loadCafeData(url, parts, new AbortController().signal);
  assert.deepEqual(new Uint8Array(result.data), model);
  assert.equal(result.base, 'https://example.org/cafe/');
});

test('Café retries a complete GLB when a part is an HTML rewrite or truncated', async (t) => {
  for (const body of ['<html>', 'short']) {
    const mock = t.mock.method(globalThis, 'fetch', async (path: string) =>
      path === url
        ? new Response(model)
        : new Response(body, {
            headers: {
              'Content-Type':
                body === 'short' ? 'application/octet-stream' : 'text/html',
            },
          }),
    );
    const result = await loadCafeData(url, parts, new AbortController().signal);
    assert.deepEqual(new Uint8Array(result.data), model);
    mock.mock.restore();
  }
});

test('Café rejects incomplete downloads and stops retries when closed', async (t) => {
  const controller = new AbortController();
  const requests: string[] = [];
  t.mock.method(
    globalThis,
    'fetch',
    async (path: string, init: RequestInit) => {
      init.signal?.throwIfAborted();
      requests.push(path);
      return new Response(model.slice(0, 12));
    },
  );
  await assert.rejects(loadCafeData(url, [], controller.signal), /incomplete/);
  controller.abort();
  await assert.rejects(loadCafeData(url, parts, controller.signal), {
    name: 'AbortError',
  });
  assert.deepEqual(requests, [url]);
});
