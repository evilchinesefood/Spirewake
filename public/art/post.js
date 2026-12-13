import * as T from 'three';
import {deckReflections} from './plating.js';

// A second, tightly cropped depth map follows the player. Only the cheapest
// articulated shell on each skeleton is rendered here. The much larger
// static map for the architecture never has to be regenerated.
function pilotShadows(renderer) {
  const size=1024, span=36;
  const map=new T.WebGLRenderTarget(size,size);
  map.depthTexture=new T.DepthTexture(size,size);
  const scene=new T.Scene(), material=new T.MeshDepthMaterial({side:T.DoubleSide,colorWrite:false});
  const camera=new T.OrthographicCamera(-span/2,span/2,span/2,-span/2,1,110);
  const aim=new T.Vector3(),dir=new T.Vector3(-.88,1,-.57).normalize();
  const matrix=new T.Matrix4(),proxies=new Map();
  function render(eye,soldiers) {
    eye.getWorldDirection(aim).multiplyScalar(9).add(eye.position);
    // Snap in light space to stabilize the shadow as the camera moves.
    camera.position.copy(dir).multiplyScalar(55);
    camera.lookAt(0,0,0);
    camera.updateMatrixWorld();
    aim.applyMatrix4(camera.matrixWorldInverse).multiplyScalar(size/span).round()
      .multiplyScalar(span/size).applyMatrix4(camera.matrixWorld);
    camera.position.add(aim);
    camera.updateMatrixWorld();
    matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse);
    // A new occupant can choose a different suit in the same seat.
    for(const [model,proxy] of proxies){
      if(soldiers.get(model.slot)===model)continue;
      scene.remove(proxy);
      proxies.delete(model);
    }
    for(const model of soldiers.values()){
      let proxy=proxies.get(model);
      if(!proxy) {
        const shell=model.layers[0];
        proxy=new T.SkinnedMesh(model.shells[0][0],material);
        proxy.bind(shell.skeleton,new T.Matrix4());
        proxy.frustumCulled=false;
        proxies.set(model,proxy);scene.add(proxy);
      }
      proxy.visible=model.group.visible && aim.distanceToSquared(model.group.position)<30*30;
    }
    renderer.setRenderTarget(map);
    renderer.clearDepth();
    renderer.render(scene,camera);
  }
  return {render,matrix,depth:map.depthTexture};
}

// A 4x4 box uses four bilinear taps. Extract highlights on this small
// target, then interpolate the soft light instead of copying sharp offsets
// from the full-size scene (particularly visible on rails and visor strips).
function bloomBuffer(frame,pixel){
  const target=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
  const scene=new T.Scene();
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    depthWrite:false,depthTest:false,uniforms:{frame,pixel},
    vertexShader:`varying vec2 v;
      void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 v;
      uniform sampler2D frame;uniform vec2 pixel;
      vec3 highlight(vec2 uv){
        vec3 c=texture2D(frame,uv).rgb;
        float peak=max(max(c.r,c.g),c.b);
        // Fit bright additive effects into an ordinary eight-bit target.
        return c*(smoothstep(.32,1.,peak)/max(3.,peak));
      }
      void main(){
        vec2 d=pixel*vec2(1.,-1.);
        vec3 sum=highlight(v+pixel)+highlight(v-pixel)+highlight(v+d)+highlight(v-d);
        gl_FragColor=vec4(sum*.25,1.);
      }`
  })));
  return {scene,target};
}

