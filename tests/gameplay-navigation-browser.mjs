// Product-owned navigation against the real pinned Clubhouse V0.6.0.
// Route only local fixture files through the actual HTTPS Pages origin.
import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {resolve,sep,extname} from 'node:path';
import {chromium,webkit} from 'playwright';
import {createMatch,currentHole,serializeMatch,advanceMatch,matchStatus,SAVE_KEY,COURSE_ID} from '../match.mjs';
import {variantAct,playCourseTurn} from '../course-rules.mjs';
const root=resolve('.'),clubRoot=resolve(process.env.CLUBHOUSE_TEST_ROOT||'.clubhouse-test');
const origin='https://gavinolearygh.github.io',dots=origin+'/TIPDots/',club=origin+'/TIPClubhouse/';
const ledger=dots+'vendor/tipcore-0.5.0/daily-touch/1.0.0/index.mjs';
const mime={'.html':'text/html','.mjs':'text/javascript','.js':'text/javascript','.json':'application/json','.css':'text/css','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.webmanifest':'application/manifest+json','.ico':'image/x-icon'};
const engineName=process.env.BROWSER||'chromium',engine=engineName==='webkit'?webkit:chromium;
const browser=await engine.launch({headless:true});
const errors=[];
async function open(width=390,height=844){
 const context=await browser.newContext({viewport:{width,height},isMobile:true,hasTouch:true,reducedMotion:'reduce',serviceWorkers:'block'});
 await context.addInitScript(()=>{Math.random=()=>0.3456789;localStorage.setItem('tipclubhouse.install-dismissed.v1','1');const set=window.setTimeout;window.setTimeout=(fn,ms,...args)=>set(fn,ms>=500&&ms<=3000?60:ms,...args);});
 await context.route('**/*',async route=>{
  const u=new URL(route.request().url());if(u.origin!==origin||route.request().method()!=='GET')return route.abort();
  const [,product,...parts]=u.pathname.split('/'),dir=product==='TIPDots'?root:product==='TIPClubhouse'?clubRoot:null;if(!dir)return route.abort();
  try{let f=resolve(dir,parts.join('/'));if(f!==dir&&!f.startsWith(dir+sep))return route.abort();if(statSync(f).isDirectory())f=resolve(f,'index.html');return route.fulfill({body:readFileSync(f),contentType:mime[extname(f)]||'application/octet-stream'});}catch{return route.fulfill({status:404,body:'Not found'});}
 });
 const p=await context.newPage();p.on('pageerror',e=>errors.push(String(e)));await p.goto(dots);return {context,p};
}
const value=p=>p.evaluate(k=>localStorage.getItem(k),SAVE_KEY);
const count=(p,n)=>p.waitForFunction(async ({ledger,n})=>(await (await import(ledger)).createIndexedDBStore().read()).summary?.totalActivities===n,{ledger,n});
const menu=async p=>{await p.locator('#game-menu').click();await p.locator('#game-menu-dialog[open]').waitFor();assert.equal(await p.locator('#game-menu').getAttribute('aria-expanded'),'true');};
const close=async p=>{await p.locator('#game-menu-dialog').waitFor({state:'hidden'});await p.waitForFunction(()=>document.querySelector('#game-menu').getAttribute('aria-expanded')==='false');};
const dimensions=async p=>{
 const m=await p.evaluate(()=>({
  w:innerWidth,h:innerHeight,scrollW:document.documentElement.scrollWidth,scrollH:document.documentElement.scrollHeight,
  header:document.querySelector('.masthead').getBoundingClientRect().height,
  menu:document.querySelector('#game-menu').getBoundingClientRect().toJSON(),
  cards:[...document.querySelectorAll('.player-grid .playing-card,.opponent-grid .playing-card')].map(e=>({w:e.offsetWidth,h:e.offsetHeight})),
  footer:[...document.querySelectorAll('#game-controls button')].filter(e=>e.getBoundingClientRect().height).map(e=>e.id),
  table:document.querySelector('.table').getBoundingClientRect().toJSON()
 }));
 assert.equal(m.scrollW,m.w,JSON.stringify(m));assert.ok(m.menu.width>=48&&m.menu.height>=48);assert.deepEqual(m.footer,['guide','hints','rules']);
 assert.equal(m.cards.length,12);assert.ok(m.cards.every(r=>r.h>r.w&&r.w>=48),JSON.stringify(m));
 assert.ok(m.scrollH<=m.h+1,JSON.stringify(m));return m;
};
async function finish(p){
 for(let i=0;i<24;i++){
  const result=p.locator('#next-hole,#play-again'),draw=p.locator('[data-draw=stock]:not(:disabled)'),action=p.locator('.player-grid [data-action]:not(:disabled)').first();
  await result.or(draw).or(action).first().waitFor({timeout:15000});if(await result.count())return;
  if(await draw.count())await draw.click();else await action.click();
 }
 throw Error('Hole did not finish');
}
function fixture(length,completed=false){
 const m=createMatch({length,opening:0,seed:16,...(length===9?{course:COURSE_ID}:{})});
 if(completed){while(!matchStatus(m).complete){while(currentHole(m).phase!=='ended')playCourseTurn(currentHole(m));if(!matchStatus(m).complete)advanceMatch(m,{seed:16+m.holes.length});}}
 else variantAct(currentHole(m),{type:'draw',source:'stock'});
 return serializeMatch(m);
}
async function put(p,raw){await p.evaluate(([k,v])=>localStorage.setItem(k,v),[SAVE_KEY,raw]);await p.goto(dots+'?resume=1');}
async function toClub(p,selector){await Promise.all([p.waitForURL(club),p.locator(selector).click()]);await p.locator('#daily-touch[data-state=available]').waitFor();}
try{
 for(const [width,height] of [[375,667],[390,844],[430,932]]){
  const {context,p}=await open(width,height);
  try{
   assert.equal(await p.locator('#game-menu').isVisible(),false);
   assert.equal(await p.getByRole('button',{name:'Explore TIP products'}).isVisible(),true);
   const raw=fixture(9);
   await put(p,raw);await p.locator('.player-grid [data-action]:not(:disabled)').first().waitFor();
   const original=await dimensions(p),pending=await p.locator('[data-active-pile] .playing-card').innerText(),hand=await p.locator('.player-grid').innerText();
   await menu(p);assert.match(await p.locator('#game-menu-summary').innerText(),/Play 9 · Hole 1 of 9/);
   assert.equal(await p.getByRole('button',{name:'Explore TIP products'}).isVisible(),false);
   assert.equal(await p.locator('#restart').isVisible(),false);assert.equal(await value(p),raw);
   assert.equal(await p.locator('#continue-game').evaluate(e=>document.activeElement===e),true);
   await p.keyboard.press('Escape');await close(p);assert.equal(await p.locator('#game-menu').evaluate(e=>document.activeElement===e),true);
   await menu(p);await p.locator('#continue-game').click();await close(p);
   assert.deepEqual(await dimensions(p),original);
   assert.equal(await value(p),raw);assert.equal(await p.locator('[data-active-pile] .playing-card').innerText(),pending);
   await menu(p);await p.locator('#menu').click();await p.locator('#resume-match').waitFor();assert.equal(await value(p),raw);await p.locator('#resume-match').click();
   assert.equal(await p.locator('.player-grid').innerText(),hand);
   await menu(p);await toClub(p,'#game-clubhouse');
   assert.match(await p.locator('#daily-touch-status').innerText(),/No local activity recorded/);
   const resume=p.locator('.resume-pill:visible');await resume.waitFor();assert.equal(await resume.count(),1);assert.equal(new URL(await resume.getAttribute('href')).searchParams.get('resume'),'1');
   await resume.click();await p.locator('#game-menu').waitFor();assert.equal(await value(p),raw);assert.equal(await p.locator('[data-active-pile] .playing-card').innerText(),pending);await count(p,0);
   // Actual completed match (legal engine-generated fixture, no backfill).
   await put(p,fixture(9,true)); // completed matches are accessible from the normal home card
   await p.locator('#resume-match').click();await p.locator('#play-again').waitFor();
   assert.equal(await p.locator('#result-clubhouse').isVisible(),true);await dimensions(p);
   await toClub(p,'#result-clubhouse');assert.equal(await p.locator('.resume-pill:visible').count(),0);
   assert.match(await p.locator('#daily-touch-status').innerText(),/No local activity recorded/);
   console.log(engineName,width+'×'+height,'no scroll, focus, Home/Clubhouse exit, exact Resume, final result');
  }finally{await context.close();}
 }
 // Quick hole cancel + confirmed exit, then live result direct to Clubhouse.
 {
  const {context,p}=await open();
  try{
   await p.locator('[data-mode=quick]').click();await p.locator('[data-draw=stock]:not(:disabled)').click();await menu(p);
   assert.equal(await p.locator('#restart').isVisible(),true);
   p.once('dialog',d=>d.dismiss());await p.locator('#game-clubhouse').click();assert.equal(await p.locator('#game-menu-dialog').isVisible(),true);await count(p,0);
   p.once('dialog',d=>d.accept());await toClub(p,'#game-clubhouse');assert.match(await p.locator('#daily-touch-status').innerText(),/No local activity recorded/);
   // Native browser Back must return to a usable home, never resurrect the
   // abandoned Quick hole or a previously frozen departure screen.
   await p.goBack({waitUntil:'domcontentloaded'});await p.locator('#mode-picker').waitFor();
   assert.equal(await p.locator('#game-menu').isVisible(),false);
   await p.locator('[data-mode=quick]').click();await finish(p);
   await toClub(p,'#result-clubhouse');await count(p,1);await p.waitForFunction(()=>document.querySelector('#daily-touch-status').textContent.includes("You've touched golf today"));
   assert.equal(await p.locator('.resume-pill:visible').count(),0);
   console.log(engineName,'quick abandonment cancel/confirm, genuine completion immediately leaves with exactly one Daily Touch');
  }finally{await context.close();}
 }
 // Cancel a failed-save exit; prior match bytes remain intact, no credit.
 {
  const {context,p}=await open();
  try{
   const raw=fixture(3);await put(p,raw);await menu(p);
   await p.evaluate(k=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(key,v){if(key===k)throw Error('test save denied');return set.call(this,key,v);};},SAVE_KEY);
   p.once('dialog',d=>d.dismiss());await p.locator('#game-clubhouse').click();
   assert.equal(await p.locator('#game-menu-dialog').isVisible(),true);assert.match(await p.locator('#game-menu-status').innerText(),/Save unavailable/);
   assert.equal(await value(p),raw);await count(p,0);await p.locator('#continue-game').click();await close(p);
   console.log(engineName,'failed save warning cancellation preserved match');
  }finally{await context.close();}
 }
 assert.deepEqual(errors,[]);
}finally{await browser.close();}
