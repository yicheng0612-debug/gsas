let wordPreviewState=null,wordRequest=0;
function resetWordImport(){
 wordRequest++;wordPreviewState=null;el('wordFile').value='';el('wordRows').replaceChildren();
 el('wordResult').hidden=true;el('wordStatus').textContent='';el('wordPreview').disabled=false;el('wordApply').disabled=false;
 el('wordGrades').checked=true;el('wordComments').checked=el('wordOverwriteGrades').checked=el('wordOverwriteComments').checked=false;
}
function wordInvalidate(){wordRequest++;wordPreviewState=null;el('wordResult').hidden=true;el('wordRows').replaceChildren();el('wordPreview').disabled=false;el('wordApply').disabled=false;el('wordStatus').textContent='';}
el('wordFile').onchange=wordInvalidate;el('wordCancel').onclick=wordInvalidate;
el('wordPreview').onclick=async()=>{
 const file=el('wordFile').files[0];if(!workspace||!file||!file.name.toLowerCase().endsWith('.docx')||file.size>2000000){el('wordStatus').textContent='請選擇 2MB 以內的 DOCX';return;}
 wordInvalidate();const req=wordRequest,seq=workspaceSeq,course=workspace.course.course_id;
 el('wordPreview').disabled=true;el('wordStatus').textContent='解析與比對中…';
 let base64;try{base64=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result).split(',')[1]);reader.onerror=reject;reader.readAsDataURL(file);});}catch(e){if(req===wordRequest){el('wordPreview').disabled=false;el('wordStatus').textContent='無法讀取檔案';}return;}
 if(req!==wordRequest||seq!==workspaceSeq)return;
 google.script.run.withFailureHandler(e=>{if(req!==wordRequest||seq!==workspaceSeq)return;el('wordPreview').disabled=false;el('wordStatus').textContent='解析失敗';fail(e)})
 .withSuccessHandler(r=>{
  if(req!==wordRequest||seq!==workspaceSeq)return;
  wordPreviewState={base64,digest:r.digest,plan:r.plan,course,seq};el('wordPreview').disabled=false;el('wordStatus').textContent='預覽完成，尚未寫入';
  const s=r.plan.summary;el('wordSummary').textContent=r.plan.term+'｜'+r.plan.course_name+'｜'+s.students+' 位學生區塊、'+s.grades+' 筆等第、'+s.comments+' 份評語；可匯入 '+s.READY+'、衝突 '+s.CONFLICT+'、略過 '+s.BLOCKED+'、相同 '+s.SAME;
  el('wordWarnings').textContent=r.plan.students.flatMap(x=>[...(x.subject?[]:[x.name+'：表格沒有科目欄，請確認所選課程']),...x.warnings.map(t=>x.name+'：'+t)]).join('\n');
  const labels={READY:'可匯入',CONFLICT:'需確認覆寫',BLOCKED:'不可匯入',SAME:'相同，略過'};
  for(const v of r.plan.entries){const tr=document.createElement('tr');for(const t of [v.student||'未辨識',v.kind==='GRADE'?'等第':'評語',v.kind==='GRADE'?v.goal:v.source,v.kind==='GRADE'?v.source:'—',v.existing||'—',labels[v.state]+(v.reason?'：'+v.reason:'')]){
   const td=document.createElement('td');td.textContent=t;td.style.whiteSpace='normal';td.style.minWidth='8rem';tr.append(td);
  }el('wordRows').append(tr);}
  el('wordResult').hidden=false;
 }).previewWordImport(course,base64,token);
};
el('wordApply').onclick=()=>{
 const p=wordPreviewState;if(!p||p.seq!==workspaceSeq||workspace?.course.course_id!==p.course)return;
 const options={confirmed:true,grades:el('wordGrades').checked,comments:el('wordComments').checked,overwriteGrades:el('wordOverwriteGrades').checked,overwriteComments:el('wordOverwriteComments').checked};
 if(!options.grades&&!options.comments){el('wordStatus').textContent='請勾選匯入項目';return;}
 const eligible=p.plan.entries.filter(e=>e.kind==='GRADE'?options.grades:options.comments).filter(e=>e.state==='READY'||e.state==='CONFLICT'&&(e.kind==='GRADE'?options.overwriteGrades:options.overwriteComments));
 if(!eligible.length){el('wordStatus').textContent='沒有符合選項的可匯入資料';return;}
 if(!confirm('已核對學期、科目、學生姓名與表格歸屬，確認寫入 '+eligible.length+' 筆資料？未配對或未勾選紀錄不會寫入。'))return;
 const req=wordRequest;el('wordApply').disabled=el('wordPreview').disabled=true;el('wordStatus').textContent='正在寫入並讀回驗證…';
 google.script.run.withFailureHandler(e=>{if(req!==wordRequest||p.seq!==workspaceSeq)return;wordInvalidate();fail(e);el('wordStatus').textContent='寫入未確認，請重新預覽並檢查資料';})
 .withSuccessHandler(r=>{if(req!==wordRequest||p.seq!==workspaceSeq)return;el('notice').textContent=r.status==='OK'?'已匯入並讀回 '+r.saved+' 筆；略過 '+r.skipped+' 筆。識別碼 '+(r.import_id||'—'):r.message;readWorkspace();})
 .applyWordImport(p.course,p.base64,p.digest,options,token);
};
