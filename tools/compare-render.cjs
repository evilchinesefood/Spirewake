// Compare the draw cost of the same moving match on two local game servers.
// Start both, then run REFERENCE=http://127.0.0.1:4191 node tools/compare-render.cjs.
// For actual displayed frame rates use benchmark.cjs and firefight.cjs instead.
const {chromium}=require('playwright');
const fs=require('node:fs');
const assert=require('node:assert/strict');
const current=new URL(process.env.ORIGIN||'http://127.0.0.1:4178/');
const previous=new URL(process.env.REFERENCE||'http://127.0.0.1:4191/');
for(const u of [current,previous])assert.ok(['127.0.0.1','localhost','[::1]'].includes(u.hostname));

async function compare(browser,Match,map){
  const game=new Match(322,{map,mode:'ctf',difficulty:'easy'});
  game.join('Pilot');
  game.step(3);
  const snapshots=[];
  for(let i=0;i<240;i++){
    game.input(0,{fire:true,weapon:2,yaw:0,pitch:-.07});
    game.step(.05);
    snapshots.push(game.snapshot());
  }
  const page=await browser.newPage({viewport:{width:1280,height:720}});
  const errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  // Each frame keeps its own module graph, canvas and clock. Hold resolution
  // fixed so a slower client cannot lower the cost by drawing fewer pixels.
  const doc='<link rel="stylesheet" href="/style.css"><script type="importmap">{"imports":{"three":"/vendor/three.module.js"}}</script>'+
    '<body data-screen="playing"><canvas style="width:100vw;height:100vh"></canvas>';
  await page.route('**/*',async route=>{
    const request=route.request(),path=new URL(request.url()).pathname;
    if(path==='/camera-path')return route.fulfill({contentType:'text/html',body:'<body style="margin:0"></body>'});
    if(path==='/draw')return route.fulfill({contentType:'text/html',body:doc});
    if(path==='/favicon.ico')return route.fulfill({status:204});
    const origin=request.frame().name()==='previous'?previous:current;
    const response=await route.fetch({url:new URL(path,origin).href});
    if(path!=='/fast.js')return route.fulfill({response});
    const source=await response.text();
    const body=source.replace('const budget=frameBudget(),','const budget=()=>.6,');
    if(body===source)errors.push('Could not lock the frame budget');
    return route.fulfill({response,body});
  });
  await page.goto(new URL('/camera-path',current).href);
  await page.evaluate(async()=>{
    for(const name of ['previous','current']){
      const frame=document.createElement('iframe');
      frame.style='position:absolute;inset:0;border:0;width:1280px;height:720px';
      frame.name=name;frame.src='/draw';
      const ready=new Promise(resolve=>frame.onload=resolve);
      document.body.append(frame);
      await ready;
    }
  });
  for(const name of ['previous','current']){
    const frame=page.frame({name});
    await frame.waitForSelector('canvas');
    await frame.evaluate(async map=>{
      const {createWorld}=await import('/fast.js');
      const canvas=document.querySelector('canvas');
      let seed=123;
      Math.random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
      window.world=await createWorld(canvas,map);
    },map);
  }
  const result=await page.evaluate(({snapshots,map})=>{
    const frames=['previous','current'].map(key=>window.frames[key]);
    const times=[[],[]];
    for(let i=-180;i<snapshots.length*3;i++){
      const frame=i<0?i+180:i;
      const state=snapshots[Math.floor(frame/3)],p=state.players[0];
      const t=frame/(snapshots.length*3);
      const x=-9.3+Math.sin(t*25)*1.5,z=(map==='spire'?34:24)*Math.cos(t*Math.PI*2);
      const body={...p,x,y:map==='spire'?Math.max(0,3.8-Math.abs(z)*.16):0,z};
      const view={body,pitch:-.08+.12*Math.cos(t*11),yaw:Math.sin(t*8)*.46,weapon:2,zoom:false,reduceMotion:false};
      // Alternate order on every sample. Timing excludes loading, simulation,
      // browser composition and vsync. It includes the complete draw call.
      for(let j=0;j<2;j++){
        const n=(i+j)&1;
        const before=performance.now();
        frames[n].world.draw(state,0,view,1/60);
        const elapsed=performance.now()-before;
        if(i>=0)times[n].push(elapsed);
      }
    }
    const sizes=frames.map(f=>{
      const c=f.document.querySelector('canvas');
      f.world.dispose();
      return [c.width,c.height];
    });
    function summarize(t){
      const ordered=t.slice().sort((a,b)=>a-b);
      const pct=p=>+ordered[Math.floor(t.length*p)].toFixed(3);
      return {median:pct(.5),p90:pct(.9),p95:pct(.95),p99:pct(.99),
        mean:+(t.reduce((a,b)=>a+b)/t.length).toFixed(3)};
    }
    return {map,frames:times[0].length,sizes,previous:summarize(times[0]),current:summarize(times[1]),
      milliseconds:times.map(row=>row.map(v=>+v.toFixed(3)))};
  },{map,snapshots});
  await page.close();
  assert.deepEqual(errors,[]);
  assert.deepEqual(result.sizes,[[478,269],[478,269]]);
  return result;
}

(async()=>{
  const {Match}=await import('../game/match.js');
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
    args:['--disable-gpu','--disable-dev-shm-usage']});
  try{
    const results=[];
    for(const map of ['reactor','spire']){
      const data=await compare(browser,Match,map);
      results.push(data);
      const {milliseconds,...summary}=data;
      console.log(summary);
    }
    if(process.env.REPORT)fs.writeFileSync(process.env.REPORT,JSON.stringify({browser:browser.version(),results}));
  }finally{
    await browser.close();
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
