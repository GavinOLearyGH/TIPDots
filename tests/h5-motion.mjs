// Real browser coverage of the two decision beats, public draw, motion and safe resumption.
import assert from 'node:assert/strict';
import {chromium} from 'playwright';
import {createMatch,currentHole,serializeMatch,restoreMatch,SAVE_KEY,COURSE_ID} from '../match.mjs';
import {act,TYPES} from '../engine.mjs';
import {chooseCourseMove,playCourseTurn} from '../course-rules.mjs';
import {TURN_TIMING,CARD_MOTION_MS} from '../table-motion.mjs';
const url=process.env.TIPDOTS_URL||'http://127.0.0.1:8765/';
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
const errors=[];
const create=seed=>createMatch({length:9,course:COURSE_ID,seed,opening:0});
const lock=page=>page.locator('[data-draw=stock]:not(:disabled),[data-active-pile]:not(:disabled),.player-grid button:not(:disabled),#hold');
const ready=page=>page.locator('[data-draw=stock]:not(:disabled),#next-hole,#play-again').first();
async function boot(page,match){
 await page.goto(url);await page.evaluate(([k,v])=>localStorage.setItem(k,v),[SAVE_KEY,serializeMatch(match)]);
 await page.reload();await page.locator('#resume-match').click();
}
const saved=page=>page.evaluate(k=>localStorage.getItem(k),SAVE_KEY);
try{
 for(const [seed,motion] of [[5,'no-preference'],[19,'reduce'],[0,'reduce']]){
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:motion});
  page.on('pageerror',e=>errors.push(String(e)));
  const m=create(seed),g=currentHole(m);
  await boot(page,m);
  await page.locator('[data-draw=stock]').click();act(g,{type:'draw',source:'stock'});
  assert.equal(await saved(page),serializeMatch(m));
  if(motion==='no-preference') {
   assert.equal(await page.locator('.motion-layer .motion-travel').count(),1);
   assert.equal(await page.locator('.motion-layer .motion-reverse').count(),1);
   assert.equal(await page.locator('.motion-layer').getAttribute('aria-hidden'),'true');
  } else assert.equal(await page.locator('.motion-layer').count(),0);
  const index=g.players[0].slots.findIndex(s=>!s.revealed);
  await page.locator('[data-action=reject][data-slot="'+index+'"]').click();act(g,{type:'reject',index});
  assert.equal(await saved(page),serializeMatch(m));
  assert.match(await page.locator('.match-turn').innerText(),/TIP thinking/);
  assert.equal(await lock(page).count(),0);
  if(motion==='no-preference')assert.equal(await page.locator('.motion-layer .motion-reverse').count(),1);
  // Before the draw beat the opponent's hand and saved move list are unchanged.
  await page.waitForTimeout(200);assert.equal(await saved(page),serializeMatch(m));
  const draw=chooseCourseMove(g);act(g,draw);
  const drawn=serializeMatch(m);
  const predicted=restoreMatch(drawn);playCourseTurn(currentHole(predicted));
  await page.locator('.match-turn').filter({hasText:'TIP deciding'}).waitFor();
  assert.equal(await saved(page),drawn);
  assert.match(await page.locator('[data-active-pile]').getAttribute('aria-label'),/^TIP drew /);
  assert.equal(await page.locator('.active-pile .card-name').innerText(),TYPES[g.pending.type].name);
  assert.equal(await lock(page).count(),0);
  // Mid-draw saved games resume at the same decision, not a second draw.
  if(seed===19){
   await page.reload();await page.locator('#resume-match').click();
   assert.match(await page.locator('.match-turn').innerText(),/TIP deciding/);
   assert.equal(await saved(page),drawn);
  }
  await ready(page).waitFor();
  assert.equal(await saved(page),serializeMatch(predicted));
  assert.equal(await page.locator('.motion-travel').count(),0);
  assert.match(await page.locator('.move-history').innerText(),/TIP: (played|discarded|held)/);
  assert.deepEqual(await page.evaluate(()=>[document.documentElement.scrollWidth-innerWidth,Math.max(0,document.documentElement.scrollHeight-innerHeight)]),[0,0]);
  // Explicit human swap: motion represents both cards and the move persists once.
  if(seed===5){
   const next=currentHole(predicted);
   await page.locator('[data-draw=stock]').click();act(next,{type:'draw',source:'stock'});
   await page.locator('[data-active-pile]').click();
   const slot=next.players[0].slots.findIndex(s=>!s.revealed);
   await page.locator('[data-action=swap][data-slot="'+slot+'"]').click();act(next,{type:'swap',index:slot});
   assert.equal(await saved(page),serializeMatch(predicted));
   assert.equal(await page.locator('.motion-layer .motion-travel').count(),2);
   assert.equal(await page.locator('.motion-layer .motion-reverse').count(),1);
   assert.equal(await lock(page).count(),0);
   // Leaving an in-progress *test* match must cancel the pending AI timer.
   await page.locator('#game-menu').click();await page.locator('#menu').click();await page.waitForTimeout(TURN_TIMING.think+TURN_TIMING.consider+TURN_TIMING.settle+100);
   assert.equal(await saved(page),serializeMatch(predicted));
   assert.equal(await page.locator('.motion-travel').count(),0);
   await page.locator('#resume-match').click();playCourseTurn(next);await ready(page).waitFor();
   assert.equal(await saved(page),serializeMatch(predicted));
  }
  console.log('PASS: paced draw/resolve fixture '+seed+' ('+motion+')');
  await page.close();
 }
 assert.ok(TURN_TIMING.think>=CARD_MOTION_MS&&TURN_TIMING.consider>=CARD_MOTION_MS&&TURN_TIMING.settle>=CARD_MOTION_MS);
 assert.deepEqual(errors,[]);
 console.log('PASS: motion overlays, reduced motion, exact original policy, staged persistence and cancellation');
}finally{await browser.close()}
