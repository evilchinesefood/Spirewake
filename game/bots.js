import { stands, laneX, groundY, walls, visible, anchors, platforms, perchY } from '../shared/arena.js';
import { eyeHeight } from './combat.js';
import { radius, hookTarget } from '../shared/movement.js';

const planar = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const point = (x, z) => ({x, z});
const rails = [];
const links = [];
function node(x, z) {
  const id = rails.push(point(x, z)) - 1;
  links[id] = [];
  return id;
}
function connect(a, b) { links[a].push(b); links[b].push(a); }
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

// Each side has its own preferred route, including a way back to the other bridge for a loose flag.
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

function walkable(a, b) {
  const distance = planar(a, b);
  const steps = Math.max(1, Math.ceil(distance / 1.25));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
    if (!Number.isFinite(groundY(x, z))) return false;
    if (walls.some(w => w.y0 < 1.85 && x > w.x0 - radius && x < w.x1 + radius &&
      z > w.z0 - radius && z < w.z1 + radius)) return false;
  }
  return true;
}

function closestNode(p, side) {
  // Avoid switching bridge in mid-air. Both bridges feed the same bank nodes.
  let best = -1, bestCost = Infinity;
  for (let i = 0; i < rails.length; i++) {
    const n = rails[i], distance = planar(p, n) + (n.x * side < 0 ? 0.8 : 0);
    if (distance < bestCost && walkable(p, n)) { best = i; bestCost = distance; }
  }
  return best;
}

function steer(p, goal) {
  if (planar(p, goal) < 17 && walkable(p, goal)) return goal;
  const from = closestNode(p, p.side), to = closestNode(goal, p.side);
  if (from < 0 || to < 0) return goal;
  const next = routes[p.side > 0 ? 1 : 0];
  let id = from, aim = rails[from];
  while (id !== to) {
    id = next[id][to];
    const candidate = rails[id];
    if (planar(p, candidate) > 18 || !walkable(p, candidate)) break;
    aim = candidate;
  }
  return aim;
}

function objective(match, p) {
  const home = match.flags[p.team], away = match.flags[1 - p.team], slot = p.id % 4;
  if (away.carrier === p.id) return ['return', stands[p.team]];
  if (home.state !== 'home' && (slot >= 2 || away.state === 'carried' || home.state === 'dropped' && planar(p, home) < 15)) {
    return ['retrieve', home.state === 'carried' ? match.players[home.carrier] : home];
  }
  if (away.state === 'carried') {
    const carrier = match.players[away.carrier];
    if (slot !== 3) {
      const z = carrier.z - Math.sign(stands[p.team].z) * 3.5;
      const close = point(carrier.x + p.side * 1.7, z);
      return ['escort', walkable(carrier, close) ? close : carrier];
    }
  }
  if (slot === 3) {
    const z = Math.sign(stands[p.team].z) * (30 + 3.2 * Math.sin(match.time * 0.31 + p.id));
    return ['defend', point(4.5 * Math.sin(match.time * 0.23 + p.id), z)];
  }
  return ['attack', away];
}

function spotEnemy(match, p) {
  const eyes = {x: p.x, y: p.y + eyeHeight, z: p.z};
  const stolen = match.flags[p.team].carrier;
  let best = null, bestWeight = Infinity;
  for (const q of match.players) {
    if (p.team === q.team || !q.alive) continue;
    const distance = planar(p, q);
    const weight = distance * (q.id === stolen ? 0.48 : 1);
    if (distance > (p.role === 'defend' ? 51 : 39) || weight >= bestWeight) continue;
    if (visible(eyes, {x: q.x, y: q.y + 1.05, z: q.z})) { best = q; bestWeight = weight; }
  }
  return best;
}

// The ground graph has no vertical edges. Use the same targeting, line of
// sight, cooldown and movement controls as a human to reach elevated flags.
function climb(p,anchor) {
  const yaw=Math.atan2(p.x-anchor.x,p.z-anchor.z);
  const pitch=Math.atan2(anchor.y-p.y-eyeHeight,planar(p,anchor));
  if(!p.hook && hookTarget(p,yaw,pitch)!==anchor)return null;
  return {forward:0,strafe:0,yaw,pitch,weapon:p.weapon,grapple:true};
}
function deckAnchor(goal) {
  const deck = platforms.findIndex(w => Math.abs(goal.y - w.y1) < .01 &&
    goal.x >= w.x0 && goal.x <= w.x1 && goal.z >= w.z0 && goal.z <= w.z1);
  if (deck >= 0) return anchors[deck];
  if (goal.y === perchY) return anchors.find(a => a.y === perchY + 3.1 && a.z * goal.z > 0);
  return null;
}

// If a blast knocked a bot into the central gap, aim back toward the nearer
// bridge. Spend the remaining air jump first, then use available thrust.
function recover(p) {
  if (p.grounded || Math.abs(p.z) >= 20) return null;
  const floor = groundY(p.x,p.z);
  if (Number.isFinite(floor) && p.y >= floor) return null;
  const x = laneX(p.z, Math.sign(p.x) || p.side);
  const height = groundY(x,p.z);
  if (p.y > height + .8 || p.vy > 1 && !p.jet) return null;
  const jump = p.airJump && p.vy < 0;
  const forward = jump || p.y >= height - .6 ? 1 : 0;
  return {yaw: Math.atan2(p.x-x,0), pitch:0, forward, strafe:0,
    jump, jet:!jump && p.fuel > 0, weapon:p.weapon};
}

