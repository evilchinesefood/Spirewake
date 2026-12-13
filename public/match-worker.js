import {Match} from '/game/match.js';

// Dedicated to one browser player. Terminating this worker releases the
// entire room, including its clock and queued inputs.
self.onmessage=({data})=>{
  const params=new URLSearchParams(data);
  const match=new Match(undefined,{map:params.get('map'),mode:params.get('mode'),difficulty:params.get('difficulty')});
  const id=match.join(params.get('name')||'Pilot',Number(params.get('style')));
  const publish=()=>self.postMessage(JSON.stringify({type:'state',state:match.snapshot()}));
  self.postMessage(JSON.stringify({type:'welcome',room:params.get('room'),id}));
  publish();

  self.onmessage=({data})=>{
    const input=JSON.parse(data);
    if(input.type==='input')match.input(id,input);
  };
  // Use the same fixed simulation step, stall cap and snapshot rate as Node.
  let last=performance.now(),credit=0,tick=0;
  setInterval(()=>{
    const now=performance.now();
    credit+=Math.min((now-last)/1000,.1);
    last=now;
    while(credit>=1/60) {
      match.step(1/60);
      credit-=1/60;
      if(++tick%3===0)publish();
    }
  },1000/60);
};
