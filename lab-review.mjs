// Lab-only review support. No effects on the scoring engine, opponent or match saves.
import {TYPES,signed} from './engine.mjs?v=0.1f';

export const EXAMPLE_SEEDS=Object.freeze([16,37,1141]);
export const otherCatalogue=ruleset=>ruleset==='arnie'?'classic':'arnie';
export const comparisonKey=({seed,profile,starter,par=4,holdOnce=false})=>JSON.stringify([seed,profile,starter,par,holdOnce]);
export function trialRows(store,settings){
 return [3,4,5].flatMap(par=>[false,true].flatMap(holdOnce=>{const row=store.get(comparisonKey({...settings,par,holdOnce}))?.[settings.ruleset];return row?[{par,holdOnce,row}]:[];}));
}

export {equalArnieRoute} from './score-explanation.mjs?v=0.1f';
export function recordCompletedHole(game,settings,hintsUsed){
 if(game.phase!=='ended'||(game.ruleset??'classic')!==settings.ruleset||game.starter!==settings.starter||(game.trial?.par??4)!==(settings.par??4)||(game.trial?.holdOnce??false)!==(settings.holdOnce??false))
  throw new Error('Record only completed holes matching active settings');
 return {ruleset:settings.ruleset,par:settings.par??4,holdOnce:settings.holdOnce??false,holds:[0,1].map(p=>game.history.filter(m=>m.player===p&&m.type==='hold').length),scores:game.results.map(s=>s.total),
  turns:game.players.map(p=>p.turns),recipes:game.results.map(s=>s.recipes.map(r=>r.name)),
  penalties:game.results.map(s=>s.penalties.map(c=>({type:c.type,dots:c.dots}))),
  winner:game.winner,reason:game.reason,hintsUsed:Boolean(hintsUsed)};
}
export function saveComparison(store,settings,game,hintsUsed){
 const key=comparisonKey(settings),old=store.get(key)??{};
 const pair={...old,[settings.ruleset]:recordCompletedHole(game,settings,hintsUsed),preference:null,notes:''};
 store.set(key,pair);return pair;
}
export function feedbackText(settings,pair,profileName){
 const label=r=>r==='classic'?'Classic':'Arnie';
 const lines=['TIPDots V0.1G · Human playtest','Seed '+settings.seed+' · '+profileName+' · '+(settings.starter===0?'You start':'Computer starts'), 'Par '+(settings.par??4)+' · Hold '+(settings.holdOnce?'once':'off')];
 for(const r of ['classic','arnie']){
  const row=pair[r]; if(!row){lines.push(label(r)+': not completed');continue;}
  const result=row.winner===0?'Won':row.winner===1?'Lost':'Halved';
  lines.push(label(r)+': You '+signed(row.scores[0])+' / Computer '+signed(row.scores[1])+' · '+result,
   '  Turns: '+row.turns.join(' / ')+' · Holds: '+row.holds.join(' / ')+' · Hints '+(row.hintsUsed?'used':'not used'),
   '  Your Dots: '+(row.recipes[0].join(', ')||'None')+' · Computer: '+(row.recipes[1].join(', ')||'None'),
   '  Your unresolved trouble: '+(row.penalties[0].map(c=>TYPES[c.type].name+' '+signed(c.dots)).join(', ')||'None'));
 }
 if(pair.classic&&pair.arnie){
  lines.push('Preference: '+(pair.preference==='classic'?'Classic':pair.preference==='arnie'?'Arnie':pair.preference==='tie'?'No preference':'Not answered'));
  if(pair.notes?.trim())lines.push('Notes: '+pair.notes.trim());
 }
 return lines.join('\n');
}
