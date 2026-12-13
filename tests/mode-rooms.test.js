import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {WebSocket} from 'ws';
import {createGameServer} from '../server.js';
import {styleFor} from '../shared/rules.js';

function stateOf(peer, ready = () => true) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      peer.off('message', check);
      reject(new Error('Timed out waiting for match state'));
    }, 3000);
    function check(data) {
      const packet = JSON.parse(data);
      if (packet.type !== 'state' || !ready(packet.state)) return;
      clearTimeout(timer);
      peer.off('message', check);
      resolve(packet.state);
    }
    peer.on('message', check);
  });
}

test('room owner selects rules, peers pick independent suits, concurrent maps stay isolated', async t => {
  const server = createGameServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = '127.0.0.1:' + server.address().port;
  const peers = [];
  t.after(async () => {
    await Promise.all(peers.filter(p => p.readyState !== WebSocket.CLOSED).map(p => {
      const closed = once(p, 'close');
      p.terminate();
      return closed;
    }));
    await new Promise(done => server.close(done));
  });

  function connect(room, settings) {
    const peer = new WebSocket('ws://' + address + '/socket?' + new URLSearchParams({room, ...settings}));
    peers.push(peer);
    return peer;
  }
  const humans = s => s.players.filter(p => !p.bot);
  const host = connect('arena1', {name: 'Host', difficulty: 'normal', mode: 'dm', map: 'reactor', style: 2});
  const welcome = once(host, 'message');
  const initial = stateOf(host);
  const first = JSON.parse((await welcome)[0]);
  assert.deepEqual(first, {type: 'welcome', room: 'ARENA1', id: 0});
  const a = await initial;
  assert.equal(a.players[0].style, 2);
  assert.deepEqual([a.map, a.mode, a.limit, a.flags.length, a.score.length], ['reactor', 'dm', 20, 0, 8]);
  const joining = connect('ARENA1', {name: 'Guest', difficulty: 'hard', mode: 'ctf', map: 'spire', style: 1});
  const b = await stateOf(joining);
  assert.deepEqual([b.map, b.mode, b.limit], ['reactor', 'dm', 20]);
  const roster = s => humans(s).map(p => [p.id, p.name, p.style]);
  assert.deepEqual(roster(b), [[0, 'Host', 2], [4, 'Guest', 1]]);
  assert.deepEqual(roster(await stateOf(host, s => humans(s).length === 2)), roster(b));

  const team = connect('ARENA2', {name: 'Team', mode: 'tdm', map: 'spire', style: 0});
  const c = await stateOf(team);
  assert.deepEqual([c.map, c.mode, c.limit, c.flags.length, c.score.length], ['spire', 'tdm', 40, 0, 2]);
  assert.equal(humans(c).length, 1);
  assert.notDeepEqual(c.pickups.map(p => [p.x, p.z]), a.pickups.map(p => [p.x, p.z]));
  const defaults = await stateOf(connect('ARENA3', {mode: 'other', difficulty: 'constructor', map: 'other', style: '1.5'}));
  assert.deepEqual([defaults.map, defaults.mode, defaults.limit, defaults.flags.length], ['spire', 'ctf', 3, 2]);
  assert.equal(humans(defaults)[0].style, styleFor(0));

  host.close();
  const solo = await stateOf(joining, s => humans(s).length === 1);
  assert.equal(solo.players[0].style, styleFor(0));
  const d = await stateOf(connect('ARENA1', {name: 'Next', style: 2}));
  assert.deepEqual([d.map, d.mode, d.players[0].style], ['reactor', 'dm', 2]);
  assert.equal(d.players[0].name, 'Next');
  assert.deepEqual([a, b, c, defaults, d].map(s => s.difficulty), ['normal', 'normal', 'easy', 'easy', 'normal']);
  assert.deepEqual(humans(await stateOf(team)).map(p => p.name), ['Team']);
});
