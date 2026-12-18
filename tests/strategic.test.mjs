import test from 'node:test';
import assert from 'node:assert/strict';
import {scoreHand} from '../engine.mjs';
import {newCourseVariant,variantActions,variantAct,canHold,holdsUsed} from '../course-rules.mjs';
import {chooseTrial as oldChoose} from '../lab-course-trials.mjs';
import {PROFILES as oldProfiles} from '../lab-strategies.mjs';
import {chooseTrial,PROFILES} from '../lab-intelligence.mjs';
import {chooseStrategic,publicSituation,choosePublic} from '../strategic-policy.mjs';
import {researchDefend} from './fixtures/v01i-defense-reference.mjs';
test('Strategic TIP is additive; all old profiles delegate unchanged',()=>{
 assert.deepEqual(Object.keys(PROFILES),[...Object.keys(oldProfiles),'strategic']);
 assert.equal(PROFILES.strategic,'Strategic TIP');
 for(const seed of [0,16,37,101,1141]){
  const g=newCourseVariant({seed,par:4,holdOnce:true});
  for(let i=0;i<32&&g.phase!=='ended';i++){
   for(const profile of Object.keys(oldProfiles))assert.deepEqual(chooseTrial(g,profile),oldChoose(g,profile));
   variantAct(g,oldChoose(g,'basic'));
  }
 }
});
test('360 seeded holes: legal, deterministic, public-only, with exact research parity in Arnie',()=>{
 const seen=new Set();let decisions=0;
 for(const ruleset of ['classic','arnie'])for(const par of [3,4,5])for(const holdOnce of [false,true])for(let seed=0;seed<30;seed++){
  const g=newCourseVariant({seed,starter:seed%2,ruleset,par,holdOnce});
  let count=0;
  while(g.phase!=='ended'){
   assert.ok(++count<=32);
   const strategic=g.active===1;
   const before=JSON.stringify(g);
   const a=chooseTrial(g,strategic?'strategic':'basic');
   assert.ok(variantActions(g).some(x=>x.type===a.type&&x.source===a.source&&x.index===a.index),JSON.stringify(a));
   if(strategic){
    decisions++;seen.add(a.type==='draw'?a.source:a.type);
    assert.deepEqual(a,chooseStrategic(g));assert.deepEqual(a,choosePublic(publicSituation(g)));
    if(ruleset==='arnie')assert.deepEqual(a,researchDefend(g));
    const masked=JSON.parse(before);
    for(const p of masked.players)for(const s of p.slots)if(!s.revealed)Object.defineProperty(s,'card',{get(){throw Error('Hidden card accessed');}});
    masked.stock={length:g.stock.length};
    assert.deepEqual(chooseStrategic(masked),a);
    assert.equal(JSON.stringify(g),before);
    if(a.type==='hold')assert.ok(canHold(g));
   }
   variantAct(g,a);
  }
  const cards=[...g.stock,...g.discard,...g.players.flatMap(p=>p.slots.map(s=>s.card))];
  assert.equal(cards.length,72);assert.equal(new Set(cards.map(c=>c.id)).size,72);
  for(let i=0;i<2;i++){
   assert.ok(g.players[i].turns<=8);assert.ok(holdsUsed(g,i)<=(holdOnce?1:0));
   assert.equal(g.results[i].total,scoreHand(g.players[i].slots.map(s=>s.card),ruleset).total);
  }
  assert.equal(chooseStrategic(g),null);
 }
 assert.ok(decisions>2500);for(const type of ['stock','discard','swap','reject'])assert.ok(seen.has(type),type);
 console.log('Strategic TIP decisions: '+decisions+'; actions: '+[...seen].join(', '));
});
