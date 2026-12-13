import {viewmodel} from '../public/art/viewmodel.js';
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

test('individual shot rhythms settle by the next legal shot at any render rate',()=>{
  const signatures=new Set();
  const me={alive:true},state={round:3,phase:'playing'};
  for(const [kind,weapon,duration] of [['sniper',1,.82],['beam',2,.27],['orb',2,.39],['rocket',3,.70],['salvo',3,1.17]]){
    const sample=rate=>{
      const animate=viewmodel(),view={weapon};
      const event={kind};
      const start=animate(state,me,view,event,1/rate);
      assert.equal(start.trigger,event);
      assert.ok(start.flash>.8&&start.back>0&&start.lift>0);
      let sampled;
      for(let i=0;i<rate/10;i++){
        const next=animate(state,me,view,null,1/rate);
        assert.equal(next.trigger,null);
        sampled={...next};
      }
      const rest=animate(state,me,view,null,duration-.1);
      assert.ok(!rest.back&&!rest.lift&&!rest.roll&&!rest.slide&&!rest.flash);
      assert.equal(rest.charge,1);
      return sampled;
    };
    const slow=sample(20),fast=sample(120);
    for(const key of ['back','lift','roll','slide','charge','flash']){
      assert.ok(Math.abs(slow[key]-fast[key])<1e-6,kind+' '+key);
    }
    signatures.add(slow.back.toFixed(3));
  }
  assert.equal(signatures.size,5);
});

test('switches lower and raise both models and a confirmed shot interrupts the draw',()=>{
  const animate=viewmodel(),state={round:4,phase:'playing'};
  const me={alive:true},view={weapon:2};
  const tick=(dt,event=null)=>({...animate(state,me,view,event,dt)});
  tick(.01);
  view.weapon=1;
  const start=tick(.04),middle=tick(.04),end=tick(.17);
  assert.equal(start.gun,2);
  assert.ok(start.drop>.4);
  assert.equal(middle.gun,1);
  assert.ok(middle.drop>.95);
  assert.equal(end.drop,0);
  view.weapon=3;
  const stale=tick(.01,{kind:'sniper'});
  assert.equal(stale.trigger,null);
  const blast=tick(.01,{kind:'salvo'});
  assert.equal(blast.gun,3);
  assert.ok(blast.back&&blast.flash&&!blast.drop);
  me.alive=false;
  tick(.02);
  me.alive=true;
  const spawn=tick(.01);
  assert.ok(!spawn.flash&&!spawn.slide&&!spawn.back);
  view.reduceMotion=true;
  const reduced=tick(.05,{kind:'rocket'});
  assert.ok(!reduced.back&&!reduced.lift&&!reduced.roll&&!reduced.slide);
  assert.ok(reduced.flash>0&&reduced.flash<=.52);
});

test('High hand animations reuse indexed geometry and preserve the static weapon',async()=>{
  const ctx={fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}};
  globalThis.document={createElement:()=>({getContext:()=>ctx}),createElementNS:()=>({addEventListener(){}})};
  const {weapon,heldWeapon}=await import('../public/art/figures.js').finally(()=>delete globalThis.document);
  for(const slot of [1,2,3]){
    const pickup=weapon(slot),hand=heldWeapon(slot),slide=hand.children[2];
    assert.equal(pickup.children.length,2);
    for(let i=0;i<2;i++){
      const original=pickup.children[i].geometry;
      const fixed=hand.children[i].geometry,moving=slide.children[i].geometry;
      assert.equal(original.drawRange.count,Infinity);
      assert.equal(fixed.index,original.index);
      assert.equal(moving.index,original.index);
      assert.ok(original.attributes.position.count<original.index.count);
      assert.equal(moving.attributes.position,original.attributes.position);
      assert.ok(moving.drawRange.count>0&&fixed.drawRange.count>0);
      assert.equal(fixed.drawRange.count,moving.drawRange.start);
      assert.equal(moving.drawRange.count+fixed.drawRange.count,original.index.count);
    }
    hand.cycle({slide:1,charge:0,flash:0});
    assert.ok(slide.position.length()>.01);
    assert.equal(pickup.children[1].material.color.r,1);
    hand.cycle({slide:0,charge:1,flash:0});
    assert.equal(slide.position.length(),0);
  }
});
