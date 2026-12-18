// Research-only: V0.1I paired playtests using the exact V0.1H.5 rule modules.
// Node 22+: node studies/v01i-playtest.mjs [pairs=200] [holdPairs=240] > studies/v01i-results.json
// No UI imports this script. No production policy or save format has been changed.
import assert from 'node:assert/strict';
import {TYPES,STANDARD_RULESET as R,recipesFor,scoreHand,newHole,seededRng,topDiscard} from '../engine.mjs';
import {createMatch,advanceMatch,currentHole,matchStatus,COURSE_ID} from '../match.mjs';
import {newCourseVariant,canHold,canHoldOnStock,variantActions,variantAct} from '../course-rules.mjs';
import {chooseTrial} from '../lab-course-trials.mjs';
const pairs=Number(process.argv[2]??200),holdPairs=Number(process.argv[3]??240);
assert(Number.isInteger(pairs)&&pairs>0&&Number.isInteger(holdPairs)&&holdPairs>0);
const profiles=['basic','rush','cautious','builder','patient','defender'],modes=[1,3,6,9];
const keys=Object.keys(TYPES),weights=keys.map(t=>TYPES[t].count/72);
const canonical=v=>v.filter(Boolean).sort().join(',');
const visible=p=>p.slots.map(s=>s.revealed?s.card.type:null);
const scoreCache=new Map(),potentialCache=new Map(),threatCache=new Map(),policyCache=new Map();
function score(v){
 const k=canonical(v);if(!scoreCache.has(k))scoreCache.set(k,scoreHand(v.filter(Boolean),R).total);return scoreCache.get(k);
}
function potential(v){
 const k=canonical(v);if(potentialCache.has(k))return potentialCache.get(k);
 const known=v.filter(Boolean);let n=0;
 for(const r of recipesFor(R)){
  const hits=r.cards.filter(t=>known.includes(t)).length,missing=r.cards.length-hits;
  if(hits&&missing){const hazard=r.cards.find(t=>TYPES[t].penalty),reward=r.dots+(hazard?Math.abs(TYPES[hazard].penalty):0);
   n=Math.max(n,reward*(missing===1?.40:.09));}
 }
 const val=score(v)+n;potentialCache.set(k,val);return val;
}
function threat(v,card){
 const k=canonical(v)+'|'+card;if(threatCache.has(k))return threatCache.get(k);
 let gain=0,before=score(v);
 for(let i=0;i<v.length;i++){const next=v.slice();next[i]=card;gain=Math.max(gain,score(next)-before);}
 threatCache.set(k,gain);return gain;
}
function defend(g,w=.7){
 const own=g.players[g.active],other=g.players[1-g.active],v=visible(own),opp=visible(other),hidden=v.filter(t=>!t).length;
 const canReply=g.finisher===null&&other.turns<g.maxTurns,offer=t=>canReply?threat(opp,t):0;
 const expectedOffer=keys.reduce((s,t,i)=>s+weights[i]*offer(t),0);
 const value=(next,advances)=>{
  let val=potential(next)+(advances?.45:0);
  if(g.finisher===null&&own.turns<g.maxTurns-1&&hidden===1&&advances&&score(next)<score(opp)+opp.filter(x=>!x).length*.25+1)val-=1.75;
  return val;
 };
 const idx=v.indexOf(null),rejectExpected=hidden?keys.reduce((sum,t,i)=>{const n=v.slice();n[idx]=t;return sum+weights[i]*value(n,true)},0):-Infinity;
 function resolve(incoming,source){
  const options=[],seen=new Set();
  for(let i=0;i<v.length;i++){
   const t=v[i];if(seen.has(t))continue;seen.add(t);
   const next=v.slice();next[i]=incoming;options.push({action:{type:'swap',index:i},value:value(next,t===null)-w*(t===null?expectedOffer:offer(t))});
  }
  if(source==='stock'&&hidden)options.push({action:{type:'reject',index:idx},value:rejectExpected-w*offer(incoming)});
  if(source==='stock'&&canHoldOnStock(g))options.push({action:{type:'hold'},value:value(v,false)-w*offer(incoming)});
  return options.sort((a,b)=>b.value-a.value||a.action.index-b.action.index)[0];
 }
 if(g.phase==='resolve')return resolve(g.pending.type,g.source).action;
 if(!g.stock.length)return {type:'draw',source:'discard'};
 const ev=keys.reduce((s,t,i)=>s+weights[i]*resolve(t,'stock').value,0),d=topDiscard(g);
 if(d&&resolve(d.type,'discard').value>=ev)return {type:'draw',source:'discard'};
 return {type:'draw',source:'stock'};
}
const direct=(g,p)=>p==='defender'?defend(g):chooseTrial(g,p);
// Exact memoization of deterministic policies on the complete public state used
// by these players; the key contains NO private identity or future draw.
function decision(g,p){
 const a=g.players[g.active],b=g.players[1-g.active];
 const k=[p,g.phase,g.source,g.maxTurns,a.turns,b.turns,g.finisher===null?0:1,canHoldOnStock(g)?1:0,visible(a).join(','),visible(b).join(','),g.stock.length?1:0,topDiscard(g)?.type,g.pending?.type].join('|');
 if(!policyCache.has(k)){if(policyCache.size>=180000)policyCache.clear();policyCache.set(k,direct(g,p));}return policyCache.get(k);
}
const actionsEqual=(a,b)=>a.type===b.type&&a.index===b.index&&a.source===b.source;
const newSide=()=>({holes:0,win:0,tie:0,loss:0,dots:0,turns:0,started:0,startWin:0,firstFinish:0,finishWin:0,finishTie:0,finalReply:0,replyWin:0,replyTie:0,
 lastSlotDecisions:0,delay:0,holdEligible:0,holdUsed:0,holdHoles:0,holdWin:0,holdTie:0,knownOffers:0,knownGift2:0,allOffers:0,allGift2:0,
 activeTakes:0,activeGain2:0,receivedKnownGift2:0,acceptedKnownGift2:0,voluntaryTrouble:0,voluntarySaved:0,unresolved:0,recipes:{}});
