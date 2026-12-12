import {terrainStrips,baseWalls,platforms,supplies,pads} from '../../shared/arena.js';
import {texture} from './raster.js';

const gold=0xff6fc5ff,steel=0xff745c52,slate=0xff41271e,shadow=0xff21150f;
const team=[0xff4b50ff,0xffffdc47];

// Bake indirect light, contact shadows and reflections once on the projected deck.
function deckMap(image) {
  const canvas=new OffscreenCanvas(image.width,image.height);
  const ctx=canvas.getContext('2d');
  ctx.drawImage(image,0,0);
  ctx.translate(512,1536);
  ctx.scale(25.6,25.6);
  ctx.globalCompositeOperation='source-atop';
  ctx.fillStyle='#00031780';
  for(const p of platforms){
    ctx.fillRect(p.x0+p.y*.45,p.z0+p.y*.5,p.x1-p.x0,p.z1-p.z0);
  }
  for(const sign of [-1,1])ctx.fillRect(-8,sign*45-7,16,14);
  for(const p of supplies) {
    const color=p.kind==='health'?'#39ffb3':p.kind==='rocket'?'#ff782d':'#9a94ff';
    ctx.save();
    ctx.translate(p.x,p.z);
    ctx.scale(1,1.8);
    const g=ctx.createRadialGradient(0,0,0,0,0,2.6);
    g.addColorStop(0,color+'69');g.addColorStop(1,color+'00');
    ctx.fillStyle=g;
    ctx.fillRect(-3,-3,6,6);
    ctx.restore();
  }
  return texture(canvas);
}

function bulkhead(){
  const canvas=new OffscreenCanvas(256,256),ctx=canvas.getContext('2d');
  const g=ctx.createLinearGradient(0,0,0,256);
  g.addColorStop(0,'#414e6c');g.addColorStop(.18,'#171c31');g.addColorStop(1,'#292842');
  ctx.fillStyle=g;ctx.fillRect(0,0,256,256);
  for(const x of [10,236]){
    ctx.fillStyle='#535470';ctx.fillRect(x,0,10,256);
    ctx.fillStyle='#0d121c';ctx.fillRect(x,0,6,256);
  }
  ctx.lineWidth=10;
  ctx.strokeStyle='#ffd16c';ctx.shadowColor='#ff8833';ctx.shadowBlur=15;
  for(const y of [52,108,164]){
    ctx.beginPath();ctx.moveTo(87,y+27);ctx.lineTo(128,y);ctx.lineTo(169,y+27);ctx.stroke();
  }
  return texture(canvas);
}

function armor(){
  const canvas=new OffscreenCanvas(256,256),ctx=canvas.getContext('2d');
  ctx.fillStyle='#111628';
  ctx.fillRect(0,0,256,256);
  for(let y=1;y<256;y+=64){
    const shade=ctx.createLinearGradient(0,y,0,y+64);
    shade.addColorStop(0,'#546886');shade.addColorStop(.07,'#3e4f67');shade.addColorStop(1,'#242b42');
    ctx.fillStyle=shade;ctx.fillRect(2,y,252,62);
    for(const x of [20,227]){
      ctx.fillStyle='#1c233a';ctx.fillRect(x,y,9,62);
      ctx.fillStyle='#121822';
      for(let j=0;j<6;j++)ctx.fillRect(x-1,y+5+j*10,11,6);
    }
  }
  return texture(canvas);
}

