// Bake a seamless equirectangular sky once, keeping the fragment cost off the GPU.
// node tools/nebula.mjs | ffmpeg -f rawvideo -pix_fmt rgb24 -s 4096x2048 -i - -frames:v 1 -q:v 2 -y public/art/nebula.jpg
import { writeSync } from 'node:fs';

const width = 4096, height = width / 2;
const row = Buffer.alloc(width * 3);
const lattice = new Float32Array(128 ** 3);
let seed = 1706;
for (let i = 0; i < lattice.length; i++) {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  lattice[i] = seed / 4294967296 - .5;
}
const smooth = t => t * t * (3 - 2 * t);
const mix = (a,b,t) => a + (b-a)*t;
const grid = (x,y,z) => lattice[(x&127) | ((y&127)<<7) | ((z&127)<<14)];
function noise(x,y,z) {
  const i=Math.floor(x), j=Math.floor(y), k=Math.floor(z);
  const a=smooth(x-i), b=smooth(y-j), c=smooth(z-k);
  return mix(
    mix(mix(grid(i,j,k),grid(i+1,j,k),a),mix(grid(i,j+1,k),grid(i+1,j+1,k),a),b),
    mix(mix(grid(i,j,k+1),grid(i+1,j,k+1),a),mix(grid(i,j+1,k+1),grid(i+1,j+1,k+1),a),b),c);
}
function dust(x,y,z) {
  let n=0, a=1;
  for(let i=0;i<9;i++,a*=.595) {
    n+=noise(x,y,z)*a;
    x=x*2.04+13; y=y*2.04+27; z=z*2.04-5;
  }
  return n;
}
for(let j=0;j<height;j++) {
  const phi=Math.PI*(j/height-.5), y=Math.sin(phi), r=Math.cos(phi);
  for(let i=0;i<width;i++) {
    const angle=2*Math.PI*i/width, x=-Math.cos(angle)*r, z=Math.sin(angle)*r;
    const warp=dust(x*4,y*4,z*4);
    const fine=dust(x*12+warp,y*12,z*12-warp);
    const ridge=y+.43*x-.13*z+.24*warp+.04*fine;
    const nebula=Math.exp(-ridge*ridge*10);
    const haze=Math.exp(-Math.abs(y+.07)*3.5);
    const core=Math.exp(-Math.abs(ridge)*13);
    const light=Math.max(.04,.68+.82*warp+fine);
    const veins=light*light*core;
    const clouds=nebula*light;
    const sunset=(.5-.5*x)**2;
    row[3*i]=Math.min(255,5+27*haze+clouds*(32+120*sunset)+veins*86);
    row[3*i+1]=Math.min(255,8+23*haze+clouds*29+veins*76);
    row[3*i+2]=Math.min(255,23+32*haze+clouds*(86-53*sunset)+veins*59);
  }
  writeSync(1,row);
}
