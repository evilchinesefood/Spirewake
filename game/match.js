import { stands, pads, perchY, floorY, walls } from '../shared/arena.js';
import { bodyHeight, radius, fireWeapon, stepProjectiles } from './combat.js';
import { botInput } from './bots.js';

const names = ['Rook', 'Vega', 'Kite', 'Flint', 'Mica', 'Nova', 'Lark', 'Onyx'];
const dodges = {forward: [1, 0], back: [-1, 0], left: [0, -1], right: [0, 1]};
const limit = (n, low, high) => Math.max(low, Math.min(high, n));
const number = (n, fallback) => typeof n === 'number' && Number.isFinite(n) ? n : fallback;
const homeFlag = team => ({team, state: 'home', carrier: null, ...stands[team], returnAt: 0});
const idle = p => ({forward: 0, strafe: 0, yaw: p.yaw, pitch: 0, weapon: p.weapon, fire: false, alt: false, jump: false, dodge: null});

function spawn(p, now) {
  const slot = p.id % 4, sign = p.team === 0 ? 1 : -1;
  Object.assign(p, {
    x: sign * [-4.5, 3.9, -1.7, 5.7][slot], y: 0, z: sign * [34.8, 35.5, 33.7, 34][slot],
    yaw: p.team === 0 ? 0 : Math.PI, pitch: 0, hp: 100, alive: true, respawn: 0, weapon: 2,
    vx: 0, vy: 0, vz: 0, grounded: true, airJump: true, dodgeUntil: 0, nextDodge: 0, padReady: 0,
    readyToFire: now + 0.15, thinkAt: now + (p.id % 4) * 0.035, targetId: null, reactAt: now,
    side: (p.id + p.team) % 2 === 0 ? -1 : 1, role: p.bot ? 'attack' : 'human',
  });
  p.control = idle(p);
}

function blocked(x, y, z) {
  return walls.some(w => y + bodyHeight > w.y0 + 0.001 && y < w.y1 - 0.001 &&
    x > w.x0 - radius && x < w.x1 + radius && z > w.z0 - radius && z < w.z1 + radius);
}

