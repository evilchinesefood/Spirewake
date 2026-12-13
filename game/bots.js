import {laneX} from '../shared/arena.js';
import {rules} from '../shared/rules.js';
import {eyeHeight} from './combat.js';
import {hookTarget} from '../shared/movement.js';
import {navigation, planar, point} from './navigation.js';

// Ease the pressure on human pilots without making fights between bots
// grind to a halt. Hard keeps the original timing, range and accuracy.
export const botProfiles = {
  easy:   {grace: 2.5, range: 26, reaction: .78, pause: .64, spread: 1.52, lag: .085, focus: 1, agility: .45, rocketMin: 10},
  normal: {grace: 1.3, range: 34, reaction: .46, pause: .38, spread: 1.2,  lag: .045, focus: 2, agility: .75, rocketMin: 7},
  hard:   {grace: 0,   range: 51, reaction: .22, pause: 0,   spread: 1,    lag: 0,    focus: 8, agility: 1, rocketMin: 0},
};

function targetDistance(match, p, q, distance) {
  if (q.bot || match.difficulty === 'hard') return distance;
  const profile = botProfiles[match.difficulty];
  if (q.botGraceUntil > match.time || distance > profile.range) return Infinity;
  // Prefer a different rival if another bot already has this pilot's attention.
  let attackers = 0;
  for (const other of match.players) {
    if (other !== p && other.bot && other.alive && other.targetId === q.id) attackers++;
  }
  return attackers >= profile.focus ? distance * 3 : distance;
}

function objective(match, p, walkable) {
  if (match.mode !== 'ctf') return ['hunt', null];
  const {stands} = match.arena;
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
  // Split offense and defense evenly on Easy so a team can regroup between captures.
  if (slot === 3 || (slot === 1 && match.difficulty === 'easy')) {
    if (match.map === 'reactor') {
      const z = Math.sign(stands[p.team].z) * (23 + Math.sin(match.time * .61));
      return ['defend', point(8 * Math.sin(match.time * .45 + p.id), z)];
    }
    const z = Math.sign(stands[p.team].z) * (30 + 3.2 * Math.sin(match.time * 0.31 + p.id));
    return ['defend', point(4.5 * Math.sin(match.time * 0.23 + p.id), z)];
  }
  return ['attack', away];
}

function spotEnemy(match, p) {
  const eyes = {x: p.x, y: p.y + eyeHeight, z: p.z};
  const stolen = match.flags[p.team]?.carrier;
  let best = null, bestWeight = Infinity;
  for (const q of match.players) {
    if (!match.enemies(p, q) || !q.alive) continue;
    const distance = planar(p, q);
    const weight = targetDistance(match, p, q, distance) * (q.id === stolen ? 0.48 : q.id === p.targetId && match.mode !== 'ctf' ? .8 : 1);
    if (distance > (p.role === 'defend' ? 51 : 39) || weight >= bestWeight) continue;
    if (match.arena.visible(eyes, {x: q.x, y: q.y + 1.05, z: q.z})) { best = q; bestWeight = weight; }
  }
  return best;
}

// The ground graph has no vertical edges. Use the same targeting, line of
// sight, cooldown and movement controls as a human to reach elevated flags.
function climb(p, anchor, arena) {
  const yaw = Math.atan2(p.x - anchor.x, p.z - anchor.z);
  const pitch = Math.atan2(anchor.y - p.y - eyeHeight, planar(p, anchor));
  if (!p.hook && hookTarget(p, yaw, pitch, arena) !== anchor) return null;
  return {forward: 0, strafe: 0, yaw, pitch, weapon: p.weapon, grapple: true};
}

// Galleries have multiple rings. Match the deck by height and footprint,
// then choose the landing closest to the pickup or dropped flag.
function deckAnchor(goal, arena) {
  const {platforms, anchors, perchY} = arena;
  const w = platforms.find(w => Math.abs(goal.y - w.y1) < .01 &&
    goal.x >= w.x0 && goal.x <= w.x1 && goal.z >= w.z0 && goal.z <= w.z1);
  if (w) {
    let best = null;
    for (const a of anchors) {
      if (Math.abs(a.y - goal.y - 3.1) > .01 || a.x < w.x0 || a.x > w.x1 || a.z < w.z0 || a.z > w.z1) continue;
      if (!best || planar(goal, a) < planar(goal, best)) best = a;
    }
    return best;
  }
  if (arena.id === 'spire' && goal.y === perchY) return anchors.find(a => a.y === perchY + 3.1 && a.z * goal.z > 0);
  return null;
}

