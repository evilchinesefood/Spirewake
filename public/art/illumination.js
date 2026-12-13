// Lighting for the software renderer. Work in view space against the opaque
// depth buffer, before suits and particles. No second copy of the scene.
import {floorY} from '../../shared/arena.js';

const ice=0x29ccff,amber=0xff6619,plasma=0xb46aff;
const shots=new Set(['beam','sniper','rocket','salvo','orb']);
const pickups={rocket:amber,sniper:plasma,health:0x2cfda7};
const tone=kind=>kind==='beam'||kind==='orb'?ice:kind==='sniper'||kind==='combo'?plasma:amber;
const sq=x=>x*x;

// Skip rows outside the projected light volume. Tighten the depth interval
// before reconstructing camera-space positions on affected surfaces.
function illuminate(r,light,stride,wide){
  const {x,y,z,radius:R,color,gain,mark}=light;
  const {width,height,cx,cy,f,depth,rgba}=r.view;
  const a=r.transform(x,y,z);
  if(a.z+R<=.1)return;
  if(Math.abs(a.x)*f>cx*a.z+R*Math.sqrt(f*f+cx*cx) ||
     Math.abs(a.y)*f>cy*a.z+R*Math.sqrt(f*f+cy*cy))return;
  if(wide && a.z<=R+.1){
    wide.push({x:a.x,y:a.y,z:a.z,inv:1/(R*R),low:f/(a.z+R),gain,
      red:color>>16,green:color>>8&255,blue:color&255});
    return;
  }
  // Use the tangent rays of the light sphere for the screen bounds.
  // Projecting a box at its nearest depth can cover the entire arena
  // even if only a sliver of a flash is visible. Keep the full viewport
  // when the sphere crosses the eye plane.
  let l=0,top=0,right=width,bottom=height;
  if(a.z>R+.1){
    const plane=a.z*a.z-R*R,scale=f/plane;
    const sx=cx+scale*a.x*a.z,sy=cy+scale*a.y*a.z;
    const rx=scale*R*Math.sqrt(plane+a.x*a.x);
    const ry=scale*R*Math.sqrt(plane+a.y*a.y);
    l=Math.max(0,Math.floor(sx-rx));right=Math.min(width,Math.ceil(sx+rx));
    top=Math.max(0,Math.floor(sy-ry));bottom=Math.min(height,Math.ceil(sy+ry));
  }
  if(l>=right||top>=bottom)return;
  const low=f/(a.z+R),high=f/Math.max(.01,a.z-R),inv=1/(R*R);
  const red=color>>16,green=color>>8&255,blue=color&255;
  const broad=right-l>width*.49;
  const step=mark?broad&&stride>1?2:1:right-l<60?1:stride;
  for(let yy=top;yy<bottom;yy+=step){
    const dy=yy-cy+.5;
    for(let xx=l,idx=yy*width+l;xx<right;xx+=step,idx+=step){
      const d=depth[idx];
      if(d<low||d>high)continue;
      const w=1/d,u=(xx-cx+.5)*w-a.x,v=dy*w-a.y,t=f*w-a.z;
      const norm=(u*u+v*v+t*t)*inv;
      if(norm>=1)continue;
      if(mark){
        // A noisy carbon center and a short-lived incandescent perimeter.
        // Anchor the pattern in world space, including on side walls.
        const {s,c,sp,cp}=r.view;
        const fw=t*cp+v*sp;
        const X=(c*u-s*fw)*23|0,Y=(t*sp-v*cp)*23|0,Z=(-s*u-c*fw)*23|0;
        const hash=Math.imul(X*457+Y*929+Z*2707,1597334677)>>>24;
        const edge=norm*(.79+hash*.0021);
        const hot=Math.max(0,1-Math.abs(edge-.38)*6)*mark.heat*(.24+hash*.003);
        const dark=1-gain*Math.max(0,1-edge)*(.82+hash*.00062);
        const maxY=Math.min(step,bottom-yy),maxX=Math.min(step,right-xx);
        const dr=hot*red,dg=hot*green,db=hot*blue;
        for(let j=0;j<maxY;j++)for(let h=0,i=idx+j*width;h<maxX;h++,i++){
          if(Math.abs(depth[i]-d)>.1*d)continue;
          const n=i*4;
          rgba[n]=rgba[n]*dark+dr;rgba[n+1]=rgba[n+1]*dark+dg;rgba[n+2]=rgba[n+2]*dark+db;
        }
        continue;
      }
      const att=gain*sq(1-norm)/(.98+3.8*norm);
      // Decimate the falloff, never the depth test across a silhouette.
      const maxDy=Math.min(step,bottom-yy),maxDx=Math.min(step,right-xx);
      for(let j=0;j<maxDy;j++)for(let h=0,i=idx+j*width;h<maxDx;h++,i++){
        if(Math.abs(depth[i]-d)>.14*d)continue;
        const n=i*4;
        const bounce=att*(.43+.003*rgba[n+1]);
        rgba[n]+=red*bounce;rgba[n+1]+=green*bounce;rgba[n+2]+=blue*bounce;
      }
    }
  }
}

