import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../game/match.js';
import {RESPAWN_SECONDS} from '../shared/rules.js';
import {newRig,pose} from '../public/art/motion.js';
import {Vector3} from 'three';
import {frames,styleFor,suitMeshes} from '../public/art/suits.js';

function scene(id,spawn={}){
  const match=new Match(11);
  for(let i=0;i<8;i++)match.join('Pilot '+i);
  match.step(4);
  const p=match.players[id],r=newRig(id,p.team);
  Object.assign(p,{x:0,y:0,z:29,yaw:0,inventory:[1,2,3]},spawn);
  function tick(input={}){
    match.input(id,{yaw:p.yaw,pitch:p.pitch,weapon:p.weapon,...input});
    match.step(1/60);
    const snap=match.snapshot();
    pose(r,snap.players[id],snap,1/60);
    for(const joint of Object.values(r.joints))assert.ok(joint.matrixWorld.elements.every(Number.isFinite));
    return r.pose;
  }
  tick();
  return {match,p,r,tick};
}

test('both teams have all three silhouettes and intact joint meshes at every detail level',()=>{
  for(const team of [0,1]){
    const slots=Array.from({length:4},(_,n)=>n+4*team);
    assert.equal(new Set(slots.map(styleFor)).size,3);
    for(const id of slots.slice(0,3)){
      const {joints,style}=newRig(id,team);
      for(let lod=0;lod<4;lod++){
        const parts=suitMeshes(style,team,lod);
        for(const joint of [...Object.keys(joints),'gun1','gun2','gun3']){
          if(joint==='gun'||joint==='mantle'&&style!==1)continue;
          assert.ok(parts.some(p=>p.joint===joint),joint+' at level '+lod);
        }
        for(const {geometry,colors} of parts){
          assert.equal(geometry.attributes.position.array.length,colors.length);
          assert.ok(geometry.attributes.normal.array.every(Number.isFinite));
          assert.ok(geometry.index.array.every(i=>i<geometry.attributes.position.count));
        }
      }
    }
  }
});

for(const id of [4,5,6]){
  const name=frames[styleFor(id)].name;
  test(name+' plants a foot in world space during a stride and does not spin at the yaw seam',()=>{
    const {r,tick}=scene(id,{yaw:Math.PI-.01});
    const base=r.joints.head.position.clone();
    for(let i=0;i<21;i++)tick({yaw:-Math.PI+.01});
    assert.ok(Math.abs(r.yaw-Math.PI)<.02);
    assert.ok(r.joints.head.position.distanceTo(base)>.0001);
    let planted=0;
    for(let i=0;i<68;i++){
      const foot=r.joints.foot0.matrixWorld.elements;
      const x=foot[12],z=foot[14],pinned=r.contacts[0].planted;
      tick({forward:i<46?1:0,strafe:i>=46?1:0});
      if(i>12&&pinned&&r.contacts[0].planted&&!r.contacts[0].reach){
        assert.ok(Math.hypot(foot[12]-x,foot[14]-z)<.032,'boot shifted during contact');
        planted++;
      }
    }
    assert.ok(planted>=4);
  });
  test(name+' follows jump, second impulse, landing, dash, rebound, tether and thrust',()=>{
    const {tick}=scene(id);
    tick({jump:true});
    for(let i=0;i<23;i++)tick();
    assert.ok(tick({jump:true}).air>.93);
    let flip=0,land=0,dash=0;
    for(let i=0;i<110;i++){
      const pose=tick({dodge:i===96?'dash':null});
      flip=Math.max(flip,pose.flip);land=Math.max(land,pose.land);dash=Math.max(dash,pose.dash);
    }
    assert.ok(flip>.95&&land>.25&&dash>.9);
    const wall=scene(id,{x:8.78,z:25,y:.11,yaw:Math.PI/2});
    let bounce=0;
    for(let i=0;i<55;i++)bounce=Math.max(bounce,wall.tick({forward:i>=3&&i<17?-1:0,jump:i===6||i===17}).bounce);
    assert.ok(bounce>.95);
    const rope=scene(id,{z:30,pitch:.45});
    let pull=0;
    for(let i=0;i<40;i++)pull=Math.max(pull,rope.tick({grapple:true}).pull);
    assert.ok(pull>.95);
    const pack=scene(id);
    for(let i=0;i<24;i++)pack.tick({jet:true});
    assert.ok(pack.r.pose.jet>.95);
  });
  test(name+' changes grip, recoils once per event, flinches, collapses and resets on respawn',()=>{
    const {tick,p,r,match}=scene(id);
    const kick=[];
    for(const weapon of [2,1,3]){
      for(let i=0;i<58;i++)tick({weapon});
      assert.equal(r.weapon,weapon);
      tick({weapon,fire:true});
      assert.equal(r.shotTime,0);
      kick.push(tick().kick);
      assert.ok(r.shotTime>0);
    }
    assert.ok(kick[0]<kick[1]&&kick[1]<kick[2]);
    match.damage(p,match.players[1],30);
    for(let i=0;i<6;i++)tick();
    assert.ok(r.pose.hit>.25);
    match.damage(p,match.players[1],80);
    for(let i=0;i<60;i++)tick();
    assert.ok(r.group.visible&&r.pose.settle>.99);
    assert.ok(r.joints.head.position.y<.52);
    for(let i=0;i<123;i++)tick();
    assert.ok(!p.alive&&!r.group.visible);
    for(let i=0;i<(RESPAWN_SECONDS-3)*60;i++)tick();
    assert.ok(p.alive&&r.group.visible&&r.pose.fall===0);
    assert.equal(r.weapon,2);
  });
}

