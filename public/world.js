import {viewmodel} from './art/viewmodel.js';
import {viewport} from './art/frame-budget.js';
import {discharges} from './art/discharges.js';
import {barrelParticles} from './art/high-particles.js';
import {lighting,atmosphere,shock,fire,ion} from './art/furnace.js';
import {groundEffects} from './art/embers.js';
import {loads} from './art/foundry.js';
import {skyrail} from './art/skyrail.js';
import {postProcess} from './art/post.js';
import * as T from 'three';
import {arenaFor} from '../shared/arena.js';
import {buildArena} from './art/arena.js';
import {buildSpace} from './art/space.js';
import {makePilot,animatePilot} from './art/pilots.js';
import {createFlag, waveFlag, heldWeapon, hands, muzzleZ} from './art/figures.js';
import {mesh, finish, glow, teamColors, seeded} from './art/mesh.js';

const ico = new T.IcosahedronGeometry(1,0);
const orbShape = new T.IcosahedronGeometry(1,1);
const rod = new T.CylinderGeometry(1,1,1,6);
const hoop = new T.TorusGeometry(1,.035,5,36);
const shadow = new T.PlaneGeometry(2,2);
const shadowMat = new T.ShaderMaterial({
  transparent:true,depthWrite:false,uniforms:{weight:{value:.84}},
  vertexShader:`varying vec2 v;void main(){v=2.*uv-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 v;uniform float weight;
    void main(){gl_FragColor=vec4(.002,.003,.007,weight*(1.-smoothstep(.08,1.,dot(v,v))));}`
});
const floorNormal=new T.Vector3(),forward=new T.Vector3(0,0,1),inverse=new T.Quaternion();
const handDepth=new T.Matrix4().set(1,0,0,0, 0,1,0,0, 0,0,.09,-.91, 0,0,0,1);
const up = new T.Vector3(0,1,0);
const target = new T.Vector3();
const damp = (rate, dt) => 1-Math.exp(-rate*dt);

export function lights(scene, hands=false,layout=arenaFor()) {
  const {stands}=layout;
  scene.add(new T.HemisphereLight(0xb2cbff,0x574977,hands ? .84 : .49));
  const sun=new T.DirectionalLight(0xffba77,hands ? 3.39 : 5.32);
  sun.position.set(-62,70,-40);
  scene.add(sun);
  const fill=new T.DirectionalLight(0x67baff,hands ? 1.79 : 1.19);
  fill.position.set(23,12,36);
  scene.add(fill);
  const rim=new T.DirectionalLight(0x84dfff,hands?3.95:1.44);
  rim.position.set(-.71,.47,-1);
  scene.add(rim);
  if(hands) return;
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-64,right:64,bottom:-54,top:54,near:2,far:190});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.normalBias=.032;
  sun.shadow.bias=-.00019;
  sun.shadow.autoUpdate=false;
  sun.shadow.needsUpdate=true;
  for(const [i,stand] of stands.entries()){
    const light=new T.PointLight(teamColors[i].signal,112,15);
    light.position.set(0,3.62,stand.z*1.035);
    scene.add(light);
    const gate=new T.PointLight(0xffae55,69,14,2);
    gate.position.set(0,5.1,stand.z*.776);
    scene.add(gate);
  }
}

function fading(color, opacity=1, wireframe=false) {
  return new T.MeshBasicMaterial({color,transparent:true,opacity,wireframe,depthWrite:false,
    blending:T.AdditiveBlending, toneMapped:false});
}

function setRay(obj,a,b) {
  const v=target.copy(b).sub(a);
  obj.position.copy(a).lerp(b,.5);
  obj.scale.y=v.length();
  obj.quaternion.setFromUnitVectors(up,v.normalize());
}

