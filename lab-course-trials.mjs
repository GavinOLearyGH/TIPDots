// Current V0.1H lab; retains existing profiles, uses the final-card Hold rule.
import {choose,chooseHoldCandidate,PROFILES} from './lab-strategies.mjs?v=0.1g';
import {newCourseVariant,holdsUsed,canHoldOnStock,canHold,variantActions,variantAct,chooseCourseMove,PAR_REVEALS} from './course-rules.mjs?v=0.1h';
export {PAR_REVEALS,holdsUsed,canHold};
export {newCourseVariant as newTrialHole,variantActions as trialActions,variantAct as trialAct};
export function chooseTrial(g,profile){
 if(!Object.hasOwn(PROFILES,profile))throw new Error('Unknown profile');
 if(g.phase==='ended')return null;
 if(profile==='basic')return chooseCourseMove(g);
 const ready=canHoldOnStock(g);
 if(!ready||profile==='rush')return choose(g,profile);
 return chooseHoldCandidate(g,profile,ready);
}
export function playTrialTurn(g,profile){
 if(g.phase==='ended')return g;
 if(g.phase==='draw')variantAct(g,chooseTrial(g,profile));
 variantAct(g,chooseTrial(g,profile));return g;
}
