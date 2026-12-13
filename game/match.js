import { move, dodges } from '../shared/movement.js';
import { arenaFor } from '../shared/arena.js';
import { rules, styles, styleFor, difficultyFor, RESPAWN_SECONDS } from '../shared/rules.js';
import { fireWeapon, stepProjectiles } from './combat.js';
import { botInput, botProfiles } from './bots.js';

const warnings = [[60,'minute'],[30,'thirty'],[10,'ten']];
const chains = [null, null, 'doubleKill', 'tripleKill', 'quadKill', 'pentaKill', 'annihilation'];
const sprees = ['spree', 'rampage', 'dominating', 'unstoppable'];

const names = ['Rook', 'Vega', 'Kite', 'Flint', 'Mica', 'Nova', 'Lark', 'Onyx'];
const limit = (n, low, high) => Math.max(low, Math.min(high, n));
const number = (n, fallback) => typeof n === 'number' && Number.isFinite(n) ? n : fallback;
const homeFlag = (arena, team) => ({team, state: 'home', carrier: null, ...arena.stands[team], returnAt: 0});
const idle = p => ({forward: 0, strafe: 0, yaw: p.yaw, pitch: 0, weapon: p.weapon, fire: false, alt: false, jump: false, dodge: null});

function spawn(p, match) {
  const now = match.time;
  const {x, y, z, yaw} = match.spawnPoint(p);
  const grace = botProfiles[match.difficulty].grace;
  Object.assign(p, {
    botGraceUntil: p.bot || !grace ? 0 : now + match.countdown + grace,
    x, y, z, yaw, pitch: 0, hp: 100, alive: true, respawn: 0, weapon: 2,
    vx: 0, vy: 0, vz: 0, grounded: true, airJump: true, airDash: true, ack: 0, graceUntil: 0, dodgeUntil: 0, nextDodge: 0, padReady: 0,
    fuel: 1, exhausted: false, jet: false, hook: null, hookReady: 0, hookUntil: 0, hookHeld: false,
    wallReady: 0, jumpAt: 0, inventory: [2],
    lastFrag: -Infinity, chain: 0, spree: 0,
    readyToFire: now + 0.15, thinkAt: now + (p.id % 4) * 0.035, targetId: null, reactAt: now,
    side: (p.id + p.team) % 2 === 0 ? -1 : 1, role: p.bot ? 'attack' : 'human',
  });
  p.control = idle(p);
}

const touches = (p, flag) => Math.hypot(p.x - flag.x, p.z - flag.z) <= 1.55 &&
  Math.abs(p.y - flag.y) <= 2;

export class Match {
  constructor(seed = Math.floor(Math.random() * 0x100000000), {map, mode, difficulty} = {}) {
    this.seed = seed >>> 0;
    this.map = map === 'reactor' ? 'reactor' : 'spire';
    this.arena = arenaFor(this.map);
    this.mode = typeof mode === 'string' && Object.hasOwn(rules, mode) ? mode : 'ctf';
    this.difficulty = difficultyFor(difficulty);
    this.limit = rules[this.mode].limit;
    this.time = 0;
    this.round = 0;
    this.nextId = 1;
    this.firstShooter = 0;
    this.callId = 0;
    this.players = names.map((name, id) => ({id, name, team: id < 4 ? 0 : 1, style: styleFor(id), bot: true}));
    this.startRound();
  }

  random() {
    this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
    return this.seed / 0x100000000;
  }

  // In free-for-all the two paint colors convey no alliance.
  enemies(a, b) {
    return a.id !== b.id && (this.mode === 'dm' || a.team !== b.team);
  }

  spawnPoint(p) {
    const solo = this.mode === 'dm';
    const spots = solo ? this.arena.dmSpawns : this.arena.teamSpawns;
    // Four mirrored starts per end, even when the respawn pool is larger.
    if (this.countdown || this.mode === 'ctf') return spots[p.team * (spots.length / 2) + p.id % 4];

    // Rank legal pads by clearance and exposure. Team play keeps home
    // spawns, while solo players can re-enter from either end of the map.
    const count = solo ? spots.length : 4;
    let safest = -Infinity, point;
    for (let i = 0; i < count; i++) {
      const slot = (i + p.id + p.deaths) % count;
      const at = spots[solo ? slot : slot + p.team * 4];
      const eye = {x: at.x, y: at.y + 1.55, z: at.z};
      let nearest = 30, penalty = 0;
      for (const other of this.players) {
        if (!other.alive || other === p) continue;
        const d = Math.hypot(other.x - at.x, other.y - at.y, other.z - at.z);
        if (d < 1.5) penalty += 100;
        if (!this.enemies(p, other)) continue;
        nearest = Math.min(d, nearest);
        if (d < 30 && this.arena.visible(eye, {x: other.x, y: other.y + 1.55, z: other.z}))
          penalty += 6;
      }
      const safety = nearest - penalty;
      if (safety > safest) { safest = safety; point = at; }
    }
    return point;
  }

