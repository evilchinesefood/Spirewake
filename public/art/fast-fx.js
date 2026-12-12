// Fast renderer effects share the arena's reciprocal depth buffer. Never
// connect two projected endpoints with a beam through intervening cover.
const cyan='#42dfff', amber='#ff821f', violet='#bc8bff', gold='#ffcd63';
const team=['#ff5740','#58caff'];
const tau=Math.PI*2;
// Match the handheld versions of the three weapon meshes.
// suits.js ends the muzzle cap .056 m in front of the final collar.
const tipOf=(gun,weapon)=>joint(gun,0,0,weapon===1?-.821:-.695);
const saturate=n=>Math.max(0,Math.min(1,n));

function joint(node,x=0,y=0,z=0){
  const m=node.matrixWorld.elements;
  return {x:m[12]+m[0]*x+m[4]*y+m[8]*z,
    y:m[13]+m[1]*x+m[5]*y+m[9]*z,z:m[14]+m[2]*x+m[6]*y+m[10]*z};
}

// Clip in camera space first, then step along the projected ray. Interpolating
// f/z rather than z keeps the shadow of a railing aligned from any angle.
function ribbon(ctx,r,a,b,color,size,opacity){
  const {f,cx,cy,width,height,depth}=r.view;
  const near=.18;
  if(a.z<near&&b.z<near)return;
  if(a.z<near||b.z<near){
    const p=a.z<near?a:b,q=a.z<near?b:a;
    const t=(near-p.z)/(q.z-p.z);
    p.x+=(q.x-p.x)*t;p.y+=(q.y-p.y)*t;p.z=near;
  }
  const k=f/a.z,end=f/b.z,x=cx+a.x*k,y=cy+a.y*k;
  const dx=cx+b.x*end-x,dy=cy+b.y*end-y;
  let lo=0,hi=1;
  if(dx){
    const u=-x/dx,v=(width-x)/dx;
    lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));
  }else if(x<0||x>=width)return;
  if(dy){
    const u=-y/dy,v=(height-y)/dy;
    lo=Math.max(lo,Math.min(u,v));hi=Math.min(hi,Math.max(u,v));
  }else if(y<0||y>=height)return;
  if(hi<=lo)return;
  const n=Math.ceil(Math.max(Math.abs(dx),Math.abs(dy))*(hi-lo)/2);
  let visible=false,drew=false;
  for(let i=0;i<n;i++){
    const t=lo+(hi-lo)*(i+.5)/n;
    const z=k+(end-k)*t;
    const pass=depth[(x+dx*t|0)+(y+dy*t|0)*width] <= z*(1+.09*z/f);
    if(pass===visible)continue;
    const edge=lo+(hi-lo)*i/n;
    if(pass){
      if(!drew)ctx.beginPath();
      ctx.moveTo(x+dx*edge,y+dy*edge);drew=true;
    }else ctx.lineTo(x+dx*edge,y+dy*edge);
    visible=pass;
  }
  if(!drew)return;
  if(visible)ctx.lineTo(x+dx*hi,y+dy*hi);
  ctx.strokeStyle=color;
  ctx.globalAlpha=opacity*.14;ctx.lineWidth=size*4.2;ctx.stroke();
  ctx.globalAlpha=opacity;ctx.lineWidth=size*1.55;ctx.stroke();
  ctx.strokeStyle='#fff7ed';ctx.lineWidth=size*.55;ctx.stroke();
  ctx.globalAlpha=1;
}

