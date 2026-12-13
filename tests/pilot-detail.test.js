import test from 'node:test';
import assert from 'node:assert/strict';
import {Vector3} from 'three';
import {suitMeshes,detailBand} from '../public/art/suits.js';

const ctx={fillRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},
  createRadialGradient:()=>({addColorStop(){}})};
globalThis.document={createElement:()=>({getContext:()=>ctx}),createElementNS:()=>({addEventListener(){}})};
const {makePilot,animatePilot}=await import('../public/art/pilots.js');

test('small camera changes keep the same detail but zoom and budget changes apply immediately',()=>{
  let level;
  const levels=[22,57,131],reduced=[32,76];
  const choose=(size,sizes=levels)=>level=detailBand(size,level,sizes,.9);
  assert.deepEqual([21,22,21,20,19,12].map(k=>choose(k)),[0,1,1,1,0,0]);
  assert.equal(choose(250),3);
  assert.equal(choose(250,reduced),2);
  assert.equal(choose(22,reduced),0);
  assert.equal(choose(250),3);
  assert.equal(choose(1),0);
});

test('GPU skins share the geometry on both teams and keep each paint job and bone binding intact',()=>{
  for(let style=0;style<3;style++){
    const a=makePilot(0,0,style),b=makePilot(4,1,style);
    for(let l=0;l<4;l++){
      const parts=suitMeshes(style,0,l);
      for(const [i,g] of a.shells[l].entries()){
        const other=b.shells[l][i];
        assert.equal(g.index,other.index);
        assert.equal(g.attributes.position,other.attributes.position);
        assert.notEqual(g.attributes.color,other.attributes.color);
        if(!i)assert.notDeepEqual(g.attributes.color.array,other.attributes.color.array);
        const {position,skinIndex,skinWeight}=g.attributes;
        for(let n=0;n<position.count;n++){
          assert.equal(skinWeight.getX(n),1);
          assert.ok(skinIndex.getX(n)<a.layers[i].skeleton.bones.length);
        }
        const source=parts.filter(p=>p.lit===Boolean(i)&&a.joints[p.joint]);
        assert.equal(position.count,source.reduce((sum,p)=>sum+p.geometry.attributes.position.count,0));
        assert.ok(g.index.array.every(n=>n<position.count));
      }
    }
  }
});

test('crossing multiple detail bands updates both suit and equipment without duplicate meshes',()=>{
  const p={id:0,style:1,team:0,x:0,y:0,z:30,vx:0,vy:0,vz:0,yaw:0,pitch:0,alive:true,
    grounded:true,weapon:2,wallReady:0,dodgeUntil:0,jumpAt:0};
  const state={round:1,time:5,players:[p],effects:[],map:'spire'};
  const model=makePilot(0,0,1);
  function render(size){
    state.time+=.05;
    animatePilot(model,p,state,.05,new Vector3(),30*size);
    const held=model.joints.gun.children.filter(obj=>obj.isGroup);
    assert.deepEqual(held,[model.carried]);
    assert.equal(model.layers[0].geometry,model.shells[model.detail][0]);
    return [model.detail,model.weaponDetail];
  }
  assert.deepEqual(render(127),[3,2]);
  assert.deepEqual(render(22),[1,0]);
  assert.deepEqual(render(8),[0,0]);
  assert.deepEqual(render(126),[3,2]);
  assert.deepEqual(render(54),[2,1]);
  assert.deepEqual(render(36),[2,1]);
  assert.deepEqual(render(25),[1,0]);
  assert.deepEqual(render(36),[1,1]);
  assert.deepEqual(render(50),[2,1]);
});

test('medium pickup meshes preserve proportions while reducing submitted geometry',async()=>{
  const {weapon,medkit}=await import('../public/art/figures.js');
  const {Box3}=await import('three');
  function inspect(item){
    let triangles=0;
    item.traverse(o=>{
      if(o.isMesh)triangles+=(o.geometry.index?.count??o.geometry.attributes.position.count)/3;
    });
    return {bounds:new Box3().setFromObject(item),triangles};
  }
  for(const build of [medkit,...[1,2,3].map(slot=>small=>weapon(slot,small))]){
    const hi=inspect(build(false)),mid=inspect(build(true));
    assert.ok(mid.triangles<hi.triangles*.23);
    assert.ok(mid.bounds.min.distanceTo(hi.bounds.min)<.05);
    assert.ok(mid.bounds.max.distanceTo(hi.bounds.max)<.05);
  }
});

test('nearby pilots independently animate their equipment and recover from impacts',async()=>{
  const {releasePilot}=await import('../public/art/pilots.js');
  const a=makePilot(0,0,0),b=makePilot(1,1,1);
  const players=[0,1].map(id=>({id,style:id,team:id,x:0,y:0,z:1,vx:0,vy:0,vz:0,yaw:0,pitch:0,
    alive:true,grounded:true,weapon:2,wallReady:0,dodgeUntil:0,jumpAt:0}));
  const state={round:1,time:5,players,effects:[],map:'spire'};
  function advance(){
    state.time+=1/60;
    for(const p of [a,b])animatePilot(p,players[p.slot],state,1/60,new Vector3(),450);
  }
  advance();
  state.effects=[{id:1,owner:0,kind:'orb'},{id:2,owner:0,kind:'impact',victim:1,amount:50}];
  advance();advance();
  assert.ok(a.carried.slide.position.length()>.04);
  assert.equal(b.carried.slide.position.length(),0);
  assert.ok(b.layers[0].material.emissive.r>.25);
  assert.equal(a.layers[0].material.emissive.r,0);
  for(let i=0;i<30;i++)advance();
  assert.equal(a.carried.slide.position.length(),0);
  assert.equal(b.layers[0].material.emissive.r,0);
  releasePilot(a);releasePilot(b);
});
