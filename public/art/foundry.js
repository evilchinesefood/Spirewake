// Formed metal sections, polished edge profiles and insulated supply lines.
import * as T from 'three';
import {mesh,finish,cyl} from './mesh.js';

const loader=new T.TextureLoader();
export const loads=[];
function surface(file,albedo=false) {
  let texture;
  loads.push(new Promise((resolve,reject)=>{
    texture=loader.load('/art/'+file,resolve,undefined,reject);
  }));
  texture.wrapS=texture.wrapT=T.RepeatWrapping;
  texture.anisotropy=4;
  if(albedo)texture.colorSpace=T.SRGBColorSpace;
  return texture;
}
const albedo=surface('surfaces/metal_plate_02_diff_2k.jpg'), relief=surface('surfaces/metal_plate_02_nor_gl_2k.jpg'), arm=surface('surfaces/metal_plate_02_arm_2k.jpg');
export function steelMaterial(equipment=false) {
  const mat=new T.MeshStandardMaterial({map:albedo,roughnessMap:arm,metalnessMap:arm,normalMap:relief,
    normalScale:new T.Vector2(1.18,1.18),roughness:equipment?.63:.84,metalness:equipment?.58:.49,vertexColors:true});
  // The scan modulates painted colors in linear space. Expose silver under the
  // deepest scratches and use the packed red channel for cavity occlusion.
  mat.onBeforeCompile=shader=>{
    shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',`
      vec3 surface=texture2D(map,vMapUv).rgb;
      float pits=texture2D(roughnessMap,vRoughnessMapUv).r;
      float alloy=smoothstep(.44,.66,surface.r);
      diffuseColor.rgb*=clamp(surface*vec3(2.35,2.8,3.25),.12,1.68)*pits*pits;
      diffuseColor.rgb+=alloy*.18;
    `);
  };
  return mat;
}
export const armor=steelMaterial(true);
export const structure=steelMaterial();
const tiles=new Map();
export function casing(name) {
  if(!tiles.has(name)){
    const map=surface('baked/'+name+'.webp',true);
    const mat=new T.MeshStandardMaterial({map,roughnessMap:arm,metalnessMap:arm,normalMap:relief,
      roughness:.81,metalness:.43,normalScale:new T.Vector2(1.5,1.5),
      emissive:0xffffff,emissiveMap:map,emissiveIntensity:name==='hatch'?.025:name==='dynamo'?.78:name.startsWith('gantry')?.61:.21});
    tiles.set(name,mat);
  }
  return tiles.get(name);
}
export const soot=0x10141c, iron=0x414d59, edge=0xa3a5a1, copper=0xcd6828;
const shaped=(t,n)=>Math.sign(t)*Math.abs(t)**n;
// A horizontal section is [height, full width, full depth, forward offset, lateral offset].
// Paired rows around a chamfer give a tight curved highlight without flat facets.
export function loft(g,x,y,z,rows,color,power=.51,steps=24,light=false){
  const v=[],idx=[],rgb=[];
  rows.forEach(([dy,w,d,dz=0,dx=0],j)=>{
    for(let k=0;k<steps;k++){
      const a=Math.PI*2*k/steps;
      v.push(dx+w*.5*shaped(Math.cos(a),power),dy,dz+d*.5*shaped(Math.sin(a),power));
      const rim=j===1||j===rows.length-2;
      const f=light?1:rim?1.42:j===0?.47:1;
      rgb.push(f,f,f);
      if(j){
        const i=(j-1)*steps+k,b=(j-1)*steps+(k+1)%steps;
        idx.push(i,i+steps,b,b,i+steps,b+steps);
      }
    }
  });
  const last=(rows.length-1)*steps;
  for(let k=1;k<steps-1;k++)idx.push(0,k,k+1,last,last+k+1,last+k);
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(v,3));
  geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return mesh(g,geo,finish(color,light),x,y,z);
}
export function cast(g,x,y,z,w,h,d,paint,cut=.12,light=false) {
  const a=Math.min(w,h,d)*cut,half=h/2;
  // Narrow engravings and inspection lights do not need six rings of
  // sixteen vertices. Preserve the beveled edge even on the narrow strip.
  if(Math.min(w,h,d)<.012)return loft(g,x,y,z,
    [[-half,w-2*a,d-2*a],[-half+a,w,d],[half-a,w,d],[half,w-2*a,d-2*a]],
    paint,.32,8,light);
  return loft(g,x,y,z,[[-half,w-2*a,d-2*a],[-half+a*.4,w-.64*a,d-.64*a],
    [-half+a,w,d],[half-a,w,d],[half-a*.4,w-.64*a,d-.64*a],[half,w-2*a,d-2*a]],
    paint,.32,16,light);
}
export function cable(g,path,r,paint,lit=false,segments=14) {
  const curve=new T.CatmullRomCurve3(path.map(p=>new T.Vector3(...p)));
  return mesh(g,new T.TubeGeometry(curve,segments,r,8,false),finish(paint,lit));
}
export function hoop(g,x,y,z,r,width,color,bright=false){
  return mesh(g,new T.TorusGeometry(r,width,8,36),finish(color,bright),x,y,z);
}
export function hub(g,x,y,z,r,c){
  const wheel=cyl(g,x,y,z,r,r,.34*r,c,28);
  wheel.rotation.z=Math.PI/2;
  return wheel;
}
export function capsule(g,x,y,z,w,h,d,c){
  const m=mesh(g,new T.SphereGeometry(1,24,15),finish(c),x,y,z);
  m.scale.set(w,h,d);
  return m;
}