  startRound() {
    this.round++;
    this.phase = 'playing';
    this.winner = null;
    this.finalStandings = null;
    this.remaining = 0;
    this.score = this.mode === 'dm' ? this.players.map(() => 0) : [0, 0];
    this.clock = rules[this.mode].seconds;
    this.countdown = 3;
    this.overtime = false;
    this.firstBlood = false;
    this.calls = [];
    this.announce('three');
    this.flags = this.mode === 'ctf' ? [homeFlag(this.arena, 0), homeFlag(this.arena, 1)] : [];
    this.pickups = this.arena.supplies.map((item,id)=>({...item,id,readyAt:0}));
    this.projectiles = [];
    this.effects = [];
    for (const p of this.players) {
      Object.assign(p, {kills: 0, deaths: 0, captures: 0});
      spawn(p, this);
    }
  }

  replace(p, name, bot, style) {
    this.drop(p);
    // A replacement gets a fresh life. Its predecessor's airborne shots leave with them.
    this.projectiles = this.projectiles.filter(q => q.owner !== p.id);
    if (!Number.isInteger(style) || style < 0 || style >= styles.length) style = styleFor(p.id);
    // An entrant starts from zero. Completed standings and accumulated team
    // points remain attributable to the players who earned them.
    Object.assign(p, {name, bot, style, kills: 0, deaths: 0, captures: 0});
    spawn(p, this);
    if (this.mode === 'dm' && this.phase === 'playing') {
      this.score[p.id] = 0;
      // Replacing a tied leader in sudden death can leave a sole winner.
      if (this.overtime) this.resolveClock();
    }
  }

  join(name, style) {
    const humans = [0, 0];
    for (const p of this.players) if (!p.bot) humans[p.team]++;
    const team = humans[0] <= humans[1] ? 0 : 1;
    const slot = this.players.find(p => p.bot && p.team === team);
    if (!slot) return null;
    this.replace(slot, String(name ?? '').trim().slice(0, 24) || 'Pilot', false, style);
    return slot.id;
  }

  leave(id) {
    const p = this.players[id];
    if (p && !p.bot) this.replace(p, names[id], true);
  }

  input(id, input) {
    const p = this.players[id];
    if (!p || p.bot || !p.alive || this.countdown || this.phase !== 'playing' || !input || typeof input !== 'object') return;
    const old = p.control;
    if (Number.isSafeInteger(input.seq)) p.ack = input.seq;
    p.control = {
      forward: limit(number(input.forward, 0), -1, 1), strafe: limit(number(input.strafe, 0), -1, 1),
      yaw: number(input.yaw, old.yaw) % (2 * Math.PI), pitch: limit(number(input.pitch, old.pitch), -1.55, 1.55),
      jet: input.jet === true, grapple: input.grapple === true,
      weapon: p.inventory.includes(input.weapon) ? input.weapon : old.weapon,
      fire: input.fire === true, alt: input.alt === true, jump: old.jump || input.jump === true,
      dodge: old.dodge || (typeof input.dodge === 'string' && (input.dodge === 'dash' || Object.hasOwn(dodges, input.dodge)) ? input.dodge : null),
    };
  }

  // A short history keeps even same-tick flag transitions intact across snapshots.
  announce(kind, scope = {}) {
    this.calls.push({id: ++this.callId, at: this.time, kind, ...scope});
  }

  finish(winner) {
    this.phase = 'results';
    this.remaining = 10;
    this.winner = winner;
    this.announce('result', this.mode === 'dm' ? {leader: winner} : {team: winner});
    this.finalStandings = this.players.map(({id, name, team, bot, style, captures, kills, deaths}) =>
      ({id, name, team, bot, style, captures, kills, deaths}));
  }

  resolveClock() {
    const high = Math.max(...this.score);
    const leader = this.score.indexOf(high);
    if (leader === this.score.lastIndexOf(high)) this.finish(leader);
    else if (!this.overtime) {
      this.overtime = true;
      this.announce('overtime');
    }
  }

  scoreFrag(attacker) {
    const solo = this.mode === 'dm';
    const index = solo ? attacker.id : attacker.team;
    const high = Math.max(...this.score);
    const value = ++this.score[index];
    // In an eight-way game an overtime kill by a trailing player can
    // leave the top score tied, even after the shooter joins the leaders.
    if (value <= high) return;
    if (value >= this.limit || this.overtime) return this.finish(index);
    if (!this.score.includes(high)) return; // The scorer already held the sole lead.
    if (solo) {
      const overtaken = this.players.filter(p => this.score[p.id] === high).map(p => p.id);
      this.announce('leadChange', {leader: index, overtaken});
    } else this.announce('leadChange', {team: index});
  }

