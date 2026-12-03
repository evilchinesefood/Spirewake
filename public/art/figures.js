import * as T from 'three';
import {box, shell, mesh, cyl, teamColors, batch, strut} from './mesh.js';

const graphite=0x2a3035, metal=0x788181, brass=0xa08b66, ceramic=0xbab7a2, recess=0x151e25;
const gunCache=new Map();

function tube(parent,x,y,z,front,back,length,color,bright=false,sides=8) {
  const t=cyl(parent,x,y,z,front,back,length,color,sides,bright);
  t.rotation.x=-Math.PI/2;
  return t;
}

function buildGun(slot) {
  const g=new T.Group();
  // Grip, armored receiver and recoil plate share a hand position across all three guns.
  const grip=box(g,0,-.121,.073,.095,.18,.102,graphite);
  grip.rotation.x=-.31;
  box(g,0,-.012,.095,.132,.125,.24,graphite);
  box(g,0,.005,.212,.14,.13,.05,metal);
  if(slot===1) {
    shell(g,0,-.055,-.10,.139,.61,.155,.58,.12,ceramic,.14);
    box(g,0,.037,-.10,.134,.05,.51,graphite);
    tube(g,0,.005,-.52,.031,.048,.43,metal);
    tube(g,0,.005,-.74,.037,.044,.20,graphite);
    tube(g,0,.005,-.833,.049,.052,.058,brass);
    tube(g,0,.005,-.865,.025,.025,.012,recess);
    for(const s of [-1,1]){
      box(g,s*.073,-.032,-.09,.018,.026,.32,brass);
      for(let i=0;i<5;i++) box(g,s*.077,.004,-.07-i*.043,.016,.025,.014,graphite);
    }
    box(g,0,.082,-.09,.071,.085,.18,graphite);
    tube(g,0,.144,-.12,.056,.049,.29,graphite);
    tube(g,0,.144,-.292,.071,.057,.085,metal);
    tube(g,0,.144,.033,.062,.078,.067,brass);
    tube(g,0,.144,.068,.047,.047,.007,0x63cacf,true);
  } else if(slot===2) {
    shell(g,0,-.062,-.095,.183,.45,.204,.40,.156,metal,.18);
    box(g,0,.098,-.093,.118,.044,.32,recess);
    box(g,0,.125,-.077,.075,.013,.12,0x88f2ee,true);
    tube(g,0,.013,-.34,.054,.068,.39,0x58cadc,true,10);
    for(let j=0;j<4;j++)tube(g,0,.013,-.24-j*.068,.081,.081,.023,brass,false,10);
    for(const s of [-1,1]){
      strut(g,[s*.095,.018,-.19],[s*.113,.036,-.55],.044,.065,ceramic);
      strut(g,[s*.113,.036,-.55],[s*.051,.034,-.69],.040,.044,graphite);
      box(g,s*.106,.032,-.255,.018,.021,.15,0x6ce7ff,true);
    }
    tube(g,0,.020,-.57,.052,.035,.052,ceramic);
  } else {
    shell(g,0,-.062,-.10,.26,.49,.29,.48,.18,graphite,.16);
    tube(g,0,.055,-.207,.139,.15,.53,metal,false,10);
    tube(g,0,.055,-.067,.152,.153,.10,ceramic,false,10);
    tube(g,0,.055,-.36,.145,.148,.095,0xc48f43,false,10);
    tube(g,0,.055,-.5,.137,.148,.145,graphite,false,10);
    tube(g,0,.055,-.576,.141,.141,.028,metal,false,10);
    tube(g,0,.055,-.595,.103,.105,.016,recess,false,10);
    for(const s of [-1,1]){
      tube(g,s*.129,-.012,-.163,.048,.053,.43,brass,false);
      box(g,s*.144,.046,-.114,.032,.046,.21,0xca9147);
    }
    box(g,0,.213,-.165,.07,.031,.24,graphite);
    box(g,0,.238,-.091,.04,.024,.055,0xffc265,true);
  }
  return batch(g);
}

export function weapon(slot) {
  if(!gunCache.has(slot)) gunCache.set(slot,buildGun(slot));
  return gunCache.get(slot).clone();
}

export function hands() {
  const g=new T.Group();
  const cuff= shell(g,.025,-.23,.135,.17,.225,.14,.18,.16,0x4a5556,.2);
  cuff.rotation.x=-.52;
  box(g,.025,-.105,.071,.116,.10,.145,0x323b39);
  box(g,.073,-.095,.06,.034,.078,.099,brass);
  const arm=strut(g,[-.17,-.34,.12],[-.095,-.13,-.28],.119,.136,0x414b4a);
  arm.rotateY(.1);
  shell(g,-.086,-.138,-.256,.135,.15,.128,.147,.072,0x323b39,.22);
  return batch(g);
}

