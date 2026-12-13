import * as T from 'three';
import {armor} from './foundry.js';
import {glow} from './mesh.js';
import {weapon,muzzleZ} from './figures.js';
import {newRig,pose} from './motion.js';
import {suitMeshes} from './suits.js';

const radiant=new T.MeshBasicMaterial({vertexColors:true});
const cache=new Map();
const linear=new T.Color();
const smallWeapons=new Map();
const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.56,metalness:.42});

// Tiny opponents used to carry the entire first-person mesh, including all
// of its engraved bolts and tubing. Reuse Fast's carried shapes at range.
function distantWeapon(slot){
  if(!smallWeapons.has(slot)){
    const item=new T.Group();
    for(const part of suitMeshes(0,0,1)){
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
    item.position.y=.028;
    item.scale.z=-muzzleZ[slot]*.71/(slot===1?.82:.699);
    smallWeapons.set(slot,item);
  }
  return smallWeapons.get(slot).clone();
}

// All vertices of a hard plate follow one bone. Batch plates by finish so
// armor and lights need just two draws per soldier, independent of joint count.
function skin(model,lod,lit){
  const {style,team,joints}=model;
  const key=[style,team,lod,lit].join('/');
  if(cache.has(key))return cache.get(key);
  const names=Object.keys(joints);
  const xyz=[],normals=[],uv=[],rgb=[],index=[],bones=[],weights=[];
  for(const part of suitMeshes(style,team,lod)){
    const bone=names.indexOf(part.joint);
    if(bone<0||part.lit!==lit)continue;
    const {geometry,colors}=part;
    const offset=xyz.length/3;
    for(const element of geometry.index.array)index.push(element+offset);
    const {position,normal}=geometry.attributes;
    for(let i=0;i<position.count;i++){
      const x=position.getX(i),y=position.getY(i),z=position.getZ(i);
      xyz.push(x,y,z);
      normals.push(normal.getX(i),normal.getY(i),normal.getZ(i));
      bones.push(bone,0,0,0);weights.push(1,0,0,0);
      uv.push(x*1.4+z*.81+.34,y*1.48-z*.36+.22);
      linear.setRGB(colors[i*3]/255,colors[i*3+1]/255,colors[i*3+2]/255,T.SRGBColorSpace);
      rgb.push(linear.r,linear.g,linear.b);
    }
  }
  const g=new T.BufferGeometry();
  g.setIndex(index);
  for(const [name,data,size] of [['position',xyz,3],['normal',normals,3],['color',rgb,3],['uv',uv,2],['skinWeight',weights,4]])
    g.setAttribute(name,new T.Float32BufferAttribute(data,size));
  g.setAttribute('skinIndex',new T.Uint16BufferAttribute(bones,4));
  cache.set(key,g);
  return g;
}

export function makePilot(id,team,style){
  const model=newRig(id,team,style);
  const skeleton=new T.Skeleton(Object.values(model.joints));
  model.levels=[1,2,3].map(lod=>[false,true].map(lit=>{
    const suit=new T.SkinnedMesh(skin(model,lod,lit),lit?radiant:armor);
    suit.bind(skeleton,new T.Matrix4());
    // Enclose all poses, including the extended hook hand and prone legs.
    suit.boundingSphere=new T.Sphere(new T.Vector3(0,.65,0),2);
    model.group.add(suit);
    return suit;
  }));
  model.detail=2;
  model.armory=[null,weapon(1),weapon(2),weapon(3)];
  for(const item of model.armory.slice(1)){
    item.scale.setScalar(.71);
    model.joints.gun.add(item);
  }
  model.compact=[null,distantWeapon(1),distantWeapon(2),distantWeapon(3)];
  for(const item of model.compact.slice(1))model.joints.gun.add(item);
  model.distant=false;
  model.spark=glow(model.joints.gun,0x5dedff,.78,.84);
  return model;
}

export function animatePilot(model,p,state,dt,eye,pixelsPerRadian){
  pose(model,p,state,dt);
  const size=pixelsPerRadian/Math.max(.1,model.group.position.distanceTo(eye));
  // Hysteresis at each boundary avoids flickering between shells.
  if(size>92)model.detail=2;
  else if(size<19)model.detail=0;
  else if(size>25&&size<76)model.detail=1;
  if(size<36)model.distant=true;
  else if(size>46)model.distant=false;
  for(let i=0;i<3;i++){
    for(const layer of model.levels[i])layer.visible=model.detail===i;
    model.armory[i+1].visible=!model.distant&&model.weapon===i+1;
    model.compact[i+1].visible=model.distant&&model.weapon===i+1;
  }
  model.spark.visible=model.flash;
  if(model.flash){
    model.spark.position.set(0,.028,muzzleZ[model.weapon]*.71);
    const violet=model.weapon===1||model.shotKind==='orb';
    model.spark.material.color.set(violet?0xd98aff:model.weapon===2?0x4ef4ff:0xff8634);
    model.spark.material.opacity=1-model.shotTime/.086;
  }
}
