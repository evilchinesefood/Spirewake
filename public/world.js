import * as T from 'three';
import {stands} from '../shared/arena.js';
import {buildArena} from './art/arena.js';
import {buildSpace} from './art/space.js';
import {createSoldier, createFlag, waveFlag, weapon, hands} from './art/figures.js';
import {mesh, finish, glow} from './art/mesh.js';

const ico = new T.IcosahedronGeometry(1,0);
const orbShape = new T.IcosahedronGeometry(1,1);
const rod = new T.CylinderGeometry(1,1,1,6);
const hoop = new T.TorusGeometry(1,.035,5,36);
const shadow = new T.CircleGeometry(1,14);
const shadowMat = new T.MeshBasicMaterial({color:0x161c22,transparent:true,opacity:.40,depthWrite:false});
const up = new T.Vector3(0,1,0);
const target = new T.Vector3();
const damp = (rate, dt) => 1-Math.exp(-rate*dt);

function lights(scene, intensity=1) {
  scene.add(new T.HemisphereLight(0xdde8ed,0x80776b,1.88*intensity));
  const sun=new T.DirectionalLight(0xffe0b1,2.38*intensity);
  sun.position.set(-31,52,21);
  scene.add(sun);
  const fill=new T.DirectionalLight(0x84b4ce,.78*intensity);
  fill.position.set(23,13,-36);
  scene.add(fill);
}

function fading(color, opacity=1, wireframe=false) {
  return new T.MeshBasicMaterial({color,transparent:true,opacity,wireframe,depthWrite:false,
    blending:T.AdditiveBlending, toneMapped:false});
}

function bolt(parent, a, b, radius, material) {
  const v = b.clone().sub(a);
  if (v.lengthSq() < .0001) return;
  const obj=mesh(parent,rod,material);
  obj.position.copy(a).lerp(b,.5);
  obj.scale.set(radius,v.length(),radius);
  obj.quaternion.setFromUnitVectors(up,v.normalize());
  return obj;
}

function createEffect(e,localId,camera) {
  const group=new T.Group();
  const ray=e.kind==='beam' || e.kind==='sniper';
  if(ray) {
    const a=new T.Vector3(e.x,e.y,e.z), b=new T.Vector3(e.ex,e.ey,e.ez);
    if(e.owner===localId) a.set(.26,-.18,-.76).applyQuaternion(camera.quaternion).add(camera.position);
    const color=e.kind==='sniper'?0xffce90:0x69dfff;
    bolt(group,a,b,e.kind==='sniper'?.016:.039,fading(color,.7));
    bolt(group,a,b,.015,fading(0xf5fff0));
    const tip=glow(group,color,.9,.65);
    tip.position.copy(b);
  } else {
    group.position.set(e.x,e.y,e.z);
    const combo=e.kind==='combo';
    const color=combo?0x87ddff:0xff944a;
    mesh(group,ico,fading(color,.75,true));
    mesh(group,orbShape,fading(combo?0x7299ff:0xffbd70,.20)).scale.setScalar(.65);
    const ring=mesh(group,hoop,fading(combo?0xf0d7ff:0xffd0a2,.82));
    ring.rotation.x=Math.PI/2.4;
    const flash=glow(group,color,3.4,.90);
    flash.position.y=.05;
  }
  group.traverse(o=>{if(o.material) o.userData.opacity=o.material.opacity;});
  return {group,ray,age:0,radius:e.kind==='combo'?6.4:3.65,ttl:ray?.17:.43};
}

function discard(group) {
  group.removeFromParent();
  group.traverse(obj=>{
    if (obj.material?.transparent && obj.material!==shadowMat) obj.material.dispose();
  });
}

function projectile(q) {
  const root=new T.Group(), orb=q.kind==='orb';
  const color=orb?0x67ceff:0xff8f48;
  const body=mesh(root,orb?orbShape:ico,finish(orb?0xa9fcff:0xffbe78,true));
  body.scale.setScalar(orb?.27:.15);
  const ring=mesh(root,hoop,finish(orb?0x8d99ff:0xffaf6f,true));
  ring.scale.setScalar(orb?.40:.18);
  const halo=glow(root,color,orb?1.85:1.45,.77);
  const trail=mesh(root,rod,finish(color,true));
  trail.visible=false;
  trail.scale.set(.058,.76,.058);
  return {group:root,body,ring,halo,trail,orb};
}

