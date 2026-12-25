import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
import {registry} from "../vendor/tipcore-0.4.0/registry/products.generated.mjs";
import {validateRegistry,menuModel} from "../vendor/tipcore-0.4.0/registry/registry.mjs";
import {registryForHost} from "../vendor/tipcore-0.4.0/registry/preview-routing.mjs";
import {mountClubhouseHeader,CLUBHOUSE} from "../vendor/tipcore-clubhouse-0.2.0/menu.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url));
const pin=JSON.parse(read("vendor/tipcore-0.4.0/PIN.json"));
const config=JSON.parse(read("tests/navigation-040-config.json"));
const ids=["tiplinks","tipdaily","tipwars","tipdots","tippuzzle","tipstudio","tipcoach","tip7","tip9"];
const names=["TIPLinks","TIPDaily Springhaven","TIPWars","TIPDots","TIPPuzzle","TIPStudio","TIPCoach","TIP7","TIP9"];
const headings=["TIPGolf · Play the Course","TIPGames · Play the Game","TIPStudio · Build the Bag","TIPTraining · Build the Player"];
const host="gavinolearygh.github.io";
test("navigation release integrity: immutable TIPCore 0.4.0 slice, Registry 2.0.0, exact source checksums",()=>{
 assert.equal(pin.sourceCommit,"9585a2d2288be939eb9cf908695692afd55deae7");
 assert.equal(pin.tipCoreVersion,"0.4.0");
 assert.equal(registry.registryVersion,"2.0.0");
 for(const f of pin.files){const b=read(f.path);assert.equal(createHash("sha256").update(b).digest("hex"),f.sha256,f.path);}
 assert.deepEqual(registry,JSON.parse(read("vendor/tipcore-0.4.0/registry/products.json")));
 assert.deepEqual(validateRegistry(registry),[]);
 assert.deepEqual(registry.menuProductIds,ids);
 assert.deepEqual(registry.pillars.map(p=>p.name+" · "+p.promise),headings);
 assert.equal(registry.products.find(p=>p.id==="tipdaily").productionUrl,"https://www.theirishpar.com/DailyChallenge/");
 assert.equal(registry.products.find(p=>p.id==="tippuzzle").productionUrl,null);
 assert.equal(registryForHost(registry,host+".example.com"),registry);
 for(const [file,expected] of Object.entries(config.activeImports))assert.ok(read(file).toString().includes(expected),file+" does not select the pinned navigation");
});
// Minimal synthetic DOM: only structure, event semantics and presence of shared guard;
// actual browser geometry/focus is checked by the companion browser test.
class Node {
 constructor(doc,tag){this.ownerDocument=doc;this.tagName=tag;this.children=[];this.attributes=new Map();this.listeners=new Map();this.dataset={};this.style={};this.hidden=false;this.className="";this.textContent="";this.classList={add:x=>{this.className+=" "+x}}}
 append(...nodes){for(const n of nodes){n.parent=this;this.children.push(n)}}
 insertBefore(n,ref){n.parent=this;const i=this.children.indexOf(ref);if(i<0)this.children.push(n);else this.children.splice(i,0,n);}
 setAttribute(k,v){this.attributes.set(k,String(v))}
 getAttribute(k){return this.attributes.get(k)??null}
 addEventListener(k,fn){if(!this.listeners.has(k))this.listeners.set(k,new Set());this.listeners.get(k).add(fn)}
 removeEventListener(k,fn){this.listeners.get(k)?.delete(fn)}
 dispatch(k,props={}){const event={defaultPrevented:false,preventDefault(){this.defaultPrevented=true},...props};for(const fn of this.listeners.get(k)??[])fn(event);return event}
 focus(){this.ownerDocument.focused=this}
 remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this)}
 querySelector(sel){return all(this,n=>n.className.split(" ").includes(sel.slice(1)))[0]??null}
}
function all(n,p){return [...(p(n)?[n]:[]),...n.children.flatMap(c=>all(c,p))]}
function content(n){return n.textContent+n.children.map(content).join("")}
function fixture(hostname){const doc=new Node(null,"#document");doc.ownerDocument=doc;doc.location={hostname,protocol:"https:"};doc.createElement=tag=>new Node(doc,tag);doc.createElementNS=(ns,tag)=>new Node(doc,tag);doc.createTextNode=text=>{const n=new Node(doc,"#text");n.textContent=text;return n};return {doc,root:new Node(doc,"div")}}
for(const currentId of config.products)for(const hostname of [host,"www.theirishpar.com"])test(currentId+" menu contract at "+hostname,()=>{
 const {doc,root}=fixture(hostname);let allow=false;
 const model=menuModel(registryForHost(registry,hostname),currentId);
 const mounted=mountClubhouseHeader(root,{currentId,homeHref:"./",registryData:registryForHost(registry,hostname),beforeNavigate:()=>allow});
 const nav=root.querySelector(".tip-product-nav"),toggle=root.querySelector(".tip-app-header__menu"),close=root.querySelector(".tip-product-nav__close");
 assert.deepEqual(all(nav,n=>n.tagName==="h3").map(content),headings);
 const nodes=all(nav,n=>n.className.startsWith("tip-product-nav__link"));
 const homes=nodes.filter(n=>n.dataset.tipClubhouse!==undefined);assert.equal(homes.length,hostname===host?1:0);
 if(homes.length){assert.equal(nodes[0],homes[0]);assert.equal(homes[0].href,CLUBHOUSE.href);assert.equal(homes[0].target,"_top");assert.ok(homes[0].dispatch("click").defaultPrevented);}
 const entries=nodes.filter(n=>n.dataset.tipClubhouse===undefined);
 assert.deepEqual(entries.map(n=>n.children[0].children[0].textContent),names);
 assert.deepEqual(entries.map(n=>n.href??null),model.groups.flatMap(g=>g.products).map(p=>p.href));
 assert.equal(entries.filter(n=>n.getAttribute("aria-current")==="page").length,1);
 assert.equal(entries[ids.indexOf(currentId)].getAttribute("aria-current"),"page");
 assert.equal(entries[ids.indexOf(currentId)].href,undefined);
 if(hostname===host)assert.ok(entries.every(e=>!e.href||e.href.startsWith("https://"+host+"/")));
 toggle.dispatch("click");assert.equal(nav.hidden,false);
 const link=entries.find(n=>n.href);
 assert.ok(link.dispatch("click").defaultPrevented);allow=true;assert.equal(link.dispatch("click").defaultPrevented,false);
 doc.dispatch("keydown",{key:"Escape"});assert.equal(nav.hidden,true);assert.equal(doc.focused,toggle);
 toggle.dispatch("click");close.dispatch("click");assert.equal(doc.focused,toggle);
 mounted.setDiscoveryEnabled(false);assert.equal(toggle.hidden,true);assert.ok(link.dispatch("click").defaultPrevented);
 mounted.destroy();assert.equal(root.children.length,0);
});
