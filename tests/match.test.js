import test from 'node:test';
import assert from 'node:assert/strict';
import { Match } from '../game/match.js';
import { RESPAWN_SECONDS } from '../shared/rules.js';
import { stands, pads, perchY, groundY } from '../shared/arena.js';

const tick = 1 / 30;
const stateOf = (m, id) => m.snapshot().players.find(p => p.id === id);

function fullRoom(armed = true) {
  const m = new Match(42);
  for (let i = 0; i < 8; i++) m.join('Pilot ' + i);
  m.step(3); // Opening countdown.
  m.step(0.2);
  // Isolated combat scenarios start after the weapon collection phase.
  if (armed) for (const p of m.players) p.inventory=[1,2,3];
  return m;
}

// Position the participants for a particular play. Inputs, combat, touches and timers run normally.
function place(m, id, x, z, y = groundY(x, z)) {
  Object.assign(m.players[id], {x, y, z, vx: 0, vz: 0, vy: 0, grounded: Number.isFinite(groundY(x, z))});
}

function take(m, id, team) {
  const stand = stands[team];
  place(m, id, stand.x, stand.z);
  m.step(tick);
  assert.equal(m.snapshot().flags[team].carrier, id);
}

test('four per team, balanced human joins, bot takeover, full room', () => {
  const m = new Match();
  const first = m.join('Solo');
  assert.equal(m.snapshot().players.filter(p => p.bot).length, 7);
  const second = m.join('Guest');
  assert.notEqual(stateOf(m, first).team, stateOf(m, second).team);
  for (let i = 0; i < 6; i++) m.join('Guest ' + i);
  assert.equal(m.join('Overflow'), null);
  assert.equal(m.snapshot().players.filter(p => p.team === 0).length, 4);
  m.leave(first);
  assert.equal(stateOf(m, first).bot, true);
  assert.equal(m.join('Again'), first);
});

test('a disconnect or an arriving human drops the flag carried by that slot', () => {
  const m = fullRoom();
  take(m, 0, 1);
  place(m, 0, 2, -41);
  m.leave(0);
  assert.equal(m.snapshot().flags[1].state, 'dropped');
  assert.equal(m.snapshot().flags[1].z, -41);
  place(m, 0, 2, -41);
  m.step(tick);
  assert.equal(m.snapshot().flags[1].carrier, 0);
  assert.equal(m.join('Relief'), 0);
  assert.equal(m.snapshot().flags[1].state, 'dropped');
  assert.ok(stateOf(m, 0).z > 30);
});

test('carrier death, teammate recovery, defender return and fifteen-second timeout', () => {
  const m = fullRoom();
  take(m, 0, 1);
  place(m, 0, 2, -42);
  place(m, 4, 2, -46);
  m.input(4, {weapon: 1, yaw: Math.PI, fire: true});
  m.step(1.1);
  assert.equal(stateOf(m, 0).alive, false);
  assert.equal(stateOf(m, 4).kills, 1);
  assert.equal(m.snapshot().flags[1].state, 'dropped');
  m.input(4, {});
  place(m, 1, 2, -42); m.step(tick);
  assert.equal(m.snapshot().flags[1].carrier, 1);
  m.leave(1);
  place(m, 4, 2, -42); m.step(tick);
  assert.equal(m.snapshot().flags[1].state, 'home');

  m.join('Relief');
  take(m, 2, 1);
  place(m, 2, 2, -29);
  m.leave(2);
  m.join('Replacement');
  m.step(14.9);
  assert.equal(m.snapshot().flags[1].state, 'dropped');
  m.step(0.15);
  assert.equal(m.snapshot().flags[1].state, 'home');
  assert.equal(stateOf(m, 0).alive, true);
});

test('away home flag blocks the capture, three captures freeze scores, same players begin the next round', () => {
  const m = fullRoom();
  take(m, 0, 1);
  take(m, 4, 0);
  place(m, 4, 2, 43);
  place(m, 0, stands[0].x, stands[0].z);
  m.step(tick);
  assert.deepEqual(m.snapshot().score, [0, 0]);
  m.leave(4);
  m.join('New blue pilot');
  place(m, 1, 2, 43);
  m.step(tick);
  assert.deepEqual(m.snapshot().score, [1, 0]);
  for (let i = 0; i < 2; i++) {
    take(m, 0, 1);
    place(m, 0, stands[0].x, stands[0].z);
    m.step(tick);
  }
  const s = m.snapshot();
  assert.equal(s.players[0].captures, 3);
  assert.equal(s.phase, 'results');
  assert.equal(s.winner, 0);
  assert.equal(s.remaining, 10);
  m.input(0, {forward: 1, fire: true, jump: true});
  m.step(9.9);
  assert.equal(m.snapshot().players[0].z, stands[0].z);
  assert.deepEqual(m.snapshot().score, [3, 0]);
  m.step(0.1);
  const fresh = m.snapshot();
  assert.equal(fresh.phase, 'playing');
  assert.equal(fresh.round, 2);
  assert.deepEqual(fresh.score, [0, 0]);
  assert.ok(fresh.flags.every(f => f.state === 'home'));
  assert.ok(fresh.players.every(p => p.alive && p.hp === 100 && !p.bot && !p.kills && !p.deaths && !p.captures));
  assert.deepEqual(fresh.players.map(p => [p.name, p.team]), s.players.map(p => [p.name, p.team]));
});

