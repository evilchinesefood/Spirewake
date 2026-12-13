// Optional live match benchmark. Start the server and install Playwright first.
// The display is uncapped. Never substitute simulation ticks for rendered frames.
const {chromium}=require('playwright');
const fs=require('node:fs');

async function run(browser) {
  const width=Number(process.env.WIDTH||960);
  const viewport={width,height:Math.round(width*9/16)};
  const page=await browser.newPage({viewport});
  page.on('pageerror',error=>console.error(error));
  await page.addInitScript(()=>{
    const next=window.requestAnimationFrame;
    window.frameTimes=[];
    window.buffers=[];
    window.activeWindows=[];
    window.requestAnimationFrame=callback=>next.call(window,time=>{
      callback(time);
      if(callback.name!=='draw')return;
      const now=performance.now();
      frameTimes.push(now);
      // A stationary respawn camera can reuse the entire opaque pass. Keep
      // those samples in the overall result and time live play separately.
      if(document.body.dataset.screen==='playing' && !document.getElementById('hud').hidden &&
         !document.getElementById('crosshair').hidden && !document.getElementById('count').textContent){
        const last=activeWindows.at(-1),i=frameTimes.length-1;
        if(last && last[1]===i-1)last[1]=i;
        else activeWindows.push([i,i]);
      }
      const canvas=document.querySelector('.render-layer');
      if(!canvas)return;
      const previous=buffers.at(-1),mode=canvas.id==='fast-layer'?'Fast':'High';
      if(previous?.mode!==mode||previous.size[0]!==canvas.width||previous.size[1]!==canvas.height)
        buffers.push({ms:now-frameTimes[0],mode,size:[canvas.width,canvas.height]});
    });
  });
  await page.goto(process.env.ORIGIN||'http://127.0.0.1:4178/');
  await page.click('#play',{timeout:60000});
  await page.waitForSelector('body[data-screen="playing"]',{timeout:60000});
  await page.waitForTimeout(2500);
  const mode=await page.evaluate(()=>document.getElementById('fast-layer')?'Fast':'High');
  await page.evaluate(()=>{frameTimes.length=buffers.length=activeWindows.length=0;});
  const duration=Number(process.env.SECONDS_TO_TEST||30);
  const end=Date.now()+duration*1000;
  const wait=ms=>page.waitForTimeout(ms);
  while(Date.now()<end){
    await page.keyboard.down('w');
    await page.mouse.down();
    await wait(660);
    await page.keyboard.press('Space');
    await page.keyboard.press('Shift');
    await wait(410);
    await page.keyboard.press('Space');
    await wait(650);
    await page.keyboard.down('e');
    await wait(550);
    await page.keyboard.up('e');
    await page.keyboard.up('w');
    await page.keyboard.down('s');
    await page.keyboard.down('q');
    await wait(1200);
    await page.keyboard.up('q');
    await page.keyboard.up('s');
    await page.mouse.up();
    await page.mouse.down({button:'right'});
    await wait(600);
    await page.mouse.up({button:'right'});
    await page.mouse.down();
    await page.keyboard.down('d');
    await wait(700);
    await page.keyboard.up('d');
    await page.keyboard.down('a');
    await wait(1000);
    await page.keyboard.up('a');
    await page.mouse.up();
  }
  const data=await page.evaluate(()=>{
    const canvas=document.querySelector('.render-layer');
    return {times:frameTimes,buffers,activeWindows,buffer:[canvas.width,canvas.height],mode:canvas.id==='fast-layer'?'Fast':'High'};
  });
  const t=data.times, total=t.at(-1)-t[0];
  const ms=t.slice(1).map((time,i)=>time-t[i]).sort((a,b)=>a-b);
  const seconds=[];
  for(let start=t[0];start+1000<=t.at(-1);start+=1000){
    seconds.push(t.filter(time=>time>=start&&time<start+1000).length);
  }
  const activeMs=[];
  let durationMs=0;
  for(const [first,last] of data.activeWindows){
    durationMs+=t[last]-t[first];
    for(let i=first;i<last;i++)activeMs.push(t[i+1]-t[i]);
  }
  activeMs.sort((a,b)=>a-b);
  const active={windows:data.activeWindows,durationMs,intervals:activeMs.length,
    fps:durationMs?1000*activeMs.length/durationMs:null,
    p95Ms:activeMs[Math.floor(activeMs.length*.95)]??null};
  const summary={browser:browser.version(),viewport,startMode:mode,endMode:data.mode,buffer:data.buffer,
    durationMs:total,frames:t.length,fps:(t.length-1)*1000/total,seconds,active,
    minSecond:Math.min(...seconds),overBudget:ms.filter(dt=>dt>1000/60).length,
    medianMs:ms[Math.floor(ms.length*.50)],p99Ms:ms[Math.floor(ms.length*.99)]};
  console.log(summary);
  if(process.env.REPORT)fs.writeFileSync(process.env.REPORT,JSON.stringify({...summary,buffers:data.buffers,times:t},null,2));
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-frame-rate-limit','--disable-gpu-vsync']});
  try {await run(browser);} finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
