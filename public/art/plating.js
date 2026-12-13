import {DoubleSide} from 'three';
import {casing} from './foundry.js';

// Reflect the dominant fixtures into the floor's perturbed normal. Project
// the reflected sight line onto their mounting height. Long strips, the
// furnace and the circular lift engines each have a different footprint.
// No mirror camera or history buffer is needed.
export const deckReflections={value:true};

function reflectedLights(shader){
  shader.uniforms.deckReflections=deckReflections;
  shader.vertexShader='varying vec3 vDeck;\n'+shader.vertexShader.replace(
    '#include <begin_vertex>',`#include <begin_vertex>
    vDeck=(modelMatrix*vec4(position,1.)).xyz;`);
  shader.fragmentShader=`
    varying vec3 vDeck;
    uniform bool deckReflections;
    float gleam(vec2 delta,vec2 spread){
      vec2 d=delta/spread;
      float fade=1./(1.+dot(d,d));
      return fade*fade;
    }
  `+shader.fragmentShader.replace('#include <opaque_fragment>',`
    if(deckReflections){
      vec3 N=normalize(mix(nonPerturbedNormal,normal,.105));
      vec3 ahead=reflect(-normalize(vViewPosition),N);
      vec3 R=inverseTransformDirection(ahead,viewMatrix);
      if(R.y>.075){
        vec2 slope=R.xz/max(R.y,.125);
        vec3 pool=vec3(0.);
        #ifdef CHAMBER
          // Reflections of the pressure column and the two catwalk rails.
          vec2 ray=normalize(R.xz+vec2(.00001));
          float d=max(0.,-dot(vDeck.xz,ray));
          float altitude=vDeck.y+d*R.y/max(.01,length(R.xz));
          float radial=length(vDeck.xz+ray*d);
          float arc=(1.-smoothstep(1.,4.2,radial))*(1.-smoothstep(15.,22.,altitude));
          float coil=.4+.6*cos(altitude*1.09)*cos(altitude*1.09);
          pool+=vec3(.59,.092,.017)*arc*coil;
          if(vDeck.y<1.){
            vec2 lamp=abs(vDeck.xz+slope*4.54);
            float duct=min(abs(lamp.x-13.62),abs(lamp.x-21.38));
            pool+=vec3(.057,.31,.52)*gleam(vec2(duct,max(0.,lamp.y-16.)),vec2(.71,1.9));
            vec2 crossbar=abs(vDeck.xz+slope*6.65);
            pool+=vec3(.1,.43,.65)*gleam(crossbar-vec2(7.5,10.),vec2(.75,2.3));
          }
        #else
          if(abs(vDeck.z)<33.){
            vec2 under=abs(vDeck.xz+slope*(6.9-vDeck.y));
            float engine=gleam(under-vec2(12.,15.),vec2(1.6,1.85));
            under=abs(vDeck.xz+slope*(4.87-vDeck.y));
            engine+=gleam(under-vec2(0.,14.),vec2(1.55));
            under=vDeck.xz+slope*(8.77-vDeck.y);
            engine+=gleam(under,vec2(2.2));
            pool+=vec3(.053,.32,.51)*engine;
            vec2 trim=vDeck.xz+slope*(13.7-vDeck.y);
            vec3 signal=trim.y>0.?vec3(.47,.046,.019):vec3(.022,.22,.48);
            pool+=signal*gleam(abs(trim)-vec2(11.3,13.),vec2(3.,2.7));
          }else{
            vec2 bay=abs(vDeck.xz+slope*5.7);
            float z=45.+clamp(round((bay.y-45.)/4.35),-1.,1.)*4.35;
            pool+=vec3(.52,.24,.064)*gleam(bay-vec2(6.58,z),vec2(1.28,1.65));
          }
        #endif
        float edge=1.-smoothstep(.64,1.,R.y);
        float polish=max(.0,1.-roughnessFactor);
        outgoingLight+=pool*edge*(.36+polish*polish)*smoothstep(.04,.25,R.y);
      }
    }
    #include <opaque_fragment>
  `);
}

// Both arenas use the same authored hatch under the material response.
export function plating(industrial=false) {
  const deck=casing('hatch').clone();
  deck.vertexColors=true;
  if(industrial)deck.defines={...deck.defines,CHAMBER:1};
  else deck.side=DoubleSide;
  deck.roughness=industrial?.69:.7;
  deck.metalness=industrial?.65:.61;
  deck.onBeforeCompile=reflectedLights;
  return deck;
}
