import test from "node:test";import assert from "node:assert/strict";import {readFile} from "node:fs/promises";import {createHash} from "node:crypto";
import {validateRegistry,menuModel,destination} from "../vendor/tipcore-0.1.0/registry/registry.mjs";
import {registry} from "../vendor/tipcore-0.1.0/registry/products.generated.mjs";
const files=[{"path":"course-rules.mjs","sha":"12727a05be4339f158111dc092d0b5096912c1f2"},{"path":"engine.mjs","sha":"922a41c8d0cb889e3e390f5eee4e84c9eb4a8bab"},{"path":"lab-course-trials.mjs","sha":"e26bcf1cef99e1d35e2bae973cf90a35f07eca35"},{"path":"lab-review.mjs","sha":"6503eb1d67e2b853a7555833534864e871bfa5e9"},{"path":"lab-strategies.mjs","sha":"41483ad6c9c37e885cd5ac20c522fbfa51a37cd4"},{"path":"lab-trials.mjs","sha":"dbe49c4edaa1060372365a53f704a0676cd79621"},{"path":"match.mjs","sha":"8edf94a39e3d7d2b3b61667f80f51cdccd5b9922"},{"path":"pile-interaction.mjs","sha":"ac152064cb3f86e8b169b3a5cff55daab7a43a87"},{"path":"score-explanation.mjs","sha":"77f62eb61ed65b8ce129a8cb3f402f25186c0c41"}];
const read=p=>readFile(new URL("../"+p,import.meta.url));
const gitSha=b=>createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
for(const f of files)test("unchanged engine/table source "+f.path,async()=>assert.equal(gitSha(await read(f.path)),f.sha));
// The presentation layer is now deliberately updated for V0.1H.3; the original
// immutable rules and pinned TIPCore historical checks above/below still apply.
test("H3 retains the H1 table CSS before the appended portrait refinement",async()=>{
 const css=(await read("style.css")).toString(), boundary=css.indexOf("\n/* V0.1H.3");
 assert.ok(boundary>0);assert.equal(gitSha(Buffer.from(css.slice(0,boundary))),"36257dc9a49bc84bb7e6712a5d0f39d64da4466c");
});
// J explicitly changes presentation and timers, never the game or policies.
test("reviewed V0.1J presentation plus activity adapter",async()=>{let app=(await read("app.mjs")).toString();for(const [added,original] of JSON.parse((await read("tests/gameplay-navigation-app-baseline.json")).toString())){assert.equal(app.split(added).length,2);app=app.replace(added,original);}for(const [added,original] of JSON.parse((await read("tests/daily-touch-app-baseline.json")).toString())){assert.equal(app.split(added).length,2);app=app.replace(added,original);}assert.equal(gitSha(Buffer.from(app.replace("tipcore-activity-1.1.0","tipcore-activity-1.0.0").replace("'Play '+savedMatch.length,{resumeId:'match'});","'Play '+savedMatch.length);"))),"67e03d412ae319ffb5d0ffd0a1a009b25fc10cd9");});
for(const [path,sha] of [["strategic-policy.mjs","d7778f4541760053177950c04673d8d535122fdc"],["lab-intelligence.mjs","f79d2fa975cd061f5ab750d7ca7d2e3f90d8f3f4"]])
 test("unchanged I.1 intelligence source "+path,async()=>assert.equal(gitSha(await read(path)),sha));
const pin=JSON.parse((await read("vendor/tipcore-0.1.0/PIN.json")).toString());
for(const f of [...pin.files,...pin.existingAssets])test("TIPCore pinned source "+f.path,async()=>assert.equal(gitSha(await read(f.path)),f.gitBlobSha));
test("local registry generated exactly from pinned JSON",async()=>{assert.deepEqual(registry,JSON.parse((await read("vendor/tipcore-0.1.0/registry/products.json")).toString()));assert.deepEqual(validateRegistry(registry),[])});
test("all three pillars and ten entries; current product; live/preview split",()=>{const menu=menuModel(registry,"tipdots"),items=[menu.home,...menu.groups.flatMap(p=>p.products)];assert.deepEqual(menu.groups.map(p=>p.id),["games","studio","tipos"]);assert.equal(items.length,10);assert.equal(items.filter(p=>p.current).length,1);assert.equal(items.find(p=>p.current).href,null);const daily=registry.products.find(p=>p.id==="tipdaily");assert.equal(destination(daily,"public"),"https://www.theirishpar.com/DailyChallenge/");assert.equal(destination(daily,"test"),"https://gavinolearygh.github.io/TIPOS_V3.0/daily-challenge/")});
test("no legacy hardcoded dialog remains",async()=>{for(const p of ["index.html","lab.html"]){const html=(await read(p)).toString();assert.ok(!html.includes('id="products-dialog"'));assert.ok(!html.includes('id="products"'));assert.ok(!html.includes("https://www.theirishpar.com/DailyChallenge/"))}});
