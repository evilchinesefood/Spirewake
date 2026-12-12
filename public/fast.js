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
  const images={};
  const names=['sky0','sky1','sky2','sky3','sky4','sky5','deck','suits','gun1','gun2',
    'gun3','drop1','drop3','spire0','spire1'];
  await Promise.all(names.map(async name=>{
    const image=new Image();
    image.src='/art/baked/'+name+'.webp';
    await image.decode();
    images[name]=image;
  }));
  const sky=names.slice(0,6).map(n=>texture(images[n]).rgba);
  const terrain=course(images),suits=texture(images.suits);
  const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
  let r,w,h,elapsed=0,kick=0,firing=false,lastRatio=0;
  let sampleTime=0, frames=0, scale=1, vignette;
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
    if(!document.hidden && dt>0){
      sampleTime+=dt;frames++;
      if(sampleTime>=1.5){
        const fps=frames/sampleTime;
        const next=fps<59.5?Math.max(.6,scale-.1):fps>78?Math.min(1,scale+.05):scale;
        if(scale!==next)lastRatio=0;
        scale=next;sampleTime=frames=0;
      }
    }
    dt=Math.min(.08,dt);
    elapsed+=dt;
    const ratio=Math.max(.25,canvas.clientWidth/Math.max(1,canvas.clientHeight));
    if(!r||ratio!==lastRatio){
      lastRatio=ratio;
      h=canvas.height=Math.round(scale*Math.min(400,Math.sqrt(207360/ratio)));
      w=canvas.width=Math.round(h*ratio);
      r=raster(ctx,sky);
      bloom.width=Math.ceil(w/8);
      bloom.height=Math.ceil(h/8);
      vignette=ctx.createRadialGradient(w/2,h/2,h*.34,w/2,h/2,w*.62);
      vignette.addColorStop(0,'#00000800');vignette.addColorStop(1,'#07002055');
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

    // Depth-test the animated suit atlas per pixel, including partial cover.
    for(const player of state?.players||[]){
      if(player.id===id||!player.alive)continue;
      const p=r.transform(player.x,player.y+1,player.z);
      if(p.z<=.1)continue;
      const u=(Math.round((player.yaw-yaw-Math.PI)*4/Math.PI)&7)*128;
      const walking=Math.hypot(player.vx,player.vz)>1;
      const v=(player.team*3+1+(walking?Math.round(Math.sin(elapsed*14)):0))*128;
      function vertex(x,y){return {x:p.x+x,y:p.y+y,z:p.z,u:u+(x>0?128:0),v:v+(y>0?128:0)};}
      r.face([vertex(-1.2,-1.2),vertex(1.2,-1.2),vertex(1.2,1.2),vertex(-1.2,1.2)],suits);
    }
    r.finish();
    if(!me)return;

    const screen=r.screen;
    const coin=(p,color,rad,flat)=>{
      ctx.beginPath();ctx.ellipse(p.x,p.y,rad,rad*flat,0,0,Math.PI*2);
      ctx.strokeStyle=color;ctx.lineWidth=Math.max(1,rad*.12);ctx.stroke();
    };
    ctx.globalCompositeOperation='lighter';
    for(const a of anchors){
      const p=screen(a.x,a.y,a.z);
      if(!p)continue;
      halo(ctx,p.x,p.y,p.k*1.25,gold,.52);
      coin(p,gold,p.k*.63,1);
    }
    for(const item of state.pickups){
      const {x,y,z,kind}=item;
      const pad=screen(x,y+.11,z);
      const color=colors[kind];
      if(pad)coin(pad,item.available?color:'#33405e',pad.k,Math.min(.96,.12+Math.abs(eye.y-y)/pad.z));
      if(!item.available)continue;
      const p=screen(x,y+1.16+Math.sin(elapsed*3+item.id)*.1,z);
      if(!p)continue;
      const k=p.k;
      halo(ctx,p.x,p.y,k*1.2,color,.43,1.85);
      halo(ctx,p.x,p.y-.15*k,k*.46,color,.29,4.3);
      if(pad)halo(ctx,pad.x,pad.y,pad.k*1.3,color,.41,.25);
      if(kind==='health'){
        ctx.fillStyle=color;
        ctx.fillRect(p.x-k*.48,p.y-k*.15,.96*k,.3*k);
        ctx.fillRect(p.x-k*.15,p.y-k*.48,.3*k,.96*k);
      }else{
        ctx.globalCompositeOperation='source-over';
        const span=k*(.75+.41*Math.abs(Math.sin(elapsed*2)));
        ctx.drawImage(images[kind==='rocket'?'drop3':'drop1'],p.x-span,p.y-.58*k,span*2,1.16*k);
        ctx.globalCompositeOperation='lighter';
      }
      for(let j=0;j<5;j++){
        ctx.fillStyle=color;
        ctx.fillRect(p.x+k*.7*Math.cos(j*17+elapsed),p.y+k*(.93-(j*.4+elapsed*1.7)%2),1,1);
      }
    }

    for(const player of state.players){
      if(!player.alive)continue;
      const own=player.id===id,b=own?body:player;
      if(!own){
        const floor=floorY(b.x,b.z,b.y);
        const foot=Number.isFinite(floor)&&screen(b.x,floor+.04,b.z);
        if(foot){
          ctx.globalCompositeOperation='source-over';
          ctx.beginPath();ctx.ellipse(foot.x,foot.y,foot.k*.54,foot.k*.14,0,0,7);
          ctx.fillStyle='#04051975';ctx.fill();
          ctx.globalCompositeOperation='lighter';
        }
      }
      if(b.hook){
        const a=b.hook;
        const start=own?{x:w*.32,y:h*.82}:screen(b.x,b.y+1,b.z);
        line(start,screen(a.x,a.y,a.z),gold,own?3:1);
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
      const p=screen(pos.x,pos.y+(carried?2.45:2),pos.z);
      if(!p)continue;
      const k=p.k*(carried?.62:1),color=team[flag.team];
      line(p,{x:p.x,y:p.y+k*2},'#d1dbe9',Math.max(1,.062*k));
      ctx.fillStyle=color;ctx.fillRect(p.x,p.y,k*1.3,k*.86);
      halo(ctx,p.x+k*.65,p.y+.4*k,k*2,color,.47);
    }
    for(const q of state.projectiles){
      const p=screen(q.x,q.y,q.z),color=q.kind==='orb'?blue:'#ff7721';
      if(p&&p.z>1)halo(ctx,p.x,p.y,Math.max(3,p.k*1.25),color);
      if(Math.random()<dt*35)scatter(q,color,4,3);
    }
    const muzzle={x:w*.5+h*.166,y:h*.69};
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
        const a=e.owner===id?muzzle:screen(e.x,e.y,e.z);
        const b=p||(e.owner===id?{x:w/2,y:h/2}:null);
        line(a,b,color,2);line(a,b,'#ffffff',.7);
      }
      if(p){
        const radius=e.kind==='blast'||e.kind==='combo'?4:1.2;
        halo(ctx,p.x,p.y,Math.max(3,p.k*radius*(.6+age*3)),color,Math.max(0,1-age*2.7));
      }
    }
    for(const [key,t] of born)if(elapsed-t>1)born.delete(key);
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
      const scale=h/540;
      ctx.drawImage(images['gun'+view.weapon],w/2-480*scale+sway,h*kick*.044+Math.abs(sway),960*scale,h);
      if(kick>.03){
        ctx.globalCompositeOperation='lighter';
        halo(ctx,muzzle.x,muzzle.y,h*.27,view.weapon===2?blue:gold,kick);
        ctx.globalCompositeOperation='source-over';
      }
    }
    // Wide soft light from a downsampled copy. The HUD is composited afterward.
    blur.drawImage(canvas,0,0,bloom.width,bloom.height);
    ctx.globalCompositeOperation='lighter';
    ctx.globalAlpha=.12;
    ctx.drawImage(bloom,0,0,w,h);
    ctx.globalAlpha=1;
    ctx.globalCompositeOperation='source-over';
    ctx.fillStyle=vignette;
    ctx.fillRect(0,0,w,h);
  }
  return {draw};
}
