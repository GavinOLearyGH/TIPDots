// TIPCore Activity Status v1.1.0 — backward-compatible, same-origin metadata.
export const ACTIVITY_VERSION="1.1.0";
export const activityKey=id=>"tipcore.activity.v1."+id;
const validId=id=>typeof id==="string"&&/^[a-z][a-z0-9-]{0,63}$/.test(id);
const validLabel=label=>typeof label==="string"&&label.length>0&&label.length<=100&&!/[\u0000-\u001f\u007f]/.test(label);
const validKey=key=>typeof key==="string"&&/^[a-zA-Z0-9.:-]{1,160}$/.test(key);
const validExpiry=n=>Number.isSafeInteger(n)&&n>0;
// Change detector only; not authentication or a competition security boundary.
export function fingerprint(raw){
 let a=2166136261,b=5381;
 for(let i=0;i<raw.length;i++){const c=raw.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b,33)^c;}
 return raw.length+":"+(a>>>0).toString(16)+":"+(b>>>0).toString(16);
}
export function clearActivity(storage,id){
 try{if(validId(id))storage.removeItem(activityKey(id));}catch{}
}
export function publishActivity(storage,id,sourceKey,raw,label,options={}){
 if(!validId(id))return false;
 try{
  const {resumeId,expiresAt}=options;
  if(!validKey(sourceKey)||typeof raw!=="string"||!raw||!validLabel(label)||storage.getItem(sourceKey)!==raw||
    (resumeId!==undefined&&!validId(resumeId))||(expiresAt!==undefined&&!validExpiry(expiresAt))){clearActivity(storage,id);return false;}
  const record={schemaVersion:1,productId:id,state:"resumable",label,sourceFingerprint:fingerprint(raw)};
  if(resumeId!==undefined||expiresAt!==undefined)Object.assign(record,{sourceKey,resumeId,expiresAt});
  const next=JSON.stringify(record);if(storage.getItem(activityKey(id))!==next)storage.setItem(activityKey(id),next);
  return true;
 }catch{clearActivity(storage,id);return false;}
}
export function readActivity(storage,id,sourceKey,now=Date.now()){
 if(!validId(id)||!validKey(sourceKey))return null;
 try{
  const record=JSON.parse(storage.getItem(activityKey(id)));
  if(!record||record.schemaVersion!==1||record.productId!==id||record.state!=="resumable"||!validLabel(record.label)||
   (record.sourceKey!==undefined&&record.sourceKey!==sourceKey)||(record.resumeId!==undefined&&!validId(record.resumeId))||
   (record.expiresAt!==undefined&&(!validExpiry(record.expiresAt)||!Number.isFinite(now)||now>=record.expiresAt)))return null;
  const raw=storage.getItem(sourceKey);if(!raw||record.sourceFingerprint!==fingerprint(raw))return null;
  return Object.freeze({productId:id,state:"resumable",label:record.label,
   ...(record.sourceKey!==undefined?{sourceKey}:{}),...(record.resumeId!==undefined?{resumeId:record.resumeId}:{}),
   ...(record.expiresAt!==undefined?{expiresAt:record.expiresAt}:{})});
 }catch{return null;}
}
// Consumer allowlist: no metadata-supplied URL or arbitrary storage key is accepted.
export const ACTIVITY_PRODUCTS=Object.freeze(["tipdots","tipwars","tipdaily"]);
const dated=/^\d{4}-\d{2}-\d{2}$/;
export function readProductActivity(storage,id,now=Date.now()){
 try{
  const record=JSON.parse(storage.getItem(activityKey(id)));if(!record)return null;
  const key=record.sourceKey, target=record.resumeId;
  if(id==="tipdots"&&(key===undefined||key==="tipdots.match.v1")&&(target===undefined||target==="match"))return readActivity(storage,id,"tipdots.match.v1",now);
  if(id==="tipwars"){
   if(target==="classic"&&key==="tipwars.v05.save")return readActivity(storage,id,key,now);
   if(target==="weekly-practice"&&typeof key==="string"&&/^tipwars\.v(?:17|14|11)\.week\.\d{4}-\d{2}-\d{2}$/.test(key)&&validExpiry(record.expiresAt))return readActivity(storage,id,key,now);
   if(target==="weekly-official"&&key==="tipwars.activity.official.v1"&&validExpiry(record.expiresAt)){
    // The receipt is also bound to the device's existing identity; never parse or copy the credential.
    const token=storage.getItem("tipwars.shared.identity.v1"), receipt=JSON.parse(storage.getItem(key));
    if(!/^[a-f0-9]{64}$/.test(token||"")||receipt?.identityFingerprint!==fingerprint(token)||receipt.expiresAt!==record.expiresAt)return null;
    return readActivity(storage,id,key,now);
   }
  }
  if(id==="tipdaily"&&["three","nine","eighteen"].includes(target)&&typeof key==="string"&&key.startsWith("irish-par-"+target+":")&&dated.test(key.slice(("irish-par-"+target+":").length))&&validExpiry(record.expiresAt))return readActivity(storage,id,key,now);
 }catch{}
 return null;
}
