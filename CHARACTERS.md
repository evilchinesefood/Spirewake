# Ironbound characters for Unreal Quake 2026

Bastion, Wraith and Jackal are cosmetic variants. Each human chooses a suit in Match setup. A bot filling an empty seat uses its default suit. Both teams have all three looks in the default roster. In team modes the armor and badges show red or blue paint. In solo Deathmatch all other pilots use enemy paint. The selected look persists through respawns and rematches. Movement, weapon balance, damage volumes and match rules are unchanged.

## Character assets

All new model geometry, rigging and animation were created in this project. No commercial game models, animation clips or motion capture files were imported. The table lists triangle counts for the armor alone from the most distant to the closest level of detail.

| Status | Model | Distinguishing parts | Triangles |
|---|---|---|---|
| Created | Bastion | Broad, low center of gravity, amber brow, slit visor, grille mask, hazard stripes, oversized shoulder shells, heavy greaves and twin jets | 816 / 2,692 / 6,800 / 20,156 |
| Created | Wraith | Tall narrow frame, hood, split mint visor, bone-colored cheek guards, wrapped collar, trailing mantle and compact pack | 868 / 2,496 / 6,524 / 18,600 |
| Created | Jackal | Midweight frame, swept copper ears, twin red optics, angular muzzle, finned shoulders and swept pack blades | 916 / 2,800 / 6,940 / 19,608 |
| Created | Cinder and Cobalt paint for all three suits | Plate colors, contrasting edges, dark flexible joints, helmet lights and team beacons | Included above |
| Created | Carried Shock Rifle, Rocket Launcher and Sniper Rifle for Fast mode | Three compact meshes driven by the gun joint | Separate from armor |
| Existing original project models | Carried Shock Rifle, Rocket Launcher and Sniper Rifle for High mode | Existing meshes in `public/art/figures.js` attached to the new hands and weapon rig | Separate from armor |

`public/art/suits.js` builds and caches the geometry. In WebGL, `pilots.js` groups rigid plates into two skinned meshes per visible suit for painted surfaces and luminous details. The three highest detail levels switch with screen size. In Fast mode, `rig-raster.js` projects and shades the same articulated parts using four detail levels and the arena’s depth buffer. All rigs share the motion solver in `motion.js`.

## Animation assets

Each row is an original procedural animation applied to all three builds. The solver blends actions on a 17-joint rig. The mantle is visible only on Wraith. Stride phase follows distance traveled. Two-segment leg and arm solvers place boots and hands relative to the floor, weapon and hook. Turning uses the shortest angular distance across the wrap point.

| Status | Action | Visible motion |
|---|---|---|
| Created | Idle | Staggered stance, breathing, small head turns and grip movement |
| Created | Run and brake | Alternating knee drive, contact and heel lift, torso counter-rotation and settling on release |
| Created | Strafe and reversal | Lateral push, body bank and foot repositioning |
| Created | Jump | Asymmetric knee lift, trailing boot and transition into descent |
| Created | Double jump | Leg exchange, tuck and torso twist on the second impulse |
| Created | Landing | Downward speed controls compression and recovery |
| Created | Dash | Low center of gravity, tucked weapon, split legs and directional lean |
| Created | Wall bounce | Rebound bank, leg spread, kick and recovery |
| Created | Grapple | Free hand reaches along the tether, gun lowers and legs trail the pull |
| Created | Jetpack | Suspended legs, exhaust and release into descent |
| Created | Weapon change | Lower, exchange and raise the carried model |
| Created | Shock Rifle | Short, quick recoil for the beam and orb |
| Created | Rocket Launcher | Shoulder brace, heavier upward kick and stronger salvo recoil |
| Created | Sniper Rifle | Cheek tilt, higher grip and a straight backward kick |
| Created | Taking damage | Attacker-side flinch, head and torso deflection scaled by hit strength |
| Created | Death and respawn | Knees fold, hands release, body rolls back and settles, then clears before a fresh stance |

## Retained materials and production credits

- **Sourced, CC0 1.0.** Rob Tuytel’s [Metal Plate 02](https://polyhaven.com/a/metal_plate_02) supplies the WebGL armor’s 2K wear, normal and packed occlusion, roughness and metalness maps. The files are `metal_plate_02_diff_2k.jpg`, `metal_plate_02_nor_gl_2k.jpg` and `metal_plate_02_arm_2k.jpg`. [ASSETS.md](ASSETS.md) includes the individual download links and all existing arena textures. [License](https://creativecommons.org/publicdomain/zero/1.0/).
- **Existing game audio.** The demonstration uses a mix of game effects from `public/sounds.mp3`. [CREDITS.md](CREDITS.md) lists each recording and license. The explosion layers include processed recordings by [Michel Baradari, apollo-music.de](https://opengameart.org/content/2-high-quality-explosions), [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/).
- **Sourced, SIL Open Font License 1.1.** The comparison and clip use the existing Barlow and Barlow Condensed families by Jeremy Tribby. See [the included license](public/fonts/OFL.txt).

## Verification

Run `npm test` for the game suite. The ten checks in `tests/motion.test.js` cover all three models, both teams, the level-of-detail meshes, foot plants, yaw wrapping, jumps, dash, bounce, grapple, thrust, grip changes, recoil, damage, death and respawn. The README documents the separate live benchmark against seven bots.

The before images use revision `e104b77`. The old build had one design per team color, so all three comparisons use that same original suit in the corresponding slot. The camera and spawn positions match across each pair. The clip uses the Fast game renderer at a fixed 1280 × 720 for capture. Idle and the closing 4v4 replay play at normal speed. The controlled movement, weapon and hit drills play at half speed. The grapple uses synchronized camera panels so the suits stay visible at the shared anchor. The final sequence follows a scripted pilot against and alongside seven bots using recorded match states. Capture and encoding speeds are separate from live FPS.

To reproduce the stills with the server and Playwright set up as described in the README, run `node tools/character-stills.cjs /tmp/suits gl` and `node tools/character-stills.cjs /tmp/suits fast`. Use the same `ORIGIN` and `CHROMIUM` variables as the benchmark.

The final uncapped Chromium 156 playtest used Fast mode in a 1280 × 720 viewport, with a 507 × 285 adaptive 3D buffer at the end of the run. The live match averaged 105.9 FPS over 30.1 seconds. The slowest of 30 complete one-second intervals was 65 FPS. Median frame time was 8.5 ms and the 99th percentile was 25.0 ms. Of 3,191 frame intervals, 113 exceeded 16.7 ms. This host had software WebGL only, so the High screenshots show appearance and hardware WebGL performance remains unverified.
