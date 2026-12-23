# Flying Santa

A small 3D comic game for children of about 6 to 8 years. You fly Santa's sleigh with Rudolph in front and drop presents into the chimneys. The sleigh always flies forward. You can steer as far to the left or right as you like, there are houses everywhere.

Play: https://fleidloff.github.io/flying-santa/

## Controls

| | Steer | Drop a present |
|---|---|---|
| Phone, tablet | Tilt left or right, or hold the left or right side of the screen | Green button |
| Computer | Arrow keys left and right (or A and D) | Space or the green button |

Escape or the pause button pauses the game. In full screen, Escape leaves full screen first. There is no timer and you cannot lose. The game is in German if the browser language is German, else in English.

## Full screen

The button with the four corners turns full screen on and off. Browsers without this function, for example Safari on many iPhones, do not show the button. On an iPhone, tap **Share > Add to Home Screen** and open the game from there. It then has no browser bars.

## Run it locally

There is no build step. Start any static web server in this folder:

```sh
python3 -m http.server 8000
```

Open http://localhost:8000. Opening `index.html` as a file does not work, because browsers block ES modules there.

Tilt needs HTTPS (or localhost), so test it on a phone with the published page. iPhone and iPad ask for permission after the tap on the start button.

## Tests

```sh
node --test
```

This needs Node.js 22 or newer and no packages.

## Publish on GitHub Pages

The workflow `.github/workflows/pages.yml` runs on each push to `main`. It runs the tests and then deploys the game with GitHub Actions. A failed test stops the deploy. You can also start it by hand in the **Actions** tab.

One setting is necessary in the repository: **Settings > Pages > Source** must be **GitHub Actions**.

All URLs are relative, so the game also works in a subfolder.

## Files

- `js/logic.js`: game rules and tilt maths, without graphics
- `js/models.js`, `js/toon.js`: all models and the comic look, built from code
- `js/main.js`: scene, controls and screens
- `js/sound.js`: sound effects
- `js/fullscreen.js`: full screen, also for older iPads
- `vendor/three/`: three.js 0.188.0 (MIT licence, see the `LICENSE` file there)