test('the final standings survive a player leaving and another taking their slot', () => {
  const m = fullRoom();
  for (let capture = 0; capture < 3; capture++) {
    take(m, 0, 1);
    place(m, 0, stands[0].x, stands[0].z);
    m.step(tick);
  }
  m.leave(0);
  m.join('Next round pilot');
  const results = m.snapshot();
  assert.equal(results.players[0].name, 'Next round pilot');
  assert.equal(results.finalStandings[0].name, 'Pilot 0');
  assert.equal(results.finalStandings[0].captures, 3);
  m.step(10);
  assert.equal(m.snapshot().finalStandings, null);
});

test('grounded dodge, pulse latching, one midair jump and a solid tower wall', () => {
  const m = fullRoom();
  place(m, 0, 0, 31);
  place(m, 1, 2, 31);
  m.input(0, {forward: 1, dodge: 'forward'});
  m.input(0, {forward: 1});
  m.input(1, {forward: 1});
  m.step(0.2);
  assert.ok(stateOf(m, 0).z + 2 < stateOf(m, 1).z);
  place(m, 0, 1, 30);
  m.input(0, {jump: true}); m.input(0, {});
  m.step(0.3);
  const firstHeight = stateOf(m, 0).y;
  assert.ok(firstHeight > 1);
  m.input(0, {jump: true}); m.step(0.3);
  assert.ok(stateOf(m, 0).y > firstHeight + 1);
  const doubleHeight = stateOf(m, 0).y;
  m.input(0, {jump: true}); m.step(0.4);
  assert.ok(stateOf(m, 0).y < doubleHeight);
  m.step(1);
  place(m, 0, 6, 36);
  m.input(0, {forward: -1, yaw: 0}); m.step(1);
  assert.ok(stateOf(m, 0).z < 38);
  place(m, 0, 0, 36); m.step(0.6);
  assert.ok(stateOf(m, 0).z > 40);
});

test('the teleporter reaches a walkable perch and a lethal fall returns a carried flag', () => {
  const m = fullRoom();
  place(m, 0, pads[0].x, pads[0].z);
  m.step(tick);
  assert.equal(stateOf(m, 0).y, perchY);
  m.step(0.5);
  assert.equal(stateOf(m, 0).y, perchY);
  m.input(0, {forward: 1}); m.step(2);
  const down = stateOf(m, 0);
  assert.ok(down.z < 37.7 && down.y < perchY && down.alive);
  m.input(0, {});
  take(m, 0, 1);
  place(m, 0, 17, -34);
  m.input(0, {strafe: 1, yaw: 0});
  m.step(2);
  const dead = stateOf(m, 0);
  assert.equal(dead.alive, false);
  assert.equal(dead.deaths, 1);
  assert.equal(m.snapshot().flags[1].state, 'home');
  m.step(dead.respawn - 0.1);
  assert.equal(stateOf(m, 0).alive, false);
  m.step(0.11);
  assert.ok(stateOf(m, 0).alive && stateOf(m, 0).z > 30);
});

test('sniper shots hit instantly, zoom alone conserves the shot, and walls stop beams', () => {
  const m = fullRoom();
  place(m, 0, 3, 33); place(m, 4, 3, 26);
  m.input(0, {weapon: 1, alt: true, yaw: 0}); m.step(0.2);
  assert.equal(stateOf(m, 4).hp, 100);
  assert.equal(m.snapshot().effects.length, 0);
  m.input(0, {weapon: 1, fire: true, alt: true, yaw: 0}); m.step(tick);
  assert.equal(stateOf(m, 4).hp, 28);
  assert.equal(m.snapshot().effects[0].kind, 'sniper');
  m.input(0, {}); m.step(1);
  place(m, 0, 6, 36); place(m, 4, 6, 42);
  m.input(0, {weapon: 2, fire: true, yaw: Math.PI}); m.step(tick);
  assert.equal(stateOf(m, 4).hp, 28);
  assert.ok(m.snapshot().effects[0].ez < 39);
});

