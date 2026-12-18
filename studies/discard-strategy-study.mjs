// V0.1F research only: paired discard-aware policies. Run with Node 22+ and a
// V0.1F TIPDots checkout: node strategy-depth-study.mjs /path/to/TIPDots.
import assert from 'node:assert/strict';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
const root=path.resolve(process.argv[2]??'.');
const {TYPES,STANDARD_RULESET,recipesFor,scoreHand,newHole,seededRng,topDiscard,legalActions,act}=await import(pathToFileURL(path.join(root,'engine.mjs')).href);
const {choose}=await import(pathToFileURL(path.join(root,'lab-strategies.mjs')).href);
const keys=Object.keys(TYPES),weights=keys.map(t=>TYPES[t].count/72);
const scoreCache=new Map(),valueCache=new Map(),threatCache=new Map();
const canonical=v=>v.filter(Boolean).sort().join(',');
function score(v){
 const key=canonical(v);if(!scoreCache.has(key))scoreCache.set(key,scoreHand(v.filter(Boolean),STANDARD_RULESET).total);
 return scoreCache.get(key);
}
function potential(v){
 const key=canonical(v);if(valueCache.has(key))return valueCache.get(key);
 const known=v.filter(Boolean);let n=0;
 for(const r of recipesFor(STANDARD_RULESET)){
  const hits=r.cards.filter(t=>known.includes(t)).length,missing=r.cards.length-hits;
  if(hits&&missing){
   const hazard=r.cards.find(t=>TYPES[t].penalty),reward=r.dots+(hazard?Math.abs(TYPES[hazard].penalty):0);
   n=Math.max(n,reward*(missing===1?.40:.09));
  }
 }
 const val=score(v)+n;valueCache.set(key,val);return val;
}
const visible=p=>p.slots.map(s=>s.revealed?s.card.type:null);
function threat(opponent,outgoing){
 if(!outgoing)return 0;
 const key=canonical(opponent)+'|'+outgoing;if(threatCache.has(key))return threatCache.get(key);
 const before=score(opponent);let gain=0;
 for(let i=0;i<opponent.length;i++){const next=opponent.slice();next[i]=outgoing;gain=Math.max(gain,score(next)-before);}
 threatCache.set(key,gain);return gain;
}
function propose(g,weight){
 const own=g.players[g.active],other=g.players[1-g.active],v=visible(own),opp=visible(other),hidden=v.filter(t=>!t).length,opponentScore=score(opp);
 const canReply=g.finisher===null&&other.turns<g.maxTurns;
 const offer=t=>canReply?threat(opp,t):0;
 const expectedOffer=keys.reduce((s,t,i)=>s+weights[i]*offer(t),0);
 function value(next,advances){
  let val=potential(next)+(advances?.45:0);
  if(g.finisher===null&&own.turns<g.maxTurns-1&&hidden===1&&advances){
   const target=opponentScore+opp.filter(x=>!x).length*.25+1;
   if(score(next)<target)val-=1.75;
  }
  return val;
 }
 const hiddenIndex=v.indexOf(null);
 const rejectExpected=hidden?keys.reduce((s,t,i)=>{const n=v.slice();n[hiddenIndex]=t;return s+weights[i]*value(n,true)},0):-Infinity;
 function resolve(incoming,source){
  const options=[],seen=new Set();
  for(let i=0;i<v.length;i++){
   const t=v[i];if(seen.has(t))continue;seen.add(t);
   const next=v.slice();next[i]=incoming;
   options.push({action:{type:'swap',index:i},value:value(next,t===null)-weight*(t===null?expectedOffer:offer(t))});
  }
  if(source==='stock'&&hidden)options.push({action:{type:'reject',index:hiddenIndex},value:rejectExpected-weight*offer(incoming)});
  return options.sort((a,b)=>b.value-a.value||a.action.index-b.action.index)[0];
 }
 if(g.phase==='resolve')return resolve(g.pending.type,g.source).action;
 if(!g.stock.length)return {type:'draw',source:'discard'};
 const stockExpected=keys.reduce((s,t,i)=>s+weights[i]*resolve(t,'stock').value,0),d=topDiscard(g);
 if(d&&resolve(d.type,'discard').value>=stockExpected)return {type:'draw',source:'discard'};
 return {type:'draw',source:'stock'};
}
const stats=()=>({n:0,win:0,loss:0,halve:0,own:0,opp:0,turns:0,replyOffers:0,gift2:0,knownReplyOffers:0,knownGift2:0,changedHistory:0,changedResult:0});
const cells={},P=750;
function play(seed,oppStyle,w,s){
 const g=newHole({rng:seededRng(seed),starter:seed%2,ruleset:STANDARD_RULESET});
 while(g.phase!=='ended'){
  const i=g.active,state=g.phase==='resolve',opp=visible(g.players[1-i]),a=i===0?propose(g,w):choose(g,oppStyle);
  assert(legalActions(g).some(x=>JSON.stringify(x)===JSON.stringify(a)));
  if(i===0&&w===0)assert.deepEqual(a,choose(g,'patient'),'Weight 0 must exactly equal deployed patient policy');
  if(i===0&&seed%29===0){
   const other=structuredClone(g);for(const p of other.players)for(const slot of p.slots)if(!slot.revealed)slot.card.type='water';
   other.stock.reverse();assert.deepEqual(propose(other,w),a,'Policy must not access hidden card identities');
  }
  const known=state&&(a.type==='reject'||g.players[i].slots[a.index].revealed);
  act(g,a);
  if(i===0&&state&&g.phase!=='ended'&&g.active===1){
   const risk=threat(opp,g.lastMove.outgoing);s.replyOffers++;s.gift2+=risk>=2;
   if(known){s.knownReplyOffers++;s.knownGift2+=risk>=2;}
  }
 }
 const ids=[...g.stock,...g.discard,...g.players.flatMap(p=>p.slots.map(s=>s.card))].map(c=>c.id);
 assert.equal(ids.length,72);assert.equal(new Set(ids).size,72);
 s.n++;s.win+=g.winner===0;s.loss+=g.winner===1;s.halve+=g.winner===null;s.own+=g.results[0].total;s.opp+=g.results[1].total;s.turns+=g.players.reduce((n,p)=>n+p.turns,0);
 return g;
}
for(const profile of ['basic','builder','patient']){
 const cell=cells[profile]=Object.fromEntries([0,.35,.70].map(w=>[w,stats()]));
 for(let n=0;n<P;n++){
  const seed=14000000+n,a=play(seed,profile,0,cell[0]);
  for(const w of [.35,.70]){
   const b=play(seed,profile,w,cell[w]);cell[w].changedHistory+=JSON.stringify(a.history)!==JSON.stringify(b.history);cell[w].changedResult+=a.winner!==b.winner;
  }
 }
 console.log(profile,JSON.stringify(cell));
}
console.log(JSON.stringify({source:'V0.1F Arnie standard; no deployed strategy changes',seeds:[14000000,14000000+P-1],holes:3*3*P,cells}));
