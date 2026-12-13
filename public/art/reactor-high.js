// The Reactor. Build the chamber from the authoritative walkable rectangles.
// Static trim is folded into two meshes per bank. Panels share an instance
// buffer per finish and only the plasma and falling cinders animate.
import * as T from 'three';
import {mesh,box,strut,cyl,shell,batch,seeded,teamColors} from './mesh.js';
import {structure,casing,cable,iron,edge,copper,soot} from './foundry.js';
import {plating} from './plating.js';
import {compactArchitecture} from './arena.js';
import {furnaceEffects} from './reactor-high-fx.js';

const pi=Math.PI,accent=0x48dcff,white=0xc8f8ff,coal=0x1e2733;
const amber=0xff7826,hot=0xffd67e,ochre=0xc88722;
const signs=new Map();
function plate(name){
  if(signs.has(name))return signs.get(name);
  const canvas=document.createElement('canvas');
  canvas.width=1024;canvas.height=256;
  const ctx=canvas.getContext('2d'),rng=seeded(431);
  ctx.fillStyle='#141923';ctx.fillRect(0,0,1024,256);
  if(name==='warning'){
    ctx.fillStyle='#eba637';
    for(let x=-148;x<1180;x+=128){
      ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x+70,0);
      ctx.lineTo(x-34,256);ctx.lineTo(x-104,256);ctx.fill();
    }
  }else{
    const furnace=name==='CORE',tint=furnace?'#ffb564':'#72e2ff';
    ctx.fillStyle=tint;
    ctx.fillRect(0,0,1024,11);ctx.fillRect(0,245,1024,11);
    ctx.fillRect(0,0,20,256);ctx.fillRect(1004,0,20,256);
    ctx.font='900 152px Condensed, sans-serif';
    ctx.fillText(name==='WEST'?'03':name==='EAST'?'04':name==='LIFT'?'↑':'R7',54,182,182);
    ctx.font='700 43px Condensed, sans-serif';
    ctx.fillText(furnace?'CONTAINMENT':'TURBINE HALL',304,75,488);
    ctx.fillStyle='#f6f0dd';ctx.font='900 122px Condensed, sans-serif';
    ctx.fillText(name==='CORE'?'REACTOR':name,300,198,498);
    ctx.fillStyle=tint;
    for(let j=0;j<4;j++){
      const x=828+j*35;
      ctx.beginPath();ctx.moveTo(x,188);ctx.lineTo(x+19,188);
      ctx.lineTo(x+39,74);ctx.lineTo(x+20,74);ctx.fill();
    }
  }
  for(let i=0;i<6500;i++){
    ctx.fillStyle=i%7?'#05090b35':'#f0ecdc24';
    ctx.fillRect(rng()*1024,rng()*256,3+rng()*14,1+rng()*3);
  }
  const map=new T.CanvasTexture(canvas);
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  const mat=new T.MeshStandardMaterial({map,roughness:.71,metalness:.34,emissiveMap:map,
    emissive:0xffffff,emissiveIntensity:name==='warning'?.1:.53});
  signs.set(name,mat);
  return mat;
}

function panels(){
  const poses=new Map();
  function add(name,x,y,z,w,h,yaw=0,pitch=0){
    if(!poses.has(name))poses.set(name,[]);
    const m=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,0,'YXZ'));
    m.scale(new T.Vector3(w,h,1)).setPosition(x,y,z);
    poses.get(name).push(m);
  }
  function finish(group){
    for(const [name,entries] of poses){
      const mat=['warning','CORE','WEST','EAST','LIFT'].includes(name)?plate(name):casing(name);
      const tiles=new T.InstancedMesh(new T.PlaneGeometry(),mat,entries.length);
      entries.forEach((m,i)=>tiles.setMatrixAt(i,m));
      tiles.receiveShadow=true;
      group.add(tiles);
    }
  }
  return {add,finish};
}

