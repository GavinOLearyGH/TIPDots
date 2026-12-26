// V0.1J: real-time deal, accessible no-motion fallback and fresh match replay.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createMatch,currentHole,advanceMatch,matchStatus,serializeMatch,restoreMatch,SAVE_KEY,COURSE_ID} from '../match.mjs';
import {playCourseTurn} from '../course-rules.mjs';
import {TURN_TIMING,TIP_MOTION_MS,CARD_MOTION_MS} from '../table-motion.mjs';
const url=process.env.TIPDOTS_URL||'http://127.0.0.1:8765/';
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
const lock=page=>page.locator('[data-draw=stock]:not(:disabled),[data-active-pile]:not(:disabled),.player-grid button:not(:disabled),#hold');
const ready=page=>page.locator('[data-draw=stock]:not(:disabled),#next-hole,#play-again').first();
const saved=page=>page.evaluate(k=>localStorage.getItem(k),SAVE_KEY);
const errors=[];
async function open(motion='no-preference',width=390,height=844){
 const page=await browser.newPage({viewport:{width,height},reducedMotion:motion});
 page.on('pageerror',e=>errors.push(String(e)));
 await page.goto(url);return page;
}
async function verifyDeal(page,{starter=0,revealed=2}={}){
 await page.locator('.deal-cards').waitFor();
 assert.equal(await page.locator('.player-grid .back,.opponent-grid .back').count(),12);
 assert.equal(await lock(page).count(),0);
 const first=await page.locator('.motion-travel').first().evaluate(e=>Number.parseFloat(e.style.top));
 const second=await page.locator('.motion-travel').nth(1).evaluate(e=>Number.parseFloat(e.style.top));
 assert.equal(first>second,starter===0,'alternate starting with the opening player');
 assert.equal(await page.locator('.motion-layer').getAttribute('aria-hidden'),'true');
 assert.equal(await page.locator('.motion-layer .motion-face:not(.back)').count(),0);
 await page.locator('.deal-reveal').waitFor();
 assert.equal(await page.locator('.player-grid .back,.opponent-grid .back').count(),12-2*revealed);
 assert.equal(await lock(page).count(),0);
 assert.equal(await page.locator('.motion-reverse:not(.back)').count(),2*revealed+1);
 await page.locator('.deal-reveal').waitFor({state:'detached'});
 assert.equal(await page.locator('.motion-travel').count(),0);
 assert.equal(await page.locator('.player-grid .back,.opponent-grid .back').count(),12-2*revealed);
}
try{
 const page=await open();
 await page.locator('[data-mode=quick]').click();
 await verifyDeal(page);
 assert.equal(await page.locator('[data-draw=stock]').isEnabled(),true);
 // Check real TIP pacing, not an accelerated test clock.
 await page.locator('[data-draw=stock]').click();
 await page.locator('[data-action=reject]').first().click();
 assert.match(await page.locator('.turn-indicator').innerText(),/TIP thinking/);
 await page.waitForTimeout(1100);
 assert.match(await page.locator('.turn-indicator').innerText(),/TIP thinking/);
 assert.equal(await lock(page).count(),0);
 await page.locator('.turn-indicator').filter({hasText:'TIP deciding'}).waitFor();
 await page.waitForTimeout(600);
 assert.match(await page.locator('.turn-indicator').innerText(),/TIP deciding/);
 await ready(page).waitFor();assert.equal(await page.locator('.motion-travel').count(),0);
 assert.ok(TIP_MOTION_MS>CARD_MOTION_MS&&TURN_TIMING.settle>=TIP_MOTION_MS);
 assert.equal(await page.evaluate(()=>Math.max(0,document.documentElement.scrollHeight-innerHeight)),0);
 await page.close();

 // Par 3 / Par 5, both starters, actual animations in the existing Lab.
 const lab=await open();await lab.goto(new URL('lab.html',url).href);
 await lab.locator('[data-draw=stock]:not(:disabled)').waitFor();
 for(const [par,revealed,starter] of [[3,3,0],[5,1,1]]){
  await lab.selectOption('#par',String(par));await lab.selectOption('#starter',String(starter));
  await lab.locator('#lab-settings button[type=submit]').click();
  await verifyDeal(lab,{starter,revealed});
  if(starter===1)assert.match(await lab.locator('.turn-indicator').innerText(),/TIP thinking/);
 }
 await lab.close();

 // Use a completed, engine-generated match to check all three replay formats
 // without waiting for dozens of unrelated turns.
 for(const length of [3,6,9]){
  const match=createMatch({length,opening:0,seed:16,...(length===9?{course:COURSE_ID}:{})});
  while(!matchStatus(match).complete){
   while(currentHole(match).phase!=='ended')playCourseTurn(currentHole(match));
   if(!matchStatus(match).complete)advanceMatch(match,{seed:16+match.holes.length});
  }
  const p=await open(length===9?'no-preference':'reduce',375,667);
  await p.evaluate(([k,v])=>localStorage.setItem(k,v),[SAVE_KEY,serializeMatch(match)]);
  await p.reload();await p.locator('#resume-match').click();
  assert.equal(await saved(p),serializeMatch(match));
  await p.locator('#scorecard').click();
  assert.match(await p.locator('.scorecard-summary').innerText(),/wins|win |halved/);
  await p.locator('[aria-label="Close scorecard"]').click();
  assert.equal(await p.locator('#play-again').isVisible(),true);
  assert.equal(await p.locator('#game-menu').isVisible(),true);
  await p.locator('#play-again').click();
  const fresh=restoreMatch(await saved(p));
  assert.equal(fresh.length,length);assert.equal(fresh.holes.length,1);
  assert.equal(currentHole(fresh).history.length,0);assert.equal(currentHole(fresh).pending,null);
  assert.equal(fresh.course??null,length===9?COURSE_ID:null);
  assert.match(await p.locator('.hole-label').innerText(),new RegExp('Hole 1 of '+length));
  assert.equal(await p.locator('#play-again').count(),0);
  if(length===9){
   // Leaving mid-deal must cancel its timers, then resume without a second deal.
   await p.locator('.deal-cards').waitFor();const snapshot=await saved(p);
   await p.locator('#game-menu').click();await p.locator('#menu').click();await p.waitForTimeout(2800);
   assert.equal(await saved(p),snapshot);
   await p.locator('#resume-match').click();assert.equal(await p.locator('.deal-cards,.deal-reveal').count(),0);
   assert.equal(await saved(p),snapshot);
  }else{
   assert.equal(await p.locator('.deal-cards,.deal-reveal,.motion-layer').count(),0);
  }
  await p.close();
 }
 assert.deepEqual(errors,[]);
 console.log('PASS V0.1J: alternating face-down deal, starting reveals, real TIP pacing, replay lengths, final scorecard, reduced motion, cancel/resume');
}finally{await browser.close();}
