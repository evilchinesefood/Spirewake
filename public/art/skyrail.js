import * as T from 'three';
import {platforms, anchors, supplies} from '../../shared/arena.js';
import {box, cyl, mesh, glow, finish, batch, strut, seeded} from './mesh.js';
import {structure} from './foundry.js';
import {weapon,medkit} from './figures.js';

export const colors={rocket:0xff772e,sniper:0x9e88ff,health:0x37ffac};
const gold=0xffc45d;
const dark=0x182133;
const steel=0x65738a;
const ring=new T.TorusGeometry(.63,.048,10,52);
const wire=new T.CylinderGeometry(.036,.036,1,6);
const up=new T.Vector3(0,1,0);

function causeways(scene) {
  const g=new T.Group();
  for(const w of platforms) {
    const {x,y,z}=w, width=w.x1-w.x0, length=w.z1-w.z0;
    box(g,x,y-.38,z,width,.48,length,dark);
    box(g,x,y-.14,z,width,.095,length,gold,true);
    box(g,x,y-.05,z,width,.095,length,steel);
    for(let j=0;j<4;j++)box(g,x,y+.002,z+length*((j+.5)/4-.5),width-.44,.015,length/4-.05,0x303d58);
    if(w.pillar)box(g,x,y/2-2,z,width-.16,y+3.2,length-.13,dark);
    for(const side of [-1,1]){
      box(g,x+side*(width/2-.34),y+.015,z,.09,.02,length-.5,gold,true);
      for(let j=0;j<6;j++){
        const a=z+length*((j+.5)/6-.5);
        box(g,x+side*width/2,y-.31,a,.16,.62,.31,steel);
      }
      if (w.pillar) {
        for(let j=0;j<4;j++)box(g,x+side*width/2,y*.5,z+(j-1.5)*.54,.08,y-.98,.12,gold,true);
        for(let j=0;j<3;j++) {
          const h=(j+.5)*.96;
          for(const d of [-1,1]) strut(g,[x+d*1,h,z+side*length/2],[x,h+.57,z+side*length/2],.16,.1,gold,true);
        }
      }
    }
    if(!w.pillar) {
      cyl(g,x,y-.88,z,1.7,.91,.61,dark,28);
      cyl(g,x,y-1.22,z,1.07,.78,.18,0x57eaff,12,true);
      glow(scene,0x48dafc,5,.68).position.set(x,y-1.43,z);
    }
  }
  for(const item of supplies) {
    const {x,y,z,kind}=item;
    cyl(g,x,y+.054,z,1.16,1.28,.12,dark,28);
    cyl(g,x,y+.13,z,1.13,1.14,.052,colors[kind],28,true);
    cyl(g,x,y+.178,z,.94,1.07,.07,steel,28);
    cyl(g,x,y+.219,z,.88,.9,.026,dark,28);
    const circle=mesh(g,ring,finish(colors[kind],true),x,y+.245,z);
    circle.rotation.x=Math.PI/2;
  }
  scene.add(batch(g,structure,.25));
}

// One additive draw for all hot debris, contrails, suit exhaust and pickup motes.
function particles(scene) {
  const count=960;
  const positions=new Float32Array(count*3), tint=new Float32Array(count*3);
  const life=new Float32Array(count), velocities=new Float32Array(count*3);
  let cursor=0;
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.BufferAttribute(positions,3));
  geometry.setAttribute('color',new T.BufferAttribute(tint,3));
  geometry.setAttribute('life',new T.BufferAttribute(life,1));
  const material=new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`attribute float life; attribute vec3 color; varying vec4 light;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_PointSize=clamp(96.*life/gl_Position.w,1.,26.);
        light=vec4(color,life);
      }`,
    fragmentShader:`varying vec4 light;
      void main(){float b=max(0.,1.-2.*length(gl_PointCoord-.5)); gl_FragColor=vec4(light.rgb,b*light.a);}`
  });
  const points=new T.Points(geometry,material);
  points.frustumCulled=false;
  scene.add(points);
  const rand=seeded(230), paint=new T.Color();
  function emit(x,y,z,color,n,kick,bias=0){
    paint.set(color);
    for(let j=0;j<n;j++){
      cursor=(cursor+1)%count;
      const i=cursor*3;
      positions[i]=x; positions[i+1]=y; positions[i+2]=z;
      velocities[i]=(rand()-.5)*kick; velocities[i+1]=bias+(rand()-.5)*kick; velocities[i+2]=(rand()-.5)*kick;
      paint.toArray(tint,i);
      life[cursor]=.55+.45*rand();
    }
  }
  function step(dt){
    for(let j=0;j<count;j++)if(life[j]>0){
      const i=j*3;
      velocities[i+1]-=dt*9;
      for(let k=0;k<3;k++)positions[i+k]+=velocities[i+k]*dt;
      life[j]=Math.max(0,life[j]-dt*2.2);
    }
    for(const attr of Object.values(geometry.attributes))attr.needsUpdate=true;
  }
  return {emit,step};
}