export function fastEffects(){
  const impacts=new Map(),missiles=new Map(),pulses=[];
  const pool=Array.from({length:192},()=>({life:0}));
  // Each palette entry draws a single path at each of three brightness
  // levels. Share the storage across frames, even during a full salvo.
  const streaks=new Map();
  function palette(color){
    let bins=streaks.get(color);
    if(!bins){
      bins=[.25,.57,.93].map(alpha=>({alpha,xy:new Float32Array(pool.length*4),used:0}));
      streaks.set(color,bins);
    }
    return bins;
  }
  let previous=[],round,clock,local,slot=0,seed=71;
  function random(){
    seed=(Math.imul(1664525,seed)+1013904223)>>>0;
    return seed/4294967296;
  }
  function reset(){
    impacts.clear();missiles.clear();pulses.length=0;previous=[];
    for(const spark of pool)spark.life=0;
    slot=0;seed=71;
  }

  return function draw(ctx,r,state,id,view,pilots,dt,elapsed,scale,halo,shots,tip){
    if(!state)return;
    if(round!==state.round||local!==id||state.time<clock)reset();
    round=state.round;clock=state.time;local=id;
    const {eye,cx,cy,f,height:h}=r.view;
    const low=scale<.7,cap=scale<=.5&&state.map==='reactor'?56:low?80:pool.length;
    if(slot>=cap)slot=0;
    const unit=Math.max(.7,h/440),thin=unit*.88;
    const project=p=>r.screen(p.x,p.y,p.z);
    // Burst centers can be inside decorative trim just in front of the
    // actual collision surface. Test the front of the hot volume instead.
    function burstCenter(p){
      const front=project(p);
      if(front)return front;
      const x=eye.x-p.x,y=eye.y-p.y,z=eye.z-p.z;
      const t=.17/Math.max(1,Math.hypot(x,y,z));
      return r.screen(p.x+x*t,p.y+y*t,p.z+z*t);
    }
    const camera=p=>r.transform(p.x,p.y,p.z);
    const lens=(x,y)=>({x:h*x/f,y:h*y/f,z:1});
    const size=(p,radius,limit=.14)=>Math.min(h*limit,p.k*radius);
    function scatter(at,tone,n,speed,lift=0,gravity=14){
      // Discard effects behind the viewer before touching the pool. A small
      // margin preserves sparks arriving at the edge from just offscreen.
      const c=camera(at);
      if(c.z<-.5||Math.abs(c.x)>cx*c.z/f+3||Math.abs(c.y)>cy*c.z/f+3)return;
      if(c.z>.9){
        const x=cx+c.x*f/c.z,y=cy+c.y*f/c.z;
        if(x>=0&&x<r.view.width&&y>=0&&y<h&&r.view.depth[(x|0)+(y|0)*r.view.width]>f/(c.z-.8))return;
      }
      const count=low?Math.ceil(n*.45):n;
      for(let i=0;i<count;i++){
        const s=pool[slot];slot=(slot+1)%cap;
        const angle=random()*tau,k=(.16+.84*random())*speed;
        s.x=at.x;s.y=at.y;s.z=at.z;
        s.vx=Math.sin(angle)*k;s.vz=Math.cos(angle)*k;
        s.vy=(random()-.17)*speed+lift;
        s.discharge=false;s.gravity=gravity;s.life=.21+random()*.32;
        s.bins=palette(i%5?tone:'#ffe6ba');
      }
    }
    function pulse(at,tone,radius,duration,rise=0,vertical=false){
      if(pulses.length>=32)pulses.shift();
      pulses.push({x:at.x,y:at.y,z:at.z,tone,radius,duration,rise,vertical,start:elapsed});
    }

    // Remote bursts spawn at the actual barrel, then travel independently
    // of the rig. They share the projectile pool and its per-pixel depth test.
    for(const shot of shots){
      if(shot.owner===id)continue;
      const rig=pilots.rigs.get(shot.owner);
      if(!rig?.group.visible)continue;
      const m=rig.joints.gun.matrixWorld.elements;
      const a=tipOf(rig.joints.gun,rig.weapon),k=project(a);
      if(!k||k.z<.7||k.k<2)continue;
      const rocket=shot.kind==='rocket'||shot.kind==='salvo';
      const sniper=shot.kind==='sniper';
      const tone=rocket?amber:shot.kind==='orb'||sniper?violet:cyan;
      const spread=sniper?2.3:rocket?7:4.8;
      const count=(rocket?26:18)*(low||k.k<6?.5:1);
      for(let i=0;i<count;i++){
        const p=pool[slot];slot=(slot+1)%cap;
        const phi=i*2.4+random()*.5,speed=(.24+.76*random())*spread;
        const u=Math.cos(phi)*speed,v=Math.sin(phi)*speed;
        const d=i%3===0?.5+random()*1.8:2+random()*(sniper?15:8);
        p.x=a.x;p.y=a.y;p.z=a.z;
        p.vx=m[0]*u+m[4]*v-m[8]*d;
        p.vy=m[1]*u+m[5]*v-m[9]*d;
        p.vz=m[2]*u+m[6]*v-m[10]*d;
        p.discharge=true;p.gravity=rocket?12:3;
        p.life=.115+random()*(rocket?.2:.115);
        p.bins=palette(i%3?tone:rocket||sniper?gold:'#e6fbff');
      }
    }

    // Drive movement cues from the authoritative edges. A 20 Hz snapshot may
    // be presented many times, especially when the display is uncapped.
    for(const p of state.players){
      const own=p.id===id,rig=pilots.rigs.get(p.id),last=previous[p.id];
      const body=own?(view.body||p):p;
      const at=own?body:rig.group.position;
      if((last&&!last.alive&&p.alive)||(!last&&state.countdown&&p.alive)){
        const base={x:at.x,y:at.y+.06,z:at.z};
        const tone=state.mode==='dm'?(own?gold:team[0]):team[p.team];
        pulse(base,tone,.84,.55,1.95);
        pulse(base,tone,1.2,.42);
        scatter(base,tone,42,3.3,4.2,5);
      }
      if(last?.alive&&!p.alive){
        const center={x:p.x,y:p.y+.92,z:p.z};
        pulse(center,'#ff6226',1.08,.27,0,true);
        scatter(center,'#ff6334',48,8.5,1,19);
      }
      previous[p.id]=p;
      if(!p.alive)continue;
      if(p.wallReady>state.time&&p.wallReady!==last?.wallReady){
        const point={x:p.x-p.vx*.038,y:p.y+.43,z:p.z-p.vz*.038};
        pulse(point,gold,1.13,.41,0,true);
        scatter(point,gold,32,7.5);
      }
      if(p.jumpAt>0&&p.jumpAt!==last?.jumpAt&&state.time-p.jumpAt<.18){
        const twice=!p.airJump;
        pulse(at,twice?cyan:'#95bffa',twice?1.46:.75,.3);
        if(twice)pulse(at,'#bbf4ff',.87,.23,.34);
        scatter(at,cyan,twice?24:10,twice?5:2.8,twice?-3:1);
      }
      const boost=body.dodgeUntil>state.time;
      if(boost&&p.nextDodge!==last?.nextDodge)scatter(at,cyan,17,4.8);
      if(!own){
        if(rig.flash){
          const k=project(tipOf(rig.joints.gun,rig.weapon));
          if(k&&k.z>.45){
            const tone=rig.weapon===1||rig.shotKind==='orb'?violet:rig.weapon===2?cyan:amber;
            const power=1-rig.shotTime/.086;
            halo(ctx,k.x,k.y,size(k,.62),tone,power);
            if(!low)halo(ctx,k.x,k.y,size(k,.88),tone,power*.64,.09);
          }
        }
        if(rig.jet>.05||boost){
          for(const side of [-1,1]){
            const jet=joint(rig.joints.chest,side*(rig.style===1?.116:.152),.078,rig.style===0?.30:.23);
            if(boost){
              const tail={x:jet.x-p.vx*.078,y:jet.y-.095,z:jet.z-p.vz*.078};
              ribbon(ctx,r,camera(jet),camera(tail),cyan,unit,.63);
            }
            if(rig.jet>.05){
              const k=project(jet);
              if(k&&k.z>.55){
                const flame=size(k,.17,.065);
                halo(ctx,k.x,k.y+flame*.96,flame,cyan,rig.jet,3.3+.62*Math.sin(53*elapsed+side));
              }
            }
            if(random()<dt*28)scatter(jet,cyan,2,1.3,-5);
          }
        }
      }
      if(body.hook){
        const start=own?lens(-.25,.26):camera(joint(rig.joints.hand0));
        const end=camera(body.hook);
        ribbon(ctx,r,start,end,gold,own?unit*1.42:thin,.92);
        const knot=project(body.hook);
        if(knot)halo(ctx,knot.x,knot.y,size(knot,.62),gold,.83);
        if(!last?.hook)scatter(body.hook,gold,20,5.5);
      }
    }

    // The network omits directions. Recover the flight vector from successive
    // samples and retain a short luminous wake independent of the frame rate.
    for(const q of state.projectiles){
      let trail=missiles.get(q.id);
      if(!trail){
        const rig=pilots.rigs.get(q.owner);
        const launch=q.owner!==id&&rig?tipOf(rig.joints.gun,rig.weapon):null;
        trail={x:q.x,y:q.y,z:q.z,vx:0,vy:0,vz:0,time:state.time,start:state.time,launch};
        missiles.set(q.id,trail);
      }
      const interval=state.time-trail.time;
      const orb=q.kind==='orb',tone=orb?cyan:amber;
      if(interval>0){
        trail.vx=(q.x-trail.x)/interval;trail.vy=(q.y-trail.y)/interval;trail.vz=(q.z-trail.z)/interval;
        if(interval<.2)scatter(trail,tone,orb?3:5,1.2,.25,1.5);
        trail.x=q.x;trail.y=q.y;trail.z=q.z;trail.time=state.time;
      }
      const k=project(q);
      if(k&&k.z>.72){
        const radius=size(k,orb?.86:.66,.095);
        halo(ctx,k.x,k.y,radius,tone,.94);
        if(orb){
          ctx.beginPath();ctx.arc(k.x,k.y,Math.max(1.4,radius*.25),0,tau);
          ctx.strokeStyle=tone;ctx.lineWidth=unit;ctx.stroke();
        }
      }
      // Don't extrapolate a newborn trail behind the camera. Start at the
      // barrel, then blend toward the measured flight path as it separates.
      const age=state.time-trail.start,head=camera(q);
      const source=age>=.118?null:trail.launch?camera(trail.launch):tip?lens(tip.x,tip.y):null;
      if(head.z>.42&&(source||age>0)){
        const span=Math.min(age,.118);
        const tail=r.transform(q.x-trail.vx*span,q.y-trail.vy*span,q.z-trail.vz*span);
        if(source&&age<.118){
          const t=age/.118;
          tail.x=source.x+(tail.x-source.x)*t;
          tail.y=source.y+(tail.y-source.y)*t;
          tail.z=source.z+(tail.z-source.z)*t;
        }
        ribbon(ctx,r,head,tail,tone,Math.max(thin,Math.min(unit*2.4,(k?.k||0)*.058)),.62);
      }
    }
    for(const [key,value] of missiles)if(value.time!==state.time)missiles.delete(key);

    for(const e of state.effects){
      const ray=e.kind==='beam'||e.kind==='sniper';
      const explosion=e.kind==='blast'||e.kind==='combo';
      if(!ray&&!explosion&&e.kind!=='impact'&&e.kind!=='pickup')continue;
      if(impacts.has(e.id))continue;
      const at=ray?{x:e.ex,y:e.ey,z:e.ez}:e;
      const tone=e.kind==='combo'||e.kind==='sniper'?violet:e.orb||e.kind==='beam'?cyan:
        e.kind==='impact'?'#ff5834':e.item==='health'?'#5dffc0':amber;
      const own=e.owner===id;
      const gun=pilots.rigs.get(e.owner)?.joints.gun;
      const origin=ray&&!own&&gun?tipOf(gun,e.kind==='beam'?2:1):e;
      impacts.set(e.id,{at,tone,origin,ray,own,explosion,solid:e.solid,kind:e.kind,start:elapsed});
      if(explosion){
        pulse(at,tone,e.kind==='combo'?4:3.15,.38,0,true);
        scatter(at,tone,56,10.7,1.3,19);
      }else if(e.kind==='pickup'){
        scatter(at,tone,14,1.7,2.3);
      }else if(!ray||e.solid)scatter(at,tone,ray?16:10,5.5);
    }
    for(const [key,event] of impacts){
      const {start,at,tone,ray,own,origin,explosion,kind,solid}=event;
      const t=(elapsed-start)/(explosion?.47:ray?.155:.21);
      if(t>=1){impacts.delete(key);continue;}
      const fade=(1-t)*(1-t);
      if(ray){
        const a=own?(tip?lens(tip.x,tip.y):lens(.032,.022)):camera(origin);
        ribbon(ctx,r,a,camera(at),tone,kind==='beam'?unit:thin,1-t);
        if(!solid)continue;
      }
      const k=burstCenter(at);
      if(!k||k.z<.35)continue;
      if(explosion){
        // Open out from a short hot core. The center cools before the
        // peripheral tongues, leaving targets visible through the burst.
        const radius=size(k,.72+Math.sqrt(t)*3.35,.223);
        halo(ctx,k.x,k.y,radius,tone,fade*.88);
        halo(ctx,k.x,k.y,radius*1.46,tone,fade*.61,.11);
        if(!low&&radius>5){
          for(let i=0;i<6;i++){
            const angle=key+i*2.4,dist=radius*(.14+.046*i);
            const x=k.x+Math.cos(angle)*dist,y=k.y+Math.sin(angle)*dist-t*radius*.25;
            halo(ctx,x,y,radius*(.42+.053*i),tone,(1-t)*.34);
          }
        }
      }else{
        const radius=size(k,.72+t*.44,.073);
        halo(ctx,k.x,k.y,radius,tone,fade*.74);
        if(ray&&!low)halo(ctx,k.x,k.y,radius*1.25,tone,fade,.11);
      }
    }

    for(let i=pulses.length-1;i>=0;i--){
      const p=pulses[i],t=(elapsed-p.start)/p.duration;
      if(t>=1){pulses[i]=pulses.at(-1);pulses.pop();continue;}
      const y=p.y+t*p.rise,k=burstCenter({x:p.x,y,z:p.z});
      if(!k||k.z<.74)continue;
      const radius=size(k,p.radius*(.25+.75*Math.sqrt(t)),.233);
      const flat=p.vertical?1:Math.min(1,.09+Math.abs(eye.y-y)/k.z);
      ctx.beginPath();ctx.ellipse(k.x,k.y,radius,radius*flat,0,0,tau);
      ctx.lineWidth=unit*1.25;ctx.strokeStyle=p.tone;ctx.globalAlpha=(1-t)*.63;ctx.stroke();
      if(!low){ctx.lineWidth=unit*4.5;ctx.globalAlpha=(1-t)*.14;ctx.stroke();}
      ctx.globalAlpha=1;
    }
    for(let i=0;i<pool.length;i++){
      const s=pool[i];
      if(s.life<=0)continue;
      s.life-=dt;
      if(s.life<=0||i>=cap){s.life=0;continue;}
      s.vy-=dt*s.gravity;
      s.x+=s.vx*dt;s.y+=s.vy*dt;s.z+=s.vz*dt;
      const {s:sin,c:cos,cp,sp,width,depth}=r.view;
      const x=s.x-eye.x,y=s.y-eye.y,z=s.z-eye.z;
      const d=-x*sin-z*cos,dist=d*cp+y*sp;
      if(dist<.8)continue;
      const k=f/dist,u=(x*cos-z*sin)*k,v=(d*sp-y*cp)*k;
      const px=cx+u,py=cy+v;
      if(px<0||px>=width||py<0||py>=h||depth[(px|0)+(py|0)*width]>f/(dist-.1))continue;
      const reach=s.discharge?Math.min(k*.032,unit*2.6):Math.min(k*.039,unit*1.42);
      const speed=-s.vx*sin-s.vz*cos;
      const radial=(speed*cp+s.vy*sp)/f;
      const dx=(s.vx*cos-s.vz*sin-u*radial)*reach;
      const dy=(speed*sp-s.vy*cp-v*radial)*reach;
      const opacity=saturate(s.life*(s.discharge?8:4))*saturate(k*.093);
      if(opacity<.1)continue;
      const bin=s.bins[opacity>.72?2:opacity>.39?1:0],i0=bin.used;
      bin.xy[i0]=px;bin.xy[i0+1]=py;bin.xy[i0+2]=px-dx;bin.xy[i0+3]=py-dy;
      bin.used+=4;
    }
    ctx.lineWidth=Math.max(1,unit);
    for(const [tone,bins] of streaks)for(const bin of bins){
      if(!bin.used)continue;
      ctx.strokeStyle=tone;ctx.globalAlpha=bin.alpha;
      ctx.beginPath();
      const a=bin.xy;
      for(let j=0;j<bin.used;j+=4){ctx.moveTo(a[j],a[j+1]);ctx.lineTo(a[j+2],a[j+3]);}
      ctx.stroke();
      if(!low&&bin.alpha>.7&&bin.used<96){
        ctx.lineWidth=unit*3.5;ctx.globalAlpha=.19;ctx.stroke();
        ctx.lineWidth=Math.max(1,unit);
      }
      bin.used=0;
    }
    ctx.globalAlpha=1;
  };
}
