# The Orrel valley

The landscape is an original height field with a 3,072 m inner survey, a river at sea level, an inlet lake, two islands, three tributary falls and mountain scenery that extends to 6,144 m from the origin along each axis. It uses metres and positive Y for altitude. Travel from Rookglass to the Drowned Priory runs toward negative Z. The flight controller defines the actual playable boundary.

## Using the landscape

Call `await preloadTerrain()` during the shared loading phase, then `createTerrain(ctx)` once materials and the camera exist. Add its `root` to the scene before calling `update(frame)`. Call `dispose()` when the world is permanently destroyed.

- `height(x,z)` returns the surveyed terrain elevation, including underwater points. It interpolates the two triangles of each cell.
- `surface(x,z)` adds sea level, the highest projected ledge and a graded canopy allowance. It supplies the pilot and camera with a conservative flight floor. Architecture has its own collision volumes.
- `springs` holds the three waterfall lips at (−153, 94, 347), (335, 133, −308) and (−406, 72, −639).
- Buildings above the water can set `root.userData.waterReflection = true` for static silhouette extraction. Mark duplicate distant meshes with `mesh.userData.lowDetail = true`.

## Runtime assets

Every path in this table is relative to `public/assets/textures/terrain/`. All nine files ship with the local build and together occupy 24,211,822 bytes.

| File | Bytes | Content | Generator |
| --- | ---: | --- | --- |
| `relief.bin` | 3,240,140 | Quantized elevations at 3, 12 and 48 metre spacing, followed by packed planting records | `tools/terrain-bake.mjs` |
| `crests.bin` | 2,406,146 | Adaptive triangulation and shared normals for the outer mountains | `tools/terrain-crests.mjs` |
| `catchment.png` | 12,783,082 | 2,048² fine slope, sunlight and occlusion including tree shadows | `tools/terrain-bake.mjs` |
| `ledges.bin` | 527,610 | Scan-derived vertical rock faces, crevice lighting and masks for three detail levels | `tools/terrain-strata.mjs` |
| `faults.png` | 1,630,452 | 768² map of schist slopes, sky exposure in the joints and mineral colour | `tools/terrain-faults.mjs` |
| `firs.png` | 2,656,081 | Six original silhouettes, bark and radial branch sprays for spruces, bare snags and birches | `tools/terrain-foliage.mjs` |
| `herbage.png` | 317,497 | Fescue, seedheads, sedges and bracken | `tools/terrain-understory.mjs` |
| `squalls.png` | 191,129 | Four independent periodic noise fields for weathering, whitewater and wind | `tools/terrain-weather.mjs` |
| `ripples.png` | 459,685 | Two wave spectra, each storing the paired derivatives of a height function | `tools/terrain-ripples.mjs` |

The rock faces use depth samples from both meshes in `public/assets/models/scans/crags.glb`. The runtime also uses the shared rock, moss and paving maps in `public/assets/textures/surfaces/`. See [ASSETS.md](../ASSETS.md) for creators, licenses and source links. The relief, foliage art, wave fields and simulation are original. No third-party terrain data or online tile service is needed.

## Rebuilding

The included assets are ready for play. For an art edit, run the corresponding generator from the project root after installing project dependencies. The PNG encoder uses the Node zlib CRC implementation. Node 24 is recommended for these tools.

```sh
node tools/terrain-bake.mjs
node tools/terrain-crests.mjs
node tools/terrain-foliage.mjs
node tools/terrain-understory.mjs
node tools/terrain-weather.mjs
node tools/terrain-faults.mjs
node tools/terrain-ripples.mjs
```

The first command also rebuilds ledges. Run `node tools/terrain-reproduce.mjs` with Node 24.4 or later to perform the complete bake in a temporary directory and compare each file byte for byte with the runtime assets. It leaves the project untouched and prints the SHA-256 digests. Run `node tools/terrain-strata.mjs` independently after changing only cliff profiles or the source scans. It verifies exact detail masks and bounds maximum coordinate quantization error to 11 mm. The runtime can reconstruct faces from the scans when the cached geometry is unavailable.

