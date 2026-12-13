import test from 'node:test';
import assert from 'node:assert/strict';
import {Match} from '../game/match.js';
import {CallFeed, Announcer, lineFor} from '../public/announcer.js';
import {calls, cues} from '../public/cues.js';
import {stands} from '../shared/arena.js';
import {RESPAWN_SECONDS} from '../shared/rules.js';

const tick = 1/60;
const events = match => match.calls.map(c=>c.kind);
function room() {
  const m = new Match(42);
  for (let i=0;i<8;i++) m.join('Pilot '+i);
  return m;
}

test('countdown freezes play, late joiners hear just the current number, repeated snapshots are silent',()=>{
  const m=room(),p=m.players[0],feed=new CallFeed();
  const startZ=p.z;
  assert.deepEqual(feed.read(m.snapshot(),p,true),['three']);
  m.input(0,{forward:1,fire:true});
  for(const key of ['two','one','start']){
    m.step(1);
    assert.deepEqual(feed.read(m.snapshot(),p),[key]);
    assert.deepEqual(feed.read(m.snapshot(),p),[]);
    assert.deepEqual(new CallFeed().read(m.snapshot(),p,true),[key]);
  }
  assert.equal(p.z,startZ);
  assert.equal(m.clock,180);
  m.step(1);
  assert.deepEqual(new CallFeed().read(m.snapshot(),p,true),[]);
});

test('one first blood and a private headshot for a lethal precision hit, none for torso or splash',()=>{
  const m=room();
  m.step(3.3);
  const p=m.players[0], enemy=m.players[4];
  Object.assign(p,{x:0,y:0,z:31});
  Object.assign(enemy,{x:0,y:0,z:27});
  m.input(0,{yaw:0,fire:true});
  m.step(.1);
  assert.ok(!events(m).includes('headshot'));
  m.step(.55);
  assert.equal(enemy.alive,false);
  assert.deepEqual(events(m).slice(-2),['blood','headshot']);
  const last=m.calls.at(-1);
  assert.equal(lineFor(last,p),'headshot');
  assert.equal(lineFor(last,enemy),null);
  Object.assign(m.players[5],{x:0,y:0,z:27,hp:30});
  m.input(0,{yaw:0,pitch:-.18,fire:true});
  m.step(.42);
  assert.equal(m.players[5].alive,false);
  m.damage(m.players[6],p,100);
  assert.equal(events(m).filter(x=>x==='blood').length,1);
  assert.equal(events(m).filter(x=>x==='headshot').length,1);
});

test('chains, spree thresholds and death resets are independent',()=>{
  const m=room(),p=m.players[0];
  m.step(3.3);
  for(let i=0;i<20;i++){
    const victim=m.players[4+i%4];
    m.damage(victim,p,100);
    // Cycle through four opponents inside the three-second chain window.
    m.step((RESPAWN_SECONDS + .4) / 4);
    if (i===1) assert.ok(events(m).includes('doubleKill'));
    if (i===2) assert.ok(events(m).includes('tripleKill'));
    if (i===3) assert.ok(events(m).includes('quadKill'));
    if (i===4) assert.ok(events(m).includes('pentaKill'));
    if (i>=5) assert.ok(events(m).includes('annihilation'));
    if (i%5===4) assert.ok(events(m).includes(['spree','rampage','dominating','unstoppable'][Math.floor(i/5)]));
  }
  m.step(3.1);
  m.damage(m.players[4],p,100);
  assert.equal(p.chain,1);
  assert.equal(p.spree,21);
  m.damage(p,p,100);
  m.step(RESPAWN_SECONDS);
  assert.equal(p.chain,0);
  assert.equal(p.spree,0);
});

test('a flag can drop and return on the same tick, with one accurate call per transition',()=>{
  const m=room(),p=m.players[0],enemy=m.players[4];
  m.step(3.3);
  const feed=new CallFeed();
  feed.read(m.snapshot(),p,true);
  Object.assign(p,stands[1]);m.step(tick);
  Object.assign(p,{x:0,y:0,z:-41});Object.assign(enemy,{x:0,y:0,z:-41});
  m.damage(p,null,100);
  m.step(tick);
  assert.deepEqual(feed.read(m.snapshot(),p),['theirTaken','theirDropped','theirReturned']);
  assert.deepEqual(m.calls.filter(c=>c.flag===1).map(c=>lineFor(c,enemy)),['ourTaken','ourDropped','ourReturned']);
  m.step(RESPAWN_SECONDS);
  Object.assign(p,stands[1]);m.step(tick);
  Object.assign(p,stands[0]);m.step(tick);
  assert.deepEqual(feed.read(m.snapshot(),p),['theirTaken','theirCaptured','lead']);
  assert.deepEqual(m.calls.slice(-2).map(c=>lineFor(c,enemy)),['ourCaptured','behind']);
});

test('warnings once, sudden death on ties and team-specific result at the next capture',()=>{
  const m=room();
  m.step(3);
  for (const [seconds,name] of [[60,'minute'],[30,'thirty'],[10,'ten'],[0,'overtime']]){
    m.step(m.clock-seconds);
    m.step(.02);
    assert.equal(events(m).filter(k=>k===name).length,1);
  }
  assert.equal(m.overtime,true);
  Object.assign(m.players[0],stands[1]);m.step(tick);
  Object.assign(m.players[0],stands[0]);m.step(tick);
  assert.equal(m.winner,0);
  assert.equal(lineFor(m.calls.at(-1),m.players[0]),'win');
  assert.equal(lineFor(m.calls.at(-1),m.players[4]),'loss');
  m.step(10.1);
  assert.equal(m.clock,180);
  assert.equal(m.overtime,false);
  assert.equal(m.firstBlood,false);
  assert.deepEqual(events(m),['three']);
  m.step(3);
  m.score=[1,2];m.clock=tick;
  m.step(tick);
  assert.equal(m.winner,1);
});

