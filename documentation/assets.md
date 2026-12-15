# Environment assets

The release includes all prepared maps, meshes and lighting files. Playing the game needs no marketplace account, asset tools or downloads. [The asset register](../ASSETS.md) records authors, source pages, licences and changes, including the three architectural candidates reviewed and excluded.

## What ships

| Local files under `public/assets/` | Files | Bytes |
| --- | ---: | ---: |
| `textures/surfaces/*.webp` | 47 | 9,103,524 |
| `models/scans/*.glb` | 8 | 4,763,020 |
| `environments/rookglass.hdr` and `environments/rookglass.webp` | 2 | 1,339,473 |
| **Total for this library** | **57** | **15,206,017** |

These figures measure stored files. The GPU also holds decoded images and mip levels. Separate files supply the dragon, atmospheric volume, terrain, sound and type.

### Materials

[The material factory](../src/rendering/materials.js) creates 19 Three.js standard materials. The caller can clone them as soon as the factory returns. Each clone keeps the same texture objects while the browser decodes their images. Clone the material before changing its tint, vertex colours, opacity or other per-object settings. Change UV coordinates on the mesh to vary scale or offsets. Changing the shared texture transform affects every user.

Use UV0 and a nominal three-metre tile for masonry. The horizontal direction follows each wall and the vertical direction follows its courses. The ivy blade uses the unit square with its stem at UV (0.5, 1). The quill is a 1 × 4 strip with the nib at (0.5, 0) and its tip at (0.5, 1). Each colour map is sRGB. Tangent-space OpenGL normals and packed occlusion, roughness and metalness are linear. The packed channels are red, green and blue respectively. Brass and gilt share one oxidation pattern. Weathered recesses become rougher on metal and wetter on stone paving.

Colour maps reach 1536 pixels per side. The normals are limited to 1024 and the packed masks to 512. Lossy WebP keeps local transfers small, with some fine grain lost at very close range. Window glazing uses a single transparent pass. Fern fronds, the feather and ivy use alpha cutouts. Release cloned materials with their owning objects, then call `disposeMaterials(library)` once to free the shared maps.

### Geometry and light

[Assets.blend](../blender/scenes/Assets.blend) holds nine editable models, an inspection floor and camera, area lights, a packed radiance probe and 14 named surface materials. The `Estate |` prefix identifies those materials. Their fake-user flag keeps the unassigned swatches in the file. The Blender display positions differ from the exported anchors.

The runtime GLBs use metres, Y up and fronts along positive Z. Furniture, books, candles, statue and fern rest at local Y zero. The chandelier hangs from its top pivot. Each prop file embeds its maps. `crags.glb` contains Crag and Ledge, two relief scans centred on their bounding boxes and normalised to unit width. Treat them as cliff profiles to embed in terrain. They have open backs, share the runtime rock shader and carry no dedicated image atlas.

The 4096 × 2048 sky shows the graded evening horizon. A separate 1024 × 512 RGBE panorama preserves the light source for image-based reflections. The preparation tool measures the original sun near UV (0.60461, 0.51147), with the zenith at V = 1. The renderer aligns its probe to the sky by rotating it 2.9082 radians around Y.

## Verify an existing build

Run from the project root after installing the root development packages with `npm ci`. The first command checks the source tree. The second checks a completed `npm run build` against it, including byte-for-byte comparisons of the library and licence notices.

```sh
node tools/assets/audit.mjs
node tools/assets/audit.mjs --production
```

The audit checks texture containers and colour spaces, clone sharing, one-time disposal, GLB triangle counts, vertex attributes, image references, source metadata, the fern, quill and ivy masks, and the presence of the Blender source.

With Chrome installed, the standalone viewer uses Playwright's local request handler and a temporary profile. It outputs `.cache/assets/glbs.png` and `.cache/assets/spheres.png` for inspection. These are studio views. The material sheet uses curved cards for the leaf and quill. The final five panels repeat each tile twice per axis to reveal seams.

```sh
node tools/assets/inspect.mjs
```

For an offline check of the packaged game, run the command below after `npm run build`. Playwright serves only the local `dist/` files inside a temporary Chrome profile. No port is opened. The diagnostic camera sets High quality and saves `.cache/assets/build-*.jpg`.

```sh
node tools/assets/placement.mjs --production --strict
```

The camera visits the hall, terrace desk, winter garden, register, shrine, cloister and cliff. Append specific view names such as `books register` for a shorter pass. Strict mode checks successful asset requests and verifies that all nine model sources, the ivy and the writing quill are represented by scene meshes. It checks browser errors and failed responses as well. Add `--verbose` to inspect mesh names and instance counts. These custom views test placement independently of player movement.

To check a live development or preview server, substitute its local URL below. This version saves `.cache/assets/in-game-*.jpg` so it can be compared with the packaged game.

```sh
ORREL_URL=http://127.0.0.1:5189/ node tools/assets/placement.mjs --strict
```

For the Blender source verification, open a fresh background instance with the supplied file. The check looks for all nine textured objects, their UVs and packed image data, then renders `.cache/assets/studio.png`. The prepared file was reopened in Blender 5.2.3 with all 71 image resources packed.

```sh
/Applications/Blender.app/Contents/MacOS/Blender --factory-startup --disable-autoexec \
  --background blender/scenes/Assets.blend --python-exit-code 1 \
  --python blender/scripts/assets_check.py
```

## Optional rebuild from upstream sources

Use these commands only to regenerate the artwork. They write prepared maps, the Blender scene and the public asset copies. Preserve any manual edits first. The preparation environment used Node 24, Sharp 0.35.5 in a separate tools package, Three.js 0.180.0 and Blender 5.2.3.

```sh
npm ci --prefix tools/assets
node tools/assets/acquire.mjs
node tools/assets/surfaces.mjs
node tools/assets/ivy.mjs
node tools/assets/quill.mjs
node tools/assets/parchment.mjs
node tools/assets/sky.mjs
node tools/assets/models.mjs
/Applications/Blender.app/Contents/MacOS/Blender --factory-startup --disable-autoexec \
  --background --python-exit-code 1 --python blender/scripts/assets_prepare.py
node tools/assets/validate.mjs --install
node tools/assets/notices.mjs
node tools/assets/audit.mjs
```

[The selection file](../tools/assets/selection.mjs) records all 24 upstream identifiers and the chosen resolutions. The acquisition step needs access to [Poly Haven's API](https://polyhaven.com/our-api) and file servers to fill missing cache entries. The original selection fetched 101 files totalling 88 MiB. The downloader checks files against the MD5 digests in the source manifests when available. The upstream catalogue can change. Keep the bundled runtime files for an exact copy of this edition. The game never reads `.cache/assets/`. Keep cached source copies, marketplace preview images and intermediate renders out of the distribution.

The model step prepares local glTF manifests beside the cached originals. It restores fern transparency, prepares a candle flame cutout and [redraws the book bindings](../tools/assets/bindings.mjs). Blender simplifies selected meshes, bakes their transforms, assigns anchors and packs the inspection scene. `validate.mjs --check` inspects the complete set of staged exports without copying them. The `--install` option validates all eight files before copying them into the game.

The notice script copies the licences of the three Fontsource packages and Three.js. Keep the checked-in supplemental [Adobe copyright and licence](../public/assets/licences/source-sans-3-adobe.txt) alongside the package notices. Finish by rebuilding the game and running the production audit.
