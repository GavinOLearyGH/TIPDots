const { chromium }=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:"reduce"});
  await page.addInitScript(()=>{const original=window.setTimeout;window.setTimeout=(fn,ms,...args)=>original(fn,typeof ms==='number'&&ms>=600&&ms<=2000?Math.max(30,ms/20):ms,...args);});
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text());});
  const url=process.env.TIPDOTS_URL||'http://127.0.0.1:8765/';
  const sizes=[[320,568],[360,640],[375,667],[390,700],[390,844],[430,932],[768,1024],[1363,936],[390,600],[667,375]];
  for(const [width,height] of sizes){
    await page.setViewportSize({width,height});await page.goto(url);await page.locator('[data-mode=quick]').click();await page.waitForSelector('.player-grid');
    const metrics=await page.evaluate(()=>({width:innerWidth,actual:document.documentElement.scrollWidth,header:document.querySelector('.masthead').getBoundingClientRect().height,footer:document.querySelector('footer').getBoundingClientRect().height,viewport:innerHeight,documentHeight:document.documentElement.scrollHeight,slots:document.querySelectorAll('.player-grid .playing-card').length,draw:document.querySelector('[data-draw=stock]').getBoundingClientRect().height,guide:document.querySelector('#guide').getBoundingClientRect().height}));
    assert.equal(metrics.actual,width,JSON.stringify(metrics));assert.equal(metrics.header,64);assert.equal(metrics.footer,0);assert.equal(metrics.slots,6);assert.ok(metrics.draw>=48&&metrics.guide>=48);
    await page.locator('[data-draw=stock]').click();await page.waitForSelector('[data-active-pile][aria-pressed=false]');
    const bounds=await page.evaluate(()=>({scroll:document.documentElement.scrollWidth,width:innerWidth,targets:[...document.querySelectorAll('[data-slot]:not(:disabled)')].map(el=>{const x=el.getBoundingClientRect();return Math.min(x.width,x.height)})}));
    assert.equal(bounds.scroll,bounds.width);assert.ok(bounds.targets.every(n=>n>=48));
    const geometry=await page.evaluate(()=>{
      const hand=sel=>[...document.querySelectorAll(sel+' .playing-card')].map(el=>({w:el.offsetWidth,h:el.offsetHeight,y:el.offsetTop}));
      const p=hand('.player-grid'),o=hand('.opponent-grid'),rows=sel=>new Set([...document.querySelectorAll(sel+' .playing-card')].map(el=>el.getBoundingClientRect().top.toFixed(1))).size;
      return {same:p.every((x,i)=>x.w===o[i].w&&x.h===o[i].h),playerRows:rows('.player-grid'),opponentRows:rows('.opponent-grid'),viewport:innerHeight,body:document.documentElement.scrollHeight,scrollY:scrollY};
    });
    assert.equal(geometry.same,true);assert.equal(geometry.playerRows,2);assert.equal(geometry.opponentRows,2);
    if(width>=375&&width<=430&&height>=667)assert.ok(geometry.body<=geometry.viewport+1,JSON.stringify(geometry));
    console.log(width+'×'+height+' symmetrical 2×3, targets ≥48px, scroll excess '+Math.max(0,geometry.body-geometry.viewport)+'px');
  }
  await page.setViewportSize({width:390,height:844});await page.goto(url);await page.locator('[data-mode=quick]').click();await page.waitForSelector('.player-grid');
  await page.screenshot({path:'/tmp/tipdots-start.png',fullPage:true});
  await page.locator('#hints').click();assert.equal(await page.locator('#hints-dialog').evaluate(e=>e.open),true);await page.keyboard.press('Escape');await page.locator('#guide').click();assert.equal(await page.locator('#guide-dialog').evaluate(e=>e.open),true);assert.equal(await page.locator('.recipe').count(),8);assert.deepEqual(await page.locator('.recipe h3').allTextContents(),['Birdie','Scramble','Sandy','Barkie','Fishie','Up & Down','Greenie','Arnie']);await page.keyboard.press('Escape');assert.equal(await page.locator('#guide-dialog').evaluate(e=>e.open),false);assert.equal(await page.evaluate(()=>document.activeElement.id),'guide');
  assert.equal(await page.locator('.masthead').isVisible(),true);assert.equal(await page.getByRole('button',{name:'Explore TIP products'}).isVisible(),false);assert.equal(await page.locator('#pile-instruction').evaluate(e=>e.classList.contains('sr-only')),true);
  const beforePiles=await page.locator('.piles').boundingBox(),beforeHand=await page.locator('.player-grid').boundingBox();
  assert.equal(await page.locator('.player-grid [data-action]').count(),0);
  assert.notEqual(await page.locator('.draw-pile .playing-card').evaluate(e=>getComputedStyle(e).outlineColor),'rgb(217, 185, 117)');
  await page.locator('[data-draw=stock]').click();
  assert.equal(await page.locator('[data-active-pile]').getAttribute('aria-pressed'),'false');
  assert.equal(await page.locator('.active-pile .playing-card').evaluate(e=>getComputedStyle(e).outlineStyle),'none');
  assert.equal(await page.locator('.active-pile .pile-count').innerText(),'Tap to select');
  assert.equal(await page.locator('.player-grid button:not(:disabled)').count(),4);
  assert.deepEqual(await page.locator('[data-action=reject] .card-name').allTextContents(),Array(4).fill('Reveal'));
  assert.equal(await page.locator('[data-action=reject]').first().evaluate(e=>getComputedStyle(e).borderTopStyle),'dashed');
  assert.equal(await page.locator('[data-action=swap]').count(),0);
  assert.equal(await page.locator('[data-choice]').count(),0);assert.equal(await page.locator('[data-draw=stock]').isEnabled(),false);
  const afterPiles=await page.locator('.piles').boundingBox();assert.equal(beforePiles.x,afterPiles.x);assert.equal(beforePiles.y,afterPiles.y);assert.deepEqual(await page.locator('.player-grid').boundingBox(),beforeHand);
  await page.locator('[data-active-pile]').click();assert.equal(await page.locator('[data-active-pile]').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('.player-grid button:not(:disabled)').count(),6);assert.equal(await page.locator('[data-action=swap]').count(),6);assert.equal(await page.locator('[data-action=reject]').count(),0);assert.equal(await page.locator('.active-pile .playing-card').evaluate(e=>getComputedStyle(e).outlineColor),'rgb(217, 185, 117)');assert.equal(await page.locator('[data-action=swap]').first().evaluate(e=>getComputedStyle(e).borderTopColor),'rgb(217, 185, 117)');assert.equal(await page.locator('.active-pile .pile-count').innerText(),'✓ Selected');assert.deepEqual(await page.locator('.player-grid').boundingBox(),beforeHand);
  await page.locator('[data-active-pile]').click();assert.equal(await page.locator('[data-active-pile]').getAttribute('aria-pressed'),'false');assert.equal(await page.locator('.player-grid button:not(:disabled)').count(),4);assert.equal(await page.locator('[data-action=reject]').count(),4);assert.equal(await page.locator('.active-pile .playing-card').evaluate(e=>getComputedStyle(e).outlineStyle),'none');
  await page.locator('.player-grid button:not(:disabled)').first().click();await page.locator("[data-draw=stock]:not(:disabled),#next-hole").first().waitFor();
  if(await page.locator('[data-draw=discard]:not(:disabled)').count()){
    await page.locator('[data-draw=discard]').click();assert.equal(await page.locator('[data-active-pile]').getAttribute('aria-pressed'),'true');assert.equal(await page.locator('[data-active-pile]').isEnabled(),false);assert.equal(await page.locator('.player-grid button:not(:disabled)').count(),6);await page.locator('.player-grid button.back:not(:disabled)').first().click();await page.locator("[data-draw=stock]:not(:disabled),#next-hole").first().waitFor();
  }
  for(let x=0;x<10 && !await page.locator('#next-hole').count();x++){
    await page.locator('[data-draw=stock]:not(:disabled)').click();
    await page.locator('.player-grid button.back:not(:disabled)').first().click();
    await page.locator("[data-draw=stock]:not(:disabled),#next-hole").first().waitFor();
  }
  await page.waitForSelector('#next-hole');assert.equal(await page.locator('.player-grid .back').count(),0);assert.equal(await page.locator('.opponent-grid .back').count(),0);assert.equal(await page.locator('.compact-totals span').count(),2);
  await page.screenshot({path:'/tmp/tipdots-result.png',fullPage:true});
  await page.locator('#next-hole').click();await page.waitForTimeout(800);assert.match(await page.locator('.table-top').textContent(),/Hole 1/);assert.equal(await page.locator('#next-hole').count(),0);assert.equal(await page.evaluate(()=>scrollY),0);
  await page.goto(new URL('lab.html',url).href);
  await page.waitForSelector('.player-grid');
  assert.equal(await page.locator('#par').inputValue(),'4');assert.equal(await page.locator('#holdOnce').inputValue(),'once');
  assert.equal(await page.locator('.recipe').count(),8);
  await page.selectOption('#par','3');await page.fill('#seed','0');await page.locator('#lab-settings button[type=submit]').click();
  assert.match(await page.locator('.table-top').innerText(),/Par 3/);assert.equal(await page.locator('.player-grid .back').count(),3);
  for(let i=0;i<2;i++){
   await page.locator('[data-draw=stock]:not(:disabled)').click();assert.equal(await page.locator('#hold').count(),0);assert.equal(await page.locator('.hold-row').count(),0);
   await page.locator('[data-action=reject]').first().click();await page.locator('[data-draw=stock]:not(:disabled)').waitFor();
  }
  assert.equal(await page.locator('.player-grid .back').count(),1);
  const before=await page.locator('.player-grid').innerText(),pilesBefore=await page.locator('.player-grid').boundingBox();
  assert.equal(await page.locator('#hold').count(),0);
  await page.locator('[data-draw=stock]').click();assert.equal(await page.locator('#hold').isVisible(),true);
  assert.equal(await page.locator('.player-grid .back').count(),1);assert.deepEqual(await page.locator('.player-grid').boundingBox(),pilesBefore);
  await page.locator('[data-active-pile]').click();assert.equal(await page.locator('#hold').count(),0);
  await page.locator('[data-active-pile]').click();assert.equal(await page.locator('#hold').isVisible(),true);
  await page.locator('#hold').click();assert.equal(await page.locator('.player-grid').innerText(),before);
  assert.equal(await page.locator('#hold').count(),0);assert.match(await page.locator('.move-history').innerText(),/You: held · discarded/);
  await page.locator('[data-draw=stock]:not(:disabled),#result-title').first().waitFor();
  if(!await page.locator('#result-title').count()){
    await page.locator('[data-draw=stock]').click();assert.equal(await page.locator('#hold').count(),0);
  }
  page.once('dialog',d=>d.accept());await page.selectOption('#par','5');await page.selectOption('#holdOnce','off');await page.locator('#lab-settings button[type=submit]').click();
  assert.match(await page.locator('.table-top').innerText(),/Par 5/);assert.equal(await page.locator('.player-grid .back').count(),5);
  assert.equal(await page.locator('.hold-row').count(),0);
  await page.selectOption('#par','4');await page.selectOption('#ruleset','classic');await page.locator('#lab-settings button[type=submit]').click();
  assert.equal(await page.locator('.player-grid .back').count(),4);
  assert.equal(await page.locator('#hints').getAttribute('aria-pressed'),'false');
  await page.locator('#hints').click();assert.equal(await page.locator('.hint-panel').count(),1);
  await page.locator('#hints').click();assert.equal(await page.locator('.hint-panel').count(),0);
  await page.selectOption('#profile','patient');await page.fill('#seed','2026');
  await page.locator('#lab-settings button[type=submit]').click();
  const deal=await page.locator('.player-grid').innerText();
  assert.match(await page.locator('#lab-note').innerText(),/2026.*Patient strategist/);
  await page.locator('#lab-settings button[type=submit]').click();assert.equal(await page.locator('.player-grid').innerText(),deal);
  await page.locator('#guide').click();assert.equal(await page.locator('.recipe').count(),7);await page.keyboard.press('Escape');
  await page.selectOption('#ruleset','arnie');
  await page.locator('#guide').click();assert.equal(await page.locator('.recipe').count(),7);await page.keyboard.press('Escape');
  await page.locator('#lab-settings button[type=submit]').click();
  assert.equal(await page.locator('.player-grid').innerText(),deal);
  assert.match(await page.locator('#lab-note').innerText(),/Arnie/);
  await page.locator('#guide').click();assert.equal(await page.locator('.recipe').count(),8);assert.equal(await page.locator('.recipe h3').last().innerText(),'Arnie');assert.match(await page.locator('.recipe').last().innerText(),/Rough.*Recovery.*Green.*\+2/s);await page.keyboard.press('Escape');
  await page.selectOption('#ruleset','classic');await page.locator('#lab-settings button[type=submit]').click();
  assert.equal(await page.locator('.player-grid').innerText(),deal);
  await page.locator('#guide').click();assert.equal(await page.locator('.recipe').count(),7);await page.keyboard.press('Escape');
  await page.locator('[data-example-seed="16"]').click();assert.equal(await page.locator('#seed').inputValue(),'16');
  await page.selectOption('#profile','basic');await page.locator('#lab-settings button[type=submit]').click();
  const opening=await page.locator('.player-grid').innerText();
  async function finishLab(){
   for(let i=0;i<8;i++){
    await page.locator('[data-draw=stock]:not(:disabled),#compare-deal').first().waitFor();
    if(await page.locator('#compare-deal').count())return;
    await page.locator('[data-draw=stock]:not(:disabled)').click();
    await page.locator('[data-action=reject]').first().click();
   }
   await page.locator('#compare-deal').waitFor();
  }
  await finishLab();
  assert.equal(await page.locator('#lab-comparison').isVisible(),true);
  assert.match(await page.locator('#lab-comparison').innerText(),/Not played yet/);
  await page.locator('#compare-deal').click();
  assert.equal(await page.locator('#ruleset').inputValue(),'arnie');assert.equal(await page.locator('.player-grid').innerText(),opening);
  assert.equal(await page.locator('#lab-comparison').isVisible(),false);
  await finishLab();
  assert.equal(await page.locator('#lab-comparison').isVisible(),true);
  assert.equal(await page.locator('#lab-comparison .comparison-result strong').count(),2);
  await page.locator('[data-preference=arnie]').click();assert.equal(await page.locator('[data-preference=arnie]').getAttribute('aria-pressed'),'true');
  await page.locator('#trial-notes').fill('Test feedback');
  await page.locator('#copy-review').click();await page.locator('#copy-status').filter({hasText:/Copied|Select and copy/}).waitFor();assert.match(await page.locator('#copy-status').innerText(),/Copied|Select and copy/);
  // I.1: same seeded deal, stronger lab-only opponent, existing result surface.
  await page.selectOption('#profile','strategic');await page.locator('#lab-settings button[type=submit]').click();
  assert.match(await page.locator('#lab-note').innerText(),/Strategic TIP/);
  assert.equal(await page.locator('.player-grid').innerText(),opening);
  await finishLab();
  assert.match(await page.locator('#lab-comparison').innerText(),/Strategic TIP/);
  const labImports=[];const track=r=>{if(/lab-intelligence|strategic-policy/.test(r.url()))labImports.push(r.url());};
  page.on('request',track);
  await page.goto(url);await page.locator('[data-mode=quick]').click();await page.waitForSelector('.player-grid');assert.equal(await page.locator('#lab-settings').count(),0);assert.equal(await page.locator('#lab-comparison').count(),0);
  page.off('request',track);assert.deepEqual(labImports,[]);
  await page.locator('#game-menu').click();await page.locator('#menu').click();
  // A previously saved v1 match remains on the seven-Dot catalogue.
  await page.evaluate(()=>localStorage.setItem('tipdots.match.v1',JSON.stringify({version:1,opening:0,holes:[{seed:16,moves:[],pending:null}]})));
  await page.reload();await page.locator('#resume-match').click();
  assert.match(await page.locator('.hole-label').innerText(),/Original rules/);
  await page.locator('#guide').click();assert.equal(await page.locator('.recipe').count(),7);await page.keyboard.press('Escape');
  await page.locator('#game-menu').click();await page.locator('#menu').click();await page.evaluate(()=>localStorage.removeItem('tipdots.match.v1'));await page.reload();
  assert.equal(await page.locator('.tip-app-header').isVisible(),true);await page.getByRole('button',{name:'Explore TIP products'}).click();assert.match(await page.locator('[aria-current=page]').textContent(),/TIPDots.*Current · Playable Preview/);await page.keyboard.press('Escape');await page.locator('[data-length="9"]').click();
  assert.match(await page.locator('.hole-label').innerText(),/Hole 1 of 9 · Par 4/);
  await page.locator('#scorecard').click();assert.match(await page.locator('#scorecard-title').innerText(),/Par 36/);assert.deepEqual(await page.locator('.match-scorecard tbody tr td:first-of-type').allTextContents(),['4','4','3','5','4','4','3','5','4','36']);await page.keyboard.press('Escape');
  await page.locator('#guide').click();assert.equal(await page.locator('.recipe').count(),8);await page.keyboard.press('Escape');
  await page.locator('[data-draw=stock]:not(:disabled)').waitFor();
  await page.locator('[data-draw=stock]').click();
  const pending=await page.locator('[data-active-pile] .playing-card').innerText(),hand=await page.locator('.player-grid').innerText();
  await page.reload();await page.locator('#resume-match').click();
  assert.equal(await page.locator('[data-active-pile] .playing-card').innerText(),pending);assert.equal(await page.locator('.player-grid').innerText(),hand);
  for(let turn=0;turn<20*9&&!await page.locator('#play-again').count();turn++){
    if(await page.locator('#next-hole').count()){await page.locator('#next-hole').click();assert.equal(await page.evaluate(()=>scrollY),0);continue;}
    const ready=page.locator('[data-draw=stock]:not(:disabled),.player-grid button:not(:disabled),#next-hole,#play-again').first();
    await ready.waitFor({state:'visible'});
    if(await page.locator('[data-draw=stock]:not(:disabled)').count()){await page.locator('[data-draw=stock]').click();}
    else if(await page.locator('.player-grid button.back:not(:disabled)').count()){await page.locator('.player-grid button.back:not(:disabled)').first().click();}
    else if(await page.locator('.player-grid button:not(:disabled)').count()){await page.locator('.player-grid button:not(:disabled)').first().click();}
  }
  await page.locator('#scorecard').click();assert.equal(await page.locator('#scorecard-dialog').evaluate(e=>e.open),true);
  assert.equal(await page.locator('.match-scorecard tbody tr').count(),10);assert.match(await page.locator('.scorecard-summary').innerText(),/wins|win |halved/);
  await page.locator('[aria-label="Close scorecard"]').click();await page.locator('#game-menu').click();await page.locator('#menu').click();
  assert.match(await page.locator('#resume-match').innerText(),/View last match/);
  assert.deepEqual(await page.locator('#mode-picker [data-mode] strong').allTextContents(),['Play 1','Play 3','Play 6','Play 9']);
  for(const length of [3,6]){
    await page.locator('[data-length="'+length+'"]').click();
    assert.equal(await page.locator('#page-heading').innerText(),'Play '+length);
    assert.equal(await page.locator('.match-cell').count(),length);
    await page.locator('#scorecard').click();
    assert.equal(await page.locator('.match-scorecard tbody tr').count(),length+1);
    await page.locator('[aria-label="Close scorecard"]').click();
    await page.locator('[data-draw=stock]:not(:disabled)').click();
    const pending=await page.locator('[data-active-pile] .playing-card').innerText();
    await page.reload();assert.match(await page.locator('#resume-match').innerText(),new RegExp('Resume Play '+length));
    await page.locator('#resume-match').click();
    assert.equal(await page.locator('[data-active-pile] .playing-card').innerText(),pending);
    assert.equal(await page.locator('.match-cell').count(),length);
    for(let turn=0;turn<20*length&&!await page.locator('#play-again').count();turn++){
      await page.locator('[data-draw=stock]:not(:disabled),.player-grid button:not(:disabled),#next-hole,#play-again').first().waitFor({state:'visible'});
      if(await page.locator('#play-again').count())break;
      if(await page.locator('#next-hole').count()){
        assert.match(await page.locator('#next-hole').innerText(),new RegExp('/'+length+'$'));assert.match(await page.locator('#next-hole').getAttribute('aria-label'),new RegExp('of '+length+'$'));
        await page.locator('#next-hole').click();continue;
      }
      if(await page.locator('[data-draw=stock]:not(:disabled)').count())await page.locator('[data-draw=stock]').click();
      else await page.locator('.player-grid button.back:not(:disabled),.player-grid button:not(:disabled)').first().click();
    }
    await page.locator('#scorecard').click();
    assert.equal(await page.locator('.match-scorecard tbody tr').count(),length+1);
    await page.locator('[aria-label="Close scorecard"]').click();await page.locator('#game-menu').click();await page.locator('#menu').click();
    assert.match(await page.locator('#resume-match').innerText(),new RegExp('Play '+length));
  }
  assert.deepEqual(errors,[]);console.log('PASS: guide and product menu, Escape/focus return, direct pile selection, stock reveal, Active Pile swap, end results, replay, no JS console errors');
  await browser.close();
})().catch(e=>{console.error(e);process.exit(1);});

