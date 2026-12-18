import {PROFILES as BASE_PROFILES} from './lab-strategies.mjs?v=0.1g';
import {chooseTrial as chooseExisting,trialAct} from './lab-course-trials.mjs?v=0.1h';
import {feedbackText as oldFeedback} from './lab-review.mjs?v=0.1h';
import {chooseStrategic} from './strategic-policy.mjs?v=0.1i.1';
export {newTrialHole,trialActions,trialAct,PAR_REVEALS,holdsUsed,canHold} from './lab-course-trials.mjs?v=0.1h';
export {EXAMPLE_SEEDS,otherCatalogue,comparisonKey,trialRows,recordCompletedHole,saveComparison,equalArnieRoute} from './lab-review.mjs?v=0.1h';
export const PROFILES=Object.freeze({...BASE_PROFILES,strategic:'Strategic TIP'});
export function chooseTrial(g,profile){
 if(!Object.hasOwn(PROFILES,profile))throw new Error('Unknown profile');
 return profile==='strategic'?chooseStrategic(g):chooseExisting(g,profile);
}
export function playTrialTurn(g,profile){
 if(g.phase==='ended')return g;
 if(g.phase==='draw')trialAct(g,chooseTrial(g,profile));
 trialAct(g,chooseTrial(g,profile));return g;
}
export const feedbackText=(...args)=>oldFeedback(...args).replace('TIPDots V0.1H · Human playtest','TIPDots V0.1I.1 · Human playtest');
