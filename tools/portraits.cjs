// Regenerate Match Setup's transparent busts from the same highest-detail
// skinned armor, scanned metal and emissive parts used in live matches.
// Start the game server, then run node tools/portraits.cjs.
const {chromium} = require('playwright');
const fs = require('node:fs');
const path = require('node:path');

async function render() {
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
    args: ['--enable-unsafe-swiftshader', '--disable-dev-shm-usage']
  });
  const out = process.env.OUT || path.join(__dirname, '../public/art/baked');
  try {
    const page = await browser.newPage();
    page.on('pageerror', e => console.error(e));
    page.on('console', m => { if(m.type()==='error')console.error(m.text()); });
    await page.route('**/portraits', route => route.fulfill({
      contentType: 'text/html',
      body: '<link rel="icon" href="data:,"><script type="importmap">{"imports":{"three":"/vendor/three.module.js"}}</script>'
    }));
    await page.exposeFunction('save', (style,src) => {
      const file = path.join(out,'pilot'+style+'.webp');
      fs.writeFileSync(file, Buffer.from(src.split(',')[1], 'base64'));
      console.log(file);
    });
    await page.goto(new URL('/portraits',process.env.ORIGIN || 'http://127.0.0.1:4178').href);
    await page.evaluate(async () => {
      const T = await import('three');
      const {makePilot,animatePilot} = await import('/art/pilots.js');
      const {glow} = await import('/art/mesh.js');
      const {loads} = await import('/art/foundry.js');
      const env = await new T.TextureLoader().loadAsync('/art/nebula.jpg');
      await Promise.all(loads);
      env.colorSpace=T.SRGBColorSpace;
      env.mapping=T.EquirectangularReflectionMapping;
      const renderer = new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
      renderer.setSize(1280,1280);
      renderer.toneMapping=T.ACESFilmicToneMapping;
      renderer.toneMappingExposure=1.04;
      renderer.shadowMap.enabled=true;
      renderer.shadowMap.type=T.PCFSoftShadowMap;
      const canvas = document.createElement('canvas');
      canvas.width=canvas.height=640;
      const ctx=canvas.getContext('2d');
      ctx.imageSmoothingQuality='high';
      const scene=new T.Scene();
      scene.environment=env;
      scene.environmentIntensity=.65;
      scene.add(new T.HemisphereLight(0xcfe1ff,0x956f81,.59));
      function light(x,y,z,color,intensity,shadow=false){
        const d=new T.DirectionalLight(color,intensity);
        d.position.set(x,y+1.45,z);
        d.target.position.set(0,1.45,0);
        d.castShadow=shadow;
        Object.assign(d.shadow.camera,{left:-1,right:1,bottom:-1,top:1,near:.1,far:10});
        d.shadow.mapSize.set(1024,1024);
        d.shadow.bias=-.0003;
        d.shadow.normalBias=.003;
        scene.add(d,d.target);
        return d;
      }
      // High key and two thin opposing rim lights separate all three
      // silhouettes even against a bright arena in the background.
      light(-2.2,3.1,-2.8,0xffedce,4.3,true);
      light(2.7,.67,-1.64,0x74baff,1.48);
      light(-1.5,1.16,1.99,0x47d4ff,7.1);
      light(2,.19,1.98,0xff7524,8.4);
      const lens=new T.PerspectiveCamera(19,1,.1,10);
      const badge=document.createElement('canvas');
      badge.width=badge.height=128;
      const small=badge.getContext('2d');
      small.imageSmoothingQuality='high';
      for(const team of [0,1])for(const [style,menuTeam,yaw,turn,tilt,aim,height] of [
        [0,0,.60,-.21,.04,1.32,1.092],
        [1,1,-.30,.24,-.02,1.44,.944],
        [2,1,-.58,.24,-.04,1.403,1.04],
      ]) {
        const pilot=makePilot(style,team,style);
        const body={id:style,team,style,x:0,y:0,z:28,vx:0,vy:0,vz:0,yaw,pitch:0,
          alive:true,grounded:true,weapon:2,wallReady:0,jumpAt:0,dodgeUntil:0};
        const state={round:1,time:10,players:[body],effects:[],map:'spire'};
        lens.position.set(0,aim+.13,-height/(2*Math.tan(lens.fov*Math.PI/360)));
        lens.lookAt(0,aim,0);
        animatePilot(pilot,body,state,1/60,lens.position,8000);
        pilot.group.position.set(0,0,0);
        const j=pilot.joints;
        j.head.rotation.set(-.075,turn,tilt,'YXZ');
        // A relaxed off-duty stance keeps the helmet and shoulder silhouette
        // visible. Place forearms under the elbows, out of the camera's way.
        j.gun.visible=false;
        for(let i=0;i<2;i++){
          const s=i?1:-1,arm=j['arm'+i],fore=j['fore'+i];
          arm.rotation.set(.16,0,.23*s);
          fore.position.copy(arm.position).add(new T.Vector3(0,-.315,0).applyQuaternion(arm.quaternion));
          fore.rotation.set(.3,0,-.07*s);
          j['hand'+i].position.copy(fore.position).add(new T.Vector3(0,-.318,0).applyQuaternion(fore.quaternion));
        }
        const [shell,lit]=pilot.levels[2];
        shell.castShadow=shell.receiveShadow=true;
        lit.material.toneMapped=false;
        // Retain the same amber slit, mint night optics and four red
        // sensors in the thumbnail as in the arena model.
        function visor(x,y,z,hue,size,intensity,ratio=1){
          const flare=glow(j.head,hue,size,intensity);
          flare.position.set(x,y,z);
          flare.scale.y*=ratio;
        }
        if(style===0){
          visor(0,.18,-.275,0xff9a16,.61,.65,.25);
          visor(.02,.18,-.28,0xffecbb,.32,.78,.113);
        }
        for(const sign of [-1,1]){
          if(style===1){
            visor(sign*.079,.174,-.281,0x18ffbf,.31,.64,.72);
            visor(sign*.079,.174,-.284,0xbffff3,.13,.81,.33);
          }
          if(style===2){
            visor(sign*.08,.17,-.246,0xff290d,.27,.76);
            visor(sign*.08,.17,-.249,0xffc469,.11,.96);
            visor(sign*.128,.182,-.225,0xff5a23,.073,.83);
          }
        }
        scene.add(pilot.group);
        renderer.render(scene,lens);
        ctx.clearRect(0,0,640,640);
        ctx.drawImage(renderer.domElement,0,0,640,640);
        if(team===menuTeam)await window.save(style,canvas.toDataURL('image/webp',.96));
        small.clearRect(0,0,128,128);
        small.drawImage(canvas,0,0,128,128);
        await window.save(style+'-'+team,badge.toDataURL('image/webp',.92));
        scene.remove(pilot.group);
      }
      renderer.dispose();
    });
  } finally {
    await browser.close();
  }
}
render().catch(e=>{console.error(e);process.exitCode=1;});
