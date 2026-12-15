# Rookglass

The launch terrace, ancestral hall and castle are one continuous structure. From the terrace, face the big rose window opposite the flight arch. The register is open on the table at the far end of the hall. The unsigned portrait hangs to the right of the family seal as you enter. Outside, the letter sits on a small writing table by the conservatory.

## Runtime

[The castle factory](../src/world/rookglass.js) builds the original architecture directly in Three.js. The terrace origin is world position `(0, 220, 620)` in metres. All construction coordinates in [the architecture modules](../src/world/rookglass/) are relative to that origin. Positive Y is up. Local positive Z points out of each façade. The valley lies to the north, along world negative Z.

| File | Contents |
| --- | --- |
| `masonry.js`, `ornament.js` | Interleaved meshes, UV projection, arches, turned stonework, ribbing, mouldings, rose tracery and the nine divisions of the seal |
| `estate.js`, `marches.js`, `roofline.js` | Castle ranges, leaded spires, stone dormers, projecting window hoods, the new east oriel, upper galleries, stair turret, bell tower, old curtain walls, cliff piers and flying buttresses |
| `terrace.js`, `escritoire.js`, `garden.js` | Flight arch, ironwork, mooring chains, scored paving, turned writing table, tooled leather, letter and quill, winter garden, ivy and fern planters |
| `hall.js` | Open oak doors, wall panelling, balcony, ribbed vault, portraits, bookcases, desks and a curved open register |
| `canvas.js`, `glass.js`, `lancet.js`, `textiles.js` | Original glazing atlas, heraldry, banners, rug, stationery, portrait and register artwork |
| `effects.js`, `bells.js` | Instanced props, animated bronze bells and clappers, wind, chimney smoke, lights and the response to the ninth toll |
| `rain.js`, `daylight.js` | Reduced planar reflections in pools and a variable penumbra for the arch, feet and chains |
| `patina.js`, `distance.js` | Surface weathering, wet stone, window lighting, hall shading, indoor visibility, material batching and two levels of distant detail |

The local [asset register](../ASSETS.md) credits the shared CC0 surfaces, lighting and prepared scans. The estate uses 50 placements from six local model files in `public/assets/models/scans/`. These comprise two cabinets, five chairs, three chandeliers, four stacks of books, ten candelabra and 26 ferns. The structural meshes, heraldry and painted interior artwork were created for this game.

Eight instanced bells follow the first eight cues of the ending in [score.js](../src/audio/score.js). The missing voice at 10.61 seconds lights the crown and the rose. Restoration also lights the dormant belfry panes, returns the top division to the seals, and changes the register, portrait and banners. The game restores these details when loading a completed save.

## Verification

Run `node tools/rookglass-check.mjs` from the project root with dependencies installed. The five automated checks passed using the local elevation field.

* Geometry buffers and collision volumes passed finite-value and index checks.
* Flood fill at 25 cm spacing reached Sable, the letter, register and portrait using the game's movement and targeting methods. The central route from the terrace to the register remained clear.
* The flight lane clears a 27 m span to 18 m above the deck. Tests sampled the authored takeoff and three assisted returns from the centre, left and right at 120 Hz.
* All eight bells moved during the closing sequence. Skipping to walking settled their pivots. Repeated changes to the restored flag switched the crown and seals.
* The visibility test measured 72 mesh submissions from the opening review camera, 107 near the winter garden, 32 at the register, 18 across the valley and 17 on the horizon. Those are CPU frustum estimates for castle meshes alone. The test excludes the asynchronously loaded scans, points, sprites, shadow passes and the rest of the world. The measured geometry buffer total was 40.17 MiB under those conditions. See the main test report for game performance.

The following optional art review commands use the local Chrome installation through Playwright. The first works from project files. The second expects the development game at `http://127.0.0.1:5189/` and uses a temporary isolated diagnostic browser context. The review hides controls, sets fixed camera poses, and can select the restored state. Output goes to `.cache/rookglass/`. The release gameplay captures come from the separate journey test.

```sh
node tools/rookglass-preview.mjs --stage far1 far2 towerPre towerPost towerReply towerEnd
node tools/rookglass-preview.mjs --game main letter workshop door back walk arch hall register portraitAfter albumAfter towerPost towerEnd toll
```

