import {laneLight} from './lane-light.js';
// The Reactor uses prelit surfaces for the static industrial lighting. Only
// moving sparks, vapour and the corona are composited during a live frame.
import {texture} from './raster.js';
import {seeded} from './random.js';
import {arenaFor} from '../../shared/arena.js';

const heat='#ff6924',ice='#38d4ff',red='#ff4825',blue='#218fff';
const tau=Math.PI*2,team=z=>z>0?red:blue;
const floorScale=32;
function sheet(w,h,paint){
  const c=new OffscreenCanvas(w,h),g=c.getContext('2d');
  paint(g,w,h);
  return texture(c,true);
}
function rect(g,color,x,y,w,h){
  g.fillStyle=color;g.fillRect(x,y,w,h);
}
function light(g,x,y,w,h,color){
  g.save();g.translate(x,y);g.scale(w,h);
  const gradient=g.createRadialGradient(0,0,0,0,0,1);
  gradient.addColorStop(0,color);gradient.addColorStop(1,color.slice(0,7)+'00');
  rect(g,gradient,-1,-1,2,2);g.restore();
}
function gradient(g,colors,x,y,w,h,across=false){
  const grad=g.createLinearGradient(x,y,x+(across?w:0),y+(across?0:h));
  colors.forEach((c,i)=>grad.addColorStop(i/(colors.length-1),c));
  rect(g,grad,x,y,w,h);
}
function letters(g,text,x,y,w,h,color){
  g.save();g.translate(x,y);
  g.font='900 80px Condensed, sans-serif';
  g.scale(w/g.measureText(text).width,h/60);
  g.textBaseline='middle';g.textAlign='center';
  g.fillStyle=color;g.fillText(text,0,0);g.restore();
}
function caution(g,x,y,w,h,color='#ffa726'){
  g.save();g.translate(x,y);
  rect(g,'#0e0e13',0,0,w,h);
  g.beginPath();g.rect(0,0,w,h);g.clip();
  g.transform(1,0,-.66,1,0,0);
  for(let j=0;j<w+h;j+=h*1.55)rect(g,color,j,0,h*.75,h);
  g.restore();
}
function pipe(g,x,y,w,h,rust=false){
  gradient(g,rust?['#150e12','#994432','#fbac62','#a64818','#502314','#140d17']:
    ['#11111a','#535a68','#909fb8','#47434a','#211d26','#060911'],x,y,w,h,true);
  for(const p of [.07,.46,.88]){
    const v=y+h*p;
    rect(g,'#060819ae',x-2,v,w+4,w*.71);
    gradient(g,['#696573','#262633','#44424c','#17151a'],x-2,v,w+4,w*.46);
    rect(g,'#fcac64',x+w*.19,v+2,2,2);
  }
}
function deckMap(images,arena){
  const rand=seeded(413),s=floorScale;
  return sheet(46*s,62*s,(g,w,h)=>{
    g.translate(w/2,h/2);g.scale(s,s);
    for(let x=-28;x<23;x+=8)for(let z=-32;z<31;z+=8)
      g.drawImage(images.hatch,x,z,8,8);
    rect(g,'#0b142e68',-23,-31,46,62);
    // Narrow shadows under the catwalks and an occluded skirt at the foot
    // of each baffle. These follow the very same boxes as the collision.
    for(const a of arena.walls){
      if(a.kind==='core'||a.kind==='roof'||a.kind==='shell')continue;
      const dx=a.x1-a.x0,dz=a.z1-a.z0;
      const over=a.y0>.1;
      rect(g,over?'#05071677':'#030612b5',a.x0-.18,a.z0-.18,dx+.6,dz+.62);
      light(g,a.x0+dx*.5,a.z0+dz*.5,dx*.65+2,dz*.65+2,'#00030e8e');
      if(over){
        for(let x=a.x0;x<a.x1;x+=1.74)rect(g,'#0104115f',x+.83,a.z0+.6,.21,dz);
      }
    }
    for(const end of [1,-1]){
      const color=team(end);
      g.save();g.scale(end,end);
      rect(g,color+'54',-2.9,20,5.8,11);
      for(const side of [-1,1]){
        g.save();g.scale(side,1);
        // Each circulation lane has a distinct painted edge and broken
        // luminous intervals that lead past the central crucible.
        for(const x of [6.95,11.25,15.3,20.05]){
          rect(g,'#15141c',x-.18,-.01,.36,26.5);
          rect(g,'#ffdfaa9c',x-.18,0,.04,26.5);
          rect(g,x<14?color+'c5':'#38dfff88',x-.09,0,.18,26.5);
          for(let z=.4;z<26;z+=2)rect(g,'#fff2c199',x-.06,z,.12,.49);
        }
        for(let i=0;i<6;i++){
          const z=6+i*3.5,x=8.9;
          g.beginPath();g.moveTo(x-.68,z);g.lineTo(x,z-.47);g.lineTo(x+.68,z);
          g.lineWidth=.16;g.strokeStyle='#f6f0cc85';g.stroke();
        }
        for(const z of [1,7,14,22,28]){
          light(g,17.7,z,5.9,3.1,'#2ba6ff60');
          light(g,22.42,z,1.85,2.5,'#5fd6f780');
          light(g,17.8,z,.32,4.4,'#a0eeff42');
        }
        light(g,0,28,6,8,color+'d9');
        light(g,5.7,25,3,7,color+'62');
        light(g,9,17,4,7,'#ffc7773b');
        light(g,9,10,2,5,'#42a7ed37');
        light(g,12,10,1,3,'#ff912a63');
        g.restore();
      }
      g.restore();
    }
    laneLight(g,true);
    // Incandescent reflections and carbon at the four lips of the pit.
    for(let i=0;i<4;i++){
      g.save();g.rotate(i*Math.PI*.5);
      g.globalCompositeOperation='screen';
      light(g,0,5.7,11,10,'#ff420995');
      light(g,0,5.65,6,6,'#ffae4b94');
      for(let j=0;j<260;j++){
        const x=(rand()-.5)*12,z=5.8+rand()**2*6;
        rect(g,'#ffb66542',x,z,rand()*.46,.023+rand()*.04);
      }
      g.globalCompositeOperation='source-over';
      rect(g,'#100e16',-6.34,5.46,12.68,.84);
      rect(g,'#ffdc85',-6.28,5.51,12.56,.08);
      caution(g,-6.25,5.69,12.5,.5);
      rect(g,'#ffcb8a',-6.32,6.32,12.64,.065);
      letters(g,'KEEP CLEAR',0,7.03,4.34,.57,'#ffe4b4ba');
      g.restore();
    }
    for(let i=0;i<4100;i++){
      const x=(rand()-.5)*46,z=(rand()-.5)*62,k=rand()**4*.13+.02;
      rect(g,'#100d18a3',x,z,k,k*.68);
      rect(g,'#eab6a65b',x,z,k*.8,.034);
    }
  });
}

