# Lights Up: one big moment, then a quiet dark page

The sun rises into the name, and the camera flies on to the first film. Everything below that stays plain and dark so the films stand out, and the page ends on a low deep-blue glow. Nils chose this ("A Night") on 2026-12-24 over the concrete wall, sunrise stripe and daylight ending it had before, because those looked gimmicky. Keep the page below the opening quiet.

- `src/` is the source; run `./build.sh` after a change. It writes `lights-up.js`, the only script the page loads.
- `src/main.js`: the name, camera path, light path and colours. `src/shaders.js`: light, shadows, floor, haze, screen. `src/boot.js`: scrolling, mouse, Play and close. `src/letters.js`: turns the headline font into solid letters.
- `the-sun-loop.mp4`: silent 10-second loop on the screen, cut from the finished film.
- Visitors who ask for less motion or data, or whose browser can't draw 3D, get the simple opening (`.hero`) and see The Sun at the top of the grid instead.
- The sun is the dot of the i in Nils: the 3D "i" is made without a dot, and the sun rises from the left in one arc, only ever climbing, and settles there (`DOT`, `LAND` and `sunPath` in `src/main.js`). By then the camera is square to the name (`cam`, `aim`, `slide`), so the letters read like the flat headline. It stays there while you scroll.
- The lights come up by themselves in about 4 seconds (`REST` and `SHOW` in `src/boot.js`); about a screen and a half of scrolling then reaches the first film, and the camera has a top speed (`PACE`) so a hard flick can't rush it. The scroll length is the height of `.lights` in `lights-up.css`. A second visit in the same session starts almost at the end.
- The name copies the site's headline (Syne 800, same layout and colours); its blue glow is `BLUE`, `halo` and `uGlow` in `src/shaders.js`.
- To photograph or film it: `sun-app/film/remotion/film-site.mjs` in Productions. To test it like a visitor (scroll, See work, Play, Close): `visit-site.mjs` beside it.

## Loading, sharing and playing
- The role and buttons show within half a second of the styles arriving; a plain copy of the name joins them if the 3D takes over two seconds. The films' pictures wait for the opening (`posters` class).
- `share.jpg` (1200x630) is the picture shown when the link is shared. It is the opening at rest with the role under it.
- One film plays at a time, YouTube and Vimeo included (script at the end of `index.html`).
- After changing `home.css`, `lights-up.css` or `lights-up.js`, raise the `?v=` number in `index.html` so returning visitors get the new file.

## Styles and fonts
- `home.css` is the home page's own style file, and `lights-up.css` sits on top of it. `styles.css` is now used only by the Harness page: leave it alone so that page doesn't change.
- Syne and Outfit are kept in `fonts/` (SIL Open Font License), so the page never waits for Google's font service.

## Below the opening
- `src/previews.js`: the short silent clips that play on a film's picture while it is on screen. They stop while a film with sound is playing in view.
- **To add a film:** copy a `.project` block in `index.html`. `data-loop` is optional: a short silent clip in `loops/`.
- The background and the closing glow are plain styles in `lights-up.css`. Keep text contrast at 4.5 or more (`check-words.mjs` measures every line); the footer over the glow is the tightest.

## Accessibility (target: WCAG 2.1 AA; reviewed 2026-12-24)
- **Everything works by keyboard.** Tabbing to a link or button in the opening scrolls its part into view (`bring` in `src/boot.js`). While The Sun plays, the rest of the page is switched off for the keyboard, and Close or Escape returns to the button that opened it. Never hide those parts with `inert` while scrolling: that is what once made "Play film" unreachable.
- **The pause button in the menu** stops everything that moves by itself, and is remembered (`motion-off`). Anything new that moves for more than five seconds must obey it.
- **Every film kept here needs** `captions.vtt` (`data-captions`), a section in `transcripts/`, and, if the picture tells something the sound doesn't, `film-described.mp4` (the "Audio description" button). The voice is made with `voice-tools/audio-description` in Productions.
- Films are in three groups (`.work-group`). `project--lead` is the full-width film at the start of a group.
- In a very short window (zoomed in to 400%) the simple opening shows, because the words would overlap.
- `privacy/` holds the privacy note and the rights line. It has to stay true: update it if the site ever contacts a new service or remembers something new.
- `LICENSE-three.txt` has to stay: it is the condition for using Three.js.

## Checks (in `sun-app/film/remotion` in Productions, with the site at localhost:8765; run one at a time)
`visit-site.mjs` opening and Play · `tour-site.mjs` whole page, smoothness, menu · `extra-site.mjs` first visit, YouTube and Vimeo, keyboard, resizing, simple version · `check-words.mjs` contrast · `a11y-check.mjs` the standard accessibility checker and the Tab order · `a11y-use.mjs` using the site by keyboard, paused and zoomed in · `a11y-look.mjs` pictures of Work and contrast over the 3D · `walk-site.mjs` stills anywhere · `record-site.mjs` films the whole page. Vimeo refuses to play in these automated browsers; check it in a normal one.
