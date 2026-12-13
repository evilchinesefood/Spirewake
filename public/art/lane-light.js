// Painted once into each deck atlas in world metres. Break reflections along
// plate seams and rivets, leaving the middle of the lane clear for pickups.
import {seeded} from './random.js';

export function laneLight(ctx,reactor) {
  const rand=seeded(412);
  const paint=(x,z,w,h,color)=>{
    ctx.fillStyle=color;
    ctx.fillRect(x,z,w,h);
  };
  for(const end of [-1,1])for(const side of [-1,1]){
    ctx.save();
    ctx.scale(side,end);
    const team=end===1?'#ff4f2f':'#29baff';
    const extent=reactor?24:36;
    const center=reactor?9.1:9.3;
    for(const edge of [-1,1]){
      const x=center+edge*1.72;
      paint(x-.088,0,.176,extent,'#02070aa1');
      paint(x-.09,0,.041,extent,'#ffedce83');
      for(let z=0;z<extent;z+=3){
        const tone=z%6?team:'#ffce7c';
        paint(x-.052,z+.15,.104,1.95,'#758292a6');
        paint(x-.052,z+.27,.104,1.64,'#0b1018c9');
        paint(x-.052,z+2.28,.104,.48,tone);
        paint(x-.03,z+2.28,.059,.48,'#fffbd5ea');
        paint(x-edge*.26,z+.09,.09,.12,'#080d16c0');
        paint(x-edge*.26,z+.19,.09,.038,'#bdcfdec9');
        const glow=ctx.createLinearGradient(x-.68,0,x+.68,0);
        glow.addColorStop(0,tone+'00');
        glow.addColorStop(.5,tone+'65');
        glow.addColorStop(1,tone+'00');
        paint(x-.68,z+2.11,1.36,.79,glow);
      }
    }
    for(let z=0;z<extent;z+=3){
      paint(center-1.66,z,3.32,.065,'#050611a6');
      paint(center-1.66,z+.065,3.32,.04,'#b0cad879');
    }
    ctx.globalCompositeOperation='screen';
    for(const z of reactor?[6,11,18,23]:[3,10,17,25,33]){
      const x=center+(rand()-.5)*2.4;
      const tint=z<8&&reactor?'#ff813b':(z%2?'#85dfff':'#ffd1a0');
      ctx.save();ctx.translate(x,z);ctx.scale(1.1,3.8);
      const wash=ctx.createRadialGradient(0,0,0,0,0,1);
      wash.addColorStop(0,tint+'5b');wash.addColorStop(.35,tint+'24');wash.addColorStop(1,tint+'00');
      paint(-1,-1,2,2,wash);
      ctx.restore();
      for(let i=0;i<58;i++){
        const dz=rand()*5-2.5;
        paint(x+(rand()-.5)*(.4+Math.abs(dz)*.36),z+dz,.04+rand()*.29,.028+rand()*.036,tint+'50');
      }
    }
    ctx.restore();
  }
}
