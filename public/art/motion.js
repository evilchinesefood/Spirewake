// A shared pose solver for the PBR and software paths. Character space faces
// -Z. The hips and weapon drive the chains, feet are pinned in world space.
import {Group,Bone,Vector3 as V,Quaternion,Euler} from 'three';
import {arenaFor} from '../../shared/arena.js';
import {RESPAWN_SECONDS} from '../../shared/rules.js';
import {frames,styleFor} from './suits.js';

const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
function curve(t){t=clamp(t);return t*t*(3-2*t);}
const damp=(k,dt)=>1-Math.exp(-k*dt);
const wrap=x=>Math.atan2(Math.sin(x),Math.cos(x));
const tau=2*Math.PI;
const ease=(x,a,b)=>curve((x-a)/(b-a));
// The hands take the initial impulse, the shoulder follows and the arms
// settle below the original aim. Times are independent of render cadence.
const shotProfiles={
  beam:   {travel:.102,decay:16,lift:1.3, twist:.36},
  orb:    {travel:.145,decay:12,lift:1.56,twist:-.56},
  sniper: {travel:.161,decay:10,lift:.48, twist:.18},
  rocket: {travel:.197,decay:9, lift:1.39,twist:-.42},
  salvo:  {travel:.226,decay:8, lift:1.56,twist:-.62},
};
const down=new V(0,-1,0),axis=new V(),plane=new V(),goal=new V(),bend=new V(),tip=new V();
const q=new Quaternion(),euler=new Euler();
const offset=new V();
// Mount the right palm at the grip and the left under the fore-end.
// Nominal offsets are in the carried model's local coordinates.
const frontGrip=[null,new V(-.047,-.085,-.235),new V(-.056,-.094,-.194),new V(-.072,-.117,-.176)];
const rearGrip=new V(.012,-.108,.039);
const shoulderToGrip=new V(),support=new V();
const sight=new V(),forward=new V(),turnToSight=new Quaternion();
// Separate the arm's aim from the chest lean. Keep the roll about the
// model's own axis, even while the body is banking or landing.
function pointAt(gun,direction,amount){
  forward.set(0,0,-1).applyQuaternion(gun.quaternion);
  turnToSight.setFromUnitVectors(forward,direction).multiply(gun.quaternion);
  gun.quaternion.slerp(turnToSight,amount);
}
function lineUpShot(r,amount){
  const gun=r.joints.gun,shot=r.discharge;
  const yaw=r.launchYaw-r.yaw,cp=Math.cos(r.launchPitch);
  sight.set(-Math.sin(yaw)*cp,Math.sin(r.launchPitch),-Math.cos(yaw)*cp);
  // A visible ray ends at the server's contact point. Express it in the
  // interpolated character's frame, allowing for the offset of the hands.
  if((shot.kind==='beam'||shot.kind==='sniper')&&Number.isFinite(shot.ex)){
    const pos=r.group.position,x=shot.ex-pos.x,z=shot.ez-pos.z;
    const s=Math.sin(r.yaw),c=Math.cos(r.yaw);
    goal.set(c*x-s*z,shot.ey-pos.y,s*x+c*z).sub(gun.position);
    // For a surface inside the model, keep the original facing direction.
    if(goal.dot(sight)>.86)sight.copy(goal).normalize();
  }
  pointAt(gun,sight,amount);
}
function fitSupport(r,release){
  const {chest,gun}=r.joints;
  support.set(-.313*r.frame.width,.342,0).applyQuaternion(chest.quaternion).add(chest.position);
  shoulderToGrip.copy(frontGrip[r.weapon]).applyQuaternion(gun.quaternion).add(gun.position).sub(support);
  const length=shoulderToGrip.length();
  // Pull the entire assembly inboard before solving the arm. Clamping
  // just the elbow chain left a gap whenever a pilot raised the muzzle.
  if(length>.637)gun.position.addScaledVector(shoulderToGrip,(.637/length-1)*(1-release));
}
const nodes=['belt','chest','head','gun','mantle','arm0','arm1','fore0','fore1',
  'hand0','hand1','thigh0','thigh1','shin0','shin1','foot0','foot1'];
