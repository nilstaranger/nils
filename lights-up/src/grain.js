// One tiling picture of concrete-like grain: broad clouds in red, finer ones in green, speckle in blue.
const lerp = (a, b, t) => a + (b - a) * t;
let made;
export function grainPixels(n = 256) {
  if (made) return made;
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647), layer = (cells, oct) => {
    const out = new Float32Array(n * n); let amp = 0.5, c = cells;
    for (let o = 0; o < oct; o++, c *= 2, amp /= 2) { const g = Float32Array.from({ length: c * c }, rnd); for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x / n) * c, v = (y / n) * c, i = u | 0, j = v | 0, a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b), i1 = (i + 1) % c, j1 = (j + 1) % c; out[y * n + x] += amp * lerp(lerp(g[j * c + i], g[j * c + i1], s), lerp(g[j1 * c + i], g[j1 * c + i1], s), t); } }
    return out;
  };
  const r = layer(6, 5), g = layer(10, 5), b = layer(64, 2), d = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) { d[i * 4] = r[i] * 255; d[i * 4 + 1] = g[i] * 255; d[i * 4 + 2] = b[i] * 340; d[i * 4 + 3] = 255; }
  return (made = d);
}
