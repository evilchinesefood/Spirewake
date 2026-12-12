import * as T from 'three';
import {seeded} from './mesh.js';

// Recessed deck panels with a separate height pass for grazing light.
export function plating() {
  const random = seeded(4739);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 1024;
  const ctx = canvas.getContext('2d');
  const rect = (x,y,w,h,color) => {
    ctx.fillStyle = color;
    ctx.fillRect(x,y,w,h);
  };
  function panel(x,y,w,h,value) {
    const cut=18;
    ctx.save();
    ctx.translate(x,y);
    ctx.beginPath();
    ctx.moveTo(cut,4); ctx.lineTo(w-cut,4); ctx.lineTo(w-4,cut);
    ctx.lineTo(w-4,h-cut); ctx.lineTo(w-cut,h-4); ctx.lineTo(cut,h-4);
    ctx.lineTo(4,h-cut); ctx.lineTo(4,cut); ctx.closePath();
    ctx.clip();
    rect(0,0,w,h,'#c5cbd1');
    rect(6,7,w-12,h-10,'rgb('+[value-9,value,value+13]+')');
    ctx.strokeStyle='#172027';ctx.lineWidth=2;ctx.stroke();
    for (const u of [21,w-21]) for(const v of [22,h-22]) {
      ctx.fillStyle='#202533';ctx.beginPath();ctx.arc(u,v,6,0,7);ctx.fill();
      rect(u-3,v-3,6,5,'#788393');
    }
    if (h>180) {
      for(const u of [39,w-44]) {
        rect(u,8,5,h-12,'#ffffff26');
        rect(u,9,3,h-12,'#141d35aa');
      }
    }
    ctx.restore();
  }
  rect(0,0,1024,1024,'#101421');
  for (let i=0;i<2;i++) {
    const x=i*512;
    panel(x,0,384,512,114-i*8);
    panel(x,512,384,512,94+i*12);
    for (const y of [0,512]) {
      panel(x+384,y,128,512,84);
      for(let j=0;j<19;j++) {
        rect(x+402,y+56+j*22,92,14,'#0c111d');
        rect(x+402,y+70+j*22,92,2,'#9ba5aa');
      }
      rect(x+133,y+13,117,9,'#1c2330');
      rect(x+156,y+14,70,4,'#060d19');
    }
  }
  const texture = source => {
    const map = new T.CanvasTexture(source);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.anisotropy=8;
    return map;
  };
  const height = canvas.cloneNode();
  height.getContext('2d').drawImage(canvas,0,0);
  for(let i=0;i<16000;i++) {
    rect(random()*1024,random()*1024,random()*10,random()*1.6,i%2?'#05071322':'#faf6ed16');
  }
  for(let i=0;i<240;i++){
    const x=random()*1024,y=random()*1024,r=random()*110+10;
    const g=ctx.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,'#100e1626');g.addColorStop(1,'#100e1600');
    rect(x-r,y-r,r*2,r*2,g);
  }
  ctx.font='bold 22px monospace';
  ctx.fillStyle='#e7e3d38a';
  ctx.fillText('TS  //  04',70,462);
  for (let i=0;i<12;i++) rect(70+i*8,471,2+random()*4,10,'#d1d8dd80');
  const map = texture(canvas);
  map.colorSpace=T.SRGBColorSpace;
  return new T.MeshStandardMaterial({map,bumpMap:texture(height),bumpScale:.028,
    vertexColors:true,metalness:.38,roughness:.48,side:T.DoubleSide});
}
