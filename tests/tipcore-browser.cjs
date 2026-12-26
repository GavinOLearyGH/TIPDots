const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const url=process.env.TIPDOTS_URL||'http://127.0.0.1:8765/';
const baseline=process.env.TIPDOTS_BASELINE_URL||'http://127.0.0.1:8766/';
const sizes=[[320,568],[360,640],[375,667],[390,700],[390,844],[430,932],[768,1024],[1363,936],[390,600],[667,375]];
const expected=[
  ["tiplinks","https://gavinolearygh.github.io/TIPDailyPlatform/tiplinks-estate-vegetation/"],
  [
    "tipdaily",
    "https://www.theirishpar.com/DailyChallenge/"
  ],
  [
    "tipwars",
    "https://gavinolearygh.github.io/TIPWars/"
  ],
  [
    "tipdots",
    null
  ],
  [
    "tippuzzle",
    "https://gavinolearygh.github.io/TIPPuzzle/"
  ],
  [
    "tipstudio",
    "https://gavinolearygh.github.io/TIPStudio/"
  ],
  [
    "tipcoach",
    "https://gavinolearygh.github.io/TIPOS_V3.0/"
  ],
  [
    "tip7",
    "https://gavinolearygh.github.io/TIP7_v0.1/"
  ],
  [
    "tip9",
    "https://gavinolearygh.github.io/TIP9_v0.1/"
  ]
];
(async()=>{
 const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const context=await browser.newContext({reducedMotion:'reduce'});const requests=[],errors=[],results=[];
 await context.addInitScript(()=>{let x=123456;Math.random=()=>{x=(x*1664525+1013904223)>>>0;return x/4294967296}});
 await context.route('**/*',route=>{const u=new URL(route.request().url());if(u.hostname!=='127.0.0.1'){requests.push(u.href);return route.abort()}return route.continue()});
 const page=await context.newPage();page.on('pageerror',e=>errors.push(String(e)));page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const before=await context.newPage();before.on('pageerror',e=>errors.push(String(e)));
 await fs.mkdir('test-evidence',{recursive:true});
 const geometry=page=>page.evaluate(()=>{
  const rect=s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*100)/100)};
  const hand=s=>[...document.querySelectorAll(s+' .playing-card')].map(e=>{const r=e.getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(v=>Math.round(v*100)/100)});
  return {width:innerWidth,height:innerHeight,overflowX:Math.max(0,document.documentElement.scrollWidth-innerWidth),overflowY:Math.max(0,document.documentElement.scrollHeight-innerHeight),header:rect('.masthead'),table:rect('.table'),p:hand('.player-grid'),o:hand('.opponent-grid'),piles:rect('.piles'),controls:rect('#game-controls')};
 });
 for(const [width,height] of sizes){
  await page.setViewportSize({width,height});await before.setViewportSize({width,height});
  await page.goto(url);
  const toggle=page.getByRole('button',{name:'Explore TIP products'}),nav=page.getByRole('navigation',{name:'TIP products'});
  await toggle.waitFor();
  const head=await page.locator('.tip-app-header__row').boundingBox(),mark=await page.locator('.tip-app-header__mark').boundingBox(),btn=await toggle.boundingBox();
  assert.equal(head.height,64);assert.equal(mark.width,36);assert.equal(mark.height,36);assert.ok(btn.width>=48&&btn.height>=48);
  assert.equal(await page.locator('.masthead').isVisible(),false);assert.equal(await toggle.getAttribute('aria-expanded'),'false');
  await toggle.click();assert.equal(await nav.isVisible(),true);assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  const items=await nav.locator('.tip-product-nav__link').evaluateAll(es=>es.map(e=>({href:e.getAttribute('href'),current:e.getAttribute('aria-current'),target:e.getAttribute('target'),size:e.getBoundingClientRect().height})));
  assert.deepEqual(items.map(x=>x.href),expected.map(x=>x[1]));
  assert.equal(items.filter(x=>x.current==='page').length,1);assert.equal(items[3].current,'page');
  assert.ok(items.every(x=>x.target===null&&x.size>=48));
  assert.deepEqual(await nav.locator('h3').allTextContents(),['TIPGolf · Play the Course','TIPGames · Play the Game','TIPStudio · Build the Bag','TIPTraining · Build the Player']);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  if(width===390&&height===844){await page.screenshot({path:'test-evidence/390x844-menu.png',fullPage:true})}
  if(width===320&&height===568){await page.screenshot({path:'test-evidence/320x568-menu.png',fullPage:true})}
  await page.keyboard.press('Escape');assert.equal(await toggle.getAttribute('aria-expanded'),'false');assert.equal(await toggle.evaluate(e=>e===document.activeElement),true);
  await toggle.click();await page.getByRole('button',{name:'Close product navigation'}).click();assert.equal(await toggle.getAttribute('aria-expanded'),'false');assert.equal(await toggle.evaluate(e=>e===document.activeElement),true);
  await page.locator('[data-mode=quick]').click();await page.waitForSelector('.player-grid');await before.goto(baseline);await before.locator('[data-mode=quick]').click();await before.waitForSelector('.player-grid');
  assert.equal(await page.locator('#tipcore-entry').isVisible(),false);assert.equal(await page.locator('.masthead').isVisible(),true);
  // Settle fixed fitTable after rendering; compare same deterministic draw/start layout to preserved baseline.
  await page.waitForTimeout(150);await before.waitForTimeout(150);
  let initial=await geometry(page),initialBase=await geometry(before);
  assert.deepEqual(initial.header.slice(2),initialBase.header.slice(2),'Preserved gameplay header '+width+'×'+height);
  assert.ok(initial.p.every((r,i)=>r[3]>r[2]&&r[2]>=48&&r[3]>=60&&r[2]===initial.o[i][2]&&r[3]===initial.o[i][3]));
  await page.locator('[data-draw=stock]').click();await before.locator('[data-draw=stock]').click();await page.waitForTimeout(150);await before.waitForTimeout(150);
  const draw=await geometry(page),drawBase=await geometry(before);
  assert.deepEqual(draw.header.slice(2),drawBase.header.slice(2),'Preserved draw-state header '+width+'×'+height);
  assert.equal(draw.overflowX,0);assert.ok(draw.p.every(r=>r[3]>r[2]&&r[2]>=48));
  assert.equal(draw.p.length,6);assert.equal(draw.o.length,6);assert.equal(new Set(draw.p.map(r=>r[1])).size,2);assert.equal(new Set(draw.o.map(r=>r[1])).size,2);
  assert.ok(draw.p.every((r,i)=>r[2]===draw.o[i][2]&&r[3]===draw.o[i][3]));
  if(width>=375&&width<=430&&height>=667)assert.ok(draw.overflowY<=1,JSON.stringify(draw));
  if(width===390&&height===844)await page.screenshot({path:'test-evidence/390x844-game.png',fullPage:true});
  // Returning via existing Menu invokes the existing unsaved-hole confirmation.
  page.once('dialog',d=>d.accept());await page.locator('#game-menu').click();await page.locator('#menu').click();await toggle.waitFor();await toggle.click();assert.equal(await nav.isVisible(),true);await page.keyboard.press('Escape');
  results.push({width,height,header:head.height,baselineOverflow:drawBase.overflowY,pilotOverflow:draw.overflowY,portraitGeometry:true});console.log(width+'×'+height+' navigation and portrait gameplay geometry; baseline/H3 scroll '+drawBase.overflowY+'/'+draw.overflowY);
 }
 await page.goto(new URL('lab.html',url).href);await page.waitForSelector('.player-grid');assert.equal(await page.getByRole('button',{name:'Explore TIP products'}).count(),0);assert.equal(await page.getByRole('link',{name:'Back to standard table'}).getAttribute('href'),'./');
 assert.deepEqual(errors,[]);assert.deepEqual(requests,[]);await fs.writeFile('test-evidence/phase3-geometry.json',JSON.stringify(results,null,2));await browser.close();
 await import('./h3-mobile.mjs');
 await import('./h5-motion.mjs');
 await import('./j-table.mjs');
})().catch(e=>{console.error(e);process.exit(1)});
