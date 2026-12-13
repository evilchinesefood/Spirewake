import {indexBatch} from './index-batch.js';
import {banner} from './banner.js';
import {armor,cast,cable,capsule,hub,hoop,soot,iron,edge,copper} from './foundry.js';
import * as T from 'three';
import {box, shell, mesh, cyl, teamColors, batch, strut, finish} from './mesh.js';

const graphite=0x242e40, metal=0x71849c, brass=0xd58a41, ceramic=0xdce5ea, recess=0x0c101c;
const enamel=0xf65920, cyan=0x46eeff, rubber=0x171921;
const gunCache=new Map();
function plate(g,x,y,z,w,h,d,color,bevel=.2) {
  return cast(g,x,y,z,w,h,d,color,Math.min(.24,bevel));
}
function tube(g,x,y,z,front,back,length,color,bright=false,sides=16) {
  const t=cyl(g,x,y,z,front,back,length,color,Math.max(sides,40),bright);
  t.rotation.x=-Math.PI/2;
  return t;
}
function assemble(group) {
  return batch(group,armor,1.23);
}

export const muzzleZ=[0,-1.04,-.86,-.74];
const accents=[0,0xffbc52,cyan,0xff5825];

// Recessed hardware, cable loops and an offset spine keep the three profiles
// identifiable in the corner of the screen as well as on a pickup cradle.
function equipment(g,slot,w,hot,slide) {
  const enamel=slot===1?0xb4aa89:slot===2?0x1d5566:0xa73116;
  const ink=0xe4d5ae;
  for(const s of [-1,1]){
    cast(g,s*(w+.021),.011,-.02,.033,.151,.347,iron);
    for(let j=0;j<3;j++) {
      const z=.096-j*.111;
      cast(g,s*(w+.038),.012,z,.018,.129,.106,enamel);
      const bolt=hub(g,s*(w+.047),.052,z+.02,.014,edge);
      hub(g,bolt.position.x+s*.003,.052,z+.02,.008,soot);
      for(let i=0;i<3;i++)cast(g,s*(w+.049),-.011,z-i*.017,.008,.041,.009,soot).rotation.x=-.35;
    }
    cast(g,s*w*.83,.097,-.008,.073,.045,.324,iron);
    for(const z of [.118,-.131]){
      cyl(g,s*w*.83,.119,z,.013,.014,.01,soot,12);
      cyl(g,s*w*.83,.125,z,.008,.008,.004,edge,6);
    }
    for(let j=0;j<2;j++){
      const path=[[s*(w+.01),.076,.14],[s*(w+.062),.085,.072],[s*(w+.068),.06,-.105],
        [s*(w+.064),.057,-.224],[s*(w+.025),.02,-.315]].map(([x,y,z])=>[x,y-.021*j,z]);
      cable(g,path,.012,j?soot:0xcba171);
      cable(g,path.map(([x,y,z])=>[x,y+.007,z]),.003,j?hot:ink,j===1);
    }
    for(let i=0;i<6;i++){
      const line=cast(g,s*(w+.01),.122,.047-i*.025,.041,.005,.013,i%2?soot:ink);
      line.rotation.y=-s*.33;
    }
  }
  if(slot===2){
    // Split magnetic yoke with two braided coolant rails and inspection ports.
    for(const s of [-1,1]){
      cast(slide,s*.116,.068,-.49,.082,.074,.371,enamel);
      cast(slide,s*.116,.1,-.517,.066,.018,.273,graphite);
      for(let i=0;i<8;i++){
        const z=-.418-i*.027;
        cast(slide,s*.117,.111,z,.045,.006,.012,i<6?hot:0xeefaff,.15,true).rotation.y=-.37*s;
        cast(slide,s*.163,.021,z,.011,.088,.017,iron).rotation.x=.32;
      }
      for(const z of [-.675,-.347]){
        cast(slide,s*.114,.048,z,.102,.171,.038,metal);
        cyl(slide,s*.113,.138,z,.013,.013,.018,soot,10);
      }
      cable(slide,[[s*.083,.097,-.23],[s*.097,.158,-.333],[s*.078,.142,-.57],[s*.08,.089,-.72]],.017,soot);
      cable(slide,[[s*.083,.11,-.23],[s*.097,.174,-.333],[s*.078,.158,-.57],[s*.08,.103,-.72]],.005,hot,true);
    }
    for(let j=0;j<6;j++)hoop(slide,0,.024,-.325-j*.057,.082,.011,j%2?brass:edge);
    cast(g,0,.102,-.017,.166,.092,.395,soot);
    cast(g,0,.148,-.02,.14,.026,.368,iron);
    cast(g,0,.168,.013,.11,.018,.238,soot);
    for(let i=0;i<9;i++)cast(g,0,.178,.102-i*.024,.073,.006,.012,i<7?hot:0x226f79,.16,true);
    for(const s of [-1,1]){
      cast(g,s*.062,.169,-.174,.034,.072,.071,enamel);
      cast(g,s*.062,.2,-.16,.016,.012,.026,hot,.12,true);
    }
  } else if(slot===1){
    // Smoked, recessed optic with reticle, scalloped collars and hood.
    for(const [z,r,paint] of [[.122,.098,soot],[.133,.096,iron],[.14,.085,soot],[.143,.076,brass],[-.27,.097,brass]])
      hoop(slide,0,.175,z,r,.008,paint);
    tube(slide,0,.175,.138,.073,.073,.005,0x042136,true,48);
    hoop(slide,0,.175,.144,.047,.0019,0x27b9c9,true);
    for(let j=0;j<4;j++){
      const a=j*Math.PI/2;
      box(slide,.043*Math.cos(a),.175+.043*Math.sin(a),.145,.038,.002,.002,0xffba55,true).rotation.z=a;
    }
    capsule(slide,-.028,.21,.144,.015,.004,.002,0x91fbff).rotation.z=.4;
    for(let j=0;j<32;j++){
      const a=j*Math.PI/16;
      cast(slide,.096*Math.sin(a),.175+.096*Math.cos(a),.078,.008,.009,.085,j%4?iron:brass).rotation.z=-a;
    }
    for(const x of [-.071,.071]){
      hub(slide,x,.175,-.115,.046,iron);
      hub(slide,x*1.2,.175,-.115,.041,soot);
      hub(slide,x*1.32,.175,-.115,.026,edge);
      hub(slide,x*1.38,.175,-.115,.019,brass);
    }
    for(let j=0;j<6;j++)cyl(slide,0,.264+j*.005,-.145,.047,.047,.004,j%2?brass:soot,32);
    for(const s of [-1,1])cable(g,[[s*.087,.09,-.23],[s*.12,.115,-.33],[s*.095,.077,-.51],[s*.038,.032,-.62]],.013,enamel);
  } else {
    for(let j=0;j<16;j++) {
      const a=j*Math.PI/8;
      const x=Math.sin(a),y=Math.cos(a);
      cast(slide,x*.19,.046+y*.19,-.276,.069,.035,.298,j%2?soot:enamel).rotation.z=-a;
      cast(slide,x*.208,.046+y*.208,-.242,.021,.007,.122,j%2?iron:hot,.1,j%2===0).rotation.z=-a;
      for(const z of [-.49,-.055])cast(slide,x*.195,.046+y*.195,z,.056,.032,.061,iron).rotation.z=-a;
    }
    for(const z of [-.613,-.437,-.102,-.006])hoop(g,0,.046,z,z<-.5?.164:.191,.012,edge);
    for(const s of [-1,1]){
      tube(g,.193*s,-.003,-.31,.069,.072,.55,soot);
      for(let j=0;j<9;j++)hoop(g,.193*s,-.003,-.135-j*.036,.069,.006,j%3?metal:brass);
      cast(g,s*.076,.211,-.295,.051,.055,.41,enamel);
      for(let i=0;i<7;i++)cast(g,s*.078,.24,-.16-i*.031,.036,.006,.016,i%2?ink:soot).rotation.y=.27*s;
    }
    cast(g,0,.248,-.135,.101,.059,.245,iron);
    cast(g,0,.277,-.131,.075,.014,.192,recess);
    for(let j=0;j<3;j++)cast(g,0,.286,-.082-j*.05,.047,.009,.021,hot,.15,true);
  }
}