// Ridged, domain-warped noise creates little plates of clinker divided by
// brighter veins. This texture is generated once, never per display frame.
function molten(){
  const rand=seeded(837);
  const field=Float32Array.from({length:4096},()=>rand());
  function noise(x,y){
    const i=Math.floor(x),j=Math.floor(y);
    let a=x-i,b=y-j;
    a*=a*(3-2*a);b*=b*(3-2*b);
    const l=i&63,r=i+1&63,t=(j&63)*64,d=(j+1&63)*64;
    return (field[t+l]*(1-a)+field[t+r]*a)*(1-b)+(field[d+l]*(1-a)+field[d+r]*a)*b;
  }
  return sheet(384,384,(g,w,h)=>{
    const im=g.createImageData(w,h),p=im.data;
    for(let y=0,n=0;y<h;y++)for(let x=0;x<w;x++,n+=4){
      const u=x/17,v=y/17;
      const k=noise(u*.51,v*.51)*1.43+noise(u*2,v*2)*.36;
      const crust=noise(u+k,v+k)+.24*noise(2*u-k,3*v+k)+.11*noise(5*u,5*v);
      const t=1-Math.min(1,Math.abs(crust-.62)*2.86);
      const a=t*t+.06*rand();
      p[n]=67+440*a;p[n+1]=10+195*a;p[n+2]=8+67*a*a;p[n+3]=255;
    }
    g.putImageData(im,0,0);
    light(g,w/2,h/2,w*.69,h*.69,'#ff72154d');
  });
}

