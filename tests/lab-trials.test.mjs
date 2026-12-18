import test from 'node:test';
import assert from 'node:assert/strict';
import {newHole,seededRng,act,legalActions,scoreHand,createDeck,revealCount,topDiscard} from '../engine.mjs';
import {choose,PROFILES} from '../lab-strategies.mjs';
import {newTrialHole,holdsUsed,canHold,trialActions,trialAct,chooseTrial,playTrialTurn,PAR_REVEALS} from '../lab-trials.mjs';
import {comparisonKey,saveComparison,trialRows,recordCompletedHole,feedbackText} from '../lab-review.mjs';
const setup={seed:16,starter:0,profile:'basic',ruleset:'arnie',par:4,holdOnce:true};
const ids=g=>[...g.stock,...g.discard,...g.players.flatMap(p=>p.slots.map(s=>s.card)),...(g.pending?[g.pending]:[])].map(c=>c.id).sort();
const full=createDeck().map(c=>c.id).sort();
const pick=(g,type)=>trialActions(g).find(a=>a.type===type);
test('par trial holds physical deal fixed, nests revealed masks and preserves ordinary Par 4',()=>{
 for(let seed=0;seed<150;seed++)for(const starter of [0,1]){
  const base=newHole({starter,ruleset:'arnie',rng:seededRng(seed)}),variants=[3,4,5].map(par=>newTrialHole({...setup,seed,starter,par}));
  for(const [i,g] of variants.entries()){
   assert.equal(g.maxTurns,8);assert.deepEqual(g.stock,base.stock);assert.deepEqual(g.discard,base.discard);
   assert.deepEqual(g.players.map(p=>p.slots.map(s=>s.card)),base.players.map(p=>p.slots.map(s=>s.card)));
   assert.deepEqual(g.players.map(revealCount),Array(2).fill(PAR_REVEALS[[3,4,5][i]]));
  }
  for(let p=0;p<2;p++)for(let i=0;i<6;i++){
   if(variants[2].players[p].slots[i].revealed)assert(variants[1].players[p].slots[i].revealed);
   if(variants[1].players[p].slots[i].revealed)assert(variants[0].players[p].slots[i].revealed);
  }
  const {trial,...ordinary}=variants[1];assert.deepEqual(ordinary,base);
 }
});
test('Hold leaves every slot unchanged, flips drawn card to Active Pile, spends exactly one turn and one use per player',()=>{
 const g=newTrialHole(setup),before=structuredClone(g.players[0].slots);
 assert(!canHold(g));trialAct(g,{type:'draw',source:'stock'});const card=g.pending;assert(canHold(g));assert(!legalActions(g).some(a=>a.type==='hold'));
 trialAct(g,{type:'hold'});assert.deepEqual(g.players[0].slots,before);assert.equal(g.players[0].turns,1);assert.equal(topDiscard(g),card);assert.equal(g.pending,null);assert.equal(g.active,1);assert.equal(holdsUsed(g,0),1);assert.deepEqual(ids(g),full);
 trialAct(g,{type:'draw',source:'stock'});assert(canHold(g));trialAct(g,{type:'hold'});assert.equal(holdsUsed(g,1),1);
 trialAct(g,{type:'draw',source:'stock'});assert(!canHold(g));assert.throws(()=>trialAct(g,{type:'hold'}));
 const reset=newTrialHole(setup);trialAct(reset,{type:'draw',source:'stock'});assert(canHold(reset));
});
test('no Hold on Active Pile, when disabled, on final reply, or last nominal turn',()=>{
 let g=newTrialHole(setup);trialAct(g,{type:'draw',source:'discard'});assert(!canHold(g));assert.throws(()=>trialAct(g,{type:'hold'}));
 g=newTrialHole({...setup,holdOnce:false});trialAct(g,{type:'draw',source:'stock'});assert(!canHold(g));
 g=newTrialHole(setup);g.players[0].turns=7;trialAct(g,{type:'draw',source:'stock'});assert(!canHold(g));
 g=newTrialHole(setup);g.finisher=1;g.players[1].slots.forEach(s=>s.revealed=true);trialAct(g,{type:'draw',source:'stock'});assert(!canHold(g));assert.throws(()=>trialAct(g,{type:'hold'}));trialAct(g,pick(g,'reject'));assert.equal(g.phase,'ended');
});
test('opponent can take the held card and a Hold cannot end or delay a final reply',()=>{
 const g=newTrialHole(setup);trialAct(g,{type:'draw',source:'stock'});const held=g.pending;
 trialAct(g,{type:'hold'});trialAct(g,{type:'draw',source:'discard'});assert.equal(g.pending,held);
 trialAct(g,{type:'swap',index:0});assert.equal(g.players[1].slots[0].card,held);
 assert.equal(g.players[1].turns,1);assert.equal(g.active,0);assert.deepEqual(ids(g),full);
});
test('when Hold is disabled, all existing policies and legal actions are exactly preserved',()=>{
 for(let i=0;i<60;i++){
  const g=newTrialHole({...setup,seed:i,holdOnce:false,par:i%3+3});
  while(g.phase!=='ended'){
   for(const profile of Object.keys(PROFILES))assert.deepEqual(chooseTrial(g,profile),choose(g,profile));
   assert.deepEqual(trialActions(g),legalActions(g));trialAct(g,chooseTrial(g,'patient'));
  }
 }
});
test('all six trials and all five profiles complete 1,500 legal seeded holes, conserve cards and do not use hidden information',()=>{
 let holdCount=0,byPar={};
 for(const par of [3,4,5])for(const holdOnce of [false,true])for(const profile of Object.keys(PROFILES))for(let seed=0;seed<50;seed++){
  const g=newTrialHole({...setup,seed,starter:seed%2,par,holdOnce});
  while(g.phase!=='ended'){
   const p=g.active,style=p?profile:'patient',a=chooseTrial(g,style);
   assert(trialActions(g).some(x=>JSON.stringify(x)===JSON.stringify(a)));
   if(seed===0){
    const clone=structuredClone(g),hidden=clone.players.flatMap(q=>q.slots.filter(s=>!s.revealed)),pool=[...clone.stock,...hidden.map(s=>s.card)].reverse();clone.stock=pool.splice(0,clone.stock.length);hidden.forEach((s,i)=>s.card=pool[i]);
    assert.deepEqual(chooseTrial(clone,style),a);
   }
   const last=g.finisher!==null;trialAct(g,a);
   if(last&&a.type!=='draw')assert.equal(g.phase,'ended');
  }
  assert.deepEqual(ids(g),full);assert(g.players.every(p=>p.turns<=8));assert(g.history.length<=16);
  for(let p=0;p<2;p++){assert(holdsUsed(g,p)<=(holdOnce?1:0));assert.deepEqual(g.results[p],scoreHand(g.players[p].slots.map(s=>s.card),'arnie'));}
  holdCount+=holdsUsed(g,0)+holdsUsed(g,1);byPar[par]=(byPar[par]||0)+1;
 }
 assert(holdCount>0);console.log({trials:1500,holdCount,byPar});
});
test('same-deal review never mixes par, Hold, catalogue, seed, starter or profile',()=>{
 const store=new Map();
 for(const par of [3,4,5])for(const holdOnce of [false,true]){
  const settings={...setup,par,holdOnce},g=newTrialHole(settings);
  while(g.phase!=='ended')playTrialTurn(g,'basic');saveComparison(store,settings,g,false);
  assert.equal(trialRows(store,settings).length,store.size);
  assert.throws(()=>recordCompletedHole(g,{...settings,par:par===3?4:3},false));
  assert.throws(()=>recordCompletedHole(g,{...settings,holdOnce:!holdOnce},false));
 }
 assert.equal(store.size,6);assert.equal(trialRows(store,{...setup,ruleset:'classic'}).length,0);
 assert.equal(trialRows(store,{...setup,seed:17}).length,0);assert.equal(trialRows(store,{...setup,profile:'patient'}).length,0);
 assert.match(feedbackText(setup,store.get(comparisonKey(setup)),'Standard'),/Par 4 · Hold once/);
});
