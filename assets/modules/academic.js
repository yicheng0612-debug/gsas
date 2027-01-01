let setup=null,editing=null,setupEpoch=0,searchSeq=0,searchQuery=null,searchOffset=0;
const setups={
 YEAR:{label:'學年度',table:'AcademicYears',key:'year_id',fields:[['roc_year','民國學年度','number',100,200]]},
 SEMESTER:{label:'學期',table:'Semesters',key:'semester_id',fields:[['year_id','學年度','AcademicYears'],['term','學期','number',1,2],['scheme_id','評量制度','AssessmentSchemes'],['template_id','成績單母版','Templates',true]]},
 CLASS:{label:'班級',table:'Classes',key:'class_id',fields:[['semester_id','學期','Semesters'],['grade','年級','number',3,6],['class_name','班級名稱','text']]},
 HOMEROOM:{label:'年度導師',table:'HomeroomAssignments',key:'homeroom_id',fields:[['year_id','學年度','AcademicYears'],['grade','年級','number',3,6],['teacher_id','導師','Teachers']]},
 COURSE:{label:'課程',table:'Courses',key:'course_id',fields:[['class_id','班級','Classes'],['subject_id','科目','Subjects'],['course_name','課程名稱','text'],['course_type','課程類型',[['COMMON','共用課程'],['ELECTIVE','個別選修']]],['display_order','排序','number',1,999]]},
 ASSIGNMENT:{label:'授課配置',table:'TeachingAssignments',key:'assignment_id',fields:[['course_id','課程','Courses'],['teacher_id','教師','Teachers'],['assignment_type','授課狀態',[['PENDING_REQUEST','待核准'],['TEACHING','已核准'],['REVOKED','撤銷']]],['comment_required','須期末評語','checkbox'],['comment_order','評語順序','number',1,999]]}
};
const rowLabel=(table,r)=>{
 if(table==='AcademicYears')return r.roc_year+' 學年度';
 if(table==='Semesters'){const y=setup.AcademicYears.find(y=>y.year_id===r.year_id);return (y?y.roc_year:'')+'學年度 第'+r.term+'學期';}
 if(table==='Classes'){const sem=setup.Semesters.find(s=>s.semester_id===r.semester_id);return (sem?rowLabel('Semesters',sem)+'｜':'')+r.grade+'年級 '+r.class_name;}
 if(table==='Courses'){const cls=setup.Classes.find(c=>c.class_id===r.class_id);return (cls?rowLabel('Classes',cls)+'｜':'')+r.course_name;}
 return r.name||r.subject_name||r.scheme_name||r.template_name||r[Object.keys(r)[0]];
};
const keyOf={AcademicYears:'year_id',Semesters:'semester_id',Classes:'class_id',Subjects:'subject_id',Courses:'course_id',Teachers:'teacher_id',AssessmentSchemes:'scheme_id',Templates:'template_id'};
function option(select,value,label){const o=document.createElement('option');o.value=value;o.textContent=label;select.append(o);}
function formFields(){const kind=el('setupKind').value,def=setups[kind];return def?def.fields.filter(f=>!(kind==='ASSIGNMENT'&&setup.role!=='ADMIN'&&f[0]==='teacher_id')):[];}
function displayField(field,val){const type=field[2];if(Array.isArray(type))return (type.find(x=>x[0]===val)||[])[1]||val;if(keyOf[type]){const row=setup[type].find(r=>r[keyOf[type]]===val);return row?rowLabel(type,row):val||'—';}return type==='checkbox'?(val===true||String(val).toUpperCase()==='TRUE'?'是':'否'):val;}
function renderSetupForm(){
 if(!setup)return;const kind=el('setupKind').value,def=setups[kind];if(!def)return;
 el('setupFields').replaceChildren();el('setupHead').replaceChildren();el('setupRows').replaceChildren();
 const fields=formFields(),h=document.createElement('tr');
 for(const [key,label,type,min,max] of fields){
  const l=document.createElement('label');l.textContent=label;let inp;
  if(Array.isArray(type)||keyOf[type]){
   inp=document.createElement('select');if(min===true)option(inp,'','暫不指定');else option(inp,'','請選擇');
   if(Array.isArray(type)){for(const [v,txt] of type){if(setup.role!=='ADMIN'&&kind==='ASSIGNMENT'&&v==='TEACHING')continue;option(inp,v,txt)}}
   else for(const r of setup[type]){if(r.status&&r.status!=='ACTIVE'&&type!=='Templates')continue;if(kind==='ASSIGNMENT'&&type==='Courses'&&['RES','AFF'].includes(r.subject_id))continue;option(inp,r[keyOf[type]],rowLabel(type,r))}
   inp.required=min!==true;
  }else{
   inp=document.createElement('input');inp.type=type;if(type==='number'){inp.min=min;inp.max=max;inp.step=1;inp.value=key.includes('order')?1:'';}else if(type==='text')inp.maxLength=100;
   inp.required=type!=='checkbox';
  }
  inp.id='config_'+key;
  if(editing){if(type==='checkbox')inp.checked=editing[key]===true||String(editing[key]).toUpperCase()==='TRUE';else inp.value=editing[key]??'';}
  else if(type==='checkbox')inp.checked=true;
  if(key==='assignment_type'&&setup.role!=='ADMIN'&&!editing)inp.value='PENDING_REQUEST';
  l.append(inp);el('setupFields').append(l);
  const th=document.createElement('th');th.textContent=label;h.append(th);
 }
 const th=document.createElement('th');th.textContent='操作';h.append(th);el('setupHead').append(h);
 for(const r of setup[def.table]){
  const tr=document.createElement('tr');for(const f of fields){const td=document.createElement('td');td.textContent=displayField(f,r[f[0]]);tr.append(td);}
  const td=document.createElement('td');
  if(setup.role==='ADMIN'||r.assignment_type!=='TEACHING'){
   const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent='編輯';b.onclick=()=>{editing=r;renderSetupForm()};td.append(b);
  }else td.textContent='已核准';tr.append(td);el('setupRows').append(tr);
 }
 el('setupSave').textContent=editing?'更新設定':kind==='ASSIGNMENT'&&setup.role!=='ADMIN'?'提交授課申請':'新增設定';
}
function clearAcademic(){setup=null;editing=null;setupEpoch++;searchSeq++;el('academic').hidden=true;el('curriculum').hidden=true;el('setupRows').replaceChildren();el('setupFields').replaceChildren();el('indicatorResults').replaceChildren();clearLearning();}
function loadSetup(){ el('academic').hidden=false;
 const epoch=++setupEpoch;el('loadSetup').disabled=true;
 google.script.run.withFailureHandler(e=>{el('loadSetup').disabled=false;if(epoch===setupEpoch)fail(e)}).withSuccessHandler(r=>{
  if(epoch!==setupEpoch)return;el('loadSetup').disabled=false;setup=r;editing=null;const sel=el('setupKind'),prior=sel.value;sel.replaceChildren();
  for(const [k,v] of Object.entries(setups))if(r.role==='ADMIN'||k==='ASSIGNMENT')option(sel,k,v.label);
  if([...sel.options].some(o=>o.value===prior))sel.value=prior;
  el('setupRole').textContent=r.role==='ADMIN'?'管理者可配置學年度、導師與授課。':'教師可提出授課安排，管理者核准後才能讀寫該課程的評量。';
  el('academic').hidden=false;renderSetupForm();renderLearningNav();renderReviewTerms();if(typeof schoolTools!=="undefined")schoolTools.refresh();if(typeof recordTools!=="undefined")recordTools.refresh();
 }).listTeachingSetup(token);
}
el('loadSetup').onclick=loadSetup;el('setupKind').onchange=()=>{editing=null;renderSetupForm();};el('setupReset').onclick=()=>{editing=null;renderSetupForm();};
el('setupForm').onsubmit=e=>{
 e.preventDefault();if(!setup)return;const k=el('setupKind').value,def=setups[k],epoch=setupEpoch,p={id:editing?editing[def.key]:'',row_version:editing?editing.row_version:null};
 for(const [key,,type] of formFields()){const field=el('config_'+key);p[key]=type==='checkbox'?field.checked:type==='number'?field.valueAsNumber:field.value;}
 el('setupSave').disabled=true;
 const run=google.script.run.withFailureHandler(e=>{el('setupSave').disabled=false;if(epoch===setupEpoch)fail(e)}).withSuccessHandler(()=>{el('setupSave').disabled=false;if(epoch!==setupEpoch)return;el('setupStatus').textContent='設定已儲存';loadSetup()});
 if(k==='ASSIGNMENT')run.saveTeachingAssignment(p,token);else run.saveAcademicConfig(k,p,token);
};
