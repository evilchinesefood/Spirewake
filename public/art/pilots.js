import * as T from 'three';
import {steelMaterial} from './foundry.js';
import {firingPose} from './viewmodel.js';
import {glow} from './mesh.js';
import {weapon,heldWeapon} from './figures.js';
import {muzzleZ,handFlash,carriedScale} from './hand-rig.js';
import {newRig,pose} from './motion.js';
import {suitMeshes,detailBand} from './suits.js';

const radiant=new T.MeshBasicMaterial({vertexColors:true});
const cache=new Map();
const linear=new T.Color();
const smallWeapons=new Map();
const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.42});

// Tiny opponents used to carry the entire first-person mesh, including all
// of its engraved bolts and tubing. Reuse Fast's carried shapes at range.
export function carriedWeapon(slot,level=1){
  const key=slot*4+level;
  if(!smallWeapons.has(key)){
    const item=new T.Group();
    for(const part of suitMeshes(0,0,level)){
      if(part.joint!=='gun'+slot)continue;
      const compact=part.geometry.clone();
      const c=part.colors,colors=new Float32Array(c.length);
      for(let i=0;i<c.length;i+=3){
        linear.setRGB(c[i]/255,c[i+1]/255,c[i+2]/255,T.SRGBColorSpace);
        linear.toArray(colors,i);
      }
      compact.setAttribute('color',new T.BufferAttribute(colors,3));
      const mesh=new T.Mesh(compact,part.lit?radiant:metal);
      item.add(mesh);
    }
    // Keep the flash and tracer origins fixed through the mesh change.
    item.scale.z=-muzzleZ[slot]*carriedScale/(slot===1?.82:.699);
    smallWeapons.set(key,item);
  }
  return smallWeapons.get(key).clone();
}

// All vertices of a hard plate follow one bone. Batch plates by finish so
// armor and lights need just two draws per soldier, independent of joint count.
function skin(model,lod,lit){
  const {style,team,joints}=model;
  const key=style*8+lod*2+Number(lit);
  if(cache.has(key))return cache.get(key)[team];
  const names=Object.keys(joints);
  const xyz=[],normals=[],uv=[],rgb=[[],[]],index=[],bones=[],weights=[];
  const red=suitMeshes(style,0,lod),blue=suitMeshes(style,1,lod);
  for(let i=0;i<red.length;i++){
    const part=red[i],bone=names.indexOf(part.joint);
    if(bone<0||part.lit!==lit)continue;
    const {geometry}=part;
    const offset=xyz.length/3;
    for(const element of geometry.index.array)index.push(element+offset);
    const {position,normal}=geometry.attributes;
    for(let j=0;j<position.count;j++){
      const x=position.getX(j),y=position.getY(j),z=position.getZ(j);
      xyz.push(x,y,z);
      bones.push(bone,0,0,0);weights.push(255,0,0,0);
      if(!lit){
        normals.push(Math.round(normal.getX(j)*32767),Math.round(normal.getY(j)*32767),Math.round(normal.getZ(j)*32767));
        uv.push(x*1.4+z*.81+.34,y*1.48-z*.36+.22);
      }
      for(let t=0;t<2;t++){
        const colors=t?blue[i].colors:part.colors;
        linear.setRGB(colors[j*3]/255,colors[j*3+1]/255,colors[j*3+2]/255,T.SRGBColorSpace);
        rgb[t].push(Math.round(linear.r*65535),Math.round(linear.g*65535),Math.round(linear.b*65535));
      }
    }
  }
  // Rigid plates need only one byte per joint and weight. Both paint
  // variants keep the same GPU buffers except for the linear color stream.
  const attributes={
    position:new T.Float32BufferAttribute(xyz,3),
    skinWeight:new T.Uint8BufferAttribute(weights,4,true),
    skinIndex:new T.Uint8BufferAttribute(bones,4)
  };
  if(!lit){
    attributes.normal=new T.Int16BufferAttribute(normals,3,true);
    attributes.uv=new T.Float32BufferAttribute(uv,2);
  }
  const triangles=new T.Uint16BufferAttribute(index,1);
  const variants=rgb.map(colors=>{
    const g=new T.BufferGeometry();
    g.setIndex(triangles);
    for(const [name,data] of Object.entries(attributes))g.setAttribute(name,data);
    g.setAttribute('color',new T.Uint16BufferAttribute(colors,3,true));
    return g;
  });
  cache.set(key,variants);
  return variants[team];
}

