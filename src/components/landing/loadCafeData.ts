type Part = { url: string; size: number };

function validate(data: ArrayBuffer) {
  const header = new DataView(data);
  if (
    data.byteLength < 12 ||
    header.getUint32(0, true) !== 0x46546c67 ||
    header.getUint32(4, true) !== 2 ||
    header.getUint32(8, true) !== data.byteLength
  ) {
    throw new Error('Invalid or incomplete café GLB');
  }
}

async function download(url: string, signal: AbortSignal) {
  const response = await fetch(url, { signal });
  if (
    !response.ok ||
    response.headers.get('content-type')?.includes('text/html')
  ) {
    throw new Error(
      `Invalid café response for ${url.split('?')[0]} (${response.status})`,
    );
  }
  return response;
}

export async function loadCafeData(
  url: string,
  parts: Part[],
  signal: AbortSignal,
) {
  if (parts.length) {
    const batch = new AbortController();
    const cancel = () => batch.abort();
    if (signal.aborted) cancel();
    signal.addEventListener('abort', cancel);
    try {
      let length = 0;
      const queue = parts.map((part) => {
        const offset = length;
        length += part.size;
        return { ...part, offset };
      });
      const bytes = new Uint8Array(length);
      async function worker() {
        for (let part = queue.shift(); part; part = queue.shift()) {
          const response = await download(part.url, batch.signal);
          const chunk = await response.arrayBuffer();
          if (chunk.byteLength !== part.size)
            throw new Error('Incomplete café asset part');
          bytes.set(new Uint8Array(chunk), part.offset);
        }
      }
      await Promise.all(
        Array.from({ length: Math.min(4, parts.length) }, worker),
      );
      validate(bytes.buffer);
      return {
        data: bytes.buffer,
        base: new URL('.', new URL(url, globalThis.location?.href)).href,
      };
    } catch (error) {
      cancel();
      if (signal.aborted) throw error;
      console.warn('Café parts unavailable, trying the full GLB.', error);
    } finally {
      signal.removeEventListener('abort', cancel);
    }
  }
  const response = await download(url, signal);
  const data = await response.arrayBuffer();
  validate(data);
  return {
    data,
    base: new URL('.', response.url || new URL(url, globalThis.location?.href))
      .href,
  };
}
