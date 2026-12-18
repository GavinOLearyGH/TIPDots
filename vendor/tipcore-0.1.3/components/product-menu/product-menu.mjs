/** TIPCore 0.1.3 — V1.1 optional in-flow disclosure; host owns state and navigation guards. */
import {menuModel,validateRegistry} from "../../registry/registry.mjs";
import {registry} from "../../registry/products.generated.mjs";
const NS="http://www.w3.org/2000/svg";
function element(doc,tag,cls,text){const n=doc.createElement(tag);if(cls)n.className=cls;if(text!==undefined)n.textContent=text;return n;}
function svg(doc,viewBox,size){const n=doc.createElementNS(NS,"svg");n.setAttribute("viewBox",viewBox);n.setAttribute("width",size);n.setAttribute("height",size);n.setAttribute("aria-hidden","true");n.setAttribute("focusable","false");n.setAttribute("fill","none");n.setAttribute("stroke","currentColor");n.setAttribute("stroke-width","1.8");return n;}
function outline(doc){const n=svg(doc,"0 0 24 26","36");const p=doc.createElementNS(NS,"path");p.setAttribute("d","M3 2.5 Q7.5 5.2 12 2.5 Q16.5 5.2 21 2.5 V13 C21 17.8 18.3 20.2 12 24 C5.7 20.2 3 17.8 3 13 Z");p.setAttribute("stroke-linejoin","round");n.append(p);return n;}
function grid(doc){const n=svg(doc,"0 0 24 24","22");for(const x of [3,14])for(const y of [3,14]){const r=doc.createElementNS(NS,"rect");for(const [k,v] of Object.entries({x,y,width:7,height:7,rx:1.5}))r.setAttribute(k,String(v));n.append(r)}return n;}
let sequence=0;
export function mountProductHeader(root,{currentId,environment="public",homeHref="./",beforeNavigate=()=>true,registryData=registry,discoveryEnabled=true}={}){
 const errors=validateRegistry(registryData);if(errors.length)throw new Error(errors.join("; "));
 if(!root||typeof beforeNavigate!=="function"||typeof homeHref!=="string"||!(/^(?:\.\.?\/|#|\/[^/])/.test(homeHref))||/[\\\s]/.test(homeHref))throw new Error("Host must provide a root and safe local home route.");
 const doc=root.ownerDocument;
 const product=registryData.products.find(p=>p.id===currentId);if(!product)throw new Error("Unknown current product");
 const model=menuModel(registryData,currentId,environment);
 const header=element(doc,"header","tip-app-header");
 const row=element(doc,"div","tip-app-header__row");
 const identity=element(doc,"a","tip-app-header__identity");identity.href=homeHref;identity.setAttribute("aria-label",product.name+" home");
 const mark=element(doc,"span","tip-app-header__mark");mark.setAttribute("aria-hidden","true");mark.append(outline(doc));
 const copy=element(doc,"span","tip-app-header__copy");const name=element(doc,"span","tip-app-header__name");
 if(/^TIP[A-Za-z0-9]/.test(product.name)){name.append(doc.createTextNode("TIP"),element(doc,"strong","",product.name.slice(3)))}else name.textContent=product.name;
 copy.append(name,element(doc,"span","tip-app-header__descriptor",product.descriptor));identity.append(mark,copy);
 const toggle=element(doc,"button","tip-app-header__menu");toggle.type="button";toggle.setAttribute("aria-label","Explore TIP products");toggle.append(grid(doc));
 const panel=element(doc,"nav","tip-product-nav");panel.id="tipcore-product-navigation-"+(++sequence);panel.setAttribute("aria-label","TIP products");toggle.setAttribute("aria-controls",panel.id);
 const head=element(doc,"div","tip-product-nav__head");const close=element(doc,"button","tip-product-nav__close","×");close.type="button";close.setAttribute("aria-label","Close product navigation");head.append(element(doc,"h2","","Explore The Irish Par"),close);panel.append(head);
 let enabled=!!discoveryEnabled,open=false;
 function setOpen(value,returnFocus=false){open=enabled&&value;toggle.setAttribute("aria-expanded",String(open));panel.hidden=!open;if(returnFocus&&enabled)toggle.focus()}
 function appendEntry(item){
  const node=element(doc,item.href?"a":"span","tip-product-nav__link");
  if(item.href){node.href=item.href;node.dataset.tipExternal="";node.addEventListener("click",event=>{if(!enabled||beforeNavigate({id:item.id,href:item.href,event})!==true)event.preventDefault()});}
  if(item.current){node.classList.add("tip-product-nav__current");node.setAttribute("aria-current","page")}
  else if(!item.href){node.classList.add("tip-product-nav__unavailable");node.setAttribute("aria-disabled","true")}
  const labels=element(doc,"span");labels.append(doc.createTextNode(item.name),element(doc,"small","",item.descriptor));
  const status=element(doc,"span","tip-product-nav__status",item.current?"Current · "+item.status:item.status);node.append(labels,status);panel.append(node);
 }
 if(model.home)appendEntry(model.home);
 for(const group of model.groups){panel.append(element(doc,"h3","",group.name+" · "+group.promise));for(const item of group.products)appendEntry(item)}
 row.append(identity,toggle);header.append(row,panel);root.append(header);
 const keyHandler=event=>{if(event.key==="Escape"&&open){event.preventDefault();setOpen(false,true)}};
 toggle.addEventListener("click",()=>setOpen(!open));close.addEventListener("click",()=>setOpen(false,true));doc.addEventListener("keydown",keyHandler);
 function setDiscoveryEnabled(value){enabled=!!value;setOpen(false);toggle.hidden=!enabled;toggle.style.display=enabled?"":"none";}
 setDiscoveryEnabled(enabled);
 return Object.freeze({header,close:()=>setOpen(false),setDiscoveryEnabled,destroy(){doc.removeEventListener("keydown",keyHandler);header.remove()}});
}
