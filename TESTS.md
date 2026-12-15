# Testing The Ninth Bell

## Evidence and method

- The [gallery](documentation/screenshots/index.html) shows scenes reached through game controls. The traversal uses an accelerated simulation clock for repeatability. It does not teleport the character or supply a solved save.
- The optional film on the original Mac records the browser’s WebGL output and the stereo game mix in real time. The canvas capture excludes HTML such as prompts, subtitles and the pause screen. The gallery includes them.
- The [measurement file](documentation/measurements.json) contains the build and gallery hashes, live and staged browser results, movie checks and the resource counts for all 36 stress cycles.
- Game builds, test profiles and files stayed local. Browser checks used fresh, isolated profiles. They did not alter playthroughs in the user’s profile.
- Measurements from tests with a manually advanced clock, offline audio and Blender renders do not represent live browser performance.

## Production checks on 14 December 2026

A separate installation using the lockfile and local npm cache passed the 25 game tests and produced an exact match across all 117 production files. The game occupies 62,484,482 bytes in `dist/`. The SHA-256 of the sorted file names, sizes and digests from `tools/rebuild-test.mjs` was `97f081749a06afdcbb5b99d4ffc30735ff4f9bffa610c92fedd8a85c39f3697c`. An additional 24 tests covered the two estates, architecture and sound events. The launcher test fetched all 117 files, checked byte content and media types and confirmed that the source directory was outside the served location.

| Engine | Viewport | Ready in this run | Local resources | Journey checks | Captured frames |
| --- | --- | ---: | ---: | ---: | ---: |
| Chrome | 1,680 × 1,050 | 7.85 s | 106 | 13 passed | 74 |
| Playwright WebKit 27.2 | 1,280 × 800 | 10.14 s | 105 | 13 passed | 74 |

These are individual starts on the test Mac while the geometry checks were running. First use, shader caches and simultaneous work affect loading. The second engine was Playwright WebKit. The installed Safari application had a separate launch check. The performance table below uses the isolated test engines.

The route included mounting, banking, braking, looking around, passing under the bridge, cancelling an approach, landing, dismounting and walking down the water stair. The lift, ledger, incorrect ring alignment, exit, retry, gate, name, release, reunion, homeward flight and free flight all passed. Later checks visited both cloud layers, the lake, the terrace letter and the hall, then exercised recovery, intro replay, continued saves and a confirmed restart. Neither run logged a failed resource, remote request or console error.

The offline gallery decoded all 74 screen captures, indexed each exactly once and kept the final chapter hidden until requested. Keyboard navigation, the full view and four viewport sizes passed without a network request. Each group of production frames was also reviewed visually.

### Startup, interruptions and recovery

I ran `Play The Ninth Bell.command` as an executable on the Mac. It opened a separate tab in the installed Safari at `127.0.0.1:8749`. The first visit showed the illustrated register for about two minutes before the live title appeared. A reload and a fresh launch after stopping the server each reached the Enter button in about 12 seconds. The difference is consistent with first-use preparation, but the exact cost of each operation in the installed app was not measured. This check stopped at the title so the user’s profile did not advance.

Closing the first Safari tab exposed a harmless connection-reset message while the server waited for another request. The handler now covers a disconnect during either reading or writing. The simulated disconnect test, all 117 file comparisons, the actual Safari relaunch and shutdown with Control-C passed. The command was invoked directly. Finder’s double-click gesture was outside this test.

At the ordinary launch address, without inspection mode, Chrome completed a real-time walk, mount, launch, guide, pause and resume. The title and render surface fit six windows, including 840 × 1,100 and 2,560 × 1,080. A captured pointer released to the pause menu. Reloading in flight restored the terrace. A broken save was repaired on entry. With local storage disabled the game remained playable and reported that progress would not persist.

Five loading screen sizes passed while the test delayed a weather file. Forcing the WebGL context to close raised the expected graphics warning. Retry opened the valley and recovered the terrace. A separate Chrome for Testing run lost visibility while still preparing the scene. Repeating the test with native tab switching and window occlusion disabled confirmed that startup resumed on return. A second switch while moving froze the player's position, brought up the pause menu, cleared the input and resumed cleanly.

An earlier production placement check found all nine original scan sources in the scene. Automatic approval timed out before a repeat placement check and an earlier shader diagnostic on superseded builds could run. The stricter production shader tests later passed. The later architectural changes left the scan sources and their placements intact. The asset audit checked 57 runtime files from the acquired library. See [the materials report](documentation/assets.md).

