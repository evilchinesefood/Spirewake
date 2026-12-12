# Twin Spire CTF

## Work from a browser

1. [Create a private GitHub Codespace on main](https://codespaces.new/evilchinesefood/Unreal-Quake-2026?ref=main). Sign in with an account that can access this repository. The container installs Node 22 and runs `npm ci`.
2. In the browser terminal, run `npm start`. Open **Ports**, then open **4178** in a new browser tab. Keep the port private. Use a desktop browser with a keyboard and mouse or a standard controller. Hardware WebGL 2 enables the High graphics mode.
3. Run `npm test` in a second terminal. Commit and push your changes before deleting the Codespace. Stop the Codespace between sessions to conserve compute time.

For a separate cloud workspace, check out this repository, use Node 22 or newer, run `npm ci`, then `npm test`. The game and its WebSocket server share port 4178.

## Play on a Mac

Double-click **Play.command** to play on this Mac. Keep its Terminal window open while playing. The game also starts with `npm start`; open [Twin Spire CTF on this Mac](http://127.0.0.1:4178/).

Choose **Play now** for a private 4v4 match. Open **Match setup** to change your player name, enter a friend's room code, generate a new code or copy a room invite. A shared link opens with **Join match** selected. Bots fill the empty slots. Carry the enemy flag to your stand while your flag is home. The round begins after a three-second countdown. Win with three captures or by leading when the three-minute clock runs out. A tied game goes to sudden death, with the next capture deciding the match. The next round starts ten seconds later.

[Arena overview](screenshots/arena.jpg) · [Air dash](screenshots/dash.jpg) · [Shock impact](screenshots/match.jpg) · [Triple salvo](screenshots/salvo.jpg)

## Menus and HUD

Use the mouse or press ↑ and ↓ to move, ← and → to adjust a setting, Enter to select and Esc to go back. Tab and Shift+Tab cycle through controls. Selecting your profile also opens Match setup.

On a standard gamepad, use the D-pad or left stick, A to select and B to go back. Select a text field for the on-screen keyboard. X deletes a character and Menu accepts the text. On the main or setup screen, Menu launches the match. Gamepads require a browser with Gamepad API access, typically over HTTPS or localhost. A browser may require a click or keypress before it allows sound.

The pause menu leaves the online match live. Use it to resume, see scores, change settings, copy an invite, check controls or leave. On the results screen, Esc releases a captured mouse so you can leave before the next round. Staying captured lets the next round start automatically.

Settings apply immediately and save in local browser storage when available. Choose HUD size, crosshair color, movement effects, graphics mode, master volume, FPS and kill feed visibility, or mouse and stick sensitivity. Restore defaults uses your system motion preference. The HUD shows unlimited ammo (∞), dimmed slots for missing pickups, team flag states and at most three recent eliminations. Low health turns the numbers red.

## Skyrail routes and supplies

Every life starts with the Shock Rifle. Look for orange Rocket Launcher pads on the approaches and outside towers. Violet Sniper Rifles sit on the hanging side decks, center bridge and both base roofs. Green crosses restore up to 40 HP. A full player leaves health for a teammate. Every pickup returns 15 seconds after collection and availability is shared across the room.

Try running over the orange pad straight ahead at the left spawn. Aim at the gold ring above the side deck until the Q indicator lights up. Hold Q to clear the lip and land on the sniper pad, or let go early to fly past it. Run inward to reach the health deck, then use short bursts of E to cross the gap to the center bridge. The jetpack refills on the ground.

[Side deck grapple](screenshots/grapple.jpg) · [Central bridge](screenshots/skyrail.jpg) · [Live Fast mode](screenshots/fast.jpg)

Bots use the same grapple targets and cooldowns as players. Watch the upper decks for attackers collecting sniper rifles. Defenders can reach a dropped flag on a platform or roof. Bots pushed into the center gap can spend their air jump or remaining jet fuel to recover.

## Playing the bridges

Follow the lit edges around the central gap. Shift dashes in the direction of your movement keys, or forward if you release them. The center bar shows recharge. You can dash once in the air before landing. Jump during a ground dash to carry speed, then strafe to bend your path in the air.

Right-click with the shock rifle to send out an orb, then fire a beam through it for an area blast. The rocket launcher's alternate shot spreads three smaller rockets across a lane and takes longer to recover. Blasts push pilots, including the shooter. An elimination restores 25 HP to a living attacker, up to 100 HP.

Reduce motion limits camera roll, dash effects, recoil and menu transitions.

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

Bastion, Wraith and Jackal appear on both teams in Twin Spire. The room assigns each suit by player slot. All three use the same collision volume, reach, speed and damage rules. Both graphics modes animate the characters from the live match state. See the [character designs, motion set and asset list](CHARACTERS.md).

## Graphics and audio

Twin Spire has one playable level. The [graphics credits](ASSETS.md) list every model, scan, panel and render added in this pass, with source and license links.

Change Graphics during a match without disconnecting. Auto and High use hardware WebGL 2 when available. Both reduce internal resolution and can fall back to Fast to target 60 FPS. Browsers with missing or software WebGL start on Fast. Use `?quality=fast` to lock Fast. For stills and diagnostics, `?quality=native` bypasses the performance fallback and adaptive scaling in High. It can be extremely slow without hardware acceleration.

- **High** combines a static shadow map for the arena with a local map for moving characters. Stage lights, pickup glows, tracers and blasts reflect on metal. The final pass adds contact shading, distance haze and restrained bloom. Fast movement and distant fights use fewer particles and light sources when the frame rate falls.
- **Fast** projects articulated shadows onto the deck and uses the depth buffer to light surfaces and place scorch marks. The renderer reuses the opaque arena layer while the camera is stationary. Armor, lights and particles still update each frame. The weapon layers and HUD retain their own resolution as the arena scales.
- Both modes use short bright flashes, longer dim trails and fading burn marks. Double jumps, dashes, jetpacks, wall bounces, grapples, hits, eliminations and respawns have distinct cues. Starting a new round clears old effects.

To run a repeatable live benchmark, start the server, install Playwright with `npm install --no-save --package-lock=false playwright`, then run `node tools/benchmark.cjs`. Set `CHROMIUM` to your Chromium executable if it differs from `/usr/bin/chromium`. Use `WIDTH` for viewport width, `ORIGIN` for the match URL and `REPORT` for an optional JSON report. The tool drives real movement and fire inputs in an uncapped browser with seven bots. It reports complete one-second intervals and frame times after a warm-up.

For sustained crossfire, run `node tools/firefight.cjs` with the same options. This starts a local test room with seven scripted players and the regular client, simulation, damage rules and network cadence. The combatants start close together with all weapons. The report includes projectiles, visible opponents, firing events, browser frame times and buffer sizes. Use `SECONDS_TO_TEST=30` to sample thirty seconds. Check the lowest full second and slow frames as well as the average FPS.

The pre-rendered artwork ships with the game. To rebuild the updated images, start the server, install Playwright as above and run the following in another terminal.

```sh
node tools/panels.cjs
BAKE=kit node tools/bake.cjs
```

Use `ORIGIN=http://127.0.0.1:3000` if running on port 3000. Omitting `BAKE` also regenerates the earlier sky, tower and deck images. See `tools/nebula.mjs` for the sky source. To review the models and lighting in five repeatable WebGL views without the HUD, run `node tools/stills.cjs /tmp/twin-spire`. These are single frames, so use the separate benchmark for FPS.

### Foundry audio

Turn on sound in the lobby before joining. The announcer calls the countdown, first blood, flag changes, lead changes, clock warnings at 60, 30 and 10 seconds, sudden death and the result. Flag and score lines reflect your team. The server also awards personal calls.

- A lethal Shock Rifle beam or Sniper Rifle hit through the head earns a headshot call. Damage is unchanged.
- Chain eliminations within three seconds of each other for double through penta kill, then annihilation.
- Earn a spree every five eliminations in a single life. The calls progress from killing spree to rampage, dominating and unstoppable.

Each voice line plays to completion. The announcer prioritizes round transitions and time warnings, then medals and flag reports. Equal priorities keep their original order. Combat sounds dip about 5 dB during speech, with an additional 4 dB cut around 2.25 kHz.

The game ships with both mixed banks and a cue sheet. See [the complete audio credits](CREDITS.md) for all 35 effects, 31 voice lines, license terms, original recordings, hashes and rebuild instructions. Retain attribution when sharing the game. The assembled announcer bank is licensed under CC BY-SA 4.0.

### Interface assets and browser tests

With Playwright installed as above, run `node tools/menus.cjs` against the running game. Set `ORIGIN` and `CHROMIUM` as needed. The smoke test checks mouse and keyboard flows, simulated standard gamepad input, mixed controls, controller disconnects, blocked storage, countdown timing, audio feedback and a live room.

The interface uses locally subsetted [Barlow](https://github.com/jpt/barlow) and Barlow Condensed by the Barlow Project Authors under the [SIL Open Font License 1.1](public/fonts/OFL.txt). The menu portrait is original AI-generated artwork. The map preview comes from the game renderer. Interface ticks and transitions are synthesized in `public/audio.js`.
