# The Widow’s Span, Drowned Priory and Sepulchre

Fly low through the central arch. Beyond the bridge the open stairs of the priory run into the lake. Land on the court behind those stairs. A tablet at the eastern statue and a grave in the western cloister are optional discoveries. In the east wall, two lamps frame a small opening. The stairs lead to the ferryman’s stone. The iron lift stands beneath the broken rose window.

The ledger is on the left, two bays into the crypt. The iron door conceals the family register. Solving the lock opens the chamber. Restoring the inscription is a second interaction, beneath the suspended bell. The lift remains available in both directions.

## Scene coordinates

The game uses metres, with Y up and north along negative Z. Positions below are in world space. Deck and landing positions refer to floor level. Other positions are interaction anchors.

| Place | X | Y | Z |
| --- | ---: | ---: | ---: |
| Centre of the crossing | 0 | 115 | 0 |
| Priory court | 0 | 9 | −740 |
| Tablet | 6.988 | 9.542 | −751.289 |
| Grave | −19.523 | 10.113 | −741.014 |
| East stair entrance | 22.88 | 9 | −741.55 |
| Landing beneath the arcade | 28.14 | 4.44 | −731.21 |
| Ferryman’s inscription | 28.94 | 1.378 | −746.234 |
| Lift, upper and lower landings | 0 | 9 and −55 | −761 |
| Ledger | −3.8 | −54 | −775 |
| Seal | 0 | −53.35 | −798 |
| Bell | 0 | −50.8 | −807.5 |
| Register | 0 | −53.4 | −814.75 |

The 540 m bridge has seven spans. Narrow rain stains on the masonry follow the piers down to the waterline. Higher up, wheel ruts lead to the damaged parapet, a stranded carriage and a loose wheel. Fluted beacon brackets, bronze hoods, lanterns and the old toll doors survive on the road. Its central opening is 134 m across at the spring line and rises to approximately 95 m above the lake. The air collision boxes follow sections of the arch. Their stepped profile is conservative near the stone. The eastern water stair and its chapel are walkable. The broad south steps at the landing approach, the other flooded bays and the bridge roadway are scenery.

## Runtime source

[The public module](../src/world/priory.js) exposes `createBridge(ctx)`, `createPriory(ctx)` and `createCrypt(ctx)`. Each factory returns a Three.js root, bounds, collision rectangles, interaction points and an update function. The priory also exposes its lift and shaft.

- [Masonry](../src/world/priory/masonry.js), [stone carving](../src/world/priory/stonecarving.js) and [motifs](../src/world/priory/motifs.js) build material batches with physical texture coordinates and per-face weathering. The ivy bends at the tips. The four cloth standards move independently.
- [The bridge](../src/world/priory/bridge.js) and [ruins](../src/world/priory/priory.js) keep their primary silhouettes at distance. Secondary stonework and plants use camera-distance thresholds. The lake reflection pass can select both roots.
- [The west wall](../src/world/priory/westwork.js) shows the remains of two flying buttresses. Carved stones follow both rims of the shattered rose, and only part of the old headstock survives above the shuttered bell windows. On the back of the nave a slate roof, gutters and winding gear shelter the lift.
- [The open-air lighting](../src/world/priory/skylight.js) samples a 240 × 198 × 207 field in local space. [The baker](../tools/priory-sky.mjs) voxelises the architecture and tests a hemisphere of 96 directions from each nearby exposed cell. The field also controls darkening under mouldings, green growth and wet stone near the water. Run `node tools/priory-sky.mjs` after changing the masonry. The game can draw the architecture without the baked effect where the browser lacks gzip stream support.
- [The water stair](../src/world/priory/stair.js) descends in two flights of 24 treads, each 32 cm deep with a 19 cm rise. A continuous slope supports the player and camera. The boots sample the individual steps, and the contact shadows follow the risers. The lake covers the paving to a mean depth of 12 cm. Four moving disturbances in the water shader follow the footfalls.
- [The lift](../src/world/priory/lift.js) moves continuously through a 64 m shaft. The deck and roof have actual openings for the cage. The camera and player share the same travel parameter.
- [The crypt](../src/world/priory/crypt.js) contains groin vaults, carved ribs, sarcophagi, a ledger, a 7.5 m rising gate and the bell chamber. [A 47 × 33 × 151 irradiance volume](../src/world/priory/cryptLight.js) combines the candles, cool vault light and ritual glow. Static pools of light share a single trilinearly sampled texture.
- [The portcullis fittings](../src/world/priory/fittings.js) include two swinging bronze handles, forged straps, punched rivets and a recessed seat for the mechanism. Each rose around a hinge repeats the missing ninth division.
- [The heirlooms](../src/world/priory/heirlooms.js) use separate pivots for the yoke and clapper. The inscription *Let him choose* follows the curved inner flare. Light climbs from the missing name to the crown of the nine-branch register. The completed crest appears in the chamber, along the nave, at the lift, on the grave and rose window, and at the bridge.
- [The tree relief](../src/world/priory/relief.js) winds fluted bronze into folded leaves and frames each recessed tablet with scrolls. Soft contact shading is stored in the masonry vertices. The camera lets the last segment of the crown return before cutting beneath the bell.
- [Journey](../src/game/journey.js) owns the player's progress. [The signet mechanism](../src/game/register.js) mounts separately on the moving door. `frame.gateOpen` drives the door, `frame.phase` drives the ritual and `frame.restored` preserves the completed state.

