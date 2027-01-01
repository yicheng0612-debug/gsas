// Only public curriculum responses, never search strings or student records.
const catalogCache=(()=>{
 let db;
 function open(){
   return db||(db=new Promise((resolve,reject)=>{
     const r=indexedDB.open('gsas-curriculum',1);
     r.onupgradeneeded=()=>r.result.createObjectStore('pages');
     r.onsuccess=()=>resolve(r.result);r.onerror=r.onblocked=()=>reject(Error());
   }));
 }
 async function search(query,token){
   let key;
   try{
     const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(query)));
     key=GSAS_CONFIG.release+':'+Array.from(new Uint8Array(bytes)).join('.');
     const d=await open();
     const hit=await new Promise((resolve,reject)=>{
       const request=d.transaction('pages').objectStore('pages').get(key);
       request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(Error());
     });
     if(hit&&hit.until>Date.now())return hit.data;
   }catch{}
   const data=await GSAS_RPC.call('searchCurriculum',query,token);
   if(key)try{
     const d=await open(),store=d.transaction('pages','readwrite').objectStore('pages');
     const count=store.count();count.onsuccess=()=>{
       if(count.result>=100)store.clear();
       store.put({until:Date.now()+86400000,data},key);
     };
   }catch{}
   return data;
 }
 return {search};
})();
