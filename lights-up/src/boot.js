import { lightsUp, LAND } from "./main.js";
import { moviePreviews } from "./previews.js";
const root = document.documentElement, $ = (s) => document.querySelector(s), clamp = (x) => Math.min(1, Math.max(0, x)), ease = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// The lights come up by themselves: `clock` runs from the moment the page is ready. Scrolling then flies on to the first film.
const REST = LAND, SHOW = 4.2;
const PACE = 0.5; // the camera's top speed, however hard the visitor scrolls: the whole flight takes at least 2 seconds
const at = (clock, s) => ({ p: REST * ease(0.35, SHOW, clock) + (1 - REST) * s, wake: ease(0.1, 1.3, clock), fade: ease(0, 0.3, clock), glow: ease(0.2, 1.1, clock) });

async function start() {
  if (!root.classList.contains("lights-up")) return;
  const section = $(".lights"), stage = $(".lights-stage"), canvas = $(".lights-canvas"), intro = $(".lights-intro"), words = $(".lights-film"), playButton = $(".lights-play"), player = $(".lights-player"), film = player.querySelector("video");
  const main = $("main"), work = $("#work");
  const small = Math.min(innerWidth, innerHeight) < 700, loop = document.createElement("video");
  Object.assign(loop, { muted: true, loop: true, playsInline: true, preload: "none" }); loop.setAttribute("muted", ""); loop.setAttribute("playsinline", "");
  let show;
  const t0 = performance.now();
  try { show = await lightsUp({ canvas, film: loop, poster: section.dataset.poster, small }); }
  catch (e) { console.warn("Opening not available:", e.message); root.classList.remove("lights-up"); return; }
  // On a slow connection the role, the buttons and a plain version of the name are already showing: carry on from there.
  const plain = $(".lights-plain"), early = +getComputedStyle(intro).opacity || 0; plain.style.opacity = getComputedStyle(plain).opacity; intro.style.opacity = early;
  root.classList.add("lights-ready", "posters"); requestAnimationFrame(() => requestAnimationFrame(() => (plain.style.opacity = 0)));
  const previews = moviePreviews({ main, work });

  // The pause button in the menu stops everything that moves by itself. The choice is remembered on this device.
  const toggle = $(".motion-toggle"), saved = (v) => { try { if (v === undefined) return localStorage.getItem("motion") === "off"; v ? localStorage.setItem("motion", "off") : localStorage.removeItem("motion"); } catch { /* private window */ } return false; };
  let calm = saved();
  const showCalm = () => { root.classList.toggle("motion-off", calm); toggle.querySelector(".sr-only").textContent = toggle.title = calm ? "Play moving pictures" : "Pause moving pictures"; previews.calm(calm); };
  toggle.hidden = false; toggle.addEventListener("click", () => { calm = !calm; saved(calm); showCalm(); }); showCalm();

  let w = 0, h = 0;
  const fit = () => { const W = stage.clientWidth, H = stage.clientHeight; if (W === w && H === h) return; w = W; h = H; show.size(w, h, devicePixelRatio || 1); };
  const goal = () => clamp(-section.getBoundingClientRect().top / ((section.offsetHeight - stage.clientHeight) * 0.9));
  const inSight = () => section.getBoundingClientRect().bottom > 0;

  let seenBefore = false; try { seenBefore = !!sessionStorage.getItem("lights-up"); sessionStorage.setItem("lights-up", "1"); } catch { /* private window */ }
  let s = goal(), clock = calm ? SHOW : s > 0.05 || seenBefore ? SHOW - 0.6 : 0, px = 0, py = 0, tx = 0, ty = 0, watch = 0, watching = false, last = 0, t = 0, held = false, still = 0, slow = 0, count = 0, skip = false, tried = 0, settled = false;
  fit(); new ResizeObserver(() => requestAnimationFrame(fit)).observe(stage);
  if (matchMedia("(hover: hover)").matches) addEventListener("pointermove", (e) => { tx = (e.clientX / innerWidth) * 2 - 1; ty = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });

  function draw() {
    const now = at(clock, s), p = now.p, on = p > 0.58;
    if ((clock > 1.5 || s > 0) && !loop.src) { loop.src = section.dataset.loop; loop.preload = "auto"; loop.load(); }
    if (loop.src && !held) { if (on && !watching && !calm && loop.paused) loop.play().catch(() => {}); else if ((!on || calm) && !loop.paused) loop.pause(); }
    show.frame({ ...now, t, watch: ease(0, 1, watch), px, py });
    const a = (1 - ease(0.03, 0.26, s)) * Math.max(early, ease(0.5, 1.2, clock)), b = ease(0.79, 0.91, p) * (1 - ease(0, 0.35, watch));
    intro.style.opacity = a; intro.classList.toggle("away", a < 0.3); words.style.opacity = b; words.style.transform = `translateY(${(1 - ease(0.79, 0.91, p)) * 24}px)`; words.classList.toggle("away", b < 0.5); stage.style.setProperty("--leave", ease(0.8, 0.98, p));
  }
  function advance(dt) {
    fit(); if (!calm) t += dt; else if (clock < SHOW) clock = SHOW;
    const X = calm ? 0 : tx, Y = calm ? 0 : ty;
    if (!inSight()) { if (!loop.paused) loop.pause(); s = goal(); return false; }
    const g = goal(), moving = Math.abs(g - s) > 2e-4 || Math.abs(X - px) + Math.abs(Y - py) > 0.01 || (watching ? watch < 1 : watch > 0) || clock < SHOW;
    s += Math.min(dt * PACE, Math.max(-dt * PACE, (g - s) * (1 - Math.exp(-dt * 4)))); clock += dt * (g > 0.03 && clock < SHOW ? 3.5 : 1); px += (X - px) * (1 - Math.exp(-dt * 2.6)); py += (Y - py) * (1 - Math.exp(-dt * 2.6)); watch = clamp(watch + (watching ? dt : -dt) / 1.5);
    if (watching && watch >= 1 && !player.classList.contains("on")) { place(); player.classList.add("on"); film.play().catch(() => {}); }
    return moving ? "moving" : "still";
  }
  function tick(now) {
    requestAnimationFrame(tick); if (held) return;
    const ms = Math.min(100, now - last); last = now; if (document.hidden) return;
    const state = advance(ms / 1000); if (!state) return; const moving = state === "moving";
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

  // With the Tab key you can reach every link and button here. Landing on one brings its part of the opening into view.
  let tabbed = -1e4; addEventListener("keydown", (e) => { if (e.key === "Tab") tabbed = performance.now(); }, true);
  const bring = (part, top) => part.addEventListener("focusin", () => { if (performance.now() - tabbed > 400 || !part.classList.contains("away")) return; scrollTo({ top: top(), behavior: "instant" }); s = goal(); draw(); });
  bring(intro, () => section.offsetTop); bring(words, () => section.offsetTop + section.offsetHeight - stage.clientHeight);

  // Zoomed in so far that the opening's words would overlap: change to the simple opening, and back again when there is room
  const short = matchMedia("(max-height: 460px) and (hover: hover)"); short.addEventListener("change", () => { if (watching) return; root.classList.toggle("lights-up", !short.matches); root.classList.toggle("lights-ready", !short.matches); toggle.hidden = short.matches; if (!short.matches) fit(); });

  // Play: walk up to the screen, then hand over to the real film with sound
  function place() { const [x, y, W, H] = show.screenRect(); Object.assign(film.style, { left: x + "px", top: y + "px", width: W + "px", height: H + "px" }); }
  const behind = [$(".skip-link"), $(".nav"), intro, words, main, $(".footer")];
  let opener = playButton;
  function play(e, file = section.dataset.film) { if (watching) return; watching = true; opener = e.currentTarget; const pinned = section.offsetTop + section.offsetHeight - stage.clientHeight; if (scrollY > pinned) scrollTo({ top: pinned, behavior: "smooth" }); film.src = file; film.play().then(() => { if (!player.classList.contains("on")) { film.pause(); film.currentTime = 0; } }).catch(() => {}); root.classList.add("lights-watching"); player.hidden = false; loop.pause(); for (const x of behind) x.inert = true; player.querySelector("button").focus({ preventScroll: true }); }
  function stop() { if (!watching) return; watching = false; for (const x of behind) x.inert = false; film.pause(); player.classList.remove("on"); root.classList.remove("lights-watching"); setTimeout(() => { if (!watching) { player.hidden = true; film.removeAttribute("src"); film.load(); } }, 500); opener.focus({ preventScroll: true }); }
  playButton.addEventListener("click", play); words.querySelector(".describe").addEventListener("click", (e) => play(e, e.currentTarget.dataset.id)); player.querySelector("button").addEventListener("click", stop); film.addEventListener("ended", stop);
  addEventListener("keydown", (e) => { if (e.key === "Escape") stop(); }); addEventListener("resize", () => watching && watch >= 1 && place());

  performance.measure("lights-up-start", { start: t0 }); requestAnimationFrame((n) => { last = n; tick(n); });

  // For recording: freeze the live page, then either draw one exact moment of the opening, or move the whole page on by one step.
  const seek = async (v, to) => { if (v.readyState < 2) await new Promise((r) => { v.addEventListener("loadeddata", r, { once: true }); setTimeout(r, 4000); }); if (Math.abs(v.currentTime - to) > 0.004) { const k = new Promise((r) => { v.addEventListener("seeked", r, { once: true }); setTimeout(r, 1500); }); v.currentTime = to; await k; } };
  window.lightsUpAt = async (o) => { held = true; fit(); clock = o.clock ?? 9; s = o.s ?? 0; t = o.t ?? clock; watch = o.watch ?? 0; px = o.px ?? 0; py = o.py ?? 0; if (loop.src && o.film != null) { loop.pause(); await seek(loop, o.film); } draw(); draw(); return at(clock, s).p; };
  window.lightsUpStep = async (dt, o = {}) => {
    held = true; previews.hold(); if (o.clock != null) clock = o.clock; const state = advance(dt);
    if (dt > 0) {
      for (const f of previews.films) if (f.loop?.src && f.seen) { f.at = ((f.at ?? 0) + dt) % (f.loop.duration || 5); await seek(f.loop, f.at); f.loop.classList.add("on"); }
      if (loop.src && at(clock, s).p > 0.58 && state) { loop.pause(); loop.at = ((loop.at ?? 0) + dt) % (loop.duration || 5); await seek(loop, loop.at); }
      for (const a of document.getAnimations()) { a.pause(); const end = a.effect.getComputedTiming().endTime, now = (a.currentTime ?? 0) + dt * 1000; if (now >= end) a.finish(); else a.currentTime = now; }
    }
    if (state) draw(); return { s, state };
  };
}
start();
