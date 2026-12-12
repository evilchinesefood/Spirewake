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

test('media streams report their size and can be played, sought and resumed by byte range', async t => {
  const server = createGameServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(done => server.close(done)));
  const url = 'http://127.0.0.1:' + server.address().port + '/sounds.mp3';
  const head = await fetch(url, {method:'HEAD'});
  assert.equal(head.headers.get('accept-ranges'), 'bytes');
  const size = Number(head.headers.get('content-length'));
  const full = await fetch(url);
  assert.equal(full.status, 200);
  const bank = Buffer.from(await full.arrayBuffer());
  assert.equal(bank.length, size);
  for (const [interval, start, end] of [
    ['0-1',0,1], ['126-134',126,134], ['-20',size-20,size-1],
    [(size-10)+'-',size-10,size-1], [(size-2)+'-'+(size+45),size-2,size-1],
  ]) {
    const part = await fetch(url, {headers:{Range:'bytes='+interval}});
    assert.equal(part.status, 206);
    assert.equal(part.headers.get('content-range'),'bytes '+start+'-'+end+'/'+size);
    assert.equal(Number(part.headers.get('content-length')),end-start+1);
    assert.deepEqual(Buffer.from(await part.arrayBuffer()),bank.subarray(start,end+1));
  }
  const missing=await fetch(url,{headers:{Range:'bytes='+size+'-'}});
  assert.equal(missing.status,416);
  assert.equal(missing.headers.get('content-range'),'bytes */'+size);
});
