// No polling while idle. Only trusted activity can extend an existing session.
const sessionClock=(()=>{
 const status=document.createElement('span'),extend=createButton('延長登入',()=>renew(true));
 status.style.margin='0 12px';el('logoutButton').before(status,extend);
 let expires=0,absolute=Infinity,last=0,next=0,inFlight=false,interval;
 function draw(){
   const ms=expires-Date.now();
   if(ms<=0){clearInterval(interval);endSession();return;}
   const n=Math.ceil(ms/1000);
   status.textContent=(ms<=300000?'即將登出 · ':'剩餘 ')+Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
   status.style.color=ms<=300000?'#b34225':'inherit';
   extend.disabled=inFlight||expires>=absolute;
 }
 async function renew(manual){
   if(inFlight||!token||Date.now()>=expires||expires>=absolute)return;
   inFlight=true;draw();
   const t=token;
   try{
     const reply=await GSAS_RPC.call('renewSession',t);
     if(t!==token||Date.now()>=expires)return;
     if(!Number.isSafeInteger(reply.absolute)||reply.expires>reply.absolute||!GSAS_AUTH.extend(reply.expires))throw Error();
     expires=reply.expires;absolute=reply.absolute;
     if(manual)el('notice').textContent='登入已延長，最長連續使用 8 小時。';
   }catch{el('error').textContent='登入未能延長，請在倒數結束前儲存。';}
   finally{inFlight=false;next=Date.now()+60000;if(token)draw();}
 }
 function active(e){
   if(!e.isTrusted||!token)return;
   const now=Date.now();
   if(now>=expires){endSession();return;}
   last=now;
 }
 for(const e of ['pointerdown','keydown','input','wheel'])document.addEventListener(e,active,{passive:true});
 document.addEventListener('visibilitychange',()=>{if(token&&!document.hidden)draw()});
 return {start(r){
   expires=r.expires;next=Date.now()+60000;last=0;draw();
   interval=setInterval(()=>{
     draw();
     if(last&&Date.now()>=next&&!document.hidden){last=0;renew(false);}
   },1000);
 }};
})();
