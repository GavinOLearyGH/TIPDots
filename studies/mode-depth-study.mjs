// V0.1F.1 research only. Run: node studies/mode-depth-study.mjs > studies/mode-depth-results.json
import assert from 'node:assert/strict';
import {STANDARD_RULESET,TYPES,MAX_TURNS,newHole,seededRng,act,legalActions,scoreHand,visibleCards,revealCount,topDiscard,createDeck} from '../engine.mjs';
import {choose} from '../lab-strategies.mjs';
import {matchStatus,scorecardRows} from '../match.mjs';

const N=1000, BASE=27001000, lengths=[1,3,6,9], profiles=['random','rush','cautious','basic','builder','patient'];
const outcome=d=>d>0?'win':d<0?'loss':'halve';
const counts=()=>({win:0,halve:0,loss:0}), add=(o,d)=>o[outcome(d)]++;
const typeScoreCache=new Map();
function visibleTotal(types){
 const key=types.filter(Boolean).sort().join(',');
 if(!typeScoreCache.has(key))typeScoreCache.set(key,scoreHand(types.filter(Boolean),STANDARD_RULESET).total);
 return typeScoreCache.get(key);
}
const faceUp=p=>p.slots.map(s=>s.revealed?s.card.type:null);
const target=[...createDeck().map(c=>c.id)].sort().join(',');
const modeStats=()=>({outcomes:counts(),starter:[counts(),counts()],holes:0,turns:0,early:0,decidingHole:0,halvedWithDifferentDots:0,matchVsDotsDifferent:0,matchVsDotsOpposite:0,allSquareEnteringLast:0,oneDownEnteringLast:0,oneDownSalvaged:0,afterFirstDown:0,afterFirstDownRecovered:0,playedHoleOutcomes:counts(),ownDots:0,opponentDots:0,hiddenAtEnd:0,finishFlip:0});
const actionStats=()=>({turns:0,stock:0,discard:0,swapHidden:0,swapVisible:0,reject:0,troubleOffered:0,troubleTaken:0,takenTroubleMatched:0,takenTroubleRetained:0,opportunity2:0,opportunity2Taken:0,opportunity2Gain:0,fiveRevealedAhead:0,fiveRevealedAheadFinish:0,fiveRevealedBehind:0,fiveRevealedBehindFinish:0,firstFinishes:0,firstFinisherWins:0,firstFinisherHalves:0,firstFinisherLoses:0,turnLimit:0,catalogue:{},scores:{}});
const summary=Object.fromEntries(profiles.map(p=>[p,{modes:Object.fromEntries(lengths.map(l=>[l,modeStats()])),actions:[actionStats(),actionStats()],paired:Object.fromEntries(lengths.map(l=>[l,{changed:0,better:0,worse:0,decisiveReverse:0}]))}]));
const patientVsBuilder=Object.fromEntries(lengths.map(l=>[l,{changed:0,better:0,worse:0,decisiveReverse:0}]));
let physicallySimulated=0;
const seenActions=(g,a)=>legalActions(g).some(b=>a.type===b.type&&a.index===b.index&&a.source===b.source);
function simulate(seed,starter,profile,recordActions){
 const g=newHole({rng:seededRng(seed),starter,ruleset:STANDARD_RULESET}), random=seededRng(seed^0x7a18b4d3), taken=[[],[]], stats=summary[profile].actions;
 let lastVisibleBeforeEnd=null,hiddenBeforeEnd=0,firstFinish=null;

 for(let i=0;g.phase!=='ended';i++){
  assert(i<16);
  const p=g.active,style=p===0?profile:'basic',s=stats[p],own=faceUp(g.players[p]),opp=faceUp(g.players[1-p]),before=visibleTotal(own),oppScore=visibleTotal(opp);
  const offered=topDiscard(g),trouble=offered&&TYPES[offered.type].penalty<0;
  let gain=-Infinity;
  for(let index=0;index<6;index++){const n=own.slice();n[index]=offered.type;gain=Math.max(gain,visibleTotal(n)-before);}
  const currentFinal=g.finisher!==null;
  const fiveAhead=!currentFinal&&g.players[p].turns<MAX_TURNS-1&&revealCount(g.players[p])===5&&before>oppScore;
  const fiveBehind=!currentFinal&&g.players[p].turns<MAX_TURNS-1&&revealCount(g.players[p])===5&&before<oppScore;
  const a=choose(g,style,random);assert(seenActions(g,a));act(g,a);
  const incoming=g.pending,b=choose(g,style,random);assert(seenActions(g,b));
  const wasHidden=!g.players[p].slots[b.index].revealed;
  const expectedVisible=own.slice();expectedVisible[b.index]=b.type==='swap'?incoming.type:g.players[p].slots[b.index].card.type;
  // The actual rejected/revealed card is read here only to reconstruct the
  // public state immediately after a completed action, never to choose a move.
  const projected=visibleTotal(expectedVisible);
  lastVisibleBeforeEnd=p===0?[projected,oppScore]:[oppScore,projected];
  hiddenBeforeEnd=expectedVisible.filter(x=>x===null).length+opp.filter(x=>x===null).length;
  if(recordActions){
   s.turns++;s[a.source]++;s.troubleOffered+=trouble?1:0;
   if(trouble&&a.source==='discard'){s.troubleTaken++;taken[p].push(incoming.id);}
   if(gain>=2){s.opportunity2++;if(a.source==='discard'){s.opportunity2Taken++;s.opportunity2Gain+=projected-before;}}
   if(b.type==='reject')s.reject++;else if(wasHidden)s.swapHidden++;else s.swapVisible++;
   if(fiveAhead){s.fiveRevealedAhead++;s.fiveRevealedAheadFinish+=wasHidden?1:0;}
   if(fiveBehind){s.fiveRevealedBehind++;s.fiveRevealedBehindFinish+=wasHidden?1:0;}
  }
  act(g,b);
  if(firstFinish===null&&g.finisher!==null)firstFinish=g.finisher;
 }
 physicallySimulated++;
 assert.equal(g.players[0].slots.length,6);assert.equal(g.players[1].slots.length,6);
 assert(g.players.every(p=>p.turns<=MAX_TURNS));
 assert.equal([...g.stock,...g.discard,...g.players.flatMap(p=>p.slots.map(s=>s.card))].map(c=>c.id).sort().join(','),target);
 for(let p=0;p<2;p++){
   const score=g.results[p];assert.deepEqual(score,scoreHand(g.players[p].slots.map(s=>s.card),STANDARD_RULESET));
   if(recordActions){
    const s=stats[p];s.turnLimit+=g.reason==='turn-limit'?1:0;
    s.scores[score.total]=(s.scores[score.total]||0)+1;
    for(const r of score.recipes)s.catalogue[r.name]=(s.catalogue[r.name]||0)+1;
    const matched=new Set(score.recipes.flatMap(r=>r.cardIds));
    for(const id of taken[p]){s.takenTroubleRetained+=g.players[p].slots.some(x=>x.card.id===id)?1:0;s.takenTroubleMatched+=matched.has(id)?1:0;}
    if(firstFinish===p){s.firstFinishes++;if(g.winner===p)s.firstFinisherWins++;else if(g.winner===null)s.firstFinisherHalves++;else s.firstFinisherLoses++;}
   }
 }
 const points=g.results.map(r=>r.total),net=points[0]-points[1];
 return {seed,game:g,points,net,turns:g.players.reduce((n,p)=>n+p.turns,0),firstFinish,hiddenBeforeEnd,finishFlip:Math.sign(net)!==Math.sign(lastVisibleBeforeEnd[0]-lastVisibleBeforeEnd[1])};
}
function aggregate(profile,length,series,opening){
 const m=summary[profile].modes[length];
 let lead=0,total=[0,0],played=0,firstDown=false;
 for(const h of series.slice(0,length)){
  const remaining=length-played;
  if(remaining===1){m.allSquareEnteringLast+=lead===0?1:0;m.oneDownEnteringLast+=lead===-1?1:0;if(lead===-1&&h.net>0)m.oneDownSalvaged++;}
  played++;lead+=Math.sign(h.net);total[0]+=h.points[0];total[1]+=h.points[1];
  if(played===1&&length>1&&lead<0){m.afterFirstDown++;firstDown=true;}
  add(m.playedHoleOutcomes,h.net);m.turns+=h.turns;m.ownDots+=h.points[0];m.opponentDots+=h.points[1];
  m.hiddenAtEnd+=h.hiddenBeforeEnd>0?1:0;m.finishFlip+=h.finishFlip?1:0;
  if(played===length||Math.abs(lead)>length-played)break;
 }
 if(length>1){
  // Verify using the actual V0.1F.1 match wrapper, not a new scoring model.
  const match={opening,length,ruleset:STANDARD_RULESET,holes:series.slice(0,played).map(h=>({seed:h.seed,game:h.game}))};
  const status=matchStatus(match);assert(status.complete);assert.equal(status.lead,lead);assert.equal(status.remaining,length-played);assert.deepEqual(status.totals,total);assert.equal(scorecardRows(match).length,length);
 }
 if(firstDown&&lead>=0)m.afterFirstDownRecovered++;
 add(m.outcomes,lead);add(m.starter[opening],lead);m.holes+=played;m.early+=played<length?1:0;
 m.decidingHole+=played===length?1:0;
 const md=Math.sign(lead),dd=Math.sign(total[0]-total[1]);
 m.halvedWithDifferentDots+=md===0&&dd!==0?1:0;m.matchVsDotsDifferent+=md!==dd?1:0;m.matchVsDotsOpposite+=md*dd===-1?1:0;
 return md;
}
for(let schedule=0;schedule<N;schedule++){
 const rng=seededRng(BASE+schedule),opening=schedule%2,seeds=Array.from({length:9},()=>Math.floor(rng()*4294967296));
 const perProfile={};
 for(const profile of profiles){
  // Nine-hole sequence shares the actual alternating starter across all match lengths.
  const series=seeds.map((seed,i)=>simulate(seed,opening^(i%2),profile,true));
  // Actual Play 1 always begins with the human seat; if needed redeal same seed with player 0 starting.
  const single=opening===0?series[0]:simulate(seeds[0],0,profile,false);
  const results=Object.fromEntries(lengths.map(l=>[l,aggregate(profile,l,l===1?[single]:series,l===1?0:opening)]));
  perProfile[profile]=results;
 }
 for(const profile of profiles)for(const length of lengths){
  const a=perProfile[profile][length],b=perProfile.basic[length],p=summary[profile].paired[length];
  p.changed+=a!==b?1:0;p.better+=a>b?1:0;p.worse+=a<b?1:0;p.decisiveReverse+=a*b===-1?1:0;
 }
 for(const length of lengths){
  const a=perProfile.patient[length],b=perProfile.builder[length],p=patientVsBuilder[length];
  p.changed+=a!==b?1:0;p.better+=a>b?1:0;p.worse+=a<b?1:0;p.decisiveReverse+=a*b===-1?1:0;
 }
 if((schedule+1)%100===0)console.error('Schedules '+(schedule+1)+'/'+N+' · '+physicallySimulated+' actual holes');
}
console.log(JSON.stringify({version:'V0.1F.1',ruleset:STANDARD_RULESET,schedules:N,scheduleSeedBase:BASE,physicallySimulated,profiles,lengths,patientVsBuilder,summary},null,2));