## Rendering

The bake uses explicitly placed watershed ridges, distorted faults and headlands, droplet erosion, sediment transport, talus relaxation and a final pass for foundations and protected channels. Shader layers distinguish fresh rock, moss, heather, old paving, wet banks and snow. Five index densities share full-resolution tile boundaries, and the outer grids interpolate the same edge polyline. Vertical rock faces are reconstructed in elevation coordinates for added resolution on steep cliffs.

At Rookglass, a second pass replaces the regular blocks in the wall survey with inclined faults and broken beds. It retains the measured scan detail and the seam weights at the edges. A shared mesh adds two low, weathered shelves around the lake islands. Both the flight surface and the water reflection take their contours from the finished stone. This pass uses the existing elevation and ledge files.

The rock shader combines fine relief from the weather map with two tilted projections of a fractured schist surface. A bake samples the horizon in ten directions to find how much light reaches each crack. Fine relief fades in distant views. Above the cloud layer, thinner haze preserves the separation between the snowy ridges. The outer range uses 12 m samples to retain the jagged skyline. Droplet erosion cuts narrow chutes along the southern faults. The mesh spends more triangles on the ridge crests and simplifies sheltered valleys. Each seam shares its heights and normals. The original, coarser grid remains available when the ridge file is missing.

Exposed edges of each cliff fold back into the hill. Cells under these joins and under the three streams keep their full detail. Elsewhere the renderer interpolates elevations as the mesh changes density. Each inner tile stores four signed offsets per vertex, quantized to 1/64 m. The 64 tiles share a single array of blend weights. Soil trees use the same weights as their tile. Trees growing from stone are placed only on ledges supported by every version of that cliff.

The survey stores 48,045 placements. At startup, the nursery excludes buried trees and plants new ones on stable rock ledges. The current survey resolves to 48,452 trees. Nearby trees share one instanced mesh. Each tapered trunk supports 69 branch groups. Spruces carry overlapping, drooping sprays, birches form rising forks with hanging clusters of leaves, and bare snags retain broken limbs. The bark and foliage share a 2,304 × 1,536 texture. Branches bend from their attachment points, with shaded interiors and light passing through the outer needles.

The renderer checks the camera’s field of view before uploading nearby trees. It keeps birch branches visible 30% farther away to preserve the depth of their open crowns. Trees fade into crossed profiles and then single silhouettes. A profile seen edge-on fades before it can leave a dark line across the crown. The ground shadows remain part of the original planting survey.

Ground cover reuses small cached plots and fades before their edges. The lake renders a reduced-resolution planar reflection pass of terrain, treelines and major architecture. Its previous projection moves with the water between captures. Each stream and its main waterfall share a continuous mesh. Smaller strands separate into ballistic arcs. Spray and foam collect around the impact point.

## Verification

```sh
node tools/terrain-surface.mjs
node tools/terrain-surface.mjs --sculpt
node tools/terrain-joints.mjs
node tools/terrain-roots.mjs
node tools/terrain-camera.mjs --wings --strict
node tools/terrain-traverse.mjs
node tools/crests-test.mjs
node tools/terrain-preview.mjs --world title castle gate flight river lakegate falls reunion
```

The first two runs cover the packaged and reconstructed cliffs. They check the central river corridor, bridge clearance, both aprons, terrain bounds, treetops and grid seams. The traversal exercise checks terrain indices, placement and CPU timing of ground cover with no GPU. Its timings do not represent full game performance.

The optional Playwright preview requires local Chrome. It intercepts a local test origin and loads project files directly. The `--world` switch includes the game's lighting, sky, postprocessing and architecture. Use `--balanced` for the lower detail preset and `--hd` for 1,920 × 1,080. Preview images go into `tools/terrain/qa/world/`. These are art inspection views without the hero, interface or gameplay state.