// The hot cylinder is enclosed by a cage of four pressure struts, a pair
// of counterwound rails and segmented magnetic coils at two elevations.
function reactor(g,scene,fx,panel){
  const bath=mesh(scene,new T.PlaneGeometry(11.15,11.15),fx.hot(false),0,-1.5,0);
  bath.rotation.x=-pi/2;
  mesh(scene,new T.CylinderGeometry(2.34,2.34,18.55,48,1,true),fx.hot(true),0,7.75,0);
  for(const h of [.32,5.48,11.94,16.71]){
    for(const [offset,r0,r1,d,paint,lit] of [
      [-.59,2.91,2.44,.32,iron],[-.39,2.95,2.95,.115,amber,true],
      [-.27,3.08,3,.15,soot],[0,3.15,3.15,.46,coal],
      [.26,3.18,3.18,.059,hot,true],[.41,3.14,3.19,.17,edge],
      [.61,2.51,3.08,.26,iron]
    ])cyl(g,0,h+offset,0,r0,r1,d,paint,32,lit);
    for(let i=0;i<24;i++){
      const a=i*pi/12;
      box(g,3.17*Math.sin(a),h,3.17*Math.cos(a),.63,.31,.085,i%4?iron:copper).rotation.y=a;
      box(g,3.22*Math.sin(a),h,3.22*Math.cos(a),.41,.062,.02,hot,true).rotation.y=a;
    }
  }
  for(let i=0;i<16;i++){
    const a=i*pi/8,s=Math.sin(a),c=Math.cos(a);
    const tube=(r,w,h,color,lit)=>box(g,r*s,8,r*c,w,17.4,h,color,lit).rotation.y=a;
    tube(2.49,.224,.18,i%2?coal:iron);
    tube(2.59,.057,.045,i%2?amber:hot,true);
  }
  for(const side of [-1,1]){
    for(const end of [-1,1]){
      const x=2.51*side,z=2.51*end;
      box(g,x,7.7,z,.74,18.6,.74,coal);
      cyl(g,x,7.5,z,.41,.41,18.6,iron,12);
      for(const j of [0,1]){
        const u=x+side*(j?.44:-.15),v=z+end*(j?-.15:.44);
        box(g,u,7.6,v,.115,18,.115,amber,true);
        box(g,x+side*(j?.39:.31),7.6,z+end*(j?.31:.39),.23,18,.23,soot);
      }
      for(let j=0;j<8;j++){
        const h=j*2.15+.33;
        shell(g,x,h,z,1.06,1.06,.94,.94,.29,j%2?iron:copper,.18);
      }
      for(const s of [1,-1]){
        const p=(t,y)=>[side*(2.55-(s>0?t:0)),y,end*(2.55-(s<0?t:0))];
        for(const y of [1,6.23,12.62]){
          strut(g,p(0,y+1.5),p(1.95,y),.24,.37,coal);
          strut(g,p(0,y+1.74),p(1.95,y+.24),.09,.24,copper);
        }
      }
    }
    for(const across of [true,false]){
      const holder=new T.Group();
      holder.rotation.y=across?side*pi/2:side>0?0:pi;g.add(holder);
      const face=(name,y,r,w,h)=>panel(name,across?side*r:0,y,across?0:side*r,w,h,holder.rotation.y);
      box(holder,0,5.54,2.96,4.01,1.22,.41,soot);
      face('CORE',5.54,3.18,3.84,.96);
      face('warning',12,3.24,3.71,.36);
      box(holder,0,-.74,5.56,11.18,1.48,.13,soot);
      box(holder,0,-.28,5.49,11.04,.08,.068,amber,true);
      box(holder,0,.022,5.62,11.44,.057,.2,soot);
      box(holder,0,.056,5.62,11.44,.027,.077,hot,true);
      for(let j=-5;j<=5;j++){
        const u=j*.968;
        box(holder,u,-.8,5.45,.19,1.43,.12,iron);
        box(holder,u,.024,5.95,.44,.028,.37,ochre).rotation.y=.37;
      }
      const xy=r=>across?[r*side,0]:[0,r*side];
      const [x,z]=xy(3.41);
      fx.halo(x,3.3,z,4.8,5.24,amber,.35);
      fx.halo(x,8.3,z,4.8,7.1,amber,.32);
      const [u,v]=xy(4.28);
      fx.halo(u,-.22,v,5.3,2.55,amber,.42);
      fx.sparks(u,-1.35,v,1.72,116);
    }
  }
  const light=new T.PointLight(0xff681d,150,19);
  light.position.y=3.9;scene.add(light);
  return light;
}

