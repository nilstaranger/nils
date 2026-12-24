import { lightsUp } from "./main.js";
const root = document.documentElement, $ = (s) => document.querySelector(s), clamp = (x) => Math.min(1, Math.max(0, x)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

async function start() {
  if (!root.classList.contains("lights-up")) return;
  const section = $(".lights"), stage = $(".lights-stage"), canvas = $(".lights-canvas"), intro = $(".lights-intro"), words = $(".lights-film"), player = $(".lights-player"), film = player.querySelector("video");
  const small = Math.min(innerWidth, innerHeight) < 700, loop = document.createElement("video");
  Object.assign(loop, { muted: true, loop: true, playsInline: true, preload: "none" }); loop.setAttribute("muted", ""); loop.setAttribute("playsinline", "");
  let show;
  const t0 = performance.now();
  try { show = await lightsUp({ canvas, film: loop, poster: section.dataset.poster, small }); }
  catch (e) { console.warn("Opening not available:", e.message); root.classList.remove("lights-up"); return; }

  let w = 0, h = 0; const fit = () => { const W = stage.clientWidth, H = stage.clientHeight; if (W === w && H === h) return; w = W; h = H; show.size(w, h, devicePixelRatio || 1); };
  fit(); new ResizeObserver(fit).observe(stage);
  const goal = () => clamp(-section.getBoundingClientRect().top / ((section.offsetHeight - stage.clientHeight) * 0.93));

  let p = goal(), px = 0, py = 0, tx = 0, ty = 0, watch = 0, watching = false, seen = true, last = 0, t = 0, wake = p > 0.05 ? 1 : 0, held = false, still = 0, slow = 0, count = 0, skip = false, tried = 0, settled = false;
  if (matchMedia("(hover: hover)").matches) addEventListener("pointermove", (e) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
  new IntersectionObserver((e) => { seen = e[0].isIntersecting; if (!seen) loop.pause(); }).observe(stage);

  function draw() {
    const on = p > 0.6;
    if (p > 0.3 && !loop.src) { loop.src = section.dataset.loop; loop.preload = "auto"; loop.load(); }
    if (loop.src && !held) { if (on && seen && !watching && loop.paused) loop.play().catch(() => {}); else if ((!on || !seen) && !loop.paused) loop.pause(); }
    show.frame({ p, t, wake: ease(0.12, 1, wake), fade: ease(0, 0.35, wake), watch: ease(0, 1, watch), px, py });
    const a = (1 - ease(0.015, 0.1, p)) * ease(0.45, 0.95, wake), b = ease(0.9, 0.99, p) * (1 - ease(0, 0.35, watch));
    intro.style.opacity = a; intro.inert = a < 0.3; words.style.opacity = b; words.style.transform = `translateY(${(1 - ease(0.9, 0.99, p)) * 24}px)`; words.inert = b < 0.5; stage.style.setProperty("--leave", ease(0.8, 0.98, p));
  }
  function tick(now) {
    requestAnimationFrame(tick); if (held) return;
    const ms = Math.min(100, now - last), dt = ms / 1000; last = now; if (!seen || document.hidden) return;
    const g = goal(), moving = Math.abs(g - p) > 2e-4 || Math.abs(tx - px) + Math.abs(ty - py) > 0.01 || (watching ? watch < 1 : watch > 0) || wake < 1;
    t += dt; p += (g - p) * (1 - Math.exp(-dt * 4.6)); px += (tx - px) * (1 - Math.exp(-dt * 2.6)); py += (ty - py) * (1 - Math.exp(-dt * 2.6)); wake = Math.min(1, wake + dt / 2.6); watch = clamp(watch + (watching ? dt : -dt) / 1.5);
    if (watching && watch >= 1 && !player.classList.contains("on")) { place(); player.classList.add("on"); film.play().catch(() => {}); }
    // When nothing is moving, half the frames are enough. If this computer can't keep up, draw fewer pixels.
    still = moving ? 0 : still + 1; skip = !skip; if (still > 40 && skip) return;
    if (moving && ms < 99 && !settled) {
      slow += ms;
      if (++count === 40) {
        const avg = slow / count; slow = count = 0;
        // Fewer pixels only helps if drawing is the slow part. Some browsers hold every page at 30 a second to save battery: then go back to full detail.
        if (tried && avg > tried * 0.9) { show.scale = Math.min(1, show.scale / 0.8); settled = true; } else if (avg > 21 && show.scale > 0.5) { tried = avg; show.scale *= 0.8; } else settled = avg <= 21 && p > 0.5;
        show.size(w, h, devicePixelRatio || 1);
      }
    }
    draw();
  }

  // Play: walk up to the screen, then hand over to the real film with sound
  function place() { const [x, y, W, H] = show.screenRect(); Object.assign(film.style, { left: x + "px", top: y + "px", width: W + "px", height: H + "px" }); }
  function play() { if (watching) return; watching = true; film.src = section.dataset.film; film.play().then(() => { if (!player.classList.contains("on")) { film.pause(); film.currentTime = 0; } }).catch(() => {}); root.classList.add("lights-watching"); player.hidden = false; loop.pause(); }
  function stop() { if (!watching) return; watching = false; film.pause(); player.classList.remove("on"); root.classList.remove("lights-watching"); setTimeout(() => { if (!watching) { player.hidden = true; film.removeAttribute("src"); film.load(); } }, 500); words.querySelector("button").focus({ preventScroll: true }); }
  words.querySelector("button").addEventListener("click", play); player.querySelector("button").addEventListener("click", stop); film.addEventListener("ended", stop);
  addEventListener("keydown", (e) => { if (e.key === "Escape") stop(); }); addEventListener("resize", () => watching && watch >= 1 && place());

  root.classList.add("lights-ready"); performance.measure("lights-up-start", { start: t0 }); requestAnimationFrame((n) => { last = n; tick(n); });
  // For recording: freeze the live loop and draw any moment exactly.
  window.lightsUpAt = async (o) => { held = true; p = o.p; t = o.t ?? 0; wake = o.wake ?? 1; watch = o.watch ?? 0; px = o.px ?? 0; py = o.py ?? 0; if (p > 0.6 && loop.src && o.film != null) { loop.pause(); if (loop.readyState < 2) await new Promise((r) => loop.addEventListener("loadeddata", r, { once: true })); if (Math.abs(loop.currentTime - o.film) > 0.004) { const s = new Promise((r) => loop.addEventListener("seeked", r, { once: true })); loop.currentTime = o.film; await s; } } draw(); draw(); return show.scale; };
}
start();
