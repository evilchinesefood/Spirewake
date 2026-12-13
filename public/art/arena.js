import {indexBatch} from './index-batch.js';
import {plating} from './plating.js';
import {structure} from './foundry.js';
import {refinery} from './refinery.js';
import * as T from 'three';
import { stands, pads, baseWalls, terrainStrips, groundY, laneX, perchY } from '../../shared/arena.js';
import { box, shell, cyl, mesh, strut, teamColors, seeded, batch, glow, finish } from './mesh.js';

const basalt = 0x354260, deep = 0x1b243b, skin = 0x687997, bone = 0xbcc5cb, copper = 0xc17542, black = 0x111525;

export function asteroid(parent) {
  const rand = seeded(30197);
  const rock = new T.BufferGeometry(), xyz = [], rgb = [];
  function tri(a,b,c,base,luminance) {
    const color = new T.Color(base).multiplyScalar(luminance);
    xyz.push(...a,...b,...c);
    for (let i=0;i<3;i++) rgb.push(color.r,color.g,color.b);
  }
  for (const [side, strip] of terrainStrips.entries()) {
    const inner = side === 0 ? 'right' : 'left';
    const outer = side === 0 ? 'left' : 'right';
    const rows = strip.map(r => {
      const columns = [];
      for (let j=0;j<=5;j++) {
        const t = (j + ((j === 0 || j === 5) ? 0 : (rand()-.5)*.55)) / 5;
        columns.push([T.MathUtils.lerp(r.left,r.right,t), r.y, r.z]);
      }
      return columns;
    });
    for (let i=0;i<rows.length-1;i++) {
      for (let j=0;j<5;j++) {
        const a=rows[i][j], b=rows[i][j+1], c=rows[i+1][j], d=rows[i+1][j+1];
        const hue = Math.abs(strip[i].z)<20 ? 0xf4ffff : 0xeaefff;
        tri(a,c,b,hue,.72+rand()*.36);
        tri(b,c,d,hue,.72+rand()*.36);
      }
    }
    function cliff(rows, edge, direction) {
      const levels = rows.map(r => {
        const x=r[edge], z=r.z, y=r.y;
        const mid = edge===inner;
        const depth = mid ? 4+Math.abs(x)*.8 : 10+rand()*8;
        return [[x,y,z], [x+direction*(.7+rand()*.8), y-1.2-rand()*1.8,z],
          [x-direction*(mid ? .45 : rand()*2.5), y-depth*.63,z+(rand()-.5)*2],
          [x*.71, -depth-1-rand()*3,z*.97]];
      });
      for (let i=0;i<levels.length-1;i++) {
        if (edge===inner && rows[i][edge]===0 && rows[i+1][edge]===0) continue;
        for (let q=0;q<3;q++) {
          const a=levels[i][q],b=levels[i+1][q],c=levels[i][q+1],d=levels[i+1][q+1];
          const palette=[0x938ea8,0x726a87,0x574967];
          if (direction<0) {
            tri(a,c,b,palette[q],.68+rand()*.55);
            tri(b,c,d,palette[q],.65+rand()*.5);
          } else {
            tri(a,b,c,palette[q],.68+rand()*.55);
            tri(b,d,c,palette[q],.65+rand()*.5);
          }
        }
      }
      return levels;
    }
    const outerLevels=cliff(strip,outer,side?1:-1);
    const innerLevels=cliff(strip,inner,side?-1:1);
    for (let i=0;i<strip.length-1;i++) {
      const a=outerLevels[i][3],b=outerLevels[i+1][3],c=innerLevels[i][3],d=innerLevels[i+1][3];
      tri(a,b,c,basalt,.65+rand()*.22); tri(b,d,c,basalt,.65+rand()*.22);
    }
    for (const i of [0,strip.length-1]) {
      const a=outerLevels[i], b=innerLevels[i];
      for (let j=0;j<3;j++) {
        tri(a[j],b[j],a[j+1],basalt,.8+rand()*.2);
        tri(b[j],b[j+1],a[j+1],basalt,.8+rand()*.2);
      }
    }
  }
  rock.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  rock.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  rock.computeVertexNormals();
  const uv=[];
  for(let i=0;i<xyz.length;i+=3) uv.push((xyz[i]+xyz[i+1]*.4)/5.6,(xyz[i+2]+xyz[i+1]*.4)/5.6);
  rock.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const mat = plating();
  mesh(parent,rock,mat);
}

