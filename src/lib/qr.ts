/* QR code for the authenticator app, drawn here so the secret never travels to an outside service.
   Byte mode, error correction L, versions 1–10 (up to 271 bytes), after ISO/IEC 18004. */

const EC = [0, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18]; // correction bytes per block
const BLOCKS = [0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4];
const ALIGN = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

const mul = (x: number, y: number) => {
  let z = 0;
  for (let i = 7; i >= 0; i--) {
    z = (z << 1) ^ ((z >>> 7) * 0x11d);
    z ^= ((y >>> i) & 1) * x;
  }
  return z;
};

function rawBytes(v: number): number {
  let n = (16 * v + 128) * v + 64;
  if (v >= 2) {
    const a = Math.floor(v / 7) + 2;
    n -= (25 * a - 10) * a - 55;
    if (v >= 7) n -= 36;
  }
  return Math.floor(n / 8);
}

function correction(data: number[], degree: number): number[] {
  const div = Array(degree).fill(0);
  div[degree - 1] = 1;
  let root = 1;
  for (let i = 0; i < degree; i++) {
    for (let j = 0; j < degree; j++) {
      div[j] = mul(div[j], root);
      if (j + 1 < degree) div[j] ^= div[j + 1];
    }
    root = mul(root, 2);
  }
  const rem: number[] = Array(degree).fill(0);
  for (const b of data) {
    const f = b ^ rem.shift()!;
    rem.push(0);
    div.forEach((c, i) => (rem[i] ^= mul(c, f)));
  }
  return rem;
}

/** Dark squares of the code, row by row; null when the text is too long. */
export function qr(text: string): boolean[][] | null {
  const bytes = [...new TextEncoder().encode(text)];
  let v = 1;
  const room = (n: number) => rawBytes(n) - EC[n] * BLOCKS[n];
  while (v <= 10 && bytes.length + (v < 10 ? 2 : 3) > room(v)) v++;
  if (v > 10) return null;

  const bits: number[] = [];
  const put = (val: number, len: number) => {
    for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1);
  };
  put(4, 4);
  put(bytes.length, v < 10 ? 8 : 16);
  bytes.forEach((b) => put(b, 8));
  put(0, Math.min(4, room(v) * 8 - bits.length));
  put(0, (8 - (bits.length % 8)) % 8);
  for (let pad = 0xec; bits.length < room(v) * 8; pad ^= 0xec ^ 0x11) put(pad, 8);
  const data = Array.from({ length: bits.length / 8 }, (_, i) => bits.slice(i * 8, i * 8 + 8).reduce((a, b) => a * 2 + b, 0));

  // split into blocks, add correction, interleave
  const nb = BLOCKS[v];
  const short = nb - (rawBytes(v) % nb);
  const len = Math.floor(rawBytes(v) / nb) - EC[v];
  const blocks: { d: number[]; e: number[] }[] = [];
  for (let i = 0, k = 0; i < nb; i++) {
    const d = data.slice(k, k + len + (i < short ? 0 : 1));
    k += d.length;
    blocks.push({ d, e: correction(d, EC[v]) });
  }
  const all: number[] = [];
  for (let i = 0; i <= len; i++) for (const b of blocks) if (i < b.d.length) all.push(b.d[i]);
  for (let i = 0; i < EC[v]; i++) for (const b of blocks) all.push(b.e[i]);

  const n = v * 4 + 17;
  const m = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  const fixed = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  const set = (x: number, y: number, dark: boolean) => {
    if (x < 0 || y < 0 || x >= n || y >= n) return;
    m[y][x] = dark;
    fixed[y][x] = true;
  };
  for (let i = 0; i < n; i++) {
    set(6, i, i % 2 === 0);
    set(i, 6, i % 2 === 0);
  }
  for (const [cx, cy] of [[3, 3], [n - 4, 3], [3, n - 4]])
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const r = Math.max(Math.abs(dx), Math.abs(dy));
        set(cx + dx, cy + dy, r !== 2 && r !== 4);
      }
  const al = ALIGN[v];
  al.forEach((ax, i) =>
    al.forEach((ay, j) => {
      if ((i === 0 && j === 0) || (i === 0 && j === al.length - 1) || (i === al.length - 1 && j === 0)) return;
      for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(ax + dx, ay + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
    }),
  );
  // format: level L (01), mask 0
  let rem = 8;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  const f = ((8 << 10) | rem) ^ 0x5412;
  const bit = (val: number, i: number) => ((val >>> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) set(8, i, bit(f, i));
  set(8, 7, bit(f, 6));
  set(8, 8, bit(f, 7));
  set(7, 8, bit(f, 8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, bit(f, i));
  for (let i = 0; i < 8; i++) set(n - 1 - i, 8, bit(f, i));
  for (let i = 8; i < 15; i++) set(8, n - 15 + i, bit(f, i));
  set(8, n - 8, true);
  if (v >= 7) {
    let r = v;
    for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >>> 11) * 0x1f25);
    const w = (v << 12) | r;
    for (let i = 0; i < 18; i++) {
      const a = n - 11 + (i % 3);
      const b = Math.floor(i / 3);
      set(a, b, bit(w, i));
      set(b, a, bit(w, i));
    }
  }
  // zigzag, with mask 0 applied on the way
  let k = 0;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < n; vert++)
      for (let j = 0; j < 2; j++) {
        const x = right - j;
        const y = ((right + 1) & 2) === 0 ? n - 1 - vert : vert;
        if (fixed[y][x]) continue;
        const dark = k < all.length * 8 && ((all[k >>> 3] >>> (7 - (k & 7))) & 1) === 1;
        k++;
        m[y][x] = dark !== ((x + y) % 2 === 0);
      }
  }
  return m;
}

/** One SVG path of the code, one unit per square. */
export function qrPath(text: string): { d: string; size: number } | null {
  const m = qr(text);
  if (!m) return null;
  return { size: m.length, d: m.flatMap((r, y) => r.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ""))).join("") };
}
