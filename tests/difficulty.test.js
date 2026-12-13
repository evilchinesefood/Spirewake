import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../game/match.js';
import {RESPAWN_SECONDS} from '../shared/rules.js';
import {botInput} from '../game/bots.js';
import {fireWeapon, stepProjectiles} from '../game/combat.js';

function duel(difficulty, mode = 'tdm') {
  const m = new Match(35, {map: 'reactor', mode, difficulty});
  const pilot = m.players[m.join('Pilot')];
  const bot = m.players[4];
  m.pickups = [];
  for (const p of m.players) {
    if (p !== pilot && p !== bot) Object.assign(p, {alive: false, respawn: 60});
  }
  m.step(3);
  Object.assign(bot, {x: 0, y: 0, z: 16, yaw: 0, pitch: 0});
  Object.assign(pilot, {x: 0, y: 0, z: 10});
  return {m, pilot, bot};
}

test('the opening countdown does not spend bot protection, which renews on respawn', () => {
  for (const [difficulty, duration] of [[undefined, 2.5], ['normal', 1.3], ['hard', 0]]) {
    const {m, pilot, bot} = duel(difficulty);
    const remaining = () => Math.max(0, m.snapshot().players[pilot.id].botGraceUntil - m.time);
    assert.ok(Math.abs(remaining() - duration) < 1e-6);
    assert.equal(bot.botGraceUntil, 0);
    if (duration) {
      m.time += duration - .01;
      botInput(m, bot);
      assert.equal(bot.targetId, null);
      m.time += .02;
    }
    botInput(m, bot);
    assert.equal(bot.targetId, pilot.id);
    m.damage(pilot, null, 100);
    m.step(RESPAWN_SECONDS);
    assert.ok(pilot.alive);
    assert.ok(Math.abs(remaining() - duration) < 1e-6);
  }
});

test('spawn protection blocks stray bot shots and blast impulse but never human fire', () => {
  const {m, pilot, bot} = duel('easy');
  fireWeapon(m, bot, false);
  assert.equal(pilot.hp, 100);
  m.projectiles.push({kind:'rocket', owner:bot.id, x:0, y:.2, z:10, dir:{x:0,y:-1,z:0}, expires:m.time + 2});
  stepProjectiles(m, 1/60);
  assert.ok(m.effects.some(e => e.kind === 'blast'));
  assert.equal(pilot.hp, 100);
  assert.ok(pilot.grounded);
  Object.assign(bot, {bot:false, readyToFire:m.time});
  fireWeapon(m, bot, false);
  assert.equal(pilot.hp, 64);
});

test('firing and taking a flag end protection, while merely aiming does not', () => {
  const {m, pilot, bot} = duel('easy');
  pilot.weapon = 1;
  fireWeapon(m, pilot, true);
  assert.ok(pilot.botGraceUntil > m.time);
  pilot.weapon = 2;
  fireWeapon(m, pilot, true);
  assert.equal(pilot.botGraceUntil, 0);
  fireWeapon(m, bot, false);
  assert.ok(pilot.hp < 100);
  const ctf = duel('normal', 'ctf');
  Object.assign(ctf.pilot, ctf.m.arena.stands[1]);
  ctf.m.updateFlags();
  assert.equal(ctf.m.flags[1].carrier, ctf.pilot.id);
  assert.equal(ctf.pilot.botGraceUntil, 0);
});

test('easier bots give a pilot time to react, space shots and avoid close rocket attacks', () => {
  const delays = [];
  for (const difficulty of ['easy', 'normal', 'hard']) {
    const {m, pilot, bot} = duel(difficulty);
    m.time = 6;
    m.random = () => 0;
    bot.inventory.push(3);
    const first = botInput(m, bot);
    assert.equal(bot.targetId, pilot.id);
    assert.equal(first.fire, false);
    assert.equal(first.weapon, difficulty === 'hard' ? 3 : 2);
    delays.push(bot.reactAt - m.time);
    m.time = bot.reactAt + .01;
    assert.ok(botInput(m, bot).fire);
    m.time += .3;
    assert.equal(botInput(m, bot).fire, difficulty === 'hard');
  }
  assert.ok(delays[0] > delays[1] && delays[1] > delays[2]);
});

test('Easy bots spread out their fire when a nearby teammate is already targeting a pilot', () => {
  const {m, pilot, bot} = duel('easy');
  m.time = 6;
  const [other, ally] = [m.players[1], m.players[5]];
  Object.assign(other, {alive:true, x:4, y:0, z:10});
  Object.assign(ally, {alive:true, targetId:pilot.id});
  botInput(m, bot);
  assert.equal(bot.targetId, other.id);
  ally.targetId = null;
  bot.targetId = null;
  botInput(m, bot);
  assert.equal(bot.targetId, pilot.id);
});

test('Easy starts both teams with two defenders and keeps the chosen level on rematch', () => {
  for (const difficulty of ['easy', 'normal', 'hard']) {
    const m = new Match(11, {difficulty});
    m.join('Pilot');
    for (let round = 1; round <= 2; round++) {
      if (round > 1) m.startRound();
      m.step(3.2);
      assert.equal(m.snapshot().difficulty, difficulty);
      for (const team of [0, 1]) {
        const guards = m.players.filter(p => p.team === team && p.role === 'defend');
        assert.equal(guards.length, difficulty === 'easy' ? 2 : 1);
      }
    }
  }
});
