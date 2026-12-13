import test from 'node:test';
import assert from 'node:assert/strict';
import {raster} from '../public/art/raster.js';

// A tiny framebuffer exercises the same near clip, mip choice and depth buffer
// as Fast, without requiring a browser or a WebGL driver.
function frame() {
  let pixels;
  const ctx={
    canvas:{width:32,height:32},
    createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
    putImageData:im=>{pixels=new Uint32Array(im.data.buffer);}
  };
  const world=raster(ctx,Array(6).fill(new Uint32Array(512*512)));
  world.begin({x:0,y:0,z:0},0,0,90);
  function quad(z,size=1,uv=1) {
    return [[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>({
      x:x*size,y:y*size,z,u:x>0?uv:0,v:y>0?uv:0
    }));
  }
  return {world,quad,pixel:(x=16,y=16)=>pixels[y*32+x]};
}

test('Fast culls offscreen faces and keeps the nearest opaque surface',()=>{
  const {world,quad,pixel}=frame();
  const paint=0xffccddee;
  world.face(quad(2),paint);
  world.face(quad(3,4),0xff202020);
  world.face(quad(1).map(p=>({...p,x:p.x+5})),0xffffffff);
  world.face(quad(1),{rgba:new Uint32Array([0]),width:1,height:1});
  world.finish();
  assert.equal(pixel(),paint);
  assert.equal(pixel(1,1),0xff202020);
  assert.equal(world.screen(0,0,-4),null);
  assert.equal(world.screen(0,0,-1).z,1);
});

test('Fast selects a distant mip without modifying the source quad',()=>{
  const {world,quad,pixel}=frame();
  const levels=Array.from({length:6},(_,i)=>{
    const width=256>>i;
    return {width,height:width,rgba:new Uint32Array(width*width).fill(0xff112200+i)};
  });
  const points=quad(2,1,256);
  const copy=structuredClone(points);
  world.face(points,{...levels[0],levels});
  world.finish();
  assert.equal(pixel(),0xff112204);
  assert.deepEqual(points,copy);
});

test('Fast clips a near corner and reuses the projection buffer safely',()=>{
  const {world,quad,pixel}=frame();
  const points=quad(2);
  points[0].z=-.5;
  world.face(points,0xffabc123);
  world.face(quad(-1),0xff00ff00);
  world.face(quad(4,5),0xff454545);
  world.finish();
  assert.equal(pixel(),0xffabc123);
  assert.equal(pixel(28,29),0xff454545);
});

test('a settled camera restores a complete sky and haze but leaves new actors unfiltered',()=>{
  const {world,quad,pixel}=frame();
  const paint=0xffdedede, actor=0xff0088ff;
  let renders=0;
  const backdrop=()=>{
    world.begin({x:0,y:0,z:0},0,0,90);
    world.terrain(()=>{renders++;world.face(quad(38,30),paint);});
  };
  backdrop();world.finish();
  const hazy=pixel();
  assert.notEqual(hazy,paint);
  backdrop();
  world.view.pixels[16*32+16]=actor;
  world.finish();
  assert.equal(pixel(),actor);
  backdrop();world.finish();
  assert.equal(renders,2);
  assert.equal(pixel(),hazy);
});

test('Fast filters a receding deck by distance even on a single long quad',()=>{
  const {world,pixel}=frame();
  const levels=Array.from({length:6},(_,i)=>{
    const width=256>>i;
    return {width,height:width,rgba:new Uint32Array(width*width).fill(0xff112200+i)};
  });
  const row=(z,v)=>[-1,1].map(x=>({x:x*z,y:1,z,u:x>0?256:0,v}));
  world.face([...row(1,0),...row(12,256).reverse()],{...levels[0],levels,density:14});
  world.finish();
  assert.equal(pixel(16,31),0xff112200);
  assert.ok(pixel(16,18)>pixel(16,31));
});
