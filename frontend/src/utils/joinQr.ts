// QR Model 2, byte mode, error correction L. Versions 1–9 use equal-size blocks.
const formats = [
  // data bytes per block, check bytes, block count, alignment centers
  [19, 7, 1, []], [34, 10, 1, [6, 18]], [55, 15, 1, [6, 22]],
  [80, 20, 1, [6, 26]], [108, 26, 1, [6, 30]], [68, 18, 2, [6, 34]],
  [78, 20, 2, [6, 22, 38]], [97, 24, 2, [6, 24, 42]], [116, 30, 2, [6, 26, 46]],
] as const;

function multiply(a: number, b: number) {
  let result = 0;
  while (b) {
    if (b & 1) result ^= a;
    b >>= 1;
    a = (a << 1) ^ (a & 128 ? 0x11d : 0);
  }
  return result;
}

function parity(data: number[], degree: number) {
  let polynomial = [1];
  let root = 1;
  for (let i = 0; i < degree; i++) {
    const next = [...polynomial, 0];
    polynomial.forEach((v, j) => { next[j + 1] ^= multiply(v, root); });
    polynomial = next;
    root = multiply(root, 2);
  }
  const check = Array<number>(degree).fill(0);
  for (const v of data) {
    const factor = check.shift()! ^ v;
    check.push(0);
    for (let j = 0; j < degree; j++) check[j] ^= multiply(polynomial[j + 1], factor);
  }
  return check;
}

function codewords(bytes: Uint8Array, version: number) {
  const [size, checks, count] = formats[version - 1];
  const data = [0x40 | (bytes.length >> 4), bytes.length << 4 & 255];
  for (const byte of bytes) {
    data[data.length - 1] |= byte >> 4;
    data.push((byte << 4) & 255);
  }
  for (let i = 0; data.length < size * count; i++) data.push(i % 2 ? 0x11 : 0xec);
  const blocks = Array.from({ length: count }, (_, i) => {
    const block = data.slice(i * size, (i + 1) * size);
    return block.concat(parity(block, checks));
  });
  return blocks[0].flatMap((_, i) => blocks.map((row) => row[i]));
}

type Grid = (boolean | undefined)[][];

function patterns(grid: Grid, version: number) {
  const n = grid.length;
  const square = (cx: number, cy: number, radius: number) => {
    for (let y = Math.max(0, cy - radius); y <= Math.min(n - 1, cy + radius); y++) {
      for (let x = Math.max(0, cx - radius); x <= Math.min(n - 1, cx + radius); x++) {
        const distance = Math.max(Math.abs(x - cx), Math.abs(y - cy));
        grid[y][x] = radius === 4 ? distance !== 2 && distance !== 4 : distance !== 1;
      }
    }
  };
  square(3, 3, 4);
  square(n - 4, 3, 4);
  square(3, n - 4, 4);
  const centers = formats[version - 1][3];
  for (const x of centers) {
    for (const y of centers) {
      if (grid[y][x] === undefined) square(x, y, 2);
    }
  }
  for (let i = 8; i < n - 8; i++) {
    grid[i][6] ??= i % 2 === 0;
    grid[6][i] ??= i % 2 === 0;
  }
  // Format bits for L, mask pattern 0.
  for (let i = 0; i < 15; i++) {
    const dark = Boolean((0x77c4 >> i) & 1);
    grid[i < 6 ? i : i < 8 ? i + 1 : n - 15 + i][8] = dark;
    grid[8][i < 8 ? n - 1 - i : i === 8 ? 7 : 14 - i] = dark;
  }
  grid[n - 8][8] = true;
  if (version < 7) return;
  let remainder = version;
  for (let i = 0; i < 12; i++) remainder = (remainder << 1) ^ ((remainder >> 11) * 0x1f25);
  const bits = (version << 12) | remainder;
  for (let i = 0; i < 18; i++) {
    const x = n - 11 + i % 3;
    const y = Math.floor(i / 3);
    grid[y][x] = grid[x][y] = Boolean((bits >> i) & 1);
  }
}

export function buildQrMatrix(url: string): boolean[][] {
  const bytes = new TextEncoder().encode(url);
  const version = 1 + formats.findIndex(([size, , count]) => bytes.length + 2 <= size * count);
  if (!version) return [];
  const n = 17 + version * 4;
  const grid: Grid = Array.from({ length: n }, () => Array(n));
  patterns(grid, version);
  const words = codewords(bytes, version);
  let bit = 0;
  let up = true;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right--;
    for (let i = 0; i < n; i++) {
      const y = up ? n - i - 1 : i;
      for (const x of [right, right - 1]) {
        if (grid[y][x] !== undefined) continue;
        const dark = Boolean((words[bit >> 3] >> (7 - bit % 8)) & 1);
        grid[y][x] = dark !== ((x + y) % 2 === 0);
        bit++;
      }
    }
    up = !up;
  }
  return grid as boolean[][];
}
