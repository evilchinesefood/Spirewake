// Feed the interval between frames and the time spent drawing the previous
// frame separately. A stable 60 Hz display can have plenty of spare time.
export function frameBudget() {
  let time=0, cost=0, count=0, headroom=0, slow=0, fresh=0, level=3;
  const scales=[.44,.48,.54,.6,.66,.72,.8,.9,1];
  return function sample(seconds,ms,redrawn=true){
    if(seconds<=0 || seconds>.25 || ms<=0) return scales[level];
    time+=seconds;
    // An isolated scheduling pause should not dilute the next half-second.
    cost+=Math.min(ms,24);
    count++;
    if(redrawn)fresh++;
    if(ms>14 || seconds>.021)slow++;
    if(time<.55 && !(time>=.16 && slow>=3)) return scales[level];
    const fps=count/time, draw=cost/count;
    const overloaded=(fps<57.5 && slow>=2) || draw>10.4 || (fps<75 && slow>=count*.23);
    if(overloaded){
      // Fast response to a sustained fight, slow recovery to prevent
      // reallocating buffers each time the pilot stops to aim.
      const floor=fps<58 || draw>12 ? 0 : Math.min(level,1);
      level=Math.max(floor,level-(fps<48 || draw>14 ? 2 : 1));
      headroom=0;
    }else{
      // A cached view or a respawn screen is a poor guide to how much
      // detail we can afford once the camera crosses the arena again.
      // Also allow smooth 75, 90 and 100 Hz displays to regain detail.
      const room=fresh>=count*.65 && draw<6.2 &&
        (fps>=118 || (fps>=59 && slow<=1));
      headroom=room ? headroom+1 : 0;
      if(headroom>=2){
        level=Math.min(scales.length-1,level+1);
        headroom=0;
      }
    }
    count=time=cost=slow=fresh=0;
    return scales[level];
  };
}

// WebGL draws are asynchronous, so base this on presented frame intervals
// without stalling the GPU for timings. Ignore the single worst interval
// in each window (shader compilation, tab resume, etc). On a 60 Hz screen
// a stable cadence is the only indication that we can try a sharper image.
export function highBudget(){
  let time=0,frames=0,worst=0,late=0,active=0,stable=0,pressure=0;
  let trial=false,retry=0;
  const result={scale:1,overBudget:false};
  return function sample(seconds,playing=true){
    if(!(seconds>0))return result;
    const dt=Math.min(seconds,.1);
    frames++;time+=dt;
    if(playing)active++;
    worst=Math.max(worst,dt);
    if(dt>.021)late++;
    if(frames<5||(time<.75&&!(time>=.25&&late>=4)))return result;
    const rate=(frames-1)/(time-worst);
    const slow=rate<58.5;
    if(slow){
      // Confirm pressure at the minimum size before changing renderer.
      if(result.scale===.5)pressure+=time;
      // If a sharper setting immediately misses budget, back off before
      // trying again so we do not keep resizing the render targets.
      if(trial)retry=Math.min(9,retry+3);
      trial=false;
      result.scale=Math.max(.5,result.scale-(rate<43?.1875:.125));
      stable=0;
    }else{
      pressure=0;
      stable=active>=frames*.8&&rate>=59&&late<=1?stable+time:0;
      if(trial&&stable>=1.5){trial=false;retry=0;}
      if(result.scale<1&&stable>=(rate>=70?1.5:3)+retry){
        result.scale+=.0625;
        trial=true;stable=0;
      }
    }
    result.overBudget=pressure>=1;
    frames=time=worst=late=active=0;
    return result;
  };
}

// Avoid a layout read after changing HUD text or the weapon transform.
// Each renderer owns its observer, including during an arena switch.
export function viewport(canvas) {
  let width=0,height=0;
  const observer=new ResizeObserver(([entry])=>{
    width=entry.contentRect.width;
    height=entry.contentRect.height;
  });
  observer.observe(canvas);
  return {
    get width(){return width||canvas.clientWidth||1;},
    get height(){return height||canvas.clientHeight||1;},
    dispose(){observer.disconnect();}
  };
}
