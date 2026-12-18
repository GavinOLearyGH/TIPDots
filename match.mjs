// Match wrapper: a catalogue is immutable for the life of a match.
// v1/v2: original nine-hole rules; v3: original shorter matches; v4: fixed par-36 course.
import {STANDARD_RULESET,RULESETS,newHole,seededRng,act} from './engine.mjs?v=0.1f';
import {COURSE_ID,COURSE_PARS,COURSE_PAR,courseParAt,newCourseVariant,variantAct} from './course-rules.mjs?v=0.1h';
export {COURSE_ID,COURSE_PARS,COURSE_PAR};
export const MATCH_LENGTH=9;
export const MATCH_LENGTHS=Object.freeze([3,6,9]);
const lengthOf=m=>m.length??MATCH_LENGTH;
export const SAVE_KEY='tipdots.match.v1';
const validSeed=n=>Number.isInteger(n)&&n>=0&&n<=4294967295;
const randomSeed=rng=>Math.floor(rng()*4294967296);
const current=m=>m.holes.at(-1);
export const currentHole=m=>current(m).game;
function deal(m,seed){
 if(!validSeed(seed))throw new Error('Invalid deal seed');
 const starter=m.opening^(m.holes.length%2);
 const game=m.course===COURSE_ID?newCourseVariant({seed,starter,ruleset:m.ruleset,par:courseParAt(m.holes.length+1),holdOnce:true}):newHole({rng:seededRng(seed),starter,ruleset:m.ruleset});
 m.holes.push({seed,game});
 return m;
}
export function createMatch({rng=Math.random,opening=Math.floor(rng()*2),seed=randomSeed(rng),ruleset=STANDARD_RULESET,length=MATCH_LENGTH,course=null}={}){
 if(!MATCH_LENGTHS.includes(length))throw new Error('Unsupported match length');
 if(!Object.hasOwn(RULESETS,ruleset))throw new Error('Invalid catalogue');
 if(![0,1].includes(opening))throw new Error('Invalid opening player');
 if(course!==null&&(course!==COURSE_ID||length!==MATCH_LENGTH||ruleset!==STANDARD_RULESET))throw new Error('Invalid course match');
 return deal({opening,ruleset,length,...(course?{course}:{}),holes:[]},seed);
}
export function matchStatus(m){
 let lead=0,totals=[0,0],won=0,lost=0,halved=0;
 const rows=[];
 for(let i=0;i<m.holes.length;i++){
  const g=m.holes[i].game;
  if(g.phase!=='ended')break;
  const dots=g.results.map(r=>r.total),point=Math.sign(dots[0]-dots[1]);
  lead+=point;totals[0]+=dots[0];totals[1]+=dots[1];
  if(point===1)won++;else if(point===-1)lost++;else halved++;
  rows.push({hole:i+1,...(m.course===COURSE_ID?{par:courseParAt(i+1)}:{}),dots,point,lead,starter:g.starter,turns:g.players.map(p=>p.turns)});
 }
 const remaining=lengthOf(m)-rows.length,complete=remaining===0||Math.abs(lead)>remaining;
 const winner=!complete?undefined:lead>0?0:lead<0?1:null;
 const standing=lead===0?'All square':Math.abs(lead)+(lead>0?' UP':' DOWN');
 const margin=complete&&lead!==0?(remaining>0?Math.abs(lead)+' & '+remaining:Math.abs(lead)+' UP'):'';
 const result=!complete?null:winner===null?'Match halved':winner===0?'You win '+margin:'Computer wins '+margin;
 return {rows,lead,totals,won,lost,halved,remaining,complete,winner,standing,margin,result,hole:m.holes.length};
}
export function advanceMatch(m,{rng=Math.random,seed=randomSeed(rng)}={}){
 if(currentHole(m).phase!=='ended'||matchStatus(m).complete)throw new Error('Cannot advance this match');
 return deal(m,seed);
}
// Persist only seeds and public move choices. Restore with the original engine;
// this prevents duplicate scoring and independently validates every saved action.
export function serializeMatch(m){
 const ruleset=m.ruleset??'classic',length=lengthOf(m);
 if(!MATCH_LENGTHS.includes(length)||m.holes.length<1||m.holes.length>length)throw new Error('Invalid match length');
 if(!Object.hasOwn(RULESETS,ruleset)||m.holes.some(({game:g})=>(g.ruleset??'classic')!==ruleset))throw new Error('Mixed match catalogues');
 const course=m.course??null;
 if(course!==null&&(course!==COURSE_ID||length!==MATCH_LENGTH||ruleset!==STANDARD_RULESET))throw new Error('Invalid course match');
 if(m.holes.some(({game:g},i)=>course?g.trial?.par!==courseParAt(i+1)||g.trial?.holdOnce!==true||g.maxTurns!==8:!!g.trial||g.history.some(x=>x.type==='hold')))throw new Error('Mixed hole variants');
 return JSON.stringify({...(course?{version:4,course,length,ruleset}:length!==MATCH_LENGTH?{version:3,length,ruleset}:ruleset==='classic'?{version:1}:{version:2,ruleset}),opening:m.opening,holes:m.holes.map(({seed,game:g})=>({
  seed,moves:g.history.map(({source,type,index})=>({source,type,index})),
  pending:g.phase==='resolve'?g.source:null
 }))});
}
export function restoreMatch(raw){
 if(typeof raw!=='string'||raw.length>50000)throw new Error('Invalid save');
 const s=JSON.parse(raw);
 if(![1,2,3,4].includes(s?.version)||![0,1].includes(s.opening)||!Array.isArray(s.holes))throw new Error('Incompatible saved match');
 const length=[3,4].includes(s.version)?s.length:MATCH_LENGTH;
 if(!MATCH_LENGTHS.includes(length)||(s.version===3&&length===MATCH_LENGTH)||(s.version===4&&length!==MATCH_LENGTH)||(![3,4].includes(s.version)&&Object.hasOwn(s,'length'))||s.holes.length<1||s.holes.length>length)throw new Error('Invalid saved match length');
 const ruleset=s.version===1?'classic':s.ruleset;
 if(!Object.hasOwn(RULESETS,ruleset)||(s.version===1&&Object.hasOwn(s,'ruleset')))throw new Error('Incompatible scoring catalogue');
 const course=s.version===4?s.course:null;
 if((s.version===4&&(course!==COURSE_ID||ruleset!==STANDARD_RULESET))||(s.version!==4&&Object.hasOwn(s,'course')))throw new Error('Invalid saved course');
 const m={opening:s.opening,ruleset,length,...(course?{course}:{}),holes:[]};
 for(const [i,h] of s.holes.entries()){
  if(!h||!validSeed(h.seed)||!Array.isArray(h.moves)||h.moves.length>16||![null,'stock','discard'].includes(h.pending))throw new Error('Invalid saved hole');
  if(i>0&&(currentHole(m).phase!=='ended'||matchStatus(m).complete))throw new Error('Invalid match progression');
  deal(m,h.seed);
  const g=currentHole(m);
  for(const move of h.moves){
   if(!move||!['stock','discard'].includes(move.source))throw new Error('Invalid saved move');
   const hold=move.type==='hold';
   if(hold?(!course||move.source!=='stock'||Object.hasOwn(move,'index')):(!['swap','reject'].includes(move.type)||!Number.isInteger(move.index)))throw new Error('Invalid saved move');
   act(g,{type:'draw',source:move.source});
   if(hold)variantAct(g,{type:'hold'});else act(g,{type:move.type,index:move.index});
  }
  if(h.pending!==null)act(g,{type:'draw',source:h.pending});
 }
 return m;
}
export function scorecardRows(m){
 const {rows}=matchStatus(m);
 return Array.from({length:lengthOf(m)},(_,i)=>rows[i]??{hole:i+1,...(m.course===COURSE_ID?{par:courseParAt(i+1)}:{}),dots:null,point:null,lead:null});
}
export function standingText(lead){return lead===null?'—':lead===0?'AS':Math.abs(lead)+(lead>0?' UP':' DN');}
