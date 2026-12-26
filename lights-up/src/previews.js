// The moving previews in Work: short silent clips that play on a film's picture while it is on screen.
// They stop while a film with sound is playing in view, so nothing competes with it.
export function moviePreviews({ main, work }) {
  const films = [...work.querySelectorAll(".project:not(.project--feature) .project-video")].map((box) => {
    const face = box.querySelector(".video-facade"), f = { box, src: face.dataset.loop, loop: null, seen: false };
    if (f.src) {
      const v = f.loop = document.createElement("video"); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: "none", className: "film-loop", tabIndex: -1 }); for (const a of ["muted", "playsinline"]) v.setAttribute(a, ""); v.setAttribute("aria-hidden", "true");
      v.addEventListener("playing", () => v.classList.add("on")); face.prepend(v);
      box.closest(".project").addEventListener("click", (e) => { if (f.loop && e.target.closest(".video-facade, .describe")) { f.loop.pause(); f.loop = null; } }, true);
    }
    return f;
  });
  let playing = null, held = false, calm = false;
  const update = () => {
    for (const { loop, src, seen } of films) if (loop) {
      const on = seen && !calm && !playing?.seen; if (calm) loop.classList.remove("on"); if (on && !loop.src) loop.src = src;
      if (held) continue; if (on && loop.paused) loop.play().catch(() => {}); else if (!on && !loop.paused) loop.pause();
    }
  };
  const watch = new IntersectionObserver((all) => { for (const e of all) films.find((f) => f.box === e.target).seen = e.intersectionRatio >= 0.15; update(); }, { threshold: [0, 0.15, 0.3] });
  for (const f of films) watch.observe(f.box);
  // Hosted films say "play" and "pause" themselves; YouTube and Vimeo ones send film-start and film-stop (see the end of index.html)
  const real = (e) => !e.target.classList.contains("film-loop"), find = (e) => films.find((f) => f.box.contains(e.target));
  for (const n of ["play", "film-start"]) main.addEventListener(n, (e) => { if (real(e)) { playing = find(e) || null; update(); } }, true);
  for (const n of ["pause", "ended", "film-stop"]) main.addEventListener(n, (e) => { if (real(e) && playing?.box.contains(e.target)) { playing = null; update(); } }, true);
  return { films, calm(v) { calm = v; update(); }, hold() { held = true; for (const f of films) f.loop?.pause(); } }; // hold: for recording the page frame by frame
}
