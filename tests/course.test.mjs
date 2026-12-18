import test from 'node:test';
import assert from 'node:assert/strict';
import {act,legalActions,newHole,createDeck,seededRng,revealCount,scoreHand,topDiscard,computerMove} from '../engine.mjs';
import {COURSE_ID,COURSE_PAR,COURSE_PARS,PAR_REVEALS,newCourseVariant,canHold,variantAct,variantActions,holdsUsed,playCourseTurn} from '../course-rules.mjs';
import {createMatch,currentHole,advanceMatch,matchStatus,serializeMatch,restoreMatch,scorecardRows} from '../match.mjs';
import {chooseTrial,playTrialTurn} from '../lab-course-trials.mjs';
import {PROFILES} from '../lab-strategies.mjs';
const keys=g=>[...g.stock,...g.discard,...g.players.flatMap(p=>p.slots.map(s=>s.card)),...(g.pending?[g.pending]:[])].map(c=>c.id).sort();
const full=createDeck().map(c=>c.id).sort();
const draw=(g,source='stock')=>variantAct(g,{type:'draw',source});
const reveal=g=>variantAct(g,legalActions(g).find(a=>a.type==='reject'));
const stay=g=>variantAct(g,{type:'swap',index:g.players[g.active].slots.findIndex(s=>s.revealed)});
function reachFive(g){
 while(revealCount(g.players[0])<5){
  draw(g);reveal(g);draw(g);stay(g);
 }
 assert.equal(g.active,0);assert.equal(g.finisher,null);
}
test('par 36 course has two par 3s, five par 4s, two par 5s; unchanged deck and nested visibility',()=>{
 assert.equal(COURSE_PAR,36);
 assert.deepEqual(COURSE_PARS,[4,4,3,5,4,4,3,5,4]);
 for(let seed=0;seed<100;seed++){
  const base=newHole({rng:seededRng(seed),ruleset:'arnie'});
  const states=[3,4,5].map(par=>newCourseVariant({seed,par}));
  for(const [i,g] of states.entries()){
   assert.equal(g.maxTurns,8);assert.deepEqual(g.stock,base.stock);assert.deepEqual(g.discard,base.discard);
   assert.deepEqual(g.players.map(p=>p.slots.map(s=>s.card)),base.players.map(p=>p.slots.map(s=>s.card)));
   assert.deepEqual(g.players.map(revealCount),Array(2).fill(PAR_REVEALS[[3,4,5][i]]));
   assert.deepEqual(keys(g),full);
  }
  const {trial,...same}=states[1];assert.deepEqual(same,base);
 }
});
test('hold only at five revealed, on stock; one per seat, hand unchanged, public discard and same turn cap',()=>{
 const g=newCourseVariant({seed:101,par:3});
 draw(g);assert(!canHold(g));assert.throws(()=>variantAct(g,{type:'hold'}));reveal(g);
 draw(g);reveal(g);draw(g);reveal(g);draw(g);reveal(g);
 assert.deepEqual(g.players.map(revealCount),[5,5]);
 const slots=structuredClone(g.players[0].slots),turns=g.players[0].turns;
 draw(g);assert(canHold(g));const held=g.pending;variantAct(g,{type:'hold'});
 assert.deepEqual(g.players[0].slots,slots);assert.equal(holdsUsed(g,0),1);assert.equal(g.players[0].turns,turns+1);assert.equal(topDiscard(g),held);assert.equal(g.active,1);assert.deepEqual(keys(g),full);
 draw(g);assert(canHold(g));variantAct(g,{type:'hold'});assert.equal(holdsUsed(g,1),1);
 draw(g);assert(!canHold(g));assert.throws(()=>variantAct(g,{type:'hold'}));reveal(g);
 assert.equal(g.finisher,0);draw(g);assert(!canHold(g));reveal(g);assert.equal(g.phase,'ended');assert.deepEqual(keys(g),full);
});
test('five revealed is necessary but not sufficient: no Hold on Active Pile, final reply, turn 8, or disabled',()=>{
 for(const condition of ['discard','final','turn8','off']){
  const g=newCourseVariant({seed:101,par:4,holdOnce:condition!=='off'});reachFive(g);
  if(condition==='final'){g.finisher=1;g.players[1].slots.forEach(s=>s.revealed=true);}
  if(condition==='turn8')g.players[0].turns=7;
  draw(g,condition==='discard'?'discard':'stock');
  assert(!canHold(g));assert(!variantActions(g).some(a=>a.type==='hold'));assert.throws(()=>variantAct(g,{type:'hold'}));
 }
});
test('v4 replays legal Hold, pending draw and Active Pile exactly; rejects illegal holds and incompatible courses',()=>{
 const m=createMatch({course:COURSE_ID,seed:101,opening:0}),g=currentHole(m);
 for(const source of ['stock','discard']){
  const fresh=createMatch({course:COURSE_ID,seed:101,opening:0});draw(currentHole(fresh),source);
  assert.deepEqual(restoreMatch(serializeMatch(fresh)),fresh);
 }
 reachFive(g);draw(g);assert(canHold(g));assert.deepEqual(restoreMatch(serializeMatch(m)),m);
 variantAct(g,{type:'hold'});const raw=serializeMatch(m);assert.equal(JSON.parse(raw).version,4);assert.deepEqual(restoreMatch(raw),m);assert.equal(serializeMatch(restoreMatch(raw)),raw);
 const saved=JSON.parse(raw);
 for(const changes of [{course:'unknown'},{course:null},{length:6},{ruleset:'classic'},{version:2}]){
  assert.throws(()=>restoreMatch(JSON.stringify({...saved,...changes})));
 }
 const illegal=structuredClone(saved);illegal.holes[0].moves[0]={type:'hold',source:'stock'};assert.throws(()=>restoreMatch(JSON.stringify(illegal)));
 const indexed=structuredClone(saved);indexed.holes[0].moves.at(-1).index=1;assert.throws(()=>restoreMatch(JSON.stringify(indexed)));
 const active=structuredClone(saved);active.holes[0].moves.at(-1).source='discard';assert.throws(()=>restoreMatch(JSON.stringify(active)));
 for(const length of [3,6])assert.throws(()=>createMatch({course:COURSE_ID,length}));
});
test('legacy v1/2/3 saves retain original visibility, scoring and format; no Hold',()=>{
 for(const header of [{version:1},{version:2,ruleset:'arnie'},{version:3,length:3,ruleset:'arnie'},{version:3,length:6,ruleset:'arnie'}]){
  const raw=JSON.stringify({...header,opening:0,holes:[{seed:16,moves:[],pending:'stock'}]});
  const m=restoreMatch(raw),g=currentHole(m);assert.equal(revealCount(g.players[0]),2);assert(!g.trial);assert(!canHold(g));assert.equal(serializeMatch(m),raw);
 }
});
test('400 complete course matches replay exactly, conserve cards, score correctly and alternate starters',()=>{
 const stats={matches:400,holes:0,early:0,halved:0,holds:0,byPar:{}};
 for(let seed=0;seed<400;seed++){
  const opening=seed%2,rng=seededRng(20261218+seed);let m=createMatch({course:COURSE_ID,opening,rng});
  for(;;){
   const g=currentHole(m),par=COURSE_PARS[m.holes.length-1];
   assert.deepEqual(g.players.map(revealCount),Array(2).fill(PAR_REVEALS[par]));assert.equal(g.starter,opening^((m.holes.length-1)%2));
   while(g.phase!=='ended')playCourseTurn(g);
   assert.deepEqual(keys(g),full);assert(g.players.every(p=>p.turns<=8));assert.equal(g.ruleset,'arnie');
   for(let p=0;p<2;p++){assert(holdsUsed(g,p)<=1);assert.deepEqual(g.results[p],scoreHand(g.players[p].slots.map(s=>s.card),'arnie'));}
   const holdCount=holdsUsed(g,0)+holdsUsed(g,1);stats.holds+=holdCount;stats.holes++;
   const row=stats.byPar[par]??={holes:0,turns:0,holds:0};row.holes++;row.turns+=g.players.reduce((a,p)=>a+p.turns,0);row.holds+=holdCount;
   const r=restoreMatch(serializeMatch(m));assert.deepEqual(r,m);const s=matchStatus(r);assert.equal(s.rows.length+s.remaining,9);assert.equal(s.lead,s.won-s.lost);
   assert.deepEqual(scorecardRows(r).map(r=>r.par),COURSE_PARS);
   if(s.complete){stats.early+=s.remaining>0;stats.halved+=s.winner===null;assert.throws(()=>advanceMatch(r));break;}
   m=advanceMatch(r,{rng});
  }
 }
 assert(stats.holds>0&&stats.early>0&&stats.halved>0);console.log(JSON.stringify(stats));
});
test('current lab profiles use only legal final-card Holds and finish all 600 seeded trials',()=>{
 let holds=0;
 for(const par of [3,4,5])for(const holdOnce of [true,false])for(const profile of Object.keys(PROFILES))for(let seed=0;seed<20;seed++){
  const g=newCourseVariant({seed,par,holdOnce,starter:seed%2});
  while(g.phase!=='ended'){
   const a=chooseTrial(g,g.active?profile:'patient');
   assert(variantActions(g).some(x=>JSON.stringify(x)===JSON.stringify(a)));
   if(a.type==='hold'){assert(canHold(g));assert.equal(revealCount(g.players[g.active]),5);holds++;}
   variantAct(g,a);
  }
  assert.deepEqual(keys(g),full);assert(g.players.every(p=>p.turns<=8));assert(g.players.every((_,p)=>holdsUsed(g,p)<=(holdOnce?1:0)));
 }
 assert(holds>0);console.log({trials:600,holds});
});
