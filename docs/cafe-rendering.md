# ReviewFlow café rendering audit

The most conspicuous problems occurred at the dining table and during the scan. The camera moves close enough to see individual fingers, china rims, fabric and food. At that distance, a better lighting pass alone could never resolve the silhouettes.

| Finding | Change | Where to check |
| --- | --- | --- |
| Box-built seating, repeated rings of food and simple dish profiles read as placeholders. | Imported dining furniture, porcelain, pastries, plants and lamps. The menu now features coffee, cake and a croissant. | Entrance, table and bill |
| Flat finishes and uniform highlights hid the differences between wood, stone and plaster. | Added tiled base color, OpenGL normal and packed occlusion and roughness maps. Walnut and granite use 2K color maps and 1K detail maps. | Counter, floor and table edge |
| The exterior lacked environmental detail. Furniture and props appeared to float. | The night HDR panorama lights the room during a single probe capture. The filtered capture lights moving objects. A table spotlight, depth-based contact shading and a normal-distorted pavement reflection help ground them. | Street, chairs and cup bases |
| Hand-animated strides, limited expressions and separate finger shapes were conspicuous at close range. | Added rigged guests and waiter, walk clips, facial controls, arm targeting and a posed hand taken from the guest mesh. | Waiter approach, scan, voice input and departure |
| The table framing lost subjects on narrow screens. | The lens fits the dining pair by aspect ratio. Focus tracks the subject and then the phone. Linear color balancing and highlight compression preserve detail under warm lights. | Scroll in both directions through the table and scan on a phone |

## Performance and limits

The experience loads its own assets on demand. The GLBs use Meshopt compression. Repeated props share instance batches. Simplified meshes switch at different approach and retreat distances to prevent flicker near the threshold. The pixel budget tops out at 3840 × 2160 on desktop and 2560 × 1440 on coarse pointers.

The room probe is static. Moving actors cannot cast indirect light into it. Contact shading only sees visible depth. The characters use skinned meshes and expression controls, with no performance capture for dialogue. Check motion and frame time on representative phones and desktop GPUs before raising resolution or increasing texture sizes.

Asset sources and attribution are in [the café credits](../public/cafe/credits.txt). Run `npm test` to check Meshopt decoding, rig controls and LOD integrity. These checks do not measure frame time or visual quality.
