// Optional producer only. No gameplay, score, save, activity or navigation mutation.
import {dotsCompletion,createIndexedDBStore,instantMs} from './vendor/tipcore-0.5.0/daily-touch/1.0.0/index.mjs';
import {scoreHand} from './engine.mjs?v=0.1f';
import {SAVE_KEY,serializeMatch,restoreMatch} from './match.mjs?v=0.1h';
import {GENERATION_KEY,randomToken,isToken,matchBinding,markerValue,parseMarker,createIdentityStore} from './touch-identity.mjs';
export function finalizedResults(game){
 try{
  if(game.phase!=='ended'||game.pending!==null||!['final-turn','turn-limit'].includes(game.reason)||game.players?.length!==2||game.results?.length!==2)return false;
  if(!game.players.every(p=>p.slots.length===6&&p.slots.every(s=>s.revealed===true)))return false;
  const expected=game.players.map(p=>scoreHand(p.slots.map(s=>s.card),game.ruleset));
  if(JSON.stringify(expected)!==JSON.stringify(game.results))return false;
  return game.winner===(expected[0].total===expected[1].total?null:expected[0].total>expected[1].total?0:1);
 }catch{return false;}
}
const fail=()=>null;
export function createDotsTouch({getStorage=()=>globalThis.localStorage,identity=createIdentityStore(),ledger=createIndexedDBStore(),makeToken=randomToken}={}){
 const fresh=()=>{const t=makeToken();if(!isToken(t))throw Error('Invalid identity');return t;};
 // Validate the persisted match header and fixed deal binding, never store raw
 // moves/save or put that data into the event. Exact raw equality is only an
 // in-memory check around the existing save operation.
 const currentSave=()=>{
  const raw=getStorage().getItem(SAVE_KEY);
  if(raw===null)return null;
  const m=JSON.parse(raw);
  const binding=JSON.stringify([m.length??9,m.opening,m.ruleset??'classic',m.course??null,m.holes[0].seed]);
  return {binding,holes:m.holes};
 };
 const guard=(ctx,deal=null)=>{
  try{
   if(!ctx?.valid||!ctx.saved||getStorage().getItem(GENERATION_KEY)!==ctx.marker)return false;
   const current=currentSave();
   return current?.binding===ctx.binding&&(!deal||current.holes[deal.ordinal-1]?.seed===deal.seed);
  }catch{return false;}
 };
 const suppress=ctx=>{if(ctx){ctx.valid=false;ctx.saved=false;}};
 return {
  quick(){
   try{return {kind:'quick',token:fresh(),completion:null};}catch{return null;}
  },
  match(match,{freshMatch=false}={}){
   const ctx={valid:false,saved:false,binding:null,marker:null,token:null,pending:false,generation:null};
   try{
    ctx.binding=matchBinding(match);
    const storage=getStorage();
    if(freshMatch){
     // A synchronous fence at actual creation. Pending is never eligible for
     // restoration; ready is bound only after the original save succeeds.
     ctx.token=fresh();ctx.marker=markerValue(ctx.binding,ctx.token,'pending');ctx.pending=true;
     storage.setItem(GENERATION_KEY,ctx.marker);
     if(storage.getItem(GENERATION_KEY)!==ctx.marker)return ctx;
    }else{
     // Respect the game's existing save. Stale in-memory matches must not
     // acquire the marker from a newer save or mint a new generation.
     const raw=storage.getItem(SAVE_KEY);
     if(!raw||serializeMatch(restoreMatch(raw))!==serializeMatch(match))return ctx;
     ctx.marker=storage.getItem(GENERATION_KEY);const m=parseMarker(ctx.marker);
     if(m===false||(m&&(m.state!=='ready'||m.binding!==ctx.binding)))return ctx;
     ctx.token=m?.token??null;
    }
    ctx.valid=true;
   }catch{}
   return ctx;
  },
  // This is identity bookkeeping only. Called after the original save write,
  // never publishes activity. A stale tab may still play/save under the old
  // gameplay behaviour; invalidate an ambiguous generation rather than credit it.
  saved(ctx,raw){
   try{
    const storage=getStorage(),actual=storage.getItem(GENERATION_KEY);
    if(storage.getItem(SAVE_KEY)!==raw){suppress(ctx);return;}
    if(!ctx?.valid||actual!==ctx.marker){
     // The just-written save may belong to a stale/ambiguous generation.
     // Block future recovery of the marker rather than silently relabel it.
     const m=parseMarker(actual);if(storage.getItem(GENERATION_KEY)===actual)
      storage.setItem(GENERATION_KEY,m?markerValue(m.binding,m.token,'blocked'):'blocked');
     suppress(ctx);return;
    }
    if(ctx.pending){
     if(storage.getItem(GENERATION_KEY)!==ctx.marker){suppress(ctx);return;}
     const ready=markerValue(ctx.binding,ctx.token,'ready');
     storage.setItem(GENERATION_KEY,ready);ctx.marker=ready;ctx.pending=false;
    }
    ctx.saved=storage.getItem(GENERATION_KEY)===ctx.marker&&storage.getItem(SAVE_KEY)===raw;
    if(!ctx.saved){suppress(ctx);return;}
    if(!ctx.generation)ctx.generation=identity.generation(ctx.binding,ctx.token,()=>guard(ctx)).catch(fail);
   }catch{suppress(ctx);}
  },
  saveFailed(ctx){suppress(ctx);},
  hole(ctx,match){
   try{
    if(!ctx?.valid||!ctx.generation)return null;
    const deal={kind:'match',ctx,ordinal:match.holes.length,seed:match.holes.at(-1).seed,completion:null};
    deal.identity=ctx.generation.then(async generation=>{
     if(!generation||!guard(ctx,deal))return null;
     const token=await identity.hole(generation,ctx.binding,deal.ordinal,deal.seed,()=>guard(ctx,deal));
     return token?{generation,token}:null;
    }).catch(fail);
    return deal;
   }catch{return null;}
  },
  complete(deal,{mode,isLab,previousPhase,game,completedAt}){
   if(!deal||isLab!==false||!['quick','match'].includes(mode)||mode!==deal.kind||previousPhase!=='resolve'||!finalizedResults(game))return Promise.resolve(null);
   // Capture fixed facts synchronously on the live transition. A repeated
   // callback in this tab reuses the same promise, and another tab/reload
   // uses the transactional hole claim. No restore/backfill path exists.
   if(deal.completion)return deal.completion;
   try{if(instantMs(completedAt)>Date.now())return Promise.resolve(null);}catch{return Promise.resolve(null);}
   deal.completion=(async()=>{
    let token=deal.token,instant=completedAt;
    if(deal.kind==='match'){
     const prepared=await deal.identity;
     if(!prepared||!guard(deal.ctx,deal))return null;
     token=prepared.token;
     instant=await identity.claim(prepared.generation,deal.ordinal,deal.seed,token,completedAt,()=>guard(deal.ctx,deal));
     if(!instant||!guard(deal.ctx,deal))return null;
    }
    const event=await dotsCompletion({mode,isLab:false,previousPhase:'resolve',phase:'ended',finalResultsValidated:true,completionKey:token,completedAt:instant});
    if(!event)return null;
    const result=await ledger.record(event);
    // A bounded retry of the identical event, never a new timestamp or ID.
    return result.status==='unavailable'?await ledger.record(event):result;
   })().catch(fail);
   return deal.completion;
  }
 };
}
