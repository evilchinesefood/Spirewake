import * as T from 'three';

const materials = new Map();

export function finish(color, bright = false) {
  const key = color + ':' + bright;
  if (!materials.has(key)) {
    materials.set(key, bright
      ? new T.MeshBasicMaterial({ color })
      : new T.MeshStandardMaterial({ color, roughness: 0.83, metalness: 0.24 }));
  }
  return materials.get(key);
}

export const teamColors = [
  { armor: 0xf32922, signal: 0xff533c, light: 0xffc397, dark: 0x832229 },
  { armor: 0x1086ff, signal: 0x42e1ff, light: 0xc0fbff, dark: 0x113e94 }
];

export function mesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const obj = new T.Mesh(geometry, material);
  obj.position.set(x, y, z);
  parent.add(obj);
  return obj;
}

const unitBox = new T.BoxGeometry();
export function box(parent, x, y, z, w, h, d, color, bright = false) {
  const obj = mesh(parent, unitBox, finish(color, bright), x, y, z);
  obj.scale.set(w, h, d);
  return obj;
}

export function cyl(parent, x, y, z, top, bottom, height, color, sides = 8, bright = false) {
  return mesh(parent, new T.CylinderGeometry(top, bottom, height, sides), finish(color, bright), x, y, z);
}

// Chamfered floor plates, armor shells and spires use the same eight-corner profile.
export function shell(parent, x, y, z, bottomW, bottomD, topW, topD, height, color, bevel = 0.2, bright = false) {
  function ring(w, d, h) {
    const a = w / 2, b = d / 2, cut = Math.min(w, d) * bevel;
    return [[-a+cut,h,-b], [a-cut,h,-b], [a,h,-b+cut], [a,h,b-cut],
      [a-cut,h,b], [-a+cut,h,b], [-a,h,b-cut], [-a,h,-b+cut]];
  }
  const low = ring(bottomW, bottomD, 0), high = ring(topW, topD, height);
  const points = [];
  for (let i = 0; i < 8; i++) {
    const j = (i+1)%8;
    points.push(...low[i], ...high[j], ...low[j], ...low[i], ...high[i], ...high[j]);
    points.push(0,height,0, ...high[j], ...high[i], 0,0,0, ...low[i], ...low[j]);
  }
  const geom = new T.BufferGeometry();
  geom.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geom.computeVertexNormals();
  return mesh(parent, geom, finish(color, bright), x, y, z);
}

export function strut(parent, from, to, w, d, color, bright = false) {
  const a = new T.Vector3(...from), b = new T.Vector3(...to), direction = b.clone().sub(a);
  const obj = box(parent, 0, 0, 0, w, direction.length(), d, color, bright);
  obj.position.copy(a.add(b).multiplyScalar(0.5));
  obj.quaternion.setFromUnitVectors(new T.Vector3(0,1,0), direction.normalize());
  return obj;
}

// Subtle brushed grain and chipped paint shared by all hard surfaces.
export function wear() {
  const random=seeded(77);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#f4f4f4';ctx.fillRect(0,0,512,512);
  for(let i=0;i<38000;i++){
    ctx.fillStyle=i%3?'#00000025':'#ffffffa8';
    ctx.fillRect(random()*512,random()*512,random()*8,random()*1.6);
  }
  for(let i=0;i<280;i++) {
    const x=random()*512,y=random()*512;
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.lineTo(x+random()*30,y+random()*20);
    ctx.strokeStyle='#13182345';ctx.stroke();
  }
  const map=new T.CanvasTexture(canvas);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  return map;
}

// Fold fixed parts into two draw calls, retaining per-face colors and lit/emitting surfaces.
const batchLit = new T.MeshStandardMaterial({map:wear(), vertexColors: true, roughness: 0.52, metalness: 0.24});
const batchGlow = new T.MeshBasicMaterial({vertexColors: true});
export function batch(group, material=batchLit, texels=1) {
  group.updateWorldMatrix(true, true);
  const inverse = group.matrixWorld.clone().invert();
  const bins = [{p:[], n:[], c:[], uv:[]}, {p:[], n:[], c:[]}];
  const solid = [];
  const point = new T.Vector3(), normal = new T.Vector3(), tint = new T.Color();
  group.traverse(obj => {
    if (!obj.isMesh || obj.material.map || obj.material.transparent || obj.material.isShaderMaterial) return;
    const buffer = bins[obj.material.isMeshBasicMaterial ? 1 : 0];
    const geom = obj.geometry;
    const p = geom.attributes.position, n = geom.attributes.normal, c = geom.attributes.color;
    const matrix = new T.Matrix4().multiplyMatrices(inverse, obj.matrixWorld);
    const norm = new T.Matrix3().getNormalMatrix(matrix);
    let faceAxis=0;
    const indexCount = geom.index ? geom.index.count : p.count;
    for (let i = 0; i < indexCount; i++) {
      const j = geom.index ? geom.index.getX(i) : i;
      point.fromBufferAttribute(p, j).applyMatrix4(matrix);
      normal.fromBufferAttribute(n, j).applyMatrix3(norm).normalize();
      tint.copy(obj.material.color);
      if (c) tint.multiply(new T.Color(c.getX(j), c.getY(j), c.getZ(j)));
      if(buffer.uv) {
        // Keep every triangle on one chart, even around rounded seams.
        if(i%3===0) {
          const nx=Math.abs(normal.x), ny=Math.abs(normal.y), nz=Math.abs(normal.z);
          faceAxis=nx>nz && nx>ny ? 0 : ny>nz ? 1 : 2;
        }
        buffer.uv.push((faceAxis===0?point.z:point.x)*texels+.345,
          (faceAxis===1?point.z:point.y)*texels+.623);
      }
      buffer.p.push(point.x, point.y, point.z);
      buffer.n.push(normal.x, normal.y, normal.z);
      buffer.c.push(tint.r, tint.g, tint.b);
    }
    solid.push(obj);
  });
  solid.forEach(obj => obj.removeFromParent());
  bins.forEach((b, i) => {
    if (!b.p.length) return;
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(b.p, 3));
    geom.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3));
    geom.setAttribute('color', new T.Float32BufferAttribute(b.c, 3));
    if(b.uv)geom.setAttribute('uv', new T.Float32BufferAttribute(b.uv,2));
    mesh(group, geom, i ? batchGlow : material);
  });
  return group;
}

export function seeded(seed) {
  return () => {
    seed = (Math.imul(seed,1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

let halo;
export function glow(parent, color, size, opacity = 0.45) {
  if (!halo) {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32,32,0,32,32,32);
    g.addColorStop(0,'rgba(255,255,255,1)');
    g.addColorStop(0.13,'rgba(255,255,255,.66)');
    g.addColorStop(0.46,'rgba(255,255,255,.14)');
    g.addColorStop(1,'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0,0,64,64);
    halo = new T.CanvasTexture(c);
  }
  const mat = new T.SpriteMaterial({map: halo, color, opacity, transparent:true, blending:T.AdditiveBlending,
    depthWrite:false, toneMapped:false});
  const sprite = new T.Sprite(mat);
  sprite.scale.setScalar(size);
  parent.add(sprite);
  return sprite;
}
