import { lightsUp, LAND } from "./main.js";
const root = document.documentElement, $ = (s) => document.querySelector(s), clamp = (x) => Math.min(1, Math.max(0, x)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// The lights come up by themselves: `clock` runs from the moment the page is ready. Scrolling then flies on to the first film.
const REST = LAND, SHOW = 4.2;
const at = (clock, s) => ({ p: REST * ease(0.35, SHOW, clock) + (1 - REST) * s, wake: ease(0.1, 1.3, clock), fade: ease(0, 0.3, clock), glow: ease(0.2, 1.1, clock) });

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

  let seenBefore = false; try { seenBefore = !!sessionStorage.getItem("lights-up"); sessionStorage.setItem("lights-up", "1"); } catch { /* private window */ }
  let s = goal(), clock = s > 0.05 || seenBefore ? SHOW - 0.6 : 0, px = 0, py = 0, tx = 0, ty = 0, watch = 0, watching = false, seen = true, last = 0, t = 0, held = false, still = 0, slow = 0, count = 0, skip = false, tried = 0, settled = false;
  if (matchMedia("(hover: hover)").matches) addEventListener("pointermove", (e) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });
  new IntersectionObserver((e) => { seen = e[0].isIntersecting; if (!seen) loop.pause(); }).observe(stage);

  function draw() {
    const now = at(clock, s), p = now.p, on = p > 0.58;
    if ((clock > 1.5 || s > 0) && !loop.src) { loop.src = section.dataset.loop; loop.preload = "auto"; loop.load(); }
    if (loop.src && !held) { if (on && seen && !watching && loop.paused) loop.play().catch(() => {}); else if ((!on || !seen) && !loop.paused) loop.pause(); }
    show.frame({ ...now, t, watch: ease(0, 1, watch), px, py });
    const a = (1 - ease(0.03, 0.26, s)) * ease(0.5, 1.2, clock), b = ease(0.86, 0.98, p) * (1 - ease(0, 0.35, watch));
    intro.style.opacity = a; intro.inert = a < 0.3; words.style.opacity = b; words.style.transform = `translateY(${(1 - ease(0.86, 0.98, p)) * 24}px)`; words.inert = b < 0.5; stage.style.setProperty("--leave", ease(0.8, 0.98, p));
  }
  function tick(now) {
    requestAnimationFrame(tick); if (held) return;
    const ms = Math.min(100, now - last), dt = ms / 1000; last = now; if (!seen || document.hidden) return;
    const g = goal(), moving = Math.abs(g - s) > 2e-4 || Math.abs(tx - px) + Math.abs(ty - py) > 0.01 || (watching ? watch < 1 : watch > 0) || clock < SHOW;
    t += dt; s += (g - s) * (1 - Math.exp(-dt * 5)); clock += dt * (g > 0.03 && clock < SHOW ? 3.5 : 1); px += (tx - px) * (1 - Math.exp(-dt * 2.6)); py += (ty - py) * (1 - Math.exp(-dt * 2.6)); watch = clamp(watch + (watching ? dt : -dt) / 1.5);
    if (watching && watch >= 1 && !player.classList.contains("on")) { place(); player.classList.add("on"); film.play().catch(() => {}); }
    // When nothing is moving, half the frames are enough. If this computer can't keep up, draw fewer pixels.
    still = moving ? 0 : still + 1; skip = !skip; if (still > 40 && skip) return;
    if (moving && ms < 99 && !settled) {
      slow += ms;
      if (++count === 40) {
        const avg = slow / count; slow = count = 0;
        // Fewer pixels only helps if drawing is the slow part. Some browsers hold every page at 30 a second to save battery: then go back to full detail.
        if (tried && avg > tried * 0.9) { show.scale = Math.min(1, show.scale / 0.8); settled = true; } else if (avg > 21 && show.scale > 0.5) { tried = avg; show.scale *= 0.8; } else settled = avg <= 21 && s > 0.5;
        show.size(w, h, devicePixelRatio || 1);
      }
    }
    draw();
  }

  // Play: walk up to the screen, then hand over to the real film with sound
  function place() { const [x, y, W, H] = show.screenRect(); Object.assign(film.style, { left: x + "px", top: y + "px", width: W + "px", height: H + "px" }); }
  function play() { if (watching) return; watching = true; const pinned = section.offsetTop + section.offsetHeight - stage.clientHeight; if (scrollY > pinned) scrollTo({ top: pinned, behavior: "smooth" }); film.src = section.dataset.film; film.play().then(() => { if (!player.classList.contains("on")) { film.pause(); film.currentTime = 0; } }).catch(() => {}); root.classList.add("lights-watching"); player.hidden = false; loop.pause(); }
  function stop() { if (!watching) return; watching = false; film.pause(); player.classList.remove("on"); root.classList.remove("lights-watching"); setTimeout(() => { if (!watching) { player.hidden = true; film.removeAttribute("src"); film.load(); } }, 500); words.querySelector("button").focus({ preventScroll: true }); }
  words.querySelector("button").addEventListener("click", play); player.querySelector("button").addEventListener("click", stop); film.addEventListener("ended", stop);
  addEventListener("keydown", (e) => { if (e.key === "Escape") stop(); }); addEventListener("resize", () => watching && watch >= 1 && place());

  root.classList.add("lights-ready"); performance.measure("lights-up-start", { start: t0 }); requestAnimationFrame((n) => { last = n; tick(n); });
  // For recording: freeze the live page and draw any moment exactly, from seconds since opening and scroll (0 to 1).
  window.lightsUpAt = async (o) => { held = true; clock = o.clock ?? 9; s = o.s ?? 0; t = o.t ?? clock; watch = o.watch ?? 0; px = o.px ?? 0; py = o.py ?? 0; if (loop.src && o.film != null) { loop.pause(); if (loop.readyState < 2) await new Promise((r) => loop.addEventListener("loadeddata", r, { once: true })); if (Math.abs(loop.currentTime - o.film) > 0.004) { const k = new Promise((r) => loop.addEventListener("seeked", r, { once: true })); loop.currentTime = o.film; await k; } } draw(); draw(); return at(clock, s).p; };
}
start();
