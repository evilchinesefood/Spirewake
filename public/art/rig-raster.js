// Depth-test moving armor against the very same reciprocal depth buffer as
// the arena. Work in a single shared scratch buffer, one joint at a time.
import {Matrix4} from 'three';
import {firingPose} from './viewmodel.js';
import {seeded} from './random.js';
import {newRig,pose} from './motion.js';
import {suitMeshes,detailBand} from './suits.js';

const fullSizes=[22,57,131],reducedSizes=[22,57],minimalSizes=[32,76];

// A tiny, tileable brushed finish is sufficient for the close CPU suit.
// Sample in joint space so wear follows the plate as a limb turns.
function finish(){
  const rand=seeded(417),tile=new Int8Array(256*256);
  for(let y=0;y<256;y++){
    const grain=rand()*5-2.5;
    for(let x=0;x<256;x++)tile[y*256+x]=grain+(rand()-.5)*13;
  }
  for(let n=0;n<580;n++){
    const u=rand()*256,v=rand()*256,len=2+rand()**4*22,slope=(rand()-.5)*.56;
    for(let x=0;x<len;x++){
      const i=((v+x*slope&255)<<8)+(u+x&255);
      tile[i]=-(9+rand()*24);
      tile[(i+256)&65535]=12+rand()*32;
    }
  }
  return tile;
}
const wear=finish(),surface=new WeakMap();
function coordinates(geo){
  if(!surface.has(geo)){
    const {array:v,count}=geo.attributes.position;
    const uv=new Float32Array(count*2);
    for(let i=0;i<count;i++){
      const j=i*3;
      uv[i*2]=256+(v[j]+.64*v[j+2])*134;
      uv[i*2+1]=256+(v[j+1]-.76*v[j+2])*134;
    }
    surface.set(geo,uv);
  }
  return surface.get(geo);
}

let projected=new Float32Array(6144);
function part(view,m,mesh,tint,detail){
  const {eye,s,c,sp,cp,f,cx,cy}=view;
  const {geometry,lit,colors}=mesh;
  const verts=geometry.attributes.position.array,norm=geometry.attributes.normal.array;
  if(projected.length<verts.length*2)projected=new Float32Array(verts.length*2);
  const a=projected;
  const dx=m[12]-eye.x,dy=m[13]-eye.y,dz=m[14]-eye.z;
  // Fold the camera rotation into the bone transform once per mesh.
  const ex=m[0]*c-m[2]*s,ey=m[4]*c-m[6]*s,ez=m[8]*c-m[10]*s,eo=dx*c-dz*s;
  const hx=-m[0]*s-m[2]*c,hy=-m[4]*s-m[6]*c,hz=-m[8]*s-m[10]*c,ho=-dx*s-dz*c;
  const vx=hx*sp-m[1]*cp,vy=hy*sp-m[5]*cp,vz=hz*sp-m[9]*cp,vo=ho*sp-dy*cp;
  const zx=hx*cp+m[1]*sp,zy=hy*cp+m[5]*sp,zz=hz*cp+m[9]*sp,zo=ho*cp+dy*sp;
  for(let i=0,j=0;i<verts.length;i+=3,j+=6){
    const x=verts[i],y=verts[i+1],z=verts[i+2];
    const k=f/(zx*x+zy*y+zz*z+zo);
    a[j]=cx+(ex*x+ey*y+ez*z+eo)*k;
    a[j+1]=cy+(vx*x+vy*y+vz*z+vo)*k;
    a[j+2]=k;
    let light=1,shine=0,bounce=0;
    if(!lit){
      const u=norm[i],v=norm[i+1],w=norm[i+2];
      const nx=m[0]*u+m[4]*v+m[8]*w;
      const ny=m[1]*u+m[5]*v+m[9]*w;
      const nz=m[2]*u+m[6]*v+m[10]*w;
      const face=-(zx*u+zy*v+zz*w);
      const rim=1-Math.min(1,Math.abs(face));
      const key=Math.max(0,ny*.74-nx*.58-nz*.33);
      const half=Math.max(0,Math.min(1,(key+face)*.585));
      const spec=half*half*half*half;
      light=.61+.18*ny+.62*key;
      bounce=.15+.36*key+.36*rim*rim;
      shine=52*rim*rim*rim+73*spec*spec*spec;
    }
    a[j+3]=Math.min(255,colors[i]*light+shine*.62+tint[0]*bounce);
    a[j+4]=Math.min(255,colors[i+1]*light+shine*.94+tint[1]*bounce);
    a[j+5]=Math.min(255,colors[i+2]*light+shine*1.31+tint[2]*bounce);
  }
  triangles(view,geometry.index.array,a,detail&&!lit?coordinates(geometry):null);
}