export function skyrail(arena,scene){
  causeways(arena);
  const fx=particles(scene);
  const markers=anchors.map(a=>{
    const g=new T.Group();
    g.position.copy(a);
    mesh(g,ring,finish(gold,true));
    const dot=mesh(g,new T.OctahedronGeometry(.18),finish(0xffefad,true));
    dot.rotation.z=.3;
    glow(g,gold,2.45,.44);
    scene.add(g);
    return g;
  });
  // Small distant drops use the same prelit silhouette as Fast. Switch back
  // to the rotating mesh before a player approaches or zooms in.
  const silhouettes={};
  for(const [kind,file] of Object.entries({health:'supply',sniper:'drop1',rocket:'drop3'})){
    const map=new T.TextureLoader().load('/art/baked/'+file+'.webp');
    map.colorSpace=T.SRGBColorSpace;
    silhouettes[kind]=new T.SpriteMaterial({map,alphaTest:.36,transparent:false});
  }
  const caseModel=medkit();
  const loot=supplies.map(({kind,x,y,z})=>{
    const root=new T.Group();
    root.position.set(x,y,z);
    let model;
    if(kind==='health'){
      model=caseModel.clone();
    } else {
      model=weapon(kind==='rocket'?3:1);
      model.scale.setScalar(1.48);
      model.position.z=kind==='rocket'?.385:.594;
    }
    const pivot=new T.Group();
    root.add(pivot);
    pivot.add(model);
    const distant=new T.Sprite(silhouettes[kind]);
    distant.scale.set(2.5,1.25,1);
    root.add(distant);
    glow(pivot,colors[kind],2.8,.53);
    // Light shaft with soft sides and a falloff towards the top.
    const beam=new T.ShaderMaterial({
      uniforms:{tint:{value:new T.Color(colors[kind])}},
      transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
      vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec2 v;uniform vec3 tint;void main(){ gl_FragColor=vec4(tint,.38*pow(1.-v.y,2.)*sin(v.x*3.14159));}'
    });
    const shaft=mesh(root,new T.PlaneGeometry(2.35,4),beam,0,2.2,0);
    scene.add(root);
    return {root,pivot,model,distant,shaft};
  });
  const ropes=Array.from({length:8},()=>mesh(scene,wire,finish(gold,true)));
  const lastBounce=new Map();
  let tick=0;
  function draw(state,view,camera,me,time,dt,soldiers){
    tick+=dt;
    const pulse=tick>=1/35;
    if(pulse)tick=0;
    for(const m of markers)m.quaternion.copy(camera.quaternion);
    loot.forEach(({root,pivot,model,distant,shaft},i)=>{
      root.visible=state?.pickups[i].available??true;
      pivot.position.y=1.17+.11*Math.sin(time*3+i);
      const threshold=(view.zoom?75:23)+(distant.visible?0:3);
      distant.visible=!!distant.material.map.image && camera.position.distanceToSquared(root.position)>threshold**2;
      distant.position.y=pivot.position.y;
      model.visible=!distant.visible;
      pivot.rotation.y=supplies[i].kind==='health'?time*.86:1.57+time*1.12;
      shaft.rotation.y=camera.rotation.y;
      if(root.visible && pulse && (i+Math.floor(time*35))%6===0){
        const {x,y,z,kind}=supplies[i];
        fx.emit(x+.57*Math.sin(time*7+i),y+.28,z+.57*Math.cos(time*7+i),colors[kind],1,.88,4);
      }
    });
    for(const rope of ropes)rope.visible=false;
    if(state) {
      for(const q of state.projectiles)if(pulse)fx.emit(q.x,q.y,q.z,q.kind==='orb'?0x45dcff:0xff7e1a,6,2);
      for(const player of state.players) {
        if(!player.alive)continue;
        const own=player===me;
        const p=own?view.body:player;
        if(p.hook) {
          const rope=ropes[p.id];
          const a=own?new T.Vector3(-.24,-.22,-.57).applyQuaternion(camera.quaternion).add(camera.position):soldiers.get(p.id).joints.hand0.getWorldPosition(new T.Vector3());
          const d=new T.Vector3().copy(p.hook).sub(a);
          rope.position.copy(a).addScaledVector(d,.5);
          rope.scale.y=d.length();
          rope.quaternion.setFromUnitVectors(up,d.normalize());
          rope.visible=true;
          if(pulse)fx.emit(p.hook.x,p.hook.y,p.hook.z,gold,4,5);
        }
        if(lastBounce.get(p.id)!==p.wallReady && p.wallReady>state.time)fx.emit(p.x,p.y+.25,p.z,gold,48,11,3);
        lastBounce.set(p.id,p.wallReady);
        if(!pulse)continue;
        if(p.jet || p.dodgeUntil>state.time) {
          for(const s of [-1,1]){
            const r=own?.51:.21;
            fx.emit(p.x+s*r*Math.cos(p.yaw),p.y+.77,p.z-s*r*Math.sin(p.yaw),0x6bfaff,7,3,-5);
          }
        }
        if(state.time-p.jumpAt<.09)fx.emit(p.x,p.y,p.z,0xceffff,7,6);
      }
    }
    fx.step(dt);
  }
  function event(e) {
    if(e.kind==='pickup')fx.emit(e.x,e.y,e.z,colors[e.item],65,8,4);
    if(e.kind==='impact'||e.kind==='combo'||e.kind==='blast')
      fx.emit(e.x,e.y,e.z,e.kind==='combo'?0x7d8cff:0xffbc62,e.kind==='impact'?42:118,21,3);
    if(e.solid)fx.emit(e.ex,e.ey,e.ez,e.kind==='beam'?0x44eeff:gold,21,9,2);
  }
  return {draw,event};
}
