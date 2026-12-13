// Start the server and run with Playwright installed. Reuse one browser and
// room code across matches to exercise map swaps and resetting stale HUD data.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const origin=process.env.ORIGIN||'http://127.0.0.1:4178/';
const out=process.env.SCREENSHOTS;
async function check(page){
  const errors=[];
  let state,id;
  page.setDefaultTimeout(12000);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('response',r=>{if(r.status()>=400)errors.push(r.url()+' '+r.status());});
  page.on('websocket',ws=>ws.on('framereceived',({payload})=>{
    const p=JSON.parse(payload);
    if(p.type==='welcome')id=p.id;
    if(p.state)state=p.state;
  }));
  const shot=async (name,tab=page)=>{
    if(out){
      fs.mkdirSync(out,{recursive:true});
      await tab.screenshot({path:out+'/'+name+'.png'});
    }
  };
  const wait=t=>page.waitForTimeout(t);
  await page.goto(origin);
  await page.waitForSelector('#play:enabled');
  let i=0;
  for(const mode of ['tdm','dm','ctf']){
    for(const map of ['reactor','spire']){
      const style=(2+i++)%3;
      const label=map+'-'+mode;
      await page.click('#lobby [data-page=setup]');
      await page.fill('#callsign','Vulcan');
      for(const [key,value] of Object.entries({map,mode,style}))await page.click('button[data-'+key+'="'+value+'"]');
      await page.waitForSelector('#join:enabled');
      if(i===1){
        await wait(350);
        await shot('Setup');
        await page.keyboard.press('Escape');
        await wait(350);
        await shot('Lobby');
        await page.click('#lobby [data-page=setup]');
      }
      state=null;
      await page.click('#join');
      await page.waitForSelector('[data-screen=playing] #hud');
      assert.deepEqual([state.map,state.mode,state.players[id].style],[map,mode,style]);
      assert.equal(state.difficulty,'easy');
      assert.equal(state.flags.length,mode==='ctf'?2:0);
      assert.equal(state.players.length,8);
      assert.equal(await page.getAttribute('#pilot-badge','alt'),['Bastion','Wraith','Jackal'][style]);
      await page.waitForFunction(()=>!document.getElementById('count').textContent);
      await page.waitForFunction(()=>document.getElementById('objective').textContent.startsWith('Bot shield'));
      if(i===1)await shot('Bot-shield');
      const start=state.players[id];
      await page.keyboard.down('w');
      await page.mouse.down();
      await wait(390);
      await page.keyboard.press('Space');
      await wait(280);
      await page.keyboard.press('Space');
      await wait(140);
      await shot(label+'-play');
      await page.keyboard.up('w');
      await page.mouse.up();
      const end=state.players[id];
      assert.equal(end.botGraceUntil,0);
      assert.ok(!(await page.textContent('#objective')).includes('Bot shield'));
      assert.ok(Math.hypot(end.x-start.x,end.z-start.z)>2||!end.alive,label+' movement');
      if(out&&map==='reactor'){
        await page.mouse.down({button:'right'});
        await wait(630);
        await page.mouse.up({button:'right'});
        await page.keyboard.down('d');
        await page.mouse.down();
        await wait(800);
        await page.keyboard.up('d');
        await wait(470);
        if(state.players[id].alive)await shot(label+'-fire');
        await wait(1500);
        await page.mouse.up();
      }
      await page.keyboard.down('Tab');
      await page.waitForSelector('#scores');
      await wait(410);
      assert.equal(await page.locator('#scores tbody tr').count(),8);
      assert.equal(await page.locator('#scores .board-team:visible').count(),mode==='dm'?1:2);
      if(mode==='dm'){
        const [rank,row]=await page.evaluate(()=>[document.getElementById('red-flag').textContent,
          document.querySelector('#scores .self td').firstChild.textContent]);
        assert.equal(Number(rank.split(' ')[1]),Number(row));
      }
      assert.equal(await page.locator('#scores .self img').getAttribute('alt'),['Bastion','Wraith','Jackal'][style]);
      assert.equal(await page.locator('#scores thead abbr').first().textContent(),mode==='ctf'?'Cap':'K/D');
      assert.ok(await page.locator('#scores').evaluate(el=>el.scrollWidth<=el.clientWidth&&el.scrollHeight<=el.clientHeight));
      await shot(label+'-board');
      await page.keyboard.up('Tab');
      await page.keyboard.press('Escape');
      await page.waitForSelector('#pause');
      if(i===1){await wait(310);await shot('Pause');}
      await page.click('#leave');
      await page.waitForSelector('#lobby');
      assert.deepEqual(errors,[]);
      console.log(label,'launched, moved, checked standings, left as',style);
    }
  }
  // An existing room is authoritative even if a guest selects a different
  // arena. Delay the new renderer to make an accidental blank frame visible.
  await page.click('#lobby [data-page=setup]');
  await page.fill('#callsign','Ajax');
  await page.click('button[data-map=reactor]');
  await page.click('button[data-mode=dm]');
  await page.click('button[data-difficulty=normal]');
  await page.click('button[data-style="1"]');
  await page.click('#join');
  await page.waitForSelector('#hud');
  const link=new URL(page.url());
  link.searchParams.set('map','spire');
  link.searchParams.set('mode','ctf');
  link.searchParams.set('difficulty','hard');
  link.searchParams.set('quality','fast');
  const guest=await page.context().browser().newPage();
  guest.setDefaultTimeout(18000);
  guest.on('pageerror',e=>errors.push(e.message));
  await guest.goto(link.href);
  await guest.click('#lobby [data-page=setup]');
  await guest.fill('#callsign','Echo');
  await guest.click('button[data-style="2"]');
  await guest.route('**/art/reactor-fast.js',async route=>{
    await guest.waitForTimeout(600);
    await route.continue();
  });
  await guest.click('#join');
  await guest.waitForSelector('#loading-arena');
  await guest.waitForSelector('#loading-arena',{state:'hidden'});
  await guest.waitForSelector('[data-arena=reactor][data-match=dm] #hud');
  assert.equal(new URL(guest.url()).searchParams.get('map'),'reactor');
  assert.equal(new URL(guest.url()).searchParams.get('mode'),'dm');
  assert.equal(new URL(guest.url()).searchParams.get('difficulty'),'normal');
  assert.equal(await guest.textContent('#pause-difficulty'),'Normal bots');
  await guest.keyboard.down('Tab');
  await guest.waitForSelector('#scores');
  const crew=await guest.locator('#scores tbody tr').evaluateAll(rows=>
    rows.map(r=>[r.querySelector('span').textContent,r.querySelector('img').alt]));
  assert.ok(crew.some(([name,suit])=>name==='Ajax'&&suit==='Wraith'));
  assert.ok(crew.some(([name,suit])=>name==='Echo'&&suit==='Jackal'));
  assert.deepEqual(errors,[]);
  await guest.waitForTimeout(320);
  await shot('Two-pilots',guest);
  await guest.close();
  console.log('Host settings and personal suits verified in two browser contexts');
}
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
    args:['--disable-dev-shm-usage','--enable-unsafe-swiftshader']});
  try{await check(await browser.newPage({viewport:{width:1440,height:810}}));}
  finally{await browser.close();}
})().catch(err=>{console.error(err);process.exitCode=1;});
