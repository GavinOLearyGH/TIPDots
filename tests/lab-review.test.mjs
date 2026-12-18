import test from 'node:test';
import assert from 'node:assert/strict';
import {TYPES,newHole,seededRng,scoreHand,visibleCards,act,playComputerTurn} from '../engine.mjs';
import {EXAMPLE_SEEDS,otherCatalogue,comparisonKey,equalArnieRoute,saveComparison,recordCompletedHole,feedbackText} from '../lab-review.mjs';
const cards=types=>types.map((type,i)=>({id:'c'+i,type}));
const setup={seed:16,profile:'basic',starter:0,ruleset:'classic'};
function ended(settings){
 const game=newHole({rng:seededRng(settings.seed),starter:settings.starter,ruleset:settings.ruleset});
 while(game.phase!=='ended')playComputerTurn(game);
 return game;
}
test('verified example seeds have identical openings across catalogues and allow Arnie',()=>{
 const examples=[{source:'discard',type:'green',start:['recovery','rough']},{source:'stock',type:'recovery',start:['green','rough']},{source:'discard',type:'rough',start:['green','recovery']}];
 EXAMPLE_SEEDS.forEach((seed,i)=>{
  const a=newHole({rng:seededRng(seed)}),b=newHole({rng:seededRng(seed),ruleset:'arnie'});
  assert.deepEqual(a.players,b.players);assert.deepEqual(a.stock,b.stock);assert.deepEqual(a.discard,b.discard);
  const {source,type,start}=examples[i];assert.deepEqual(visibleCards(a.players[0]).map(c=>c.type).sort(),start);
  for(const g of [a,b]){act(g,{type:'draw',source});assert.equal(g.pending.type,type);act(g,{type:'swap',index:g.players[0].slots.findIndex(s=>!s.revealed)});}
  assert.equal(scoreHand(visibleCards(a.players[0])).total,-1);
  assert.equal(scoreHand(visibleCards(b.players[0]),'arnie').total,2);
 });
});
test('equal Arnie route is an explanation only and never modifies the official score',()=>{
 const hand=cards(['rough','recovery','green','fairway','putt','putt']),s=scoreHand(hand,'arnie'),before=structuredClone(s);
 assert.equal(s.total,2);assert.equal(s.recipes[0].name,'Birdie');assert.equal(s.penalty,-1);
 const route=equalArnieRoute(hand,s,'arnie');
 assert.equal(route.total,s.total);assert.equal(route.recipes[0].name,'Arnie');assert.deepEqual(route.penalties,[]);
 assert.deepEqual(s,before);assert.equal(equalArnieRoute(hand,s,'classic'),null);
});
test('inferior or already selected Arnies do not create misleading alternatives',()=>{
 const inferior=cards(['rough','recovery','green','short','putt','trees']);
 const s=scoreHand(inferior,'arnie');assert.equal(s.total,7);
 assert.equal(equalArnieRoute(inferior,s,'arnie'),null);
 const already=cards(['rough','recovery','green','bunker','short','putt']);
 assert.equal(equalArnieRoute(already,scoreHand(already,'arnie'),'arnie'),null);
 // Better non-Arnie route: Barkie +4 and unresolved Rough -1.
 const better=cards(['rough','recovery','green','trees','putt','putt']);
 assert.equal(scoreHand(better,'arnie').total,3);assert.equal(equalArnieRoute(better,scoreHand(better,'arnie'),'arnie'),null);
});
test('all 2,994 legal multisets: every alternate is a disjoint equal-score route and no valid tied Arnie explanation is missed',()=>{
 const types=Object.keys(TYPES);let n=0,alternates=0;
 function visit(hand,start){
  if(hand.length!==6){for(let i=start;i<types.length;i++)if(hand.filter(t=>t===types[i]).length<TYPES[types[i]].count)visit([...hand,types[i]],i);return;}
  n++;const h=cards(hand),official=scoreHand(h,'arnie'),alt=equalArnieRoute(h,official,'arnie'),rest=hand.slice();
  const possible=['rough','recovery','green'].every(t=>rest.includes(t));
  if(possible)for(const t of ['rough','recovery','green'])rest.splice(rest.indexOf(t),1);
  const expected=possible&&!official.recipes.some(r=>r.id==='arnie')&&2+scoreHand(rest,'arnie').total===official.total;
  assert.equal(Boolean(alt),expected,hand.join(','));
  if(!alt)return;alternates++;
  assert.equal(alt.total,official.total);
  const used=[...alt.recipes.flatMap(r=>r.cardIds),...alt.penalties.map(c=>c.id)];
  assert.equal(new Set(used).size,used.length);assert.ok(used.every(id=>h.some(c=>c.id===id)));
  assert.equal(alt.recipes.reduce((sum,r)=>sum+r.dots,0)+alt.penalties.reduce((sum,p)=>sum+p.dots,0),official.total);
 }
 visit([],0);assert.equal(n,2994);assert.ok(alternates>0);console.log({tested:n,equalRoutes:alternates});
});
test('paired results use exact seed/profile/starter, remain lab-only, and accept either catalogue first',()=>{
 const store=new Map(),b={...setup,ruleset:otherCatalogue(setup.ruleset)},g=ended(b);
 assert.equal(comparisonKey(setup),comparisonKey(b));
 assert.equal(otherCatalogue(b.ruleset),'classic');
 let pair=saveComparison(store,b,g,true);assert.ok(!pair.classic);assert.equal(pair.arnie.hintsUsed,true);
 pair=saveComparison(store,setup,ended(setup),false);
 assert.ok(pair.classic&&pair.arnie);assert.equal(pair.classic.hintsUsed,false);
 const change={...setup,seed:37};saveComparison(store,change,ended(change),false);
 assert.equal(store.size,2);assert.equal(store.get(comparisonKey(change)).arnie,undefined);
 for(const x of [{...setup,starter:1},{...setup,profile:'patient'}])assert.notEqual(comparisonKey(x),comparisonKey(setup));
 assert.throws(()=>recordCompletedHole(newHole(),setup,false));
 assert.throws(()=>recordCompletedHole(g,setup,false));
 assert.throws(()=>recordCompletedHole(g,{...b,starter:1},false));
});
test('feedback uses completed results, optional explicit preference and notes; replay resets stale feedback',()=>{
 const store=new Map(),b={...setup,ruleset:'arnie'};
 saveComparison(store,setup,ended(setup),false);let pair=saveComparison(store,b,ended(b),true);
 pair.preference='arnie';pair.notes='Keeping Rough was interesting.';
 const text=feedbackText(setup,pair,'Standard opponent');
 for(const s of ['Seed 16','Classic: You','Arnie trial: You','Hints used','Hints not used','Preference: Arnie trial','Keeping Rough'])assert.ok(text.includes(s),s);
 pair=saveComparison(store,b,ended(b),false);
 assert.equal(pair.notes,'');assert.equal(pair.preference,null);assert.equal(pair.arnie.hintsUsed,false);assert.ok(pair.classic);
});