// In a corner, several nearby flashes can each cover the whole viewport.
// Evaluate their shared 4x4 samples together and touch the wall only once.
// Scorch marks keep their own world-space pattern and are drawn first.
function overlappingLights({width,height,cx,cy,f,depth,rgba},wide){
  let low=Infinity;
  for(const light of wide)low=Math.min(low,light.low);
  for(let y=0;y<height;y+=4){
    const bottom=Math.min(y+4,height);
    for(let x=0,idx=y*width;x<width;x+=4,idx+=4){
      const d=depth[idx];
      if(d<low)continue;
      const u=(x-cx+.5)/d,v=(y-cy+.5)/d,z=f/d;
      let red=0,green=0,blue=0;
      for(let i=0;i<wide.length;i++){
        const l=wide[i];
        const norm=(sq(u-l.x)+sq(v-l.y)+sq(z-l.z))*l.inv;
        if(norm>=1)continue;
        // Factor out the surface color. Each earlier light also raises
        // the green-channel response used by the next additive pass.
        const att=l.gain*sq(1-norm)/(.98+3.8*norm)*(1+.003*green);
        red+=l.red*att;green+=l.green*att;blue+=l.blue*att;
      }
      if(red+green+blue<.4)continue;
      const count=Math.min(4,width-x);
      for(let row=y;row<bottom;row++){
        const start=row*width+x;
        for(let j=start;j<start+count;j++){
          if(Math.abs(depth[j]-d)>.14*d)continue;
          const n=j*4,bounce=.43+.003*rgba[n+1];
          rgba[n]+=red*bounce;rgba[n+1]+=green*bounce;rgba[n+2]+=blue*bounce;
        }
      }
    }
  }
}

