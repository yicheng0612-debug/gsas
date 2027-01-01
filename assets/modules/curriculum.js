function loadDomains(){const seq=++searchSeq;google.script.run.withFailureHandler(e=>{if(seq===searchSeq)fail(e)}).withSuccessHandler(domains=>{
 if(seq!==searchSeq)return;const select=el('domain');select.replaceChildren();option(select,'','全部領域');for(const d of domains)option(select,d.domain_id,d.domain_name);el('curriculum').hidden=false;
}).listCurriculumDomains(token);}
function fetchIndicators(query,ok,bad){
 if(typeof catalogCache!=='undefined')catalogCache.search(query,token).then(ok,bad);
 else google.script.run.withFailureHandler(bad).withSuccessHandler(ok).searchCurriculum(query,token);
}
function searchIndicators(offset){
 const seq=++searchSeq;el('curriculumStatus').textContent='搜尋中…';el('prevPage').disabled=true;el('nextPage').disabled=true;el('indicatorResults').replaceChildren();
 fetchIndicators({...searchQuery,offset,limit:30},data=>{
  if(seq!==searchSeq)return;searchOffset=data.offset;el('curriculumStatus').textContent=data.total?'共 '+data.total+' 筆，目前 '+(data.offset+1)+'–'+(data.offset+data.rows.length)+' 筆':'查無符合條件的指標';
  for(const r of data.rows){const card=document.createElement('article');card.style.cssText='padding:14px 0;border-bottom:1px solid #dbe4e7';const name=document.createElement('strong');name.textContent=r.official_code+'｜'+r.domain_name;const txt=document.createElement('p');txt.textContent=r.official_text;const meta=document.createElement('small');meta.className='muted';meta.textContent=[r.stage,r.source_title,r.source_version,'頁 '+r.source_page,r.verification_status].join('｜');card.append(name,txt,meta);if(typeof goalTools!=='undefined')goalTools.decorate(card,r);if(workspace){const b=createButton('只連結編號',()=>selectIndicator(r));card.append(createButton('帶入原文並編輯',()=>selectIndicator(r,true)));b.style.marginLeft='8px';card.append(b);}el('indicatorResults').append(card);}
  el('prevPage').disabled=data.offset===0;el('nextPage').disabled=data.offset+data.rows.length>=data.total;
 },e=>{if(seq===searchSeq){el('curriculumStatus').textContent='搜尋失敗';fail(e)}});
}
el('curriculumForm').onsubmit=e=>{e.preventDefault();searchQuery={domain_id:el('domain').value,stage:el('stage').value,indicator_type:el('indicatorType').value,q:el('query').value};searchIndicators(0);};
el('prevPage').onclick=()=>searchIndicators(Math.max(0,searchOffset-30));el('nextPage').onclick=()=>searchIndicators(searchOffset+30);
el('backCourse').onclick=()=>openPage('courses');
