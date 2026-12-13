import test from 'node:test';
import assert from 'node:assert/strict';
import {frameBudget,highBudget} from '../public/art/frame-budget.js';

test('High recovers full detail on a capped 60 Hz display but never during respawn',()=>{
  const sample=highBudget();
  for(let i=0;i<40;i++)sample(1/50);
  const low=sample(0).scale;
  assert.ok(low<1);
  for(let i=0;i<480;i++)sample(1/60,false);
  assert.equal(sample(0).scale,low);
  for(let i=0;i<120;i++)sample(1/60);
  assert.equal(sample(0).scale,low);
  for(let i=0;i<420;i++)sample(1/60);
  assert.deepEqual(sample(0),{scale:1,overBudget:false});
});

test('High rejects startup stalls and confirms pressure at minimum scale before fallback',()=>{
  const sample=highBudget();
  for(let i=0;i<420;i++)sample(i%70===0?3:1/60);
  assert.equal(sample(0).scale,1);
  for(let i=0;i<34;i++)sample(1/30);
  assert.deepEqual(sample(0),{scale:.5,overBudget:false});
  for(let i=0;i<60;i++)sample(1/30);
  assert.deepEqual(sample(0),{scale:.5,overBudget:true});
});

test('High backs off when increasing resolution causes a second slowdown',()=>{
  const sample=highBudget();
  for(let i=0;i<40;i++)sample(1/50);
  const low=sample(0).scale;
  let frames=0;
  while(sample(0).scale===low&&frames++<300)sample(1/60);
  assert.ok(sample(0).scale>low);
  for(let i=0;i<40;i++)sample(1/50);
  const retry=sample(0).scale;
  for(let i=0;i<280;i++)sample(1/60);
  assert.equal(sample(0).scale,retry);
  for(let i=0;i<210;i++)sample(1/60);
  assert.ok(sample(0).scale>retry);
});

test('a steady display at 60 Hz gets sharper after sustained headroom',()=>{
  const budget=frameBudget();
  const initial=budget(0,0);
  for(let i=0;i<40;i++)assert.equal(budget(1/60,5),initial);
  for(let i=0;i<400;i++)budget(1/60,5);
  assert.equal(budget(0,0),1);
  assert.equal(budget(4,90),1);
});

test('pressure lowers render resolution quickly and isolated stalls do not cause resizing',()=>{
  const budget=frameBudget();
  const initial=budget(0,0);
  for(let i=0;i<60;i++)budget(i===14?.05:1/60,8);
  assert.equal(budget(0,0),initial);
  for(let i=0;i<10;i++)budget(1/40,16);
  assert.ok(budget(0,0)<initial);
  for(let i=0;i<100;i++)budget(1/30,20);
  assert.equal(budget(0,0),.44);
  for(let i=0;i<20;i++)budget(1/120,3);
  assert.equal(budget(0,0),.44);
});

test('time on a cached scene or a respawn screen never inflates the next live buffer',()=>{
  const budget=frameBudget();
  const initial=budget(0,0);
  for(let i=0;i<600;i++)assert.equal(budget(1/180,2,false),initial);
  for(let i=0;i<200;i++)budget(1/120,4,true);
  assert.ok(budget(0,0)>initial);
});

test('intermediate refresh rates recover detail only with sustained spare draw time',()=>{
  for(const hz of [75,90,100]){
    const budget=frameBudget();
    const initial=budget(0,0);
    for(let i=0;i<hz*2;i++)assert.equal(budget(1/hz,8),initial);
    for(let i=0;i<hz*2;i++)budget(1/hz,5);
    assert.ok(budget(0,0)>initial);
  }
});
