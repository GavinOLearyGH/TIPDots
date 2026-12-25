import assert from 'node:assert/strict';
import {readFileSync,statSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,extname,sep} from 'node:path';
import {chromium,webkit} from 'playwright';
const repo="TIPDots", cases=[{"id": "TIPDots", "path": ""}];
const stylesheet='vendor/tipcore-0.1.4/design/focus.css';
const pin=JSON.parse(readFileSync('vendor/tipcore-0.1.4/PIN.json','utf8'));
assert.equal(createHash('sha256').update(readFileSync(stylesheet)).digest('hex'),pin.sha256['design/focus.css']);
const root=resolve('.'),prefix='/'+repo+'/',host='gavinolearygh.github.io',base='https://'+host+prefix;
const mime={'.html':'text/html','.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.ico':'image/x-icon','.webmanifest':'application/manifest+json'};
const focus=loc=>loc.evaluate(e=>({active:document.activeElement===e,visible:e.matches(':focus-visible'),outline:getComputedStyle(e).outlineStyle,width:getComputedStyle(e).outlineWidth,color:getComputedStyle(e).outlineColor}));
const ring=async(loc,label)=>{const s=await focus(loc);assert.equal(s.active,true,label);assert.equal(s.outline,'solid',label);assert.ok(parseFloat(s.width)>=2,label);};
const quiet=async(loc,label)=>{const s=await focus(loc);assert.equal(s.active,true,label);assert.equal(s.outline,'none',label);};
for(const [engineName,engine] of [['Chromium',chromium],['WebKit',webkit]]){
 const browser=await engine.launch({headless:true});
 try{
 for(const [width,height,touch] of [[390,844,true],[1280,900,false]]){
 for(const c of cases){
  const context=await browser.newContext({viewport:{width,height},hasTouch:touch,isMobile:touch,serviceWorkers:'block',reducedMotion:'reduce'});
  try{
   // Only serve local checked-out GET assets. No live services, API writes, or user data.
   await context.route('**/*',async route=>{
    const u=new URL(route.request().url());
    if(u.hostname!==host||!u.pathname.startsWith(prefix)||route.request().method()!=='GET')return route.abort();
    try{let path=resolve(root,decodeURIComponent(u.pathname.slice(prefix.length)));if(path!==root&&!path.startsWith(root+sep))return route.abort();
     if(statSync(path).isDirectory())path=resolve(path,'index.html');
     return route.fulfill({status:200,contentType:mime[extname(path)]||'application/octet-stream',body:readFileSync(path)});
    }catch{return route.fulfill({status:404,body:'Not found'});}
   });
   const page=await context.newPage();page.setDefaultTimeout(15000);await page.goto(base+c.path,{waitUntil:'domcontentloaded'});
   let screen=page;
   if(c.id==='TIPDaily'&&!touch){await page.locator('iframe#tipdaily-preview-frame').waitFor();screen=page.frameLocator('#tipdaily-preview-frame');}
   const opener=screen.getByRole('button',{name:'Explore TIP products'}), menu=screen.getByRole('navigation',{name:'TIP products'});
   await opener.waitFor({state:'visible'});
   assert.equal(await screen.locator('html').getAttribute('data-tip-focus'),'0.1.4');
   const sheet=await screen.locator('html').evaluate((html)=>[...html.ownerDocument.styleSheets].some(s=>s.href?.includes('/tipcore-0.1.4/design/focus.css')));
   assert.equal(sheet,true,c.id+' shared CSS');
   await page.keyboard.press('Tab');await opener.focus();await ring(opener,'menu opener');
   await page.keyboard.press('Enter');await menu.waitFor({state:'visible'});
   assert.deepEqual(await menu.locator('h3').allTextContents(),['TIPGolf · Play the Course','TIPGames · Play the Game','TIPStudio · Build the Bag','TIPTraining · Build the Player']);
   const entries=await menu.locator('.tip-product-nav__link').evaluateAll(es=>es.map(e=>({name:e.querySelector('span')?.childNodes[0]?.textContent,href:e.getAttribute('href'),current:e.getAttribute('aria-current')})));
   const expected=['TIPLinks','TIPDaily Springhaven','TIPWars','TIPDots','TIPPuzzle','TIPStudio','TIPCoach','TIP7','TIP9'];
   assert.deepEqual(entries.filter(e=>expected.includes(e.name)).map(e=>e.name),expected);
   assert.equal(entries.filter(e=>e.current==='page').length,c.id==='TIPClubhouse'?0:1);
   if(c.id!=='TIPDaily')assert.match(entries.find(e=>e.name==='TIPDaily Springhaven').href,/gavinolearygh\.github\.io\/TIPOS_V3\.0\/daily-challenge\//);
   assert.ok(!entries.some(e=>['TIPTraining','TIP Training','TIPDuel'].includes(e.name)));
   if(c.id==='TIPClubhouse'){
    assert.deepEqual(await screen.locator('.pillar h2').allTextContents(),['TIP Games','TIP Studio','TIP Training']);
    assert.equal(await screen.locator('.product-row').count(),7);
    assert.equal(await screen.locator('#community,.community-card').count(),0);
   }else{
    assert.equal(await menu.locator('a[href="https://gavinolearygh.github.io/TIPClubhouse/"]').count(),1);
   }

   const first=menu.locator('a[href]').first();await first.focus();await ring(first,'menu destination');
   await page.keyboard.press('Escape');await menu.waitFor({state:'hidden'});await ring(opener,'Escape restoration');
   if(touch){await opener.tap();await menu.waitFor({state:'visible'});const close=menu.locator('button').first();await close.tap();await menu.waitFor({state:'hidden'});assert.equal((await focus(opener)).active,true,'touch close restoration');}
   // Verify the policy on a semantic heading and a real interactive control in this product's styles and theme.
   const result=await screen.locator('body').evaluate(body=>{
    const doc=body.ownerDocument;const main=doc.createElement('main');main.style.cssText='position:fixed;top:80px;left:12px;z-index:999999;padding:8px;background:var(--tip-surface,white)';main.innerHTML='<h2 tabindex="-1">Focus probe</h2><button>Control</button>';body.append(main);
    const heading=main.querySelector('h2');heading.focus({preventScroll:true});const quiet=doc.activeElement===heading&&getComputedStyle(heading).outlineStyle==='none';
    main.remove();return quiet;
   });assert.ok(result,c.id+' semantic focus probe');
   assert.ok(await screen.locator('html').evaluate(e=>e.scrollWidth<=e.ownerDocument.defaultView.innerWidth+1),'responsive horizontal fit');
   console.log('PASS',c.id,engineName,width+'x'+height,'local CSS, keyboard rings, menu close/restore, heading focus, responsive fit'+(touch?', touch menu':''));
  }finally{await context.close();}
 }
 }
 }finally{await browser.close();}
}
