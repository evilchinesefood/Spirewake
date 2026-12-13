import {Match} from '../game/match.js';
import {difficultyFor} from '../shared/rules.js';
import {arenaFor} from '../shared/arena.js';

// Each socket can land in a separate isolate. Elect the oldest active link
// per room. Only it runs the fixed-step game. The other sockets send recent
// input edges and receive the shared checkpoint. No per-frame DB work solo.
// A closed socket can lose its pending I/O when the isolate is evicted.
// A short renewable seat lease also covers hard disconnects. It expires
// before a new client's handshake timeout, so the next pilot takes over.
const lifetime=2600;
const step=1000/60;
export async function join(peer,url,db,ctx){
  const args=url.searchParams;
  const room=(args.get('room')||'').trim().toUpperCase();
  const name=(args.get('name')||'').replace(/[\u0000-\u001f\u007f]/g,'').trim().slice(0,20)||'Pilot';
  const style=/^[012]$/.test(args.get('style'))?Number(args.get('style')):0;
  const reject=message=>{
    peer.send(JSON.stringify({type:'error',message}));
    peer.close(1008,message);
  };
  if(!/^[A-Z0-9-]{3,24}$/.test(room))return reject('Invalid room code.');
  const sql=(query,...values)=>db.prepare(query).bind(...values);
  const seats=now=>sql('SELECT id,name,style,inputs FROM arena_links WHERE code=? AND seen>? ORDER BY id',room,now-lifetime);
  const removeEmpty=()=>sql('DELETE FROM arena_frames WHERE code=? AND NOT EXISTS(SELECT 1 FROM arena_links WHERE code=?)',room,room);
  const now=Date.now();
  const result=await db.batch([
    sql('DELETE FROM arena_links WHERE seen<?',now-lifetime),
    sql('DELETE FROM arena_frames WHERE updated<?',now-lifetime*2),
    removeEmpty(),
    sql('INSERT INTO arena_links (code,name,style,seen) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM arena_links WHERE code=?)<8 RETURNING id',room,name,style,now,room),
    seats(now)
  ]);
  const key=result[3].results[0]?.id;
  if(key===undefined)return reject('Room full. All eight seats are taken.');
  let owner=false,joined=false,running=true,busy=false,group=false;
  let last=now,credit=0,lastSync=0,lastSeen=now,stepId=0,sequence=0;
  let match,slots={},applied={},pending=[],timer;
  function advance(t){
    if(!owner)return;
    credit+=Math.max(0,Math.min(t-last,100));last=t;
    while(credit>=step){match.step(1/60);credit-=step;}
  }
  function sendState(){
    const id=slots[key];
    if(!running||id==null||peer.readyState!==1)return;
    if(!joined){
      peer.send(JSON.stringify({type:'welcome',room,id}));
      joined=true;
    }
    if(!(peer.bufferedAmount>=65536))peer.send(JSON.stringify({type:'state',state:match.snapshot()}));
  }
  function roster(rows){
    for(const num of Object.keys(slots)){
      if(rows.some(row=>row.id===Number(num)))continue;
      match.leave(slots[num]);
      delete slots[num];delete applied[num];
    }
    for(const row of rows){
      if(slots[row.id]==null)slots[row.id]=match.join(row.name,row.style);
      for(const [serial,input] of row.id===key?pending:JSON.parse(row.inputs)){
        if(serial<=(applied[row.id]||0))continue;
        match.input(slots[row.id],input);applied[row.id]=serial;
      }
    }
    pending=[];
    group=rows.length>1;
  }
  function writeFrame(t){
    // Keep only the most recent state. The arena includes immutable geometry
    // and functions, restored from its key when the leader changes.
    const frame=JSON.stringify({stepId:++stepId,slots,applied,game:{...match,arena:undefined}});
    return sql('INSERT OR REPLACE INTO arena_frames (code,updated,frame) SELECT ?,?,? WHERE (SELECT MIN(id) FROM arena_links WHERE code=? AND seen>?)=?',
      room,t,frame,room,t-lifetime,key);
  }
  function restore(frame){
    const state=JSON.parse(frame);
    if(!(key in state.slots))return false;
    slots=state.slots;applied=state.applied;stepId=state.stepId;
    match=Object.assign(Object.create(Match.prototype),state.game,{arena:arenaFor(state.game.map),difficulty:difficultyFor(state.game.difficulty)});
    for(const p of match.players)if(p.lastFrag==null)p.lastFrag=-Infinity;
    return true;
  }
  function start(rows){
    owner=true;
    last=Date.now();
    match??=new Match(undefined,{map:args.get('map'),mode:args.get('mode'),difficulty:args.get('difficulty')});
    roster(rows);
    sendState();
  }
  async function leave(){
    if(!running)return;
    running=false;
    clearInterval(timer);
    await db.batch([sql('DELETE FROM arena_links WHERE id=?',key),removeEmpty()]);
  }
  async function sync(t){
    if(!running||busy||t-lastSync<(owner&&!group?500:45))return;
    busy=true;lastSync=t;
    try{
      const commands=[];
      if(!owner||t-lastSeen>=750){
        commands.push(sql('UPDATE arena_links SET seen=?, inputs=? WHERE id=? AND seen>?',t,owner?'[]':JSON.stringify(pending),key,t-lifetime));
        lastSeen=t;
      }
      if(owner&&group)commands.push(writeFrame(t));
      if(!owner)commands.push(sql('SELECT frame FROM arena_frames WHERE code=?',room));
      commands.push(seats(t));
      const batch=commands.length===1?[await commands[0].all()]:await db.batch(commands);
      if(!running)return;
      const rows=batch.at(-1).results;
      if(!rows.some(entry=>entry.id===key)){
        peer.close(1011,'Room expired');await leave();return;
      }
      if(!owner){
        const packed=batch.at(-2).results[0]?.frame;
        const ready=packed&&restore(packed);
        if(rows[0].id===key)start(rows);
        else if(ready)sendState();
      }else{
        roster(rows);
      }
    }finally{busy=false;}
  }
  function pump(){
    if(!running)return;
    const t=Date.now();
    advance(t);
    sync(t).catch(()=>{if(running)lastSync=Date.now()+150;});
  }
  function disconnect(){
    const cleanup=leave().catch(()=>{});
    ctx?.waitUntil(cleanup);
  }
  peer.addEventListener('close',disconnect);
  peer.addEventListener('error',disconnect);
  peer.addEventListener('message',({data})=>{
    if(!running||typeof data!=='string')return;
    try{
      if(data.length>2048)throw Error();
      const input=JSON.parse(data);
      if(input?.type==='leave')return disconnect();
      if(input?.type==='input'&&joined){
        if(owner){
          advance(Date.now());
          match.input(slots[key],input);
        }else{
          // A short ordered window preserves taps between two exchanges.
          pending.push([++sequence,input]);
          if(pending.length>12)pending.shift();
        }
      }
      pump();
    }catch{
      peer.close(1003,'Invalid input');
      leave().catch(()=>{});
    }
  });
  if(result[4].results[0]?.id===key)start(result[4].results);
  timer=setInterval(()=>{
    if(peer.readyState!==1){leave().catch(()=>{});return;}
    pump();
    if(owner)sendState();
  },50);
  pump();
}

export default {
  async fetch(request,env,ctx){
    const url = new URL(request.url);
    if(url.pathname==='/health')return Response.json({game:'twin-spire-ctf',rooms:!!env.DB,revision:4});
    if(url.pathname==='/network.json')return Response.json({lanOrigin:null});
    if(url.pathname!=='/socket'){
      return env.ASSETS.fetch(request);
    }
    if(request.headers.get('Upgrade')?.toLowerCase()!=='websocket')return new Response('Upgrade required',{status:426});
    const origin = request.headers.get('Origin');
    if(origin && new URL(origin).host!==url.host)return new Response('Incompatible origin',{status:403});
    const [client,server]=Object.values(new WebSocketPair());
    server.accept();
    await join(server,url,env.DB,ctx);
    return new Response(null,{status:101,webSocket:client});
  }
};
