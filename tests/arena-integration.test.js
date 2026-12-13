import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../game/match.js';
import {arenaFor} from '../shared/arena.js';
import {hookTarget, bodyHeight, radius} from '../shared/movement.js';
import {Predictor} from '../public/prediction.js';
import {matchOptions,roomOptions} from '../public/match-options.js';

test('the two floors, sight lines and grapple anchors can coexist',()=>{
  const pit=arenaFor('reactor'), rock=arenaFor('spire');
  assert.equal(arenaFor(),rock);
  assert.equal(pit.floorY(0,10,8),7.4);
  assert.equal(pit.floorY(0,10,1),0);
  assert.equal(pit.groundY(5,0),-Infinity);
  assert.equal(rock.groundY(9,0),3.8);
  assert.equal(pit.groundY(9,0),0);
  const left={x:-8,y:12,z:0}, right={x:8,y:12,z:0};
  assert.equal(rock.visible(left,right),true);
  assert.equal(pit.visible(left,right),false);
  assert.equal(pit.worldHit(left,{x:1,y:0,z:0},20),5);
  const launch={x:0,y:0,z:22};
  const beacon=hookTarget(launch,0,Math.atan2(10.5-1.55,12),pit);
  assert.deepEqual(beacon,{x:0,y:10.5,z:10});
  assert.notDeepEqual(hookTarget(launch,0,Math.atan2(10.5-1.55,12),rock),beacon);
});

for (const name of ['spire','reactor']){
  test(name+' extra respawn pads and supplies have floors and body clearance',()=>{
    const a=arenaFor(name);
    for(const p of [...a.dmSpawns,...a.supplies,...a.pads]){
      assert.equal(p.y,a.floorY(p.x,p.z,p.y));
      assert.ok(!a.walls.some(w=>p.x>w.x0-radius && p.x<w.x1+radius &&
        p.z>w.z0-radius && p.z<w.z1+radius && p.y+bodyHeight>w.y0 && p.y<w.y1),
        'Obstructed spot '+JSON.stringify(p));
    }
  });
}
test('both Reactor lifts put predicted feet on the same floor as the server',()=>{
  const m=new Match(17,{map:'reactor',mode:'tdm'});
  const id=m.join('Pilot',1);
  m.step(3.1);
  for(const pad of m.arena.pads){
    Object.assign(m.players[id],{x:pad.x,y:0,z:pad.z,padReady:0});
    const me=m.snapshot().players[id],predictor=new Predictor();
    predictor.sync(me,0,true);
    const control={forward:0,strafe:0,yaw:0,pitch:0,weapon:2};
    predictor.record(control,0);
    const future=predictor.predict(me,m.time,50,m.arena);
    m.input(id,control);
    for(let i=0;i<3;i++)m.step(1/60);
    assert.equal(future.y,5.4);
    assert.equal(m.players[id].y,future.y);
    assert.equal(future.grounded,true);
  }
});
test('falling into the coolant returns a carried flag and awards no enemy kill',()=>{
  const m=new Match(90,{map:'reactor'});
  for(let i=0;i<8;i++)m.join('Pilot '+i);
  m.step(3.1);
  const p=m.players[0];
  Object.assign(p,m.arena.stands[1]);
  m.step(1/60);
  assert.equal(m.flags[1].carrier,p.id);
  Object.assign(p,{x:4,y:0,z:0});
  m.step(.55);
  assert.equal(p.alive,false);
  assert.equal(m.flags[1].state,'home');
  assert.ok(m.players.every(p=>!p.kills));
  assert.deepEqual(m.score,[0,0]);
});
test('an invite sets map, mode and difficulty without replacing personal armor or unrelated settings',()=>{
  const storage={getItem:()=>JSON.stringify({style:2,map:'spire',mode:'ctf',difficulty:'normal'})};
  const invite=roomOptions(new URL('https://arena.example/?room=LAUNCH&quality=fast'),{style:0,map:'reactor',mode:'dm',difficulty:'hard'});
  assert.equal(invite.searchParams.has('style'),false);
  assert.equal(invite.searchParams.get('quality'),'fast');
  assert.equal(invite.searchParams.get('room'),'LAUNCH');
  assert.deepEqual(matchOptions(invite,storage),{style:2,map:'reactor',mode:'dm',difficulty:'hard'});
  assert.equal(matchOptions(new URL('https://arena.example/'),storage).difficulty,'normal');
  const invalid=new URL('https://arena.example/?mode=constructor&map=void&style=2&difficulty=toString');
  for(const getItem of [()=>'{',()=>{throw Error();},()=>JSON.stringify({style:-1})]){
    assert.deepEqual(matchOptions(invalid,{getItem}),{style:0,map:'spire',mode:'ctf',difficulty:'easy'});
  }
});
