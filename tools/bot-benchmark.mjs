// node tools/bot-benchmark.mjs [easy|normal|hard] [path to a comparison checkout]
// 60 Hz gameplay simulation, not a rendering benchmark. Uses only regular inputs.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [difficulty = 'easy', root] = process.argv.slice(2);
if (!['easy', 'normal', 'hard'].includes(difficulty)) throw Error('Expected easy, normal or hard');
const {Match} = await import(root ? pathToFileURL(resolve(root, 'game/match.js')) : '../game/match.js');
const seeds = [19, 53, 107, 331, 739, 2026];
const hz = 60;

// Traverse a bridge, cut inside the base, visit the stand, then head back.
// The same policy is used for DM. No movement abilities or advanced weapons.
function route(p, arena, side) {
  const end = arena.stands[0].z;
  const turn = arena.id === 'spire' ? 32 : 24;
  const lane = Math.sign(p.x || side) * 9;
  const points = [];
  if (Math.abs(p.x) < 4 && p.z * side < -turn) points.push([0, -side * turn]);
  if (arena.id === 'reactor' && Math.abs(p.x) > 12 && Math.abs(p.z) < 18) {
    points.push([Math.sign(p.x) * 14, -side * 18], [lane, -side * 18]);
  } else if (p.z * side < -turn + 2 || Math.abs(p.x) > 11) {
    points.push([lane, -side * turn]);
  }
  points.push([lane, side * turn], [0, side * turn], [0, side * end]);
  return points;
}

// Re-aim four times a second at someone in view with a few degrees of error.
// Fire every other sample after a delay. No prediction, perfect tracking or
// access to the bots' chosen targets. Keep noise independent of Match.random.
function aim(m, p, heading, t) {
  const eye = {x: p.x, y: p.y + 1.55, z: p.z};
  let yaw = heading, pitch = 0, nearest = 36;
  for (const q of m.players) {
    if (!q.alive || !m.enemies(p, q)) continue;
    const angle = Math.atan2(p.x - q.x, p.z - q.z);
    const distance = Math.hypot(p.x - q.x, p.z - q.z);
    if (distance > nearest || Math.cos(angle - heading) < .65) continue;
    const body = {x: q.x, y: q.y + 1, z: q.z};
    if (!m.arena.visible(eye, body)) continue;
    yaw = angle + .04 * Math.sin(t * 1.17);
    pitch = Math.atan2(body.y - eye.y, distance) + .024 * Math.cos(t * .58);
    nearest = distance;
  }
  return {yaw, pitch};
}

function play(seed, map, mode) {
  const m = new Match(seed, {map, mode, difficulty});
  const id = m.join('Pilot', 1), p = m.players[id];
  while (m.countdown > 0) m.step(1 / hz);
  const lives = [], lastHit = new Map();
  let ticks = 0, life = 0, alive = 0, falls = 0, focusDeaths = 0, side, points, view;
  while (ticks < hz * 60 && m.phase === 'playing') {
    if (p.alive) {
      if (!life) {
        side = p.z >= 0 ? -1 : 1;
        points = route(p, m.arena, side);
      }
      if (Math.hypot(p.x - points[0][0], p.z - points[0][1]) < 1) {
        points.shift();
        if (!points.length) {
          side = -side;
          points = route(p, m.arena, side);
        }
      }
      const [x, z] = points[0];
      const heading = Math.atan2(p.x - x, p.z - z);
      if (life % 15 === 0) view = aim(m, p, heading, ticks + seed);
      const turn = view.yaw - heading + .22 * Math.sin(life / 15);
      m.input(id, {...view, forward: .75 * Math.cos(turn), strafe: .75 * Math.sin(turn),
        weapon: 2, fire: life % 30 === 7});
      life++;
      alive++;
    }
    const nextEffect = m.nextId, deathsBeforeStep = p.deaths;
    m.step(1 / hz);
    ticks++;
    // Count distinct bots that hit the pilot in the two seconds before death.
    // Effects persist between ticks, so only consume newly emitted impacts.
    for (const effect of m.effects) {
      if (effect.id >= nextEffect && effect.kind === 'impact' && effect.victim === id && effect.owner !== id) {
        lastHit.set(effect.owner, ticks);
      }
    }
    if (p.deaths > deathsBeforeStep) {
      if (p.y < m.arena.killY) falls++;
      if ([...lastHit.values()].filter(tick => ticks - tick < 2 * hz).length > 1) focusDeaths++;
      lastHit.clear();
      lives.push(life / hz);
      life = 0;
    }
  }
  return {ticks, alive, falls, lives, focusDeaths, kills: p.kills, captures: p.captures};
}

// Exclude countdowns, include respawn downtime. The median uses only completed
// lives. Deaths/min and uptime also include time played before a map ends.
function summarize(runs) {
  const sum = key => runs.reduce((n, r) => n + r[key], 0);
  const minutes = sum('ticks') / hz / 60;
  const lives = runs.flatMap(r => r.lives).sort((a, b) => a - b);
  const deaths = lives.length;
  const middle = Math.floor(deaths / 2);
  const median = deaths % 2 ? lives[middle] : (lives[middle - 1] + lives[middle]) / 2;
  return {
    minutes: minutes.toFixed(2), deathsPerMin: (deaths / minutes).toFixed(2),
    alivePct: (100 * sum('alive') / sum('ticks')).toFixed(1),
    medianLifeSec: deaths ? median.toFixed(1) : '–',
    deathsWithin2s: lives.filter(s => s <= 2).length,
    deathsWithin5s: lives.filter(s => s <= 5).length, deaths, falls: sum('falls'),
    focusDeaths: sum('focusDeaths'), kills: sum('kills'), captures: sum('captures'),
  };
}

console.log(root || 'working tree', difficulty, seeds.length, 'seeds per arena and mode, up to 60 s per round');
const results = {}, all = [];
for (const mode of ['ctf', 'dm', 'tdm']) {
  for (const map of ['spire', 'reactor']) {
    const runs = seeds.map(seed => play(seed, map, mode));
    results[map + ' ' + mode] = summarize(runs);
    all.push(...runs);
  }
}
console.table({...results, total: summarize(all)});
