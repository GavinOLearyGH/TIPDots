import {addDays, dayMs, participationDate} from './calendar.mjs';
import {canonicalEvent, sameEvent, orderedProductIds, orderedPillarIds, DAILY_TOUCH_VERSION} from './event.mjs';
const ordered = (set, ids) => ids.filter(id=>set.has(id));
const blank = () => ({count:0,products:new Set(),pillars:new Set()});
const display = (date,d) => ({date,touched:!!d?.count,activityCount:d?.count??0,
  productIds:ordered(d?.products??new Set(),orderedProductIds),pillarIds:ordered(d?.pillars??new Set(),orderedPillarIds)});
// Pure calculation from validated events. Conflicting representations of one ID
// in imported/simulated input are ambiguous; exclude both rather than invent credit.
export function summarize(events, {now=Date.now()}={}) {
  if (!Array.isArray(events)) throw new TypeError('Expected events array');
  const today=participationDate(now), unique=new Map(), conflicts=new Set();
  let invalidCount=0, duplicateCount=0;
  for(const raw of events) {
    let e;
    try { e=canonicalEvent(raw,now); } catch { invalidCount++; continue; }
    if (conflicts.has(e.eventId)) { invalidCount++; continue; }
    if (unique.has(e.eventId)) {
      if (sameEvent(unique.get(e.eventId),e)) duplicateCount++;
      else { unique.delete(e.eventId); conflicts.add(e.eventId); invalidCount+=2; }
    } else unique.set(e.eventId,e);
  }
  const days=new Map(), all=blank();
  for(const e of unique.values()) {
    if (!days.has(e.participationDate)) days.set(e.participationDate,blank());
    for(const d of [days.get(e.participationDate),all]) {
      d.count++; d.products.add(e.productId); d.pillars.add(e.pillarId);
    }
  }
  const dates=[...days.keys()].sort();
  let run=0,longest=0,prev=null;
  for(const date of dates) {
    run=prev!==null&&dayMs(date)-dayMs(prev)===86400000?run+1:1;
    longest=Math.max(longest,run); prev=date;
  }
  // Before midnight today has not been missed. Yesterday's streak remains current
  // until today closes without a touch. Show today's status separately.
  const current=prev===today||prev===addDays(today,-1)?run:0;
  const lastSevenDays=Array.from({length:7},(_,i)=>{const date=addDays(today,i-6);return display(date,days.get(date));});
  return {contractVersion:DAILY_TOUCH_VERSION,today:display(today,days.get(today)),
    currentStreak:current,longestStreak:longest,totalParticipationDays:dates.length,
    totalActivities:all.count,productIds:ordered(all.products,orderedProductIds),pillarIds:ordered(all.pillars,orderedPillarIds),
    lastSevenDays,invalidCount,duplicateCount};
}