// Escape toward the nearest lip of the molten trench, or back onto the
// nearer Twin Spire bridge. Spend the air jump before using jet fuel.
function recover(p, arena) {
  if (p.grounded || Math.abs(p.z) >= 20) return null;
  const floor = arena.groundY(p.x, p.z);
  if (Number.isFinite(floor) && p.y >= floor) return null;
  let x, z;
  if (arena.id === 'reactor') {
    const eastWest = Math.abs(p.x) > Math.abs(p.z);
    x = eastWest ? Math.sign(p.x) * 9 : p.x;
    z = eastWest ? p.z : Math.sign(p.z) * 9;
  } else {
    x = laneX(p.z, Math.sign(p.x) || p.side);
    z = p.z;
  }
  const height = arena.groundY(x, z);
  if (p.y > height + .8 || p.vy > 1 && !p.jet) return null;
  const jump = p.airJump && p.vy < 0;
  const forward = jump || p.y >= height - .6 ? 1 : 0;
  const dodge = arena.id === 'reactor' && forward && p.airDash ? 'dash' : null;
  return {yaw: Math.atan2(p.x - x, p.z - z), pitch: 0, forward, strafe: 0,
    jump, dodge, jet: !jump && p.fuel > 0, weapon: p.weapon};
}

function approach(p, anchor, arena) {
  // If the deck is directly overhead, back out to a lane with a visible ring.
  const bank = Math.sign(anchor.z) || Math.sign(p.z) || 1;
  // Pull far enough inboard to sight a ring over the lip of the gallery.
  if (arena.id === 'reactor') return point((Math.sign(anchor.x) || p.side) * 6.4, bank * 16);
  return point(7 * (Math.sign(anchor.x) || p.side), bank * (Math.abs(anchor.z) > 35 ? 29 : Math.abs(anchor.z) + 10));
}

// A weapon detour should be short, especially once a threat is in sight.
// Weight health by missing HP. Prefer different weapons by slot so the whole
// team doesn't converge on one pad, and drop a route when someone gets there.
function resupply(match, p, enemy) {
  let best = null, value = 0;
  const team=match.mode!=='dm';
  const opening=rules[match.mode].seconds-match.clock<.8;
  for (const item of match.pickups) {
    if (item.readyAt > match.time) continue;
    let benefit;
    if (item.kind === 'health') {
      if (p.hp > 72) continue;
      benefit = p.hp < 40 ? 26 : 13;
    } else {
      const weapon = item.kind === 'rocket' ? 3 : 1;
      if (p.inventory.includes(weapon)) continue;
      // Bots used to fire two tethers at the same bridge on the very
      // first tick. Let a nearby teammate take the elevated weapon if
      // already committed. Allow human pilots time to aim on the opener.
      if (team && item.y>p.y+1.9 && match.players.some(other =>
        other!==p && other.team===p.team && other.alive && !other.inventory.includes(weapon) &&
        (other.hook && planar(other.hook,item)<1.4 ||
          Math.abs(other.y-item.y)<3 && planar(other,item)<2 ||
          opening && !other.bot && planar(other,item)<18))) continue;
      benefit = (enemy ? 11 : 22) + (weapon === (p.id % 2 ? 1 : 3) ? 6 : 0);
      if (p.inventory.length > 1) benefit *= .6;
    }
    const score = benefit - planar(p, item) - Math.abs(p.y - item.y) * .43;
    if (score > value) { value = score; best = item; }
  }
  return best;
}

function hunt(match, p) {
  let best = null, d = Infinity;
  for (const q of match.players) {
    if (!q.alive || !match.enemies(p, q)) continue;
    const range = targetDistance(match, p, q, planar(p, q));
    if (range < d) { d = range; best = q; }
  }
  return best || match.arena.stands[1 - p.team];
}

