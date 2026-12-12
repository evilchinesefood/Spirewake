import { groundY, walls } from '../shared/arena.js';
import { bodyHeight, radius } from '../shared/movement.js';

export const eyeHeight = 1.55;

const shotKinds = {
  rocket: {speed: 38, lifetime: 4, radius: 5.4, damage: 100},
  salvo: {speed: 34, lifetime: 4, radius: 3.6, damage: 56},
  orb: {speed: 18, lifetime: 5, radius: 2.5, damage: 58},
  combo: {radius: 8, damage: 160},
};

function rayBox(origin, dir, limit, box) {
  let near = 0;
  let far = limit;
  for (const axis of ['x', 'y', 'z']) {
    const low = box[axis + '0'];
    const high = box[axis + '1'];
    if (Math.abs(dir[axis]) < 0.00001) {
      if (origin[axis] < low || origin[axis] > high) return Infinity;
      continue;
    }
    const a = (low - origin[axis]) / dir[axis];
    const b = (high - origin[axis]) / dir[axis];
    near = Math.max(near, Math.min(a, b));
    far = Math.min(far, Math.max(a, b));
    if (near > far) return Infinity;
  }
  return near;
}

const at = (origin, dir, t) => ({
  x: origin.x + dir.x * t, y: origin.y + dir.y * t, z: origin.z + dir.z * t,
});

function worldHit(origin, dir, limit) {
  let distance = Infinity;
  for (const wall of walls) distance = Math.min(distance, rayBox(origin, dir, limit, wall));
  // Terrain is piecewise linear. Sample short flight segments too, including their endpoints.
  const end = Math.min(limit, distance);
  let previous = 0;
  for (let t = Math.min(0.65, end); t <= end; t = Math.min(t + 0.65, end)) {
    const p = at(origin, dir, t);
    if (p.y <= groundY(p.x, p.z)) {
      // Find the surface so a downhill splash originates above the rock.
      let lo = previous, hi = t;
      for (let i = 0; i < 6; i++) {
        const mid = (lo + hi) / 2, q = at(origin, dir, mid);
        if (q.y <= groundY(q.x, q.z)) hi = mid;
        else lo = mid;
      }
      return hi;
    }
    if (t === end) break;
    previous = t;
  }
  return distance;
}

export function visible(a, b) {
  const dx = b.x - a.x, dy = b.y - a.y, dz = b.z - a.z;
  const distance = Math.hypot(dx, dy, dz);
  if (distance < 0.15) return true;
  return worldHit(a, {x: dx / distance, y: dy / distance, z: dz / distance}, distance - 0.12) === Infinity;
}

function trace(match, origin, dir, range, team, canCombo) {
  let distance = Math.min(range, worldHit(origin, dir, range));
  let hit = null;
  let solid = distance < range;
  for (const p of match.players) {
    if (!p.alive || p.team === team) continue;
    const t = rayBox(origin, dir, distance, {
      x0: p.x - radius, x1: p.x + radius, z0: p.z - radius, z1: p.z + radius,
      y0: p.y, y1: p.y + bodyHeight,
    });
    if (t <= distance) { distance = t; hit = p; solid = true; }
  }
  let orb = null;
  if (canCombo) {
    for (const q of match.projectiles) {
      if (q.kind !== 'orb') continue;
      const dx = q.x - origin.x, dy = q.y - origin.y, dz = q.z - origin.z;
      const projected = dx * dir.x + dy * dir.y + dz * dir.z;
      const across2 = dx * dx + dy * dy + dz * dz - projected * projected;
      if (projected <= 0 || across2 > 0.65 ** 2) continue;
      const t = Math.max(0, projected - Math.sqrt(0.65 ** 2 - across2));
      if (t <= distance) { distance = t; orb = q; hit = null; solid = true; }
    }
  }
  return {point: at(origin, dir, distance), hit, orb, solid};
}

