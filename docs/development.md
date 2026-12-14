# Developing Spirewake

[Local setup](../README.md#run-locally) · [Player guide](playing.md)

## Local server

Follow the [setup instructions](../README.md#run-locally), then run `npm test` to check the simulation, rooms and client. The server listens on loopback by default. Set `PORT` to change the port or run `npm run lan` to accept connections on the local network.

The client predicts movement between server updates using the same movement code as the server. The server decides hits, scores and flag ownership. For a private reverse proxy that rewrites the Host header, set `GAME_PREVIEW_ORIGIN` to its exact HTTPS origin without a trailing slash.

## Hosted matches

The Node server keeps players together in memory. The Sites build runs the same Match simulation in a Cloudflare Worker. The oldest active connection coordinates the match across servers. A D1 binding named `DB` stores short-lived seat leases and the latest shared match state. A remaining player takes over when the host leaves. Empty rooms are removed on disconnect and expired sessions are cleared on subsequent joins.

If a room connection fails before the first server response, the game can start a local match against seven bots. The **Local bots** indicator shows when this happens. Invitations are disabled for local play. Leave the match and retry to reach an online room.

For a hosted build, run `npm ci`, then `SITE_PROJECT_ID=your_project_id npm run build` with Node 22.13 or later. The build writes the Worker entry in `dist/server/index.js`, the browser assets under `dist/client`, the hosting manifest under `dist/.openai` and ordered D1 migrations under `dist/drizzle`. Include the migration journal when packaging. The ordinary `npm start` and `npm run lan` commands need no cloud bindings.

## Source archives and replays

Run `git archive --format=zip --prefix=Spirewake/ -o ../Spirewake.zip HEAD` to package the game without the optional showcase recordings. The archive supports local play, tests and the hosted build.

A full Git clone also includes five replay viewers. Start the local server and open [Twin Spire](http://127.0.0.1:4178/replay/watch.html), [The Reactor](http://127.0.0.1:4178/reactor/watch.html), [Ironbound](http://127.0.0.1:4178/ironbound/watch.html), [Gunfire](http://127.0.0.1:4178/gunfire/watch.html) or [Afterburn](http://127.0.0.1:4178/afterburn/watch.html). Each viewer includes a downloadable MP4.

## Bot benchmark

Run `node tools/bot-benchmark.mjs easy`, `normal` or `hard` to compare the same scripted pilot against seven bots. The benchmark covers both arenas and all three modes over six seeds each. It simulates up to a minute of play per match, including respawn time. It measures gameplay and does not render frames.

## Graphics and audio

Twin Spire and The Reactor support both graphics paths. See the [graphics credits](../ASSETS.md) for models, scans, panels, renders and licensing.

Change Graphics during a match without disconnecting. Auto and High use hardware WebGL 2 when available. Both reduce internal resolution and can fall back to Fast to target 60 FPS. Browsers with missing or software WebGL start on Fast. Use `?quality=fast` to lock Fast. For stills and diagnostics, `?quality=native` bypasses the performance fallback and adaptive scaling in High. It can be extremely slow without hardware acceleration.

- **High** combines a static shadow map for the arena with a local map for moving characters. Stage lights, pickup glows, tracers and blasts reflect on metal. A surface shader adds view-dependent reflections from the furnace, gantries and platform engines. These switch off at low resolution. The final pass adds contact shading, distance haze, edge smoothing and bloom filtered at quarter resolution. Distant opponents switch to simpler carried equipment while their armor remains independently detailed. Sustained pressure reduces resolution and effects. The renderer tries a higher resolution again after stable play, including on 60 Hz displays.
- **Fast** projects articulated shadows onto the deck and uses the depth buffer to light surfaces and place scorch marks. The renderer reuses the opaque arena, haze and sky while the camera is stationary, including during sustained fire. The deck texture is filtered by distance so fine floor grilles shimmer less while moving. The enclosed Reactor skips the outdoor sky entirely. Armor, lights and particles still update each frame. The weapon layers and HUD retain their own resolution as the arena scales.
- The two modes share timing for recoil, hand movement and charge cycles. Look for the lifting Shock Rifle rails, the Sniper Rifle’s moving optic and the rotating Rocket Launcher housing. The effects follow the model through a turn or landing while the crosshair stays on target. Reduced motion keeps the firing cues and removes the recoil and movement offsets.
- Both modes use short bright flashes, longer dim trails and fading burn marks. Double jumps, dashes, jetpacks, wall bounces, grapples, hits, eliminations and respawns have distinct cues. Starting a new round clears old effects.

To run a repeatable live benchmark, start the server, install Playwright with `npm install --no-save --package-lock=false playwright`, then run `node tools/benchmark.cjs`. Set `CHROMIUM` to your Chromium executable if it differs from `/usr/bin/chromium`. Use `WIDTH` for viewport width, `ORIGIN` for the match URL and `REPORT` for an optional JSON report. The tool drives real movement and fire inputs in an uncapped browser with seven bots. It reports complete one-second intervals and frame times after a warm-up. The `active` section separately measures intervals with a live player in control, excluding countdowns, respawns and menus. Its windows are inclusive frame index pairs.

For sustained crossfire, run `node tools/firefight.cjs` with the same options. This starts a local test room with seven scripted players and the regular client, simulation, damage rules and network cadence. The combatants start close together with all weapons. The report includes projectiles, visible opponents, firing events, browser frame times and buffer sizes. Use `SECONDS_TO_TEST=30` to sample thirty seconds. Check the lowest full second and slow frames as well as the average FPS.

For a paired CPU comparison, run a reference checkout on port 4191 and the current checkout on 4178. Run `REPORT=/tmp/paired.json node tools/compare-render.cjs`. Override the local addresses with `REFERENCE` and `ORIGIN` as needed. The tool alternates the two Fast renderers on the same camera path and match snapshots, with 180 warm-up frames followed by 720 measured frames per map at 478 × 269. Draw timings exclude loading, simulation and browser compositing. Use the live tests above to measure FPS.

Run `node tools/aim-check.cjs` against the local server to check firing alignment. It measures the Fast artwork, flash canvas and HUD crosshair on the release frame of all five firing modes at four viewport sizes, with both motion settings. The unit tests also check the 3D model projection, recoil timing and other players’ poses.

The pre-rendered artwork ships with the game. To rebuild the updated images, start the server, install Playwright as above and run the following in another terminal.

```sh
node tools/panels.cjs
BAKE=sky node tools/bake.cjs
BAKE=kit node tools/bake.cjs
node tools/portraits.cjs
node tools/map-previews.cjs
```

Use `ORIGIN=http://127.0.0.1:3000` if running on port 3000. Use `BAKE=actions` to rebuild only the first-person layers and their camera data. Omitting `BAKE` also regenerates the tower and deck images. See `tools/nebula.mjs` for the sky source. To review the models and lighting in five repeatable WebGL views without the HUD, run `node tools/stills.cjs /tmp/twin-spire`. These are single frames, so use the separate benchmark for FPS.

### Interface assets and browser tests

With Playwright installed as above, run `node tools/menus.cjs` against the running game. Set `ORIGIN` and `CHROMIUM` as needed. The smoke test checks mouse and keyboard flows, simulated standard gamepad input, mixed controls, controller disconnects, blocked storage, countdown timing, audio feedback and a live room.

Run `node tools/arenas.cjs` to play all six map and mode combinations in one browser session. Set `SCREENSHOTS=/tmp/arenas` for captures and longer combat sequences. For a live benchmark, run `ORIGIN='https://unreal-quake-2026.knitcharm4.chatgpt.site/?map=reactor&mode=tdm' WIDTH=1280 REPORT=/tmp/tdm.json node tools/benchmark.cjs`. Replace `tdm` with `dm` or `ctf` to test other modes. The report distinguishes viewport size from the adaptive world buffer.

The interface uses locally subsetted [Barlow](https://github.com/jpt/barlow) and Barlow Condensed by the Barlow Project Authors under the [SIL Open Font License 1.1](../public/fonts/OFL.txt). The Twin Spire background is original AI-generated artwork. All suit portraits, badges and both map previews come from in-game models and scenes. Interface ticks and transitions are synthesized in `public/audio.js`.
