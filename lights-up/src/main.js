import { WebGLRenderer, Scene, PerspectiveCamera, Mesh, Group, ShaderMaterial, PlaneGeometry, SphereGeometry, BufferGeometry, BufferAttribute, WebGLRenderTarget, HalfFloatType, FloatType, RedFormat, DataTexture, DataUtils, LinearFilter, CanvasTexture, VideoTexture, Texture, TextureLoader, Vector2, Vector3, Vector4, Color, BackSide, NoBlending, OrthographicCamera, RepeatWrapping, LinearMipmapLinearFilter, NoColorSpace } from "three";
import { standingWord } from "./letters.js";
import * as S from "./shaders.js";
import { grainPixels } from "./grain.js";

const W = 12, DEPTH = 0.5, LIFT = 0.4; // the name is 12 units wide and hovers just above the floor
export const LAND = 0.29; // how far along the sun reaches its place as the dot of the i
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t;
const ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Smooth path through keys [p, ...values], with no overshoot and no stopping at each key.
function path(keys) {
  const n = keys.length, m = keys[0].length - 1, T = keys.map(() => new Array(m).fill(0));
  for (let c = 0; c < m; c++) {
    const s = []; for (let i = 0; i < n - 1; i++) s.push((keys[i + 1][c + 1] - keys[i][c + 1]) / (keys[i + 1][0] - keys[i][0]));
    for (let i = 1; i < n - 1; i++) T[i][c] = s[i - 1] * s[i] <= 0 ? 0 : (2 * s[i - 1] * s[i]) / (s[i - 1] + s[i]);
  }
  return (p) => {
    p = clamp(p, keys[0][0], keys[n - 1][0]); let i = 0; while (i < n - 2 && p > keys[i + 1][0]) i++;
    const a = keys[i], b = keys[i + 1], h = b[0] - a[0], t = (p - a[0]) / h, t2 = t * t, t3 = t2 * t;
    return T[i].map((_, c) => (2 * t3 - 3 * t2 + 1) * a[c + 1] + (t3 - 2 * t2 + t) * h * T[i][c] + (-2 * t3 + 3 * t2) * b[c + 1] + (t3 - t2) * h * T[i + 1][c]);
  };
}

function distanceMap(rows, box, res) { // signed distance to the letters, from a drawing of them
  const w = Math.round(box.z * res), h = Math.round(box.w * res), c = document.createElement("canvas"), g = c.getContext("2d", { willReadFrequently: true });
  c.width = w; c.height = h; g.fillStyle = "#fff";
  for (const r of rows) for (const l of r.loops) {
    g.beginPath(); for (const pts of l) { pts.forEach(([x, y], i) => { const X = (x - box.x) * res, Y = h - (y - box.y) * res; i ? g.lineTo(X, Y) : g.moveTo(X, Y); }); g.closePath(); } g.fill("evenodd");
  }
  const a = g.getImageData(0, 0, w, h).data, INF = 1e9, N = Math.max(w, h), f = new Float64Array(N), v = new Int32Array(N), z = new Float64Array(N + 1);
  const pass = (grid, off, step, n) => {
    for (let i = 0; i < n; i++) f[i] = grid[off + i * step];
    let k = 0; v[0] = 0; z[0] = -INF; z[1] = INF;
    for (let q = 1; q < n; q++) { let s; do { const r = v[k]; s = (f[q] + q * q - f[r] - r * r) / (2 * (q - r)); } while (s <= z[k] && --k > -1); k++; v[k] = q; z[k] = s; z[k + 1] = INF; }
    k = 0; for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; const d = q - v[k]; grid[off + q * step] = f[v[k]] + d * d; }
  };
  const run = (inside) => { const d = new Float64Array(w * h); for (let i = 0; i < d.length; i++) { const A = a[i * 4 + 3] / 255, e = inside ? A : 1 - A; d[i] = e <= 0 ? 0 : e >= 1 ? INF : Math.max(0, e - 0.5) ** 2; } for (let x = 0; x < w; x++) pass(d, x, w, h); for (let y = 0; y < h; y++) pass(d, y * w, 1, w); return d; };
  const o = run(false), n = run(true), out = new Uint16Array(w * h), D = new Float32Array(w * h), B = new Float32Array(w * h), K = [0.06, 0.24, 0.4, 0.24, 0.06];
  for (let i = 0; i < D.length; i++) D[i] = Math.sqrt(o[i]) - Math.sqrt(n[i]);
  for (const [src, dst, step, lim, at] of [[D, B, 1, w, (x) => x], [B, D, w, h, (x, y) => y]]) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { let s = 0; const q = at(x, y); for (let k = -2; k < 3; k++) s += K[k + 2] * src[y * w + x + step * (clamp(q + k, 0, lim - 1) - q)]; dst[y * w + x] = s; }
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = (h - 1 - y) * w + x; out[y * w + x] = DataUtils.toHalfFloat(D[i] / res); }
  const t = new DataTexture(out, w, h, RedFormat, HalfFloatType); t.minFilter = t.magFilter = LinearFilter; t.needsUpdate = true; return t;
}