function effect(match, kind, owner, start, end = start) {
  match.effects.push({id: match.nextId++, kind, owner: owner.id, team: owner.team,
    x: start.x, y: start.y, z: start.z, ex: end.x, ey: end.y, ez: end.z,
    until: match.time + (kind === 'blast' || kind === 'combo' ? 0.42 : 0.16)});
}

function explode(match, owner, center, kind, direct) {
  const spec = shotKinds[kind];
  effect(match, kind === 'combo' ? 'combo' : 'blast', owner, center);
  for (const p of match.players) {
    if (!p.alive || (p.team === owner.team && p.id !== owner.id)) continue;
    const middle = {x: p.x, y: p.y + 0.9, z: p.z};
    const distance = Math.hypot(center.x - middle.x, center.y - middle.y, center.z - middle.z);
    if (p !== direct && (distance >= spec.radius || !visible(center, middle))) continue;
    const amount = p === direct ? spec.damage : Math.round(spec.damage * (1 - distance / spec.radius));
    // Blast impulse also makes a deliberate self-launch possible.
    const force = amount * (p === owner ? .135 : .075) / Math.max(.6, distance);
    p.vx += (middle.x - center.x) * force;
    p.vz += (middle.z - center.z) * force;
    p.vy = Math.max(p.vy, Math.max(.3, middle.y - center.y) * force);
    p.grounded = false;
    match.damage(p, owner, p.id === owner.id ? amount * 0.45 : amount);
  }
}

export function fireWeapon(match, p, alt) {
  if (match.time < p.readyToFire || (p.weapon === 1 && alt)) return;
  const start = {x: p.x, y: p.y + eyeHeight, z: p.z};
  const cp = Math.cos(p.pitch);
  const dir = {x: -Math.sin(p.yaw) * cp, y: Math.sin(p.pitch), z: -Math.cos(p.yaw) * cp};
  if (p.weapon === 1 || (p.weapon === 2 && !alt)) {
    const isShock = p.weapon === 2;
    const shot = trace(match, start, dir, 135, p.team, isShock);
    effect(match, isShock ? 'beam' : 'sniper', p, start, shot.point);
    if (shot.orb) {
      match.projectiles.splice(match.projectiles.indexOf(shot.orb), 1);
      explode(match, p, shot.orb, 'combo', null);
    } else if (shot.hit) {
      match.damage(shot.hit, p, isShock ? 36 : 72);
    }
    p.readyToFire = match.time + (isShock ? 0.27 : 0.82);
    return;
  }
  const kind = p.weapon === 2 ? 'orb' : alt ? 'salvo' : 'rocket';
  const spec = shotKinds[kind];
  // Start inside the owner's silhouette; the first sweep covers the muzzle and any nearby wall.
  effect(match, kind, p, start);
  for (const offset of kind === 'salvo' ? [-.13, 0, .13] : [0]) {
    const angle = p.yaw + offset;
    const direction = {x: -Math.sin(angle) * cp, y: dir.y, z: -Math.cos(angle) * cp};
    match.projectiles.push({id: match.nextId++, kind, owner: p.id, team: p.team, ...start,
      dir: direction, expires: match.time + spec.lifetime});
  }
  p.readyToFire = match.time + (kind === 'orb' ? .39 : kind === 'salvo' ? 1.17 : .70);
}

export function stepProjectiles(match, dt) {
  const flying = [];
  for (const q of match.projectiles) {
    const spec = shotKinds[q.kind];
    const shot = trace(match, q, q.dir, spec.speed * dt, q.team, false);
    if (shot.solid) {
      // Offset the detonation to the near side of the struck surface for splash visibility.
      const center = at(shot.point, q.dir, -0.08);
      explode(match, match.players[q.owner], center, q.kind, shot.hit);
    } else if (q.expires > match.time) {
      Object.assign(q, shot.point);
      flying.push(q);
    }
  }
  match.projectiles = flying;
}
