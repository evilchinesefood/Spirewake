# Unreal Quake 2026 graphics credits

This inventory covers the graphics passes since `fc5e28b`. All new meshes were built in the project. The six externally sourced files are surface scans from Poly Haven. The game loads local copies and needs no external asset service.

## Armor and firing animations

| Status | Asset | Implementation |
|---|---|---|
| Created | Three revised armor sets, nine portraits and badges | Original armor geometry, material details and portraits from the [character inventory](CHARACTERS.md) |
| Created | Five firing actions and weapon transitions | `public/art/viewmodel.js` drives the first-person timing. `hand-rig.js` aligns the model and the flash in both renderers. `motion.js` stabilizes the grip as the pilot leans. `hand-light.js` draws the charge indicators and `figures.js` animates the High models. |
| Created | Deck lighting, panel seams and underside fixtures | `public/art/lane-light.js`, `course.js` and `reactor-fast.js` paint the deck and platform surfaces at load time using existing materials. |
| Created | Bloom, edge smoothing, lamp and haze effects | Original shaders in `public/art/post.js` and `arena.js`, plus software shading in `raster.js` |

No new third-party assets were added in this pass.

## The Reactor and match setup

| Status | Asset | Source and usage |
|---|---|---|
| Created | Reactor collision and play space | `shared/reactor.js` defines the original furnace, coolant trench, lofts, baffles, stacked routes, lifts and pickup locations |
| Created | Reactor High scenery and effects | `public/art/reactor-high.js` and `reactor-high-fx.js` build the assembly, molten surfaces, machinery, signage, lights and particles. They reuse the project materials and CC0 scans credited below |
| Created | Reactor Fast scenery and effects | `public/art/reactor-fast.js` builds and textures the room using original procedures and existing game textures |
| Created | Six team badges and three suit portraits | `public/art/baked/pilot{0,1,2}-{0,1}.webp` and `pilot{0,1,2}.webp` are original renders of the [Ironbound models](CHARACTERS.md) using `tools/portraits.cjs` |
| Created | Map cards and Reactor lobby backdrop | `public/art/baked/map-spire.webp` and `map-reactor.webp` are captures of the two project arenas in High mode using `tools/map-previews.cjs` |

This update adds no external assets. Existing font and sound credits are in the [README](README.md) and [audio inventory](CREDITS.md).

## Sourced material

