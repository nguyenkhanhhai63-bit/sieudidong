import { redisCommand } from "./redis.js";

export const USED_SHEET_ID="1XXVLikPffW1E_Wd6Rbg5qZCeL3neBEXXQqZg4vK6Sjw";
export const USED_SHEET_GID="1593814067";
export const DEFAULT_USED_SHEET_URL=`https://docs.google.com/spreadsheets/d/${USED_SHEET_ID}/edit?gid=${USED_SHEET_GID}#gid=${USED_SHEET_GID}`;
const SETTINGS_KEY="used:sheet:settings:v1";
const CACHE_KEY="used:sheet:cache:v5";
const CACHE_SECONDS=120;
const LAST_GOOD_KEY="used:sheet:last-good:v1";

function txt(v,max=500){return String(v??"").replace(/[<>]/g,"").trim().slice(0,max)}
function digits(v){
  const raw=String(v??"").trim();
  if(!raw) return 0;
  const negative=/^-/.test(raw);
  const onlyDigits=raw.replace(/\D/g,"");
  if(!onlyDigits) return 0;
  const n=Number(onlyDigits);
  return Number.isFinite(n)?Math.round(negative?-n:n):0;
}
function norm(v){return txt(v,300).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/\s+/g," ")}
function parseCsv(csv=""){
  const rows=[];let row=[],cell="",quoted=false;
  for(let i=0;i<csv.length;i++){
    const c=csv[i];
    if(quoted){
      if(c==='"' && csv[i+1]==='"'){cell+='"';i++;}
      else if(c==='"') quoted=false;
      else cell+=c;
    }else{
      if(c==='"') quoted=true;
      else if(c===','){row.push(cell);cell="";}
      else if(c==='\n'){row.push(cell);rows.push(row);row=[];cell="";}
      else if(c!=='\r') cell+=c;
    }
  }
  if(cell.length||row.length){row.push(cell);rows.push(row)}
  return rows;
}
function statusOf(v){
  const s=norm(v);
  if(s.includes("da ban")||s.includes("sold")) return "sold";
  return "available";
}
function idPart(v){return txt(v,100).replace(/[^a-zA-Z0-9_-]+/g,"_").replace(/^_+|_+$/g,"")}
function headerIndex(header=[]){
  const map={};
  header.forEach((value,index)=>{const k=norm(value);if(k && map[k]===undefined)map[k]=index});
  return map;
}
function col(map,row,names=[],fallback=-1){
  for(const name of names){
    const i=map[norm(name)];
    if(i!==undefined) return row[i];
  }
  return fallback>=0?row[fallback]:"";
}
function rowToItem(r,index,map={}){
  // New Sheet layout (2026-09):
  // STT | TÊN MÁY | HÃNG | MÀU | ROM | PHỤ KIỆN | TÌNH TRẠNG | DUNG LƯỢNG | IMEI |
  // GIÁ NHẬP | GIÁ BÁN | LỢI NHUẬN | NGÀY NHẬP | NGÀY BÁN | BẢO HÀNH | TRẠNG THÁI
  // Header based lookup keeps syncing even if columns are moved later.
  const stt=txt(col(map,r,["stt"],0),30);
  const name=txt(col(map,r,["tên máy","ten may"],1),140);
  const brand=txt(col(map,r,["hãng","hang"],2),60);
  if(!name) return null;

  const color=txt(col(map,r,["màu","mau"],3),60);
  const rom=txt(col(map,r,["rom"],-1),80);
  const accessories=txt(col(map,r,["phụ kiện","phu kien"],9),240);
  const condition=txt(col(map,r,["tình trạng","tinh trang","ngoại hình","ngoai hinh"],3),100);
  const note=txt(col(map,r,["ghi chú","ghi chu"],-1),900);
  const memory=txt(col(map,r,["dung lượng","dung luong","bộ nhớ","bo nho"],4),60);
  const imei=txt(col(map,r,["imei"],5),80);
  const costPrice=digits(col(map,r,["giá nhập","gia nhap"],6));
  const price=digits(col(map,r,["giá bán","gia ban"],7));
  const profit=digits(col(map,r,["lợi nhuận","loi nhuan"],8));
  const dateIn=txt(col(map,r,["ngày nhập","ngay nhap"],10),40);
  const dateSold=txt(col(map,r,["ngày bán","ngay ban"],11),40);
  const warranty=txt(col(map,r,["bảo hành","bao hanh"],12),140);
  const status=statusOf(col(map,r,["trạng thái","trang thai"],13));

  return {
    id:`sheet_${idPart(imei||stt||String(index+1))}_${index+1}`,
    source:"sheet",sheetRow:index+2,stt,name,brand,color,rom,condition,note,memory,imei,
    costPrice,price,profit,accessories,dateIn,dateSold,warranty,status,
    battery:"",imageAssets:[],images:[],updatedAt:new Date().toISOString()
  };
}

