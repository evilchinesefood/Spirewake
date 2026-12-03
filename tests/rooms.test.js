import assert from 'node:assert/strict';
import { once } from 'node:events';
import test from 'node:test';
import { WebSocket } from 'ws';
import { createGameServer } from '../server.js';

function receive(peer, predicate) {
  return new Promise((resolve, reject) => {
    const timeout = setTimeout(() => { peer.off('message', inspect); reject(new Error('Timed out waiting for room packet')); }, 3000);
    function inspect(data) {
      const packet = JSON.parse(data.toString());
      if (!predicate(packet)) return;
      clearTimeout(timeout);
      peer.off('message', inspect);
      resolve(packet);
    }
    peer.on('message', inspect);
  });
}

test('room link shares eight slots, replaces disconnected players, and isolates rooms', async t => {
  const server = createGameServer();
  const listening = once(server, 'listening');
  server.listen(0, '127.0.0.1');
  await listening;
  const origin = '127.0.0.1:' + server.address().port;
  const peers = [];
  t.after(async () => {
    await Promise.all(peers.filter(p => p.readyState !== WebSocket.CLOSED).map(p => {
      const closed = once(p, 'close'); p.terminate(); return closed;
    }));
    await new Promise(done => server.close(done));
  });
  const connect = (room, name) => {
    const peer = new WebSocket('ws://' + origin + '/socket?room=' + room + '&name=' + name);
    peers.push(peer);
    return peer;
  };
  const humans = packet => packet.state.players.filter(player => !player.bot);
  const first = connect('TWIN01', 'Alpha');
  const firstState = await receive(first, p => p.type === 'state');
  assert.equal(humans(firstState).length, 1);
  assert.equal(firstState.state.players.length, 8);
  assert.deepEqual(firstState.state.players.map(p => p.team).sort(), [0,0,0,0,1,1,1,1]);
  const second = connect('twin01', 'Bravo');
  const both = await receive(second, p => p.type === 'state' && humans(p).length === 2);
  const onFirst = await receive(first, p => p.type === 'state' && humans(p).length === 2);
  assert.deepEqual(humans(both).map(p => p.id), humans(onFirst).map(p => p.id));
  assert.equal(new Set(humans(both).map(p => p.team)).size, 2);
  const third = connect('OTHER2', 'Solo');
  const alone = await receive(third, p => p.type === 'state');
  assert.deepEqual(humans(alone).map(p => p.name), ['Solo']);
  const replaced = receive(first, p => p.type === 'state' && humans(p).length === 1);
  second.close();
  assert.deepEqual(humans(await replaced).map(p => p.name), ['Alpha']);
  for (let i = 0; i < 7; i++) {
    const peer = connect('TWIN01', 'Pilot' + i);
    await receive(peer, p => p.type === 'welcome');
  }
  const overflow = connect('TWIN01', 'Extra');
  assert.match((await receive(overflow, p => p.type === 'error')).message, /full/i);
});
