// Rebuild the menu artwork with the High renderer. Run the game locally
// and call OUT=... node tools/map-previews.cjs to review before replacing.
const {chromium}=require('playwright');
const {mkdir,writeFile}=require('node:fs/promises');
const {join}=require('node:path');
const output=process.env.OUT||join(__dirname,'../public/art/baked');
const cameras={
  spire:[-10.2,12.55,24.7,-.33,-.28],
  reactor:[-13.75,9.06,6.86,-1.072,-.213]
};

async function capture(browser,Match,map){
  const page=await browser.newPage({viewport:{width:1920,height:1080}});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
  await page.route('**/panorama?*',r=>r.fulfill({contentType:'text/html',
    body:'<link rel="icon" href="data:,"><link rel="stylesheet" href="/style.css"><script type="importmap">{"imports":{"three":"/vendor/three.module.js"}}</script><body><canvas style="width:100vw;height:100vh"></canvas></body>'}));
  await page.goto(new URL('/panorama?quality=native',process.env.ORIGIN||'http://127.0.0.1:4178').href);
  await page.evaluate(async map=>{
    let seed=1717;
    Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
    await document.fonts.load('900 32px Condensed');
    const {createWorld}=await import('/world.js');
    window.c=document.querySelector('canvas');
    window.world=await createWorld(c,map);
    await Promise.all(['nebula.jpg','baked/supply.webp','baked/drop1.webp','baked/drop3.webp'].map(file=>{
      const img=new Image();
      img.src='/art/'+file;
      return img.decode();
    }));
  },map);
  const m=new Match(321,{map,mode:'ctf'});
  for(let id=0;id<8;id++)m.join('Pilot '+id);
  m.step(4);
  const state=m.snapshot();
  // Use the match-end view so the foreground equipment is hidden.
  state.phase='finished';
  state.effects=[];
  for(const p of state.players.slice(1))Object.assign(p,{alive:false,respawn:0});
  const pilots=map==='reactor'?[[1,-1,7.4,-10,-.12,3],[6,-3.2,7.4,9.35,1.93,2]]:
    [[2,-10.5,8.2,15.8,.27,3],[4,-9,2.125,11,3.51,2]];
  for(const [id,x,y,z,yaw,weapon] of pilots)Object.assign(state.players[id],{x,y,z,alive:true,yaw,weapon});
  const [x,y,z,yaw,pitch]=cameras[map];
  Object.assign(state.players[0],{x,y:y-1.55,z,yaw,pitch});
  const src=await page.evaluate(state=>{
    const body=state.players[0];
    world.draw(state,0,{body,yaw:body.yaw,pitch:body.pitch,weapon:2,reduceMotion:true},1/60);
    const panel=document.createElement('canvas');
    panel.width=1280;panel.height=720;
    const ctx=panel.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(c,0,0,panel.width,panel.height);
    return panel.toDataURL('image/webp',.89);
  },state);
  if(errors.length)throw Error(errors.join('\n'));
  const file=join(output,'map-'+map+'.webp');
  await writeFile(file,Buffer.from(src.split(',')[1],'base64'));
  console.log(file);
  await page.close();
}

(async()=>{
  const {Match}=await import('../game/match.js');
  await mkdir(output,{recursive:true});
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  try{
    for(const map of Object.keys(cameras))await capture(browser,Match,map);
  }finally{
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1});