The local scans are Benny Weimer’s *Gothic Statue* and Rob Tuytel and Rico Cilliers’ *Fern 02*. Two figures and 82 fern clumps share their respective meshes. [The asset register](../ASSETS.md) records the CC0 sources, preparation, texture library and environment. The architecture, inscriptions, mechanical geometry and animation were authored for this game.

## Editing in Blender

Open [Priory.blend](../blender/scenes/Priory.blend) with the project folders intact. The file was built and reopened in Blender 5.2.3 LTS. Its material images use relative project paths or packed data. Each Blender unit represents one metre. Game coordinates (X, Y, Z) become Blender coordinates (X, −Z, Y).

Collection 06 holds seven cameras, including a view of the flooded chapel. Select a camera and press **Ctrl + Numpad 0** to use it. Disable collection 07 to expose the foundations and shaft. That collection uses a reduced survey of the game’s elevation field and a water plane, with simplified shading. The complete terrain, reflections, moving foliage, stitched banner shader, flames and airborne particles are rendered in the browser. The separate signet source is [Vespers Register.blend](../blender/scenes/Vespers%20Register.blend).

At 24 fps, the lift descends over frames 25–153. The register gate opens over 181–257. The ritual occupies frames 269–533. The cage ascends over 569–697. The names are editable text objects. The `Weathering` corner colour attribute controls the local tint on the architectural meshes.

The JavaScript constructors are the source used at runtime. Changes made only in Blender stay in the Blender file. Rebuilding the scene overwrites `Priory.blend`, so save any independent artist edits under a separate name first. Run the following from the project root with development dependencies installed.

```sh
node tools/priory-export.mjs
BLENDER=/Applications/Blender.app/Contents/MacOS/Blender
"$BLENDER" --background --factory-startup --disable-autoexec --python-exit-code 1 --python blender/scripts/priory.py
"$BLENDER" --background --factory-startup --disable-autoexec --python-exit-code 1 blender/scenes/Priory.blend --python blender/scripts/priory_check.py
```

The exporter writes its intermediate geometry under `.cache/priory/`. The builder appends the two prepared scans from `blender/scenes/Assets.blend`. To render low-sample inspection images, append `-- 0 1 2 3 4 5` to the verification command.

## Verification

```sh
node --test tools/priory-test.mjs tests/journey.test.mjs
node tools/stair-test.mjs
node tools/priory-support.mjs --ivy --strict
node tools/priory-sky.mjs --verify
node tools/priory-preview.mjs bridge standard restored flight
node tools/priory-preview.mjs priory landing tablet western grave shaft
node tools/priory-preview.mjs crypt arrival striking words release
```

Nine architecture tests and six journey tests cover this route. The architecture tests cover finite geometry, bridge clearance, access to discoveries and the lock, lift alignment, both camera paths, the rising gate, restoration and 241 samples of the clapper swing. The Blender check reopened 518 objects, 53 linked or packed images and seven cameras. It verified the cage, grilles, gate, hanging handles, bell, clapper and restored lettering.

The cage and gate share the active lights of their surroundings. The register appears only with the chamber and keeps two dark light sources in the scene after it rises. In the shaft, brass picks up a weak reflection as the outside falls away. This keeps the number of lights stable within each space so the browser can prepare the lighting programs before travel. Run `node tools/shader-test.mjs --strict` against the local production server to inspect the changes in both directions.

The support test joins touching surfaces in the static nave, including the ivy stems. It treats submerged fragments separately. A disconnected surface enclosed in a solid can be a false positive, so check the source and the camera angle before moving a reported part. `node tools/look.mjs westwork-0 westwork-4 westwork-9` shows the court, rear elevation and the carved ribs of the surviving pinnacle.

The stair test runs the full descent and ascent in both walk cameras at both speeds. At 60 Hz it checked 11,192 floor positions and 11,192 sight lines. It also followed the wayfinder to the upper court from 1,982 samples across the walk mesh. Its collision rays use static opaque architecture. Thin foliage and animated actors are excluded.

The preview commands use local Chrome and Playwright. They write isolated art checks under `.cache/priory/`. They omit the player, atmospheric renderer, water simulation and separate signet. Use the integrated game for gameplay captures. With the development server running, `node tools/priory-play.mjs bridge court crypt` uses its diagnostic camera on loopback port 5173. Set `PRIORY_PORT` if the server uses another port.
