// TIPDots 0.1 — rules engine. No UI or external dependencies.
export const VERSION = '0.1.0';
export const MAX_TURNS = 8;
export const TYPES = Object.freeze({
  fairway: {name:'Fairway', count:10, category:'Position', penalty:0, symbol:'≋'},
  green: {name:'Green', count:10, category:'Position', penalty:0, symbol:'⚑'},
  putt: {name:'One Putt', count:12, category:'Position', penalty:0, symbol:'●'},
  short: {name:'Short Game', count:8, category:'Skill', penalty:0, symbol:'↗'},
  recovery: {name:'Recovery', count:8, category:'Skill', penalty:0, symbol:'↪'},
  rough: {name:'Rough', count:8, category:'Trouble', penalty:-1, symbol:'≋'},
  bunker: {name:'Bunker', count:6, category:'Trouble', penalty:-1, symbol:'◒'},
  trees: {name:'Trees', count:6, category:'Trouble', penalty:-2, symbol:'♠'},
  water: {name:'Water', count:4, category:'Trouble', penalty:-3, symbol:'≈'}
});
export const RECIPES = Object.freeze([
  {id:'birdie', name:'Birdie', cards:['fairway','green','putt'], dots:3},
  {id:'scramble', name:'Scramble', cards:['rough','short','putt'], dots:3},
  {id:'sand-save', name:'Sandy', cards:['bunker','short','putt'], dots:4},
  {id:'great-escape', name:'Barkie', cards:['trees','recovery','green'], dots:4},
  {id:'water-recovery', name:'Fishie', cards:['water','recovery','putt'], dots:1},
  {id:'up-and-down', name:'Up & Down', cards:['short','putt'], dots:2},
  {id:'fairway-green', name:'Greenie', cards:['fairway','green'], dots:1}
]);
// Explicit default for NEW normal games. Low-level default Classic remains for
// compatibility with v1 saves and reproducible historical simulations.
export const STANDARD_RULESET = 'arnie';
const ARNIE = Object.freeze({id:'arnie',name:'Arnie',cards:Object.freeze(['rough','recovery','green']),dots:2});
export const RULESETS = Object.freeze({
  classic:Object.freeze({name:'Classic',recipes:RECIPES}),
  arnie:Object.freeze({name:'Arnie (+2)',recipes:Object.freeze([...RECIPES,ARNIE])})
});
export function recipesFor(ruleset='classic') {
  if(!Object.hasOwn(RULESETS,ruleset)) throw new Error('Unknown scoring catalogue');
  return RULESETS[ruleset].recipes;
}
export const signed = n => n > 0 ? '+' + n : n < 0 ? '−' + Math.abs(n) : '0';
export const createDeck = () => Object.entries(TYPES).flatMap(([type, def]) =>
  Array.from({length:def.count}, (_, i) => ({id:type+'-'+(i+1),type})));
