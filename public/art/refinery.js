import {gantry} from './gantry.js';
// Static service architecture. Keep solid silhouettes outside the playable
// volumes and batch the colored trim separately from textured cladding.
import * as T from 'three';
import {platforms,groundY} from '../../shared/arena.js';
import {box,cyl,batch,strut,seeded,teamColors,glow} from './mesh.js';
import {cable,structure,casing,iron,edge,copper,soot} from './foundry.js';

export function refinery(parent) {
  const g=new T.Group(), rng=seeded(931);
  parent.add(g);
  const panels=new Map();
  // One instanced draw per kind of panel, including their normal and ARM maps.
  function panel(id,x,y,z,w,h,yaw=0,pitch=0,roll=0){
    if(!panels.has(id))panels.set(id,[]);
    const matrix=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,roll,'YXZ'));
    matrix.scale(new T.Vector3(w,h,1)).setPosition(x,y,z);
    panels.get(id).push(matrix);
  }
  const skin=.011;
  for(const p of platforms){
    const {x,z,x0,x1,y0,y1,z0,z1,pillar}=p, w=x1-x0,d=z1-z0;
    panel('hatch',x,y1+.013,z,w-.18,d-.14,0,-Math.PI/2);
    for(const s of [-1,1]) {
      const turn=s>0?0:Math.PI;
      panel('rail',x,y1-.405,z+s*(d/2+skin),w,.45,turn);
      panel('rail',x+s*(w/2+skin),y1-.405,z,d,.45,s*Math.PI/2);
      if(!pillar){
        if(s<0)continue;
        panel('dynamo',x,y0-.014,z,w-.06,d-.06,0,Math.PI/2);
        for(let k=0;k<3;k++) {
          const y=y1-.67-.117*k;
          cyl(g,x,y,z,1.64-.16*k,1.68-.16*k,.062,iron,28);
        }
        continue;
      }
      panel('lift',x,(y1-.5)/2,z+s*(d/2-.045),w-.25,y1-.5,turn);
      panel('exchanger',x+s*(w/2-.056),(y1-.5)/2,z,d-.14,y1-.5,s*Math.PI/2);
      for(const t of [-1,1]) {
        const u=x+s*(w/2-.16),v=z+t*(d/2-.16);
        cyl(g,u,(y1+y0)/2-.25,v,.208,.208,y1-y0-.54,iron,16);
        for(let j=0;j<5;j++)cyl(g,u,j*1.2+.33,v,.239,.239,.12,j%2?copper:soot,16);
        strut(g,[u,.03,v],[u-s*.92,1.32,v],.198,.31,iron);
      }
    }
  }
  for(let i=0;i<2;i++){
    const sign=i?-1:1,z=a=>a*sign,tc=teamColors[i], crest=i?'cobalt':'cinder';
    const turn=i?0:Math.PI;
    for(let j=-1;j<=1;j++){
      panel(j?'turbine':crest,j*4.8,4.15,z(51.18),4.78,8.22,turn);
      for(const s of [-1,1]){
        const v=z(45+j*4.35);
        panel(j?'turbine':crest,7.18*s,4.15,v,4.32,8.25,-s*Math.PI/2);
        panel('turbine',8.02*s,4.15,v,4.32,8.25,s*Math.PI/2);
        for(let k=0;k<2;k++){
          const u=(6.9-.24*k)*s;
          cyl(g,u,3.69,v+2.055,.12,.12,7.33,k?copper:iron,16);
          for(let h=0;h<5;h++)cyl(g,u,.26+h*1.58,v+2.055,.136,.136,.127,edge,12);
        }
        cable(g,[[s*6.84,5.7,v-2],[s*6.93,4.45,v-.5],[s*6.88,4.68,v+1.2],[s*6.83,5.5,v+2]],.043,soot,false,14);
        box(g,s*6.65,5.85,v,1,.24,.9,soot);
        box(g,s*6.58,5.71,v,.75,.045,.65,0xffda88,true);
        glow(parent,0xff9546,4,.42).position.set(s*6.47,5.6,v);
      }
      box(g,0,8.03,z(45+j*4.35),14,.37,.64,iron);
      box(g,0,7.815,z(45+j*4.35),7,.04,.11,tc.light,true);
    }
    panel('rail',0,6.92,z(37.955),8.28,2.59,turn);
    panel('rail',0,6.92,z(39.035),8.28,2.59,turn+Math.PI);
    panel('hatch',0,9.012,z(45),16.7,14.62,0,-Math.PI/2);
    for(const s of [-1,1]){
      gantry(s,sign,(u,y,v,w,h,normal,angle)=>{
        panel('gantry'+i,u,y,v,w,h,normal>0?0:Math.PI,0,angle);
      });
      // Edge service pylons stand beyond the ridge. Pipes and conduits
      // carry accent light from the vaults up toward the suspended decks.
      for(let n=0;n<4;n++){
        const x=s*(25+7*(n%2)),v=z(4+10*n),h=11+(n*13)%17;
        box(g,x,h*.5-5,v,6.6,h+10,7.9,soot);
        for(let a=0;a<3;a++)panel((a+n)%2?'turbine':'exchanger',x-s*3.31,h-3.6-a*7.3,v,7.8,7.24,-s*Math.PI/2);
        panel(n%2?'turbine':'exchanger',x,h-4,v-4*sign,6.51,8,turn);
        box(g,x,h-.9,v,6.97,.24,8.24,tc.signal,true);
        for(const dx of [-1,1]){
          cyl(g,x+s*dx*1.65,h+2.46,v,1.34,1.53,5.6,iron,24);
          for(let a=0;a<5;a++)cyl(g,x+s*dx*1.65,h+.74+a,v,1.52,1.52,.24,a===3?tc.signal:soot,24,a===3);
        }
        const top=h+6.5+rng()*5;
        cyl(g,x,top-3,v,.075,.212,6,iron,12);
        glow(parent,tc.light,3.1,.74).position.set(x,top,v);
        if(n<3)for(let k=0;k<2;k++)cable(g,[[x,h-2,v],[x+2*s,6-k,z(9+n*10)],
          [x+7*s*(n%2?-1:1),10,z(14+n*10)]],.09,soot);
      }
      // Directional light strip and a braided pair below the arch.
      cable(g,[[s*6.7,4.55,z(38)],[s*5.14,6.98,z(37.46)],[s*2.62,6.4,z(37.38)],[0,7.14,z(37.74)]],.087,soot);
      for(let j=0;j<6;j++){
        const v=z(39.6+2.2*j);
        box(g,s*8.13,3.87,v,.28,7.77,.29,iron);
        box(g,s*8.294,4.88,v,.04,2.4,.118,tc.signal,true);
      }
      // Small bolts and splinters next to the curbs, off the center lane.
      for(let j=0;j<92;j++){
        const x=s*(11+rng()*2.15),v=z(3+rng()*37),y=groundY(x,v);
        if(!Number.isFinite(y))continue;
        const size=.014+.091*rng()**3;
        box(g,x,y+.016,v,size*1.6,size*.4,size,j%6?iron:copper).rotation.y=rng()*6;
      }
    }
  }
  batch(g,structure,.18);
  for(const [name,instances] of panels){
    const tiles=new T.InstancedMesh(new T.PlaneGeometry(),casing(name),instances.length);
    instances.forEach((m,i)=>tiles.setMatrixAt(i,m));
    tiles.receiveShadow=true;
    parent.add(tiles);
  }
}
