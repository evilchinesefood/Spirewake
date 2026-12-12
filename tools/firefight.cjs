// Optional 4v4 render stress test. Run a local game server, install Playwright,
// then ORIGIN=http://127.0.0.1:4178 REPORT=firefight.json node tools/firefight.cjs
// This dedicated room uses Match with seven scripted opponents and teammates.
// Only staging (positions, inventory) is special. Movement, damage, weapon
// cooldowns, projectile physics and respawns all run through the regular game.
const {chromium} = require('playwright');
const {WebSocketServer} = require('ws');
const {once} = require('node:events');
const fs = require('node:fs');

const starts = [
  [0,35.7,2], [-3.4,29.2,2], [4,28.8,3], [-8.6,25.6,1],
  [-7.8,18.5,3], [-4.8,24.2,2], [7.4,17.5,1], [8.8,25,2],
];

function stage(Match, groundY) {
  const match = new Match(2026);
  for (const name of ['Pilot','Lark','Vega','Mica','Flint','Kite','Rook','Onyx']) match.join(name);
  match.step(3);
  for (const p of match.players) {
    const [x,z,weapon] = starts[p.id];
    Object.assign(p,{x,y:groundY(x,z),z,weapon,inventory:[2,1,3],pitch:-.04});
  }
  return match;
}

function drive(match, tick) {
  for (const p of match.players) {
    if (!p.alive || p.id===0) continue;
    const id = p.id, [x,z,weapon] = starts[id];
    const time = tick/60, cycle = tick%240, phase = time*2.9+id*1.31;
    // The two wide lanes exercise rebounds and strafing. Keep shooting
    // across the camera's forward arc, including near misses into the floor.
    let targetX = x + Math.sin(phase)*1.75, targetZ = z;
    let jump = false, grapple = false, jet = false, dodge = null;
    if (id===3 || id===7) {
      if (cycle < 57) targetX = Math.sign(x)*12;
      jump = cycle===21 || cycle===44;
    } else if (id===1) {
      jump = cycle===130 || cycle===151;
    } else if (id===2) {
      jet = cycle>=65 && cycle<82;
    } else if (id===4 || id===6) {
      if (cycle===110 || cycle===180) dodge='dash';
    } else if (id===5) {
      grapple = tick%360>=120 && tick%360<159;
    }

    // A respawn at the far base must take the actual bridge back to combat.
    if (p.z<10) {
      targetX = p.z < -34 ? 0 : (Math.sign(x)||1)*8.4;
      targetZ = p.z < -34 ? -31 : z;
      grapple = jump = jet = false;
      dodge = null;
    }
    const dx = targetX-p.x, dz = targetZ-p.z;
    const speed = 1/Math.max(2.1,Math.hypot(dx,dz));
    let aimX = 0, aimY = 0, aimZ = 0;
    switch (id) {
      case 1: aimX=11+Math.sin(phase); aimZ=7; aimY=8.8; break;
      case 2: aimX=.75+Math.sin(phase)*.8; aimZ=14; aimY=5.85; break;
      case 3: aimX=3+Math.sin(phase)*1.4; aimZ=14; aimY=5.8; break;
      case 4: aimX=.25+Math.sin(phase)*1.3; aimZ=22.8; break;
      case 5: aimX=grapple?-12:-7.5; aimZ=grapple?15:38; aimY=grapple?11.3:3.05; break;
      case 6: aimX=-7.15; aimZ=38; aimY=4+Math.sin(phase); break;
      case 7: aimX=-3+Math.sin(phase)*5; aimZ=27; break;
    }
    const yaw = Math.atan2(p.x-aimX,p.z-aimZ);
    const pitch = Math.atan2(aimY-p.y-1.55,Math.hypot(p.x-aimX,p.z-aimZ));
    const alt = weapon===3 ? cycle<150 : weapon===2 && id!==5 && ((tick+id*12)%91<34);
    match.input(id,{
      yaw,pitch,weapon,fire:!grapple&&!alt,alt:!grapple&&alt,jump,dodge,jet,grapple,
      forward:-(dx*Math.sin(yaw)+dz*Math.cos(yaw))*speed,
      strafe:(dx*Math.cos(yaw)-dz*Math.sin(yaw))*speed,
    });
  }
  match.step(1/60);
}

