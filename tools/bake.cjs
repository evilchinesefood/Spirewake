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
  await page.exposeFunction('saveLayout',data=>{
    const banner='// Projected from the hand camera by tools/bake.cjs. Coordinates are relative to the cropped kit.\n';
    fs.writeFileSync('public/art/baked/kit-layout.js',banner+'export const kitLayout='+JSON.stringify(data,null,2).replace(/\[\s+(?:\d+,\s+)+\d+\s+\]/g,match=>match.replace(/\s+/g,''))+';\n');
  });
  await page.goto(new URL('/bake.html',process.env.ORIGIN||'http://127.0.0.1:4178').href);
  await page.evaluate(async subset=>{
    const T=await import('three');
    const {lights}=await import('/world.js');
    const {buildSpace}=await import('/art/space.js');
    const {tower,asteroid,route}=await import('/art/arena.js');
    const {weapon,hands,medkit,heldWeapon}=await import('/art/figures.js');
    const {handFov,presentKit,handFlash}=await import('/art/hand-rig.js');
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
    // The moon and drifting rocks use the level key and rim lights.
    // Without illumination these physical materials bake as black spots.
    if(!subset||subset.includes('sky'))lights(scene);
    renderer.setSize(768,768);
    if(!subset||subset.includes('sky'))for(const [i,angles] of [[0,0],[0,-Math.PI/2],[0,Math.PI],[0,Math.PI/2],[Math.PI/2,0],[-Math.PI/2,0]].entries()){
      cam.rotation.set(...angles,0,'YXZ');
      renderer.render(scene,cam);
      await saveFrame('sky'+i);
    }
    if(subset==='sky')return;
    scene.clear();
    lights(scene,true);
    scene.environment=env;
    const held=new T.Group();
    scene.add(held);
    held.add(hands());
    const lens=new T.PerspectiveCamera(handFov,16/9,.02,3);
    // Retain a guard band below and to the right. Rotating the kit when
    // sprinting must never reveal the lower edge of a texture.
    const height=1080, width=1920, cols=4, rows=3, frames=cols*rows;
    const x0=width/2-height*.1,y0=height*.4;
    const w=height*1.1,h=height*.7;
    const data={height,cols,rows,guns:[null]};
    const canvasFor=(width,height)=>{
      const c=document.createElement('canvas');
      c.width=width;c.height=height;return c;
    };
    if(!subset||subset.includes('kit')||subset.includes('actions')){
      renderer.setSize(w,h);
      lens.setViewOffset(width,height,x0,y0,w,h);
      const project=(object,x,y,z,precision=1)=>{
        const p=new T.Vector3(x,y,z).applyMatrix4(object.matrixWorld).project(lens);
        return [Math.round((p.x+1)*w*.5*precision)/precision,Math.round((1-p.y)*h*.5*precision)/precision];
      };
      for(let i=1;i<=3;i++){
        presentKit(held,{gun:i});
        const gun=heldWeapon(i),moving=gun.slide;
        held.add(gun);
        gun.cycle({slide:0,charge:1,flash:0});
        moving.visible=false;
        renderer.render(scene,lens);
        await saveFrame('gun'+i);
        const tip=project(held,...handFlash[i],1000);
        const rear=project(held,0,handFlash[i][1],0,1000);
        const meter=i===1?[]:Array.from({length:i===2?7:3},(_,n)=>{
          // Cover the top and forward lip of each lamp, projected separately.
          // Perspective changes the outline and size down the length of the kit.
          const y=i===2?.178:.286,z=i===2?.102-n*.024:-.082-n*.05;
          const w=i===2?.037:.024,h=i===2?.0035:.005,d=i===2?.0065:.011;
          return [[-w,h,-d],[w,h,-d],[w,h,d],[w,-h,d],[-w,-h,d],[-w,-h,-d]]
            .map(([x,dy,dz])=>project(held,x,y+dy,z+dz));
        });
        // Write depth with the glove and body, then render the moving
        // parts into transparent pixels. The real 3D occlusion at every
        // stop keeps collars and cables on the correct side of the rails.
        const original=[];
        const mask=new T.MeshBasicMaterial({colorWrite:false});
        held.traverseVisible(obj=>{
          if(!obj.isMesh)return;
          original.push([obj,obj.material]);obj.material=mask;obj.renderOrder=-1;
        });
        moving.visible=true;
        const pieces=[],centers=[];
        let left=w,top=h,right=0,bottom=0;
        for(let k=0;k<frames;k++){
          const slide=k/(frames-1);
          gun.cycle({slide,rotation:slide,charge:1,flash:0});
          renderer.render(scene,lens);
          if(i===1)centers.push([...project(moving,0,.175,.145),...project(moving,.047,.175,.145)]);
          const part=canvasFor(w,h),g=part.getContext('2d');
          g.drawImage(canvas,0,0);
          const {data}=g.getImageData(0,0,w,h);
          for(let n=3;n<data.length;n+=4){
            if(data[n]<8)continue;
            const x=(n>>2)%w,y=Math.floor((n>>2)/w);
            left=Math.min(x,left);right=Math.max(x,right);
            top=Math.min(y,top);bottom=Math.max(y,bottom);
          }
          pieces.push(part);
        }
        for(const [obj,mat] of original){obj.material=mat;obj.renderOrder=0;}
        mask.dispose();
        if(left>=right||top>=bottom)throw Error('Missing animation for '+i);
        left=Math.max(0,left-3);top=Math.max(0,top-3);
        const pw=Math.ceil((right-left+4)/2)*2,ph=Math.ceil((bottom-top+4)/2)*2;
        const strip=canvasFor(cols*pw,rows*ph),g=strip.getContext('2d');
        pieces.forEach((part,n)=>g.drawImage(part,left,top,pw,ph,(n%cols)*pw,Math.floor(n/cols)*ph,pw,ph));
        await save('cycle'+i,strip.toDataURL('image/webp',.925));
        data.guns.push({tip,rear,region:[left,top,pw,ph],meter,centers});
        held.remove(gun);
      }
      await saveLayout(data);
    }
    held.removeFromParent();
    if(subset==='actions')return;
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
