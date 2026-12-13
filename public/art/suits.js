// Original hard-surface suits. The same sections build the PBR meshes and
// the smaller indexed meshes for the software renderer.
import {BufferGeometry,Float32BufferAttribute,Vector3,Quaternion,Euler} from 'three';

export const frames=[
  {name:'Bastion',width:1.12,hip:.862,neck:.517,thigh:.417,calf:.411},
  {name:'Wraith',width:.9,hip:.925,neck:.495,thigh:.447,calf:.443},
  {name:'Jackal',width:1,hip:.877,neck:.486,thigh:.425,calf:.421},
];
// Both four-player teams field all three classes. The fourth seat varies.
export {styleFor} from '../../shared/rules.js';

// Size is measured in projected pixels per metre. Zoom and teleport can
// skip several thresholds in one frame. A lower threshold on the way
// out avoids flicker when a pilot moves along a boundary. Clamp first
// because the software renderer can lower its detail ceiling mid-match.
export function detailBand(size,level,thresholds,retention=.8){
  level=Math.max(0,Math.min(level??0,thresholds.length));
  while(level<thresholds.length&&size>=thresholds[level])level++;
  while(level>0&&size<thresholds[level-1]*retention)level--;
  return level;
}

const up=new Vector3(0,1,0);
const memo=new Map(), rings=new Map();
// Cache the superellipse samples. Every cross-section on a piece shares one profile.
function ring(n,power){
  const key=n+':'+power;
  if(!rings.has(key)){
    const values=[];
    const factor=n===4?Math.pow(2,power*.5):1;
    const signed=x=>Math.sign(x)*Math.abs(x)**power*factor*.5;
    for(let k=0;k<n;k++){
      const a=(k+.5)*Math.PI*2/n;
      values.push(signed(Math.cos(a)),signed(Math.sin(a)));
    }
    rings.set(key,values);
  }
  return rings.get(key);
}
const black=0x0c1019, rubber=0x222832, steel=0x606f7c, rim=0xb1bfc7, bone=0xdbcba9;
const graphite=0x303842,gunmetal=0x48545f,brass=0xc49551;
export function suitMeshes(style,team,lod) {
  const key=style*4+lod;
  if(memo.has(key))return memo.get(key)[team];
  const big=style===0,ghost=style===1,feral=style===2;
  const frame=frames[style],w=frame.width;
  // The team variants share their indexed topology and normals, only paint differs.
  const paint=0xd33324, trim=0x661a1e, light=0xff6443;
  const cobalt=new Map([[paint,0x2175ba],[trim,0x143967],[light,0x46edff]]);
  const accent=[0xd48e32,bone,0xc55c35][style], inlay=[0x936026,0x6b737d,0x86301e][style];
  const lens=[0xffb42e,0x50ffb9,0xff4126][style];
  const mid=lod>=1,fine=lod>=2,full=lod>=3;
  const parts=new Map();
  let joint='belt',moving=false;
  const point=new Vector3(),rotation=new Quaternion(),euler=new Euler();
  // Each section is [height, width, depth, offset Z, offset X].
  function form(x,y,z,rows,tint,power=.55,angle=null,lit=false,sides=0){
    // Keep the widest contour and end silhouette, without tessellating
    // successive bevels that project to the same pixel at long range.
    if(!mid && rows.length>2){
      const broad=rows.reduce((a,b)=>a[1]*a[2]>b[1]*b[2]?a:b);
      const cap=v=>[v[0],Math.max(v[1],broad[1]*.86),Math.max(v[2],broad[2]*.86),v[3],v[4]];
      // Antennae, mantle tips and horns keep their original taper.
      rows=[rows[0][1]<.05?rows[0]:cap(rows[0]),rows.at(-1)[1]<.05?rows.at(-1):cap(rows.at(-1))];
    }
    const id=joint+(lit?'+':'')+(moving?'*':'');
    if(!parts.has(id))parts.set(id,{joint,lit,moving,xyz:[],index:[],rgb:[[],[]]});
    const {xyz,index,rgb}=parts.get(id);
    const n=sides||(!fine&&joint!=='head'?4:[4,6,8,16][lod]),offset=xyz.length/3,profile=ring(n,power);
    if(angle&&angle.isQuaternion)rotation.copy(angle);
    else rotation.setFromEuler(euler.set(...(angle||[0,0,0])));
    const blue=cobalt.get(tint)??tint;
    // Vary the exposure around the curved shell. The shallow front lip
    // catches the key light, while the rolled seam recedes into the liner.
    const shell=!lit&&(tint===paint||tint===trim||tint===bone||tint===accent||tint===steel);
    const relief=shell&&rows.length>2;
    for(let j=0;j<rows.length;j++){
      const [h,width,depth,dz=0,dx=0]=rows[j];
      const value=lit?1:j===0?.52:j===rows.length-1?1.12:rows.length>3&&j===rows.length-2?1.04:.91;
      for(let k=0;k<n;k++){
        const arc=profile[k*2],across=profile[k*2+1];
        const exposed=relief&&j>0&&j<rows.length-1 ? Math.max(0,Math.abs(arc*across)*5-.6):0;
        const edge=exposed*(tint===trim?18:25);
        const shade=value*(1+exposed*.14);
        point.set(dx+width*arc,h,dz+depth*across);
        if(angle)point.applyQuaternion(rotation);
        xyz.push(point.x+x,point.y+y,point.z+z);
        rgb[0].push(Math.min(255,(tint>>16)*shade+edge),Math.min(255,((tint>>8)&255)*shade+edge),Math.min(255,(tint&255)*shade+edge));
        rgb[1].push(Math.min(255,(blue>>16)*shade+edge),Math.min(255,((blue>>8)&255)*shade+edge),Math.min(255,(blue&255)*shade+edge));
        if(j){
          const a=offset+n*(j-1)+k,b=offset+n*(j-1)+(k+1)%n;
          index.push(a,a+n,b,b,a+n,b+n);
        }
      }
    }
    const end=offset+(rows.length-1)*n;
    for(let k=1;k<n-1;k++)index.push(offset,offset+k,offset+k+1,end,end+k+1,end+k);
  }
  function block(x,y,z,a,b,c,color,angle=null,lit=false,round=.28){
    const h=b*.5,t=Math.min(a,b,c)*.155;
    const bevel=full&&!lit&&t>.005;
    const rows=bevel?[[-h,a-t,c-t],[-h+t,a,c],[h-t,a,c],[h,a-t,c-t]]:[[-h,a,c],[h,a,c]];
    form(x,y,z,rows,color,round,angle,lit,bevel||fine&&round>.45?8:4);
  }
  function link(a,b,size,col,lit=false,depth=size,round=.78){
    const dir=new Vector3().fromArray(b).sub(new Vector3().fromArray(a)),l=dir.length();
    const q=new Quaternion().setFromUnitVectors(up,dir.normalize());
    form((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,[[-l*.5,size,depth],[l*.5,size,depth]],col,round,q,lit,full?8:fine?6:4);
  }
  function disk(x,y,z,d,h,c,axis='y',lit=false){
    form(x,y,z,[[-h/2,d,d],[h/2,d,d]],c,1,axis==='x'?[0,0,Math.PI/2]:axis==='z'?[Math.PI/2,0,0]:null,lit,full?(d>.08?14:8):fine&&d>.05?8:d>.07&&mid?6:4);
  }
  function hose(path,d,c){
    for(let i=1;i<path.length;i++)link(path[i-1],path[i],d,c);
  }
  function vents(x,y,z,n,gap,len,col,roll=0){
    for(let i=0;i<n;i++)block(x,y+i*gap,z,len,gap*.46,.014,col,[0,0,roll]);
  }
  const sides=[-1,1];
  // Pelvic harness, tassets and ratchet buckle.
  form(0,0,0,[[-.102,.34*w,.26],[-.033,.45*w,.34],[.074,.414*w,.309]],rubber);
  if(mid){
    block(0,.034,-.169,.159,.105,.06,steel);
    // Suspended hip guards sit in front of the leg instead of intersecting
    // the femur on the high knee of a double jump.
    for(const s of sides){
      form(s*.202*w,-.039,0,[[-.106,.074,.189,-.035,.046*s],
        [-.039,.124,.274,-.025,.032*s],[.084,.098,.262]],big?paint:trim,.43);
    }
  }
  if(fine){
    block(0,.035,-.209,.119,.066,.024,black);
    block(0,.035,-.223,.068,.017,.01,light,null,true);
    form(0,-.033,.141,[[-.079,.182,.069],[.004,.349*w,.098],[.074,.308*w,.095]],gunmetal,.42);
    block(0,.016,.197,.194,.058,.02,black);
    for(let n=-1;n<=1;n++)block(n*.044,.018,.212,.032,.018,.012,n?accent:light,null,!n);
    for(const s of sides){
      block(.215*w*s,.026,-.139,.094,.063,.039,graphite,[.05,0,-s*.17]);
      link([s*.173*w,-.001,-.164],[s*.266*w,-.023,-.163],.016,accent);
      if(full)for(const y of [-.047,-.075])block(s*.25*w,y,-.157,.048,.013,.014,black);
      for(let n=0;n<2;n++)disk(.061*s,.018+n*.035,-.226,.009,.011,brass,'z');
      for(let j=0;j<2;j++)block(s*(.13+j*.064)*w,.04,-.142,.053,.13,.09,j?steel:inlay);
    }
  }
  joint='chest';
  form(0,0,0,[[-.08,.36*w,.284],[.148,.401*w,.316],[.314,.538*w,.37],[.459,.31,.29]],rubber);
  // Overlapping oblique side plates and ribbed central flexor.
  if(fine)for(const s of sides){
    for(let n=0;n<3;n++){
      const z=-.169-n*.006;
      const x=s*w*(.098+n*.013);
      link([s*.022,.024+n*.043,z-.015],[x,.048+n*.044,z],.029,gunmetal,false,.039,.34);
      disk(s*.036,.029+n*.043,z-.03,.012,.008,n===1?accent:rim,'z');
    }
    link([s*.144*w,.022,-.142],[s*.222*w,.213,-.102],.047,black);
    link([s*.169*w,.075,-.138],[s*.221*w,.194,-.116],.023,steel);
  }
  if(fine)for(let i=0;i<3;i++) {
    const t=i*.048;
    form(0,t+.012,0,[[0,(.35+t)*w,.322],[.044,(.396+t)*w,.344],[.049,(.38+t)*w,.32]],i===2?trim:steel);
    block(0,t+.04,-.166,.154,.039,.036,black);
  }
  const bulk=big?.27:ghost?.193:.217;
  form(0,.17,0,[[0,.414*w,.318],[.08,.537*w,bulk*1.8],[.201,.606*w,bulk*1.78],[.267,.428*w,.337],[.282,.32,.30]],trim,.44);
  if(fine)disk(0,.446,0,.355,.06,gunmetal);
  if(fine){
    disk(0,.472,0,.327,.027,rubber);
    disk(0,.487,0,.294,.012,steel);
    const depth=big?.343:.261;
    // The load-bearing spine is visible between the two independent jets.
    block(0,.24,depth-.052,.128,.39,.216,black);
    for(let j=0;j<(big?6:4);j++){
      const y=.092+.057*j;
      block(0,y,depth+.052,big?.107:.077,.043,.04,j%2?gunmetal:steel,[-.28,0,0]);
      if(full)disk(0,y,depth+.077,.015,.011,j===3?light:black,'z',j===3);
    }
    for(const s of sides){
      link([s*.067,.131,depth],[s*.067,.42,depth+.009],.019,accent);
      for(let n=0;n<3;n++)block(.122*w*s,.043+n*.033,.174,.114,.023,.045,trim,[0,0,s*.29]);
    }
  }
  for(const s of sides){
    const x=s*.14*w;
    form(x,.17,-bulk*.79,[[0,.128*w,.098,0,-s*.036],[.042,.221*w,.133],[.122,.267*w,.143],[.197,.245*w,.127,.025],[.248,.134,.085,.074]],paint,.47,[0,0,-s*.09]);
    if(mid){
      link([s*.03,.27,-bulk-.031],[s*.219*w,.335,-bulk-.016],.023,light,true);
      block(s*.22*w,.385,-.119,.09,.135,.102,accent,[.45,0,-s*.32]);
    }
    if(fine){
      for(let i=0;i<3;i++)block(x,.214+i*.016,-bulk-.017,.086,.007,.022,rubber,[0,0,s*.24]);
      for(let i=0;i<3;i++)disk(x+s*(i-1)*.029,.37,-bulk+.014,.014,.022,rim,'z');
      hose([[s*.085,.437,-.124],[s*.185*w,.426,-.18],[s*.245*w,.294,-.137],[s*.202*w,.181,-.095]],.033,black);
      for(let i=0;i<3;i++)block(s*.213*w,.095+i*.045,0,.039,.029,.208,trim,[.08,0,s*.235]);
    }
    // Shoulder hardpoints are independent of the upper arms.
    const sx=.339*w*s;
    const stack=big?3:ghost?1:2;
    for(let j=0;j<(fine?stack:1);j++){
      const f=(big?1.25:ghost?.86:1.04)*(1-j*.092);
      const y=.29-j*.064;
      form(sx,y-.012,0,[[0,.226*f,.325*f],[.052,.309*f,.381*f],[.152,.263*f,.34*f],[.2,.153*f,.221*f]],j?j===1?gunmetal:trim:paint,big?.34:.61,[0,0,-s*.22]);
    }
    // Shoulder silhouettes read even at the smallest projected sizes.
    const outer=big?.156:ghost?.094:.123;
    const faceZ=big?-.224:ghost?-.151:-.187;
    if(big){
      form(sx,.427,.008,[[0,.294,.41],[.044,.283,.409],[.095,.165,.299,0,-s*.029]],accent,.34,[0,0,-s*.22]);
      if(fine)for(let j=0;j<3;j++){
        const a=sx+(j-1)*.058*s;
        link([a,.453,-.204],[a-.025*s,.521,.162],.025,black,false,.06,.24);
        block(a,.46,-.193,.025,.081,.038,black,[.26,0,-.32*s]);
      }
    }else if(feral){
      for(let n=0;n<(fine?(s>0?3:2):1);n++){
        form(.405*s,.4,.089*n-.089,[[0,.116,.079],[.08,.084,.092,.03,.027*s],[.202-(n%2)*.055,.013,.013,.107,.117*s]],n%2?steel:accent,.54);
      }
    }
    if(mid){
      const badge=sx+outer*s;
      if(fine)disk(badge,.373,.014,.155,.054,black,'x');
      disk(badge+.029*s,.373,.014,.117,.022,accent,'x');
      form(sx,.318,faceZ,[[-.033,.146,.032],[.015,.219,.048],[.107,.157,.053,.015]],trim,.36,[0,0,-s*.22]);
      link([sx-s*.067,.38,faceZ-.029],[sx+s*.067,.351,faceZ-.029],.017,light,true);
      if(fine){
        // Inset, painted unit markings on each arm. One bar for the heavy,
        // two narrow slashes for the scout, three teeth for the outrider.
        for(let n=0;n<=style;n++){
          const x=sx+(n-style*.5)*.033*s;
          block(x,.406-(n-style*.5)*.009,faceZ-.019,big?.093:.018,.027,.019,accent,[0,0,-s*(ghost?.6:.22)]);
        }
        for(const sign of sides)disk(sx+s*.077*sign,.349-.018*sign,faceZ-.03,.017,.014,rim,'z');
        disk(badge+.041*s,.373,.014,.088,.015,trim,'x');
        disk(badge+.051*s,.373,.014,.044,.018,light,'x',true);
        link([sx-s*.086,.321,faceZ-.018],[sx+s*.065,.289,faceZ-.013],.018,steel);
        if(full)for(let n=0;n<6;n++){
          const t=n*Math.PI/3;
          disk(badge+.043*s,.373+Math.cos(t)*.055,.014+Math.sin(t)*.055,.01,.012,steel,'x');
        }
      }
    }
    // Helmet-height silhouettes survive even at the coarsest detail.
    if(big){
      // Shoulder restraint climbs from the back over the collar, with a cut-in lamp.
      form(.257*s,.405,.068,[[0,.118,.31],[.106,.103,.284,-.039],[.186,.063,.15,-.014,-.026*s]],
        trim,.4,null,false,fine?8:4);
      if(fine){
        block(.254*s,.533,-.1,.068,.033,.03,light,[.32,0,0],true);
        block(.434*s,.301,-.195,.167,.042,.048,trim,[0,0,-.27*s]);
        if(fine)for(let k=-1;k<=1;k++)block((.434+k*.039)*s,.3-k*.01,-.222,.022,.027,.011,steel,[0,0,-.27*s]);
      }
    }else if(ghost){
      // Angled bone-white pauldrons, narrowing to hard points behind the hood.
      form(.318*s,.348,.025,[[0,.132,.327],[.107,.148,.318,.017,.014*s],[.19,.044,.124,.098,.055*s]],
        bone,.55,null,false,fine?8:4);
      if(fine){
        link([.303*s,.393,-.154],[.361*s,.481,-.076],.026,trim);
        link([.317*s,.402,-.156],[.371*s,.476,-.083],.01,light,true);
      }
    }else if(fine){
      // Broad root for the spikes above and a swept shoulder lip.
      link([.341*s,.345,-.182],[.496*s,.374,-.105],.034,accent);
      link([.364*s,.319,-.175],[.466*s,.342,-.126],.017,light,true);
    }
    // Paired vector jets with vanes, heat rings and a luminous throat.
    const jetX=s*(ghost?.116:.152),jetZ=big?.301:.23;
    form(jetX,.102,jetZ,[[0,.145,.157],[.052,.208,.219],[.311,.185,.196],[big?.464:.364,.12,.143]],steel,.79);
    if(mid){
      block(jetX,.32,jetZ+.072,.176,.238,.114,paint);
      if(fine)block(jetX,.32,jetZ+.13,.114,.194,.024,black);
      block(jetX,.315,jetZ+.15,.054,.156,.012,light,null,true);
      if(fine)block(jetX,.424,jetZ+.117,.142,.034,.033,accent);
      if(fine)for(const side of sides)block(jetX+.067*side,.317,jetZ+.141,.021,.174,.027,trim);
      disk(jetX,.105,jetZ,.152,.043,light,'y',true);
      if(fine){
        for(let i=0;i<5;i++)disk(jetX,.13+i*.018,jetZ,.218,.009,i%2?rim:rubber);
        for(let i=0;i<4;i++)block(jetX,.25+i*.044,jetZ+.165,.126,.012,.019,steel);
        hose([[jetX,.469,jetZ],[s*.282,.42,.181],[s*.264,.154,.147],[s*.19,.063,.072]],.035,black);
        if(big){
          form(jetX,.391,jetZ+.078,[[0,.216,.171],[.067,.192,.197],[.129,.126,.077,-.041]],trim,.35);
          for(let n=0;n<3;n++)block(jetX,.424+.022*n,jetZ+.171-.009*n,.116,.012,.028,n?graphite:brass);
          link([jetX+s*.097,.35,jetZ+.108],[jetX+s*.157,.201,jetZ+.031],.038,steel);
        }else if(feral){
          // Angled tail vanes leave the nozzles clear in flight.
          link([jetX+s*.09,.346,jetZ+.114],[jetX+s*.161,.153,jetZ+.18],.052,accent);
          link([jetX+s*.098,.316,jetZ+.136],[jetX+s*.145,.177,jetZ+.186],.018,rim);
        }
      }
    }
  }
  if(big){
    block(0,.315,-.264,.104,.208,.111,rubber,[-.25,0,0]);
    if(fine)for(let i=0;i<4;i++)block(0,.238+i*.041,-.33+i*.009,.074,.018,.013,i===3?light:accent,null,i===3);
    if(fine)for(const s of sides)block(.238*s,.487,.125,.104,.195,.256,steel,[.22,0,-.26*s]);
  }else if(ghost){
    // Raised cowl and two overlapping folds in front.
    form(0,.396,0,[[0,.465,.365],[.077,.508,.432],[.14,.444,.382]],0x342f3a,.73);
    if(mid)for(const s of sides)link([s*.186,.501,-.127],[-s*.052,.342,-.243],.065,0x5e4a49,false,.088);
    joint='mantle';
    // The forked mantle hangs clear of the pack instead of passing through it.
    for(const s of sides){
      const length=s<0?.79:.62;
      form(.063*s,0,0,[[-length,.028,.03,.245,.137*s],[-.48,.143,.047,.214,.054*s],
        [-.26,.127,.063,.174,.007*s],[.022,.123,.116,.076]],s<0?trim:paint,.48);
      if(mid)link([.086*s,-.262,.21],[.164*s,-length+.11,.254],.024,bone);
      if(fine)link([.061*s,-.247,.206],[.099*s,-.417,.25],.012,light,true);
    }
  }else{
    if(fine)for(const s of sides)for(let j=0;j<3;j++)
      link([0,.223+.048*j,-.289],[s*.109,.306+.048*j,-.252],.023,j===2?rim:accent);
    for(const s of sides)form(.191*s,.35,.205,[[0,.083,.15],[.25,.092,.153,.087,.053*s],[.415,.014,.057,.245,.156*s]],trim,.39);
  }
  joint='head';
  form(0,0,0,[[-.053,.174,.196],[.048,.221,.23],[.144,.206,.243]],rubber);
  if(fine){
    const z=ghost?.212:big?.189:.139;
    form(0,.106,z,[[0,.158,.057],[.092,.202,.063],[.134,.166,.046,-.023]],gunmetal,.41);
    block(0,.173,z+.031,.154,.059,.024,black);
    for(const s of sides){
      block(s*.044,.173,z+.045,.046,.018,.008,light,null,true);
      link([s*.024,.217,z+.015],[s*.042,.308,z-.068],.018,ghost?bone:accent);
    }
  }
  const visor=0x080d15;
  if(big){
    // Furnace mask with a deep rectangular brow and armored breathing hoses.
    form(0,0,-.028,[[.025,.242,.269],[.084,.337,.349],[.211,.399,.414],[.263,.377,.393],[.305,.304,.344],[.33,.216,.216]],steel,.4);
    block(0,.178,-.19,.361,.121,.123,visor);
    block(0,.18,-.256,.302,.042,.02,lens,null,true);
    if(mid){
      block(0,.182,-.269,.188,.013,.009,0xffefac,null,true);
      for(const s of sides){
        link([.149*s,.169,-.251],[.207*s,.187,-.157],.029,lens,true);
        link([.109*s,.115,-.235],[.167*s,.146,-.236],.029,steel);
      }
    }
    form(0,.215,-.035,[[0,.41,.472],[.04,.422,.441],[.103,.342,.371],[.13,.251,.265]],accent,.39);
    block(0,.082,-.206,.198,.137,.117,black,[.163,0,0]);
    if(mid){
      // A stepped armored crest breaks the smooth dome.
      form(0,.276,-.034,[[0,.158,.361],[.057,.116,.306],[.086,.089,.217]],trim,.32);
      if(fine){
        block(0,.362,-.02,.052,.012,.194,steel);
        block(0,.253,-.259,.164,.03,.037,rubber,[.26,0,0]);
        block(0,.251,-.278,.069,.014,.012,light,null,true);
        for(const s of sides){
          link([s*.044,.352,-.122],[s*.129,.253,-.25],.033,gunmetal);
          link([s*.039,.351,-.129],[s*.11,.273,-.247],.008,rim);
          for(let j=0;j<3;j++)block(.136*s,.097-j*.017,-.227,.052,.01,.023,rubber,[.1,0,.29*s]);
          disk(s*.11,.07,-.24,.051,.031,steel,'z');
          disk(s*.11,.07,-.26,.033,.014,black,'z');
          disk(s*.11,.07,-.269,.015,.009,brass,'z');
        }
      }
      for(const s of sides){
        block(.155*s,.096,-.15,.088,.138,.118,paint,[.18,0,-s*.4]);
        disk(s*.206,.152,0,.162,.056,trim,'x');
        if(fine)disk(s*.24,.152,0,.109,.035,rim,'x');
        if(fine)disk(s*.26,.152,0,.071,.021,black,'x');
        if(fine){
          hose([[s*.081,.076,-.233],[s*.123,.035,-.202],[s*.171,.021,-.097],[s*.176,.098,.015]],.04,steel);
          for(let j=0;j<3;j++)block((.107+.019*j)*s,.18,-.268,.006,.04,.011,trim);
          for(let j=0;j<4;j++)disk(.082*s,.078+j*.014,-.252,.039,.006,black);
          link([.089*s,.309,-.184],[.14*s,.311,-.124],.016,steel);
        }
      }
      if(fine)for(let j=0;j<6;j++)block((j-2.5)*.027,.084,-.265,.013,.087,.02,rim,[.163,0,0]);
    }
  }else if(ghost){
    // Overhanging hood, ivory cheekbones, split night optics and filter.
    form(0,0,.029,[[.006,.407,.405],[.097,.353,.376],[.222,.337,.389,-.034],[.315,.28,.382,-.081],[.369,.116,.213,-.025]],0x484256,.68);
    form(0,.016,-.089,[[0,.134,.205],[.074,.222,.266],[.206,.284,.291],[.267,.249,.224]],bone,.55);
    form(0,.09,-.163,[[0,.132,.155],[.071,.283,.203],[.15,.292,.162]],visor);
    for(const s of sides){
      link([s*.016,.148,-.264],[s*.123,.187,-.236],.029,lens,true,.043);
      if(mid){
        link([.027*s,.151,-.287],[.089*s,.175,-.27],.009,0xd0fff3,true);
        link([.071*s,.351,-.125],[.161*s,.239,-.194],.032,trim);
        link([.161*s,.239,-.194],[.178*s,.058,-.106],.045,bone);
      }
      link([s*.055,.042,-.22],[s*.135,.143,-.205],.049,bone);
      if(mid){
        link([.132*s,.205,-.21],[.192*s,.306,-.077],.035,paint);
        disk(.147*s,.114,-.078,.105,.038,black,'x');
        if(fine){
          for(let i=0;i<3;i++)disk(.19*s,.127+i*.02,-.046,.012,.023,lens,'x',true);
          link([.015*s,.215,-.255],[.118*s,.233,-.243],.011,rim);
        }
      }
    }
    if(mid){
      block(0,.073,-.232,.09,.10,.052,black,[-.18,0,0]);
      if(fine)for(let j=-1;j<=1;j++)block(j*.023,.072,-.266,.008,.068,.013,steel);
      form(0,.219,-.219,[[0,.048,.049],[.048,.13,.084,.011],[.125,.048,.09,.106]],bone,.38);
      block(0,.267,-.256,.048,.025,.019,light,null,true);
      link([.142,.167,.06],[.213,.431,.17],.014,steel);
      if(fine)for(const s of sides){
        // Folded hood binding, split cheekbone and jaw seal.
        link([s*.028,.35,-.159],[s*.128,.287,-.208],.024,bone);
        link([s*.128,.287,-.208],[s*.168,.092,-.175],.029,gunmetal);
        link([s*.147,.146,-.196],[s*.052,.046,-.245],.023,trim);
        link([s*.13,.164,-.216],[s*.079,.115,-.256],.015,rim);
        link([s*.125,.202,-.245],[s*.036,.189,-.279],.021,black);
        disk(s*.134,.121,-.202,.025,.013,brass,'z');
      }
    }
  }else{
    // Paired blade antennae, staggered optics and a wedge-shaped muzzle.
    form(0,0,-.032,[[0,.167,.223],[.122,.328,.332],[.214,.318,.322],[.287,.245,.279],[.32,.16,.194,.045]],trim,.62);
    form(0,.111,-.13,[[0,.169,.127],[.026,.332,.159],[.125,.288,.19]],black,.53);
    form(0,.012,-.186,[[0,.121,.143],[.091,.184,.167,-.04],[.132,.084,.153]],accent,.46);
    for(const s of sides){
      form(.142*s,.189,.008,[[0,.093,.15],[.123,.095,.099,.043,.02*s],[.274,.016,.04,.179,.082*s]],accent,.53);
      link([.024*s,.192,-.232],[.156*s,.249,-.164],.052,paint,false,.071);
      disk(.081*s,.168,-.224,.057,.033,lens,'z',true);
      if(mid){
        disk(.081*s,.168,-.213,.083,.04,steel,'z');
        disk(.081*s,.168,-.244,.021,.007,0xffce73,'z',true);
        link([.14*s,.287,.001],[.207*s,.419,.124],.023,trim);
        link([.168*s,.313,.045],[.2*s,.38,.101],.012,light,true);
      }
      if(mid){
        disk(.131*s,.182,-.206,.032,.031,lens,'z',true);
        link([s*.148,.147,-.167],[s*.081,.042,-.219],.051,steel);
        block(.161*s,.129,-.04,.054,.147,.123,paint);
        if(fine)for(let j=0;j<3;j++)block(s*.075,.061+j*.021,-.257,.018,.011,.024,black);
      }
    }
    if(mid){
      block(0,.251,-.083,.086,.105,.293,accent,[-.315,0,0]);
      block(0,.101,-.304,.096,.036,.023,black);
      if(fine)for(const s of sides){
        disk(s*.029,.102,-.319,.023,.015,gunmetal,'z');
        disk(s*.029,.102,-.329,.012,.008,rubber,'z');
        link([s*.047,.074,-.295],[s*.112,.096,-.193],.021,steel);
        link([s*.051,.227,-.24],[s*.17,.24,-.137],.019,accent);
        link([s*.09,.278,-.208],[s*.18,.295,.02],.021,rubber);
      }
      for(const s of sides){
        form(.081*s,.005,-.222,[[-.044,.016,.017,-.032],[.046,.049,.065],[.092,.055,.058]],rim,.53,null,false,6);
        if(fine)link([.038*s,.041,-.286],[.053*s,.058,-.295],.011,steel);
      }
    }
  }
  for(let i=0;i<2;i++){
    const s=i*2-1,b=big?1.18:ghost?.85:1;
    joint='arm'+i;
    form(0,0,0,[[-.328,.138*b,.156],[-.201,.198*b,.192*b],[-.071,.209*b,.213*b],[.023,.158,.159]],rubber,.87);
    if(mid){
      form(.069*s,-.188,.006,[[-.091,.096,.172],[.061,.133,.21],[.119,.096,.153]],trim,.5);
      if(fine)for(let n=0;n<3;n++)block(s*.127,-.176-n*.026,.009,.022,.011,.13,n===1?accent:rubber);
      if(fine)disk(0,-.247,0,.196*b,.045,steel);
    }
    joint='fore'+i;
    form(0,0,0,[[-.34,.119,.136],[-.231,.166*b,.165*b],[-.086,.22*b,.216*b],[0,.169,.175]],paint,.6);
    if(mid){
      disk(0,-.292,0,.175*b,.048,black);
      if(fine)disk(0,-.267,0,.175*b,.017,accent);
      disk(s*.087,-.007,0,.128,.079,steel,'x');
      form(s*.086*b,-.152,0,[[-.102,.039,.072],[.014,.074,.168],[.1,.054,.187]],big?accent:steel,.41,[0,0,-.155*s]);
      if(fine){
        for(let j=0;j<4;j++)disk(0,-.04-j*.021,0,.218*b,.009,trim);
        block(.116*b*s,-.154,0,.013,.103,.022,light,null,true);
      }
    }
    joint='hand'+i;
    block(0,0,0,.126,.146,.159,black,null,false,.6);
    if(mid){
      block(.043*s,.024,0,.061,.089,.151,steel);
      if(fine)for(let j=0;j<4;j++)block(.041*s,-.033,(j-1.5)*.035,.066,.08,.031,j%2?rubber:inlay);
      if(fine)block(-s*.048,.044,.023,.058,.065,.094,rubber,[.3,0,-s*.47]);
    }
    joint='thigh'+i;
    form(0,0,0,[[-frame.thigh,.139*b,.177],[-.264,.201*b,.222*b],[-.119,.23*b,.287*b],[.025,.192*b,.206*b]],mid?rubber:trim,.74);
    // The thigh shell tapers down into the joint. Continue the outside
    // sweep into the shin, with a smaller suspended guard on top.
    if(mid)form(0,-.355,-.032,[[0,.151*b,.144],[.092,.225*b,.229],[.194,.243*b,.24],[.258,.183*b,.143]],trim,.52);
    if(mid){
      form(s*.065*b,-.208,-.069,[[-.126,.093,.116,-.012],[.021,.185*b,.23],[.107,.162*b,.174]],paint,.46,[0,0,.13*s]);
      form(.018*s,-.215,-.159,[[-.095,.058*b,.031],[.053,.146*b,.056],[.097,.093*b,.041]],ghost?bone:gunmetal,.44,[.13,0,-s*.163]);
      if(fine){
        for(let j=0;j<2;j++)disk(0,-.307+j*.199,.002,.26*b,.027,black);
        form(0,-.197,.106,[[-.098,.107*b,.05],[.012,.178*b,.089],[.104,.142*b,.056]],gunmetal,.54);
        for(let j=0;j<3;j++)block(0,-.166-j*.034,.148,.134*b,.018,.018,j===0?trim:black);
        link([-.021*s,-.217,-.19],[.084*s,-.167,-.185],.021,accent);
        vents(.009*s,-.258,-.187,3,.015,.051,rubber,.25*s);
        link([.147*b*s,-.16,.013],[.137*b*s,-.243,-.104],.046,black);
        block(.145*b*s,-.192,-.044,.036,.047,.076,steel,[.24,0,0]);
      }
    }
    joint='shin'+i;
    const length=frame.calf;
    if(mid)form(0,0,.006,[[-length,.164*b,.187],[-.317,.182*b,.208],[-.158,.233*b,.279*b],[-.071,.198*b,.225],[.01,.179,.179]],rubber,.75);
    else form(0,0,0,[[-length,.162*b,.173],[0,.21*b,.207]],paint);
    if(mid)form(0,-.125,-.063,[[-.207,.14*b,.123],[-.114,.181*b,.155],[.012,.206*b,.181],[.092,.174*b,.124]],paint,.5);
    // Projecting kneecaps cover the joint at deep flexion.
    form(0,-.008,-.092,[[-.129,.096*b,.092],[-.046,.222*b,.174],[.042,.214*b,.151],[.103,.148*b,.076,.033]],ghost?bone:steel,.41);
    if(mid){
      form(0,-.006,-.158,[[-.099,.079*b,.041],[.006,.175*b,.081],[.073,.121*b,.039,.034]],trim,.46);
      for(const d of sides)link([.009*d,-.05,-.195],[.065*b*d,-.014,-.201],.017,light,true);
      if(big){
        form(.098*s,-.206,.016,[[-.136,.072,.152],[.028,.103,.231],[.138,.057,.156]],trim,.4);
        link([.011*s,-.322,-.126],[.044*s,-.15,-.148],.071,accent,false,.039,.33);
      }else if(ghost){
        link([.066*s,-.331,.015],[.108*s,-.096,.123],.055,bone);
        link([0,-.32,-.119],[.03*s,-.141,-.156],.038,bone);
      }else{
        form(.047*s,-.222,.113,[[0,.074,.085],[.121,.088,.126,.041],[.206,.022,.024,.155]],accent,.46,null,false,fine?8:4);
        link([.032*s,-.314,-.124],[-.046*s,-.145,-.159],.041,steel);
      }
      disk(.096*s,0,0,.156,.073,black,'x');
      if(fine){
        disk(.139*s,0,0,.091,.028,accent,'x');
        disk(.158*s,0,0,.048,.018,graphite,'x');
        for(let j=0;j<3;j++)disk(0,-length+.062+j*.027,0,.206*b,.017,j===2?gunmetal:rubber);
        for(const d of sides){
          link([d*.086*b,-.316,-.025],[d*.124*b,-.128,.048],.024,steel);
          disk(.078*b*d,.011,-.177,.021,.014,brass,'z');
          link([d*.053*b,-.259,.099],[d*.065*b,-.108,.127],.022,steel);
        }
        block(0,-.116,.139,.129*b,.054,.027,trim,[.24,0,0]);
        link([0,-.104,.131],[0,-.224,.127],.022,light,true);
        for(let j=0;j<4;j++)block(-s*.044,-.161-j*.027,-.149+.003*j,.042,.012,.016,black,[0,0,-.29*s]);
      }
    }
    joint='foot'+i;
    form(0,0,-.068,[[-.095,.203*b,.363],[-.049,.213*b,.38],[.023,.192*b,.339],[.099,.152*b,.18,.067]],rubber,.41);
    if(mid){
      form(0,0,-.172,[[-.054,.201*b,.162],[-.009,.213*b,.18],[.047,.173*b,.127,.026]],ghost?bone:steel,.34);
      if(fine)for(const d of sides)block(.049*d*b,-.002,-.257,.068*b,.026,.02,trim,[.208,0,0]);
      block(0,-.078,-.064,.216*b,.04,.4,black);
      if(fine)block(0,.036,.092,.158,.096,.059,trim);
      if(fine)for(let j=0;j<3;j++)block(0,.049,-.142+j*.039,.172,.024,.013,inlay);
    }
  }
  // The CPU path uses a compact carried version of each first-person design.
  for(let i=1;i<=3;i++){
    joint='gun'+i;
    moving=false;
    const tone=[0,0xcf97ff,0x46eeff,0xff761c][i],tube=i===3;
    block(0,0,-.104,.172,.182,.535,rubber);
    if(mid)block(0,-.105,.081,.076,.18,.094,black,[.2,0,0]);
    disk(0,0,-.418,tube?.241:.106,i===1?.68:.44,steel,'z');
    if(mid){
      block(0,.067,-.093,.18,.08,.404,i===3?0x8c3722:steel);
      for(const s of [-1,1]){
        block(.089*s,0,-.177,.028,.037,.271,tone,null,true);
        if(i===2)block(.079*s,.038,-.46,.058,.092,.338,trim);
      }
      if(i===1){
        moving=fine;
        disk(0,.144,-.125,.106,.288,rubber,'z');
        disk(0,.144,-.274,.081,.02,tone,'z',true);
        moving=false;
      }
      if(tube)for(const z of [-.37,-.49,-.57])disk(0,0,z,.254,.036,black,'z');
      if(fine){
        // Group each moving assembly separately at close range. The grip
        // and the emitting tip stay on the original gun joint.
        const wide=tube?.116:.093;
        for(const s of sides){
          block(s*wide,.048,-.145,.039,.107,.26,tube?0x92351b:gunmetal);
          link([s*wide,.09,-.013],[s*(wide+.026),.048,-.267],.021,brass);
          if(i===2){
            moving=true;
            link([s*.082,.083,-.286],[s*.071,.137,-.421],.023,black);
            link([s*.071,.137,-.421],[s*.071,.064,-.613],.025,steel);
            link([s*.074,.143,-.423],[s*.074,.074,-.604],.009,tone,true);
            block(s*.09,.028,-.524,.043,.096,.126,steel);
            block(s*.09,.082,-.493,.027,.014,.16,tone,null,true);
            moving=false;
          }else if(tube){
            disk(s*.143,-.025,-.371,.071,.413,gunmetal,'z');
            disk(s*.143,-.025,-.492,.075,.049,brass,'z');
            block(s*.052,.129,-.324,.032,.034,.328,0xbc4121);
          }
        }
        if(i===1){
          moving=true;
          for(const z of [-.022,-.194,-.244])disk(0,.144,z,.133,.025,brass,'z');
          disk(0,.201,-.11,.067,.047,steel);
          moving=false;
          disk(0,0,-.707,.123,.038,brass,'z');
        }
        if(i===2)for(const z of [-.327,-.401,-.478,-.555])disk(0,0,z,.146,.022,brass,'z');
        if(tube){
          disk(0,0,-.611,.269,.043,brass,'z');
          moving=true;
          for(let j=0;j<8;j++){
            const a=j*Math.PI/4;
            block(Math.sin(a)*.128,Math.cos(a)*.128,-.445,.04,.024,.195,0xa33821,[0,0,-a]);
            if(full)block(Math.sin(a)*.142,Math.cos(a)*.142,-.434,.019,.007,.07,tone,[0,0,-a],true);
          }
          moving=false;
        }
        if(full)for(let j=0;j<5;j++){
          const z=-.024-j*.046;
          block(0,tube?.143:.116,z,.066,.009,.018,j?graphite:tone,null,!j);
        }
      }
    }
    const end=i===1?-.765:-.639,d=tube?.235:.141;
    if(mid)disk(0,0,end,d,.094,black,'z');
    disk(0,0,end-.049,d*(mid?.74:.88),.014,tone,'z',true);
    if(mid&&(tube||fine))disk(0,0,end-.059,d*.51,.012,rubber,'z');
  }
  const result=finish(parts);
  memo.set(key,result);
  return result[team];
}

function finish(parts){
  const teams=[[],[]];
  for(const {joint,lit,moving,xyz,index,rgb} of parts.values()){
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    for(let team=0;team<2;team++)teams[team].push({joint,lit,moving,geometry,colors:new Uint8Array(rgb[team])});
  }
  return teams;
}