function recording() {
  const played=[];
  const q=new Announcer((key,done)=>{played.push(key);done();});
  return {q,played};
}

test('Key calls keeps the start, one medal per burst and a single decisive result',()=>{
  const {q,played}=recording();
  for (const [time,key] of ['three','two','one','start'].entries()) q.enqueue([key],time);
  q.enqueue(['blood','headshot','lead'],8);
  q.enqueue(['headshot','lead'],9);
  q.enqueue(['doubleKill','headshot','tripleKill'],17);
  q.enqueue(['quadKill','spree','headshot'],25);
  q.enqueue(['minute'],40);
  q.enqueue(['thirty'],70);
  q.enqueue(['ten'],90);
  q.enqueue(['overtime'],100);
  q.enqueue(['theirCaptured','win'],101);
  assert.deepEqual(played,['start','blood','tripleKill','spree','ten','overtime','win']);
});

test('short flag scrambles stay silent, sustained threats and scores get one call',()=>{
  const {q,played}=recording();
  q.enqueue(['ourTaken','ourDropped','ourReturned'],1);
  q.enqueue(['theirTaken','theirDropped','theirReturned'],2);
  q.enqueue(['ourTaken'],4);
  q.enqueue(['ourDropped'],4.6);
  q.enqueue(['ourTaken'],5);
  q.enqueue([],5.7);
  assert.deepEqual(played,[]);
  q.enqueue([],5.85);
  q.enqueue(['ourDropped','ourReturned'],6);
  q.enqueue(['ourTaken'],14);
  q.enqueue([],15);
  assert.deepEqual(played,['ourTaken']);
  q.enqueue(['ourCaptured','behind'],16);
  q.enqueue(['ourTaken'],25);
  q.enqueue([],26);
  q.enqueue(['theirCaptured','lead'],28);
  assert.deepEqual(played,['ourTaken','ourCaptured','ourTaken','theirCaptured']);
});

test('Key calls spaces repeated medals and lead changes and resets between rounds',()=>{
  const {q,played}=recording();
  q.enqueue(['headshot'],1);
  q.enqueue(['headshot'],10);
  q.enqueue(['lead'],12);
  q.enqueue(['behind'],21);
  q.enqueue(['lead'],22);
  q.enqueue(['headshot'],23);
  q.enqueue(['ourTaken'],32);
  q.enqueue([],36); // Old reports expire after a stall.
  q.enqueue(['lead'],37);
  assert.deepEqual(played,['headshot','lead','headshot','lead']);
  q.enqueue(['ourTaken'],43);
  q.clearPending();
  q.enqueue([],44);
  q.enqueue(['headshot'],45);
  assert.deepEqual(played.slice(-2),['lead','headshot']);
});

test('changing commentary drops queued reports, Off never replays events on re-enable',()=>{
  const played=[];
  let finish;
  const q=new Announcer((key,done)=>{played.push(key);finish=done;});
  q.setMode('Full');
  q.enqueue(['ourTaken','ourDropped','ourReturned'],1);
  q.setMode('Key calls');
  q.enqueue(['theirCaptured'],2);
  q.enqueue(['ourCaptured','loss'],2.5);
  assert.deepEqual(played,['ourTaken']);
  assert.equal(q.pending.length,1);
  finish();
  assert.deepEqual(played,['ourTaken','loss']);
  finish();
  q.enqueue(['ourTaken'],10);
  q.setMode('Off');
  q.enqueue(['theirCaptured','win'],11);
  q.setMode('Key calls');
  q.enqueue([],11.5);
  assert.deepEqual(played,['ourTaken','loss']);
  q.enqueue(['doubleKill'],12);
  assert.equal(played.at(-1),'doubleKill');
});

test('Full uses stable priority without interrupting a busy source',()=>{
  let release,active=false;
  const played=[];
  const q=new Announcer((key,done)=>{
    assert.equal(active,false);
    active=true;
    played.push(key);
    release=()=>{active=false;done();};
  });
  q.setMode('Full');
  q.enqueue(['ourTaken']);
  q.enqueue(['headshot','ourDropped','ourReturned']);
  q.enqueue(['blood','tripleKill']);
  assert.deepEqual(played,['ourTaken']);
  while(active)release();
  assert.deepEqual(played,['ourTaken','blood','tripleKill','headshot','ourDropped','ourReturned']);
  q.enqueue(['doubleKill','theirTaken','ourTaken']);
  q.enqueue(['theirCaptured','win']);
  while(active)release();
  assert.deepEqual(played.slice(6),['doubleKill','theirCaptured','win']);
  assert.equal(q.busy,false);
});

test('all recorded cues have a guard interval and every line has caption text',()=>{
  for(const bank of [cues,calls]){
    let end=-1;
    for(const [offset,length,label] of Object.values(bank)){
      assert.ok(offset-end>.10 && length>.1);
      if(bank===calls)assert.ok(label.length>2);
      end=offset+length;
    }
  }
  assert.equal(Object.keys(calls).length,31);
  assert.equal(Object.keys(cues).length,35);
});
