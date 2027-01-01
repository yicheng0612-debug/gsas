const recordTools=(()=>{
 const states=[['ACTIVE','使用中'],['ARCHIVED','已封存']];
 const defs={
   SEMESTER:['Semesters','semester_id','學期日期與封存',[['start_date','開始日','date'],['end_date','結束日','date'],['status','學期狀態',states]]],
   COURSE:['Courses','course_id','每週節數與封存',[['weekly_periods','每週節數','number'],['status','課程狀態',states]]],
   TEACHER:['Teachers','teacher_id','教師授課領域',[['teaching_domain','領域','text']]],
   STUDENT:['Students','student_id','學籍資料與歷年修課',[['gifted_type','資優類別','text'],['entry_year','入班學年度','number'],['enrollment_state','學籍狀態',[['ACTIVE','在籍'],['TRANSFER_IN','轉入'],['TRANSFER_OUT','轉出'],['GRADUATED','畢業']]]]]
 };
 const refreshers={};
 for(const [kind,[table,key,title,fields]] of Object.entries(defs)){
   const student=kind==='STUDENT',box=document.createElement('details');
   el(student?'studentForm':'setupForm').before(box);
   box.hidden=true;
   box.innerHTML='<summary></summary><select></select><form hidden><div class="fields"></div><button>儲存設定</button></form><output></output>';
   box.querySelector('summary').textContent=title;
   const selector=box.querySelector('select'),form=box.querySelector('form'),output=box.querySelector('output');
   selector.setAttribute('aria-label',title);
   let selected=null;
   const controls={};
   for(const [id,label,type] of fields){
     const l=document.createElement('label');l.textContent=label;
     const c=controls[id]=document.createElement(Array.isArray(type)?'select':'input');
     if(Array.isArray(type))for(const pair of type)option(c,...pair);
     else c.type=type;
     if(id==='weekly_periods'){c.min=1;c.max=60;c.required=true;}
     if(id==='entry_year'){c.min=100;c.max=200;}
     l.append(c);form.firstElementChild.append(l);
   }
   const rows=()=>student?registry:setup[table];
   refreshers[kind]=()=>{
     box.hidden=sessionRole!=='ADMIN';if(box.hidden)return;
     activeSelectForRecord();
   };
   function activeSelectForRecord(){
     const old=selector.value;selector.replaceChildren();option(selector,'','選擇資料');
     for(const r of rows())option(selector,r[key],(student?[r.school_student_no,r.name].join(' '):rowLabel(table,r))+(r.status==='ARCHIVED'?'（封存）':''));
     selector.value=old;selector.onchange();
   }
   selector.onchange=()=>{
     output.textContent='';selected=rows().find(r=>r[key]===selector.value);form.hidden=!selected;
     if(!selected)return;
     for(const [id,c] of Object.entries(controls))c.value=selected[id]|| (id==='enrollment_state'?'ACTIVE':'');
     if(student)output.textContent='學生識別碼 '+selected.student_id;
   };
   form.onsubmit=async e=>{
     e.preventDefault();if(!selected)return;
     const p={kind,id:selected[key],version:selected.row_version};
     for(const [id,c] of Object.entries(controls))p[id]=c.type==='number'&&c.value?c.valueAsNumber:c.value;
     if(p.status==='ARCHIVED'&&!confirm('封存後無法編輯此範圍的課程評量。確定繼續？'))return;
     const btn=form.querySelector('button');btn.disabled=true;selector.disabled=true;
     try{
       const r=await GSAS_RPC.call('schoolDetails',p,token);
       Object.assign(selected,p,{row_version:r.row_version});output.textContent='已儲存';
       if(student)loadRegistry();else loadSetup();
     }catch(e){output.textContent=e.message;}finally{btn.disabled=false;selector.disabled=false;}
   };
   if(student)form.append(createButton('查詢修課紀錄',async()=>{
     const r=selected;
     try{
       const all=await GSAS_RPC.call('studentHistory',r.student_id,token);if(selected!==r)return;
       output.textContent=all.length?'':'尚無修課紀錄';
       for(const m of all){
         const line=document.createElement('p'),course=setup.Courses.find(x=>x.course_id===m.course_id);
         line.textContent=(course?rowLabel('Courses',course):m.course_id)+' · '+m.status;output.append(line);
       }
     }catch(e){fail(e);}
   }));
 }
 const term=document.createElement('select');
 term.setAttribute('aria-label','目前學期');el('workCourse').closest('label').before(term);
 term.onchange=()=>{
   try{sessionStorage.setItem('gsas.term',term.value);}catch{}
   const classes=new Set(setup.Classes.filter(c=>!term.value||c.semester_id===term.value).map(c=>c.class_id));
   const ids=new Set(setup.Courses.filter(c=>classes.has(c.class_id)).map(c=>c.course_id));
   for(const item of el('workCourse').options)item.hidden=!!item.value&&!ids.has(item.value);
   if(el('workCourse').value&&!ids.has(el('workCourse').value)){el('workCourse').value='';readWorkspace();}
 };
 return {students:refreshers.STUDENT,refresh(){
   for(const fn of Object.values(refreshers))fn();
   term.replaceChildren();option(term,'','全部學期');
   for(const r of setup.Semesters.filter(r=>r.status==='ACTIVE'))option(term,r.semester_id,rowLabel('Semesters',r));
   try{term.value=sessionStorage.getItem('gsas.term')||'';}catch{}
   if(term.selectedIndex<0)term.value='';term.onchange();
 }};
})();
