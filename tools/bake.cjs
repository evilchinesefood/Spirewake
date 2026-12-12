// Run against npm start. Requires Playwright and Chromium only when rebuilding.
// Use the same art and directional lights as the live renderer.
const {chromium}=require('playwright');
const fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',
    args:['--enable-unsafe-swiftshader','--disable-dev-shm-usage']});
  const page=await browser.newPage();
  page.on('pageerror',console.error);
  await page.route('**/bake.html',route=>route.fulfill({contentType:'text/html',
    body:'<script type="importmap">{"imports":{"three":"/vendor/three.module.js"}}</script>'}));
  await page.exposeFunction('save',(name,uri)=>{
    fs.writeFileSync('public/art/baked/'+name+'.webp',Buffer.from(uri.split(',')[1],'base64'));
    console.log(name);
  });
  await page.goto(process.env.ORIGIN||'http://127.0.0.1:4178/bake.html');
  await page.evaluate(async subset=>{
    const T=await import('three');
    const {lights}=await import('/world.js');
    const {buildSpace}=await import('/art/space.js');
    const {tower,asteroid,route}=await import('/art/arena.js');
    const {createSoldier,weapon,hands,medkit}=await import('/art/figures.js');
    const {loads}=await import('/art/foundry.js');
    await Promise.all(loads);
    const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});
    const canvas=renderer.domElement;
    const saveFrame=name=>save(name,canvas.toDataURL('image/webp',.95));
    const scene=new T.Scene();
    const sky=buildSpace(scene);
    const map=sky.children[0].material.map;
    while(!map.image)await new Promise(resolve=>setTimeout(resolve,100));
    const env=map.clone();
    env.mapping=T.EquirectangularReflectionMapping;
    env.needsUpdate=true;
    const cam=new T.PerspectiveCamera(90,1,.01,950);
    renderer.setSize(512,512);
    if(!subset)for(const [i,angles] of [[0,0],[0,-Math.PI/2],[0,Math.PI],[0,Math.PI/2],[Math.PI/2,0],[-Math.PI/2,0]].entries()){
      cam.rotation.set(...angles,0,'YXZ');
      renderer.render(scene,cam);
      await saveFrame('sky'+i);
    }
    scene.clear();
    lights(scene,true);
    scene.environment=env;
    const held=new T.Group();
    held.position.set(.234,-.224,-.447);
    held.rotation.set(.056,.157,-.052);
    held.scale.setScalar(.55);
    scene.add(held);
    held.add(hands());
    const lens=new T.PerspectiveCamera(57,16/9,.02,3);
    if(!subset||subset.includes('kit'))for(let i=1;i<=3;i++){
      const gun=weapon(i);
      held.add(gun);
      renderer.setSize(1920,1080);
      renderer.render(scene,lens);
      await saveFrame('gun'+i);
      held.remove(gun);
    }
    held.removeFromParent();
    function orthographic(w,h,x,y,z){
      const c=new T.OrthographicCamera(-w/2,w/2,h/2,-h/2,.01,200);
      c.position.set(x,y,z);
      return c;
    }
    renderer.setSize(512,256);
    if(!subset||subset.includes('kit')){
      const kit=medkit();scene.add(kit);kit.rotation.y=-.39;kit.rotation.x=.17;
      renderer.render(scene,orthographic(2.5,1.25,0,0,3));
      await saveFrame('supply');
      kit.removeFromParent();
    }
    if(!subset||subset.includes('kit'))for(const i of [1,3]){
      const g=weapon(i);
      g.rotation.y=Math.PI/2+.32;g.rotation.x=.12;
      scene.add(g);
      renderer.render(scene,orthographic(1.7,.85,-.34,0,3));
      await saveFrame('drop'+i);
      g.removeFromParent();
    }
    if(!subset||subset.includes('suits')){
      const atlas=document.createElement('canvas');
      atlas.width=2048;atlas.height=1536;
      const ctx=atlas.getContext('2d');
      renderer.setSize(256,256);
      for(const team of [0,1]){
        const s=createSoldier(team);
        scene.add(s.group);
        s.flash.visible=s.armory[1].visible=s.armory[3].visible=false;
        for(let frame=0;frame<3;frame++){
          s.legs[0].rotation.x=.44+.53*(frame-1);
          s.legs[1].rotation.x=.035-.53*(frame-1);
          s.knees[0].rotation.x=-.4;
          s.knees[1].rotation.x=-.34;
          s.torso.rotation.x=-.095;
          s.torso.rotation.z=-.06;
          s.torso.position.y=.825;
          for(let k=0;k<8;k++){
            s.group.rotation.y=Math.PI+k*Math.PI/4;
            renderer.render(scene,orthographic(2.4,2.4,0,1,4));
            ctx.drawImage(canvas,k*256,(team*3+frame)*256);
          }
        }
        s.group.removeFromParent();
      }
      await save('suits',atlas.toDataURL('image/webp',.95));
    }
    if(subset&&!subset.includes('land'))return;
    scene.clear();
    lights(scene);
    scene.environmentIntensity=.68;
    const land=new T.Group();
    scene.add(land);
    asteroid(land);
    route(land);
    await Promise.all(loads);
    renderer.setSize(1024,3072);
    const top=orthographic(40,120,0,80,0);
    top.rotation.x=-Math.PI/2;
    renderer.render(scene,top);
    await saveFrame('deck');
    land.removeFromParent();
    for(let team=0;team<2;team++){
      const g=new T.Group();
      scene.add(g);
      tower(g,team);
      const eye=orthographic(20,40,0,20,0);
      eye.rotation.y=team?0:Math.PI;
      renderer.setSize(512,1024);
      renderer.render(scene,eye);
      await saveFrame('spire'+team);
      g.removeFromParent();
    }
  },process.env.BAKE);
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1)});