export function newRig(id,team,style=styleFor(id)){
  const group=new Group(),joints={};
  for(const name of nodes){
    const n=joints[name]=new Bone();
    n.name=name;group.add(n);
  }
  return {group,joints,style,team,frame:frames[style],slot:id,weapon:2,pose:{},
    contacts:[{},{}],speed:new V(),clock:0,phase:0,initialized:false};
}
function place(node,origin,parent,x,y,z){
  node.position.set(x,y,z).applyQuaternion(parent).add(origin);
  node.quaternion.copy(parent);
}
function rotate(node,x,y,z){
  node.quaternion.multiply(q.setFromEuler(euler.set(x,y,z,'YXZ')));
}
// Two rigid segments with a pole vector. Limit reach to limb length. The bend plane stays stable on a straight limb.
function chain(a,b,end,pole,l1,l2){
  axis.subVectors(end,a.position);
  const d=clamp(axis.length(),Math.abs(l1-l2)+.002,l1+l2-.001);
  axis.normalize();
  end.copy(a.position).addScaledVector(axis,d);
  const along=(d*d+l1*l1-l2*l2)/(2*d);
  plane.copy(pole).addScaledVector(axis,-pole.dot(axis)).normalize();
  b.position.copy(a.position).addScaledVector(axis,along)
    .addScaledVector(plane,Math.sqrt(Math.max(0,l1*l1-along*along)));
  a.quaternion.setFromUnitVectors(down,axis.subVectors(b.position,a.position).normalize());
  b.quaternion.setFromUnitVectors(down,axis.subVectors(end,b.position).normalize());
}
function reset(r,p,state){
  r.initialized=true;r.round=state.round;r.group.position.set(p.x,p.y,p.z);
  r.speed.set(p.vx,p.vy,p.vz);r.yaw=p.yaw;r.pitch=p.pitch;r.phase=0;r.age=0;
  r.alive=p.alive;r.wasGround=p.grounded;r.weapon=p.weapon;
  r.lastHit=r.lastShot=-1;r.pending=null;r.double=false;r.lead=1;r.jump=p.jumpAt;r.wall=p.wallReady;
  r.deathV=0;r.impact=r.force=0;r.hookAim=null;
  r.shot=r.discharge=null;r.turn=0;
  r.air=r.stride=r.dash=r.pull=r.jet=0;
  r.shotTime=r.hitTime=r.bounceTime=r.jumpTime=r.landTime=10;
  r.death=p.alive?0:Math.max(0,RESPAWN_SECONDS-p.respawn);
  r.swapTime=1;r.polarity=r.slot%2?1:-1;
  r.contacts=[{},{}];r.sample=state.time;
}
function events(r,p,state,dt){
  for(const k of ['shotTime','hitTime','bounceTime','jumpTime','landTime','swapTime'])r[k]+=dt;
  if(p.wallReady>r.wall&&p.wallReady>state.time){
    r.bounceTime=0;r.polarity=p.vx<0?-1:1;
  }
  if(p.jumpAt>r.jump&&state.time-p.jumpAt<.2){r.jumpTime=0;r.double=!p.airJump;}
  if(p.grounded&&!r.wasGround&&p.alive){r.landTime=0;r.impact=clamp(-r.speed.y/13,.35,1);}
  if(!p.alive&&r.alive){r.death=0;r.deathV=p.vy;}
  if(!p.alive)r.death+=dt;
  r.alive=p.alive;r.wasGround=p.grounded;r.wall=p.wallReady;r.jump=p.jumpAt;
  if(p.weapon===r.weapon)r.pending=null;
  if(p.weapon!==r.weapon&&p.weapon!==r.pending){r.swapTime=0;r.pending=p.weapon;}
  if(r.swapTime>=.075&&r.pending){r.weapon=r.pending;r.pending=null;}
  for(const e of state.effects){
    if(e.owner===p.id&&e.id>r.lastShot&&Object.hasOwn(shotProfiles,e.kind)){
      r.lastShot=e.id;r.shotTime=0;r.shotKind=e.kind;r.shot=shotProfiles[e.kind];
      r.discharge=e;r.launchYaw=p.yaw;r.launchPitch=p.pitch;
      r.weapon=p.weapon;r.pending=null;r.swapTime=1;
    }
    if(e.kind==='impact'&&e.victim===p.id&&e.id>r.lastHit){
      r.lastHit=e.id;r.hitTime=0;r.force=clamp(e.amount/52,.56,1.35);
      const from=state.players[e.owner];
      r.side=from&&Math.cos(r.yaw)*(p.x-from.x)-Math.sin(r.yaw)*(p.z-from.z)<0?-1:1;
    }
  }
}
function follow(r,p,state,dt){
  const pos=r.group.position;
  if(!r.initialized||r.round!==state.round||(!r.alive&&p.alive)||
    (p.alive&&Math.hypot(p.x-pos.x,p.y-pos.y,p.z-pos.z)>5.6))reset(r,p,state);
  events(r,p,state,dt);
  r.clock+=dt;
  r.age=r.sample===state.time?Math.min(.048,r.age+dt):0;
  r.sample=state.time;
  if(p.alive){
    const age=r.age;
    goal.set(p.x+p.vx*age,p.y+(p.grounded?0:p.vy*age),p.z+p.vz*age);
    const x=pos.x,z=pos.z;
    pos.lerp(goal,damp(37,dt));
    r.speed.lerp(goal.set(p.vx,p.vy,p.vz),damp(16,dt));
    r.phase=(r.phase+Math.hypot(pos.x-x,pos.z-z)/mix(2.18,4.54,clamp(r.speed.length()/14)))%1;
    const turn=wrap(p.yaw-r.yaw);
    r.turn=mix(r.turn,clamp(turn,-.85,.85),damp(10,dt));
    r.yaw+=turn*damp(23,dt);
    r.pitch=mix(r.pitch,clamp(p.pitch,-1,1),damp(20,dt));
  }else{
    r.deathV=(r.deathV??0)-dt*24;
    const ground=r.floorY(pos.x,pos.z,pos.y,.42);
    pos.y=Math.max(ground,pos.y+dt*r.deathV);
    r.speed.multiplyScalar(Math.exp(-dt*9));
  }
  r.group.rotation.y=r.yaw;
  r.group.visible=p.alive||r.death<2.98;
  r.lead=mix(r.lead,r.double?-1:1,damp(14,dt));
  r.air=mix(r.air,Number(!p.grounded&&p.alive),damp(p.grounded?21:15,dt));
  r.dash=mix(r.dash,Number(p.dodgeUntil>state.time&&p.alive),damp(20,dt));
  r.pull=mix(r.pull,Number(!!p.hook&&p.alive),damp(14,dt));
  r.jet=mix(r.jet,Number(!!p.jet&&p.alive),damp(12,dt));
  r.stride=mix(r.stride,clamp(Math.hypot(r.speed.x,r.speed.z)/9)*Number(p.alive),damp(16,dt));
}
function leg(r,i,s,travelX,travelZ,land,bounce,flip,fall,settle) {
  const {joints:j,frame,phase,air,dash,pull,jet,stride,yaw}=r;
  const thigh=j['thigh'+i],shin=j['shin'+i],foot=j['foot'+i],base=r.group.position;
  const width=frame.width,lateral=.139*width*s;
  place(thigh,j.belt.position,j.belt.quaternion,lateral,0,0);
  const f=(phase+i*.5)%1,run=stride*(1-air),cycle=(f-.21)/.79;
  const swing=clamp(cycle),lift=Math.sin(swing*Math.PI);
  const span=.105*mix(2.18,4.54,clamp(Math.hypot(r.speed.x,r.speed.z)/14))*clamp(stride*1.8);
  const ready=(1-stride)*(1-air);
  const dx=lateral+s*(.054+ready*(r.style===0?.081:r.style===1?.024:.058));
  const dz=-s*(.055+ready*(r.style===2?.157:.112));
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  const pin=r.contacts[i];
  const plant=(f<.21||stride<.09)&&air<.25&&dash<.35&&fall<.05;
  const step=f<.21?1-2*f/.21:2*curve(swing)-1;
  let x=dx+travelX*span*step,z=dz+travelZ*span*step;
  if(plant){
    // A planted boot stays put when the torso rotates or a server tick lands.
    if(!pin.planted||Math.hypot(pin.x-base.x,pin.z-base.z)>.86||Math.abs(wrap(yaw-pin.yaw))>.68){
      // A stop or sharp pivot gets a short corrective step, never a one-frame snap.
      if(pin.planted&&pin.lastX!==undefined){
        pin.reachX=pin.lastX-x;pin.reachZ=pin.lastZ-z;pin.reach=1;
      }
      pin.x=base.x+x*cos+z*sin;pin.z=base.z-x*sin+z*cos;pin.yaw=yaw;
    }
    x=(pin.x-base.x)*cos-(pin.z-base.z)*sin;
    z=(pin.z-base.z)*cos+(pin.x-base.x)*sin;
  }
  if(pin.planted&&!plant){
    pin.reachX=pin.lastX-x;pin.reachZ=pin.lastZ-z;pin.reach=1;
  }
  if(pin.reach>0){
    x+=pin.reachX*curve(pin.reach);z+=pin.reachZ*curve(pin.reach);
    pin.reach=Math.max(0,pin.reach-r.dt*10);
  }
  pin.lastX=x;pin.lastZ=z;
  pin.planted=plant;
  const floor=r.floorY(base.x+x*cos+z*sin,base.z-x*sin+z*cos,base.y+.18);
  const yGround=Number.isFinite(floor)?clamp(floor-base.y,-.18,.18):0;
  let y=.098+yGround*(1-air)+run*lift*(.28+.155*(1-swing));
  z+=run*lift*(1-swing)*.25;
  const knee=s*r.lead,rise=clamp(r.speed.y/11,-1,1);
  const airborne=.176+.113*rise+.117*knee+.088*jet;
  x=mix(x,lateral*1.37+.116*travelX*rise,air)+.19*s*bounce;
  y=mix(y,.105+airborne+.18*flip,air)+.094*dash;
  z=mix(z,.135-.275*knee-.14*rise+.31*pull+.093*jet,air);
  x+=dash*(s*.095-travelX*.225);
  z+=dash*(s*.314-travelZ*.21)+bounce*s*.239;
  x=mix(x,s*.32,fall);z=mix(z,-.18+s*.12,fall);
  z=mix(z,-.72+s*.093,settle);y=mix(y,.105-.95*ease(r.death,2.12,2.96),fall);
  const tuck=clamp(.4*run*lift+.58*air+.31*dash+.75*settle);
  foot.position.set(x,y,z);
  bend.set(s*(.27+.135*air)+travelX*.31,0,-1);
  chain(thigh,shin,foot.position,bend,frame.thigh,frame.calf);
  foot.rotation.set(-tuck,mix(-s*.21,wrap((pin.yaw??yaw)-yaw)-s*.21,plant?1:0),-s*settle*.59);
  if(air<.08&&fall===0)foot.position.y=Math.max(.096+yGround,foot.position.y);
}
function arm(r,i,s,hook,fall,settle){
  const {joints:j,frame}=r;
  const upper=j['arm'+i],lower=j['fore'+i],hand=j['hand'+i];
  const gun=j.gun,grip=i?rearGrip:frontGrip[r.weapon];
  place(upper,j.chest.position,j.chest.quaternion,s*.313*frame.width,.342,0);
  // Grip targets are in the carried model's coordinate system.
  place(hand,gun.position,gun.quaternion,grip.x,grip.y,grip.z);
  if(!i&&r.pull>.001){
    if(hook){
      const pos=r.group.position;
      const x=hook.x-pos.x,z=hook.z-pos.z;
      r.hookAim??=new V();
      r.hookAim.set(x*Math.cos(r.yaw)-z*Math.sin(r.yaw),hook.y-pos.y-1.3,z*Math.cos(r.yaw)+x*Math.sin(r.yaw)).normalize();
    }
    if(r.hookAim)hand.position.lerp(tip.copy(upper.position).addScaledVector(r.hookAim,.665),r.pull);
  }
  if(fall>0){
    goal.set(s*.39,.185,.14).lerp(offset.set(.57*s,.141-.95*ease(r.death,2.12,2.96),.72+s*.18),settle);
    hand.position.lerp(goal,fall);
  }
  const spread=r.style===0?.77:r.style===1?.4:.62;
  bend.set(s*(spread+.45*r.dash+(i?.23:0)),-1,.23+.22*r.stride);
  if(fall>0)bend.lerp(offset.set(s,0,-.5),fall);
  chain(upper,lower,hand.position,bend,.322,.344);
  if(!i)hand.quaternion.slerp(lower.quaternion,r.pull);
  rotate(hand,0,.08*s,.24*s);
}