export function route(parent) {
  const path = new T.Group();
  parent.add(path);
  for (const [index, strip] of terrainStrips.entries()) {
    const side=index?1:-1;
    for(let i=1;i<strip.length;i++) {
      const a=strip[i-1], b=strip[i];
      const tc=teamColors[b.z>0?0:1];
      for(const edge of ['left','right']) {
        if (!a[edge] && !b[edge]) continue;
        const rail=(lift,w,h,tint,lit=false) => {
          const dir=new T.Vector3(b[edge]-a[edge],b.y-a.y,b.z-a.z);
          const bar=box(path,(a[edge]+b[edge])/2,(a.y+b.y)/2+lift,(a.z+b.z)/2,w,h,dir.length()+.04,tint,lit);
          bar.rotation.order='YXZ';
          bar.rotation.y=Math.atan2(dir.x,dir.z);
          bar.rotation.x=-Math.asin(dir.y/dir.length());
        };
        rail(-.38,.53,.83,deep);
        rail(.053,.11,.023,tc.signal,true);
        rail(-.26,.55,.093,tc.signal,true);
        rail(-1.2,.68,.42,skin);
      }
    }
    for(let z=-30;z<31;z++){
      const x=laneX(z,side), nx=laneX(z+1,side);
      const y=groundY(x,z), ny=groundY(nx,z+1);
      const tc=teamColors[z<0?1:0];
      const length=Math.hypot(1,nx-x,ny-y);
      const section=new T.Group();
      path.add(section);
      section.position.set((x+nx)/2,(y+ny)/2+.024,z+.5);
      section.rotation.order='YXZ';
      section.rotation.y=Math.atan2(nx-x,1);
      section.rotation.x=-Math.asin((ny-y)/length);
      for(const s of [-1,1]) {
        if(Math.abs(z+.5)>27 && s===-side) continue;
        box(section,1.98*s,0,0,.31,.038,length+.015,black);
        box(section,1.98*s,.022,0,.09,.012,length+.015,Math.abs(z)%4===1?tc.light:tc.signal,true);
        box(section,2.32*s,0,0,.06,.016,length+.015,bone);
        if(z%4===0) {
          for(let k=0;k<3;k++) {
            const dash=box(section,2.66*s,.01,k*.27-.27,.35,.018,.14,0xffad46,true);
            dash.rotation.y=s*.45;
          }
        }
      }
      if(Math.abs(z)%7===2) {
        for(const d of [-1,1])for(const o of [-.24,.24]){
          strut(section,[0,.025,o+Math.sign(z)*.19],[d*.64,.025,o-Math.sign(z)*.14],.095,.095,tc.light,true);
        }
      }
    }
  }
  batch(path,structure,.24);
}

