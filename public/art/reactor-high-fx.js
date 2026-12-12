import * as T from 'three';
import {seeded} from './mesh.js';

// A periodic scalar field for the molten bath, arc chamber and rising vapor.
// No texture or particle uploads after initialization.
function turbulence(){
  const random=seeded(8443),size=256;
  const field=new Uint8Array(size*size);
  for(let i=0;i<size*size;i++)field[i]=random()*256;
  const t=new T.DataTexture(field,size,size,T.RedFormat);
  t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipMapLinearFilter;
  t.needsUpdate=true;
  return t;
}

export function furnaceEffects(parent){
  const random=seeded(105),clock={value:0},noise={value:turbulence()};
  const dust=[],lamps=[],quads=[],colors=[],index=[];
  function hot(core){
    return new T.ShaderMaterial({
      uniforms:{clock,noise},
      defines:{DISCHARGE:core?1:0},
      vertexShader:`
        varying vec3 pos;
        void main(){
          vec4 w=modelMatrix*vec4(position,1.);
          pos=w.xyz;
          gl_Position=projectionMatrix*viewMatrix*w;
        }`,
      fragmentShader:`
        uniform float clock;
        uniform sampler2D noise;
        varying vec3 pos;
        float grain(vec2 p){return texture2D(noise,p/256.).r;}
        float heat(vec2 p){
          float v=grain(p)*.52;
          v+=grain(p*2.17)*.28;
          v+=grain(p*4.43)*.14;
          v+=grain(p*9.42)*.06;
          return v;
        }
        void main(){
          #if DISCHARGE == 1
            // Two opposing currents, bent by the field inside the chamber.
            vec2 p=vec2(pos.x*2.+pos.z*1.72,pos.y*.68-clock*1.5);
            float a=heat(p+vec2(clock,0.));
            float b=heat(vec2(pos.z*4.-pos.x*1.38,pos.y)-vec2(clock*2.,clock*2.3)+a*3.);
            float loops=sin(4.8*pos.y-clock*6.+(a+b)*4.);
            float flux=pow(max(0.,b*.7+a*.38+.08*loops),2.);
            vec3 col=vec3(.94,.042,.002)+flux*vec3(3.22,.64,.012)+pow(flux,3.)*vec3(4.,2.,.82);
            col+=vec3(1.,.56,.33)*pow(abs(loops),48.)*.73;
          #else
            vec2 p=pos.xz*1.36;
            float a=heat(p+clock*vec2(.27,.35));
            float b=heat(p*2.1+clock*vec2(.1,-.17)+2.6*a);
            float slag=smoothstep(.12,.63,b-.22*a);
            float seam=1.-smoothstep(.001,.16,abs(a-b));
            vec3 col=mix(vec3(.085,.008,.002),vec3(1.6,.076,.001),slag)
              +pow(seam,3.)*vec3(1.34,.35,.023)*(.44+a);
          #endif
          gl_FragColor=vec4(col,1.);
        }`
    });
  }

  // Billboard data are shared across every lamp. Fog disks are centered
  // slightly outside their fittings and depth tested against the arena.
  function halo(x,y,z,r,h,c,power){
    const i=lamps.length/3,color=new T.Color(c).multiplyScalar(power);
    for(let j=0;j<4;j++){
      lamps.push(x,y,z);colors.push(color.r,color.g,color.b);
      quads.push((j&1)*2-1,(j>>1)*2-1,r,h);
    }
    index.push(i,i+1,i+2,i+1,i+3,i+2);
  }
  function sparks(x,y,z,spread,n,rise=1){
    for(let i=0;i<n;i++){
      const v=random()*6.28,r=spread*Math.sqrt(random());
      dust.push(x+r*Math.cos(v),y,z+r*Math.sin(v),random(),random(),rise);
    }
  }
  function assemble(){
    const geom=new T.BufferGeometry();
    geom.setAttribute('position',new T.Float32BufferAttribute(lamps,3));
    geom.setAttribute('corner',new T.Float32BufferAttribute(quads,4));
    geom.setAttribute('tint',new T.Float32BufferAttribute(colors,3));
    geom.setIndex(index);
    const options={transparent:true,depthWrite:false,blending:T.AdditiveBlending,uniforms:{clock,noise}};
    const haze=new T.Mesh(geom,new T.ShaderMaterial({
      ...options,
      vertexShader:`
      attribute vec4 corner;attribute vec3 tint;
      varying vec3 color;varying vec2 uv0;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        p.xy+=corner.xy*corner.zw;
        uv0=corner.xy;
        color=tint*smoothstep(.4,3.,-p.z);
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader:`
      varying vec3 color;varying vec2 uv0;
      void main(){
        float a=1.-min(1.,length(uv0));
        gl_FragColor=vec4(color,a*a);
      }`
    }));
    parent.add(haze);
    const ashGeom=new T.BufferGeometry();
    const data=new T.InterleavedBuffer(new Float32Array(dust),6);
    ashGeom.setAttribute('position',new T.InterleavedBufferAttribute(data,3,0));
    ashGeom.setAttribute('offset',new T.InterleavedBufferAttribute(data,3,3));
    const ash=new T.Points(ashGeom,new T.ShaderMaterial({
      ...options,
      vertexShader:`
        attribute vec3 offset;uniform float clock;varying vec3 color;
        void main(){
          float t=fract(clock*(.23+.48*offset.x)+offset.y);
          vec3 p=position;
          p.xz+=vec2(sin(clock+offset.x*17.),cos(clock+offset.y*14.))*t*.7;
          p.y+=offset.z*t*(3.+offset.x*4.7);
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
          float z=gl_Position.w;
          gl_PointSize=clamp((40.+offset.x*38.)/max(1.,z),1.,11.);
          float f=smoothstep(.4,2.,z)*(1.-smoothstep(25.,57.,z));
          color=mix(vec3(3.,1.09,.24),vec3(.48,.056,.001),t)*f*sin(3.14*t);
        }`,
      fragmentShader:`
        varying vec3 color;
        void main(){
          vec2 uv=gl_PointCoord*2.-1.;
          uv.x*=2.35;
          gl_FragColor=vec4(color,max(0.,1.-dot(uv,uv)));
        }`
    }));
    parent.add(ash);
    return (elapsed,dt,resolution)=>{
      clock.value=elapsed;
      ash.visible=resolution>.54;
      haze.visible=resolution>.58;
    };
  }
  return {hot,halo,sparks,assemble};
}
