// Original relief tiles for Twin Spire, lit once for CPU clients.
// Rebuild against a running local server with Playwright.
const {chromium}=require('playwright'), fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
  try {
    const page=await browser.newPage();
    await page.route('**/maker',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}));
    await page.goto((process.env.ORIGIN||'http://127.0.0.1:4178')+'/maker');
    await page.exposeFunction('saveTile',(name,src)=>fs.writeFileSync('public/art/baked/'+name+'.webp',Buffer.from(src.split(',')[1],'base64')));
    await page.evaluate(async()=>{
      const face=new FontFace('Stencil','url(/fonts/BarlowCondensed-Black.woff2)');
      document.fonts.add(await face.load());
      const [blue,rust,grate,steel]=await Promise.all(['blue_metal_plate','rusty_metal_03','metal_grate_rusty','metal_plate_02'].map(async id=>{
        const im=new Image();im.src='/art/surfaces/'+id+'_diff_'+(id==='metal_plate_02'?'2':'1')+'k.jpg';
        await im.decode();return im;
      }));
      let seed=1939;
      const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      const tile=document.createElement('canvas');
      const c=tile.getContext('2d',{willReadFrequently:true});
      function init(w=1024,h=w){
        tile.width=w;tile.height=h;c.scale(w/1024,h/1024);
        rect(0,0,1024,1024,'#111318');
      }
      function rect(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
      function disc(x,y,r,color){c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
      function grad(x,y,w,h,colors){
        const g=c.createLinearGradient(x,y,x+w,y+h);colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g;
      }
      function text(x,y,t,size,col){
        c.font=size+'px Stencil';c.textAlign='center';c.fillStyle=col;c.fillText(t,x,y);
      }
      function plate(x,y,w,h,paint='#465161',cut=16){
        function fill(dx,dy,col){
          c.fillStyle=col;c.beginPath();
          for(const [u,v] of [[cut,0],[w,0],[w,h-cut],[w-cut,h],[0,h],[0,cut]])c.lineTo(x+u+dx,y+v+dy);
          c.closePath();c.fill();
        }
        fill(4,8,'#06080b');fill(-2,-3,'#9fa6a2');fill(0,0,paint);
        c.save();c.clip();
        rect(x,y,w,h,grad(x,y,w*.5,h,['#c3deff39','#ffffff00','#00031279']));
        c.restore();
      }
      function screw(x,y,r=7){
        disc(x,y+2,r+3,'#8b9091');disc(x,y,r+3,'#111316');disc(x,y,r,'#777c80');rect(x-r*.7,y-1,r*1.4,3,'#0e0c0c');
      }
      function warning(x,y,w,h){
        c.save();c.beginPath();c.rect(x,y,w,h);c.clip();
        rect(x,y,w,h,'#191818');
        for(let dx=-h;dx<w+h;dx+=h*1.48){
          c.fillStyle='#eaa04a';c.beginPath();c.moveTo(x+dx,y);
          c.lineTo(x+dx+h*.74,y);c.lineTo(x+dx,y+h);c.lineTo(x+dx-h*.74,y+h);c.fill();
        }
        c.restore();
      }
      function bulbs(x,y,w,h,color){
        c.save();c.shadowBlur=3*h;c.shadowColor=color;
        rect(x,y,w,h,color);rect(x,y,w,h,color);rect(x,y+h*.22,w,h*.44,'#fff7d9');c.restore();
      }
      function slots(x,y,w,h,n){
        rect(x-3,y-3,w+6,h+7,'#878482');rect(x-2,y-2,w+4,h+4,'#040609');
        for(let j=0;j<n;j++)rect(x+4,y+j*h/n+3,w-8,h/n*.64,grad(x,y+j*h/n,0,h/n,['#9da3a1','#3a4149','#07090e']));
      }
      function conduit(x,w,bronze){
        rect(x-8,0,w+23,1024,'#06090d');
        rect(x,0,w,1024,grad(x,0,w,0,bronze?['#341c17','#9e4c1f','#ffb559','#ac6034','#42302a','#191415','#703a1e']:
          ['#1e2931','#7f96a1','#ccdde4','#49525d','#262930','#121822','#5b6366']));
        for(const y of [62,337,680,904]){
          rect(x-6,y,w+12,32,'#0c0e12');
          rect(x-6,y,w+12,23,grad(x-6,y,w+12,0,['#2a2d35','#bfb6a9','#4d5058','#13161a']));
          rect(x-6,y,w+12,3,'#d0c2ac');
          screw(x+w/2,y+12,5);
        }
      }
      function fan(x,y,r){
        for(const [s,col] of [[1.07,'#080b10'],[1.03,'#bdc3c4'],[1,'#272a2e'],[.94,'#12141a'],[.9,'#090909']])disc(x,y,r*s,col);
        c.save();c.translate(x,y);
        for(let i=0;i<18;i++){
          c.rotate(Math.PI/9);
          c.fillStyle=grad(0,0,0,r,['#1e242a','#657386','#11151b']);c.beginPath();
          c.moveTo(0,0);c.lineTo(r*.32,r*.72);c.lineTo(r*.138,r*.87);c.fill();
          screw(0,r*.97,4);
        }
        c.strokeStyle='#10141a';c.lineWidth=6;
        for(let i=1;i<7;i++){c.beginPath();c.arc(0,0,r*i/7,0,7);c.stroke()}
        disc(0,0,r*.26,'#12131b');disc(0,0,r*.21,'#595656');disc(0,0,r*.14,'#20252c');
        c.restore();
      }
      function grain(amount=.8) {
        c.save();
        c.globalCompositeOperation='soft-light';c.globalAlpha=amount;
        c.drawImage(steel,0,0,1024,1024);
        c.globalAlpha=.35;c.drawImage(blue,0,0,1024,1024);
        c.globalAlpha=.24;c.drawImage(rust,0,0,1024,1024);
        c.restore();
        for(let j=0;j<3300;j++){
          const x=rand()*1024,y=rand()*1024;
          c.fillStyle=j%2?'#04070c45':'#c0b4a431';
          c.fillRect(x,y,1+rand()*5,rand()*2+.8);
        }
      }
      async function save(n){await saveTile(n,tile.toDataURL('image/webp',.94))}
      init(2048);
      // Access hatches, tread, drainage slots and embedded luminaires.
      for(let i=0;i<4;i++)for(let j=0;j<4;j++){
        const x=i*256,y=j*256;
        plate(x+4,y+5,247,245,['#65727a','#66717c','#7a7e7d','#535f6c'][(j+3*i)%4]);
        for(const u of [30,224])for(const v of [22,230])screw(x+u,y+v,5);
        for(const u of [x+12,x+236])rect(u,y+67,6,122,'#242730');
        if((i+j*2)%5===1){
          plate(x+43,y+34,169,176,'#20262f');
          slots(x+54,y+52,145,139,11);
        }else{
          for(const u of [x+46,x+152]){
            rect(u,y+12,56,11,'#232831');rect(u+5,y+16,44,4,'#86898a');
          }
          for(let k=0;k<5;k++)rect(x+48+k*18,y+215,11,8,'#494846');
        }
      }
      for(const x of [0,934]){
        c.drawImage(grate,x,0,90,1024);rect(x,0,90,1024,'#181d27bf');
        for(const i of [x,x+82])rect(i,0,8,1024,'#101821');
        for(let i=0;i<8;i++)rect(x+4,128*i,80,13,'#161f29');
        rect(x?910:99,0,12,1024,'#d99540');
        for(let i=0;i<8;i++)rect(x?886:119,128*i,7,67,'#d8ced0');
      }
      warning(340,1000,344,24);
      grain(.72);
      await save('hatch');
      for(let k=0;k<4;k++){
        init();
        const color=['#ff5734','#23bafc','#ff952c','#ffa148'][k];
        const shade=['#b53321','#175884','#985020','#273649'][k];
        rect(0,0,1024,1024,'#161b20');
        for(const x of [18,99,798,886,957])conduit(x,51,x===99||x===886);
        for(const x of [0,850])for(const y of [170,549,842]){
          plate(x,y,172,62,'#474c51',8);screw(x+30,y+27);screw(x+143,y+27);
        }
        plate(164,3,606,1013,'#252d36',31);
        for(const x of [174,716]){
          plate(x,26,39,925,'#697582',9);
          rect(x+7,74,25,764,'#11151e');
        }
        plate(226,12,472,161,shade,28);
        slots(322,53,277,84,5);
        plate(223,183,477,561,'#525c64',60);
        plate(241,207,441,482,k===3?'#262d31':shade,55);
        if(k===3||k===2){
          fan(461,441,185);
          if(k===2)warning(275,651,366,35);
        }else{
          text(460,363,k?'COBALT':'CINDER',84,'#efe4c5');text(457,625,k?'02':'01',334,'#f0dbc3');
          for(let i=0;i<5;i++)rect(311+65*i,250,48,17,'#d2d3cb');
        }
        for(const x of [253,668])for(const y of [44,141,283,594,721,857,933])screw(x,y,9);
        plate(225,766,479,219,'#59616c');
        slots(280,817,360,105,7);
        warning(295,962,336,23);
        grain();
        rect(0,0,1024,1024,grad(0,0,0,1024,['#01050b96','#02061200','#00000020','#030613ae']));
        for(const x of [180,724])for(const y of [72,475])bulbs(x,y,22,264,color);
        bulbs(318,746,289,14,color);
        if(k===2){
          for(const y of [353,438,523]){
            c.beginPath();c.moveTo(385,y+46);c.lineTo(461,y);c.lineTo(537,y+46);
            c.strokeStyle='#ffb53d';c.lineWidth=19;c.shadowColor=color;c.shadowBlur=32;c.stroke();
          }
        }
        await save(['cinder','cobalt','lift','turbine'][k]);
      }
      init(1024,256);
      for(let i=0;i<4;i++){
        const x=i*256;
        plate(x+4,27,246,935,'#4c5662',24);
        slots(x+34,228,188,542,6);
        for(const j of [24,224])rect(x+j,80,10,802,'#101219');
        rect(x+32,815,194,88,'#be772c');
      }
      grain();
      for(const x of [45,816])bulbs(x,101,142,64,'#ff994c');
      await save('rail');
      init(512);
      c.clearRect(0,0,1024,1024);
      for(const [r,col] of [[496,'#090c12'],[476,'#657487'],[456,'#202834'],[420,'#11141d'],[399,'#8a8e8e'],[382,'#151a23'],[310,'#242733']])disc(512,512,r,col);
      c.translate(512,512);
      for(let i=0;i<36;i++){
        c.rotate(Math.PI/18);rect(-18,323,35,43,i%3?'#787f84':'#efe1bc');screw(0,442,10);
        if(i%3===0)rect(-24,258,48,17,'#798189');
      }
      await save('dais');
    });
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