For an integrated flight check, start the supplied launcher or run `python3 tools/serve.py`. From another terminal at the project root, run `node tools/terrain-flight.mjs`. The script defaults to `http://127.0.0.1:8749/`. To change ports, set `ORREL_URL` to the local game URL including the final slash. Chrome starts with a fresh profile. The script enters through the title screen, walks to Sable, mounts, takes off and follows the river to the first priory landing opportunity. It samples the camera and dragon twelve times per simulated second and saves gameplay frames in `tools/terrain/qa/motion/`. The main game testing report covers the rest of the journey and real-time performance.

### Results on 14 December 2026

- `tools/crests-test.mjs` checked 1,024 inner edges and 1,451 shared points across 141,557,760 m². Across 144 camera poses, an average of 161,612 terrain triangles entered the frustum with the detailed range, up from 152,255 with the coarse grid.
- Node 24.20.0 reproduced all nine files byte for byte. The three detail masks were preserved on all 13 cliff faces. Maximum measured coordinate quantization error was 7.8125 mm.
- Both the cached and reconstructed cliffs passed the central channel, bridge, terrace and landing platform checks. All 23 pieces of loose stone around the terrace were tested against the eroded slope and the rock mesh. The lowest point of each piece penetrates the slope by at least 7 cm. The smallest centerline margin among 48,452 tree crowns was 1.80 m at the tested flight floor. Measured seam gaps were below 0.7 mm.
- The rim test checked 10,216 boundary edges at three cliff densities. For each of five ground densities it compared 153,989 elevation samples with the rendered terrain triangles. Each open edge was buried by at least 0.31 m. All 168 rays aimed at a former gap near the western falls hit stone.
- Across 17 distances, all 815,796 checks of the 47,988 soil trees found their bases below the visible ground. Separate ray tests found at least 0.32 m of contact under each of the 464 ledge trees at all three cliff densities. The same checks passed with the cliff cache disabled.
- The shoreline adds 604 pieces of stone, 602 of which rise above water. At least 0.135 m of each piece reaches into the ground. Across 270 camera poses the renderer submitted 38,247 of 163,080 possible instances, including all 37,957 within the view.
- The 1,250-step traversal exercised nine terrain index buffers with up to 6,796 grass and fern instances in the active area. All 57,116 unique edges across the four distant mountain sectors passed a continuity check.
- A separate camera sweep checked 87,621 nearby tree candidates over 2,376 frames on High and Balanced. Every visible candidate remained in the draw list. Manual camera passes above the estuary and hills ran at 60 FPS in local Chrome at 1,280 × 800, with a 95th percentile frame interval of 16.7–16.8 ms. These fixed routes exercise the renderer with the game simulation paused.
- The guided crossing passed in local Chrome at 920 × 560 on High. There were 287 in-flight samples and 18 inspected screenshots. Minimum vertical separation from the terrain envelope was 49.87 m at the dragon and 58.49 m at the camera. No script errors or failed HTTP responses were recorded. This diagnostic clock is independent of display speed.

- The wet footprint uses 30 strips from the full elevation field. The reduced grid contains 4,878 triangles, down from 24,576. `node tools/lake-grid.mjs` checked 2,172,550 potential overlaps at 81,012 wet vertices, allowing for the largest local terrain triangle.
- A walk into the flooded chapel disturbs the mirror with four short wave trains. At a shallow angle the arch dominates. Looking into the water from the last flight reveals the submerged flagstones.

## Limits

Water is a real-time approximation. Its reduced reflection pass excludes fine ornament, most moving geometry and individual grass blades. Low over the water, Sable casts a projected shadow and the mirror draws both live membrane meshes, skin, the head and the rider’s coat using their current transforms and skeletons. The moving shadow and paired disturbances beneath the wings use analytic approximations. Clouds and twilight affect the water through the sky environment. The island shelves blend into the coarser terrain at the wooded crests. Shallow banks can still appear angular close to the water. Distant trees are silhouettes, and very low passes can reveal the branch cards. The flight controller samples tree crowns along the route and around the wings. An oblique wingtip can still brush vegetation. Terrain collision is a single upper surface, so the pilot cannot pass under overhanging stone. Passage under the bridge is handled by its separate collision volumes.
