// H3 browser regression: actual DOM dimensions, including saved-state fixtures.
import assert from 'node:assert/strict';
import { chromium } from 'playwright';
import { createMatch, currentHole, serializeMatch, SAVE_KEY, COURSE_ID } from '../match.mjs';
import { act } from '../engine.mjs';
import { canHold, playCourseTurn } from '../course-rules.mjs';

const url=process.env.TIPDOTS_URL||'http://127.0.0.1:8765/';
const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
const errors=[];
function fixture(length, state='opening'){
 const match=createMatch({length,opening:0,seed:16,...(length===9?{course:COURSE_ID}:{})});
 const g=currentHole(match);
 if(state==='hold'){
  for(let i=0;i<3;i++){
   act(g,{type:'draw',source:'stock'});
   act(g,{type:'reject',index:g.players[0].slots.findIndex(s=>!s.revealed)});
   act(g,{type:'draw',source:'stock'});
   act(g,{type:'swap',index:g.players[1].slots.findIndex(s=>s.revealed)});
  }
  act(g,{type:'draw',source:'stock'});assert.ok(canHold(g));
 }
 if(state==='ended')while(g.phase!=='ended')playCourseTurn(g);
 return serializeMatch(match);
}
async function metrics(page, label, requireFit){
 await page.waitForTimeout(320);
 const m=await page.evaluate(()=>{
  const rect=e=>{const r=e.getBoundingClientRect();return {x:r.x,y:r.y,w:r.width,h:r.height,right:r.right,bottom:r.bottom}};
  const each=s=>[...document.querySelectorAll(s)].map(rect);
  const p=each('.player-grid .playing-card'),o=each('.opponent-grid .playing-card');
  const controls=each('.table button:not(:disabled),#game-controls button:not([hidden])').filter(r=>r.w>0&&r.h>0);
  const draw=document.querySelector('.draw-pile .pile-stack'),active=document.querySelector('.active-pile .pile-stack'),hold=document.querySelector('#hold');
  const stock=document.querySelector('.stock-count'),piles=document.querySelector('.piles'),next=document.querySelector('.match-table #next-hole');
  let nextLines=null;if(next){const r=document.createRange();r.selectNodeContents(next);nextLines=r.getClientRects().length;}
  return {stock:stock&&{...rect(stock),count:Number(stock.querySelector('strong').textContent)},piles:piles&&rect(piles),
    next:next&&{lines:nextLines,text:next.textContent,aria:next.getAttribute('aria-label'),overflow:next.scrollWidth-next.clientWidth},
    viewport:[innerWidth,innerHeight],overflow:[Math.max(0,document.documentElement.scrollWidth-innerWidth),Math.max(0,document.documentElement.scrollHeight-innerHeight)],scrollY,
    p,o,controls,draw:draw&&rect(draw),active:active&&rect(active),hold:hold&&rect(hold),
    seat:document.querySelector('.opponent-grid').closest('section').getAttribute('aria-label'),
    clip:[...document.querySelectorAll('.player-grid .card-name,.opponent-grid .card-name')].filter(el=>el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1).map(el=>el.textContent)};
 });
 const note=JSON.stringify(m);
 assert.equal(m.seat,'TIP hand');assert.equal(m.overflow[0],0,note);
 assert.equal(m.p.length,6);assert.equal(m.o.length,6);
 assert.equal(new Set(m.p.map(r=>Math.round(r.y))).size,2,note);assert.equal(new Set(m.o.map(r=>Math.round(r.y))).size,2,note);
 assert.ok(m.p.every((r,i)=>r.h>r.w&&r.w>=47.99&&r.h>=59.99&&Math.abs(r.w-m.o[i].w)<1&&Math.abs(r.h-m.o[i].h)<1),note);
 assert.ok(m.controls.every(r=>Math.min(r.w,r.h)>=47.99),note);assert.deepEqual(m.clip,[]);
 if(m.draw&&m.active){
  assert.ok(m.active.x>m.draw.right&&m.active.x-m.draw.right<42,note);
  assert.ok(Math.abs(m.draw.y-m.active.y)<1,note);
  assert.ok(Math.abs((m.draw.x+m.active.right)/2-(m.piles.x+m.piles.right)/2)<1,note);
  assert.ok(m.stock.right<=m.draw.x&&Math.abs((m.stock.y+m.stock.h/2)-(m.draw.y+m.draw.h/2))<3,note);
  if(m.hold){assert.ok(m.hold.x>=m.active.right,note);assert.ok(Math.abs((m.hold.y+m.hold.h/2)-(m.active.y+m.active.h/2))<3,note);}
 }
 if(m.next){assert.equal(m.next.lines,1,note);assert.ok(m.next.overflow<=1,note);assert.match(m.next.text,/^Next hole · [0-9]+\/[0-9]+$/);assert.match(m.next.aria,/^Next hole · [0-9]+ of [0-9]+$/);}
 if(requireFit){assert.ok(m.overflow[1]<=1,note);assert.equal(m.scrollY,0,note);}
 console.log(label+' '+m.viewport.join('×')+' cards '+Math.round(m.p[0].w)+'×'+Math.round(m.p[0].h)+' overflow '+m.overflow.join('/')+'px');
 return m;
}
try{
 for(const [width,height] of [[320,568],[360,640],[375,667],[390,700],[390,844],[430,932],[768,1024]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,reducedMotion:'reduce',isMobile:width<=430,hasTouch:width<=430});
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(url);
  const fit=height>=640;
  await page.locator('[data-mode=quick]').click();
  const opening=await metrics(page,'Play 1 opening',fit);
  await page.locator('[data-draw=stock]').click();const drawn=await metrics(page,'Play 1 draw',fit);assert.equal(drawn.stock.count,opening.stock.count-1);assert.deepEqual(drawn.draw,opening.draw);assert.deepEqual(drawn.active,opening.active);
  await page.locator('[data-active-pile]').click();const selected=await metrics(page,'Play 1 selected',fit);assert.equal(selected.stock.count,drawn.stock.count);assert.deepEqual(selected.draw,drawn.draw);assert.deepEqual(selected.active,drawn.active);
  // In-page UI state is restored through the existing public save format.
  for(const length of [3,6,9]){
   for(const state of ['opening','ended',...(length===9?['hold']:[])]){
    await page.goto(url);
    await page.evaluate(([key,value])=>localStorage.setItem(key,value),[SAVE_KEY,fixture(length,state)]);
    await page.reload();await page.locator('#resume-match').click();
    const before=await metrics(page,'Play '+length+' '+state,fit&&state!=='ended');
    if(state==='opening'){
     await page.locator('#scorecard').click();assert.ok((await page.locator('.match-scorecard thead').innerText()).includes('TIP'));await page.locator('[aria-label="Close scorecard"]').click();
     await page.locator('[data-draw=stock]').click();await metrics(page,'Play '+length+' draw',fit);
    }
    if(state==='hold'){
     assert.ok(before.hold);
     await page.locator('[data-active-pile]').click();
     const selected=await metrics(page,'Hold deselected / swap',fit);assert.equal(selected.hold,null);assert.deepEqual(selected.draw,before.draw);assert.deepEqual(selected.active,before.active);
     await page.locator('[data-active-pile]').click();assert.ok(await page.locator('#hold').isVisible());
     const old=await page.locator('.player-grid').innerText();
     await page.locator('#hold').click();assert.equal(await page.locator('#hold').count(),0);
     assert.equal(await page.locator('.player-grid').innerText(),old.replace('Reveal','Hidden'));
     await page.locator('[data-draw=stock]:not(:disabled),#result-title').first().waitFor();
     await metrics(page,'Hold used',fit);
    }
   }
  }
  await page.close();
 }
 assert.deepEqual(errors,[]);console.log('PASS: H4 mobile card geometry, centered piles, stock count, single-line next hole, Hold and results');
}finally{await browser.close()}
