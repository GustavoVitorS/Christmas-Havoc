# Christmas Havoc — The Cursed Christmas
**Vigu Studio · v0.8 · Complete Pixel Art HD & Christmas Release**

A first-person arcade game about snowballs, misdelivered presents and a very suspicious Christmas Eve. In-game text is in Brazilian Portuguese.

![Flying over the village](docs/evidence/menu.jpg)

## Play offline
Extract the entire archive, keep the folders together and double-click **index.html**. No server, package installation or network connection is required. Choose **Jogar**, pick a launcher and follow the tutorial. Audio starts after user interaction. Local progress and preferences depend on browser storage permissions and origin. Moving the folder or changing hosts may start a separate save. Private windows can discard progress.

## Controls and objective
- Mouse or touch to aim and fire. A/D or arrow keys to dodge, R to reload, Escape to pause. On mobile use the arrows, reload and pause controls. Rotate for larger targets. Fullscreen and orientation requests depend on the browser and parent iframe permissions.
- Prevent the 25th delivery to the five chimneys and survive with at least one of ten hearts. Defeat the boss 25 times across five acts. Losing resets the current run. Complete the Prologue to unlock the Epilogue.
- Each weapon holds 12 shots. Neve, Hortelã and Aurora differ in cadence and reload duration. Shoot falling gifts to intercept them. Move out of locked red lanes before hostile gifts reach you.
- Shoot an orb to claim its power. Impact boosts damage, infinity bypasses reload, frost deals damage over time, breaker destroys hostile gifts and shield blocks damage. Purification opens chimney targets from encounter 3, removing up to 1, 2 or 4 deliveries at levels 3, 10 and 18. Reins unlock at 6. Shoot a marked deer to stop new deliveries for a short time. Hostile attacks continue.
- **Configurações** switches between Pixel Art HD and the original procedural renderer. The simulation stays at 60 Hz. Choose 30, 45 or 60 FPS for drawing. Start with Eco on lower-power devices. Reduced motion, lighter effects and volume are independent options.

## Static publishing
For GitHub Pages, copy the extracted web archive contents including .nojekyll to the root of the publishing directory. Commit those files and select that directory in the repository Pages settings. For itch.io, create an HTML project, upload the **web ZIP** as a browser-playable file, enable fullscreen if desired and preview the embedded build. Keep index.html at the ZIP root. Verify saving and sound in the target browser. Nothing is published automatically.

## Development
The editable JavaScript lives under src and data. Edit data/assets.json to change the texture registry. Each entry contains relative path, pixel width and height, columns and rows. Run `npm run build` to regenerate data/manifest.js and the classic game.js bundle. No npm packages are required. Run `npm test` and `node tests/balance-sim.js` to check gameplay. The browser tests require Python Playwright with a Chromium executable, and the art audit uses Pillow. See docs/RELEASE-TEST-REPORT.md for reproducible checks. Run `python3 build-release.py` to rebuild both archives. The web archive contains only the files needed to play. The complete archive includes source, tests, asset mapping and screenshots.

The approved game design, artwork references and production are credited to Vigu Studio. This release adds no public license.
