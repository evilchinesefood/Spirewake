// Deterministic WebGL art review. Start the game locally, then run
// node tools/stills.cjs <output-directory> with Playwright installed.
// Renders a single framed match snapshot at each pose, independent of the HUD.
// Use benchmark.cjs for live frame rate measurements.
const fs=require('node:fs');
const {chromium}=require('playwright');
const path=require('node:path');
const out=process.argv[2]||'stills';
fs.mkdirSync(out,{recursive:true});
const poses={
 'gate':[-9.4,1.2,35.2,-.18,.04,2],
 'vault':[-2.7,0,40.2,-2.82,.14,3],
 'squad':[-3.68,0,34.1,0,-.16,2],
 'ridge':[-8.78,3.9,3.9,-.24,-.04,1],
 'vista':[-12,10.2,24.74,-.38,-.24,1],
};
(async()=>{
 const {Match}=await import('../game/match.js');
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
 try{
 const p=await b.newPage({viewport:{width:1600,height:900}});
 p.on('pageerror',e=>console.error(e));
 p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,220))});
 await p.route('**/studio?*',route=>route.fulfill({
   contentType:'text/html',
   body:'<script type="importmap">{"imports":{"three":"/vendor/three.module.js"}}</script><body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas></body>'
 }));
 await p.goto(new URL('/studio?quality=native',process.env.ORIGIN||'http://127.0.0.1:4178').href);
 await p.evaluate(async()=>{
  const {createWorld}=await import('/world.js');
  window.c=document.querySelector('canvas');
  window.scene=await createWorld(c);
  await document.fonts.ready;
  // Resolve the local nebula and drop images before the first still.
  await Promise.all(['nebula.jpg','baked/supply.webp','baked/drop1.webp','baked/drop3.webp'].map(file=>{
    const img=new Image();
    img.src='/art/'+file;
    return img.decode();
  }));
 });
 for(const [name,[x,y,z,yaw,pitch,weapon]] of Object.entries(poses)){
   const m=new Match(321);
   for(const n of ['Pilot','Kite','Dash','Zen','Iris','Run','Ace','Lynx'])m.join(n);
   m.step(10);m.calls=[];
   m.round=Object.keys(poses).indexOf(name)+2;
   m.score=[1,2];m.clock=84;
   for(let i=1;i<8;i++)Object.assign(m.players[i],{x:(i-4)*1.55,z:i<4?51:-50});
   if(name==='squad') {
     Object.assign(m.players[4],{x:-3.88,z:31.89,yaw:2.78});
     Object.assign(m.players[1],{x:-5.82,z:30.9,yaw:-.54});
     Object.assign(m.players[5],{x:-.93,z:28.5,yaw:3.7});
   }
   if(name==='gate')Object.assign(m.players[5],{x:-7.15,z:24.1,y:.2,yaw:3.38});
   if(name==='vault')Object.assign(m.players[2],{x:1.5,z:45.7});
   Object.assign(m.players[0],{x,y,z,yaw,pitch,weapon,inventory:[1,2,3]});
   const state=m.snapshot();
   const uri=await p.evaluate(({name,state,yaw,pitch,weapon})=>{
     if(name==='vista')state.phase='warmup';
     scene.draw(state,0,{weapon,yaw,pitch,body:state.players[0],zoom:false,reduceMotion:true},.1);
     return c.toDataURL('image/png');
   },{name,state,yaw,pitch,weapon});
   fs.writeFileSync(path.join(out,name+'.png'),Buffer.from(uri.split(',')[1],'base64'));
   console.log(name);
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