function corePanel(images){
  const rand=seeded(393);
  return sheet(512,1024,(g,w,h)=>{
    g.drawImage(images.turbine,0,0,w,h);
    rect(g,'#17060ca0',0,0,w,h);
    for(let side=0;side<2;side++){
      const x=side?405:12;
      pipe(g,x,0,43,h,true);pipe(g,x+45,0,33,h);
      rect(g,'#f59644',x+78,0,3,h);
    }
    // Hot column behind narrow cooling fins with incandescence on both lips.
    for(let j=0;j<5;j++){
      const x=111+j*59;
      gradient(g,['#d82507','#ff9929','#fff39f','#ff8224','#ce1705'],x,0,52,h,true);
      for(let i=0;i<92;i++)rect(g,'#ffec948f',x+rand()*50,rand()*h,rand()*3,rand()*196);
      rect(g,'#5a0d13',x+52,0,3,h);
      for(let y=0;y<h;y+=9)rect(g,'#dd1a063a',x,y,52,1.75);
    }
    for(const y of [140,520,897])light(g,256,y,216,312,'#fff9b4c0');
    for(const y of [76,232,803,949]){
      gradient(g,['#f7ac4b','#37282a','#0b0a11','#381311','#ff5c15'],76,y,360,29);
      for(let j=0;j<10;j++)rect(g,'#ffc878',92+j*35,y+11,15,3);
    }
    g.save();g.translate(256,522);
    for(const sign of [-1,1]){
      g.save();g.scale(sign,1);
      for(const flip of [-1,1]){
        g.save();g.scale(1,flip);
        // Clamps frame a round reactor window.
        g.beginPath();g.moveTo(98,0);g.lineTo(98,-75);g.lineTo(205,-248);
        g.lineTo(256,-248);g.lineTo(256,0);g.closePath();
        g.fillStyle='#191824';g.fill();g.lineWidth=8;g.strokeStyle='#a54e26';g.stroke();
        rect(g,'#562e21',188,-124,68,128);
        rect(g,'#de582a',198,-93,14,60);
        g.restore();
      }
      g.restore();
    }
    for(const [r,lw,c] of [[162,26,'#0c0d12'],[148,13,'#9e4321'],[127,32,'#251b19'],[107,5,'#ffdd95']]){
      g.beginPath();g.arc(0,0,r,0,tau);g.lineWidth=lw;g.strokeStyle=c;g.stroke();
    }
    for(let i=0;i<28;i++){
      g.rotate(tau/28);rect(g,'#ffc55b',-5,119,10,14);
    }
    light(g,0,0,208,208,'#fff68dfa');light(g,0,0,108,108,'#ffffff');
    g.restore();
    light(g,w/2,525,w*.57,460,'#ff6f1432');
    gradient(g,['#070817b8','#06081200','#ff67001f'],0,0,w,h);
  });
}

