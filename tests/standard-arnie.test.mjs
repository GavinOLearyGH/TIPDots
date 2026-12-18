import test from 'node:test';
import assert from 'node:assert/strict';
import {STANDARD_RULESET,recipesFor,newHole,seededRng,act,scoreHand,playComputerTurn,visibleCards} from '../engine.mjs';
import {createMatch,restoreMatch,serializeMatch,currentHole,advanceMatch,matchStatus} from '../match.mjs';
// Exact real V0.1E.3 v1 save. This hole was halved +3/+3; rescoring under
// Arnie would incorrectly change it to a +4/+3 win.
const OLD_SAVE='{"version":1,"opening":0,"holes":[{"seed":29,"moves":[{"source":"discard","type":"swap","index":1},{"source":"discard","type":"swap","index":0},{"source":"stock","type":"swap","index":2},{"source":"discard","type":"swap","index":1},{"source":"stock","type":"swap","index":3},{"source":"stock","type":"swap","index":2},{"source":"stock","type":"swap","index":4},{"source":"stock","type":"swap","index":3}],"pending":null}]}';
test('standard catalogue now contains eight recipes and scores the new Arnie route',()=>{
 assert.equal(STANDARD_RULESET,'arnie');assert.equal(recipesFor(STANDARD_RULESET).length,8);
 const g=newHole({rng:seededRng(16),starter:0,ruleset:STANDARD_RULESET});
 act(g,{type:'draw',source:'discard'});act(g,{type:'swap',index:1});
 const actual=scoreHand(visibleCards(g.players[0]),g.ruleset);
 assert.equal(actual.total,2);assert.equal(actual.recipes[0].name,'Arnie');
 assert.equal(scoreHand(visibleCards(g.players[0]),'classic').total,-1);
});
test('actual old saved hole is still halved and retains its exact v1 save; all remaining holes use the original catalogue',()=>{
 let m=restoreMatch(OLD_SAVE);assert.equal(m.ruleset,'classic');
 let g=currentHole(m);assert.deepEqual(g.results.map(s=>s.total),[3,3]);
 assert.deepEqual(g.players.map(p=>scoreHand(p.slots.map(s=>s.card),'arnie').total),[4,3]);
 assert.equal(matchStatus(m).halved,1);assert.equal(serializeMatch(m),OLD_SAVE);
 let n=0;
 while(!matchStatus(m).complete){
  advanceMatch(m,{seed:1000+n++});g=currentHole(m);assert.equal(g.ruleset,undefined);
  while(g.phase!=='ended')playComputerTurn(g);
  m=restoreMatch(serializeMatch(m));assert.equal(m.ruleset,'classic');assert.equal(JSON.parse(serializeMatch(m)).version,1);
  assert.deepEqual(m.holes[0].game.results.map(s=>s.total),[3,3]);
 }
});
test('new Play 9 defaults to Arnie, stores v2 catalogue, and restores pending stock/Active Pile draws',()=>{
 for(const source of ['stock','discard']){
  let m=createMatch({opening:0,seed:16}),g=currentHole(m);
  assert.equal(m.ruleset,STANDARD_RULESET);assert.equal(g.ruleset,STANDARD_RULESET);
  act(g,{type:'draw',source});
  const encoded=JSON.parse(serializeMatch(m));assert.equal(encoded.version,2);assert.equal(encoded.ruleset,'arnie');
  let r=restoreMatch(JSON.stringify(encoded));assert.deepEqual(r,m);
  act(currentHole(r),{type:'swap',index:1});while(currentHole(r).phase!=='ended')playComputerTurn(currentHole(r));
  assert.deepEqual(restoreMatch(serializeMatch(r)),r);advanceMatch(r,{seed:42});
  assert.equal(currentHole(r).ruleset,STANDARD_RULESET);
 }
});
test('unknown/missing or mixed save catalogues are rejected rather than silently rescoring',()=>{
 const raw=JSON.parse(OLD_SAVE);
 for(const bad of [{...raw,ruleset:'arnie'},{...raw,version:2},{...raw,version:2,ruleset:'new-rule'},{...raw,version:3,ruleset:'arnie'}])assert.throws(()=>restoreMatch(JSON.stringify(bad)));
 const m=createMatch({opening:0,seed:16});m.ruleset='classic';assert.throws(()=>serializeMatch(m),/Mixed match catalogues/);
 assert.throws(()=>createMatch({ruleset:'new-rule'}));
});
test('legacy pending v1 draws remain on Classic, byte-for-byte and with the same card identities',()=>{
 for(const source of ['stock','discard']){
  const raw=JSON.stringify({version:1,opening:0,holes:[{seed:16,moves:[],pending:source}]});
  const m=restoreMatch(raw),g=currentHole(m),expected=newHole({rng:seededRng(16),starter:0});
  act(expected,{type:'draw',source});
  assert.deepEqual(g,expected);assert.equal(serializeMatch(m),raw);
  assert.equal(m.ruleset,'classic');
  act(g,{type:'swap',index:1});
  assert.deepEqual(currentHole(restoreMatch(serializeMatch(m))),g);
 }
});