### Graphics loading and memory

An early full-speed run caught a 3.66-second stall on the first descent. The lift was introducing several lighting configurations partway through the ride. The new build keeps the light counts consistent and prepares the portal, bell and even Sable’s first blink during loading. A separate opening test saw zero new graphics programs after entry. Across 35 samples from the approach through the underground sequence, the diagnostic found two light counts and zero new programs.

At the opposite end of the journey, the first return to Rookglass used to bring the restored portraits into memory during the descent. The game prepares those materials before landing. On the final approach the renderer reached the ending across 181 poses without any new material texture or program allocation during landing.

A memory test repeated the same twelve staged animation times three times over 36 cycles. It redrew the scene 1,620 times while changing locations and quality presets. Between cycles 12 and 36 the renderer kept 129 programs, 2,007 buffers, 151 textures and 936 vertex arrays. With a forced garbage collection after each cycle, the JavaScript heap changed from 26.52 to 26.71 MiB and the backing stores stayed at 208.57 MiB. This test looks for growth on a repeatable route. It does not measure graphics memory in bytes or guarantee stability over an entire day.

A separate continuous Chrome test flew three round trips without advancing the story past the first visit to the priory. It started from an empty profile, used Balanced at 1,280 × 800 and never assigned a position or milestone. Each of six legs included camera switches, pause, resume, an assisted landing, dismounting and a call to Sable. Reloading after the sixth leg restored the castle checkpoint, the priory visit and Balanced.

At the six arrivals, after explicit garbage collection, the renderer reported 127 programs, 558 geometries and 147 textures each time. The first and last returns to the castle used 27.38 and 27.48 MiB of JavaScript heap. Backing storage stayed at 208.51 MiB. The counter reached 20,531 rendered frames before reload. This was a repeatability test during other checks. No speed figures were derived from it.

### Image continuity

The main scene renders at a variable resolution. Automatic keeps the output canvas at one size to avoid waiting for a display resize. In Chrome and WebKit, 27 forced scale changes and six full changes between High and Balanced produced zero canvas resizes. At lower resolution the test copied the previous image into a dissolve. It measured zero RGB difference before the fade started and the hold weight reached zero at the end.

The slowest interval in the six frames after a scale change was 32.9 ms in Chrome and 29 ms in WebKit. The same test with complete preset switches reached 18.8 ms in Chrome and 120 ms in WebKit. Five of six forced switches took over 60 ms in WebKit. Full switches also replace the shadow map. Automatic can drop from High to Balanced during sustained load. It does not alternate between those presets as in this stress test.

Another test moved the view 0.2 mm across each change in terrain detail at twelve positions. In the largest change, 3,804 of 1,024,000 pixels (0.37%) changed by more than 16 of 255 in any colour channel. The highest frame average of the largest per-pixel channel difference was 0.23. These measurements describe the sampled terrain transitions. They do not test every change in tree detail. A separate visual pass checked 27 side, close, wide and chase views during low turns near rock, falls and the bridge.

## Measured performance

### Thirteen staged views

Each cell gives **average frames per second / 95th-percentile frame time in milliseconds**. Lower times indicate smoother playback. Headless Chrome 158 ran locally on this Mac with a 1,440 × 900 viewport at device pixel ratio 2. The test put the camera in each scene, let the animation run for 1.1 seconds, then measured at least four seconds with the normal clock. Each preset ran separately, without screen capture. Automatic, Balanced and High rendered these samples at 1,678 × 1,048, 1,612 × 1,008 and 1,840 × 1,150 respectively.

| View | Automatic | Balanced | High |
| --- | ---: | ---: | ---: |
| Castle title | 48.3 / 33.4 | 60.0 / 16.8 | 59.3 / 16.8 |
| Terrace | 60.0 / 16.7 | 60.0 / 16.7 | 60.0 / 16.8 |
| In the saddle | 60.0 / 16.7 | 57.8 / 16.8 | 59.5 / 16.8 |
| River flight | 50.1 / 33.3 | 54.0 / 33.3 | 52.8 / 33.3 |
| Low mist | 60.0 / 16.7 | 60.0 / 16.7 | 60.0 / 16.8 |
| Cloud bank | 49.5 / 33.4 | 60.0 / 16.8 | 56.3 / 33.3 |
| Upper ridges | 59.5 / 16.8 | 60.0 / 16.7 | 38.4 / 33.4 |
| Lake | 59.8 / 16.7 | 60.0 / 16.8 | 53.8 / 33.3 |
| Priory | 60.0 / 16.8 | 60.0 / 16.8 | 60.0 / 16.8 |
| Crypt | 60.0 / 16.7 | 60.0 / 16.7 | 60.0 / 16.7 |
| Signet | 60.0 / 16.7 | 60.0 / 16.7 | 59.8 / 16.7 |
| Ritual | 60.0 / 16.7 | 60.0 / 16.8 | 60.0 / 16.8 |
| Terrace revisited | 59.3 / 16.8 | 60.0 / 16.7 | 60.0 / 16.8 |

