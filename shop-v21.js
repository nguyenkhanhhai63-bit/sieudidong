(()=>{
 if(new URLSearchParams(location.search).has('_homeall'))return;
 const consult=()=>{location.href='/#tu-van'};
   const nav=document.querySelector('.sdd-mobile-bottom-nav');
   const chat=document.getElementById('zaloConsultBtn');
   if(nav && !document.getElementById("shopChat")){
     const btn=document.createElement('button');
     btn.id='shopChat';btn.type='button';btn.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11a9 9 0 0 1-12 9l-6 1 1-6A9 9 0 1 1 21 11 M8 11h.3m3.5 0h.3m3.5 0h.3"/></svg><span>Tư vấn</span>';
     btn.onclick=chat?()=>chat.click():consult;
     nav.insertBefore(btn,nav.children[2]);
   }

 if(chat && location.hash==='#tu-van'){
   history.replaceState(history.state,'',location.pathname+location.search);
   chat.click();
 }
 if(!chat){
   document.querySelectorAll('#sddConsultAction,#sddNavConsultBtn').forEach(btn=>btn.addEventListener('click',ev=>{
    ev.preventDefault();ev.stopImmediatePropagation();consult();
   },true));
 }
 if(document.body.classList.contains('compare-page-body')){
   const field=document.getElementById('searchInput');
   const search=()=>{if(field?.value.trim())location.href='/?q='+encodeURIComponent(field.value.trim())};
   field?.addEventListener('keydown',ev=>{if(ev.key==='Enter')search()});
   document.querySelector('.sdd-search-submit')?.addEventListener('click',search);
   document.getElementById('clearSearch')?.addEventListener('click',()=>{field.value='';field.focus()});
   document.getElementById('sddMobileConsultBtn')?.addEventListener('click',consult);
 }
})();