// Tiled scuffed plate with baked occlusion around the tunnel baffles and
// side-light from the furnace and strip lights. Keep UVs seamless at the pit.
function flooring(group,arena){
  const points=[],uv=[],colors=[],indices=[];
  function rect(left,right,near,far,y){
    const nx=Math.ceil((right-left)*1.6),nz=Math.ceil((far-near)*1.6);
    for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
      const x=left+(right-left)*i/nx,z=near+(far-near)*j/nz;
      const u=Math.abs(x),v=Math.abs(z),s=Math.max(u,v);
      const pit=Math.max(0,1-(s-5.5)*.24)**2;
      const occlusion=Math.min(1,.24+Math.min(23-u,31-v)*.67);
      const flanks=u>12&&v<18;
      const cold=1/(1+(u-18)**2*.35);
      const side=Math.exp(-Math.abs(u-10.9)*2);
      const base=y>0?.76:flanks?.39:.61;
      const warm=Math.max(0,1-(Math.abs(u-8.9)+Math.abs(v-24))*.17);
      const k=points.length/3;
      points.push(x,y,z);uv.push((x+3)/6,(z+3)/6);
      colors.push(occlusion*(base+pit*1.9+warm*.25),
        occlusion*(base+.43*pit+.36*cold+side*.25),occlusion*(base+.13*pit+.48*cold+side*.44));
      if(i*j)indices.push(k-nx-2,k-1,k,k-nx-2,k,k-nx-1);
    }
  }
  for(const [a,b] of arena.terrainStrips)rect(a.left,a.right,a.z,b.z,0);
  for(const p of arena.platforms)rect(p.x0,p.x1,p.z0,p.z1,p.y1+.003);
  const geom=new T.BufferGeometry();
  geom.setIndex(indices);
  geom.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geom.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  geom.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geom.computeVertexNormals();
  mesh(group,geom,plating(true));
}

