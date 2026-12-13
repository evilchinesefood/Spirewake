import { rayBox, at } from '../shared/arena.js';
import { bodyHeight, radius } from '../shared/movement.js';

export const eyeHeight = 1.55;

const shotKinds = {
  rocket: {speed: 38, lifetime: 4, radius: 5.4, damage: 100},
  salvo: {speed: 34, lifetime: 4, radius: 3.6, damage: 56},
  orb: {speed: 18, lifetime: 5, radius: 2.5, damage: 58},
  combo: {radius: 8, damage: 160},
};

function trace(match, origin, dir, range, owner, canCombo) {
  let distance = Math.min(range, match.arena.worldHit(origin, dir, range));
  let hit = null;
  let solid = distance < range;
  for (const p of match.players) {
    if (!p.alive || !match.enemies(p, owner) || (owner.bot && p.botGraceUntil > match.time)) continue;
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

function effect(match, kind, owner, start, end = start, solid = false) {
  const fx = {id: match.nextId++, kind, owner: owner.id, team: owner.team,
    x: start.x, y: start.y, z: start.z, solid, ex: end.x, ey: end.y, ez: end.z,
    until: match.time + (kind === 'blast' || kind === 'combo' ? 0.42 : 0.16)};
  match.effects.push(fx);
  return fx;
}

function explode(match, owner, center, kind, direct) {
  const spec = shotKinds[kind];
  const burst = effect(match, kind === 'combo' ? 'combo' : 'blast', owner, center);
  if (kind === 'orb') burst.orb = true;
  for (const p of match.players) {
    if (match.phase !== 'playing') break;
    if (!p.alive || (p !== owner && !match.enemies(p, owner)) || (owner.bot && p.botGraceUntil > match.time)) continue;
    const middle = {x: p.x, y: p.y + 0.9, z: p.z};
    const distance = Math.hypot(center.x - middle.x, center.y - middle.y, center.z - middle.z);
    if (p !== direct && (distance >= spec.radius || !match.arena.visible(center, middle))) continue;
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
  p.botGraceUntil = 0;
  const start = {x: p.x, y: p.y + eyeHeight, z: p.z};
  const cp = Math.cos(p.pitch);
  const dir = {x: -Math.sin(p.yaw) * cp, y: Math.sin(p.pitch), z: -Math.cos(p.yaw) * cp};
  if (p.weapon === 1 || (p.weapon === 2 && !alt)) {
    const isShock = p.weapon === 2;
    const shot = trace(match, start, dir, 135, p, isShock);
    effect(match, isShock ? 'beam' : 'sniper', p, start, shot.point, shot.solid);
    if (shot.orb) {
      match.projectiles.splice(match.projectiles.indexOf(shot.orb), 1);
      explode(match, p, shot.orb, 'combo', null);
    } else if (shot.hit) {
      // Only direct, lethal precision hits earn a call. Preserve weapon damage.
      const target = shot.hit;
      const head = rayBox(start, dir, 135, {
        x0: target.x-.23, x1: target.x+.23, z0: target.z-.23, z1: target.z+.23,
        y0: target.y+1.51, y1: target.y+bodyHeight,
      });
      match.damage(target, p, isShock ? 36 : 72, Number.isFinite(head));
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
    if (match.phase !== 'playing') break;
    const shot = trace(match, q, q.dir, spec.speed * dt, match.players[q.owner], false);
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
