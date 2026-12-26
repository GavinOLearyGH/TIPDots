import {registry} from '../../registry/products.generated.mjs';
import {clockMs, instantMs, participationDate} from './calendar.mjs';
import {DAILY_TOUCH_VERSION} from './version.mjs';
export {DAILY_TOUCH_VERSION};
// Explicit pilot eligibility. Adding a product or activity type requires an approved
// contract/qualification release; registry membership alone does not qualify.
export const QUALIFYING_ACTIVITIES = Object.freeze({
  tippuzzle: 'daily-puzzle-completed',
  tipdots: 'hole-completed',
  tip7: 'guided-session-completed'
});
const fields = Object.freeze(['contractVersion','eventId','productId','pillarId','activityType','completedAt','participationDate']);
const productMap = new Map(registry.products.filter(p=>registry.menuProductIds.includes(p.id)).map(p=>[p.id,p]));
const idPattern = /^[a-z][a-z0-9-]{0,63}:[a-f0-9]{64}$/;
function qualifies(productId, activityType) {
  return typeof productId==='string' && Object.hasOwn(QUALIFYING_ACTIVITIES,productId) && productMap.has(productId) && QUALIFYING_ACTIVITIES[productId]===activityType;
}
export function validateEvent(event, now = Date.now()) {
  try {
    clockMs(now);
    if (!event || Object.getPrototypeOf(event)!==Object.prototype ||
        Reflect.ownKeys(event).length!==fields.length || !fields.every(k=>{const d=Object.getOwnPropertyDescriptor(event,k);return d?.enumerable===true && Object.hasOwn(d,'value');})) return false;
    if (event.contractVersion!==DAILY_TOUCH_VERSION || !qualifies(event.productId,event.activityType)) return false;
    if (event.pillarId!==productMap.get(event.productId).pillar) return false;
    if (typeof event.eventId!=='string' || idPattern.exec(event.eventId)?.[0]!==event.eventId || !event.eventId.startsWith(event.productId+':')) return false;
    const completed = instantMs(event.completedAt);
    return completed<=now && event.participationDate===participationDate(completed);
  } catch { return false; }
}
export function canonicalEvent(event, now = Date.now()) {
  if (!validateEvent(event,now)) throw new TypeError('Invalid Daily Touch event');
  return Object.freeze(Object.fromEntries(fields.map(k=>[k,event[k]])));
}
export function sameEvent(a,b) { return fields.every(k=>a[k]===b[k]); }
// Caller supplies a stable, product-owned ID for ONE genuine completion, not an
// account, save, score, board, health detail, clock or event notification ID.
// The key is never persisted/sent by TIPCore. SHA-256 is deduplication, not proof.
export async function createEvent({productId,activityType,completionKey,completedAt}, {now=Date.now(), crypto=globalThis.crypto}={}) {
  clockMs(now);
  if (!qualifies(productId,activityType) || typeof completionKey!=='string' ||
      completionKey.length<1 || completionKey.length>180 || /^[a-zA-Z0-9._:-]+$/.exec(completionKey)?.[0]!==completionKey) throw new TypeError('Invalid completion identity');
  const completed=instantMs(completedAt);
  if (completed>now) throw new TypeError('Future completion');
  if (!crypto?.subtle) throw new Error('Daily Touch requires a secure cryptographic context');
  const bytes = new TextEncoder().encode(JSON.stringify(['tipcore.daily-touch.v1',productId,activityType,completionKey]));
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
  return canonicalEvent({contractVersion:DAILY_TOUCH_VERSION,eventId:productId+':'+hash,
    productId,pillarId:productMap.get(productId).pillar,activityType,completedAt,
    participationDate:participationDate(completed)},now);
}
export const dailyTouchRegistryVersion = registry.registryVersion;
export const orderedProductIds = Object.freeze([...registry.menuProductIds]);
export const orderedPillarIds = Object.freeze(registry.pillars.map(p=>p.id));
