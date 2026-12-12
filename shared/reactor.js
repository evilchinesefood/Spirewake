// Common source of truth for the foundry, used by both renderers and the
// authoritative simulation. The molten coolant is a gap in the floor.
const baseWalls=[],platforms=[],anchors=[],supplies=[],pads=[];
const stands=[{x:0,y:0,z:27},{x:0,y:0,z:-27}];
function solid(kind,x0,x1,y0,y1,z0,z1){
  return {kind,x0,x1,y0,y1,z0,z1,x:(x0+x1)/2,y:y1,z:(z0+z1)/2};
}
baseWalls.push(solid('roof',-24,24,17,18,-32,32),solid('core',-3,3,-4,17,-3,3));
for(const side of [-1,1]){
  const span=(near,far)=>side>0?[near,far]:[-far,-near];
  baseWalls.push(solid('shell',...span(23,24),-4,17,-32,32),
    solid('shell',-23,23,-4,17,...span(31,32)));
  // The gallery is the roof of a tunnel. Its three entrances have enough
  // clearance to dash underneath the crosswalk and bounce back out.
  platforms.push(solid('gallery',...span(12,23),4.78,5.4,-17,17));
  platforms.push(solid('bridge',-13.5,13.5,6.85,7.4,...span(8.25,11.75)));
  anchors.push({x:0,y:10.5,z:side*10},{x:side*16,y:8.5,z:0});
  supplies.push({kind:'sniper',x:0,y:7.4,z:side*10},
    {kind:'rocket',x:side*9,y:0,z:0},{kind:'health',x:side*19,y:0,z:0});
  for(const end of [-1,1]){
    const slab=(a,b)=>end>0?[a,b]:[-b,-a];
    baseWalls.push(solid('baffle',...span(12,13.25),0,4.78,...slab(4,16)));
    platforms.push(solid('step',...span(4,7),0,2.8,...slab(19,21)),
      solid('step',...span(16,19),0,2.3,...slab(12,14)),
      solid('loft',...span(10.5,17.5),4.15,4.7,...slab(21,26)));
    anchors.push({x:side*14,y:7.8,z:end*23.5},{x:side*16,y:8.5,z:end*11});
    supplies.push({kind:side===end?'rocket':'health',x:side*14,y:4.7,z:end*23.5},
      {kind:'health',x:side*16,y:5.4,z:end*11});
  }
  pads.push({x:side*20,y:0,z:side*8,toY:5.4});
}
const terrainStrips=[
  [-23,23,-31,-5.5],[-23,23,5.5,31],[-23,-5.5,-5.5,5.5],[5.5,23,-5.5,5.5],
].map(([left,right,a,b])=>[a,b].map(z=>({left,right,y:0,z})));
function groundY(x,z){
  return Math.abs(x)<=23&&Math.abs(z)<=31&&Math.max(Math.abs(x),Math.abs(z))>=5.5?0:-Infinity;
}
function floorY(x,z,feetY,support=0){
  let y=groundY(x,z);
  for(const w of platforms)if(feetY>=w.y1-.02&&x>=w.x0-support&&x<=w.x1+support&&
    z>=w.z0-support&&z<=w.z1+support)y=Math.max(y,w.y1);
  return y;
}
const mirror=points=>[1,-1].flatMap(s=>points.map(([x,y,z,angle=0])=>
  ({x:s*x,y,z:s*z,yaw:s>0?angle:angle+Math.PI})));
const teamSpawns=mirror([[-8.8,0,24,-.12],[8.8,0,24,.12],[-2,0,23.5,.12],[2,0,23.5,-.12]]);
const dmSpawns=mirror([[-9,0,24,-.1],[14,4.7,25,.39],[19.5,0,16,.12],
  [-18,5.4,7,-1.3],[2,0,26,.5],[8,7.4,10,1.57],[-20,0,4,-1.7]]);
export const reactorLayout={id:'reactor',baseWalls,platforms,walls:[...baseWalls,...platforms],
  anchors,supplies,pads,perchY:5.4,stands,terrainStrips,groundY,floorY,teamSpawns,dmSpawns,killY:-1.5};
