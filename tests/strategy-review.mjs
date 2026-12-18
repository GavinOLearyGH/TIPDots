import assert from 'node:assert/strict';
import { TYPES, RECIPES, MAX_TURNS, newHole, seededRng, act, legalActions, computerMove, scoreHand, visibleCards, revealCount, topDiscard } from '../engine.mjs';
const names=['basic','random','rush','cautious','builder','patient'];
import {choose} from '../lab-strategies.mjs';
const cachedScore=types=>scoreHand(types.filter(Boolean));
function fresh(){
 return {played:0,wins:0,ties:0,losses:0,score:0,turns:0,firstFinish:0,finishWins:0,draws:0,discardDraws:0,rejects:0,swaps:0,visibleSwaps:0,troubleTaken:0,troubleDiscardTaken:0,troubleResolvedTaken:0,negative:0,zeroRecipes:0,scoreCounts:{},recipes:{},hazards:{},hazardsResolved:{}};
}
const stats=Object.fromEntries(names.map(n=>[n,fresh()])); 
const pairs={};
let holes=0,turnsTotal=0,capEnds=0,finisherTotal=0,finishWins=0,finishTies=0,finishLosses=0,closeAhead=0,closeAheadLost=0,closeBehind=0,closeBehindWon=0,closeEqual=0,closeByGap={},finalFlip=0,finalOpportunity=0;
const samples=[];
const sumStats=(st,g,i,detail)=>{
 const score=g.results[i],p=g.players[i];
 st.played++;st.score+=score.total;st.turns+=p.turns;st.wins+=g.winner===i;st.ties+=g.winner===null;st.losses+=g.winner===1-i;
 st.firstFinish+=g.finisher===i;st.finishWins+=g.finisher===i&&g.winner===i;
 st.negative+=score.total<0;st.zeroRecipes+=!score.recipes.length;st.scoreCounts[score.total]=(st.scoreCounts[score.total]||0)+1;
 for(const r of score.recipes)st.recipes[r.id]=(st.recipes[r.id]||0)+1;
 const used=new Set(score.recipes.flatMap(r=>r.cardIds));
 for(const s of p.slots)if(TYPES[s.card.type].penalty){let t=s.card.type;st.hazards[t]=(st.hazards[t]||0)+1;if(used.has(s.card.id))st.hazardsResolved[t]=(st.hazardsResolved[t]||0)+1;}
 for(const k of ['draws','discardDraws','rejects','swaps','visibleSwaps','troubleTaken','troubleDiscardTaken'])st[k]+=detail[k];
 st.troubleResolvedTaken+=detail.takenIds.filter(id=>used.has(id)).length;
};
function simulate(seed,styles,starter,{record=true}={}){
 const g=newHole({rng:seededRng(seed),starter});
 const rng=styles.map((_,i)=>seededRng(seed^(i===0?0x6b38ed:0x19f67a)));
 const detail=[0,1].map(()=>({draws:0,discardDraws:0,rejects:0,swaps:0,visibleSwaps:0,troubleTaken:0,troubleDiscardTaken:0,takenIds:[]}));
 let close=null,history=[];
 while(g.phase!=='ended'){
  const player=g.active,p=g.players[player],s=styles[player],d=detail[player];
  assert.equal(g.phase,'draw'); let before=g.finisher;
  const a=choose(g,s,rng[player]);assert(legalActions(g).some(x=>JSON.stringify(x)===JSON.stringify(a)));
  d.draws++;d.discardDraws+=a.source==='discard';act(g,a);
  const b=choose(g,s,rng[player]);assert(legalActions(g).some(x=>JSON.stringify(x)===JSON.stringify(b)));
  if(b.type==='swap'){
   d.swaps++;d.visibleSwaps+=p.slots[b.index].revealed;
   if(TYPES[g.pending.type].penalty){d.troubleTaken++;d.troubleDiscardTaken+=a.source==='discard';d.takenIds.push(g.pending.id);}
  }else d.rejects++;
  const move={player,source:a.source,action:b.type,draw:g.pending.type,before:p.slots.map(x=>x.revealed?x.card.type:'?'),index:b.index};
  if(before!==null){const other=g.players[player];close={...close,opponentActualBefore:scoreHand(other.slots.map(s=>s.card)).total};}
  act(g,b);history.push({...move,after:p.slots.map(x=>x.revealed?x.card.type:'?')});
  if(before===null&&g.finisher!==null){
    const f=g.finisher,o=1-f;close={finisher:f,score:cachedScore(g.players[f].slots.map(s=>s.card.type)).total,opponentVisible:cachedScore(visibleCards(g.players[o]).map(c=>c.type)).total,opponentHidden:6-revealCount(g.players[o])};
  }
  assert(g.history.length<=MAX_TURNS*2);
 }
 const ids=[...g.stock,...g.discard,...g.players.flatMap(p=>p.slots.map(x=>x.card))].map(c=>c.id);
 assert.equal(ids.length,72);assert.equal(new Set(ids).size,72);
 assert(g.players.every(p=>p.turns<=MAX_TURNS&&p.slots.every(s=>s.revealed)));
 if(record){
  holes++;turnsTotal+=g.history.length;capEnds+=g.reason==='turn-limit';
  styles.forEach((s,i)=>sumStats(stats[s],g,i,detail[i]));
  if(close){
    finisherTotal++;const won=g.winner===close.finisher,tie=g.winner===null,lost=!won&&!tie;
    finishWins+=won;finishTies+=tie;finishLosses+=lost;
    const gap=close.score-close.opponentVisible;const key=gap>=3?'ahead ≥3':gap>0?'ahead 1–2':gap===0?'equal':gap>=-2?'behind 1–2':'behind ≥3';
    const z=closeByGap[key]??={n:0,w:0,t:0,l:0};z.n++;z.w+=won;z.t+=tie;z.l+=lost;
    if(gap>0){closeAhead++;closeAheadLost+=lost;}else if(gap<0){closeBehind++;closeBehindWon+=won;}else closeEqual++;
    if(close.opponentActualBefore!==undefined){finalOpportunity++;if(close.opponentActualBefore<close.score&&g.results[1-close.finisher].total>close.score)finalFlip++;}
  }
  if(samples.length<4&&styles.includes('builder')&&g.results[styles.indexOf('builder')].recipes.some(r=>['scramble','sand-save','great-escape','water-recovery'].includes(r.id)))samples.push({seed,styles,starter,winner:g.winner,results:g.results.map(s=>({score:s.total,recipes:s.recipes.map(r=>r.name)})),history});
 }
 return {g,detail};
}
for(let i=0;i<names.length;i++)for(let j=i+1;j<names.length;j++){
 const a=names[i],b=names[j],result={a,b,holes:0,aWins:0,bWins:0,ties:0,aDots:0,bDots:0,turns:0};
 for(let seed=1;seed<=400;seed++)for(let flip=0;flip<2;flip++){
   const styles=flip?[b,a]:[a,b]; const {g}=simulate(100000+seed,styles,seed%2);
   const ai=flip?1:0;result.holes++;result.aWins+=g.winner===ai;result.bWins+=g.winner===1-ai;result.ties+=g.winner===null;
   result.aDots+=g.results[ai].total;result.bDots+=g.results[1-ai].total;result.turns+=g.history.length;
 }
 pairs[a+'-'+b]=result;
 console.log(a,b,JSON.stringify(result));
}
let starterWins=0,secondWins=0,starterTies=0,selfFirstFinish=0,selfN=0,selfDots=[0,0];
for(let seed=1;seed<=1000;seed++)for(let starter=0;starter<=1;starter++){
 const {g}=simulate(200000+seed,['basic','basic'],starter,{record:false});
 selfN++;starterWins+=g.winner===starter;secondWins+=g.winner===1-starter;starterTies+=g.winner===null;selfFirstFinish+=g.finisher===starter;
 selfDots[0]+=g.results[starter].total;selfDots[1]+=g.results[1-starter].total;
}
console.log('RESULTS_JSON '+JSON.stringify({stats,pairs,aggregate:{holes,turnsTotal,capEnds,finisherTotal,finishWins,finishTies,finishLosses,closeAhead,closeAheadLost,closeBehind,closeBehindWon,closeEqual,closeByGap,finalOpportunity,finalFlip},self:{selfN,starterWins,secondWins,starterTies,selfFirstFinish,selfDots},samples}));
