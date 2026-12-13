import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';

test('dedicated bot worker starts, simulates and accepts commands in each arena and mode',async t=>{
  const moduleURL=new URL('../public/match-worker.js',import.meta.url);
  const worker=await readFile(moduleURL,'utf8');
  const source=worker.replace("'/game/match.js'",JSON.stringify(new URL('../game/match.js',import.meta.url).href));
  const setup=await import('data:text/javascript;base64,'+Buffer.from('export default function setup(self,performance,setInterval){'+
    source.split('\n').slice(1).join('\n')+'}\n'+source.split('\n')[0]).toString('base64'));
  for(const map of ['spire','reactor'])for(const mode of ['ctf','dm','tdm']){
    let now=0,advance;
    const packets=[];
    const self={postMessage:s=>packets.push(JSON.parse(s))};
    setup.default(self,{now:()=>now},cb=>{advance=cb;});
    self.onmessage({data:'?room=PRACTICE&map='+map+'&mode='+mode+'&style=2&difficulty=hard&name=Pilot'});
    assert.equal(packets[0].type,'welcome');
    const {id}=packets[0];
    const tick=()=>{now+=17;advance();};
    for(let i=0;i<185;i++)tick();
    self.onmessage({data:JSON.stringify({type:'input',forward:1,seq:72,fire:true})});
    for(let i=0;i<10;i++)tick();
    const s=packets.at(-1).state;
    assert.equal(s.players[id].ack,72);
    assert.equal(s.players[id].style,2);
    assert.equal(s.players.length,8);
    assert.equal(s.map,map);
    assert.equal(s.mode,mode);
    assert.equal(s.difficulty,'hard');
    assert.equal(s.countdown,0);
  }
});
