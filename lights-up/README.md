# Lights Up: the 3D opening

- `src/` is the source; run `./build.sh` after a change. It writes `lights-up.js`, the only script the page loads.
- `src/main.js`: the name, camera path, light path and colours. `src/shaders.js`: light, shadows, floor, haze, screen. `src/boot.js`: scrolling, mouse, Play and close. `src/letters.js`: turns the headline font into solid letters.
- `the-sun-loop.mp4`: silent 10-second loop on the screen, cut from the finished film.
- Visitors who ask for less motion or data, or whose browser can't draw 3D, get the simple opening (`.hero`) and see The Sun at the top of the grid instead.
- `test.html` draws one moment without the page: `test.html?p=0.24`.
- To photograph or film it: `sun-app/film/remotion/film-site.mjs` in Productions.
