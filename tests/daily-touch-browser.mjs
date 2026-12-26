// Actual gameplay, native IndexedDB, same-origin pinned Clubhouse consumer.
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {resolve,extname,sep} from 'node:path';
import {chromium,webkit} from 'playwright';
import {createMatch,currentHole,serializeMatch,restoreMatch,matchStatus,SAVE_KEY,COURSE_ID} from '../match.mjs';
import {variantAct,chooseCourseMove,playCourseTurn} from '../course-rules.mjs';
const root=resolve('.'),clubRoot=resolve(process.env.CLUBHOUSE_TEST_ROOT||'.clubhouse-test');
const origin='https://gavinolearygh.github.io',dots=origin+'/TIPDots/',club=origin+'/TIPClubhouse/';
const path=dots+'vendor/tipcore-0.5.0/daily-touch/1.0.0/index.mjs';
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json'};
const engineName=process.env.BROWSER||'chromium',engine=engineName==='webkit'?webkit:chromium;
const browser=await engine.launch({headless:true,...(engineName==='chromium'&&process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH,args:['--no-sandbox']}: {})});
const errors=[];
const summary=page=>page.evaluate(async path=>(await (await import(path)).createIndexedDBStore().read()).summary,path);
const count=(page,expected)=>page.waitForFunction(async ({path,expected})=>(await (await import(path)).createIndexedDBStore().read()).summary?.totalActivities===expected,{path,expected});
async function context(extra){
 const c=await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
 await c.addInitScript(()=>{const original=window.setTimeout;window.setTimeout=(fn,ms,...args)=>original(fn,ms>=500&&ms<=3000?40:ms,...args);localStorage.setItem('tipclubhouse.install-dismissed.v1','1');});
 if(extra)await c.addInitScript(extra);
 await c.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!==origin||route.request().method()!=='GET')return route.abort();
  const [,product,...parts]=u.pathname.split('/'),dir=product==='TIPDots'?root:product==='TIPClubhouse'?clubRoot:null;if(!dir)return route.abort();
  try{let f=resolve(dir,parts.join('/'));if(f!==dir&&!f.startsWith(dir+sep))return route.abort();if(statSync(f).isDirectory())f=resolve(f,'index.html');return route.fulfill({body:readFileSync(f),contentType:mime[extname(f)]||'application/octet-stream'});}catch{return route.fulfill({status:404,body:'Not found'});}
 });
 return c;
}
async function page(c,url=dots){const p=await c.newPage();p.on('pageerror',e=>errors.push(String(e)));p.on('dialog',d=>d.accept());await p.goto(url);return p;}
const finish=async p=>{
 for(let i=0;i<20;i++){
  const result=p.locator('#next-hole,#play-again'),draw=p.locator('[data-draw=stock]:not(:disabled)'),action=p.locator('.player-grid [data-action]:not(:disabled)').first();
  await result.or(draw).or(action).first().waitFor({timeout:15000});
  if(await result.count())return;
  if(await draw.count())await draw.click();
  else await action.click();
 }
 throw Error('Hole did not finish');
};
// Generate an actual legal unfinished save immediately before a final resolve.
// Include either human or TIP as the final player and retain exact old bytes.
function fixture(length,finalPlayer){
 for(let seed=1;seed<500;seed++){
  const m=createMatch({length,opening:seed%2,seed,...(length===9?{course:COURSE_ID}:{})});
  const g=currentHole(m);
  while(g.phase!=='ended'){
   if(g.phase==='draw')variantAct(g,chooseCourseMove(g));
   const before=serializeMatch(m),a=chooseCourseMove(g),active=g.active;
   variantAct(g,a);
   if(g.phase==='ended'&&active===finalPlayer)return {before,after:serializeMatch(m),action:a};
  }
 }
 throw Error('No fixture');
}
async function put(p,raw){await p.evaluate(([key,raw])=>localStorage.setItem(key,raw),[SAVE_KEY,raw]);await p.reload();}
try{
 // Actual UI: no visits or abandonment, quick replay, Clubhouse shows TIPGames.
 const c=await context();const p=await page(c);
 await count(p,0);await p.locator('[data-mode=quick]').click();await p.locator('[data-draw=stock]:not(:disabled)').waitFor();await p.locator('#game-menu').click();await p.locator('#menu').click();await count(p,0);
 await p.locator('[data-mode=quick]').click();await finish(p);await count(p,1);
 await p.locator('#next-hole').click();await count(p,1);await finish(p);await count(p,2);
 const ch=await page(c,club);await ch.locator('#daily-touch[data-state=available]').waitFor();await ch.locator('#daily-touch-details summary').click();
 assert.match(await ch.locator('#daily-touch-today').innerText(),/TIPDots/);assert.match(await ch.locator('#daily-touch-pillars').innerText(),/TIPGames/);assert.equal(await ch.locator('#daily-touch-current').innerText(),'1');
 await ch.close();await p.goto(dots+'lab.html');await finish(p);await count(p,2);await c.close();
 console.log(engineName,'Quick, replay, abandon, lab, pinned Clubhouse verified');
 // New generation even when the exact same seed, opening and length repeat.
 // Deterministic random test only; production crypto still generates unique IDs.
 const freshContext=await context(()=>{Math.random=()=>0.3456789;});
 const freshPage=await page(freshContext);
 for(let i=0;i<2;i++){
  await freshPage.locator('[data-mode=match][data-length="3"]').click();
  await finish(freshPage);await count(freshPage,i+1);
  await freshPage.locator('#game-menu').click();await freshPage.locator('#menu').click();
 }
 await freshContext.close();console.log(engineName,'genuine new same-seed matches have distinct identity');

 // Same old save in two independent tabs, genuine terminal transition in both.
 for(const length of [3,6,9]){
  const c=await context(),a=await page(c),f=fixture(length,0);
  await put(a,f.before);const b=await page(c);
  await Promise.all([a.locator('#resume-match').click(),b.locator('#resume-match').click()]);
  for(const p of [a,b])await p.locator('.player-grid [data-action]:not(:disabled)').first().waitFor();
  const snapshots=await Promise.all([a,b].map(p=>p.evaluate(()=>!!document.querySelector('.player-grid [data-action]:not(:disabled)'))));assert.ok(snapshots.every(Boolean));
  // Give both tabs time to transactionally recover the same deal identity.
  await a.waitForTimeout(250);
  const clickFinal=async p=>{
   if(f.action.type==='swap'&&JSON.parse(f.before).holes.at(-1).pending==='stock')await p.locator('[data-active-pile]').click();
   await p.locator('.player-grid [data-slot="'+f.action.index+'"]').click();
  };
  await Promise.all([clickFinal(a),clickFinal(b)]);await Promise.all([a,b].map(p=>p.locator('#next-hole,#play-again').waitFor()));await count(a,1);
  assert.equal(await b.evaluate(k=>localStorage.getItem(k),SAVE_KEY),f.after);
  await b.reload();await b.locator('#resume-match').click();await b.locator('#next-hole,#play-again').waitFor();await count(b,1);
  // Restore an already-ended result, then advance without receiving credit.
  if(await b.locator('#next-hole').count()){await b.locator('#next-hole').click();await count(b,1);}
  await c.close();
 }
 console.log(engineName,'legacy concurrent Play 3/6/9, exact save, restore and advance verified');
 // TIP makes the final move; already-finished history does not backfill.
 for(const scenario of ['tip-final','old-ended','identity-denied','ledger-denied']){
  const c=await context(scenario==='identity-denied'?()=>{const open=IDBFactory.prototype.open;IDBFactory.prototype.open=function(name,...args){if(name==='tipdots.daily-touch-identity.v1')throw Error('denied');return open.call(this,name,...args);};}:scenario==='ledger-denied'?()=>{Object.defineProperty(window,'indexedDB',{get(){throw Error('denied');}});}:null);
  const p=await page(c),f=fixture(9,1);await put(p,scenario==='old-ended'?f.after:f.before);await p.locator('#resume-match').click();await p.locator('#next-hole,#play-again').waitFor();
  assert.equal(await p.evaluate(k=>localStorage.getItem(k),SAVE_KEY),f.after);
  if(scenario==='ledger-denied')assert.equal(await summary(p),null);else await count(p,scenario==='tip-final'?1:0);
  await c.close();
 }
 assert.deepEqual(errors,[]);console.log(engineName,'TIP final move, old result, unavailable identity/ledger verified');
}finally{await browser.close();}
