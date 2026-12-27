(()=>{
'use strict';
if(window.sddFacebookUI)return;
window.sddFacebookUI=true;
const styles=`
:host{display:block;color:#192842;font:14px/1.5 system-ui,sans-serif;--line:#e2e7ef;--orange:#ed5809;container-type:inline-size;text-align:left}
*{box-sizing:border-box}button,input,textarea,select{font:inherit;color:inherit;background:white;border:1px solid var(--line);border-radius:10px;padding:10px 13px;min-width:0}button,select{cursor:pointer;font-weight:650;font-size:13px}button:hover{background:#fff6ee;border-color:#ffc7a3}button:focus-visible,input:focus,textarea:focus,select:focus{outline:3px solid #ff75002b;border-color:#ff8b41}
header,.line,footer,.tools,.stats,.row{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
header{justify-content:space-between;margin-bottom:18px}h2,h3,p{margin:0}h2{font-size:23px;letter-spacing:-.6px}h3{font-size:17px}small,.muted{color:#67758b;font-size:13px}.stats{gap:12px;margin-bottom:18px}.stats button{display:flex;align-items:center;gap:13px;text-align:left;flex:1;padding:16px;border-radius:16px}
.stats strong{display:block;font-size:24px;line-height:1.15}.stats button.on,.item.on{border-color:#ff853c;background:#fff7f0;box-shadow:0 0 0 1px #ff853c inset}
i{display:inline-grid;place-items:center;width:42px;height:42px;background:var(--tint,#fff1e6);color:var(--ink,#e85b0f);border-radius:13px;font-style:normal;font-size:20px}
svg{vertical-align:middle;margin-right:5px;flex:none}i svg{margin:0}
main{display:grid;grid-template-columns:minmax(310px,32%) minmax(0,1fr);gap:18px;align-items:start}
aside,article{border-radius:17px;background:white;border:1px solid var(--line);box-shadow:0 5px 15px #24365505;min-width:0;overflow:hidden}
aside{padding:18px 14px}.tools{margin:14px 0 8px}.tools input{width:100%;background:#f7f9fc}.tools select{flex:1}.list{max-height:570px;overflow:auto;padding-right:3px;scrollbar-width:thin}
.day{color:#64748b;font-size:12px;font-weight:700;background:white;padding:13px 4px 8px;position:sticky;top:0}
.item{display:flex;gap:12px;align-items:center;text-align:left;width:100%;margin-bottom:6px;padding:12px 9px;border-color:transparent}
.item b{display:block;font-size:14px;overflow-wrap:anywhere}.item small{display:block;font-size:12px;margin-top:4px}
.time{font-variant-numeric:tabular-nums;font-weight:750;font-size:14px;color:#334155}.on .time{color:#cd4900}
.dot{display:inline-block;width:7px;height:7px;border-radius:50%;background:var(--ink);margin-right:5px}
.top{padding:21px 24px;border-bottom:1px solid var(--line);display:flex;gap:14px;align-items:center;flex-wrap:wrap}.top img{width:48px;height:60px;object-fit:contain}.grow{flex:1;min-width:140px;overflow-wrap:anywhere}
.tag{background:var(--tint);color:var(--ink);border-radius:20px;padding:6px 11px;font-size:12px;font-weight:700}
.body{padding:20px 24px}.tabs{display:flex;padding:4px;border-radius:11px;background:#f1f4f8;gap:3px}.tabs button{background:transparent;border:none;padding:7px 13px;color:#617086}.tabs .on{background:white;color:#c54b0a;box-shadow:0 1px 4px #18294420}
.row{justify-content:space-between;margin:18px 0 9px;font-weight:700}.row button,.ghost{padding:7px 11px;font-size:12px}.ai{color:#7041c3;border-color:#e6dcff;background:#f7f3ff}
textarea{width:100%;min-height:212px;line-height:1.7;resize:vertical;padding:15px;display:block;font-size:15px}
.path{display:flex;gap:7px}.path input{flex:1;font-size:13px;background:#f8fafc}.path button{font-size:12px}
footer{padding:16px 24px;background:#fcfdff;border-top:1px solid var(--line)}.primary{background:var(--orange);color:white;border-color:var(--orange)}.primary:hover{background:#ce4400}.done{color:#037750;border-color:#afe3d0;background:#effcf6}.danger{margin-left:auto;color:#b83737;border:none;background:none}button:disabled{opacity:.5;cursor:wait}
.preview{margin:20px auto;background:white;max-width:510px;border:1px solid var(--line);border-radius:14px;padding:18px;box-shadow:0 6px 25px #1225430c}.preview p{white-space:pre-wrap;overflow-wrap:anywhere;margin:15px 0}.empty{padding:42px 16px;text-align:center;color:#69788d}
[hidden]{display:none!important}
@container(max-width:880px){main{grid-template-columns:1fr}.list{max-height:215px}.stats{display:grid;grid-template-columns:1fr 1fr;gap:8px}.stats button{padding:11px;gap:9px}.stats strong{font-size:19px}.stats small{font-size:11px}.top,.body,footer{padding:15px}.top h2{font-size:19px}.time{font-size:13px}.stats i{width:32px;height:32px}footer button{flex:auto}.path button{padding:7px}textarea{font-size:16px}.row{gap:6px}header h2{font-size:20px}}
`;
const paths=['M4 4h16v16H4zM4 10h16M9 10v10','M12 7v5l4 2M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0','M5 12l5 5L20 6','M12 8v5m0 3v.2M12 3L2 21h20z','M8 8h12v13H8zM15 5V3H3v13h2','M3 6h7l2 2h9v12H3z','M5 3h12l4 4v14H3V3zM8 3v6h8V3M8 21v-8h8v8','M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14'];
const icon=(i,w=16)=>`<svg aria-hidden="true" width="${w}" height="${w}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[i]}"/></svg>`;
const labels=['Tất cả bài','Sẵn sàng đăng','Đã đăng','Cần xử lý'],colors=['#db5200','#2563cc','#008059','#c33d32'],bg=['#ffeddf','#ebf3ff','#e5faf1','#ffeded'];
const tone=i=>'--ink:'+colors[i]+';--tint:'+bg[i];
const clean=s=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replaceAll('đ','d');
const read=e=>e.textContent.replace(/\s+/g,' ').trim();
function parse(t){
 
 let card=t.parentElement;
 while(card&&card!==document.body&&card.querySelectorAll('textarea').length===1){
 const buttons=[...card.querySelectorAll('button,a[role=button]')],find=re=>buttons.find(x=>re.test(read(x)));
 const save=find(/Lưu sửa/i),done=find(/Đánh dấu đã đăng/i),del=find(/Xóa khỏi hàng đợi/i),report=find(/Báo lỗi/i),ai=find(/AI viết lại/i);
 if(save&&del&&report){
 const inputs=[...card.querySelectorAll('input')],path=inputs.find(x=>x.type==='text'||x.type==='url'),time=inputs.find(x=>x.type==='time');
 const title=[...card.querySelectorAll('b,strong,h1,h2,h3,h4,h5,div,span,p')].reverse().find(x=>/Bài\s*#?\s*\d+\s*:/i.test(read(x))&&!x.querySelector('input,button,textarea'));
 const date=read(card).match(/\d{4}-\d\d-\d\d/)?.[0]||card.querySelector('input[type=date]')?.value;
 if(!title||!path||!date||!time)return;
 const name=read(title).split(/Bài\s*#?\s*\d+\s*:/i).pop().trim(),status=[...card.querySelectorAll('span,small,b,div,strong')].map(read).find(x=>/^[^\p{L}]*?(Sẵn sàng đăng|Đã đăng|Lỗi|Đăng lỗi|Chờ đăng|Bản nháp|Thất bại)$/iu.test(x));
 const state=/Đã đăng/i.test(status)?2:/Sẵn sàng đăng|Chờ đăng/i.test(status)?1:3;
 const meta=read(card).match(/[\d.]+\s*[₫đ](?:\s*[-–~]\s*[\d.]+\s*[₫đ])?\s*[·•.]?\s*Tồn kho\s*:\s*\d+/i)?.[0]||'';
 return {card,t,name,date,path,time,save,done,report,ai,del,state,status:status||'Kiểm tra trạng thái',meta,img:card.querySelector('img')?.src,key:read(title)+date};
 }
 card=card.parentElement;
 }
}
let host,rows=[],selected='',filter=0,query='',day='',off=false,render;
function restore(){rows.forEach(r=>r.card.removeAttribute('data-sdd-fb-hidden'));host?.remove();rows=[]}
function mount(){
 host=document.createElement('div');rows[0].card.before(host);
 const root=host.attachShadow({mode:'open'}),$=s=>root.querySelector(s);
 root.innerHTML=`<style>${styles}</style><header><h2>Lịch đăng Facebook</h2><button class="ghost">Giao diện gốc</button></header><div class="stats"></div>
 <main><aside><div class="line"><h3>Hàng đợi</h3><small id="count"></small></div><div class="tools"><input type="search" placeholder="Tìm tên máy, nội dung…" aria-label="Tìm bài"><select aria-label="Ngày đăng"><option value="">Tất cả ngày</option></select><button id="reset">Đặt lại</button></div><div class="list"></div></aside>
 <article><div class="empty">Không có bài phù hợp. Hãy thử đặt lại bộ lọc.</div><section><div class="top"><img alt=""><div class="grow"><h2></h2><small></small></div><span class="tag"></span></div>
 <div class="body"><div class="line"><div class="tabs"><button class="on">Soạn bài</button><button>Xem trước</button></div><div style="flex:1"></div><b id="date"></b><input aria-label="Giờ đăng" type="time"></div>
 <div id="edit"><div class="row"><label for="content">Nội dung bài đăng</label><div class="line"><button class="ai">✦ AI viết lại</button><button id="copy">${icon(4)}Sao chép</button></div></div>
 <textarea id="content"></textarea><small id="length"></small>
 <div class="row"><label for="path">${icon(5)}Thư mục ảnh Skydive</label></div><div class="path"><input id="path"><button id="folder">${icon(4)}Sao chép</button></div></div>
 <div class="preview" hidden><div class="line"><i><b>S</b></i><div><b>Siêu Di Động</b><br><small>Facebook · Xem trước nội dung</small></div></div><p></p><small>Ảnh được lấy từ thư mục khi đăng.</small></div></div>
 <footer><button class="primary">${icon(6)}Lưu sửa</button><button class="done">${icon(2)}Đánh dấu đã đăng</button><button id="report">${icon(3)}Báo lỗi</button><button class="danger">${icon(7)}Xóa bài</button></footer></section></article></main>`;
 $('.ghost').onclick=()=>{off=true;restore()};
 const search=$('[type=search]'),select=$('select'),list=$('.list'),text=$('textarea'),path=$('#path'),time=$('[type=time]');
 let current,previous;
 const fmt=d=>d.split('-').reverse().join('/');
 for(const d of [...new Set(rows.map(r=>r.date))].sort())select.add(new Option(fmt(d),d));
 search.value=query;select.value=day;if(select.selectedIndex<0)select.value=day='';
 search.oninput=()=>{query=search.value;render()};select.onchange=()=>{day=select.value;render()};
 $('#reset').onclick=()=>{search.value=query=select.value=day='';filter=0;render()};
 const tabs=root.querySelectorAll('.tabs button');
 tabs.forEach((b,i)=>b.onclick=()=>{tabs.forEach(x=>x.classList.toggle('on',x===b));$('#edit').hidden=!!i;$('.preview').hidden=!i;$('.preview p').textContent=text.value});
 function count(){$('#length').textContent=text.value.length+' ký tự';$('.preview p').textContent=text.value}
 for(const [el,key] of [[text,'t'],[path,'path'],[time,'time']]){
 for(const type of ['input','change'])el.addEventListener(type,()=>{const orig=current[key];orig.value=el.value;orig.dispatchEvent(new Event(type,{bubbles:true}));count();if(type==='change'&&el===time)render()})
 }
 for(const [selector,field] of [['#copy',text],['#folder',path]])$(selector).onclick=async e=>{
 const b=e.currentTarget;try{await navigator.clipboard.writeText(field.value);b.textContent='Đã sao chép'}catch{field.select();b.textContent='Nhấn Ctrl+C'}setTimeout(()=>b.innerHTML=icon(4)+'Sao chép',1500)};
 for(const [sel,key] of [['.primary','save'],['.done','done'],['.ai','ai'],['#report','report'],['.danger','del']])$(sel).onclick=()=>{
 if(key==='del'&&!confirm('Xóa '+current.name+' khỏi hàng đợi?'))return;
 current[key]?.click()
 };
 function sync(){
 if(!current)return;
 for(const [el,key] of [[text,'t'],[path,'path'],[time,'time']])if((current!==previous||root.activeElement!==el)&&el.value!==current[key].value)el.value=current[key].value;
 path.readOnly=current.path.readOnly||current.path.disabled;text.readOnly=current.t.readOnly||current.t.disabled;time.disabled=current.time.disabled;
 for(const [sel,key] of [['.primary','save'],['.done','done'],['.ai','ai'],['#report','report'],['.danger','del']]){
 const b=$(sel);b.hidden=!current[key]||current[key].hidden;b.disabled=!!current[key]?.disabled;
 }
 previous=current;count()
 }
 host.sync=sync;
 render=()=>{
 const pool=rows.filter(r=>(!day||r.date===day)&&clean(r.name+' '+r.t.value).includes(clean(query.trim()))).sort((a,b)=>(a.date+a.time.value).localeCompare(b.date+b.time.value));
 $('.stats').replaceChildren();
 labels.forEach((label,i)=>{const b=document.createElement('button');b.style.cssText=tone(i);b.classList.toggle('on',filter===i);b.innerHTML=`<i>${icon(i,22)}</i><span><small>${label}</small><strong>${pool.filter(r=>!i||r.state===i).length}</strong></span>`;b.onclick=()=>{filter=i;render()};$('.stats').append(b)});
 const visible=pool.filter(r=>!filter||r.state===filter);
 current=visible.find(r=>r.key===selected)||visible[0];
 $('#count').textContent=visible.length+' bài';list.replaceChildren();let last;
 for(const r of visible){
 if(last!==r.date){last=r.date;let d=document.createElement('div');d.className='day';d.textContent=fmt(last);list.append(d)}
 const b=document.createElement('button');b.className='item'+(current===r?' on':'');b.style.cssText=tone(r.state);b.innerHTML='<span class="time"></span><span><b></b><small><span class="dot"></span></small></span>';b.firstChild.textContent=r.time.value;b.querySelector('b').textContent=r.name;b.querySelector('small').append(r.status);
 b.onclick=()=>{selected=r.key;render();if(host.clientWidth<=880)$('article').scrollIntoView({block:'center'})};list.append(b)
 }
 $('section').hidden=!current;$('.empty').hidden=!!current;if(!current)return;
 selected=current.key;$('.top h2').textContent=current.name;$('.top small').textContent=current.meta;$('.top img').hidden=!current.img;if(current.img)$('.top img').src=current.img;
 $('.tag').textContent=current.status;$('.tag').style.cssText=tone(current.state);$('#date').textContent=fmt(current.date);
 sync()
 };render();
}
const css=document.createElement('style');css.textContent='[data-sdd-fb-hidden]{display:none!important}';document.head.append(css);
function scan(){
 if(off)return;
 const candidates=[...document.querySelectorAll('textarea')].map(parse).filter(Boolean);
 if(!candidates.length){if(rows.length)restore();return}
 if(!candidates.every(r=>r.card.parentElement===candidates[0].card.parentElement)){restore();return}
 if(host?.isConnected&&rows.length===candidates.length&&rows.every((r,i)=>r.t===candidates[i].t&&r.status===candidates[i].status&&r.key===candidates[i].key&&['save','path','time','done','ai','del','report','meta'].every(k=>r[k]===candidates[i][k]))){host.sync();return}
 restore();rows=candidates;
 try{mount();rows.forEach(r=>r.card.setAttribute('data-sdd-fb-hidden',''))}catch(e){restore();console.warn(e)}
}
let pending=false;
new MutationObserver(records=>{if(!records.some(m=>m.target.closest?.('[data-sdd-fb-hidden]')||[...m.addedNodes,...m.removedNodes].some(n=>n===host||n.matches?.('textarea,[data-sdd-fb-hidden]')||n.querySelector?.('textarea,[data-sdd-fb-hidden]'))))return;if(!pending&&!off){pending=true;setTimeout(()=>{pending=false;scan()},120)}}).observe(document.body,{childList:true,subtree:true,characterData:true});
setInterval(()=>{if(host?.isConnected&&!document.hidden)host.sync()},650);scan()
})();
