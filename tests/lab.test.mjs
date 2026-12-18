import test from 'node:test';
import assert from 'node:assert/strict';
import {newHole,seededRng,legalActions,act,computerMove,scoreHand} from '../engine.mjs';
import {choose,PROFILES,playLabTurn} from '../lab-strategies.mjs';
function play(seed,profile,starter){
 const g=newHole({rng:seededRng(seed),starter});
 while(g.phase!=='ended'){
  const style=g.active===1?profile:'basic';
  for(let i=0;i<2;i++){
   const a=choose(g,style);
   assert(legalActions(g).some(x=>JSON.stringify(x)===JSON.stringify(a)));
   act(g,a);
  }
 }
 assert(g.history.length<=16);
 const ids=[...g.stock,...g.discard,...g.players.flatMap(p=>p.slots.map(s=>s.card))].map(c=>c.id);
 assert.equal(ids.length,72);assert.equal(new Set(ids).size,72);
 for(let i=0;i<2;i++)assert.deepEqual(g.results[i],scoreHand(g.players[i].slots.map(s=>s.card)));
 return g;
}
test('all five lab profiles stay legal and deterministic across 500 seeded holes',()=>{
 for(const profile of Object.keys(PROFILES))for(let i=0;i<50;i++){
  const a=play(i,profile,i%2),b=play(i,profile,i%2); assert.deepEqual(a,b);
 }
});
test('standard lab policy is exactly the existing computerMove',()=>{
 for(let seed=0;seed<50;seed++){
  const g=newHole({rng:seededRng(seed)});
  while(g.phase!=='ended'){const a=choose(g,'basic');assert.deepEqual(a,computerMove(g));act(g,a);}
 }
});
test('changing hidden cards or stock order cannot change a profile decision',()=>{
 for(let seed=0;seed<40;seed++){
  const g=newHole({rng:seededRng(seed)});
  while(g.phase!=='ended'){
   const other=structuredClone(g);
   const hidden=other.players.flatMap(p=>p.slots.filter(s=>!s.revealed));
   const pool=[...other.stock,...hidden.map(s=>s.card)].reverse();
   other.stock=pool.splice(0,other.stock.length);hidden.forEach((s,i)=>s.card=pool[i]);
   for(const profile of Object.keys(PROFILES))assert.deepEqual(choose(g,profile),choose(other,profile));
   act(g,choose(g,'patient'));
  }
 }
});
test('lab turn wrapper produces same actions as direct planner',()=>{
 const a=newHole({rng:seededRng(101)}),b=structuredClone(a);
 playLabTurn(a,'patient');act(b,choose(b,'patient'));act(b,choose(b,'patient'));assert.deepEqual(a,b);
});
