import * as T from 'three';

// A single full-screen pass for the glow of emissive edges and warm highlights.
export function postProcess(renderer) {
  const buffer=new T.WebGLRenderTarget(1,1,{type:renderer.extensions.has("EXT_color_buffer_float")?T.HalfFloatType:T.UnsignedByteType});
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const size=new T.Vector2();
  const material=new T.ShaderMaterial({
    depthWrite:false,depthTest:false,
    uniforms:{frame:{value:buffer.texture}, pixel:{value:new T.Vector2()}},
    vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`uniform sampler2D frame;
      uniform vec2 pixel;
      varying vec2 v;
      vec3 hot(vec2 p) {
        vec3 x=texture2D(frame,p).rgb;
        return min(x,vec3(2.))*smoothstep(.66,1.26,max(max(x.r,x.g),x.b));
      }
      void main(){
        vec3 color=texture2D(frame,v).rgb;
        vec3 halo=vec3(0.);
        for(int n=1;n<=3;n++){
          vec2 d=pixel*float(n*n);
          halo+=hot(v+d)+hot(v-d)+hot(v+vec2(d.x,-d.y))+hot(v+vec2(-d.x,d.y));
        }
        // Resolve dark metal and roll off hot emissives before the output transfer.
        color+=.034*halo;
        float lum=dot(color,vec3(.2126,.7152,.0722));
        color=mix(vec3(lum),color,1.06);
        color*=mix(vec3(.89,.965,1.075),vec3(1.07,1.025,.945),smoothstep(.025,.4,lum));
        color=max(color-.0025,0.);
        color=color*(1.3*color+.17)/(color*(1.14*color+.45)+.137);
        color*=1.11-.55*dot(v-.5,v-.5);

        gl_FragColor=vec4(color,1.);
        #include <colorspace_fragment>
      }`
  });
  scene.add(new T.Mesh(new T.PlaneGeometry(2,2),material));
  return {
    begin(){
      renderer.getDrawingBufferSize(size);
      buffer.setSize(size.x,size.y);
      material.uniforms.pixel.value.set(1.5/size.x,1.3/size.y);
      renderer.setRenderTarget(buffer);
    },
    end(){
      renderer.setRenderTarget(null);
      renderer.render(scene,camera);
    }
  };
}
