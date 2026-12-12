import {loads} from './art/foundry.js';
import {skyrail} from './art/skyrail.js';
import {postProcess} from './art/post.js';
import * as T from 'three';
import {stands, floorY} from '../shared/arena.js';
import {buildArena} from './art/arena.js';
import {buildSpace} from './art/space.js';
import {createSoldier, createFlag, waveFlag, weapon, hands, muzzleZ} from './art/figures.js';
import {mesh, finish, glow, teamColors, seeded} from './art/mesh.js';

const ico = new T.IcosahedronGeometry(1,0);
const orbShape = new T.IcosahedronGeometry(1,1);
const rod = new T.CylinderGeometry(1,1,1,6);
const hoop = new T.TorusGeometry(1,.035,5,36);
const shadow = new T.CircleGeometry(1,14);
const shadowMat = new T.MeshBasicMaterial({color:0x161c22,transparent:true,opacity:.40,depthWrite:false});
const up = new T.Vector3(0,1,0);
const target = new T.Vector3();
const isShot=e=>!['pickup','impact','combo','blast'].includes(e.kind);
const damp = (rate, dt) => 1-Math.exp(-rate*dt);

export function lights(scene, hands=false) {
  scene.add(new T.HemisphereLight(0xb2ccff,0x625486,hands ? 1.04 : .76));
  const sun=new T.DirectionalLight(0xffbc80,hands ? 3.6 : 4.35);
  sun.position.set(-69,46,-50);
  scene.add(sun);
  const fill=new T.DirectionalLight(0x96c9ff,hands ? 1.95 : 1.43);
  fill.position.set(23,12,36);
  scene.add(fill);
  const rim=new T.DirectionalLight(0xb5e9ff,hands?3.36:1.1);
  rim.position.set(-2,1.3,-.47);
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
    const light=new T.PointLight(teamColors[i].signal,170,18);
    light.position.set(0,4,stand.z*.92);
    scene.add(light);
    const gate=new T.PointLight(0xff9d53,87,13,2);
    gate.position.set(i?5:-5,4.85,stand.z*.79);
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
    impact ? teamColors[e.team].signal : combo ? 0x8760ff : 0xff6618;
  const start=new T.Vector3(e.x,e.y,e.z);
  const end=ray ? new T.Vector3(e.ex,e.ey,e.ez) : start;
  const beams=[];
  if(ray) {
    for(const [r,c,opacity] of [[.073,color,.21],[.033,color,.86],[.013,0xffffff,1]]){
      const obj=mesh(group,rod,fading(c,opacity));
      obj.scale.set(r,1,r);
      beams.push(obj);
    }
    glow(group,color,1.3,.85).position.copy(end);
  } else {
    group.position.copy(start);
    if(!impact) {
      const ring=mesh(group,hoop,fading(combo?0x91cbff:0xffae4c,.72));
      ring.rotation.x=Math.PI/2.4;
      const cloud=mesh(group,orbShape,fading(color,.15));
      cloud.scale.setScalar(.72);
    }
    glow(group,color,impact?2.6:4,1);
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
  return {group,ray,beams,start,end,color,owner:e.owner,age:0,radius,ttl:ray?.135:impact?.27:.43};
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
  const trail=mesh(root,rod,finish(color,true));
  trail.visible=false;
  trail.scale.set(.045,2.42,.045);
  if (!orb){
    const plume=glow(root,0xff5b13,1,.96);
    trail.add(plume);
    plume.scale.set(24,.45,1);
  }
  return {group:root,body,ring,halo,trail,orb};
}

export async function createWorld(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=T.SRGBColorSpace;
  // Bound fill cost on high-DPI screens. Scale only the 3D buffer so the HUD
  // and aim point stay at native resolution, even on integrated graphics.
  const native = new URLSearchParams(location.search).get('quality') === 'native';
  let resolution=1, sampleTime=0, frames=0, overBudget=false;
  renderer.autoClear=false;
  renderer.setClearColor(0x0b1422);
  const scene=new T.Scene();
  scene.fog=new T.FogExp2(0x5d6374,.0117);
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  lights(scene);
  const arena=new T.Group();
  buildArena(arena);
  const post=postProcess(renderer);
  const rail=skyrail(arena,scene);
  arena.traverse(o=>{
    if (o.isMesh && o.material.isMeshStandardMaterial) o.castShadow=o.receiveShadow=true;
  });
  scene.add(arena);
  const sky=buildSpace(scene);
  await Promise.all(loads);
  // The same equirectangular nebula provides roughness-filtered image-based lighting.
  const environment=sky.children[0].material.map.clone();
  environment.mapping=T.EquirectangularReflectionMapping;
  environment.needsUpdate=true;
  scene.environment=environment;
  scene.environmentIntensity=1.03;

  const camera=new T.PerspectiveCamera(75,1,.08,950);
  camera.rotation.order='YXZ';
  const handScene=new T.Scene(), handCam=new T.PerspectiveCamera(57,1,.02,3);
  lights(handScene,true);
  handScene.environment=environment;
  handScene.environmentIntensity=1.31;
  const held=new T.Group();
  handScene.add(held);
  held.scale.setScalar(.55);
  held.add(hands());
  const firstWeapons=[null,weapon(1),weapon(2),weapon(3)];
  for(const item of firstWeapons.slice(1))held.add(item);
  const muzzle=glow(held,0xfad6aa,.77,.92);
  const origin=new T.Vector3();
  const fill=new T.PointLight(0x54dcff,.1,1);
  held.add(fill);
  const burst=new T.PointLight(0xffffff,0,12);
  scene.add(burst);
  let bank=0, rush=0, recoil=0, fired=false;
  const flags=stands.map((s,i)=>{
    const flag=createFlag(i);
    flag.pole.position.set(s.x,.55,s.z);
    scene.add(flag.pole);
    return flag;
  });
  const soldiers=new Map(), shots=new Map(), effects=new Map(), pickups=new Set();
  let elapsed=0, phase=0, lastW=0, lastH=0, wasPlaying=false, lastRound=null;
  let currentGun=2, switchOffset=0, walking=0;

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
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
    if(w===lastW && h===lastH)return;
    lastW=w;lastH=h;
    const density=Math.min(window.devicePixelRatio||1,1.6,Math.sqrt(2500000/(w*h)));
    renderer.setDrawingBufferSize(w,h,density*resolution);
    camera.aspect=handCam.aspect=w/h;
    camera.updateProjectionMatrix();
    handCam.updateProjectionMatrix();
  }

  function avatars(state,localId,dt) {
    const present=new Set();
    for(const p of state.players) {
      if(p.id===localId) continue;
      if(!p.alive){
        const fallen=soldiers.get(p.id);
        if(fallen?.group.visible && p.respawn>2.74) {
          present.add(p.id);
          const t=(3-p.respawn)/.26;
          fallen.torso.rotation.x=t*1.46;
          fallen.group.scale.setScalar(1-t*t);
          fallen.flash.visible=false;
        }
        continue;
      }
      present.add(p.id);
      let model=soldiers.get(p.id);
      if (!model || model.team!==p.team) {
        if(model)model.group.removeFromParent();
        model=createSoldier(p.team);model.team=p.team;
        const footprint=mesh(model.group,shadow,shadowMat,0,.028,0);
        footprint.scale.set(.5,.42,.5);
        footprint.rotation.x=-Math.PI/2;
        model.footprint=footprint;
        scene.add(model.group);soldiers.set(p.id,model);
      }
      const group=model.group, dst=target.set(p.x,p.y,p.z);
      const beforeX=group.position.x,beforeZ=group.position.z;
      const newlyVisible=!group.visible || model.lastX===null || group.position.distanceToSquared(dst)>36;
      if(newlyVisible)group.position.copy(dst);
      else group.position.lerp(dst,damp(25,dt));
      group.visible=true;
      group.scale.setScalar(1);
      const dist=newlyVisible?0:Math.hypot(group.position.x-beforeX,group.position.z-beforeZ);
      const moving=Math.min(1,dist/Math.max(dt*4,.001));
      model.step+=dist*1.88;
      const stride=Math.sin(model.step)*moving;
      group.rotation.y=p.yaw;
      for(let i=0;i<2;i++){
        const swing=i===0 ? stride : -stride;
        model.legs[i].rotation.x=p.grounded?.235+(i?-.2:.2)*(1-moving)+swing*.61:i===0?.88:.1;
        model.knees[i].rotation.x=p.grounded?-.37-Math.max(0,-swing)*.68:-.92;
      }
      model.flinch*=Math.exp(-dt*13);
      model.torso.position.y=.825+Math.abs(stride)*.048;
      model.torso.rotation.x=T.MathUtils.clamp(p.pitch,-.76,.76)*.6-.095-.07*moving+model.flinch*.29;
      model.torso.rotation.z=model.flinch*.17;
      model.flash.visible=state.effects.some(e=>e.owner===p.id&&isShot(e));
      model.flash.position.set(.097,.41,-.35+muzzleZ[p.weapon]*.74);
      const floor=floorY(p.x,p.z,p.y);
      model.footprint.visible=Number.isFinite(floor)&&p.y-floor<3;
      if(model.footprint.visible)model.footprint.position.y=floor-group.position.y+.06;
      for(let i=1;i<=3;i++)model.armory[i].visible=i===p.weapon;
      model.lastX=p.x;model.lastZ=p.z;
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

  function combat(state,localId,dt) {
    const present=new Set();
    let closest=18;
    burst.intensity=0;
    for(const q of state.projectiles) {
      present.add(q.id);
      let shot=shots.get(q.id);
      const dst=target.set(q.x,q.y,q.z);
      if(!shot){
        shot=projectile(q);shots.set(q.id,shot);
        shot.group.position.copy(dst);scene.add(shot.group);
      }
      const delta=dst.clone().sub(shot.group.position);
      if(!shot.orb && delta.lengthSq()>.0001) {
        const dir=delta.normalize();
        shot.trail.quaternion.setFromUnitVectors(up,dir);
        shot.trail.visible=true;
        shot.trail.position.copy(dir).multiplyScalar(-1.24);
      }
      shot.group.position.lerp(dst,damp(27,dt));
      const nearCamera=shot.group.position.distanceTo(camera.position);
      if(nearCamera<closest) {
        closest=nearCamera;
        burst.position.copy(shot.group.position);
        burst.color.set(shot.orb?0x33acff:0xff5415);
        burst.intensity=shot.orb?22:14;
      }
      const apparentScale=q.owner===localId ? T.MathUtils.smoothstep(nearCamera,1.15,3.4) : 1;
      shot.group.visible=apparentScale>.02;
      shot.group.scale.setScalar(apparentScale);
      shot.ring.rotation.set(elapsed*3,elapsed*5,0);
      shot.body.rotation.y=elapsed*3;
      shot.halo.material.opacity=.7+Math.sin(elapsed*29)*.12;
    }
    for(const [id,shot] of shots) if(!present.has(id)){discard(shot.group);shots.delete(id);}
    const reported=new Set();
    for(const e of state.effects) {
      if(['salvo','orb','rocket'].includes(e.kind))continue;
      reported.add(e.id);
      if(effects.has(e.id)||pickups.has(e.id))continue;
      rail.event(e);
      if(e.kind==='pickup'){
        pickups.add(e.id);
        continue;
      }
      const victim=soldiers.get(e.victim);
      if(victim)victim.flinch=1;
      const effect=createEffect(e);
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
      const power=(1-t)**3*(fx.ray?7:fx.radius*34);
      if(power>burst.intensity){
        burst.intensity=power;
        burst.color.set(fx.color);
        burst.position.copy(fx.end);
        burst.position.y+=.42;
      }
      fx.age+=dt;
      fx.group.traverse(o=>{if(o.material)o.material.opacity=o.userData.opacity*(1-t);});
    }
  }

  function preview(dt) {
    phase+=dt*.059;
    const widescreen=Math.max(1,1.57/camera.aspect);
    camera.position.set((-85+Math.sin(phase)*4.0)*widescreen,33.8+1.5*Math.sin(phase*.71),93*widescreen);
    camera.lookAt(0,7,-23+Math.sin(phase*.62)*2);
    camera.fov=47;
    for(const [i,flag] of flags.entries()){
      flag.pole.visible=true;
      flag.pole.scale.setScalar(1);
      flag.pole.rotation.set(0,i===0?-.44:.44,0);
      flag.pole.position.set(stands[i].x,.55,stands[i].z);
    }
    if(wasPlaying){
      for(const model of soldiers.values())model.group.visible=false;
      for(const shot of shots.values())discard(shot.group);
      for(const fx of effects.values())discard(fx.group);
      shots.clear();effects.clear();pickups.clear();
    }
  }

  function draw(state,localId,view={},dt=1/60) {
    resize(dt);
    dt=Math.max(0,Math.min(dt,.10));
    elapsed+=dt;
    const me=state?.players.find(p=>p.id===localId);
    let drawHands=false;
    if(!me){preview(dt);burst.intensity=0;}
    else {
      const roundChanged=lastRound!==state.round;
      const body=view.body || me;
      const eye=target.set(body.x,body.y+(me.alive?1.55:.60),body.z);
      if(!wasPlaying || roundChanged || camera.position.distanceToSquared(eye)>12)camera.position.copy(eye);
      else camera.position.lerp(eye,damp(68,dt));
      const active=view.weapon||me.weapon||2;
      if(active!==currentGun){switchOffset=.14;currentGun=active;}
      switchOffset*=Math.exp(-dt*14);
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
      recoil*=Math.exp(-dt*14);
      if(view.firing&&!fired)recoil=active===2?.74:1;
      fired=view.firing;
      const kick=recoil*(view.reduceMotion?.34:1);
      camera.rotation.set((view.pitch??me.pitch)+motion*kick*.016,yaw,
        -motion*bank*(.025+rush*.038),'YXZ');
      camera.fov=view.zoom?27:78+motion*(walking*2+rush*9);
      lastRound=state.round;
      held.position.set(.234+sway*.009-motion*bank*.023,-.224-switchOffset+Math.abs(sway)*.008
        -motion*(rush*.04+body.vy*.0016),-.447+kick*.067);
      held.rotation.set(.056+kick*.131,.157,-.052+sway*.016-motion*bank*.099-kick*.071);
      for(let i=1;i<=3;i++)firstWeapons[i].visible=i===active;
      muzzle.visible=fired;
      muzzle.material.color.set(active===2?0x54dcff:0xff9232);
      muzzle.material.opacity=Math.min(1,recoil*2.25);
      muzzle.position.set(0,.028,muzzleZ[active]);
      fill.color.copy(muzzle.material.color);
      fill.intensity=.075+recoil*1.7;
      fill.position.copy(muzzle.position);
      // Map the separate viewmodel lens back to a world ray at the same pixel.
      muzzle.getWorldPosition(origin);
      const ratio=Math.tan(camera.fov*Math.PI/360)/Math.tan(handCam.fov*Math.PI/360);
      origin.x*=ratio;
      origin.y*=ratio;
      if(view.zoom)origin.set(.06,-.09,-.42);
      origin.applyQuaternion(camera.quaternion).add(camera.position);
      avatars(state,localId,dt);
      objective(state,localId);
      combat(state,localId,dt);
      drawHands=me.alive&&!view.zoom&&state.phase==='playing';
    }
    wasPlaying=Boolean(me);
    camera.updateProjectionMatrix();
    sky.position.copy(camera.position);
    flags.forEach((f,i)=>waveFlag(f,elapsed+i));
    rail.draw(state,view,camera,me,elapsed,dt);
    post.begin();
    renderer.clear();
    renderer.render(scene,camera);
    if(drawHands) {
      renderer.clearDepth();
      renderer.render(handScene,handCam);
    }
    post.end();
  }
  return {
    draw,
    get overBudget(){return overBudget;},
    dispose(){renderer.dispose();renderer.forceContextLoss();}
  };
}
