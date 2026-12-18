// TIPDots V0.1D.1 — match wrapper. No changes to any individual hole rule.
import {newHole,seededRng,act} from './engine.mjs?v=0.1.0';
export const MATCH_LENGTH=9;
export const SAVE_KEY='tipdots.match.v1';
const validSeed=n=>Number.isInteger(n)&&n>=0&&n<=4294967295;
const randomSeed=rng=>Math.floor(rng()*4294967296);
const current=m=>m.holes.at(-1);
export const currentHole=m=>current(m).game;
function deal(m,seed){
 if(!validSeed(seed))throw new Error('Invalid deal seed');
 const starter=m.opening^(m.holes.length%2);
 m.holes.push({seed,game:newHole({rng:seededRng(seed),starter})});
 return m;
}
export function createMatch({rng=Math.random,opening=Math.floor(rng()*2),seed=randomSeed(rng)}={}){
 if(![0,1].includes(opening))throw new Error('Invalid opening player');
 return deal({opening,holes:[]},seed);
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
  rows.push({hole:i+1,dots,point,lead,starter:g.starter,turns:g.players.map(p=>p.turns)});
 }
 const remaining=MATCH_LENGTH-rows.length,complete=remaining===0||Math.abs(lead)>remaining;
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
 return JSON.stringify({version:1,opening:m.opening,holes:m.holes.map(({seed,game:g})=>({
  seed,moves:g.history.map(({source,type,index})=>({source,type,index})),
  pending:g.phase==='resolve'?g.source:null
 }))});
}
export function restoreMatch(raw){
 if(typeof raw!=='string'||raw.length>50000)throw new Error('Invalid save');
 const s=JSON.parse(raw);
 if(s?.version!==1||![0,1].includes(s.opening)||!Array.isArray(s.holes)||s.holes.length<1||s.holes.length>MATCH_LENGTH)throw new Error('Incompatible saved match');
 const m={opening:s.opening,holes:[]};
 for(const [i,h] of s.holes.entries()){
  if(!h||!validSeed(h.seed)||!Array.isArray(h.moves)||h.moves.length>16||![null,'stock','discard'].includes(h.pending))throw new Error('Invalid saved hole');
  if(i>0&&(currentHole(m).phase!=='ended'||matchStatus(m).complete))throw new Error('Invalid match progression');
  deal(m,h.seed);
  const g=currentHole(m);
  for(const move of h.moves){
   if(!move||!['swap','reject'].includes(move.type)||!Number.isInteger(move.index)||!['stock','discard'].includes(move.source))throw new Error('Invalid saved move');
   act(g,{type:'draw',source:move.source});act(g,{type:move.type,index:move.index});
  }
  if(h.pending!==null)act(g,{type:'draw',source:h.pending});
 }
 return m;
}
export function scorecardRows(m){
 const {rows}=matchStatus(m);
 return Array.from({length:MATCH_LENGTH},(_,i)=>rows[i]??{hole:i+1,dots:null,point:null,lead:null});
}
export function standingText(lead){return lead===null?'—':lead===0?'AS':Math.abs(lead)+(lead>0?' UP':' DN');}
