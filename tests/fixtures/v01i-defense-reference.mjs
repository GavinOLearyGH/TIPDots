// Frozen V0.1I research decision function, Arnie rules; tests only.
import {TYPES,STANDARD_RULESET as R,recipesFor,scoreHand,topDiscard} from '../../engine.mjs';
import {canHoldOnStock} from '../../course-rules.mjs';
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
export {defend as researchDefend};
