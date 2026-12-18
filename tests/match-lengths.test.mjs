import test from 'node:test';
import assert from 'node:assert/strict';
import {seededRng,act,playComputerTurn,scoreHand,legalActions} from '../engine.mjs';
import {MATCH_LENGTHS,createMatch,currentHole,advanceMatch,matchStatus,serializeMatch,restoreMatch,scorecardRows} from '../match.mjs';

function fixture(length,points){
 return {opening:0,length,holes:points.map((p,i)=>({seed:i,game:{phase:'ended',starter:i%2,results:[{total:p>=0?3:2},{total:p<=0?3:2}],players:[{turns:4},{turns:4}]}}))};
}
test('only Play 3, 6 and 9 use the match wrapper; Play 18 is not supported',()=>{
 assert.deepEqual(MATCH_LENGTHS,[3,6,9]);
 for(const length of [0,1,2,4,7,12,18,'3',null])assert.throws(()=>createMatch({length}),/Unsupported/);
});
test('Play 3: 2 & 1 clinch, never clinch with lead equal to remaining, full-length tie',()=>{
 for(const [points,result] of [[[1,1],'You win 2 & 1'],[[-1,-1],'Computer wins 2 & 1'],[[1,-1,0],'Match halved'],[[1,0,1],'You win 2 UP']]){
  const m=fixture(3,points),s=matchStatus(m);
  assert.equal(s.complete,true);assert.equal(s.result,result);assert.equal(scorecardRows(m).length,3);assert.throws(()=>advanceMatch(m));
 }
 assert.equal(matchStatus(fixture(3,[1,0])).complete,false);
 assert.equal(scorecardRows(fixture(3,[1,1]))[2].dots,null);
});
test('Play 6: 4 & 2 clinch, three up after three is not final; six-hole tie',()=>{
 for(const [points,result] of [[[1,1,1,1],'You win 4 & 2'],[[-1,-1,-1,-1],'Computer wins 4 & 2'],[[1,1,-1,-1,0,0],'Match halved'],[[1,0,-1,1,0,1],'You win 2 UP']]){
  const m=fixture(6,points),s=matchStatus(m);
  assert.equal(s.complete,true);assert.equal(s.result,result);assert.equal(scorecardRows(m).length,6);assert.throws(()=>advanceMatch(m));
 }
 assert.equal(matchStatus(fixture(6,[1,1,1])).complete,false);
 assert.equal(scorecardRows(fixture(6,[1,1,1,1]))[4].dots,null);
});
test('old nine-hole v1 and v2 saves retain byte-identical format and correct length',()=>{
 for(const header of [{version:1},{version:2,ruleset:'arnie'}]){
  const raw=JSON.stringify({...header,opening:0,holes:[{seed:16,moves:[],pending:'stock'}]});
  const m=restoreMatch(raw);assert.equal(m.length,9);assert.equal(serializeMatch(m),raw);assert.equal(scorecardRows(m).length,9);
 }
});
test('shorter match pending stock and Active Pile draws restore exactly with length',()=>{
 for(const length of [3,6])for(const source of ['stock','discard']){
  const match=createMatch({length,seed:16,opening:0});
  act(currentHole(match),{type:'draw',source});
  const raw=serializeMatch(match),r=restoreMatch(raw);
  assert.equal(JSON.parse(raw).version,3);assert.equal(JSON.parse(raw).length,length);
  assert.deepEqual(r,match);assert.equal(matchStatus(r).remaining,length);
  const a=legalActions(currentHole(r)).find(a=>a.type==='swap');
  act(currentHole(r),a);act(currentHole(match),a);assert.deepEqual(r,match);
 }
});
test('invalid short-length saves and legacy saves falsely claiming a length are rejected',()=>{
 const raw=JSON.parse(serializeMatch(createMatch({length:3,seed:16,opening:0})));
 for(const length of [undefined,0,1,4,9,18,'3',null])assert.throws(()=>restoreMatch(JSON.stringify({...raw,length})));
 for(const version of [1,2])assert.throws(()=>restoreMatch(JSON.stringify({...raw,version})));
 assert.throws(()=>restoreMatch(JSON.stringify({...raw,holes:Array(4).fill(raw.holes[0])})));
 assert.throws(()=>restoreMatch(JSON.stringify({...raw,ruleset:'unknown'})));
});
test('800 complete seeded short matches: scoring, card conservation, all ties/clinch/lengths, resume at every hole',()=>{
 const stats=[];
 for(const length of [3,6]){
  let early=0,halved=0,holes=0;
  for(let i=0;i<400;i++){
   const rng=seededRng(20270100+i),opening=i%2;let m=createMatch({length,rng,opening});
   for(;;){
    const g=currentHole(m);assert.equal(g.ruleset,'arnie');assert.equal(g.starter,opening^((m.holes.length-1)%2));
    while(g.phase!=='ended')playComputerTurn(g);
    holes++;const r=restoreMatch(serializeMatch(m));assert.deepEqual(r,m);assert.equal(r.length,length);
    const s=matchStatus(r);assert.equal(s.rows.length+s.remaining,length);assert.equal(s.rows.length,r.holes.length);
    assert.equal(s.lead,s.won-s.lost);assert.equal(scorecardRows(r).length,length);
    assert.deepEqual(s.totals,[0,1].map(p=>r.holes.reduce((n,h)=>n+h.game.results[p].total,0)));
    for(const [p,sc] of g.results.entries())assert.deepEqual(sc,scoreHand(g.players[p].slots.map(s=>s.card),g.ruleset));
    assert.equal(new Set([...g.stock,...g.discard,...g.players.flatMap(p=>p.slots.map(s=>s.card))].map(c=>c.id)).size,72);
    if(s.complete){early+=s.remaining>0;halved+=s.winner===null;assert(s.remaining===0||Math.abs(s.lead)>s.remaining);assert.throws(()=>advanceMatch(r));break;}
    assert(Math.abs(s.lead)<=s.remaining);m=advanceMatch(r,{rng});
   }
  }
  assert(early>0&&halved>0);stats.push({length,matches:400,holes,early,halved});
 }
 console.log(JSON.stringify(stats));
});
