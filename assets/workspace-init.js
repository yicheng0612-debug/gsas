const el=id=>document.getElementById(id);
let token=null,mode='DISABLED',expected=null,busy=false,sessionRole=null;
function fail(e){el('error').textContent=e.message||String(e);el('notice').textContent='';setBusy(false);}