// Cast each limb along the same key as the platform shadows. Use the actual
// receiving surface and reciprocal depth to keep shadows off walls and gaps.
const limbs=[
  ['belt','chest',.22],['chest','head',.29],['arm0','arm1',.196],
  ['arm0','fore0',.135],['arm1','fore1',.135],['fore0','hand0',.115],['fore1','hand1',.115],
  ['thigh0','shin0',.126],['thigh1','shin1',.126],['shin0','foot0',.098],['shin1','foot1',.098]
];
function cast(r,pilot,floorY){
  const base=pilot.group.position;
  const floor=floorY(base.x,base.z,base.y,.34);
  const h=base.y-floor;
  if(!Number.isFinite(floor)||h>6||pilot.death>2.7)return;
  const p=r.transform(base.x,floor,base.z);
  const {width,height,cx,cy,depth,f,rgba}=r.view;
  if(p.z<.28||Math.abs(p.x)>cx*p.z/f+5||Math.abs(p.y)>cy*p.z/f+2)return;
  const k=f/p.z,far=k<15;
  const points={};
  function project(name){
    if(points[name])return points[name];
    const m=pilot.joints[name].matrixWorld.elements;
    const lift=Math.max(0,m[13]-floor);
    const x=m[12]+.54*lift,z=m[14]+.32*lift;
    const y=floorY(x,z,floor+.26);
    if(!Number.isFinite(y)||Math.abs(y-floor)>.49)return null;
    const a=r.transform(x,y+.025,z);
    if(a.z<.2)return null;
    const s=f/a.z;
    return points[name]={x:cx+a.x*s,y:cy+a.y*s,k:s};
  }
  // Capsules projected onto the deck. Alpha doubles as a one-bit coverage
  // mask so the shadow is composited only once where several bones meet.
  const flat=Math.min(.96,Math.max(.145,Math.abs(r.view.eye.y-floor)/p.z));
  const shade=.54*Math.max(0,1-h/6)*(pilot.death>2.1?.5:1);
  function capsule(a,b,size,intensity){
    if(!a||!b)return;
    const rad=Math.max(1,Math.min(k*size,150)),rz=Math.max(.88,rad*flat);
    const x0=Math.max(0,Math.floor(Math.min(a.x,b.x)-rad)),x1=Math.min(width,Math.ceil(Math.max(a.x,b.x)+rad));
    const y0=Math.max(0,Math.floor(Math.min(a.y,b.y)-rz)),y1=Math.min(height,Math.ceil(Math.max(a.y,b.y)+rz));
    const vx=(b.x-a.x)/rad,vy=(b.y-a.y)/rz,inv=1/(vx*vx+vy*vy+.00001);
    for(let y=y0;y<y1;y++)for(let x=x0,i=y*width+x0;x<x1;x++,i++){
      const n=i*4;
      if(!depth[i]||rgba[n+3]!==255)continue;
      const dx=(x+.5-a.x)/rad,dy=(y+.5-a.y)/rz;
      const u=Math.max(0,Math.min(1,(dx*vx+dy*vy)*inv));
      const d=sq(dx-u*vx)+sq(dy-u*vy);
      if(d>1||Math.abs(depth[i]-a.k-u*(b.k-a.k))>k*(.04+size*1.65/p.z))continue;
      const soft=Math.min(1,(1-d)*(h>.5?1.2:3));
      const t=intensity*soft;
      rgba[n]*=1-t;rgba[n+1]*=1-t*.94;rgba[n+2]*=1-t*.78;
      if(soft>.48)rgba[n+3]=254;
    }
  }
  const center={x:cx+p.x*k,y:cy+p.y*k,k};
  capsule(center,center,.55,.47/(1+h*2));
  if(!far)for(const [a,b,radius] of limbs) capsule(project(a),project(b),radius+.028*h,shade);
}

