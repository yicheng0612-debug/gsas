let learnSerial=0,registry=[],studentEdit=null,enrollEdit=null,workspace=null,workspaceSeq=0,goalEdit=null,personalEdit=null,gradeRows=[],commentEdit=null,commentSeq=0,picked=new Map(),personalPicked=new Map(),pickTarget='common';
function createButton(label,action){const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent=label;b.onclick=action;return b;}
function tableRow(target,values,actions=[]){const tr=document.createElement('tr');for(const v of values){const td=document.createElement('td');td.textContent=v??'';tr.append(td);}const td=document.createElement('td');for(const b of actions)td.append(b);tr.append(td);el(target).append(tr);}
function activeSelect(id,items,selected='',placeholder='請選擇'){const s=el(id);s.replaceChildren();option(s,'',placeholder);for(const [v,l] of items)option(s,v,l);if([...s.options].some(o=>o.value===selected))s.value=selected;}
function clearLearning(){learnSerial++;workspaceSeq++;commentSeq++;registry=[];workspace=null;studentEdit=enrollEdit=goalEdit=personalEdit=commentEdit=null;gradeRows=[];picked.clear();personalPicked.clear();
 for(const id of ['studentAdmin','courseWorkspace','workspaceContent','commentForm'])el(id).hidden=true;
 for(const id of ['studentRows','rosterRows','membershipRows','goalRows','personalRows','assessmentRows','pickedIndicators','personalPicked'])el(id).replaceChildren();
 ['studentName','studentNo','enrollSeat','goalText','personalText','teacherInput','finalComment'].forEach(id=>el(id).value='');
 ['enrollStudent','enrollClass','workCourse','personalStudent','commentStudent','sourceGoal','goalMethods','personalMethods'].forEach(id=>el(id).replaceChildren());
}
function renderLearningNav(){
 if(!setup)return;const serial=++learnSerial;el('studentAdmin').hidden=setup.role!=='ADMIN';
 if(setup.role==='ADMIN'){
  activeSelect('enrollClass',setup.Classes.filter(r=>r.status==='ACTIVE').map(r=>[r.class_id,rowLabel('Classes',r)]),el('enrollClass').value);
  loadRegistry(serial);loadRoster();
 }
 const old=el('workCourse').value;
 activeSelect('workCourse',setup.Courses.filter(r=>setup.my_course_ids.includes(r.course_id)).map(r=>[r.course_id,rowLabel('Courses',r)]),old,'請選擇課程');
 el('courseWorkspace').hidden=false;if(!setup.my_course_ids.length)el('workspaceStatus').textContent='尚無具授課權限的課程。';
 if(old&&el('workCourse').value===old)readWorkspace();else{workspace=null;workspaceSeq++;el('workspaceContent').hidden=true;}
}
function loadRegistry(serial=learnSerial){google.script.run.withFailureHandler(e=>{if(serial===learnSerial)fail(e)}).withSuccessHandler(list=>{
 if(serial!==learnSerial)return;registry=list;if(typeof recordTools!=="undefined")recordTools.students();el('studentRows').replaceChildren();
 for(const r of list)tableRow('studentRows',[r.name,r.school_student_no],[createButton('編輯',()=>{studentEdit=r;el('studentName').value=r.name;el('studentNo').value=r.school_student_no;el('studentSave').textContent='更新學生';})]);
 activeSelect('enrollStudent',list.filter(r=>r.status==='ACTIVE'&&!['TRANSFER_OUT','GRADUATED'].includes(r.enrollment_state)).map(r=>[r.student_id,r.name]),el('enrollStudent').value);
}).listStudentRegistry(token);}
function resetStudent(){studentEdit=null;el('studentForm').reset();el('studentSave').textContent='新增學生';}
el('studentReset').onclick=resetStudent;
el('studentForm').onsubmit=e=>{e.preventDefault();const serial=learnSerial,p={id:studentEdit?.student_id||'',row_version:studentEdit?.row_version??null,name:el('studentName').value,school_student_no:el('studentNo').value};el('studentSave').disabled=true;
 google.script.run.withFailureHandler(e=>{el('studentSave').disabled=false;if(serial===learnSerial)fail(e)}).withSuccessHandler(()=>{el('studentSave').disabled=false;if(serial!==learnSerial)return;resetStudent();loadRegistry();loadRoster();}).saveStudent(p,token);};
function resetEnrollment(){enrollEdit=null;el('enrollSeat').value='';el('enrollStudent').value='';el('enrollSave').textContent='建立就讀紀錄';}
function loadRoster(){const id=el('enrollClass').value,serial=learnSerial;el('rosterRows').replaceChildren();if(!id)return;
 google.script.run.withFailureHandler(e=>{if(serial===learnSerial&&id===el('enrollClass').value)fail(e)}).withSuccessHandler(rows=>{if(serial!==learnSerial||id!==el('enrollClass').value)return;el('rosterRows').replaceChildren();el('rosterStatus').textContent='共 '+rows.length+' 位學生';for(const r of rows)tableRow('rosterRows',[r.seat_no,r.name],[createButton('編輯座號',()=>{enrollEdit=r;el('enrollStudent').value=r.student_id;el('enrollSeat').value=r.seat_no;el('enrollSave').textContent='更新就讀紀錄';})]);}).listClassRoster(id,token);
}
el('enrollClass').onchange=()=>{resetEnrollment();loadRoster();};el('enrollReset').onclick=resetEnrollment;
el('enrollForm').onsubmit=e=>{e.preventDefault();const serial=learnSerial,id=el('enrollClass').value,p={id:enrollEdit?.enrollment_id||'',row_version:enrollEdit?.row_version??null,class_id:id,student_id:el('enrollStudent').value,seat_no:el('enrollSeat').valueAsNumber};el('enrollSave').disabled=true;
 google.script.run.withFailureHandler(e=>{el('enrollSave').disabled=false;if(serial===learnSerial)fail(e)}).withSuccessHandler(()=>{el('enrollSave').disabled=false;if(serial!==learnSerial)return;resetEnrollment();loadRoster();}).saveEnrollment(p,token);};