function galleries(g,fx,arena,panel){
  for(const p of [...arena.platforms,...arena.baseWalls.filter(p=>p.kind==='baffle')]){
    const {kind,x,z,x0,x1,y0,y1,z0,z1}=p,w=x1-x0,h=y1-y0,d=z1-z0;
    const bridge=kind==='bridge',tunnel=kind==='gallery',solid=kind==='baffle'||kind==='step';
    const gold=solid||kind==='loft';
    const tint=gold?hot:accent;
    box(g,x,(y0+y1)/2-.006,z,w,h-.012,d,coal);
    for(const side of [-1,1]){
      const face=side>0?0:pi;
      for(const axis of [0,1]){
        const len=axis?d:w;
        const center=axis?x+side*w/2:x;
        const depth=axis?z:z+side*d/2;
        const strip=(y,f,width,height,col,lit=false)=>{
          const block=box(g,center+(axis?f*side:0),y,depth+(axis?0:f*side),
            axis?.067:width,height,axis?width:.067,col,lit);
          return block;
        };
        const label=(name,u,y,f,width,height)=>panel(name,
          center+(axis?f*side:u),y,depth+(axis?u:f*side),width,height,axis?side*pi/2:face);
        const split=Math.max(1,Math.round(len/(solid?4:7)));
        for(let j=0;j<split;j++){
          const u=-len/2+len*(j+.5)/split;
          const name=!solid?'rail':kind==='step'?(axis?'exchanger':'cargo'):
            j===1?'turbine':axis?'exchanger':'hatch';
          label(name,u,y0+h*.46,.018,len/split-.028,solid?h-.37:h-.16);
        }
        strip(y1-.134,.047,len,.073,tint,true);
        strip(y1-.042,.036,len,.076,iron);
        strip(y1+.012,-.22,len-.39,.027,gold?ochre:accent,!gold);
        if(len<2)continue;
        if(!solid){
          for(let j=0;j<=split;j++){
            const u=-len/2+len*j/split;
            box(g,center+(axis?.076*side:u),y1-.295,depth+(axis?u:.076*side),
              .22,.59,.22,iron);
          }
          if(bridge&&!axis){
            label('warning',0,y1-.39,.08,5.14,.32);
            for(const sign of [-1,1]){
              const u=sign*7.5;
              box(g,u,y0-.082,depth,.91,.169,.63,soot);
              box(g,u,y0-.172,depth,.68,.039,.31,white,true);
              fx.halo(u,y0-.225,depth,2.2,1.24,accent,.58);
            }
          }
          if(tunnel&&axis&&side*x<0){
            label(x<0?'WEST':'EAST',0,y1-.364,.084,2.26,.44);
          }
          continue;
        }
        strip(y0+.15,.045,len,.25,soot);
        if(kind==='step'){
          for(const x of [-1,1]){
            const u=x*len*.4;
            box(g,center+(axis?.057*side:u),y0+.17,depth+(axis?u:.057*side),
              axis?.13:.35,.18,axis?.35:.13,iron);
          }
        }else if(axis){
          for(const sign of [-1,1]){
            const zz=z+sign*4;
            box(g,center+.064*side,2.28,zz,.167,4.56,.21,iron);
            box(g,center+.17*side,2.56,zz,.061,2.94,.084,white,true);
            fx.halo(center+.218*side,2.44,zz,.73,3.88,accent,.64);
          }
          label(x<0?'WEST':'EAST',0,3.52,.087,3.06,.77);
        }
      }
    }
    if(solid){
      for(const u of [x0+.09,x1-.09])for(const v of [z0+.09,z1-.09]){
        box(g,u,h/2,v,.35,h,.35,iron);
        box(g,u,h*.59,v,.38,.35,.38,copper);
      }
    }else{
      const count=Math.max(1,Math.round(Math.max(d,w)/5));
      for(let i=0;i<count;i++){
        const a=(i+.5)/count;
        panel('hatch',tunnel?x:x0+w*a,y0-.024,tunnel?z0+d*a:z,
          tunnel?w:w/count,tunnel?d/count:d,0,pi/2);
      }
      if(tunnel){
        for(const a of [-1,1]){
          const xx=x+3.88*a;
          box(g,xx,4.68,0,.36,.23,33.93,soot);
          box(g,xx,4.55,0,.14,.033,33.73,accent,true);
        }
        for(let j=-2;j<=2;j++){
          box(g,x,4.65,7*j,10.89,.25,.49,iron);
          box(g,x,4.5,7*j,3.88,.066,.26,white,true);
          fx.halo(x,4.44,7*j,4.6,1.55,accent,.72);
        }
      }
    }
  }
}