function materials(images){
  const panel=(source,glow,top=false)=>sheet(512,512,(g,w,h)=>{
    g.drawImage(source,0,0,w,h);
    gradient(g,['#6884aa38','#19172322','#030717ae'],0,0,w,h);
    if(glow){
      light(g,w*.5,0,425,306,glow+'4e');
      light(g,w*.5,h,272,185,glow+'53');
      rect(g,glow,0,6,w,5);rect(g,'#fcfeff',85,8,w-170,2);
      rect(g,glow,54,h-13,w-108,3);
    }
    if(top){
      rect(g,ice,14,0,6,h);rect(g,ice,w-20,0,6,h);
      caution(g,26,12,460,24);
    }
  });
  const wall=(color,name,number)=>sheet(768,512,(g,w,h)=>{
    g.drawImage(images.hatch,0,0,w,h);
    rect(g,'#060c20ae',0,0,w,h);
    for(const x of [21,559]){
      pipe(g,x,-2,54,518,true);
      pipe(g,x+54,-2,53,518);
      pipe(g,x+107,-2,28,518);
      pipe(g,x+140,-2,34,518);
    }
    rect(g,'#090912',177,0,410,h);
    g.drawImage(images.rail,209,415,349,87);
    rect(g,'#172537',207,31,352,369);
    gradient(g,['#3b4755','#0d1622','#08080f'],214,36,340,357);
    rect(g,color+'5e',224,51,322,331);
    caution(g,243,342,284,17);
    letters(g,name,385,114,196,38,'#fbf2d8');
    letters(g,number,384,239,194,161,'#fbf2d8');
    for(const x of [186,564]){
      rect(g,color,x,44,15,332);rect(g,'#f8fff9',x+4,67,7,278);
      light(g,x,235,148,347,color+'82');
    }
    gradient(g,['#0606169d','#31334300','#0709127a'],0,0,w,h);
  });
  const trim=(color)=>sheet(512,64,(g,w,h)=>{
    g.drawImage(images.rail,0,0,w,h);
    rect(g,'#080f1aa9',0,0,w,h);
    gradient(g,['#92a6bc','#353e49','#0a0c14'],0,0,w,14);
    rect(g,color+'54',0,18,w,37);rect(g,color,0,21,w,14);
    rect(g,'#fffbc8',51,24,w-102,6);
    for(const x of [0,w-26])pipe(g,x,0,23,h);
    rect(g,'#293036',0,h-5,w,4);
  });
  const grid=sheet(512,512,(g,w,h)=>{
    g.drawImage(images.hatch,0,0,w,h);rect(g,'#1016239a',0,0,w,h);
    for(let x=53;x<455;x+=14)rect(g,'#050610d2',x,0,7,h);
    for(let x=0;x<w;x+=64)rect(g,'#54555a',x,0,2,h);
    for(let y=0;y<h;y+=64)rect(g,'#10121e',0,y,w,5);
    for(const x of [25,470]){
      light(g,x,h/2,120,420,'#4ce5ff77');
      rect(g,ice,x,0,11,h);
      rect(g,'#a7f3ff',x+3,0,4,h);
    }
  });
  const crate=sheet(512,512,(g,w,h)=>{
    g.drawImage(images.hatch,0,0,w,h);
    gradient(g,['#ff802840','#46211b2e','#090711af'],0,0,w,h);
    for(const x of [0,457]){
      pipe(g,x,0,55,h);
      rect(g,heat,x+11,98,6,242);
      rect(g,'#fff5b6',x+13,136,2,144);
    }
    gradient(g,['#ffc779','#562c23','#050511'],44,22,424,56);
    caution(g,52,28,408,40);
    light(g,256,47,332,172,'#ff942638');
    g.drawImage(images.rail,0,444,w,68);
  });
  const duct=sheet(192,512,(g,w,h)=>{
    rect(g,'#090812',0,0,w,h);
    for(const x of [0,64,128])pipe(g,x,0,61,h,x===64);
    gradient(g,['#050509b2','#6e6c9034','#010613a2'],0,0,w,h);
    for(const y of [31,234,449]){
      rect(g,'#0b0c15ba',0,y,w,46);
      gradient(g,['#9b9591','#262a35','#44434b','#11131c'],0,y,w,32);
      for(const x of [17,42,149,174]){
        rect(g,'#070913',x-5,y+12,10,10);
        rect(g,'#bba687',x-3,y+12,6,4);
      }
      caution(g,55,y+8,81,16);
    }
    for(const x of [0,w-12])rect(g,'#dd752c',x,0,7,h);
    light(g,41,2,124,240,'#46bded4d');
  });
  const plaque=(symbol,title,subtitle,color)=>sheet(512,128,(g,w,h)=>{
    g.drawImage(images.hatch,0,0,w,h);
    rect(g,'#110f13cc',0,0,w,h);
    for(const y of [4,h-9])rect(g,color,0,y,w,5);
    letters(g,symbol,69,63,74,67,color);
    letters(g,subtitle,241,40,197,21,color);
    letters(g,title,260,85,237,53,'#fff6d7');
    for(let i=0;i<4;i++){
      g.save();g.translate(404+i*19,91);g.transform(1,0,-.26,1,0,0);
      rect(g,color,0,-58,10,58);g.restore();
    }
  });
  const cap=sheet(512,128,(g,w,h)=>{
    g.drawImage(images.rail,0,0,w,h);
    gradient(g,['#ffe0a9a3','#170b0c79','#0506137d','#ff560a88'],0,0,w,h);
    caution(g,43,79,426,24);
    rect(g,'#ffc967',19,16,w-38,4);
  });
  return {
    core:corePanel(images),lava:molten(),grid,cap,duct,crate,
    plaque:plaque('R7','REACTOR','CONTAINMENT','#ffba56'),
    liftSign:plaque('↑','LIFT','TURBINE HALL',ice),rail:texture(images.rail,true),
    dais:texture(images.dais,true),floor:panel(images.hatch),loft:panel(images.hatch,ice,true),
    lift:panel(images.lift,heat),vent:panel(images.turbine,ice),steel:panel(images.hatch,ice),
    west:wall(ice,'WEST','03'),east:wall(ice,'EAST','04'),
    cinder:panel(images.cinder,red),cobalt:panel(images.cobalt,blue),
    red:trim(red),blue:trim(blue),cyan:trim(ice),amber:trim(heat),
  };
}

