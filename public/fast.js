import {frameBudget,viewport} from './art/frame-budget.js';
import {viewmodel} from './art/viewmodel.js';
import {discharges} from './art/discharges.js';
import {barrelEffects,muzzle} from './art/bore.js';
import {handLight} from './art/hand-light.js';
import {ambient} from './art/atmosphere.js';
import {lightField} from './art/illumination.js';
import {fastEffects} from './art/fast-fx.js';
import {squad} from './art/rig-raster.js';
import {banner} from './art/banner.js';
import {arenaFor} from '../shared/arena.js';
import {raster,texture} from './art/raster.js';
import {course} from './art/course.js';

const colors={rocket:'#ff822c',sniper:'#ae91ff',health:'#4affb8'};
const team=['#ff5542','#45cbff'],gold='#ffcb61';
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

export async function createWorld(canvas,map='spire'){
  const layout=arenaFor(map),{anchors}=layout;
  const industrial=map==='reactor'?await import('./art/reactor-fast.js'):null;
  const banners=[banner(0),banner(1)];
  const images={};
  const skyFaces=industrial?[]:['sky0','sky1','sky2','sky3','sky4','sky5'];
  const names=['gun1','gun2','gun3','cycle1','cycle2','cycle3','drop1','drop3','supply',
    'rail','lift','cinder','cobalt','turbine','hatch','dais'];
  if(industrial)names.push('cargo','exchanger');
  else names.push(...skyFaces,'deck','spire0','spire1','gantry0','gantry1','dynamo','exchanger');
  await Promise.all(names.map(async name=>{
    const image=new Image();
    image.src='/art/baked/'+name+'.webp';
    await image.decode();
    images[name]=image;
  }));
  // Keep the silhouette and markings sharp even if the world buffer scales down.
  const kit=document.createElement('div');
  kit.className='view-model';
  kit.setAttribute('aria-hidden','true');
  const shadeGun=handLight(kit,images);
  const shots=discharges(),barrel=barrelEffects(),animate=viewmodel();
  const sky=skyFaces.map(n=>texture(images[n]).rgba);
  const terrain=industrial?industrial.reactorCourse(images,layout):course(images);
  // Let decoded sky and plating images go after transferring the textures.
  const drops={rocket:images.drop3,sniper:images.drop1,health:images.supply};
  const environment=industrial?industrial.ambientReactor:ambient;
  const pilots=squad();
  const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
  let r,w,h,elapsed=0,lastRatio=0;
  const budget=frameBudget(), size=viewport(canvas);
  let renderMs=0, scale=budget(0,0), vignette;
  const bloom=new OffscreenCanvas(1,1);
  const blur=bloom.getContext('2d');
  const lighting=lightField(layout.floorY),effects=fastEffects();
  function line(p,q,color,width){
    if(!p||!q)return;
    ctx.beginPath();ctx.moveTo(p.x,p.y);ctx.lineTo(q.x,q.y);
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke();
  }
  function resize(ratio){
    lastRatio=ratio;
    h=canvas.height=Math.round(scale*Math.min(510,Math.sqrt(358400/ratio)));
    w=canvas.width=Math.round(h*ratio);
    r=raster(ctx,sky,map);
    bloom.width=Math.ceil(w/8);
    bloom.height=Math.ceil(h/8);
    vignette=ctx.createRadialGradient(w/2,h/2,h*.34,w/2,h/2,w*.62);
    vignette.addColorStop(0,'#00000800');vignette.addColorStop(1,'#03061281');
  }
  // Warm the first-person layers, software rasterizer and pose solver on
  // the detached canvas. No timer, input or live match state is involved.
  function prepare(ratio){
    const players=layout.teamSpawns.map((spawn,id)=>({...spawn,id,team:id>>2,
      vx:0,vy:0,vz:0,pitch:0,grounded:true,alive:true,weapon:2,jumpAt:0,wallReady:0}));
    const pickups=layout.supplies.map((item,id)=>({...item,id,available:true}));
    const spawn={players,pickups,round:-1,time:0,countdown:3,phase:'playing',map,effects:[],flags:[],projectiles:[]};
    const view={body:players[0],yaw:players[0].yaw,pitch:0,weapon:2};
    // The second identical projection populates the opaque cache. The
    // first live round resets the rig and light histories independently.
    for(let i=0;i<2;i++)draw(spawn,0,view,0,Math.max(.25,ratio));
    ctx.clearRect(0,0,w,h);
    renderMs=0;
  }
  function draw(state,id,view,dt,ratio=Math.max(.25,size.width/size.height)){
    const start=performance.now();
    const busy=state?.players[id]?.alive && !state.countdown && state.phase==='playing';
    const next=document.hidden?scale:budget(dt,renderMs,busy && !r?.view.cached);
    if(scale!==next){lastRatio=0;scale=next;}
    const frameDt=dt;
    dt=Math.min(.08,dt);
    elapsed+=dt;
    if(!r||ratio!==lastRatio)resize(ratio);
    const me=state?.players[id],body=view.body||me;
    const eye=me?{x:body.x,y:body.y+(me.alive?1.55:.6),z:body.z}:industrial?{x:-11,y:6.95,z:15}:{x:-31,y:18,z:47};
    const yaw=me?view.yaw:-.62+Math.sin(elapsed*.15)*.08;
    const pitch=me?view.pitch:-.23;
    const motion=!view.reduceMotion;
    const dash=body?.dodgeUntil>state?.time;
    const fresh=shots(state);
    const trigger=fresh.find(e=>e.owner===id);
    const pose=animate(state,me,view,trigger,frameDt);
    // Keep the sight on the true aim ray. Recoil now lives on the model,
    // so stationary fire also preserves the opaque terrain cache.
    r.begin(eye,yaw,pitch,me?view.zoom?27:dash&&motion?88:78:66);
    r.terrain(terrain);

    if(state){
      lighting.update(r,state,id,view,scale);
      pilots.draw(r,state,id,dt,lighting);
    }
    r.finish();
    if(!kit.isConnected)canvas.after(kit,barrel.layer);
    const hidden=!me?.alive||!!view.zoom||state?.phase!=='playing';
    if(kit.hidden!==hidden)kit.hidden=hidden;
    const tip=kit.hidden?null:muzzle(pose.gun,pose.offsetX,pose.back,pose.lift,pose.roll,pose.drop,pose.offsetY,pose.bank);
    barrel.update(pose.trigger,pose.gun,tip,frameDt,scale<.7,!motion);
    if(!me)return;

    const screen=r.screen;
    const coin=(p,color,rad,flat)=>{
      ctx.beginPath();ctx.ellipse(p.x,p.y,rad,rad*flat,0,0,Math.PI*2);
      ctx.strokeStyle=color;ctx.lineWidth=Math.max(1,rad*.12);ctx.stroke();
    };
    ctx.globalCompositeOperation='lighter';
    environment(ctx,r,elapsed,scale,halo);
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
      if(pad){
        halo(ctx,pad.x,pad.y,pad.k*1.84,color,.49,.24);
        halo(ctx,pad.x,pad.y,pad.k*.83,color,.32+.22*Math.sin(elapsed*4+item.id),.94);
        if(scale>.66)halo(ctx,pad.x,pad.y-pad.k*.55,pad.k*.13,color,.62,6.8);
      }
      ctx.globalCompositeOperation='source-over';
      const span=k*(1.11+.056*Math.cos(elapsed*2));
      ctx.save();
      ctx.translate(p.x,p.y);ctx.rotate(.045*Math.sin(elapsed*1.5));
      ctx.drawImage(drops[kind],-span,-span*.5,span*2,span);
      ctx.restore();
      ctx.globalCompositeOperation='lighter';
      for(let j=0;j<5;j++){
        ctx.fillStyle=color;
        ctx.fillRect(p.x+k*.7*Math.cos(j*17+elapsed),p.y+k*(.93-(j*.4+elapsed*1.7)%2),1,1);
      }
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
    effects(ctx,r,state,id,view,pilots,dt,elapsed,scale,halo,fresh,tip);
    ctx.globalCompositeOperation='source-over';
    if(tip){
      const reflected=lighting.sample(eye);
      if(industrial)reflected[0]+=Math.max(0,1-Math.hypot(eye.x,eye.z)/17)*123;
      shadeGun(pose,eye,yaw,reflected);
      kit.style.transform=tip.transform;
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
    renderMs=performance.now()-start;
  }
  return {prepare,draw,dispose:()=>{size.dispose();kit.remove();barrel.layer.remove();}};
}
