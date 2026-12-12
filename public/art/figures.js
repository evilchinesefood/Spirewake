import * as T from 'three';
import {box, shell, mesh, cyl, teamColors, batch, strut, finish, glow, wear} from './mesh.js';

const graphite=0x242e40, metal=0x71849c, brass=0xd58a41, ceramic=0xdce5ea, recess=0x0c101c;
const enamel=0xf65920, cyan=0x46eeff, rubber=0x171921;
const gunCache=new Map();
const grain=wear();
grain.repeat.set(2,2);
const armor=new T.MeshStandardMaterial({map:grain,roughnessMap:grain,vertexColors:true,roughness:.36,metalness:.38,flatShading:true});

function plate(g,x,y,z,w,h,d,color,bevel=.2) {
  const part=shell(g,x,y,z+d/2,w,h,w,h,d,color,bevel);
  part.rotation.x=-Math.PI/2;
  return part;
}
function tube(g,x,y,z,front,back,length,color,bright=false,sides=16) {
  const t=cyl(g,x,y,z,front,back,length,color,sides,bright);
  t.rotation.x=-Math.PI/2;
  return t;
}
function assemble(group) {
  batch(group);
  for(const part of group.children) if(part.material?.isMeshStandardMaterial) part.material=armor;
  return group;
}

export const muzzleZ=[0,-1.04,-.86,-.74];
const accents=[0,0xffbc52,cyan,0xff5825];

