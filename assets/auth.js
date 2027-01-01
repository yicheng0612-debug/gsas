/* Proof-of-possession login: optional tab-only resume, never put credentials in URLs. */
(()=>{
  'use strict';
  const base64url=bytes=>btoa(String.fromCharCode(...bytes)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
  const tokenShape=x=>typeof x==='string'&&/^[A-Za-z0-9_-]{43}$/.test(x);
  const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
  let current=null,epoch=0,expiryTimer;
  const key='gsas.oidc-test.session.v1';
  function forget(){try{sessionStorage.removeItem(key);}catch{}}
  function clear(){
    forget();
    epoch++;current=null;clearTimeout(expiryTimer);
  }
  async function activate(r,attempt,remember){
    const user=await GSAS_RPC.call('getSession',r.token);
    if(attempt!==epoch||r.expires<=Date.now()||user?.mode!=='OIDC_TEST'||
       !['ADMIN','TEACHER'].includes(user.role)||typeof user.email!=='string')
      throw Error('登入已失效，請重新登入。');
    current=r.token;
    if(remember){
      try{sessionStorage.setItem(key,JSON.stringify({token:current,expires:r.expires}));}catch{}
    }
    expiryTimer=setTimeout(()=>window.dispatchEvent(new Event('gsas-session-expired')),r.expires-Date.now());
    return {user,token:current,expires:r.expires};
  }
  async function resume(){
    if(!GSAS_RPC.enabled()||current)return null;
    let r;
    try{r=JSON.parse(sessionStorage.getItem(key));}catch{forget();return null;}
    if(!r)return null;
    if(!tokenShape(r.token)||!Number.isSafeInteger(r.expires)||r.expires<=Date.now()||r.expires>Date.now()+1800000){
      forget();return null;
    }
    try{return await activate(r,epoch,false);}
    catch(e){if(e.code==='NETWORK')throw e;forget();return null;}
  }
  async function login(remember=false){
    if(!GSAS_RPC.enabled())throw Error('教師登入尚未開放。');
    clear();
    const attempt=epoch, popup=window.open('about:blank','_blank','popup,width=520,height=720');
    if(!popup)throw Error('請允許開啟 Google 登入視窗。');
    popup.opener=null;
    try{
      const verifier=base64url(crypto.getRandomValues(new Uint8Array(32)));
      const challenge=base64url(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
      const flow=await GSAS_RPC.call('beginGoogleLogin',challenge),url=new URL(flow.authorizationUrl);
      if(attempt!==epoch||!tokenShape(flow.state)||url.origin!=='https://accounts.google.com'||url.pathname!=='/o/oauth2/v2/auth'||
        url.searchParams.get('state')!==flow.state||url.searchParams.get('code_challenge')!==challenge||
        url.searchParams.get('code_challenge_method')!=='S256'||url.searchParams.get('response_type')!=='code'||
        !/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url.searchParams.get('redirect_uri')||''))throw Error('登入流程無法驗證。');
      popup.location.replace(url.href);
      const end=Date.now()+300000;
      while(attempt===epoch&&Date.now()<end){
        await delay(1600);
        const r=await GSAS_RPC.call('pollGoogleLogin',flow.state,verifier);
        if(attempt!==epoch)throw Error('登入已取消。');
        if(r.status==='WAIT')continue;
        if(r.status!=='OK'||!tokenShape(r.token)||!Number.isSafeInteger(r.expires)||r.expires<=Date.now()||r.expires>Date.now()+1800000)throw Error('登入憑證無法驗證。');
        return await activate(r,attempt,remember);
      }
      throw Error('登入已逾期或取消，請重新開始。');
    }finally{try{popup.close();}catch(_){}}
  }
  async function logout(){
    const t=current;clear();
    if(t){try{await GSAS_RPC.call('logoutGoogle',t);}catch(_){}}
  }
  function extend(expires){
    if(!current||!Number.isSafeInteger(expires)||expires<=Date.now()||expires>Date.now()+1800000)return false;
    try{
      const saved=JSON.parse(sessionStorage.getItem(key));
      if(saved?.token===current)sessionStorage.setItem(key,JSON.stringify({token:current,expires}));
    }catch{}
    clearTimeout(expiryTimer);
    expiryTimer=setTimeout(()=>window.dispatchEvent(new Event('gsas-session-expired')),expires-Date.now());
    return true;
  }
  window.GSAS_AUTH=Object.freeze({login,resume,logout,clear,extend});
})();


