// Compact depth-buffered path for browsers without hardware WebGL.
// The camera uses +Z forward internally, and reciprocal depth for interpolation.
export function texture(image) {
  const {width,height}=image;
  const context=new OffscreenCanvas(width,height).getContext('2d');
  context.drawImage(image,0,0);
  return {width,height,rgba:new Uint32Array(context.getImageData(0,0,width,height).data.buffer)};
}

export function raster(ctx,sky) {
  const width=ctx.canvas.width,height=ctx.canvas.height;
  const image=ctx.createImageData(width,height);
  const pixels=new Uint32Array(image.data.buffer);
  const depth=new Float32Array(pixels.length);
  const cx=width/2,cy=height/2;
  const near=.065;
  let eye,s,c,sp,cp,f;
  function begin(position,yaw,pitch,fov){
    eye=position;
    s=Math.sin(yaw); c=Math.cos(yaw);
    sp=Math.sin(pitch); cp=Math.cos(pitch);
    f=cy/Math.tan(fov*Math.PI/360);
    depth.fill(0);
  }

  function transform(x,y,z,u=0,v=0) {
    x-=eye.x; y-=eye.y; z-=eye.z;
    const d=-x*s-z*c;
    return {x:x*c-z*s,y:d*sp-y*cp,z:d*cp+y*sp,u,v};
  }

  function project(p){
    const k=f/p.z;
    return {x:cx+p.x*k,y:cy+p.y*k,z:p.z,k,u:p.u*k,v:p.v*k};
  }

  function screen(x,y,z){
    const p=transform(x,y,z);
    if(p.z<near)return null;
    const q=project(p),i=Math.floor(q.x)+Math.floor(q.y)*width;
    if(q.x<0||q.x>=width||q.y<0||q.y>=height||depth[i]>f/(q.z-.32)&&q.z>.32)return null;
    return q;
  }

  // Clip intersecting faces before the perspective divide, including their UVs.
  function face(points,material){
    const clipped=[];
    let a=points.at(-1);
    for(const b of points){
      if((a.z>=near)!==(b.z>=near)){
        const t=(near-a.z)/(b.z-a.z);
        clipped.push(project({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,z:near,
          u:a.u+(b.u-a.u)*t,v:a.v+(b.v-a.v)*t}));
      }
      if(b.z>=near)clipped.push(project(b));
      a=b;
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
        if(depth[i])continue;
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
  return {begin,face,transform,screen,finish};
}
