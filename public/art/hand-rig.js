// The first-person meshes and their Fast exports use the same lens. All
// positions are local to the hand camera, with forward along negative Z.
export const handFov=57;
export const muzzleZ=[0,-1.04,-.86,-.74];
export const carriedScale=.71;
// Heights of the center of each model's front ring. The optical glow sits
// farther along that line so that the wider silhouettes don't cover it.
export const handFlash=[null,[0,.010,-1.19],[0,.023,-1.19],[0,.046,-1.38]];
const scale=.55;

export function presentKit(item,pose){
  const {gun,back=0,roll=0,lift=0,drop=0,offsetX=0,offsetY=0,bank=0}=pose;
  // Start on the centerline, not the mesh pivot. The animated shoulder
  // can move freely, but the front and rear must project onto one line
  // through the reticle. In XYZ order the last rotation banks about +Z.
  const height=handFlash[gun][1]*scale;
  const x=.216+offsetX*.57+roll*.009+back*.008;
  const y=-.222+height-offsetY*.56+lift*.026;
  // Counter the apparent downward travel from pulling the mesh closer.
  const forward=1.45-.108*back-.13*lift;
  const pitch=Math.atan2(-y,forward);
  const yaw=Math.atan2(x,Math.hypot(forward,y));
  // Only a weapon swap can break alignment. A shot interrupts that swap.
  item.position.set(x+drop*.07,y-drop*.38,-.474+back*.057);
  item.rotation.set(pitch-drop*.52,yaw,-.067-bank+roll*.102+drop*.34);
  item.translateY(-height);
  item.scale.setScalar(scale);
}