test('joining during respawn uses the original death time and never replays a settled body',()=>{
  const {match,p}=scene(4);
  match.damage(p,null,100);
  for(const [dt,visible] of [[1,true],[2.3,false]]){
    match.step(dt);
    const snapshot=match.snapshot(), r=newRig(p.id,p.team);
    pose(r,snapshot.players[p.id],snapshot,1/60);
    assert.equal(r.group.visible,visible);
    assert.ok(r.pose.settle>.99);
  }
});

test('team variants reuse topology but keep independently colored paint',()=>{
  for(let style=0;style<3;style++)for(let lod=0;lod<4;lod++){
    const red=suitMeshes(style,0,lod),blue=suitMeshes(style,1,lod);
    assert.equal(red.length,blue.length);
    for(let i=0;i<red.length;i++)assert.equal(red[i].geometry,blue[i].geometry);
    const chest=parts=>parts.find(p=>p.joint==='chest'&&!p.lit).colors;
    assert.notDeepEqual(chest(red),chest(blue));
  }
});

test('hands move first, the shoulder follows and all five firing actions recover cleanly',()=>{
  const shots={};
  for(const [kind,weapon,alt] of [['beam',2,false],['orb',2,true],['sniper',1,false],['rocket',3,false],['salvo',3,true]]){
    const {tick,r}=scene(4,{weapon});
    tick({fire:true,alt});
    assert.equal(r.shotKind,kind);
    const frames=Array.from({length:60},()=>tick());
    const peak=metric=>frames.reduce((i,p,n)=>p[metric]>frames[i][metric]?n:i,0);
    assert.ok(peak('kick')<peak('shoulder')&&peak('shoulder')<peak('recovery'),kind);
    assert.ok(frames[peak('recovery')].recovery>0);
    for(const k of ['kick','shoulder','recovery','twist'])assert.equal(frames.at(-1)[k],0);
    shots[kind]=frames[peak('kick')];
  }
  assert.ok(shots.orb.kick>shots.beam.kick&&shots.beam.twist*shots.orb.twist<0);
  assert.ok(shots.salvo.kick>shots.rocket.kick);
});

test('the carried model tracks each shot independently of the running and dashing torso',()=>{
  for(const id of [4,5,6])for(const [kind,weapon,alt] of [['beam',2,false],['orb',2,true],['sniper',1,false],['rocket',3,false],['salvo',3,true]]){
    const {match,r,p,tick}=scene(id,{weapon});
    for(let i=0;i<8;i++)tick({forward:1,strafe:.34,dodge:i===4?'dash':null});
    tick({yaw:.32,pitch:.23,fire:!alt,alt,forward:1});
    const event=match.effects.find(e=>e.owner===id&&e.kind===kind);
    assert.ok(event&&r.dash>.6,kind);
    const {gun}=r.joints;
    const facing=new Vector3(0,0,-1).transformDirection(gun.matrixWorld);
    const dir=(kind==='beam'||kind==='sniper')
      ?new Vector3(event.ex,event.ey,event.ez).sub(gun.getWorldPosition(new Vector3())).normalize()
      :new Vector3(-Math.sin(p.yaw)*Math.cos(p.pitch),Math.sin(p.pitch),-Math.cos(p.yaw)*Math.cos(p.pitch));
    assert.ok(facing.angleTo(dir)<.001,kind+' '+id+' firing angle '+facing.angleTo(dir));
    // Turning after release must not generate another burst or redirect it.
    tick({yaw:.4,pitch:.3});
    assert.ok(r.shotTime>0 && r.shotTime<.035);
    if(alt||weapon===3){
      assert.ok(new Vector3(0,0,-1).transformDirection(gun.matrixWorld).angleTo(dir)<.001);
    }
  }
});

test('the support palm follows its mount through recoil, strafe, jump and weapon draws',()=>{
  for(const id of [4,5,6]){
    const {r,tick}=scene(id);
    const mounts=new Map();
    for(const weapon of [2,1,3,2]){
      for(let i=0;i<72;i++){
        tick({weapon,fire:i===23,strafe:.29*Math.sin(i*.16),jump:i===38,pitch:.62*Math.sin(i*.22)});
        assert.ok(r.alive);
        const {hand0,gun,arm0,fore0}=r.joints;
        const local=hand0.position.clone().sub(gun.position).applyQuaternion(gun.quaternion.clone().invert());
        if(!mounts.has(r.weapon))mounts.set(r.weapon,local);
        assert.ok(mounts.get(r.weapon).distanceTo(local)<1e-5);
        assert.ok(Math.abs(arm0.position.distanceTo(fore0.position)-.322)<1e-5);
        assert.ok(Math.abs(hand0.position.distanceTo(fore0.position)-.344)<1e-5);
      }
    }
    assert.equal(mounts.size,3);
  }
});