function buildGun(slot) {
  const g=new T.Group(), accent=accents[slot];
  const wide=slot===3?.146:.107;
  // Ribbed undercarriage, rear cap, chamfered side armor and countersunk bolts.
  plate(g,0,-.03,-.04,wide*1.86,.17,.54,recess);
  plate(g,0,.004,.098,wide*2.1,.198,.18,graphite);
  plate(g,0,.004,.17,wide*2.18,.204,.024,metal);
  plate(g,0,0,.19,wide*2,.188,.03,rubber);
  for(let i=0;i<7;i++)plate(g,0,-.073,-.1-i*.038,wide*1.88,.103,.018,metal);
  for(const s of [-1,1]){
    plate(g,s*wide*.78,.02,-.016,.077,.157,.32,slot===1?ceramic:enamel,.28);
    plate(g,s*wide*.78,.02,-.195,.08,.16,.023,brass);
    plate(g,s*wide*.78,.02,-.22,.078,.157,.023,graphite);
    box(g,s*(wide+.016),.016,.011,.011,.037,.207,recess);
    for(let i=0;i<5;i++){
      const vent=box(g,s*(wide+.023),.017,.08-.036*i,.008,.024,.015,accent,true);
      vent.rotation.x=-.27;
    }
    for(const z of [.118,-.135]) {
      const bolt=cyl(g,s*(wide+.012),.042,z,.012,.012,.022,metal,6);
      bolt.rotation.z=Math.PI/2;
      cyl(g,s*wide*.76,.1,z,.01,.01,.006,recess,6);
    }
    for(let j=0;j<2;j++) {
      const line=box(g,s*wide*.78,.1,-.067+j*.022,.05,.004,.011,ceramic);
      line.rotation.y=-.35;
    }
  }
  if(slot===1) {
    plate(g,0,.01,-.35,.155,.146,.4,ceramic);
    tube(g,0,.01,-.746,.042,.061,.48,graphite);
    for(let i=0;i<6;i++)tube(g,0,.01,-.58-i*.039,.063,.063,.019,metal);
    for(const s of [-1,1]) {
      box(g,.058*s,.024,-.49,.021,.022,.42,0xffc86a,true);
      plate(g,.08*s,.024,-.34,.03,.1,.24,graphite);
    }
    tube(g,0,.01,-.94,.068,.058,.174,metal);
    tube(g,0,.01,-1,.069,.069,.022,brass);
    tube(g,0,.01,-1.033,.053,.053,.018,recess);
    for(const z of [-.28,-.04])plate(g,0,.105,z,.096,.123,.062,graphite);
    tube(g,0,.175,-.127,.067,.062,.43,graphite);
    tube(g,0,.175,-.33,.094,.073,.129,metal);
    tube(g,0,.175,.063,.064,.091,.099,metal);
    tube(g,0,.175,.103,.097,.097,.033,rubber);
    tube(g,0,.175,.121,.079,.079,.009,0x11607b);
    tube(g,0,.175,.126,.069,.069,.006,0x062440,true);
    tube(g,-.023,.202,.13,.013,.013,.004,cyan,true);
    for(let j=0;j<12;j++)tube(g,0,.175,-.22+j*.014,.071,.071,.007,j%4===0?brass:recess);
    cyl(g,0,.255,-.145,.041,.037,.056,graphite,12);
  } else if(slot===2) {
    tube(g,0,.023,-.488,.051,.069,.61,cyan,true);
    for(let i=0;i<7;i++){
      const z=-.305-i*.057;
      tube(g,0,.023,z,.085,.085,.027,graphite);
      tube(g,0,.023,z+.009,.086,.086,.006,metal);
    }
    for(const s of [-1,1]) {
      plate(g,.113*s,.003,-.438,.057,.113,.374,ceramic,.31);
      plate(g,.114*s,.01,-.584,.066,.136,.135,graphite);
      plate(g,.114*s,.01,-.631,.069,.139,.017,brass);
      plate(g,.114*s,.008,-.686,.051,.122,.093,enamel);
      strut(g,[.113*s,.035,-.732],[.063*s,.052,-.852],.045,.062,metal);
      box(g,.115*s,.064,-.433,.014,.009,.244,cyan,true);
      for(let i=0;i<4;i++)box(g,.144*s,.014,-.345-i*.041,.009,.048,.018,graphite);
    }
    // Exposed field coils and a recessed charge meter.
    tube(g,0,.023,-.761,.075,.086,.054,metal);
    tube(g,0,.023,-.797,.055,.063,.034,cyan,true);
    plate(g,0,.092,-.053,.125,.062,.405,metal);
    plate(g,0,.108,-.046,.113,.056,.406,graphite);
    box(g,0,.137,-.036,.076,.006,.29,recess);
    for(let i=0;i<10;i++)box(g,0,.141,.083-i*.026,.051,.003,.014,i>7?0xe7faff:cyan,true);
    for(const s of [-1,1]) {
      plate(g,s*.047,.146,-.225,.024,.049,.043,rubber);
      tube(g,s*.047,.155,-.202,.006,.006,.004,cyan,true,8);
    }
  } else {
    tube(g,0,.046,-.268,.167,.185,.614,graphite,false,12);
    for(const [z,d,c] of [[-.043,.105,enamel],[-.12,.03,metal],[-.279,.158,enamel],[-.412,.06,metal],[-.5,.1,graphite]]){
      tube(g,0,.046,z,.188,.193,d,c,false,12);
    }
    for(let j=0;j<12;j++){
      const a=(j+.5)*Math.PI/6, x=.175*Math.sin(a), y=.046+.175*Math.cos(a);
      const rail=plate(g,x,y,-.305,.05,.037,.29,rubber);
      rail.rotation.y=-a;
      box(g,x*1.1,.046+(y-.046)*1.1,-.37,.014,.014,.092,0xff9728,true);
    }
    for(const s of [-1,1]) {
      tube(g,s*.168,-.027,-.355,.052,.059,.473,metal);
      tube(g,s*.168,-.027,-.2,.064,.064,.077,brass);
    }
    for(const [z,r,d,c] of [[-.575,.166,.094,metal],[-.63,.158,.056,rubber],[-.66,.17,.026,brass],[-.702,.176,.053,graphite]]) {
      tube(g,0,.046,z,r,r,d,c);
    }
    tube(g,0,.046,.067,.163,.159,.058,metal);
    tube(g,0,.046,.104,.135,.134,.044,graphite);
    tube(g,0,.046,.133,.092,.092,.019,recess);
    for(let i=-1;i<=1;i++)box(g,i*.034,.077,.146,.019,.048,.005,accent,true);
    plate(g,0,.202,-.14,.078,.064,.254,rubber);
    for(let j=0;j<3;j++)box(g,0,.237,-.04-j*.045,.046,.006,.022,0xffba41,true);
  }
  return assemble(g);
}

export function weapon(slot) {
  if(!gunCache.has(slot))gunCache.set(slot,buildGun(slot));
  return gunCache.get(slot).clone();
}

export function hands() {
  const g=new T.Group();
  strut(g,[-.245,-.32,.105],[-.098,-.135,-.31],.136,.152,graphite);
  const cuff=plate(g,-.166,-.205,-.13,.161,.167,.17,metal);
  cuff.rotation.z=-.36;
  shell(g,-.085,-.163,-.292,.147,.193,.16,.179,.089,rubber);
  for(let i=0;i<4;i++) {
    plate(g,-.139,-.084,-.357+i*.039,.057,.099,.034,graphite);
    plate(g,-.155,-.074,-.357+i*.039,.034,.055,.029,metal);
  }
  return assemble(g);
}

function joint(parent,x,y,z,w,h,d,color) {
  const part=mesh(parent,new T.SphereGeometry(1,10,7),finish(color),x,y,z);
  part.scale.set(w,h,d);
  return part;
}

