// Isolated research on par-based turn caps and Hold Once. Not imported by the game.
// Run from repo root: node studies/par-hold-study.mjs > studies/par-hold-results.json
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import * as original from '../engine.mjs';
import {choose as originalChoose} from '../lab-strategies.mjs';
const sourceURL=s=>'data:text/javascript;base64,'+Buffer.from(s).toString('base64');
function replaceOnce(src,from,to){
 assert.equal(src.split(from).length,2,'Expected exactly one research patch location');
 return src.replace(from,to);
}
// Load a temporary in-memory copy of the original engine. The only added legal
// action is Hold; original turn completion and scoring execute unchanged.
let engineSource=readFileSync(new URL('../engine.mjs',import.meta.url),'utf8');
engineSource=replaceOnce(engineSource,'export function legalActions(g) {',`export function holdAvailable(g) {
 return !!g.holdEnabled && g.phase!=='ended' && g.finisher===null &&
 g.players[g.active].turns<g.maxTurns-1 &&
 !g.history.some(m=>m.type==='hold'&&m.player===g.active);
}
export function legalActions(g) {`);
engineSource=replaceOnce(engineSource,"...(g.source==='stock'?slots.flatMap((s,index)=>s.revealed?[]:[{type:'reject',index}]):[])];","...(g.source==='stock'?slots.flatMap((s,index)=>s.revealed?[]:[{type:'reject',index}]):[]),...(g.source==='stock'&&holdAvailable(g)?[{type:'hold'}]:[])];");
engineSource=replaceOnce(engineSource,'  const slot=g.players[g.active].slots[action.index], incoming=g.pending,source=g.source;',`  if(action.type==='hold'){
    g.discard.push(g.pending);
    completeTurn(g,{type:'hold',source:'stock',outgoing:g.pending.type});
    return g;
  }
  const slot=g.players[g.active].slots[action.index], incoming=g.pending,source=g.source;`);