  frag(attacker, headshot) {
    if (!this.firstBlood) {
      this.firstBlood = true;
      this.announce('blood');
    }
    const owner = {player: attacker.id};
    if (headshot) this.announce('headshot', owner);
    if (!attacker.alive) return;
    attacker.chain = this.time - attacker.lastFrag <= 3 + 1e-8 ? attacker.chain + 1 : 1;
    attacker.lastFrag = this.time;
    attacker.spree++;
    if (attacker.chain >= 2) this.announce(chains[Math.min(6, attacker.chain)], owner);
    if (attacker.spree % 5 === 0) this.announce(sprees[Math.min(3, attacker.spree / 5 - 1)], owner);
  }

  drop(p) {
    const flag = this.flags.find(f => f.carrier === p.id);
    if (!flag) return;
    this.announce('Dropped', {flag: flag.team});
    const floor = this.arena.floorY(p.x, p.z, p.y);
    if (!Number.isFinite(floor) || p.y < floor - 0.3) {
      Object.assign(flag, homeFlag(this.arena, flag.team));
      this.announce('Returned', {flag: flag.team});
    } else Object.assign(flag, {state: 'dropped', carrier: null, x: p.x, y: floor, z: p.z, returnAt: this.time + 15});
  }

  damage(p, attacker, amount, headshot = false) {
    if (this.phase !== 'playing' || !p.alive) return;
    const dealt = Math.min(p.hp, Math.ceil(amount));
    if (dealt <= 0) return;
    p.hp -= dealt;
    if (attacker) {
      this.effects.push({id: this.nextId++, kind: 'impact', owner: attacker.id, victim: p.id,
        team: p.team, amount: dealt, lethal: !p.hp, x: p.x, y: p.y + 1.1, z: p.z, until: this.time + .3});
    }
    if (p.hp > 0) return;
    this.drop(p);
    p.alive = false;
    p.deaths++;
    p.respawn = RESPAWN_SECONDS;
    p.control = idle(p);
    if (attacker && this.enemies(attacker, p)) {
      attacker.kills++;
      this.frag(attacker, headshot);
      if (attacker.alive) attacker.hp = Math.min(100, attacker.hp + 25);
      if (this.mode !== 'ctf') this.scoreFrag(attacker);
    }
  }

  collect(p) {
    for (const item of this.pickups) {
      if (item.readyAt > this.time+1e-8 || Math.abs(p.y-item.y)>1.25 ||
          Math.hypot(p.x-item.x,p.z-item.z)>1.38) continue;
      const before=p.hp;
      if (item.kind==='health') {
        if (p.hp>=100) continue;
        p.hp=Math.min(100,p.hp+40);
      } else {
        const slot=item.kind==='sniper'?1:3;
        if (p.inventory.includes(slot)) continue;
        p.inventory.push(slot);
      }
      item.readyAt=this.time+15;
      this.effects.push({kind:'pickup', gain:p.hp-before, item:item.kind, owner:p.id, id:this.nextId++,
        x:item.x, y:item.y+.9, z:item.z, until:this.time+.42});
    }
  }

  updateFlags() {
    const living = this.players.filter(p => p.alive);
    // Defenders can recover a drop before a fresh enemy pickup at the same position.
    for (const flag of this.flags) {
      if (flag.state === 'dropped' && (flag.returnAt <= this.time || living.some(p => p.team === flag.team && touches(p, flag)))) {
        Object.assign(flag, homeFlag(this.arena, flag.team));
        this.announce('Returned', {flag: flag.team});
      }
      if (flag.state !== 'carried') {
        const thief = living.find(p => p.team !== flag.team && touches(p, flag));
        if (thief) {
          thief.botGraceUntil = 0;
          Object.assign(flag, {state: 'carried', carrier: thief.id, returnAt: 0});
          this.announce('Taken', {flag: flag.team});
        }
      }
      if (flag.state === 'carried') {
        const p = this.players[flag.carrier];
        Object.assign(flag, {x: p.x, y: p.y, z: p.z});
      }
    }
    for (const flag of this.flags) {
      if (flag.state !== 'carried') continue;
      const p = this.players[flag.carrier], own = this.flags[p.team];
      if (own.state !== 'home' || !touches(p, this.arena.stands[p.team])) continue;
      Object.assign(flag, homeFlag(this.arena, flag.team));
      p.captures++;
      this.score[p.team]++;
      this.announce('Captured', {flag: flag.team});
      if (this.score[p.team] === this.limit || this.overtime) {
        this.finish(p.team);
        return;
      }
      if (this.score[p.team] === this.score[flag.team]+1) this.announce('leadChange', {team:p.team});
    }
  }

