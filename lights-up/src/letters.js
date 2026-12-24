// Turns the site's own headline font into solid letters: draw a glyph, trace its edge, push it into 3D.
import { Shape, Path, ExtrudeGeometry, Vector2 } from "three";

const EM = 320;
// Marching squares. Each case lists directed steps between cell edges (top, right, bottom, left), inside kept on the left.
const STEP = { 1: "LT", 2: "TR", 3: "LR", 4: "RB", 5: "LTRB", 6: "TB", 7: "LB", 8: "BL", 9: "BT", 10: "TRBL", 11: "BR", 12: "RL", 13: "RT", 14: "TL" };

function trace(alpha, W, H) {
  const next = new Map(), at = new Map(), T = 128;
  const edge = (x, y, e) => (e === "T" ? 2 * (y * W + x) : e === "B" ? 2 * ((y + 1) * W + x) : e === "L" ? 2 * (y * W + x) + 1 : 2 * (y * W + x + 1) + 1);
  const point = (k) => {
    if (at.has(k)) return at.get(k);
    const i = k >> 1, x = i % W, y = (i / W) | 0, v = k & 1, a = alpha[i], b = alpha[i + (v ? W : 1)], t = (T - a) / (b - a);
    const p = v ? [x, y + t] : [x + t, y];
    at.set(k, p); return p;
  };
  for (let y = 0; y < H - 1; y++) for (let x = 0; x < W - 1; x++) {
    const i = y * W + x, c = (alpha[i] >= T) | ((alpha[i + 1] >= T) << 1) | ((alpha[i + W + 1] >= T) << 2) | ((alpha[i + W] >= T) << 3), s = STEP[c];
    if (s) for (let j = 0; j < s.length; j += 2) next.set(edge(x, y, s[j]), edge(x, y, s[j + 1]));
  }
  const loops = [];
  while (next.size) {
    const start = next.keys().next().value, loop = []; let k = start;
    while (next.has(k)) { loop.push(point(k)); const n = next.get(k); next.delete(k); k = n; }
    if (loop.length > 12) loops.push(loop);
  }
  return loops;
}

function simplify(pts, tol) { // Douglas-Peucker on a closed loop, split at its two farthest points
  const far = (a) => pts.reduce((m, p, i) => { const d = (p[0] - a[0]) ** 2 + (p[1] - a[1]) ** 2; return d > m[1] ? [i, d] : m; }, [0, 0])[0];
  const i = far(pts[0]), ring = pts.slice(i).concat(pts.slice(0, i)), j = ring.reduce((m, p, n) => { const d = (p[0] - ring[0][0]) ** 2 + (p[1] - ring[0][1]) ** 2; return d > m[1] ? [n, d] : m; }, [0, 0])[0];
  const run = (a) => {
    const keep = new Uint8Array(a.length), stack = [[0, a.length - 1]]; keep[0] = keep[a.length - 1] = 1;
    while (stack.length) {
      const [s, e] = stack.pop(), dx = a[e][0] - a[s][0], dy = a[e][1] - a[s][1], L = Math.hypot(dx, dy) || 1; let m = 0, w = tol;
      for (let n = s + 1; n < e; n++) { const d = Math.abs(dy * (a[n][0] - a[s][0]) - dx * (a[n][1] - a[s][1])) / L; if (d > w) { w = d; m = n; } }
      if (m) { keep[m] = 1; stack.push([s, m], [m, e]); }
    }
    return a.filter((_, n) => keep[n]);
  };
  return run(ring.slice(0, j + 1)).slice(0, -1).concat(run(ring.slice(j).concat([ring[0]])).slice(0, -1));
}