export function medkit(){
  const g=new T.Group();
  cast(g,0,0,0,1.02,.69,.48,soot);
  for(const s of [-1,1]){
    cast(g,0,0,s*.212,.87,.593,.13,0x9aada7);
    cast(g,0,0,s*.285,.53,.54,.072,0x12342e);
    cast(g,0,0,s*.33,.44,.135,.028,0x54ffc1,.18,true);
    cast(g,0,0,s*.33,.135,.44,.028,0x54ffc1,.18,true);
    for(const t of [-1,1]){
      cast(g,t*.444,s*.24,0,.185,.255,.56,iron);
      cast(g,s*.365,0,t*.283,.063,.518,.042,soot);
      for(let i=-2;i<=2;i++)box(g,s*.365,i*.074,t*.307,.043,.048,.013,0x37ffac,true);
      tube(g,s*.454,t*.271,.287,.029,.029,.039,edge);
    }
    cyl(g,s*.53,0,0,.078,.078,.47,0x37ffac,16,true);
    for(const t of [-1,1])cyl(g,s*.53,t*.21,0,.102,.102,.105,graphite,24);
  }
  cable(g,[[-.235,.331,0],[-.199,.46,0],[0,.474,0],[.199,.46,0],[.235,.331,0]],.038,edge);
  return assemble(g);
}

