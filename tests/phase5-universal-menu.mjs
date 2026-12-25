import {chromium} from "playwright";
import assert from "node:assert/strict";
import {spawn,execFileSync} from "node:child_process";
import {readFileSync,mkdirSync} from "node:fs";
import {createHash} from "node:crypto";
import {registry} from "../vendor/tipcore-0.4.0/registry/products.generated.mjs";
import {menuModel,validateRegistry} from "../vendor/tipcore-0.4.0/registry/registry.mjs";
import {registryForHost} from "../vendor/tipcore-0.4.0/registry/preview-routing.mjs";
const pin=JSON.parse(readFileSync("vendor/tipcore-0.4.0/PIN.json","utf8"));
for(const f of pin.files){const b=readFileSync(f.path);assert.equal(createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex"),f.gitBlobSha,f.path)}
assert.deepEqual(registry,JSON.parse(readFileSync("vendor/tipcore-0.4.0/registry/products.json")));
assert.deepEqual(validateRegistry(registry),[]);
const expectedIds=["tiplinks","tipdaily","tipwars","tipdots","tippuzzle","tipstudio","tipcoach","tip7","tip9"];
const expectedNames=["TIPLinks","TIPDaily Springhaven","TIPWars","TIPDots","TIPPuzzle","TIPStudio","TIPCoach","TIP7","TIP9"];
assert.deepEqual(registry.menuProductIds,expectedIds);
const prefix="/TIPDots/",server=spawn("python3",["-m","http.server","8875","--bind","127.0.0.1"],{stdio:"ignore"}),local="http://127.0.0.1:8875/";
const products=[{"id":"tipdots","path":""}];
let browser;
try{
 let ready=false;for(let i=0;i<60;i++){try{if((await fetch(local)).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,100))}assert.ok(ready);
 browser=await chromium.launch({headless:true});mkdirSync("phase5-evidence",{recursive:true});
 for(const product of products)for(const host of ["gavinolearygh.github.io","www.theirishpar.com"])for(const width of host==="gavinolearygh.github.io"?[320,390,430]:[390]){
  const ctx=await browser.newContext({viewport:{width,height:844},serviceWorkers:"block",reducedMotion:"reduce"});
  await ctx.route("**/*",async route=>{const u=new URL(route.request().url());if(u.hostname!==host||!u.pathname.startsWith(prefix)||route.request().method()!=="GET")return route.abort();const response=await ctx.request.get(local+u.pathname.slice(prefix.length)+u.search,{failOnStatusCode:false});await route.fulfill({response})});
  const page=await ctx.newPage();await page.goto("https://"+host+prefix+product.path,{waitUntil:"domcontentloaded"});
  const button=page.getByRole("button",{name:"Explore TIP products"}),nav=page.getByRole("navigation",{name:"TIP products"});
  await button.waitFor({state:"visible",timeout:20000});
  
  await button.click();assert.ok(await nav.isVisible());
  const expected=menuModel(registryForHost(registry,host),product.id).groups.flatMap(g=>g.products);
  const returnLink=nav.locator('[data-tip-clubhouse]');
  const isPages=host==="gavinolearygh.github.io";
  assert.equal(await returnLink.count(),isPages?1:0,"Clubhouse only on Pages");
  if(isPages){
   assert.equal(await returnLink.getAttribute("href"),"https://gavinolearygh.github.io/TIPClubhouse/");
   assert.equal(await returnLink.getAttribute("target"),"_top");
   assert.ok(await returnLink.isVisible());
   assert.ok((await returnLink.boundingBox()).height>=48);
   assert.equal(await nav.locator(".tip-product-nav__link").first().getAttribute("data-tip-clubhouse"),"");
   assert.ok((await returnLink.textContent()).includes("TIPClubhouse"));
  }
  const actual=await nav.locator(".tip-product-nav__link:not([data-tip-clubhouse])").evaluateAll(es=>es.map(e=>({name:e.querySelector("span").childNodes[0].textContent,href:e.getAttribute("href"),current:e.getAttribute("aria-current"),h:e.getBoundingClientRect().height,text:e.textContent})));
  assert.deepEqual(actual.map(x=>x.name),expectedNames);
  assert.deepEqual(actual.map(x=>x.href),expected.map(x=>x.href));
  assert.equal(actual.filter(x=>x.current==="page").length,1);
  assert.equal(actual.findIndex(x=>x.current==="page"),expectedIds.indexOf(product.id));
  assert.deepEqual(await nav.locator("h3").allTextContents(),["TIPGolf · Play the Course","TIPGames · Play the Game","TIPStudio · Build the Bag","TIPTraining · Build the Player"]);
  assert.ok(actual.every(x=>x.h>=48),"Menu entries must be at least 48px tall");
  if(host==="gavinolearygh.github.io")assert.ok(actual.every(x=>x.href===null||x.href.startsWith("https://gavinolearygh.github.io/")));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth),false,"Page horizontal overflow");
  if(width===390&&host==="gavinolearygh.github.io")await page.screenshot({path:"phase5-evidence/"+product.id+"-menu.png",fullPage:true});
  await page.keyboard.press("Escape");assert.equal(await nav.isVisible(),false);
  if(product.id==="tipdaily"&&host==="gavinolearygh.github.io"&&width===390){
   await page.evaluate(()=>{const p=document.querySelector("#play-three");if(p)p.disabled=true});
   await button.click();const guarded=await page.evaluate(()=>{const a=document.querySelector('#tip-product-navigation a[data-tip-external]');return !a.dispatchEvent(new MouseEvent("click",{bubbles:true,cancelable:true}))});
   assert.ok(guarded,"Challenge start navigation guard");
   await page.keyboard.press("Escape");
  }
  console.log("PASS "+product.id+" "+host+" "+width+"px — 9 pillar entries + Pages-only Clubhouse, one current, exact routes, 48px, Escape");
  await ctx.close()
 }
}finally{await browser?.close();server.kill()}
