import {canonicalEvent, sameEvent} from './event.mjs';
import {summarize} from './summary.mjs';
export const DATABASE_NAME='tipcore.daily-touch.v1';
export const DATABASE_VERSION=1;
export const EVENT_STORE='events';
// Technology-neutral shape: async record(event,{now}) -> status; async read({now})
// -> {status,summary}; no gameplay/Activity Status keys, no writes on failed read.
const unavailable=()=>({status:'unavailable'});
const invalid=()=>({status:'invalid'});
const readUnavailable=()=>({status:'unavailable',summary:null});
function readResult(events,now) {
  const summary=summarize(events,{now});
  return {status:summary.invalidCount?'partial':'available',summary};
}
function existingResult(raw,event,now) {
  if (raw===undefined) return null;
  let old;
  try {old=canonicalEvent(raw,now);} catch {return {status:'conflict'};}
  return {status:sameEvent(old,event)?'duplicate':'conflict'};
}
// Explicit in-memory test/reference adapter. Never silently substitute redacted
// or temporary memory for unavailable durable storage.
export function createMemoryStore(initial=[]) {
  const events=new Map(initial.map(e=>[e.eventId,structuredClone(e)]));
  return {
    async record(raw,{now=Date.now()}={}) {
      let event;
      try {event=canonicalEvent(raw,now);} catch {return invalid();}
      const result=existingResult(events.get(event.eventId),event,now);
      if (result) return result;
      events.set(event.eventId,event); return {status:'recorded'};
    },
    async read({now=Date.now()}={}) {try{return readResult([...events.values()],now);}catch{return readUnavailable();}}
  };
}
function openDatabase(getIndexedDB) {
  return new Promise((resolve,reject)=>{
    let request,failed=false;
    try {
      const idb=getIndexedDB();
      if (!idb) throw new Error('IndexedDB unavailable');
      request=idb.open(DATABASE_NAME,DATABASE_VERSION);
    } catch(e) {reject(e);return;}
    request.onupgradeneeded=()=>{
      try {request.result.createObjectStore(EVENT_STORE,{keyPath:'eventId'});}
      catch {request.transaction.abort();}
    };
    request.onblocked=()=>{failed=true;reject(new Error('Daily Touch store blocked'));};
    request.onerror=()=>{failed=true;reject(request.error??new Error('Open failed'));};
    request.onsuccess=()=>{
      const db=request.result;
      if (failed) {db.close();return;}
      db.onversionchange=()=>db.close();
      resolve(db);
    };
  });
}
function transact(db,mode,perform) {
  return new Promise((resolve,reject)=>{
    try {
      const tx=db.transaction(EVENT_STORE,mode);
      let result;
      tx.oncomplete=()=>resolve(result);
      tx.onabort=()=>reject(tx.error??new Error('Transaction aborted'));
      tx.onerror=()=>reject(tx.error??new Error('Transaction failed'));
      try {
        const store=tx.objectStore(EVENT_STORE);
        if (store.keyPath!=='eventId'||store.autoIncrement) throw new Error('Unexpected ledger schema');
        perform(store,v=>{result=v;},()=>tx.abort());
      } catch {tx.abort();}
    } catch(e) {reject(e);}
  });
}
// Atomic get/add in one readwrite transaction, across tabs in one storage
// partition. Never read-modify-write a shared localStorage JSON array.
export function createIndexedDBStore({getIndexedDB=()=>globalThis.indexedDB}={}) {
  return {
    async record(raw,{now=Date.now()}={}) {
      let event,db;
      try {event=canonicalEvent(raw,now);} catch {return invalid();}
      try {
        db=await openDatabase(getIndexedDB);
        return await transact(db,'readwrite',(store,set,abort)=>{
          const get=store.get(event.eventId);
          get.onsuccess=()=>{
            try {
              const result=existingResult(get.result,event,now);
              if (result) {set(result);return;}
              const add=store.add(event);
              add.onsuccess=()=>set({status:'recorded'});
            } catch {abort();}
          };
        });
      } catch {return unavailable();} finally {db?.close();}
    },
    async read({now=Date.now()}={}) {
      let db;
      try {
        // Validate clock before creating/opening a DB.
        summarize([],{now});
        db=await openDatabase(getIndexedDB);
        const events=await transact(db,'readonly',(store,set)=>{
          const req=store.getAll(); req.onsuccess=()=>set(req.result);
        });
        return readResult(events,now);
      } catch {return readUnavailable();} finally {db?.close();}
    }
  };
}
