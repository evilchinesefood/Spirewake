// Capture the three character close-ups and both teams under matched conditions.
// Start the game, then run node tools/character-stills.cjs <output-directory> [gl|fast].
const {chromium}=require('playwright'),fs=require('node:fs');
const kind=process.argv[3]||'gl',folder=process.argv[2]||'stills';
if(!['fast','gl'].includes(kind))throw Error('Choose gl or fast');
fs.mkdirSync(folder,{recursive:true});
(async()=>{
 const {Match}=await import('../game/match.js');
 const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
 try{
 const p=await b.newPage({viewport:{width:1536,height:864}});
 p.on('pageerror',err=>console.error(err));p.on('console',m=>{if(m.type()==='error')console.log(m.text().slice(0,240))});
 await p.route('**/inspect?*',r=>r.fulfill({contentType:'text/html',
   body:'<script type="importmap">{"imports":{"three":"/vendor/three.module.js"}}</script><body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas></body>'}));
 await p.goto(new URL('/inspect?quality=native',process.env.ORIGIN||'http://127.0.0.1:4178').href);
 await p.evaluate(async mode=>{
   const {createWorld}=await import(mode==='gl'?'/world.js':'/fast.js');
   window.c=document.querySelector('canvas');window.world=await createWorld(c);
   if(mode==='gl')await Promise.all(['nebula.jpg','baked/supply.webp','baked/drop1.webp','baked/drop3.webp'].map(file=>{
     const image=new Image();image.src='/art/'+file;return image.decode();
   }));
 },kind);
 const views=['bastion','wraith','jackal','patrol','rear'];
 for(const [i,name] of views.entries()){
   const m=new Match(123);for(const n of ['Observer','Ira','Lin','Hex','Rune','Dart','Vega','Pyre'])m.join(n);
   m.step(4);m.round=i+2;
   const squad=i>2,back=i===4,x=squad?-.4:-3.64,z=28.28;
   const pitch=squad?-.096:-.122,observer=back?3:0;
   Object.assign(m.players[observer],{x,y:0,z:z+(squad?6.02:4.95),yaw:0,pitch});
   for(const a of m.players)if(a.id!==observer)Object.assign(a,{z:51,x:a.id,y:0});
   if(squad){
    for(let j=0;j<3;j++)Object.assign(m.players[(back?0:4)+j],{x:x+(j-1)*1.52,z:z-.32*Math.abs(j-1),yaw:(back?0:Math.PI)+[.35,.24,-.49][j],weapon:[3,1,2][j]});
   }else Object.assign(m.players[i+4],{x,z,yaw:Math.PI+[.57,.47,.6][i]});
   const state=m.snapshot();
   const src=await p.evaluate(({state,pitch,observer})=>{
     const v={weapon:2,body:state.players[observer],yaw:0,pitch,zoom:true,reduceMotion:true};
     world.draw(state,observer,v,1/60);
     return c.toDataURL('image/png');
   },{state,pitch,observer});
   fs.writeFileSync(folder+'/'+kind+'-'+name+'.png',Buffer.from(src.split(',')[1],'base64'));
   console.log(kind,name);
 }
 }finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