test('a slow shock orb detonates when shot and its combo damages nearby opponents', () => {
  const m = fullRoom();
  place(m, 0, 0, 35); place(m, 4, 3.5, 26);
  m.input(0, {weapon: 2, alt: true, yaw: 0}); m.step(tick);
  assert.equal(m.snapshot().projectiles[0].kind, 'orb');
  m.input(0, {}); m.step(0.59);
  assert.equal(stateOf(m, 4).hp, 100);
  m.input(0, {weapon: 2, fire: true, yaw: 0}); m.step(tick);
  assert.equal(m.snapshot().projectiles.length, 0);
  assert.ok(m.snapshot().effects.some(e => e.kind === 'combo' && e.owner === 0));
  assert.ok(stateOf(m, 4).hp < 100);
});

test('rocket travels before impact and damages a second opponent with splash', () => {
  const m = fullRoom();
  place(m, 0, 0, 35); place(m, 4, 0, 28); place(m, 5, 2.7, 28);
  m.input(0, {weapon: 3, fire: true, yaw: 0}); m.step(tick);
  assert.equal(m.snapshot().projectiles[0].kind, 'rocket');
  assert.equal(stateOf(m, 4).hp, 100);
  m.input(0, {}); m.step(0.3);
  assert.equal(stateOf(m, 4).alive, false);
  assert.ok(stateOf(m, 5).hp < 100 && stateOf(m, 5).alive);
  assert.ok(m.snapshot().effects.some(e => e.kind === 'blast'));
});

test('unassisted bots cross both bridges, fight, escort, retrieve and finish a round', () => {
  const m = new Match(42);
  const roles = new Set(), crossings = new Set(), flagTeams = new Set();
  for (let second = 0; second < 360 && m.phase === 'playing'; second++) {
    m.step(1);
    const s = m.snapshot();
    for (const p of s.players) {
      roles.add(p.role);
      if (Math.abs(p.z) < 6 && p.alive && p.y > 2) crossings.add(Math.sign(p.x));
    }
    for (const f of s.flags) if (f.state === 'carried') flagTeams.add(f.team);
  }
  assert.equal(m.snapshot().phase, 'results');
  assert.equal(Math.max(...m.score), 3);
  assert.ok(m.snapshot().players.some(p => p.kills));
  assert.deepEqual(crossings, new Set([-1, 1]));
  assert.deepEqual(flagTeams, new Set([0, 1]));
  for (const role of ['attack', 'retrieve', 'escort', 'return', 'defend']) assert.ok(roles.has(role), role);
});

test('directional dash respects analog direction, cooldown and walls', () => {
  const m = fullRoom();
  place(m, 0, 0, 32);
  m.input(0, {forward: 1, strafe: 1, dodge: 'dash'});
  m.step(.1);
  const p = stateOf(m, 0);
  assert.ok(Math.abs(Math.hypot(p.vx, p.vz) - 27) < .001);
  assert.ok(Math.abs(p.vx + p.vz) < .001);
  m.input(0, {dodge: 'back'});
  m.step(tick);
  assert.equal(stateOf(m, 0).nextDodge, p.nextDodge);
  assert.ok(stateOf(m, 0).vz < 0);
  m.step(1);
  place(m, 0, 6, 36);
  m.input(0, {forward: -1, dodge: 'dash'});
  m.step(.25);
  assert.ok(stateOf(m, 0).z < 38);
});

test('air strafing builds speed and an air dash preserves momentum until landing', () => {
  const m = fullRoom();
  place(m, 0, -10, 30);
  m.input(0, {forward: 1});
  m.step(.3);
  const running = stateOf(m, 0);
  m.input(0, {strafe: 1, jump: true});
  m.step(.2);
  const strafing = stateOf(m, 0);
  assert.ok(strafing.vx > 4 && strafing.vz === running.vz);
  m.input(0, {dodge: 'dash', forward: 1});
  m.step(.1);
  assert.equal(stateOf(m, 0).airDash, false);
  assert.equal(stateOf(m, 0).airJump, true);
  m.input(0, {});
  m.step(.25);
  const coasting = stateOf(m, 0);
  assert.ok(!coasting.grounded && coasting.vz < running.vz);
  m.step(.5);
  assert.ok(stateOf(m, 0).grounded && stateOf(m, 0).airDash);
});

