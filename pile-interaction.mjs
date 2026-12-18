// V0.1D.2 — UI adapter over the unchanged hole rules.
// A stock draw is displayed on the Active Pile while still pending in the
// engine. Selecting it is only a UI intention, not a second draw/action.
import {legalActions,topDiscard} from './engine.mjs?v=0.1e1';
export function pileInteraction(g,wantsSwap=false){
  const human=g.active===0&&g.phase!=='ended',pending=human&&g.phase==='resolve';
  const legal=human?legalActions(g):[];
  const selected=pending&&(g.source==='discard'||Boolean(wantsSwap));
  const draw=legal.find(a=>a.type==='draw'&&a.source==='stock')??null;
  const take=legal.find(a=>a.type==='draw'&&a.source==='discard')??null;
  const toggle=pending&&g.source==='stock';
  const slots=legal.filter(a=>a.type===(selected?'swap':'reject'));
  return {
    human,pending,selected,toggle,draw,take,slots,
    activeCard:pending?g.pending:topDiscard(g),
    activeCount:g.discard.length+(pending?1:0),
    instruction:!human?'Computer’s turn':pending?(selected?'Tap a card to swap.':'Tap Active Pile to swap, or a hidden card to reveal.'):'Tap either pile.'
  };
}
