function readWorkspace(){resetWordImport();const id=el('workCourse').value,seq=++workspaceSeq;workspace=null;el('workspaceContent').hidden=true;el('syncClass').hidden=true;el('workspaceStatus').textContent=id?'讀取課程中…':'請選擇課程';if(!id)return;
 google.script.run.withFailureHandler(e=>{if(seq===workspaceSeq){el('workspaceStatus').textContent='課程讀取失敗';fail(e)}}).withSuccessHandler(data=>{if(seq!==workspaceSeq)return;workspace=data;el('workspaceStatus').textContent=data.course.course_name+'｜'+data.roster.length+' 位班級學生';el('workspaceContent').hidden=false;el('syncClass').hidden=data.course.course_type!=='COMMON';renderWorkspace();readGrades();}).listCourseWorkspace(id,token);}
el('loadCourse').onclick=readWorkspace;el('workCourse').onchange=()=>{goalEdit=personalEdit=null;picked.clear();personalPicked.clear();readWorkspace();};
function writeWorkspace(method,p,buttonId,message){const seq=workspaceSeq,b=el(buttonId);b.disabled=true;const run=google.script.run.withFailureHandler(e=>{b.disabled=false;if(seq===workspaceSeq)fail(e)}).withSuccessHandler(()=>{b.disabled=false;if(seq!==workspaceSeq)return;el('notice').textContent=message;readWorkspace()});run[method](p,token);}
el('syncClass').onclick=()=>{if(workspace)writeWorkspace('syncCommonCourse',{course_id:workspace.course.course_id},'syncClass','共用課程修課已建立');};
function updateMembership(r,m){const p={id:m?.student_course_id||'',row_version:m?.row_version??null,course_id:workspace.course.course_id,enrollment_id:r.enrollment_id,enabled:!m||m.status!=='ACTIVE'};
 const seq=workspaceSeq;google.script.run.withFailureHandler(e=>{if(seq===workspaceSeq)fail(e)}).withSuccessHandler(()=>{if(seq===workspaceSeq)readWorkspace()}).saveStudentCourse(p,token);}
