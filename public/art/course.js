import {laneLight} from './lane-light.js';
import {terrainStrips,baseWalls,platforms,supplies,pads} from '../../shared/arena.js';
import {texture} from './raster.js';

const gold=0xff6fc5ff,steel=0xff745c52,slate=0xff41271e,shadow=0xff21150f;
const team=[0xff4b50ff,0xffffdc47];

// The software path samples a single prelit atlas across the sloped floor.
// Mip the distant hatch patterns during assembly, not in the triangle loop.
function deckMap(images) {
  const width=1536, scale=width/40;
  const canvas=new OffscreenCanvas(width,width*3);
  const ctx=canvas.getContext('2d');
  ctx.imageSmoothingQuality='high';
  for(let x=0;x<width;x+=256)for(let y=0;y<width*3;y+=256)ctx.drawImage(images.hatch,x,y,256,256);
  ctx.globalCompositeOperation='soft-light';
  ctx.drawImage(images.deck,0,0,width,width*3);
  ctx.globalCompositeOperation='source-over';
  ctx.translate(width/2,width*1.5);
  ctx.scale(scale,scale);
  const wash=(x,z,w,h,color)=>{
    ctx.save();ctx.translate(x,z);ctx.scale(w,h);
    const g=ctx.createRadialGradient(0,0,0,0,0,1);
    g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
    ctx.fillStyle=g;ctx.fillRect(-1,-1,2,2);ctx.restore();
  };
  let seed=1337;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  for(const end of [-1,1]) {
    const hue=end===1?'#ff4a23':'#3b9dff';
    ctx.save();ctx.scale(end,end);
    ctx.fillStyle='#02071191';ctx.fillRect(-8,38,16,14);
    ctx.fillStyle=hue+'49';ctx.fillRect(-2.9,38,5.8,13);
    for(const s of [-1,1]){
      const x=s*9.3;
      for(const d of [-1,1]){
        ctx.fillStyle='#f2c66e94';ctx.fillRect(x+d*2.2,0,.08,35);
        ctx.fillStyle=hue+'b7';ctx.fillRect(x+d*2.05,0,.12,32);
        for(let n=0;n<10;n++){
          wash(x+d*2,3*n,.74,2,hue+'4a');
          ctx.fillStyle='#ffe69a';ctx.fillRect(x+d*2.06,3*n,.048,.62);
        }
      }
      for(let n=0;n<6;n++){
        ctx.strokeStyle='#ece1bcac';ctx.lineWidth=.145;ctx.beginPath();
        ctx.moveTo(x-.71,3+n*6);ctx.lineTo(x,2.56+n*6);ctx.lineTo(x+.71,3+n*6);ctx.stroke();
      }
      for(const v of [40,44.5,49]){
        wash(s*5.78,v,2.2,3,'#ffa35589');
        wash(s*4.82,v,.31,1.3,'#ffce817c');
      }
      wash(4.4*s,38,.84,6,hue+'be');
      wash(5.5*s,45,1.9,5,'#ff872699');
      wash(x,12,5,15,'#fcd4973a');
      wash(x,30,4,10,'#b1ceed38');
      ctx.fillStyle='#020711a0';ctx.fillRect(s*7.1-.28,38,.56,13);
    }
    wash(0,48,3.13,3.13,hue+'de');
    wash(0,49,.74,3.8,'#ffddc462');
    ctx.restore();
  }
  ctx.fillStyle='#02071495';
  for(const p of platforms){
    ctx.beginPath();
    ctx.moveTo(p.x0,p.z0);ctx.lineTo(p.x1,p.z0);
    ctx.lineTo(p.x1+p.y*.54,p.z0+p.y*.32);ctx.lineTo(p.x1+p.y*.54,p.z1+p.y*.32);
    ctx.lineTo(p.x0+p.y*.54,p.z1+p.y*.32);ctx.lineTo(p.x0,p.z1);
    ctx.fill();
    wash(p.x,p.z,p.x1-p.x0+1,p.z1-p.z0+1,'#020711e9');
    for(const d of [-1,1]){
      wash(p.x,p.z+d*(p.z1-p.z0)*.57,2.3,4.7,p.pillar?'#ff812b68':'#367cce32');
      if(p.pillar)wash(p.x-d*2.85,p.z,1,5,'#ff8f3c54');
    }
  }
  // Flaked paint and small fragments gather at the edges of the run.
  for(let i=0;i<4700;i++){
    const z=random()*108-54,x=(random()<.5?-1:1)*(6+random()*10);
    const w=.035+random()**4*.17;
    ctx.fillStyle='#090b109c';ctx.fillRect(x,z,w,w*.58);
    ctx.fillStyle=i%6?'#94928a8a':'#f5b26382';ctx.fillRect(x,z,w*.89,w*.18);
  }
  // Bake the broad light pools, reflected strips and grating shadows once.
  // All live pickups and combat lights are added separately from match state.
  for(const end of [-1,1]){
    ctx.save();ctx.scale(end,end);
    const team=end===1?'#ff4929':'#26afff';
    ctx.fillStyle='#02081842';ctx.fillRect(-18,0,36,58);
    for(const side of [-1,1]){
      const lane=9*side;
      wash(lane,9,4,17,'#1632536b');
      wash(side*6.8,34,3,7,team+'75');
      wash(side*4.35,37,2,4.5,team+'9c');
      wash(side*2.6,27,4.7,7,'#86a6c83a');
      ctx.globalCompositeOperation='screen';
      for(const z of [40,44.5,49]){
        wash(side*5.3,z,2.85,3.2,'#ffa3428e');
        wash(side*5.3,z,.88,2.7,'#ffb0526a');
      }
      wash(lane,29,4,6,'#ffb7684c');
      wash(side*11.1,27,1.3,6,'#ff802067');
      wash(side*2.4,34,3.2,3.75,'#59c7ff4d');
      wash(side*7.06,16,.8,11,team+'54');
      // Short broken glints rather than a continuous mirrored stripe.
      for(let j=0;j<310;j++){
        const base=j%3===0?4.3:j%3===1?5.6:10.95;
        const dz=(random()-.5)*8;
        const x=base+(random()-.5)*(.25+Math.abs(dz)*.25);
        ctx.fillStyle=base===4.3?team+'5d':'#ffbe6a52';
        ctx.fillRect(side*x,(base===4.3?36:base===5.6?45:28)+dz,random()*.19*side,.034);
      }
      ctx.globalCompositeOperation='source-over';
    }
    // Occlusion from the overhanging roof and the ribs in the crosshead.
    ctx.fillStyle='#03061574';
    for(let i=0;i<3;i++)ctx.fillRect(-7.2,39.8+i*4.5,14.4,.39);
    ctx.transform(1,.27,0,1,.2,0);
    for(const x of [-9,5.3]){
      ctx.fillStyle='#0307146b';ctx.fillRect(x,28.3,3.74,1.26);
      for(let i=0;i<6;i++)ctx.fillRect(x+i*.68,29.5,.19,4.85);
    }
    ctx.restore();
  }
  laneLight(ctx,false);
  const deck=texture(canvas,true);
  deck.density=scale;
  return deck;
}

