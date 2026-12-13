import test from 'node:test';
import assert from 'node:assert/strict';
import {readSettings, defaults, stick} from '../public/preferences.js';

const storage=(options,legacy)=>({
  getItem:key=>key==='twin-spire-options' ? options : legacy
});

test('old mute and system motion preferences are respected on first run',()=>{
  assert.deepEqual(readSettings(storage(null,'off'),true),{...defaults(true),volume:0});
  assert.equal(readSettings(storage('{"volume":65}','off'),true).volume,65);
});
test('existing profiles get Key calls and can save a separate announcer preference',()=>{
  for (const announcer of [undefined,'invalid','Off','Full','Key calls']) {
    const saved=readSettings(storage(JSON.stringify({volume:55,announcer})),false);
    assert.equal(saved.volume,55);
    assert.equal(saved.announcer,['Off','Full'].includes(announcer)?announcer:'Key calls');
  }
});
test('unavailable or corrupt browser storage keeps the game usable',()=>{
  assert.deepEqual(readSettings(undefined,false),defaults(false));
  assert.deepEqual(readSettings(storage('null'),false),defaults(false));
  assert.deepEqual(readSettings(storage('{'),true),defaults(true));
});
test('invalid saved values are isolated from valid preferences',()=>{
  const options=JSON.stringify({quality:'Ultra',reticle:'Mint',size:'Large',volume:110,
    feed:'Off',sensitivity:'150',stick:1,motion:'On'});
  assert.deepEqual(readSettings(storage(options),false),
    {...defaults(false),reticle:'Mint',size:'Large',feed:'Off',motion:'On'});
});
test('analog input ignores drift, retains fine aiming and reaches full speed',()=>{
  for (const drift of [0,.05,-.08,.18,undefined]) assert.equal(Math.abs(stick(drift)),0);
  assert.ok(stick(.5)>0&&stick(.5)<.5);
  assert.equal(stick(-.5),-stick(.5));
  assert.ok(Math.abs(stick(1)-1)<1e-8);
});