function methodsArray(v){try{let x=JSON.parse(v);if(Array.isArray(x))return x.map(String)}catch(e){}return String(v||'').split(',').filter(Boolean);}
function setMethods(id,v){const s=el(id);s.replaceChildren();if(workspace)for(const m of workspace.methods)option(s,m.code,m.code+' '+m.name);if(v)for(const o of s.options)o.selected=methodsArray(v).includes(o.value);}
function getMethods(id){return [...el(id).selectedOptions].map(o=>o.value)}
function resetGoal(){goalEdit=null;el('goalForm').reset();el('goalOrder').value=1;setMethods('goalMethods');picked.clear();renderPicked();el('goalSave').textContent='新增共用目標';}
function resetPersonal(){personalEdit=null;el('personalForm').reset();el('personalOrder').value=1;setMethods('personalMethods');personalPicked.clear();renderPicked();el('personalSave').textContent='新增個別目標';updateOrigin();}
el('goalReset').onclick=resetGoal;el('personalReset').onclick=resetPersonal;
function useOfficial(r,personal,replace=false){
 const field=el(personal?'personalText':'goalText');
 if(field.disabled)return false;
 const old=field.value;
 if(replace&&old&&old!==r.official_text&&!confirm('以官方原文取代目前的目標文字？'))return false;
 const next=replace||!old.trim()?r.official_text:old+'\n'+r.official_text;
 if(next.length>field.maxLength){el('error').textContent='文字超過 3000 字，請先精簡目標。';return false;}
 field.value=next;openPage('courses');field.focus();field.setSelectionRange(next.length,next.length);return true;
}
function selectIndicator(r,copy=false){
 if(!workspace)return;
 const personal=pickTarget==='personal',target=personal?personalPicked:picked;
 if(personal&&el('personalText').disabled){el('error').textContent='請先選擇新增或改寫個別目標。';return;}
 const linked=existingLinks(personal).some(x=>x.indicator_id===r.indicator_id);
 if(!linked&&target.size>=50&&!target.has(r.indicator_id)){el('error').textContent='每個目標最多新增 50 個指標';return;}
 if(copy&&!useOfficial(r,personal))return;
 if(!linked)target.set(r.indicator_id,r);if(typeof goalTools!=='undefined')goalTools.used(r);
 renderPicked();
 el('notice').textContent=r.official_code+' 已連結至'+(personal?'個別':'共用')+'目標，儲存目標後生效。';
}
function existingLinks(personal){
 const id=personal?personalEdit?.student_goal_id:goalEdit?.goal_id;
 return id&&workspace?workspace.indicator_links.filter(r=>r.target_type===(personal?'STUDENT_GOAL':'GOAL')&&r.target_id===id):[];
}
function renderPicked(){
 for(const [id,map,personal] of [['pickedIndicators',picked,false],['personalPicked',personalPicked,true]]){
  const box=el(id);box.replaceChildren();
  if(personal&&el('personalText').disabled)continue;
  for(const r of [...existingLinks(personal),...map.values()]){
   const card=document.createElement('blockquote'),body=document.createElement('p');
   body.textContent=r.official_code+' ｜ '+r.official_text;
   card.append(body,createButton('使用原文',()=>useOfficial(r,personal,true)));
   if(map.has(r.indicator_id))card.append(createButton('移除連結',()=>{map.delete(r.indicator_id);renderPicked()}));
   box.append(card);
  }
 }
}
el('jumpSearch').onclick=()=>{pickTarget='common';openPage('curriculum');};
el('jumpPersonalSearch').onclick=()=>{pickTarget='personal';openPage('curriculum');};
function indicatorCodes(type,id){
 return [...new Set(workspace.indicator_links.filter(r=>r.target_type===type&&r.target_id===id).map(r=>r.official_code))].join('、')||'未連結';
}
function personalCodes(g){return ['INHERITED','EXCLUDED'].includes(g.origin_type)?indicatorCodes('GOAL',g.source_goal_id):indicatorCodes('STUDENT_GOAL',g.student_goal_id);}
function renderWorkspace(){
 const w=workspace;if(!w)return;el('membershipRows').replaceChildren();el('goalRows').replaceChildren();
 const memByEnrollment=new Map(w.memberships.map(m=>[m.enrollment_id,m]));
 for(const r of w.roster){const m=memByEnrollment.get(r.enrollment_id);const buttons=[];if(w.course.course_type==='ELECTIVE'||!m||m.status!=='ACTIVE')buttons.push(createButton(m?.status==='ACTIVE'?'取消選修':'加入修課',()=>updateMembership(r,m)));tableRow('membershipRows',[r.seat_no,r.name,m?.status==='ACTIVE'?'修課中':'未加入'],buttons);}
 const personalSelect=w.memberships.filter(m=>m.status==='ACTIVE').map(m=>{const r=w.roster.find(r=>r.enrollment_id===m.enrollment_id);return [m.student_course_id,r.seat_no+' '+r.name]});
 activeSelect('personalStudent',personalSelect,el('personalStudent').value);
 activeSelect('commentStudent',w.roster.filter(r=>memByEnrollment.get(r.enrollment_id)?.status==='ACTIVE').map(r=>[r.enrollment_id,r.seat_no+' '+r.name]),el('commentStudent').value);
 activeSelect('sourceGoal',w.goals.map(g=>[g.goal_id,g.goal_text]),el('sourceGoal').value);
 resetGoal();resetPersonal();el('commentForm').hidden=true;commentSeq++;commentEdit=null;
 for(const g of [...w.goals].sort((a,b)=>a.display_order-b.display_order)){
  const n=indicatorCodes('GOAL',g.goal_id);
  tableRow('goalRows',[g.display_order,g.goal_text,methodsArray(g.method_codes).join('、'),n],[createButton('編輯',()=>{resetGoal();goalEdit=g;renderPicked();el('goalText').value=g.goal_text;setMethods('goalMethods',g.method_codes);el('goalOrder').value=g.display_order;el('goalSave').textContent='儲存共用目標';})]);
 }
 if(typeof goalTools!=='undefined')goalTools.render(w,personalSelect);
 renderPersonal();
}
function updateOrigin(){const type=el('originType').value,own=type==='ADDED'||type==='OVERRIDE';el('sourceGoal').disabled=type==='ADDED'||!!personalEdit;el('sourceGoal').required=type!=='ADDED';el('personalText').disabled=!own;el('personalText').required=own;el('personalMethods').disabled=!own;el('personalMethods').required=own;el('personalOrder').disabled=!own;el('personalOrder').required=own;el('jumpPersonalSearch').disabled=!own;if(!own){personalPicked.clear();renderPicked();}}
el('originType').onchange=()=>{updateOrigin();renderPicked()};el('personalStudent').onchange=()=>{resetPersonal();renderPersonal();};
function renderPersonal(){el('personalRows').replaceChildren();const id=el('personalStudent').value;if(!workspace||!id)return;for(const g of workspace.personal_goals.filter(g=>g.student_course_id===id).sort((a,b)=>a.display_order-b.display_order))tableRow('personalRows',[g.origin_type,g.goal_text,personalCodes(g),methodsArray(g.method_codes).join('、')],[createButton('編輯',()=>{resetPersonal();personalEdit=g;el('originType').value=g.origin_type;el('sourceGoal').value=g.source_goal_id;el('personalText').value=g.goal_text;setMethods('personalMethods',g.method_codes);el('personalOrder').value=g.display_order;el('personalSave').textContent='儲存個別目標';updateOrigin();renderPicked();})]);}
el('goalForm').onsubmit=e=>{e.preventDefault();if(!workspace)return;writeWorkspace('saveCommonGoal',{id:goalEdit?.goal_id||'',row_version:goalEdit?.row_version??null,course_id:workspace.course.course_id,goal_text:el('goalText').value,method_codes:getMethods('goalMethods'),display_order:el('goalOrder').valueAsNumber,indicator_ids:[...picked.keys()]},'goalSave','共用目標已儲存');};
el('inheritGoals').onclick=()=>{if(workspace&&el('personalStudent').value)writeWorkspace('syncInheritedGoals',{student_course_id:el('personalStudent').value},'inheritGoals','繼承目標已建立');};
el('personalForm').onsubmit=e=>{e.preventDefault();if(!workspace||!el('personalStudent').value){el('error').textContent='請先選取修課學生';return;}const type=el('originType').value,own=type==='ADDED'||type==='OVERRIDE';writeWorkspace('savePersonalGoal',{id:personalEdit?.student_goal_id||'',row_version:personalEdit?.row_version??null,student_course_id:el('personalStudent').value,source_goal_id:type==='ADDED'?'':el('sourceGoal').value,origin_type:type,goal_text:own?el('personalText').value:'',method_codes:own?getMethods('personalMethods'):[],display_order:own?el('personalOrder').valueAsNumber:1,indicator_ids:[...personalPicked.keys()]},'personalSave','個別目標已儲存');};
