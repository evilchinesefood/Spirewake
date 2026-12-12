# Twin Spire CTF

## Work from a browser

1. [Create a private GitHub Codespace on main](https://codespaces.new/evilchinesefood/Unreal-Quake-2026?ref=main). Sign in with an account that can access this repository. The container installs Node 22 and runs `npm ci`.
2. In the browser terminal, run `npm start`. Open **Ports**, then open **4178** in a new browser tab. Keep the port private. Use a desktop browser with WebGL and a keyboard and mouse to play.
3. Run `npm test` in a second terminal. Commit and push your changes before deleting the Codespace. Stop the Codespace between sessions to conserve compute time.

For a separate cloud workspace, check out this repository, use Node 22 or newer, run `npm ci`, then `npm test`. The game and its WebSocket server share port 4178.

## Play on a Mac

Double-click **Play.command** to play on this Mac. Keep its Terminal window open while playing. The game also starts with `npm start`; open [Twin Spire CTF on this Mac](http://127.0.0.1:4178/).

Click Play to create a private 4v4 match. To join the same room in another browser window, use the room link. Bots fill the empty slots. Carry the enemy flag to your stand while your flag is home. First to three captures wins. The next round starts ten seconds later.

[Arena overview](screenshots/arena.jpg) · [First-person gameplay](screenshots/match.jpg)

## Play with another desktop on the same network

1. Double-click **Host LAN.command**. It opens a separate server on port 4179. Allow local network access if macOS asks.
2. Enter the match and copy the room link for the other desktop. Both computers must be able to reach the Mac on that port.
3. Keep the host's Terminal window open for the duration of the match.

## Controls

| Action | Keyboard or mouse |
| --- | --- |
| Move and look | WASD and mouse |
| Double jump | Press Space twice |
| Dodge | Double-tap a movement key |
| Select Sniper, Shock, or Rocket | 1, 2, or 3, or scroll |
| Fire | Left mouse |
| Sniper zoom or shock orb | Right mouse |
| Detonate a shock orb | Hit it with a shock beam |
| Scoreboard | Hold Tab |
| Release mouse | Esc |

## Development

Use Node.js 22 or newer. Dependencies are included in this working copy. On a fresh checkout run `npm ci`. Run `npm test` for match and multiplayer checks. Set `PORT` to use another port. The default server listens on loopback. Run `npm run lan` to listen on this Mac's network interfaces.
