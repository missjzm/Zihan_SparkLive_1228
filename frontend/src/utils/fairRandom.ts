const UINT32_RANGE = 0x1_0000_0000; // 2^32

/**
 * Unbiased integer in `[0, maxExclusive)` using rejection sampling over Web Crypto CSPRNG.
 */
export function cryptoRandomInt(maxExclusive: number): number {
  const n = Math.floor(maxExclusive);
  if (n <= 1) return 0;

  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    const limit = UINT32_RANGE - (UINT32_RANGE % n);
    const buf = new Uint32Array(1);
    let val = 0;
    do {
      globalThis.crypto.getRandomValues(buf);
      val = buf[0];
    } while (val >= limit);
    return val % n;
  }

  return Math.floor(Math.random() * n);
}
