// Shared team insignia and shaded folds for both renderers.
export function banner(team) {
  const canvas=document.createElement('canvas');
  canvas.width=256;canvas.height=192;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle=team?'#158cbe':'#e43623';
  ctx.fillRect(0,0,256,192);
  ctx.fillStyle=team===0?'#7c332b':'#17556d';
  ctx.beginPath();ctx.moveTo(148,0);ctx.lineTo(256,0);ctx.lineTo(256,192);ctx.lineTo(75,192);ctx.fill();
  ctx.fillStyle='#e1dabc';
  ctx.fillRect(10,5,2,182);ctx.fillRect(17,5,5,182);
  ctx.fillRect(0,13,256,3);ctx.fillRect(0,174,256,3);
  ctx.strokeStyle='#fff0cc';ctx.lineWidth=10;ctx.lineJoin='miter';ctx.lineCap='square';
  ctx.beginPath();
  if(team===0) {
    ctx.moveTo(71,124);ctx.lineTo(120,58);ctx.lineTo(169,124);
    ctx.moveTo(98,125);ctx.lineTo(120,95);ctx.lineTo(142,125);
  } else {
    ctx.moveTo(113,57);ctx.lineTo(77,92);ctx.lineTo(113,128);
    ctx.moveTo(128,57);ctx.lineTo(164,92);ctx.lineTo(128,128);
    ctx.moveTo(121,83);ctx.lineTo(121,102);
  }
  ctx.stroke();
  const folds=ctx.createLinearGradient(0,0,256,22);
  for(const [x,tint] of [[0,'#00020c77'],[.14,'#ffdaca44'],[.41,'#05133171'],[.67,'#ffdeb542'],[.91,'#0105126c'],[1,'#ffedc927']]){
    folds.addColorStop(x,tint);
  }
  ctx.fillStyle=folds;ctx.fillRect(0,0,256,192);
  return canvas;
}