Each filename links to the original download. Copies live in `public/art/surfaces/`. Each is covered by [Poly Haven's asset license](https://polyhaven.com/license), [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/), which allows modification and redistribution in games. The files were checked against the publisher's download hashes.

| Status | File | Source and creator | Use | License |
|---|---|---|---|---|
| Sourced | [`metal_plate_02_diff_2k.jpg`](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/metal_plate_02/metal_plate_02_diff_2k.jpg) | [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) by Rob Tuytel | 2K diffuse wear mask and panel grain | CC0 1.0 |
| Sourced | [`metal_plate_02_nor_gl_2k.jpg`](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/metal_plate_02/metal_plate_02_nor_gl_2k.jpg) | [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) by Rob Tuytel | 2K OpenGL tangent normals | CC0 1.0 |
| Sourced | [`metal_plate_02_arm_2k.jpg`](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/2k/metal_plate_02/metal_plate_02_arm_2k.jpg) | [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) by Rob Tuytel | 2K packed occlusion, roughness and metalness | CC0 1.0 |
| Sourced | [`blue_metal_plate_diff_1k.jpg`](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/blue_metal_plate/blue_metal_plate_diff_1k.jpg) | [Blue Metal Plate](https://polyhaven.com/a/blue_metal_plate) by Rob Tuytel | 1K diffuse for painted steel | CC0 1.0 |
| Sourced | [`rusty_metal_03_diff_1k.jpg`](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/rusty_metal_03/rusty_metal_03_diff_1k.jpg) | [Rusty Metal 03](https://polyhaven.com/a/rusty_metal_03) by Amal Kumar | 1K diffuse for corrosion | CC0 1.0 |
| Sourced | [`metal_grate_rusty_diff_1k.jpg`](https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/metal_grate_rusty/metal_grate_rusty_diff_1k.jpg) | [Metal Grate Rusty](https://polyhaven.com/a/metal_grate_rusty) by Rob Tuytel (processing), Dimitrios Savva (photography) | 1K diffuse for deck drainage | CC0 1.0 |

## Created models and artwork

All paths below are relative to `public/art/` unless otherwise indicated. “Created” includes new versions of original project models. Rendered images of those models incorporate the CC0 materials above. The project makes no separate CC0 claim for the original work.

| Status | Asset | Where to find it |
|---|---|---|
| Created | Moving player shadows, ambient shafts, vent sparks, dust, local weapon reflections, contact shading and fog | `post.js`, `furnace.js`, `atmosphere.js`, `illumination.js`, `hand-light.js` |
| Created | Per-shot electrical arcs, ion rings, sniper sparks, rocket vents, smoke and embers for the first-person and carried guns | `bore.js`, `fast-fx.js`, `high-particles.js`, `discharges.js` |
| Created | Procedural scorch marks, projectile wakes, movement and combat particles | `embers.js`, `skyrail.js`, `fast-fx.js`, `illumination.js` |
| Created | Shock Rifle with insulated coils, cable loops, cool illuminated rails and charge gauge | `figures.js`, `baked/gun2.webp` |
| Created | Rocket Launcher with ribbed housing, heat bands, inset vents and copper tubing | `figures.js`, `baked/gun3.webp`, `baked/drop3.webp` |
| Created | Sniper Rifle with scalloped optic, lens markings, gold collars and recessed hardware | `figures.js`, `baked/gun1.webp`, `baked/drop1.webp` |
| Created | First-person glove with armored knuckles, wrist guard and cuff | `figures.js`, included in the three 1188×756 weapon crops from a 1920×1080 camera |
| Created | Twelve poses each for the moving optic, charge rails and rotating housing | `baked/cycle1.webp`, `baked/cycle2.webp`, `baked/cycle3.webp`. The projection data in `baked/kit-layout.js` includes two centerline points per model plus the lens and charge lights. `tools/bake.cjs` exports these from the 3D models |
| Created | Twin Spire gantries and engine grilles, surface reflections and team lights | `gantry.js`, `plating.js`, `baked/gantry0.webp`, `baked/gantry1.webp`, `baked/dynamo.webp` |
| Created | Heat exchanger fans and stenciled Reactor freight cases | `baked/exchanger.webp`, `baked/cargo.webp`. These and the gantry panels use the scans above and the included [Barlow fonts](public/fonts/OFL.txt) under SIL OFL 1.1. See `tools/panels.cjs` |
| Created | Planet rings, storm bands and lit debris in the six 768×768 sky views | `space.js`, `baked/sky0.webp` through `baked/sky5.webp` via `tools/bake.cjs` |
| Created | Bastion, Wraith and Jackal models, Cinder and Cobalt finishes, carried equipment, rigs and procedural animation | `suits.js`, `pilots.js`, `motion.js`, `rig-raster.js`. See [the itemized credits](CHARACTERS.md). |
| Created | Reinforced medical case with green cross, edge guards and status lights | `figures.js`, `baked/supply.webp` |
| Created | Pickup plinths and segmented metal rings | `skyrail.js`, `course.js`, `baked/dais.webp` |
| Created | Fold shading for the two team flags, based on the existing Twin Spire emblems, and matching illuminated stands in Fast | `banner.js`, `figures.js`, `course.js`, `../fast.js` |
| Created | Formed castings, curved cable runs, machined hubs, equipment and structural materials | `foundry.js`, `mesh.js`, `plating.js` |
| Created | Vault cladding, light housings, conduit bundles, gantry trim, heat exchangers, cooling stacks, antennae, bracing and curb debris | `refinery.js`, `course.js`, `arena.js`, `skyrail.js` |
| Created | 2048² deck hatches, cracked paint, fasteners, warning stripes, drainage and tread | `baked/hatch.webp` |
| Created | 1024² Cinder 01 and Cobalt 02 stencils and service panels | `baked/cinder.webp`, `baked/cobalt.webp` |
| Created | 1024² chevron lift face and extractor grille, 1024×256 louvered rail | `baked/lift.webp`, `baked/turbine.webp`, `baked/rail.webp` |
| Created | Runtime 1536×4608 floor atlas, route markings, light pools, cast shadows, scattered paint and debris | `course.js` |
| Created | Rim, gate and fill lighting, reflective metal response, highlight roll-off, warm highlights and cooler shadows | `../world.js`, `post.js`, `foundry.js` |
| Created | Earlier Twin Spire preview render | `arena-preview.jpg` |

The panels were generated with `tools/panels.cjs` and the model renders with `tools/bake.cjs`. The existing [Barlow Condensed Black](https://github.com/jpt/barlow) font used on the signs is by the Barlow Project Authors, [SIL Open Font License 1.1](public/fonts/OFL.txt). Other retained artwork includes the project's nebula, sky, underlying deck and tower renders (`nebula.jpg`, `baked/sky0.webp` through `sky5.webp`, `baked/deck.webp`, `baked/spire0.webp` and `baked/spire1.webp`). The menu portrait and sound banks were unchanged. See [audio credits](CREDITS.md).

## Visual references

The official [Quake Champions](https://store.steampowered.com/app/611500/) screenshots were useful for comparing trim density and how bright item silhouettes read against dark architecture. The [DOOM Eternal](https://store.steampowered.com/app/782330/) screenshots informed the balance between warm practical lights, cool shadow detail and worn metal. Twin Spire keeps brighter team cues and simpler distant silhouettes to preserve orientation during fast movement. No reference images, models, sounds or textures from either game are distributed or used in the renderer.