Balanced was the most consistent in these samples. High produced a larger image. The upper ridges were the most expensive High view. No frame exceeded 60 ms in the 39 measured windows after warm-up. These are single runs. System scheduling, recent GPU activity and the controller’s response to earlier frames affect the results. Differences of a few frames per second do not establish a ranking. The sandbox did not allow the independent processor model check, so these are observations on this Mac without a separately verified chip specification.

### Continuous play

The browser drove the game with keyboard and pointer input at normal speed, with Automatic selected. No scene was loaded out of order and no saved progress was supplied. The clock ran from the introduction through every measured transition. It excluded the title and loading screen. The timing callback recorded rendered frames, preset, dimensions and scene. These are browser frame intervals, including scheduling delays.

The shorter Chrome run used a 1,600 × 900 viewport at 1× density. From the opening to dismounting at the priory it drew 4,120 frames over 75.0 seconds, averaging 55.0 FPS. Half the frames took 16.8 ms or less and 95% took 29.6 ms or less. The longest took 56.7 ms during mounting. The 24.4 seconds in free flight averaged 54.6 FPS.

The full route used a 1,440 × 900 viewport at 2× density. It included a failed puzzle attempt, the ritual, reunion, the return journey, the ending and a third launch. It followed the river with the guide and went straight to the mechanisms. Its time is a measurement window and does not estimate the time a new player will spend exploring.

Chrome delivered 12,545 frames over 222.9 seconds. Its median interval was 16.8 ms. The longest was 50.7 ms during mounting. On foot in the crypt the rate averaged 60.0 FPS over 18.5 seconds. The first lift descent peaked at 19.5 ms. Automatic adjusted internal resolution from 1,678 × 1,048 to 1,558 × 972. Both Chrome runs stayed on the High preset.

WebKit delivered 11,600 frames over 222.9 seconds. Its median interval was 17 ms. On foot in the crypt the rate averaged 60.0 FPS over 18.5 seconds. Automatic lowered the internal resolution in steps and changed from High to Balanced once, at 145.7 seconds while walking. The longest interval within the next six frames was 61 ms. Neither engine had a frame above 80 ms on these two runs.

| Trip or phase | Chrome FPS | 95th ms | Worst ms | WebKit FPS | 95th ms | Worst ms |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Whole trip | 56.28 | 27.2 | 50.7 | 52.05 | 34.0 | 70.0 |
| Opening | 57.0 | 25.1 | 40.8 | 42.5 | 39.0 | 54.0 |
| Walking | 58.0 | 22.8 | 45.8 | 58.7 | 22.0 | 61.0 |
| Mounting | 45.9 | 41.2 | 50.7 | 54.1 | 33.0 | 38.0 |
| Takeoff | 45.6 | 39.1 | 46.9 | 51.9 | 32.0 | 62.0 |
| Flight | 57.0 | 25.3 | 46.7 | 51.8 | 33.0 | 70.0 |
| Approach | 59.5 | 19.4 | 36.9 | 48.0 | 35.0 | 64.0 |
| Settling | 59.6 | 19.6 | 35.0 | 42.4 | 43.0 | 54.0 |
| Lift down | 60.0 | 18.3 | 19.5 | 59.7 | 19.0 | 29.0 |
| Signet | 59.9 | 18.8 | 29.4 | 59.9 | 19.0 | 32.0 |
| Ritual | 60.0 | 18.6 | 19.8 | 60.0 | 18.0 | 31.0 |
| Lift up | 60.0 | 18.6 | 22.4 | 59.4 | 19.0 | 35.0 |
| Reunion | 51.7 | 33.1 | 42.8 | 42.1 | 37.0 | 53.0 |
| Ending | 59.9 | 19.3 | 45.8 | 52.5 | 34.0 | 43.0 |