// A plane is submitted only from its front hemisphere. The same rule works
// on the inside of the shell, on the exterior of a box and beneath the floor.
export function reactorCourse(images,arena=arenaFor('reactor')){
  const m=materials(images),deck=deckMap(images,arena),faces=[];
  deck.density=floorScale;
  const bath=arena.killY;
  function quad(axis,side,level,mat,a,b,c,d,uv){
    const w=mat.width,h=mat.height;
    const [u0,v0,u1,v1]=uv||[0,0,w,h];
    faces.push({axis,side,level,mat,points:[
      [...a,u0,v0],[...b,u1,v0],[...c,u1,v1],[...d,u0,v1]
    ]});
  }
  function flat(y,x0,z0,x1,z1,mat,side=1,uv){
    quad('y',side,y,mat,[x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1],uv);
  }
  function wall(axis,side,level,a,b,y0,y1,mat){
    // Left-to-right UVs on each wall keep directional signs legible.
    if((axis==='x'?1:-1)*side>0)[a,b]=[b,a];
    const point=(u,y)=>axis==='x'?[level,y,u]:[u,y,level];
    quad(axis,side,level,mat,point(a,y1),point(b,y1),point(b,y0),point(a,y0));
  }
  function box(x0,y0,z0,x1,y1,z1,top,front,side=front,bottom=null){
    if(top)flat(y1,x0,z0,x1,z1,top);
    if(bottom)flat(y0,x0,z0,x1,z1,bottom,-1);
    for(const s of [-1,1]){
      wall('x',s,s<0?x0:x1,z0,z1,y0,y1,side);
      wall('z',s,s<0?z0:z1,x0,x1,y0,y1,front);
    }
  }

  // Annular heat shields stand proud over the inaccessible pool, leaving
  // circulation and the rectangular collision envelope unobstructed.
  for(const y of [.32,5.48,11.94,16.71]){
    const edge=y===5.48?m.plaque:m.cap;
    box(-3.36,y-.53,-3.36,3.36,y+.51,3.36,m.floor,edge,edge,m.rail);
    box(-3.21,y-.76,-3.21,3.21,y-.53,3.21,null,m.amber,m.amber,m.rail);
    box(-3.18,y+.51,-3.18,3.18,y+.74,3.18,m.floor,m.amber);
  }
  for(const x of [-2.83,2.83])for(const z of [-2.83,2.83]){
    box(x-.38,bath,z-.38,x+.38,17,z+.38,null,m.duct);
  }
  for(const axis of ['x','z'])for(const s of [-1,1]){
    for(const [a,b] of [[bath,5.48],[5.48,11.94],[11.94,17]])
      wall(axis,s,s*3,-3,3,a,b,m.core);
    wall(axis,-s,s*5.5,-5.5,5.5,bath,0,m.cap);
    wall(axis,-s,s*5.49,-5.5,5.5,-.61,-.42,m.amber);
  }
  flat(bath,-5.5,-5.5,5.5,5.5,m.lava);
  for(const {x,y,z} of arena.supplies)flat(y+.05,x-1.23,z-1.23,x+1.23,z+1.23,m.dais);
  for(const {x,y,z,toY} of arena.pads)for(const height of [y,toY]){
    box(x-1.29,height,z-1.29,x+1.29,height+.09,z+1.29,m.lift,m.amber);
    for(const side of [-1,1]){
      const edge=x+side*1.12;
      flat(height+.097,edge-.074,z-1.1,edge+.074,z+1.1,m.amber);
    }
  }
  for(const {x,z} of arena.pads){
    const sign=Math.sign(x);
    wall('x',-sign,sign*22.92,z-1.67,z+1.67,2.48,3.33,m.liftSign);
  }
  for(const {x,z} of arena.stands){
    const trim=z>0?m.red:m.blue;
    box(x-1.57,0,z-1.57,x+1.57,.33,z+1.57,m.floor,m.rail);
    box(x-1.34,.33,z-1.34,x+1.34,.55,z+1.34,m.steel,trim);
    flat(.57,x-1.23,z-1.23,x+1.23,z+1.23,m.dais);
  }

  for(const a of arena.walls){
    const {kind,x0,x1,y0,y1,z0,z1}=a;
    if(kind==='shell'||kind==='roof'||kind==='core')continue;
    if(kind==='baffle'){
      const sign=Math.sign(a.x),label=sign>0?m.east:m.west;
      const span=(z1-z0)/3;
      for(let j=0;j<3;j++){
        const z=z0+j*span;
        wall('x',sign,sign>0?x1:x0,z,z+span,y0,y1,j===1?label:m.vent);
        wall('x',-sign,sign>0?x0:x1,z,z+span,y0,y1,j===1?label:m.steel);
      }
      for(const s of [-1,1])wall('z',s,s<0?z0:z1,x0,x1,y0,y1,m.duct);
    }else if(kind==='step'){
      box(x0,y0,z0,x1,y1-.19,z1,null,m.crate,m.vent);
      box(x0,y1-.19,z0,x1,y1,z1,m.floor,m.amber);
    }else{
      const trim=kind==='loft'?(z0>0?m.red:m.blue):m.cyan;
      const w=(x1-x0)/Math.ceil((x1-x0)/7),d=(z1-z0)/Math.ceil((z1-z0)/7);
      for(let x=x0;x<x1-.01;x+=w){
        for(let z=z0;z<z1-.01;z+=d){
          flat(y1,x,z,x+w,z+d,kind==='bridge'?m.grid:m.loft);
          flat(y0,x,z,x+w,z+d,m.grid,-1);
        }
        for(const s of [-1,1])wall('z',s,s<0?z0:z1,x,x+w,y0,y1,trim);
      }
      for(let z=z0;z<z1-.01;z+=d)
        for(const s of [-1,1])wall('x',s,s<0?x0:x1,z,z+d,y0,y1,trim);
    }
  }

  for(const [a,b] of arena.terrainStrips){
    flat(a.y,a.left,a.z,b.right,b.z,deck,1,
      [a.left+23,a.z+31,b.right+23,b.z+31].map(v=>v*floorScale));
  }
  // Recessed banks of cooling ducts climb to the overhead service panels.
  for(const s of [-1,1]){
    const trim=s>0?m.red:m.blue,teamSign=s>0?m.cinder:m.cobalt;
    const gallerySign=s>0?m.east:m.west;
    for(let i=-3;i<=3;i++){
      const x=(i-.5)*46/7,r=x+46/7;
      wall('z',-s,s*31,x,r,0,8.1,i===0?teamSign:(i%2?m.vent:m.floor));
      wall('z',-s,s*31,x,r,8.1,8.74,trim);
      wall('z',-s,s*31,x,r,8.74,17,i%2?m.steel:m.vent);
    }
    for(let i=-4;i<=4;i++){
      const z=(i-.5)*62/9,r=z+62/9;
      wall('x',-s,s*23,z,r,0,5.4,i%2?m.vent:m.steel);
      wall('x',-s,s*23,z,r,5.4,6,m.cyan);
      wall('x',-s,s*23,z,r,6,14.8,i===0?gallerySign:(i%2?m.floor:m.vent));
      wall('x',-s,s*23,z,r,14.8,17,m.rail);
    }
  }
  // Suspension ties terminate at the corners instead of projecting into
  // the playable lanes. The overhead beams break up the long ceiling grid.
  for(const sign of [-1,1]){
    for(const [z,y,edge] of [[11.51,7.4,13.22],[25.7,4.7,17.21]]){
      for(const x of [-edge,edge]){
        box(x-.058,y-.1,sign*z-.058,x+.058,16.61,sign*z+.058,null,m.duct);
        box(x-.2,y,sign*z-.2,x+.2,y+.19,sign*z+.2,m.floor,m.amber);
        box(x-.36,16.22,sign*z-.36,x+.36,16.61,sign*z+.36,null,m.cap,m.cap,m.rail);
      }
      for(let j=0;j<5;j++){
        const x=-23+9.2*j;
        flat(16.58,x,sign*z-.47,x+9.2,sign*z+.47,m.rail,-1);
        for(const s of [-1,1])wall('z',s,sign*z+s*.47,x,x+9.2,16.58,17,m.rail);
      }
    }
  }
  for(let i=0;i<6;i++)for(let j=0;j<8;j++){
    const x=-23+i*46/6,z=-31+j*62/8;
    flat(17,x,z,x+46/6,z+62/8,i===2||i===3?m.floor:m.grid,-1);
  }
  const q=Array.from({length:4},()=>({x:0,y:0,z:0,u:0,v:0}));
  return (r,eye)=>{
    for(const face of faces){
      if((eye[face.axis]-face.level)*face.side<=0)continue;
      for(let j=0;j<4;j++){
        const p=face.points[j];
        r.transform(p[0],p[1],p[2],p[3],p[4],q[j]);
      }
      r.face(q,face.mat);
    }
  };
}