function parseSheetUrl(input){
  let raw=String(input||"").trim();
  if(!raw) throw new Error("Vui lòng nhập link Google Sheet");
  if(!/^https?:\/\//i.test(raw)) raw="https://"+raw;
  let u;
  try{u=new URL(raw)}catch(_){throw new Error("Link Google Sheet không hợp lệ")}
  if(!/(^|\.)docs\.google\.com$/i.test(u.hostname)) throw new Error("Link phải là Google Sheets trên docs.google.com");
  const published=u.pathname.match(/^\/spreadsheets\/d\/e\/([A-Za-z0-9_-]+)\/pub\/?$/);
  if(published){
    const gid=u.searchParams.get("gid")||"";
    if(gid&&!/^\d+$/.test(gid))throw new Error("GID không hợp lệ");
    const url=new URL(`https://docs.google.com/spreadsheets/d/e/${published[1]}/pub`);
    if(gid){url.searchParams.set("gid",gid);url.searchParams.set("single","true")}
    url.searchParams.set("output","csv");
    return {id:published[1],gid:gid||"0",url:url.toString(),published:true};
  }
  const m=u.pathname.match(/\/spreadsheets\/d\/([^/]+)/i);
  if(!m?.[1]) throw new Error("Không tìm thấy mã Google Sheet trong link");
  const id=m[1];
  let gid=u.searchParams.get("gid")||"";
  if(!gid && u.hash){const hm=u.hash.match(/(?:^#|[?&])gid=(\d+)/i);if(hm)gid=hm[1]}
  if(!gid) gid="0";
  if(!/^\d+$/.test(gid)) throw new Error("GID của trang tính không hợp lệ");
  const url=`https://docs.google.com/spreadsheets/d/${id}/edit?gid=${gid}#gid=${gid}`;
  return {id,gid,url};
}

export async function getUsedSheetConfig(){
  try{
    const raw=await redisCommand(["GET",SETTINGS_KEY]);
    if(raw){
      const d=JSON.parse(raw);
      if(d?.id && d?.gid!=null){
        return {id:String(d.id),gid:String(d.gid),url:String(d.url||`https://docs.google.com/spreadsheets/d/${d.id}/edit?gid=${d.gid}#gid=${d.gid}`),published:d.published===true,custom:true,updatedAt:d.updatedAt||""};
      }
    }
  }catch(_){}
  return {id:USED_SHEET_ID,gid:USED_SHEET_GID,url:DEFAULT_USED_SHEET_URL,custom:false,updatedAt:""};
}

export async function saveUsedSheetConfig(url){
  const cfg=parseSheetUrl(url);
  const data={...cfg,updatedAt:new Date().toISOString()};
  const sheet=await downloadSheet(cfg);
  await redisCommand(["SET",SETTINGS_KEY,JSON.stringify(data)]);
  await writeCache(sheet);
  return {...data,custom:true,count:sheet.items.length};
}

async function readCache(){
  try{const raw=await redisCommand(["GET",CACHE_KEY]);const d=raw?JSON.parse(raw):null;return d&&Array.isArray(d.items)?d:null}catch(_){return null}
}
async function writeCache(data){
  try{await redisCommand(["SET",CACHE_KEY,JSON.stringify(data),"EX",String(CACHE_SECONDS)]);await redisCommand(["SET",LAST_GOOD_KEY,JSON.stringify(data)])}catch(_){}
}
async function downloadSheet(cfg){
  const base=`https://docs.google.com/spreadsheets/d/${cfg.id}`;
  const gid=encodeURIComponent(cfg.gid);
  const errors=[];
  for(const url of (cfg.published?[parseSheetUrl(cfg.url).url]:[`${base}/export?format=csv&gid=${gid}`,`${base}/gviz/tq?tqx=out:csv&gid=${gid}`])){
    try{
      const r=await fetch(url,{signal:AbortSignal.timeout(6500),headers:{"User-Agent":"Mozilla/5.0 SieuDiDong/1.0"}});
      if(!r.ok)throw new Error(`Google Sheet trả HTTP ${r.status}`);
      const csv=await r.text();
      if(!csv || /<!doctype html|<html/i.test(csv))throw new Error("Google Sheet chưa cho phép đọc dữ liệu");
      const table=parseCsv(csv.replace(/^\uFEFF/,""));
      const h=table.slice(0,20).findIndex(row=>{const keys=row.map(norm);return keys.includes("ten may")&&keys.includes("gia ban")});
      if(h<0)throw new Error("Không tìm thấy cột TÊN MÁY và GIÁ BÁN. Kiểm tra GID và tiêu đề bảng.");
      const map=headerIndex(table[h]);
      const items=table.slice(h+1).map((row,index)=>rowToItem(row,index+h,map)).filter(Boolean).slice(0,1000);
      return {ok:true,items,fetchedAt:new Date().toISOString(),sheetId:cfg.id,gid:cfg.gid,sheetUrl:cfg.url};
    }catch(e){errors.push(e?.message||"Lỗi đọc dữ liệu")}
  }
  throw new Error([...new Set(errors)].join("; "));
}
export async function fetchUsedSheet({force=false}={}){
  const cfg=await getUsedSheetConfig();
  const matches=c=>c&&String(c.sheetId)===cfg.id&&String(c.gid)===cfg.gid;
  if(!force){const c=await readCache();if(matches(c))return {...c,cached:true};}
  try{
    const data=await downloadSheet(cfg);
    await writeCache(data);
    return {...data,cached:false};
  }catch(error){
    let c=await readCache();
    if(!matches(c)){try{c=JSON.parse(await redisCommand(["GET",LAST_GOOD_KEY])||"null")}catch(_){c=null}}
    if(matches(c))return {...c,cached:true,warning:error?.message||"Không tải được Google Sheet"};
    throw error;
  }
}

function imageList(x={}){
  const assets=Array.isArray(x.imageAssets)?x.imageAssets.map(a=>a?.url):[];
  const legacy=Array.isArray(x.images)?x.images:[];
  return [...new Set([...assets,...legacy].map(v=>String(v||"").trim()).filter(Boolean))].slice(0,8);
}
function exactKeysOf(x={}){
  const imei=norm(x.imei), name=norm(x.name), memory=norm(x.memory), id=norm(x.id);
  const keys=[];
  if(imei){
    // Prefer a more specific key because some stores only enter the last 4 IMEI digits.
    keys.push(`i:${imei}|${name}|${memory}`);
    // Backward compatibility with overlays created by older versions.
    keys.push(`i:${imei}`);
  }
  if(id) keys.push(`id:${id}`);
  return keys.filter(Boolean);
}
function fallbackPhotoKey(x={}){
  const name=norm(x.name), memory=norm(x.memory), color=norm(x.color);
  if(!name) return "";
  return `n:${name}|${memory}|${color}`;
}
export function mergeSheetWithOverlays(sheetItems=[],overlays=[]){
  const exactMap=new Map();
  const fallbackPhotoMap=new Map();
  for(const x of Array.isArray(overlays)?overlays:[]){
    for(const k of exactKeysOf(x)) if(k&&!exactMap.has(k)) exactMap.set(k,x);
    if(imageList(x).length){
      const fk=fallbackPhotoKey(x);
      if(fk && !fallbackPhotoMap.has(fk)) fallbackPhotoMap.set(fk,x);
    }
  }
  const usedIds=new Set();
  return (Array.isArray(sheetItems)?sheetItems:[]).map(s=>{
    let o=null;
    for(const k of exactKeysOf(s)){if(exactMap.has(k)){o=exactMap.get(k);break}}
    let id=o?.id ? String(o.id) : String(s.id);
    if(usedIds.has(id)) id=String(s.id);
    usedIds.add(id);

    if(o){
      const imageAssets=Array.isArray(o.imageAssets)?o.imageAssets:[];
      const images=imageList(o);
      return {...s,
        id,
        // Sheet is the source of truth for color/ROM/condition. Redis only augments photos, battery and optional note.
        color:txt(s.color,60),rom:txt(s.rom,80),battery:txt(o.battery,100),note:txt(o.note,900)||txt(s.note,900),
        imageAssets,images,
        createdAt:txt(o.createdAt,40),updatedAt:txt(o.updatedAt,40)||s.updatedAt
      };
    }

    // No exact overlay for this physical unit: keep its own unique ID, note & condition;
    // only borrow reference images if another overlay matches exact same name + memory + color.
    const fb=fallbackPhotoMap.get(fallbackPhotoKey(s)) || null;
    const images=fb ? imageList(fb) : [];
    return {...s,
      id,
      color:txt(s.color,60),rom:txt(s.rom,80),battery:"",note:txt(s.note,900),
      imageAssets:[],images,
      createdAt:"",updatedAt:s.updatedAt
    };
  });
}