The 95th and worst columns give frame intervals in milliseconds. Repeated actions in the same mode share one row. The [raw summary](documentation/measurements.json) includes the complete breakdown by location and mode, including the brief intervals in the saddle and at the gate.

## Sound at entry

The first WebKit check saw an interrupted device while the graph was already decoded. The browser can also start a clock automatically after reporting it suspended at construction. The game now explicitly suspends the prepared graph. The test waits separately for the graph and a running device.

In four fresh Chrome profiles and four fresh WebKit profiles, the first click found the clock suspended at zero. Every context ran in response to that click, paused at the menu, and advanced again on resume. The initial running event arrived 55–118 ms after entry in Chrome and 72–136 ms in WebKit. These events measure browser readiness. The tests do not measure the sound from the Mac’s physical speakers.

The production audio check verified a live two-channel game output, silent mute, successful resume and saved music volume. A separate 100-second offline run at 48 kHz measured −6.49 dBFS peak and −23.67 dBFS RMS. All nine strikes were present, opposite sources produced opposite 17.12 dB biases, and muted buses and the skipped ending decayed to silence. See the [audio notes](documentation/audio.md).

## Motion and geometry

| Check | Evidence |
| --- | --- |
| Articulation | 1,441 poses at 60 Hz, 289 membrane checks, 360 additional bank and dive poses, both mounting sides on both courts. Both eyelids close over the curved eyes. All 2,946 mounted glove checks agreed with the handrail to within a micrometre. |
| Wings | 16,409 poses at 60 Hz across two launches, both bridge crossings, 16 approaches and the return of Sable. Samples of 15,363 wing vertices per pose found zero scenery or flight-volume crossings. The lower bound on approach clearance was 0.421 m along the standard routes. During mounting it was 0.25 m. |
| Opening | The introduction tracked the moving eye at 30 Hz after six different title delays from 0.72 to 60 seconds. During the close view from 12.06 to 13.31 seconds the eye stayed within the central quarter of the frame horizontally and central 16% vertically. |
| Recognition | Starting after six different waits on the title screen, Sable’s head aimed within 4.3 degrees of the approaching heir in all 906 samples. The head lowered by at least 0.70 m as the rider reached the saddle. |
| Hands, boots and saddle | 798 paths to the offered forelimb on the two courts. Across 44 boarding and dismount paths, 10,164 frames kept the cowl inside the camera margin and 188 sampled sightlines were clear. These checks included both sides and the transition from first person. |
| Cameras | 174 changes between the four flight views in 7,952 frames. Both sites, both motion preferences, late banks, climbs, dives and landings. The rider stayed in view and the lens stayed at least 8.49 m above the local terrain. |
| Manual evasive flight | 16 paths in four views at 15, 30 and 60 Hz, including hard reversals, free look and low passes beside the bridge and ravine. Across 107,520 poses the final camera cleared rock, canopy and flight volumes. Separate samples of 48,752,640 wing membrane vertices cleared the terrain and canopy by at least 1.51 m on those paths. |
| Cliffs and trees | The 10,216 open rock edges remain buried in the hill. The interpolated ground supported 47,988 trees at 17 test distances. A separate test found stone under all 464 trees on projecting ledges in all three cliff meshes. See the [terrain report](documentation/terrain.md). |
| Close chase | 13,788 arrival poses across three window shapes. Rays to the cowl and chest found no wing occlusion. Tests of continuous turns, opposite banks and repeated reversals found no blocked sightline. |
| Ground and reunion | 1,268 frames through the terrace and hall with 192 clear subject rays, followed by 3,060 frames of Sable’s departure and return. The nearest tested vertex during the reunion came within 1.70 m of the lens. |
| Ritual | 5,928 frames at 30 and 60 Hz in three window shapes with standard and reduced movement. The completed seal remains in the frame for at least 0.8 seconds before the cut. The camera came within 0.67 m of the nearest sampled bell vertex. |
| Close reading | 1,638 camera paths to ten interactions, including 90 at the ferryman’s stone. A player can turn a page to face the camera. The handwritten sheets have matching typeset text. |
| Drowned Priory | The support check examined 237,803 static triangles, including the ivy. It found no disconnected groups entirely above water within a 24 mm tolerance. The field of indirect light, baked from 127,349,856 ray samples, matched an independent rebuild byte for byte after decompression. |
| Eastern stair | The two flights and flooded paving passed 11,192 checks of support and headroom. Both walk speeds and both cameras completed the round trip. All 11,192 sampled camera rays reached the heir and all 1,982 sampled directions led to the court. |
| Hall culling | Compared 58 camera poses with the same exposure, time and shadow update. The filter reduced submissions in 43 views. The measured maximum RGB channel difference was zero at 1024 × 640. |
| Terrace reflections | 181 moving frames with seven fresh projections at matching poses. The largest mean difference in the 670 × 238 paving crop was under 0.014 on a 0–255 channel scale. No pixel differed by more than 32 averaged across the three channels. |
| Lake coverage | 81,012 wet height samples, 2,172,550 checks against the coarsest grid. All water cells that could intersect a crest remained in the reduced mesh. |
| Blender | Blender 5.2.3 reopened all six scenes with scripts disabled. The scenes contained 169 packed and 47 project-local image or file references. None depended on the asset cache. The packed Sable file reopened with both armatures, 15 images, 12 markers and the two lid shapes on each eye. Tested frames 0, 115, 149 and 354 in Cycles. The Priory reopened with 520 objects, seven cameras and 53 resolved image files. The Rookglass scene includes eight working bell rigs. |

