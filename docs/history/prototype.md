# Spirewake • Twin Spire prototype

> Historical design notes for the first arena. See the [current guide](../../README.md) for the shipped game.

## First playable match

Open a private room in a desktop browser, click Play, and spawn with three teammates facing four opponents. From the red tower, you can see the blue tower across the asteroid. A teammate starts up the ridge. You can cover them with the Sniper Rifle or take the other side, dodge past a rocket, and bring the blue flag home. Friends join the same room by link and take bot slots. After the match, both teams see the score and play again.

## Arena and controls

Build one original low-poly arena inspired by Facing Worlds in UT2004. Give each mirrored tower a ground-floor flag room, a clear entrance facing midfield, and a teleporter to an upper sniper perch. Two exposed paths curve around a raised midpoint and reconnect near the enemy base. Falling from the asteroid costs a life. Use faceted rock, a space backdrop, and distinct team colors and flag emblems so a player can recognize home at a glance. Create original geometry, characters, weapon shapes, and effects. [UT2004 map reference and screenshot](https://liandri.beyondunreal.com/CTF-FaceClassic)

| Action | Desktop control |
| --- | --- |
| Move and aim | WASD and mouse |
| Jump or double jump | Space, then Space again in the air |
| Dodge | Double-tap a movement key while grounded |
| Switch weapons | 1–3 or mouse wheel |
| Fire | Left mouse button |
| Alternate fire or sniper zoom | Right mouse button |
| See scores or release mouse | Hold Tab for scores, Esc to release mouse |

Equip all three weapons at spawn so a first-time player can try each on their first run. The Sniper Rifle fires a precise instant shot and offers a zoomed view. The Shock Rifle fires a beam or a slow orb. Hitting an orb with a shock beam detonates it. The Rocket Launcher fires visible projectiles with splash damage. A single primary-fire mode is sufficient for rockets in the demo. Tune weapon damage, fire rate, movement speed, and bot aim during playtesting.

## Capture the flag

- Take the opposing flag by touching it. Carry it to your own flag stand while your flag is home to score one capture.
- A defeated carrier drops the flag. A teammate can pick it up, a defender can touch it to return it, and an unattended flag returns home after 15 seconds. A flag lost over the edge returns immediately.
- Respawn at your base after five seconds. A player entering mid-round takes a bot slot and spawns at base. If the departing bot or human held a flag, apply the normal drop rule.
- The first team to three captures wins. Show both teams' captures and each player's captures, eliminations, and deaths for ten seconds. Then reset players, flags, and scores, keep connected players on their teams, and start a fresh match. The demo uses independent rounds.

## People and bots

Start with one human and seven bots. Assign newcomers to the team with fewer humans and replace a bot. If all eight slots have human players, show that the room is full. On disconnect, a bot fills the vacant slot. A bot can attack the enemy flag, defend its own, retrieve a dropped flag, or cover its carrier. Make the bots navigate the crossings and use the same movement, damage, and capture rules as people.

## Implementation choices

Use a desktop WebGL client and a small authoritative game server connected by WebSocket. The server owns movement outcomes, bots, flags, damage, scores, and round resets. The client captures input, renders the world and HUD, and keeps local movement responsive between updates. A browser-hosted match was the other viable approach. It would reduce server requirements but would interrupt the match when the host left or suspended their tab. Use the dedicated process so players can come and go independently.

The first deliverable runs locally on this Mac. Two desktop browser windows can join the same room. Room links work for other desktops when the server is reachable from them. Internet hosting is a separate deployment decision. Desktop keyboard and mouse are the input target.

## Acceptance

1. Start an empty room. Verify that it becomes a 4v4 match with seven active bots and that both teams can attempt a capture.
2. Join the room in a second browser session. Verify that both views agree on team counts, flag location, captures, and the winner. Disconnect one player and verify that a bot takes the slot.
3. Play through a flag pickup, drop, return, blocked capture while the home flag is away, and successful capture. Check double jump, dodge, sniper zoom, shock combo, and rocket splash.
4. Finish a round and let the results screen expire. Verify a fresh 0–0 match in the same room with flags home and players on the correct teams.
5. Record which checks were exercised in a desktop browser and which were exercised only by automated simulation.
