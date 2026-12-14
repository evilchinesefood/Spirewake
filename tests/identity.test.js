import assert from 'node:assert/strict';
import {once} from 'node:events';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {createGameServer} from '../server.js';
import worker from '../worker/index.js';
import pkg from '../package.json' with {type:'json'};

test('local server, hosted rooms and Mac launcher agree on game identity', async t => {
  const server = createGameServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => new Promise(done => server.close(done)));
  const root = 'http://127.0.0.1:' + server.address().port;
  const health = new Request(root + '/health');
  const local = await (await fetch(health)).json();
  const hosted = await (await worker.fetch(health, {})).json();
  assert.equal(local.game, pkg.name);
  assert.equal(hosted.game, pkg.name);
  const launcher = await readFile(new URL('../Play.command', import.meta.url), 'utf8');
  assert.ok(launcher.includes('grep -q ' + pkg.name));
  const page = await (await fetch(root)).text();
  assert.match(page, /<title>Spirewake/);
  const icon = await fetch(new URL(page.match(/rel="icon" href="([^"]+)"/)[1], root));
  assert.equal(icon.headers.get('content-type'), 'image/svg+xml');
});
