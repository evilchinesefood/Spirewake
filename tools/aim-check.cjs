// Run with Playwright and the local game server. Check actual CSS layout,
// the barrel effect canvas and the HUD, including fractional viewport sizes.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');

async function check(page){
  const origin=new URL(process.env.ORIGIN||'http://127.0.0.1:4178/');
  assert.ok(['127.0.0.1','localhost','[::1]'].includes(origin.hostname));
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/aim-check',r=>r.fulfill({contentType:'text/html',body:`
    <link rel="stylesheet" href="/style.css">
    <script type="importmap">{"imports":{"three":"/vendor/three.module.js"}}</script>
    <body data-screen="playing"><canvas class="render-layer"></canvas>
    <div id="hud"><div id="crosshair" class="fired"><i></i></div></div>`}));
  await page.goto(new URL('/aim-check',origin).href);
  await page.evaluate(async()=>{
    const {createWorld}=await import('/fast.js');
    const {Match}=await import('/game/match.js');
    const {kitLayout}=await import('/art/baked/kit-layout.js');
    const world=await createWorld(document.querySelector('canvas'),'spire');
    // Read the first radial glow on the release frame, after the barrel
    // canvas has applied its own resolution and local transforms.
    let flash;
    const proto=CanvasRenderingContext2D.prototype,gradient=proto.createRadialGradient;
    proto.createRadialGradient=function(...args){
      if(!flash&&this.canvas.classList.contains('barrel-fx'))flash=this.getTransform();
      return gradient.apply(this,args);
    };
    const point=([x,y])=>{
      const marker=document.createElement('i');
      marker.style.cssText='position:absolute;width:0;height:0;left:'+x*100/kitLayout.height+'vh;top:'+y*100/kitLayout.height+'vh';
      document.querySelector('.view-model').append(marker);
      const rect=marker.getBoundingClientRect();
      marker.remove();
      return rect;
    };
    let round=0;
    window.checkShot=(weapon,alt,reduced)=>{
      const match=new Match(58,{map:'spire'});
      for(let i=0;i<8;i++)match.join('Pilot '+i);
      match.step(4);match.round=++round;
      const p=match.players[0];
      Object.assign(p,{weapon,inventory:[1,2,3],x:-9.3,y:0,z:27,yaw:0});
      for(let i=0;i<=6;i++){
        match.input(0,{weapon,alt:i===6&&alt,fire:i===6&&!alt,strafe:.7,forward:1,
          pitch:.1,yaw:.17,jump:i===2,dodge:i===4?'dash':null});
        match.step(1/60);
        const state=match.snapshot(),body=state.players[0];
        flash=null;
        world.draw(state,0,{body,weapon,pitch:body.pitch,yaw:body.yaw,reduceMotion:reduced},1/60);
      }
      if(!flash)throw Error('Missing release flash');
      const ring=document.querySelector('#crosshair').getBoundingClientRect();
      const layer=document.querySelector('.barrel-fx'),box=layer.getBoundingClientRect();
      const gun=kitLayout.guns[weapon],front=point(gun.tip),rear=point(gun.rear);
      const dx=rear.x-front.x,dy=rear.y-front.y;
      const x=ring.x+ring.width/2-front.x,y=ring.y+ring.height/2-front.y;
      return {axis:Math.abs(x*dy-y*dx)/Math.hypot(dx,dy),forward:x*dx+y*dy<0,
        flash:Math.hypot(box.x+flash.e*box.width/layer.width-front.x,box.y+flash.f*box.height/layer.height-front.y)};
    };
  });
  for(const [width,height] of [[1280,720],[1024,768],[1680,720],[1365,767]]){
    await page.setViewportSize({width,height});
    const samples=await page.evaluate(async()=>{
      await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      const results=[];
      for(const reduced of [false,true]){
        for(const [slot,alt] of [[2,false],[2,true],[1,false],[3,false],[3,true]])
          results.push(window.checkShot(slot,alt,reduced));
      }
      return results;
    });
    const max=key=>Math.max(...samples.map(s=>s[key]));
    console.log(width+' × '+height,samples.length+' shots, maximum deviation in CSS pixels',
      {axis:max('axis').toFixed(3),flash:max('flash').toFixed(3)});
    assert.ok(samples.every(s=>s.forward&&s.axis<.1&&s.flash<.1));
  }
  assert.deepEqual(errors,[]);
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
    args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
  try{await check(await browser.newPage());}finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
