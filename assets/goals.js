const goalTools=(()=>{
 const chosen=new Map(),bar=document.createElement('div'),saved=document.createElement('div');
 bar.className='actions';el('curriculumForm').after(bar,saved);
 const status=document.createElement('span');
 function count(){status.textContent='跨頁已選 '+chosen.size+' 項';}
 function use(){
   if(!workspace){el('error').textContent='請先在「課程與評量」開啟課程。';return;}
   const personal=pickTarget==='personal';
   if(personal&&el('personalText').disabled){el('error').textContent='請先選擇新增或改寫個別目標。';return;}
   const target=personal?personalPicked:picked;
   if(new Set([...target.keys(),...chosen.keys()]).size>50){el('error').textContent='單次最多 50 項';return;}
   for(const r of chosen.values()){selectIndicator(r);save('recent',r);}
   chosen.clear();count();openPage('courses');el(personal?'personalText':'goalText').focus();
 }
 const key=kind=>'gsas.catalog.'+kind+'.'+(setup?.teacher_id||'')+'.124';
 const memory=new Map();
 function list(kind){
   try{return JSON.parse(localStorage.getItem(key(kind))||'[]');}catch{return memory.get(key(kind))||[];}
 }
 function save(kind,r,remove=false){
   let all=list(kind).filter(x=>x.indicator_id!==r.indicator_id);
   if(!remove)all.unshift(r);all=all.slice(0,kind==='recent'?20:100);
   memory.set(key(kind),all);try{localStorage.setItem(key(kind),JSON.stringify(all));}catch{}
 }
 function decorate(card,r){
   const check=document.createElement('input');check.type='checkbox';check.checked=chosen.has(r.indicator_id);
   check.setAttribute('aria-label','選取 '+r.official_code);
   check.onchange=()=>{
     if(check.checked)chosen.set(r.indicator_id,r);else chosen.delete(r.indicator_id);
     for(const c of el('curriculum').querySelectorAll('input[data-indicator]'))c.checked=chosen.has(c.dataset.indicator);
     count();
   };
   check.dataset.indicator=r.indicator_id;card.prepend(check);
   const has=()=>list('favorites').some(x=>x.indicator_id===r.indicator_id);
   const star=createButton(has()?'取消收藏':'收藏',()=>{
     save('favorites',r,has());star.textContent=has()?'取消收藏':'收藏';
     if(saved.dataset.kind==='favorites')show('favorites');
   });card.append(star);
 }
 function show(kind){
   saved.replaceChildren();saved.dataset.kind=kind;
   const all=list(kind);
   if(!all.length)saved.textContent='尚無指標';
   for(const r of all){const line=document.createElement('p');line.textContent=r.official_code+'　'+r.official_text;decorate(line,r);saved.append(line);}
 }
 count();bar.append(status,createButton('加入目標',use),createButton('清空選取',()=>{
   chosen.clear();count();for(const c of el('curriculum').querySelectorAll('[data-indicator]'))c.checked=false;
 }),createButton('收藏',()=>show('favorites')),createButton('最近使用',()=>show('recent')),createButton('收合',()=>{saved.replaceChildren();saved.dataset.kind='';}));
 const batch=document.createElement('details');el('goalForm').before(batch);
 batch.innerHTML='<summary>批次套用共同目標</summary><p>只補上缺少的目標。已改寫、排除或評量的項目均保留。</p><div class="fields"><fieldset><legend>修課學生</legend></fieldset><fieldset><legend>共同目標</legend></fieldset></div><output></output>';
 const groups=batch.querySelectorAll('fieldset'),report=batch.querySelector('output');
 function group(box,rows){
   box.replaceChildren(box.querySelector('legend'));
   box.append(createButton('全選／取消',()=>{
     const controls=[...box.querySelectorAll('input')],on=controls.some(c=>!c.checked);controls.forEach(c=>c.checked=on);
   }));
   for(const [id,name] of rows){
     const label=document.createElement('label'),c=document.createElement('input');
     c.type='checkbox';c.value=id;label.append(c,name);box.append(label);
   }
 }
 const apply=createButton('確認套用',async()=>{
   const [members,goals]=Array.from(groups,b=>Array.from(b.querySelectorAll(':checked'),c=>c.value));
   if(!members.length||!goals.length||members.length*goals.length>1000){report.textContent='請選取學生和目標，每批最多 1000 筆。';return;}
   if(!confirm('套用 '+goals.length+' 個目標至 '+members.length+' 人？'))return;
   const w=workspace;apply.disabled=true;
   try{
     const r=await GSAS_RPC.call('applyGoals',{course_id:w.course.course_id,members,goals},token);
     if(workspace===w){el('notice').textContent='已補上 '+r.created+' 筆個人目標';readWorkspace();}
   }catch(e){fail(e);}finally{apply.disabled=false;}
 });
 batch.append(apply);
 const bank=document.createElement('details');batch.before(bank);
 bank.innerHTML='<summary>從其他課程複製共同目標</summary><label>我的授課課程<select></select></label><input type="search" placeholder="搜尋目標文字"><div></div>';
 const source=bank.querySelector('select'),results=bank.querySelector('div'),query=bank.querySelector('input');
 const library=document.createElement('details');bank.before(library);
 library.innerHTML='<summary>我的目標庫與匯入匯出</summary><p>只收藏共用教學目標，不要填入學生資料。套用後請核對評量方式與指標。</p><input type="search" placeholder="搜尋課程、目標"><div></div><output></output><label>匯入目標庫 JSON（最多 50 筆）<input type="file" accept=".json"></label>';
 const libResults=library.querySelector('div'),feedback=library.querySelector('output'),keyword=library.querySelector('[type=search]');
 let entries=[],saving=false;
 function display(){
   libResults.replaceChildren();
   for(const r of entries.filter(x=>(x.course+' '+x.goal_text).includes(keyword.value.trim()))){
     libResults.append(createButton(r.course+' ｜ '+r.goal_text,()=>{
       if(!workspace)return;
       const links=r.links.filter(l=>l.indicator_id).map(l=>({...l,target_type:'GOAL',target_id:r.id}));
       copy({indicator_links:links},{goal_id:r.id,goal_text:r.goal_text,method_codes:JSON.stringify(r.methods)});
     }));
   }
 }
 async function refreshBank(){
   try{entries=await GSAS_RPC.call('readGoalLibrary',token);display();feedback.textContent='共 '+entries.length+' 筆';}catch(e){feedback.textContent=e.message;}
 }
 async function saveBank(items){
   if(saving)return;saving=true;
   try{
     const r=await GSAS_RPC.call('storeGoalLibrary',items,token);
     await refreshBank();feedback.textContent='新增 '+r.created+' 筆，已略過相同文字。';el('notice').textContent=feedback.textContent;
   }catch(e){fail(e);}finally{saving=false;}
 }
 keyword.oninput=display;library.ontoggle=()=>{if(library.open)refreshBank();};
 library.querySelector('[type=file]').onchange=async e=>{
   const f=e.target.files[0];if(!f)return;
   try{
     if(f.size>1000000)throw Error();
     const items=JSON.parse(await f.text());
     if(!Array.isArray(items)||!items.length||items.length>50)throw Error();
     if(confirm('匯入 '+items.length+' 筆教學目標至個人目標庫？'))await saveBank(items);
   }catch{feedback.textContent='請選擇有效的目標庫 JSON，最多 50 筆。';}
   e.target.value='';
 };
 library.append(createButton('匯出符合篩選的目標',()=>{
   const items=entries.filter(r=>(r.course+' '+r.goal_text).includes(keyword.value.trim())).map(({course,goal_text,methods,indicator_ids})=>({course,goal_text,methods,indicator_ids}));
   if(!items.length||items.length>50){feedback.textContent='請篩選至 1～50 筆後匯出。';return;}
   const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(items,null,2)],{type:'application/json'}));a.download='GSAS-goals.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
 }));
 function copy(w,g){
   if(el('goalText').value&&!confirm('覆蓋尚未儲存的編輯內容？'))return;
   resetGoal();el('goalText').value=g.goal_text;el('goalOrder').value=Math.min(999,workspace.goals.length+1);
   setMethods('goalMethods',g.method_codes);
   for(const link of w.indicator_links.filter(l=>l.target_type==='GOAL'&&l.target_id===g.goal_id))picked.set(link.indicator_id,link);
   renderPicked();el('goalText').focus();el('notice').textContent='已帶入草稿，請核對本學期評量方式後儲存。';
 }
 source.onchange=async()=>{
   const id=source.value,w=workspace;results.replaceChildren();if(!id)return;
   try{
     const other=await GSAS_RPC.call('listCourseWorkspace',id,token);
     if(source.value!==id||workspace!==w)return;
     results.replaceChildren();
     for(const g of other.goals)results.append(createButton(g.goal_text,()=>copy(other,g)));
     if(!other.goals.length)results.textContent='此課程無共用目標';query.oninput();
   }catch(e){fail(e);}
 };
 query.oninput=()=>{for(const b of results.children)b.hidden=!b.textContent.includes(query.value.trim());};
 function render(w,students){
   report.textContent='';group(groups[0],students);group(groups[1],w.goals.map(g=>[g.goal_id,g.goal_text]));
   results.replaceChildren();query.value='';
   activeSelectForBank();
   const goals=[...w.goals].sort((a,b)=>a.display_order-b.display_order);
   let drag;
   const tbody=el('goalRows');
   const save=createButton('儲存目標順序',async()=>{
     if(w!==workspace)return;
     save.disabled=true;
     const items=Array.from(tbody.rows,tr=>({id:tr.dataset.goal,version:Number(tr.dataset.version)}));
     try{
       await GSAS_RPC.call('reorderGoals',{course_id:w.course.course_id,items},token);
       if(workspace===w){el('notice').textContent='排序已儲存';readWorkspace();}
     }catch(e){fail(e);save.disabled=false;}
   });
   el('saveGoalOrder')?.remove();save.id='saveGoalOrder';save.disabled=true;
   tbody.closest('table').after(save);
   const renumber=()=>{Array.from(tbody.rows).forEach((tr,i)=>tr.cells[0].textContent=i+1);save.disabled=false;};
   Array.from(tbody.rows).forEach((tr,i)=>{
     tr.dataset.goal=goals[i].goal_id;tr.dataset.version=goals[i].row_version;tr.draggable=true;
     tr.ondragstart=e=>{drag=tr;e.dataTransfer.setData('text/plain',String(i));};
     tr.ondragover=e=>e.preventDefault();tr.ondragend=()=>{drag=null;};
     tr.ondrop=e=>{e.preventDefault();if(drag&&drag!==tr){tbody.insertBefore(drag,drag.rowIndex<tr.rowIndex?tr.nextSibling:tr);renumber();}};
     tr.lastElementChild.append(createButton('上移',()=>{if(tr.previousElementSibling){tr.previousElementSibling.before(tr);renumber();}}),
       createButton('下移',()=>{if(tr.nextElementSibling){tr.nextElementSibling.after(tr);renumber();}}));
   });
   Array.from(el('goalRows').rows).forEach((tr,i)=>tr.lastElementChild.append(createButton('複製',()=>copy(w,goals[i])),createButton('收藏目標',()=>{
     const g=goals[i];saveBank([{course:w.course.course_name,goal_text:g.goal_text,methods:methodsArray(g.method_codes),indicator_ids:w.indicator_links.filter(l=>l.target_type==='GOAL'&&l.target_id===g.goal_id).map(l=>l.indicator_id)}]);
   })));
 }
 function activeSelectForBank(){
   source.replaceChildren();option(source,'','選擇課程');
   for(const c of setup.Courses)if(setup.my_course_ids.includes(c.course_id))option(source,c.course_id,rowLabel('Courses',c));
 }
 return {decorate,render,used:r=>save('recent',r)};
})();
