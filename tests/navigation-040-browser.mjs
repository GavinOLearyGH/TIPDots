// Exact Pages origin served entirely from local checkout. No live APIs or player data.
import assert from "node:assert/strict";
import {readFileSync,statSync} from "node:fs";
import {resolve,extname,sep} from "node:path";
import {chromium,webkit} from "playwright";
import {registry} from "../vendor/tipcore-0.4.0/registry/products.generated.mjs";
import {menuModel} from "../vendor/tipcore-0.4.0/registry/registry.mjs";
import {registryForHost} from "../vendor/tipcore-0.4.0/registry/preview-routing.mjs";
const config=JSON.parse(readFileSync(new URL("./navigation-040-config.json",import.meta.url)));
const root=resolve("."),host="gavinolearygh.github.io",prefix="/"+config.repository+"/";
const mime={".html":"text/html",".css":"text/css",".js":"text/javascript",".mjs":"text/javascript",".json":"application/json",".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp",".jpg":"image/jpeg",".ico":"image/x-icon",".webmanifest":"application/manifest+json"};
for(const [name,engine] of (process.env.BROWSER==="chromium"?[["Chromium",chromium]]:process.env.BROWSER==="webkit"?[["WebKit",webkit]]:[["Chromium",chromium],["WebKit",webkit]])){
 const browser=await engine.launch({headless:true});
 try{
  for(const [width,height,touch] of [[320,568,true],[390,844,true],[1280,900,false]])for(const id of config.products){
   const ctx=await browser.newContext({viewport:{width,height},isMobile:touch,hasTouch:touch,serviceWorkers:"block",reducedMotion:"reduce"});
   try{
    await ctx.route("**/*",async route=>{
     const u=new URL(route.request().url());
     if(u.hostname!==host||!u.pathname.startsWith(prefix)||route.request().method()!=="GET")return route.abort();
     try{let path=resolve(root,decodeURIComponent(u.pathname.slice(prefix.length)));if(path!==root&&!path.startsWith(root+sep))return route.abort();
      if(statSync(path).isDirectory())path=resolve(path,"index.html");
      return route.fulfill({status:200,contentType:mime[extname(path)]||"application/octet-stream",body:readFileSync(path)});
     }catch{return route.fulfill({status:404,body:"Not found"});}
    });
    const page=await ctx.newPage();const errors=[];page.on("pageerror",e=>errors.push(e.message));
    await page.clock.setFixedTime(new Date("2026-12-25T18:00:00Z"));
    await page.goto(registry.products.find(p=>p.id===id).previewUrl,{waitUntil:"domcontentloaded"});
    const screen=id==="tipdaily"&&!touch?page.frameLocator("#tipdaily-preview-frame"):page;
    const button=screen.getByRole("button",{name:"Explore TIP products"}),nav=screen.getByRole("navigation",{name:"TIP products"});
    await button.waitFor({state:"visible",timeout:25000});
    // Wait for the shared renderer (including the distinct Home entry), not the HTML fallback.
    await nav.locator("[data-tip-clubhouse]").waitFor({state:"attached",timeout:25000});
    if(touch)await button.tap();else{await button.focus();await page.keyboard.press("Enter");}
    await nav.waitFor({state:"visible"});
    const expected=menuModel(registryForHost(registry,host),id);
    const actual=await nav.locator(".tip-product-nav__link:not([data-tip-clubhouse])").evaluateAll(es=>es.map(e=>({name:e.querySelector("span").firstChild.textContent,href:e.getAttribute("href"),current:e.getAttribute("aria-current"),height:e.getBoundingClientRect().height})));
    assert.deepEqual(actual.map(x=>[x.name,x.href,x.current]),expected.groups.flatMap(g=>g.products).map(x=>[x.name,x.href,x.current?"page":null]));
    assert.deepEqual(await nav.locator("h3").allTextContents(),expected.groups.map(g=>g.name+" · "+g.promise));
    assert.ok(actual.every(x=>x.height>=48));
    assert.equal(await nav.locator("[data-tip-clubhouse]").getAttribute("href"),"https://gavinolearygh.github.io/TIPClubhouse/");
    assert.equal(await nav.locator("[data-tip-clubhouse]").getAttribute("target"),"_top");
    assert.ok(await screen.locator("html").evaluate(e=>e.scrollWidth<=e.ownerDocument.defaultView.innerWidth+1),"horizontal fit");
    await page.keyboard.press("Escape");await nav.waitFor({state:"hidden"});
    assert.ok(await button.evaluate(e=>e.ownerDocument.activeElement===e),"Escape restores focus");
    await button.click();await nav.getByRole("button",{name:"Close product navigation"}).click();
    await nav.waitFor({state:"hidden"});assert.ok(await button.evaluate(e=>e.ownerDocument.activeElement===e),"Close restores focus");
    assert.deepEqual(errors,[]);
    console.log("PASS",id,name,width+"x"+height,"four pillars, nine exact rows, Home, routes, 48px, fit, focus");
   }finally{await ctx.close();}
  }
 }finally{await browser.close()}
}