export function postProcess(renderer,industrial=false) {
  const buffer=new T.WebGLRenderTarget(1,1,{type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType});
  buffer.depthTexture=new T.DepthTexture(1,1);
  const shadows=pilotShadows(renderer);
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const size=new T.Vector2();
  const uniforms={
    frame:{value:buffer.texture}, depthMap:{value:buffer.depthTexture},
    pixel:{value:new T.Vector2()}, viewRay:{value:new T.Vector2()},
    eye:{value:new T.Matrix4()}, clip:{value:new T.Vector2()},
    sunMap:{value:shadows.depth}, sunMatrix:{value:shadows.matrix},
    details:{value:true}, movingShadow:{value:false}
  };
  const bloom=bloomBuffer(uniforms.frame,uniforms.pixel);
  uniforms.glare={value:bloom.target.texture};
  const material=new T.ShaderMaterial({
    defines:{REACTOR:industrial?1:0},
    depthWrite:false,depthTest:false,uniforms,
    vertexShader:`varying vec2 v;varying vec3 ray;
      uniform mat4 eye; uniform vec2 viewRay;
      void main(){
        v=uv;ray=mat3(eye)*vec3(position.xy*viewRay,-1.);
        gl_Position=vec4(position.xy,0.,1.);
      }`,
    fragmentShader:`uniform sampler2D frame,depthMap,sunMap,glare;
      uniform vec2 pixel,clip,viewRay;
      uniform mat4 sunMatrix,eye;
      uniform bool details,movingShadow;
      varying vec2 v;
      varying vec3 ray;
      const vec3 luma=vec3(.2126,.7152,.0722);
      // Estimate local contrast in perceptual space. Only high-contrast
      // edges pay for the extra two samples tangent to the edge.
      float level(vec3 c){return sqrt(clamp(dot(c,luma),0.,1.8));}
      vec3 resolveEdges(vec3 c){
        vec2 d=vec2(pixel.x,0.),e=vec2(0.,pixel.y);
        vec3 right=texture2D(frame,v+d).rgb,left=texture2D(frame,v-d).rgb;
        vec3 up=texture2D(frame,v+e).rgb,down=texture2D(frame,v-e).rgb;
        float l=level(left),r=level(right),u=level(up),b=level(down),m=level(c);
        float high=max(m,max(max(l,r),max(u,b)));
        float low=min(m,min(min(l,r),min(u,b)));
        float contrast=high-low;
        if(contrast<max(.075,high*.125))return c;
        vec2 perpendicular=vec2(b-u,r-l);
        float strongest=max(abs(perpendicular.x),abs(perpendicular.y));
        vec2 along=pixel*perpendicular*(.83/max(.025,strongest));
        vec3 pair=.5*(texture2D(frame,v+along).rgb+texture2D(frame,v-along).rgb);
        float bias=abs(m-(l+r+u+b)*.25)/contrast;
        vec3 edge=mix(c,pair,.69*smoothstep(.05,.36,contrast));
        return mix(edge,.25*(left+right+up+down),.33*smoothstep(.31,.96,bias));
      }
      float distanceAt(vec2 p) {
        return clip.x*clip.y/(clip.y+(clip.x-clip.y)*texture2D(depthMap,p).r);
      }
      // Opposing samples cancel the slope of a flat ramp. Occlude corners
      // and floor contacts, avoiding broad dark outlines on silhouettes.
      float crease(vec2 d,float z) {
        vec2 h=z-vec2(distanceAt(v+d),distanceAt(v-d));
        float inside=1.-smoothstep(.32,.86,max(abs(h.x),abs(h.y)));
        return smoothstep(.025,.21,h.x+h.y)*inside;
      }
      float shade(vec3 p) {
        vec3 u=(sunMatrix*vec4(p,1.)).xyz*.5+.5;
        float edge=max(abs(u.x-.5),abs(u.y-.5));
        if(edge>.5)return 0.;
        vec2 f=fract(u.xy*1024.-.5);
        vec2 origin=u.xy-f/1024.;
        vec2 s=vec2(1./1024.,0.);
        vec4 depths=vec4(texture2D(sunMap,origin).r,texture2D(sunMap,origin+s.xy).r,
          texture2D(sunMap,origin+s.yx).r,texture2D(sunMap,origin+s.xx).r);
        vec4 diff=109.*(u.z-depths);
        vec4 shadow=smoothstep(.054,.12,diff)*(1.-smoothstep(5.,14.,diff));
        return mix(mix(shadow.x,shadow.y,f.x),mix(shadow.z,shadow.w,f.x),f.y)*(1.-smoothstep(.43,.5,edge));
      }
      void main(){
        vec3 color=texture2D(frame,v).rgb;
        if(details)color=resolveEdges(color);
        float z=distanceAt(v);
        // The first .1 m is reserved for the separately lit hand model.
        if(z>.1&&z<115.) {
          vec3 pos=eye[3].xyz+ray*z;
          vec3 p=abs(pos);
          vec3 tint=pos.z>0.?vec3(1.,.111,.022):vec3(.024,.38,1.);
          if(details&&z<42.){
            float reach=clamp(.05/(z*viewRay.y),pixel.y*2.,.019);
            vec2 a=vec2(reach*pixel.x/pixel.y,0.),b=vec2(0.,reach);
            float ao=crease(a,z)+crease(b,z)+crease(1.48*(a+b),z)+crease(1.48*(a-b),z);
            color*=1.-.109*ao;
          }
          if(movingShadow)color*=1.-.58*shade(pos);
          #if REACTOR == 1
          // Heat bouncing onto the floor fades with height and distance
          // from the actual square bath. Keep the upper catwalks cool.
          float edge=max(p.x,p.z)-5.6;
          float apron=(1.-smoothstep(0.,4.8,edge))*(1.-smoothstep(.02,1.35,p.y));
          color+=vec3(.112,.024,.004)*apron*apron;
          color+=vec3(.018,.028,.053)*smoothstep(10.,56.,z);
          #else
          // Local light leaking from vault ribs and the entrance.
          if(p.z>32.&&p.z<53.&&p.x<9.&&pos.y<8.3) {
            float bay=clamp(round((p.z-45.)/4.35),-1.,1.);
            vec3 q=p-vec3(6.36,5.6,45.+bay*4.35);
            float light=1./(1.+dot(q,q)*1.4);
            float pool=1.-smoothstep(.01,2.35,length(q.xz));
            float roof=1.-smoothstep(5.5,7.1,p.y);
            color+=vec3(1.,.36,.084)*(.31*light+.075*pool)*roof;
            color+=tint*.138*exp(-.64*dot(p.xz-vec2(4.1,37.52),p.xz-vec2(4.1,37.52)));
          }
          float haze=smoothstep(7.,64.,z)*(.5+.5*(1.-smoothstep(0.,16.,pos.y)));
          color+=mix(vec3(.023,.052,.104),tint*.075,smoothstep(29.,52.,p.z))*haze;
          #endif
        }
        vec3 halo=texture2D(glare,v).rgb;
        if(details){
          vec2 a=pixel*vec2(3.93,2.85);
          vec2 b=a*vec2(1.,-1.);
          halo=.36*halo+.16*(texture2D(glare,v+a).rgb+texture2D(glare,v-a).rgb+
                              texture2D(glare,v+b).rgb+texture2D(glare,v-b).rgb);
        }
        color+=halo*(details?.91:.6);
        float lum=dot(color,luma);
        color=mix(vec3(lum),color,1.046);
        color*=mix(vec3(.85,.965,1.1),vec3(1.105,1.02,.922),smoothstep(.03,.39,lum));
        color=max(color-.002,0.);
        color=color*(1.239*color+.181)/(color*(1.16*color+.443)+.135);
        color*=1.11-.57*dot(v-.5,v-.5);
        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
  return {
    begin(eye,soldiers,resolution){
      uniforms.details.value=resolution>.68;
      deckReflections.value=uniforms.details.value;
      uniforms.movingShadow.value=!!soldiers && resolution>.56;
      if(uniforms.movingShadow.value)shadows.render(eye,soldiers);
      renderer.getDrawingBufferSize(size);
      buffer.setSize(size.x,size.y);
      bloom.target.setSize(Math.ceil(size.x/4),Math.ceil(size.y/4));
      uniforms.pixel.value.set(1/size.x,1/size.y);
      uniforms.clip.value.set(eye.near,eye.far);
      uniforms.eye.value.copy(eye.matrixWorld);
      const lens=Math.tan(eye.fov*Math.PI/360);
      uniforms.viewRay.value.set(eye.aspect*lens,lens);
      renderer.setRenderTarget(buffer);
    },
    end(){
      renderer.setRenderTarget(bloom.target);
      renderer.render(bloom.scene,camera);
      renderer.setRenderTarget(null);
      renderer.render(scene,camera);
    }
  };
}
