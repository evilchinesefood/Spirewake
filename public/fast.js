import {squad,jointScreen} from './art/rig-raster.js';
import {banner} from './art/banner.js';
import {anchors,floorY} from '../shared/arena.js';
import {raster,texture} from './art/raster.js';
import {course} from './art/course.js';

const colors={rocket:'#ff822c',sniper:'#ae91ff',health:'#4affb8'};
const team=['#ff5542','#45cbff'],gold='#ffcb61',blue='#6dfaff';
const glows=new Map();

function halo(ctx,x,y,r,color,opacity=1,stretch=1){
  if(!glows.has(color)){
    const glow=new OffscreenCanvas(96,96),g=glow.getContext('2d');
    const fade=g.createRadialGradient(48,48,0,48,48,48);
    fade.addColorStop(0,'#ffffff');fade.addColorStop(.1,color);
    fade.addColorStop(.4,color+'66');fade.addColorStop(1,color+'00');
    g.fillStyle=fade;g.fillRect(0,0,96,96);
    glows.set(color,glow);
  }
  ctx.globalAlpha=opacity;
  ctx.drawImage(glows.get(color),x-r,y-r*stretch,r*2,r*2*stretch);
  ctx.globalAlpha=1;
}

export async function createWorld(canvas){
  const banners=[banner(0),banner(1)];
  const images={};
  const names=['sky0','sky1','sky2','sky3','sky4','sky5','deck','gun1','gun2',
    'gun3','drop1','drop3','supply','rail','lift','cinder','cobalt','turbine','hatch','dais','spire0','spire1'];
  await Promise.all(names.map(async name=>{
    const image=new Image();
    image.src='/art/baked/'+name+'.webp';
    await image.decode();
    images[name]=image;
  }));
  // Keep the silhouette and markings sharp even if the world buffer scales down.
  const kit=document.createElement('div');
  kit.className='view-model';
  const flash=document.createElement('div');
  kit.append(images.gun1,images.gun2,images.gun3,flash);
  kit.setAttribute('aria-hidden','true');
  let equipped=0;
  const sky=names.slice(0,6).map(n=>texture(images[n]).rgba);
  const terrain=course(images),pilots=squad();
  const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
  let r,w,h,elapsed=0,kick=0,firing=false,lastRatio=0;
  let sampleTime=0, frames=0, renderMs=0, scale=.76, vignette;
  const bloom=new OffscreenCanvas(1,1);
  const blur=bloom.getContext('2d');
  const born=new Map(),sparks=[];
  function line(p,q,color,width){
    if(!p||!q)return;
    ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function scatter(p,color,count,speed){
    for(let i=0;i<count;i++)sparks.push({x:p.x,y:p.y,z:p.z,vx:(Math.random()-.5)*speed,
      vy:(Math.random()-.3)*speed,vz:(Math.random()-.5)*speed,life:.13+Math.random()*.28,color});
  }

  function draw(state,id,view,dt){
    const start=performance.now();
    if(!document.hidden && dt>0 && dt<.25){
      sampleTime+=dt;frames++;
      if(sampleTime>=.48){
        // A display capped at 60 Hz can still have headroom. Measure time
        // spent drawing independently from the interval between callbacks.
        const fps=frames/sampleTime, cost=renderMs/frames;
        const down=fps<58.8||cost>9.6||fps>62&&fps<73;
        const up=cost<6.5&&(fps>116||fps>=59.8&&fps<=61);
        const next=down?Math.max(.52,scale-(fps<54?.14:.065)):up?Math.min(1,scale+.025):scale;
        if(scale!==next)lastRatio=0;
        scale=next;sampleTime=frames=renderMs=0;
      }
    }
    dt=Math.min(.08,dt);
    elapsed+=dt;
    const ratio=Math.max(.25,canvas.clientWidth/Math.max(1,canvas.clientHeight));
    if(!r||ratio!==lastRatio){
      lastRatio=ratio;
      h=canvas.height=Math.round(scale*Math.min(510,Math.sqrt(358400/ratio)));
      w=canvas.width=Math.round(h*ratio);
      r=raster(ctx,sky);
      bloom.width=Math.ceil(w/8);
      bloom.height=Math.ceil(h/8);
      vignette=ctx.createRadialGradient(w/2,h/2,h*.34,w/2,h/2,w*.62);
      vignette.addColorStop(0,'#00000800');vignette.addColorStop(1,'#03061281');
    }
    const me=state?.players[id],body=view.body||me;
    const eye=me?{x:body.x,y:body.y+(me.alive?1.55:.6),z:body.z}:{x:-31,y:18,z:47};
    const yaw=me?view.yaw:-.62+Math.sin(elapsed*.15)*.08;
    const pitch=me?view.pitch:-.23;
    const motion=!view.reduceMotion;
    const dash=body?.dodgeUntil>state?.time;
    kick*=Math.exp(-dt*14);
    if(view.firing&&!firing)kick=1;
    firing=view.firing;
    r.begin(eye,yaw,pitch+(motion?kick*.016:0),me?view.zoom?27:dash&&motion?88:78:66);
    terrain(r,eye);

    if(state)pilots.draw(r,state,id,dt);
    r.finish();
    if(!kit.isConnected)canvas.after(kit);
    kit.hidden=!me?.alive||view.zoom||state?.phase!=='playing';
    if(!me)return;

    const screen=r.screen;
    const coin=(p,color,rad,flat)=>{
      ctx.beginPath();ctx.ellipse(p.x,p.y,rad,rad*flat,0,0,Math.PI*2);
      ctx.strokeStyle=color;ctx.lineWidth=Math.max(1,rad*.12);ctx.stroke();
    };
    ctx.globalCompositeOperation='lighter';
    if(Math.abs(eye.z)>22){
      for(const x of [-5.86,5.86])for(const z of [40,44.5,49]){
        const p=screen(x,7.03,z*Math.sign(eye.z));
        if(p)halo(ctx,p.x,p.y,p.k*2.8,'#ffb459',.63,.68);
      }
    }
    for(const a of anchors){
      const p=screen(a.x,a.y,a.z);
      if(!p)continue;
      if(p.k<5){
        halo(ctx,p.x,p.y,p.k*1.1,gold,.9);
        continue;
      }
      halo(ctx,p.x,p.y,p.k*1.25,gold,.52);
      coin(p,'#080d16',p.k*.68,1);
      coin(p,gold,p.k*.62,1);
      for(let i=0;i<4;i++){
        const a=elapsed*.73+i*Math.PI/2;
        ctx.beginPath();ctx.arc(p.x,p.y,p.k*.76,a,a+.71);
        ctx.strokeStyle='#ffeda6';ctx.lineWidth=Math.max(1,p.k*.035);ctx.stroke();
      }
    }
    for(const item of state.pickups){
      const {x,y,z,kind}=item;
      const pad=screen(x,y+.11,z);
      const color=colors[kind];
      if(pad&&pad.k>5)coin(pad,item.available?color:'#33405e',pad.k,Math.min(.96,.12+Math.abs(eye.y-y)/pad.z));
      if(!item.available)continue;
      const p=screen(x,y+1.16+Math.sin(elapsed*3+item.id)*.1,z);
      if(!p)continue;
      const k=p.k;
      if(k<5){
        halo(ctx,p.x,p.y,k*1.4,color,.88,1.2);
        continue;
      }
      halo(ctx,p.x,p.y,k*1.2,color,.43,1.85);
      halo(ctx,p.x,p.y-.15*k,k*.46,color,.29,4.3);
      if(pad)halo(ctx,pad.x,pad.y,pad.k*1.3,color,.41,.25);
      ctx.globalCompositeOperation='source-over';
      const span=k*(1.11+.056*Math.cos(elapsed*2));
      ctx.save();
      ctx.translate(p.x,p.y);ctx.rotate(.045*Math.sin(elapsed*1.5));
      ctx.drawImage(images[kind==='rocket'?'drop3':kind==='health'?'supply':'drop1'],-span,-span*.5,span*2,span);
      ctx.restore();
      ctx.globalCompositeOperation='lighter';
      for(let j=0;j<5;j++){
        ctx.fillStyle=color;
        ctx.fillRect(p.x+k*.7*Math.cos(j*17+elapsed),p.y+k*(.93-(j*.4+elapsed*1.7)%2),1,1);
      }
    }

    for(const player of state.players){
      if(!player.alive)continue;
      const own=player.id===id,b=own?body:player,pilot=pilots.rigs.get(player.id);
      if(!own){
        if(pilot.flash){
          const tip=jointScreen(screen,pilot.joints.gun,pilot.weapon===1?-.84:-.72);
          if(tip)halo(ctx,tip.x,tip.y,.47*tip.k,pilot.weapon===2?blue:gold,1-pilot.shotTime/.086);
        }
        if(pilot.jet>.1){
          for(const side of [-1,1]){
            const nozzle=jointScreen(screen,pilot.joints.chest,pilot.style===0?.30:.23,side*(pilot.style===1?.116:.152),.066);
            if(nozzle)halo(ctx,nozzle.x,nozzle.y+nozzle.k*.15,nozzle.k*.16,blue,pilot.jet,2.9+.45*Math.sin(53*elapsed));
          }
        }
        const pos=pilot.group.position;
        const floor=floorY(pos.x,pos.z,pos.y);
        const foot=Number.isFinite(floor)&&screen(pos.x,floor+.04,pos.z);
        if(foot){
          ctx.globalCompositeOperation='source-over';
          ctx.beginPath();ctx.ellipse(foot.x,foot.y,foot.k*.54,foot.k*.14,0,0,7);
          ctx.fillStyle='#04051975';ctx.fill();
          ctx.globalCompositeOperation='lighter';
        }
      }
      if(b.hook){
        const a=b.hook;
        const start=own?{x:w*.32,y:h*.82}:jointScreen(screen,pilot.joints.hand0);
        line(start,screen(a.x,a.y,a.z,true),gold,own?3:2);
      }
      if((b.wallReady>state.time+.23||b.jumpAt>state.time-.08)&&Math.random()<dt*35)
        scatter(b,b.wallReady>state.time?gold:blue,9,9);
      if((b.jet||b.dodgeUntil>state.time)&&Math.random()<dt*40)
        scatter({x:b.x,y:b.y+.6,z:b.z},blue,5,6);
    }
    for(const flag of state.flags){
      const carried=flag.state==='carried';
      if(carried&&flag.carrier===id)continue;
      const pos=carried?state.players[flag.carrier]:flag;
      const y=pos.y+(carried?.66:flag.state==='home'?.55:.04);
      const size=carried?.72:1;
      const p=screen(pos.x,y+size*3,pos.z);
      if(!p)continue;
      const k=p.k*size,color=team[flag.team];
      const base=screen(pos.x,y,pos.z);
      halo(ctx,p.x+k*.65,p.y+.4*k,k*2.3,color,.67);
      if(base)halo(ctx,base.x,base.y,k*1.93,color,.8,.32);
      ctx.globalCompositeOperation='source-over';
      const foot=base||{x:p.x,y:p.y+k*3};
      line(p,foot,'#2d313b',Math.max(2,.103*k));
      line(p,foot,'#ffe1a6',Math.max(1,.041*k));
      ctx.drawImage(banners[flag.team],p.x,p.y,k*(1.4+.064*Math.sin(elapsed*3)),k*.92);
      ctx.globalCompositeOperation='lighter';
      halo(ctx,p.x,p.y,.36*k,color);
    }
    for(const q of state.projectiles){
      const p=screen(q.x,q.y,q.z),color=q.kind==='orb'?blue:'#ff7721';
      if(p&&p.z>1)halo(ctx,p.x,p.y,Math.max(3,p.k*1.25),color);
      if(Math.random()<dt*35)scatter(q,color,4,3);
    }
    const muzzle={x:w*.5+h*.155,y:h*.635};
    for(const e of state.effects){
      const ray=e.kind==='beam'||e.kind==='sniper';
      const color=e.kind==='beam'?blue:e.kind==='combo'?'#b873ff':colors[e.item]||gold;
      const pos=ray?{x:e.ex,y:e.ey,z:e.ez}:e;
      if(!born.has(e.id)){
        born.set(e.id,elapsed);
        if(!ray||e.solid)scatter(pos,color,e.kind==='blast'?70:26,15);
      }
      const age=elapsed-born.get(e.id);
      const p=screen(pos.x,pos.y,pos.z);
      if(ray){
        const shooter=pilots.rigs.get(e.owner);
        const a=e.owner===id?muzzle:jointScreen(screen,shooter.joints.gun,e.kind==='beam'?-.72:-.84);
        let b=p||(e.owner===id?{x:w/2,y:h/2}:screen(pos.x,pos.y,pos.z,true));
        // A remote beam may exit the near plane behind the camera.
        if(a&&!b){
          const end=r.transform(pos.x,pos.y,pos.z);
          if(end.z<.065&&a.z>.065){
            const t=(a.z-.065)/(a.z-end.z),{f,cx,cy}=r.view;
            b={x:cx+((a.x-cx)*a.z*(1-t)+f*end.x*t)/.065,
               y:cy+((a.y-cy)*a.z*(1-t)+f*end.y*t)/.065};
          }
        }
        line(a,b,color,2);line(a,b,'#ffffff',.7);
      }
      if(p){
        const radius=e.kind==='blast'||e.kind==='combo'?4:1.2;
        halo(ctx,p.x,p.y,Math.max(3,p.k*radius*(.6+age*3)),color,Math.max(0,1-age*2.7));
      }
    }
    for(const [key,t] of born)if(elapsed-t>1)born.delete(key);
    const limit=scale<.7?72:180;
    if(sparks.length>limit)sparks.splice(0,sparks.length-limit);
    for(let i=sparks.length-1;i>=0;i--){
      const q=sparks[i];
      q.x+=q.vx*dt;q.y+=q.vy*dt;q.z+=q.vz*dt;q.vy-=dt*14;
      q.life-=dt;
      if(q.life<=0){sparks[i]=sparks.at(-1);sparks.pop();continue;}
      const p=screen(q.x,q.y,q.z);
      if(p){ctx.fillStyle=q.color;ctx.fillRect(p.x,p.y,1,Math.min(4,1+p.k*.08));}
    }
    ctx.globalCompositeOperation='source-over';
    if(me.alive&&!view.zoom&&state.phase==='playing'){
      const sway=motion&&body.grounded&&view.moving?Math.sin(elapsed*12)*h*.012:0;
      if(equipped!==view.weapon){
        equipped=view.weapon;
        for(let i=1;i<4;i++) images['gun'+i].hidden=equipped!==i;
        flash.style.color=equipped===2?blue:gold;
      }
      const hit=motion?kick:0;
      kit.style.transform='translate3d('+sway/h*100+'vh,'+(hit*4.4+Math.abs(sway)*100/h)+'vh,0) rotate('+(-hit*1.6)+'deg)';
      flash.style.opacity=kick;
    }
    // Wide soft light from a downsampled copy. The HUD is composited afterward.
    if(scale>=.68){
      blur.drawImage(canvas,0,0,bloom.width,bloom.height);
      ctx.globalCompositeOperation='lighter';
      ctx.globalAlpha=.16;
      ctx.drawImage(bloom,0,0,w,h);
      ctx.globalAlpha=1;
      ctx.globalCompositeOperation='source-over';
    }
    ctx.fillStyle=vignette;
    ctx.fillRect(0,0,w,h);
    renderMs+=performance.now()-start;
  }
  return {draw,dispose:()=>kit.remove()};
}
