// One local animation clock for both renderers. Timings are in seconds.
// Keep the first impact visible even if a snapshot arrives between slow frames.
const actions={
  beam:   {gun:2, cycle:.27, peak:.028, back:.53, lift:.49, twist:-.28, color:0x55eaff},
  orb:    {gun:2, cycle:.39, peak:.048, back:.81, lift:.75, twist: .74, color:0xc279ff},
  sniper: {gun:1, cycle:.82, peak:.036, back:1.10,lift:.86, twist:-.40, color:0xe5a6ff},
  rocket: {gun:3, cycle:.70, peak:.054, back:.89, lift:.94, twist:-.68, color:0xff8934},
  salvo:  {gun:3, cycle:1.17,peak:.061, back:1.16,lift:1.13,twist:-.97, color:0xff6428},
};
function smooth(t){
  t=Math.max(0,Math.min(1,t));
  return t*t*(3-2*t);
}
// A fast, critically damped stroke with a small counterstroke on recovery.
function impulse(t){
  return t*Math.exp(1-t)-.12*smooth((t-2)/2)*(1-smooth((t-4)/2));
}

// Track movement independently of the aim camera. Change of direction,
// takeoff and landing move the hands, never the simulation or the reticle.
function carry(){
  const limit=(v,max=1)=>Math.min(max,Math.max(-max,v));
  let yaw=0,pitch=0,sway=0,tilt=0,pace=0,stride=0,side=0,vertical=0;
  let ground=false,vy=0,landing=0,fall=0,boost=0;
  return (pose,body,view,time,dt,reset)=>{
    pose.offsetX=pose.offsetY=pose.bank=0;
    const facing=view.yaw??body?.yaw??0,angle=view.pitch??body?.pitch??0;
    if(reset||view.reduceMotion||view.zoom||!body||dt>.25){
      yaw=facing;pitch=angle;ground=!!body?.grounded;vy=body?.vy??0;
      sway=tilt=pace=stride=side=vertical=landing=fall=boost=0;
      return;
    }
    const dx=body.vx??0,dz=body.vz??0,speed=Math.hypot(dx,dz);
    const d=Math.max(.0001,Math.min(dt,.08));
    const settle=1-Math.exp(-13*d),snap=1-Math.exp(-21*d);
    const turn=facing-yaw;
    sway+=(limit(Math.atan2(Math.sin(turn),Math.cos(turn))/d,5)-sway)*settle;
    tilt+=(limit((angle-pitch)/d,4)-tilt)*settle;
    yaw=facing;pitch=angle;
    side+=(limit((dx*Math.cos(yaw)-dz*Math.sin(yaw))/13)-side)*settle;
    stride+=((body.grounded?Math.min(1,speed/11):0)-stride)*settle;
    // Speed controls step frequency. Coast to rest without resetting phase.
    pace=(pace+Math.min(18,speed*1.24)*d)%(Math.PI*2);
    boost+=(Number(body.dodgeUntil>time)-boost)*snap;
    if(body.grounded&&!ground&&vy< -2){fall=limit(-vy/15);landing=0;}
    ground=body.grounded;vy=body.vy??0;
    landing+=d;
    const compress=fall*impulse(landing/.055);
    vertical+=(limit(vy/14)-vertical)*settle;
    const weight=pose.gun===3?1.19:pose.gun===1?.84:1;
    pose.offsetX=(Math.sin(pace)*.009*stride-.018*side+.0045*sway)*weight;
    pose.offsetY=(.007*stride*(1-Math.cos(2*pace))+.004*tilt+.014*vertical+
      .041*compress+.036*boost)*weight;
    pose.bank=.013*sway+.057*side+.011*stride*Math.sin(pace)+.056*boost;
  };
}

export function viewmodel(){
  let round,shown=0,swap=0,age=0,shot=null,wasAlive=false,clock=-1;
  const pose={},move=carry();
  return function animate(state,me,view,event,dt){
    const selected=view.weapon||me?.weapon||2;
    const alive=me?.alive&&state.phase==='playing';
    const fresh=alive&&actions[event?.kind]?.gun===selected;
    const reset=!alive||!wasAlive||state.round!==round||state.time<clock;
    if(reset||view.zoom||view.reduceMotion||fresh){
      // A confirmed discharge takes precedence over the cosmetic draw animation.
      if(reset||shown!==selected)shot=null;
      shown=selected;
      swap=0;
    }else if(shown!==selected){
      // Stow the old model first. Exchange it while both would be below the HUD.
      swap+=dt/.072;
      if(swap>=1){
        shot=null;
        shown=selected;
        swap=1-(swap-1)*.072/.158;
      }
    }else swap-=dt/.158;
    swap=Math.max(0,swap);
    round=state?.round;
    clock=state?.time??-1;
    wasAlive=alive;
    if(fresh){
      shot=event.kind;
      // The first visible flash uses the exact pose that preceded the shot.
      age=0;
    }else age+=dt;
    if(shot&&age>=actions[shot].cycle)shot=null;

    pose.trigger=fresh?event:null;
    pose.gun=shown;
    pose.drop=smooth(swap);
    move(pose,view.body||me,view,clock,dt,reset);
    return firingPose(pose,shot,age,view.reduceMotion);
  };
}

// Apply the same stroke to a nearby pilot's equipment and the local kit.
// A late switch or respawn must leave the new model fully seated.
export function firingPose(pose,kind,age,reduced=false){
  pose.back=pose.lift=pose.roll=pose.slide=pose.rotation=pose.flash=pose.heat=0;
  pose.charge=1;
  const shot=actions[kind];
  if(!shot||shot.gun!==pose.gun||age>=shot.cycle)return pose;
  const t=age/shot.cycle;
  const travel=age/shot.peak;
  const tail=1-smooth((t-.73)/.27);
  const motion=reduced?0:tail;
  // Axial travel precedes the wrist turning. A slower independent stroke
  // drives the articulated parts and visible recharge on the weapon.
  pose.back=impulse(travel)*shot.back*motion;
  const follow=Math.max(0,age-.035)/shot.peak;
  pose.lift=impulse(follow*.78)*shot.lift*motion;
  pose.roll=impulse(follow*.65)*shot.twist*motion;
  pose.slide=smooth(travel*1.5)*(1-smooth((t-.17)/.6))*motion;
  if(shot.gun===3&&!reduced){
    // Each eighth-turn ends on matching grooves. Continue in the same
    // direction for a salvo instead of reversing the housing on reset.
    const turns=shot===actions.salvo?3:1;
    const progress=smooth((t-.028)/.82)*turns;
    pose.rotation=progress%1;
  }
  pose.charge=smooth((t-.08)/.9);
  pose.flash=(1-smooth(age/(.068+shot.peak)))*(reduced?.52:1);
  pose.heat=tail*Math.exp(-t*3.9);
  pose.color=shot.color;
  return pose;
}
