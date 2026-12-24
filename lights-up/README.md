# Lights Up: the site from night to daylight

The page is one move: darkness, the sun rises into the name, the films light a dark concrete room, morning comes through a window in About, and Contact is outdoors in full daylight.

- `src/` is the source; run `./build.sh` after a change. It writes `lights-up.js`, the only script the page loads.
- `src/main.js`: the name, camera path, light path and colours. `src/shaders.js`: light, shadows, floor, haze, screen. `src/boot.js`: scrolling, mouse, Play and close. `src/letters.js`: turns the headline font into solid letters.
- `the-sun-loop.mp4`: silent 10-second loop on the screen, cut from the finished film.
- Visitors who ask for less motion or data, or whose browser can't draw 3D, get the simple opening (`.hero`) and see The Sun at the top of the grid instead.
- The sun is the dot of the i in Nils: the 3D "i" is made without a dot, and the sun rises from the left in one arc, only ever climbing, and settles there (`DOT`, `LAND` and `sunPath` in `src/main.js`). By then the camera is square to the name (`cam`, `aim`, `slide`), so the letters read like the flat headline. It stays there while you scroll.
- The lights come up by themselves in about 4 seconds (`REST` and `SHOW` in `src/boot.js`); one screen of scrolling then reaches the first film. The scroll length is the height of `.lights` in `lights-up.css`. A second visit in the same session starts almost at the end.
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

## The room, About and Contact
- `src/room.js` draws one long concrete wall behind the page (`.room`). Each film throws its own colours on it. Pointing at a film brightens it; playing one dims the rest ("lights down") until it is paused, ends or is scrolled past.
- `src/grain.js`: the concrete's surface, shared by the wall and the ground at Contact.
- Contact uses the same 3D canvas as the opening: `src/boot.js` moves it down to `.contact-stage` when Contact comes near, and `day()` in `src/main.js` draws the daylight scene. The real sun lines up as the dot of the i.
- **To add a film:** copy a `.project` block in `index.html`. `data-light` is a 4 by 2 picture of the poster, as 8 colours (left to right, top row first); `posters-light.mjs` in Productions works them out. `data-loop` is optional: a short silent clip in `loops/` that plays on the wall instead of the still.
- Words turn dark on the bright walls by changing the colour variables in `lights-up.css`; keep contrast at 4.5 or more (`check-words.mjs` measures every line).

## Checks (in `sun-app/film/remotion` in Productions, with the site at localhost:8765; run one at a time)
`visit-site.mjs` opening and Play · `tour-site.mjs` whole page, smoothness, menu · `extra-site.mjs` first visit, YouTube and Vimeo, keyboard, resizing, simple version · `check-words.mjs` contrast · `walk-site.mjs` stills anywhere · `record-site.mjs` films the whole page. Vimeo refuses to play in these automated browsers; check it in a normal one.
