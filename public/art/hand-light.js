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

export function handLight(kit,images){
  const sets=[];
  for(let i=1;i<4;i++){
    const image=images['gun'+i];
    sets[i]=[image,reflection(image,false),reflection(image,true)];
  }
  const flash=document.createElement('div');
  let weapon=0;
  return (gun,kick,eye,yaw,light)=>{
    if(gun!==weapon){
      weapon=gun;
      kit.replaceChildren(...sets[gun],flash);
      flash.style.color=['','#cc99ff','#42eaff','#ff872c'][gun];
    }
    const [,ice,fire]=sets[gun],vault=Math.abs(eye.z)>37&&Math.abs(eye.x)<8;
    const fill=.5+.5*Math.cos(yaw*2.1+eye.x*.25);
    const [r,g,b]=light;
    const cool=(vault?.11:.24)+.22*fill+(b+.24*g)/350+kick*(gun===3?0:.37);
    const warm=(vault?.38:.1)+.2*(1-fill)+r/290+(gun===3?kick*.5:0);
    ice.style.opacity=Math.round(Math.min(.93,cool)*20)/20;
    fire.style.opacity=Math.round(Math.min(.9,warm)*20)/20;
    flash.style.opacity=kick<.02?0:kick;
  };
}
