// V0.1H par-based hole setup and one Hold, using the unchanged original engine.
// Hold is a choice only with one hidden card left, before the final reply.
import {newHole,createDeck,shuffle,seededRng,act,legalActions,visibleCards,revealCount,scoreHand,computerMove} from './engine.mjs?v=0.1f';
export const PAR_REVEALS=Object.freeze({3:3,4:2,5:1});
export const COURSE_ID='par36-v1';
export const COURSE_PARS=Object.freeze([4,4,3,5,4,4,3,5,4]);
export const COURSE_PAR=COURSE_PARS.reduce((a,b)=>a+b,0);
export function courseParAt(hole){
 if(!Number.isInteger(hole)||hole<1||hole>COURSE_PARS.length)throw new Error('Invalid course hole');
 return COURSE_PARS[hole-1];
}
export function newCourseVariant({seed,starter=0,ruleset='arnie',par=4,holdOnce=true}){
 if(!Number.isInteger(seed)||seed<0||seed>4294967295||!Object.hasOwn(PAR_REVEALS,par)||typeof par!=='number'||typeof holdOnce!=='boolean')throw new Error('Invalid hole variant');
 const g=newHole({rng:seededRng(seed),starter,ruleset});
 // Reproduce the original visibility shuffle; physical cards and deck are fixed.
 const replay=seededRng(seed);shuffle(createDeck(),replay);
 for(const p of g.players){
  const order=shuffle([0,1,2,3,4,5],replay);
  if(p.slots.some((s,i)=>s.revealed!==order.slice(0,2).includes(i)))throw new Error('Visibility order does not match engine');
  for(const [i,s] of p.slots.entries())s.revealed=order.slice(0,PAR_REVEALS[par]).includes(i);
 }
 g.trial={par,holdOnce};
 return g;
}
export const holdsUsed=(g,p)=>g.history.filter(m=>m.player===p&&m.type==='hold').length;
export function canHoldOnStock(g){
 return !!g.trial?.holdOnce&&g.phase!=='ended'&&g.finisher===null&&
 revealCount(g.players[g.active])===5&&g.players[g.active].turns<g.maxTurns-1&&holdsUsed(g,g.active)===0;
}
export const canHold=g=>g.phase==='resolve'&&g.source==='stock'&&canHoldOnStock(g);
export function variantActions(g){
 return [...legalActions(g),...(canHold(g)?[{type:'hold'}]:[])];
}
export function variantAct(g,a){
 if(a.type!=='hold')return act(g,a);
 if(!canHold(g)||!g.pending||a.index!==undefined||a.source!==undefined)throw new Error('Illegal Hold');
 // The preconditions guarantee a non-terminal turn, with no change to slots.
 const p=g.active,card=g.pending,move={type:'hold',source:'stock',outgoing:card.type,player:p};
 g.discard.push(card);g.players[p].turns++;g.history.push(move);g.lastMove=move;
 g.pending=null;g.source=null;g.phase='draw';
 g.active=g.players[1-p].turns<g.maxTurns?1-p:p;
 return g;
}
export function chooseCourseMove(g){
 if(g.phase==='ended')return null;
 const normal=computerMove(g);
 if(canHold(g)&&normal.type==='reject'){
  const p=g.players[g.active],o=g.players[1-g.active];
  if(scoreHand(visibleCards(p),g.ruleset).total<scoreHand(visibleCards(o),g.ruleset).total)return {type:'hold'};
 }
 return normal;
}
export function playCourseTurn(g){
 if(g.phase==='ended')return g;
 if(g.phase==='draw')variantAct(g,chooseCourseMove(g));
 variantAct(g,chooseCourseMove(g));return g;
}