export function createSoldier(team) {
  const tc=teamColors[team], group=new T.Group(), torso=new T.Group(), legs=[];
  group.add(torso);
  shell(torso,0,.76,0,.38,.29,.42,.30,.22,graphite);
  shell(torso,0,.965,0,.32,.24,.55,.31,.35,tc.armor);
  shell(torso,0,1.27,.005,.53,.31,.48,.285,.135,metal);
  box(torso,0,1.197,-.151,.27,.148,.051,tc.dark);
  box(torso,0,1.236,-.183,.16,.025,.02,tc.light,true);
  box(torso,0,1.18,.177,.33,.33,.17,graphite);
  for(const s of [-1,1]){
    box(torso,s*.105,1.19,.268,.043,.23,.02,tc.armor);
    const shoulder=shell(torso,s*.275,1.24,0,.183,.255,.218,.258,.148,tc.armor,.24);
    shoulder.rotation.z=-s*.21;
    strut(torso,[s*.265,1.25,0],[s*.321,1.037,-.06],.14,.14,graphite);
    strut(torso,[s*.321,1.037,-.06],[s*.16,1.076,s===1?-.29:-.41],.11,.13,tc.armor);
    box(torso,s*.147,1.072,s===1?-.29:-.41,.112,.10,.115,graphite);
  }
  shell(torso,0,1.40,0,.17,.17,.185,.17,.064,recess);
  shell(torso,0,1.458,-.011,.243,.226,.301,.275,.174,tc.armor,.22);
  shell(torso,0,1.629,-.011,.30,.274,.209,.184,.096,ceramic,.20);
  box(torso,0,1.57,-.147,.228,.073,.019,recess);
  box(torso,0,1.577,-.159,.18,.025,.012,tc.light,true);
  batch(torso);
  for(const s of [-1,1]){
    const leg=new T.Group();
    leg.position.set(s*.123,.79,0);
    group.add(leg);
    shell(leg,0,-.344,0,.15,.18,.202,.22,.34,tc.dark,.18);
    shell(leg,0,-.449,-.026,.154,.17,.174,.20,.13,tc.armor,.22);
    shell(leg,0,-.68,.02,.122,.142,.158,.167,.27,metal,.22);
    shell(leg,0,-.79,-.05,.173,.292,.141,.20,.119,graphite,.2);
    batch(leg);
    legs.push(leg);
  }
  const armory = [null,weapon(1),weapon(2),weapon(3)];
  for(const item of armory.slice(1)){
    item.scale.setScalar(.79);
    item.position.set(.14,1.13,-.27);
    torso.add(item);
  }
  return {group,legs,torso,armory,step:0,lastX:null,lastZ:null};
}

function bannerTexture(team) {
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=192;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=teamColors[team].cloth;
  ctx.fillRect(0,0,256,192);
  ctx.fillStyle=team===0?'#7c332b':'#17556d';
  ctx.beginPath();ctx.moveTo(148,0);ctx.lineTo(256,0);ctx.lineTo(256,192);ctx.lineTo(75,192);ctx.fill();
  ctx.fillStyle='#e1dabc';
  ctx.fillRect(10,5,2,182);ctx.fillRect(17,5,5,182);
  ctx.fillRect(0,13,256,3);ctx.fillRect(0,174,256,3);
  ctx.strokeStyle='#fff0cc';ctx.lineWidth=10;ctx.lineJoin='miter';ctx.lineCap='square';
  ctx.beginPath();
  if(team===0) {
    ctx.moveTo(71,124);ctx.lineTo(120,58);ctx.lineTo(169,124);
    ctx.moveTo(98,125);ctx.lineTo(120,95);ctx.lineTo(142,125);
  } else {
    ctx.moveTo(113,57);ctx.lineTo(77,92);ctx.lineTo(113,128);
    ctx.moveTo(128,57);ctx.lineTo(164,92);ctx.lineTo(128,128);
    ctx.moveTo(121,83);ctx.lineTo(121,102);
  }
  ctx.stroke();
  const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
  return tex;
}

export function createFlag(team) {
  const pole=new T.Group(), tc=teamColors[team];
  cyl(pole,0,1.57,0,.041,.054,3.13,ceramic,8);
  cyl(pole,0,3.12,0,.09,.065,.12,tc.signal,6,true);
  const geo=new T.PlaneGeometry(1.34,.83,9,3);
  geo.translate(.68,2.58,0);
  const cloth=mesh(pole,geo,new T.MeshBasicMaterial({map:bannerTexture(team),side:T.DoubleSide}));
  const original=geo.attributes.position.array.slice();
  pole.rotation.y=team===0?-.44:.44;
  return {pole,cloth,original};
}

export function waveFlag(flag, time) {
  const position=flag.cloth.geometry.attributes.position;
  const a=flag.original;
  for(let i=0;i<position.count;i++){
    const x=a[i*3], y=a[i*3+1];
    position.setXYZ(i,x*(1-.025*Math.sin(time*3)),y-.10*x*x+.043*x*Math.cos(time*5-x*6),
      x*(.14*Math.sin(time*4.2-x*6)+.06*Math.sin(time*6.3-x*7+y*3)));
  }
  position.needsUpdate=true;
}
