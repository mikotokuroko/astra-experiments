# The Ninth Bell

## Hosted release

[The Ninth Bell](https://the-ninth-bell.rookglass.chatgpt.site/) is public on ChatGPT Sites. Sites confirmed version 1 deployed successfully from commit `5fd4aa8f878dc8f2ac3c202eac3a77775364c5c6`. All 117 files in the deployment archive matched the locally tested `dist/` build byte for byte. Gameplay testing took place on the Mac. The hosted game keeps its own browser save.

The private GitHub repository includes the source, production build, Blender projects, screenshots and test records. The gameplay recording stays on the original Mac. The separate ChatGPT Sites checkout in `.sites/the-ninth-bell/` is excluded from GitHub. Rebuilding or pushing code to GitHub leaves the hosted version unchanged.

## Local release

The game is ready to play. Double-click **Play The Ninth Bell.command** and leave its Terminal window open. The launcher opens `dist/` through the local server at [127.0.0.1 on port 8749](http://127.0.0.1:8749/). No development install or network connection is needed on this Mac.

[Start here](README.md) · [Controls](CONTROLS.md) · [Gallery](documentation/screenshots/index.html) · [Measurements](documentation/measurements.json)

## Implemented

- Ride Sable over a 3.1 km valley, follow the river, bank under the bridge, skim the lake or climb through the cloud layers. Four cameras, manual flight, gliding, an optional guide and assisted approaches share one flight controller.
- Explore Rookglass, the portrait gallery, the Drowned Priory, its flooded chapel and the underground family vault on foot. The lift, brass seal, missing name and ninth bell lead to a reunion, a return to the castle and continued exploration.
- The browser saves story milestones, visits, ring positions, settings and safe locations. The game includes captions, reduced motion, adjustable audio, a recover command and a confirmed restart.

## Art and engineering

The [asset register](ASSETS.md) covers 14 Poly Haven surface sets, nine scans in eight GLBs, one environment and local notices. The project includes six editable Blender scenes, two original character rigs, a 24-second pose study, five record sheets, three original portraits with a restored version of one, 38 synthesised clips and the music system. All six scenes reopened in Blender 5.2.3 without temporary or external dependencies.

The [engine](documentation/CONTRACT.md) uses a 120 Hz simulation, Three.js and WebGL 2. The terrain includes 48,452 trees, 13 cliff faces and three falls. A 96³ density field drives the moving cloud layers. The priory uses a precomputed 240 × 198 × 207 light volume. Automatic scales the internal image while keeping the presentation canvas stable.

## Verified release

- A separate offline lockfile installation rebuilt all 117 files in `dist/` byte for byte. The release entry is `dist/assets/index-C6u_uisT.js`. The [verification report](TESTS.md) lists repeatable checks and the build hash.
- All 49 game, architecture and audio tests passed. Both Chrome and WebKit completed the 13-part journey, including wrong answers, recovery, reload and free flight. Both played and sought through the local movie. The gallery contains 74 frames from the game.
- On this Mac, Automatic averaged 56.28 FPS in Chrome and 52.05 FPS in WebKit across a real-time 223-second route at 1,440 × 900 with a 2× display setting. Flight averaged 56.99 and 51.79 FPS respectively.
- Three further round trips used one browser session and 20,531 frames. All six arrivals had the same renderer resource counts. Closing and reopening the Mac launcher reached the Safari title in about 12 seconds after a slower first load.

## Known limits

The rendering falls short of film photorealism. Fine branches, close cloth contact and water reflections show the clearest compromises. The story follows a short round trip. Landings use the castle and priory courts. Sable’s ground movement belongs to the launch and arrival sequences. Thin decorative objects and individual branches have no collision mesh.

For future changes, edit the source and corresponding art scripts, run `npm test` and `npm run build`, then repeat the relevant checks in [TESTS.md](TESTS.md). Keep the project local.
