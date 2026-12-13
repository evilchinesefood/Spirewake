import {Object3D,Vector3} from 'three';
import {seeded} from './random.js';
import {handFlash,handFov,presentKit} from './hand-rig.js';
import {kitLayout} from './baked/kit-layout.js';

// Two points on the baked image define its projected axis. Reproject the
// same pair with the High pose each frame, then fit a rigid rotation and
// uniform scale. The CSS pivot is the reticle, 10vh inside the crop.
const references=kitLayout.guns.map(g=>{
  if(!g)return null;
  const [x,y]=g.tip.map(k=>k/kitLayout.height-.1);
  const [u,v]=g.rear.map(k=>k/kitLayout.height-.1);
  return {x,y,length:Math.hypot(u-x,v-y),angle:Math.atan2(v-y,u-x)};
});
const hand=new Object3D(),front=new Vector3(),rear=new Vector3();
const focal=.5/Math.tan(handFov*Math.PI/360);
export function muzzle(pose){
  const ref=references[pose.gun],point=handFlash[pose.gun];
  presentKit(hand,pose);
  hand.updateMatrix();
  front.fromArray(point).applyMatrix4(hand.matrix);
  rear.set(0,point[1],0).applyMatrix4(hand.matrix);
  const x=-front.x*focal/front.z,y=front.y*focal/front.z;
  const u=-rear.x*focal/rear.z-x,v=rear.y*focal/rear.z-y;
  const angle=Math.atan2(v,u)-ref.angle,scale=Math.hypot(u,v)/ref.length;
  const c=Math.cos(angle)*scale,s=Math.sin(angle)*scale;
  const dx=x-ref.x*c+ref.y*s,dy=y-ref.x*s-ref.y*c;
  return {x,y,
    transform:'translate3d('+dx*100+'vh,'+dy*100+'vh,0) rotate('+angle+'rad) scale('+scale+')'};
}

const styles={
  beam:  {color:'#34dfff',core:'#dfffff',count:26,speed:1.1},
  orb:   {color:'#a562ff',core:'#70eaff',count:34,speed:.94},
  sniper:{color:'#bc81ff',core:'#ffdf9b',count:21,speed:1.4},
  rocket:{color:'#ff631f',core:'#ffca57',count:38,speed:1.14},
  salvo: {color:'#ff4d19',core:'#ffe45c',count:49,speed:1.29}
};

