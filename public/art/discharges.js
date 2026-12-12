// A 160 ms firing event spans multiple snapshots and many rendered frames.
// A salvo has one discharge even though it creates three projectiles.
const kinds=new Set(['beam','orb','sniper','rocket','salvo']);

export function discharges(){
  let round,time=-1,last=-1;
  return state=>{
    if(!state||state.round!==round||state.time<time)last=-1;
    round=state?.round;
    time=state?.time??-1;
    const events=[];
    if(state){
      const previous=last;
      for(const event of state.effects){
        if(event.id<=previous||!kinds.has(event.kind))continue;
        events.push(event);
        last=Math.max(last,event.id);
      }
    }
    return events;
  };
}
