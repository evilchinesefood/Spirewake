// Compact depth-buffered path for browsers without hardware WebGL.
// The camera uses +Z forward internally, and reciprocal depth for interpolation.
export function texture(image, mipmaps=false) {
  const {width,height}=image;
  const context=new OffscreenCanvas(width,height).getContext('2d');
  context.drawImage(image,0,0);
  const base={width,height,rgba:new Uint32Array(context.getImageData(0,0,width,height).data.buffer)};
  if(mipmaps) {
    base.levels=[base];
    // Low-pass the distant grilles and pre-integrate cool atmospheric scatter.
    let source=context.canvas;
    for(let lod=1;lod<=5;lod++){
      const w=width>>lod,h=height>>lod;
      const target=new OffscreenCanvas(w,h),g=target.getContext('2d');
      g.drawImage(source,0,0,w,h);
      g.globalCompositeOperation='source-atop';
      g.fillStyle='rgba(64,79,102,'+Math.max(0,lod-2)*.056+')';
      g.fillRect(0,0,w,h);
      base.levels.push({width:w,height:h,rgba:new Uint32Array(g.getImageData(0,0,w,h).data.buffer)});
      source=target;
    }
  }
  return base;
}

export function raster(ctx,sky) {
  const width=ctx.canvas.width,height=ctx.canvas.height;
  const image=ctx.createImageData(width,height);
  const pixels=new Uint32Array(image.data.buffer);
  const depth=new Float32Array(pixels.length);
  const cx=width/2,cy=height/2;
  const view={width,height,cx,cy,pixels,depth,rgba:image.data};
  const near=.065;
  let eye,s,c,sp,cp,f;
  function begin(position,yaw,pitch,fov){
    eye=position;
    s=Math.sin(yaw); c=Math.cos(yaw);
    sp=Math.sin(pitch); cp=Math.cos(pitch);
    f=cy/Math.tan(fov*Math.PI/360);
    Object.assign(view,{eye,s,c,sp,cp,f});
    depth.fill(0);
  }

  // If the camera settles while aiming, reuse the last opaque layer.
  // Lighting, shadows, suits and particles still move every frame. Defer
  // the copy until the second matching frame during normal movement.
  let cache,previous,valid=false;
  function terrain(draw){
    const fixed=previous&&previous.x===eye.x&&previous.y===eye.y&&previous.z===eye.z&&
      previous.s===s&&previous.c===c&&previous.sp===sp&&previous.f===f;
    if(fixed&&valid){
      pixels.set(cache.pixels);depth.set(cache.depth);return;
    }
    draw(api,eye);
    valid=!!fixed;
    if(fixed){
      cache??={pixels:new Uint32Array(pixels.length),depth:new Float32Array(depth.length)};
      cache.pixels.set(pixels);cache.depth.set(depth);
    }else previous={x:eye.x,y:eye.y,z:eye.z,s,c,sp,f};
  }

  function transform(x,y,z,u=0,v=0,out={}) {
    x-=eye.x; y-=eye.y; z-=eye.z;
    const d=-x*s-z*c;
    out.x=x*c-z*s;out.y=d*sp-y*cp;out.z=d*cp+y*sp;
    out.u=u;out.v=v;
    return out;
  }

  function project(p,out={}){
    const k=f/p.z;
    out.x=cx+p.x*k;out.y=cy+p.y*k;out.z=p.z;
    out.k=k;out.u=p.u*k;out.v=p.v*k;
    return out;
  }

  function screen(x,y,z,extend=false){
    const p=transform(x,y,z);
    if(p.z<near)return null;
    const q=project(p),i=Math.floor(q.x)+Math.floor(q.y)*width;
    if(q.x<0||q.x>=width||q.y<0||q.y>=height)return extend?q:null;
    if(depth[i]>f/(q.z-.32)&&q.z>.32)return null;
    return q;
  }

  // Clip intersecting faces before the perspective divide, including their UVs.
  // A convex quad clipped to the near plane needs at most five vertices.
  const projected=Array.from({length:5},()=>({x:0,y:0,z:0,k:0,u:0,v:0}));
  const clipped=[];
  function face(points,material){
    // Trivially reject an entire offscreen quad before clipping.
    let outside=31;
    for(const p of points) {
      const px=p.x*f,py=p.y*f;
      outside&=(p.z<near?1:0)|(px< -cx*p.z?2:0)|(px>cx*p.z?4:0)|
        (py< -cy*p.z?8:0)|(py>cy*p.z?16:0);
      if(!outside)break;
    }
    if(outside)return;
    clipped.length=0;
    let a=points.at(-1);
    for(const b of points){
      if((a.z>=near)!==(b.z>=near)){
        const t=(near-a.z)/(b.z-a.z);
        clipped.push(project({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:near,
          u:a.u+(b.u-a.u)*t,v:a.v+(b.v-a.v)*t}));
      }
      if(b.z>=near)clipped.push(project(b,projected[clipped.length]));
      a=b;
    }
    if(clipped.length<3)return;
    if(material.levels) {
      let screenArea=0,texelArea=0;
      for(let j=0;j<clipped.length;j++) {
        const a=clipped[j],b=clipped[(j+1)%clipped.length];
        screenArea+=a.x*b.y-a.y*b.x;
        texelArea+=(a.u*b.v-a.v*b.u)/(a.k*b.k);
      }
      const ratio=Math.abs(texelArea)/(Math.abs(screenArea)+.001);
      const lod=ratio<3?0:ratio<12?1:ratio<48?2:ratio<192?3:ratio<768?4:5;
      if(lod){
        material=material.levels[lod];
        const factor=1/(1<<lod);
        for(const p of clipped){p.u*=factor;p.v*=factor;}
      }
    }
    for(let j=2;j<clipped.length;j++)triangle(clipped[0],clipped[j-1],clipped[j],material);
  }

  function triangle(a,b,c,material){
    if(a.y>b.y)[a,b]=[b,a];
    if(b.y>c.y)[b,c]=[c,b];
    if(a.y>b.y)[a,b]=[b,a];
    if(a.y>=height||c.y<=0||Math.max(a.x,b.x,c.x)<=0||Math.min(a.x,b.x,c.x)>=width)return;
    const bx=b.x-a.x,by=b.y-a.y,dx=c.x-a.x,dy=c.y-a.y;
    const area=bx*dy-by*dx;
    if(Math.abs(area)<.001)return;
    const kx=((b.k-a.k)*dy-(c.k-a.k)*by)/area;
    const ky=((c.k-a.k)*bx-(b.k-a.k)*dx)/area;
    const ux=((b.u-a.u)*dy-(c.u-a.u)*by)/area;
    const uy=((c.u-a.u)*bx-(b.u-a.u)*dx)/area;
    const vx=((b.v-a.v)*dy-(c.v-a.v)*by)/area;
    const vy=((c.v-a.v)*bx-(b.v-a.v)*dx)/area;
    const map=material.rgba, stride=material.width;
    const end=Math.min(height,Math.ceil(c.y-.5));
    for(let row=Math.max(0,Math.ceil(a.y-.5));row<end;row++){
      const y=row+.5-a.y;
      const x0=a.x+dx*y/dy;
      const x1=y<by?a.x+bx*y/by:b.x+(dx-bx)*(y-by)/(dy-by);
      const left=Math.max(0,Math.ceil(Math.min(x0,x1)-.5));
      const right=Math.min(width,Math.ceil(Math.max(x0,x1)-.5));
      const x=left+.5-a.x;
      let k=a.k+kx*x+ky*y;
      let u=a.u+ux*x+uy*y,v=a.v+vx*x+vy*y;
      const stop=row*width+right;
      if(map) {
        for(let i=row*width+left;i<stop;i++,k+=kx,u+=ux,v+=vx) {
          if(k<=depth[i])continue;
          const pixel=map[(u/k|0)+(v/k|0)*stride];
          if(pixel>>>31){pixels[i]=pixel;depth[i]=k;}
        }
      } else {
        for(let i=row*width+left;i<stop;i++,k+=kx){
          if(k>depth[i]){pixels[i]=material;depth[i]=k;}
        }
      }
    }
  }

  // Sample the baked celestial sphere only for pixels without geometry.
  function finish(){
    let i=0;
    for(let y=0;y<height;y++){
      const forward=f*cp+(y-cy)*sp,dy=f*sp-(y-cy)*cp,ay=Math.abs(dy);
      let dx=-cx*c-s*forward,dz=cx*s-c*forward;
      for(let x=0;x<width;x++,i++,dx+=c,dz-=s){
        if(depth[i]){
          // A distant cold atmosphere, in packed RGB. No veil over the pilots
          // or center of the near combat lane.
          if(depth[i]<f/13){
            const fog=Math.min(121,(f/depth[i]-13)*2.35)|0;
            const src=pixels[i],keep=256-fog;
            const rb=((src&0xff00ff)*keep+0x7b0037*fog)>>>8&0xff00ff;
            const green=((src&0xff00)*keep+0x5500*fog)>>>8&0xff00;
            pixels[i]=0xff000000|rb|green;
          }
          continue;
        }
        const ax=Math.abs(dx),az=Math.abs(dz);
        let side,u,v,k;
        if(az>=ax&&az>=ay){
          side=dz<0?0:2;u=dz<0?dx:-dx;v=-dy;k=az;
        } else if(ax>=ay) {
          side=dx>0?1:3;u=dx>0?dz:-dz;v=-dy;k=ax;
        } else {
          side=dy>0?4:5;u=dx;v=dy>0?-dz:dz;k=ay;
        }
        pixels[i]=sky[side][(256+255.99*u/k|0)+((256+255.99*v/k|0)<<9)];
      }
    }
    ctx.putImageData(image,0,0);
  }
  const api={begin,face,transform,screen,finish,terrain,view};
  return api;
}