const engineURL=sourceURL(engineSource),E=await import(engineURL);
// Original lab decision policy; add an optional hold candidate when a stock draw
// can be rejected without changing the hand. Equal values favor existing actions.
let labSource=readFileSync(new URL('../lab-strategies.mjs',import.meta.url),'utf8');
labSource=replaceOnce(labSource,"legalActions,act} from './engine.mjs?v=0.1f';","legalActions,act,holdAvailable} from '"+engineURL+"';");
labSource=replaceOnce(labSource,"phase:g.phase};","phase:g.phase,canHold:holdAvailable(g)};");
labSource=replaceOnce(labSource,"    return options.sort((a,b)=>b.value-a.value||a.action.index-b.action.index)[0];","    if(source==='stock'&&v.canHold)options.push({action:{type:'hold'},value:value(visible,false)});\n    return options.sort((a,b)=>b.value-a.value||(a.action.index??99)-(b.action.index??99))[0];");
const L=await import(sourceURL(labSource));
const caps=[4,5,6,8,10],N=1000,BASE=28001000;
const pairs=[['basic','basic'],['rush','basic'],['builder','builder'],['patient','patient'],['patient','builder'],['patient','basic']];
const can=(g,a)=>E.legalActions(g).some(x=>x.type===a.type&&x.index===a.index&&x.source===a.source);
const count=()=>({holes:0,turns:0,pTurns:[0,0],finisher:[0,0],cap:0,capNoFinisher:0,hiddenAtEnd:0,flip:0,wins:[0,0],halves:0,dots:[0,0],holdUses:[0,0],holdReveal:[0,0,0,0,0,0,0],holesWithHold:0,bothHold:0,holdAhead:0,holdBehind:0,holdTied:0,holdAfter5:0,holdAtMost3:0,holdWin:0,holdHalve:0,holdLoss:0,holdStockOffered:[0,0],holdStockTaken:[0,0]});
const result=()=>({changed:0,changedTurns:0,changedFinisher:0,better:0,worse:0,turnDelta:0,capDelta:0,matched:0});
const modes={};
const scoreCache=new Map(),vscore=p=>{const t=E.visibleCards(p).map(c=>c.type).sort(),k=t.join(',');if(!scoreCache.has(k))scoreCache.set(k,E.scoreHand(t,'arnie').total);return scoreCache.get(k);};
const cards=g=>[...g.stock,...g.discard,...g.players.flatMap(p=>p.slots.map(s=>s.card)),...(g.pending?[g.pending]:[])].map(c=>c.id).sort().join(',');
const full=E.createDeck().map(c=>c.id).sort().join(',');
function deal(seed,starter,cap,hold){
 const g=E.newHole({rng:E.seededRng(seed),starter,maxTurns:cap,ruleset:'arnie'});
 if(hold)g.holdEnabled=true;
 return g;
}
// Direct assertions: hold doesn't change cards/reveals; consumes one turn;
// stays on Active Pile; is unavailable from Active Pile, after use, when
// the opponent triggers the final reply, and at the last nominal turn.
{
 let g=deal(7,0,8,true),before=JSON.stringify(g.players[0].slots);
 E.act(g,{type:'draw',source:'stock'});const pending=g.pending;
 assert(can(g,{type:'hold'})); E.act(g,{type:'hold'});
 assert.equal(JSON.stringify(g.players[0].slots),before);assert.equal(g.players[0].turns,1);assert.equal(E.topDiscard(g),pending);assert.equal(g.active,1);assert.equal(cards(g),full);
 E.act(g,{type:'draw',source:'stock'});assert(can(g,{type:'hold'})); E.act(g,{type:'hold'});
 assert.equal(g.active,0);E.act(g,{type:'draw',source:'stock'});assert(!can(g,{type:'hold'}));assert.throws(()=>E.act(g,{type:'hold'}));
 g=deal(7,0,8,true);E.act(g,{type:'draw',source:'discard'});assert(!can(g,{type:'hold'}));assert.throws(()=>E.act(g,{type:'hold'}));
 g=deal(7,0,8,true);for(const s of g.players[0].slots)s.revealed=true;g.finisher=0;g.active=1;E.act(g,{type:'draw',source:'stock'});assert(!can(g,{type:'hold'}));E.act(g,E.legalActions(g).find(x=>x.type==='reject'));assert.equal(g.phase,'ended');
 g=deal(7,0,6,true);g.players[0].turns=5;E.act(g,{type:'draw',source:'stock'});assert(!can(g,{type:'hold'}));
 g=deal(7,0,8,false);E.act(g,{type:'draw',source:'stock'});assert(!can(g,{type:'hold'}));
}
let simulated=0,baselineDecisions=0,hiddenChecks=0;
function run(seed,starter,cap,hold,styles,stats,sample){
 const g=deal(seed,starter,cap,hold),used=[false,false];let preFinal=null,hidden=0,holdEvents=[],holdOffer=null;
 while(g.phase!=='ended'){
  const p=g.active,style=styles[p],n=E.revealCount(g.players[p]),a=L.choose(g,style); assert(can(g,a));
  if(!hold){assert.deepEqual(a,originalChoose(g,style));baselineDecisions++;}
  if(sample){
    const clone=structuredClone(g);
    // Reverse unseen stock and exchange only hidden slots: public state unchanged.
    clone.stock.reverse();const unseen=clone.players.flatMap(q=>q.slots.filter(s=>!s.revealed));const ids=unseen.map(s=>s.card).reverse();unseen.forEach((s,i)=>{s.card=ids[i];});
    assert.deepEqual(L.choose(clone,style),a);hiddenChecks++;
  }
  if(holdOffer){stats.holdStockOffered[p]++;if(a.source==='discard')stats.holdStockTaken[p]++;holdOffer=null;}
  E.act(g,a);const b=L.choose(g,style);assert(can(g,b));
  if(!hold){assert.deepEqual(b,originalChoose(g,style));baselineDecisions++;}
  if(sample){
    const clone=structuredClone(g);clone.stock.reverse();const hidden=clone.players.flatMap(q=>q.slots.filter(s=>!s.revealed));const cs=hidden.map(s=>s.card).reverse();hidden.forEach((s,i)=>{s.card=cs[i];});
    assert.deepEqual(L.choose(clone,style),b);hiddenChecks++;
  }
  if(b.type==='hold'){
   assert(!used[p]);used[p]=true;stats.holdUses[p]++;stats.holdReveal[n]++;stats.holdAfter5+=n===5?1:0;stats.holdAtMost3+=n<=3?1:0;const lead=vscore(g.players[p])-vscore(g.players[1-p]);stats.holdAhead+=lead>0?1:0;stats.holdBehind+=lead<0?1:0;stats.holdTied+=lead===0?1:0;holdEvents.push(p);holdOffer=p;
  }
  // Only after the policy has selected an action, reconstruct the public scores
  // immediately before automatic reveal (not information used to choose).
  const self=g.players[p].slots.map(s=>s.revealed?s.card.type:null),opp=E.visibleCards(g.players[1-p]).map(c=>c.type);
  if(b.type==='swap')self[b.index]=g.pending.type;else if(b.type==='reject')self[b.index]=g.players[p].slots[b.index].card.type;
  const scores=[E.scoreHand(self.filter(Boolean),'arnie').total,E.scoreHand(opp,'arnie').total];
  preFinal=p===0?scores:scores.reverse();hidden=12-self.filter(Boolean).length-opp.length;
  const locked=g.finisher!==null;
  E.act(g,b);if(locked)assert.equal(g.phase,'ended');
 }
 simulated++;assert.equal(cards(g),full);assert(g.players.every(p=>p.turns<=cap));assert(g.history.every((h,i)=>h.type!=='hold'||g.history.filter(x=>x.player===h.player&&x.type==='hold').length===1));
 for(let p=0;p<2;p++)assert.deepEqual(g.results[p],original.scoreHand(g.players[p].slots.map(s=>s.card),'arnie'));
 stats.holes++;const t=g.players.map(p=>p.turns),turns=t[0]+t[1],net=g.results[0].total-g.results[1].total,sign=Math.sign(net);
 stats.turns+=turns;for(let p=0;p<2;p++){stats.pTurns[p]+=t[p];stats.dots[p]+=g.results[p].total;}
 if(g.finisher!==null)stats.finisher[g.finisher]++;
 if(g.reason==='turn-limit'){stats.cap++;if(g.finisher===null)stats.capNoFinisher++;}
 stats.hiddenAtEnd+=hidden>0?1:0;stats.flip+=Math.sign(preFinal[0]-preFinal[1])!==sign?1:0;
 if(sign===0)stats.halves++;else stats.wins[sign>0?0:1]++;
 stats.holesWithHold+=holdEvents.length>0?1:0;stats.bothHold+=holdEvents.length>1?1:0;
 for(const p of holdEvents){stats.holdWin+=g.winner===p?1:0;stats.holdHalve+=g.winner===null?1:0;stats.holdLoss+=g.winner===1-p?1:0;}
 return {sign,turns,cap:g.reason==='turn-limit',finisher:g.finisher,net};
}
function compare(target,a,b){target.matched++;target.changed+=a.sign!==b.sign?1:0;target.better+=a.sign>b.sign?1:0;target.worse+=a.sign<b.sign?1:0;target.changedTurns+=a.turns!==b.turns?1:0;target.changedFinisher+=a.finisher!==b.finisher?1:0;target.turnDelta+=a.turns-b.turns;target.capDelta+=Number(a.cap)-Number(b.cap);}
for(const styles of pairs){
 const label=styles.join('-vs-'),trial=styles.some(s=>s==='patient'||s==='builder');const m=modes[label]={base:Object.fromEntries(caps.map(c=>[c,count()])),hold:Object.fromEntries(caps.map(c=>[c,count()])),parVs8:Object.fromEntries(caps.map(c=>[c,result()])),holdVsBase:Object.fromEntries(caps.map(c=>[c,result()]))};
 for(let i=0;i<N;i++){
  const seed=BASE+i,starter=i%2,sample=i%250===0,baseline={};
  for(const cap of caps)baseline[cap]=run(seed,starter,cap,false,styles,m.base[cap],sample);
  for(const cap of caps){compare(m.parVs8[cap],baseline[cap],baseline[8]);if(trial){const h=run(seed,starter,cap,true,styles,m.hold[cap],sample);compare(m.holdVsBase[cap],h,baseline[cap]);}}
 }
 console.error('Completed '+label+' · '+simulated+' holes');
}
console.log(JSON.stringify({version:'V0.1F.1 research only',N,BASE,caps,pairs,simulated,baselineDecisions,hiddenChecks,modes},null,2));
