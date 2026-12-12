import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../game/match.js';
import { Predictor } from '../public/prediction.js';

test('camera predicts a jump once and reconciles with the same server tick', () => {
  const match = new Match(42);
  const id = match.join('Player');
  match.step(3);
  const before = match.snapshot().players[id];
  const predictor = new Predictor();
  predictor.sync(before, 0, true);
  const input = {jump: true, forward: 1, strafe: 0, yaw: 0, pitch: 0, weapon: 2};
  predictor.record(input, 0);
  const predicted = predictor.predict(before, 0, 50);
  match.input(id, input);
  for (let i=0; i<3; i++) match.step(1/60);
  const server = match.snapshot().players[id];
  assert.equal(server.ack, input.seq);
  assert.ok(Math.abs(predicted.y - server.y) < 1e-9);
  assert.ok(Math.abs(predicted.z - server.z) < 1e-9);
  assert.equal(before.y, 0);
  predictor.sync(server, 50, false);
  const next = predictor.predict(server, match.time, 100);
  assert.ok(next.y > server.y && next.airJump);
  assert.ok(next.vy < server.vy);
});

test('prediction stops during a packet stall and forgets unconfirmed movement on respawn', () => {
  const match = new Match(42);
  const id = match.join('Player');
  match.step(3);
  const body = match.snapshot().players[id];
  const predictor = new Predictor();
  predictor.sync(body, 0, true);
  predictor.record({forward: 1, strafe: 0, yaw: 0, pitch: 0, weapon: 2, dodge: 'dash'}, 10);
  const late = predictor.predict(body, 0, 10000);
  assert.ok(body.z - late.z < 5);
  predictor.sync(body, 10000, true);
  assert.deepEqual(predictor.predict(body, 0, 10100), body);
});
