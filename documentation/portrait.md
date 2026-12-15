# The long gallery

Three fictional members of House Orrel hang in Rookglass. Isolde wears a veil of seed pearls. Alder wears the keeper’s sash. Above the lantern at the far end of the hall, an anonymous woman holds her gloved hand over her heart. The cut in her signet matches the gap in the crest above her.

Restoring the ninth name reveals Vesper’s face, the gilded lettering and the missing division of both seals. The glove, window, jewels and worn edges stay in place. Both versions load with the castle and share its lighting, so the story can switch the painting or reset it without a download.

## Artwork

All three sitters, the costume designs, brushwork and surface textures are original to *The Ninth Bell*. No external portrait, likeness or generation service was used. The painted lettering uses Georgia when available, with a system serif fallback during baking. The game ships the resulting pixels.

| Local artwork in `public/assets/textures/portrait/` | Dimensions | Subject |
| --- | --- | --- |
| `alder.webp` | 500 × 650 | East alcove |
| `isolde.webp` | 500 × 650 | West alcove |
| `unsigned.webp` | 960 × 1248 | Damaged canvas |
| `vesper.webp` | 960 × 1248 | Restored canvas |

[The studio](../tools/portrait/studio.js) assembles a 1200 × 1560 canvas from editable layers in the same directory. The face uses translucent glazes with tapered marks for the eyelids, lips and contours. Separate layers handle the hair, filigree, lace, leather and signet. The finish samples along local colour boundaries to follow the brushwork, adds linen grain, then lays fine cracks and chips across the varnish. This processing runs offline.

## Reproduce and inspect

With the project dependencies and Google Chrome installed, run these commands from the project root.

```sh
node tools/portrait/bake.mjs
node tools/portrait/check.mjs
```

The first command writes PNG studies to `.cache/portrait/`. Add `vesper` or another canvas name to select a single study. Use `--raw` to inspect the layers before the aged finish. Run `node tools/portrait/bake.mjs --write` to replace the four local WebPs after editing. Chrome’s rasteriser and installed fonts can affect the rebaked details.

The second command starts a private development preview on `127.0.0.1:5192`, opens an isolated browser profile and closes both when finished. It stages a visit to the portrait at the normal first-person interaction point. It checks all four texture requests, image sizes, captions, interaction and the damaged → restored → damaged transition, including the matching emissive map. It measures the change in brightness on the decoded canvas at the face, nameplate, signet and corner crest. A patch of unchanged velvet serves as the control. The captures in `.cache/portrait/` include the normal walking and reading cameras, followed by fixed cameras for the face, ring, alcoves and full hall. This focused art review sets the story stage directly. The full journey test covers the route and ritual.

The [Blender export](rookglass.md#editing-in-blender) copies the four WebPs into the castle’s map cache without recompression. Regenerate the maps and editable castle when the source paintings change.
