// Persistent impact decals. Project onto the collision faces and deck strips,
// never onto a camera-facing quad or the animated character meshes.
import * as T from 'three';
import {arenaFor} from '../../shared/arena.js';

const slots=40, vertices=48;
const clamp=x=>Math.max(0,Math.min(1,x));

// Bake one non-repeating soot mask, hot fissures and falloff. Rotate it for
// each shot. Mipmaps prevent small embers glittering across the bridge.
function burnMap(){
  const size=192, texels=new Uint8Array(size*size*4);
  let seed=51928;
  const random=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
  const grain=Float32Array.from({length:4096},()=>random()-.5);
  function noise(u,v){
    const x=Math.floor(u),y=Math.floor(v),dx=u-x,dy=v-y;
    const at=(i,j)=>grain[(i&63)+((j&63)<<6)];
    return (1-dy)*((1-dx)*at(x,y)+dx*at(x+1,y))+
      dy*((1-dx)*at(x,y+1)+dx*at(x+1,y+1));
  }
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const x=2*i/size-1,y=2*j/size-1,d=Math.hypot(x,y),a=Math.atan2(y,x);
    const grit=noise(x*27,y*27),warp=noise(x*6,y*6);
    const radius=d+warp*.17+grit*.086+random()*.031;
    const ray=noise(38*Math.cos(a),38*Math.sin(a));
    const soot=clamp((.93-radius)*1.8)*clamp((1-d)*5);
    const edge=clamp(1-Math.abs(radius-.34)*16)*clamp(.62+1.6*warp+grit);
    const fracture=clamp(ray*4-1.08+grit)*clamp(1-Math.abs(radius-.42)*3);
    const heat=clamp((.66-radius)*1.8);
    const k=(j*size+i)*4;
    texels[k]=255*clamp(soot*(1+ray*.7+grit*.39));
    texels[k+1]=255*clamp(edge+fracture);
    texels[k+2]=255*heat;
    texels[k+3]=255;
  }
  const map=new T.DataTexture(texels,size,size);
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}

// A concussive blast can scorch a nearby surface even without a direct hit.
// Rays need near-exact contact. A solid ray may also have hit a moving target.
function surface(x,y,z,range,{walls,groundY}){
  let face=null,dist=Infinity;
  const ground=groundY(x,z);
  if(Math.abs(y-ground)<=range)dist=Math.abs(y-ground);
  const pos={x,y,z};
  for(const wall of walls){
    if(x<wall.x0-range||x>wall.x1+range||z<wall.z0-range||z>wall.z1+range||
       y<wall.y0-range||y>wall.y1+range)continue;
    for(const [n,u,v] of [['x','z','y'],['y','x','z'],['z','x','y']]){
      if(pos[u]<wall[u+'0']||pos[u]>wall[u+'1']||pos[v]<wall[v+'0']||pos[v]>wall[v+'1'])continue;
      for(const sign of [-1,1]){
        const plane=wall[n+(sign<0?'0':'1')],gap=(pos[n]-plane)*sign;
        if(gap<-.02||gap>range||Math.abs(gap)>=dist)continue;
        dist=Math.abs(gap);
        face={n,u,v,plane,sign,wall};
      }
    }
  }
  return Number.isFinite(dist)?{face,pos,dist}:null;
}

// Clip the x/z footprint to the sloping trapezoids, including the open chasm.
function clip(poly,bound,sign){
  const result=[];
  let a=poly.at(-1);
  for(const b of poly){
    const inside=sign*(b[0]-bound)>=0;
    if(inside!==(sign*(a[0]-bound)>=0)){
      const f=(bound-a[0])/(b[0]-a[0]);
      result.push([bound,a[1]+f*(b[1]-a[1]),a[2]+f*(b[2]-a[2])]);
    }
    if(inside)result.push(b);
    a=b;
  }
  return result;
}

