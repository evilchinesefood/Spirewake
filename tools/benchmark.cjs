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
    window.requestAnimationFrame=callback=>next.call(window,time=>{
      if(callback.name==='draw')frameTimes.push(performance.now());
      callback(time);
    });
  });
  await page.goto(process.env.ORIGIN||'http://127.0.0.1:4178/');
  await page.click('#play',{timeout:60000});
  await page.waitForSelector('body[data-screen="playing"]',{timeout:60000});
  await page.waitForTimeout(2500);
  const mode=await page.locator('#quality').textContent();
  await page.evaluate(()=>frameTimes.length=0);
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
    const canvas=document.getElementById('fast-layer')||document.getElementById('world');
    return {times:frameTimes,buffer:[canvas.width,canvas.height],mode:document.getElementById('quality').textContent};
  });
  const t=data.times, total=t.at(-1)-t[0];
  const ms=t.slice(1).map((time,i)=>time-t[i]).sort((a,b)=>a-b);
  const seconds=[];
  for(let start=t[0];start+1000<=t.at(-1);start+=1000){
    seconds.push(t.filter(time=>time>=start&&time<start+1000).length);
  }
  const summary={browser:browser.version(),viewport,startMode:mode,endMode:data.mode,buffer:data.buffer,
    durationMs:total,frames:t.length,fps:(t.length-1)*1000/total,seconds,
    medianMs:ms[Math.floor(ms.length*.50)],p99Ms:ms[Math.floor(ms.length*.99)]};
  console.log(summary);
  if(process.env.REPORT)fs.writeFileSync(process.env.REPORT,JSON.stringify({...summary,times:t},null,2));
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-frame-rate-limit','--disable-gpu-vsync']});
  try {await run(browser);} finally {await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1});