// A small transparent layer above the weapon keeps the nearest sparks sharp
// when the world buffer scales. No canvas uploads between shots.
export function barrelEffects(){
  const layer=document.createElement('canvas');
  layer.className='barrel-fx';
  layer.setAttribute('aria-hidden','true');
  layer.hidden=true;
  const ctx=layer.getContext('2d');
  // In these units the viewport is 720 tall. Aim is always at (0,0).
  function resize(low){
    const size=low?288:432;
    if(layer.width===size)return;
    layer.width=layer.height=size;
    ctx.scale(size/432,size/432);
    ctx.translate(144,108);
    ctx.lineCap='round';
  }
  const particles=Array.from({length:49},()=>({}));
  let age=0,count=0,kind,weapon,style,seed,originX,originY;
  function emit(e,low){
    kind=e.kind;style=styles[kind];seed=e.id;
    const rand=seeded(seed);
    age=.015;
    count=low?Math.ceil(style.count*.68):style.count;
    for(let i=0;i<count;i++){
      const p=particles[i],a=rand()*6.283;
      const speed=(.34+rand()*.77)*style.speed;
      const focus=kind==='sniper'?.6:1;
      p.vx=speed*(Math.cos(a)*focus-.29);
      p.vy=speed*(Math.sin(a)*focus-.42);
      p.life=.135+rand()*.184;
      p.width=.61+rand()*1.38;
      p.hot=rand()>.58;
    }
  }

  function halo(x,y,r,color,alpha,flatten=1){
    ctx.save();
    ctx.translate(x,y);ctx.scale(1,flatten);
    const g=ctx.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,color);g.addColorStop(.3,color+'80');g.addColorStop(1,color+'00');
    ctx.fillStyle=g;ctx.globalAlpha=alpha;
    ctx.fillRect(-r,-r,r*2,r*2);
    ctx.restore();
  }
  function stroke(color,width,alpha){
    ctx.strokeStyle=color;ctx.lineWidth=width;ctx.globalAlpha=alpha;ctx.stroke();
  }
  function draw(tip,low,reduced){
    ctx.clearRect(-144,-108,432,432);
    const {color,core}=style;
    const x=tip.x*720,y=tip.y*720;
    const hot=Math.max(0,1-age/.132)*(reduced?.52:1),power=hot*hot;
    const plasma=kind==='orb'||kind==='beam',sniper=kind==='sniper';
    const radius=sniper?17:plasma?27:42;
    // Expanding curls of smoke remain after the short luminous impulse.
    if(!plasma&&age>.045){
      ctx.globalCompositeOperation='source-over';
      for(let i=0;i<(low?3:6);i++){
        const drift=age*(.55+i*.1);
        halo(x-13-137*drift+Math.sin(18*age+i)*12,y-17-193*drift+i*5,
          (10+i*3+age*86)*(sniper?.66:1),i%2?'#362f33':'#a7acbb',(.4-age)*.53,.75);
      }
    }
    ctx.globalCompositeOperation='lighter';
    if(hot>0){
      halo(x,y,radius*2.6,color,hot*.85);
      halo(x,y,radius*2.8,core,power*.94,.06);
      if(!plasma){
        // Taper each vent separately for the triple discharge.
        const spread=kind==='salvo'?.52:0;
        for(let j=spread?-1:0;j<=(spread?1:0);j++){
          const a=Math.atan2(-y,-x)+j*spread;
          const length=(sniper?93:84)*(.61+hot*.39);
          const extent=sniper?3.5:kind==='salvo'?12:24;
          ctx.save();ctx.translate(x,y);ctx.rotate(a);
          ctx.beginPath();ctx.moveTo(-7,0);
          for(let i=-6;i<=6;i++){
            const d=(1-Math.abs(i)/7)*length*(i%2?.59:1);
            ctx.lineTo(d,i*extent*.17);
          }
          ctx.closePath();ctx.fillStyle=core;ctx.globalAlpha=hot;ctx.fill();
          halo(length*.43,0,length*.7,color,hot*.87,sniper?.12:.58);
          ctx.restore();
        }
      }
      halo(x,y,radius*(.7+hot),'#fffddd',hot);
      halo(x,y,radius*.77,'#ffffff',Math.min(1,hot*2));
    }
    if(plasma&&age<.205){
      const t=age/.205;
      if(kind==='orb'){
        for(let i=0;i<2;i++){
          ctx.beginPath();
          ctx.ellipse(x-21*t,y-34*t,19+52*t,10+32*t,-.65+.3*i+1.6*t,0,Math.PI*2);
          stroke(i?core:color,i?1.1:3.8,(1-t)*.87);
        }
      }
      for(let i=0;i<(low?3:5);i++){
        const a=i*1.33+Math.sin(i+seed)*.46+t*.5;
        ctx.beginPath();ctx.moveTo(x,y);
        for(let j=1;j<=8;j++){
          const reach=(24+65*t+12*Math.sin(i*27))*j/8;
          const bend=Math.sin(i*3+j*2.71+Math.floor(age*48))*6;
          ctx.lineTo(x+Math.cos(a)*reach-9*t+bend,y+Math.sin(a)*reach-14*t-bend*.65);
        }
        stroke(color,4.9,(1-t)*.28);stroke(core,1.35,1-t);
      }
    }
    // Short exposure streaks with drag. Cap the near-camera spread and
    // fade any fragment crossing the sight so targets stay readable.
    for(let i=0;i<count;i++){
      const p=particles[i],t=age/p.life;
      if(t>=1)continue;
      const flight=124*(1-Math.exp(-age*8)),fall=age*age*(plasma?120:535);
      const u=originX+p.vx*flight,v=originY+p.vy*flight+fall;
      const alpha=Math.min(1,(1-t)*2,Math.max(0,(u*u+v*v-170)/730));
      const tail=(1-t)*(sniper?28:14)+2;
      ctx.beginPath();ctx.moveTo(u,v);
      ctx.lineTo(u-p.vx*tail,v-p.vy*tail-fall*.12);
      if(!low&&i%3===0)stroke(color,p.width*3,alpha*.33);
      stroke(p.hot?core:color,p.width,alpha);
      if(p.hot){
        ctx.fillStyle='#fffdf3';ctx.fillRect(u-1,v-1,2,2);
      }
    }
    ctx.globalAlpha=1;
  }
  function update(shot,gun,tip,dt,low,reduced=false){
    if(!tip||gun!==weapon){
      layer.hidden=true;
      weapon=gun;
    }
    if(!tip)return;
    if(shot){
      resize(low);
      emit(shot,low||reduced);
      if(reduced)count=Math.ceil(count*.4);
      originX=tip.x*720;originY=tip.y*720;
      layer.hidden=false;
    }else{
      if(layer.hidden)return;
      age+=dt;
    }
    if(age>=.4||age>=.32&&(kind==='orb'||kind==='beam'))layer.hidden=true;
    else draw(tip,low||reduced,reduced);
  }
  return {layer,update};
}