function triangles({width,height,pixels,depth,f},idx,a,uv){
  for(let i=0;i<idx.length;i+=3){
    const o=idx[i]*6,u=idx[i+1]*6,v=idx[i+2]*6;
    const x=a[o],y=a[o+1],ux=a[u]-x,uy=a[u+1]-y,vx=a[v]-x,vy=a[v+1]-y;
    const area=vx*uy-ux*vy;
    if(area<.018)continue;
    const k=a[o+2],ku=a[u+2],kv=a[v+2];
    if(Math.min(k,ku,kv)<=0||Math.max(k,ku,kv)>f/.065)continue;
    const x0=Math.max(0,Math.ceil(x+Math.min(0,ux,vx)-.5));
    const x1=Math.min(width-1,Math.floor(x+Math.max(0,ux,vx)-.5));
    if(x1<x0)continue;
    const y0=Math.max(0,Math.ceil(y+Math.min(0,uy,vy)-.5));
    const y1=Math.min(height-1,Math.floor(y+Math.max(0,uy,vy)-.5));
    if(y1<y0)continue;
    const inv=1/area;
    for(let row=y0;row<=y1;row++){
      const dy=row+.5-y;
      let b=vx*dy-vy*(x0+.5-x),c=uy*(x0+.5-x)-ux*dy;
      for(let col=x0,index=row*width+x0;col<=x1;col++,index++,b-=vy,c+=uy){
        if(b<0||c<0||b+c>area)continue;
        const t=b*inv,h=c*inv,g=1-t-h;
        const z=k*g+ku*t+kv*h;
        if(z<=depth[index])continue;
        depth[index]=z;
        const red=a[o+3]*g+a[u+3]*t+a[v+3]*h;
        const green=a[o+4]*g+a[u+4]*t+a[v+4]*h;
        const blue=a[o+5]*g+a[u+5]*t+a[v+5]*h;
        if(uv){
          const n=o/3,j=u/3,l=v/3;
          const tx=uv[n]*g+uv[j]*t+uv[l]*h;
          const ty=uv[n+1]*g+uv[j+1]*t+uv[l+1]*h;
          const scuff=wear[(tx&255)+((ty&255)<<8)];
          pixels[index]=0xff000000|Math.min(255,Math.max(0,blue+scuff))<<16|
            Math.min(255,Math.max(0,green+scuff))<<8|Math.min(255,Math.max(0,red+scuff));
        }else pixels[index]=0xff000000|blue<<16|green<<8|red;
      }
    }
  }
}

// Test a conservative box around all limbs and the carried kit. Only
// skip a pilot if every covered pixel has nearer opaque geometry. The
// shadow, pose and event clock have already advanced, even behind cover.
export function concealed({cx,cy,f,width,height,depth},p){
  const radius=2.3;
  if(p.z<6)return false;
  const near=f/(p.z-radius),far=f/(p.z+radius);
  const x0=Math.max(0,Math.floor(cx+(p.x-radius)*(p.x<radius?near:far)));
  const x1=Math.min(width,Math.ceil(cx+(p.x+radius)*(p.x> -radius?near:far)));
  const y0=Math.max(0,Math.floor(cy+(p.y-radius)*(p.y<radius?near:far)));
  const y1=Math.min(height,Math.ceil(cy+(p.y+radius)*(p.y> -radius?near:far)));
  for(let y=y0;y<y1;y++){
    const limit=y*width+x1;
    for(let i=y*width+x0;i<limit;i++)if(depth[i]<=near)return false;
  }
  return true;
}

