import { arenaFor } from './arena.js';

export const bodyHeight = 1.85;
export const radius = 0.44;
export const runSpeed = 14.2;
export const dashCooldown = .87;
export const dodges = {forward: [1, 0], back: [-1, 0], left: [0, -1], right: [0, 1]};

function blocked(walls,x,y,z) {
  return walls.some(w => y + bodyHeight > w.y0 + 0.001 && y < w.y1 - 0.001 &&
    x > w.x0 - radius && x < w.x1 + radius && z > w.z0 - radius && z < w.z1 + radius);
}

function accelerate(p, dx, dz, dt) {
  if (p.grounded) {
    // Brake hard on release, but give a timed jump a chance to keep dash speed.
    const response = 1 - Math.exp(-(dx || dz ? 28 : 36) * dt);
    p.vx += (runSpeed * dx - p.vx) * response;
    p.vz += (runSpeed * dz - p.vz) * response;
    return;
  }
  // Add speed along the wish direction without cancelling perpendicular momentum.
  const along = p.vx * dx + p.vz * dz;
  const push = Math.max(0, Math.min(runSpeed - along, (along < 0 ? 72 : 42) * dt));
  p.vx += push * dx;
  p.vz += push * dz;
  const speed = Math.hypot(p.vx, p.vz);
  if (speed > 20) {
    p.vx *= 20 / speed;
    p.vz *= 20 / speed;
  }
}

// Magnetic assistance selects only visible beacons near the reticle.
export function hookTarget(p, yaw, pitch, {anchors,visible}=arenaFor()) {
  const eye = {x:p.x, y:p.y+1.55, z:p.z};
  const cp = Math.cos(pitch);
  let best = null, threshold = .956;
  for (const anchor of anchors) {
    const dx = anchor.x-eye.x, dy = anchor.y-eye.y, dz = anchor.z-eye.z;
    const range = Math.hypot(dx,dy,dz);
    if (range < 2 || range > 40) continue;
    const alignment = (dy*Math.sin(pitch)-cp*(dx*Math.sin(yaw)+dz*Math.cos(yaw)))/range;
    if (alignment > threshold && visible(eye,anchor)) {
      best = anchor;
      threshold = alignment;
    }
  }
  return best;
}

function wallNormal(p,walls) {
  for (const w of walls) {
    if (p.y >= w.y1 || p.y+bodyHeight <= w.y0) continue;
    const x = p.x-Math.max(w.x0,Math.min(w.x1,p.x));
    const z = p.z-Math.max(w.z0,Math.min(w.z1,p.z));
    const distance = Math.hypot(x,z);
    if (distance > 0 && distance < radius+.37) return [x/distance,z/distance];
  }
  return null;
}

function traverse(p, control, now, dt, arena) {
  if (!control.grapple || control.jump || control.dodge) p.hook = null;
  else if (!p.hook && p.hookReady <= now && !p.hookHeld) {
    p.hook = hookTarget(p,p.yaw,p.pitch,arena);
    if (p.hook) {
      p.hookReady = now+1.65;
      p.hookUntil = now+1.4;
      p.dodgeUntil = 0;
    }
  }
  p.hookHeld = Boolean(control.grapple);
  if (p.hook) {
    const dx=p.hook.x-p.x, dy=p.hook.y-p.y-1.1, dz=p.hook.z-p.z;
    const d=Math.hypot(dx,dy,dz);
    if (d<1.7 || now>=p.hookUntil || !arena.visible({x:p.x,y:p.y+1.55,z:p.z},p.hook)) {
      p.hook=null;
      if(d<1.7) { p.vx*=.18; p.vz*=.18; p.vy=0; }
    } else {
      // Lift early to clear the platform lip, then brake near the beacon.
      const speed=Math.min(34,10+d*4)/d;
      p.grounded=false;
      p.vx=dx*speed; p.vz=dz*speed;
      p.vy=dy*speed+Math.min(9,d);
    }
  }
  // Holding an empty pack through touchdown must not cause repeated tiny hops.
  if (!control.jet || p.fuel>=1) p.exhausted=false;
  p.jet = Boolean(control.jet && !p.hook && !p.exhausted && p.fuel>0);
  if (p.jet) {
    if (p.grounded) p.vy = Math.max(p.vy, 3.2);
    p.fuel = Math.max(0,p.fuel-dt/1.15);
    if (p.fuel<1e-7) { p.fuel=0; p.exhausted=true; }
    p.grounded=false;
    p.vy=Math.min(13,Math.max(p.vy,-6)+dt*55);
  } else if (p.grounded) p.fuel=Math.min(1,p.fuel+dt*.85);
}

// Shared by the authoritative server and the local camera's short prediction window.
export function move(p, control, now, dt, arena=arenaFor()) {
  const {floorY,walls,pads,perchY}=arena;
  const {yaw, pitch, weapon} = control;
  Object.assign(p, {yaw, pitch, weapon});
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  const scale = 1 / Math.max(1, Math.hypot(control.forward, control.strafe));
  const dx = scale * (-control.forward * sin + control.strafe * cos);
  const dz = scale * (-control.forward * cos - control.strafe * sin);
  if (p.grounded) p.graceUntil = now + .08;
  const wall = control.jump && !p.grounded && now >= p.wallReady && wallNormal(p,walls);
  if (wall) {
    const tangent = p.vx*wall[1]-p.vz*wall[0];
    p.vx=wall[0]*16+wall[1]*tangent*.65;
    p.vz=wall[1]*16-wall[0]*tangent*.65;
    p.vy=11.8;
    p.wallReady=now+.32;
    p.dodgeUntil=now+.13;
    p.graceUntil=0;
    p.airJump=true;
  } else if (control.jump && (now < p.graceUntil || p.airJump)) {
    if (now >= p.graceUntil) p.airJump = false;
    p.graceUntil = 0;
    p.vy = 10.4;
    p.grounded = false;
    p.jumpAt=now;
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
  traverse(p,control,now,dt,arena);
  const x = p.x + p.vx * dt;
  if (!blocked(walls,x, p.y, p.z)) p.x = x;
  else p.vx = 0;
  const z = p.z + p.vz * dt;
  if (!blocked(walls,p.x, p.y, z)) p.z = z;
  else p.vz = 0;
  const floor = floorY(p.x, p.z, p.y, radius);
  p.vy -= 23 * dt;
  const y = p.y + p.vy * dt;
  if (p.y >= floor - 0.28 && (y <= floor || p.grounded && floor >= p.y - 0.28)) {
    p.y = floor; p.vy = 0; p.grounded = true; p.airJump = true; p.airDash = true;
  } else if (p.vy > 0 && blocked(walls,p.x, y, p.z)) {
    p.vy = 0; p.grounded = false;
  } else {
    p.y = y; p.grounded = false;
  }
  const lift = p.grounded && p.padReady <= now && pads.find(pad =>
    Math.abs(p.y - pad.y) < 0.5 && Math.hypot(p.x - pad.x, p.z - pad.z) < 1.25);
  if (lift) {
    p.y = lift.toY ?? perchY;
    p.vy = 0;
    p.padReady = now + 0.8;
  }
}
