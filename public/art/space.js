import * as T from 'three';
import { seeded, mesh, finish, batch } from './mesh.js';

const planetSurface = `
  varying vec3 surface;
  uniform vec3 sun;
  float hash(vec3 p) {
    p=fract(p*.3183099+vec3(.13,.31,.73));
    p+=dot(p,p.yxz+19.19);
    return fract((p.x+p.y)*p.z);
  }
  float noise3(vec3 p) {
    vec3 a=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(mix(hash(a),hash(a+vec3(1,0,0)),f.x),mix(hash(a+vec3(0,1,0)),hash(a+vec3(1,1,0)),f.x),f.y),
               mix(mix(hash(a+vec3(0,0,1)),hash(a+vec3(1,0,1)),f.x),mix(hash(a+vec3(0,1,1)),hash(a+1.),f.x),f.y),f.z);
  }
  float terrain(vec3 p) {
    return .54*noise3(p)+.27*noise3(p*2.03+5.)+.125*noise3(p*4.13-7.)+.065*noise3(p*8.31+3.);
  }
  void main(){
    vec3 n=normalize(surface);
    float elev=terrain(n*3.2+vec3(3.,7.,9.));
    vec3 sea=mix(vec3(.042,.135,.17),vec3(.115,.28,.30),smoothstep(.28,.56,elev));
    vec3 shore=mix(vec3(.42,.41,.31),vec3(.23,.32,.27),smoothstep(.48,.65,elev));
    vec3 base=mix(sea,shore,smoothstep(.505,.525,elev));
    vec3 spin=n+vec3(sin(n.y*6.+n.z*2.),.0,cos(n.y*5.+n.x*3.))*.17;
    float clouds=terrain(spin*vec3(6.2,11.6,6.2)+12.);
    base=mix(base,vec3(.75,.81,.77),smoothstep(.48,.72,clouds)*.92);
    base=mix(base,vec3(.77,.83,.82),smoothstep(.82,.98,abs(n.y)+.12*elev));
    float daylight=dot(n,normalize(sun));
    float illumination=.07+.97*smoothstep(-.20,.72,daylight);
    float rim=pow(1.-max(dot(n,normalize(cameraPosition-worldOrigin())),0.),3.);
    vec3 col=base*illumination+vec3(.13,.38,.53)*rim*(.16+.84*smoothstep(-.35,.48,daylight));
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`;

function planet(parent, position, radius) {
  const mat = new T.ShaderMaterial({
    uniforms:{sun:{value:new T.Vector3(-.33,.71,.56).normalize()},center:{value:new T.Vector3()}},
    vertexShader:'varying vec3 surface; void main(){surface=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'uniform vec3 center;\n'+planetSurface.replace('worldOrigin()', 'center')
  });
  const p=mesh(parent,new T.SphereGeometry(radius,64,40),mat,...position);
  p.onBeforeRender=()=>p.getWorldPosition(mat.uniforms.center.value);
  return p;
}

function starTexture() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=32;
  const ctx=canvas.getContext('2d');
  const g=ctx.createRadialGradient(16,16,0,16,16,16);
  g.addColorStop(0,'#fff');g.addColorStop(.29,'#fff');g.addColorStop(.68,'rgba(255,255,255,.32)');g.addColorStop(1,'rgba(255,255,255,0)');
  ctx.fillStyle=g; ctx.fillRect(0,0,32,32);
  return new T.CanvasTexture(canvas);
}

export function buildSpace(scene) {
  const sky = new T.Group();
  scene.add(sky);
  const rand = seeded(951045);
  const dome=new T.SphereGeometry(720,96,48);
  const pos=dome.attributes.position, colors=[];
  const col=new T.Color();
  for(let i=0;i<pos.count;i++) {
    const x=pos.getX(i)/720,y=pos.getY(i)/720,z=pos.getZ(i)/720;
    const wave=.46+.24*Math.sin(x*13.1+z*3.8)+.20*Math.sin(z*12.9+y*9.3);
    const band=Math.exp(-Math.pow((y+.23*z-.16*Math.sin(x*4.2)) / .24,2));
    const mist=band*(.38+.62*wave);
    const warmth=(x*.5+.5)*band*wave;
    col.setRGB((5+12*mist+8*warmth)/255,(10+18*mist+1.5*warmth)/255,(20+24*mist)/255,T.SRGBColorSpace);
    colors.push(col.r,col.g,col.b);
  }
  dome.setAttribute('color',new T.Float32BufferAttribute(colors,3));
  mesh(sky,dome,new T.MeshBasicMaterial({vertexColors:true,side:T.BackSide,fog:false,depthWrite:false}));
  const starMap=starTexture();
  for(let layer=0;layer<3;layer++) {
    const coords=[],tints=[],count=[3300,1250,270][layer];
    for(let j=0;j<count;j++){
      const a=rand()*Math.PI*2, h=rand()*2-1, r=Math.sqrt(1-h*h)*690;
      coords.push(r*Math.cos(a),h*690,r*Math.sin(a));
      const color = new T.Color([0xb5cbdf,0xc2d2d0,0xe8c3a9,0x92b7d1][Math.floor(rand()*4)]);
      color.multiplyScalar((.55+rand()*.40)*(layer===0?.64:1));
      tints.push(color.r,color.g,color.b);
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(coords,3));
    g.setAttribute('color',new T.Float32BufferAttribute(tints,3));
    const m=new T.PointsMaterial({map:starMap,vertexColors:true,size:[1.05,1.65,2.8][layer],sizeAttenuation:false,
      fog:false,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
    const stars = new T.Points(g,m);
    stars.renderOrder=-2;
    sky.add(stars);
  }
  planet(sky,[374,44,-302],69);
  const moon=mesh(sky,new T.IcosahedronGeometry(10.5,2),finish(0xa8a194),-292,59,253);
  moon.rotation.z=.3;
  // Detached debris gives the two crossings a visible drop, with no collider implied above the lanes.
  const debris=new T.Group();scene.add(debris);
  for(let i=0;i<95;i++) {
    const a=rand()*Math.PI*2, r=20+rand()*82;
    const x=Math.cos(a)*r, z=Math.sin(a)*(r+14);
    const y=-13-rand()*26+(r>54 ? rand()*21 : 0);
    const s=(.3+rand()*rand()*3.4)*(r>58?1.32:1);
    const chunk=mesh(debris,new T.IcosahedronGeometry(1),finish([0x626b67,0x475658,0x666759][i%3]),x,y,z);
    chunk.rotation.set(rand()*5,rand()*5,rand()*5);
    chunk.scale.set(s,s*(.5+rand()*.7),s*(.6+rand()*.6));
  }
  batch(debris);
  return sky;
}
