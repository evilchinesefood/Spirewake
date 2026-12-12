import * as T from 'three';
import {seeded} from './random.js';

// One bounded batch for all firing events, with space reserved for the local
// player so incoming crossfire cannot evict a just-fired burst. Distances and
// velocities are in world space. Only the width of a streak faces the camera.
export function barrelParticles(scene) {
  const capacity=384, reserved=96, clock={value:0};
  const geometry=new T.InstancedBufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute([0,-1,0,1,-1,0,1,1,0,0,1,0],3));
  geometry.setIndex([0,1,2,0,2,3]);
  function field(name,size){
    const attr=new T.InstancedBufferAttribute(new Float32Array(capacity*size),size);
    geometry.setAttribute(name,attr.setUsage(T.DynamicDrawUsage));
    return attr;
  }
  const start=field('source',3),speed=field('velocity',3),shade=field('tint',3);
  const spans=field('span',4),motion=field('flight',4);
  geometry.instanceCount=capacity;
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,blending:T.AdditiveBlending,
    uniforms:{clock,texel:{value:1/720}},
    vertexShader:`
      attribute vec3 source,velocity,tint;
      attribute vec4 span,flight;
      uniform float clock,texel;
      varying vec2 uv0;
      varying vec3 radiance;
      varying float cloud;
      vec3 path(float age){
        float travel=age/(1.+age*flight.y);
        return source+velocity*travel-vec3(0.,.5*flight.x*age*age,0.);
      }
      void main(){
        float age=clock-span.x;
        if(age<0.||age>=span.y){gl_Position=vec4(2.,2.,2.,1.);return;}
        float t=age/span.y;
        cloud=flight.z;
        vec3 head=(viewMatrix*vec4(path(age),1.)).xyz;
        vec3 tail=(viewMatrix*vec4(path(max(0.,age-span.w)),1.)).xyz;
        if(max(head.z,tail.z)>-.13){gl_Position=vec4(2.,2.,2.,1.);return;}
        vec2 axis=head.xy-tail.xy*(head.z/tail.z);
        float l=length(axis);
        axis=l<.0001?vec2(1.,0.):axis/l;
        vec2 side=vec2(-axis.y,axis.x);
        float unit=-head.z/projectionMatrix[1][1];
        float width=span.z;
        vec3 p=head;
        if(cloud>0.){
          width=min(width*(.52+1.25*t),.14*unit);
          p.xy+=(axis*(position.x*2.-1.)+side*position.y)*width;
        }else{
          width=clamp(width*(1.-.62*t),unit*texel*2.6,unit*.025);
          p=mix(tail,head,position.x);
          p.xy+=axis*(position.x-.5)*width*1.4+side*position.y*width;
        }
        uv0=position.xy;
        gl_Position=projectionMatrix*vec4(p,1.);
        float fade=(1.-t)*(1.-t);
        if(flight.w>0.){
          // Leave a clean window around the reticle even when moving or scoped.
          float r=length(p.xy)/unit;
          fade*=smoothstep(.052,.134,r);
        }
        radiance=tint*fade*smoothstep(.14,.43,-head.z);
      }`,
    fragmentShader:`
      varying vec2 uv0;
      varying vec3 radiance;
      varying float cloud;
      void main(){
        float u=uv0.x;
        float a;
        if(cloud>0.){
          vec2 p=vec2(u*2.-1.,uv0.y);
          float d=dot(p,p);
          a=pow(max(0.,1.-d),3.);
          a*=.77+.23*sin(p.x*10.+sin(p.y*8.+cloud*5.))*cos(p.y*7.+cloud);
        }else{
          float d=abs(uv0.y)/(.24+.76*u);
          float core=1.-smoothstep(.06,.32,d);
          float halo=1.-smoothstep(.08,1.,d);
          a=(.25*halo+core)*smoothstep(0.,.7,u)*(1.-smoothstep(.87,1.,u));
        }
        gl_FragColor=vec4(radiance,a);
      }`
  });
  const mesh=new T.Mesh(geometry,mat);
  mesh.frustumCulled=false;mesh.visible=false;mesh.renderOrder=3;
  scene.add(mesh);
  const dir=new T.Vector3(),side=new T.Vector3(),up=new T.Vector3();
  const v=new T.Vector3(),at=new T.Vector3(),tint=new T.Color();
  let local=0,remote=reserved,end=0,dirty=false;
  let localActive=false;
  function begin(dt,showHands){
    clock.value+=dt;
    // Switching to the scope or losing the local player must not magnify
    // near-camera flecks left over from the preceding shot.
    if(localActive&&!showHands){
      spans.array.fill(0,0,reserved*4);
      spans.needsUpdate=true;
      localActive=false;
    }
  }
  function emit(event,origin,direction,owner,own,quality) {
    if(own)localActive=true;
    const {kind}=event,rocket=kind==='rocket'||kind==='salvo';
    const orb=kind==='orb',sniper=kind==='sniper',salvo=kind==='salvo';
    dir.copy(direction).normalize();
    side.set(-dir.z,0,dir.x).normalize();
    if(side.lengthSq()<.01)side.set(1,0,0);
    up.crossVectors(side,dir);
    const rand=seeded(event.id*491+19);
    const scale=own?1:1.58;
    const budget=(own?1:.7)*(quality<.68?.56:1);
    const main=rocket?0xff6623:orb?0xb464ff:sniper?0xffc163:0x36d4ff;
    const accent=rocket?0xffd082:orb?0x60adff:sniper?0xab77ff:0xa9f6ff;
    function eject(color,intensity,width,life,trail,gravity,drag,cloud=0){
      let i;
      if(own){i=local;local=(local+1)%reserved;}
      else {i=remote;if(++remote===capacity)remote=reserved;}
      // Inherit the player's velocity on release, then separate under drag.
      v.multiplyScalar(scale);
      v.x+=owner.vx;v.y+=owner.vy;v.z+=owner.vz;
      start.setXYZ(i,at.x,at.y,at.z);
      speed.setXYZ(i,v.x,v.y,v.z);
      tint.set(color).multiplyScalar(intensity);
      shade.setXYZ(i,tint.r,tint.g,tint.b);
      spans.setXYZW(i,clock.value-.016,life,width*scale,trail);
      motion.setXYZW(i,gravity,drag,cloud,own?1:0);
      end=Math.max(end,clock.value+life);dirty=true;
    }
    // A forward fan along the tracer and shorter spokes around the barrel lip.
    // The three hotter jets of a salvo diverge with the projectile spread.
    const count=Math.ceil(budget*(salvo?42:rocket?34:sniper?20:29));
    for(let j=0;j<count;j++){
      const angle=j*2.39996+rand()*.64;
      const x=Math.cos(angle),y=Math.sin(angle);
      const rim=j%3===0,reach=rim?.75+rand()*2.3:4+rand()*(sniper?16:8);
      const radial=(rim?2.7:1.4)+rand()*(sniper?1.8:rocket?4.4:3.4);
      const lane=salvo?(j%3-1)*.13:0;
      at.copy(origin).addScaledVector(dir,rand()*.065);
      v.copy(dir).multiplyScalar(reach).addScaledVector(side,radial*x+reach*lane).addScaledVector(up,radial*y);
      eject(j%4?main:accent,2.2+rand()*2.8,.004+rand()*.008,
        (rocket?.24:.15)+rand()*.17,.012+rand()*.036,rocket?11:3,1.8+rand()*3);
    }
    // An expanding collar of ionized flecks for the alternate Shock discharge.
    if(orb)for(let j=0;j<20;j++){
      const a=j*Math.PI/10;
      at.copy(origin);
      v.copy(dir).multiplyScalar(6.4).addScaledVector(side,Math.cos(a)*3.85).addScaledVector(up,Math.sin(a)*3.85);
      eject(j%4?main:accent,3.7,.009,.234,.012,0,2.1);
    }
    // Softer lobes cool behind the streaks, then drift upward as dim wisps.
    const wisps=Math.ceil(budget*(rocket?13:sniper?4:7));
    for(let j=0;j<wisps;j++){
      const hot=j%3!==0;
      at.copy(origin).addScaledVector(dir,rand()*.1);
      v.copy(dir).multiplyScalar(hot?2+rand()*4:.48+rand())
        .addScaledVector(side,(rand()-.5)*2).addScaledVector(up,rand()*2-.5);
      eject(hot?main:accent,hot?(rocket?.97:.45):.13,(rocket?.126:.071)*(.7+rand()*.69),
        hot?.17:.43,0,-1.7,3,rand()+.1);
    }
  }
  function flush(height){
    if(dirty){
      for(const attr of [start,speed,shade,spans,motion])attr.needsUpdate=true;
      dirty=false;
    }
    mat.uniforms.texel.value=1/height;
    mesh.visible=clock.value<end;
  }
  function reset(){
    spans.array.fill(0);dirty=true;localActive=false;
    mesh.visible=false;clock.value=end=local=0;remote=reserved;
  }
  return {begin,emit,flush,reset};
}