function createEffect(e) {
  const group=new T.Group();
  const ray=e.kind==='beam' || e.kind==='sniper';
  const impact=e.kind==='impact';
  const combo=e.kind==='combo';
  const color=ray ? (e.kind==='sniper'?0xffb656:0x39caff) :
    impact ? (e.lethal?0xff9e45:0xff6551) : combo ? ion : e.orb ? shock : fire;
  const start=new T.Vector3(e.x,e.y,e.z);
  const end=ray ? new T.Vector3(e.ex,e.ey,e.ez) : start;
  const beams=[];
  if(ray) {
    for(const [r,c,opacity] of [[.084,color,.147],[.026,color,.93],[.011,0xffffff,1]]){
      const obj=mesh(group,rod,fading(c,opacity));
      obj.scale.set(r,1,r);
      beams.push(obj);
    }
    if(e.solid){
      glow(group,color,1.56,.76).position.copy(end);
      const star=glow(group,0xfff1cb,.54,.96);
      star.scale.set(1.49,.074,1);star.position.copy(end);
    }
  } else {
    group.position.copy(start);
    if(!impact) {
      const ring=mesh(group,hoop,fading(combo?0x91cbff:e.orb?0x80faff:0xffae4c,.65));
      ring.rotation.x=Math.PI/2.4;
      // A hot inner core surrounded by cooler, irregular lobes.
      const seed=seeded(e.id);
      for(let i=0;i<7;i++){
        const angle=i*2.4;
        const plume=glow(group,i%3?color:0xffebc2,.78+seed()*.42,.49);
        plume.position.set(.53*Math.cos(angle),seed()*.74-.15,.53*Math.sin(angle));
      }
      const cloud=mesh(group,orbShape,fading(color,.067));
      cloud.scale.setScalar(.72);
    }
    glow(group,color,impact?1.84:3.3,.8);
    glow(group,0xfff6ce,impact?.85:1.65,.95);
    const random=seeded(e.id);
    const sparks=new T.InstancedMesh(rod,fading(0xffffff),impact&&!e.lethal?16:44);
    const spark=new T.Object3D();
    for(let i=0;i<sparks.count;i++){
      const direction=new T.Vector3(random()-.5,random()-.38,random()-.5).normalize();
      spark.position.copy(direction).multiplyScalar(.3+random()*.95);
      spark.quaternion.setFromUnitVectors(up,direction);
      spark.scale.set(.008,.04+random()*.34,.008);
      spark.updateMatrix();
      sparks.setMatrixAt(i,spark.matrix);
      sparks.setColorAt(i,new T.Color(i%3?color:0xfff5dd));
    }
    group.add(sparks);
  }
  group.traverse(o=>{if(o.material) o.userData.opacity=o.material.opacity;});
  const radius=impact ? (e.lethal?2.1:1.05) : combo?6.4:3.65;
  return {group,ray,beams,start,end,color,owner:e.owner,age:0,radius,impact,solid:e.solid,ttl:ray?.145:impact?.29:.57};
}

function discard(group) {
  group.removeFromParent();
  group.traverse(obj=>{
    if (obj.isInstancedMesh) obj.dispose();
    if (obj.material?.transparent && obj.material!==shadowMat) obj.material.dispose();
  });
}

function projectile(q) {
  const root=new T.Group(), orb=q.kind==='orb';
  const color=orb?0x67ceff:0xff6e23;
  const body=mesh(root,orb?orbShape:ico,finish(orb?0xa9fcff:0xffbe78,true));
  body.scale.setScalar(orb?.27:.174);
  const ring=mesh(root,hoop,finish(orb?0x8d99ff:0xffaf6f,true));
  ring.scale.setScalar(orb?.40:.18);
  const halo=glow(root,color,orb?2.46:2.12,.77);
  const trail=mesh(root,rod,fading(color,.62));
  trail.visible=false;
  trail.scale.set(orb?.028:.038,orb?1.76:2.68,orb?.028:.038);
  for(let i=0;i<4;i++){
    const plume=glow(trail,color,1,.53-i*.112);
    plume.position.y=.36-.21*i;
    const radius=orb?.39+i*.15:.46+i*.1;
    plume.scale.set(radius/trail.scale.x,radius/trail.scale.y,1);
  }
  return {group:root,body,ring,halo,trail,orb};
}