function services(g,arena,fx,panel){
  for(const [i,s] of arena.stands.entries()){
    const tc=teamColors[i];
    shell(g,s.x,.005,s.z,3.7,3.7,3.33,3.33,.31,soot,.24);
    cyl(g,s.x,.335,s.z,1.52,1.52,.105,tc.signal,24,true);
    cyl(g,s.x,.452,s.z,1.36,1.49,.13,iron,24);
    cyl(g,s.x,.52,s.z,1.1,1.23,.063,tc.dark,24);
    fx.halo(s.x,.5,s.z,3,1.31,tc.signal,.38);
  }
  for(const pad of arena.pads){
    for(const h of [pad.y,pad.toY]){
      const {x,z}=pad;
      cyl(g,x,h+.047,z,1.23,1.34,.085,soot,16);
      cyl(g,x,h+.095,z,1.16,1.16,.026,accent,16,true);
      cyl(g,x,h+.116,z,1.07,1.07,.034,iron,16);
      for(let i=-1;i<=1;i++)for(const s of [-1,1]){
        box(g,x+s*.297,h+.143,z+.41*i,.65,.016,.104,hot,true).rotation.y=-s*.43;
      }
      fx.halo(x,h+.2,z,2.4,1.26,accent,.67);
    }
    panel('LIFT',Math.sign(pad.x)*22.62,2.9,pad.z,3.34,.85,-Math.sign(pad.x)*pi/2);
  }
}

