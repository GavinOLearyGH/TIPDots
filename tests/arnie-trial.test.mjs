import test from 'node:test';
import assert from 'node:assert/strict';
import {TYPES,RECIPES,recipesFor,newHole,seededRng,scoreHand,legalActions,act} from '../engine.mjs';
import {choose,PROFILES} from '../lab-strategies.mjs';
import {createMatch,currentHole,serializeMatch,restoreMatch} from '../match.mjs';

// Independent frozen V0.1D.5 catalogue (names intentionally excluded).
const baseline=[
 ['birdie',['fairway','green','putt'],3],['scramble',['rough','short','putt'],3],
 ['sand-save',['bunker','short','putt'],4],['great-escape',['trees','recovery','green'],4],
 ['water-recovery',['water','recovery','putt'],1],['up-and-down',['short','putt'],2],
 ['fairway-green',['fairway','green'],1]
];
const arnie=['arnie',['rough','recovery','green'],2];
const labels=['Birdie','Scramble','Sandy','Barkie','Fishie','Up & Down','Greenie'];
function oracle(hand,recipes){
 const counts=Object.fromEntries(Object.keys(TYPES).map(t=>[t,hand.filter(x=>x===t).length]));
 function solve(){
  let best=Object.entries(counts).reduce((n,[t,c])=>n+c*TYPES[t].penalty,0);
  for(const [,types,dots] of recipes)if(types.every(t=>counts[t]>0)){
   for(const t of types)counts[t]--;
   best=Math.max(best,dots+solve());
   for(const t of types)counts[t]++;
  }
  return best;
 }
 return solve();
}
test('Classic catalogue preserves the exact original seven IDs, card requirements, order and values',()=>{
 assert.deepEqual(RECIPES.map(r=>[r.id,r.cards,r.dots]),baseline);
 assert.deepEqual(RECIPES.map(r=>r.name),labels);
 assert.equal(recipesFor(),RECIPES);
 assert.deepEqual(recipesFor('arnie').map(r=>[r.id,r.cards,r.dots]),[...baseline,arnie]);
 assert.throws(()=>recipesFor('invalid'));assert.throws(()=>newHole({ruleset:'invalid'}));
 assert.throws(()=>scoreHand([],'invalid'));
});
test('all 2,994 six-card multisets: Classic unchanged, Arnie independently verified and disjoint',()=>{
 const types=Object.keys(TYPES);let n=0,min=Infinity,max=-Infinity,improved=0;
 function visit(hand,start){
  if(hand.length===6){
   const classic=scoreHand(hand),trial=scoreHand(hand,'arnie');
   assert.equal(classic.total,oracle(hand,baseline),hand.join(','));
   assert.equal(trial.total,oracle(hand,[...baseline,arnie]),hand.join(','));
   assert.ok(trial.total>=classic.total);
   assert.equal(trial.total,trial.gross+trial.penalty);
   const ids=[...trial.recipes.flatMap(r=>r.cardIds),...trial.unused.map(c=>c.id)];
   assert.equal(ids.length,6);assert.equal(new Set(ids).size,6);
   min=Math.min(min,trial.total);max=Math.max(max,trial.total);improved+=trial.total>classic.total;n++;return;
  }
  for(let i=start;i<types.length;i++)if(hand.filter(t=>t===types[i]).length<TYPES[types[i]].count)visit([...hand,types[i]],i);
 }
 visit([],0);assert.equal(n,2994);assert.equal(min,-16);assert.equal(max,8);assert.ok(improved>0);
 console.log({catalogueMultisets:n,improved,trialBounds:[min,max]});
});
test('Arnie recovers Rough, can coexist with Sandy, and never shares a Recovery card',()=>{
 const hand=['rough','recovery','green','bunker','short','putt'];
 assert.equal(scoreHand(hand).total,3);
 const scoring=scoreHand(hand,'arnie');assert.equal(scoring.total,6);
 assert.deepEqual(scoring.recipes.map(r=>r.name).sort(),['Arnie','Sandy']);
 assert.equal(scoreHand(arnie[1]).total,-1);assert.equal(scoreHand(arnie[1],'arnie').total,2);
 assert.equal(scoreHand([...arnie[1],...arnie[1]],'arnie').total,4);
 const conflict=scoreHand(['rough','green','recovery','trees','green','putt'],'arnie');
 assert.equal(conflict.total,3);assert.equal(conflict.recipes.length,1);assert.equal(conflict.recipes[0].name,'Barkie');
});
function play(seed,profile,ruleset){
 const g=newHole({rng:seededRng(seed),starter:seed%2,ruleset});
 const cards=()=>[...g.stock,...g.discard,...g.players.flatMap(p=>p.slots.map(s=>s.card)),...(g.pending?[g.pending]:[])];
 while(g.phase!=='ended'){
  const a=choose(g,g.active===0?'basic':profile);
  assert.ok(legalActions(g).some(x=>JSON.stringify(x)===JSON.stringify(a)));
  act(g,a);assert.equal(cards().length,72);assert.equal(new Set(cards().map(c=>c.id)).size,72);
 }
 assert.ok(g.history.length<=16);
 assert.deepEqual(g.results,g.players.map(p=>scoreHand(p.slots.map(s=>s.card),ruleset)));
 const diff=Math.sign(g.results[0].total-g.results[1].total);
 assert.equal(g.winner,diff===0?null:diff===1?0:1);
 return g;
}
test('both catalogues deal identical cards and keep all five profiles legal and cache-isolated',()=>{
 let changed=0;
 for(const profile of Object.keys(PROFILES))for(let seed=0;seed<40;seed++){
  const classic=newHole({rng:seededRng(seed),starter:seed%2});
  const trial=newHole({rng:seededRng(seed),starter:seed%2,ruleset:'arnie'});
  const {ruleset,...deal}=trial;assert.equal(ruleset,'arnie');assert.deepEqual(deal,classic);
  const first=play(seed,profile,'classic'),variant=play(seed,profile,'arnie'),second=play(seed,profile,'classic');
  assert.deepEqual(first,second);
  assert.deepEqual(variant,play(seed,profile,'arnie'));
  changed+=JSON.stringify(first.history)!==JSON.stringify(variant.history);
 }
 assert.ok(changed>0,'policies must respond to Arnie, not just display it');console.log({profileSeedPairs:200,completedHoles:800,changedPolicies:changed});
});
test('a Classic match still restores with unchanged save format and no experimental catalogue',()=>{
 const match=createMatch({opening:0,seed:101,ruleset:'classic'});const g=currentHole(match);
 while(g.phase!=='ended')act(g,choose(g,'basic'));
 const raw=serializeMatch(match);assert.equal(JSON.parse(raw).version,1);assert.ok(!raw.includes('ruleset'));
 const restored=currentHole(restoreMatch(raw));assert.deepEqual(restored,g);assert.equal(restored.ruleset,undefined);
});