// Open outriggers sit beyond the collision boundary. Their ribs break up the
// skyline and frame the bridge without narrowing either route.
function gantries(parent) {
  const frame=new T.Group();
  parent.add(frame);
  for(const side of [-1,1])for(const sign of [-1,1]){
    const team=sign>0?0:1, tc=teamColors[team];
    const x=side*16.8, z=sign*13;
    const station=new T.Group();
    frame.add(station);
    station.position.set(x,1.6,z);
    // These struts are symmetric front to back. Rotate the opposite bank
    // instead of mirroring it, so baked triangles keep their winding.
    if(side<0)station.rotation.y=Math.PI;
    shell(station,0,-9,0,5.4,6,3.6,4,14,deep);
    shell(station,0,.1,0,4.5,4.8,3.9,4.35,1.4,skin);
    shell(station,0,1.5,0,4,4,3.6,4,.23,tc.signal,.15,true);
    shell(station,0,2,0,3.9,4.1,2.4,3.1,7.4,basalt);
    for (const s of [-1,1]) {
      const point=(a,b,c)=>[a,b,s*c];
      strut(station,point(1,-3,2.18),point(.6,8.8,1.64),.75,.62,skin);
      strut(station,point(-1.3,2,1.98),point(-.9,8.8,1.64),.44,.53,tc.armor);
      strut(station,point(-1.3,2.4,2.28),point(-.9,8.8,1.93),.12,.06,tc.signal,true);
      for(let i=0;i<6;i++)box(station,-.06,3.3+i*.52,s*(2.02-i*.032),1.24,.29,.26,black);
      for(const [y,w,color,lit] of [[0,1.5,deep,false],[.66,.44,tc.signal,true],[1,.68,skin,false]]) {
        strut(station,point(0,7.2+y,1.35),point(-2.7,11.4+y,1.35),w,lit?1.31:1.25,color,lit);
        strut(station,point(-2.7,11.4+y,1.35),point(-7.3,12.6+y,1.35),w,lit?1.31:1.25,color,lit);
      }
      strut(station,point(-1.2,-6,1.5),point(-3.5,-1,1.5),1.4,1.4,skin);
      for(let i=0;i<4;i++)box(station,-6.9+i*.75,12.24-i*.19,s*1.36,.34,.22,1.07,0xffe6bc,true);
    }
    box(station,-1.74,3.02,0,.24,1.83,2.7,tc.dark);
    for(let i=0;i<4;i++)box(station,-1.89,2.53+i*.33,0,.085,.11,2,tc.signal,true);
    box(station,-7.32,13.02,0,.72,1.91,4.2,skin);
    box(station,-7.73,13.02,0,.14,.24,3.9,tc.light,true);
    for(const loc of [[-6,11.7,0],[-2,3,0]]) {
      glow(parent,tc.signal,6,.64).position.set(x+side*loc[0],1.6+loc[1],z);
    }
    for(const d of [-1,1]){
      const flare=glow(parent,tc.signal,6,.49);
      flare.position.set(x-side*4.6,14.2,z+d*2.16);
      flare.scale.set(8,3,1);
    }
    // Outboard suspension lines and buttresses.
    for (let i=0;i<3;i++) {
      const pts=[];
      for(let j=0;j<=16;j++){
        const t=j/16;
        pts.push(new T.Vector3(side*(17+3*t+i*.3),10-6*t-(3+i)*Math.sin(Math.PI*t),sign*(13+20*t)));
      }
      mesh(frame,new T.TubeGeometry(new T.CatmullRomCurve3(pts),24,.082,5),finish(black));
    }
    strut(frame,[side*20,-5,sign*33],[side*14,-9,sign*33],2.4,3.4,deep);
    shell(frame,side*20,-8,sign*33,5,5,3.1,3.1,13,basalt);
    shell(frame,side*20,4.2,sign*33,3.6,3.6,3.6,3.6,.34,tc.signal,.16,true);
    shell(frame,side*20,5,sign*33,3.2,3.2,1.6,2.1,4,skin);
    box(frame,side*20,10,sign*33,.18,4,.18,copper);
    glow(parent,tc.signal,3,.95).position.set(side*20,12,sign*33);
  }
  batch(frame,structure,.24);
}

function emblem(parent, x, y, z, size, team, color) {
  const group = new T.Group();
  group.position.set(x,y,z);
  group.scale.setScalar(size);
  parent.add(group);
  if (team===0) {
    for (const i of [-1,1]) {
      strut(group,[i*.82,-.45,0],[i*.18,.42,0],.17,.06,color,true);
      strut(group,[i*.46,-.42,0],[0,.18,0],.12,.06,color,true);
    }
  } else {
    for (const i of [-1,1]) {
      strut(group,[i*.68,0,0],[i*.12,.55,0],.16,.06,color,true);
      strut(group,[i*.68,0,0],[i*.12,-.55,0],.16,.06,color,true);
    }
    box(group,0,0,0,.16,.43,.06,color,true);
  }
}