// Tracing clips every sharp corner by half a pixel. Put the true corner back where two straight edges meet.
function corners(p) {
  const out = [], n = p.length, len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  for (let i = 0; i < n; i++) {
    const a = p[(i + n - 1) % n], b = p[i], c = p[(i + 1) % n], d = p[(i + 2) % n];
    if (len(b, c) < 2 && len(a, b) > 5 && len(c, d) > 5) {
      const rx = b[0] - a[0], ry = b[1] - a[1], sx = d[0] - c[0], sy = d[1] - c[1], k = rx * sy - ry * sx;
      if (Math.abs(k) > 0.05 * len(a, b) * len(c, d)) { const t = ((c[0] - a[0]) * sy - (c[1] - a[1]) * sx) / k, q = [a[0] + rx * t, a[1] + ry * t]; if (len(q, b) < 4) { out.push(q); i++; continue; } }
    }
    out.push(b);
  }
  return out.filter((q, i) => len(q, out[(i + 1) % out.length]) > 0.6);
}

const area = (p) => p.reduce((s, a, i) => { const b = p[(i + 1) % p.length]; return s + a[0] * b[1] - b[0] * a[1]; }, 0) / 2;

/** Returns one geometry per letter with its x position, for a word whose capitals stand `height` tall on y = 0. */
export async function standingWord(word, { height = 2, depth = 1, tracking = 0, family = "Syne", weight = 800, undotted = false } = {}) {
  await document.fonts.load(`${weight} ${EM}px ${family}`, word);
  const c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true }), pad = 24;
  c.width = EM * 1.7; c.height = EM * 1.5;
  const font = () => { g.font = `${weight} ${EM}px ${family}, sans-serif`; g.fillStyle = "#fff"; g.textBaseline = "alphabetic"; };
  font(); const cap = g.measureText("H").actualBoundingBoxAscent, k = height / cap, base = Math.round(EM);
  const out = [], cache = new Map(); let i = 0;
  for (const ch of word) {
    const x = g.measureText(word.slice(0, i + 1)).width - g.measureText(ch).width + tracking * EM * i; i++;
    if (!cache.has(ch)) {
      g.clearRect(0, 0, c.width, c.height); font(); g.fillText(ch, pad, base);
      const d = g.getImageData(0, 0, c.width, c.height).data, a = new Uint8Array(c.width * c.height);
      for (let n = 0; n < a.length; n++) a[n] = d[n * 4 + 3];
      const loops = trace(a, c.width, c.height).map((l) => corners(simplify(l, 0.28)).map(([px, py]) => [(px - pad) * k, (base - py) * k]));
      loops.sort((p, q) => Math.abs(area(q)) - Math.abs(area(p)));
      let dot = null; // An undotted i: the dot is left out, and only its place is kept.
      if (ch === "i" && undotted) { const d = loops.splice(1).flat(), X = d.map((q) => q[0]), Y = d.map((q) => q[1]); dot = { x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y) }; }
      // Separate parts (the dot of an i) become their own shapes; openings go to the smallest part around them.
      const v = (l) => l.map((p) => new Vector2(p[0], p[1])), out0 = area(loops[0]) < 0, parts = loops.filter((l) => area(l) < 0 === out0), s = parts.map((l) => new Shape(v(l)));
      const around = (l, [px, py]) => l.reduce((r, [x, y], i) => { const [X, Y] = l[(i + l.length - 1) % l.length]; return (y > py) !== (Y > py) && px < ((X - x) * (py - y)) / (Y - y) + x ? !r : r; }, false);
      for (const h of loops) if (area(h) < 0 !== out0) { let j = parts.length; while (j-- > 0 && !around(parts[j], h[0])); if (j >= 0) s[j].holes.push(new Path(v(h))); }
      const b = height * 0.018, geo = new ExtrudeGeometry(s, { depth, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2, curveSegments: 1 });
      geo.translate(0, 0, -depth / 2); geo.computeBoundingBox(); cache.set(ch, { geo, loops, dot });
    }
    const { geo, loops, dot } = cache.get(ch); out.push({ ch, x: x * k, geometry: geo, loops, dot });
  }
  const last = out[out.length - 1];
  return { letters: out, width: last.x + last.geometry.boundingBox.max.x, em: EM * k, low: Math.min(...out.map((o) => o.geometry.boundingBox.min.y)), high: Math.max(...out.map((o) => o.geometry.boundingBox.max.y)) };
}
