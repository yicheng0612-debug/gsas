/* Simple HTTPS request, no cookie, JSONP, query token, or automatic retry. */
(()=>{
  'use strict';
  const codes={DISABLED:'教師登入尚未開放。',BAD_REQUEST:'請求格式不合法。',AUTH_REQUIRED:'登入已失效，請重新登入。',FORBIDDEN:'帳號沒有此項操作權限。',LOGIN_FAILED:'Google 登入失敗、帳號未授權或已過期。',REQUEST_REJECTED:'操作未確認；請重新讀取資料或檢查輸入內容，勿直接重送。'};
  const methods=new Set('readGoalLibrary storeGoalLibrary schoolDetails studentHistory reorderGoals renewSession recentActions batchSchool applyGoals checkConnection beginGoogleLogin pollGoogleLogin getSession getHealth listWhitelist saveWhitelist listTeachingSetup saveAcademicConfig saveTeachingAssignment listStudentRegistry saveStudent listClassRoster saveEnrollment listCourseWorkspace saveStudentCourse syncCommonCourse saveCommonGoal syncInheritedGoals savePersonalGoal listCourseAssessments saveAssessmentBatch getMyComment composeSmartComment saveTeacherComment getCommentPreferences saveCommentPreferences listCurriculumDomains searchCurriculum previewWordImport applyWordImport reviewSemester logoutGoogle'.split(' '));
  const error=(code,message)=>Object.assign(new Error(message||codes[code]||'連線未確認。'),{code});
  const enabled=()=>window.GSAS_CONFIG?.rpcEnabled===true&&window.GSAS_CONFIG.rpcUrl!==window.GSAS_CONFIG.adminUrl&&typeof window.GSAS_CONFIG.rpcUrl==='string'&&/^https:\/\/script\.google\.com\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(window.GSAS_CONFIG.rpcUrl);
  const pending=new Map();
  function call(method,...args){
    if(!/^(list|search|get)/.test(method))return send(method,...args);
    const key=JSON.stringify([method,args]);
    if(!pending.has(key))pending.set(key,send(method,...args).finally(()=>pending.delete(key)));
    return pending.get(key);
  }
  async function send(method,...args){
    if(!enabled())throw error('DISABLED');
    if(!methods.has(method))throw error('BAD_REQUEST');
    const body=JSON.stringify({v:1,method,args});
    if(new TextEncoder().encode(body).length>2800000)throw error('BAD_REQUEST','資料太大，請縮小檔案。');
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),method==='applyWordImport'?180000:90000);
    let result;
    try{
      const response=await fetch(window.GSAS_CONFIG.rpcUrl,{method:'POST',mode:'cors',credentials:'omit',redirect:'follow',cache:'no-store',referrerPolicy:'no-referrer',headers:{'Content-Type':'text/plain;charset=UTF-8'},body,signal:controller.signal});
      const endpoint=new URL(response.url);
      if(!response.ok||endpoint.protocol!=='https:'||!['script.google.com','script.googleusercontent.com'].includes(endpoint.hostname)||
        !(response.headers.get('content-type')||'').includes('application/json'))throw Error('unexpected response');
      result=await response.json();
    }catch(_){throw error('NETWORK','連線或跨站回應未確認；請重新讀取確認狀態，不可直接重送寫入。');}
    finally{clearTimeout(timer);}
    if(result?.v!==1||typeof result.ok!=='boolean')throw error('NETWORK');
    if(!result.ok){
      const err=error(result.error);
      if(err.code==='AUTH_REQUIRED')window.dispatchEvent(new Event('gsas-session-expired'));
      throw err;
    }
    return result.data;
  }
  // Preserve the existing UI's callback interface, using explicit allowed RPCs.
  function chain(success=()=>{},failure=()=>{}){
    return new Proxy(Object.create(null),{get(_,name){
      if(name==='withSuccessHandler')return fn=>chain(fn,failure);
      if(name==='withFailureHandler')return fn=>chain(success,fn);
      if(!methods.has(name))return undefined;
      return (...args)=>{call(name,...args).then(success,failure);};
    }});
  }
  async function connect(){
    const info=await call('checkConnection');
    if(info?.service!=='GSAS'||info.mode!=='OIDC_TEST'||info.protocol!==1)
      throw error('INCOMPATIBLE','後端版本或環境不符，請聯絡管理者。');
  }
  window.GSAS_RPC=Object.freeze({enabled,call,connect});
  window.google=Object.freeze({script:Object.freeze({get run(){return chain();}})});
})();
