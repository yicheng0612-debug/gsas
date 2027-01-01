const schoolTools=(()=>{
 function panel(before,title){
   const node=document.createElement('details'),s=document.createElement('summary');
   s.textContent=title;node.append(s);before.before(node);return node;
 }
 function filter(id,label){
   const input=document.createElement('input');input.type='search';input.placeholder=label;input.setAttribute('aria-label',label);
   const body=el(id);
   body.closest('table').before(input);
   const run=()=>{for(const tr of body.rows)tr.hidden=!tr.textContent.toLowerCase().includes(input.value.trim().toLowerCase());};
   input.oninput=run;new MutationObserver(run).observe(body,{childList:true});
 }
 for(const [id,label] of [['rows','搜尋教師姓名或帳號'],['studentRows','搜尋姓名或學號'],['setupRows','篩選目前清單'],['goalRows','搜尋目標或指標']])filter(id,label);
 const bulk=panel(el('studentForm'),'批次建立學生名冊');
 bulk.insertAdjacentHTML('beforeend','<p>選擇 UTF-8 CSV，或從 Excel 複製兩欄貼上。第一列為學號、姓名，每批最多 300 人。</p><input type="file" accept=".csv,.tsv,.txt"><textarea rows="4" placeholder="學號,姓名" aria-label="匯入名冊"></textarea><output></output>');
 const text=bulk.querySelector('textarea'),msg=bulk.querySelector('output');
 bulk.querySelector('input').onchange=async e=>{
   const f=e.target.files[0];if(!f)return;
   if(f.size>150000){msg.textContent='檔案太大';return;}
   text.value=await f.text();review();
 };
 function review(){
   const seen=new Set(registry.map(r=>String(r.school_student_no)));
   const rows=[];
   try{
     const lines=text.value.trim().split(/\r?\n/);
     if(lines.length<2||lines.length>301)throw Error('請貼上標題及 1 至 300 筆資料。');
     const sep=lines[0].includes('\t')?'\t':',';
     for(const [i,line] of lines.entries()){
       const cols=line.split(sep).map(x=>x.trim().replace(/^"(.*)"$/,'$1'));
       const [no,name]=cols;
       if(cols.length!==2||!no||!name||no.length>40||name.length>100||/^[=+@-]/.test(no))throw Error('第 '+(i+1)+' 列格式錯誤');
       if(!i){if(no!=='學號'||name!=='姓名')throw Error('第一列請填學號、姓名');continue;}
       if(seen.has(no))throw Error('第 '+(i+1)+' 列學號重複');
       seen.add(no);rows.push({no,name});
     }
     msg.textContent='預計新增 '+rows.length+' 人，尚未編班。';return rows;
   }catch(e){msg.textContent=e.message;return null;}
 }
 text.oninput=review;
 let writing=false;
 async function batch(btn,p,description){
   if(writing||!confirm(description+'？既有資料會保留。'))return;
   writing=true;btn.disabled=true;el('notice').textContent='正在批次儲存…';
   try{
     const r=await GSAS_RPC.call('batchSchool',p,token);
     el('notice').textContent='完成，新增 '+r.created+' 筆。';
     if(p.kind==='REGISTER'){text.value='';msg.textContent='';bulk.querySelector('input').value='';loadRegistry();}
     else loadSetup();
   }catch(e){fail(e);}finally{writing=false;btn.disabled=false;}
 }
 bulk.append(createButton('確認新增',e=>{const rows=review();if(rows)batch(e.currentTarget,{kind:'REGISTER',rows},'新增 '+rows.length+' 位學生');}));
 const copy=panel(el('setupForm'),'跨學期升級、複製名冊與課程');copy.hidden=true;
 copy.insertAdjacentHTML('beforeend','<div class="fields"><label>來源班級<select></select></label><label>目的班級<select></select></label></div><p>名冊沿用原座號，略過已編班學生。課程只複製基本設定，不沿用授權或成績。</p>');
 const [from,to]=copy.querySelectorAll('select');
 for(const [kind,title] of [['PROMOTE','複製名冊'],['COURSES','複製課程']])copy.append(createButton(title,e=>{
   if(!from.value||!to.value||from.value===to.value){el('error').textContent='請選擇兩個不同班級';return;}
   batch(e.currentTarget,{kind,from:from.value,to:to.value},title+'至 '+to.selectedOptions[0].textContent);
 }));
 const audit=panel(el('form'),'最近 100 筆操作紀錄');
 audit.insertAdjacentHTML('beforeend','<div class="table-scroll"><table><thead><tr><th>時間</th><th>操作者代碼</th><th>動作</th><th>資料</th><th>結果</th></tr></thead><tbody></tbody></table></div>');
 audit.ontoggle=async()=>{
   if(!audit.open||sessionRole!=='ADMIN')return;
   const body=audit.querySelector('tbody');body.replaceChildren();
   try{const data=await GSAS_RPC.call('recentActions',token);body.replaceChildren();for(const row of data){const tr=body.insertRow();for(const v of row)tr.insertCell().textContent=v;}}catch(e){fail(e);}
 };
 const dirty=new Set();
 for(const id of ['goalForm','personalForm','studentForm','setupForm','enrollForm','commentForm','form']){
   const f=el(id);f.addEventListener('input',()=>dirty.add(f));f.addEventListener('reset',()=>dirty.delete(f));
 }
 window.addEventListener('beforeunload',e=>{if(token&&(writing||dirty.size||text.value.trim())){e.preventDefault();e.returnValue='';}});
 return {refresh(){
   copy.hidden=sessionRole!=='ADMIN';
   if(!copy.hidden)for(const select of [from,to]){
     select.replaceChildren();option(select,'','請選擇班級');
     for(const r of setup.Classes.filter(r=>r.status==='ACTIVE'))option(select,r.class_id,rowLabel('Classes',r));
   }
 }};
})();
