import * as T from 'three';

// A single full-screen pass for the glow of emissive edges and warm highlights.
export function postProcess(renderer) {
  const buffer=new T.WebGLRenderTarget(1,1);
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
        return x*smoothstep(.63,1.2,max(max(x.r,x.g),x.b));
      }
      void main(){
        vec3 color=texture2D(frame,v).rgb;
        vec3 halo=vec3(0.);
        for(int n=1;n<=3;n++){
          vec2 d=pixel*float(n*n);
          halo+=hot(v+d)+hot(v-d)+hot(v+vec2(d.x,-d.y))+hot(v+vec2(-d.x,d.y));
        }
        color+=.046*halo;
        color*=1.11-.55*dot(v-.5,v-.5);
        color=color*(1.+.15*color)/(1.+.26*color);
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
