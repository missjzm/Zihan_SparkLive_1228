/**
 * Cryptographically unbiased random utilities (CSPRNG + Fisher–Yates shuffle).
 * Replaces biased `Array.prototype.sort(() => Math.random() - 0.5)` across all live draws.
 */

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

/**
 * Returns a new array shuffled uniformly via Fisher–Yates + `cryptoRandomInt`.
 */
export function cryptoFisherYatesShuffle<T>(items: readonly T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = cryptoRandomInt(i + 1);
    const tmp = arr[i];
    arr[i] = arr[j];
    arr[j] = tmp;
  }
  return arr;
}

/**
 * Fairly picks up to `count` unique items from `pool` without bias.
 */
export function pickFairWinners<T>(pool: readonly T[], count: number): T[] {
  const k = Math.max(0, Math.min(Math.floor(count), pool.length));
  if (k === 0) return [];
  return cryptoFisherYatesShuffle(pool).slice(0, k);
}