test('salvo fans out, gives one muzzle event and locks the next shot', () => {
  const m = fullRoom();
  place(m, 0, 0, 35);
  m.input(0, {weapon: 3, alt: true});
  m.step(tick);
  assert.equal(m.snapshot().effects.filter(e => e.kind === 'salvo').length, 1);
  m.step(.2);
  const {projectiles, effects} = m.snapshot();
  assert.equal(projectiles.length, 3);
  assert.deepEqual(projectiles.map(q => Math.sign(q.x)), [1, 0, -1]);
  assert.ok(projectiles.every(q => q.kind === 'salvo'));
  assert.equal(effects.length, 0); // muzzle has expired
  m.input(0, {weapon: 3, fire: true});
  m.step(.25);
  assert.equal(m.snapshot().projectiles.length, 3);
});

test('confirmed hits report actual damage, kills restore up to 25 health and splash pushes survivors', () => {
  const m = fullRoom();
  place(m, 0, 0, 35);
  place(m, 4, 0, 29);
  place(m, 5, 2, 29);
  place(m, 1, -2, 29);
  m.players[0].hp = 60;
  m.players[4].hp = 42;
  m.input(0, {weapon: 3, fire: true});
  m.step(.25);
  const impacts = m.snapshot().effects.filter(e => e.kind === 'impact');
  assert.equal(impacts.length, 2);
  assert.ok(impacts.some(e => e.owner === 0 && e.victim === 4 && e.lethal && e.amount === 42));
  assert.equal(stateOf(m, 0).hp, 85);
  assert.ok(stateOf(m, 5).x > 2);
  assert.equal(stateOf(m, 1).x, -2);
  assert.equal(stateOf(m, 1).hp, 100);
  m.damage(m.players[5], m.players[0], 100);
  assert.equal(stateOf(m, 0).hp, 100);
});

test('simultaneous jump and dash survive another input before the next server tick', () => {
  const m = fullRoom();
  m.input(0, {forward: 1, jump: true, seq: 1});
  m.input(0, {forward: 1, dodge: 'dash', seq: 2});
  m.input(0, {forward: 1, seq: 3});
  m.step(1/60);
  const player = stateOf(m, 0);
  assert.equal(player.ack, 3);
  assert.equal(player.vz, -27);
  assert.ok(player.vy > 8 && !player.grounded && player.airJump);
  m.step(.2);
  const next = stateOf(m, 0);
  assert.ok(next.y > 1 && next.airJump);
  assert.equal(next.nextDodge, player.nextDodge);
});

test('ownership is server-side, respawning clears both pickups, all timers are exactly 15 seconds', () => {
  const m=fullRoom(false);
  const pilot=m.players[0];
  for (const p of m.snapshot().players) {
    assert.equal(p.weapon,2);
    assert.deepEqual(p.inventory,[2]);
  }
  m.input(0,{weapon:3,fire:true});
  m.step(tick);
  assert.equal(pilot.weapon,2);
  assert.equal(m.snapshot().effects.find(e=>e.owner===0).kind,'beam');
  m.input(0,{weapon:1});
  m.step(tick);
  assert.equal(pilot.weapon,2);

  const items=['rocket','sniper','health'].map(kind=>m.pickups.find(p=>p.kind===kind));
  pilot.hp=39;
  items.forEach((item,i)=>place(m,i,item.x,item.z,item.y));
  m.players[2].hp=71;
  m.step(tick);
  assert.deepEqual(pilot.inventory,[2,3]);
  assert.deepEqual(m.players[1].inventory,[2,1]);
  assert.equal(m.players[2].hp,100);
  const collected=m.time;
  for(const item of items){
    assert.equal(item.readyAt,collected+15);
    assert.equal(m.snapshot().pickups[item.id].available,false);
  }
  m.input(0,{weapon:3});
  m.input(1,{weapon:1});
  m.step(tick);
  assert.equal(pilot.weapon,3);
  assert.equal(m.players[1].weapon,1);
  for(const p of m.players.slice(0,2))m.damage(p,null,100);
  m.step(RESPAWN_SECONDS);
  for(const p of m.players.slice(0,2)) {
    assert.deepEqual(p.inventory,[2]);
    assert.equal(p.weapon,2);
  }
  m.step(collected+14.99-m.time);
  for(const item of items)assert.equal(m.snapshot().pickups[item.id].available,false);
  m.step(.01);
  for(const item of items)assert.equal(m.snapshot().pickups[item.id].available,true);
});

test('health pads ignore full players, heal 40 and cannot heal the next player during cooldown',()=>{
  const m=fullRoom(false);
  const h=m.pickups.find(p=>p.kind==='health');
  for(const id of [0,1])place(m,id,h.x,h.z,h.y);
  m.step(tick);
  assert.equal(h.readyAt,0);
  m.players[0].hp=m.players[1].hp=23;
  m.step(tick);
  assert.equal(m.players[0].hp,63);
  assert.equal(m.players[1].hp,23);
});