function move(p, control, now, dt) {
  const {yaw, pitch, weapon} = control;
  Object.assign(p, {yaw, pitch, weapon});
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  if (control.jump) {
    if (p.grounded || p.airJump) {
      if (!p.grounded) p.airJump = false;
      p.vy = 8.8;
      p.grounded = false;
    }
    control.jump = false;
  }
  if (control.dodge && p.grounded && p.nextDodge <= now) {
    const [forward, strafe] = dodges[control.dodge];
    p.vx = 22 * (-forward * sin + strafe * cos);
    p.vz = 22 * (-forward * cos - strafe * sin);
    p.dodgeUntil = now + 0.21;
    p.nextDodge = now + 0.94;
  }
  control.dodge = null;
  if (now >= p.dodgeUntil) {
    const scale = 8.4 / Math.max(1, Math.hypot(control.forward, control.strafe));
    const tx = scale * (-control.forward * sin + control.strafe * cos);
    const tz = scale * (-control.forward * cos - control.strafe * sin);
    const response = Math.min(1, (p.grounded ? 20 : 7) * dt);
    p.vx += (tx - p.vx) * response;
    p.vz += (tz - p.vz) * response;
  }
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
    p.y = floor; p.vy = 0; p.grounded = true; p.airJump = true;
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

const touches = (p, flag) => Math.hypot(p.x - flag.x, p.z - flag.z) <= 1.55 &&
  Math.abs(p.y - flag.y) <= 2;

export class Match {
  constructor(seed = Math.floor(Math.random() * 0x100000000)) {
    this.seed = seed >>> 0;
    this.time = 0;
    this.round = 0;
    this.nextId = 1;
    this.firstShooter = 0;
    this.players = names.map((name, id) => ({id, name, team: id < 4 ? 0 : 1, bot: true}));
    this.startRound();
  }

  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 0x100000000;
  }

  startRound() {
    this.round++;
    this.phase = 'playing';
    this.winner = null;
    this.finalStandings = null;
    this.remaining = 0;
    this.score = [0, 0];
    this.flags = [homeFlag(0), homeFlag(1)];
    this.projectiles = [];
    this.effects = [];
    for (const p of this.players) {
      Object.assign(p, {kills: 0, deaths: 0, captures: 0});
      spawn(p, this.time);
    }
  }

  replace(p, name, bot) {
    this.drop(p);
    // A replacement gets a fresh life. Its predecessor's airborne shots leave with them.
    this.projectiles = this.projectiles.filter(q => q.owner !== p.id);
    Object.assign(p, {name, bot, kills: 0, deaths: 0, captures: 0});
    spawn(p, this.time);
  }

  join(name) {
    const humans = [0, 0];
    for (const p of this.players) if (!p.bot) humans[p.team]++;
    const team = humans[0] <= humans[1] ? 0 : 1;
    const slot = this.players.find(p => p.bot && p.team === team);
    if (!slot) return null;
    this.replace(slot, String(name ?? '').trim().slice(0, 24) || 'Pilot', false);
    return slot.id;
  }

  leave(id) {
    const p = this.players[id];
    if (p && !p.bot) this.replace(p, names[id], true);
  }

  input(id, input) {
    const p = this.players[id];
    if (!p || p.bot || !p.alive || this.phase !== 'playing' || !input || typeof input !== 'object') return;
    const old = p.control;
    p.control = {
      forward: limit(number(input.forward, 0), -1, 1), strafe: limit(number(input.strafe, 0), -1, 1),
      yaw: number(input.yaw, old.yaw) % (2 * Math.PI), pitch: limit(number(input.pitch, old.pitch), -1.55, 1.55),
      weapon: [1, 2, 3].includes(input.weapon) ? input.weapon : old.weapon,
      fire: input.fire === true, alt: input.alt === true, jump: old.jump || input.jump === true,
      dodge: old.dodge || (typeof input.dodge === 'string' && Object.hasOwn(dodges, input.dodge) ? input.dodge : null),
    };
  }

  drop(p) {
    const flag = this.flags.find(f => f.carrier === p.id);
    if (!flag) return;
    const floor = floorY(p.x, p.z, p.y);
    if (!Number.isFinite(floor) || p.y < floor - 0.3) Object.assign(flag, homeFlag(flag.team));
    else Object.assign(flag, {state: 'dropped', carrier: null, x: p.x, y: floor, z: p.z, returnAt: this.time + 15});
  }

  damage(p, attacker, amount) {
    if (!p.alive) return;
    p.hp = Math.max(0, p.hp - Math.ceil(amount));
    if (p.hp > 0) return;
    this.drop(p);
    p.alive = false;
    p.deaths++;
    p.respawn = 3;
    p.control = idle(p);
    if (attacker && attacker.id !== p.id) attacker.kills++;
  }

  updateFlags() {
    const living = this.players.filter(p => p.alive);
    // Defenders can recover a drop before a fresh enemy pickup at the same position.
    for (const flag of this.flags) {
      if (flag.state === 'dropped' && (flag.returnAt <= this.time || living.some(p => p.team === flag.team && touches(p, flag)))) {
        Object.assign(flag, homeFlag(flag.team));
      }
      if (flag.state !== 'carried') {
        const thief = living.find(p => p.team !== flag.team && touches(p, flag));
        if (thief) Object.assign(flag, {state: 'carried', carrier: thief.id, returnAt: 0});
      }
      if (flag.state === 'carried') {
        const p = this.players[flag.carrier];
        Object.assign(flag, {x: p.x, y: p.y, z: p.z});
      }
    }
    for (const flag of this.flags) {
      if (flag.state !== 'carried') continue;
      const p = this.players[flag.carrier], own = this.flags[p.team];
      if (own.state !== 'home' || !touches(p, stands[p.team])) continue;
      Object.assign(flag, homeFlag(flag.team));
      p.captures++;
      this.score[p.team]++;
      if (this.score[p.team] === 3) {
        this.phase = 'results';
        this.remaining = 10;
        this.winner = p.team;
        this.finalStandings = this.players.map(({id, name, team, bot, captures, kills, deaths}) =>
          ({id, name, team, bot, captures, kills, deaths}));
        return;
      }
    }
  }

  tick(dt) {
    this.time += dt;
    if (this.phase === 'results') {
      this.remaining -= dt;
      if (this.remaining < 1e-7) this.startRound();
      return;
    }
    this.effects = this.effects.filter(e => e.until > this.time);
    for (const p of this.players) {
      if (!p.alive) {
        p.respawn = Math.max(0, p.respawn - dt);
        if (p.respawn < 1e-7) spawn(p, this.time);
        continue;
      }
      if (p.bot && this.time >= p.thinkAt) {
        p.control = botInput(this, p);
        p.thinkAt = this.time + 0.12 + this.random() * 0.08;
      }
      move(p, p.control, this.time, dt);
      if (p.y < -11) this.damage(p, null, 10000);
    }
    // Rotate priority when two pilots fire lethal hits on the same simulation tick.
    this.firstShooter = (this.firstShooter + 1) % this.players.length;
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[(this.firstShooter + i) % this.players.length];
      if (!p.alive || !p.control.fire && !(p.control.alt && p.weapon === 2)) continue;
      fireWeapon(this, p, p.control.alt && p.weapon === 2);
    }
    stepProjectiles(this, dt);
    this.updateFlags();
  }

  step(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const count = Math.ceil(dt * 30);
    for (let i = 0; i < count; i++) this.tick(dt / count);
  }

  snapshot() {
    return {
      time: this.time, round: this.round, phase: this.phase, remaining: this.remaining,
      winner: this.winner, score: [...this.score], finalStandings: this.finalStandings,
      players: this.players.map(({id, name, team, bot, x, y, z, yaw, pitch, weapon, hp, alive, respawn, captures, kills, deaths, role}) =>
        ({id, name, team, bot, x, y, z, yaw, pitch, weapon, hp, alive, respawn, captures, kills, deaths, role})),
      flags: this.flags.map(({returnAt, ...flag}) => flag),
      projectiles: this.projectiles.map(({dir, expires, ...q}) => q),
      effects: this.effects.filter(e => e.until > this.time).map(({until, ...effect}) => effect),
    };
  }
}
