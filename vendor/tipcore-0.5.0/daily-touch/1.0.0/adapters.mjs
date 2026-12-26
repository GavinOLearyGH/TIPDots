// Reference adapters consume ONLY product-confirmed facts at the actual completion
// transition. They are not game validators or deployed consumers. Return null for
// non-qualifying activity; errors must not interrupt the originating product.
import {createEvent,QUALIFYING_ACTIVITIES} from './event.mjs';
import {instantMs, participationDate, dayMs} from './calendar.mjs';
const eventFor=(productId,completionKey,completedAt,options)=>createEvent({productId,activityType:QUALIFYING_ACTIVITIES[productId],completionKey,completedAt},options);
const dailyId=/^bb-daily-v1-(\d{4}-\d{2}-\d{2})-(easy|medium|hard|championship)$/;
export async function puzzleCompletion(f,options) {
  if (!f || f.fromDailyInventory!==true || f.resultOk!==true || f.wasComplete!==false ||
      f.isComplete!==true || f.persistedAndValidated!==true || typeof f.puzzleId!=='string') return null;
  const match=dailyId.exec(f.puzzleId);
  if (!match||match[0]!==f.puzzleId||match[1]!==f.puzzleDate||f.completedOn!==f.puzzleDate) return null;
  let day;
  try {
    day=participationDate(instantMs(f.completedAt));
    const weekend=[0,6].includes(new Date(dayMs(day)).getUTCDay());
    if(day!==f.puzzleDate || !(weekend?['medium','hard','championship']:['easy','medium','hard']).includes(match[2])) return null;
  } catch {return null;}
  // Stable canonical daily inventory ID across replays, tabs and retries.
  return eventFor('tippuzzle',f.puzzleId,f.completedAt,options);
}
export async function dotsCompletion(f,options) {
  if (!f || !['quick','match'].includes(f.mode) || f.isLab!==false ||
      f.previousPhase!=='resolve' ||
      f.phase!=='ended' || f.finalResultsValidated!==true) return null;
  // Producer-owned opaque identity stable for the SAME deal/hole and retries.
  // Must be recovered for saved unfinished matches; do not derive from scoring.
  return eventFor('tipdots',f.completionKey,f.completedAt,options);
}
export async function movementCompletion(f,options) {
  // Non-skipped, fully elapsed work for every prescribed movement index. Prep may
  // be skipped; elapsed work can be recovered by Back and completing that work.
  // A product timer is evidence of participation, not proof of physical exercise.
  if (!f || f.normalSession!==true || f.newCompletion!==true || f.progressSaved!==true ||
      f.reachedFinish!==true || !Array.isArray(f.completedWorkIndexes) ||
      f.completedWorkIndexes.some(x=>!Number.isInteger(x)||x<0||x>11) ||
      new Set(f.completedWorkIndexes).size!==12) return null;
  return eventFor('tip7',f.completionKey,f.completedAt,options);
}
