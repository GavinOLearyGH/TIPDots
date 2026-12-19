export function validateRegistry(r){
 const problems=[];const fail=(condition,message)=>{if(!condition)problems.push(message)};
 const validString=v=>typeof v==="string"&&v.trim().length>0;
 const validUrl=v=>v===null||(typeof v==="string"&&/^https:\/\/(?:www\.theirishpar\.com|gavinolearygh\.github\.io|github\.com)(?:\/[^\s\\]*)?$/.test(v));
 const validId=v=>typeof v==="string"&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v);
 fail(r.schemaVersion==="1.1.0","Unsupported registry schema");
 fail(Array.isArray(r.pillars)&&Array.isArray(r.products),"Missing arrays");
 if(!Array.isArray(r.pillars)||!Array.isArray(r.products))return problems;
 const pillarIds=new Set(),pillarOrders=new Set(),ids=new Set(),names=new Set(),orders=new Set();
 for(const p of r.pillars){
  fail(validId(p.id)&&!pillarIds.has(p.id),"Invalid/duplicate pillar "+p.id);pillarIds.add(p.id);
  fail(Number.isInteger(p.order)&&p.order>0&&!pillarOrders.has(p.order),"Invalid/duplicate pillar order "+p.id);pillarOrders.add(p.order);
  fail(validString(p.name)&&validString(p.promise),"Invalid pillar labels "+p.id);
  fail(p.offeringName===undefined||validString(p.offeringName),"Invalid named offering "+p.id);
 }
 for(const p of r.products){
  fail(validId(p.id)&&!ids.has(p.id),"Invalid/duplicate product "+p.id);ids.add(p.id);
  fail(validString(p.name)&&!names.has(p.name),"Invalid/duplicate name "+p.id);names.add(p.name);
  fail(p.pillar===null||pillarIds.has(p.pillar),"Unknown pillar "+p.id);
  const key=p.pillar+":"+p.order;
  fail(Number.isInteger(p.order)&&p.order>=0&&!orders.has(key),"Invalid/duplicate product order "+p.id);orders.add(key);
  fail(typeof p.visible==="boolean"&&validString(p.descriptor),"Invalid visibility/descriptor "+p.id);
  fail(Object.hasOwn(r.statuses,p.status)&&validString(r.statuses[p.status]),"Unknown status "+p.id);
  fail(validUrl(p.productionUrl)&&validUrl(p.previewUrl)&&validUrl(p.evidence),"Invalid URL "+p.id);
  fail(p.status!=="coming-soon"||(!p.productionUrl&&!p.previewUrl),"Coming Soon must not launch "+p.id);
  fail(!["live","existing-capability","existing-service"].includes(p.status)||!!p.productionUrl,"Missing public destination "+p.id);
  fail(!["playable-preview","product-preview"].includes(p.status)||(!p.productionUrl&&!!p.previewUrl),"Preview mislabeled or missing URL "+p.id);
  fail(["heritage","competition","development"].includes(p.theme),"Unknown theme "+p.id);
  fail(typeof p.repository==="string"&&/^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(p.repository),"Invalid repository "+p.id);
  fail(typeof p.sourceCommit==="string"&&/^[a-f0-9]{40}$/.test(p.sourceCommit),"Invalid source commit "+p.id);
 }
 const home=r.products.find(p=>p.id===r.brand?.homeId);
 fail(!!home&&home.pillar===null&&home.type==="website"&&home.visible,"Missing master destination");
 const allowed=r.menuProductIds;
 fail(Array.isArray(allowed)&&allowed.length>0&&new Set(allowed).size===allowed.length,"Invalid menu membership");
 if(Array.isArray(allowed)){const ordered=[...r.pillars].sort((a,b)=>a.order-b.order).flatMap(g=>r.products.filter(p=>p.pillar===g.id&&p.visible&&allowed.includes(p.id)).sort((a,b)=>a.order-b.order).map(p=>p.id));fail(JSON.stringify(ordered)===JSON.stringify(allowed),"Menu membership must contain only visible pillar products in order");}
 return problems;
}

export function destination(product,environment="public"){
 if(!["public","test"].includes(environment))throw new Error("Invalid environment; choose public or test explicitly.");
 if(product.status==="coming-soon"||!product.visible)return null;
 if(environment==="test")return product.previewUrl??product.productionUrl;
 return product.productionUrl??product.previewUrl;
}

export function menuModel(registry,currentId,environment="public"){
 if(!registry.products.some(p=>p.id===currentId))throw new Error("Unknown current product: "+currentId);
 if(!["public","test"].includes(environment))throw new Error("Invalid environment; choose public or test explicitly.");
 const item=p=>({id:p.id,name:p.name,descriptor:p.descriptor,status:registry.statuses[p.status],current:p.id===currentId,href:p.id===currentId?null:destination(p,environment)});
 const ids=new Set(registry.menuProductIds);
 const groups=[...registry.pillars].sort((a,b)=>a.order-b.order).map(p=>({...p,products:registry.products.filter(x=>x.visible&&ids.has(x.id)&&x.pillar===p.id).sort((a,b)=>a.order-b.order).map(item)})).filter(p=>p.products.length);
 return {home:null,groups};
}