export function tower(parent, team) {
  const sign = team===0 ? 1 : -1, tc=teamColors[team];
  const grp = new T.Group();
  grp.rotation.y = team===0 ? 0 : Math.PI;
  parent.add(grp);
  for (const w of baseWalls.filter(w => (w.z0+w.z1)*sign>0)) {
    const z=Math.abs((w.z0+w.z1)/2);
    const x=(w.x0+w.x1)/2;
    box(grp,x,(w.y0+w.y1)/2,z,w.x1-w.x0,w.y1-w.y0,w.z1-w.z0,
      w.y0>0 ? (w.y0>8 ? skin : basalt) : deep);
  }
  // Recessed portal lights and buttresses.
  for(const d of [-1,1]) {
    strut(grp,[d*7.04,.4,37.5],[d*7.74,7.68,37.5],.59,.88,black);
    strut(grp,[d*7.04,1,37.04],[d*7.74,7.38,37.04],.12,.08,tc.signal,true);
    box(grp,d*4.02,2.8,37.76,.12,5.4,.08,tc.light,true);
    for(let i=0;i<6;i++) {
      box(grp,d*5.85,1.67+i*.51,37.38,1.66,.122,.093,skin);
      box(grp,d*5.44,10.2+i*.72,52.48,.53,.32,.3,black);
    }
    for(const y of [1.1,5.38])glow(parent,tc.signal,4,.68).position.set(d*4,y,sign*37.35);
    for(let j=0;j<4;j++){
      box(grp,d*4.9,5.1+j*.63,51.04,3.2,.32,.31,basalt);
      box(grp,d*4.9,5.1+j*.63,50.84,2.45,.073,.06,tc.signal,true);
    }
    for(let j=0;j<3;j++){
      const z=40+j*4.45;
      strut(grp,[d*7,5.04,z],[d*4.2,8.05,z],.7,1.02,skin);
      strut(grp,[d*6.6,5.04,z],[d*3.85,8.05,z],.17,.44,tc.light,true);
    }
    strut(grp,[d*6.81,10.5,54],[d*8.2,16.8,54],.68,1.4,deep);
    strut(grp,[d*8.2,16.8,54],[d*7.1,24.4,54],.51,1.1,skin);
    strut(grp,[d*8.2,16.8,53.37],[d*7.1,24.4,53.37],.129,.31,tc.signal,true);
    for(let j=0;j<3;j++)box(grp,d*5.85,14.2+2.48*j,54,4.42,.53,1.22,deep);
    for(const y of [15,22])box(grp,d*4.25,y,54.22,2.73,.29,3.27,tc.signal,true);
    // Structural feet at the rear of the spire.
    shell(grp,d*3,0,53.72,6.48,3.6,5.83,3.27,8.5,deep);
    box(grp,d*3,.4,55.6,5.9,.185,.12,tc.signal,true);
  }
  for(let j=0;j<8;j++)box(grp,-3.5+j,5.49,38.32,.72,.09,.88,0xffe4bd,true);
  box(grp,0,.03,46,5.6,.056,9.2,tc.dark);
  for(let i=0;i<5;i++)box(grp,0,.093,42.4+i*.67,4.88,.01,.06,tc.signal,true);

  shell(grp,0,.011,35.9,11.4,4,14,4,.085,skin,.14);
  for (const d of [-1,1]) {
    // Portal jambs, armored knees, colored identification rails.
    shell(grp,d*5.68,.05,38.37,3,1.6,2.75,1.45,5.4,skin,.15);
    shell(grp,d*5.7,.09,38.35,3.17,1.88,3,1.72,1.25,bone,.15);
    box(grp,d*5.81,3.28,37.6,1.46,3.92,.18,black);
    box(grp,d*5.81,3.49,37.47,.48,3.17,.15,tc.armor);
    box(grp,d*5.81,3.55,37.37,.17,2.9,.055,tc.signal,true);
    box(grp,d*4.07,2.8,37.87,.13,5.4,.08,copper);
    for (let j=0;j<3;j++) {
      const z=40+j*4.55;
      shell(grp,d*7.85,.12,z,1.55,2,1.16,1.8,7.85,j%2?skin:bone,.16);
      box(grp,d*8.49,4.62,z,.06,3.2,.52,tc.armor);
      box(grp,d*8.54,4.76,z,.045,2.48,.13,tc.signal,true);
    }
    box(grp,d*7.12,3.65,45,.055,.17,11.6,tc.armor,true);
    for (let z=40.2;z<51;z+=2) {
      box(grp,d*7.09,1.5,z,.08,1.8,.22,copper);
      box(grp,d*7.08,6.3,z,.09,.8,.4,0x98a79f);
    }
    box(grp,d*4.24,.13,44,.10,.06,10.5,tc.signal,true);
    strut(grp,[d*4.45,5.73,37.59],[d*6.8,7.75,37.59],.5,.34,bone);
  }
  shell(grp,0,7.82,45.1,17.2,15.1,17.7,15.4,.39,copper,.06);
  shell(grp,0,8.19,45.1,17.7,15.4,17.7,15.4,.34,black,.06);
  shell(grp,0,8.50,45.1,17.6,15.35,17.1,14.85,.50,bone,.055);
  box(grp,0,8.27,37.38,13.3,.105,.06,tc.signal,true);
  box(grp,0,6.72,37.68,4.92,1.97,.38,tc.dark);
  emblem(grp,0,6.72,37.44,1.31,team,tc.light);
  // Trophy wall and back-lit floor inlays keep the objective visible inside.
  box(grp,0,3.6,51.05,5.05,6.42,.25,tc.dark);
  for (const d of [-1,1]) {
    box(grp,d*2.35,3.58,50.86,.19,5.78,.13,tc.signal,true);
    box(grp,d*1.8,2.4,50.87,.045,3.71,.12,bone);
  }
  emblem(grp,0,5.15,50.79,1.9,team,tc.signal);
  // The tall relay rises behind the walkable sniper deck.
  shell(grp,0,.2,51.65,12,.68,11.4,.70,8.15,basalt,.16);
  shell(grp,0,8.3,53.95,11.4,3.05,11.4,3.4,2.1,basalt,.16);
  for(const d of [-1,1]) {
    shell(grp,d*4.35,6.9,54.22,3.5,3.55,2.75,3.1,9.3,bone,.19);
    shell(grp,d*4.25,15.85,54.2,3.2,3.3,2.35,2.9,6.9,skin,.24);
    const spar = shell(grp,d*4.27,22.68,54.2,2.5,3,.48,1.02,6.6,bone,.22);
    spar.rotation.z=d*.065;
    box(grp,d*4.25,18.5,52.65,.46,4.7,.15,tc.armor);
    box(grp,d*4.25,18.67,52.53,.16,4.25,.05,tc.signal,true);
    strut(grp,[d*6.8,9.72,53.94],[d*2.8,18.65,53.94],.86,2.5,copper);
    strut(grp,[d*4.31,10.05,52.72],[d*2.05,15.55,52.72],.35,.24,tc.armor);
  }
  shell(grp,0,9.25,54.1,8.2,3.3,6.35,3.0,5.1,skin,.16);
  shell(grp,0,14.15,54.1,6.55,3.55,5.15,3.25,9.4,basalt,.18);
  shell(grp,0,23.35,54.1,5.35,3.36,4.45,3.12,3,bone,.18);
  shell(grp,0,26.29,54.1,4.5,3.16,1.7,1.6,5.38,tc.armor,.24);
  shell(grp,0,31.6,54.1,1.7,1.6,.22,.26,4.8,bone,.24);
  box(grp,0,19.4,52.53,2.84,8.52,.25,tc.dark);
  for (const d of [-1,1]) {
    box(grp,d*.88,19.7,52.34,.32,6.2,.13,tc.signal,true);
    box(grp,d*.88,24.05,52.34,.32,.67,.12,tc.light,true);
  }
  // The rear relay housing faces the arrival camera and mirrors the colors at the entrance.
  shell(grp,0,11.35,55.72,7.3,.72,6.25,.68,2.05,deep,.07);
  shell(grp,0,13.30,55.7,6.6,.69,5.75,.60,6.75,tc.armor,.07);
  box(grp,0,16.72,56.03,3.75,5.68,.13,tc.dark);
  emblem(grp,0,16.9,56.15,1.75,team,tc.light);
  for (const d of [-1,1]) {
    box(grp,d*2.42,16.84,56.07,.17,5.43,.09,tc.signal,true);
    box(grp,d*4.24,19.02,55.79,.42,5.27,.15,black);
    box(grp,d*4.24,19.42,55.9,.13,4.31,.08,tc.signal,true);
    strut(grp,[d*4.05,11.6,55.98],[d*2.62,14.85,56.0],.41,.40,copper);
  }
  for (let j=0;j<4;j++) box(grp,0,21.05+j*.58,55.84,3.55-j*.13,.22,.32,skin);
  // Side-facing identification panels also read from the title flyover.
  for(const d of [-1,1]) {
    const panel = new T.Group();
    panel.position.set(d*5.89,11.98,54.15);
    panel.rotation.y=d*Math.PI/2;
    grp.add(panel);
    box(panel,0,0,0,2.5,4.6,.16,tc.armor);
    box(panel,0,.12,.1,.30,3.3,.06,tc.signal,true);
  }
  const stand=stands[team];
  const platformX=stand.x*sign;
  cyl(grp,platformX,.19,Math.abs(stand.z),1.75,2,.35,black,8);
  cyl(grp,platformX,.39,Math.abs(stand.z),1.64,1.79,.095,tc.signal,8,true);
  cyl(grp,platformX,.47,Math.abs(stand.z),1.42,1.66,.11,skin,8);
  const pad = pads[team], px = pad.x*sign, pz=Math.abs(pad.z);
  for(const y of [0,perchY]) {
    cyl(grp,px,y+.11,pz,1.4,1.55,.19,black,8);
    cyl(grp,px,y+.23,pz,1.16,1.39,.08,0x63ffe7,8,true);
    cyl(grp,px,y+.285,pz,.85,1.00,.035,0x236061,8);
    for(const d of [-1,1]) {
      strut(grp,[px+d*.5,y+.31,pz-.22],[px,y+.31,pz+.29],.10,.1,0xbcfff1,true);
    }
  }
  batch(grp,structure,.24);
  const beacon = glow(parent,tc.signal,7,.92);
  beacon.position.set(0,36.4,sign*54.05);
}

