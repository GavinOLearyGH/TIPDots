/** Clubhouse menu extension 0.1.0 — Pages-only, no new pillar.
 * Reuses the exact TIPCore 0.1.3 header and the host's existing navigation guard.
 * Identical file vendored independently in each product; no runtime remote imports.
 */
import {mountProductHeader} from "../tipcore-0.1.3/components/product-menu/product-menu.mjs";
export const CLUBHOUSE=Object.freeze({id:"tipclubhouse",name:"TIPClubhouse",descriptor:"Your Digital Golf Home",href:"https://gavinolearygh.github.io/TIPClubhouse/"});
export function mountClubhouseHeader(root,options={}){
 const mounted=mountProductHeader(root,options);
 const doc=root.ownerDocument;
 if(doc.location?.hostname!=="gavinolearygh.github.io"||doc.location?.protocol!=="https:"||options.currentId===CLUBHOUSE.id)return mounted;
 const panel=mounted.header.querySelector(".tip-product-nav");
 const link=doc.createElement("a");
 link.className="tip-product-nav__link";
 link.dataset.tipExternal="";
 link.dataset.tipClubhouse="";
 link.href=CLUBHOUSE.href;
 link.target="_top"; // escape the same-origin TIPDaily mobile preview frame
 const labels=doc.createElement("span");
 labels.append(doc.createTextNode(CLUBHOUSE.name));
 const descriptor=doc.createElement("small");descriptor.textContent=CLUBHOUSE.descriptor;labels.append(descriptor);
 const status=doc.createElement("span");status.className="tip-product-nav__status";status.textContent="Home";
 link.append(labels,status);
 link.addEventListener("click",event=>{
  if(options.beforeNavigate&&options.beforeNavigate({id:CLUBHOUSE.id,href:CLUBHOUSE.href,event})!==true)event.preventDefault();
 });
 panel.insertBefore(link,panel.children[1]??null);
 return mounted;
}
