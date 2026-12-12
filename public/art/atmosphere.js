// Camera-facing light shafts terminate at the floor. Each slice is tested
// separately so a deck can mask the lamp without erasing the entire shaft.
import {platforms,groundY} from '../../shared/arena.js';

const sources=[];
const add=(x,y,z,tint,shaft=false,weld=false)=>sources.push({x,y,z,tint,shaft,weld});
for(const end of [-1,1]){
  const team=end===1?'#ff5730':'#49c6ff';
  for(const s of [-1,1]){
    for(const z of [40,44.5,49])add(s*5.86,7.02,z*end,'#ffad54',true,z===44.5);
    add(s*4.26,5.57,37.41*end,team,true);
    add(s*16.67,9.32,10.97*end,team,true,true);
    add(s*21.75,12.87,13*end,team);
    add(s*11.4,4.42,28.5*end,'#ff9c45',false,true);
  }
  add(0,5.52,37.51*end,team);
}
for(const p of platforms)if(!p.pillar){
  add(p.x,p.y-1.18,p.z,'#4adfff',true,p.x===0);
}
for(const lamp of sources) {
  lamp.drop=Math.min(8,lamp.y-Math.max(0,groundY(lamp.x,lamp.z)));
}

export function ambient(ctx,r,t,scale,halo){
  const {height:h,eye}=r.view;
  const low=scale<.7;
  for(let j=0;j<sources.length;j++){
    const {x,y,z,tint,shaft,weld,drop}=sources[j];
    if(Math.abs(x-eye.x)>31||Math.abs(z-eye.z)>42)continue;
    const p=r.screen(x,y,z);
    const flicker=.94+Math.sin(t*33+j)*.04+Math.sin(t*58+j)*.02;
    if(p&&p.z>.7){
      const rad=Math.min(h*.19,p.k*1.8);
      halo(ctx,p.x,p.y,rad,tint,.69*flicker,.78);
      halo(ctx,p.x,p.y,rad*1.51,tint,.61*flicker,.053);
    }
    if(shaft&&!low&&drop>0){
      for(let i=1;i<=5;i++){
        const q=r.screen(x,y-i*.172*drop,z);
        if(!q||q.k<5||q.z<2)continue;
        const size=q.k*(.45+i*.41);
        halo(ctx,q.x,q.y,size,tint,(.123-.011*i)*flicker,3.6/(1+i*.32));
      }
    }
    if(!weld||Math.abs(z-eye.z)>26||!p)continue;
    const clock=(t+j*2.27)%3.6;
    if(clock>1.57)continue;
    ctx.fillStyle='#ffb054';
    for(let i=0;i<(low?5:17);i++){
      const age=clock-.026*i;
      if(age<0||age>1.13)continue;
      const a=i*2.413;
      const q=r.screen(x+Math.sin(a)*age*1.31,y+age*(.65+Math.sin(a*2)-5.45*age),z+Math.cos(a)*age*1.25);
      if(!q||q.k<4)continue;
      const w=Math.max(.8,q.k*.019);
      ctx.globalAlpha=(1-age*.88)*.89;
      ctx.fillRect(q.x,q.y,w,Math.max(1.1,w*(.95+age*4)));
    }
    ctx.globalAlpha=1;
  }
  // Small particles drift in fixed world cells. They stay in the arena as
  // the camera turns, never stuck to the crosshair.
  const count=low?36:110;
  ctx.fillStyle='#b4ceee';
  for(let i=0;i<count;i++){
    const x=i*37.678%27-13.5+.73*Math.cos(t*.53+i);
    const z=i*88.146%28-14+28*Math.round((eye.z-(i*88.146%28-14))/28);
    const y=.2+(i*31.48+t*.41)%8;
    const p=r.screen(x,y,z);
    if(!p||p.z<1)continue;
    const w=Math.min(1.9,Math.max(.67,p.k*.019));
    ctx.globalAlpha=.14+.18*(.5+.5*Math.sin(1.62*t+2*i));
    ctx.fillRect(p.x,p.y,w,w);
  }
  ctx.globalAlpha=1;
}