export function groundEffects(scene,layout=arenaFor()){
  const {terrainStrips}=layout;
  let cursor=0;
  const geometry=new T.BufferGeometry();
  const attr=(name,k)=>{
    const buffer=new T.BufferAttribute(new Float32Array(slots*vertices*k),k);
    geometry.setAttribute(name,buffer.setUsage(T.DynamicDrawUsage));
    return buffer;
  };
  const position=attr('position',3), uv=attr('uv',2), stamp=attr('stamp',2), tint=attr('tint',3);
  const clock={value:0};
  const material=new T.ShaderMaterial({
    uniforms:{charMap:{value:burnMap()},clock},
    transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-2,
    vertexShader:`
      uniform float clock;
      attribute vec2 stamp;
      attribute vec3 tint;
      varying vec2 coord;
      varying vec3 fire;
      varying float opacity;
      void main(){
        float age=clock-stamp.x;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        opacity=stamp.y*(1.-smoothstep(7.,10.,age))*(1.-smoothstep(45.,78.,gl_Position.w));
        if(age>=10.||stamp.y==0.)gl_Position=vec4(2.,2.,2.,1.);
        fire=tint*exp(-2.45*age);
        coord=uv;
      }`,
    fragmentShader:`
      uniform sampler2D charMap;
      varying vec2 coord;
      varying vec3 fire;
      varying float opacity;
      void main(){
        if(any(greaterThan(abs(coord-.5),vec2(.5))))discard;
        vec3 ash=texture2D(charMap,coord).rgb;
        vec3 color=vec3(.004,.003,.006)+fire*(ash.g*2.8+ash.b*.35);
        gl_FragColor=vec4(color,ash.r*.89*opacity);
      }`
  });
  const marks=new T.Mesh(geometry,material);
  marks.frustumCulled=false;
  marks.visible=false;
  marks.renderOrder=-2;
  scene.add(marks);
  let latest=-Infinity;

  function mark(e){
    const ray=e.kind==='beam'||e.kind==='sniper';
    const combo=e.kind==='combo';
    if(ray?!e.solid:!combo&&e.kind!=='blast')return;
    const range=ray?.024:combo?1.95:e.orb?.52:1.25;
    const hit=surface(ray?e.ex:e.x,ray?e.ey:e.y,ray?e.ez:e.z,range,layout);
    if(!hit)return;
    const {face,pos,dist}=hit;
    const u=face?.u||'x',v=face?.v||'z';
    const strength=1-.6*dist/range;
    const radius=(ray?(e.kind==='beam'?.32:.23):combo?1.78:e.orb?.72:1.26)*strength;
    const heat=new T.Color(combo?0x9e6bff:e.orb||e.kind==='beam'?0x45ceff:0xff6215);
    const angle=e.id*2.39996,c=.5*Math.cos(angle)/radius,s=.5*Math.sin(angle)/radius;
    const first=cursor*vertices;
    let next=first;
    function vertex([x,y,z]){
      const du=(u==='z'?z:x)-pos[u],dv=(v==='z'?z:y)-pos[v];
      position.setXYZ(next,x,y,z);
      uv.setXY(next,.5+c*du-s*dv,.5+s*du+c*dv);
      stamp.setXY(next,clock.value,strength);
      tint.setXYZ(next++,heat.r,heat.g,heat.b);
    }
    function polygon(poly){
      for(let j=2;j<poly.length&&next+3<=first+vertices;j++){
        vertex(poly[0]);vertex(poly[j-1]);vertex(poly[j]);
      }
    }
    if(face){
      const {n,wall,sign,plane}=face;
      const u0=Math.max(wall[u+'0'],pos[u]-radius),u1=Math.min(wall[u+'1'],pos[u]+radius);
      const v0=Math.max(wall[v+'0'],pos[v]-radius),v1=Math.min(wall[v+'1'],pos[v]+radius);
      const pt=(a,b)=>{
        const point={[n]:plane+.026*sign,[u]:a,[v]:b};
        return [point.x,point.y,point.z];
      };
      polygon([pt(u0,v0),pt(u1,v0),pt(u1,v1),pt(u0,v1)]);
    }else{
      for(const strip of terrainStrips)for(let i=1;i<strip.length;i++){
        const a=strip[i-1], b=strip[i];
        const low=Math.max(a.z,pos.z-radius),high=Math.min(b.z,pos.z+radius);
        if(high<=low)continue;
        const point=(key,z)=>{
          const t=(z-a.z)/(b.z-a.z);
          return [a[key]+t*(b[key]-a[key]),a.y+t*(b.y-a.y)+.008,z];
        };
        const poly=[point('left',low),point('left',high),point('right',high),point('right',low)];
        polygon(clip(clip(poly,pos.x-radius,1),pos.x+radius,-1));
      }
    }
    // Clear leftover triangles when a smaller mark replaces a clipped one.
    while(next<first+vertices)stamp.setXY(next++,0,0);
    for(const buffer of Object.values(geometry.attributes)){
      buffer.addUpdateRange(first*buffer.itemSize,vertices*buffer.itemSize);
      buffer.needsUpdate=true;
    }
    latest=clock.value;
    cursor=(cursor+1)%slots;
    marks.visible=true;
  }
  function step(dt){
    clock.value+=dt;
    marks.visible=clock.value-latest<10;
  }
  function reset(){
    clock.value=cursor=0;
    latest=-Infinity;
    marks.visible=false;
    stamp.array.fill(0);
    stamp.clearUpdateRanges();
    stamp.addUpdateRange(0,stamp.array.length);
    stamp.needsUpdate=true;
  }
  return {mark,step,reset};
}
