import * as T from 'three';
import { stands, pads, walls, terrainStrips, groundY, laneX, perchY } from '../../shared/arena.js';
import { box, shell, cyl, mesh, strut, teamColors, seeded, batch, glow } from './mesh.js';

const basalt = 0x354342, deep = 0x293237, skin = 0x63706b, bone = 0xb0a992, copper = 0x92775e, black = 0x20292b;

function asteroid(parent) {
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
        const hue = Math.abs(strip[i].z)<20 ? 0x647064 : 0x626a5f;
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
          const palette=[0x6c7166,0x4f5955,0x424b49];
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
  const mat = new T.MeshStandardMaterial({vertexColors:true,flatShading:true,roughness:1,side:T.DoubleSide});
  mesh(parent,rock,mat);
}

function route(parent) {
  const path = new T.Group();
  parent.add(path);
  // Sunken metal bands follow the actual ground profile, including both ramp crests.
  for (const side of [-1,1]) {
    for (let z=-37;z<37;z+=1) {
      const x=laneX(z,side), nx=laneX(z+1,side);
      const y=groundY(x,z), ny=groundY(nx,z+1);
      if (!Number.isFinite(y+ny)) continue;
      const mid=(x+nx)/2, dz = Math.hypot(1,nx-x);
      for (const offset of [-1.55,1.55]) {
        const strip=box(path,mid+offset,(y+ny)/2+.035,z+.5,.09,.035,dz+.035,0x9a9a81);
        strip.rotation.order='YXZ';
        strip.rotation.y=Math.atan2(nx-x,1);
        strip.rotation.x=-Math.atan2(ny-y,dz);
      }
      if (Math.abs(z)%5!==0 || (side<0 && Math.abs(z)>30)) continue;
      const team=teamColors[z>0?0:1];
      const p=box(path,mid+.88*side,(y+ny)/2+.055,z+.5,.12,.035,.65,team.signal,true);
      p.rotation.y=Math.atan2(nx-x,1);
      p.rotation.x=-Math.atan2(ny-y,dz);
    }
    const y=groundY(side*10,0);
    const threshold=shell(path,side*10,y+.012,0,8.3,2.4,8.3,2.4,.055,deep,.07);
    for (let i=-3;i<=3;i++) box(threshold,i,.065,0,.26,.03,1.8,0xb1ae86);
  }
  for (const sign of [-1,1]) {
    for (let i=0;i<4;i++) {
      const z=sign*(27+i*2.8);
      shell(path,0,.005,z,3.8+i*.45,2.6,3.8+i*.45,2.6,.035,i%2?skin:basalt,.09);
    }
  }
  batch(path);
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

function tower(parent, team) {
  const sign = team===0 ? 1 : -1, tc=teamColors[team];
  const grp = new T.Group();
  grp.rotation.y = team===0 ? 0 : Math.PI;
  parent.add(grp);
  for (const w of walls.filter(w => (w.z0+w.z1)*sign>0)) {
    const z=Math.abs((w.z0+w.z1)/2);
    const x=(w.x0+w.x1)/2;
    box(grp,x,(w.y0+w.y1)/2,z,w.x1-w.x0,w.y1-w.y0,w.z1-w.z0,
      w.y0>0 ? (w.y0>8 ? skin : basalt) : deep);
  }
  shell(grp,0,.01,45,16.1,14.5,16.1,14.5,.09,0x3c494a,.045);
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
  batch(grp);
  const beacon = glow(parent,tc.signal,3.5,.56);
  beacon.position.set(0,32.1,sign*54.05);
}

export function buildArena(scene) {
  asteroid(scene);
  route(scene);
  tower(scene,0);
  tower(scene,1);
}