// Heat shimmer, sparks and suspended steam are deliberately separate from
// the opaque cache so a stationary player still sees the furnace running.
const lamps=[];
for(const {x,y,z,toY} of arenaFor('reactor').pads){
  lamps.push([x,y+.15,z,ice],[x,toY+.15,z,ice]);
}
for(const s of [-1,1]){
  for(const z of [-13.6,-6.8,0,6.8,13.6])lamps.push([17.6*s,4.67,z,ice]);
  for(const x of [-8,0,8])lamps.push([x,6.77,10*s,ice]);
  for(const x of [-5,0,5])lamps.push([x,8.42,30.9*s,team(s)]);
}
export function ambientReactor(ctx,r,t,scale,halo){
  const low=scale<.7, tight=scale<=.5, h=r.view.height;
  for(const [x,y,z,color] of lamps){
    const p=r.screen(x,y,z);
    if(!p||p.z<1.2||p.k<3)continue;
    const radius=Math.min(h*.16,p.k*1.73);
    halo(ctx,p.x,p.y,radius,color,.49,.82);
    if(!tight)halo(ctx,p.x,p.y,radius*1.74,color,.66,.073);
    if(!low)halo(ctx,p.x,p.y+radius,radius*1.1,color,.095,2.3);
  }
  for(const s of [-1,1])for(const swap of [true,false]){
    // Hot vapour rises from the pit on the near side of the shield.
    const v=s*3.24;
    for(let i=0;i<(low?1:4);i++){
      const phase=(t*.65+i*.28)%1,across=low?0:-3.75+i*2.5;
      const depth=s*(4.58+.46*Math.sin(i+t*.85));
      const steam=r.screen(swap?depth:across,-.45+phase*1.28,swap?across:depth);
      if(steam&&steam.z>1)halo(ctx,steam.x,steam.y,Math.min(h*.3,steam.k*2.4),
        '#ff7926',.28*(1-phase),.8);
    }
    for(const y of [.87,2.1,8.71,14.46]){
      const p=r.screen(swap?v:0,y,swap?0:v);
      if(!p||p.z<2)continue;
      const radius=Math.min(h*.36,p.k*3.3);
      halo(ctx,p.x,p.y,radius,heat,.33+.058*Math.sin(t*9+v),1.47);
      if(!low)halo(ctx,p.x,p.y,radius*1.5,'#ff922a',.42,.07);
    }
  }
  for(let i=0;i<(tight?28:low?58:158);i++){
    const age=(i*.618+t*(.19+i%5*.036))%1;
    const angle=i*2.394+age*.13;
    const radius=(3.56+i%7*.24)/Math.max(Math.abs(Math.sin(angle)),Math.abs(Math.cos(angle)));
    const x=Math.sin(angle)*radius,z=Math.cos(angle)*radius;
    const p=r.screen(x,-1.1+age*age*(9+i%7),z);
    if(!p||p.z<.62||p.k<3)continue;
    const size=Math.min(2.2,Math.max(.8,p.k*.023));
    if(!low&&i%7===0){
      halo(ctx,p.x,p.y,p.k*.83,heat,.085*(1-age),1.25);
    }else{
      ctx.globalAlpha=Math.min(1,(1-age)*2.8);
      ctx.fillStyle=i%3?'#ff9128':'#ffe28e';
      ctx.fillRect(p.x,p.y,size,size*(.96+age*2.64));
    }
  }
  ctx.globalAlpha=1;
}
