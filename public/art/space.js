import * as T from 'three';
import { seeded, mesh, finish, batch, glow } from './mesh.js';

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
    vec3 p=n;
    p.xy=mat2(.96,.28,-.28,.96)*n.xy;
    float storm=terrain(p*vec3(5.,14.,5.));
    float lat=p.y+.075*storm+.021*terrain(p*23.);
    float bands=terrain(vec3(lat*18.,storm*2.,4.));
    float clouds=terrain(vec3(lat*91.,p.x*8.,p.z*9.));
    vec3 base=mix(vec3(.014,.025,.092),vec3(.12,.42,.68),smoothstep(.26,.74,bands));
    base=mix(base,vec3(.81,.74,.72),smoothstep(.48,.75,clouds)*bands);
    // Low copper bands on the storm fronts catch the grazing light.
    base=mix(base,vec3(.55,.23,.135),.39*smoothstep(.65,.93,bands)*(1.-clouds));
    float daylight=dot(n,normalize(sun));
    float illumination=.027+1.27*smoothstep(-.12,.78,daylight);
    float rim=pow(1.-max(dot(n,normalize(cameraPosition-worldOrigin())),0.),4.);
    vec3 air=vec3(.12,.52,1.)*rim*(.09+1.35*smoothstep(-.30,.55,daylight));
    vec3 col=base*illumination+air+vec3(.28,.61,.85)*rim*rim*rim;
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`;

function planet(parent, position, radius) {
  const mat = new T.ShaderMaterial({
    uniforms:{sun:{value:new T.Vector3(-.88,.48,-.22).normalize()},center:{value:new T.Vector3()}},
    vertexShader:'varying vec3 surface; void main(){surface=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader:'uniform vec3 center;\n'+planetSurface.replace('worldOrigin()', 'center')
  });
  const p=mesh(parent,new T.SphereGeometry(radius,64,40),mat,...position);
  p.onBeforeRender=()=>p.getWorldPosition(mat.uniforms.center.value);
  const halo=glow(parent,0x308bff,radius*3.9,.63);
  halo.position.copy(p.position);
  halo.material.fog=false;
  const rings=new T.Group();
  parent.add(rings);
  rings.position.copy(p.position);
  rings.rotation.set(1.24,0,.0);
  rings.rotateY(.29);
  // Flat rings have no thickness. The radial bands share a single
  // transparent draw and carry opacity as vertex alpha.
  const positions=[],colors=[],idx=[];
  for (const [inner,outer,opacity] of [[1.125,1.142,.13],[1.19,1.295,.17],[1.3,1.41,.26],
    [1.416,1.432,.48],[1.44,1.53,.14],[1.54,1.56,.39],[1.58,1.68,.16],[1.73,1.74,.44]]) {
    for(let i=0;i<=160;i++){
      const a=i*Math.PI/80, x=radius*Math.cos(a), y=radius*Math.sin(a);
      const j=positions.length/3;
      positions.push(x*inner,y*inner,0,x*outer,y*outer,0);
      colors.push(1,1,1,opacity,1,1,1,opacity);
      if(i)idx.push(j-2,j-1,j,j-1,j+1,j);
    }
  }
  const bands=new T.BufferGeometry();
  bands.setAttribute('position',new T.Float32BufferAttribute(positions,3));
  bands.setAttribute('color',new T.Float32BufferAttribute(colors,4));
  bands.setIndex(idx);
  mesh(rings,bands,new T.MeshBasicMaterial({
    side:T.DoubleSide,color:0xadd9ff,vertexColors:true,transparent:true,depthWrite:false,fog:false,forceSinglePass:true
  }));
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

export function buildSpace(scene,industrial=false) {
  const sky = new T.Group();
  scene.add(sky);
  const rand = seeded(951045);
  const dome=new T.SphereGeometry(720,96,48);
  const clouds = new T.TextureLoader().load('/art/nebula.jpg');
  clouds.colorSpace = T.SRGBColorSpace;
  mesh(sky,dome,new T.MeshBasicMaterial({map:clouds,side:T.BackSide,fog:false,depthWrite:false}));
  // The closed chamber uses the same environment texture for reflections.
  if(industrial)return sky;
  const sun = new T.Vector3(-327,145,-309);
  const disk=glow(sky,0xfff7da,36,1);
  disk.material.fog=false;
  disk.position.copy(sun);
  for (const [size,color,opacity] of [[410,0xff6237,.84],[145,0xffb050,1],[62,0xffefbc,1]]) {
    const flare=glow(sky,color,size,opacity);
    flare.position.copy(sun);
    flare.material.fog=false;
  }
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
  planet(sky,[302,115,-358],131);
  const moon=mesh(sky,new T.IcosahedronGeometry(49,3),finish(0xa8a194),-198,75,347);
  moon.rotation.z=.3;
  // Detached debris gives the two crossings a visible drop, with no collider implied above the lanes.
  const debris=new T.Group();scene.add(debris);
  for(let i=0;i<95;i++) {
    const a=rand()*Math.PI*2, r=20+rand()*82;
    const x=Math.cos(a)*r, z=Math.sin(a)*(r+14);
    const y=-15-rand()*26+(r>54 ? rand()*18 : 0);
    const s=(.3+rand()*rand()*3.4)*(r>58?1.32:1);
    const chunk=mesh(debris,new T.IcosahedronGeometry(1),finish([0x626b67,0x475658,0x666759][i%3]),x,y,z);
    chunk.rotation.set(rand()*5,rand()*5,rand()*5);
    chunk.scale.set(s,s*(.5+rand()*.7),s*(.6+rand()*.6));
  }
  batch(debris);
  return sky;
}
