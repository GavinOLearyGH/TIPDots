import test from 'node:test';
import assert from 'node:assert/strict';
import {newHole,seededRng,act,topDiscard,legalActions,revealCount,playComputerTurn} from '../engine.mjs';
import {pileInteraction} from '../pile-interaction.mjs';
import {createMatch,serializeMatch,restoreMatch,currentHole} from '../match.mjs';

const start=()=>newHole({rng:seededRng(101)});
const ids=g=>[...g.stock,...g.discard,...g.players.flatMap(p=>p.slots.map(s=>s.card)),...(g.pending?[g.pending]:[])].map(c=>c.id);
test('begin turn: two available piles, no legal hand tap until a draw',()=>{
 const g=start(),v=pileInteraction(g);
 assert.deepEqual(v.draw,{type:'draw',source:'stock'});
 assert.deepEqual(v.take,{type:'draw',source:'discard'});
 assert.equal(v.activeCard,topDiscard(g));assert.equal(v.activeCount,1);
 assert.equal(v.selected,false);assert.deepEqual(v.slots,[]);
});
test('stock draw appears on top of Active Pile, unselected, only hidden cards can reveal',()=>{
 const g=start(),oldTop=topDiscard(g),top=g.stock.at(-1);
 act(g,pileInteraction(g).draw);
 const v=pileInteraction(g);
 assert.equal(v.activeCard,top);assert.equal(topDiscard(g),oldTop);
 assert.equal(v.activeCount,2);assert.equal(v.selected,false);assert.equal(v.draw,null);assert.equal(v.take,null);assert.equal(v.toggle,true);
 assert.equal(v.slots.length,4);assert(v.slots.every(a=>a.type==='reject'&&!g.players[0].slots[a.index].revealed));
 const slot=v.slots[0].index,card=g.players[0].slots[slot].card;
 act(g,v.slots[0]);assert.equal(topDiscard(g),top);assert.equal(g.discard.at(-2),oldTop);
 assert.equal(g.players[0].slots[slot].card,card);assert.equal(revealCount(g.players[0]),3);assert.equal(g.active,1);
 assert.equal(ids(g).length,72);assert.equal(new Set(ids(g)).size,72);
});
test('stock Active Pile selection is reversible and makes any slot legal without changing engine state',()=>{
 const g=start();act(g,pileInteraction(g).draw);
 const snapshot=structuredClone(g),selected=pileInteraction(g,true),unselected=pileInteraction(g,false);
 assert.equal(selected.selected,true);assert(selected.toggle);assert.equal(selected.slots.length,6);
 assert(selected.slots.every(a=>a.type==='swap'));assert.equal(unselected.slots.length,4);
 assert.deepEqual(g,snapshot);
 const slot=selected.slots.find(a=>g.players[0].slots[a.index].revealed),outgoing=g.players[0].slots[slot.index].card,incoming=g.pending;
 act(g,slot);assert.equal(g.players[0].slots[slot.index].card,incoming);assert.equal(topDiscard(g),outgoing);
 assert.equal(revealCount(g.players[0]),2);assert.equal(g.active,1);assert.equal(new Set(ids(g)).size,72);
});
test('taking existing Active Pile commits to swap; even with selection false, no reveal permitted',()=>{
 const g=start(),top=topDiscard(g),hidden=g.players[0].slots.findIndex(s=>!s.revealed),old=g.players[0].slots[hidden].card;
 act(g,pileInteraction(g).take);
 const v=pileInteraction(g,false);
 assert.equal(v.activeCard,top);assert.equal(v.activeCount,1);assert.equal(v.selected,true);
 assert.equal(v.toggle,false);assert.equal(v.take,null);assert.equal(v.draw,null);assert.equal(v.slots.length,6);
 assert(v.slots.every(a=>a.type==='swap'));act(g,v.slots.find(a=>a.index===hidden));
 assert.equal(topDiscard(g),old);assert.equal(g.players[0].slots[hidden].card,top);
 assert.equal(g.players[0].slots[hidden].revealed,true);assert.equal(new Set(ids(g)).size,72);
});
test('pending match resume keeps actual top card, with allowed default intent based on its source',()=>{
 for(const source of ['stock','discard']){
  const m=createMatch({opening:0,seed:101});const g=currentHole(m);
  act(g,{type:'draw',source});const r=restoreMatch(serializeMatch(m)),view=pileInteraction(currentHole(r));
  assert.equal(view.activeCard.id,g.pending.id);assert.equal(view.selected,source==='discard');assert.equal(view.slots.length,source==='discard'?6:4);
 }
});
test('opponent turn and completed hole expose no actionable player controls',()=>{
 const g=start();act(g,pileInteraction(g).draw);act(g,pileInteraction(g).slots[0]);
 let v=pileInteraction(g,true);assert.equal(v.draw,null);assert.equal(v.take,null);assert.equal(v.toggle,false);assert.deepEqual(v.slots,[]);
 while(g.phase!=='ended')playComputerTurn(g);
 v=pileInteraction(g,true);assert.equal(v.human,false);assert.equal(v.draw,null);assert.equal(v.take,null);assert.deepEqual(v.slots,[]);
});
test('200 seeded holes through direct-pile adapter use only unchanged legal actions, preserve all cards',()=>{
 let swaps=0,reveals=0,takes=0;
 for(let seed=1;seed<=200;seed++){
  const g=newHole({rng:seededRng(seed),starter:seed%2});
  const rng=seededRng(1000+seed);
  while(g.phase!=='ended'){
   if(g.active===1){playComputerTurn(g);continue;}
   let v=pileInteraction(g),draw=v.take&&rng()<.45?v.take:v.draw;
   assert(legalActions(g).some(a=>JSON.stringify(a)===JSON.stringify(draw)));
   takes+=draw.source==='discard';act(g,draw);
   v=pileInteraction(g,rng()<.5);
   assert(v.slots.length>0);
   const action=v.slots[Math.floor(rng()*v.slots.length)];
   assert(legalActions(g).some(a=>JSON.stringify(a)===JSON.stringify(action)));
   swaps+=action.type==='swap';reveals+=action.type==='reject';act(g,action);
   const cards=ids(g);assert.equal(cards.length,72);assert.equal(new Set(cards).size,72);
  }
  assert(g.players.every(p=>p.turns<=8));assert.equal(g.results.length,2);
 }
 assert(swaps>0&&reveals>0&&takes>0);console.log(JSON.stringify({directPileHoles:200,swaps,reveals,takes}));
});