function buildGun(slot) {
  const g=new T.Group(), slide=new T.Group(), accent=accents[slot];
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
    tube(slide,0,.175,-.127,.067,.062,.43,graphite);
    tube(slide,0,.175,-.33,.094,.073,.129,metal);
    tube(slide,0,.175,.063,.064,.091,.099,metal);
    tube(slide,0,.175,.103,.097,.097,.033,rubber);
    tube(slide,0,.175,.121,.079,.079,.009,0x11607b);
    tube(slide,0,.175,.126,.069,.069,.006,0x062440,true);
    tube(slide,-.023,.202,.13,.013,.013,.004,cyan,true);
    for(let j=0;j<12;j++)tube(slide,0,.175,-.22+j*.014,.071,.071,.007,j%4===0?brass:recess);
    cyl(slide,0,.255,-.145,.041,.037,.056,graphite,12);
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
  if(slot!==2){
    const z=slot===1?-1.046:-.735;
    const y=slot===1?.01:.046;
    const r=slot===1?.051:.153;
    tube(g,0,y,z,r,r,.022,soot);
    for(let n=0;n<3;n++)hoop(g,0,y,z-.013,r*(.96-n*.21),r*.047,n===1?accent:metal,n===1);
    for(let n=0;n<8;n++) {
      const a=n*Math.PI/4;
      tube(g,Math.sin(a)*r*.78,y+Math.cos(a)*r*.78,z-.012,r*.095,r*.095,.02,soot);
    }
  }
  equipment(g,slot,wide,accent,slide);

  // The assembler flattens triangles in insertion order per finish. Put
  // moving parts last so the hand rig can draw two ranges of the same
  // buffers. Pickups and character models still use one draw per finish.
  const counts=[0,0];
  for(const part of slide.children){
    const geo=part.geometry;
    counts[part.material.isMeshBasicMaterial?1:0]+=geo.index?.count??geo.attributes.position.count;
  }
  g.add(...slide.children);
  assemble(g);
  for(const part of g.children){
    part.userData.travel=counts[part.material.isMeshBasicMaterial?1:0];
    indexBatch(part.geometry);
  }
  return g;
}

export function weapon(slot) {
  if(!gunCache.has(slot))gunCache.set(slot,buildGun(slot));
  return gunCache.get(slot).clone();
}

// Only first-person pieces need separate transforms. Pickups and distant
// pilots keep the original two-call batch, without any animated materials.
export function heldWeapon(slot){
  const slide=new T.Group();
  const model=weapon(slot);
  for(const part of model.children){
    const {geometry,material}=part;
    const moving=part.userData.travel;
    const fixed=geometry.index.count-moving;
    // Share the actual attributes and GPU uploads; draw ranges are local.
    function range(start,count){
      const view=new T.BufferGeometry();
      for(const [key,attribute] of Object.entries(geometry.attributes))view.setAttribute(key,attribute);
      view.setIndex(geometry.index);
      view.setDrawRange(start,count);
      return view;
    }
    part.geometry=range(0,fixed);
    if(material.isMeshBasicMaterial)part.material=material.clone();
    slide.add(new T.Mesh(range(fixed,moving),material.isMeshBasicMaterial?material.clone():material));
  }
  model.add(slide);
  const light=slide.children.find(o=>o.material.isMeshBasicMaterial);
  const meter=model.children.find(o=>o.material?.isMeshBasicMaterial);
  model.cycle=pose=>{
    const stroke=pose.slide;
    if(slot===1){
      slide.position.z=.082*stroke;
      slide.rotation.z=-.073*stroke;
      slide.position.x=-.013*stroke;
    }else if(slot===2){
      slide.position.z=.064*stroke;
      slide.position.y=.027*stroke;
    }else{
      const angle=stroke*Math.PI*.25;
      slide.rotation.z=angle;
      // Rotate around the raised center of the outer housing.
      slide.position.set(.046*Math.sin(angle),.046*(1-Math.cos(angle)),.038*stroke);
    }
    if(meter)meter.material.color.setScalar(.12+.88*pose.charge);
    if(light)light.material.color.setScalar(.18+.82*pose.charge+1.8*pose.flash);
  };
  return model;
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

function bannerTexture(team) {
  const canvas=banner(team);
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
