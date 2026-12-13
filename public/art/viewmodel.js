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

export function viewmodel(){
  let round,shown=0,swap=0,age=0,shot=null,wasAlive=false;
  const pose={};
  return function animate(state,me,view,event,dt){
    const selected=view.weapon||me?.weapon||2;
    const alive=me?.alive&&state.phase==='playing';
    const fresh=alive&&actions[event?.kind]?.gun===selected;
    if(!alive||!wasAlive||state.round!==round||view.zoom||view.reduceMotion||fresh){
      // A confirmed discharge takes precedence over the cosmetic draw animation.
      if(!alive||!wasAlive||state?.round!==round||shown!==selected)shot=null;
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
    wasAlive=alive;
    if(fresh){
      shot=actions[event.kind];
      age=.014;
    }else age+=dt;
    if(shot&&age>=shot.cycle)shot=null;

    pose.trigger=fresh?event:null;
    pose.gun=shown;
    pose.drop=smooth(swap);
    pose.back=pose.lift=pose.roll=pose.slide=pose.flash=pose.heat=0;
    pose.charge=1;
    if(shot){
      const t=age/shot.cycle;
      const travel=age/shot.peak;
      const tail=1-smooth((t-.73)/.27);
      const motion=view.reduceMotion?0:tail;
      // Axial travel precedes the wrist turning. A slower independent stroke
      // drives the articulated parts and visible recharge on the weapon.
      pose.back=impulse(travel)*shot.back*motion;
      pose.lift=impulse(travel*.78)*shot.lift*motion;
      pose.roll=impulse(travel*.65)*shot.twist*motion;
      pose.slide=smooth(travel*1.5)*(1-smooth((t-.17)/.6))*motion;
      pose.charge=smooth((t-.08)/.9);
      pose.flash=(1-smooth(age/(.068+shot.peak)))*(view.reduceMotion?.52:1);
      pose.heat=tail*Math.exp(-t*3.9);
      pose.color=shot.color;
    }
    return pose;
  };
}
