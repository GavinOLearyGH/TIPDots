import {test} from 'node:test';
import assert from 'node:assert/strict';
import {TYPES,RECIPES,createDeck,scoreHand,newHole,seededRng,act,legalActions,computerMove,playComputerTurn,revealCount,topDiscard} from '../engine.mjs';
const count=(hand,type)=>hand.filter(c=>c.type===type).length;
const allCards=g=>[...g.stock,...g.discard,...g.players.flatMap(p=>p.slots.map(s=>s.card)),...(g.pending?[g.pending]:[])];
const conserve=g=>{const cards=allCards(g);assert.equal(cards.length,72);assert.equal(new Set(cards.map(c=>c.id)).size,72);};
test('72-card deck exact quantities, physical identity and penalty',()=>{
  const deck=createDeck();assert.equal(deck.length,72);assert.equal(new Set(deck.map(c=>c.id)).size,72);
  assert.deepEqual(Object.fromEntries(Object.keys(TYPES).map(t=>[t,count(deck,t)])),{fairway:10,green:10,putt:12,short:8,recovery:8,rough:8,bunker:6,trees:6,water:4});
  assert.equal(scoreHand(['rough','bunker','trees','water','green','short']).total,-7);
});
for(const r of RECIPES) test(r.name+' recipe',()=>{
  const result=scoreHand(r.cards);assert.equal(result.total,r.dots);assert.equal(result.recipes.length,1);assert.equal(result.recipes[0].id,r.id);assert.equal(result.penalty,0);
});
test('disjoint optimization, examples, duplicates and overlap',()=>{
  assert.equal(scoreHand(['bunker','short','putt','fairway','green','water']).total,2);
  assert.equal(scoreHand(['bunker','short','putt','fairway','green','putt']).total,7);
  assert.equal(scoreHand(['bunker','short','putt','bunker','short','putt']).total,8);
  assert.equal(scoreHand(['rough','bunker','short','putt']).total,3);
  assert.equal(scoreHand(['fairway','green','putt','short']).total,3);
  assert.equal(scoreHand(['water','recovery','putt']).total,1);
  assert.equal(scoreHand(['fairway','fairway','green','green','putt','putt']).total,6);
  assert.throws(()=>scoreHand([{id:'x',type:'green'},{id:'x',type:'putt'}]));
});
// Independent count-vector oracle: subtract whole recipes and maximize final leftover penalty.
function oracle(types) {
  const vec=Object.fromEntries(Object.keys(TYPES).map(t=>[t,types.filter(x=>x===t).length]));
  function search(v) {
    let best=Object.keys(v).reduce((s,t)=>s+v[t]*TYPES[t].penalty,0);
    for(const r of RECIPES) if(r.cards.every(t=>v[t]>0)){
      const n={...v};for(const t of r.cards)n[t]--;best=Math.max(best,r.dots+search(n));
    }return best;
  }return search(vec);
}
test('all legal six-card type multisets match independent oracle',()=>{
  const types=Object.keys(TYPES);let tested=0;
  function enumerate(hand,start) {
    if(hand.length===6){const s=scoreHand(hand);assert.equal(s.total,oracle(hand),hand.join(','));assert.equal(s.total,s.gross+s.penalty);
      const ids=s.recipes.flatMap(x=>x.cardIds);assert.equal(ids.length,new Set(ids).size);tested++;return;}
    for(let i=start;i<types.length;i++) if(hand.filter(t=>t===types[i]).length<TYPES[types[i]].count) enumerate([...hand,types[i]],i);
  }enumerate([],0);assert.equal(tested,2994);
});
test('opening deal, legal draws and hidden info',()=>{
  const g=newHole({rng:seededRng(1)});assert.equal(g.stock.length,59);assert.equal(g.discard.length,1);
  assert.deepEqual(g.players.map(revealCount),[2,2]);assert.equal(g.active,0);conserve(g);
  assert.throws(()=>act(g,{type:'swap',index:0}));act(g,{type:'draw',source:'stock'});
  assert.equal(g.stock.length,58);assert.equal(g.phase,'resolve');conserve(g);
  const revealed=g.players[0].slots.findIndex(s=>s.revealed);assert.throws(()=>act(g,{type:'reject',index:revealed}));
  const hidden=g.players[0].slots.findIndex(s=>!s.revealed), id=g.players[0].slots[hidden].card.id,draw=g.pending;
  act(g,{type:'reject',index:hidden});assert.equal(g.active,1);assert.equal(g.players[0].slots[hidden].card.id,id);assert.equal(topDiscard(g).id,draw.id);assert.equal(revealCount(g.players[0]),3);conserve(g);
});
test('discard must swap; replaced hidden card becomes public',()=>{
  const g=newHole({rng:seededRng(2)});const old=topDiscard(g),i=g.players[0].slots.findIndex(s=>!s.revealed), replaced=g.players[0].slots[i].card;
  act(g,{type:'draw',source:'discard'});assert.equal(g.pending.id,old.id);assert.throws(()=>act(g,{type:'reject',index:i}));
  act(g,{type:'swap',index:i});assert.equal(g.players[0].slots[i].card.id,old.id);assert.equal(topDiscard(g).id,replaced.id);assert.equal(revealCount(g.players[0]),3);conserve(g);
});
const turn=(g,hidden=true)=>{const p=g.players[g.active];const i=p.slots.findIndex(s=>s.revealed!==hidden);
  act(g,{type:'draw',source:'stock'});act(g,{type:'swap',index:i});};