test('a held grapple lifts a player onto a sniper ledge and releasing it early preserves speed',()=>{
  for(const cancel of [true,false]){
    const m=fullRoom(false),p=m.players[0];
    place(m,0,-2,23,5);
    p.grounded=false;
    m.input(0,{yaw:Math.atan2(10,8),pitch:.36,grapple:true});
    m.step(.10);
    assert.equal(p.hook?.x,-12);
    assert.equal(p.hook?.z,15);
    assert.ok(p.vy>0&&p.vx<-10);
    if(cancel){
      m.input(0,{grapple:false});m.step(tick);
      assert.equal(p.hook,null);
      assert.ok(p.vx<-10);
    }else{
      m.step(1.2);
      assert.equal(p.hook,null);
      assert.equal(p.y,8.2);
      assert.ok(p.grounded&&p.inventory.includes(1));
    }
  }
});

test('jetpack takes off uphill, runs dry and refuels on landing',()=>{
  const m=fullRoom(false),p=m.players[0];
  place(m,0,-8,12);
  m.input(0,{jet:true,forward:1,yaw:0});
  m.step(.25);
  assert.ok(p.jet&&!p.grounded&&p.y>3);
  m.input(0,{jet:true});
  m.step(1);
  assert.equal(p.fuel,0);
  assert.equal(p.jet,false);
  for(let i=0;i<160&&!p.grounded;i++)m.step(1/60);
  m.step(.22);
  assert.ok(p.grounded && !p.jet && p.fuel>.1);
  m.input(0,{});
  m.step(4);
  assert.ok(p.grounded);
  assert.equal(p.fuel,1);
});

test('wall bounce refreshes the air jump and running off a platform clears the lip',()=>{
  const m=fullRoom(false),p=m.players[0];
  place(m,0,-10.82,25,2);
  p.grounded=p.airJump=false;
  m.input(0,{jump:true});m.step(tick);
  assert.ok(p.vx>14&&p.vy>10&&p.airJump&&p.wallReady>m.time);
  const runner=m.players[1];
  place(m,1,-12,15,8.2);
  m.input(1,{yaw:0,strafe:1});
  for(let i=0;i<51;i++)m.step(1/60);
  assert.ok(runner.x>-1&&runner.vx>13);
  assert.equal(runner.y,6.1);
});

test('a defender reaches a dropped flag on the sniper deck, roof and elevated bridges before automatic return',()=>{
  for(const [x,y,z] of [[-12,8.2,15],[0,9,48],[0,10,0],[-17,7,0],[0,6.1,14],[-14,4.6,25]]){
    const m=fullRoom(false);
    const p=m.players[2];
    p.bot=true;
    place(m,p.id,-7,26);
    const flag=m.flags[0];
    Object.assign(flag,{state:'dropped',x,y,z,returnAt:m.time+15});
    let hooked=false;
    for(let i=0;i<12*60&&flag.state==='dropped';i++){
      m.step(1/60);
      hooked ||= Boolean(p.hook);
    }
    assert.ok(hooked,'used a real grapple');
    assert.equal(flag.state,'home','defend deck '+[x,y,z]);
    assert.ok(p.alive&&Math.abs(p.y-y)<=2.1);
  }
});

test('both teams can reach the sniper pickups without starting with a sniper rifle',()=>{
  const m=new Match(9);
  const collectors=new Set();
  for(let i=0;i<7*60;i++){
    m.step(1/60);
    for(const fx of m.effects)if(fx.kind==='pickup'&&fx.item==='sniper'){
      const p=m.players[fx.owner];
      assert.ok(p.inventory.includes(1)&&p.bot);
      collectors.add(p.team);
    }
  }
  assert.deepEqual(collectors,new Set([0,1]));
});

test('bots use the remaining jump or jet fuel to recover from a fall between lanes',()=>{
  for(const airJump of [true,false]){
    const m=fullRoom(false),p=m.players[2];
    Object.assign(p,{bot:true,x:-4,y:2,z:0,vy:-5,grounded:false,airJump});
    let jumped=false,thrust=false;
    for(let i=0;i<3*60&&!p.grounded&&p.alive;i++){
      m.step(1/60);
      jumped ||= p.jumpAt>0;
      thrust ||= p.jet;
    }
    assert.ok(p.alive&&p.grounded);
    assert.equal(jumped,airJump);
    assert.equal(thrust,!airJump);
  }
});
