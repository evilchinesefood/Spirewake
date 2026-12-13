// The outer faces of the two cantilevers at each crossing. Shared projected
// corners keep the lamps at the same height in both graphics modes.
export function gantry(side,end,add){
  for(const [a,y0,b,y1] of [[16.8,9.61,14.1,13.81],[14.1,13.81,9.5,15.01]]){
    const x=side*(a+b)/2,y=(y0+y1)/2;
    const w=Math.hypot(b-a,y1-y0)+.04,h=1.86;
    for(const normal of [-1,1]){
      const z=end*13+normal*2.052;
      const angle=-normal*side*Math.atan2(y1-y0,a-b);
      add(x,y,z,w,h,normal,angle);
    }
  }
}
