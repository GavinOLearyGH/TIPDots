import {recipesFor,scoreHand} from './engine.mjs?v=0.1f';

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