// Every fixed lamp uses the same additive falloff texture. Pack its center,
// size and intensity into one billboard mesh so lights sort and draw once.
function batchLamps(parent) {
  const lamps=parent.children.filter(o=>o.isSprite);
  if(!lamps.length)return;
  const position=[],tint=[],offset=[],index=[];
  for(const lamp of lamps){
    const i=position.length/3, {color,opacity}=lamp.material;
    for(let j=0;j<4;j++){
      position.push(...lamp.position);
      tint.push(color.r*opacity,color.g*opacity,color.b*opacity);
      offset.push((j&1)-.5,(j>>1)-.5,lamp.scale.x,lamp.scale.y);
    }
    index.push(i,i+1,i+2,i+1,i+3,i+2);
  }
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(position,3));
  geom.setAttribute('tint',new T.Float32BufferAttribute(tint,3));
  geom.setAttribute('corner',new T.Float32BufferAttribute(offset,4));
  geom.setIndex(index);
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{halo:{value:lamps[0].material.map}},
    vertexShader:`attribute vec4 corner;
      attribute vec3 tint;varying vec3 c;varying vec2 v;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        v=corner.xy+.5;
        p.xy+=corner.xy*corner.zw;
        c=tint*smoothstep(.3,2.,-p.z)*(1.-smoothstep(35.,96.,-p.z));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`uniform sampler2D halo;varying vec3 c;varying vec2 v;
      void main(){gl_FragColor=vec4(c,texture2D(halo,v).a);}`
  });
  parent.remove(...lamps);
  mesh(parent,geom,mat).frustumCulled=false;
}

export function compactArchitecture(group) {
  for(let i=group.children.length-1;i>=0;i--){
    const obj=group.children[i];
    if(obj.isGroup){
      compactArchitecture(obj);
      // Original holders no longer have children after batching.
      if(!obj.children.length)group.remove(obj);
    } else if(obj.isMesh && !obj.geometry.index &&
      (obj.material===structure || obj.material.isMeshBasicMaterial && obj.material.vertexColors)) {
      indexBatch(obj.geometry);
    }
  }
}

export function buildArena(scene) {
  asteroid(scene);
  route(scene);
  gantries(scene);
  refinery(scene);
  tower(scene,0);
  tower(scene,1);
  batchLamps(scene);
  compactArchitecture(scene);
}
