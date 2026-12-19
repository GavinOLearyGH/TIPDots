/* Navigation-only integration. Does not import, read or mutate match or engine state. */
import {mountClubhouseHeader as mountProductHeader} from "./vendor/tipcore-clubhouse-0.1.0/menu.mjs";
import {registry} from "./vendor/tipcore-0.1.5/registry/products.generated.mjs";
import {registryForHost} from "./vendor/tipcore-0.1.5/registry/preview-routing.mjs";
const root=document.getElementById("tipcore-entry");
if(root){
  const isPlaying=()=>document.body.classList.contains("playing");
  const allowLeave=()=>{
    if(isPlaying())return false;
    const notice=document.getElementById("save-status");
    return !notice||notice.hidden||window.confirm("This device could not restore or save the match. Leave TIPDots anyway?");
  };
  const mounted=mountProductHeader(root,{currentId:"tipdots",environment:"public",registryData:registryForHost(registry),homeHref:"#tipcore-entry",beforeNavigate:allowLeave,discoveryEnabled:!isPlaying()});
  document.body.classList.add("tipcore-ready");
  let playing=isPlaying();
  new MutationObserver(()=>{
    const next=isPlaying();
    if(next===playing)return;
    playing=next;mounted.setDiscoveryEnabled(!playing);
  }).observe(document.body,{attributes:true,attributeFilter:["class"]});
}
