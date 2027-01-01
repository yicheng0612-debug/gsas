const pages=[...document.querySelectorAll('nav [data-page]')];
function openPage(name){
 if(!sessionRole||!pages.some(b=>b.dataset.page===name&&!b.hidden))return;
 for(const b of pages){
  const current=b.dataset.page===name;
  el('page-'+b.dataset.page).hidden=!current;
  if(current)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 }
 if(name==='accounts'&&!el('rows').children.length)load();
 if(name==='curriculum'&&el('curriculum').hidden)loadDomains();
 if(name==='closing'&&setup)renderReviewTerms();
 if(['academic','students','courses','closing'].includes(name)&&!setup&&!el('loadSetup').disabled)loadSetup();
 try{sessionStorage.setItem('gsas.page',name);}catch{}
 window.scrollTo(0,0);
}
for(const b of pages)b.onclick=()=>openPage(b.dataset.page);
const config=window.GSAS_CONFIG,loginButton=el('googleLogin'),logoutButton=el('logoutButton');
const formalLink=el('adminLink');
if(/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(config.adminUrl||'')){
 formalLink.href=config.adminUrl;formalLink.hidden=false;
}
el('release').textContent=config.release;
const loginStatus=t=>{el('loginStatus').textContent=t;};
loginButton.disabled=true;
let connected=false;
const remember=document.createElement('input');
remember.type='checkbox';
if(GSAS_RPC.enabled()){
 const label=document.createElement('label');
 label.append(remember,' 在此分頁保持登入（閒置約 30 分鐘登出，最長 8 小時，公用電腦請勿勾選）');
 loginButton.before(label);
}
async function connectBackend(){
 if(!GSAS_RPC.enabled())return;
 loginStatus('正在確認測試服務連線…');
 try{
  await GSAS_RPC.connect();
  const restored=await GSAS_AUTH.resume();
  if(restored){showWorkspace(restored);return;}
 }
 catch(e){
  loginStatus(e.message);
  const retry=document.createElement('button');
  retry.type='button';retry.textContent='重新檢查連線';
  retry.onclick=()=>{retry.remove();connectBackend();};
  el('loginStatus').after(retry);
  return;
 }
 connected=true;
 loginStatus('');
 loginButton.disabled=false;
 el('gatewayStatus').textContent='Google 登入後，由後端驗證帳號及授課權限。';
 el('gatewayNotice').textContent='目前僅許可隔離驗證環境；正式資料不開放跨帳號存取。';
}
function showWorkspace(r){
  const u=r.user;token=r.token;mode=u.mode;sessionRole=u.role;
  el('session').textContent=u.email+' ｜ '+(u.role==='ADMIN'?'管理者':'教師')+' ｜ '+u.version+'（隔離驗證）';
  for(const b of pages)b.hidden=u.role!=='ADMIN'&&['students','closing','accounts'].includes(b.dataset.page);
  el('gateway').hidden=true;el('layout').hidden=false;el('identity').hidden=false;
  el('admin').hidden=el('health').hidden=u.role!=='ADMIN';
  sessionClock.start(r);
  let page='academic';
  try{page=sessionStorage.getItem('gsas.page')||page;}catch{}
  openPage(pages.some(b=>!b.hidden&&b.dataset.page===page)?page:'academic');loginStatus('');
}
connectBackend();
loginButton.onclick=async()=>{
 if(!connected||loginButton.disabled)return;
 loginButton.disabled=true;loginStatus('正在進行 Google 帳號驗證…');
 try{
  showWorkspace(await GSAS_AUTH.login(remember.checked));
 }catch(e){GSAS_AUTH.clear();token=null;sessionRole=null;loginStatus(e.message||'登入失敗。');loginButton.disabled=!GSAS_RPC.enabled();}
};
function endSession(){
 // Reload clears DOM and pending in-memory student data. Never persist private
 // response bodies or grading drafts in local/session storage or cache.
 try{sessionStorage.removeItem('gsas.page');}catch{}
 token=null;sessionRole=null;GSAS_AUTH.clear();el('layout').hidden=true;
 window.location.reload();
}
logoutButton.onclick=()=>{logoutButton.disabled=true;GSAS_AUTH.logout().finally(endSession);};
window.addEventListener('gsas-session-expired',endSession);

