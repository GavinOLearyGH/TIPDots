// Exact-host integration smoke test: no requests to live services.
import {chromium} from "playwright";
import assert from "node:assert/strict";
import {spawn} from "node:child_process";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {registry} from "../vendor/tipcore-0.1.0/registry/products.generated.mjs";
import {registryForHost} from "../vendor/tipcore-routing-0.1.2/preview-routing.mjs";
import {menuModel,validateRegistry} from "../vendor/tipcore-0.1.0/registry/registry.mjs";
const pin=JSON.parse(readFileSync("vendor/tipcore-routing-0.1.2/PIN.json","utf8"));
const bytes=readFileSync("vendor/tipcore-routing-0.1.2/preview-routing.mjs");
assert.equal(createHash("sha1").update("blob "+bytes.length+"\0").update(bytes).digest("hex"),pin.gitBlobSha);
const daily=registry.products.find(p=>p.id==="tipdaily");
const id="tipdots";
const model=r=>{const m=menuModel(r,id);return [m.home,...m.groups.flatMap(g=>g.products)]};
assert.deepEqual(validateRegistry(registryForHost(registry,"gavinolearygh.github.io")),[]);
assert.equal(model(registryForHost(registry,"gavinolearygh.github.io")).find(p=>p.id==="tipdaily").href,daily.previewUrl);
assert.equal(model(registryForHost(registry,"www.theirishpar.com")).find(p=>p.id==="tipdaily").href,daily.productionUrl);
const server=spawn("python3",["-m","http.server","8875","--bind","127.0.0.1"],{stdio:"ignore"});
const local="http://127.0.0.1:8875";
let browser;
try {
 let ready=false;for(let i=0;i<50;i++){try{if((await fetch(local)).ok){ready=true;break}}catch{}await new Promise(r=>setTimeout(r,100))}
 assert.ok(ready,"Local test server");
 browser=await chromium.launch({headless:true});
 const prefix="/TIPDots/";
 for(const host of ["gavinolearygh.github.io","www.theirishpar.com","gavinolearygh.github.io.example.net"]){
   const ctx=await browser.newContext({viewport:{width:390,height:844},serviceWorkers:"block"});
   await ctx.route("**/*",async route=>{
     const u=new URL(route.request().url());
     if(u.hostname!==host||!u.pathname.startsWith(prefix))return route.abort();
     const response=await ctx.request.get(local+"/"+u.pathname.slice(prefix.length)+u.search,{failOnStatusCode:false});
     await route.fulfill({response});
   });
   const page=await ctx.newPage();
   await page.goto("https://"+host+prefix,{waitUntil:"load"});
   const toggle=page.getByRole("button",{name:"Explore TIP products"});
   await toggle.waitFor();
   
   await toggle.click();
   const nav=page.getByRole("navigation",{name:"TIP products"});
   const expected=model(registryForHost(registry,host));
   const actual=await nav.locator(".tip-product-nav__link").evaluateAll(elements=>elements.map(e=>({href:e.getAttribute("href"),current:e.getAttribute("aria-current"),text:e.textContent})));
   assert.deepEqual(actual.map(p=>p.href),expected.map(p=>p.href),host+" routes");
   assert.equal(actual.filter(p=>p.current==="page").length,1);
   const index=expected.findIndex(p=>p.id==="tipdaily");
   assert.ok(actual[index].text.includes(expected[index].status),host+" status");
   await page.keyboard.press("Escape");
   assert.equal(await nav.isVisible(),false);
   console.log("PASS "+host+" → "+actual[index].href+" ("+expected[index].status+"); all other menu entries unchanged");
   await ctx.close();
 }
} finally {await browser?.close();server.kill();}
