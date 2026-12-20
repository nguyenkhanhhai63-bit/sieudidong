(()=>{'use strict';const $=id=>document.getElementById(id),key='sdd_label_print_rows_v1';let rows=[];let editingIndex=-1;try{rows=JSON.parse(localStorage.getItem(key)||'[]');if(!Array.isArray(rows))rows=[]}catch{};const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));const fmt=n=>Number(n||0).toLocaleString('vi-VN')+' VNĐ';function save(){localStorage.setItem(key,JSON.stringify(rows));render()}const C128_PATTERNS=["212222", "222122", "222221", "121223", "121322", "131222", "122213", "122312", "132212", "221213", "221312", "231212", "112232", "122132", "122231", "113222", "123122", "123221", "223211", "221132", "221231", "213212", "223112", "312131", "311222", "321122", "321221", "312212", "322112", "322211", "212123", "212321", "232121", "111323", "131123", "131321", "112313", "132113", "132311", "211313", "231113", "231311", "112133", "112331", "132131", "113123", "113321", "133121", "313121", "211331", "231131", "213113", "213311", "213131", "311123", "311321", "331121", "312113", "312311", "332111", "314111", "221411", "431111", "111224", "111422", "121124", "121421", "141122", "141221", "112214", "112412", "122114", "122411", "142112", "142211", "241211", "221114", "413111", "241112", "134111", "111242", "121142", "121241", "114212", "124112", "124211", "411212", "421112", "421211", "212141", "214121", "412121", "111143", "111341", "131141", "114113", "114311", "411113", "411311", "113141", "114131", "311141", "411131", "211412", "211214", "211232", "2331112"];
function barcode128(value){
 if(!/^\d{15}$/.test(value))return '';
 // Code 128 subset C for 14 digits, switch to subset B for last digit.
 const symbols=[105];for(let i=0;i<14;i+=2)symbols.push(Number(value.slice(i,i+2)));
 symbols.push(100,value.charCodeAt(14)-32);
 let sum=symbols[0];for(let i=1;i<symbols.length;i++)sum+=i*symbols[i];
 symbols.push(sum%103,106);
 let x=10,rects='';for(const symbol of symbols){const p=C128_PATTERNS[symbol];for(let i=0;i<p.length;i++){let w=Number(p[i]);if(i%2===0)rects+=`<rect x="${x}" y="0" width="${w}" height="38"/>`;x+=w;}}
 return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${x+10} 38" preserveAspectRatio="none" role="img" aria-label="Mã vạch Code 128 của IMEI ${value}"><g fill="#111">${rects}</g></svg>`;
}
function editRow(i){editingIndex=i;page=Math.floor(i/2);render();const field=document.querySelector(`input[data-field="imei"][data-index="${i}"]`);if(field){field.focus();field.select();}}
function editInputs(i,r){return `<tr class="editing"><td>${i+1}</td><td><input data-index="${i}" data-field="name" value="${esc(r.name)}"></td><td><input data-index="${i}" data-field="detail" value="${esc(r.detail)}"></td><td><input data-index="${i}" data-field="imei" inputmode="numeric" value="${esc(r.imei)}" placeholder="IMEI (có thể để trống)"></td><td><input data-index="${i}" data-field="price" inputmode="numeric" value="${esc(String(r.price))}"></td><td><button data-save="${i}">Lưu</button> <button class="secondary" data-cancel="${i}">Hủy</button></td></tr>`;}
function labelHTML(r){return `<div class="print-tag"><div class="pt-name">${esc(r.name)}</div><div class="pt-detail">${esc(r.detail)}</div>${r.imei?`<div class="pt-bar">${barcode128(r.imei)}</div><div class="pt-imei">${esc(r.imei)}</div>`:''}<div class="pt-price">${fmt(r.price)}</div></div>`}
function scalePreviews(){document.querySelectorAll('.label-slot').forEach(slot=>{const inner=slot.querySelector('.label-scale');if(!inner)return;const natural=inner.offsetWidth;const scale=slot.clientWidth/(natural||132.283);inner.style.transform=`scale(${scale})`;inner.style.setProperty('--last-scale',String(scale));});}
window.addEventListener('resize',scalePreviews);
let page=0;
function render(){$('count').textContent=rows.length;$('rows').innerHTML=rows.map((r,i)=>i===editingIndex?editInputs(i,r):`<tr><td>${i+1}</td><td>${esc(r.name)}</td><td>${esc(r.detail)}</td><td>${esc(r.imei)||'—'}</td><td>${fmt(r.price)}</td><td><button class="secondary" data-edit="${i}">Sửa</button> <button class="secondary" data-duplicate="${i}" title="Sao chép tem, để trống IMEI">Nhân bản</button> <button class="danger" data-remove="${i}">Xóa</button></td></tr>`).join('');showPair();}
function preparePrint(){$('printSheet').innerHTML=rows.map(labelHTML).join('')}
window.addEventListener('beforeprint',preparePrint);
function reveal(){
 const el=$('rows').children[page*2];
 if(el)el.scrollIntoView({block:'nearest'});
}
function showPair(){
 const n=rows.length,pairs=Math.ceil(n/2);
 page=Math.max(0,Math.min(page,pairs-1));
 $('meta').textContent=pairs+' hàng · '+rows.filter(x=>x.imei).length+' tem có IMEI';
 $('range').textContent=n?'Hàng '+(page+1)+' / '+pairs:'Chưa có tem';
 $('empty').hidden=n>0;
 $('printText').textContent=n?'In '+n+' tem':'In tem';
 $('prev').disabled=page===0;$('next').disabled=page+1>=pairs;
 for(const id of ['printDirect','clear','csv','export'])$(id).disabled=!n;
 $('preview').innerHTML=[page*2,page*2+1].map(i=>rows[i]?'<div><small>Tem '+(i+1)+'</small><div class="label-slot"><div class="label-scale">'+labelHTML(rows[i])+'</div></div></div>':'<div><small>Tem '+(i+1)+'</small><div class="label-slot blank">Trống</div></div>').join('');
 [...$('rows').children].forEach((tr,i)=>tr.classList.toggle('shown',Math.floor(i/2)===page));
 requestAnimationFrame(scalePreviews)
}
$('prev').onclick=()=>{page--;showPair();reveal()};
$('next').onclick=()=>{page++;showPair();reveal()};
$('rows').addEventListener('click',e=>{
 const tr=e.target.closest('tr');if(!tr||e.target.closest('button,input'))return;
 page=Math.floor(tr.sectionRowIndex/2);showPair()
});
new ResizeObserver(scalePreviews).observe($('preview'));
$('price').addEventListener('input',e=>{
 const el=e.target,v=el.value.replace(/\D/g,''),tail=el.value.slice(el.selectionStart).replace(/\D/g,'').length;
 el.value=v?Number(v).toLocaleString('vi-VN'):'';
 let pos=el.value.length,k=0;while(pos&&k<tail)if(/\d/.test(el.value[--pos]))k++;
 el.setSelectionRange(pos,pos)
});
function add(r){if(r.imei && !/^\d{15}$/.test(r.imei)){alert('Nếu nhập IMEI, vui lòng nhập đủ 15 chữ số hoặc để trống');return}if(!r.name||!Number.isFinite(r.price)||r.price<=0){alert('Nhập tên máy và giá bán hợp lệ');return}rows.push(r);page=Math.floor((rows.length-1)/2);save();reveal();return true}$('add').onclick=()=>{let price=Number($('price').value.replace(/[^0-9]/g,''));if(add({name:$('name').value.trim(),detail:[$('version').value.trim(),$('accessory').value.trim()].filter(Boolean).join(' - '),imei:$('imei').value.trim(),price}))$('imei').value=''};$('clear').onclick=()=>{if(confirm('Xóa tất cả tem đang chọn?')){rows=[];editingIndex=-1;save()}};$('rows').onclick=e=>{const duplicate=e.target.closest('[data-duplicate]');if(duplicate){const i=Number(duplicate.dataset.duplicate);const original=rows[i];if(!original)return;rows.splice(i+1,0,{...original,imei:''});save();editRow(i+1);return}const edit=e.target.closest('[data-edit]');if(edit){editRow(Number(edit.dataset.edit));return}
const cancel=e.target.closest('[data-cancel]');if(cancel){editingIndex=-1;render();return}
const saveButton=e.target.closest('[data-save]');if(saveButton){const i=Number(saveButton.dataset.save);if(!rows[i])return;const read=f=>document.querySelector(`input[data-index="${i}"][data-field="${f}"]`)?.value.trim()||'';const imei=read('imei'),name=read('name'),detail=read('detail'),price=Number(read('price').replace(/[^0-9]/g,''));if(imei&&!/^\d{15}$/.test(imei)){alert('IMEI phải đủ 15 số hoặc để trống');return}if(!name||!Number.isFinite(price)||price<=0){alert('Nhập tên máy và giá bán hợp lệ');return}rows[i]={name,detail,imei,price};editingIndex=-1;save();return}
const b=e.target.closest('[data-remove]');if(b){const i=Number(b.dataset.remove);rows.splice(i,1);if(editingIndex===i)editingIndex=-1;else if(editingIndex>i)editingIndex--;save()}};
const encoder=new TextEncoder();const xml=s=>String(s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&apos;'}[c]));function cell(ref,v){return `<c r="${ref}" t="inlineStr"><is><t>${xml(v)}</t></is></c>`}function xlsxXml(){let data=[['Tên máy','Phiên bản - Phụ kiện','IMEI','Giá bán'],...rows.map(r=>[r.name,r.detail,r.imei,fmt(r.price)])];return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><cols><col min="1" max="1" width="27" customWidth="1"/><col min="2" max="2" width="30" customWidth="1"/><col min="3" max="3" width="22" customWidth="1"/><col min="4" max="4" width="20" customWidth="1"/></cols><sheetData>${data.map((r,i)=>`<row r="${i+1}">${r.map((v,j)=>cell(String.fromCharCode(65+j)+(i+1),v)).join('')}</row>`).join('')}</sheetData></worksheet>`}const entries={'[Content_Types].xml':'<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>','_rels/.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>','xl/workbook.xml':'<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Tem dien thoai" sheetId="1" r:id="rId1"/></sheets></workbook>','xl/_rels/workbook.xml.rels':'<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>','xl/worksheets/sheet1.xml':null};let crcTable=Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});function crc32(bytes){let c=0xffffffff;for(const b of bytes)c=crcTable[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0}function u16(n){return[n&255,(n>>>8)&255]}function u32(n){return[n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255]}function zip(files){let parts=[],central=[],offset=0;for(const [path,value] of Object.entries(files)){let name=encoder.encode(path),body=encoder.encode(value),crc=crc32(body),local=new Uint8Array([...u32(0x04034b50),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(body.length),...u32(body.length),...u16(name.length),...u16(0),...name]);parts.push(local,body);central.push(new Uint8Array([...u32(0x02014b50),...u16(20),...u16(20),...u16(0),...u16(0),...u16(0),...u16(0),...u32(crc),...u32(body.length),...u32(body.length),...u16(name.length),...u16(0),...u16(0),...u16(0),...u16(0),...u32(0),...u32(offset),...name]));offset+=local.length+body.length}let cd=central.reduce((n,a)=>n+a.length,0);return new Blob([...parts,...central,new Uint8Array([...u32(0x06054b50),...u16(0),...u16(0),...u16(central.length),...u16(central.length),...u32(cd),...u32(offset),...u16(0)])],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}function download(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000)}$('export').onclick=()=>{if(!rows.length)return alert('Thêm ít nhất một tem');entries['xl/worksheets/sheet1.xml']=xlsxXml();download(zip(entries),'Siêu_Di_Động_Tem_35x22_Label_Expert.xlsx')};$('csv').onclick=()=>{if(!rows.length)return alert('Thêm ít nhất một tem');let csv=[['Tên máy','Phiên bản - Phụ kiện','IMEI','Giá bán'],...rows.map(r=>[r.name,r.detail,r.imei,fmt(r.price)])].map(r=>r.map(s=>'"'+String(s).replace(/"/g,'""')+'"').join(',')).join('\r\n');download(new Blob(['\ufeff'+csv],{type:'text/csv;charset=utf-8'}),'Tem_35x22.csv')};try{
const imported=JSON.parse(localStorage.getItem('sdd_label_print_import_v1')||'null');
if(Array.isArray(imported)&&imported.length){
  imported.forEach(r=>{if(r&&String(r.name||'').trim()&&Number(r.price)>0)rows.push({name:String(r.name).trim(),detail:String(r.detail||''),imei:/^\d{15}$/.test(String(r.imei||''))?String(r.imei):'',price:Number(r.price)});});
  localStorage.removeItem('sdd_label_print_import_v1');
  localStorage.setItem(key,JSON.stringify(rows));
}
}catch(e){console.warn('Không nhập được dữ liệu tem máy cũ',e)}
const picker=$('usedPicker');let usedItems=[];let selectedUsed=new Set();
function usedPrice(v){if(typeof v==='number')return v;return Number(String(v||'').replace(/[^0-9]/g,''))||0}
function usedToLabel(x){const name=String(x.name||'').trim();const detail=[x.memory,x.accessories].map(v=>String(v||'').trim()).filter(Boolean).join(' - ');const raw=String(x.imei||'').replace(/\D/g,'');return {name,detail,imei:/^\d{15}$/.test(raw)?raw:'',price:usedPrice(x.price)}}
function renderUsedPicker(){const q=$('usedSearch').value.trim().toLocaleLowerCase('vi');const matches=usedItems.map((x,i)=>({x,i})).filter(({x})=>[x.name,x.memory,x.imei,x.color,x.brand].some(v=>String(v||'').toLocaleLowerCase('vi').includes(q)));$('usedPickerRows').innerHTML=matches.length?matches.map(({x,i})=>`<label class="pickrow"><input type="checkbox" data-used-index="${i}" ${selectedUsed.has(i)?'checked':''}><span><b>${esc(x.name||'Không tên')}</b><small>${esc([x.memory,x.color,x.imei?('IMEI: '+x.imei):'',usedPrice(x.price).toLocaleString('vi-VN')+'đ'].filter(Boolean).join(' · '))}</small></span></label>`).join(''):'<p class="note">Không tìm thấy máy phù hợp.</p>';$('usedPickerStatus').textContent=`${usedItems.length} máy còn hàng · Đã chọn ${selectedUsed.size} máy`}
$('importUsed').addEventListener('click',async()=>{picker.classList.add('open');$('usedPickerStatus').textContent='Đang tải danh sách máy cũ...';$('usedPickerRows').innerHTML='';selectedUsed.clear();$('usedSearch').value='';try{const r=await fetch('/api/admin/used-products?ts='+Date.now(),{credentials:'same-origin',cache:'no-store'});const d=await r.json();if(!r.ok||!Array.isArray(d.items))throw new Error(d.error||'Không lấy được dữ liệu. Vui lòng đăng nhập trang quản trị.');usedItems=d.items.filter(x=>x&&x.status!=='sold'&&x.source!=='iphone_sheet'&&!String(x.id||'').startsWith('iphone-sheet-'));renderUsedPicker()}catch(e){$('usedPickerStatus').textContent='Lỗi: '+e.message}});
$('usedSearch').addEventListener('input',renderUsedPicker);
$('usedPickerRows').addEventListener('change',e=>{const el=e.target.closest('[data-used-index]');if(!el)return;const i=Number(el.dataset.usedIndex);if(el.checked)selectedUsed.add(i);else selectedUsed.delete(i);renderUsedPicker()});
$('usedClose').addEventListener('click',()=>picker.classList.remove('open'));
picker.addEventListener('click',e=>{if(e.target===picker)picker.classList.remove('open')});
$('usedAddSelected').addEventListener('click',()=>{const items=[...selectedUsed].map(i=>usedToLabel(usedItems[i])).filter(x=>x.name&&x.price>0);if(!items.length){$('usedPickerStatus').textContent='Chọn ít nhất một máy có tên và giá bán hợp lệ.';return}rows.push(...items);save();picker.classList.remove('open');$('message').textContent=`Đã thêm ${items.length} máy cũ vào danh sách in.`});

