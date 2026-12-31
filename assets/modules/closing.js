let reviewEpoch=0;
function resetReview(){
 reviewEpoch++;el('reviewRows').replaceChildren();el('reviewMessage').textContent='';
 el('reviewButton').disabled=!el('reviewTerm').value;
}
function renderReviewTerms(){
 activeSelect('reviewTerm',setup.Semesters.filter(s=>s.status==='ACTIVE').map(s=>[s.semester_id,rowLabel('Semesters',s)]),el('reviewTerm').value,'選擇學期');
 resetReview();
 if(!el('reviewTerm').options[1])el('reviewMessage').textContent='請先在「學期與授課配置」建立學期。';
}
el('reviewTerm').onchange=resetReview;
el('reviewButton').onclick=()=>{
 resetReview();const epoch=reviewEpoch;
 el('reviewButton').disabled=true;el('reviewMessage').textContent='檢查中…';
 google.script.run.withFailureHandler(e=>{if(epoch===reviewEpoch){resetReview();fail(e)}}).withSuccessHandler(r=>{
  if(epoch!==reviewEpoch)return;
  el('reviewButton').disabled=false;
  el('reviewMessage').textContent=[...r.issues,'共 '+r.students.length+' 人，個人資料待處理 '+r.students.filter(x=>x.missing.length).length+' 人'].join('。');
  for(const s of r.students){const tr=el('reviewRows').insertRow();for(const v of [s.className,s.seat,s.name,s.count,s.missing.join('、')||'無'])tr.insertCell().textContent=v;
  }

 }).reviewSemester(el('reviewTerm').value,token);
};
