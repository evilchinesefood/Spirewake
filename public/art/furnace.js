import * as T from 'three';
import {platforms} from '../../shared/arena.js';
import {seeded,teamColors} from './mesh.js';

export const shock=0x47cfff, ion=0xb56dff, fire=0xff702b;

// A constant number of light slots keeps Three's material variants stable.
// Rank contributions by power and range, with a bonus for sources in view.
export function lighting(scene,handScene,camera) {
  const practical=[new T.PointLight(),new T.PointLight()];
  const transient=Array.from({length:4},()=>new T.PointLight());
  const reflection=new T.PointLight(0xffffff,0,1.8);
  reflection.position.set(-.32,.34,-.84);
  handScene.add(reflection);
  scene.add(...practical,...transient);
  const forward=new T.Vector3(), inverse=new T.Quaternion();
  let budget=4;
  function begin(resolution){
    budget=resolution>.75?4:2;
    camera.getWorldDirection(forward);
    for(const light of practical)light.intensity=light.userData.score=0;
    for(const light of transient)light.intensity=light.userData.score=0;
  }
  function offer(point,color,power,reach,fixed=false){
    if(power<.015)return;
    const p=camera.position;
    const x=point.x-p.x,y=point.y-p.y,z=point.z-p.z;
    const d=x*x+y*y+z*z;
    if(d>42*42)return;
    const facing=x*forward.x+y*forward.y+z*forward.z;
    if(facing < -reach)return;
    const score=power/(4+d)*(facing<0?.72:1);
    const list=fixed?practical:transient;
    const count=fixed?practical.length:budget;
    let slot=list[0];
    for(let i=1;i<count;i++)if(list[i].userData.score<slot.userData.score)slot=list[i];
    if(slot.userData.score>=score)return;
    slot.userData.score=score;
    slot.color.set(color);
    slot.position.copy(point);
    slot.distance=reach;
    slot.intensity=power;
  }
  function finish(){
    let best=0;
    inverse.copy(camera.quaternion).invert();
    for(const list of [practical,transient])for(const light of list){
      if(light.userData.score>best){
        best=light.userData.score;
        reflection.color.copy(light.color);
        reflection.position.copy(light.position).sub(camera.position)
          .applyQuaternion(inverse).normalize().multiplyScalar(.62);
        reflection.position.z-=.52;
      }
    }
    reflection.intensity=Math.min(1.32,best*.83);
  }
  return {offer,begin,finish};
}

// Assembled at load time. All dust shares a single draw, regardless of
// visibility. A second additive draw contains the practical shafts and vent fog.
export function atmosphere(scene){
  const random=seeded(384),clock={value:0};
  const colors=[],particles=[],attributes=[];
  function grain(x,y,z,c,r,s){
    particles.push(x,y,z);
    attributes.push(r,s,random()*6.28);
    new T.Color(c).toArray(colors,colors.length);
  }
  const positions=[],radii=[],tints=[],index=[];
  function shaft(x,y,z,r,length,color,energy){
    const i=positions.length/3;
    for(let j=0;j<4;j++){
      positions.push(x,y,z);
      radii.push(j&1?1:-1,j>>1,r,length);
      new T.Color(color).multiplyScalar(energy).toArray(tints,tints.length);
    }
    index.push(i,i+1,i+2,i+1,i+3,i+2);
  }
  for(let i=0;i<1050;i++){
    const warm=random()<.22;
    grain(random()*32-16,random()*14,random()*100-50,warm?0xffb067:0x9acff3,.6+random()*1.2,.2+random()*.25);
  }
  for(const side of [-1,1])for(const bank of [-1,1]){
    const tint=teamColors[bank>0?0:1].signal;
    for(const z of [40.65,45,49.35])shaft(side*6.4,5.68,z*bank,1.72,5.7,0xffae60,.21);
    shaft(side*4.1,5.34,37.32*bank,1.38,5.52,tint,.22);
    shaft(side*10.75,13.57,13*bank,3.38,12.15,0xffc398,.13);
    for(let i=0;i<50;i++){
      grain(side*(10.75+(random()-.5)*1.65),random()*5.6+6,
        (13+random()*3-1.5)*bank,0xffb05c,1.1+random()*1.5,2.8+random()*3.2);
    }
  }
  for(const p of platforms)if(!p.pillar)shaft(p.x,p.y-1.28,p.z,2.68,6,0x40ccff,.236);
  const geom=new T.BufferGeometry();
  geom.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  geom.setAttribute('bounds',new T.Float32BufferAttribute(radii,4));
  geom.setAttribute('tint',new T.Float32BufferAttribute(tints,3));
  geom.setIndex(index);
  const opts={uniforms:{clock},transparent:true,depthWrite:false,blending:T.AdditiveBlending};
  const shafts=new T.Mesh(geom,new T.ShaderMaterial({...opts,side:T.DoubleSide,
    vertexShader:`attribute vec4 bounds;
      attribute vec3 tint;varying vec2 v;varying vec3 c;
      void main(){
        v=bounds.xy;c=tint;
        vec3 p=position-vec3(0.,v.y*bounds.w,0.);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        eye.x+=v.x*bounds.z*mix(.20,1.,v.y);
        gl_Position=projectionMatrix*eye;
        c*=smoothstep(1.,5.,-eye.z)*(1.-smoothstep(37.,75.,-eye.z));
      }`,
    fragmentShader:`varying vec2 v;varying vec3 c;uniform float clock;
      void main(){
        float a=1.-smoothstep(.04,1.,abs(v.x));
        float shafts=.9+.1*sin(34.*v.x+1.8*v.y+clock*.57);
        float fade=(1.-v.y)*(1.-v.y)*smoothstep(0.,.13,v.y);
        gl_FragColor=vec4(c,a*a*fade*shafts);
      }`
  }));
  shafts.material.forceSinglePass=true;
  shafts.frustumCulled=false;scene.add(shafts);
  const specks=new T.BufferGeometry();
  specks.setAttribute('position',new T.Float32BufferAttribute(particles,3));
  specks.setAttribute('drift',new T.Float32BufferAttribute(attributes,3));
  specks.setAttribute('tint',new T.Float32BufferAttribute(colors,3));
  const dust=new T.Points(specks,new T.ShaderMaterial({...opts,
    vertexShader:`attribute vec3 drift,tint;uniform float clock;varying vec3 c;
      void main(){
        vec3 p=position;
        bool sparks=drift.y>1.;
        float t=clock*.42+drift.z;
        float a=fract(clock*drift.y*.17+drift.z);
        p.y+=(.5-a)*6.;
        p.xz+=vec2(sin(t),cos(t*1.32))*.59;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        float d=gl_Position.w;
        gl_PointSize=clamp(drift.x*20./max(.5,d),1.,sparks?7.:3.2);
        float falloff=smoothstep(.7,3.,d)*(1.-smoothstep(18.,48.,d));
        c=tint*falloff*sin(3.14159*a)*(sparks?1.7:.37);
      }`,
    fragmentShader:`varying vec3 c;
      void main(){
        vec2 uv=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(c,max(0.,1.-dot(uv,uv)));
      }`
  }));
  scene.add(dust);
  return (elapsed,resolution)=>{
    clock.value=elapsed;
    dust.visible=resolution>.55;
    shafts.visible=resolution>.62;
  };
}
