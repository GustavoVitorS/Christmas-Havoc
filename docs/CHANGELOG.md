# v0.8 · 24 December 2026

- Integrated the original 30 PNGs and six new atlas textures, with shared poses, timed effects and responsive interface components. The image generation step used original AI-assisted artwork. Tiles were cropped, normalized and packed for the game.
- Added a moving menu, shot and reload poses for both heroes, normal and cursed sleigh teams, seven illustrated orbs, masked reveal and illustrated chapter endings.
- The HD path now supports the menu and both chapters. New players start in HD. A saved procedural choice takes precedence. Failed image decoding returns to the procedural path with an HD warning.
- Preserved the v0.7 combat model, difficulty, chapter dialogue, input bindings, audio and storage key. Ignored pointer actions on decorative portrait extensions. Increased trajectory contrast and reduced overlapping HUD labels.
- Replaced network-dependent startup with a classic bundle and staged local image decoding. The menu starts with ten textures and the first HD campaign or settings preview precaches the shared set. No polling for art during gameplay.
- The catalog is a logical inventory. P015 is the sky aurora. P058 is the launcher in guns.png. P032–P035 use the shared monster atlas. The visual timing of the effects follows simulation ticks. The runtime dimensions and occupied bounds in ASSET-COVERAGE.json take precedence over the original requested standalone sizes.