// Benchmark room. Use real sockets, the game's 60 Hz step and its 20 Hz
// snapshot cadence. No network transit outside localhost is simulated.
function serve(ws, match, visible, history) {
  let tick=0, newestId=0, previous;
  const send = packet => ws.send(JSON.stringify(packet));
  const snapshot = () => {
    const s=match.snapshot(), p=s.players[0], eye={x:p.x,y:p.y+1.55,z:p.z};
    // Estimate visible opponents by testing the torso against both the
    // frustum and map geometry. This is a scene metric, not a pixel count.
    const opponents = s.players.filter(q => {
      if (q.team===p.team || !q.alive) return false;
      const middle={x:q.x,y:q.y+1.1,z:q.z};
      const x=middle.x-eye.x, y=middle.y-eye.y, z=middle.z-eye.z;
      const d=-x*Math.sin(p.yaw)-z*Math.cos(p.yaw);
      const h=(d*Math.cos(p.pitch)+y*Math.sin(p.pitch))*Math.tan(39*Math.PI/180);
      return Math.abs(x*Math.cos(p.yaw)-z*Math.sin(p.yaw))<h*16/9 &&
        Math.abs(d*Math.sin(p.pitch)-y*Math.cos(p.pitch))<h && visible(eye,middle);
    }).length;
    const fresh=s.effects.filter(e=>e.id>newestId);
    for(const e of fresh)newestId=Math.max(newestId,e.id);
    const actions=[];
    if(previous)for(const pilot of s.players){
      const old=previous[pilot.id];
      if(pilot.jumpAt>old.jumpAt)actions.push(pilot.airJump?'jump':'doubleJump');
      if(pilot.nextDodge>old.nextDodge)actions.push('dash');
      if(pilot.wallReady>old.wallReady)actions.push('wallBounce');
      if(pilot.hookReady>old.hookReady)actions.push('grapple');
      if(pilot.jet&&!old.jet)actions.push('jetpack');
    }
    previous=s.players;
    history.set(s.time,{time:s.time,alive:p.alive,opponents,actions,
      projectiles:s.projectiles.length,activeEffects:s.effects.length,
      events:fresh.map(e=>e.kind),deaths:fresh.filter(e=>e.lethal).length});
    send({type:'state',state:s});
  };
  ws.on('message',data=>match.input(0,JSON.parse(data)));
  send({type:'welcome',id:0,room:'FIREFIGHT'});
  snapshot();
  const epoch=performance.now();
  const timer=setInterval(()=>{
    if (ws.readyState!==ws.OPEN) return;
    const due=Math.floor((performance.now()-epoch)*.06);
    while (tick<due) {
      drive(match,tick++);
      if(tick%3===0)snapshot();
    }
  }, 1000/60);
  ws.on('close',()=>clearInterval(timer));
}

function summarize({times,buffers,first,last}, history) {
  const total=times.at(-1)-times[0];
  const intervals=times.slice(1).map((t,i)=>t-times[i]).sort((a,b)=>a-b);
  const seconds=[];
  for (let start=times[0];start+1000<=times.at(-1);start+=1000)
    seconds.push(times.filter(t=>t>=start&&t<start+1000).length);
  const samples=[...history.values()].filter(s=>s.time>=first&&s.time<=last);
  const events={},moves={};
  for(const s of samples){
    for(const key of s.events)events[key]=(events[key]||0)+1;
    for(const key of s.actions)moves[key]=(moves[key]||0)+1;
  }
  const shots=['beam','orb','rocket','salvo','sniper'].reduce((n,k)=>n+(events[k]||0),0);
  const sum=k=>samples.reduce((n,s)=>n+s[k],0);
  const summary={
    startMode:buffers[0].mode,endMode:buffers.at(-1).mode,buffer:buffers.at(-1).size,
    durationMs:total,frames:times.length,fps:intervals.length*1000/total,seconds,
    minSecond:Math.min(...seconds),medianMs:intervals[Math.floor(intervals.length*.5)],
    p99Ms:intervals[Math.floor(intervals.length*.99)],
    overBudget:intervals.filter(ms=>ms>1000/60).length,
    snapshots:samples.length,shots,events,moves,deaths:sum('deaths'),
    meanVisibleOpponents:sum('opponents')/samples.length,
    peakProjectiles:Math.max(...samples.map(s=>s.projectiles)),
    peakActiveEffects:Math.max(...samples.map(s=>s.activeEffects)),
    observerDeaths:samples.some(s=>!s.alive)
  };
  return {summary,samples};
}

