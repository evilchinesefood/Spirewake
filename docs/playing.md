# Spirewake player guide

[Back to the README](../README.md)

Choose **Play now** to start with the current setup. The first visit defaults to Twin Spire and Capture the Flag. **Match setup** lets you choose your name, suit, arena, mode and bot difficulty. Your browser remembers the selections. The first player to enter a room sets its arena and rules. Friends can use **Copy invite** or enter your room code. Each friend keeps their own suit. Use **New code** to start another lobby with different rules while friends are still playing.

## Bot difficulty

Choose **Match setup → Bot difficulty** before starting a room. The lobby and pause menu show the active level. Guests use the host’s choice, even when an older invite lists a different level.

| Level | What to expect | Shield against bots |
|---|---|---|
| Easy (default) | More time to react, less precise tracking, fewer jumps and dashes. Two defenders per team slow the opening flag rush. | 2.5 seconds |
| Normal | Faster tracking and more frequent attacks, with some breathing room between shots. | 1.3 seconds |
| Hard | The original reaction time, accuracy and aggression. | None |

The shield ends when you fire or take the enemy flag. Opposing players and arena hazards can still hurt you during protection.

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

[Play The Reactor in Team Deathmatch](https://unreal-quake-2026.knitcharm4.chatgpt.site/?map=reactor&mode=tdm) · [Play solo Deathmatch](https://unreal-quake-2026.knitcharm4.chatgpt.site/?map=reactor&mode=dm) · [Play Capture the Flag](https://unreal-quake-2026.knitcharm4.chatgpt.site/?map=reactor&mode=ctf)

[Arena overview](../screenshots/arena.jpg) · [Air dash](../screenshots/dash.jpg) · [Shock impact](../screenshots/match.jpg) · [Triple salvo](../screenshots/salvo.jpg)

## Menus and HUD

Use the mouse or press ↑ and ↓ to move, ← and → to adjust a setting, Enter to select and Esc to go back. Tab and Shift+Tab cycle through controls. Selecting your profile also opens Match setup.

On a standard gamepad, use the D-pad or left stick, A to select and B to go back. Select a text field for the on-screen keyboard. X deletes a character and Menu accepts the text. On the main or setup screen, Menu launches the match. Gamepads require a browser with Gamepad API access, typically over HTTPS or localhost. A browser may require a click or keypress before it allows sound.

The pause menu leaves the online match live. Use it to resume, see scores, change settings, copy an invite, check controls or leave. On the results screen, Esc releases a captured mouse so you can leave before the next round. Staying captured lets the next round start automatically.

Settings apply immediately and save in local browser storage when available. Choose HUD size, crosshair color, movement effects, graphics mode, master volume, FPS and kill feed visibility, or mouse and stick sensitivity. Restore defaults uses your system motion preference. The HUD shows unlimited ammo (∞), dimmed slots for missing pickups, mode-specific scores and at most three recent eliminations. Low health turns the numbers red.

## Twin Spire routes and supplies

Every life starts with the Shock Rifle. Look for orange Rocket Launcher pads on the approaches and outside towers. Violet Sniper Rifles sit on the hanging side decks, center bridge and both base roofs. Green crosses restore up to 40 HP. A full player leaves health for a teammate. Every pickup returns 15 seconds after collection and availability is shared across the room.

Try running over the orange pad straight ahead at the left spawn. Aim at the gold ring above the side deck until the Q indicator lights up. Hold Q to clear the lip and land on the sniper pad, or let go early to fly past it. Run inward to reach the health deck, then use short bursts of E to cross the gap to the center bridge. The jetpack refills on the ground.

[Side deck grapple](../screenshots/grapple.jpg) · [Central bridge](../screenshots/skyrail.jpg) · [Live Fast mode](../screenshots/fast.jpg)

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

## Characters

Choose Bastion, Wraith or Jackal from **Match setup** on either arena. The pilot badge, pause menu, scoreboard and the model other players see reflect your selection. Bots have default suits by seat. All three use the same collision volume, reach, speed and damage rules. Both graphics modes animate the characters from the live match state. See the [character designs, motion set and asset list](../CHARACTERS.md).

## Foundry audio

Choose **Settings → Sound & input → Announcer** in the lobby or during a match. Your browser remembers this setting independently of master volume.

- **Key calls** is the default. It keeps the start, captures, ten-second warning, sudden death and result. The final capture gets just the result. Routine lines such as first blood, medals and taking the lead have a seven-second gap. A flag theft triggers an immediate HUD alert and sound, with a voice warning only if your flag stays stolen. Brief scrambles, drops and returns stay on the HUD.
- **Full** also speaks the countdown, all flag and lead changes, and the 60- and 30-second warnings. Calls reflect your team or individual score.
- **Off** silences the announcer while leaving combat, movement, pickups and other effects at your chosen volume.

Personal awards follow the same rules at every setting.

- A lethal Shock Rifle beam or Sniper Rifle hit through the head earns a headshot call. Damage is unchanged.
- Chain eliminations within three seconds of each other for double through penta kill, then annihilation.
- Earn a spree every five eliminations in a single life. The calls progress from killing spree to rampage, dominating and unstoppable.

Voice lines never overlap. In **Key calls**, the announcer picks one highlight from simultaneous events and keeps at most one waiting line. **Full** prioritizes round transitions and time warnings, then medals and flag reports. The final score clears any outdated reports. Combat sounds dip about 5 dB during speech, with an additional 4 dB cut around 2.25 kHz.

The game ships with both mixed banks and a cue sheet. See [the complete audio credits](../CREDITS.md) for all 35 effects, 31 voice lines, license terms, original recordings, hashes and rebuild instructions. Retain attribution when sharing the game. The assembled announcer bank is licensed under CC BY-SA 4.0.