Very late descents originally let a wing clip the submerged steps at the Priory. The landing controller now gains height earlier and holds off a turn when it would pass too close to the cloister. Across 72 deliberately difficult entries, the test recorded 52 accepted paths and 20 retries. Checks of the accepted paths found no wing or flight-volume crossings in 14,976 frames at 60 Hz. Some enclosing boxes overlapped, so the test establishes no positive minimum distance for the most difficult entries. The test includes the original pose 4.3 m over the lake and 28 m from the Priory. The broader simulation accepted 2,141 of 8,000 sampled starts across both sites.

These checks omit streamed props, shader motion and intervals between poses. They cannot rule out every possible contact.

## Gameplay movie

The local recording in `documentation/The Ninth Bell.mp4` is one continuous take from the production game. Chrome recorded the canvas at 1,600 × 900 on High, with the game’s stereo output. The character walks to Sable, mounts, launches, flies under the bridge, banks both ways over the lake, lands and dismounts. The recording ends before the underground story. No desktop, microphone, concept art or externally rendered frames were used.

The recorder normalises fragment timestamps to the audio clock and checks that the encoded media bytes remain unchanged. AVFoundation decoded all 3,434 AVC pictures and 7,434,112 audio values across two 48 kHz AAC channels. It reported 77.57 seconds at a variable 44.27 pictures per second. The 95th-percentile picture interval was 42.2 ms and the longest was 72.3 ms. This describes the movie, including recording overhead. It is separate from the live performance figures above.

A sampled pixel grid in every decoded picture found zero black or repeated grids. The audio peak measured −8.19 dBFS, with an RMS level of −24.78 dBFS. Chrome and WebKit opened the local file, sought forward and back to five positions each and played from the final position without remote requests. The two players reported duration values within 0.1 seconds of one another.

Visual review covered ten frames across the whole recording, fifteen extra views of the saddle, wingbeats, bank, flare and return to walking, and twelve closer samples from 24.2 to 27.0 seconds. In the last series Sable crouches, starts spreading the wings in the run and clears the terrace between the two legs of the arch. These are sampled views. They cannot exclude every brief intersection.

## Limits

Sable, the poses, water, cloud layers and buildings are real-time 3D. The result retains the look of a rendered game. It falls short of film photorealism, particularly in distant branches, limb contacts and weathering viewed at arm’s length. The lake uses a restricted reflection pass. The cloak, forelimbs and harness can intersect in some poses. Billows, distant scenery and shadows use less detail than nearby subjects.

The story follows a short round trip. Two prepared sites accept landings. You can walk in the accessible castle areas, the priory, the flooded chapel and the crypt. The surrounding ridges are intended for flight. The automatic approach can decline an unsafe angle. The controller protects broad flight paths and architectural masses. Thin decorations and individual branches have no collision mesh.

The Mac and browser conditions in these tests are specific to this session. No external monitor, physical speakers or controller were instrumented. The game was tested with a keyboard and mouse input. Mobile browsers and gamepads were outside the test.

## Repeating the checks

In a GitHub clone, run `node tools/evidence.mjs --verify --skip-movie` to compare the game and gallery against the recorded SHA-256 hashes. On the original Mac, `node tools/evidence.mjs --verify` also verifies the separately stored gameplay recording. No browser, network, dependencies or test cache is needed. This detects changes since measurement and does not replay the game.

