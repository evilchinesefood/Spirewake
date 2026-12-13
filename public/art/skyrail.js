import * as T from 'three';
import {arenaFor} from '../../shared/arena.js';
import {box, cyl, mesh, glow, finish, batch, strut, seeded, teamColors} from './mesh.js';
import {structure} from './foundry.js';
import {weapon,medkit} from './figures.js';
import {fire,shock,ion} from './furnace.js';

export const colors={rocket:0xff772e,sniper:0x9e88ff,health:0x37ffac};
const gold=0xffc45d;
const dark=0x182133;
const steel=0x65738a;
const ring=new T.TorusGeometry(.63,.048,6,32);
const wire=new T.CylinderGeometry(.036,.036,1,6);
const up=new T.Vector3(0,1,0);

function causeways(scene,layout) {
  const {platforms,supplies}=layout;
  const g=new T.Group();
  if(layout.id==='spire')for(const w of platforms) {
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
  geometry.setAttribute('velocity',new T.BufferAttribute(velocities,3));
  const material=new T.ShaderMaterial({
    transparent:true, depthWrite:false, blending:T.AdditiveBlending,
    vertexShader:`attribute float life; attribute vec3 color,velocity;
      varying vec4 light; varying vec3 stroke;
      void main(){
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        vec2 direction=(mat3(modelViewMatrix)*velocity).xy;
        float speed=length(direction);
        float stretch=clamp(.2*speed,1.,4.);
        stroke=vec3(direction/max(speed,.001),stretch);
        float d=gl_Position.w;
        gl_PointSize=clamp(46.*stretch*life/max(d,.01),1.6,23.);
        light=vec4(color*1.9,life*smoothstep(.5,1.4,d));
      }`,
    fragmentShader:`varying vec4 light;varying vec3 stroke;
      void main(){
        vec2 q=gl_PointCoord-.5;
        float b=length(vec2(dot(q,stroke.yx)*stroke.z,dot(q,stroke.xy*vec2(1.,-1.))));
        gl_FragColor=vec4(light.rgb,light.a*max(0.,1.-b*2.));
      }`
  });
  const points=new T.Points(geometry,material);
  points.frustumCulled=false;
  scene.add(points);
  const rand=seeded(230), paint=new T.Color();
  let quality=1;
  function emit(x,y,z,color,n,kick,bias=0){
    n=Math.ceil(n*quality);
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
  return {emit,step,reset(){life.fill(0);},budget(k){quality=k;}};
}

// Short-lived rings and shear trails share a fixed pool. Positions live in
// world space so a moving pilot leaves the wake behind.
function pulses(scene){
  const shape=new T.TorusGeometry(1,.029,5,44);
  const pool=Array.from({length:22},()=>{
    const ring=mesh(scene,shape,new T.MeshBasicMaterial({transparent:true,depthWrite:false,
      blending:T.AdditiveBlending, fog:false}));
    ring.visible=false;
    return ring;
  });
  let cursor=0;
  function emit(position,normal,color,radius,life,travel=0) {
    const item=pool[cursor++%pool.length];
    item.material.color.set(color);
    item.position.copy(position);
    item.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),normal);
    item.userData={age:0,radius,life,travel,normal};
    item.visible=true;
  }
  function step(dt) {
    for(const item of pool)if(item.visible){
      const d=item.userData;
      const t=(d.age+=dt)/d.life;
      if(t>=1){item.visible=false;continue;}
      item.position.addScaledVector(d.normal,dt*d.travel);
      item.scale.setScalar((.18+.82*t*(2.-t))*d.radius);
      item.material.opacity=.96*(1.-t)*(1.-t);
    }
  }
  return {emit,step,reset(){for(const item of pool)item.visible=false;}};

}

