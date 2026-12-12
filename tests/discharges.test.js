import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Match} from '../game/match.js';
import {discharges} from '../public/art/discharges.js';
import {barrelParticles} from '../public/art/high-particles.js';
import {muzzle} from '../public/art/bore.js';

test('each firing mode gives one burst across repeated simulation and display samples',()=>{
  for(const [kind,weapon,alt] of [['sniper',1,false],['beam',2,false],['orb',2,true],['rocket',3,false],['salvo',3,true]]){
    const m=new Match(32),fresh=discharges();
    for(let i=0;i<8;i++)m.join('Pilot '+i);
    m.step(4);
    for(const p of m.players)Object.assign(p,{z:-45,x:p.id-4});
    Object.assign(m.players[0],{x:0,y:0,z:31,inventory:[1,2,3]});
    m.input(0,{weapon,alt,fire:!alt,yaw:0,pitch:0});
    m.step(1/60);
    const s=m.snapshot();
    assert.deepEqual(fresh(s).map(e=>e.kind),[kind]);
    if(kind==='salvo')assert.equal(s.projectiles.length,3);
    assert.deepEqual(fresh(s),[]);
    m.step(.05);
    assert.deepEqual(fresh(m.snapshot()),[]);
  }
});

test('crossfire emits for every shooter, ignoring hits and explosions, and resets on timeline changes',()=>{
  const fresh=discharges();
  const effects=['beam','impact','rocket','blast','pickup','combo','sniper'].map((kind,id)=>({id,kind,owner:id%3}));
  const run=(round,time)=>fresh({round,time,effects}).map(e=>e.id);
  assert.deepEqual(run(1,24),[0,2,6]);
  assert.deepEqual(run(1,25),[]);
  assert.deepEqual(run(2,26),[0,2,6]);
  assert.deepEqual(run(2,3),[0,2,6]);
  fresh(null);
  assert.deepEqual(run(2,4),[0,2,6]);
});

test('Fast gun tips track viewmodel sway and recoil',()=>{
  for(let gun=1;gun<=3;gun++){
    const base=muzzle(gun,0,0),kick=muzzle(gun,0,1),sway=muzzle(gun,-.01,0);
    assert.ok(kick.y>base.y+.04&&kick.x<base.x);
    assert.ok(Math.abs(sway.x-base.x+.01)<1e-6);
    assert.ok(Math.abs(sway.y-base.y-.01)<1e-6);
  }
});

test('High mode batches repeated bursts and clears local particles when scoped',()=>{
  const scene=new T.Scene(),fx=barrelParticles(scene);
  const player={vx:0,vy:0,vz:0};
  fx.begin(.016,true);
  for(let i=0;i<24;i++)fx.emit({id:i,kind:'salvo'},new T.Vector3(),new T.Vector3(0,0,-1),player,i%2===0,1);
  fx.flush(720);
  assert.equal(scene.children.length,1);
  const [batch]=scene.children;
  assert.ok(batch.visible);
  const {span,flight}=batch.geometry.attributes;
  const count=own=>Array.from({length:span.count},(_,i)=>flight.getW(i)===own&&span.getY(i)>0).filter(Boolean).length;
  assert.ok(count(1)>0&&count(0)>0);
  fx.begin(.016,false);
  assert.equal(count(1),0);
  assert.ok(count(0)>0);
  fx.begin(.6,false);
  fx.flush(720);
  assert.equal(batch.visible,false);
  fx.reset();
  assert.equal(count(0),0);
});
