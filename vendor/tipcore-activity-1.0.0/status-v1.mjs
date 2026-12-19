// TIPCore Activity Status contract v1.0.0. Optional, same-origin browser storage.
export const ACTIVITY_VERSION="1.0.0";
export const activityKey=id=>"tipcore.activity.v1."+id;
const validId=id=>typeof id==="string"&&/^[a-z][a-z0-9-]{0,63}$/.test(id);
const validLabel=label=>typeof label==="string"&&label.length>0&&label.length<=100&& !/[\u0000-\u001f\u007f]/.test(label);
// A change detector, not a security boundary or a substitute for producer validation.
function fingerprint(raw){
 let a=2166136261,b=5381;
 for(let i=0;i<raw.length;i++){const c=raw.charCodeAt(i);a=Math.imul(a^c,16777619);b=Math.imul(b,33)^c;}
 return raw.length+":"+(a>>>0).toString(16)+":"+(b>>>0).toString(16);
}
export function clearActivity(storage,id){
 try{if(validId(id))storage.removeItem(activityKey(id));}catch{}
}
export function publishActivity(storage,id,sourceKey,raw,label){
 if(!validId(id))return false;
 try{
  if(typeof raw!=="string"||!raw||!validLabel(label)||storage.getItem(sourceKey)!==raw){clearActivity(storage,id);return false;}
  storage.setItem(activityKey(id),JSON.stringify({schemaVersion:1,productId:id,state:"resumable",label,sourceFingerprint:fingerprint(raw)}));
  return true;
 }catch{clearActivity(storage,id);return false;}
}
export function readActivity(storage,id,sourceKey){
 if(!validId(id))return null;
 try{
  const raw=storage.getItem(sourceKey),record=JSON.parse(storage.getItem(activityKey(id)));
  if(!raw||!record||record.schemaVersion!==1||record.productId!==id||record.state!=="resumable"||!validLabel(record.label)||record.sourceFingerprint!==fingerprint(raw))return null;
  return Object.freeze({productId:id,state:"resumable",label:record.label});
 }catch{return null;}
}
