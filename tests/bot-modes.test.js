import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../game/match.js';
import { botInput } from '../game/bots.js';

test('DM bots fight their own color, TDM bots ignore allies, and the core blocks both', () => {
  for (const mode of ['dm', 'tdm']) {
    const m = new Match(42, {mode, map: 'reactor'});
    for (const p of m.players) p.alive = false;
    for (const item of m.pickups) item.readyAt = 30;
    const [pilot, near, , , far] = m.players;
    Object.assign(pilot, {alive: true, x: 0, y: 0, z: 16});
    Object.assign(near, {alive: true, x: 1, y: 0, z: 12});
    Object.assign(far, {alive: true, x: -3, y: 0, z: 10});
    botInput(m, pilot);
    assert.equal(pilot.targetId, mode === 'dm' ? near.id : far.id);
    near.z = far.z = -16;
    const next = botInput(m, pilot);
    assert.equal(pilot.targetId, null);
    assert.equal(next.fire, false);
  }
});

for (const map of ['spire', 'reactor']) {
  for (const mode of ['dm', 'tdm']) {
    test(`${map} ${mode} bots score, grapple and contest all three supply types`, () => {
      const m = new Match(42, {map, mode});
      const supplies = new Set();
      let hooked = false;
      for (let i = 0; i < 30 * 35; i++) {
        m.step(1 / 30);
        hooked ||= m.players.some(p => p.hook);
        for (const event of m.effects) if (event.kind === 'pickup') supplies.add(event.item);
      }
      assert.ok(m.score.some(score => score > 0));
      assert.ok(hooked);
      assert.deepEqual(supplies, new Set(['health', 'sniper', 'rocket']));
      assert.equal(m.flags.length, 0);
    });
  }
}

test('Reactor bots escort carriers, defend, retrieve and score in a live CTF round', () => {
  const m = new Match(42, {map: 'reactor', mode: 'ctf'});
  const roles = new Set();
  for (let i = 0; i < 30 * 60 && m.phase === 'playing'; i++) {
    m.step(1 / 30);
    if (!m.countdown) for (const p of m.players) roles.add(p.role);
  }
  assert.ok(m.score.some(score => score > 0));
  for (const role of ['attack', 'retrieve', 'defend', 'return', 'escort']) assert.ok(roles.has(role), role);
});

test('a Reactor defender retrieves drops from bridges, galleries, lofts and both crate heights', () => {
  for (const [x, y, z] of [[0, 7.4, -10], [21, 5.4, 16], [-17, 5.4, 0], [14, 4.7, -23.5],
    [5.5, 2.8, -20], [-17.5, 2.3, 13]]) {
    const m = new Match(42, {map: 'reactor', mode: 'ctf'});
    for (const p of m.players) m.join('Pilot ' + p.id);
    m.step(4);
    const defender = m.players[2], flag = m.flags[0];
    Object.assign(defender, {bot: true, x: -8, y: 0, z: 24});
    Object.assign(flag, {state: 'dropped', x, y, z, returnAt: m.time + 15});
    let climbed = false;
    for (let i = 0; i < 60 * 12 && flag.state === 'dropped'; i++) {
      m.step(1 / 60);
      climbed ||= Boolean(y > 4 ? defender.hook : defender.jet);
      assert.ok(defender.alive);
    }
    assert.ok(climbed, `climb to ${x}, ${y}, ${z}`);
    assert.equal(flag.state, 'home', `retrieve at ${x}, ${y}, ${z}`);
  }
});

test('bots recover from knockback over both axes of the Reactor trench', () => {
  for (const [x, z] of [[0, -4.1], [4.1, 0]]) {
    const m = new Match(42, {map: 'reactor', mode: 'tdm'});
    m.step(3);
    const p = m.players[0];
    Object.assign(p, {x, y: -.2, z, grounded: false, vy: -5});
    m.step(.2);
    assert.ok(p.alive);
    assert.ok(Number.isFinite(m.arena.groundY(p.x, p.z)));
    assert.ok(p.y > 0);
  }
});

test('TDM teammates split routes and leave a contested opening grapple to the pilot',()=>{
  const m=new Match(42,{map:'reactor',mode:'tdm'});
  const id=m.join('Vulcan',2);
  m.step(3);
  const hero=m.players[id];
  for(let t=0;t<106;t++){
    if(t===22)m.input(id,{grapple:true,pitch:.49,yaw:-.561,weapon:2});
    m.step(1/60);
    assert.ok(!m.players.some(p=>p.bot&&p.team===hero.team&&p.hook?.x===0&&p.hook.z===10));
  }
  assert.ok(hero.inventory.includes(1));
  assert.equal(hero.y,7.4);
  m.input(id,{weapon:1});
  m.step(1/60);
  assert.equal(hero.weapon,1);
});
