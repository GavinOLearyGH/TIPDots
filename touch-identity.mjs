// Product-owned identity sidecar. Never imported by the rules engine or shared ledger.
// One transactional get-or-create per generation and per fixed deal, not per callback.
export const IDENTITY_DB='tipdots.daily-touch-identity.v1';
export const GENERATION_KEY='tipdots.daily-touch-generation.v1';
const STORE='identities';
export const isToken=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x);
export function randomToken(){
 const bytes=new Uint8Array(16);
 globalThis.crypto.getRandomValues(bytes);
 return [...bytes].map(x=>x.toString(16).padStart(2,'0')).join('');
}
// Only immutable local deal metadata. Never passed to the shared event creator.
export function matchBinding(match){
 return JSON.stringify([match.length??9,match.opening,match.ruleset??'classic',match.course??null,match.holes[0].seed]);
}
export function markerValue(binding,token,state){return JSON.stringify({v:1,binding,token,state});}
export function parseMarker(raw){
 if(raw===null)return null;
 try{const x=JSON.parse(raw);if(x?.v===1&&typeof x.binding==='string'&&isToken(x.token)&&['pending','ready','blocked'].includes(x.state))return x;}catch{}
 return false;
}
function open(getIndexedDB){
 return new Promise((resolve,reject)=>{
  let req,failed=false;
  try{req=getIndexedDB().open(IDENTITY_DB,1);}catch(e){reject(e);return;}
  req.onupgradeneeded=()=>{try{req.result.createObjectStore(STORE,{keyPath:'key'});}catch{req.transaction.abort();}};
  req.onblocked=()=>{failed=true;reject(new Error('Identity store blocked'));};
  req.onerror=()=>{failed=true;reject(req.error);};
  req.onsuccess=()=>{const db=req.result;if(failed){db.close();return;}db.onversionchange=()=>db.close();resolve(db);};
 });
}
// Chain request callbacks inside one readwrite transaction (including Safari).
// Report results only after the transaction commits; any exception fails closed.
async function atomic(getIndexedDB,perform){
 let db;
 try{
  db=await open(getIndexedDB);
  return await new Promise((resolve,reject)=>{
   const tx=db.transaction(STORE,'readwrite'),store=tx.objectStore(STORE);let result=null;
   tx.oncomplete=()=>resolve(result);tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error);
   const safe=fn=>()=>{try{fn();}catch{tx.abort();}};
   const get=(key,fn)=>{const req=store.get(key);req.onsuccess=safe(()=>fn(req.result));};
   const put=row=>store.put(row);
   try{
    if(store.keyPath!=='key'||store.autoIncrement)throw Error('Unexpected sidecar schema');
    perform({get,put,set:x=>{result=x;}});
   }catch{tx.abort();}
  });
 }catch{return null;}finally{db?.close();}
}
const bkey=b=>'binding:'+b,gkey=g=>'generation:'+g,hkey=(g,n)=>'hole:'+g+':'+n;
const validBindingRow=(r,b)=>r?.key===bkey(b)&&typeof r.everNew==='boolean'&&(r.legacy===null||isToken(r.legacy));
const validGeneration=(r,g,b)=>r?.key===gkey(g)&&r.binding===b;
const validHole=(r,g,n,seed)=>r?.key===hkey(g,n)&&r.seed===seed&&isToken(r.token)&&(r.completedAt===null||typeof r.completedAt==='string');
export function createIdentityStore({getIndexedDB=()=>globalThis.indexedDB,makeToken=randomToken}={}){
 const fresh=()=>{const t=makeToken();if(!isToken(t))throw Error('Invalid identity');return t;};
 return {
  generation(binding,token,guard){
   return atomic(getIndexedDB,({get,put,set})=>{
    get(bkey(binding),row=>{
     if(!guard()||(row!==undefined&&!validBindingRow(row,binding)))return;
     const base=row??{key:bkey(binding),everNew:false,legacy:null};
     // A ready marker names an already allocated genuine new-match generation.
     // Never mint a replacement token on restore.
     if(token!==null){
      if(!isToken(token))return;
      get(gkey(token),old=>{
       if(!guard()||(old!==undefined&&!validGeneration(old,token,binding)))return;
       if(old===undefined)put({key:gkey(token),binding});
       put({...base,everNew:true});set(token);
      });return;
     }
     // No marker: legacy adoption only. A previously marked new generation
     // without its marker is ambiguous, so never fall back to a new identity.
     if(base.everNew)return;
     const g=base.legacy??fresh();
     get(gkey(g),old=>{
      if(!guard())return;
      if(base.legacy!==null){if(validGeneration(old,g,binding))set(g);return;}
      if(old!==undefined)return;
      put({key:gkey(g),binding});put({...base,legacy:g});set(g);
     });
    });
   });
  },
  hole(generation,binding,ordinal,seed,guard){
   return atomic(getIndexedDB,({get,put,set})=>{
    get(gkey(generation),g=>{
     if(!guard()||!validGeneration(g,generation,binding))return;
     const key=hkey(generation,ordinal);
     get(key,row=>{
      if(!guard())return;
      if(row!==undefined){if(validHole(row,generation,ordinal,seed))set(row.token);return;}
      const token=fresh();put({key,seed,token,completedAt:null});set(token);
     });
    });
   });
  },
  claim(generation,ordinal,seed,token,completedAt,guard){
   return atomic(getIndexedDB,({get,put,set})=>{
    const key=hkey(generation,ordinal);
    get(key,row=>{
     if(!guard()||!validHole(row,generation,ordinal,seed)||row.token!==token)return;
     if(row.completedAt!==null){set(row.completedAt);return;}
     // First legitimate committed transition owns the exact original instant.
     put({...row,completedAt});set(completedAt);
    });
   });
  }
 };
}