export function course(images){
  const geometry=[];
  const deck=deckMap(images.deck),panel=bulkhead(),plate=armor();
  function plane(a,b,c,d,mat,visible){
    const w=mat.width||1,h=mat.height||1;
    geometry.push({points:[[...a,0,0],[...b,w,0],[...c,w,h],[...d,0,h]],mat,visible});
  }
  function box(x0,y0,z0,x1,y1,z1,top,front=top,side=front){
    const a=[x0,y1,z0],b=[x1,y1,z0],c=[x1,y1,z1],d=[x0,y1,z1];
    const e=[x0,y0,z0],f=[x1,y0,z0],g=[x1,y0,z1],h=[x0,y0,z1];
    plane(a,b,c,d,top,p=>p.y>y1);
    plane(e,f,g,h,shadow,p=>p.y<y0);
    plane(a,b,f,e,front,p=>p.z<z0);
    plane(d,c,g,h,front,p=>p.z>z1);
    plane(a,d,h,e,side,p=>p.x<x0);
    plane(b,c,g,f,side,p=>p.x>x1);
  }
  for(const strip of terrainStrips){
    for(let i=1;i<strip.length;i++){
      const a=strip[i-1],b=strip[i];
      const point=(s,x)=>[x,s.y,s.z,(x+20)*25.6,(s.z+60)*25.6];
      geometry.push({points:[point(a,a.left),point(a,a.right),point(b,b.right),point(b,b.left)],mat:deck});
      for(const key of ['left','right']){
        if(a[key]===0&&b[key]===0)continue;
        const p=(s,y)=>[s[key],s.y-y,s.z];
        plane(p(a,0),p(b,0),p(b,.13),p(a,.13),team[b.z<=0?1:0]);
        plane(p(a,.13),p(b,.13),p(b,6),p(a,6),slate);
      }
    }
  }
  for(const w of [...baseWalls,...platforms]){
    const {x0,x1,y0,y1,z0,z1,pillar}=w;
    const color=w.x===undefined?team[z1<0?1:0]:gold;
    if(pillar)box(x0,y0,z0,x1,0,z1,slate,slate,shadow);
    box(x0,pillar?0:y0,z0,x1,y1-.16,z1,slate,pillar?panel:slate,pillar?plate:shadow);
    box(x0,y1-.16,z0,x1,y1-.065,z1,color);
    box(x0,y1-.065,z0,x1,y1,z1,plate,steel);
    for(const x of [x0+.22,x1-.31]){
      plane([x,y1+.01,z0],[x+.09,y1+.01,z0],[x+.09,y1+.01,z1],[x,y1+.01,z1],color,p=>p.y>y1);
      if(pillar||w.x===undefined)box(x,y0,z0-.04,x+.12,y1,z1+.04,steel,color);
    }
    if(!pillar&&w.x!==undefined)box(w.x-1,y0-.26,w.z-1,w.x+1,y0,w.z+1,steel,0xfffff766);
  }
  for(let i=0;i<2;i++){
    const z=i?-54:54;
    const spire=texture(images['spire'+i]);
    geometry.push({points:[[-10,40,z,0,0],[10,40,z,512,0],[10,9,z,512,793],[-10,9,z,0,793]],mat:spire});
    for(const sign of [-1,1]){
      const x=sign*17;
      box(x-1.7,-5,z*.24-1.8,x+1.7,10,z*.24+1.8,steel,slate);
      box(x-1.73,9.3,z*.24-1.83,x+1.73,9.7,z*.24+1.83,steel,team[i]);
      box(x-.2,0,z*.24-1.86,x+.2,9.3,z*.24+1.86,team[i]);
    }
    // Illuminated gantries outboard of both lanes.
    for(const sign of [-1,1]){
      const x=17*sign,d=sign*3.3;
      const z0=z*.24;
      for(const edge of [0,.54]) {
        const mat=edge?team[i]:steel;
        const y=13.3-edge;
        for(const side of [-1,1]) {
          const panelZ=z0+side*(1.45+edge*.05);
          const point=(x,y)=>[x,y,panelZ];
          const depth=edge?.18:.72;
          plane(point(x,9.5),point(x+d,y),point(x+d,y+depth),point(x,9.5+depth),mat);
          plane(point(x+d,y),point(x+d*3,y),point(x+d*3,y+depth),point(x+d,y+depth),mat);
          plane(point(x+d*3,y),point(x+d*4,8),point(x+d*4,8+depth),point(x+d*3,y+depth),mat);
        }
      }
    }
    const p=pads[i];
    for(const y of [0,9])box(p.x-1,y,p.z-1,p.x+1,y+.08,p.z+1,0xffd4ff64);
  }
  return (r,eye)=>{
    for(const g of geometry) {
      if(g.visible&&!g.visible(eye))continue;
      const points=g.points.map(p=>r.transform(p[0],p[1],p[2],p[3],p[4]));
      r.face(points,g.mat);
    }
  };
}