export function squad(){
  const rigs=new Map(),slide=new Matrix4(),action={};
  for(let i=0;i<3;i++)for(let team=0;team<2;team++)
    for(let lod=0;lod<=3;lod++)suitMeshes(i,team,lod);
  function draw(r,state,id,dt,lighting){
    for(const p of state.players){
      if(p.id===id)continue;
      let pilot=rigs.get(p.id);
      const team=state.mode==='dm'?0:p.team;
      if(!pilot||pilot.team!==team||p.style!=null&&pilot.style!==p.style){
        pilot=newRig(p.id,team,p.style);rigs.set(p.id,pilot);
      }
      pose(pilot,p,state,dt);
      if(!pilot.group.visible)continue;
      lighting.cast(r,pilot);
    }
    for(const p of state.players){
      const pilot=rigs.get(p.id);
      if(p.id===id||!pilot.group.visible)continue;
      const pos=pilot.group.position,pt=r.transform(pos.x,pos.y+1,pos.z);
      const {f,cx,cy}=r.view;
      if(pt.z< -1||Math.abs(pt.x)>cx*pt.z/f+1.6||Math.abs(pt.y)>cy*pt.z/f+1.6)continue;
      if(concealed(r.view,pt))continue;
      const k=f/Math.max(.1,pt.z);
      // Avoid forcing the heaviest mesh when the adaptive buffer has
      // already shrunk. Retain full detail for a close scope inspection.
      const budget=cy<185&&f<cy*2;
      const tight=cy<=113&&budget;
      const sizes=tight?minimalSizes:budget?reducedSizes:fullSizes;
      const lod=pilot.detail=detailBand(k,pilot.detail,sizes,.9);
      const tint=lighting.sample({x:pos.x,y:pos.y+1.28,z:pos.z});
      if(state.map==='reactor'){
        const heat=Math.max(0,1-Math.hypot(pos.x,pos.z)/16);
        tint[0]+=heat*122;tint[1]+=heat*38;
      }
      const inside=Math.abs(pos.z)>37&&Math.abs(pos.x)<8&&pos.y<8;
      tint[0]+=inside?60:4;tint[1]+=inside?22:6;tint[2]+=inside?4:20;
      // Preserve the team hue at the center of a blast. A short orange
      // response on the plates reads as contact even in deep shade.
      const peak=Math.max(...tint);
      if(peak>145){
        const rolloff=(145+Math.min(85,(peak-145)*.24))/peak;
        tint[0]*=rolloff;tint[1]*=rolloff;tint[2]*=rolloff;
      }
      const hit=Math.max(0,1-pilot.hitTime/.19)**2;
      tint[0]+=hit*153;tint[1]+=hit*57;tint[2]+=hit*23;
      if(lod>=2){
        action.gun=pilot.weapon;
        firingPose(action,pilot.shotKind,pilot.shotTime+.014);
        if(pilot.weapon===3){
          const angle=action.rotation*Math.PI/4;
          slide.makeRotationZ(angle).setPosition(0,0,.023*Math.sin(angle*4));
        }else if(pilot.weapon===2)slide.makeTranslation(0,.027*action.slide,.055*action.slide);
        else slide.makeRotationZ(-.1*action.slide).setPosition(-.014*action.slide,0,.048*action.slide);
        slide.premultiply(pilot.joints.gun.matrixWorld);
      }
      for(const mesh of suitMeshes(pilot.style,pilot.team,lod)){
        let joint=pilot.joints[mesh.joint];
        if(!joint){
          if(mesh.joint!=='gun'+pilot.weapon)continue;
          joint=pilot.joints.gun;
        }
        part(r.view,mesh.moving?slide.elements:joint.matrixWorld.elements,mesh,tint,lod===3);
      }
    }
  }
  return {draw,rigs};
}

export function jointScreen(screen,joint,z=0,x=0,y=0){
  const m=joint.matrixWorld.elements;
  return screen(m[12]+m[8]*z+m[0]*x+m[4]*y,m[13]+m[9]*z+m[1]*x+m[5]*y,m[14]+m[10]*z+m[2]*x+m[6]*y);
}