function approach(p,anchor) {
  // If the deck is directly overhead, back out to a lane with a visible ring.
  const bank=Math.sign(anchor.z)||Math.sign(p.z)||1;
  return point(7*(Math.sign(anchor.x)||p.side),bank*(Math.abs(anchor.z)>35?29:Math.abs(anchor.z)+10));
}

export function botInput(match, p) {
  const [role, goal] = objective(match, p);
  p.role = role;
  if (p.hook) return climb(p,p.hook);
  const rescue = recover(p);
  if (rescue) return rescue;
  const elevated=goal.state==='dropped'&&goal.y>4;
  let waypoint=goal;
  // One attacker per side may contest a nearby sniper deck on the outbound
  // route. A loose flag takes precedence over any equipment detour.
  if(role==='attack'&&goal.state==='home'&&p.id%4===2&&!p.inventory.includes(1)&&
      p.grounded&&p.z*Math.sign(stands[p.team].z)>23&&Math.abs(p.z)<31){
    waypoint=match.pickups.find(item=>item.kind==='sniper'&&item.readyAt<=match.time&&
      item.z===Math.sign(p.z)*15&&Math.sign(item.x)===p.side)||goal;
  }
  const above=waypoint.y>p.y+1.9;
  if(above&&(elevated||waypoint!==goal)){
    const anchor=deckAnchor(waypoint);
    if(anchor){
      if(!p.hookHeld&&match.time>=p.hookReady){
        const input=climb(p,anchor);
        if(input)return input;
      }
      waypoint=elevated?approach(p,anchor):goal;
    }
  }
  const q = spotEnemy(match, p);
  let dest;
  if(!p.grounded&&p.hookReady>match.time&&p.y>4){
    // Let the magnetic braking finish before accelerating off the far lip.
    dest=p;
  }else if(elevated&&Math.abs(p.y-goal.y)<1.9&&planar(p,goal)<12){
    dest=goal;
  }else if(p.y>4&&p.grounded){
    // Exit along solid terrain, including the central bridge above the gap.
    const homeRoof=Math.abs(p.z)>37;
    dest=homeRoof?point(0,Math.sign(p.z)*31):
      point((Math.sign(p.x)||p.side)*8.6,p.z+Math.sign(goal.z-p.z)*4.5);
  }else dest=steer(p,waypoint);
  // Break up single-file runs on the bridges, then rejoin the route. Check
  // both the sidestep and forward clearance before leaving the safe line.
  if (q && !elevated && p.y<4 && role !== 'return' && Math.abs(p.z)<23 && planar(p,q)<19) {
    const center = laneX(p.z, Math.sign(p.x));
    const offset = 2.1*Math.sin(match.time*4.5 + p.id*2);
    const weave = point(center+offset,p.z+Math.sign(dest.z-p.z)*4.6);
    if (walkable(p,weave)) dest=weave;
  }
  const dx = dest.x - p.x, dz = dest.z - p.z, distance = Math.hypot(dx, dz);
  let yaw = distance > 0.5 ? Math.atan2(-dx, -dz) : p.yaw;
  let pitch = 0, fire = false, alt = false, weapon = p.weapon;
  if (q) {
    const range = planar(p, q);
    weapon = range > 28 && p.inventory.includes(1) ? 1 : range < 17 && p.inventory.includes(3) ? 3 : 2;
    const jitter = (p.role === 'retrieve' ? 0.048 : 0.077) + 0.55 / Math.max(6, range);
    const lead = weapon === 3 ? range / 38 : 0;
    const tx = q.x + q.vx * lead * 0.72 - p.x;
    const tz = q.z + q.vz * lead * 0.72 - p.z;
    const ty = q.y + (weapon === 3 ? 0.25 : 1.15) - (p.y + eyeHeight);
    yaw = Math.atan2(-tx, -tz) + (match.random() - 0.5) * jitter * 2;
    pitch = Math.atan2(ty, Math.hypot(tx, tz)) + (match.random() - 0.5) * jitter;
    if (q.id !== p.targetId) {
      p.targetId = q.id;
      p.reactAt = match.time + 0.22 + match.random() * 0.32;
    }
    const aggression = role === 'defend' || role === 'retrieve' ? .19 : range < 13 ? .24 : .115;
    fire = match.time >= p.reactAt && match.random() < aggression;
    alt = fire && weapon === 2 && range < 19 && match.random() < 0.16;
  } else p.targetId = null;
  const speed = distance > 0.55 ? 1 / distance : 0;
  const forward = (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) * speed;
  const strafe = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) * speed;
  // Carriers dash along the route, never along an arbitrary aim axis.
  let dodge = null;
  if (role === 'return' && p.grounded && distance > 5 && match.random() < 0.045) {
    dodge = 'dash';
  }
  const jump = q && p.grounded && role === 'attack' && planar(p,q)<17 &&
    walkable(p,point(p.x+p.vx*.8,p.z+p.vz*.8)) && match.random()<.095;
  return {forward, strafe, yaw, pitch, weapon, fire, alt, dodge, jump};
}
