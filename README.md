# Spirewake

**[Play in your browser](https://unreal-quake-2026.knitcharm4.chatgpt.site/)** · [Player guide](docs/playing.md) · [Run locally](#run-locally) · [Development](docs/development.md)

An eight-player arena shooter built around momentum. Dash off a bridge, grapple to a rooftop and steal the flag before the defenders can turn around. Play with friends or jump straight into a match against bots.

[![Twin Spire’s suspended platforms, glowing grapple rings and orbital skyline](screenshots/twin-spire.png)](https://unreal-quake-2026.knitcharm4.chatgpt.site/)

## Pick a match

| Start a room | Win condition | Time |
| --- | --- | --- |
| [Capture the Flag · Twin Spire](https://unreal-quake-2026.knitcharm4.chatgpt.site/?map=spire&mode=ctf&difficulty=easy) | 4v4 · Return three enemy flags while yours is home | 3 min |
| [Deathmatch · The Reactor](https://unreal-quake-2026.knitcharm4.chatgpt.site/?map=reactor&mode=dm) | Free for all · First to 20 frags | 5 min |
| [Team Deathmatch · The Reactor](https://unreal-quake-2026.knitcharm4.chatgpt.site/?map=reactor&mode=tdm) | 4v4 · First team to 40 frags | 6 min |

Both arenas support every mode. **Twin Spire** has open sightlines and exposed crossings. **The Reactor** rewards flanking through tunnels and taking the lifts above the furnace.

Choose **Play now** for a quick start. To play together, pick the arena, mode and bot difficulty in **Match setup**, enter the match and use **Copy invite**. Friends replace bots as they join. If you see **Local bots**, reconnect before inviting anyone.

## First minute

1. **Get airborne.** Dash, jump and steer sideways. Hold grapple on a gold ring, then release early to carry your speed past the ledge.
2. **Try a shock combo.** Send a slow orb through a doorway with alternate fire. Hit the orb with your primary beam to detonate it.
3. **Control the pickups.** Orange pads carry Rocket Launchers, violet pads carry Sniper Rifles and green crosses restore up to 40 health. All return after 15 seconds. Every respawn starts you with the Shock Rifle.

| Action | Keyboard and mouse | Gamepad |
| --- | --- | --- |
| Move / aim | WASD / mouse | Left / right stick |
| Jump, double jump, wall bounce | Space | A |
| Dash | Shift or double-tap a direction | B |
| Jetpack / grapple | Hold E / Q | Hold LB / RB |
| Fire / alternate fire | Left / right click | RT / LT |
| Switch weapon | 1–3 or wheel | Y |
| Scoreboard / pause | Tab / Esc | View / Menu |

The [player guide](docs/playing.md) covers movement routes, scoring, bot difficulty, pilot suits and announcer settings.

## Run locally

Use **Node.js 22.13 or newer**. Run these commands from the project folder.

```sh
npm ci
npm start
```

Open [localhost on port 4178](http://127.0.0.1:4178/). No cloud account or database is needed for local play. To host on a trusted network, use `npm run lan` instead. On macOS, after installing dependencies, **Play.command** starts a local game and **Host LAN.command** hosts on port 4179.

## Work on the game

The source ZIP includes the full game. Clone the repository for the [optional replay videos](docs/development.md#source-archives-and-replays).

Run `npm test` for simulation, networking and client tests. The [development guide](docs/development.md) includes browser checks, bot benchmarks, graphics profiling, asset generation and hosted builds.

| Directory | Contents |
| --- | --- |
| [game](game/) and [shared](shared/) | Match simulation, bots, movement, maps and rules |
| [public](public/) | Browser client, menus, audio and both renderers |
| [worker](worker/) and [drizzle](drizzle/) | Hosted rooms and database migrations |
| [tests](tests/) and [tools](tools/) | Automated checks, benchmarks and asset pipelines |

## License

Use, modify, sell or redistribute Spirewake’s original code, documentation and assets for free under the [Zero-Clause BSD license](LICENSE). You don’t have to credit Dave Ayers or Spirewake, include a license notice for the original work, or share your changes.

Third-party material keeps its own terms. If you redistribute the complete game, keep the [third-party notices](NOTICES.md), [font license](public/fonts/OFL.txt) and [audio credits](CREDITS.md). The adapted announcer bank is CC BY-SA 4.0. See the [graphics](ASSETS.md) and [character](CHARACTERS.md) inventories for asset origins.
