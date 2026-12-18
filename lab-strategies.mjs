import {TYPES,recipesFor,scoreHand,topDiscard,computerMove,legalActions,act} from './engine.mjs?v=0.1f';
const keys=Object.keys(TYPES),weights=keys.map(t=>TYPES[t].count/72);
const scoreCache=new Map();
function cachedScore(types,ruleset){
  const known=types.filter(Boolean).sort(),key=ruleset+'|'+known.join(',');
  if(!scoreCache.has(key))scoreCache.set(key,scoreHand(known,ruleset));
  return scoreCache.get(key);
}
const valueCache=new Map();
function evalTypes(types,style,ruleset){
  const known=types.filter(Boolean),key=ruleset+'|'+style+'|'+known.slice().sort().join(',');
  if(valueCache.has(key)) return valueCache.get(key);
  const scored=cachedScore(known,ruleset);
  let n=scored.total;
  if(style==='cautious') n+=.8*scored.penalty;
  if(style==='builder'||style==='patient'){
    let potential=0;
    for(const r of recipesFor(ruleset)){
      const hits=r.cards.filter(t=>known.includes(t)).length,missing=r.cards.length-hits;
      if(hits&&missing){
        const hazard=r.cards.find(t=>TYPES[t].penalty);
        const reward=r.dots+(hazard?Math.abs(TYPES[hazard].penalty):0);
        potential=Math.max(potential,reward*(missing===1?.40:.09));
      }
    }
    n+=potential;
  }
  valueCache.set(key,n);return n;
}
function view(g){
  const own=g.players[g.active],other=g.players[1-g.active];
  return {ruleset:g.ruleset??'classic',visible:own.slots.map(s=>s.revealed?s.card.type:null),opponent:other.slots.map(s=>s.revealed?s.card.type:null),
    turns:own.turns,maxTurns:g.maxTurns,finalTurn:g.finisher!==null,stock:!!g.stock.length,discard:topDiscard(g)?.type,pending:g.pending?.type,source:g.source,phase:g.phase};
}
// Hypothetical choices use only visible slots, the face-up discard and a fixed deck-type prior.
function planner(v,style,allowHold=false){
  const visible=v.visible,hidden=visible.filter(x=>!x).length, progress=style==='rush'?2.0:style==='cautious'?.25:.45;
  const opponentScore=cachedScore(v.opponent,v.ruleset).total;
  function value(next,advances){
    let val=evalTypes(next,style,v.ruleset)+(advances?progress:0);
    // Patient differs from builder only in the decision to expose the last hidden card.
    if(style==='patient'&&!v.finalTurn&&v.turns<v.maxTurns-1&&hidden===1&&advances) {
      const target=opponentScore+v.opponent.filter(x=>!x).length*.25+1;
      if(cachedScore(next,v.ruleset).total<target) val-=1.75;
    }
    return val;
  }
  const hiddenIndex=visible.indexOf(null);
  const rejectExpected=hidden?keys.reduce((s,type,i)=>{const n=visible.slice();n[hiddenIndex]=type;return s+weights[i]*value(n,true)},0):-Infinity;
  function bestResolve(incoming,source){
    const options=[],seen=new Set();
    for(let i=0;i<visible.length;i++){
      const type=visible[i];if(seen.has(type))continue;seen.add(type);
      if(style==='rush'&&hidden&&type!==null)continue;
      const n=visible.slice();n[i]=incoming;
      options.push({action:{type:'swap',index:i},value:value(n,type===null)});
    }
    if(source==='stock'&&hidden)options.push({action:{type:'reject',index:hiddenIndex},value:rejectExpected});
    if(source==='stock'&&allowHold)options.push({action:{type:'hold'},value:value(visible,false)});
    return options.sort((a,b)=>b.value-a.value||a.action.index-b.action.index)[0];
  }
  if(v.phase==='resolve')return bestResolve(v.pending,v.source).action;
  if(!v.stock)return {type:'draw',source:'discard'};
  const stockExpected=keys.reduce((s,t,i)=>s+weights[i]*bestResolve(t,'stock').value,0);
  if(v.discard&&bestResolve(v.discard,'discard').value>=stockExpected)return {type:'draw',source:'discard'};
  return {type:'draw',source:'stock'};
}
export const choose=(g,style,rng=Math.random)=>style==='basic'?computerMove(g):style==='random'?legalActions(g)[Math.floor(rng()*legalActions(g).length)]:planner(view(g),style);

// Used only by the isolated V0.1G lab trial. Existing choose() is unchanged.
export const chooseHoldCandidate=(g,style,allowHold)=>planner(view(g),style,allowHold);

export const PROFILES=Object.freeze({
 basic:'Standard opponent',rush:'Quick finisher',cautious:'Conservative',builder:'Combination builder',patient:'Patient strategist'
});
export function playLabTurn(g,profile){
 if(!Object.hasOwn(PROFILES,profile))throw new Error('Unknown lab opponent');
 if(g.phase==='ended')return g;
 if(g.phase==='draw')act(g,choose(g,profile));
 act(g,choose(g,profile));return g;
}

