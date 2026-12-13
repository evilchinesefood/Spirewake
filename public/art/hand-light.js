import {kitLayout} from './baked/kit-layout.js';

// The glove and fixed casing retain their full image resolution. Only
// the broad reflections need resampling, once, when the kit is loaded.
function reflections(image){
  const h=540,w=h*1.1,height=h*.7;
  const layers=[];
  for(let i=0;i<2;i++){
    const layer=document.createElement('canvas');
    layer.width=w;layer.height=height;
    const ctx=layer.getContext('2d');
    ctx.drawImage(image,0,0,w,height);
    const pixels=ctx.getImageData(0,0,w,height),a=pixels.data;
    const warm=i===1;
    for(let y=0,n=0;y<height;y++)for(let x=0;x<w;x++,n+=4){
      if(!a[n+3])continue;
      const u=x/h-.1,v=y/h-.1;
      const value=(a[n]+a[n+1]*2+a[n+2])/1020;
      const stripe=u*.78-v*(warm?1.13:.54);
      const band=Math.max(0,1-Math.abs(stripe-(warm?-.04:.19))*11);
      const muzzle=1/(1+22*((u-.149)**2+(v-.184)**2));
      const spec=band*band*.48+muzzle*.68+.15;
      const shine=(31+value*203)*spec;
      a[n]+=shine*(warm?1:.18);
      a[n+1]+=shine*(warm?.46:.72);
      a[n+2]+=shine*(warm?.12:1);
    }
    ctx.putImageData(pixels,0,0);
    layers.push(layer);
  }
  return layers;
}

function position(item,x,y,w,h){
  const vh=100/kitLayout.height;
  Object.assign(item.style,{left:x*vh+'vh',top:y*vh+'vh',width:w*vh+'vh',height:h*vh+'vh'});
}

// Each tile is the same moving geometry used in High, depth-tested
// against the stationary parts by the exporter. Slide the existing image
// behind a clipping window only on a new frame, without a canvas upload.
function actionLayer(gun,sheet){
  const clip=document.createElement('div');
  clip.className='cycle-layer';
  position(clip,...kitLayout.guns[gun].region);
  const {cols,rows}=kitLayout;
  sheet.style.width=cols*100+'%';
  sheet.style.height=rows*100+'%';
  clip.append(sheet);
  let last=-1;
  return {clip,advance(phase){
    const frame=Math.round(phase*(cols*rows-1));
    if(last!==frame){
      last=frame;
      sheet.style.transform='translate3d('+(-100*(frame%cols)/cols)+'%,'+(-100*Math.floor(frame/cols)/rows)+'%,0)';
    }
    return frame;
  }};
}

// Size the small overlay from the exported markings. A different hand
// angle can otherwise cut off a charge lamp or the moving lens outline.
const areas=kitLayout.guns.map(gun=>{
  if(!gun)return null;
  const points=gun.meter.flat();
  for(const [x,y,right] of gun.centers){
    const radius=(right-x)*1.1;
    points.push([x-radius,y-radius],[x+radius,y+radius]);
  }
  const xs=points.map(p=>p[0]),ys=points.map(p=>p[1]);
  const x=Math.floor(Math.min(...xs))-3,y=Math.floor(Math.min(...ys))-3;
  return [x,y,Math.ceil(Math.max(...xs))-x+3,Math.ceil(Math.max(...ys))-y+3];
});

function indicator(display){
  const ctx=display.getContext('2d');
  let last=-1,weapon=0,stop=-1,sized=0;
  return (gun,progress,frame)=>{
    const level=Math.round(progress*36);
    if(level===last&&gun===weapon&&(gun!==1||frame===stop||level===36))return;
    last=level;stop=frame;weapon=gun;
    if(display.hidden!==(level===36))display.hidden=level===36;
    if(display.hidden)return;
    const [x,y,w,h]=areas[gun];
    if(sized!==gun){
      sized=gun;
      display.width=w;display.height=h;
      position(display,x,y,w,h);
      ctx.translate(-x,-y);
    }
    ctx.clearRect(x,y,w,h);
    const {centers,meter}=kitLayout.guns[gun];
    if(gun===1){
      // Track the actual lens center and projected radius during travel.
      const [u,v,right]=centers[frame],r=right-u;
      ctx.save();
      ctx.translate(u,v);
      ctx.transform(1,0,-.066,1.1,0,0);
      ctx.lineWidth=3;
      ctx.strokeStyle='#ffbc65';
      ctx.beginPath();ctx.arc(0,0,r*.86,-Math.PI/2,Math.PI*(progress*2-.5));ctx.stroke();
      ctx.globalAlpha=.78*(1-progress);
      ctx.strokeStyle='#c2a4ff';
      ctx.beginPath();ctx.arc(0,0,r*(1-progress)*.59,0,Math.PI*2);ctx.stroke();
      ctx.restore();
    }else{
      ctx.lineJoin='round';
      ctx.lineWidth=1.4;
      const filled=progress*meter.length;
      for(let i=0;i<meter.length;i++){
        const cell=meter[meter.length-1-i];
        ctx.fillStyle=ctx.strokeStyle=i>=filled?'#10212b':i+1>filled?'#ffffff':gun===2?'#6af6ff':'#ff7429';
        ctx.beginPath();
        for(const [x,y] of cell)ctx.lineTo(x,y);
        ctx.closePath();ctx.fill();ctx.stroke();
      }
    }
  };
}

export function handLight(kit,images){
  const sets=[],slides=[];
  for(let i=1;i<4;i++){
    const image=images['gun'+i];
    slides[i]=actionLayer(i,images['cycle'+i]);
    sets[i]=[image,...reflections(image),slides[i].clip];
  }
  const display=document.createElement('canvas'),update=indicator(display);
  let weapon=0,blue=-1,red=-1;
  return (pose,eye,yaw,light)=>{
    const {gun,flash:kick}=pose;
    if(gun!==weapon){
      weapon=gun;blue=red=-1;
      kit.replaceChildren(...sets[gun],display);
    }
    const frame=slides[gun].advance(gun===3?pose.rotation:pose.slide);
    update(gun,pose.charge,frame);
    const [,ice,fire]=sets[gun],vault=Math.abs(eye.z)>37&&Math.abs(eye.x)<8;
    const fill=.5+.5*Math.cos(yaw*2.1+eye.x*.25);
    const [r,g,b]=light;
    const cool=(vault?.11:.24)+.22*fill+(b+.24*g)/350+kick*(gun===3?0:.37);
    const warm=(vault?.38:.1)+.2*(1-fill)+r/290+(gun===3?kick*.5:0);
    const a=Math.round(Math.min(.93,cool)*20),c=Math.round(Math.min(.9,warm)*20);
    if(blue!==a){blue=a;ice.style.opacity=a/20;}
    if(red!==c){red=c;fire.style.opacity=c/20;}
  };
}