// KiotViet: preview serials before adding labels. No fabricated IMEIs.
const kiotPicker=$('kiotPicker');
let kiotItems=[],kiotSelected=new Set(),kiotExpanded=new Set(),kiotSerialCache=new Map(),kiotSerialSelected=new Map();
function shortKiotName(value){
 let s=String(value||'').trim().replace(/\s*\([^)]*\)/g,'').split(/\s+-\s+/)[0].trim();
 return s||String(value||'').trim();
}
function kiotDetail(v){const attrs=Array.isArray(v.attributes)?v.attributes:[];return attrs.map(a=>String(a.value||'').trim()).filter(Boolean).join(' - ')}
function kiotKey(x){return String(x.productId||x.code)}
function kiotSerialSection(x){
 const key=kiotKey(x),cached=kiotSerialCache.get(key);
 if(!cached)return '<div class="kiot-serial-status">Đang kiểm tra IMEI tồn kho...</div>';
 if(cached.error)return `<div class="kiot-serial-status error">Lỗi: ${esc(cached.error)}. Có thể thêm tem không IMEI.</div>`;
 if(!cached.imeis.length)return `<div class="kiot-serial-status">${esc(cached.warning||'Không tìm thấy IMEI tồn kho. Có thể thêm tem không IMEI.')}</div>`;
 const chosen=kiotSerialSelected.get(key)||new Set(cached.imeis);
 return `<div class="kiot-serial-status">IMEI còn hàng (${cached.imeis.length}) · Đã chọn ${chosen.size}
 <button type="button" class="secondary kiot-select-all" data-serial-all="${esc(key)}">Chọn tất cả</button>
 <button type="button" class="secondary kiot-select-none" data-serial-none="${esc(key)}">Bỏ chọn</button></div>
 <div class="kiot-serial-list">${cached.imeis.map(v=>`<label class="kiot-serial-row"><input type="checkbox" data-serial-key="${esc(key)}" data-serial="${esc(v)}" ${chosen.has(v)?'checked':''}><span>${esc(v)}</span></label>`).join('')}</div>`;
}
function renderKiot(){
 const q=$('kiotSearch').value.trim().toLocaleLowerCase('vi');
 const matches=kiotItems.map((x,i)=>({x,i})).filter(({x})=>[x.name,x.fullName,x.code,x.detail,x.category].some(v=>String(v||'').toLocaleLowerCase('vi').includes(q)));
 $('kiotRows').innerHTML=matches.length?matches.slice(0,250).map(({x,i})=>`<div class="kiot-product">
 <div class="kiot-product-main"><label class="kiot-check"><input type="checkbox" data-kiot-index="${i}" ${kiotSelected.has(i)?'checked':''}></label>
 <div class="kiot-product-info"><b>${esc(x.name)}</b><small>${esc([x.code,x.detail,Number(x.price).toLocaleString('vi-VN')+'đ','Tồn: '+x.stock].filter(Boolean).join(' · '))}</small></div>
 <button type="button" class="secondary" data-kiot-expand="${i}">${kiotExpanded.has(i)?'Thu gọn':'Xem IMEI / chi tiết'}</button></div>
 ${kiotExpanded.has(i)?`<div class="kiot-details"><div class="kiot-details-grid"><div><small>Tên sản phẩm KiotViet</small><strong>${esc(x.fullName)}</strong></div><div><small>Mã hàng</small><strong>${esc(x.code||'—')}</strong></div><div><small>Phiên bản / màu</small><strong>${esc(x.detail||'—')}</strong></div><div><small>Giá bán</small><strong>${Number(x.price).toLocaleString('vi-VN')}đ</strong></div><div><small>Tồn kho</small><strong>${x.stock}</strong></div></div>${kiotSerialSection(x)}</div>`:''}</div>`).join(''):'<p class="note">Không tìm thấy sản phẩm phù hợp.</p>';
 $('kiotStatus').textContent=`${kiotItems.length} phiên bản còn hàng · Đã chọn ${kiotSelected.size}`+(matches.length>250?' · Hiển thị 250 kết quả đầu, hãy tìm kiếm để lọc':'');
}
async function loadKiotSerials(x){
 const key=kiotKey(x);
 if(kiotSerialCache.has(key))return;
 try{
  if(!x.productId)throw new Error('Sản phẩm không có productId');
  const r=await fetch('/api/admin/kiot-serials?productId='+encodeURIComponent(x.productId),{credentials:'same-origin',cache:'no-store'});
  const data=await r.json();
  if(!r.ok)throw new Error(data.error||`HTTP ${r.status}`);
  const imeis=[...new Set((Array.isArray(data.imeis)?data.imeis:[]).map(String).filter(v=>/^\d{15}$/.test(v)))];
  kiotSerialCache.set(key,{imeis,warning:data.warning||''});
  kiotSerialSelected.set(key,new Set(imeis));
 }catch(e){kiotSerialCache.set(key,{error:e.message,imeis:[]})}
 renderKiot();
}
$('importKiot').addEventListener('click',async()=>{
 kiotPicker.classList.add('open');$('kiotStatus').textContent='Đang tải sản phẩm KiotViet...';$('kiotRows').innerHTML='';
 kiotSelected.clear();kiotExpanded.clear();kiotSerialCache.clear();kiotSerialSelected.clear();$('kiotSearch').value='';
 try{
  const response=await fetch('/api/products',{credentials:'same-origin'});
  const data=await response.json();
  if(!response.ok||!Array.isArray(data.products))throw new Error(data.error||'Không tải được danh sách sản phẩm');
  kiotItems=[];
  for(const p of data.products){
   const vs=Array.isArray(p.variants)&&p.variants.length?p.variants:[p];
   for(const v of vs){
    const stock=Number(v.onHand||0),price=Number(v.price??p.basePrice??0);
    if(stock<=0||price<=0)continue;
    kiotItems.push({name:shortKiotName(v.name||p.name),fullName:String(v.name||p.name||''),code:String(v.code||p.code||''),productId:Number(v.id||p.id||0),detail:kiotDetail(v)||kiotDetail(p),category:p.categoryName||'',price,stock});
   }
  }
  renderKiot();
 }catch(error){$('kiotStatus').textContent='Lỗi: '+error.message}
});
$('kiotSearch').addEventListener('input',renderKiot);
$('kiotRows').addEventListener('change',e=>{
 const el=e.target;
 if(el.matches('[data-kiot-index]')){
  const i=Number(el.dataset.kiotIndex);if(el.checked)kiotSelected.add(i);else kiotSelected.delete(i);
 }else if(el.matches('[data-serial-key]')){
  const key=el.dataset.serialKey,selected=kiotSerialSelected.get(key)||new Set();
  if(el.checked)selected.add(el.dataset.serial);else selected.delete(el.dataset.serial);
  kiotSerialSelected.set(key,selected);
 }
 renderKiot();
});
$('kiotRows').addEventListener('click',async e=>{
 const toggle=e.target.closest('[data-kiot-expand]');
 if(toggle){
  const i=Number(toggle.dataset.kiotExpand),x=kiotItems[i];
  if(kiotExpanded.has(i))kiotExpanded.delete(i);else{kiotExpanded.add(i);kiotSelected.add(i)}
  renderKiot();if(kiotExpanded.has(i))await loadKiotSerials(x);return;
 }
 const all=e.target.closest('[data-serial-all]'),none=e.target.closest('[data-serial-none]');
 if(all||none){
  const key=(all||none).dataset[all?'serialAll':'serialNone'],data=kiotSerialCache.get(key);
  kiotSerialSelected.set(key,new Set(all?(data?.imeis||[]):[]));renderKiot();
 }
});
$('kiotClose').addEventListener('click',()=>kiotPicker.classList.remove('open'));
kiotPicker.addEventListener('click',e=>{if(e.target===kiotPicker)kiotPicker.classList.remove('open')});
$('kiotAdd').addEventListener('click',async()=>{
 const items=[...kiotSelected].map(i=>kiotItems[i]).filter(Boolean);
 if(!items.length){$('kiotStatus').textContent='Hãy chọn ít nhất một sản phẩm';return}
 const btn=$('kiotAdd');btn.disabled=true;btn.textContent='Đang lấy IMEI...';
 let count=0,missing=0,skipped=0;const errors=[];
 try{
  for(const x of items){
   const key=kiotKey(x);if(!kiotSerialCache.has(key))await loadKiotSerials(x);
   const data=kiotSerialCache.get(key)||{imeis:[]};
   const serials=(data.imeis||[]).filter(v=>(kiotSerialSelected.get(key)||new Set(data.imeis)).has(v));
   if(serials.length){for(const imei of serials){rows.push({name:x.name,detail:x.detail,imei,price:x.price});count++}}
   else if(data.imeis?.length){skipped++}
   else{rows.push({name:x.name,detail:x.detail,imei:'',price:x.price});missing++;if(data.error)errors.push(x.code+': '+data.error)}
  }
  save();kiotPicker.classList.remove('open');
  $('message').textContent=`Đã thêm ${count} tem có IMEI, ${missing} tem không IMEI.`+(skipped?` Bỏ qua ${skipped} sản phẩm vì chưa chọn IMEI.`:'')+(errors.length?' Lỗi: '+errors.join('; '):'');
 }finally{btn.disabled=false;btn.textContent='Thêm IMEI đã chọn vào danh sách in'}
});


$('printDirect').addEventListener('click',()=>{
if(!rows.length){alert('Chưa có tem để in');return}
preparePrint();
window.print();
});
render()})();