// Keep the team paint visible beneath the catwalks. This is a rim light
// on the visible surface, with a stronger response on raised metal edges.
function suitMaterial(){
  const mat=steelMaterial(true);
  const finish=mat.onBeforeCompile;
  mat.onBeforeCompile=shader=>{
    finish(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
      float rim=1.-clamp(dot(normalize(vViewPosition),normal),0.,1.);
      float key=.55+.45*max(0.,normal.y);
      vec3 reflection=mix(vec3(.089,.16,.28),vec3(.48,.32,.18),
        smoothstep(.14,.79,normal.y-normal.x*.36));
      outgoingLight+=reflection*rim*rim*key*(.26+.74*pits);
      outgoingLight+=vColor.rgb*(.074+.14*key)*pits;
      #include <opaque_fragment>
    `);
  };
  mat.customProgramCacheKey=()=> 'pilot-plate';
  return mat;
}

export function makePilot(id,team,style){
  const model=newRig(id,team,style);
  const skeleton=new T.Skeleton(Object.values(model.joints));
  model.shells=[0,1,2,3].map(lod=>[skin(model,lod,false),skin(model,lod,true)]);
  // Swap buffers on the same pair of skinned meshes. Do not evaluate
  // transforms or skeleton inverses on invisible copies every frame.
  model.layers=[false,true].map(lit=>{
    const suit=new T.SkinnedMesh(model.shells[0][Number(lit)],lit?radiant:suitMaterial());
    suit.bind(skeleton,new T.Matrix4());
    suit.boundingSphere=new T.Sphere(new T.Vector3(0,.65,0),2);
    model.group.add(suit);
    return suit;
  });
  model.detail=-1;
  model.weaponDetail=-1;
  model.equipment=new Map();
  model.action={};
  model.spark=glow(model.joints.gun,0x5dedff,.78,.84);
  return model;
}

const shellSizes=[13,42,106],equipmentSizes=[33,118];
export function animatePilot(model,p,state,dt,eye,pixelsPerRadian){
  pose(model,p,state,dt);
  if(!model.group.visible)return;
  const size=pixelsPerRadian/Math.max(.1,model.group.position.distanceTo(eye));
  const detail=detailBand(size,model.detail,shellSizes);
  if(model.detail!==detail){
    model.detail=detail;
    const shell=model.shells[detail];
    model.layers[0].geometry=shell[0];
    model.layers[1].geometry=shell[1];
  }
  const band=detailBand(size,model.weaponDetail,equipmentSizes);
  const key=model.weapon*3+band;
  if(model.carriedKey!==key){
    model.carried?.removeFromParent();
    let item=model.equipment.get(key);
    if(!item){
      item=band===2?heldWeapon(model.weapon):band===1?weapon(model.weapon,true):carriedWeapon(model.weapon);
      if(band){
        item.scale.setScalar(carriedScale);
        item.position.y=-handFlash[model.weapon][1]*carriedScale;
      }
      item.traverse(o=>{if(o.material?.isMeshStandardMaterial)o.receiveShadow=true;});
      model.equipment.set(key,item);
    }
    model.joints.gun.add(item);
    model.carried=item;model.carriedKey=key;model.weaponDetail=band;
  }
  if(model.carried.cycle){
    model.action.gun=model.weapon;
    model.carried.cycle(firingPose(model.action,model.shotKind,model.shotTime+.014));
  }
  const hit=Math.max(0,1-model.hitTime/.19)**2;
  model.layers[0].material.emissive.setRGB(hit*.62,hit*.18,hit*.045);
  model.spark.visible=model.flash;
  if(model.flash){
    model.spark.position.set(0,0,muzzleZ[model.weapon]*carriedScale);
    const violet=model.weapon===1||model.shotKind==='orb';
    model.spark.material.color.set(violet?0xd98aff:model.weapon===2?0x4ef4ff:0xff8634);
    model.spark.material.opacity=1-model.shotTime/.086;
  }
}


// Only the lights, shell paint, rig and transforms are per-player.
// All vertex data and standard equipment materials are shared.
export function releasePilot(model){
  model.group.removeFromParent();
  model.layers[0].skeleton.dispose();
  model.layers[0].material.dispose();
  model.spark.material.dispose();
  model.footprint?.material.dispose();
  for(const item of model.equipment.values()){
    if(!item.cycle)continue;
    item.traverse(part=>{
      if(part.material?.isMeshBasicMaterial)part.material.dispose();
    });
  }
}