export function pose(r,p,state,delta){
  const dt=clamp(delta,.0001,.08);
  r.dt=dt;r.floorY=arenaFor(state.map).floorY;
  follow(r,p,state,dt);
  const {yaw,air,jet,pull,stride,dash,phase,death,clock,slot,style}=r;
  const j=r.joints,hip=j.belt,chest=j.chest,gun=j.gun;
  const sin=Math.sin(yaw),cos=Math.cos(yaw);
  const v=Math.max(1,Math.hypot(r.speed.x,r.speed.z));
  const tx=(r.speed.x*cos-r.speed.z*sin)/v,tz=(r.speed.x*sin+r.speed.z*cos)/v;
  const breath=Math.sin(clock*(style===0?2:2.76)+slot*1.39);
  const footfall=Math.sin(phase*tau),run=stride*(1-air);
  const land=(r.impact||0)*Math.sin(Math.PI*clamp(r.landTime/.27))*(1-r.landTime/.4);
  const bounce=Math.sin(Math.PI*clamp(r.bounceTime/.45));
  const flip=r.double?Math.sin(Math.PI*clamp(r.jumpTime/.55)):0;
  const fall=ease(death,0,.39),settle=ease(death,.28,.86);
  const heavy=r.weapon===3,scope=r.weapon===1;
  let kick=0,shoulder=0,recovery=0,twist=0,lift=0;
  if(r.shot&&r.shotTime<.85){
    const shot=r.shot,t=r.shotTime*shot.decay;
    const weight=shot.travel*(1-fall)/r.frame.width;
    // Only the hands bounce back. Let the mass of the torso absorb the rest.
    kick=(1-Math.exp(-r.shotTime*105))*Math.exp(-t)*weight;
    shoulder=weight*t*Math.exp(1-t);
    recovery=weight*.21*Math.sin(Math.PI*clamp((t-.95)/2.4));
    twist=shot.twist*(kick+.24*shoulder-recovery);
    lift=shot.lift*(kick-recovery);
  }
  const hit=(r.force||0)*Math.sin(Math.PI*clamp(r.hitTime/.31))*Math.exp(-r.hitTime*3);
  const swap=Math.sin(Math.PI*clamp(r.swapTime/.17));
  const sink=ease(death,2.12,2.96);
  // Collapse to the knees, then roll onto the pack before the next spawn.
  const ready=(1-run)*(1-air)*(1-fall);
  const planted=ready*(1-dash);
  const load=planted*(style===0?.027:style===1?.008:.062);
  const trail=planted*(style===0?.135:style===1?.272:.213);
  const walkHeight=r.frame.hip-load-run*(.149+.047*Math.cos(phase*tau*2-.86))-.139*land-.181*dash;
  hip.position.set(.035*run*footfall+planted*(.013+.006*breath),mix(walkHeight,.244,fall)-.075*settle-.95*sink,.041*fall+.14*shoulder);
  hip.rotation.set(.18*settle,.134*run*footfall-.241*tx*run-r.turn*.3-.44*trail,-.055*run*footfall);
  place(chest,hip.position,hip.quaternion,0,.088+.009*breath-.108*shoulder,.005+.097*shoulder);
  const lean=-.072-load*.88+tz*stride*.195-.15*land-.214*flip+.21*pull-contour(r)*dash;
  const roll=-.158*tx*stride-.306*tx*dash-.47*r.polarity*bounce+(r.side||1)*hit*.32;
  const bendBack=mix(lean+r.pitch*.36+hit*.276+shoulder*.5,-.402,fall)+1.784*settle;
  chest.quaternion.setFromEuler(euler.set(bendBack,-trail-.073*footfall*run+.236*flip+.155*hit+.27*shoulder-.076*r.turn,
    mix(roll+.013*breath,.18*r.polarity,settle),'YXZ'));
  place(j.head,chest.position,chest.quaternion,0,r.frame.neck-.087,-.037);
  rotate(j.head,-lean*.62+r.pitch*.49+.022*breath+.11*hit-.15*settle-.31*shoulder,
    trail+.064*Math.sin(clock*1.42+slot)*(1-stride)-.16*flip+.245*r.turn,-roll*.56);
  place(j.mantle,chest.position,chest.quaternion,0,.441,.212);
  rotate(j.mantle,-.046-.42*stride-.09*Math.sin(clock*6)*stride-.21*jet-.17*dash,-r.turn*.39,-.214*tx*stride+r.turn*.3);
  const brace=(scope?.057:heavy?.101:0)*(1-swap)*(1-fall);
  if(scope)rotate(j.head,.054*(1-swap),0,-brace*2);
  place(gun,chest.position,chest.quaternion,.107+.04*tx*stride+(heavy?brace*.44:-brace*.42),
    .235+brace+breath*.01+kick*(scope?.13:.47)-.095*swap-.097*dash-.024*run,
    -.335+kick-recovery+.035*swap+.036*run*footfall);
  rotate(gun,-.028+.625*r.pitch+lift-.54*swap-.42*pull-.57*dash-.37*fall+.097*run*footfall,
    trail+.034+.07*footfall*run+.22*dash+twist*.25,-.09-.23*swap-.103*run*tx-.65*settle+twist);
  // Stabilize the ready pose, retaining some travel during locomotion.
  // Leave holstering, hit reactions and the death animation unrestrained.
  const steady=(1-fall)*(1-swap)*(1-clamp(hit))*(1-.17*Math.max(run,dash,pull,air));
  const elevation=r.pitch+lift+shoulder*.36;
  pointAt(gun,sight.set(0,Math.sin(elevation),-Math.cos(elevation)),steady);
  const release=(1-ease(r.shotTime,.035,.105))*(1-fall)*(1-swap);
  if(release)lineUpShot(r,release);
  fitSupport(r,Math.max(pull,fall));
  if(fall)gun.position.lerp(goal.set(.471,.17-.95*sink,.35),fall);
  for(let i=0;i<2;i++){
    const sign=i*2-1;
    leg(r,i,sign,tx,tz,land,bounce,flip,fall,settle);
    arm(r,i,sign,p.hook,fall,settle);
  }
  r.flash=p.alive&&r.shotTime<.086;
  r.pose={air,jet,pull,run,dash,land,flip,bounce,hit,kick,shoulder,recovery,twist,fall,settle};
  r.group.updateMatrixWorld(true);
  return r;
}
function contour(r){return r.style===0?.31:.455;}