export function lightField(surface=floorY){
  let round,last=-1,time=-1;
  const lights=[],wide=[],marks=[],bursts=[],life=new Map();
  function add(x,y,z,radius,color,gain){
    lights.push({x,y,z,radius,color,gain});
  }
  function update(r,state,id,view,scale){
    if(round!==state.round||state.time<time){
      last=-1;round=state.round;marks.length=bursts.length=0;life.clear();
    }
    time=state.time;lights.length=0;
    const {eye}=r.view;
    for(const e of state.effects){
      if(e.id<=last)continue;
      last=e.id;
      const ray=e.kind==='beam'||e.kind==='sniper',blast=e.kind==='blast'||e.kind==='combo';
      const color=e.orb?ice:tone(e.kind);
      if(shots.has(e.kind)){
        const a=state.players[e.owner],yaw=a.id===id?view.yaw:a.yaw;
        bursts.push({x:e.x-Math.sin(yaw)*.85,y:e.y-.18,z:e.z-Math.cos(yaw)*.85,
          radius:ray?4.65:5.1,color,gain:1.12,start:time,span:.155});
      }
      if(ray){
        // Light the portion of a tracer nearest the viewer, even on a miss.
        const dx=e.ex-e.x,dy=e.ey-e.y,dz=e.ez-e.z;
        const len=sq(dx)+sq(dy)+sq(dz);
        if(len>25){
          const along=((eye.x-e.x)*dx+(eye.y-e.y)*dy+(eye.z-e.z)*dz)/len;
          const t=Math.min(.8,Math.max(3/Math.sqrt(len),along));
          bursts.push({x:e.x+t*dx,y:e.y+t*dy,z:e.z+t*dz,
            radius:3.38,color,gain:.53,start:time,span:.129});
        }
        if(!e.solid)continue;
      }
      const pt=ray?{x:e.ex,y:e.ey,z:e.ez}:e;
      if(blast||ray){
        const hit=state.effects.some(q=>q.kind==='impact'&&q.owner===e.owner&&
          sq(q.x-pt.x)+sq(q.y-pt.y)+sq(q.z-pt.z)<1.6);
        if(blast||!hit){
          const radius=blast?e.orb?.86:1.94:.42;
          // Several rounds in one spot leave a single refreshed scorch.
          // Otherwise repeated shots compound into a solid black disc.
          const old=marks.findIndex(m=>m.radius===radius&&
            sq(m.x-pt.x)+sq(m.y-pt.y)+sq(m.z-pt.z)<sq(radius*.36));
          if(old>=0)marks.splice(old,1);
          marks.push({x:pt.x,y:pt.y,z:pt.z,radius,color,start:time});
        }
      }
      if(ray||blast||e.kind==='pickup'||e.kind==='impact'){
        bursts.push({x:pt.x,y:pt.y,z:pt.z,radius:blast?7.8:ray?3.85:2.5,
          color:e.kind==='pickup'?pickups[e.item]:color,gain:blast?1.85:.89,start:time,span:blast?.59:.245});
      }
    }
    while(marks.length>18||marks.length&&time-marks[0].start>14)marks.shift();
    for(const mark of marks){
      const age=time-mark.start;
      mark.heat=Math.max(0,1-age/3.1);
      mark.gain=Math.min(1,(14-age)/3);
      if(sq(eye.x-mark.x)+sq(eye.z-mark.z)<625)illuminate(r,{...mark,mark},scale<.68?2:1);
    }
    for(const p of state.players){
      const old=life.get(p.id);
      if(old?p.alive!==old.alive:state.countdown&&p.alive)bursts.push({x:p.x,y:p.y+.87,z:p.z,radius:4,color:p.alive?ice:amber,gain:.77,start:time,span:.52});
      life.set(p.id,p);
      if(p.alive&&p.hook)add(p.hook.x,p.hook.y,p.hook.z,2,0xffab33,.59);
      if(p.alive&&(p.jet||p.hook||p.dodgeUntil>time||p.wallReady>time||p.jumpAt>time-.16))
        add(p.x,p.y+.44,p.z,2.16,p.hook||p.wallReady>time?0xffb643:ice,.45);
    }
    for(let i=bursts.length-1;i>=0;i--){
      const b=bursts[i],age=(time-b.start)/b.span;
      if(age>=1){bursts.splice(i,1);continue;}
      add(b.x,b.y,b.z,b.radius,b.color,b.gain*sq(1-age));
    }
    for(const q of state.projectiles)add(q.x,q.y,q.z,3.85,q.kind==='orb'?ice:amber,.83);
    for(const item of state.pickups)if(item.available&&sq(eye.x-item.x)+sq(eye.z-item.z)<600)
      add(item.x,item.y+.64,item.z,2.98,pickups[item.kind],.42+.07*Math.cos(time*4+item.id));
    for(const lamp of lights){
      lamp.cost=(sq(eye.x-lamp.x)+sq(eye.y-lamp.y)+sq(eye.z-lamp.z)+2)/(lamp.gain*lamp.radius);
    }
    lights.sort((a,b)=>a.cost-b.cost);
    // At minimum resolution, keep the two strongest nearby sources.
    // The full list still drives the response on armor and hands.
    const budget=scale<.5?2:scale<.67?3:scale<.83?5:9;
    wide.length=0;
    for(let i=0;i<Math.min(lights.length,budget);i++){
      const l=lights[i];
      if(l.cost<170)illuminate(r,l,scale<.7?4:3,scale<.67?wide:null);
    }
    if(wide.length)overlappingLights(r.view,wide);
  }
  function sample(pos){
    let red=0,green=0,blue=0;
    for(const l of lights){
      const d=sq(pos.x-l.x)+sq(pos.y-l.y)+sq(pos.z-l.z);
      const k=d/sq(l.radius);
      if(k>=1)continue;
      const att=sq(1-k)*l.gain/(1+k*2);
      red+=(l.color>>16)*att;green+=(l.color>>8&255)*att;blue+=(l.color&255)*att;
    }
    return [Math.min(235,red),Math.min(215,green),Math.min(245,blue)];
  }
  return {update,sample,cast:(r,p)=>cast(r,p,surface)};
}