const newCell=()=>({games:0,win:0,tie:0,loss:0,early:0,actualHoles:0,discordantDots:0,halfBehind:0,comeback:0,bySeat:[{games:0,win:0,tie:0},{games:0,win:0,tie:0}],side:[newSide(),newSide()],par:{}});
const getPar=(cell,p)=>cell.par[p]??=( [newSide(),newSide()] );
let totalHoles=0,totalActions=0,hiddenChecks=0,baselineChecks=0,cacheChecks=0;
function runHole(g,challenger,seat,cell,audit,opponent='basic'){
 const styles=seat===0?[challenger,opponent]:[opponent,challenger],par=g.trial?.par??4;
 const side=x=>x===seat?0:1;
 const accum=i=>[cell.side[side(i)],getPar(cell,par)[side(i)]];
 const trouble=[new Set(),new Set()],held=[false,false],replied=[false,false];let incomingOffer=null;
 while(g.phase!=='ended'){
  const i=g.active,j=1-i,actor=g.players[i],own=visible(actor),op=visible(g.players[j]),a=decision(g,styles[i]),resolve=g.phase==='resolve';totalActions++;
  assert(variantActions(g).some(x=>actionsEqual(x,a)),'illegal action');
  if(audit){
   assert.deepEqual(a,direct(g,styles[i]));cacheChecks++;
   if(styles[i]==='defender'){assert.deepEqual(defend(g,0),chooseTrial(g,'patient'));baselineChecks++;}
   // Permute private cards and draw order while keeping all public knowledge intact.
   const masked=structuredClone(g),privateSlots=masked.players.flatMap(p=>p.slots.filter(s=>!s.revealed)),hidden=[...privateSlots.map(s=>s.card),...masked.stock].reverse();
   privateSlots.forEach((s,k)=>s.card=hidden[k]);masked.stock=hidden.slice(privateSlots.length);
   assert.deepEqual(direct(masked,styles[i]),a,'private card leak');hiddenChecks++;
  }
  if(!resolve){
   if(incomingOffer&&incomingOffer.to===i&&incomingOffer.known&&incomingOffer.gain>=2)
    for(const s of accum(i)){s.receivedKnownGift2++;s.acceptedKnownGift2+=a.source==='discard';}
   incomingOffer=null;variantAct(g,a);continue;
  }
  if(g.finisher!==null)replied[i]=true;
  const wasKnown=a.type!=='swap'||actor.slots[a.index].revealed,holdLegal=canHold(g),
   canDelay=g.finisher===null&&actor.turns<g.maxTurns-1&&own.filter(x=>x===null).length===1,
   delay=a.type==='hold'||(a.type==='swap'&&actor.slots[a.index].revealed),fromActive=g.source==='discard',incoming=g.pending;
  if(a.type==='swap'&&TYPES[incoming.type].penalty)trouble[i].add(incoming.id);
  if(a.type==='hold')held[i]=true;
  for(const s of accum(i)){
   s.holdEligible+=holdLegal;s.holdUsed+=a.type==='hold';s.lastSlotDecisions+=canDelay;s.delay+=canDelay&&delay;
   s.activeTakes+=fromActive;
   if(fromActive){let n=own.slice();n[a.index]=incoming.type;s.activeGain2+=score(n)-score(own)>=2;}
  }
  variantAct(g,a);
  if(g.phase!=='ended'&&g.active===j){
   const gain=threat(op,g.lastMove.outgoing);incomingOffer={to:j,gain,known:wasKnown};
   for(const s of accum(i)){
    s.allOffers++;s.allGift2+=gain>=2;
    if(wasKnown){s.knownOffers++;s.knownGift2+=gain>=2;}
   }
  }
 }
 totalHoles++;
 const ids=[...g.stock,...g.discard,...g.players.flatMap(p=>p.slots.map(s=>s.card))].map(c=>c.id);
 assert.equal(ids.length,72);assert.equal(new Set(ids).size,72);
 for(let i=0;i<2;i++){
  assert.equal(g.results[i].total,scoreHand(g.players[i].slots.map(s=>s.card),R).total);
  const won=g.winner===i,tie=g.winner===null,used=new Set(g.results[i].recipes.flatMap(r=>r.cardIds));
  for(const s of accum(i)){
   s.holes++;s.win+=won;s.tie+=tie;s.loss+=!won&&!tie;s.dots+=g.results[i].total;s.turns+=g.players[i].turns;
   s.started+=g.starter===i;s.startWin+=g.starter===i&&won;s.firstFinish+=g.finisher===i;s.finishWin+=g.finisher===i&&won;s.finishTie+=g.finisher===i&&tie;
   s.finalReply+=replied[i];s.replyWin+=replied[i]&&won;s.replyTie+=replied[i]&&tie;
   s.holdHoles+=held[i];s.holdWin+=held[i]&&won;s.holdTie+=held[i]&&tie;s.voluntaryTrouble+=trouble[i].size;s.voluntarySaved+=[...trouble[i]].filter(id=>used.has(id)).length;
   s.unresolved+=g.results[i].penalties.length;
   for(const r of g.results[i].recipes)s.recipes[r.name]=(s.recipes[r.name]||0)+1;
  }
 }
 return Math.sign(g.results[seat].total-g.results[1-seat].total);
}
function seedsFor(base,n){const rng=seededRng(base+n);return Array.from({length:9},()=>Math.floor(rng()*4294967296));}
function playGame(mode,profile,n,seat,cell,opponent='basic'){
 const seeds=seedsFor(31000000+mode*100000,n),opening=n%2,audit=n%47===0;
 let lead=0,dots=0,half=null,count=0;
 if(mode===1){
  const g=newHole({rng:seededRng(seeds[0]),starter:opening,ruleset:R});
  lead=runHole(g,profile,seat,cell,audit,opponent);dots=g.results[seat].total-g.results[1-seat].total;count=1;
 }else{
  const m=createMatch({length:mode,opening,seed:seeds[0],...(mode===9?{course:COURSE_ID}:{})});
  for(let h=0;h<mode;h++){
   const g=currentHole(m);lead+=runHole(g,profile,seat,cell,audit,opponent);dots+=g.results[seat].total-g.results[1-seat].total;count++;
   if(count===Math.ceil(mode/2))half=lead;
   if(matchStatus(m).complete)break;
   advanceMatch(m,{seed:seeds[h+1]});
  }
  const st=matchStatus(m);assert.ok(st.lead===(seat===0?lead:-lead));assert.equal(st.complete,true);
 }
 const s=cell.bySeat[seat];s.games++;s.win+=lead>0;s.tie+=lead===0;
 cell.games++;cell.win+=lead>0;cell.tie+=lead===0;cell.loss+=lead<0;cell.actualHoles+=count;cell.early+=count<mode;
 cell.discordantDots+=Math.sign(dots)!==Math.sign(lead);cell.halfBehind+=half!==null&&half<0;cell.comeback+=half!==null&&half<0&&lead>=0;
 return {lead,dots,count};
}
const result={baseline:'V0.1H.5',pairsPerMode:pairs,holdPairs,profiles,modes,match:{},hold:{},paired:{},duel:{}};
for(const mode of modes){
 const bucket=result.match[mode]={},paired=result.paired[mode]={};
 const outcomes={};
 for(const profile of profiles){
  const cell=bucket[profile]=newCell(),out=outcomes[profile]=[];
  for(let n=0;n<pairs;n++)for(const seat of [0,1])out.push(playGame(mode,profile,n,seat,cell));
  console.error('mode',mode,profile,cell.games,'games',cell.actualHoles,'holes',cell.win+'W',cell.tie+'H');
 }
 for(const profile of profiles.filter(x=>x!=='basic')){
  const a=outcomes.basic,b=outcomes[profile];paired[profile]={better:0,worse:0,same:0};
  for(let i=0;i<a.length;i++){const delta=Math.sign(b[i].lead)-Math.sign(a[i].lead);paired[profile][delta>0?'better':delta<0?'worse':'same']++;}
 }
 const a=outcomes.patient,b=outcomes.defender;paired.defenderVsPatient={better:0,worse:0,same:0};
 for(let i=0;i<a.length;i++){const d=Math.sign(b[i].lead)-Math.sign(a[i].lead);paired.defenderVsPatient[d>0?'better':d<0?'worse':'same']++;}
}
for(const profile of ['builder','defender']){
 const cell=result.duel[profile]=newCell();
 for(let n=0;n<pairs;n++)for(const seat of [0,1])playGame(9,profile,n,seat,cell,'patient');
 console.error('Play 9',profile,'against patient',cell.win+'W',cell.tie+'H',cell.actualHoles,'holes');
}
for(const par of [3,4,5]){
 const cell=result.hold[par]={};
 for(const profile of ['basic','patient','defender']){
  const on=cell[profile]={on:newCell(),off:newCell(),changed:0,better:0,worse:0,same:0};
  for(let n=0;n<holdPairs;n++)for(const seat of [0,1]){
   const seed=seedsFor(42000000+par*100000,n)[0],opening=n%2;
   const a=newCourseVariant({seed,starter:opening,par,holdOnce:false,ruleset:R}),b=newCourseVariant({seed,starter:opening,par,holdOnce:true,ruleset:R});
   const old=runHole(a,profile,seat,on.off,n%47===0),next=runHole(b,profile,seat,on.on,n%47===0);
   on.changed+=JSON.stringify(a.history)!==JSON.stringify(b.history);on[next>old?'better':next<old?'worse':'same']++;
  }
  console.error('par',par,profile,'paired Hold',on.changed,'changes');
 }
}
result.audit={totalHoles,totalActions,hiddenChecks,baselineChecks,cacheChecks,cacheSize:policyCache.size};
console.log(JSON.stringify(result));