test('first completion locks finisher and grants exactly one final turn',()=>{
  const g=newHole({rng:seededRng(3)});while(g.finisher===null) turn(g,g.active===0);
  assert.equal(g.finisher,0);assert.equal(g.active,1);assert.equal(g.phase,'draw');const locked=g.players[0].slots.map(s=>s.card.id);
  turn(g,true);assert.equal(g.phase,'ended');assert.equal(g.reason,'final-turn');assert.deepEqual(g.players[0].slots.map(s=>s.card.id),locked);
  assert.deepEqual(g.players.map(revealCount),[6,6]);assert.equal(legalActions(g).length,0);assert.throws(()=>act(g,{type:'draw',source:'stock'}));conserve(g);
});
test('eight turns each; cap scores hidden cards and never allows ninth turn',()=>{
  const g=newHole({rng:seededRng(4),starter:1});while(g.phase!=='ended') turn(g,false);
  assert.equal(g.reason,'turn-limit');assert.deepEqual(g.players.map(p=>p.turns),[8,8]);assert.deepEqual(g.players.map(revealCount),[6,6]);conserve(g);
});
test('opponent decisions use visible information only',()=>{
  const g=newHole({rng:seededRng(5),starter:1});const copy=structuredClone(g);
  for(const p of copy.players) for(const s of p.slots) if(!s.revealed)s.card={type:'water',id:'irrelevant'};
  copy.stock.reverse();assert.deepEqual(computerMove(copy),computerMove(g));
  act(g,{type:'draw',source:'stock'});const c=structuredClone(g);for(const s of c.players[1].slots) if(!s.revealed)s.card.type='water';
  assert.deepEqual(computerMove(c),computerMove(g));
});
test('2,000 seeded complete holes with legal opponent decisions and conservation',()=>{
  let wins=[0,0],halves=0,turns=0,caps=0,points=0;
  for(let seed=1;seed<=2000;seed++){
    const g=newHole({rng:seededRng(seed),starter:seed%2});
    while(g.phase!=='ended'){
      assert.ok(legalActions(g).some(a=>JSON.stringify(a)===JSON.stringify(computerMove(g))));
      playComputerTurn(g);conserve(g);assert.ok(g.history.length<=16);
    }
    if(g.winner===null)halves++;else wins[g.winner]++;
    assert.equal(g.winner,g.results[0].total===g.results[1].total?null:g.results[0].total>g.results[1].total?0:1);
    turns+=g.history.length;caps+=g.reason==='turn-limit';points+=g.results[0].total+g.results[1].total;
  }
  console.log(JSON.stringify({holes:2000,wins,halves,meanTotalTurns:turns/2000,capEnds:caps,meanDots:points/4000}));
});