function grain() {
  const t = new DataTexture(grainPixels(256), 256, 256); t.wrapS = t.wrapT = RepeatWrapping; t.generateMipmaps = true; t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t;
}

export async function lightsUp({ canvas, film, poster, small = false, still = false }) {
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
  if (!gl || !(gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float"))) throw new Error("no webgl2");
  const renderer = new WebGLRenderer({ canvas, context: gl }); renderer.autoClear = false;

  // The name
  // Same letters and layout as the headline on the site: Syne 800, two centred lines, 0.9 line height, -0.04em spacing.
  const T = -0.04, first = await standingWord("Taranger", { height: 1, depth: 0.1, tracking: T }), ink = (w) => { const f = w.letters[0], x0 = f.x + f.geometry.boundingBox.min.x; return [x0, w.width - x0]; }, k = W / ink(first)[1];
  const rows = []; let y = 0, top = 0;
  for (const text of ["Taranger", "Nils"]) {
    const word = await standingWord(text, { height: k, depth: DEPTH, tracking: T, undotted: true }), [x0, w] = ink(word), x = -w / 2 - x0;
    y = rows.length ? y + word.em * 0.9 : LIFT - word.low; top = Math.max(top, y + word.high);
    rows.push({ word, x, y, loops: word.letters.map((l) => l.loops.map((lp) => lp.map(([px, py]) => [px + l.x + x, py + y]))) });
  }
  // The sun is the dot of the i in Nils: as wide as the font's own dot, resting where it would sit.
  const im = rows[1].word.letters.find((l) => l.dot), dx = rows[1].x + im.x, DR = ((im.dot.x1 - im.dot.x0) / 2) * 0.98, DOT = [dx + (im.dot.x0 + im.dot.x1) / 2, rows[1].y + im.dot.y0 + DR, 0]; top = Math.max(top, DOT[1] + DR);
  const M = 0.9, box = new Vector4(-W / 2 - M, -M, W + 2 * M, top + 2 * M);

  const mid = document.createElement("canvas"); mid.width = 160; mid.height = 90; const mg = mid.getContext("2d"); const soft = document.createElement("canvas"); soft.width = 32; soft.height = 18; const sg = soft.getContext("2d");
  sg.fillStyle = "#1a1206"; sg.fillRect(0, 0, 32, 18); const softTex = new CanvasTexture(soft); softTex.colorSpace = NoColorSpace; softTex.generateMipmaps = false; softTex.minFilter = LinearFilter;
  const filmTex = film ? new VideoTexture(film) : new Texture(); filmTex.colorSpace = NoColorSpace; filmTex.generateMipmaps = false; filmTex.minFilter = LinearFilter;
  // The film's picture isn't seen until the visitor scrolls, so the lights don't wait for it.
  let posterTex = softTex; new TextureLoader().loadAsync(poster).then((x) => { x.colorSpace = NoColorSpace; x.minFilter = LinearFilter; x.generateMipmaps = false; if (u.uFilm.value === posterTex) u.uFilm.value = x; posterTex = x; softAt = -1; }).catch(() => {});

  let SZ = -27; const SW = 13, SH = (SW * 9) / 16, SY = SH / 2 + 0.55;
  const u = {
    uSdf: { value: distanceMap(rows, box, small ? 64 : 88) }, uBox: { value: box }, uHalf: { value: DEPTH / 2 }, uTop: { value: top },
    uSun: { value: new Vector3() }, uSunCol: { value: new Color() }, uSunPow: { value: 1 }, uSunR: { value: 0.06 }, uSunGlow: { value: 1 }, uDay: { value: 0 }, uHaze: { value: 0 }, uTime: { value: 0 }, uGlow: { value: 0 }, uStreak: { value: 1 }, uSet: { value: 0 }, uNameY: { value: rows[0].y }, uSplit: { value: rows[1].y - 0.12 }, uGrain: { value: grain() },
    uFar: { value: new Vector3(0, 0.1, -1) }, uNeon: { value: 0 },
    uFilm: { value: posterTex }, uFilmSoft: { value: softTex }, uScreen: { value: new Vector4(0, SY, SW, SH) }, uScreenZ: { value: SZ }, uOn: { value: 0 },
  };
  const mat = (vertexShader, fragmentShader, o = {}) => new ShaderMaterial({ uniforms: u, vertexShader, fragmentShader, blending: NoBlending, defines: { STEPS: small ? 16 : 24 }, ...o });
  const scene = new Scene(), camera = new PerspectiveCamera(32, 1, 0.05, 260);
  const letters = new Group(), lm = mat(S.letterVert, S.letterFrag);
  for (const r of rows) for (const l of r.word.letters) { const m = new Mesh(l.geometry, lm); m.position.set(r.x + l.x, r.y, 0); letters.add(m); }
  scene.add(letters);
  const floor = new Mesh(new PlaneGeometry(320, 320), mat(S.letterVert, S.floorFrag)); floor.rotation.x = -Math.PI / 2; scene.add(floor);
  const sky = new Mesh(new SphereGeometry(200, 24, 16), mat(S.letterVert, S.skyFrag, { side: BackSide, depthWrite: false })); scene.add(sky);
  const sun = new Mesh(new SphereGeometry(1, 32, 24), mat(S.letterVert, S.sunFrag)); scene.add(sun);
  const screen = new Mesh(new PlaneGeometry(SW, SH), mat(S.screenVert, S.screenFrag)); screen.position.set(0, SY, SZ); scene.add(screen);

  // Daylight, for the end of the page: the same letters in another set
  const noon = new Scene(), nlm = mat(S.letterVert, S.noonLetterFrag); for (const m of letters.children) { const c = new Mesh(m.geometry, nlm); c.position.copy(m.position); noon.add(c); }
  const nf = new Mesh(floor.geometry, mat(S.letterVert, S.noonFloorFrag)); nf.rotation.copy(floor.rotation); noon.add(nf); noon.add(new Mesh(sky.geometry, mat(S.letterVert, S.noonSkyFrag, { side: BackSide, depthWrite: false })));
  const disc = new Mesh(sun.geometry, sun.material); noon.add(disc);

  // Finish: haze with light shafts, film curve, a little grain
  const tri = new BufferGeometry(); tri.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const flat = new OrthographicCamera(-1, 1, 1, -1, 0, 1), rt = new WebGLRenderTarget(4, 4, { type: HalfFloatType, samples: 4 }), half = new WebGLRenderTarget(4, 4, { depthBuffer: false });
  const fu = { uScene: { value: rt.texture }, uShaft: { value: half.texture }, uSunAt: { value: new Vector2() }, uSunIn: { value: 1 }, uFrame: { value: 0 }, uSunCol: u.uSunCol, uHaze: u.uHaze, uExposure: { value: 1 }, uAspect: { value: 1 }, uPx: { value: new Vector2() }, uFade: { value: 0 }, uVignette: { value: 0.55 } };
  const quad = (fragmentShader) => { const s = new Scene(), q = new Mesh(tri, new ShaderMaterial({ uniforms: fu, vertexShader: S.quadVert, fragmentShader, depthTest: false, depthWrite: false, blending: NoBlending, defines: { SHAFTS: small ? 12 : 18 } })); q.frustumCulled = false; s.add(q); return s; };
  const shaft = quad(S.shaftFrag), final = quad(S.finalFrag);

  let vw = 1, vh = 1, scale = 1, dayView, place, cam, aim, sunPath, look, end;
  function layout() {
    const a = vw / vh, tall = a < 0.9; camera.aspect = a; camera.fov = tall ? 44 : 30;
    const tv = Math.tan((camera.fov * Math.PI) / 360), th = tv * a, fit = Math.max(W / 2 / (th * (tall ? 0.82 : 0.66)), top / 2 / (tv * 0.6)), e = Math.max(SW / 2 / (th * (tall ? 0.94 : 0.62)), SH / 2 / (tv * 0.62));
    SZ = Math.min(-27, -e - 7); u.uScreenZ.value = SZ; screen.position.z = SZ; end = { th, tv, fit, e }; const cy = top * 0.5, x0 = -Math.min(W / 2 + 1.5, th * (fit + 2.4) * (tall ? 0.86 : 0.93));
    const down = tall ? 0.34 : 0.17; // leaves room under the screen for the words
    // The camera settles square to the name, so the letters read exactly like the headline. The picture is slid up, not tilted (see `slide`).
    const H = 1.5; place = [cy, tall ? 0.3 : 0.2, tv];
    if (tall) {
      cam = path([[0, -0.7, 0.95, fit * 0.96], [LAND, 0, H, fit], [0.5, 0, top + 0.6, fit * 1.02], [0.7, 0, top + 3.4, fit * 0.4], [0.84, 0, top + 1.5, -2.5], [1, 0, SY + 0.6, SZ + e]]);
      aim = path([[0, 0, 0.95, 0], [LAND, 0, H, 0], [0.5, 0, cy, 0], [0.7, 0, SY * 0.8, -12], [0.84, 0, SY * 0.8, SZ], [1, 0, SY - e * tv * down, SZ]]);
    } else {
      cam = path([[0, -1.1, 0.95, fit * 0.93], [LAND, 0, H, fit], [0.5, 0, top + 0.3, fit * 0.88], [0.7, 0, top + 2.4, fit * 0.44], [0.84, 0, top + 1.5, -2.5], [1, 0, SY + 0.2, SZ + e]]);
      aim = path([[0, 0, 0.95, 0], [LAND, 0, H, 0], [0.5, 0, cy, 0], [0.7, 0, SY * 0.9, -12], [0.84, 0, SY * 0.8, SZ], [1, 0, SY - e * tv * down, SZ]]);
    }
    // One arc, like a sunrise: up from the left and still climbing, more and more gently, until it is the dot. It passes just behind the top of the N.
    const [X, Y, Z] = DOT, END = 1.45, y0 = 0.35, ax = (X - x0) / (1 - Math.cos(END)), rise = (th) => Math.pow(Math.sin(th) / Math.sin(END), 0.8);
    sunPath = (p) => { const q = clamp(p / LAND), th = q * END; const x = x0 + ax * (1 - Math.cos(th)); return [x, y0 + (Y - y0) * rise(th), lerp(lerp(-2.4, -0.42, ease(0.2, 0.75, q)), Z, ease(X - DR * 1.9, X, x))]; };
    look = path([ // light: power, size, r, g, b, glow, haze, sky, exposure
      [0, 3, 0.08, 1, 0.41, 0.125, 9, 0.034, 0.02, 1], [0.08, 7, 0.11, 1, 0.45, 0.15, 10, 0.045, 0.05, 1], [0.125, 22, DR * 0.55, 1, 0.52, 0.2, 12, 0.08, 0.14, 1],
      [0.17, 48, DR * 0.8, 1, 0.55, 0.22, 14, 0.1, 0.18, 1], [LAND, 38, DR, 1, 0.58, 0.235, 15, 0.062, 0.16, 1], [0.5, 34, DR, 1, 0.59, 0.24, 15, 0.05, 0.26, 1], [0.64, 20, DR, 1, 0.61, 0.28, 14, 0.03, 0.42, 1], [0.8, 8, DR, 1, 0.6, 0.28, 13, 0.008, 0.36, 1], [1, 2, DR, 1, 0.6, 0.28, 12, 0.003, 0.34, 1]]);
  }
  // The far sun stands exactly behind the gap over the i, as seen from where the camera comes to rest. On the way there the camera
  // moves sideways and up, so the sun climbs out from behind the N and slides into place.
  let free = [60, 400]; // the empty part of the window at Contact, in pixels: from under the menu to the first words
  function dayLayout() {
    const a = vw / vh, tall = a < 0.9, tv = Math.tan(((tall ? 44 : 30) * Math.PI) / 360), th = tv * a, H = 1.35, tallness = (top - LIFT) / 2, z = Math.max(W / 2 / (th * (tall ? 0.84 : 0.60)), tallness / (tv * ((free[1] - free[0]) / vh) * 0.74)), half = tallness / (z * tv), up = Math.min(0.44, 1 - (2 * free[0]) / vh - half - (free[1] - free[0]) / vh * 0.16), dir = new Vector3(DOT[0], DOT[1] - H, -z), d = dir.length(); dir.normalize();
    dayView = { H, z, dir, tv, up, size: (DR * 170) / d, from: tall ? [-1.0, 0.62] : [-1.7, 0.6] };
  }
  function day({ d, t, px = 0, py = 0, fade = 1 }) {
    if (!dayView) dayLayout(); const D = dayView, q = ease(0.12, 0.97, d), x = D.from[0] * (1 - q), y = lerp(D.from[1], D.H, q), z = D.z * lerp(0.93, 1, q);
    camera.position.set(x + px * 0.03, y - py * 0.02, z); camera.rotation.set(0, 0, 0); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    camera.projectionMatrix.elements[9] -= lerp(D.up * 0.55, D.up, q) - ((top + LIFT) * 0.5 - y) / (z * D.tv); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    u.uFar.value.copy(D.dir); u.uSun.value.copy(D.dir).multiplyScalar(170).add(v3.set(0, D.H, D.z)); disc.position.copy(u.uSun.value); disc.scale.setScalar(D.size);
    u.uNeon.value = 1 - ease(0.10, 0.42, d); u.uSunCol.value.setRGB(1, 0.80, 0.52); u.uSunGlow.value = 12; u.uHaze.value = 0.22; u.uTime.value = t; fu.uExposure.value = 1.0;
    v3.copy(u.uSun.value).project(camera); fu.uSunAt.value.set(v3.x * 0.5 + 0.5, v3.y * 0.5 + 0.5); fu.uSunIn.value = 1 - ease(1.1, 2.2, Math.max(Math.abs(v3.x), Math.abs(v3.y))); fu.uFrame.value = n++ % 977; fu.uFade.value = fade; fu.uVignette.value = 0.25;
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(noon, camera); renderer.setRenderTarget(half); renderer.render(shaft, flat); renderer.setRenderTarget(null); renderer.render(final, flat);
  }
  function size(w, h, dpr) {
    vw = w; vh = h; const r = Math.min(dpr, small ? 1.5 : 1.35) * scale, X = Math.max(2, Math.round(w * r)), Y = Math.max(2, Math.round(h * r));
    renderer.setPixelRatio(1); renderer.setSize(X, Y, false); rt.setSize(X, Y); half.setSize(X >> 2, Y >> 2); fu.uPx.value.set(4 / X, 4 / Y); fu.uAspect.value = w / h; layout(); dayView = null;
  }

  const v3 = new Vector3(), at = new Vector3(), ptr = new Vector2(); let n = 0, softAt = -1;
  function frame({ p, t, glow = 1, wake = 1, fade = 1, watch = 0, px = 0, py = 0 }) {
    const c = cam(p), a = aim(p), s = sunPath(p), k = look(p), loose = 1 - ease(0.5, 0.9, p), free = 1 - ease(0.12, LAND * 0.98, p);
    ptr.set(px, py); camera.position.set(c[0] + px * 0.14 * loose, c[1] + py * -0.08 * loose, c[2]); at.set(a[0], a[1], a[2]);
    if (watch > 0) { const d = Math.max(SW / 2 / end.th, SH / 2 / end.tv) * 1.02; camera.position.lerp(v3.set(0, SY, SZ + d), watch); at.lerp(v3.set(0, SY, SZ), watch); }
    camera.lookAt(at); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    const slide = (place[1] - (place[0] - c[1]) / (c[2] * place[2])) * (1 - ease(LAND, 0.62, p)); // like a shift lens: moves the name up the picture and keeps it square
    camera.projectionMatrix.elements[9] -= slide; camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert();
    const idle = 1 - ease(0.02, 0.2, p), bob = still ? 0 : Math.sin(t * 0.9) * 0.06 + Math.sin(t * 0.53 + 1) * 0.04, br = still ? 1 : 1 + idle * (0.1 * Math.sin(t * 1.7) + 0.05 * Math.sin(t * 4.1 + 2) + 0.03 * Math.sin(t * 9.7));
    u.uSun.value.set(s[0] + (px * 0.9 + bob) * free, Math.max(0.3, s[1] + (bob - py * 0.35) * free * 0.7), s[2]);
    u.uSunPow.value = k[0] * br * wake * (1 - watch * 0.9); u.uSunR.value = k[1] * 0.75; u.uSunCol.value.setRGB(k[2], k[3], k[4]); u.uSunGlow.value = k[5] * br * wake; u.uHaze.value = k[6] * br * wake * (1 - watch); u.uDay.value = k[7] * (1 - watch * 0.9); fu.uExposure.value = k[8];
    u.uSet.value = ease(0.05, 0.17, p); u.uStreak.value = lerp(1, 0.14, ease(0.19, LAND, p)); /* the words sit there */ sun.position.copy(u.uSun.value); sun.scale.setScalar(k[1] * lerp(0.4, 1, wake)); u.uTime.value = t;
    u.uGlow.value = glow * (still ? 1 : 1 + 0.035 * Math.sin(t * 1.3) + 0.02 * Math.sin(t * 2.9)) * lerp(1, 0.45, ease(0.6, 0.8, p)) * (1 - watch); u.uOn.value = ease(0.6, 0.82, p); screen.visible = u.uOn.value > 0.0005;
    if (film && film.readyState >= 2 && u.uOn.value > 0 && !still) { if (u.uFilm.value !== filmTex) u.uFilm.value = filmTex; }
    if (u.uOn.value > 0 && (n % 3 === 0 || softAt < 0)) { const src = u.uFilm.value === filmTex ? film : posterTex.image; try { mg.imageSmoothingQuality = sg.imageSmoothingQuality = "high"; mg.drawImage(src, 0, 0, 160, 90); sg.filter = "blur(1px)"; sg.drawImage(mid, 0, 0, 32, 18); softTex.needsUpdate = true; softAt = n; } catch { /* not ready yet */ } }
    v3.copy(u.uSun.value).project(camera); fu.uSunAt.value.set(v3.x * 0.5 + 0.5, v3.y * 0.5 + 0.5); const ahead = at.clone().sub(camera.position).dot(u.uSun.value.clone().sub(camera.position)) > 0;
    fu.uSunIn.value = ahead ? 1 - ease(1.1, 2.2, Math.max(Math.abs(v3.x), Math.abs(v3.y))) : 0; fu.uFrame.value = n++ % 977; fu.uFade.value = fade; fu.uVignette.value = 0.55;
    renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera);
    renderer.setRenderTarget(half); renderer.render(shaft, flat); renderer.setRenderTarget(null); renderer.render(final, flat);
  }
  return {
    size, frame, day, set free(f) { if (f[0] !== free[0] || f[1] !== free[1]) { free = f; dayView = null; } }, get scale() { return scale; }, set scale(x) { scale = x; }, renderer, info: { top, SW, SH, SY },
    screenRect() { const a = new Vector3(-SW / 2, SY + SH / 2, SZ).project(camera), b = new Vector3(SW / 2, SY - SH / 2, SZ).project(camera); return [((a.x + 1) / 2) * vw, ((1 - a.y) / 2) * vh, ((b.x - a.x) / 2) * vw, ((a.y - b.y) / 2) * vh]; },
  };
}
