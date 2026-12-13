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

async function loadFigures(){
  const ctx={fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){}};
  globalThis.document={createElement:()=>({getContext:()=>ctx}),createElementNS:()=>({addEventListener(){}})};
  return import('../public/art/figures.js').finally(()=>delete globalThis.document);
}

test('High hand animations share draw ranges and preserve other pilots and pickups',async()=>{
  const {weapon,heldWeapon}=await loadFigures();
  for(const slot of [1,2,3]){
    const pickup=weapon(slot),hand=heldWeapon(slot),slide=hand.children[2];
    const other=heldWeapon(slot);
    assert.equal(pickup.children.length,2);
    for(let i=0;i<2;i++){
      const original=pickup.children[i].geometry;
      const fixed=hand.children[i].geometry,moving=slide.children[i].geometry;
      assert.equal(other.children[i].geometry,fixed);
      assert.equal(other.slide.children[i].geometry,moving);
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
    assert.equal(other.slide.position.length(),0);
    assert.equal(other.children[1].material.color.r,1);
    assert.equal(other.slide.children[1].material.color.r,1);
    assert.equal(pickup.children[1].material.color.r,1);
    hand.cycle({slide:0,charge:1,flash:0});
    assert.equal(slide.position.length(),0);
  }
});

test('a landing compresses the carried kit once and transitions never retain motion',()=>{
  const animate=viewmodel();
  const state={round:4,phase:'playing',time:0};
  const body={alive:true,grounded:false,weapon:3,vx:0,vy:-16,vz:0};
  const view={yaw:Math.PI-.001,pitch:0};
  const tick=(dt=.02)=>{
    state.time+=dt;
    return {...animate(state,body,view,null,dt)};
  };
  const atRest=p=>assert.deepEqual([p.offsetX,p.offsetY,p.bank],[0,0,0]);
  atRest(tick());
  view.yaw=-Math.PI+.001;
  const falling=tick();
  assert.ok(falling.offsetY<0&&Math.abs(falling.offsetX)<.001,'wrapped yaw stays continuous');
  body.vy=0;body.grounded=true;
  const compression=tick(.055);
  assert.ok(compression.offsetY>.03);
  for(let i=0;i<45;i++)tick();
  assert.ok(Math.abs(tick().offsetY)<1e-5);
  body.vx=15;body.dodgeUntil=state.time+.18;
  assert.ok(Math.abs(tick().bank)>.003);
  view.zoom=true;atRest(tick());
  view.zoom=false;view.reduceMotion=true;atRest(tick());
  view.reduceMotion=false;atRest(tick(.4));
  view.yaw=1;state.round++;atRest(tick());
  assert.ok(tick().offsetX);
  state.time=0;atRest(tick());
});

test('launcher advances one step for a single shot and three for a salvo',()=>{
  for(const [kind,steps] of [['rocket',1],['salvo',3]]){
    const state={time:0,phase:'playing',round:3};
    const body={weapon:3,alive:true},animate=viewmodel();
    let prev=0,distance=0;
    for(let i=0;i<180;i++){
      state.time=i/120;
      const p=animate(state,body,{},i?null:{kind},1/120);
      const delta=(p.rotation-prev+1)%1;
      assert.ok(delta<.06,'no backwards ticks');
      distance+=delta;
      prev=p.rotation;
    }
    assert.ok(Math.abs(distance-steps)<1e-6);
    assert.equal(prev,0);
    assert.equal(animate(state,body,{reduceMotion:true},{kind},.016).rotation,0);
  }
});

test('Fast emission and lamp tracks are registered to the current hand lens',async()=>{
  const {kitLayout:layout}=await import('../public/art/baked/kit-layout.js');
  const {handFlash,presentKit}=await loadFigures();
  const hand=new T.Group(),cam=new T.PerspectiveCamera(57,16/9,.02,3);
  presentKit(hand,{});
  hand.updateMatrixWorld(true);
  for(let slot=1;slot<=3;slot++){
    const {region:[x,y,w,h],centers,meter}=layout.guns[slot];
    assert.ok(x>=0&&y>=0&&x+w<=layout.height*1.1&&y+h<=layout.height*.7);
    const p=new T.Vector3(...handFlash[slot]).applyMatrix4(hand.matrixWorld).project(cam);
    const tip=muzzle(slot,0,0);
    assert.ok(Math.abs(tip.x-p.x*cam.aspect*.5)<.5/layout.height);
    assert.ok(Math.abs(tip.y+p.y*.5)<.5/layout.height);
    if(slot===1){
      assert.equal(centers.length,layout.cols*layout.rows);
      for(const [u,v,r] of centers)assert.ok(u>x&&v>y&&v<y+h&&r>u&&r<x+w);
    }else{
      assert.equal(meter.length,slot===2?7:3);
      for(const cell of meter)assert.equal(cell.length,6);
    }
  }
});
