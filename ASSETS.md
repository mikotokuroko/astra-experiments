# The Ninth Bell · Asset register

The game loads its artwork and audio from local files. No remote assets, authenticated marketplace downloads or paid generation services are required.

## Environment library

The game uses 24 Poly Haven sources. Fourteen surface sets, nine models and one sky supply 14 of the 19 shared materials, eight optimised model files and two versions of the sky. The remaining material variations use the project’s own artwork or these same maps. [Environment preparation](documentation/assets.md) gives the exact file counts.

Every entry in the next three tables uses [CC0 1.0 Universal](https://creativecommons.org/publicdomain/zero/1.0/). [Poly Haven's asset licence](https://polyhaven.com/license) allows modification and redistribution. Credit is optional. The artist credits below are included for provenance. The source links lead to the individual asset pages. The asset preparation pipeline uses [Poly Haven's API](https://polyhaven.com/our-api) only when rebuilding from source.

### Surface maps

Each prefix below names three WebP files under `public/assets/textures/surfaces/`. For example, `stone` maps to `stone-color.webp`, `stone-normal.webp` and `stone-orm.webp`. The first holds graded sRGB base colour. The second uses tangent-space OpenGL normals with the mean tilt corrected. The linear third map combines occlusion, roughness and metalness. Each set was resampled to the scale of its use, with 512 to 1536 pixels per side. [Preparation details](documentation/assets.md) include reproducible commands.

| Source | Creator | Local prefix | Adaptation |
| --- | --- | --- | --- |
| [Castle Wall Variation](https://polyhaven.com/a/castle_wall_varriation) | Rob Tuytel | `stone` | Cooled and softened variegated masonry |
| [Medieval Blocks 03](https://polyhaven.com/a/medieval_blocks_03) | Rob Tuytel | `lightStone` | Pale dressed blocks and muted surface relief |
| [Mossy Stone Wall](https://polyhaven.com/a/mossy_stone_wall) | Amal Kumar | `darkStone` | Wet lower courses with lichen retained at the joints |
| [Stone Pavers](https://polyhaven.com/a/stone_pavers) | Amal Kumar | `paving` | Worn terrace slabs with damp recesses |
| [Monastery Stone Floor](https://polyhaven.com/a/monastery_stone_floor) | Amal Kumar | `flagstone` | Broken damp flagstones at the priory |
| [Grey Plaster](https://polyhaven.com/a/grey_plaster) | Rob Tuytel | `ashlar` | Fine porous finish for stone trim and columns |
| [Roof Slates 03](https://polyhaven.com/a/roof_slates_03) | Rob Tuytel | `roof` | Blue slate with softened highlights, tiled between lap seams to exclude the flashing |
| [Dark Rock 02](https://polyhaven.com/a/dark_rock_02) | Amal Kumar | `rock` | Lifted shadows, desaturated seams and cliff strata |
| [Concrete Moss](https://polyhaven.com/a/concrete_moss) | Rob Tuytel | `moss` | Deep green ground cover and fine relief |
| [Wood Table Worn](https://polyhaven.com/a/wood_table_worn) | Dimitrios Savva and Rico Cilliers | `wood` | Warm walnut tones and enhanced grain |
| [Rust Coarse 01](https://polyhaven.com/a/rust_coarse_01) | Dimitrios Savva and Rico Cilliers | `patina` | Weathering and oxidation masks for brass and gilt |
| [Rusty Metal 04](https://polyhaven.com/a/rusty_metal_04) | Amal Kumar | `iron` | Dark wrought finish, matte corrosion and bright wear |
| [Quatrefoil Jacquard Fabric](https://polyhaven.com/a/quatrefoil_jacquard_fabric) | colormass and Rico Cilliers | `cloth` | Oxblood weave, raised detail and reduced sheen |
| [Brown Leather](https://polyhaven.com/a/brown_leather) | Rob Tuytel | `leather` | Muted brown leather for bound books and fittings |

### Models

All files are in `public/assets/models/scans/`. Blender 5.2.3 was used to prepare nine source models. The two cliff profiles share a file and use the terrain shader. The other seven GLBs contain their own images. The editable collection is in [Assets.blend](blender/scenes/Assets.blend).

| Source | Creator | File and location | Adaptation |
| --- | --- | --- | --- |
| [Gothic Statue](https://polyhaven.com/a/gothic_statue) | Benny Weimer | `statue.glb` · Drowned Priory | Reduced to 7,150 triangles, corrected anchor and stone colour |
| [Fern 02](https://polyhaven.com/a/fern_02) | Rob Tuytel and Rico Cilliers | `fern.glb` · priory cloisters and castle planters | Selected one 784-triangle clump and restored the artist's opacity map |
| [Rock Face 02](https://polyhaven.com/a/rock_face_02) | Dario Barresi and Rico Cilliers | `crags.glb` · Ledge | Reduced to 1,299 triangles, centred, normalised and reprojected |
| [Namaqualand Cliff 02](https://polyhaven.com/a/namaqualand_cliff_02) | Dario Barresi and Rico Cilliers | `crags.glb` · Crag | Reduced to 1,859 triangles and adapted to shared rock shading |
| [Book Encyclopedia Set 01](https://polyhaven.com/a/book_encyclopedia_set_01) | John Malcolm | `books.glb` · terrace and hall | Three volumes stacked, 4,549 triangles, Orrel gilding and original spine titles |
| [Brass Candleholders](https://polyhaven.com/a/brass_candleholders) | Tina | `candles.glb` · hall and register | Three-branch candelabra, 3,400 triangles, warm flame masks and a corrected pivot |
| [Arm Chair 01](https://polyhaven.com/a/ArmChair_01) | Kirill Sannikov | `chair.glb` · ancestral hall | 5,626 triangles, aged ivory upholstery and base pivot |
| [Gothic Cabinet 01](https://polyhaven.com/a/GothicCabinet_01) | Kirill Sannikov | `cabinet.glb` · ancestral hall | 12,170 triangles, doors merged and walnut details lifted for candlelight |
| [Lantern Chandelier 01](https://polyhaven.com/a/lantern_chandelier_01) | Kirill Sannikov | `chandelier.glb` · ancestral hall | 5,971 triangles, top anchor and etched amber glass without a refraction pass |

### Sky and reflections

| Source | Creator | Local paths | Adaptation |
| --- | --- | --- | --- |
| [Belfast Sunset (Pure Sky)](https://polyhaven.com/a/belfast_sunset_puresky) | Dimitrios Savva, Greg Zaal and Jarod Guest | `public/assets/environments/rookglass.hdr` and `rookglass.webp` | 1024 × 512 RGBE light probe and 4096 × 2048 sRGB sky with compressed highlights |

## Created for the game

The following work is original to this project. External credits for underlying surface maps, props, type and software are listed separately.

- Sable, the heir, riding equipment, the articulated rig, animation and texture sets are built from `src/dragon/` and `public/assets/textures/sable-*.jpg`. The editable [Sable.blend](blender/scenes/Sable.blend) is generated using [the mesh exporter](tools/sable-export.mjs) and [sable_model.py](blender/scripts/sable_model.py) with textures from [sable_surfaces.py](blender/scripts/sable_surfaces.py). The [rig check](blender/scripts/sable_verify.py) verifies the exported scene.
- Rookglass, the great bridge, priory, crypt and bell geometry are constructed in `src/world/`. The [nine landscape files](documentation/terrain.md) in `public/assets/textures/terrain/`, atmospheric volume `public/assets/environments/billow.rg` and blue-noise mask `public/assets/environments/grain.r8` are generated locally. `tools/volume.mjs` and `tools/blue-noise.mjs` rebuild the atmospheric textures. [The priory lighting file](public/assets/environments/priory.bin) stores hemispherical sky visibility for the local architecture. Rebuild it with `node tools/priory-sky.mjs`.
- The loading image in [binding.webp](public/assets/environments/binding.webp) is an original Cycles render of a leather-bound register. [Orrel Binding.blend](blender/scenes/Orrel%20Binding.blend) contains the editable brasswork, book and lighting. [binding.py](blender/scripts/binding.py) rebuilds the scene and the 2560 × 1440 WebP.
- The Orrel dial in `public/assets/models/register.glb` was modelled with [the Blender signet script](blender/scripts/signet.py). Its editable scene is `blender/scenes/Vespers Register.blend`. The crest also appears in `src/ui/crest.js` and `public/crest.svg`.
- The five-lobed ivy texture and raised veins in `public/assets/textures/surfaces/ivy-{color,normal}.webp` come from `tools/assets/ivy.mjs`. The cover insignia and spine lettering on the three estate volumes are generated by `tools/assets/bindings.mjs`.
- The writing quill uses the raised shaft, barbs and split vane in `public/assets/textures/surfaces/quill-{color,normal}.webp`. Its generator is [quill.mjs](tools/assets/quill.mjs).
- The letter, oath, two states of the register and the keeper’s notes are original compositions in [records/](public/assets/textures/records/). [The copyist](tools/copyist.mjs) draws the crest, borders, inks, stains and scraped entry. [The baker](tools/records.mjs) sets the words using local fonts. The dialogue and physical letter share one [text source](src/core/house.js).
- The paper grain in `public/assets/textures/surfaces/paper-color.webp` is synthesised in `tools/assets/parchment.mjs`. The glass material is defined in `src/rendering/materials.js`.
- [House portraits](public/assets/textures/portrait/) include Alder, Isolde and both states of Vesper’s painting. Their original drawing scripts are in [tools/portrait/](tools/portrait/). The canvases, gold ornament, clothing, varnish, lettering and signs of age are generated locally.
- *The Orrel Cadence* is the original score in `src/audio/score.js`. The 38 original audio clips in `public/assets/audio/orrel.wav` are generated by `tools/audio/bake.py` and indexed by `src/audio/clips.js`. [Sound notes](documentation/audio.md) cover synthesis and interactive mixing.

## Fonts and runtime software

See `src/ui/style.css` for local Fontsource package imports. Vite bundles the Latin WOFF and WOFF2 subsets under `dist/assets/` with content hashes. The fonts use the [SIL Open Font License 1.1](https://openfontlicense.org/open-font-license-official-text/). Keep the accompanying copyright and licence notices with redistributed builds. The original package texts are copied into `public/assets/licences/` so that the production build includes them.

| Work | Creator or copyright holder | Local package and notices |
| --- | --- | --- |
| [Cinzel](https://github.com/NDISCOVER/Cinzel) | The Cinzel Project Authors | `@fontsource/cinzel` · [notice](public/assets/licences/cinzel.txt) |
| [Cormorant Garamond](https://github.com/CatharsisFonts/Cormorant) | The Cormorant Project Authors | `@fontsource/cormorant-garamond` · [notice](public/assets/licences/cormorant-garamond.txt) |
| [Italianno](https://github.com/googlefonts/italianno) | The Italianno Project Authors | `@fontsource/italianno` used offline for ink on vellum · [notice](public/assets/licences/italianno.txt) |
| [Source Sans 3](https://github.com/adobe-fonts/source-sans) | Adobe | `@fontsource/source-sans-3` · [package notice](public/assets/licences/source-sans-3.txt) and [Adobe notice](public/assets/licences/source-sans-3-adobe.txt) from [Google Fonts](https://github.com/google/fonts/blob/main/ofl/sourcesans3/OFL.txt) |
| [Three.js](https://github.com/mrdoob/three.js) | Three.js authors | `three` · [MIT licence and copyright notice](public/assets/licences/three.txt) |

## Architecture candidates reviewed and excluded

No Sketchfab files or previews are bundled in the game. The following assessments used the public model records and author previews on 14 December 2026. Each face count comes from the public model record.

- [Gothic Architectural Structures](https://sketchfab.com/3d-models/gothic-architectural-structures-affc5b590531447788aafc23a011154c) by Samuel F. Angrick-Johanns, Oneironauticus. The 7,890-face arch and column module is listed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). The official download endpoint required authentication. The game uses original arch profiles sized to Sable.
- [Modular Castle Kit](https://sketchfab.com/3d-models/free-modular-castle-kit-df51baa84f5349358ed61e2c0b21e673) by SimplePolygon. This 63,569-face set uses a spare, uniform silhouette. The [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) listing conflicts with a separate redistribution restriction in the author's description.
- [The old crypt](https://sketchfab.com/3d-models/the-old-crypt-e083b611280c46abbe2a9011ae6f2775) by Gnossiennes. The 41,760-face model is a small above-ground mausoleum. Its [CC BY-NC-ND 4.0](https://creativecommons.org/licenses/by-nc-nd/4.0/) terms make it unsuitable for distribution as an adapted underground scene.
