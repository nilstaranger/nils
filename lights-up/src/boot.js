import { lightsUp, LAND } from "./main.js";
import { buildRoom } from "./room.js";
const root = document.documentElement, $ = (s) => document.querySelector(s), clamp = (x) => Math.min(1, Math.max(0, x)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// The lights come up by themselves: `clock` runs from the moment the page is ready. Scrolling then flies on to the first film.
const REST = LAND, SHOW = 4.2;
const at = (clock, s) => ({ p: REST * ease(0.35, SHOW, clock) + (1 - REST) * s, wake: ease(0.1, 1.3, clock), fade: ease(0, 0.3, clock), glow: ease(0.2, 1.1, clock) });

async function start() {
  if (!root.classList.contains("lights-up")) return;
  const section = $(".lights"), stage = $(".lights-stage"), canvas = $(".lights-canvas"), intro = $(".lights-intro"), words = $(".lights-film"), player = $(".lights-player"), film = player.querySelector("video");
  const main = $("main"), work = $("#work"), about = $("#about"), contact = $("#contact"), outside = $(".contact-stage"), nav = $(".nav");
  const small = Math.min(innerWidth, innerHeight) < 700, loop = document.createElement("video");
  Object.assign(loop, { muted: true, loop: true, playsInline: true, preload: "none" }); loop.setAttribute("muted", ""); loop.setAttribute("playsinline", "");
  let show, room;
  const t0 = performance.now();
  try { show = await lightsUp({ canvas, film: loop, poster: section.dataset.poster, small }); room = buildRoom({ main, work, about, contact, small }); }
  catch (e) { console.warn("Opening not available:", e.message); $(".room")?.remove(); document.querySelectorAll(".film-loop").forEach((v) => v.remove()); root.classList.remove("lights-up"); return; }
  // On a slow connection the role, the buttons and a plain version of the name are already showing: carry on from there.
  const plain = $(".lights-plain"), early = +getComputedStyle(intro).opacity || 0; plain.style.opacity = getComputedStyle(plain).opacity; intro.style.opacity = early;
  root.classList.add("lights-ready", "posters"); requestAnimationFrame(() => requestAnimationFrame(() => (plain.style.opacity = 0)));

  // One 3D canvas serves both ends of the page: it hangs in the opening, and moves down to Contact when that comes near.
  let place3d = stage, w = 0, h = 0;
  const fit = () => { const W = place3d.clientWidth, H = place3d.clientHeight; if (place3d === outside) show.free = [nav.offsetHeight + 8, contact.querySelector(".container").offsetTop - 10]; if (W === w && H === h) return; w = W; h = H; show.size(w, h, devicePixelRatio || 1); };
  const settle = () => { const want = outside.getBoundingClientRect().top < innerHeight * 1.6 ? outside : stage; if (want !== place3d) { place3d = want; want.prepend(canvas); w = 0; } fit(); };
  const goal = () => clamp(-section.getBoundingClientRect().top / ((section.offsetHeight - stage.clientHeight) * 0.93));
  const dayGoal = () => { const r = outside.getBoundingClientRect(); return clamp((innerHeight - r.top) / Math.max(1, r.height)); };
  const inSight = (el) => { const r = el.getBoundingClientRect(); return r.bottom > 0 && r.top < innerHeight; };

  let seenBefore = false; try { seenBefore = !!sessionStorage.getItem("lights-up"); sessionStorage.setItem("lights-up", "1"); } catch { /* private window */ }
  let s = goal(), d = dayGoal(), clock = s > 0.05 || seenBefore ? SHOW - 0.6 : 0, px = 0, py = 0, tx = 0, ty = 0, watch = 0, watching = false, last = 0, t = 0, held = false, still = 0, slow = 0, count = 0, skip = false, tried = 0, settled = false;
  settle(); room.measure(); let queued = false; const again = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; settle(); room.measure(); }); };
  const ro = new ResizeObserver(again); for (const e of [stage, main, outside]) ro.observe(e); document.fonts?.ready.then(again);
  if (matchMedia("(hover: hover)").matches) addEventListener("pointermove", (e) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });

  function draw() {
    if (place3d === outside) { show.day({ d, t, px, py }); return; }
    const now = at(clock, s), p = now.p, on = p > 0.58;
    if ((clock > 1.5 || s > 0) && !loop.src) { loop.src = section.dataset.loop; loop.preload = "auto"; loop.load(); }
    if (loop.src && !held) { if (on && !watching && loop.paused) loop.play().catch(() => {}); else if (!on && !loop.paused) loop.pause(); }
    show.frame({ ...now, t, watch: ease(0, 1, watch), px, py });
    const a = (1 - ease(0.03, 0.26, s)) * Math.max(early, ease(0.5, 1.2, clock)), b = ease(0.86, 0.98, p) * (1 - ease(0, 0.35, watch));
    intro.style.opacity = a; intro.inert = a < 0.3; words.style.opacity = b; words.style.transform = `translateY(${(1 - ease(0.86, 0.98, p)) * 24}px)`; words.inert = b < 0.5; stage.style.setProperty("--leave", ease(0.8, 0.98, p));
  }
  const dayNav = () => { const y = main.getBoundingClientRect().top + room.dayAt(); nav.classList.toggle("nav--day", y < 30); };
  function advance(dt, exact) {
    settle(); dayNav(); room.step(dt, exact); t += dt;
    if (!inSight(place3d)) { if (!loop.paused) loop.pause(); d = dayGoal(); s = goal(); return false; }
    const g = goal(), e = dayGoal(), moving = Math.abs(g - s) > 2e-4 || Math.abs(e - d) > 2e-4 || Math.abs(tx - px) + Math.abs(ty - py) > 0.01 || (watching ? watch < 1 : watch > 0) || clock < SHOW;
    s += (g - s) * (1 - Math.exp(-dt * 5)); d += (e - d) * (1 - Math.exp(-dt * 6)); clock += dt * (g > 0.03 && clock < SHOW ? 3.5 : 1); px += (tx - px) * (1 - Math.exp(-dt * 2.6)); py += (ty - py) * (1 - Math.exp(-dt * 2.6)); watch = clamp(watch + (watching ? dt : -dt) / 1.5);
    if (watching && watch >= 1 && !player.classList.contains("on")) { place(); player.classList.add("on"); film.play().catch(() => {}); }
    return moving ? "moving" : "still";
  }
  function tick(now) {
    requestAnimationFrame(tick); if (held) return;
    const ms = Math.min(100, now - last); last = now; if (document.hidden) return;
    const state = advance(ms / 1000); if (!state) return; const moving = state === "moving";
    // When nothing is moving, half the frames are enough (and none in daylight, which stands still). If this computer can't keep up, draw fewer pixels.
    still = moving ? 0 : still + 1; skip = !skip; if (still > 40 && (skip || place3d === outside)) return;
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

  performance.measure("lights-up-start", { start: t0 }); requestAnimationFrame((n) => { last = n; tick(n); });

  // For recording: freeze the live page, then either draw one exact moment of the opening, or move the whole page on by one step.
  const seek = async (v, to) => { if (v.readyState < 2) await new Promise((r) => { v.addEventListener("loadeddata", r, { once: true }); setTimeout(r, 4000); }); if (Math.abs(v.currentTime - to) > 0.004) { const k = new Promise((r) => { v.addEventListener("seeked", r, { once: true }); setTimeout(r, 1500); }); v.currentTime = to; await k; } };
  window.lightsUpAt = async (o) => { held = true; settle(); clock = o.clock ?? 9; s = o.s ?? 0; d = o.d ?? dayGoal(); t = o.t ?? clock; watch = o.watch ?? 0; px = o.px ?? 0; py = o.py ?? 0; if (loop.src && o.film != null) { loop.pause(); await seek(loop, o.film); } draw(); draw(); return at(clock, s).p; };
  window.lightsUpStep = async (dt, o = {}) => {
    held = true; if (o.clock != null) clock = o.clock; const state = advance(dt, "step");
    if (dt > 0) {
      for (const f of room.films) if (f.loop?.src && f.on > 0.25) { f.loop.pause(); f.at = ((f.at ?? 0) + dt) % (f.loop.duration || 5); await seek(f.loop, f.at); f.loop.classList.add("on"); f.show(f.loop); }
      if (loop.src && at(clock, s).p > 0.58 && state) { loop.pause(); loop.at = ((loop.at ?? 0) + dt) % (loop.duration || 5); await seek(loop, loop.at); }
      for (const a of document.getAnimations()) { a.pause(); const end = a.effect.getComputedTiming().endTime, now = (a.currentTime ?? 0) + dt * 1000; if (now >= end) a.finish(); else a.currentTime = now; }
    }
    room.step(0, "step"); if (state) draw(); return { s, d, state };
  };
}
start();
