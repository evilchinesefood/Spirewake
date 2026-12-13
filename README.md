# Unreal Quake 2026

[Play the public game](https://unreal-quake-2026.knitcharm4.chatgpt.site) · [Team Deathmatch on The Reactor](https://unreal-quake-2026.knitcharm4.chatgpt.site/?map=reactor&mode=tdm)

## Hosted matches

The Node server keeps players together in memory. The Sites build runs the same Match simulation in a Cloudflare Worker. The oldest active connection coordinates the match across servers. A D1 binding named `DB` stores short-lived seat leases and the latest shared match state. A remaining player takes over when the host leaves. Empty rooms are removed on disconnect and expired sessions are cleared on subsequent joins.

If a room connection fails before the first server response, the game can start a local match against seven bots. The **Local bots** indicator shows when this happens. Invitations are disabled for local play. Leave the match and retry to reach an online room.

For a hosted build, run `npm ci`, then `SITE_PROJECT_ID=your_project_id npm run build` with Node 22.13 or later. The build writes the Worker entry in `dist/server/index.js`, the browser assets under `dist/client`, the hosting manifest under `dist/.openai` and ordered D1 migrations under `dist/drizzle`. Include the migration journal when packaging. The ordinary `npm start` and `npm run lan` commands need no cloud bindings.

## Work from a browser

1. [Create a private GitHub Codespace on main](https://codespaces.new/evilchinesefood/Unreal-Quake-2026?ref=main). Sign in with an account that can access this repository. The container installs Node 22 and runs `npm ci`.
2. In the browser terminal, run `npm start`. Open **Ports**, then open **4178** in a new browser tab. Keep the port private. Use a desktop browser with a keyboard and mouse or a standard controller. Hardware WebGL 2 enables the High graphics mode.
3. Run `npm test` in a second terminal. Commit and push your changes before deleting the Codespace. Stop the Codespace between sessions to conserve compute time.

For a separate cloud workspace, check out this repository, use Node 22 or newer, run `npm ci`, then `npm test`. The game and its WebSocket server share port 4178.

## Play on a Mac

Double-click **Play.command** to play on this Mac. Keep its Terminal window open while playing. You can also run `npm start` and open [Unreal Quake 2026 on this Mac](http://127.0.0.1:4178/).

Choose **Play now** to start with the current setup. The first visit defaults to Twin Spire and Capture the Flag. **Match setup** lets you choose your name, suit, arena, mode and bot difficulty. Your browser remembers the selections. The first player to enter a room sets its arena and rules. Friends can use **Copy invite** or enter your room code. Each friend keeps their own suit. Use **New code** to start another lobby with different rules while friends are still playing.

## Bot difficulty

Choose **Match setup → Bot difficulty** before starting a room. The lobby and pause menu show the active level. Guests use the host’s choice, even when an older invite lists a different level.

| Level | What to expect | Shield against bots |
|---|---|---|
| Easy (default) | More time to react, less precise tracking, fewer jumps and dashes. Two defenders per team slow the opening flag rush. | 2.5 seconds |
| Normal | Faster tracking and more frequent attacks, with some breathing room between shots. | 1.3 seconds |
| Hard | The original reaction time, accuracy and aggression. | None |

The shield starts when the countdown ends and renews after each respawn. Firing or taking the enemy flag ends it immediately. Human opponents and arena hazards can still hurt you. On Easy and Normal, bots prefer to split their fire across visible opponents and switch away from rockets at close range. Player health, movement and damage stay the same.

Run `node tools/bot-benchmark.mjs easy`, `normal` or `hard` to compare the same scripted pilot against seven bots. The benchmark covers both arenas and all three modes over six seeds each. It simulates up to a minute of play per match, including respawn time. It measures gameplay and does not render frames.

## Arena rules

Both maps support every mode. Bots fill the eight seats, then give way as people join. Matches start after a three-second countdown. Eliminated players and bots respawn after five seconds. The highest score wins when time runs out. Tied leaders play sudden death until one player or team pulls ahead. A fresh round begins ten seconds after the results appear.

| Mode | Format | Target | Clock | HUD and standings |
|---|---|---|---|---|
| Capture the Flag | 4v4 | 3 captures | 3 minutes | Each flag's state, captures, kills and deaths |
| Deathmatch | 8 solo pilots | 20 frags | 5 minutes | Your rank and kills, best rival's kills, one shared ranking |
| Team Deathmatch | 4v4 | 40 team frags | 6 minutes | Both teams' scores, kills, deaths and K/D per pilot |

Carry the enemy flag to your stand while your own flag is home. Recover a dropped friendly flag by touching it. A lost flag returns automatically after 15 seconds or immediately if it falls into the void or molten coolant.

In Deathmatch every other pilot is an opponent. Tied players share a rank. In team play allies share your armor color and are protected from friendly fire. Frags count for enemy eliminations. Falling or eliminating yourself costs a life. Players joining mid-round get fresh personal scores. Team totals and the completed round's results are preserved. Hold **Tab** or **View** to check standings.

### The Reactor

The new foundry is 46 m wide and 62 m long. A solid furnace splits the center. The glowing coolant channel is lethal if you fall too deep. Bounce off the furnace wall or fire the jetpack while you can still recover. The gold rings mark twelve grapple targets.

- **Ground floor**. The left and right routes pass the two central Rocket Launchers. The furnace blocks fire across the center. Use cover on the approaches, or duck into either outer tunnel for health.
- **Galleries**. Two lifts move you from the tunnels to decks 5.4 m above the floor. Four more health pads sit on these decks. Double-jump from a gallery or grapple to an overhead ring to reach the next tier.
- **Crossbridges**. The two 7.4 m bridges each hold a Sniper Rifle. From the left starting lane, look up and inward to the gold ring over the bridge. Hold Q, let the grapple pull you across, land on the pad and press 1. A bridge exposes both flanks.
- **Corner lofts**. Two more Rocket Launchers and two health pads are split diagonally across four 4.7 m platforms. Use the high route to intercept a carrier, then drop behind cover.

[Play The Reactor in Team Deathmatch](http://127.0.0.1:4178/?map=reactor&mode=tdm) · [Play solo Deathmatch](http://127.0.0.1:4178/?map=reactor&mode=dm) · [Play Capture the Flag](http://127.0.0.1:4178/?map=reactor&mode=ctf)

[Arena overview](screenshots/arena.jpg) · [Air dash](screenshots/dash.jpg) · [Shock impact](screenshots/match.jpg) · [Triple salvo](screenshots/salvo.jpg)

## Menus and HUD

Use the mouse or press ↑ and ↓ to move, ← and → to adjust a setting, Enter to select and Esc to go back. Tab and Shift+Tab cycle through controls. Selecting your profile also opens Match setup.

On a standard gamepad, use the D-pad or left stick, A to select and B to go back. Select a text field for the on-screen keyboard. X deletes a character and Menu accepts the text. On the main or setup screen, Menu launches the match. Gamepads require a browser with Gamepad API access, typically over HTTPS or localhost. A browser may require a click or keypress before it allows sound.

The pause menu leaves the online match live. Use it to resume, see scores, change settings, copy an invite, check controls or leave. On the results screen, Esc releases a captured mouse so you can leave before the next round. Staying captured lets the next round start automatically.

Settings apply immediately and save in local browser storage when available. Choose HUD size, crosshair color, movement effects, graphics mode, master volume, FPS and kill feed visibility, or mouse and stick sensitivity. Restore defaults uses your system motion preference. The HUD shows unlimited ammo (∞), dimmed slots for missing pickups, mode-specific scores and at most three recent eliminations. Low health turns the numbers red.

## Twin Spire routes and supplies

Every life starts with the Shock Rifle. Look for orange Rocket Launcher pads on the approaches and outside towers. Violet Sniper Rifles sit on the hanging side decks, center bridge and both base roofs. Green crosses restore up to 40 HP. A full player leaves health for a teammate. Every pickup returns 15 seconds after collection and availability is shared across the room.

Try running over the orange pad straight ahead at the left spawn. Aim at the gold ring above the side deck until the Q indicator lights up. Hold Q to clear the lip and land on the sniper pad, or let go early to fly past it. Run inward to reach the health deck, then use short bursts of E to cross the gap to the center bridge. The jetpack refills on the ground.

[Side deck grapple](screenshots/grapple.jpg) · [Central bridge](screenshots/skyrail.jpg) · [Live Fast mode](screenshots/fast.jpg)

Bots use the same grapple targets and cooldowns as players. Watch the upper decks for attackers collecting sniper rifles. Defenders can reach a dropped flag on a platform or roof. Bots pushed into the center gap can spend their air jump or remaining jet fuel to recover.

## Playing the bridges

Follow the lit edges around the central gap. Shift dashes in the direction of your movement keys, or forward if you release them. The center bar shows recharge. You can dash once in the air before landing. Jump during a ground dash to carry speed, then strafe to bend your path in the air.

Right-click with the shock rifle to send out an orb, then fire a beam through it for an area blast. The rocket launcher's alternate shot spreads three smaller rockets across a lane and takes longer to recover. Blasts push pilots, including the shooter. An elimination restores 25 HP to a living attacker, up to 100 HP.

The barrel and flash line up with the crosshair on the release frame. The model kicks back first and begins to lift and roll 35 ms later. The Shock Rifle beam snaps back quickly and the orb rolls to the side. The Rocket Launcher braces for a heavier salvo, and the Sniper Rifle slides back before settling. Charge lights show recovery. Firing during a weapon change interrupts the draw animation as soon as the server confirms the shot.

**Reduce motion** limits camera roll, dash effects, recoil and menu transitions. Firing still produces a subdued flash.

## Play with another desktop on the same network

1. Double-click **Host LAN.command**. It opens a separate server on port 4179. Allow local network access if macOS asks.
2. Enter the match and copy the room link for the other desktop. Both computers must be able to reach the Mac on that port.
3. Keep the host's Terminal window open for the duration of the match.

## Controls

| Action | Keyboard or mouse |
| --- | --- |
| Move and look | WASD and mouse |
| Double jump | Press Space twice |
| Ground or air dash | Shift or double-tap a movement key |
| Wall bounce | Press Space while airborne near a wall |
| Jetpack | Hold E |
| Grapple | Aim at a gold ring and hold Q |
| Select an acquired weapon (Sniper, Shock, Rocket) | 1, 2, or 3, or scroll |
| Fire | Left mouse |
| Sniper zoom, shock orb, or triple salvo | Right mouse |
| Detonate a shock orb | Hit it with a shock beam |
| Scoreboard | Hold Tab |
| Match menu | Esc or mouse Back button |

| Controller action | Standard gamepad |
| --- | --- |
| Move and aim | Left and right sticks |
| Jump, double jump or wall bounce | A |
| Dash | B |
| Jetpack and grapple | Hold LB and RB respectively |
| Fire and alternate fire | RT and LT |
| Cycle acquired weapons | Y |
| Scoreboard | Hold View |
| Match menu | Menu |

## Development

Use Node.js 22 or newer. On a fresh checkout run `npm ci`. Run `npm test` for match and multiplayer checks. Set `PORT` to use another port. The default server listens on loopback. Run `npm run lan` to listen on this Mac's network interfaces.

The client predicts movement between server updates using the same movement code as the server. The server decides hits, scores and flag ownership. For a private reverse proxy that rewrites the Host header, set `GAME_PREVIEW_ORIGIN` to its exact HTTPS origin without a trailing slash.

## Characters

Choose Bastion, Wraith or Jackal from **Match setup** on either arena. The pilot badge, pause menu, scoreboard and the model other players see reflect your selection. Bots have default suits by seat. All three use the same collision volume, reach, speed and damage rules. Both graphics modes animate the characters from the live match state. See the [character designs, motion set and asset list](CHARACTERS.md).

## Graphics and audio

Twin Spire and The Reactor support both graphics paths. See the [graphics credits](ASSETS.md) for models, scans, panels, renders and licensing.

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

### Foundry audio

Choose **Settings → Sound & input → Announcer** in the lobby or during a match. Your browser remembers this setting independently of master volume.

- **Key calls** is the default. It keeps the start, captures, ten-second warning, sudden death and result. The final capture gets just the result. Routine lines such as first blood, medals and taking the lead have a seven-second gap. A flag theft triggers an immediate HUD alert and sound, with a voice warning only if your flag stays stolen. Brief scrambles, drops and returns stay on the HUD.
- **Full** also speaks the countdown, all flag and lead changes, and the 60- and 30-second warnings. Calls reflect your team or individual score.
- **Off** silences the announcer while leaving combat, movement, pickups and other effects at your chosen volume.

Personal awards follow the same rules at every setting.

- A lethal Shock Rifle beam or Sniper Rifle hit through the head earns a headshot call. Damage is unchanged.
- Chain eliminations within three seconds of each other for double through penta kill, then annihilation.
- Earn a spree every five eliminations in a single life. The calls progress from killing spree to rampage, dominating and unstoppable.

Voice lines never overlap. In **Key calls**, the announcer picks one highlight from simultaneous events and keeps at most one waiting line. **Full** prioritizes round transitions and time warnings, then medals and flag reports. The final score clears any outdated reports. Combat sounds dip about 5 dB during speech, with an additional 4 dB cut around 2.25 kHz.

The game ships with both mixed banks and a cue sheet. See [the complete audio credits](CREDITS.md) for all 35 effects, 31 voice lines, license terms, original recordings, hashes and rebuild instructions. Retain attribution when sharing the game. The assembled announcer bank is licensed under CC BY-SA 4.0.

### Interface assets and browser tests

With Playwright installed as above, run `node tools/menus.cjs` against the running game. Set `ORIGIN` and `CHROMIUM` as needed. The smoke test checks mouse and keyboard flows, simulated standard gamepad input, mixed controls, controller disconnects, blocked storage, countdown timing, audio feedback and a live room.

Run `node tools/arenas.cjs` to play all six map and mode combinations in one browser session. Set `SCREENSHOTS=/tmp/arenas` for captures and longer combat sequences. For a live benchmark, run `ORIGIN='http://127.0.0.1:4178/?map=reactor&mode=tdm' WIDTH=1280 REPORT=/tmp/tdm.json node tools/benchmark.cjs`. Replace `tdm` with `dm` or `ctf` to test other modes. The report distinguishes viewport size from the adaptive world buffer.

The interface uses locally subsetted [Barlow](https://github.com/jpt/barlow) and Barlow Condensed by the Barlow Project Authors under the [SIL Open Font License 1.1](public/fonts/OFL.txt). The Twin Spire background is original AI-generated artwork. All suit portraits, badges and both map previews come from in-game models and scenes. Interface ticks and transitions are synthesized in `public/audio.js`.
