// Original hard-surface suits. The same sections build the PBR meshes and
// the smaller indexed meshes for the software renderer.
import {BufferGeometry,Float32BufferAttribute,Vector3,Quaternion,Euler} from 'three';

export const frames=[
  {name:'Bastion',width:1.17,hip:.862,neck:.517,thigh:.417,calf:.411},
  {name:'Wraith',width:.87,hip:.925,neck:.495,thigh:.447,calf:.443},
  {name:'Jackal',width:1,hip:.877,neck:.486,thigh:.425,calf:.421},
];
// Both four-player teams field all three classes. The fourth seat varies.
export const styleFor=id=>[0,1,2,1,0,1,2,2][id%8];

const up=new Vector3(0,1,0);
const memo=new Map();
const black=0x10141c, rubber=0x20232d, steel=0x626c78, rim=0xbbc3c6, bone=0xd3c5aa;
export function suitMeshes(style,team,lod) {
  const key=style*8+team*4+lod;
  if(memo.has(key))return memo.get(key);
  const big=style===0,ghost=style===1,feral=style===2;
  const frame=frames[style],w=frame.width;
  const paint=team?0x167ac1:0xc52f23, trim=team?0x113a65:0x681c21;
  const light=team?0x46edff:0xff6231;
  const accent=[0xed981f,bone,0xc05429][style], inlay=[0x936026,0x6b737d,0x86301e][style];
  const lens=[0xffb42e,0x50ffb9,0xff4126][style];
  const mid=lod>=1,fine=lod>=2,full=lod>=3;
  const parts=new Map();
  let joint='belt';
  const point=new Vector3(),rotation=new Quaternion(),euler=new Euler();
  const signed=(x,k)=>Math.sign(x)*Math.abs(x)**k;
  // Each section is [height, width, depth, offset Z, offset X].
  function form(x,y,z,rows,tint,power=.55,angle=null,lit=false,sides=0){
    const id=joint+(lit?'+':'');
    if(!parts.has(id))parts.set(id,{joint,lit,xyz:[],index:[],rgb:[]});
    const {xyz,index,rgb}=parts.get(id);
    const n=sides||[4,6,10,20][lod],offset=xyz.length/3;
    if(angle&&angle.isQuaternion)rotation.copy(angle);
    else rotation.setFromEuler(euler.set(...(angle||[0,0,0])));
    const r=tint>>16,g=(tint>>8)&255,b=tint&255;
    for(let j=0;j<rows.length;j++){
      const [h,width,depth,dz=0,dx=0]=rows[j];
      const shade=lit?1:j===0?.57:j===rows.length-1?1.22:rows.length>3&&j===rows.length-2?1.12:1;
      for(let k=0;k<n;k++){
        const a=(k+.5)*Math.PI*2/n;
        const factor=n===4?Math.pow(2,power*.5):1;
        point.set(dx+width*.5*factor*signed(Math.cos(a),power),h,dz+depth*.5*factor*signed(Math.sin(a),power));
        if(angle)point.applyQuaternion(rotation);
        xyz.push(point.x+x,point.y+y,point.z+z);
        rgb.push(Math.min(255,r*shade),Math.min(255,g*shade),Math.min(255,b*shade));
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
    const rows=full&&!lit?[[-h,a-t,c-t],[-h+t,a,c],[h-t,a,c],[h,a-t,c-t]]:[[-h,a,c],[h,a,c]];
    form(x,y,z,rows,color,round,angle,lit,full?10:fine&&round>.45?8:4);
  }
  function link(a,b,size,col,lit=false,depth=size,round=.78){
    const dir=new Vector3().fromArray(b).sub(new Vector3().fromArray(a)),l=dir.length();
    const q=new Quaternion().setFromUnitVectors(up,dir.normalize());
    form((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,[[-l*.5,size,depth],[l*.5,size,depth]],col,round,q,lit,full?12:fine?6:4);
  }
  function disk(x,y,z,d,h,c,axis='y',lit=false){
    form(x,y,z,[[-h/2,d,d],[h/2,d,d]],c,1,axis==='x'?[0,0,Math.PI/2]:axis==='z'?[Math.PI/2,0,0]:null,lit,full?20:fine?10:6);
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
  if(mid)block(0,.034,-.169,.159,.105,.06,steel);
  if(fine){
    block(0,.035,-.209,.119,.066,.024,black);
    block(0,.035,-.223,.068,.017,.01,light,null,true);
    for(const s of sides){
      block(s*.206*w,.002,.028,.133,.163,.214,trim,[0,0,.2*s]);
      for(let j=0;j<2;j++)block(s*(.13+j*.064)*w,.04,-.142,.053,.13,.09,j?steel:inlay);
    }
  }
  joint='chest';
  form(0,0,0,[[0,.348*w,.262],[.14,.388*w,.29],[.313,.568*w,.35],[.411,.421*w,.28],[.461,.284,.264]],rubber);
  if(mid)for(let i=0;i<3;i++) {
    const t=i*.048;
    form(0,t+.012,0,[[0,(.35+t)*w,.322],[.044,(.396+t)*w,.344],[.049,(.38+t)*w,.32]],i===2?trim:steel);
    if(fine)block(0,t+.04,-.166,.154,.039,.036,black);
  }
  const bulk=big?.27:ghost?.193:.217;
  form(0,.17,0,[[0,.414*w,.318],[.08,.537*w,bulk*1.8],[.201,.606*w,bulk*1.78],[.267,.428*w,.337],[.282,.32,.30]],trim,.44);
  if(mid)disk(0,.446,0,.355,.06,steel);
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
    for(let j=0;j<(mid?stack:1);j++){
      const f=(big?1.25:ghost?.86:1.04)*(1-j*.092);
      const y=.29-j*.064;
      form(sx,y,0,[[0,.218*f,.298*f],[.038,.298*f,.356*f],[.147,.25*f,.327*f],[.20,.146*f,.219*f]],j?j===1?steel:trim:paint,big?.35:.62,[0,0,-s*.22]);
    }
    if(mid){
      block(sx,.389,-.16*(big?1.26:ghost?.85:1),.124,.065,.046,accent,[.15,0,-s*.22]);
      if(big){
        block(sx,.475,.007,.251,.092,.379,accent,[0,0,-s*.22]);
        if(fine)for(let j=0;j<3;j++)block(sx+(j-1)*.059,.488,-.003,.025,.096,.395,rubber,[0,0,-.35]);
      }else if(feral){
        for(let n=0;n<(s>0?3:2);n++){
          form(.405*s,.4,.089*n-.089,[[0,.116,.079],[.08,.084,.092,.03,.027*s],[.202-(n%2)*.055,.013,.013,.107,.117*s]],n%2?steel:accent,.54);
        }
      }else{
        block(sx,.444,0,.165,.089,.24,bone,[0,0,-s*.39]);
      }
      const badge=(big?.51:ghost?.419:.474)*s*w;
      disk(badge,.373,.014,.144,.046,black,'x');
      disk(badge+.024*s,.373,.014,.112,.024,accent,'x');
      if(fine){
        disk(badge+.04*s,.373,.014,.081,.015,trim,'x');
        disk(badge+.051*s,.373,.014,.046,.018,light,'x',true);
        for(let n=0;n<2;n++)block(sx,.36+n*.039,-.198*(big?1.12:ghost?.8:.95),.094,.012,.018,rim,[0,0,-s*.22]);
      }
    }
    // Paired vector jets with vanes, heat rings and a luminous throat.
    const jetX=s*(ghost?.116:.152),jetZ=big?.301:.23;
    form(jetX,.102,jetZ,[[0,.145,.157],[.052,.208,.219],[.311,.185,.196],[big?.464:.364,.12,.143]],steel,.79);
    if(mid){
      block(jetX,.32,jetZ+.072,.176,.238,.114,paint);
      block(jetX,.32,jetZ+.13,.114,.194,.024,black);
      block(jetX,.315,jetZ+.15,.026,.147,.012,light,null,true);
      disk(jetX,.105,jetZ,.152,.043,light,'y',true);
      if(fine){
        for(let i=0;i<5;i++)disk(jetX,.13+i*.018,jetZ,.218,.009,i%2?rim:rubber);
        for(let i=0;i<4;i++)block(jetX,.25+i*.044,jetZ+.165,.126,.012,.019,steel);
        hose([[jetX,.469,jetZ],[s*.282,.42,.181],[s*.264,.154,.147],[s*.19,.063,.072]],.035,black);
      }
    }
  }
  if(big){
    block(0,.315,-.264,.104,.208,.111,rubber,[-.25,0,0]);
    if(mid)for(let i=0;i<4;i++)block(0,.238+i*.041,-.33+i*.009,.074,.018,.013,i===3?light:accent,null,i===3);
    if(fine)for(const s of sides)block(.238*s,.487,.125,.104,.195,.256,steel,[.22,0,-.26*s]);
  }else if(ghost){
    // Raised cowl and two overlapping folds in front.
    form(0,.396,0,[[0,.465,.365],[.077,.508,.432],[.14,.444,.382]],0x342f3a,.73);
    if(mid)for(const s of sides)link([s*.186,.501,-.127],[-s*.052,.342,-.243],.065,0x5e4a49,false,.088);
    joint='mantle';
    form(0,0,0,[[-.67,.114,.046,.145,.113],[-.31,.27,.064,.079,.022],[.009,.336,.105]],trim,.42);
    if(mid)block(0,-.27,.091,.039,.489,.018,bone,[-.175,0,.13]);
  }else{
    if(mid)for(const s of sides)for(let j=0;j<3;j++)
      link([0,.223+.048*j,-.289],[s*.109,.306+.048*j,-.252],.023,j===2?rim:accent);
    for(const s of sides)form(.191*s,.35,.205,[[0,.083,.15],[.25,.092,.153,.087,.053*s],[.415,.014,.057,.245,.156*s]],trim,.39);
  }
  joint='head';
  form(0,0,0,[[-.053,.174,.196],[.048,.221,.23],[.144,.206,.243]],rubber);
  const visor=0x080d15;
  if(big){
    // Furnace mask with a deep rectangular brow and armored breathing hoses.
    form(0,0,-.028,[[.025,.242,.269],[.084,.337,.349],[.211,.399,.414],[.263,.377,.393],[.305,.304,.344],[.33,.216,.216]],steel,.4);
    block(0,.178,-.19,.361,.121,.123,visor);
    block(0,.18,-.256,.302,.033,.02,lens,null,true);
    form(0,.215,-.035,[[0,.41,.472],[.04,.422,.441],[.103,.342,.371],[.13,.251,.265]],accent,.39);
    block(0,.082,-.206,.198,.137,.117,black,[.163,0,0]);
    if(mid){
      block(0,.326,-.052,.104,.053,.301,paint);
      for(const s of sides){
        block(.155*s,.096,-.15,.088,.138,.118,paint,[.18,0,-s*.4]);
        disk(s*.206,.152,0,.162,.056,trim,'x');
        disk(s*.24,.152,0,.109,.035,rim,'x');
        disk(s*.26,.152,0,.071,.021,black,'x');
        if(fine){
          hose([[s*.081,.076,-.233],[s*.123,.035,-.202],[s*.171,.021,-.097],[s*.176,.098,.015]],.04,steel);
          for(let j=0;j<3;j++)block(.069*s,.203,-.265,.018,.009,.011,light,null,true);
        }
      }
      for(let j=0;j<6;j++)block((j-2.5)*.027,.084,-.265,.013,.087,.02,rim,[.163,0,0]);
    }
  }else if(ghost){
    // Overhanging hood, ivory cheekbones, split night optics and filter.
    form(0,0,.029,[[.006,.407,.405],[.097,.353,.376],[.222,.337,.389,-.034],[.315,.28,.382,-.081],[.369,.116,.213,-.025]],0x484256,.68);
    form(0,.016,-.089,[[0,.134,.205],[.074,.222,.266],[.206,.284,.291],[.267,.249,.224]],bone,.55);
    form(0,.09,-.163,[[0,.132,.155],[.071,.283,.203],[.15,.292,.162]],visor);
    for(const s of sides){
      link([s*.016,.148,-.264],[s*.123,.187,-.236],.024,lens,true,.043);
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
      for(let j=-1;j<=1;j++)block(j*.023,.072,-.266,.008,.068,.013,steel);
      link([0,.352,-.065],[0,.277,-.266],.038,bone);
      link([.142,.167,.06],[.213,.431,.17],.014,steel);
    }
  }else{
    // Paired blade antennae, staggered optics and a wedge-shaped muzzle.
    form(0,0,-.032,[[0,.167,.223],[.122,.328,.332],[.214,.318,.322],[.287,.245,.279],[.32,.16,.194,.045]],trim,.62);
    form(0,.111,-.13,[[0,.169,.127],[.026,.332,.159],[.125,.288,.19]],black,.53);
    form(0,.012,-.186,[[0,.121,.143],[.091,.184,.167,-.04],[.132,.084,.153]],accent,.46);
    for(const s of sides){
      form(.142*s,.189,.008,[[0,.093,.15],[.123,.095,.099,.043,.02*s],[.274,.016,.04,.179,.082*s]],accent,.53);
      link([.024*s,.192,-.232],[.156*s,.249,-.164],.052,paint,false,.071);
      disk(.081*s,.168,-.224,.059,.033,lens,'z',true);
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
    }
  }
  for(let i=0;i<2;i++){
    const s=i*2-1,b=big?1.18:ghost?.85:1;
    joint='arm'+i;
    form(0,0,0,[[-.328,.138*b,.156],[-.201,.198*b,.192*b],[-.071,.209*b,.213*b],[.023,.158,.159]],rubber,.87);
    if(mid){
      block(.059*s,-.167,.023,.096,.183,.183,trim);
      disk(0,-.247,0,.196*b,.045,steel);
    }
    joint='fore'+i;
    form(0,0,0,[[-.34,.119,.136],[-.231,.166*b,.165*b],[-.086,.22*b,.216*b],[0,.169,.175]],paint,.6);
    if(mid){
      disk(0,-.292,0,.175*b,.048,black);
      disk(0,-.267,0,.175*b,.017,accent);
      disk(s*.087,-.007,0,.128,.079,steel,'x');
      block(s*.081*b,-.151,.01,.045,.167,.146,big?accent:steel,[0,0,-.155*s]);
      if(fine){
        for(let j=0;j<4;j++)disk(0,-.04-j*.021,0,.218*b,.009,trim);
        block(.116*b*s,-.154,0,.013,.103,.022,light,null,true);
      }
    }
    joint='hand'+i;
    block(0,0,0,.126,.146,.159,black,null,false,.6);
    if(mid){
      block(.043*s,.024,0,.061,.089,.151,steel);
      for(let j=0;j<4;j++)block(.041*s,-.033,(j-1.5)*.035,.066,.08,.031,j%2?rubber:inlay);
      block(-s*.048,.044,.023,.058,.065,.094,rubber,[.3,0,-s*.47]);
    }
    joint='thigh'+i;
    form(0,0,0,[[-frame.thigh,.139*b,.177],[-.264,.201*b,.222*b],[-.119,.23*b,.287*b],[.025,.192*b,.206*b]],rubber,.74);
    form(0,-.346,-.042,[[0,.124*b,.174],[.072,.208*b,.229],[.205,.207*b,.244],[.235,.154,.169]],ghost?steel:trim,.52);
    if(mid){
      block(s*.098*b,-.211,-.062,.095,.201,.188,paint,[.148,0,.119*s]);
      block(.012*s,-.215,-.151,.108*b,.173,.056,accent,[.098,0,-s*.177]);
      if(fine){
        for(let j=0;j<2;j++)disk(0,-.303+j*.176,.002,.267*b,.023,black);
        block(.018*s,-.216,-.185,.064,.133,.016,steel,[.098,0,-.177*s]);
        vents(0,-.244,-.202,3,.021,.044,rubber);
      }
    }
    joint='shin'+i;
    const length=frame.calf;
    form(0,0,.006,[[-length,.138*b,.159],[-.318,.173*b,.201],[-.163,.217*b,.262*b],[-.062,.155*b,.17],[0,.174,.15]],paint,.65);
    block(0,-.027,-.094,.185*b,.194,.138,ghost?bone:steel,[.267,0,0],false,.5);
    if(mid){
      block(0,-.039,-.152,.137*b,.128,.069,trim,[.267,0,0]);
      block(0,-.219,-.092,.139*b,.199,.069,big?accent:steel,[.174,0,s*.105]);
      disk(.092*s,0,0,.156,.073,black,'x');
      disk(.138*s,0,0,.084,.028,accent,'x');
      if(fine){
        block(0,-.049,-.194,.079,.023,.018,light,null,true);
        for(let j=0;j<3;j++)disk(0,-length+.052+j*.03,0,.198*b,.016,rubber);
        for(const d of sides)link([d*.093*b,-.301,.011],[d*.118*b,-.139,.062],.027,rim);
        if(feral)link([0,-.146,.118],[0,-.092,.218],.056,accent);
      }
    }
    joint='foot'+i;
    form(0,0,-.068,[[-.095,.203*b,.363],[-.049,.213*b,.38],[.023,.192*b,.339],[.099,.152*b,.18,.067]],rubber,.41);
    if(mid){
      block(0,-.018,-.176,.211*b,.092,.169,steel,[-.15,0,0]);
      block(0,-.078,-.064,.216*b,.04,.4,black);
      block(0,.036,.092,.158,.096,.059,trim);
      if(fine)for(let j=0;j<3;j++)block(0,.049,-.142+j*.039,.172,.024,.013,inlay);
    }
  }
  // The CPU path uses a compact carried version of each first-person design.
  for(let i=1;i<=3;i++){
    joint='gun'+i;
    const tone=[0,0xcf97ff,0x46eeff,0xff761c][i],tube=i===3;
    block(0,0,-.104,.172,.182,.535,rubber);
    block(0,-.105,.081,.076,.18,.094,black,[.2,0,0]);
    disk(0,0,-.418,tube?.241:.106,i===1?.68:.44,steel,'z');
    if(mid){
      block(0,.067,-.093,.18,.08,.404,i===3?0x8c3722:steel);
      for(const s of [-1,1]){
        block(.089*s,0,-.177,.028,.037,.271,tone,null,true);
        if(i===2)block(.079*s,.038,-.46,.058,.092,.338,trim);
      }
      if(i===1){
        disk(0,.144,-.125,.106,.288,rubber,'z');
        disk(0,.144,-.274,.081,.02,tone,'z',true);
      }
      if(tube)for(const z of [-.37,-.49,-.57])disk(0,0,z,.254,.036,black,'z');
    }
    const end=i===1?-.765:-.639,d=tube?.235:.141;
    disk(0,0,end,d,.094,black,'z');
    disk(0,0,end-.049,d*.68,.014,tone,'z',true);
    if(tube)disk(0,0,end-.059,d*.51,.012,rubber,'z');
  }
  const result=finish(parts);
  memo.set(key,result);
  return result;
}

function finish(parts){
  return [...parts.values()].map(({joint,lit,xyz,index,rgb})=>{
    const geometry=new BufferGeometry();
    geometry.setAttribute('position',new Float32BufferAttribute(xyz,3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return {joint,lit,geometry,colors:new Uint8Array(rgb)};
  });
}
