# ReviewFlow café walkthrough

**Discover the experience** loads `public/cafe/story-web.glb` on demand. The original Blender export is tracked with Git LFS at `public/cafe/ReviewFlow-Busy-Cafe-Story.glb`. The Vite production build excludes the master. A checkout with only the LFS pointer can still serve the complete optimized asset. An optional `VITE_CAFE_STORY_URL` overrides the bundled URL and needs to allow cross-origin requests if hosted elsewhere.

## Hostinger deployment

Use the Node.js app build with Node 22.12+, `npm ci`, `npm run build` and `npm start`. Preserve the app's existing environment variables. Leave `VITE_CAFE_STORY_URL` unset for bundled delivery. Deploy the server and complete build together. Clear cached HTML after changing versions.

The production build emits the web model as 13 hashed binary files of at most 2 MiB in `dist/assets`. The renderer assembles these on demand. If a part is unavailable or truncated, it tries the original web copy at `/cafe/story-web.glb`. Static file misses under `/assets/` and `/cafe/` must return 404. Keep those paths out of any external SPA rewrite. A healthy deployment serves the binary parts with status 200 and the lengths listed in the build. Verify `/api/health`, then open the experience with the network panel visible.

If WebGL 2 is unavailable or both 3D scenes fail, a lightweight walkthrough uses frames captured from the Blender scene. Retry 3D restarts the experience. After eight seconds on a slow connection visitors can also select Continue without 3D.

## Export and playback

The master is 200,327,032 bytes. The web copy is 26,212,304 bytes. It retains the 17 skins, 52 materials and 39 embedded images. Meshopt compresses geometry and animation. Static meshes are grouped in five-metre sections. WebP reduces texture cost, with 2K character diffuse maps and the original phone artwork.

[Animation inventory](cafe-animations.csv) lists all 71 clips with names, times and channel counts. The Three.js clip duration runs from zero to the last key. Several tracks start later on the shared Blender clock. They play concurrently. Scroll positions 3, 8.5 and 11.8 correspond to the entrance opening, bill placement and phone reveal. The interactive review is at 14. The journey ends at 27.

The GLB contains no cameras or punctual lights. The lens in `storyCamera.ts` follows the table and then the animated phone. WebGL supplies environment lighting, a key light and table lighting. A second overlapping server rig is hidden. Glass uses alpha transparency to avoid artifacts through stacked panes. Foliage, clay and the indigo shirt have tints where the export provided white base factors. Narrow viewports omit shadow maps. The voice sample uses a second view of the guest, without generated lip sync.

## Rebuild after a Blender export

Run from the repository root with Node 22.12+ and Git LFS installed. The optional packing dependencies are isolated from the website.

```sh
git lfs pull --include="public/cafe/ReviewFlow-Busy-Cafe-Story.glb"
npm install --prefix tools/cafe
npm run pack --prefix tools/cafe
npm test
npm run build
```

When the timeline changes, update the inventory and shot timings together. Inspect both orientations, reverse scroll, the two review paths, replay and close. Check the network panel for the web GLB and confirm that no fallback assets were needed.

## Fallback café rendering audit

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