export function createWorld(canvas) {
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'});
  renderer.outputColorSpace=T.SRGBColorSpace;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
  renderer.autoClear=false;
  renderer.setClearColor(0x0b1422);
  const scene=new T.Scene();
  scene.fog=new T.FogExp2(0x53636c,.00305);
  lights(scene);
  const sky=buildSpace(scene);
  buildArena(scene);

  const camera=new T.PerspectiveCamera(75,1,.08,950);
  camera.rotation.order='YXZ';
  const handScene=new T.Scene(), handCam=new T.PerspectiveCamera(57,1,.02,3);
  lights(handScene,.87);
  const held=new T.Group();
  handScene.add(held);
  held.scale.setScalar(.55);
  held.add(hands());
  const firstWeapons=[null,weapon(1),weapon(2),weapon(3)];
  for(const item of firstWeapons.slice(1))held.add(item);
  const muzzle=glow(held,0xfad6aa,.24,.92);
  const flags=stands.map((s,i)=>{
    const flag=createFlag(i);
    flag.pole.position.set(s.x,.55,s.z);
    scene.add(flag.pole);
    return flag;
  });
  const soldiers=new Map(), shots=new Map(), effects=new Map();
  let elapsed=0, phase=0, lastW=0, lastH=0, wasPlaying=false, lastRound=null;
  let currentGun=2, switchOffset=0, walking=0;

  function resize() {
    const w=Math.max(1,canvas.clientWidth),h=Math.max(1,canvas.clientHeight);
    if(w===lastW && h===lastH)return;
    lastW=w;lastH=h;
    renderer.setSize(w,h,false);
    camera.aspect=handCam.aspect=w/h;
    camera.updateProjectionMatrix();
    handCam.updateProjectionMatrix();
  }

  function avatars(state,localId,dt) {
    const present=new Set();
    for(const p of state.players) {
      if (p.id===localId || !p.alive) continue;
      present.add(p.id);
      let model=soldiers.get(p.id);
      if (!model || model.team!==p.team) {
        if(model)model.group.removeFromParent();
        model=createSoldier(p.team);model.team=p.team;
        const footprint=mesh(model.group,shadow,shadowMat,0,.028,0);
        footprint.scale.set(.31,.28,.31);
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
      const dist=newlyVisible?0:Math.hypot(group.position.x-beforeX,group.position.z-beforeZ);
      const moving=Math.min(1,dist/Math.max(dt*4,.001));
      model.step+=dist*4.8;
      const stride=Math.sin(model.step)*moving;
      group.rotation.y=p.yaw;
      model.legs[0].rotation.x=stride*.53; model.legs[1].rotation.x=-stride*.53;
      model.torso.position.y=Math.abs(stride)*.041;
      model.torso.rotation.x=T.MathUtils.clamp(p.pitch,-.5,.5)*.22;
      model.footprint.visible=Math.abs(group.position.y)<.2;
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
        shot.trail.position.copy(dir).multiplyScalar(-.39);
      }
      shot.group.position.lerp(dst,damp(27,dt));
      const nearCamera=shot.group.position.distanceTo(camera.position);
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
      reported.add(e.id);
      if(effects.has(e.id))continue;
      const effect=createEffect(e,localId,camera);
      effects.set(e.id,effect);scene.add(effect.group);
    }
    for(const [id,fx] of effects) {
      fx.age+=dt;
      const t=Math.min(1,fx.age/fx.ttl);
      if(t===1){
        fx.group.visible=false;
        if(!reported.has(id)){discard(fx.group);effects.delete(id);}
        continue;
      }
      if(!fx.ray)fx.group.scale.setScalar(.14+fx.radius*Math.pow(t,.6));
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
      shots.clear();effects.clear();
    }
  }

  function draw(state,localId,view={},dt=1/60) {
    dt=Math.max(0,Math.min(dt,.10));
    elapsed+=dt;
    resize();
    const me=state?.players.find(p=>p.id===localId);
    let drawHands=false;
    if(!me)preview(dt);
    else {
      const roundChanged=lastRound!==state.round;
      const eye=target.set(me.x,me.y+(me.alive?1.55:.60),me.z);
      if(!wasPlaying || roundChanged || camera.position.distanceToSquared(eye)>12)camera.position.copy(eye);
      else camera.position.lerp(eye,damp(32,dt));
      camera.rotation.set(view.pitch??me.pitch,view.yaw??me.yaw,0,'YXZ');
      camera.fov=view.zoom?27:76;
      lastRound=state.round;
      avatars(state,localId,dt);
      objective(state,localId);
      combat(state,localId,dt);
      const active=view.weapon||me.weapon||2;
      if(active!==currentGun){switchOffset=.13;currentGun=active;}
      switchOffset*=Math.exp(-dt*12);
      const moving=Number(Boolean(view.moving));
      walking+=(moving-walking)*damp(12,dt);
      const kick=view.firing?1:0;
      const sway=Math.sin(elapsed*9)*walking;
      held.position.set(.318+sway*.007,-.269-switchOffset+Math.abs(sway)*.005,-.49+kick*.016);
      held.rotation.set(.055+kick*.045,.12,-.035+sway*.012);
      for(let i=1;i<=3;i++)firstWeapons[i].visible=i===active;
      muzzle.visible=Boolean(kick);
      muzzle.material.color.set(active===2?0x82f4ff:0xffbc6f);
      muzzle.position.set(0,.028,[-.6,-.87,-.64,-.60][active]);
      drawHands=me.alive&&!view.zoom&&state.phase==='playing';
    }
    wasPlaying=Boolean(me);
    camera.updateProjectionMatrix();
    sky.position.copy(camera.position);
    flags.forEach((f,i)=>waveFlag(f,elapsed+i));
    renderer.clear();
    renderer.render(scene,camera);
    if(drawHands) {
      renderer.clearDepth();
      renderer.render(handScene,handCam);
    }
  }
  return {draw};
}