export function course(images){
  const geometry=[];
  function filtered(im){
    const c=new OffscreenCanvas(im.width,im.height),g=c.getContext('2d');
    g.drawImage(im,0,0);
    // A cool exposed edge and a darker lower recess on each casing.
    const grad=g.createLinearGradient(0,0,0,im.height);
    grad.addColorStop(0,'#97ceff42');grad.addColorStop(.11,'#7fc3fa14');
    grad.addColorStop(.52,'#15182a12');grad.addColorStop(.92,'#06091984');grad.addColorStop(1,'#080915ad');
    g.globalCompositeOperation='source-atop';g.fillStyle=grad;g.fillRect(0,0,im.width,im.height);
    return texture(c,true);
  }
  const deck=deckMap(images),panel=filtered(images.lift),plate=filtered(images.hatch),rail=filtered(images.rail);
  const emblems=[filtered(images.cinder),filtered(images.cobalt)], turbine=filtered(images.turbine);
  // Recessed underside with a light well and diagonal supports. The fixture
  // replaces a single flat shadow face below every floating platform.
  const fixture=new OffscreenCanvas(384,384),g=fixture.getContext('2d');
  g.drawImage(images.hatch,0,0,384,384);
  g.fillStyle='#040b1bbe';g.fillRect(0,0,384,384);
  const wash=g.createRadialGradient(192,192,52,192,192,244);
  wash.addColorStop(0,'#44eaff89');wash.addColorStop(1,'#024b8300');
  g.fillStyle=wash;g.fillRect(0,0,384,384);
  g.translate(192,192);
  for(let side=0;side<4;side++){
    g.rotate(Math.PI/2);
    g.drawImage(images.rail,-192,-191,384,30);
    g.fillStyle='#081122';g.fillRect(-143,-157,286,18);
    g.fillStyle='#58dffa';g.fillRect(-83,-155,166,4);
    for(let j=-7;j<=7;j++){
      g.fillStyle='#cfe7ee82';g.fillRect(14*j,-139,9,3);
    }
    g.save();g.rotate(Math.PI/4);
    g.fillStyle='#070e1c';g.fillRect(-14,-235,28,144);
    g.fillStyle='#637680';g.fillRect(-10,-232,4,140);
    g.fillStyle='#ffa655';g.fillRect(6,-193,3,84);
    g.restore();
  }
  const underside=texture(fixture,true);
  const dais=texture(images.dais,true);
  function plane(a,b,c,d,mat,visible){
    const w=mat.width||1,h=mat.height||1;
    geometry.push({points:[[...a,0,0],[...b,w,0],[...c,w,h],[...d,0,h]],mat,visible});
  }
  function box(x0,y0,z0,x1,y1,z1,top,front=top,side=front){
    const a=[x0,y1,z0],b=[x1,y1,z0],c=[x1,y1,z1],d=[x0,y1,z1];
    const e=[x0,y0,z0],f=[x1,y0,z0],g=[x1,y0,z1],h=[x0,y0,z1];
    plane(a,b,c,d,top,p=>p.y>y1);
    plane(e,f,g,h,y0>2 && x1-x0>2 && z1-z0>2 ? underside : y0>8?plate:shadow,p=>p.y<y0);
    plane(b,a,e,f,front,p=>p.z<z0);
    plane(d,c,g,h,front,p=>p.z>z1);
    plane(a,d,h,e,side,p=>p.x<x0);
    plane(c,b,f,g,side,p=>p.x>x1);
  }
  for(const strip of terrainStrips){
    for(let i=1;i<strip.length;i++){
      const a=strip[i-1],b=strip[i];
      const point=(s,x)=>[x,s.y,s.z,(x+20)*(deck.width/40),(s.z+60)*(deck.width/40)];
      geometry.push({points:[point(a,a.left),point(a,a.right),point(b,b.right),point(b,b.left)],mat:deck});
      for(const key of ['left','right']){
        if(a[key]===0&&b[key]===0)continue;
        const p=(s,y)=>[s[key],s.y-y,s.z];
        plane(p(a,0),p(b,0),p(b,.13),p(a,.13),team[b.z<=0?1:0]);
        plane(p(a,.13),p(b,.13),p(b,6),p(a,6),turbine);
      }
    }
  }
  for(const w of [...baseWalls,...platforms]){
    const {x0,x1,y0,y1,z0,z1,pillar}=w;
    const color=w.x===undefined?team[z1<0?1:0]:gold;
    const base=w.x===undefined, inside=z1>0?0:1;
    if(pillar)box(x0,y0,z0,x1,0,z1,slate,rail,rail);
    if(base && y1-y0>6 && x1-x0>10){
      for(let k=0;k<3;k++) {
        const step=(x1-x0)/3;
        box(x0+k*step,y0,z0,x0+(k+1)*step,y1-.16,z1,plate,k===1?emblems[inside]:turbine,rail);
      }
    } else if(base && z1-z0>10 && y1-y0>6) {
      const step=(z1-z0)/3;
      for(let k=0;k<3;k++){
        const z=z0+k*step;
        box(x0,y0,z,x1,y1-.16,z+step,plate,rail,k===1?emblems[inside]:turbine);
        const x=x0>0?x0-.04:x1+.04;
        box(x-.09,0,z,x+.09,8.21,z+.22,steel,steel,color);
      }
    } else {
      box(x0,pillar?0:y0,z0,x1,y1-.16,z1,plate,pillar?panel:base&&y0===0?emblems[inside]:rail,pillar?turbine:rail);
    }
    box(x0,y1-.16,z0,x1,y1-.065,z1,color);
    box(x0,y1-.065,z0,x1,y1,z1,plate,steel);
    for(const x of [x0+.22,x1-.31]){
      plane([x,y1+.01,z0],[x+.09,y1+.01,z0],[x+.09,y1+.01,z1],[x,y1+.01,z1],color,p=>p.y>y1);
      if(pillar||w.x===undefined)box(x,y0,z0-.04,x+.12,y1,z1+.04,steel,color);
    }
    if(!pillar&&w.x!==undefined){
      box(w.x-1.49,y0-.35,w.z-1.49,w.x+1.49,y0,w.z+1.49,steel,rail);
      box(w.x-.97,y0-.51,w.z-.97,w.x+.97,y0-.35,w.z+.97,steel,0xffffd364);
    }
  }
  for(const {x,y,z} of supplies){
    const h=y+.08,r=1.23;
    plane([x-r,h,z-r],[x+r,h,z-r],[x+r,h,z+r],[x-r,h,z+r],dais,p=>p.y>h);
  }
  for(let i=0;i<2;i++){
    const z=i?-54:54;
    const dir=i?-1:1;
    const trim=team[i];
    const spire=texture(images['spire'+i]);
    geometry.push({points:[[-10,40,z,0,0],[10,40,z,512,0],[10,9,z,512,793],[-10,9,z,0,793]],mat:spire});
    box(-1.4,.01,dir*48-1.4,1.4,.32,dir*48+1.4,plate,rail);
    box(-1.15,.32,dir*48-1.15,1.15,.37,dir*48+1.15,trim);
    box(-1.04,.37,dir*48-1.04,1.04,.55,dir*48+1.04,plate,steel);
    // Vault ceiling ribs, entrance crosshead, outboard heat exchangers.
    for(const z of [40,44.5,49]) {
      box(-7.18,7.62,dir*z-.36,7.18,8.3,dir*z+.36,steel,rail);
      box(-3.34,7.55,dir*z-.08,3.34,7.62,dir*z+.08,trim,trim);
      for(const x of [-5.86,5.86]){
        box(x-1,7.14,dir*z-.34,x+1,7.71,dir*z+.34,steel,rail);
        box(x-.83,7.05,dir*z-.22,x+.83,7.14,dir*z+.22,0xff9ddfff);
      }
    }
    box(-4.32,5.61,dir*37.8-.25,4.32,8.28,dir*37.8+.25,steel,rail);
    for(const sign of [-1,1]){
      const px=sign*6.45;
      box(px-1.54,.1,dir*37.88-.31,px+1.54,5.5,dir*37.88+.31,rail,emblems[i],turbine);
      box(px-.45,.05,dir*50.66-.5,px+.45,6.2,dir*50.66+.5,steel,rail,turbine);
      for(let n=0;n<4;n++){
        const xx=(25+(n%2)*7)*sign,zz=(4+n*10)*dir,hi=11+(n*13)%17;
        box(xx-3.4,-9,zz-4,xx+3.4,hi,zz+4,rail,turbine,turbine);
        box(xx-3.7,hi-1.1,zz-4.3,xx+3.7,hi-.8,zz+4.3,steel,trim);
        for(const offset of [-1.52,1.52]){
          const u=xx+offset,top=hi+4.1+.66*offset+(n%2)*1.55;
          box(u-1.35,hi,zz-2,u+1.35,top,zz+2,rail,turbine,rail);
          box(u-1.37,top-.46,zz-2.02,u+1.37,top-.32,zz+2.02,steel,trim);
        }
      }
      const x=sign*17;
      box(x-1.7,-5,z*.24-1.8,x+1.7,10,z*.24+1.8,steel,turbine);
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
    for(const y of [0,9]){
      box(p.x-1.2,y,p.z-1.2,p.x+1.2,y+.08,p.z+1.2,plate,0xffd4ff64);
      for(const side of [-1,1])box(p.x+side-.05,y+.08,p.z-1,p.x+side+.05,y+.1,p.z+1,0xffd4ff64);
    }
  }
  // A shared scratch quad keeps geometry iteration off the allocation hot path.
  const quad=Array.from({length:4},()=>({x:0,y:0,z:0,u:0,v:0}));
  return (r,eye)=>{
    for(const g of geometry) {
      if(g.visible&&!g.visible(eye))continue;
      for(let j=0;j<4;j++){
        const p=g.points[j];
        r.transform(p[0],p[1],p[2],p[3],p[4],quad[j]);
      }
      r.face(quad,g.mat);
    }
  };
}
