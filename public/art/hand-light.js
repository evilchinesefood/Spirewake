// Precompute responses to two grazing lights from the existing, transparent
// weapon renders. Only their weights change with the camera and nearby lights.
function reflection(image,warm){
  const layer=document.createElement('canvas');
  const h=960;
  layer.width=.95*h;layer.height=Math.round(.57*h);
  const ctx=layer.getContext('2d');
  ctx.drawImage(image,(.05-8/9)*h,-.43*h,h*16/9,h);
  const pixels=ctx.getImageData(0,0,layer.width,layer.height),a=pixels.data;
  for(let y=0,i=0;y<layer.height;y++)for(let x=0;x<layer.width;x++,i+=4){
    if(!a[i+3])continue;
    const u=x/h,v=y/h;
    const value=(a[i]+a[i+1]*2+a[i+2])/1020;
    const stripe=u*.78-v*(warm?1.13:.54);
    const band=Math.max(0,1-Math.abs(stripe-(warm?-.04:.19))*11);
    const muzzle=1/(1+22*((u-.205)**2+(v-.205)**2));
    const spec=band*band*.48+muzzle*.62+.17;
    const shine=(31+value*203)*spec;
    a[i]+=shine*(warm?1:.18);
    a[i+1]+=shine*(warm?.46:.72);
    a[i+2]+=shine*(warm?.12:1);
  }
  ctx.putImageData(pixels,0,0);
  return layer;
}

// Small in-world indicators. Coordinates are measured on the baked art in
// viewport units (720 high) and inherit the very same transform as the gun.
// Only the short strip or scope lens is redrawn, and only during recharge.
function indicator(display) {
  const ctx=display.getContext('2d');
  const regions=[null,[397,207,122,122],[276,184,194,77],[250,88,104,43]];
  let previous=-1,weapon=0;
  return (gun,progress)=>{
    const level=Math.round(progress*32);
    if(level===previous&&gun===weapon)return;
    weapon=gun;
    previous=level;
    display.hidden=level===32;
    if(display.hidden)return;
    const [x,y,w,h]=regions[gun];
    if(display.width!==2*w){
      display.width=w*2;
      display.height=h*2;
      Object.assign(display.style,{left:(36+x)/7.2+'vh',top:(23.73+y)/7.2+'vh',width:w/7.2+'vh',height:h/7.2+'vh'});
      ctx.setTransform(2,0,0,2,-2*x,-2*y);
    }
    ctx.clearRect(x,y,w,h);
    if(gun===1){
      // The recessed optic contracts, then lights up around the perimeter.
      ctx.save();
      ctx.translate(457,268);
      ctx.transform(1,0,-.08,1.12,0,0);
      ctx.lineWidth=3;
      ctx.strokeStyle='#e8acff';
      ctx.beginPath();ctx.arc(0,0,48,-Math.PI/2,Math.PI*(progress*2-.5));ctx.stroke();
      ctx.globalAlpha=1-progress;
      ctx.fillStyle='#9f63ff';
      ctx.beginPath();ctx.arc(0,0,6+32*progress,0,2*Math.PI);ctx.fill();
      ctx.restore();
    }else{
      // Charge from the far end toward the player. The strip is foreshortened.
      const count=gun===2?7:3;
      for(let i=0;i<count;i++){
        const t=i/(count-1);
        const z=gun===2?t*(.86+.14*t):t;
        const u=gun===2?335+89*z:279+42*z;
        const v=gun===2?204+44*z:101+14*z;
        const length=gun===2?28+5*z:18+3*z;
        ctx.fillStyle=i>=progress*count?'#10212b':i+1>progress*count?'#ffffff':gun===2?'#6af6ff':'#ff9929';
        ctx.beginPath();ctx.roundRect(u-length,v-3.5,length*2,7,3);ctx.fill();
      }
    }
  };
}

export function handLight(kit,images){
  const sets=[];
  for(let i=1;i<4;i++){
    const image=images['gun'+i];
    sets[i]=[image,reflection(image,false),reflection(image,true)];
  }
  const display=document.createElement('canvas'),update=indicator(display);
  let weapon=0;
  return (pose,eye,yaw,light)=>{
    const {gun,flash:kick}=pose;
    if(gun!==weapon){
      weapon=gun;
      kit.replaceChildren(...sets[gun],display);
    }
    update(gun,pose.charge);
    const [,ice,fire]=sets[gun],vault=Math.abs(eye.z)>37&&Math.abs(eye.x)<8;
    const fill=.5+.5*Math.cos(yaw*2.1+eye.x*.25);
    const [r,g,b]=light;
    const cool=(vault?.11:.24)+.22*fill+(b+.24*g)/350+kick*(gun===3?0:.37);
    const warm=(vault?.38:.1)+.2*(1-fill)+r/290+(gun===3?kick*.5:0);
    ice.style.opacity=Math.round(Math.min(.93,cool)*20)/20;
    fire.style.opacity=Math.round(Math.min(.9,warm)*20)/20;
  };
}
