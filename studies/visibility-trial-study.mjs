// V0.1G lab: independent par visibility and Hold settings. Uses shipped lab code.
import assert from 'node:assert/strict';
import {scoreHand,createDeck} from '../engine.mjs';
import {newTrialHole,trialAct,trialActions,chooseTrial,holdsUsed} from '../lab-trials.mjs';
const N=1000,BASE=29010000,pairs=[['basic','basic'],['patient','basic'],['patient','patient']];
const count=()=>({n:0,turns:0,win:0,halve:0,loss:0,cap:0,finalHidden:0,holdHoles:0,bothHold:0,holds:[0,0],dots:[0,0],changedFromPar4:0,changedFromHoldOff:0});
const expected=createDeck().map(c=>c.id).sort().join(',');
const results={};let holes=0;
function simulate(seed,starter,par,holdOnce,styles,s){
 const g=newTrialHole({seed,starter,par,holdOnce,ruleset:'arnie'});
 let hidden=0;
 while(g.phase!=='ended'){
  const a=chooseTrial(g,styles[g.active]);
  assert(trialActions(g).some(b=>a.type===b.type&&a.index===b.index&&a.source===b.source));
  if(a.type!=='draw')hidden=g.players.flatMap(p=>p.slots).filter(s=>!s.revealed).length-(a.type!=='hold'&&!g.players[g.active].slots[a.index].revealed?1:0);
  trialAct(g,a);
 }
 const net=g.results[0].total-g.results[1].total,sign=Math.sign(net),h=g.players.map((_,i)=>holdsUsed(g,i));
 assert(g.players.every(p=>p.turns<=8));assert(h.every(x=>x<=(holdOnce?1:0)));
 assert.equal([...g.stock,...g.discard,...g.players.flatMap(p=>p.slots.map(s=>s.card))].map(c=>c.id).sort().join(','),expected);
 for(let i=0;i<2;i++){assert.deepEqual(g.results[i],scoreHand(g.players[i].slots.map(s=>s.card),'arnie'));s.holds[i]+=h[i];s.dots[i]+=g.results[i].total;}
 s.n++;s.turns+=g.players.reduce((a,p)=>a+p.turns,0);s[sign>0?'win':sign<0?'loss':'halve']++;
 s.cap+=g.reason==='turn-limit'?1:0;s.finalHidden+=hidden>0?1:0;s.holdHoles+=h.some(x=>x)?1:0;s.bothHold+=h.every(x=>x)?1:0;holes++;return sign;
}
for(const styles of pairs){
 const key=styles.join('-vs-'),r=results[key]={};
 for(const par of [3,4,5])for(const hold of [false,true])r[par+'-'+hold]=count();
 for(let i=0;i<N;i++){
  const signs={};
  for(const par of [3,4,5])for(const hold of [false,true]){const k=par+'-'+hold;signs[k]=simulate(BASE+i,i%2,par,hold,styles,r[k]);}
  for(const par of [3,4,5])for(const hold of [false,true]){const k=par+'-'+hold;r[k].changedFromPar4+=signs[k]!==signs['4-'+hold]?1:0;r[k].changedFromHoldOff+=signs[k]!==signs[par+'-false']?1:0;}
 }
 console.error(key+' '+holes);
}
console.log(JSON.stringify({N,BASE,holes,results},null,2));
