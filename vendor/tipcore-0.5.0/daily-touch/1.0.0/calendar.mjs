// One ET civil calendar for every pillar; no fixed UTC offset or 24h-day arithmetic.
export const DAILY_TOUCH_TIME_ZONE = 'America/New_York';
const fmt = new Intl.DateTimeFormat('en-US', {
  timeZone: DAILY_TOUCH_TIME_ZONE, calendar: 'gregory', numberingSystem: 'latn',
  year: 'numeric', month: '2-digit', day: '2-digit'
});
const dayPattern = /^\d{4}-\d{2}-\d{2}$/;
const instantPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/;
export function instantMs(value) {
  if (typeof value !== 'string' || !instantPattern.test(value) || value.slice(0,4) < '1970' || value.slice(0,4) > '9998') throw new TypeError('Invalid UTC instant');
  const ms = Date.parse(value);
  if (!Number.isFinite(ms) || new Date(ms).toISOString() !== value) throw new TypeError('Invalid UTC instant');
  return ms;
}
export function clockMs(now = Date.now()) {
  if (!Number.isSafeInteger(now)) throw new TypeError('Invalid clock');
  const d = new Date(now);
  if (!Number.isFinite(d.getTime())) throw new TypeError('Invalid clock');
  instantMs(d.toISOString());
  return now;
}
export function dayMs(day) {
  if (typeof day !== 'string' || !dayPattern.test(day) || day.slice(0,4) < '1969' || day.slice(0,4) > '9998') throw new TypeError('Invalid date');
  const ms = Date.parse(day+'T00:00:00.000Z');
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0,10) !== day) throw new TypeError('Invalid date');
  return ms;
}
export function participationDate(now = Date.now()) {
  const p = Object.fromEntries(fmt.formatToParts(clockMs(now)).map(x=>[x.type,x.value]));
  return p.year.padStart(4,'0')+'-'+p.month+'-'+p.day;
}
export function addDays(day, offset) {
  if (!Number.isSafeInteger(offset)) throw new TypeError('Invalid day offset');
  const result = new Date(dayMs(day)+offset*86400000).toISOString().slice(0,10);
  dayMs(result);
  return result;
}
export function nextMidnightET(now = Date.now()) {
  const today = participationDate(now);
  let lo=now, hi=now+27*3600000;
  // Exclusive midnight, even on 23/25 hour days. Never add 24h to local midnight.
  if (participationDate(hi) === today) throw new Error('Unable to resolve ET midnight');
  while (hi-lo>1) {
    const mid=Math.floor((lo+hi)/2);
    if (participationDate(mid)===today) lo=mid; else hi=mid;
  }
  return hi;
}