export function skyrail(arena,scene,lights,layout=arenaFor()){
  const {anchors,supplies}=layout;
  causeways(arena,layout);
  const fx=particles(scene),wake=pulses(scene);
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
  const caseModel=medkit(),smallCase=medkit(true);
  const loot=supplies.map(({kind,x,y,z})=>{
    const root=new T.Group();
    root.position.set(x,y,z);
    const slot=kind==='rocket'?3:1;
    const model=kind==='health'?caseModel.clone():weapon(slot);
    const compact=kind==='health'?smallCase.clone():weapon(slot,true);
    if(kind!=='health')for(const item of [model,compact]){
      item.scale.setScalar(1.48);
      item.position.z=kind==='rocket'?.385:.594;
    }
    const pivot=new T.Group();
    root.add(pivot);
    pivot.add(model,compact);
    const distant=new T.Sprite(silhouettes[kind]);
    distant.scale.set(2.5,1.25,1);
    root.add(distant);
    distant.visible=model.visible=false;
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
    return {root,pivot,model,compact,distant,shaft};
  });
  const ropes=Array.from({length:8},()=>mesh(scene,wire,finish(gold,true)));
  const previous=new Map(),foot=new T.Vector3(),plume=new T.Vector3();
  const hooks=ropes.map(()=>glow(scene,0xffb24a,.86,.94));
  const jets=ropes.map(()=>[-1,1].map(()=>glow(scene,0x51dfff,.74,.86)));

  let tick=0;
  function draw(state,view,camera,me,time,dt,soldiers,quality) {
    fx.budget(quality<.68?.36:quality<.9?.68:1);

    tick+=dt;
    const pulse=tick>=1/35;
    if(pulse)tick=0;
    for(const m of markers)m.quaternion.copy(camera.quaternion);
    loot.forEach(({root,pivot,model,compact,distant,shaft},i)=>{
      root.visible=state?.pickups[i].available??true;
      if(!root.visible)return;
      pivot.position.y=1.17+.11*Math.sin(time*3+i);
      // A compact spinning model bridges the gap to the distant sprite.
      // Use both thresholds on zoom and give each transition a narrow margin.
      const distance=camera.position.distanceToSquared(root.position)*(view.zoom?.09:1);
      distant.visible=!!distant.material.map.image && distance>(distant.visible?23:26)**2;
      distant.position.y=pivot.position.y;
      model.visible=distance<(model.visible?10:8)**2;
      compact.visible=!model.visible&&!distant.visible;
      pivot.rotation.y=supplies[i].kind==='health'?time*.86:1.57+time*1.12;
      shaft.rotation.y=camera.rotation.y;
      const p=supplies[i];
      lights.offer(foot.set(p.x,p.y+1.02,p.z),colors[p.kind],7.8+.72*Math.sin(time*4+i),4.6,true);
      if(pulse && (i+Math.floor(time*35))%6===0){
        const {x,y,z,kind}=supplies[i];
        fx.emit(x+.57*Math.sin(time*7+i),y+.28,z+.57*Math.cos(time*7+i),colors[kind],1,.88,4);
      }
    });
    for(const rope of ropes)rope.visible=false;
    for(const h of hooks)h.visible=false;
    for(const pair of jets)for(const jet of pair)jet.visible=false;
    if(state) {
      for(const player of state.players) {
        const own=player===me,model=soldiers.get(player.id);
        const p=own?(view.body||player):player;
        const prior=previous.get(p.id);
        const body=own?p:model.group.position;
        const team=state.mode==='dm'?(own?0xff9c38:teamColors[0].signal):teamColors[p.team].signal;
        foot.copy(body);foot.y+=.12;
        const first=!prior&&state.countdown>0;
        if(p.alive && (first || prior&&!prior.alive)){
          fx.emit(foot.x,foot.y,foot.z,team,36,3.3,5.5);
          wake.emit(foot,up,team,1.02,.66,2.65);
          wake.emit(foot,up,0xd4fbff,1.61,.37);
        }
        if(!p.alive && prior?.alive){
          wake.emit(foot,up,team,2.18,.44);
          fx.emit(foot.x,foot.y+.8,foot.z,team,72,9.5,2.7);
        }
        previous.set(p.id,{alive:p.alive,jumpAt:p.jumpAt,wallReady:p.wallReady,dodgeUntil:p.dodgeUntil});
        if(!p.alive)continue;
        if(p.hook){
          const rope=ropes[p.id];
          const a=own?new T.Vector3(-.24,-.22,-.57).applyQuaternion(camera.quaternion).add(camera.position):model.joints.hand0.getWorldPosition(new T.Vector3());
          const d=new T.Vector3().copy(p.hook).sub(a);
          rope.position.copy(a).addScaledVector(d,.5);
          rope.scale.y=d.length();
          const pulseOrb=hooks[p.id];
          pulseOrb.visible=true;
          pulseOrb.position.copy(a).addScaledVector(d,(time*3)%1);
          rope.quaternion.setFromUnitVectors(up,d.normalize());
          rope.visible=true;
          if(pulse)fx.emit(p.hook.x,p.hook.y,p.hook.z,gold,4,5);
          lights.offer(p.hook,gold,8,4);
        }
        if(p.wallReady>state.time&&prior?.wallReady!==p.wallReady){
          const normal=new T.Vector3(p.vx,0,p.vz).normalize();
          foot.addScaledVector(normal,-.28);
          fx.emit(foot.x,foot.y,foot.z,gold,42,10,3);
          wake.emit(foot,normal,gold,1.18,.29);
        }else if(p.dodgeUntil>state.time&&prior?.dodgeUntil!==p.dodgeUntil){
          const normal=new T.Vector3(p.vx,0,p.vz).normalize();
          foot.y+=.64;
          wake.emit(foot,normal,shock,1.01,.31);
          fx.emit(foot.x,foot.y,foot.z,0x89ffff,27,6);
        }
        if(p.jumpAt&&prior?.jumpAt!==p.jumpAt&&state.time-p.jumpAt<.22){
          const color=p.airJump?0xb7d8ff:ion;
          fx.emit(foot.x,foot.y,foot.z,color,p.airJump?16:36,7.6);
          wake.emit(foot,up,color,p.airJump?.95:1.66,.32);
          if(!p.airJump)wake.emit(foot,up,0x6dfff5,.93,.43,-1.4);
        }
        if(p.jet || p.dodgeUntil>state.time) {
          const dash=!p.jet;
          for(let i=0;i<2;i++){
            const side=i*2-1;
            if(own){
              plume.set(body.x+side*.46*Math.cos(p.yaw),body.y+.75,body.z-side*.46*Math.sin(p.yaw));
            }else{
              plume.set(side*(model.style===1?.116:.152),.056,model.style===0?.30:.23)
                .applyMatrix4(model.joints.chest.matrixWorld);
              const jet=jets[p.id][i];
              jet.visible=true;
              jet.position.copy(plume);
              jet.position.y-=dash?0:.19;
              jet.scale.set(.57,dash?.64:1.41+.22*Math.sin(time*44+i),1);
            }
            if(pulse)fx.emit(plume.x,plume.y,plume.z,0x6bfaff,dash?5:7,2.7,dash?0:-6.5);
          }
          lights.offer(plume,shock,dash?12:8,4);
        }
      }
    }
    wake.step(dt);
    fx.step(dt);
  }
  function event(e) {
    if(e.kind==='pickup'){
      fx.emit(e.x,e.y,e.z,colors[e.item],46,6,4);
      wake.emit(e,up,colors[e.item],1.38,.43,.65);
    }
    if(e.kind==='impact'||e.kind==='combo'||e.kind==='blast'){
      const color=e.kind==='combo'?ion:e.orb?shock:fire;
      fx.emit(e.x,e.y,e.z,color,e.kind==='impact'?24:88,15,2.7);
    }
    if(e.solid)fx.emit(e.ex,e.ey,e.ez,e.kind==='beam'?0x44eeff:gold,26,11,2);
  }
  function trail(point,orb){
    fx.emit(point.x,point.y,point.z,orb?0x45dcff:0xff7e1a,3,1.1);
  }
  function reset(){previous.clear();wake.reset();fx.reset();}
  return {draw,event,reset,trail};
}
