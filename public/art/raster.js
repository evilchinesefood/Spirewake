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

export function raster(ctx,sky,arena='spire') {
  const width=ctx.canvas.width,height=ctx.canvas.height;
  const image=ctx.createImageData(width,height);
  const pixels=new Uint32Array(image.data.buffer);
  const depth=new Float32Array(pixels.length);
  const cx=width/2,cy=height/2;
  const view={width,height,cx,cy,pixels,depth,rgba:image.data};
  const near=.065;
  let eye,s,c,sp,cp,f,composited=false;
  // The foundry has warm particulate haze rather than open-sky scatter.
  // Packed channels are little-endian RGBA, just like ImageData.
  const foundry=arena==='reactor';
  const tintRB=foundry?0x4b0069:0x7a002f, tintG=foundry?0x3e00:0x5100;
  const haze=new Uint8Array(Math.max(512,height));
  const span=Math.sqrt(sky[0]?.length??0),mid=span*.5;
  let fogStart=0;
  function begin(position,yaw,pitch,fov){
    eye=position;
    s=Math.sin(yaw); c=Math.cos(yaw);
    sp=Math.sin(pitch); cp=Math.cos(pitch);
    const lens=cy/Math.tan(fov*Math.PI/360);
    if(f!==lens){
      f=lens;
      const clear=foundry?9:13;
      fogStart=f/clear;
      for(let i=0;i<haze.length;i++)
        haze[i]=Math.min(119,Math.max(0,(f*4/(i+.5)-clear)*(foundry?2.9:2.25)));
    }
    composited=false;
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
    // Bake depth haze and open sky into the static layer. Shots, shadows
    // and player silhouettes stay crisp when looking across a long bridge.
    composited=true;
    view.cached=Boolean(fixed&&valid);
    if(view.cached){
      pixels.set(cache.pixels);depth.set(cache.depth);return;
    }
    draw(api,eye);
    backdrop();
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
  const clipped=Array.from({length:5},()=>({x:0,y:0,z:0,k:0,u:0,v:0}));
  const cut={x:0,y:0,z:near,u:0,v:0};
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
    let count=0;
    if(points.length===4 && points[0].z>=near && points[1].z>=near &&
       points[2].z>=near && points[3].z>=near){
      // Most visible quads never cross the near plane. Reuse the same
      // projection slots without clipping or growing temporary arrays.
      for(let j=0;j<4;j++)project(points[j],clipped[j]);
      count=4;
    }else{
      let a=points[points.length-1];
      for(const b of points){
        if((a.z>=near)!==(b.z>=near)){
          const t=(near-a.z)/(b.z-a.z);
          cut.x=a.x+(b.x-a.x)*t;cut.y=a.y+(b.y-a.y)*t;
          cut.u=a.u+(b.u-a.u)*t;cut.v=a.v+(b.v-a.v)*t;
          project(cut,clipped[count++]);
        }
        if(b.z>=near)project(b,clipped[count++]);
        a=b;
      }
    }
    if(count<3)return;
    if(material.levels && !material.density) {
      let screenArea=0,texelArea=0;
      let a=clipped[count-1];
      for(let j=0;j<count;j++) {
        const b=clipped[j];
        screenArea+=a.x*b.y-a.y*b.x;
        texelArea+=(a.u*b.v-a.v*b.u)/(a.k*b.k);
        a=b;
      }
      const ratio=Math.abs(texelArea)/(Math.abs(screenArea)+.001);
      const lod=ratio<3?0:ratio<12?1:ratio<48?2:ratio<192?3:ratio<768?4:5;
      if(lod){
        material=material.levels[lod];
        const factor=1/(1<<lod);
        for(let j=0;j<count;j++){clipped[j].u*=factor;clipped[j].v*=factor;}
      }
    }
    for(let j=2;j<count;j++)triangle(clipped[0],clipped[j-1],clipped[j],material);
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
    // Horizontal surfaces have constant depth across each scanline
    // regardless of yaw and pitch. Do the perspective division just once.
    const horizontal=Math.abs(kx)<1e-11;
    const solid=typeof material==='number';
    const deck=solid?0:material.density;
    const map=solid?null:material.rgba, stride=solid?0:material.width;
    const long=dx/dy,up=by?bx/by:0,down=dy===by?0:(dx-bx)/(dy-by);
    const end=Math.min(height,Math.ceil(c.y-.5));
    for(let row=Math.max(0,Math.ceil(a.y-.5));row<end;row++){
      const y=row+.5-a.y;
      const x0=a.x+long*y;
      const x1=y<by?a.x+up*y:b.x+down*(y-by);
      const left=Math.max(0,Math.ceil(Math.min(x0,x1)-.5));
      const right=Math.min(width,Math.ceil(Math.max(x0,x1)-.5));
      if(right<=left)continue;
      const x=left+.5-a.x;
      let k=a.k+kx*x+ky*y;
      let u=a.u+ux*x+uy*y,v=a.v+vx*x+vy*y;
      const stop=row*width+right;
      if(deck){
        // A deck spans from the viewer to the horizon. Select a mip per
        // scanline so distant grates stop crawling without blurring boots.
        const scale=(k+kx*(right-left)*.5)/deck;
        const lod=scale>.83?0:scale>.4?1:scale>.2?2:scale>.1?3:scale>.05?4:5;
        const level=material.levels[lod], texels=level.rgba, pitch=level.width;
        const factor=1/(1<<lod);
        if(horizontal){
          const w=factor/k,du=ux*w,dv=vx*w;
          u*=w;v*=w;
          for(let i=row*width+left;i<stop;i++,u+=du,v+=dv){
            if(k<=depth[i])continue;
            pixels[i]=texels[(u|0)+(v|0)*pitch];
            depth[i]=k;
          }
          continue;
        }
        for(let i=row*width+left;i<stop;i++,k+=kx,u+=ux,v+=vx){
          if(k<=depth[i])continue;
          const w=factor/k;
          pixels[i]=texels[(u*w|0)+(v*w|0)*pitch];
          depth[i]=k;
        }
      }else if(map) {
        // Flat decks, ceilings and head-on grilles also have a constant
        // depth across the row. Keep the alpha test for perforated metal.
        if(horizontal){
          const w=1/k,du=ux*w,dv=vx*w;
          u*=w;v*=w;
          for(let i=row*width+left;i<stop;i++,u+=du,v+=dv){
            if(k<=depth[i])continue;
            const pixel=map[(u|0)+(v|0)*stride];
            if(pixel>>>31){pixels[i]=pixel;depth[i]=k;}
          }
          continue;
        }
        for(let i=row*width+left;i<stop;i++,k+=kx,u+=ux,v+=vx) {
          if(k<=depth[i])continue;
          const w=1/k;
          const pixel=map[(u*w|0)+(v*w|0)*stride];
          if(pixel>>>31){pixels[i]=pixel;depth[i]=k;}
        }
      } else {
        for(let i=row*width+left;i<stop;i++,k+=kx){
          if(k>depth[i]){pixels[i]=material;depth[i]=k;}
        }
      }
    }
  }

  function fogPixel(i,d){
    const fog=haze[d*4|0],src=pixels[i],keep=256-fog;
    const rb=((src&0xff00ff)*keep+tintRB*fog)>>>8&0xff00ff;
    const green=((src&0xff00)*keep+tintG*fog)>>>8&0xff00;
    pixels[i]=0xff000000|rb|green;
  }
  // Sample the baked celestial sphere only for pixels without geometry.
  function backdrop(){
    // A closed chamber has no sky. Avoid marching a view ray over its
    // entire buffer, and keep the occasional seam the color of distant haze.
    if(foundry){
      for(let i=0;i<depth.length;i++){
        const d=depth[i];
        if(d>=fogStart)continue;
        if(d>0)fogPixel(i,d);
        else pixels[i]=0xff30253d;
      }
      return;
    }
    let i=0;
    for(let y=0;y<height;y++){
      const forward=f*cp+(y-cy)*sp,dy=f*sp-(y-cy)*cp,ay=Math.abs(dy);
      const ox=-cx*c-s*forward,oz=cx*s-c*forward;
      for(let x=0;x<width;x++,i++){
        const d=depth[i];
        if(d>=fogStart)continue;
        if(d>0){fogPixel(i,d);continue;}
        const dx=ox+x*c,dz=oz-x*s;
        const ax=Math.abs(dx),az=Math.abs(dz);
        let side,u,v,k;
        if(az>=ax&&az>=ay){
          side=dz<0?0:2;u=dz<0?dx:-dx;v=-dy;k=az;
        } else if(ax>=ay) {
          side=dx>0?1:3;u=dx>0?dz:-dz;v=-dy;k=ax;
        } else {
          side=dy>0?4:5;u=dx;v=dy>0?-dz:dz;k=ay;
        }
        const scale=(mid-.01)/k;
        pixels[i]=sky[side][(mid+scale*u|0)+(mid+scale*v|0)*span];
      }
    }
  }
  function finish(){
    if(!composited)backdrop();
    ctx.putImageData(image,0,0);
  }
  const api={begin,face,transform,screen,finish,terrain,view};
  return api;
}
