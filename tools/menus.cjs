// Optional browser smoke test. Run with the server and Playwright, as for benchmark.cjs.
const { chromium }=require('playwright');
const assert=require('node:assert/strict');
const origin=process.env.ORIGIN||'http://127.0.0.1:4178';

async function check(page) {
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.setDefaultTimeout(7000);
  const key=k=>page.keyboard.press(k);
  const click=s=>page.click(s);
  const visible=s=>page.waitForSelector(s,{state:'visible'});
  const active=()=>page.evaluate(()=>document.activeElement.id||document.activeElement.textContent.trim());
  const menu=s=>click('#lobby button[data-page='+s+']');
  await page.addInitScript(()=>{
    const pad={connected:true,mapping:'standard',axes:[0,0,0,0],buttons:Array.from({length:17},()=>({pressed:false,value:0}))};
    Object.defineProperty(navigator,'getGamepads',{value:()=>[pad]});
    window.controller=pad;
    window.inputs=[];
    const send=WebSocket.prototype.send;
    WebSocket.prototype.send=function(data){
      window.inputs.push(JSON.parse(data));
      return send.call(this,data);
    };
    window.pressPad=async index=>{
      const tick=()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
      pad.buttons[index].pressed=true;
      await tick();
      pad.buttons[index].pressed=false;
      await tick();
    };
    window.oscillators=[];
    const start=OscillatorNode.prototype.start;
    OscillatorNode.prototype.start=function(...args) {
      window.oscillators.push(this.frequency.value);
      return start.apply(this,args);
    };
  });
  const pad=index=>page.evaluate(i=>window.pressPad(i),index);
  await page.goto(origin);
  await visible('#play:enabled');
  assert.equal(await active(),'play');
  await key('ArrowDown');await key('Enter');
  await visible('#setup');
  await page.fill('#room','!');
  await click('#join');
  assert.ok((await page.innerText('#lobby-feedback')).includes('3'));
  await click('#new-room');
  assert.match(await page.inputValue('#room'),/^[A-Z0-9]{6}$/);
  await page.fill('#callsign','Magnet');
  await page.fill('#room','iron-42');
  await key('Escape');
  assert.equal(await active(),'Match setup');
  assert.equal(new URL(page.url()).searchParams.get('room'),'IRON-42');
  await key('ArrowDown');await key('Enter');
  await visible('#settings');
  await key('ArrowRight');
  assert.equal(await active(),'Fast');
  await key('ArrowDown');await key('ArrowRight');
  assert.ok(await page.locator('body.still').count());
  await click('.items button:text-is("Mint")');
  await click('.items button:text-is("Large")');
  await page.focus('#volume');await key('ArrowLeft');
  assert.equal(await page.inputValue('#volume'),'95');
  await page.focus('#sensitivity');await key('ArrowRight');
  await key('Escape');
  await page.hover('#lobby [data-page=controls]');
  await click('#lobby [data-page=controls]');
  await visible('#controls');
  await click('#controls [data-back]');
  await click('footer button');
  await visible('#credits');await key('Escape');
  assert.ok(await page.evaluate(()=>window.oscillators.length>4));
  console.log('Mouse and keyboard navigation, room codes, controls, credits and audio passed');

  await page.reload();
  await visible('#play:enabled');
  assert.equal(await page.inputValue('#callsign'),'Magnet');
  await menu('settings');
  assert.equal(await page.inputValue('#sensitivity'),'105');
  assert.equal(await page.inputValue('#volume'),'95');
  assert.deepEqual(await page.locator('.items button[aria-pressed=true]').allTextContents(),['Fast','On','On','Large','Mint','On']);
  await click('#defaults');await key('Escape');
  await page.focus('#play');
  await pad(13);await pad(0);
  await visible('#setup');
  await pad(0);await visible('dialog');
  await pad(2);await pad(0);await pad(9);
  assert.equal(await page.inputValue('#callsign'),'MagneA');
  await pad(1);
  await pad(13);await pad(0);
  await visible('#settings');await pad(15);
  assert.equal(await active(),'Fast');
  await pad(1);
  await pad(13);await pad(0);
  await visible('#controls');await pad(1);
  await pad(9);
  await visible('[data-screen=playing] #hud');
  await page.waitForFunction(()=>!document.getElementById('count').textContent);
  await page.evaluate(()=>{controller.axes[1]=-1;});
  await page.waitForFunction(()=>Number(document.getElementById('velocity').textContent)>0);
  await page.evaluate(()=>{controller.axes[1]=0;controller.buttons[8].pressed=true;});
  await visible('#scores');
  await page.evaluate(()=>{controller.buttons[8].pressed=false;});
  await visible('#hud');
  await pad(9);await visible('#pause');
  await pad(13);await pad(0);
  await visible('#scores');await pad(1);
  await visible('#pause');
  await pad(13);await pad(0);
  await visible('#settings');await pad(1);
  await pad(9);await visible('#hud');
  await pad(9);await visible('#pause');
  await click('#leave');await visible('#lobby');
  console.log('Persistence, reset, gamepad keyboard, menu navigation, score and pause passed');

  await click('#play');
  await visible('#hud');
  await key('Space');await key('Shift');
  await page.waitForFunction(()=>!document.getElementById('count').textContent);
  await page.waitForFunction(()=>inputs.length>2);
  assert.equal(await page.evaluate(()=>inputs.some(input=>input.jump||input.dodge)),false);
  await page.keyboard.down('Tab');await visible('#scores');
  await page.evaluate(()=>controller.axes[0]=.7);
  await page.waitForFunction(()=>inputs.at(-1)?.strafe>0);
  assert.ok(await page.isVisible('#scores'));
  await page.evaluate(()=>controller.axes[0]=0);
  assert.equal(await page.locator('#scores tbody tr').count(),8);
  await page.keyboard.up('Tab');await visible('#hud');
  await page.keyboard.down('w');await page.mouse.down();
  await page.waitForFunction(()=>inputs.at(-1)?.forward===1&&inputs.at(-1)?.fire);
  await page.evaluate(()=>controller.connected=false);
  await page.waitForFunction(()=>!document.body.classList.contains('gamepad'));
  await page.waitForTimeout(90);
  assert.ok(await page.evaluate(()=>inputs.at(-1).forward===1&&inputs.at(-1).fire));
  await page.keyboard.up('w');await page.mouse.up();
  await key('Escape');
  await visible('#pause');await click('#view-scores');
  await visible('#scores');await click('#board-back');
  await click('#pause [data-page=settings]');
  await click('.items button:text-is("Amber")');
  await key('Escape');await click('#resume');
  await visible('#hud');
  assert.equal(await page.locator('#crosshair').evaluate(el=>getComputedStyle(el).color),'rgb(255, 188, 75)');
  await page.evaluate(()=>document.exitPointerLock());
  await visible('#pause');await click('#leave');
  await visible('#lobby');
  assert.equal(await page.isVisible('.view-model'),false);
  await page.addInitScript(()=>{
    Storage.prototype.getItem=()=>{throw new DOMException('Storage disabled')};
  });
  await page.reload();
  await visible('#play:enabled');
  assert.equal(await page.inputValue('#callsign'),'Pilot');
  assert.deepEqual(errors,[]);
  console.log('Live mouse capture, Tab scoreboard, pause menu, live settings, resume and exit passed');
}

(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  try { await check(await browser.newPage({viewport:{width:1280,height:720}})); }
  finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