`node tools/portal-test.mjs` compares the overhead of the scanned furniture through the north door. From the terrace, each piece is tested against the camera and both faces of the arch. The full room is retained near the opening. Of 58 poses, 43 shed one or more instances. Reinstating every piece and updating shadows produced identical RGB values in all paired frames.

`node tools/apron-test.mjs` checks a 181-frame camera sweep through the opening view at 1280 × 800. It compares a region of paving before and after a complete reflection redraw at seven poses. It uses frequent pixel reads, so its timing is unsuitable for measuring gameplay performance.

The fourteen integrated review views completed without page or shader errors. Review iterations addressed depth fighting in distant panes, a banner intersecting masonry, an exposed gap in the flight arch supports, bare foundations and conservatory walls, unreadable page edges, and the missing division hidden behind the belfry moulding.

## Reading a document

The lancets below the launch deck have deep stone reveals and a wet sill. Four grates take runoff through the stepped foundation, with the oldest ice piers to either side. The landing clearances include their projecting courses.

The terrace letter and both pages of the open register use original parchment textures. The left page gives the terms of succession. The right records eight attributed entries and a ninth that changes after the ritual. The [keeper’s ledger](priory.md) in the crypt shares the same page borders and adds a drawing of the mechanism. For a closer look press **U** while reading. Another press or a click restores the transcription.

The fonts, copy and scratch marks are composed offline. Run `node tools/records.mjs --check` in the project folder with installed dependencies and Chrome to compare the five WebP files with a new bake. Run `node tools/records.mjs --write` to replace them after changing [the words](../src/core/house.js) or [the artwork](../tools/copyist.mjs).

## A family in the glass

The western gallery windows show two mountain dragons guarding a suspended bell. Facing them is the family tree with a name cut out. Both scenes are drawn into the same glazing atlas as the ordinary panes. The oriel on the east tower carries the dragons above the landing terrace. Its wrought iron joins each picket to the handrail. The upper cut of the seal is empty until the ritual. The game turns one neighbouring division through 40 degrees to replace the lost glass, keeping the patina of the coloured panes.

The unlit windows sample the same rotating sky as the valley. A small change in slope across the glass breaks the reflected light at each patch of solder. The warm interiors, shadow of the curtains and belfry glow still use the original window material. Run `node tools/look.mjs panes-2 panes-11 panes-15 panes-16 panes-17` with the production server running for the oriel, gallery and two versions of the crest.

## Editing in Blender

Open [Rookglass.blend](../blender/scenes/Rookglass.blend) in Blender. The scene uses the terrace as local origin, Z up and metres. Its 21 collections separate the architecture, 50 scanned props, lamps, cameras and a removable topographic cutaway. The nine cameras include the cliff, gate, hall, bell chamber, register, quill, east oriel and a view of the paired dragons in the west glass. The 24 fps timeline covers frames 1–337. Sixteen animated pivots drive the bells and clappers. Eight shape keys move the banners. Frame 256 reveals the restored division and changes the paintings and pages as an editing cue.

The final Blender 5.2.3 scene reopened and passed the packing and animation audit with 243 objects and 78 images including the render result. All referenced image files are packed. The browser uses its own procedural meshes. Changes to the Blender file do not automatically change the game. The commands below regenerate the editable scene from source and **replace the generated file**, so save any manual edits separately first. The asset workshop file `blender/scenes/Assets.blend` supplies the source furniture and plants.

```sh
node tools/rookglass-preview.mjs --maps
node tools/rookglass-export.mjs
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python blender/scripts/rookglass.py
/Applications/Blender.app/Contents/MacOS/Blender --background --factory-startup --python-exit-code 1 --python blender/scripts/rookglass_check.py
```

Append `-- --render` to the last command to create small Cycles inspection renders of the exterior and register.

## Scope and limits

The terrace and hall support walking and interaction. The upper galleries, winter garden, belfry and defensive ranges provide scenery visible from flight. Broad collision volumes protect the main structures. Small finials and decorative details have no individual collision hulls. Wet paving renders a second view of the main masonry, lanterns and windows, metal moorings, table and moving character silhouettes. A low-resolution projection and an approximate sky keep this local to the terrace. Small ornament, flags and distant peaks are absent from the pools. The Blender scene contains an editable local terrain sample and the architectural performance. Game weather, the live character, responsive lighting and the complete valley run in the browser.
