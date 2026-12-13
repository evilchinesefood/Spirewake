// Original relief tiles for Twin Spire, lit once for CPU clients.
// Rebuild against a running local server with Playwright.
const {chromium}=require('playwright'), fs=require('node:fs');
(async()=>{
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium'});
  try {
    const page=await browser.newPage();
    await page.route('**/maker',r=>r.fulfill({contentType:'text/html',body:'<body></body>'}));
    await page.goto((process.env.ORIGIN||'http://127.0.0.1:4178')+'/maker');
    const selection=process.env.TILES?.split(',');
    await page.exposeFunction('saveTile',(name,src)=>{
      if(!selection||selection.includes(name))fs.writeFileSync('public/art/baked/'+name+'.webp',Buffer.from(src.split(',')[1],'base64'));
    });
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

      // Suspended deck. A paired service race and four diagonal outriggers
      // converge on the thruster socket. The center is covered by the 3D hub.
      init(768);
      c.drawImage(grate,0,0,1024,1024);
      rect(0,0,1024,1024,'#04111bcc');
      c.save();c.translate(512,512);
      for(let s=0;s<4;s++){
        c.rotate(Math.PI/2);
        plate(-499,-503,998,97,'#414c5d',14);
        slots(-334,-483,668,54,4);
        for(const x of [-417,417]){
          plate(x-58,-505,116,122,'#687281',11);
          screw(x-26,-472,11);screw(x+26,-428,11);
        }
        plate(-259,-409,518,154,'#141d24',33);
        slots(-148,-365,296,103,8);
        for(const x of [-219,174])warning(x,-372,45,29);
        c.save();c.rotate(Math.PI/4);
        plate(-79,-646,158,390,'#283642',16);
        plate(-54,-627,108,350,'#1f2630',12);
        rect(-38,-574,29,294,'#a16132');
        rect(-34,-570,7,290,'#f7cb8b');
        for(let i=0;i<4;i++){
          plate(-67,-565+i*78,135,20,'#6c7e84',3);
          screw(40,-557+i*78,6);
        }
        c.restore();
      }
      c.restore();
      disc(512,512,322,'#080e12');disc(512,512,301,'#495961');
      disc(512,512,269,'#071e31');
      c.save();c.translate(512,512);
      for(let i=0;i<32;i++){
        c.rotate(Math.PI/16);
        rect(-19,226,38,67,i%4?'#273441':'#ad683e');
        screw(0,278,7);
      }
      c.restore();grain(.82);
      c.save();c.translate(512,512);
      for(let i=0;i<4;i++){
        c.rotate(Math.PI/2);
        bulbs(-207,-408,414,13,'#39b8ff');
        for(const x of [-361,278])bulbs(x,-326,83,12,'#ff8920');
      }
      c.restore();
      await save('dynamo');

      // Buttress covers. Paint sits below the retaining straps and dirt.
      for(let side=0;side<2;side++){
        init(1024,384);
        c.scale(1,1024/384);
        const paint=side?'#166b98':'#832924',accent=side?'#26cbff':'#ff462d';
        const body=grad(0,0,0,380,['#7b8f95','#343e48','#050714','#141e27','#060714']);
        rect(0,0,1024,384,body);
        for(let i=0;i<4;i++){
          const x=7+i*254;
          plate(x,14,246,46,'#62707d',9);
          plate(x,113,247,104,paint,19);
          slots(x+31,132,184,53,5);
          for(const j of [17,225]){screw(x+j,161,5);screw(x+j,33,6);}
        }
        for(const y of [234,269,303]){
          const copper=['#1e1410','#cb6834','#ffa357','#733622','#160d11'];
          rect(0,y,1024,31,grad(0,y,0,31,y===269?copper:['#131d28','#768798','#3d4e5e','#080e1d']));
        }
        for(let i=0;i<6;i++){
          c.save();c.translate(i*168+19,220);
          c.transform(1,0,i%2?-1.16:1.16,1,0,0);
          plate(i%2?-45:0,-4,45,117,'#536978',7);
          c.restore();
        }
        plate(7,342,1010,32,'#3f525f',6);
        for(const x of [6,484,966]){
          plate(x,6,50,370,'#536273',9);
          rect(x+9,118,32,118,'#0d141c');
          screw(x+26,37,10);screw(x+26,340,10);
          for(let j=0;j<4;j++)rect(x+14,123+26*j,22,13,'#e98b34');
        }
        c.scale(1,384/1024);grain(.95);c.scale(1,1024/384);
        for(const x of [59,539]){
          bulbs(x,72,424,34,accent);
          for(let j=0;j<3;j++)rect(x+31+54*j,351,27,6,'#b6e6fa');
        }
        await save('gantry'+side);
      }

      // Cooled cargo shell with corner skids, captive latches and wire trays.
      init(896,576);
      rect(0,0,1024,1024,'#101925');
      for(const x of [55,840])conduit(x,102,true);
      plate(86,32,852,925,'#51606a',92);
      plate(145,92,734,780,'#222b36',68);
      c.drawImage(grate,180,163,676,625);
      rect(180,163,676,625,'#020b1aae');
      plate(242,258,540,469,'#39424a',71);
      plate(262,280,500,426,'#72402b',68);
      slots(361,326,298,115,6);
      for(const x of [86,815]){
        plate(x,8,123,995,'#414c5c',22);
        rect(x+34,85,48,799,'#121624');
        for(let j=0;j<4;j++){
          const y=85+251*j;
          plate(x+12,y,103,99,'#827968',11);screw(x+61,y+42,17);
        }
      }
      text(512,601,'R  /  07',167,'#eee2c3');
      text(512,666,'THERMAL TRANSFER',47,'#dfcfb9');
      for(const x of [237,746])for(const y of [254,689]){
        plate(x-22,y-18,85,83,'#383f48',8);
        screw(x+21,y+19,14);
      }
      for(const y of [59,789]){
        plate(207,y,608,112,'#1f2633',18);
        warning(228,y+22,561,62);
      }
      plate(18,914,988,87,'#303943',13);
      slots(237,927,550,55,3);
      grain(.93);
      rect(0,0,1024,1024,grad(0,0,0,1024,['#ffb06c30','#14060d0f','#03071698']));
      for(const x of [142,870])bulbs(x,438,21,116,'#ff913a');
      await save('cargo');

      // Twin condensers behind worn bars, used along the cold service aisles.
      init(768);
      rect(0,0,1024,1024,'#131b27');
      for(const x of [21,81,142,777,832,898,957])conduit(x,42,x===142||x===898);
      for(const y of [53,440,851])for(const x of [-3,762]){
        plate(x,y,261,88,'#526170',12);
        screw(x+31,y+43,11);screw(x+201,y+43,11);
      }
      plate(204,4,556,1010,'#546172',36);
      plate(218,26,523,979,'#172531',42);
      for(const y of [290,732]){
        fan(485,y,203);
        for(const x of [238,672])for(const v of [-166,151])screw(x+24,y+v,9);
      }
      for(const x of [312,435,559,682])rect(x-6,46,15,919,'#657e8b6b');
      plate(228,477,511,81,'#3f4c56',9);
      warning(264,500,136,29);
      text(551,539,'HX  •  24',65,'#ccd0bd');
      grain();
      for(const y of [46,956])bulbs(315,y,326,14,'#75dbff');
      for(const x of [237,716])for(const y of [200,646])bulbs(x,y,11,147,'#ff8a4e');
      await save('exchanger');
    });
  }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
