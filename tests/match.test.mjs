import test from 'node:test';
import assert from 'node:assert/strict';
import {newHole,seededRng,act,computerMove,playComputerTurn,legalActions,scoreHand} from '../engine.mjs';
import {createMatch,advanceMatch,currentHole,matchStatus,serializeMatch,restoreMatch,scorecardRows,standingText} from '../match.mjs';
function fixture(points) {
 return {opening:0,holes:points.map((p,i)=>({seed:i,game:{phase:'ended',starter:i%2,results:[{total:p>=0?3:2},{total:p<=0?3:2}],players:[{turns:4},{turns:4}]}}))};
}
test('match status: all square, wins/losses/halves and net dots independent',()=>{
 const m=fixture([1,0,-1,1]);let s=matchStatus(m);
 assert.equal(s.lead,1);assert.equal(s.standing,'1 UP');assert.equal(s.remaining,5);
 assert.deepEqual([s.won,s.halved,s.lost],[2,1,1]);assert.equal(s.complete,false);
 assert.equal(scorecardRows(m).length,9);assert.equal(scorecardRows(m)[4].dots,null);
 assert.equal(standingText(-2),'2 DN');assert.equal(standingText(0),'AS');
 const example={opening:0,holes:[[3,3],[6,5],[5,4],[-1,3],[6,7],[4,1],[1,6],[4,2],[4,3]].map((dots,i)=>({seed:i,game:{phase:'ended',starter:i%2,results:dots.map(total=>({total})),players:[{turns:4},{turns:4}]}}))};
 const final=matchStatus(example);assert.equal(final.result,'You win 2 UP');assert.deepEqual(final.totals,[32,34]);
});
test('early clinch: five-and-four, three-and-two, two-and-one and losses',()=>{
 for(const [points,result] of [
 [[1,1,1,1,1],'You win 5 & 4'],
 [[1,1,1,0,0,0,0],'You win 3 & 2'],
 [[1,1,0,0,0,0,0,0],'You win 2 & 1'],
 [[-1,-1,-1,-1,-1],'Computer wins 5 & 4']]){
  const m=fixture(points),s=matchStatus(m);assert.equal(s.complete,true);assert.equal(s.result,result);
  assert.throws(()=>advanceMatch(m),/Cannot advance/);
 }
 assert.equal(matchStatus(fixture([1,1,1,0,0,0])).complete,false); // 3 up with 3 left
});
test('nine holes all square are halved; total Dots never break a tie',()=>{
 const m=fixture([1,-1,0,1,-1,0,1,-1,0]);
 m.holes[0].game.results[0].total=8;
 const s=matchStatus(m);assert.equal(s.winner,null);assert.equal(s.result,'Match halved');assert.notEqual(s.totals[0],s.totals[1]);
 assert.throws(()=>advanceMatch(m));
});
test('fresh 72-card deck, alternating starters, no advance while hole active',()=>{
 const m=createMatch({opening:1,seed:101});let g=currentHole(m);
 assert.equal(g.starter,1);assert.throws(()=>advanceMatch(m));
 while(g.phase!=='ended')playComputerTurn(g);
 advanceMatch(m,{seed:102});g=currentHole(m);assert.equal(g.starter,0);
 assert.equal(g.stock.length+g.discard.length+12,72);
 assert.deepEqual(g,newHole({rng:seededRng(102),starter:0,ruleset:m.ruleset}));
});
test('resume pending draw exactly, reject and swap remain legal, no phantom result',()=>{
 for(const source of ['stock','discard']){
  const m=createMatch({opening:0,seed:101});let g=currentHole(m);
  act(g,{type:'draw',source});const r=restoreMatch(serializeMatch(m));assert.deepEqual(r,m);
  assert.deepEqual(legalActions(currentHole(r)),legalActions(g));assert.equal(matchStatus(r).rows.length,0);
  const action=legalActions(g).find(a=>a.type===(source==='stock'?'reject':'swap'));
  act(g,action);act(currentHole(r),action);assert.deepEqual(r,m);
 }
});
test('corrupt saves, illegal moves, excessive holes, and incomplete prior hole are rejected',()=>{
 for(const bad of ['no',JSON.stringify({version:2,opening:0,holes:[]}),JSON.stringify({version:1,opening:0,holes:[{seed:-1,moves:[],pending:null}]}),
 JSON.stringify({version:1,opening:0,holes:[{seed:1,moves:[{source:'discard',type:'reject',index:0}],pending:null}]}),
 JSON.stringify({version:1,opening:0,holes:[{seed:1,moves:[],pending:null},{seed:2,moves:[],pending:null}]})]){
  assert.throws(()=>restoreMatch(bad));
 }
});
test('400 complete seeded matches: legal progress, replay from every completed hole, authentic clinch, no double counts',()=>{
 let early=0,halved=0,holes=0;
 for(let i=0;i<400;i++){
  const rng=seededRng(500+i);let m=createMatch({rng,opening:i%2});
  for(;;){
   const g=currentHole(m);
   while(g.phase!=='ended')playComputerTurn(g);
   holes++;let restored=restoreMatch(serializeMatch(m));
   assert.deepEqual(restored,m);
   const s=matchStatus(restored);assert.equal(s.rows.length,m.holes.length);assert.equal(s.rows.length+s.remaining,9);
   assert.deepEqual(s.totals,[0,1].map(p=>m.holes.reduce((n,h)=>n+h.game.results[p].total,0)));
   assert.equal(s.lead,s.won-s.lost);
   assert.equal(g.starter,m.opening^((m.holes.length-1)%2));
   for(const [p,sc] of g.results.entries())assert.deepEqual(sc,scoreHand(g.players[p].slots.map(s=>s.card),g.ruleset));
   assert.equal(new Set([...g.stock,...g.discard,...g.players.flatMap(p=>p.slots.map(s=>s.card))].map(c=>c.id)).size,72);
   if(s.complete){early+=s.remaining>0;halved+=s.winner===null;assert(s.remaining===0||Math.abs(s.lead)>s.remaining);assert.throws(()=>advanceMatch(restored));break;}
   assert(Math.abs(s.lead)<=s.remaining);m=advanceMatch(restored,{rng});
  }
 }
 assert(early>0&&halved>0);console.log(JSON.stringify({matches:400,holes,early,halved}));
});
