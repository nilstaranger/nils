// The room the films hang in: one long concrete wall behind Work and About, drawn in page coordinates.
// At night it is lit only by the films. Further down the page, morning comes in through a window.
import { grainPixels } from "./grain.js";
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const MAX = 6, CW = 16, CH = 9, CELLS = 16; // lights drawn at once; size of each film's tiny picture; how many films fit

const vert = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const frag = `#version 300 es
precision highp float; out vec4 o;
uniform vec2 uRes; uniform float uTop, uPx, uTime, uAir, uQuiet; uniform vec4 uPanel, uSunny, uWords; uniform vec4 uInfo[${MAX}]; uniform float uHoles; uniform vec2 uDawn;
uniform sampler2D uGrain, uFilms; uniform vec4 uRect[${MAX}]; uniform vec3 uAvg[${MAX}]; uniform vec2 uLit[${MAX}]; uniform int uN;
float hash(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float bumps(vec2 q){ return texture(uGrain, q/1150.).r*.62+texture(uGrain, q/430.+.37).g*.30+texture(uGrain, q/190.+.11).b*.10; }
// 1 on bare wall, 0 behind words: the joints and holes fade away there, so nothing runs through the text.
float bare(vec2 q, vec4 r){ vec2 d = max(max(r.xy-q, q-r.xy-r.zw), 0.); return smoothstep(4., 46., max(d.x, d.y)); }
// Concrete panels: thin joints, and the round holes the formwork leaves behind.
vec3 panels(vec2 q, float keep){ // x, y: slope; z: darkening
  vec2 c = (q-uPanel.xy)/uPanel.zw, f = fract(c)-.5, e = (.5-abs(f))*uPanel.zw; float d = min(e.x, e.y); vec3 r = vec3(0., 0., 1.);
  float line = smoothstep(2.4, .6, d)*mix(.12, 1., keep); r.z = 1.-.55*line; vec2 s = e.x < e.y ? vec2(sign(f.x), 0.) : vec2(0., sign(f.y)); r.xy = s*smoothstep(5., 1., d)*.5*mix(.12, 1., keep);
  vec2 h = abs(f)*uPanel.zw-uPanel.zw*vec2(.36, .30); keep *= uHoles; float a = length(h), hole = keep*smoothstep(8.5, 7., a); r.z *= 1.-.72*hole*smoothstep(-9., 7., h.y*sign(f.y)*-1.+3.); r.xy += h*sign(f)/max(a, 1.)*smoothstep(3., 0., abs(a-8.))*-.6*keep;
  return r;
}
vec3 dawn(float v){ // the light of a sunrise, from the last of the night to clear morning
  vec3 c = mix(vec3(.0012,.0021,.0042), vec3(.010,.016,.050), smoothstep(0., .26, v)); c = mix(c, vec3(.10,.055,.115), smoothstep(.2, .46, v)); c = mix(c, vec3(.44,.17,.10), smoothstep(.40, .66, v));
  c = mix(c, vec3(.80,.48,.26), smoothstep(.6, .82, v)); return mix(c, vec3(.96,.87,.75), smoothstep(.76, 1.12, v));
}
float bar(float x, float a, float b, float s){ return smoothstep(a-s, a+s, x)*smoothstep(b+s, b-s, x); }
void main(){
  vec2 P = vec2(gl_FragCoord.x, uRes.y-gl_FragCoord.y)*uPx+vec2(0., uTop);
  float e = 2.5, h0 = bumps(P); vec2 slope = vec2(bumps(P+vec2(e,0.))-h0, bumps(P+vec2(0.,e))-h0)*(26./e); float keep = bare(P, uWords); for (int i=0;i<uN;i++) keep = min(keep, bare(P, uInfo[i])); vec3 pn = panels(P, keep); slope = clamp(slope, -.8, .8)*.55-pn.xy;
  float big = texture(uGrain, P/1700.+.2).r, mid = texture(uGrain, P/520.+.6).g, fine = texture(uGrain, P/96.).b;
  float alb = (.60+.62*(big-.5)+.30*(mid-.5)+.13*(fine-.4))*pn.z;
  vec3 col = vec3(0.);
  // The films. Each point on the wall is lit by the nearest part of the screen, and further away by the picture as a whole.
  for (int i=0;i<uN;i++){
    vec4 r = uRect[i]; vec2 q = clamp(P, r.xy, r.xy+r.zw), v = q-P; float d = length(v); if (d > 1100.) continue;
    vec2 uv = clamp((q-r.xy)/r.zw, .07, .93); vec3 c = texture(uFilms, vec2(uv.x, (uLit[i].y+uv.y)/${CELLS}.)).rgb; c = mix(c*c*1.05, uAvg[i], d/(d+150.));
    float rel = clamp(1.+dot(-slope, v/max(d, 1.))*2.6*smoothstep(4., 160., d), .15, 2.4);
    float f = .42/(1.+d*d/2600.)+.115/(1.+d*d/24000.)+.017/(1.+d*d/220000.);
    col += c*uLit[i].x*f*rel*(alb*1.15+.02)+uAvg[i]*uLit[i].x*f*.035*uAir;
  }
  // Bright screens never wash out the words beside them.
  float m = max(col.r, max(col.g, col.b)), cap = .10; col *= m > 1e-5 ? cap*(1.-exp(-m/cap))/m : 1.;
  col *= smoothstep(-40., 420., P.y);
  // Morning
  float v = (P.y-uDawn.x)/(uDawn.y-uDawn.x), day = smoothstep(.45, 1.05, v); vec3 sky = dawn(v+(big-.5)*.10*day);
  float raking = clamp(1.+dot(slope, vec2(-.75, -.66))*1.25, .35, 1.6);
  float light = 1.;
  if (v > .3) {
    vec2 w = P-uSunny.xy; w.x += w.y*uSunny.z; w.y += w.x*.13; float s = 5.+max(w.y, 0.)*.016+max(w.x, 0.)*.012; vec2 pane = vec2(uSunny.w*.36, uSunny.w*.46);
    float a = 0.; for (int i=0;i<3;i++) for (int j=0;j<2;j++){ vec2 k = w-vec2(float(i)*(pane.x+uSunny.w*.035), float(j)*(pane.y+uSunny.w*.035)); a += bar(k.x, 0., pane.x, s)*bar(k.y, 0., pane.y, s); }
    vec2 lf = P/vec2(760., 620.)+vec2(sin(uTime*.31)*.006+uTime*.0012, cos(uTime*.23)*.005); float leaf = texture(uGrain, lf).r+.45*(texture(uGrain, lf*2.7+sin(uTime*.7+P.y*.004)*.004).g-.5);
    a *= mix(1., smoothstep(.36, .60, leaf), smoothstep(uSunny.w*.15, uSunny.w*1.1, w.x)*.72);
    light = mix(1., .60+.62*a, smoothstep(.72, 1.05, v)); raking = mix(raking, 1.+(raking-1.)*(.45+.75*a), day);
    sky *= mix(vec3(1.), mix(vec3(.88,.95,1.08), vec3(1.05,1.,.90), a), day);
  }
  col += sky*alb*1.52*light*mix(1., raking, .35+.65*day)*mix(uQuiet, 1., day);
  col = mix(col, 1.-exp(-col*1.25), smoothstep(0., .5, v)); // soft highlights in daylight
  col = mix(col*12.92, 1.055*pow(max(col, 1e-5), vec3(1./2.4))-.055, step(.0031308, col));
  col += (hash(gl_FragCoord.xy+17.)-.5)*(.010+.012*sqrt(max(col.g, 0.)));
  o = vec4(col, 1.);
}`;

