import { pads, perchY, floorY, walls } from './arena.js';

export const bodyHeight = 1.85;
export const radius = 0.44;
export const runSpeed = 11.6;
export const dashCooldown = 1.05;
export const dodges = {forward: [1, 0], back: [-1, 0], left: [0, -1], right: [0, 1]};

function blocked(x, y, z) {
  return walls.some(w => y + bodyHeight > w.y0 + 0.001 && y < w.y1 - 0.001 &&
    x > w.x0 - radius && x < w.x1 + radius && z > w.z0 - radius && z < w.z1 + radius);
}

function accelerate(p, dx, dz, dt) {
  if (p.grounded) {
    // Brake hard on release, but give a timed jump a chance to keep dash speed.
    const response = 1 - Math.exp(-(dx || dz ? 19 : 27) * dt);
    p.vx += (runSpeed * dx - p.vx) * response;
    p.vz += (runSpeed * dz - p.vz) * response;
    return;
  }
  // Add speed along the wish direction without cancelling perpendicular momentum.
  const along = p.vx * dx + p.vz * dz;
  const push = Math.max(0, Math.min(runSpeed - along, (along < 0 ? 56 : 30) * dt));
  p.vx += push * dx;
  p.vz += push * dz;
  const speed = Math.hypot(p.vx, p.vz);
  if (speed > 17) {
    p.vx *= 17 / speed;
    p.vz *= 17 / speed;
  }
}

// Shared by the authoritative server and the local camera's short prediction window.
export function move(p, control, now, dt) {
  const {yaw, pitch, weapon} = control;
  Object.assign(p, {yaw, pitch, weapon});
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const scale = 1 / Math.max(1, Math.hypot(control.forward, control.strafe));
  const dx = scale * (-control.forward * sin + control.strafe * cos);
  const dz = scale * (-control.forward * cos - control.strafe * sin);
  if (p.grounded) p.graceUntil = now + .08;
  if (control.jump && (now < p.graceUntil || p.airJump)) {
    if (now >= p.graceUntil) p.airJump = false;
    p.graceUntil = 0;
    p.vy = 9.4;
    p.grounded = false;
  }
  if (control.dodge && p.nextDodge <= now && (p.grounded || p.airDash)) {
    const [forward, strafe] = dodges[control.dodge] || [1, 0];
    const directional = control.dodge === 'dash' && (dx || dz);
    p.vx = 27 * (directional ? dx : -forward * sin + strafe * cos);
    p.vz = 27 * (directional ? dz : -forward * cos - strafe * sin);
    if (!p.grounded) {
      p.airDash = false;
      p.vy = Math.max(0, p.vy);
    }
    p.dodgeUntil = now + .17;
    p.nextDodge = now + dashCooldown;
  }
  if (now >= p.dodgeUntil) accelerate(p, dx, dz, dt);
  const x = p.x + p.vx * dt;
  if (!blocked(x, p.y, p.z)) p.x = x;
  else p.vx = 0;
  const z = p.z + p.vz * dt;
  if (!blocked(p.x, p.y, z)) p.z = z;
  else p.vz = 0;
  const floor = floorY(p.x, p.z, p.y);
  p.vy -= 23 * dt;
  const y = p.y + p.vy * dt;
  if (p.y >= floor - 0.28 && (y <= floor || p.grounded && floor >= p.y - 0.28)) {
    p.y = floor; p.vy = 0; p.grounded = true; p.airJump = true; p.airDash = true;
  } else if (p.vy > 0 && blocked(p.x, y, p.z)) {
    p.vy = 0; p.grounded = false;
  } else {
    p.y = y; p.grounded = false;
  }
  if (p.grounded && p.padReady <= now && pads.some(pad =>
    Math.abs(p.y - pad.y) < 0.5 && Math.hypot(p.x - pad.x, p.z - pad.z) < 1.25)) {
    p.y = perchY;
    p.vy = 0;
    p.padReady = now + 0.8;
  }
}
