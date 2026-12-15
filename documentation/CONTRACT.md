# Engine guide

The Ninth Bell runs on Three.js r180 with WebGL 2. Vite bundles ES modules and shader sources into the finished game. Use `src/main.js` to follow startup from local assets through the first interactive frame.

## Coordinates and movement

One world unit is a metre. The lake is at Y = 0. The initial launch heads towards negative Z. Positive yaw turns left, positive pitch climbs and positive roll banks left. The actor uses YXZ Euler order, with angles in radians. Most positions are expressed in world coordinates.

| Place | World location | Purpose |
| --- | --- | --- |
| Rookglass | (0, 220, 613) | Sable’s first perch. The terrace opens towards the valley |
| Widow’s Span | (0, 0, 0) | Waterline at the central arch. Flight clearance varies across the bridge |
| Drowned Priory | (0, 9, −733) | Perch facing back across the lake |
| Iron lift | (0, 9, −761) to (0, −55, −761) | A continuous descent of 64 metres |
| The Sepulchre | Y = −55 | Walk north through the gate to the family tree |

`src/core/layout.js` defines the main landmarks, the 1,550 m soft flight radius and 120 Hz movement tick. `src/game/flight.js` integrates bank, heading, gravity, lift, drag, throttle and ground avoidance. Guided flight supplies targets to the same dynamics. A separate approach spline handles flare and touchdown once eligibility tests pass. `src/game/camera.js` contains the lens paths, collision checks, wall clearance and damped chase.

## State and saves

`Journey` owns the simulation. `mode` tracks locomotion or a scene, `site` identifies the current safe area, `screen` selects a menu, and `progress.stage` records the latest story milestone. A pause stops simulation while the menu remains interactive. The stage sequence is arrival, priory, crypt, gate opened, release, reunion and home. Opening a gate and restoring a name are separate actions.

`src/core/save.js` reads and writes `house.orrel.v1` in local storage. It filters unknown fields, clamps settings and restores a safe position. Flight paths, camera offsets and partially completed animations are transient. Interrupted return scenes can play again from the last completed milestone. Storage errors leave the story in memory.

## Frame and world

Input is sampled once per browser frame. `Journey.step` consumes fixed 1/120 s intervals. The renderer interpolates the previous and current poses and passes a shared frame to the rig, camera, environment, mixer and interface. Positions used for the moving eye shot come from the articulated skull. Key scene controls include `flight` for wing extension, `beat` for stroke phase, `transition` for local scene progress, `phase` for the ritual and `indoors` for the journey inside the shaft. Each lies between zero and one.

Each world factory returns a root group and an update method. Walkable locations provide legal floor rectangles in `bounds`, obstacles in `solids` and named positions in `points`. Rectangles use [minimum X, maximum X, minimum Z, maximum Z]. Air volumes append minimum and maximum Y. The terrain provides both bare elevation and a surface query accounting for cover. See the location-specific production notes for the geometry and LOD decisions.

## Rendering and sound

The boot sequence prepares geometry and materials using a separate journey under the loading screen. It exercises the bridge, reflection, landing sites, crypt, seal, family tree, bell interior, hall, terrace and opening camera without changing the saved journey. The audio system prepares an inactive graph and starts playback on entry. Audio preparation failure leaves controls available.

`src/rendering/stage.js` manages the shadow camera, reflected light, local sky environment and render targets. The 3D weather pass in `air.glsl` marches a 96³ density field. `finish.glsl` reconstructs atmosphere using scene depth, then applies contact shading, glare, restrained bloom and tone mapping. High renders up to 2.12 million pixels, with up to 41 steps per primary cloud ray. Balanced uses up to 1.96 million pixels, 30 steps, shorter vegetation ranges and smaller reflections. On a 1,440 × 900 display at a reported device pixel ratio of two, the image limits are 1,840 × 1,150 and 1,612 × 1,008 respectively. The weather pass uses its own pixel budget, then a depth test to preserve the edge of a wing or roof.

Automatic starts with High geometry and a 1.76 million pixel ceiling. It measures frame times every 2.3 seconds. A slow interval normally reduces cloud steps first. Sustained pressure allows lower resolution and eventually a switch to Balanced. The controller waits for spare time before increasing the cloud sampling rate and waits longer to enlarge the internal scene. Automatic holds the output canvas steady at the initial budget, so an internal resize preserves the full-size frame used for transitions. A drop to Balanced persists until a new preset selection or a fresh session. Balanced and High stay fixed when selected manually.

`tools/serve.py` serves only `dist/` over loopback. A local development session uses a separate origin. No account or network services are needed to play.

## Inspection

The release entry point is the root URL with no flags. The optional `?inspect=orrel` flag exposes a local test handle for Playwright. `tools/qa.mjs` advances the simulation and drives real inputs. `tools/desktop.mjs` checks ordinary startup and interaction with no test handle. `tools/profile.mjs` places the camera at representative locations before measuring live frame times. `tools/look.mjs` is for art direction and permits staged views. Only the input-driven traversal supplies the release gallery.

See the [test report](../TESTS.md) for the runs, results and limits.