async function run(browser, server, history) {
  const width=Number(process.env.WIDTH||1280);
  const viewport={width,height:Math.round(width*9/16)};
  const duration=Number(process.env.SECONDS_TO_TEST||20);
  const page=await browser.newPage({viewport});
  const errors=[];
  page.on('pageerror',err=>errors.push(err.message));
  await page.addInitScript(({port,duration})=>{
    let latest=0,previous='';
    window.WebSocket=class extends WebSocket {
      constructor(url,...args) {
        const game=new URL(url).pathname==='/socket';
        super(game?'ws://127.0.0.1:'+port+'/socket':url,...args);
        if(game)this.addEventListener('message',e=>{
          const packet=JSON.parse(e.data);
          if(packet.type==='state')latest=packet.state.time;
        });
      }
    };
    const raf=window.requestAnimationFrame.bind(window);
    const run=window.firefight={times:[],buffers:[],done:false};
    window.requestAnimationFrame=callback=>raf(time=>{
      callback(time);
      // Four seconds of live warm-up after the three-second countdown.
      // Count completed client draws only. Leave slow frames in the sample.
      if(callback.name!=='draw'||run.done||latest<7)return;
      if(document.hidden||document.body.dataset.screen!=='playing')run.invalid=true;
      const now=performance.now();
      run.first??=latest;
      run.times.push(now);
      const canvas=document.querySelector('.render-layer');
      const tag=canvas.id+'-'+canvas.width+'-'+canvas.height;
      if(previous!==tag){
        previous=tag;
        run.buffers.push({ms:now-run.times[0],mode:canvas.id==='fast-layer'?'Fast':'High',
          size:[canvas.width,canvas.height]});
      }
      if(now-run.times[0]>=duration*1000){run.done=true;run.last=latest;}
    });
  },{port:server.address().port,duration});
  await page.goto(process.env.ORIGIN||'http://127.0.0.1:4178');
  await page.click('#play',{timeout:60000});
  await page.waitForSelector('body[data-screen="playing"]',{timeout:60000});
  await page.mouse.down();
  await page.waitForFunction(()=>window.firefight.done,null,{timeout:duration*1000+30000});
  const data=await page.evaluate(()=>window.firefight);
  if(data.invalid || errors.length || data.times.length<2)throw Error('Interrupted draw loop '+errors.join('\n'));
  const {summary,samples}=summarize(data,history);
  const result={browser:browser.version(),viewport,...summary};
  console.log(result);
  if(process.env.REPORT)fs.writeFileSync(process.env.REPORT,JSON.stringify({
    ...result,times:data.times,buffers:data.buffers,samples
  },null,2));
  if(summary.observerDeaths||summary.meanVisibleOpponents<2||
    summary.shots<duration*8||summary.snapshots<duration*19)
    throw Error('Insufficient sustained combat or simulation speed. Check the recorded workload.');
}

(async()=>{
  const {Match}=await import('../game/match.js');
  const {groundY,visible}=await import('../shared/arena.js');
  const history=new Map();
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage','--disable-frame-rate-limit','--disable-gpu-vsync']});
  const server=new WebSocketServer({host:'127.0.0.1',port:0,perMessageDeflate:false});
  try {
    await once(server,'listening');
    server.once('connection',ws=>serve(ws,stage(Match,groundY),visible,history));
    await run(browser,server,history);
  } finally {
    for(const ws of server.clients)ws.terminate();
    server.close();
    await browser.close();
  }
})().catch(err=>{console.error(err);process.exitCode=1});
