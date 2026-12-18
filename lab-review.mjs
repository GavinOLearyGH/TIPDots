// Lab-only review support. No effects on the scoring engine, opponent or match saves.
import {TYPES,recipesFor,scoreHand,signed} from './engine.mjs?v=0.1e1';

export const EXAMPLE_SEEDS=Object.freeze([16,37,1141]);
export const otherCatalogue=ruleset=>ruleset==='arnie'?'classic':'arnie';
export const comparisonKey=({seed,profile,starter})=>JSON.stringify([seed,profile,starter]);

// An equal-scoring Arnie interpretation is explanatory only. Keep official recipe
// order, penalty, winner and opponent evaluation unchanged; never add this score.
export function equalArnieRoute(cards,official,ruleset){
 if(ruleset!=='arnie'||official.recipes.some(r=>r.id==='arnie'))return null;
 const recipe=recipesFor(ruleset).find(r=>r.id==='arnie'),remaining=cards.slice(),used=[];
 for(const type of recipe.cards){
  const index=remaining.findIndex(c=>c.type===type);
  if(index<0)return null;
  used.push(remaining.splice(index,1)[0]);
 }
 const rest=scoreHand(remaining,ruleset),total=recipe.dots+rest.total;
 if(total!==official.total)return null;
 return {total,recipes:[{id:recipe.id,name:recipe.name,dots:recipe.dots,cardIds:used.map(c=>c.id),types:recipe.cards},...rest.recipes],penalties:rest.penalties};
}
export function recordCompletedHole(game,settings,hintsUsed){
 if(game.phase!=='ended'||(game.ruleset??'classic')!==settings.ruleset||game.starter!==settings.starter)
  throw new Error('Record only completed holes matching active settings');
 return {ruleset:settings.ruleset,scores:game.results.map(s=>s.total),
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
 const label=r=>r==='classic'?'Classic':'Arnie trial';
 const lines=['TIPDots V0.1E.3 · Human playtest','Seed '+settings.seed+' · '+profileName+' · '+(settings.starter===0?'You start':'Computer starts')];
 for(const r of ['classic','arnie']){
  const row=pair[r]; if(!row){lines.push(label(r)+': not completed');continue;}
  const result=row.winner===0?'Won':row.winner===1?'Lost':'Halved';
  lines.push(label(r)+': You '+signed(row.scores[0])+' / Computer '+signed(row.scores[1])+' · '+result,
   '  Turns: '+row.turns.join(' / ')+' · Hints '+(row.hintsUsed?'used':'not used'),
   '  Your Dots: '+(row.recipes[0].join(', ')||'None')+' · Computer: '+(row.recipes[1].join(', ')||'None'),
   '  Your unresolved trouble: '+(row.penalties[0].map(c=>TYPES[c.type].name+' '+signed(c.dots)).join(', ')||'None'));
 }
 if(pair.classic&&pair.arnie){
  lines.push('Preference: '+(pair.preference==='classic'?'Classic':pair.preference==='arnie'?'Arnie trial':pair.preference==='tie'?'No preference':'Not answered'));
  if(pair.notes?.trim())lines.push('Notes: '+pair.notes.trim());
 }
 return lines.join('\n');
}