To repeat the tests after `npm ci` and `npm run build`, start the production server with `npm start`. In a second terminal in the same directory, run the groups you need. The browser tools use locally installed Chrome by default.

```sh
npm test
node --test tools/priory-test.mjs tools/rookglass-check.mjs tools/audio/events.test.mjs
node tools/sable-test.mjs
node tools/recognition-test.mjs
node tools/cinema-test.mjs
node tools/saddle-test.mjs
node tools/reading-test.mjs
node tools/flight-cameras.mjs
node tools/chase-test.mjs --near --turn --reverse
node tools/arrival-test.mjs --near
node tools/arrival-test.mjs --near --snap
node tools/arrival-test.mjs --near --slow --short
node tools/ground-camera.mjs
node tools/wing-clearance.mjs --dense
node tools/wing-clearance.mjs --quay --dense
node tools/priory-support.mjs --ivy --strict
node tools/priory-sky.mjs --verify
node tools/stair-test.mjs
node tools/crests-test.mjs
node tools/terrain-reproduce.mjs
node tools/terrain-surface.mjs
node tools/terrain-joints.mjs
node tools/terrain-roots.mjs
node tools/terrain-camera.mjs --strict
node tools/terrain-camera.mjs --slow --strict
node tools/terrain-camera.mjs --dense --strict
node tools/terrain-camera.mjs --hero --strict
node tools/terrain-camera.mjs --wings --strict
node tools/terrain-lens.mjs
node tools/terrain-motion.mjs
node tools/ritual-test.mjs
node tools/reunion-test.mjs
node tools/qa.mjs
node tools/desktop.mjs
node tools/loading-test.mjs
node tools/tab-switch.mjs --headless --loading
node tools/gallery-test.mjs
node tools/record-test.mjs
node tools/assets/audit.mjs --production
node tools/assets/placement.mjs --production --strict
node tools/audio/device.mjs 4
node tools/audio/integration.mjs 8749
node tools/audio/qa.mjs --chrome
node tools/opening-test.mjs --strict
node tools/shader-test.mjs --strict
node tools/homecoming-test.mjs --strict
node tools/portal-test.mjs
node tools/apron-test.mjs
node tools/scale-test.mjs
node tools/residency-test.mjs 36
node tools/profile.mjs auto 1440 900 2 4
node tools/profile.mjs balanced 1440 900 2 4
node tools/profile.mjs high 1440 900 2 4
node tools/pace.mjs auto
node tools/pace.mjs auto --story
ORREL_BROWSER=webkit node tools/pace.mjs auto --story
node tools/circuits-test.mjs
node tools/rebuild-test.mjs
python3 -B tools/launcher-test.py
```

To reopen the six art files and check their resources, run this optional read-only pass with Blender installed in Applications.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup -noaudio --disable-autoexec --python-exit-code 1 --python blender/scripts/source_check.py
```

Use `ORREL_BROWSER=webkit node tools/qa.mjs` after installing the Playwright WebKit runtime for a second engine. On this Mac the test runtime is local to the project. Run `export PLAYWRIGHT_BROWSERS_PATH="$PWD/.cache/browsers"` before the WebKit commands when using this copy. `node tools/rebuild-test.mjs` tests a separate temporary install and compares every production file with SHA-256. It expects a populated npm cache by default. The test tools write to `.cache/`. Only use `--release` with the capture tools when intentionally replacing the gallery or movie.

To replace all release evidence, run the following after the game and browser checks. Finish the production build first. Keep the server running, then perform the measurements one at a time. The movie command records only the canvas and game mix. The Swift command uses AVFoundation to decode the local movie and inspect its timestamps and stereo PCM.

```sh
node tools/qa.mjs --release
ORREL_BROWSER=webkit node tools/qa.mjs
node tools/gallery-test.mjs
node tools/scale-test.mjs
ORREL_BROWSER=webkit node tools/scale-test.mjs
node tools/homecoming-test.mjs --strict
node tools/terrain-motion.mjs
node tools/record.mjs --native --release
swift -suppress-warnings tools/verify-video.swift 'documentation/The Ninth Bell.mp4' --decode
node tools/record-test.mjs
ORREL_BROWSER=webkit node tools/record-test.mjs
node tools/evidence.mjs
node tools/evidence.mjs --verify
```
