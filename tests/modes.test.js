import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../game/match.js';
import { lineFor } from '../public/announcer.js';
import { styleFor, RESPAWN_SECONDS } from '../shared/rules.js';
import { bodyHeight, radius } from '../shared/movement.js';

const tick = 1 / 60;
function room(mode, map = 'spire') {
  const m = new Match(82, {mode, map});
  for (let i = 0; i < 8; i++) m.join('Pilot ' + i, i % 3);
  m.step(3.2);
  return m;
}

for (const map of ['spire', 'reactor']) {
  for (const [mode, limit, seconds] of [['ctf', 3, 180], ['dm', 20, 300], ['tdm', 40, 360]]) {
    test(map + ' / ' + mode + ' starts eight players on distinct, walkable spawns', () => {
      const m = new Match(4, {mode, map});
      const s = m.snapshot();
      assert.deepEqual([s.map, s.mode, s.limit, s.clock], [map, mode, limit, seconds]);
      assert.equal(s.score.length, mode === 'dm' ? 8 : 2);
      assert.equal(s.flags.length, mode === 'ctf' ? 2 : 0);
      assert.equal(s.pickups.length, m.arena.supplies.length);
      const positions = new Set();
      for (const p of s.players) {
        positions.add([p.x, p.y, p.z].join(','));
        assert.ok(Number.isFinite(p.yaw));
        assert.equal(p.y, m.arena.floorY(p.x, p.z, p.y));
        assert.ok(!m.arena.walls.some(w => p.x > w.x0 - radius && p.x < w.x1 + radius &&
          p.z > w.z0 - radius && p.z < w.z1 + radius && p.y < w.y1 && p.y + bodyHeight > w.y0),
          'Spawn clear of cover at ' + [p.x, p.y, p.z]);
        assert.deepEqual(p.inventory, [2]);
        assert.equal(p.style, styleFor(p.id));
      }
      assert.equal(positions.size, 8);
    });
  }
}

test('a human and a bot both stay eliminated for exactly five seconds in every mode', () => {
  for (const mode of ['ctf','dm','tdm']) for (const map of ['spire','reactor']) {
    const m=room(mode,map);
    m.leave(4);
    const human=m.players[0], bot=m.players[4];
    for (const p of [human,bot]) m.damage(p,null,100);
    for (let i=0;i<5*60;i++) {
      for (const p of [human,bot]) {
        assert.equal(p.alive,false);
        assert.ok(Math.abs(p.respawn-(5-i/60))<1e-7);
      }
      m.input(human.id,{forward:1,fire:true,jump:true});
      m.step(tick);
    }
    for (const p of [human,bot]) {
      assert.ok(p.alive);
      assert.equal(p.respawn,0);
      assert.equal(p.hp,100);
      assert.equal(p.deaths,1);
      assert.equal(p.control.fire,false);
    }
  }
});

test('Reactor CTF uses its own stands, return position and capture score', () => {
  const m = room('ctf', 'reactor');
  const pilot = m.players[0];
  const [home, away] = m.arena.stands;
  for (let i = 1; i <= 3; i++) {
    Object.assign(pilot, away);
    m.step(tick);
    assert.equal(m.flags[1].carrier, pilot.id);
    Object.assign(pilot, home);
    m.step(tick);
    assert.equal(m.flags[1].z, away.z);
    assert.equal(m.flags[1].state, 'home');
    assert.deepEqual(m.score, [i, 0]);
  }
  assert.equal(m.winner, pilot.team);
});

test('DM hitscan and splash can hit a pilot of either color, team modes protect allies', () => {
  for (const mode of ['ctf', 'tdm', 'dm']) {
    for (const weapon of [2, 3]) {
      const m = room(mode);
      for (const p of m.players) Object.assign(p, {x: 5, y: 0, z: 33});
      const [shooter, sameColor, splash, , oppositeColor] = m.players;
      Object.assign(shooter, {x: 0, z: 33, inventory: [2, 3]});
      Object.assign(sameColor, {x: 0, z: 28, hp: 35});
      Object.assign(splash, {x: 2, z: 28});
      Object.assign(oppositeColor, {x: 0, z: 26, hp: 35});
      m.input(0, {weapon, fire: true, yaw: 0, pitch: 0});
      m.step(.25);
      assert.equal(sameColor.alive, mode !== 'dm');
      if (weapon === 3) assert.equal(splash.hp < 100, mode === 'dm');
      if (mode !== 'dm') assert.equal(oppositeColor.alive, false);
      assert.equal(m.score[0], mode === 'ctf' ? 0 : shooter.kills);
      assert.equal(m.calls.filter(c => c.kind === 'blood').length, 1);
    }
  }
});

