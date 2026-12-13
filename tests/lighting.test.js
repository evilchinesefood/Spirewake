import test from 'node:test';
import assert from 'node:assert/strict';
import {raster} from '../public/art/raster.js';
import {lightField} from '../public/art/illumination.js';
import {newRig} from '../public/art/motion.js';

const paint=0xff404040;
const center=32*96+48;
const orb={kind:'orb',x:0,y:0,z:-8};

function scene(){
  const r=raster({
    canvas:{width:96,height:64},
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
  },[]);
  r.begin({x:0,y:0,z:0},0,0,60);
  const light=lightField(),{pixels,depth}=r.view;
  function wall(){
    pixels.fill(paint);
    depth.fill(r.view.f/8);
  }
  function update(options){
    light.update(r,{round:1,time:10,effects:[],players:[],pickups:[],projectiles:[],...options},0,{yaw:0},.56);
  }
  wall();
  return {r,light,pixels,depth,wall,update};
}

test('orb light fades with distance and spares foreground cover, sky and distant surfaces',()=>{
  const {light,depth,pixels,update}=scene();
  // All four samples fall in one low-detail lighting block.
  depth[center+1]*=4;
  depth[center+2]=0;
  depth[center+3]*=.4;
  update({projectiles:[orb]});
  const [red,,blue]=light.sample(orb);
  const edge=light.sample({...orb,x:2})[2];
  assert.ok(blue>red&&blue>edge&&edge>0);
  assert.deepEqual(light.sample({...orb,x:5}),[0,0,0]);
  assert.ok(pixels[center]>paint);
  assert.ok(pixels[center+4]>paint);
  for(const i of [1,2,3])assert.equal(pixels[center+i],paint);
  update({projectiles:[]});
  assert.deepEqual(light.sample(orb),[0,0,0]);
});

test('nearby flashes share a pass without lighting across a silhouette or leaking to the next frame',()=>{
  const {r,depth,pixels,update,wall}=scene();
  const near={...orb,z:-1},warm={...near,kind:'rocket',x:.4};
  const draw=projectiles=>{
    wall();
    depth.fill(r.view.f/1.2);
    depth[center+1]=0;
    depth[center+2]=r.view.f/5;
    depth[center+3]=r.view.f/.5;
    update({projectiles});
    for(let i=1;i<4;i++)assert.equal(pixels[center+i],paint);
    return pixels[center];
  };
  const blue=draw([near]),orange=draw([warm]),mixed=draw([near,warm]);
  assert.ok((mixed&255)>(blue&255));
  assert.ok((mixed>>16&255)>(orange>>16&255));
  assert.equal(draw([]),paint);
  assert.equal(draw([{...near,x:14}]),paint);
});

test('a blast leaves a cooling mark, then round changes and time rewinds clear it',()=>{
  for(const next of [{round:2,time:15},{round:1,time:3}]){
    const {light,pixels,wall,update}=scene();
    const blast={...orb,kind:'blast',id:42};
    update({effects:[blast]});
    assert.ok(light.sample(blast)[0]>0);
    wall();
    update({time:14});
    assert.deepEqual(light.sample(blast),[0,0,0]);
    assert.ok(pixels[center]<paint);
    wall();
    update(next);
    assert.equal(pixels[center],paint);
    update({...next,effects:[blast]});
    assert.ok(light.sample(blast)[0]>0,'a reused event ID belongs to the new timeline');
  }
});

test('a light centered beyond the viewport still reaches the visible edge of the deck',()=>{
  for(const [x,y,edge] of [[8,0,32*96+94],[-8,0,32*96+1],[0,6,48],[0,-6,63*96+48]]){
    const {pixels,update}=scene();
    update({projectiles:[{...orb,x,y}]});
    assert.ok(pixels[edge]>paint);
    assert.equal(pixels[center],paint);
  }
});

test('contact shadows darken the receiving deck only',()=>{
  const {r,light,pixels,depth}=scene();
  const rig=newRig(0,0);
  rig.group.position.set(0,0,-30);
  rig.group.updateMatrixWorld(true);
  r.begin({x:0,y:0,z:-22},0,0,90);
  depth.fill(r.view.f/8);
  depth[center-1]=0;
  depth[center+1]*=3;
  light.cast(r,rig);
  assert.ok((pixels[center]&255)<64);
  assert.equal(pixels[center-1],paint);
  assert.equal(pixels[center+1],paint);
});

test('a settled camera reuses only opaque terrain and invalidates on movement, rotation or zoom',()=>{
  const {r,depth,pixels,wall,update}=scene();
  const eye={x:0,y:0,z:0};
  let draws=0;
  function frame(yaw,pitch,fov){
    r.begin(eye,yaw,pitch,fov);
    r.terrain(()=>{draws++;wall();});
  }
  for(const [x,y,z,yaw,pitch,fov] of [
    [0,0,0,0,0,60],[1,0,0,0,0,60],[1,1,0,0,0,60],[1,1,1,0,0,60],
    [1,1,1,.4,0,60],[1,1,1,.4,.3,60],[1,1,1,.4,.3,27],
  ]){
    Object.assign(eye,{x,y,z});
    const before=draws;
    frame(yaw,pitch,fov);
    assert.equal(draws,before+1);
    frame(yaw,pitch,fov);
    const settled=draws;
    update({projectiles:[orb]});
    if(!x)assert.notEqual(pixels[center],paint);
    depth[center]=100; // foreground geometry from the dynamic pass
    frame(yaw,pitch,fov);
    assert.equal(draws,settled);
    assert.equal(pixels[center],paint);
    assert.equal(depth[center],Math.fround(r.view.f/8));
  }
});