  tick(dt) {
    this.time += dt;
    this.calls = this.calls.filter(call => this.time - call.at < 3);
    if (this.phase === 'results') {
      this.remaining -= dt;
      if (this.remaining < 1e-7) this.startRound();
      return;
    }
    if (this.countdown > 0) {
      const was = Math.ceil(this.countdown);
      this.countdown = Math.max(0, this.countdown - dt);
      if (Math.abs(this.countdown - Math.round(this.countdown)) < 1e-8)
        this.countdown = Math.round(this.countdown);
      if (Math.ceil(this.countdown) !== was)
        this.announce(['start','one','two'][Math.ceil(this.countdown)]);
      return;
    }
    this.effects = this.effects.filter(e => e.until > this.time);
    for (const p of this.players) {
      if (!p.alive) {
        p.respawn = Math.max(0, p.respawn - dt);
        if (p.respawn < 1e-7) spawn(p, this);
        continue;
      }
      if (p.bot && this.time >= p.thinkAt) {
        p.control = botInput(this, p);
        p.thinkAt = this.time + 0.12 + this.random() * 0.08;
      }
      if (!p.inventory.includes(p.control.weapon)) p.control.weapon = 2;
      move(p, p.control, this.time, dt, this.arena);
      this.collect(p);
      p.control.jump = false;
      p.control.dodge = null;
      if (p.y < this.arena.killY) this.damage(p, null, 10000);
    }
    // Rotate priority when two pilots fire lethal hits on the same simulation tick.
    this.firstShooter = (this.firstShooter + 1) % this.players.length;
    for (let i = 0; i < this.players.length; i++) {
      const p = this.players[(this.firstShooter + i) % this.players.length];
      const alternate = p.control.alt && p.weapon !== 1;
      if (p.alive && (p.control.fire || alternate)) fireWeapon(this, p, alternate);
      if (this.phase === 'results') return;
    }
    stepProjectiles(this, dt);
    if (this.mode === 'ctf') this.updateFlags();
    if (this.phase !== 'playing' || this.overtime) return;
    const was = this.clock;
    this.clock = Math.max(0, this.clock - dt);
    for (const [seconds,kind] of warnings) {
      if (was > seconds + 1e-8 && this.clock <= seconds + 1e-8) this.announce(kind);
    }
    if (this.clock < 1e-8) {
      this.clock = 0;
      this.resolveClock();
    }
  }

  step(dt) {
    if (!Number.isFinite(dt) || dt <= 0) return;
    const count = Math.ceil(dt * 30);
    for (let i = 0; i < count; i++) this.tick(dt / count);
  }

  snapshot() {
    return {
      map: this.map, mode: this.mode, difficulty: this.difficulty, limit: this.limit,
      time: this.time, round: this.round, phase: this.phase, remaining: this.remaining,
      calls: [...this.calls], clock: this.clock, countdown: this.countdown, overtime: this.overtime,
      winner: this.winner, score: [...this.score], finalStandings: this.finalStandings,
      players: this.players.map(p => ({
        id: p.id, name: p.name, team: p.team, style: p.style, bot: p.bot, role: p.role,
        x: p.x, y: p.y, z: p.z, yaw: p.yaw, pitch: p.pitch, weapon: p.weapon,
        hp: p.hp, alive: p.alive, respawn: p.respawn, captures: p.captures, kills: p.kills, deaths: p.deaths,
        botGraceUntil: p.bot ? undefined : p.botGraceUntil,
        inventory: [...p.inventory], fuel:p.fuel, exhausted:p.exhausted, jet:p.jet, hook:p.hook, hookHeld:p.hookHeld,
        hookReady:p.hookReady, hookUntil:p.hookUntil, wallReady:p.wallReady, jumpAt:p.jumpAt,
        vx: p.vx, vy: p.vy, vz: p.vz, grounded: p.grounded, airJump: p.airJump, airDash: p.airDash,
        graceUntil: p.graceUntil, dodgeUntil: p.dodgeUntil, nextDodge: p.nextDodge, padReady: p.padReady, ack: p.ack,
      })),
      pickups: this.pickups.map(item=>({...item,available:item.readyAt<=this.time+1e-8})),
      flags: this.flags.map(({returnAt, ...flag}) => flag),
      projectiles: this.projectiles.map(({dir, expires, ...q}) => q),
      effects: this.effects.filter(e => e.until > this.time).map(({until, ...effect}) => effect),
    };
  }
}