export function shuffle(items, rng=Math.random) {
  const deck=items.slice();
  for(let i=deck.length-1;i>0;i--){const j=Math.floor(rng()*(i+1));[deck[i],deck[j]]=[deck[j],deck[i]];}
  return deck;
}
export function seededRng(seed) {
  let a=seed>>>0;
  return () => {a=(a+0x6D2B79F5)>>>0;let t=Math.imul(a^(a>>>15),1|a);
    t^=t+Math.imul(t^(t>>>7),61|t);return ((t^(t>>>14))>>>0)/4294967296;};
}
// Exhaustive disjoint recipe matching. Card order has no scoring significance.
// Equal-score explanations prefer more matched cards, then recipe/slot order.
export function scoreHand(cards,ruleset='classic') {
  const hand=cards.filter(Boolean).map((card,i)=>typeof card==='string'?{id:'slot-'+i,type:card}:card);
  if(hand.length>6 || hand.some(c=>!Object.hasOwn(TYPES,c.type)) || new Set(hand.map(c=>c.id)).size!==hand.length)
    throw new Error('Invalid hand');
  const full=(1<<hand.length)-1, matches=[];
  for(const recipe of recipesFor(ruleset)) {
    function pick(pos,mask,ids) {
      if(pos===recipe.cards.length){matches.push({mask,recipe,ids});return;}
      for(let i=0;i<hand.length;i++) if(!(mask&(1<<i)) && hand[i].type===recipe.cards[pos])
        pick(pos+1,mask|(1<<i),[...ids,hand[i].id]);
    }
    pick(0,0,[]);
  }
  const memo=new Map();
  function solve(mask) {
    if(memo.has(mask)) return memo.get(mask);
    const left=hand.filter((_,i)=>mask&(1<<i));
    let best={total:left.reduce((a,c)=>a+TYPES[c.type].penalty,0),matched:0,recipes:[],unused:left};
    for(const m of matches){
      if((mask&m.mask)!==m.mask) continue;
      const rest=solve(mask^m.mask), total=m.recipe.dots+rest.total,matched=m.ids.length+rest.matched;
      if(total>best.total || (total===best.total&&matched>best.matched))
        best={total,matched,recipes:[{id:m.recipe.id,name:m.recipe.name,dots:m.recipe.dots,cardIds:m.ids,types:m.recipe.cards},...rest.recipes],unused:rest.unused};
    }
    memo.set(mask,best);return best;
  }
  const s=solve(full), penalties=s.unused.filter(c=>TYPES[c.type].penalty<0).map(c=>({...c,dots:TYPES[c.type].penalty}));
  return {...s,gross:s.recipes.reduce((a,r)=>a+r.dots,0),penalty:penalties.reduce((a,c)=>a+c.dots,0),penalties};
}
export function newHole({rng=Math.random, starter=0,maxTurns=MAX_TURNS,ruleset='classic'}={}) {
  recipesFor(ruleset);
  if(![0,1].includes(starter)||!Number.isInteger(maxTurns)||maxTurns<1||maxTurns>20) throw new Error('Invalid setup');
  const stock=shuffle(createDeck(),rng);
  const players=[0,1].map(()=>({slots:Array.from({length:6},()=>({card:stock.pop(),revealed:false})),turns:0}));
  for(const p of players) for(const i of shuffle([0,1,2,3,4,5],rng).slice(0,2)) p.slots[i].revealed=true;
  return {...(ruleset==='classic'?{}:{ruleset}),stock,discard:[stock.pop()],players,active:starter,starter,maxTurns,phase:'draw',pending:null,source:null,finisher:null,reason:null,results:null,winner:null,lastMove:null,history:[]};
}
export const visibleCards = p => p.slots.filter(s=>s.revealed).map(s=>s.card);
export const revealCount = p => p.slots.filter(s=>s.revealed).length;
export const topDiscard = g => g.discard.at(-1) || null;
export function legalActions(g) {
  if(g.phase==='ended') return [];
  if(g.phase==='draw') return [...(g.stock.length?[{type:'draw',source:'stock'}]:[]),...(g.discard.length?[{type:'draw',source:'discard'}]:[])];
  const slots=g.players[g.active].slots;
  return [...slots.map((_,index)=>({type:'swap',index})),...(g.source==='stock'?slots.flatMap((s,index)=>s.revealed?[]:[{type:'reject',index}]):[])];
}
function finish(g,reason) {
  g.reason=reason;g.phase='ended';g.pending=null;g.source=null;
  for(const p of g.players) for(const s of p.slots) s.revealed=true;
  g.results=g.players.map(p=>scoreHand(p.slots.map(s=>s.card),g.ruleset));
  g.winner=g.results[0].total===g.results[1].total?null:g.results[0].total>g.results[1].total?0:1;
}
function completeTurn(g,move) {
  const player=g.active, p=g.players[player], other=1-player;
  p.turns++;g.lastMove={...move,player};g.history.push(g.lastMove);
  g.pending=null;g.source=null;
  // A final turn takes precedence over a newly revealed full hand.
  if(g.finisher!==null){finish(g,'final-turn');return;}
  if(revealCount(p)===6) {
    g.finisher=player;
    if(g.players[other].turns>=g.maxTurns){finish(g,'turn-limit');return;}
  }
  if(g.players[other].turns>=g.maxTurns && p.turns>=g.maxTurns){finish(g,'turn-limit');return;}
  g.active=g.players[other].turns<g.maxTurns?other:player;
  g.phase='draw';
}
export function act(g, action) {
  if(!legalActions(g).some(a=>a.type===action.type && (a.source===action.source) && (a.index===action.index))) throw new Error('Illegal move');
  if(action.type==='draw') {
    g.source=action.source;g.pending=(action.source==='stock'?g.stock:g.discard).pop();g.phase='resolve';return g;
  }
  const slot=g.players[g.active].slots[action.index], incoming=g.pending,source=g.source;
  if(action.type==='swap') {
    const outgoing=slot.card;slot.card=incoming;slot.revealed=true;g.discard.push(outgoing);
    completeTurn(g,{type:'swap',source,incoming:incoming.type,outgoing:outgoing.type,index:action.index});
  } else {
    g.discard.push(incoming);slot.revealed=true;
    completeTurn(g,{type:'reject',source,outgoing:incoming.type,revealed:slot.card.type,index:action.index});
  }
  return g;
}
// Only visible slot types and known public discard/pending cards enter the opponent policy.
function evaluateKnown(types,ruleset) {
  const score=scoreHand(types,ruleset).total;
  const counts=Object.fromEntries(Object.keys(TYPES).map(t=>[t,types.filter(x=>x===t).length]));
  let potential=0;
  for(const r of recipesFor(ruleset)){
    const present=r.cards.filter(t=>counts[t]>0).length;
    if(present===r.cards.length-1 && present>0) potential=Math.max(potential,.28*r.dots);
  }
  return score+potential;
}
function bestSwap(visible,incoming,ruleset) {
  const before=evaluateKnown(visible.filter(Boolean),ruleset);
  return visible.map((type,index)=>{
    const next=visible.slice();next[index]=incoming;
    return {type:'swap',index,gain:evaluateKnown(next.filter(Boolean),ruleset)-before+(type===null?.45:0)};
  }).sort((a,b)=>b.gain-a.gain||a.index-b.index)[0];
}
export function computerMove(g) {
  if(g.phase==='ended') return null;
  const visible=g.players[g.active].slots.map(s=>s.revealed?s.card.type:null);
  if(g.phase==='draw') {
    const discard=topDiscard(g);
    if(discard&&(!g.stock.length||bestSwap(visible,discard.type,g.ruleset).gain>=.9)) return {type:'draw',source:'discard'};
    return {type:'draw',source:'stock'};
  }
  const best=bestSwap(visible,g.pending.type,g.ruleset);
  const hidden=visible.indexOf(null);
  if(g.source==='stock'&&hidden!==-1&&best.gain<.4) return {type:'reject',index:hidden};
  return {type:'swap',index:best.index};
}
export function playComputerTurn(g) {
  if(g.phase==='ended') return g;
  if(g.phase==='draw') act(g,computerMove(g));
  act(g,computerMove(g));return g;
}