function enclosure(g,fx,panel){
  // Each end is a loading bay. Colored threshold strips remain useful
  // landmarks when the flags are disabled.
  for(const sign of [-1,1]){
    const tc=teamColors[sign>0?0:1],turn=sign<0?0:pi;
    const cold=sign<0?'cobalt':'cinder';
    const bay=new T.Group();bay.rotation.y=turn;g.add(bay);
    box(bay,0,8.5,-31.1,46,.01+17,.2,coal);
    box(bay,0,8.7,-30.87,45.9,.36,.32,soot);
    for(let j=-4;j<=4;j++){
      const x=j*5.1;
      for(let k=0;k<2;k++){
        const name=j===0&&!k?cold:j%2?'hatch':'turbine';
        panel(name,x,k?12.87:4.29,sign*30.982,5.063,k?8.08:8.52,turn);
      }
      for(const d of [-1,1]){
        const u=x+d*2.42;
        box(bay,u,8.5,-30.86,.212,17,.26,iron);
        if(d>0)continue;
        box(bay,u,7.46,-30.71,.062,13,.04,tc.signal,true);
      }
      if(j===0)continue;
      box(bay,x,8.7,-30.65,4.83,.079,.126,tc.signal,true);
    }
    for(const side of [-1,1]){
      const x=side*6.5;
      box(bay,x,7.9,-30.87,.43,15.8,.34,iron);
      box(bay,x,5,-30.67,.17,8.87,.04,tc.light,true);
      fx.halo(x,4.48,sign*30.51,1.39,7.66,tc.signal,.64);
      // Machinery runs on the ceiling, safely above the highest platform.
      const pipe=cyl(bay,side*10.22,16.77,-15.5,.31,.31,31,copper,12);
      pipe.rotation.x=pi/2;
      for(let i=0;i<3;i++){
        const v=-6.6-i*9.8;
        cable(bay,[[x,16.8,v],[x+side*3,16.29,v-.48],[x+side*7,15.68,v-1.8],[x+side*10,16.8,v-2.75]],.068,soot,false,10);
      }
      for(let j=0;j<5;j++){
        const z=17.6+j*2.4;
        for(const d of [-1,1])box(bay,side*(8.74+d*1.54),.008,-z,.076,.018,2.21,tc.signal,true);
        strut(bay,[x+side*.32,.019,-z-.22],[x+side*.79,.019,-z+.22],.086,.057,ochre);
      }
      for(const d of [-1,1]){
        box(bay,side*(18.3+d*2.63),.012,-8.49,.09,.024,16.79,accent,true);
        for(let j=0;j<4;j++)box(bay,side*(18.3+d*2.78),.014,-2-j*4,.14,.029,.7,white,true);
      }
      for(const dx of [0,.36]){
        const y=10.19+dx;
        box(bay,side*13.01,y,-30.73,18.6,.22,.32,dx?iron:copper);
      }
    }
    panel('CORE',0,10.45,sign*30.64,7.6,1.9,turn);
    for(const h of [8.92,11.77])box(bay,0,h,-30.73,9.3,.125,.26,tc.signal,true);
  }

  for(const side of [-1,1]){
    const turn=-side*pi/2,wall=23*side;
    box(g,side*23.1,8.49,0,.201,17.03,62,coal);
    const name=side<0?'WEST':'EAST';
    for(let j=-5;j<=5;j++){
      const z=j*5.64;
      for(let i=0;i<3;i++){
        const plate=i===2?'hatch':(i+j)%3===0?'turbine':i===1?'exchanger':'hatch';
        panel(plate,wall-side*.017,[2.39,8.38,14.19][i],z,5.586,[4.72,5.9,5.57][i],turn);
      }
      box(g,wall-side*.12,8.5,z-2.75,.25,16.98,.29,iron);
      if(j%2===0){
        for(const end of [-1,1]){
          const u=z+1.74*end;
          box(g,wall-side*.157,8.5,u,.26,16.98,.34,soot);
          box(g,wall-side*.301,8.5,u,.046,16.98,.093,accent,true);
        }
        if(j!==0)panel(name,wall-side*.26,9.42,z,3.04,.76,turn);
      }
    }
    for(const h of [.25,5.08,11.39,14.74]){
      box(g,wall-side*.14,h,0,.32,.29,62,iron);
      box(g,wall-side*.32,h,0,.055,.063,62,h<10?accent:amber,true);
    }
    // Large directional panels frame the mouths of both outer galleries.
    panel(name,side*22.71,9.17,0,6.38,1.59,turn);
    for(const end of [-1,1]){
      for(let j=0;j<3;j++){
        const u=side*(22.9-j*.12),z=end*(17.57+j*.34);
        cyl(g,u,7.8,z,.134,.134,15.6,j===1?copper:iron,10);
        for(let k=0;k<5;k++)cyl(g,u,1.6+3*k,z,.18,.18,.21,soot,10);
      }
      fx.halo(side*22.55,10.99,11.55*end,2.74,4.2,accent,.48);
      fx.sparks(side*21.1,15.9,end*18.02,.39,20,-1);
    }
  }

  box(g,0,17.14,0,46,.28,62,soot);
  for(let i=-4;i<=4;i++){
    const z=i*6.89;
    box(g,0,16.78,z,46,.42,.51,iron);
    for(const side of [-1,1]){
      const x=side*13;
      for(let k=0;k<3;k++){
        panel('hatch',side*(k+.5)*7.66,16.989,z,7.655,6.88,0,pi/2);
      }
      box(g,x,16.49,z,12.75,.16,.34,soot);
      box(g,x,16.38,z,9.12,.06,.27,i%2?white:hot,true);
      fx.halo(x,16.26,z,6.03,1.41,i%2?accent:amber,.59);
      strut(g,[side*22.9,13.88,z],[side*19.7,16.74,z],.4,.48,iron);
    }
  }
}

export function reactorHigh(scene,arena){
  const group=new T.Group(),outer=new T.Group(),fx=furnaceEffects(scene);
  const inside=panels(),outside=panels();
  enclosure(outer,fx,outside.add);
  galleries(group,fx,arena,inside.add);
  services(group,arena,fx,inside.add);
  const light=reactor(group,scene,fx,inside.add);
  batch(outer,structure,.24);batch(group,structure,.22);
  compactArchitecture(outer);compactArchitecture(group);
  outside.finish(outer);inside.finish(group);
  flooring(group,arena);
  // Keep the roof out of the static sun map so the chamber receives the
  // directional key through its skylights. Interior decks still cast shadows.
  scene.add(outer);
  const air=fx.assemble();
  function update(elapsed,dt,resolution){
    air(elapsed,dt,resolution);
    light.intensity=146+6*Math.sin(elapsed*5)+4*Math.cos(elapsed*19.8);
  }
  return {group,update};
}
