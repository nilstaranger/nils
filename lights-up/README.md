# Lights Up: the 3D opening

- `src/` is the source; run `./build.sh` after a change. It writes `lights-up.js`, the only script the page loads.
- `src/main.js`: the name, camera path, light path and colours. `src/shaders.js`: light, shadows, floor, haze, screen. `src/boot.js`: scrolling, mouse, Play and close. `src/letters.js`: turns the headline font into solid letters.
- `the-sun-loop.mp4`: silent 10-second loop on the screen, cut from the finished film.
- Visitors who ask for less motion or data, or whose browser can't draw 3D, get the simple opening (`.hero`) and see The Sun at the top of the grid instead.
- The sun is the dot of the i in Nils: the 3D "i" is made without a dot, and the sun rises from the left in one arc and settles there (`DOT`, `LAND` and `sunPath` in `src/main.js`). By then the camera is square to the name (`cam`, `aim`, `slide`), so the letters read like the flat headline. It stays there while you scroll.
- The lights come up by themselves in about 4 seconds (`REST` and `SHOW` in `src/boot.js`); one screen of scrolling then reaches the first film. The scroll length is the height of `.lights` in `lights-up.css`. A second visit in the same session starts almost at the end.
- The name copies the site's headline (Syne 800, same layout and colours); its blue glow is `BLUE`, `halo` and `uGlow` in `src/shaders.js`.
- To photograph or film it: `sun-app/film/remotion/film-site.mjs` in Productions. To test it like a visitor (scroll, See work, Play, Close): `visit-site.mjs` beside it.
