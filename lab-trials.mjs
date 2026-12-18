// V0.1G isolated lab experiments. No standard-mode imports or persistence.
import {newHole,createDeck,shuffle,seededRng,act,legalActions,visibleCards,revealCount,scoreHand} from './engine.mjs?v=0.1f';
import {choose,chooseHoldCandidate,PROFILES} from './lab-strategies.mjs?v=0.1g';
export const PAR_REVEALS=Object.freeze({3:3,4:2,5:1});
export const defaultTrial=Object.freeze({par:4,holdOnce:false});
export function newTrialHole({seed,starter=0,ruleset='arnie',par=4,holdOnce=false}){
 if(!Number.isInteger(seed)||seed<0||seed>4294967295||!Object.hasOwn(PAR_REVEALS,par)||typeof par!=='number'||typeof holdOnce!=='boolean')throw new Error('Invalid lab trial');
 const rng=seededRng(seed),g=newHole({rng,starter,ruleset});
 // Reproduce the original shuffle sequence, including the nested order in
 // which the same physical cards start revealed. The deal itself is unchanged.
 const replay=seededRng(seed);shuffle(createDeck(),replay);
 for(const p of g.players){
  const order=shuffle([0,1,2,3,4,5],replay);
  if(p.slots.some((s,i)=>s.revealed!==order.slice(0,2).includes(i)))throw new Error('Lab visibility order does not match engine');
  for(const [i,s] of p.slots.entries())s.revealed=order.slice(0,PAR_REVEALS[par]).includes(i);
 }
 g.trial={par,holdOnce};
 return g;
}
export const holdsUsed=(g,p)=>g.history.filter(m=>m.player===p&&m.type==='hold').length;
export function canHoldOnStock(g){
 return !!g.trial?.holdOnce&&g.phase!=='ended'&&g.finisher===null&&g.players[g.active].turns<g.maxTurns-1&&holdsUsed(g,g.active)===0;
}
export const canHold=g=>g.phase==='resolve'&&g.source==='stock'&&canHoldOnStock(g);
export function trialActions(g){
 return [...legalActions(g),...(canHold(g)?[{type:'hold'}]:[])];
}
export function trialAct(g,a){
 if(a.type!=='hold')return act(g,a);
 if(!canHold(g)||!g.pending||a.index!==undefined||a.source!==undefined)throw new Error('Illegal Hold');
 // Precondition guarantees this is not a final reply or last nominal turn.
 // No slot changes, finisher or automatic scoring can be triggered by Hold.
 const p=g.active,card=g.pending,move={type:'hold',source:'stock',outgoing:card.type,player:p};
 g.discard.push(card);g.players[p].turns++;g.history.push(move);g.lastMove=move;
 g.pending=null;g.source=null;g.phase='draw';
 g.active=g.players[1-p].turns<g.maxTurns?1-p:p;
 return g;
}
export function chooseTrial(g,profile){
 if(!Object.hasOwn(PROFILES,profile))throw new Error('Unknown profile');
 if(g.phase==='ended')return null;
 const ready=canHoldOnStock(g);
 if(!ready)return choose(g,profile);
 // Keep the Standard algorithm's normal choices, adding only a simple Hold
 // alternative for an otherwise rejected stock card when it would reveal the
 // final hidden card while visibly behind. No hidden information is read.
 if(profile==='basic'){
  const normal=choose(g,profile),p=g.players[g.active],o=g.players[1-g.active];
  if(canHold(g)&&normal.type==='reject'&&revealCount(p)===5&&scoreHand(visibleCards(p),g.ruleset).total<scoreHand(visibleCards(o),g.ruleset).total)return {type:'hold'};
  return normal;
 }
 if(profile==='rush')return choose(g,profile);
 return chooseHoldCandidate(g,profile,ready);
}
export function playTrialTurn(g,profile){
 if(g.phase==='ended')return g;
 if(g.phase==='draw')trialAct(g,chooseTrial(g,profile));
 trialAct(g,chooseTrial(g,profile));return g;
}