for (const mode of ['dm', 'tdm']) {
  test(mode + ' counts frags once, freezes the winner, resets for a rematch and retains suits', () => {
    const m = room(mode, 'reactor');
    const attacker = m.players[7], victim = m.players[2];
    const index = mode === 'dm' ? attacker.id : attacker.team;
    const styles = m.players.map(p => p.style);
    const duration = mode === 'dm' ? 300 : 360;
    for (let i = 1; i <= m.limit; i++) {
      m.damage(victim, attacker, 100);
      m.damage(victim, attacker, 100);
      assert.equal(m.score[index], i);
      if (i < m.limit) m.step(RESPAWN_SECONDS);
    }
    assert.equal(m.phase, 'results');
    assert.equal(m.winner, index);
    assert.equal(lineFor(m.calls.at(-1), attacker), 'win');
    assert.equal(lineFor(m.calls.at(-1), victim), 'loss');
    assert.equal(lineFor(m.calls.at(-1), m.players[6]), mode === 'dm' ? 'loss' : 'win');
    assert.deepEqual(m.flags, []);
    m.damage(m.players[1], attacker, 100);
    assert.equal(m.score[index], m.limit);
    assert.equal(m.players[1].alive, true);
    const result = m.snapshot().finalStandings[7];
    m.leave(7);
    assert.equal(m.join('Relief', 0), 7);
    assert.equal(m.score[index], m.limit);
    assert.deepEqual(m.snapshot().finalStandings[7], result);
    assert.equal(result.kills, m.limit);
    assert.equal(result.style, styles[7]);
    m.step(10);
    assert.equal(m.phase, 'playing');
    assert.equal(m.overtime, false);
    assert.equal(m.clock, duration);
    assert.equal(m.countdown, 3);
    assert.ok(m.score.every(x => x === 0));
    assert.equal(m.players[7].style, 0);
    assert.deepEqual(m.players.slice(0, 7).map(p => p.style), styles.slice(0, 7));
  });

  test(mode + ' awards a clock win, and tied leaders go to sudden death', () => {
    const timed = room(mode);
    timed.clock = .02;
    timed.damage(timed.players[0], timed.players[6], 100);
    timed.step(.04);
    assert.equal(timed.winner, mode === 'dm' ? 6 : 1);
    const m = room(mode);
    m.clock = 10 + tick;
    m.damage(m.players[1], m.players[6], 100);
    m.damage(m.players[4], m.players[2], 100);
    m.step(.1);
    assert.equal(m.calls.filter(c => c.kind === 'ten').length, 1);
    m.step(10);
    assert.ok(m.overtime);
    assert.equal(m.calls.at(-1).kind, 'overtime');
    if (mode === 'dm') {
      m.damage(m.players[3], m.players[0], 100);
      assert.equal(m.phase, 'playing', 'a new tie for first is still sudden death');
    }
    m.damage(m.players[5], m.players[2], 100);
    assert.equal(m.winner, mode === 'dm' ? 2 : 0);
    assert.equal(m.remaining, 10);
  });

  test(mode + ' gives no points for falls or suicides and clears individual stats on replacement', () => {
    const m = room(mode);
    const [pilot, ally, , , enemy] = m.players;
    m.damage(pilot, pilot, 100);
    ally.y = m.arena.killY - 1;
    m.step(tick);
    assert.equal(ally.deaths, 1);
    assert.ok(m.score.every(x => x === 0));
    m.step(RESPAWN_SECONDS);
    m.damage(enemy, pilot, 100);
    assert.equal(m.score[0], 1);
    m.leave(0);
    assert.equal(m.players[0].style, styleFor(0));
    assert.equal(m.join('New', 2), 0);
    assert.equal(pilot.kills, 0);
    assert.equal(pilot.style, 2);
    assert.equal(m.score[0], mode === 'dm' ? 0 : 1);
  });
}

test('replacing a tied solo leader in overtime can resolve the tie', () => {
  const m = room('dm');
  m.damage(m.players[1], m.players[0], 100);
  m.damage(m.players[2], m.players[3], 100);
  m.clock = tick;
  m.step(tick);
  m.leave(2);
  assert.equal(m.phase, 'playing');
  assert.equal(m.calls.filter(c => c.kind === 'overtime').length, 1);
  m.leave(3);
  assert.equal(m.phase, 'results');
  assert.equal(m.winner, 0);
  assert.equal(m.finalStandings[3].kills, 0);
  assert.equal(m.score[3], 0);
});

test('the solo announcer tracks individual lead changes, including slot zero', () => {
  const m = room('dm');
  const [a, b, c, d, e, f] = m.players;
  m.damage(c, a, 100);
  assert.equal(lineFor(m.calls.at(-1), a), 'lead');
  m.damage(d, a, 100);
  m.damage(e, b, 100);
  m.damage(f, b, 100);
  assert.equal(m.calls.filter(call => call.kind === 'leadChange').length, 1);
  m.damage(m.players[6], b, 100);
  assert.equal(lineFor(m.calls.at(-1), b), 'lead');
  assert.equal(lineFor(m.calls.at(-1), a), 'behind');
  assert.equal(lineFor(m.calls.at(-1), c), null);
});

test('suit selection is cosmetic, validated at join, and survives a death', () => {
  const m = new Match(4, {mode: 'constructor', map: 'void'});
  assert.equal(m.mode, 'ctf');
  assert.equal(m.map, 'spire');
  const chosen = m.join('Pilot', 2);
  for (const style of [-1, .5, 3, null, '1', {}]) {
    const id = m.join('Other', style);
    assert.equal(m.players[id].style, styleFor(id));
  }
  m.join('Final');
  m.step(3.1);
  m.input(chosen, {style: 1, hp: 999, inventory: [1, 2, 3]});
  const pilot = m.players[chosen];
  assert.deepEqual(pilot.inventory, [2]);
  assert.equal(pilot.hp, 100);
  m.damage(pilot, null, 100);
  m.step(RESPAWN_SECONDS);
  assert.equal(m.snapshot().players[chosen].style, 2);
  assert.equal(pilot.alive, true);
});
