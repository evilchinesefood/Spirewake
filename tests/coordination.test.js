import test from 'node:test';
import assert from 'node:assert/strict';
import {readdirSync, readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {setTimeout as delay} from 'node:timers/promises';
import {join} from '../worker/index.js';

class Player extends EventTarget {
  readyState=1;
  frames=[];
  send(json){this.frames.push(JSON.parse(json))}
  close(){this.readyState=3;this.dispatchEvent(new Event('close'))}
}

// Exercise the deployed SQL and transaction boundaries using real SQLite.
function database() {
  const sqlite=new DatabaseSync(':memory:');
  const migrations=new URL('../drizzle/',import.meta.url);
  for(const file of readdirSync(migrations).filter(f=>f.endsWith('.sql')).sort()){
    const sql=readFileSync(new URL(file,migrations),'utf8');
    for(const part of sql.split('--> statement-breakpoint'))if(part.trim())sqlite.exec(part);
  }
  const stats=sqlite.prepare('SELECT changes() AS changes, last_insert_rowid() AS last_row_id, total_changes() AS total');
  function prepare(sql,values=[]) {
    const stmt=sqlite.prepare(sql);
    function execute(){
      const before=stats.get().total;
      const results=stmt.all(...values);
      const {total,changes,last_row_id}=stats.get();
      return {results,meta:{changes:total===before?0:changes,last_row_id}};
    }
    return {
      bind:(...args)=>prepare(sql,args),
      async first(column){
        const row=stmt.get(...values);
        return (column===undefined?row:row?.[column])??null;
      },
      async run(){return execute();},
      async all(){return execute();},
      execute
    };
  }
  return {
    prepare,
    async batch(statements){
      sqlite.exec('BEGIN');
      try {
        const results=statements.map(stmt=>stmt.execute());
        sqlite.exec('COMMIT');
        return results;
      } catch(error){
        sqlite.exec('ROLLBACK');
        throw error;
      }
    },
    close:()=>sqlite.close()
  };
}

async function waitFor(peer,predicate,description){
  const deadline=Date.now()+2000;
  do {
    const error=peer.frames.find(frame=>frame.type==='error');
    if(error)assert.fail(error.message);
    const frame=peer.frames.find(predicate);
    if(frame)return frame;
    await delay(20);
  } while(Date.now()<deadline);
  assert.fail('Timed out waiting for '+description);
}

test('isolated workers share pilots, host rules and a continuous match after the host leaves',async t=>{
  const db=database();
  const peers=[];
  t.after(async()=>{
    for(const peer of peers)if(peer.readyState===1)peer.close();
    await delay(50);
    db.close();
  });
  // Distinct module instances prevent a process-local map from passing the test.
  const guest=await import('../worker/index.js?isolate=guest');
  const next=await import('../worker/index.js?isolate=replacement');
  async function connect(joinRoom,preferences){
    const peer=new Player();
    peers.push(peer);
    await joinRoom(peer,new URL('https://example.test/socket?room=EGRESS&'+preferences),db);
    const welcome=await waitFor(peer,f=>f.type==='welcome','a seat assignment');
    assert.equal(welcome.room,'EGRESS');
    assert.ok(Number.isInteger(welcome.id));
    return {peer,id:welcome.id};
  }
  async function roster(peer,expected,after=-1){
    const packet=await waitFor(peer,f=>f.type==='state' && f.state.time>after &&
      f.state.players.filter(p=>!p.bot).length===expected.length &&
      expected.every(([id,name])=>f.state.players.some(p=>p.id===id&&!p.bot&&p.name===name)),
    'a shared roster with '+expected.map(([,name])=>name).join(', '));
    const {state}=packet;
    assert.equal(state.map,'reactor');
    assert.equal(state.mode,'dm');
    assert.equal(state.difficulty,'normal');
    assert.equal(state.players.length,8);
    for(const [id,,style] of expected)assert.equal(state.players.find(p=>p.id===id).style,style);
    return state;
  }
  const a=await connect(join,'map=reactor&mode=dm&style=2&difficulty=normal&name=Vulcan');
  const b=await connect(guest.join,'map=spire&mode=ctf&style=1&difficulty=hard&name=Echo');
  assert.notEqual(a.id,b.id);
  const echo=[b.id,'Echo',1];
  const both=[[a.id,'Vulcan',2],echo];
  const [,before]=await Promise.all([a,b].map(async({peer})=>{
    const first=await roster(peer,both);
    return roster(peer,both,first.time);
  }));
  a.peer.close();
  const refilled=await roster(b.peer,[echo],before.time);
  assert.equal(refilled.round,before.round);
  assert.equal(refilled.players.find(p=>p.id===a.id).bot,true);
  const c=await connect(next.join,'map=spire&mode=tdm&style=0&name=Ash');
  assert.notEqual(c.id,b.id);
  const reunited=[echo,[c.id,'Ash',0]];
  for(const peer of [b.peer,c.peer]){
    const state=await roster(peer,reunited,refilled.time);
    assert.equal(state.round,before.round);
  }
});
