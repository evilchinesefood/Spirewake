import {laneX} from '../shared/arena.js';
import {bodyHeight, radius} from '../shared/movement.js';

export const planar = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
export const point = (x, z) => ({x, z});

// Routes are immutable and shared by rooms that use the same arena. Never
// read map state from a global selected by the most recently joined room.
const networks = new WeakMap();
export function navigation(arena) {
  if (!networks.has(arena)) networks.set(arena, build(arena));
  return networks.get(arena);
}

function build(arena) {
  const {stands, groundY, walls} = arena;
  const reactor = arena.id === 'reactor';
  const rails = [], links = [];
  function node(x, z) {
    const id = rails.push(point(x, z)) - 1;
    links[id] = [];
    return id;
  }
  function connect(a, b) { links[a].push(b); links[b].push(a); }
  function walkable(a, b) {
    const distance = planar(a, b);
    const steps = Math.max(1, Math.ceil(distance / 1.25));
    for (let i = 1; i <= steps; i++) {
      const t = i / steps;
      const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
      if (reactor && Math.max(Math.abs(x), Math.abs(z)) < 6.1) return false;
      if (!Number.isFinite(groundY(x, z))) return false;
      if (walls.some(w => w.y0 < bodyHeight && x > w.x0 - radius && x < w.x1 + radius &&
        z > w.z0 - radius && z < w.z1 + radius)) return false;
    }
    return true;
  }

  if (reactor) {
    // Stay clear of the molten moat while passing between the inner lanes,
    // maintenance tunnels and the crossovers at both ends of the room.
    for (const side of [-1, 1]) {
      node(side * 9, 0);
      node(side * 17, 0);
      for (const end of [-1, 1]) {
        for (const z of [9, 17, 24]) node(side * 9, end * z);
        for (const z of [10, 17]) {
          node(side * 14.7, end * z);
          node(side * 20.7, end * z);
        }
      }
      for (const z of [10, 16, 24, 27]) node(0, side * z);
    }
    for (let i = 0; i < rails.length; i++) for (let j = 0; j < i; j++) {
      if (planar(rails[i], rails[j]) < 17 && walkable(rails[i], rails[j])) connect(i, j);
    }
  } else {
    const redBank = node(0, 32), blueBank = node(0, -32);
    for (const side of [-1, 1]) {
      let last = redBank;
      for (const z of [23, 15, 6, -6, -15, -23]) {
        const next = node(laneX(z, side), z);
        connect(last, next);
        last = next;
      }
      connect(last, blueBank);
    }
    for (const [team, bank] of [redBank, blueBank].entries()) {
      const door = node(0, Math.sign(stands[team].z) * 40);
      connect(bank, door);
      connect(door, node(stands[team].x, stands[team].z));
    }
  }

  // Side-weighted all-pairs paths encourage different flanks. The first
  // visible stretch can be skipped instead of stopping at each junction.
  function routesFor(side) {
    const next = rails.map((_, i) => rails.map((_, j) => i === j ? i : -1));
    const cost = rails.map((_, i) => rails.map((_, j) => i === j ? 0 : Infinity));
    links.forEach((neighbors, i) => neighbors.forEach(j => {
      cost[i][j] = planar(rails[i], rails[j]) * (side * (rails[i].x + rails[j].x) < 0 ? 1.12 : 1);
      next[i][j] = j;
    }));
    for (let k = 0; k < rails.length; k++) {
      for (let i = 0; i < rails.length; i++) {
        for (let j = 0; j < rails.length; j++) {
          if (cost[i][k] + cost[k][j] >= cost[i][j]) continue;
          cost[i][j] = cost[i][k] + cost[k][j];
          next[i][j] = next[i][k];
        }
      }
    }
    return next;
  }
  const routes = [routesFor(-1), routesFor(1)];

  function closestNode(p, side, requireClear = true) {
    // Avoid switching bridge in mid-air. Both bridges feed the same bank nodes.
    let best = -1, bestCost = Infinity;
    for (let i = 0; i < rails.length; i++) {
      const n = rails[i], distance = planar(p, n) + (n.x * side < 0 ? 0.8 : 0);
      if (distance < bestCost && (!requireClear || walkable(p, n))) { best = i; bestCost = distance; }
    }
    return best;
  }

  function steer(p, goal) {
    if (planar(p, goal) < 17 && walkable(p, goal)) return goal;
    const from = closestNode(p, p.side);
    let to = closestNode(goal, p.side);
    // A target can be airborne above the trench or standing on a crate.
    // Chase via its nearest junction to avoid charging through the core.
    if (to < 0 && reactor) to = closestNode(goal, p.side, false);
    if (from < 0 || to < 0) return goal;
    const next = routes[p.side > 0 ? 1 : 0];
    let id = from, aim = rails[from];
    while (id !== to) {
      id = next[id][to];
      if (id < 0) break;
      const candidate = rails[id];
      if (planar(p, candidate) > 18 || !walkable(p, candidate)) break;
      aim = candidate;
    }
    return aim;
  }
  return {walkable, steer};
}
