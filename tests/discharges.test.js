import {viewmodel} from '../public/art/viewmodel.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import {Match} from '../game/match.js';
import {discharges} from '../public/art/discharges.js';
import {barrelParticles} from '../public/art/high-particles.js';
import {muzzle} from '../public/art/bore.js';
import {handFov,handFlash,muzzleZ,presentKit} from '../public/art/hand-rig.js';
import {kitLayout} from '../public/art/baked/kit-layout.js';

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

const modes=[['sniper',1],['beam',2],['orb',2],['rocket',3],['salvo',3]];

test('a shot leaves from the ready pose, then kicks back and rises without a downward dip',()=>{
  for(const [kind,weapon] of modes){
    const animate=viewmodel(),body={weapon,grounded:true,alive:true};
    const state={round:2,time:1,phase:'playing'};
    const tick=(dt,shot)=>({...animate(state,body,{},shot,dt)});
    const rest=muzzle(tick(.016)),start=tick(.016,{kind});
    assert.deepEqual(muzzle(start),rest,kind);
    const next=tick(.02);
    assert.ok(next.back>0 && next.lift===0);
    assert.ok(muzzle(next).y<=rest.y,kind);
    const lifted=tick(.045);
    assert.ok(lifted.lift>0 && muzzle(lifted).y<rest.y,kind);
  }
});

test('the High model and the transformed Fast artwork both point through the flash and reticle',()=>{
  const hand=new T.Group();
  const cam=new T.PerspectiveCamera(handFov,16/9,.02,3);
  // Screen coordinates relative to the reticle, at a 1080 pixel height.
  const h=kitLayout.height;
  const project=(y,z)=>{
    const p=new T.Vector3(0,y,z).applyMatrix4(hand.matrix).project(cam);
    return new T.Vector2(p.x*h*cam.aspect*.5,-p.y*h*.5);
  };
  for(const [kind,weapon] of modes)for(const rate of [30,60,144]){
    const animate=viewmodel(),body={weapon,alive:true,vx:13,vy:-12,vz:-6,grounded:false,dodgeUntil:.12};
    const state={round:2,phase:'playing'};
    const {tip,rear}=kitLayout.guns[weapon];
    for(let i=0;i<=rate*.4;i++){
      state.time=i/rate;
      if(i===3){body.vy=0;body.grounded=true;}
      const pose=animate(state,body,{yaw:state.time*1.7,pitch:state.time},i===4?{kind}:null,1/rate);
      presentKit(hand,pose);hand.updateMatrix();
      // Use the actual centers of the rings in figures.js, independent of
      // the flash location and the baked projection metadata.
      const y=[0,.01,.023,.046][weapon],front=project(y,muzzleZ[weapon]);
      const base=project(y,0),axis=base.clone().sub(front).normalize();
      const fx=muzzle(pose),burst=new T.Vector2(fx.x*h,fx.y*h);
      assert.ok(Math.abs(axis.cross(front))<.001,kind);
      assert.ok(Math.abs(axis.cross(burst))<.001,kind);
      assert.ok(burst.dot(axis)>0 && burst.length()<front.length(),kind);
      const [,dx,dy,a,s]=fx.transform.match(/^translate3d\((.+)vh,(.+)vh,0\) rotate\((.+)rad\) scale\((.+)\)$/).map(Number);
      const apply=([x,y])=>new T.Vector2(x-.1*h,y-.1*h).rotateAround(new T.Vector2(),a)
        .multiplyScalar(s).add(new T.Vector2(dx*h/100,dy*h/100));
      assert.ok(apply(tip).distanceTo(burst)<.002,kind);
      assert.ok(apply(rear).distanceTo(base)<.002,kind);
    }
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
      assert.ok(start.flash>.8&&!start.back&&!start.lift);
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
  assert.ok(!blast.back&&blast.flash&&!blast.drop);
  assert.ok(tick(.02).back>0);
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

test('Fast emission and lamp tracks are registered to the current hand lens',()=>{
  const layout=kitLayout;
  const hand=new T.Group(),cam=new T.PerspectiveCamera(handFov,16/9,.02,3);
  for(let slot=1;slot<=3;slot++){
    presentKit(hand,{gun:slot});
    hand.updateMatrixWorld(true);
    const {region:[x,y,w,h],centers,meter}=layout.guns[slot];
    assert.ok(x>=0&&y>=0&&x+w<=layout.height*1.1&&y+h<=layout.height*.7);
    const p=new T.Vector3(...handFlash[slot]).applyMatrix4(hand.matrixWorld).project(cam);
    const [tx,ty]=layout.guns[slot].tip;
    assert.ok(Math.abs(tx-(.1+p.x*cam.aspect*.5)*layout.height)<.001);
    assert.ok(Math.abs(ty-(.1-p.y*.5)*layout.height)<.001);
    if(slot===1){
      assert.equal(centers.length,layout.cols*layout.rows);
      for(const [u,v,r] of centers)assert.ok(u>x&&v>y&&v<y+h&&r>u&&r<x+w);
    }else{
      assert.equal(meter.length,slot===2?7:3);
      for(const cell of meter)assert.equal(cell.length,6);
    }
  }
});