function program(gl) {
  const p = gl.createProgram(); for (const [t, src] of [[gl.VERTEX_SHADER, vert], [gl.FRAGMENT_SHADER, frag]]) { const s = gl.createShader(t); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error("room: " + gl.getShaderInfoLog(s)); }
  gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error("room: " + gl.getProgramInfoLog(p)); return p;
}

export function buildRoom({ main, work, about, contact, small }) {
  const canvas = document.createElement("canvas"); canvas.className = "room"; canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl2", { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "low-power" }); if (!gl) throw new Error("room: no webgl2");
  const prog = program(gl), U = new Proxy({}, { get: (c, k) => (k in c ? c[k] : (c[k] = gl.getUniformLocation(prog, k))) }); gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); const loc = gl.getAttribLocation(prog, "p"); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const tex = (unit) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR); };
  tex(0); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, grainPixels(256)); gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  tex(1); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, CW, CH * CELLS, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.uniform1i(U.uGrain, 0); gl.uniform1i(U.uFilms, 1); main.prepend(canvas);

  // The films, each with a tiny picture of what is on its screen right now
  const cell = document.createElement("canvas"); cell.width = CW; cell.height = CH; const g = cell.getContext("2d", { willReadFrequently: true });
  const films = [...work.querySelectorAll(".project:not(.project--feature)")].slice(0, CELLS).map((el, i) => {
    const box = el.querySelector(".project-video"), face = box.querySelector(".video-facade"), f = { el, box, face, i, on: 0, lit: 0, hot: 1, avg: [0, 0, 0], rect: null, loop: null, seen: false };
    const store = () => {
      const d = g.getImageData(0, 0, CW, CH).data; let r = 0, gg = 0, b = 0; for (let k = 0; k < d.length; k += 4) { r += (d[k] / 255) ** 2; gg += (d[k + 1] / 255) ** 2; b += (d[k + 2] / 255) ** 2; }
      const n = CW * CH, l = (r + gg + b) / 3 / n; f.avg = [r, gg, b].map((x) => Math.max(0, l + (x / n - l) * 1.9)); // a little richer than the plain average, as coloured light looks on a grey wall
      gl.activeTexture(gl.TEXTURE1); gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, i * CH, CW, CH, gl.RGBA, gl.UNSIGNED_BYTE, d);
    };
    f.show = (src) => { try { g.imageSmoothingQuality = "high"; g.drawImage(src, 0, 0, CW, CH); store(); } catch { /* not ready yet */ } };
    const hex = (face.dataset.light || "").split(" ").map((h) => [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16))), im = new ImageData(CW, CH);
    if (hex.length === 8) { for (let y = 0; y < CH; y++) for (let x = 0; x < CW; x++) { const u = clamp((x + 0.5) / CW * 4 - 0.5, 0, 3), v = clamp((y + 0.5) / CH * 2 - 0.5, 0, 1), a = Math.min(2, u | 0), s = u - a; for (let c = 0; c < 3; c++) im.data[(y * CW + x) * 4 + c] = (hex[a][c] * (1 - s) + hex[a + 1][c] * s) * (1 - v) + (hex[a + 4][c] * (1 - s) + hex[a + 5][c] * s) * v; im.data[(y * CW + x) * 4 + 3] = 255; } g.putImageData(im, 0, 0); store(); }
    if (face.dataset.loop) {
      const v = f.loop = document.createElement("video"); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: "none" }); v.setAttribute("muted", ""); v.setAttribute("playsinline", ""); v.className = "film-loop"; v.setAttribute("aria-hidden", "true"); v.tabIndex = -1;
      v.addEventListener("playing", () => v.classList.add("on")); face.prepend(v);
    }
    box.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") hot = f; }); box.addEventListener("pointerleave", () => { if (hot === f) hot = null; });
    box.addEventListener("click", () => { if (playing !== f) { playing = f; f.loop = null; quiet = false; } }, true);
    return f;
  });
  // YouTube and Vimeo films say when they start and stop (see the end of index.html)
  main.addEventListener("film-start", (e) => { const f = films.find((x) => x.box.contains(e.target)); if (f) { playing = f; quiet = false; } });
  main.addEventListener("film-stop", (e) => { if (playing?.box.contains(e.target)) quiet = true; });
  let hot = null, playing = null, quiet = false, held = 1; // held: how much the rest of the room dims

  let W = 0, H = 0, vh = 0, top = -1e9, t = 0, dirty = true, dawn = [1e6, 1e6 + 1], aboutBox = null, wordsBox = null, end = 1e6, lastSlide = -1, tickN = 0;
  function measure() {
    const y0 = main.getBoundingClientRect().top, r = (e) => { const q = e.getBoundingClientRect(); return [q.left, q.top - y0, q.width, q.height]; };
    W = main.clientWidth; vh = innerHeight; const pad = Math.round(vh * 0.4); H = vh + pad * 2;
    for (const f of films) { f.rect = r(f.box); f.info = r(f.el.querySelector(".project-info")); } const w = r(work), a = r(about), c = r(contact), last = Math.max(...films.map((f) => { const q = r(f.el); return q[1] + q[3]; }));
    end = c[1]; aboutBox = a; wordsBox = r(about.querySelector(".about-content")); const light = a[1] + parseFloat(getComputedStyle(about).paddingTop) * 0.85; dawn = [last - (light - last) * 0.42, light]; // night turns blue behind the last words, and it is day by the first line of About
    const k = (small ? 0.62 : 0.6) * Math.min(1, 1500 / W), X = Math.round(W * k), Y = Math.round(H * k); if (canvas.width !== X || canvas.height !== Y) { canvas.width = X; canvas.height = Y; canvas.style.height = H + "px"; gl.viewport(0, 0, X, Y); }
    const A = films[0].rect, B = films.find((f) => f.rect[1] < A[1] + 5 && f.rect[0] > A[0] + 5)?.rect, pw = B ? B[0] - A[0] : A[2] + 24, ph = Math.round(pw * 0.66);
    gl.uniform2f(U.uRes, X, Y); gl.uniform1f(U.uPx, W / X); gl.uniform4f(U.uPanel, B ? (A[0] + A[2] + B[0]) / 2 : A[0] - 12, A[1] - 34, pw, ph); gl.uniform2f(U.uDawn, dawn[0], dawn[1]);
    main.style.setProperty("--dawn-a", dawn[0] + "px"); main.style.setProperty("--dawn-b", dawn[1] + "px"); main.style.setProperty("--dawn-end", end + "px"); top = -1e9; dirty = true;
  }

  // One step. `scroll` is how far the top of <main> is above the top of the window.
  function step(dt, exact) {
    const scroll = -main.getBoundingClientRect().top; if (scroll + vh * 1.3 < 0 || scroll > end + 40) { for (const f of films) if (f.loop && !f.loop.paused) f.loop.pause(); return; }
    t += dt; tickN++; let live = false;
    if (playing) {
      const v = playing.box.querySelector("video:not(.film-loop)"), r = playing.rect, inView = Math.min(scroll + vh, r[1] + r[3]) - Math.max(scroll, r[1]) > Math.min(vh, r[3]) * 0.45;
      if (v && !v.dataset.lit) { v.dataset.lit = 1; for (const e of ["pause", "ended"]) v.addEventListener(e, () => { if (playing?.box.contains(v)) quiet = true; }); v.addEventListener("play", () => { quiet = false; playing = films.find((f) => f.box.contains(v)); }); }
      held += ((inView && !quiet ? 0.10 : 1) - held) * (1 - Math.exp(-dt * 3.2)); if (v && !v.paused && v.readyState > 1 && tickN % 2 === 0) { playing.show(v); live = true; }
    } else held = 1;
    const down = held < 0.985;
    for (const f of films) {
      const [, y, , h] = f.rect, inside = Math.min(scroll + vh, y + h) - Math.max(scroll, y), show = inside > Math.min(h, vh) * (f.seen ? 0.02 : 0.28);
      if (show) f.seen = true; f.on = clamp(f.on + (show ? dt / 0.9 : inside < -vh * 0.3 ? -dt : 0));
      const strike = f.on < 1 ? ease(0, 1, f.on) * (1 - 0.28 * Math.max(0, Math.sin(f.on * 21)) * (1 - f.on)) : 1; // comes on like a projector lamp: quickly, with a slight flutter
      const goal = (f === playing ? 1.25 : hot && !down ? (f === hot ? 1.45 : 0.42) : 1) * (f === playing ? 1 : held); f.hot += (goal - f.hot) * (exact === "now" ? 1 : 1 - Math.exp(-dt * 7)); const lit = strike * f.hot;
      if (Math.abs(lit - f.lit) > 0.002) { f.lit = lit; f.box.style.setProperty("--on", Math.min(1, lit).toFixed(3)); if (inside > -700) dirty = true; }
      if (f.loop) {
        const play = f.on > 0.25 && inside > h * 0.12 && !down; if (play && !f.loop.src) f.loop.src = f.face.dataset.loop;
        if (!exact) { if (play && f.loop.paused) f.loop.play().catch(() => {}); else if (!play && !f.loop.paused) f.loop.pause(); }
        if (play && f.loop.readyState > 1 && tickN % 2 === 0) { f.show(f.loop); live = true; }
      }
    }
    // The canvas is glued to the page and taller than the window, so nothing slides while scrolling. It only moves on when an edge gets near.
    const pad = (H - vh) / 2; const low = Math.round(end + 60 - H), want = Math.min(Math.round(scroll - pad), low); if (Math.abs(want - top) > pad * 0.6 || want === low || exact) { if (want !== top) { top = want; canvas.style.transform = `translateY(${top}px)`; dirty = true; } }
    const sunny = scroll + vh > dawn[0], slide = clamp((scroll + vh - aboutBox[1]) / (aboutBox[3] + vh)); if (sunny && (Math.abs(slide - lastSlide) > 0.0008 || tickN % 2 === 0)) { lastSlide = slide; dirty = true; }
    if (!dirty && !live) return; dirty = false;
    const near = films.filter((f) => f.lit > 0.003).map((f) => [f, Math.max(0, f.rect[1] - (scroll + vh), scroll - f.rect[1] - f.rect[3])]).sort((a, b) => a[1] - b[1]).slice(0, MAX).map((x) => x[0]);
    const R = new Float32Array(MAX * 4), A = new Float32Array(MAX * 3), L = new Float32Array(MAX * 2), I = new Float32Array(MAX * 4); near.forEach((f, i) => { R.set(f.rect, i * 4); I.set(f.info, i * 4); A.set(f.avg, i * 3); L[i * 2] = f.lit; L[i * 2 + 1] = f.i * CH / CH; });
    gl.uniform1i(U.uN, near.length); gl.uniform4fv(U.uRect, R); gl.uniform4fv(U.uInfo, I); gl.uniform3fv(U.uAvg, A); gl.uniform2fv(U.uLit, L); gl.uniform1f(U.uTop, top); gl.uniform1f(U.uTime, t); gl.uniform1f(U.uAir, 1); gl.uniform1f(U.uQuiet, 0.35 + 0.65 * held);
    if (W < 760) { const sw = Math.max(W * 1.25, wordsBox[3] * 0.98); gl.uniform4f(U.uSunny, W * 0.42 - slide * W * 0.5, wordsBox[1] - 90 + slide * 60, 0.42 - slide * 0.16, sw); }
    else { const sw = Math.min(W * 0.62, 820); gl.uniform4f(U.uSunny, W * 0.44 - slide * sw * 0.42, aboutBox[1] + aboutBox[3] * 0.06 + slide * 60, 0.62 - slide * 0.24, sw); }
    gl.uniform4f(U.uWords, ...wordsBox); gl.uniform1f(U.uHoles, W < 760 ? 0 : 1);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  return { measure, step, films, dayAt: () => dawn[0] + (dawn[1] - dawn[0]) * 0.74, get down() { return held < 0.5; } };
}