export function createSoldier(team) {
  const tc=teamColors[team], group=new T.Group(), torso=new T.Group(), legs=[], knees=[];
  group.add(torso);
  torso.position.y=.85;
  // Articulate the upper body around the hips.
  const suit=new T.Group();
  suit.position.y=-.85;
  torso.add(suit);
  shell(suit,0,.73,0,.38,.28,.433,.31,.24,rubber);
  for(let j=0;j<4;j++)shell(suit,0,.89+j*.066,0,.37,.305,.42,.32,.058,j===0?metal:graphite);
  shell(suit,0,1.08,0,.384,.33,.607,.375,.26,tc.dark);
  shell(suit,0,1.3,0,.61,.39,.4,.315,.158,tc.armor);
  for(const s of [-1,1]){
    const chest=shell(suit,s*.131,1.154,-.142,.189,.12,.294,.197,.228,tc.armor);
    chest.rotation.z=-s*.15;
    strut(suit,[s*.037,1.265,-.232],[s*.196,1.314,-.235],.024,.018,tc.light,true);
    shell(suit,s*.19,.805,0,.094,.226,.107,.24,.114,metal);
    // Twin thrusters and shoulder pauldrons.
    tube(suit,s*.146,1.254,.197,.119,.112,.17,graphite);
    shell(suit,s*.145,1.046,.224,.134,.165,.188,.18,.402,tc.armor);
    box(suit,s*.145,1.25,.316,.103,.327,.038,recess);
    for(let i=0;i<3;i++)box(suit,s*.145,1.341-i*.042,.337,.071,.022,.01,tc.light,true);
    cyl(suit,s*.145,1.036,.213,.077,.057,.089,metal);
    cyl(suit,s*.145,.99,.213,.045,.045,.013,tc.signal,8,true);
    joint(suit,s*.302,1.319,0,.143,.135,.154,graphite);
    const pauldron=shell(suit,s*.333,1.245,0,.25,.387,.216,.292,.193,tc.armor,.31);
    pauldron.rotation.z=-s*.32;
    shell(suit,s*.39,1.408,0,.208,.272,.133,.213,.064,metal);
    box(suit,s*.472,1.355,0,.018,.034,.206,tc.light,true);
    strut(suit,[s*.302,1.32,0],[s*.361,1.055,-.055],.148,.152,rubber);
    joint(suit,s*.361,1.07,-.055,.092,.103,.1,graphite);
    const end=s===1?-.293:-.546;
    strut(suit,[s*.361,1.064,-.055],[s*.11,1.171,end],.14,.146,tc.armor);
    joint(suit,s*.122,1.171,end,.082,.078,.091,rubber);
  }
  shell(suit,0,1.43,0,.31,.274,.28,.258,.091,recess);
  joint(suit,0,1.634,-.025,.168,.184,.179,tc.armor);
  shell(suit,0,1.477,-.074,.187,.198,.324,.298,.17,graphite);
  shell(suit,0,1.609,-.101,.302,.246,.34,.235,.103,recess);
  shell(suit,0,1.644,-.117,.299,.231,.307,.235,.041,tc.light,.25,true);
  shell(suit,0,1.703,-.044,.358,.36,.208,.223,.116,tc.armor);
  for(const s of [-1,1]){
    const ear=cyl(suit,.16*s,1.631,-.036,.078,.078,.051,metal);
    ear.rotation.z=Math.PI/2;
    strut(suit,[s*.108,1.499,-.153],[s*.164,1.619,-.113],.063,.084,tc.armor);
  }
  assemble(torso);
  for(const s of [-1,1]){
    const leg=new T.Group(), knee=new T.Group();
    leg.position.set(s*.131,.832,0);
    group.add(leg);
    shell(leg,0,-.385,0,.156,.183,.217,.247,.383,tc.dark);
    shell(leg,s*.038,-.306,-.018,.146,.192,.204,.229,.231,tc.armor);
    assemble(leg);
    knee.position.y=-.375;
    leg.add(knee);
    joint(knee,0,0,0,.094,.092,.112,recess);
    shell(knee,0,-.11,-.086,.118,.107,.184,.124,.168,metal);
    shell(knee,0,-.35,.019,.141,.175,.192,.218,.277,tc.armor);
    box(knee,0,-.206,.128,.076,.212,.035,graphite);
    shell(knee,0,-.457,-.06,.195,.346,.153,.248,.144,rubber);
    shell(knee,0,-.455,-.064,.201,.356,.192,.349,.041,metal);
    assemble(knee);
    legs.push(leg); knees.push(knee);
  }
  const armory=[null,weapon(1),weapon(2),weapon(3)];
  for(const item of armory.slice(1)){
    item.scale.setScalar(.74);
    item.position.set(.097,.391,-.35);
    torso.add(item);
  }
  const flash=glow(torso,cyan,1,.85);
  flash.visible=false;
  return {group,legs,knees,torso,armory,flash,step:0,lastX:null,flinch:0};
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
