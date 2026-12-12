import {banner} from './banner.js';
import {armor,cast,cable,capsule,loft,hub,hoop,soot,iron,edge,copper} from './foundry.js';
import * as T from 'three';
import {box, shell, mesh, cyl, teamColors, batch, strut, finish, glow} from './mesh.js';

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
function equipment(g,slot,w,hot) {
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
      cast(g,s*.116,.068,-.49,.082,.074,.371,enamel);
      cast(g,s*.116,.1,-.517,.066,.018,.273,graphite);
      for(let i=0;i<8;i++){
        const z=-.418-i*.027;
        cast(g,s*.117,.111,z,.045,.006,.012,i<6?hot:0xeefaff,.15,true).rotation.y=-.37*s;
        cast(g,s*.163,.021,z,.011,.088,.017,iron).rotation.x=.32;
      }
      for(const z of [-.675,-.347]){
        cast(g,s*.114,.048,z,.102,.171,.038,metal);
        cyl(g,s*.113,.138,z,.013,.013,.018,soot,10);
      }
      cable(g,[[s*.083,.097,-.23],[s*.097,.158,-.333],[s*.078,.142,-.57],[s*.08,.089,-.72]],.017,soot);
      cable(g,[[s*.083,.11,-.23],[s*.097,.174,-.333],[s*.078,.158,-.57],[s*.08,.103,-.72]],.005,hot,true);
    }
    for(let j=0;j<6;j++)hoop(g,0,.024,-.325-j*.057,.082,.011,j%2?brass:edge);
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
      hoop(g,0,.175,z,r,.008,paint);
    tube(g,0,.175,.138,.073,.073,.005,0x042136,true,48);
    hoop(g,0,.175,.144,.047,.0019,0x27b9c9,true);
    for(let j=0;j<4;j++){
      const a=j*Math.PI/2;
      box(g,.043*Math.cos(a),.175+.043*Math.sin(a),.145,.038,.002,.002,0xffba55,true).rotation.z=a;
    }
    capsule(g,-.028,.21,.144,.015,.004,.002,0x91fbff).rotation.z=.4;
    for(let j=0;j<32;j++){
      const a=j*Math.PI/16;
      cast(g,.096*Math.sin(a),.175+.096*Math.cos(a),.078,.008,.009,.085,j%4?iron:brass).rotation.z=-a;
    }
    for(const x of [-.071,.071]){
      hub(g,x,.175,-.115,.046,iron);
      hub(g,x*1.2,.175,-.115,.041,soot);
      hub(g,x*1.32,.175,-.115,.026,edge);
      hub(g,x*1.38,.175,-.115,.019,brass);
    }
    for(let j=0;j<6;j++)cyl(g,0,.264+j*.005,-.145,.047,.047,.004,j%2?brass:soot,32);
    for(const s of [-1,1])cable(g,[[s*.087,.09,-.23],[s*.12,.115,-.33],[s*.095,.077,-.51],[s*.038,.032,-.62]],.013,enamel);
  } else {
    for(let j=0;j<16;j++) {
      const a=j*Math.PI/8;
      const x=Math.sin(a),y=Math.cos(a);
      cast(g,x*.19,.046+y*.19,-.276,.069,.035,.298,j%2?soot:enamel).rotation.z=-a;
      cast(g,x*.208,.046+y*.208,-.242,.021,.007,.122,j%2?iron:hot,.1,j%2===0).rotation.z=-a;
      for(const z of [-.49,-.055])cast(g,x*.195,.046+y*.195,z,.056,.032,.061,iron).rotation.z=-a;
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
  equipment(g,slot,wide,accent);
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

const suits=new Map();
function exosuit(team) {
  const tc=teamColors[team], torso=new T.Group(),g=new T.Group(),legs=[],knees=[];
  torso.add(g);
  g.position.y=-.85;
  const paint=team?0x1581bc:0xc33220, enamel=team?0x173f60:0x72211c;
  const lamp=team?0x54eeff:0xffab48;
  // Pressure suit and floating abdominal armor.
  loft(g,0,0,0,[[.715,.36,.26],[.79,.435,.31],[.96,.345,.273],[1.28,.56,.33],[1.43,.39,.28]],rubber,.69);
  for(let i=0;i<4;i++){
    const y=.897+i*.057;
    loft(g,0,y,0,[[0,.356,.322],[.039,.406,.369],[.052,.383,.338]],i===3?enamel:iron);
    cast(g,0,y+.025,-.171,.139,.044,.042,graphite);
    for(const s of [-1,1])cast(g,s*.126,y+.031,-.162,.104,.037,.039,paint).rotation.z=.17*s;
  }
  loft(g,0,0,0,[[1.114,.394,.314],[1.196,.562,.414],[1.346,.64,.42],[1.436,.464,.345],[1.465,.313,.287]],enamel);
  loft(g,0,0,0,[[.765,.44,.316],[.79,.493,.386],[.89,.435,.339]],soot);
  cast(g,0,.84,-.189,.15,.094,.059,edge);
  cast(g,0,.84,-.223,.119,.064,.014,soot);
  for(const s of [-1,1]){
    const x=s*.14;
    const chest=loft(g,x,1.12,-.176,[[0,.117,.094,0,-s*.02],[.045,.228,.131],[.144,.285,.16],[.186,.266,.129],[.246,.197,.108,.031]],paint,.46);
    chest.rotation.z=s*.177;
    strut(g,[s*.039,1.25,-.264],[s*.215,1.301,-.24],.033,.026,soot);
    strut(g,[s*.047,1.255,-.275],[s*.18,1.294,-.258],.013,.014,lamp,true);
    cast(g,x,1.365,-.153,.088,.148,.103,iron).rotation.x=.41;
    for(let i=0;i<3;i++)box(g,x,1.345+i*.019,-.222+i*.009,.065,.009,.008,soot);
    for(let j=0;j<2;j++){
      cast(g,s*(.118+.076*j),.832,-.154+j*.038,.07,.119,.091,iron);
      cast(g,s*(.118+.076*j),.856,-.204+j*.038,.055,.047,.022,enamel);
    }
    // Two vented jets, armored shoulder bell and recessed elbow.
    cyl(g,x,1.227,.232,.122,.096,.46,iron,24);
    for(let i=0;i<6;i++)cyl(g,x,1.009+i*.023,.232,.105,.107,.009,edge,20);
    cyl(g,x,.995,.232,.084,.078,.028,lamp,24,true);
    cast(g,x,1.275,.265,.19,.345,.186,paint);
    cast(g,x,1.297,.363,.136,.221,.036,soot);
    for(let j=0;j<4;j++)cast(g,x,1.222+.043*j,.391,.094,.019,.029,j===3?lamp:edge,.14,j===3);
    capsule(g,s*.303,1.33,0,.127,.142,.147,iron);
    const guard=loft(g,.346*s,1.192,0,[[0,.193,.325],[.027,.239,.365],[.085,.271,.398],[.166,.259,.361],[.23,.213,.302],[.274,.12,.206]],paint,.68);
    guard.rotation.z=s*.29;
    cast(g,s*.374,1.272,-.18,.119,.144,.057,enamel).rotation.z=.28*s;
    for(let i=0;i<2;i++)cast(g,s*.389,1.281+i*.035,-.214,.092,.017,.015,tc.light).rotation.z=.24*s;
    for(const [r,c,off] of [[.102,soot,.443],[.085,metal,.466],[.073,enamel,.477],[.048,soot,.49],[.034,lamp,.496]])
      hub(g,s*off,1.319,-.02,r,c);
    capsule(g,s*.339,1.161,-.021,.094,.183,.116,rubber);
    capsule(g,s*.348,1.042,-.063,.097,.103,.11,iron);
    const start=new T.Vector3(s*.348,1.042,-.063);
    const end=new T.Vector3(s===1?.133:-.033,1.158,s===1?-.32:-.571);
    const fore=new T.Group(),dir=end.clone().sub(start);
    fore.position.copy(start);
    fore.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.clone().normalize());
    g.add(fore);
    const len=dir.length();
    cyl(fore,0,len*.5,0,.075,.098,len,rubber,18);
    loft(fore,0,0,0,[[.026,.145,.154],[.074,.217,.22],[len*.68,.162,.187],[len*.81,.14,.145]],paint);
    for(let i=0;i<3;i++)cyl(fore,0,len*.82+i*.018,0,.084,.084,.013,i===1?graphite:edge,18);
    capsule(fore,0,len+.062,0,.084,.109,.075,soot);
    for(let j=0;j<4;j++)cast(fore,-.073,len+j*.035,0,.036,.032,.106,iron);
    cable(g,[[s*.101,1.43,.204],[s*.265,1.38,.19],[s*.273,1.183,.134],[s*.19,1.038,0]],.028,graphite);
    cable(g,[[s*.16,1.393,-.183],[s*.075,1.436,-.192],[s*.056,1.513,-.145]],.017,soot);
  }
  // The helmet is a separate swept crown, smoked face shield and breather.
  cyl(g,0,1.448,0,.167,.181,.074,iron,32);
  loft(g,0,0,-.025,[[1.458,.193,.249],[1.501,.268,.315],[1.61,.346,.373],[1.727,.327,.352],[1.797,.19,.205]],graphite,.69);
  loft(g,0,0,-.053,[[1.578,.238,.327],[1.619,.344,.362],[1.675,.352,.385],[1.699,.313,.331]],0x09111c,.55);
  loft(g,0,0,-.061,[[1.667,.349,.387],[1.711,.369,.372],[1.777,.292,.307,.026],[1.815,.191,.209,.04],[1.824,.113,.145,.052]],paint,.65);
  cast(g,0,1.783,-.078,.073,.071,.24,iron).rotation.x=-.34;
  for(const s of [-1,1]){
    strut(g,[0,1.624,-.251],[s*.116,1.648,-.232],.024,.018,lamp,true);
    strut(g,[s*.116,1.648,-.232],[s*.15,1.661,-.202],.016,.013,lamp,true);
    cast(g,s*.103,1.546,-.163,.073,.132,.128,paint).rotation.z=-s*.39;
    for(const [r,x,c] of [[.089,.157,soot],[.072,.179,metal],[.055,.196,enamel],[.025,.208,soot]])hub(g,s*x,1.626,-.037,r,c);
    cable(g,[[s*.159,1.619,-.072],[s*.134,1.567,-.168],[s*.068,1.512,-.207]],.014,iron);
  }
  cast(g,0,1.546,-.207,.121,.092,.107,iron);
  for(let i=0;i<4;i++)cast(g,0,1.517+i*.018,-.263,.084,.009,.01,soot);
  assemble(torso);
  for(const s of [-1,1]){
    const leg=new T.Group(),knee=new T.Group();
    leg.position.set(s*.139,.82,0);
    leg.rotation.z=s*.22;leg.rotation.y=-s*.16;
    loft(leg,0,0,0,[[-.395,.146,.17],[-.283,.191,.247],[-.151,.227,.261],[0,.184,.176]],rubber,.73);
    loft(leg,s*.014,-.316,-.018,[[0,.147,.213],[.055,.197,.249],[.172,.215,.258],[.244,.192,.226]],enamel,.5);
    cast(leg,.071*s,-.19,-.084,.107,.179,.135,paint);
    cast(leg,0,-.204,-.139,.066,.154,.037,iron).rotation.z=-.18*s;
    for(let j=0;j<2;j++)cyl(leg,0,-.261+j*.102,0,.134,.134,.021,graphite,24);
    assemble(leg);
    knee.position.y=-.375;leg.add(knee);
    capsule(knee,0,0,0,.098,.096,.11,soot);
    cast(knee,0,-.03,-.116,.179,.182,.108,metal,.26).rotation.x=.29;
    cast(knee,0,-.03,-.161,.126,.112,.054,enamel,.24).rotation.x=.29;
    loft(knee,0,0,.014,[[-.386,.146,.179],[-.31,.177,.21],[-.145,.207,.262],[-.047,.152,.195]],paint,.59);
    cast(knee,s*.023,-.213,-.112,.132,.176,.068,iron).rotation.x=.18;
    for(let j=0;j<3;j++)cast(knee,0,-.302-.031*j,-.026,.186,.023,.218,rubber);
    cast(knee,0,-.395,-.061,.201,.124,.355,graphite,.24);
    cast(knee,0,-.392,-.163,.204,.086,.144,iron);
    cast(knee,0,-.447,-.061,.209,.035,.37,soot);
    for(const j of [-1,1]){
      hub(knee,j*.087,-.01,-.012,.066,iron);
      hub(knee,j*.096,-.01,-.012,.041,enamel);
      cast(knee,j*.084,-.207,-.057,.045,.163,.087,enamel).rotation.z=-j*.13;
    }
    assemble(knee);
    legs.push(leg);knees.push(knee);
  }
  return {torso,legs};
}
export function createSoldier(team) {
  if(!suits.has(team)) suits.set(team,exosuit(team));
  const template=suits.get(team);
  const group=new T.Group(),torso=template.torso.clone(),legs=template.legs.map(l=>l.clone());
  const knees=legs.map(l=>l.children.find(c=>c.isGroup));
  torso.position.y=.85;
  group.add(torso,...legs);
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
