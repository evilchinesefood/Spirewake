# Twin Spire CTF

## Work from a browser

1. [Create a private GitHub Codespace on main](https://codespaces.new/evilchinesefood/Unreal-Quake-2026?ref=main). Sign in with an account that can access this repository. The container installs Node 22 and runs `npm ci`.
2. In the browser terminal, run `npm start`. Open **Ports**, then open **4178** in a new browser tab. Keep the port private. Use a desktop browser with a keyboard and mouse to play. Hardware WebGL 2 enables the High graphics mode.
3. Run `npm test` in a second terminal. Commit and push your changes before deleting the Codespace. Stop the Codespace between sessions to conserve compute time.

For a separate cloud workspace, check out this repository, use Node 22 or newer, run `npm ci`, then `npm test`. The game and its WebSocket server share port 4178.

## Play on a Mac

Double-click **Play.command** to play on this Mac. Keep its Terminal window open while playing. The game also starts with `npm start`; open [Twin Spire CTF on this Mac](http://127.0.0.1:4178/).

Click Play to create a private 4v4 match. To join the same room in another browser window, use the room link. Bots fill the empty slots. Carry the enemy flag to your stand while your flag is home. The round begins after a three-second countdown. Win with three captures or by leading when the three-minute clock runs out. A tied game goes to sudden death, with the next capture deciding the match. The next round starts ten seconds later.

[Arena overview](screenshots/arena.jpg) · [Air dash](screenshots/dash.jpg) · [Shock impact](screenshots/match.jpg) · [Triple salvo](screenshots/salvo.jpg)

## Skyrail routes and supplies

Every life starts with the Shock Rifle. Look for orange Rocket Launcher pads on the approaches and outside towers. Violet Sniper Rifles sit on the hanging side decks, center bridge and both base roofs. Green crosses restore up to 40 HP. A full player leaves health for a teammate. Every pickup returns 15 seconds after collection and availability is shared across the room.

Try running over the orange pad straight ahead at the left spawn. Aim at the gold ring above the side deck until the Q indicator lights up. Hold Q to clear the lip and land on the sniper pad, or let go early to fly past it. Run inward to reach the health deck, then use short bursts of E to cross the gap to the center bridge. The jetpack refills on the ground.

[Side deck grapple](screenshots/grapple.jpg) · [Central bridge](screenshots/skyrail.jpg) · [Live Fast mode](screenshots/fast.jpg)

## Playing the bridges

Follow the lit edges around the central gap. Shift dashes in the direction of your movement keys, or forward if you release them. The center bar shows recharge. You can dash once in the air before landing. Jump during a ground dash to carry speed, then strafe to bend your path in the air.

Right-click with the shock rifle to send out an orb, then fire a beam through it for an area blast. The rocket launcher's alternate shot spreads three smaller rockets across a lane and takes longer to recover. Blasts push pilots, including the shooter. An elimination restores 25 HP to a living attacker, up to 100 HP.

The game follows the system's reduced motion preference for camera roll, dash effects and recoil.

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
| Release mouse | Esc |

## Development

Use Node.js 22 or newer. On a fresh checkout run `npm ci`. Run `npm test` for match and multiplayer checks. Set `PORT` to use another port. The default server listens on loopback. Run `npm run lan` to listen on this Mac's network interfaces.

The client predicts movement between server updates using the same movement code as the server. The server decides hits, scores and flag ownership. For a private reverse proxy that rewrites the Host header, set `GAME_PREVIEW_ORIGIN` to its exact HTTPS origin without a trailing slash.

## Graphics and audio

The lobby graphics button toggles High and Fast. Both modes scale internal resolution independently of the HUD. Automatic selection starts on Fast for software WebGL or missing WebGL 2. With hardware acceleration it starts on High and can switch to Fast during play if reducing resolution fails to meet the 60 FPS target. Explicit `?quality=high` or `?quality=fast` keeps the selected renderer. For full-resolution captures, `?quality=native` disables adaptive scaling in High mode.

High uses Three.js with a static shadow map, environment reflections, particle trails, light shafts and a bloom pass. Fast rasterizes textured geometry with a depth buffer and uses pre-rendered suit and weapon images, baked light and shadows, and lighter particles and glow. The live FPS meter measures browser animation frames. Performance depends on the browser, hardware and workload.

To run a repeatable live benchmark, start the server, install Playwright with `npm install --no-save --package-lock=false playwright`, then run `node tools/benchmark.cjs`. Set `CHROMIUM` to your Chromium executable if it differs from `/usr/bin/chromium`. Use `WIDTH` for viewport width, `ORIGIN` for the match URL and `REPORT` for an optional JSON report. The tool drives real movement and fire inputs in an uncapped browser with seven bots. It reports complete one-second intervals and frame times after a warm-up.

The baked artwork ships with the game. See `tools/nebula.mjs` for the sky. Run `node tools/bake.cjs` with Playwright and the local server running to regenerate the Fast assets from the Three.js models.

### Foundry audio

Turn on sound in the lobby before joining. The announcer calls the countdown, first blood, flag changes, lead changes, clock warnings at 60, 30 and 10 seconds, sudden death and the result. Flag and score lines reflect your team. The server also awards personal calls.

- A lethal Shock Rifle beam or Sniper Rifle hit through the head earns a headshot call. Damage is unchanged.
- Chain eliminations within three seconds of each other for double through penta kill, then annihilation.
- Earn a spree every five eliminations in a single life. The calls progress from killing spree to rampage, dominating and unstoppable.

Each voice line plays to completion. The announcer prioritizes round transitions and time warnings, then medals and flag reports. Equal priorities keep their original order. Combat sounds dip about 5 dB during speech, with an additional 4 dB cut around 2.25 kHz.

The game ships with both mixed banks and a cue sheet. See [the complete audio credits](CREDITS.md) for all 35 effects, 31 voice lines, license terms, original recordings, hashes and rebuild instructions. Retain attribution when sharing the game. The assembled announcer bank is licensed under CC BY-SA 4.0.
