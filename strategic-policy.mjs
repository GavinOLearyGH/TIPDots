// V0.1I.1: lab-only policy, ported from the V0.1I discard-aware study.
import {TYPES,recipesFor,scoreHand,topDiscard} from './engine.mjs?v=0.1f';
import {canHoldOnStock} from './course-rules.mjs?v=0.1h';
export const DEFENSE_WEIGHT=.70;
const types=Object.keys(TYPES),prior=types.map(t=>TYPES[t].count/72);
const visible=p=>p.slots.map(s=>s.revealed?s.card.type:null);
// The decision function receives only public information, never a hidden card or stock order.
export function publicSituation(g){
 if(g.phase==='ended')return null;
 const own=g.players[g.active],other=g.players[1-g.active];
 return Object.freeze({
  ruleset:g.ruleset??'classic',phase:g.phase,source:g.source,
  own:Object.freeze(visible(own)),opponent:Object.freeze(visible(other)),
  stockAvailable:g.stock.length>0,discard:topDiscard(g)?.type??null,pending:g.pending?.type??null,
  mayHoldAfterStock:canHoldOnStock(g),finalTurn:g.finisher!==null,
  turns:own.turns,opponentTurns:other.turns,maxTurns:g.maxTurns
 });
}
const scoreCache=new Map(),potentialCache=new Map(),threatCache=new Map();
const canonical=(v,r)=>r+'|'+v.filter(Boolean).sort().join(',');
function memo(cache,key,fn){if(!cache.has(key)){if(cache.size>=24000)cache.clear();cache.set(key,fn());}return cache.get(key);}
function score(v,r){return memo(scoreCache,canonical(v,r),()=>scoreHand(v.filter(Boolean),r).total);}
function potential(v,r){
 return memo(potentialCache,canonical(v,r),()=>{
  const known=v.filter(Boolean);let n=0;
  for(const recipe of recipesFor(r)){
   const hits=recipe.cards.filter(t=>known.includes(t)).length,missing=recipe.cards.length-hits;
   if(hits&&missing){const hazard=recipe.cards.find(t=>TYPES[t].penalty),reward=recipe.dots+(hazard?Math.abs(TYPES[hazard].penalty):0);n=Math.max(n,reward*(missing===1?.40:.09));}
  }
  return score(v,r)+n;
 });
}
function threat(v,card,r){
 return memo(threatCache,canonical(v,r)+'|'+card,()=>{const before=score(v,r);let gain=0;for(let i=0;i<v.length;i++){const next=v.slice();next[i]=card;gain=Math.max(gain,score(next,r)-before);}return gain;});
}
export function choosePublic(s,weight=DEFENSE_WEIGHT){
 if(!s)return null;
 const {own:v,opponent:opp,ruleset:r}=s,hidden=v.filter(t=>!t).length;
 const canReply=!s.finalTurn&&s.opponentTurns<s.maxTurns;
 const offer=t=>canReply?threat(opp,t,r):0;
 const expectedOffer=types.reduce((sum,t,i)=>sum+prior[i]*offer(t),0);
 const value=(next,advances)=>{
  let val=potential(next,r)+(advances?.45:0);
  if(!s.finalTurn&&s.turns<s.maxTurns-1&&hidden===1&&advances&&score(next,r)<score(opp,r)+opp.filter(x=>!x).length*.25+1)val-=1.75;
  return val;
 };
 const idx=v.indexOf(null),rejectExpected=hidden?types.reduce((sum,t,i)=>{const n=v.slice();n[idx]=t;return sum+prior[i]*value(n,true);},0):-Infinity;
 function resolve(incoming,source){
  const options=[],seen=new Set();
  for(let i=0;i<v.length;i++){
   const t=v[i];if(seen.has(t))continue;seen.add(t);
   const next=v.slice();next[i]=incoming;
   options.push({action:{type:'swap',index:i},value:value(next,t===null)-weight*(t===null?expectedOffer:offer(t))});
  }
  if(source==='stock'&&hidden)options.push({action:{type:'reject',index:idx},value:rejectExpected-weight*offer(incoming)});
  if(source==='stock'&&s.mayHoldAfterStock)options.push({action:{type:'hold'},value:value(v,false)-weight*offer(incoming)});
  return options.sort((a,b)=>b.value-a.value||a.action.index-b.action.index)[0];
 }
 if(s.phase==='resolve')return resolve(s.pending,s.source).action;
 if(!s.stockAvailable)return {type:'draw',source:'discard'};
 const ev=types.reduce((sum,t,i)=>sum+prior[i]*resolve(t,'stock').value,0);
 if(s.discard&&resolve(s.discard,'discard').value>=ev)return {type:'draw',source:'discard'};
 return {type:'draw',source:'stock'};
}
export const chooseStrategic=g=>choosePublic(publicSituation(g));