export async function createWorld(canvas,map='spire') {
  const layout=arenaFor(map),{floorY,stands}=layout;
  const industrial=map==='reactor'?await import('./art/reactor-high.js'):null;
  // The scene is resolved in post. MSAA on the final fullscreen triangle
  // costs memory and bandwidth without sampling any additional scene edges.
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=T.SRGBColorSpace;
  // Bound fill cost on high-DPI screens. Scale only the 3D buffer so the HUD
  // and aim point stay at native resolution, even on integrated graphics.
  const native = new URLSearchParams(location.search).get('quality') === 'native';
  let resolution=1, sampleTime=0, frames=0, overBudget=false;
  renderer.autoClear=false;
  renderer.setClearColor(0x0b1422);
  const scene=new T.Scene();
  scene.fog=new T.FogExp2(0x4b5d77,.0136);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  lights(scene,false,layout);
  const chamber=industrial?.reactorHigh(scene,layout);
  const arena=chamber?.group??new T.Group();
  if(!industrial)buildArena(arena);
  else scene.fog=new T.FogExp2(0x362936,.017);
  const post=postProcess(renderer,!!industrial);
  const camera=new T.PerspectiveCamera(75,1,.08,950);
  camera.rotation.order='YXZ';
  const handScene=new T.Scene(), handCam=new T.PerspectiveCamera(57,1,.02,3);
  const lightsFX=lighting(scene,handScene,camera);
  const rail=skyrail(arena,scene,lightsFX,layout);
  const muzzleFX=barrelParticles(scene),freshShots=discharges();
  const tip=new T.Vector3(),aim=new T.Vector3();
  const burns=groundEffects(scene,layout),air=industrial?null:atmosphere(scene);
  arena.traverse(o=>{
    if (o.isMesh && o.material.isMeshStandardMaterial) o.castShadow=o.receiveShadow=true;
  });
  scene.add(arena);
  const sky=buildSpace(scene,!!industrial);
  if(industrial)sky.visible=false;
  await Promise.all(loads);
  // The same equirectangular nebula provides roughness-filtered image-based lighting.
  const environment=sky.children[0].material.map.clone();
  environment.mapping=T.EquirectangularReflectionMapping;
  environment.needsUpdate=true;
  scene.environment=environment;
  scene.environmentIntensity=.96;

  lights(handScene,true);
  handScene.environment=environment;
  handScene.environmentIntensity=1.52;
  const held=new T.Group();
  handScene.add(held);
  held.scale.setScalar(.55);
  held.add(hands());
  const firstWeapons=[null,heldWeapon(1),heldWeapon(2),heldWeapon(3)];
  for(const item of firstWeapons.slice(1))held.add(item);
  const muzzle=glow(held,0xfad6aa,.77,.92);
  const origin=new T.Vector3();
  const fill=new T.PointLight(0x54dcff,.1,1);
  held.add(fill);
  const flare=glow(held,0xfffcdf,1,.96);
  flare.scale.set(.83,.039,1);
  const core=glow(held,0xffffff,.165,.96);
  // The soft optical spill reaches over the silhouette even when the
  // actual discharge is behind a raised shoulder or housing.
  muzzle.material.depthTest=flare.material.depthTest=false;
  const segment=new T.Vector3();
  let roundTime=-1;

  const animate=viewmodel();
  let bank=0, rush=0;
  const flags=stands.map((s,i)=>{
    const flag=createFlag(i);
    flag.pole.position.set(s.x,.55,s.z);
    scene.add(flag.pole);
    return flag;
  });
  const soldiers=new Map(), shots=new Map(), effects=new Map(), pickups=new Set();
  let elapsed=0, phase=0, lastW=0, lastH=0, wasPlaying=false, lastRound=null;
  let walking=0;

  const size=viewport(canvas);
  function resize(dt) {
    if (!native && dt>0 && !document.hidden) {
      frames++;
      sampleTime+=dt;
      if (sampleTime>=1.5) {
        const fps=frames/sampleTime;
        overBudget=resolution<=.5 && fps<59.5;
        const next=fps<59.5 ? Math.max(.5,resolution-.125) : fps>65 ? Math.min(1,resolution+.0625) : resolution;
        if(next!==resolution)lastW=0;
        resolution=next;
        frames=sampleTime=0;
      }
    }
    const w=size.width,h=size.height;
    if(w===lastW && h===lastH)return;
    lastW=w;lastH=h;
    const density=Math.min(window.devicePixelRatio||1,1.6,Math.sqrt(2500000/(w*h)));
    renderer.setDrawingBufferSize(w,h,density*resolution);
    camera.aspect=handCam.aspect=w/h;
    camera.updateProjectionMatrix();
    handCam.updateProjectionMatrix();
    // Compress hands into the nearest nine percent of the depth range.
    // Preserves the arena depth behind them for shadow and contact lookups.
    handCam.projectionMatrix.premultiply(handDepth);
    handCam.projectionMatrixInverse.copy(handCam.projectionMatrix).invert();
  }

  const present=new Set();
  function avatars(state,localId,dt) {
    const focal=canvas.height*.5/Math.tan(camera.fov*Math.PI/360);
    present.clear();
    for(const p of state.players) {
      if(p.id===localId) continue;
      present.add(p.id);
      let model=soldiers.get(p.id);
      const team=state.mode==='dm'?0:p.team;
      if(!model||model.team!==team||p.style!=null&&p.style!==model.style){
        if(model){
          model.group.removeFromParent();
          model.levels[0][0].skeleton.dispose();
          model.footprint.material.dispose();
        }
        model=makePilot(p.id,team,p.style);
        model.group.traverse(obj=>{
          if(obj.material?.isMeshStandardMaterial)obj.receiveShadow=true;
        });
        const footprint=mesh(model.group,shadow,shadowMat.clone(),0,.028,0);
        footprint.rotation.x=-Math.PI/2;
        model.footprint=footprint;
        scene.add(model.group);soldiers.set(p.id,model);
      }
      animatePilot(model,p,state,dt,camera.position,focal);
      const pos=model.group.position,floor=floorY(pos.x,pos.z,pos.y,.4);
      model.footprint.visible=Number.isFinite(floor)&&pos.y-floor<3&&model.death<2.65;
      if(model.footprint.visible){
        const gap=Math.max(0,pos.y-floor),drop=model.pose.settle;
        model.footprint.scale.set(.74+.16*gap,.55+.75*drop+.18*gap,1);
        model.footprint.material.uniforms.weight.value=.79/(1+gap*1.74);
        model.footprint.position.y=floor-pos.y+.047;
        const slope=(floorY(pos.x,pos.z+.095,pos.y,.4)-floorY(pos.x,pos.z-.095,pos.y,.4))/.19;
        floorNormal.set(0,1,Math.abs(slope)<.35?-slope:0).normalize();
        floorNormal.applyQuaternion(inverse.copy(model.group.quaternion).invert());
        model.footprint.quaternion.setFromUnitVectors(forward,floorNormal);
      }
      if(model.flash){
        lightsFX.offer(model.spark.getWorldPosition(segment),model.weapon===2?shock:fire,
           19*Math.max(0,1-model.shotTime/.086),5.7);
      }
    }
    for(const [id,model] of soldiers)if(!present.has(id))model.group.visible=false;
  }

  function objective(state,localId) {
    for(const flag of flags)flag.pole.visible=false;
    for(const f of state.flags) {
      const flag=flags[f.team], pole=flag.pole;
      if(f.state==='carried' && f.carrier===localId)continue;
      const carrier=f.state==='carried'?soldiers.get(f.carrier):null;
      pole.visible=true;
      if(carrier?.group.visible) {
        const avatar=carrier.group;
        pole.position.set(-.26,.66,.29).applyQuaternion(avatar.quaternion).add(avatar.position);
        pole.scale.setScalar(.72);
        pole.rotation.set(0,avatar.rotation.y+.46,-.16);
      } else {
        pole.position.set(f.x,f.y+(f.state==='home'?.55:.04),f.z);
        pole.scale.setScalar(1);
        pole.rotation.set(0,f.team===0?-.44:.44,0);
      }
    }
  }

  function emitShots(state,localId,view,events,trigger){
    for(const event of events){
      const player=state.players[event.owner],own=event.owner===localId;
      if(!player)continue;
      if(own){
        if(event!==trigger)continue;
        tip.copy(origin);
      }else{
        const soldier=soldiers.get(event.owner);
        if(!soldier?.group.visible)continue;
        soldier.joints.gun.localToWorld(tip.set(0,.028,muzzleZ[soldier.weapon]*.71));
        if(camera.position.distanceToSquared(tip)>45*45)continue;
      }
      if(event.kind==='beam'||event.kind==='sniper') {
        aim.set(event.ex,event.ey,event.ez).sub(tip);
      }else{
        const {pitch,yaw}=player,cp=Math.cos(pitch);
        aim.set(-Math.sin(yaw)*cp,Math.sin(pitch),-Math.cos(yaw)*cp);
      }
      muzzleFX.emit(event,tip,aim,own?(view.body||player):player,own,resolution);
    }
  }

  const flying=new Set(), reported=new Set(), delta=new T.Vector3();
  function combat(state,localId,dt) {
    flying.clear();
    reported.clear();

    for(const q of state.projectiles) {
      flying.add(q.id);
      let shot=shots.get(q.id);
      const dst=target.set(q.x,q.y,q.z);
      if(!shot){
        shot=projectile(q);shots.set(q.id,shot);
        shot.group.position.copy(dst);scene.add(shot.group);
      }
      delta.copy(dst).sub(shot.group.position);
      if(delta.lengthSq()>.0001) {
        const dir=delta.normalize();
        shot.trail.quaternion.setFromUnitVectors(up,dir);
        shot.trail.visible=true;
        shot.trail.position.copy(dir).multiplyScalar(shot.orb?-.91:-1.34);
      }
      shot.group.position.lerp(dst,damp(27,dt));
      const nearCamera=shot.group.position.distanceTo(camera.position);
      if(nearCamera>1.15){
        lightsFX.offer(shot.group.position,shot.orb?shock:fire,shot.orb?13:18,5.4);
        if(elapsed-(shot.lastTrail||0)>.023){
          rail.trail(shot.group.position,shot.orb);
          shot.lastTrail=elapsed;
        }
      }
      const apparentScale=q.owner===localId ? T.MathUtils.smoothstep(nearCamera,1.15,3.4) : 1;
      shot.group.visible=apparentScale>.02;
      shot.group.scale.setScalar(apparentScale);
      shot.ring.rotation.set(elapsed*3,elapsed*5,0);
      shot.body.rotation.y=elapsed*3;
      shot.halo.material.opacity=.7+Math.sin(elapsed*29)*.12;
    }
    for(const [id,shot] of shots) if(!flying.has(id)){discard(shot.group);shots.delete(id);}
    for(const e of state.effects) {
      if(['salvo','orb','rocket'].includes(e.kind))continue;
      reported.add(e.id);
      if(effects.has(e.id)||pickups.has(e.id))continue;
      rail.event(e);
      burns.mark(e);
      if(e.kind==='pickup'){
        pickups.add(e.id);
        continue;
      }
      const effect=createEffect(e);
      if(effect.ray&&e.owner!==localId){
        const model=soldiers.get(e.owner);
        model.joints.gun.localToWorld(effect.start.set(0,.028,muzzleZ[model.weapon]*.71));
      }
      effects.set(e.id,effect);scene.add(effect.group);
    }
    for(const id of pickups)if(!reported.has(id))pickups.delete(id);
    for(const [id,fx] of effects) {
      const t=Math.min(1,fx.age/fx.ttl);
      if(t===1){
        fx.group.visible=false;
        if(!reported.has(id)){discard(fx.group);effects.delete(id);}
        continue;
      }
      if(fx.ray) {
        const from=fx.owner===localId?origin:fx.start;
        for(const beam of fx.beams)setRay(beam,from,fx.end);
      } else fx.group.scale.setScalar(fx.radius*(.27+.73*Math.sqrt(t)));
      const power=(1-t)**3;
      if(fx.ray){
        // Light the tracer's closest approach and its contact point.
        const from=fx.owner===localId?origin:fx.start;
        const dir=segment.copy(fx.end).sub(from);
        const along=target.copy(camera.position).sub(from).dot(dir)/Math.max(.0001,dir.lengthSq());
        dir.multiplyScalar(T.MathUtils.clamp(along,.046,.94)).add(from);
        lightsFX.offer(dir,fx.color,power*7,4);
        if(fx.solid){
          const impact=segment.copy(fx.end).lerp(from,Math.min(.2,.28/Math.max(.1,fx.end.distanceTo(from))));
          lightsFX.offer(impact,fx.color,power*26,5.4);
        }
      }else{
        const light=segment.copy(fx.end);light.y+=.37;
        lightsFX.offer(light,fx.color,power*(fx.impact?13:fx.radius*29),fx.impact?3.5:10.5);
      }
      fx.age+=dt;
      fx.group.traverse(o=>{if(o.material)o.material.opacity=o.userData.opacity*(1-t);});
    }
  }

  function clearEffects(){
    for(const shot of shots.values())discard(shot.group);
    for(const fx of effects.values())discard(fx.group);
    shots.clear();effects.clear();pickups.clear();
    rail.reset();burns.reset();muzzleFX.reset();
  }

  function preview(dt) {
    phase+=dt*.059;
    const widescreen=Math.max(1,1.57/camera.aspect);
    camera.position.set((-85+Math.sin(phase)*4.0)*widescreen,33.8+1.5*Math.sin(phase*.71),93*widescreen);
    camera.lookAt(0,7,-23+Math.sin(phase*.62)*2);
    if(industrial){camera.position.set(-15,7,6);camera.lookAt(0,4,0);}
    camera.fov=47;
    for(const [i,flag] of flags.entries()){
      flag.pole.visible=true;
      flag.pole.scale.setScalar(1);
      flag.pole.rotation.set(0,i===0?-.44:.44,0);
      flag.pole.position.set(stands[i].x,.55,stands[i].z);
    }
    if(wasPlaying){
      for(const model of soldiers.values())model.group.visible=false;
      clearEffects();
    }
  }

  function draw(state,localId,view={},dt=1/60) {
    const frameDt=dt;
    resize(dt);
    dt=Math.max(0,Math.min(dt,.10));
    elapsed+=dt;
    const me=state?.players.find(p=>p.id===localId);
    let drawHands=false;
    if(!me){preview(dt);lightsFX.begin(resolution);freshShots(null);animate(null,null,view,null,dt);}
    else {
      const roundChanged=lastRound!==state.round||roundTime>state.time;
      roundTime=state.time;
      if(roundChanged)clearEffects();
      const body=view.body || me;
      const eye=target.set(body.x,body.y+(me.alive?1.55:.60),body.z);
      if(!wasPlaying || roundChanged || camera.position.distanceToSquared(eye)>12)camera.position.copy(eye);
      else camera.position.lerp(eye,damp(68,dt));
      const events=freshShots(state);
      const pose=animate(state,me,view,events.find(e=>e.owner===localId),frameDt);
      const {gun:active,back,roll,lift,drop,flash,heat}=pose;
      const motion=view.reduceMotion ? 0 : 1;
      const yaw=view.yaw??me.yaw;
      const speed=Math.hypot(body.vx,body.vz);
      const side=body.vx*Math.cos(yaw)-body.vz*Math.sin(yaw);
      const boost=body.dodgeUntil>state.time;
      rush+=(Number(boost)-rush)*damp(boost?28:9,dt);
      bank+=(T.MathUtils.clamp(side/13,-1,1)-bank)*damp(12,dt);
      const moving=body.grounded?Math.min(1,speed/10):0;
      walking+=(moving-walking)*damp(14,dt);
      const sway=Math.sin(elapsed*12)*walking*motion;
      camera.rotation.set(view.pitch??me.pitch,yaw,
        -motion*bank*(.025+rush*.038),'YXZ');
      camera.fov=view.zoom?27:78+motion*(walking*2+rush*9);
      lastRound=state.round;
      held.position.set(.234+sway*.009-motion*bank*.023+roll*.015+drop*.07,
        -.224-drop*.38+Math.abs(sway)*.008-motion*(rush*.04+body.vy*.0016),-.447+back*.068);
      held.rotation.set(.056+lift*.136-drop*.52,.157+roll*.034,-.052+sway*.016-motion*bank*.099+roll*.102+drop*.34);
      firstWeapons[active].cycle(pose);
      for(let i=1;i<=3;i++)firstWeapons[i].visible=i===active;
      lightsFX.begin(resolution);
      handScene.environmentRotation.setFromQuaternion(inverse.copy(camera.quaternion).invert());
      const warm=body.z>0;
      const vault=Math.abs(body.z)>37&&body.y<8;
      const bounce=industrial?0xff8129:vault?teamColors[warm?0:1].signal:0xb8d8ff;
      muzzle.visible=core.visible=flare.visible=flash>.01;
      muzzle.material.color.set(pose.color??0x54dcff);
      muzzle.material.opacity=flash;
      muzzle.position.set(0,.028,muzzleZ[active]);
      core.position.copy(muzzle.position);
      flare.position.copy(muzzle.position);
      core.material.opacity=flare.material.opacity=muzzle.material.opacity;
      fill.color.set(bounce).lerp(muzzle.material.color,Math.min(1,heat*2.2));
      fill.intensity=(industrial?.13:vault?.114:.033)+(flash*.56+heat*.16);
      fill.position.copy(muzzle.position);
      // Map the separate viewmodel lens back to a world ray at the same pixel.
      muzzle.getWorldPosition(origin);
      const ratio=Math.tan(camera.fov*Math.PI/360)/Math.tan(handCam.fov*Math.PI/360);
      origin.x*=ratio;
      origin.y*=ratio;
      if(view.zoom)origin.set(.06,-.09,-.42);
      origin.applyQuaternion(camera.quaternion).add(camera.position);
      if(me.alive&&flash>.015)lightsFX.offer(origin,muzzle.material.color,flash*21,5.25);
      avatars(state,localId,dt);
      objective(state,localId);
      drawHands=me.alive&&!view.zoom&&state.phase==='playing';
      muzzleFX.begin(frameDt,drawHands);
      emitShots(state,localId,view,events,drawHands&&pose.trigger);
      combat(state,localId,dt);
    }
    wasPlaying=Boolean(me);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    sky.position.copy(camera.position);
    flags.forEach((f,i)=>waveFlag(f,elapsed+i));
    rail.draw(me?state:null,view,camera,me,elapsed,dt,soldiers,resolution);
    lightsFX.finish();
    muzzleFX.flush(canvas.height);
    burns.step(dt);
    if(chamber)chamber.update(elapsed,dt,resolution);
    else air(elapsed,resolution);
    post.begin(camera,me?soldiers:null,resolution);
    renderer.clear();
    renderer.render(scene,camera);
    if(drawHands) {
      renderer.render(handScene,handCam);
    }
    post.end();
  }
  return {
    draw,
    get overBudget(){return overBudget;},
    dispose(){size.dispose();renderer.dispose();renderer.forceContextLoss();}
  };
}
