import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {createDotsTouch,finalizedResults} from '../daily-touch.mjs';
import {GENERATION_KEY} from '../touch-identity.mjs';
import {createMatch,currentHole,serializeMatch,restoreMatch,advanceMatch,SAVE_KEY,COURSE_ID,matchStatus} from '../match.mjs';
import {playCourseTurn} from '../course-rules.mjs';
import {newHole,seededRng} from '../engine.mjs';
import {createMemoryStore,validateEvent} from '../vendor/tipcore-0.5.0/daily-touch/1.0.0/index.mjs';
const time='2026-01-01T04:59:59.999Z';
const facts=game=>({mode:'quick',isLab:false,previousPhase:'resolve',game,completedAt:time});
function ended(seed){const g=newHole({rng:seededRng(seed),ruleset:'arnie'});while(g.phase!=='ended')playCourseTurn(g);return g;}
function harness(){
 const data=new Map(),storage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v)};
 let n=0;const makeToken=()=>String(++n).padStart(32,'0');
 const gen=new Map(),holes=new Map();
 const identity={
  async generation(b,t,guard){if(!guard())return null;let old=gen.get(b);if(t){gen.set(b,{new:true,t});return t;}if(old?.new)return null;if(!old){old={t:makeToken()};gen.set(b,old);}return old.t;},
  async hole(g,b,i,s,guard){if(!guard())return null;const k=g+':'+i;let row=holes.get(k);if(!row){row={s,t:makeToken(),at:null};holes.set(k,row);}return row.s===s?row.t:null;},
  async claim(g,i,s,t,at,guard){const row=holes.get(g+':'+i);if(!guard()||row?.t!==t||row.s!==s)return null;return row.at??(row.at=at);}
 };
 const memory=createMemoryStore(),events=[];
 const ledger={record:async e=>{events.push(e);return memory.record(e);}};
 const connect=(extra={})=>createDotsTouch({getStorage:()=>storage,identity,ledger,makeToken,...extra});
 const save=(producer,c,m)=>{const raw=serializeMatch(m);storage.setItem(SAVE_KEY,raw);producer.saved(c,raw);assert.equal(storage.getItem(SAVE_KEY),raw);};
 return {storage,connect,save,memory,events};
}
test('exact pinned Daily Touch bundle bytes',()=>{const pin=JSON.parse(readFileSync('vendor/tipcore-0.5.0/PIN.json'));assert.equal(pin.sourceCommit,'48ca31adf43dab821e95dca7d4bcdb4b513037df');for(const f of pin.files)assert.equal(createHash('sha256').update(readFileSync(f.path)).digest('hex'),f.sha256,f.path);});
test('real quick win/loss/halve each qualifies once; replay distinct; no private fields',async()=>{
 const h=harness(),p=h.connect(),outcomes=new Set();let count=0;
 for(let seed=1;seed<200&&outcomes.size<3;seed++){
  const g=ended(seed);if(outcomes.has(g.winner))continue;outcomes.add(g.winner);const d=p.quick();
  assert.ok(finalizedResults(g));await Promise.all([p.complete(d,facts(g)),p.complete(d,facts(g))]);count++;
 }
 assert.equal(outcomes.size,3);assert.equal((await h.memory.read()).summary.totalActivities,count);assert.equal(h.events.length,count);
 await p.complete(p.quick(),facts(ended(1)));assert.equal((await h.memory.read()).summary.totalActivities,4);
 for(const e of h.events){assert.ok(validateEvent(e));assert.equal(e.productId,'tipdots');assert.equal(e.activityType,'hole-completed');assert.equal(e.participationDate,'2025-12-31');assert.equal(Object.keys(e).length,7);}
});
test('no activity on lab, incomplete, restored, malformed final result, invalid clock or absent explicit normal mode',async()=>{
 const h=harness(),p=h.connect(),g=ended(10);
 for(const change of [{isLab:true},{isLab:undefined},{previousPhase:'ended'},{mode:'lab'},{game:newHole()},{game:{...g,results:[]}},{completedAt:'bad'}])assert.equal(await p.complete(p.quick(),{...facts(g),...change}),null);
 assert.equal((await h.memory.read()).summary.totalActivities,0);
});
test('all match formats preserve save bytes and credit each completed ordinal; resumed same hole and same-seed replay',async()=>{
 for(const length of [3,6,9]){
  const h=harness(),p=h.connect(),m=createMatch({length,opening:0,seed:42,...(length===9?{course:COURSE_ID}:{})});
  const c=p.match(m,{freshMatch:true});h.save(p,c,m);const d=p.hole(c,m);
  const q=h.connect(),clone=restoreMatch(serializeMatch(m)),cc=q.match(clone);h.save(q,cc,clone);const dd=q.hole(cc,clone);
  await Promise.all([d.identity,dd.identity]);
  for(const game of [currentHole(m),currentHole(clone)])while(game.phase!=='ended')playCourseTurn(game);
  h.save(p,c,m);await p.complete(d,{...facts(currentHole(m)),mode:'match'});
  h.save(q,cc,clone);await q.complete(dd,{...facts(currentHole(clone)),mode:'match',completedAt:'2026-01-01T05:00:00.000Z'});
  assert.equal((await h.memory.read()).summary.totalActivities,1);
  assert.equal(h.events[0].eventId,h.events[1].eventId);assert.equal(h.events[0].completedAt,h.events[1].completedAt);
  if(!matchStatus(m).complete){advanceMatch(m,{seed:43});h.save(p,c,m);const d2=p.hole(c,m);while(currentHole(m).phase!=='ended')playCourseTurn(currentHole(m));h.save(p,c,m);await p.complete(d2,{...facts(currentHole(m)),mode:'match'});assert.equal((await h.memory.read()).summary.totalActivities,2);}
  const replay=createMatch({length,opening:0,seed:42,...(length===9?{course:COURSE_ID}:{})}),r=p.match(replay,{freshMatch:true});h.save(p,r,replay);const rd=p.hole(r,replay);while(currentHole(replay).phase!=='ended')playCourseTurn(currentHole(replay));h.save(p,r,replay);await p.complete(rd,{...facts(currentHole(replay)),mode:'match'});assert.notEqual(h.events.at(-1).eventId,h.events[0].eventId);
 }
});
test('unavailable ledger retry is identical; failure does not throw or alter gameplay',async()=>{
 const h=harness(),events=[],p=h.connect({ledger:{record:async e=>{events.push(e);return {status:'unavailable'};}}});
 const g=ended(1),before=JSON.stringify(g);await p.complete(p.quick(),facts(g));assert.equal(events.length,2);assert.deepEqual(events[0],events[1]);assert.equal(JSON.stringify(g),before);
 const failed=h.connect({ledger:{record(){throw Error('blocked');}}});assert.equal(await failed.complete(failed.quick(),facts(g)),null);
});
test('absent/corrupt or ambiguous identity fails closed',async()=>{
 const h=harness(),p=h.connect(),m=createMatch({length:3,seed:22,opening:0}),c=p.match(m,{freshMatch:true});h.save(p,c,m);const d=p.hole(c,m);await d.identity;
 h.storage.setItem(GENERATION_KEY,'bad');while(currentHole(m).phase!=='ended')playCourseTurn(currentHole(m));h.save(p,c,m);
 assert.equal(await p.complete(d,{...facts(currentHole(m)),mode:'match'}),null);assert.equal((await h.memory.read()).summary.totalActivities,0);
});
