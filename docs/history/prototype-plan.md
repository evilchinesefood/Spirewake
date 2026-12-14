# Spirewake • Twin Spire prototype implementation plan

> Historical design notes for the first arena. See the [current guide](../../README.md) for the shipped game.

Build the local desktop game described in [the demo design](prototype.md). The server owns each private room's eight slots, two flags, projectiles, scores, and intermission. The Three.js client sends input and draws snapshots. The map module supplies geometry to the server and renderer.

## Work and interfaces

- [x] Establish shared coordinates and room protocol before the three independent implementation tasks. Keep world rendering, game simulation, and browser controls in separate files. The server owns shared mutable match state.
- [x] Implement the simulation in `game/match.js` and behavioral checks in `tests/match.test.js`. Handle bots, movement, weapons, flags, join/leave, and round reset. Check flag drops during replacement, scoring with a missing home flag, falling, and the reset boundary.
- [x] Build the interactive world in `public/world.js`. Use Three.js with local modules, flat-shaded geometry, visible landmarks, moving avatars, original first-person weapon models, and short-lived shot effects. Check the actual title view and first-person view in a browser.
- [x] Implement the lobby, HUD, scoreboard, inputs, and sound in `public/index.html`, `public/style.css`, and `public/client.js`. Check joining, pointer lock, score display, interruption, and re-entry.
- [x] Integrate `server.js`, locally installed dependencies, a Mac launcher, and play instructions. Start the game, join with two clients, and confirm disconnect replacement. Inspect screenshots and run the simulation checks.

## Shared contract

World coordinates are metres, Y up. Positions represent feet. Teams are numeric 0 red and 1 blue. Red spawns near Z=44 and faces -Z, blue at -44 facing +Z. Heading zero looks -Z. Forward direction is (-sin(yaw)*cos(pitch), sin(pitch), -cos(yaw)*cos(pitch)). Weapons are 1 sniper, 2 shock, 3 rocket. Names and room IDs are plain text.

`shared/arena.js` exports `stands` and `pads` as two-element arrays of {x,y,z}, `perchY` as a number, `walls` as axis-aligned {x0,x1,y0,y1,z0,z1}, `groundY(x,z)` returning terrain height or -Infinity, `floorY(x,z,feetY)` including the perch if reachable at that height, `laneX(z,side)` with side -1 or 1, and `terrainStrips` as arrays of cross sections [{z,left,right,y}, ...] for the renderer. Pads are floor triggers sending players to the perch directly overhead.

`game/match.js` exports class `Match` with constructor(), join(name) returning numeric player id or null, leave(id), input(id, input), step(dtSeconds), and snapshot(). Input packets contain {forward,strafe,yaw,pitch,weapon,fire,alt,jump,dodge}, with signed axes, booleans for fire/alt/jump and dodge as 'forward'|'back'|'left'|'right'|null. Jump/dodge are pulses. Ignore input on the results screen.

Snapshots contain {time, phase:'playing'|'results', remaining, winner, score:[red,blue], players, flags, projectiles, effects, round}. Players have {id,name,team,bot,x,y,z,yaw,pitch,weapon,hp,alive,respawn,captures,kills,deaths}. Flags have {team,state:'home'|'carried'|'dropped',carrier:null|id,x,y,z}. Projectiles have {id,kind:'rocket'|'orb',team,x,y,z}. Effects have {id,kind:'beam'|'sniper'|'blast'|'combo',team,x,y,z,ex,ey,ez}, ray start and end or explosion center, and expire on the server. Any extra fields are optional.

HTTP serves `public/`, `/shared/arena.js`, and locally installed Three.js by import map. A browser opens same-origin `/socket?room=CODE&name=NAME`. The server sends {type:'welcome',id,room}, then {type:'state',state:snapshot}. Full or invalid rooms receive {type:'error',message}. Client sends {type:'input', ...input}. New private room codes are generated in the browser with crypto and appear in `?room=CODE`. A fresh room starts when the first socket joins.

`public/world.js` exports `createWorld(canvas)` returning {draw(state, localId, view, dt)}. Before joining, pass null state and null id for the arena flyover. In a match, view={yaw,pitch,zoom,firing,moving,weapon}. dt is seconds. Renderer owns camera smoothing, view models, effects, resize, and the arena preview. Camera rotation responds to view yaw/pitch immediately.

## Delivery checks

All 12 checks in `npm test` passed. The simulation exercised flag transfers, the three-capture win, the ten-second reset, and retention of the final scorecard through a mid-intermission player change.

Two headless Chrome sessions on this Mac joined the same live server using the copied invite. They showed both humans on opposite teams. Closing one browser restored the seventh bot. Keyboard movement, jump, pointer lock, sniper zoom, rocket fire and the eight-player scoreboard passed in the browser. Chrome also displayed the winning scorecard and the following 0–0 HUD when replaying a completed simulated round. Multiplayer across two physical computers remains unverified.