// Counter-strafe while facing a visible opponent. Try the other direction
// if cover, a wall or a gap blocks the preferred arc.
function circle(match, p, q, walkable) {
  const d = planar(p, q);
  if (d < .01 || d > 21) return null;
  const x = (q.x - p.x) / d, z = (q.z - p.z) / d;
  const close = Math.max(-4, Math.min(5, d - (p.inventory.includes(3) ? 9 : 7)));
  const side = Math.sin(match.time * 3 + p.id) < 0 ? -1 : 1;
  for (const stride of [side * 4.3, -side * 4.3, 0]) {
    const aim = point(p.x + x * close + z * stride, p.z + z * close - x * stride);
    if (walkable(p, aim)) return aim;
  }
  return null;
}

export function botInput(match, p) {
  const {arena} = match, {stands} = arena;
  const profile = botProfiles[match.difficulty];
  const {walkable, steer} = navigation(arena);
  const classic = match.map === 'spire' && match.mode === 'ctf';
  const [role, goal] = objective(match, p, walkable);
  p.role = role;
  if (p.hook) return climb(p, p.hook, arena);
  const rescue = recover(p, arena);
  if (rescue) return rescue;
  const q = spotEnemy(match, p);
  const elevated = goal?.state === 'dropped' && goal.y > (classic ? 4 : 2);
  let waypoint = goal;
  if (classic) {
    // One attacker per side may contest the outbound sniper deck.
    if (role === 'attack' && goal.state === 'home' && p.id % 4 === 2 && !p.inventory.includes(1) &&
        p.grounded && p.z * Math.sign(stands[p.team].z) > 23 && Math.abs(p.z) < 31) {
      waypoint = match.pickups.find(item => item.kind === 'sniper' && item.readyAt <= match.time &&
        item.z === Math.sign(p.z) * 15 && Math.sign(item.x) === p.side) || goal;
    }
  } else if (role === 'hunt' || role === 'attack' && goal.state === 'home' && p.id % 4 === 2) {
    waypoint = resupply(match, p, q) || goal || q || hunt(match, p);
  }
  const loot = !!waypoint.kind;
  const above = waypoint.y > p.y + 1.9;
  let jet = false, vault = false;
  if (elevated && !classic && goal.y < 3) {
    // Low crates lack a grapple ring. Route to the exposed side, then
    // boost over the edge even if we're beneath the gallery ceiling.
    vault = planar(p, goal) < 3.8;
    if (vault) jet = p.y < goal.y && p.vy < 8;
    else waypoint = point(goal.x, Math.sign(goal.z) * (Math.abs(goal.x) < 10 ? 23 : 10));
  } else if (above && (elevated || loot)) {
    const anchor = deckAnchor(waypoint, arena);
    if (anchor) {
      if (!p.hookHeld && match.time >= p.hookReady) {
        const input = climb(p, anchor, arena);
        if (input) return input;
      }
      waypoint = classic && !elevated ? goal : approach(p, anchor, arena);
    }
  }
  let dest;
  if (!p.grounded && p.hookReady > match.time && p.y > 4) {
    // Let the magnetic braking finish before accelerating off the far lip.
    dest = p;
  } else if (vault) {
    dest = point(goal.x - p.vx * .18, goal.z - p.vz * .18);
  } else if ((elevated || loot) && Math.abs(p.y - waypoint.y) < 1.9 && planar(p, waypoint) < (elevated ? 12 : 5)) {
    dest = waypoint;
  } else if (match.map === 'spire' && p.y > 4 && p.grounded) {
    const homeRoof = Math.abs(p.z) > 37;
    dest = homeRoof ? point(0, Math.sign(p.z) * 31) :
      point((Math.sign(p.x) || p.side) * 8.6, p.z + Math.sign(waypoint.z - p.z) * 4.5);
  } else if (match.map === 'reactor' && p.grounded && p.y > 4 && (waypoint.y || 0) < p.y - 2) {
    // Drop from a gallery into the inner lane first. The health pod in
    // the tunnel is directly below the deck and cannot be reached in place.
    const z = Math.abs(p.z) > 11 ? 17 : Math.abs(p.z) > 6 ? 6.8 : 0;
    dest = point((Math.sign(p.x) || p.side) * 8.5, Math.sign(p.z) * z);
  } else dest = steer(p, waypoint);
  if (role === 'hunt' && q && !loot && p.grounded) {
    dest = circle(match, p, q, walkable) || dest;
  } else if (classic && q && !elevated && p.y < 4 && role !== 'return' && Math.abs(p.z) < 23 && planar(p, q) < 19) {
    const center = laneX(p.z, Math.sign(p.x));
    const offset = 2.1 * Math.sin(match.time * 4.5 + p.id * 2);
    const weave = point(center + offset, p.z + Math.sign(dest.z - p.z) * 4.6);
    if (walkable(p, weave)) dest = weave;
  }
  const dx = dest.x - p.x, dz = dest.z - p.z, distance = Math.hypot(dx, dz);
  let yaw = distance > 0.5 ? Math.atan2(-dx, -dz) : p.yaw;
  let pitch = 0, fire = false, alt = false, weapon = p.weapon;
  if (q) {
    const range = planar(p, q);
    const rocket = range < 17 && (classic || range > 4) && range >= profile.rocketMin && p.inventory.includes(3);
    weapon = range > (classic ? 28 : 17) && p.inventory.includes(1) ? 1 : rocket ? 3 : 2;
    const skill = q.bot ? botProfiles.hard : profile;
    const jitter = ((p.role === 'retrieve' ? 0.048 : 0.077) + 0.55 / Math.max(6, range)) * skill.spread;
    const lead = (weapon === 3 ? range / 38 : 0) - skill.lag;
    const tx = q.x + q.vx * lead * 0.72 - p.x;
    const tz = q.z + q.vz * lead * 0.72 - p.z;
    const ty = q.y + (weapon === 3 ? 0.25 : 1.15) - (p.y + eyeHeight);
    yaw = Math.atan2(-tx, -tz) + (match.random() - 0.5) * jitter * 2;
    pitch = Math.atan2(ty, Math.hypot(tx, tz)) + (match.random() - 0.5) * jitter;
    if (q.id !== p.targetId) {
      p.targetId = q.id;
      p.reactAt = match.time + skill.reaction + match.random() * 0.32;
    }
    const aggression = role === 'hunt' ? .39 : role === 'defend' || role === 'retrieve' ? .19 : range < 13 ? .24 : .115;
    fire = match.time >= p.reactAt && match.random() < aggression;
    if (fire && skill.pause) p.reactAt = match.time + skill.pause;
    alt = fire && weapon === 2 && range < 19 && match.random() < 0.16;
    if (!classic && fire && weapon === 3 && range > 7 && match.random() < .26) alt = true;
  } else p.targetId = null;
  // Give pilots a readable window to track a strafing rival or catch a carrier.
  const pace = role === 'return' || (q && role === 'hunt' && !loot && p.grounded) ? .6 + .4 * profile.agility : 1;
  const speed = distance > 0.55 ? pace / distance : 0;
  const forward = (-dx * Math.sin(yaw) - dz * Math.cos(yaw)) * speed;
  const strafe = (dx * Math.cos(yaw) - dz * Math.sin(yaw)) * speed;
  // Carriers dash along the route, never along an arbitrary aim axis.
  let dodge = null;
  if (role === 'return' && p.grounded && distance > 5 && match.random() < 0.045 * profile.agility) {
    dodge = 'dash';
  }
  if (role === 'hunt' && p.grounded && distance > 5.5 && match.random() < .075 * profile.agility) dodge = 'dash';
  const jump = q && p.grounded && (role === 'attack' || role === 'hunt') && planar(p, q) < 17 &&
    walkable(p, point(p.x + p.vx * .8, p.z + p.vz * .8)) && match.random() < .095 * profile.agility;
  return {forward, strafe, yaw, pitch, weapon, fire, alt, dodge, jump, jet};
}
