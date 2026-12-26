/* V786: iPhone card uses native Android renderer; live KiotViet name is cleaned to remove variant attributes from product title. */
window.__SDD_IPHONE_NATIVE_V774__=true;
let sddWarrantyPending=false;

/* V71 - Link Zalo tư vấn.
   Thay link bên dưới bằng link Zalo của shop/nhân viên, ví dụ:
   https://zalo.me/84901234567
*/
const SIEUDIDONG_ZALO_URL = "https://zalo.me/0353105423";

function initZaloConsultButton(){
  const btn = document.getElementById("zaloConsultBtn");
  if (!btn) return;
  btn.href = SIEUDIDONG_ZALO_URL;
}
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initZaloConsultButton);
} else {
  initZaloConsultButton();
}

const grid = document.getElementById("productGrid");
const searchInput = document.getElementById("searchInput");
const clearSearch = document.getElementById("clearSearch");
const onlyStock = { checked: false, addEventListener: ()=>{} };
const updatedAt = document.getElementById("updatedAt");
const summary = document.getElementById("summary");
const categoryFilters = document.getElementById("categoryFilters");

const inlineProductDetail = document.getElementById("inlineProductDetail");


const ANALYTICS_VISITOR_KEY="sdd-analytics-visitor-v2";
function analyticsVisitorId(){
  try{
    const cookieName="sdd_vid";
    const cookieMatch=document.cookie.match(new RegExp("(?:^|; )"+cookieName+"=([^;]+)"));
    let id=localStorage.getItem(ANALYTICS_VISITOR_KEY) || (cookieMatch ? decodeURIComponent(cookieMatch[1]) : "");
    if(!/^[A-Za-z0-9_-]{8,80}$/.test(id)){
      id="v_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,14);
    }
    localStorage.setItem(ANALYTICS_VISITOR_KEY,id);
    document.cookie=cookieName+"="+encodeURIComponent(id)+"; Max-Age=31536000; Path=/; SameSite=Lax; Secure";
    return id;
  }catch(_){
    return "v_"+Math.random().toString(36).slice(2,14);
  }
}
function analyticsDevice(){
  const ua=navigator.userAgent||"", w=window.innerWidth||0;
  if(/iPad|Tablet/i.test(ua)||(w>=720&&w<=1024&&/Android/i.test(ua))) return "tablet";
  if(/Android|iPhone|iPod|Mobile/i.test(ua)||w<720) return "mobile";
  return "desktop";
}

function normalizeDeviceModelName(value=""){
  return String(value||"")
    .replace(/[<>]/g,"")
    .replace(/\s+/g," ")
    .trim()
    .slice(0,100);
}

function deviceInfoFromUa(){
  const ua=navigator.userAgent||"";
  let brand="";
  let model="";
  let os="";

  const android=ua.match(/Android\s+([^;)\s]+)/i);
  if(android) os="Android "+android[1];

  if(!os && /Windows NT/i.test(ua)) os="Windows";
  else if(!os && /Mac OS X\s+([\d_]+)/i.test(ua)){
    const mac=ua.match(/Mac OS X\s+([\d_]+)/i);
    os="macOS "+String(mac?.[1]||"").replace(/_/g,".");
  }else if(!os && /CrOS/i.test(ua)) os="ChromeOS";
  else if(!os && /Linux/i.test(ua) && !/Android/i.test(ua)) os="Linux";

  if(/iPhone/i.test(ua)){
    brand="Apple";
    model="iPhone (không xác định model)";
    const ios=ua.match(/OS\s+([\d_]+)/i);
    if(ios) os="iOS "+ios[1].replace(/_/g,".");
  }else if(/iPad/i.test(ua)){
    brand="Apple";
    model="iPad (không xác định model)";
    const ios=ua.match(/OS\s+([\d_]+)/i);
    if(ios) os="iPadOS "+ios[1].replace(/_/g,".");
  }else if(/Android/i.test(ua)){
    // Android UA thường có model nằm sau phiên bản Android và trước Build/.
    const m=ua.match(/Android[^;]*;\s*(?:[a-z]{2}-[A-Z]{2};\s*)?([^;)]+?)(?:\s+Build\/|;|\))/i);
    if(m) model=normalizeDeviceModelName(m[1]);

    const text=(model+" "+ua).toLowerCase();
    if(/samsung|sm-[a-z0-9]+/i.test(text)) brand="Samsung";
    else if(/redmi|xiaomi|mi\s|poco/i.test(text)) brand="Xiaomi/Redmi";
    else if(/oppo|cph/i.test(text)) brand="OPPO";
    else if(/vivo|v\d{4}/i.test(text)) brand="vivo";
    else if(/oneplus|kb\d|le\d/i.test(text)) brand="OnePlus";
    else if(/honor|bvl-|any-|rea-/i.test(text)) brand="HONOR";
    else if(/realme|rmx/i.test(text)) brand="realme";
    else if(/pixel/i.test(text)) brand="Google";
  }

  return {
    deviceBrand:normalizeDeviceModelName(brand),
    deviceModel:normalizeDeviceModelName(model),
    deviceOs:normalizeDeviceModelName(os)
  };
}

async function analyticsDeviceInfo(){
  const fallback=deviceInfoFromUa();

  try{
    const uaData=navigator.userAgentData;
    if(uaData?.getHighEntropyValues){
      const high=await uaData.getHighEntropyValues(["model","platformVersion"]);
      return {
        // navigator.userAgentData.brands là thương hiệu trình duyệt, không phải hãng điện thoại.
        deviceBrand:normalizeDeviceModelName(fallback.deviceBrand||""),
        deviceModel:normalizeDeviceModelName(high?.model||fallback.deviceModel||""),
        deviceOs:normalizeDeviceModelName(
          uaData.platform
            ? `${uaData.platform}${high?.platformVersion?" "+high.platformVersion:""}`
            : fallback.deviceOs
        )
      };
    }
  }catch(_){}

  return fallback;
}

function analyticsPayload(type,extra={}){
  return {type,visitorId:analyticsVisitorId(),device:analyticsDevice(),...extra};
}
let __lastZaloClickTs=0;
function sendAnalytics(type,extra={}){
  try{
    if(type==="zalo_click" || type==="zalo"){
      const now=Date.now();
      if(now-__lastZaloClickTs<2200) return;
      __lastZaloClickTs=now;
    }
    const body=JSON.stringify(analyticsPayload(type,extra));
    fetch("/api/analytics",{
      method:"POST",
      headers:{"Content-Type":"application/json"},
      body,
      keepalive:true
    }).catch(()=>{});
  }catch(_){}
}
function sendAnalyticsBeacon(type,extra={}){
  try{
    const body=JSON.stringify(analyticsPayload(type,extra));
    if(navigator.sendBeacon){
      const blob=new Blob([body],{type:"application/json"});
      if(navigator.sendBeacon("/api/analytics",blob)) return;
    }
    sendAnalytics(type,extra);
  }catch(_){ sendAnalytics(type,extra); }
}

// V324: Theo dõi mọi link Zalo trên website dùng app.js.
// Các nút đã có handler riêng được đánh dấu để tránh cộng trùng.
function installGlobalZaloTracking(){
  document.addEventListener("click",(e)=>{
    const a=e.target?.closest?.('a[href*="zalo.me"], a[data-zalo-link]');
    if(!a || a.dataset.analyticsZaloBound==="1") return;
    sendAnalytics("zalo_click",{
      source:a.dataset.analyticsSource || a.id || a.className || "zalo_link"
    });
  },true);
}
if(document.readyState==="loading") document.addEventListener("DOMContentLoaded",installGlobalZaloTracking,{once:true});
else installGlobalZaloTracking();

// V262: Gửi page_view NGAY khi trang chạy.
// Trước đây page_view phải chờ userAgentData.getHighEntropyValues(); trên một số
// trình duyệt promise này có thể chậm/treo nên dashboard vẫn thấy heartbeat online
// nhưng Hôm nay = 0. Dùng UA fallback ngay để không mất lượt truy cập.
function analyticsTrafficSource(){
  try{
    const params=new URLSearchParams(location.search||"");
    const utm=[params.get("utm_source"),params.get("utm_medium"),params.get("utm_campaign")].filter(Boolean).join(" ").toLowerCase();
    const clickIds=[params.get("gclid"),params.get("fbclid"),params.get("ttclid")].filter(Boolean).join(" ").toLowerCase();
    const ref=String(document.referrer||"");
    let host="";
    try{ host=ref ? new URL(ref).hostname.toLowerCase().replace(/^www\./,"") : ""; }catch(_){}
    const raw=(utm+" "+clickIds+" "+host).trim();
    if(!raw) return "Trực tiếp";
    // V860: ưu tiên click-id/UTM và các host chuyển hướng phổ biến của từng nền tảng.
    if(params.get("ttclid") || /(^|[ ._-])tiktok([ ._-]|$)|tiktok\.com|vm\.tiktok\.com|vt\.tiktok\.com|tiktokcdn/.test(raw)) return "TikTok";
    if(params.get("gclid") || /google|googleads|googleadservices|googlesyndication/.test(raw)) return "Google";
    if(params.get("fbclid") || /facebook|fb\.com|l\.facebook|lm\.facebook|m\.facebook|instagram|meta/.test(raw)) return "Facebook";
    if(/zalo|zaloapp/.test(raw)) return "Zalo";
    return "Khác";
  }catch(_){ return "Trực tiếp"; }
}

const INITIAL_TRAFFIC_SOURCE=(()=>{
  const detected=analyticsTrafficSource();
  try{
    const saved=sessionStorage.getItem("sdd-traffic-source-v1");
    if(detected!=="Trực tiếp" && detected!=="Khác"){
      sessionStorage.setItem("sdd-traffic-source-v1",detected);
      return detected;
    }
    if(saved) return saved;
    sessionStorage.setItem("sdd-traffic-source-v1",detected);
  }catch(_){}
  return detected;
})();
sendAnalytics("page_view",{...deviceInfoFromUa(),trafficSource:INITIAL_TRAFFIC_SOURCE});

// Nếu trình duyệt trả được thông tin thiết bị chi tiết hơn thì chỉ bổ sung metadata,
// tuyệt đối không cộng thêm lượt xem.
analyticsDeviceInfo()
  .then(info=>sendAnalytics("device_enrich",info))
  .catch(()=>{});

let analyticsSearchTimer=null;
let analyticsLastSearch="";
function commitSearchAnalytics(useBeacon=false){
  clearTimeout(analyticsSearchTimer);
  const query=String(searchInput?.value||"").trim();
  if(query.length<2 || query===analyticsLastSearch) return;
  analyticsLastSearch=query;
  (useBeacon?sendAnalyticsBeacon:sendAnalytics)("search",{query});
}
function trackSearchQuery(){
  clearTimeout(analyticsSearchTimer);
  analyticsSearchTimer=setTimeout(()=>commitSearchAnalytics(false),700);
}




function setMeta(selector,attr,value){
  let el=document.querySelector(selector);
  if(!el){
    el=document.createElement("meta");
    if(selector.includes('property=')){
      const m=selector.match(/property="([^"]+)"/); if(m) el.setAttribute("property",m[1]);
    }else{
      const m=selector.match(/name="([^"]+)"/); if(m) el.setAttribute("name",m[1]);
    }
    document.head.appendChild(el);
  }
  el.setAttribute(attr,value);
}
function updateSeoForHome(){
  const s=window.__SDD_SEO_SETTINGS||{};
  const path=location.pathname.replace(/\/+$/,"")||"/";
  const pageCfg=s.pages&&(s.pages[path]||s.pages[path+"/"])||null;
  const title=(pageCfg&&pageCfg.title)||s.seoTitle||"Siêu Di Động | Điện thoại & sản phẩm công nghệ";
  const desc=(pageCfg&&pageCfg.description)||s.description||"Siêu Di Động Quy Nhơn - điện thoại, máy tính bảng và sản phẩm công nghệ. Giá và tình trạng hàng được cập nhật thường xuyên.";
  const ogTitle=(pageCfg&&pageCfg.title)||s.ogTitle||title;
  const ogDesc=(pageCfg&&pageCfg.ogDescription)||s.ogDescription||desc;
  const canonUrl=path==="/"?"https://sieudidong.vn/":`https://sieudidong.vn${path}`;
  document.title=title;
  const canonical=document.querySelector('link[rel="canonical"]');
  if(canonical) canonical.href=canonUrl;
  setMeta('meta[name="description"]',"content",desc);
  if((pageCfg&&pageCfg.keywords)||s.keywords) setMeta('meta[name="keywords"]',"content",(pageCfg&&pageCfg.keywords)||s.keywords);
  setMeta('meta[property="og:type"]',"content","website");
  setMeta('meta[property="og:title"]',"content",ogTitle);
  setMeta('meta[property="og:description"]',"content",ogDesc);
  setMeta('meta[property="og:url"]',"content",canonUrl);
  const productLd=document.getElementById("seoProductJsonLd");
  if(productLd) productLd.textContent="";
}
function updateSeoForProduct(group,variant){
  const s=window.__SDD_SEO_SETTINGS||{};
  const siteName=s.siteName||"Siêu Di Động";
  const area=s.areaServed||"Quy Nhơn";
  const name=String(group?.name||variant?.baseName||"Sản phẩm");
  const price=Number(variant?.price||0);
  const image=String(variant?.image||variant?.images?.[0]||"");
  const url="https://sieudidong.vn"+productUrl(name);
  const priceText=price>0?` giá ${price.toLocaleString("vi-VN")}đ`:"";
  document.title=`${name}${priceText} | ${siteName}`;
  const canonical=document.querySelector('link[rel="canonical"]');
  if(canonical) canonical.href=url;
  const desc=`${name}${priceText} tại ${siteName} ${area}. Xem màu sắc, dung lượng, tình trạng hàng cập nhật và hỗ trợ trả góp, bảo hành uy tín.`;
  setMeta('meta[name="description"]',"content",desc);
  setMeta('meta[property="og:type"]',"content","product");
  setMeta('meta[property="og:title"]',"content",document.title);
  setMeta('meta[property="og:description"]',"content",desc);
  setMeta('meta[property="og:url"]',"content",url);
  if(image) setMeta('meta[property="og:image"]',"content",image);
  const ld=[
    {
      "@context":"https://schema.org",
      "@type":"Product",
      "name":name,
      "description":desc,
      "image":image ? [image] : undefined,
      "brand":variant?.brand ? {"@type":"Brand","name":String(variant.brand)} : undefined,
      "offers":{
        "@type":"Offer",
        "priceCurrency":"VND",
        "price":price || undefined,
        "availability":Number(variant?.onHand||0)>0 ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        "itemCondition":/cũ|like new/i.test(name) ? "https://schema.org/UsedCondition" : "https://schema.org/NewCondition",
        "url":url,
        "seller":{"@type":"Organization","name":siteName}
      }
    },
    {
      "@context":"https://schema.org",
      "@type":"BreadcrumbList",
      "itemListElement":[
        {"@type":"ListItem","position":1,"name":"Trang chủ","item":"https://sieudidong.vn/"},
        {"@type":"ListItem","position":2,"name":"Sản phẩm","item":"https://sieudidong.vn/dien-thoai"},
        {"@type":"ListItem","position":3,"name":name,"item":url}
      ]
    }
  ];
  const el=document.getElementById("seoProductJsonLd");
  if(el) el.textContent=JSON.stringify(ld);
}


let PRODUCTS = [];
// A new API or cache snapshot always replaces PRODUCTS. Keep derived rows only for that snapshot.
let catalogSource45, catalogRows45;
function catalog45(){
  if(catalogSource45!==PRODUCTS){
    catalogRows45=flattenProducts(PRODUCTS);
    catalogSource45=PRODUCTS;
  }
  return catalogRows45;
}
const kind45=new WeakMap(), allowed45=new WeakMap();
function cached45(map,fn,p){
  if(!p||typeof p!=='object')return fn(p);
  if(!map.has(p))map.set(p,fn(p));
  return map.get(p);
}
const PRODUCT_CACHE_KEY = "sieudidong-products-v26-kvbrands";
const PRODUCT_CACHE_MAX_AGE = 30 * 60 * 1000;

function saveProductCache(products){
  try{
    localStorage.setItem(PRODUCT_CACHE_KEY, JSON.stringify({
      savedAt: Date.now(),
      products
    }));
  }catch(_){}
}

function loadProductCache(){
  try{
    const raw=localStorage.getItem(PRODUCT_CACHE_KEY);
    if(!raw) return false;

    const cached=JSON.parse(raw);
    if(!Array.isArray(cached.products) || !cached.products.length) return false;
    if(Date.now()-Number(cached.savedAt||0) > PRODUCT_CACHE_MAX_AGE) return false;

    PRODUCTS=cached.products;
    return true;
  }catch(_){
    return false;
  }
}
let ACTIVE_CATEGORY = "Tất cả";
let ACTIVE_PRICE_FILTER = "Tất cả giá";
let ACTIVE_CONDITION_FILTER = "Tất cả";
let ACTIVE_SORT = "default";

const CONDITION_FILTERS = [
  { label: "Tất cả", slug: "" },
  { label: "Hàng mới", slug: "hang-moi" },
  { label: "Hàng lướt", slug: "hang-luot" }
];
function normalizeConditionFilter(val){
  const s=String(val||"").trim().toLowerCase();
  if(s==="hang-moi" || s==="hàng mới" || s==="moi") return "Hàng mới";
  if(s==="hang-luot" || s==="hàng lướt" || s==="luot" || s==="like-new") return "Hàng lướt";
  return "Tất cả";
}
function groupMatchesCondition(group){
  if(ACTIVE_CONDITION_FILTER==="Tất cả") return true;
  return (group?.items||[]).some(v=>v?.kvCondition===ACTIVE_CONDITION_FILTER);
}

// V974: Restore catalog filters after a browser refresh/re-mount in this tab.
// URL parameters take precedence over saved state; other pages are not affected.
const SDD_FILTER_STATE_KEY="sdd-catalog-filters-v974";
function sddSaveCatalogFilters(){
  try{
    sessionStorage.setItem(SDD_FILTER_STATE_KEY,JSON.stringify({
      path:location.pathname,at:Date.now(),brand:ACTIVE_CATEGORY,
      price:ACTIVE_PRICE_FILTER,condition:ACTIVE_CONDITION_FILTER,sort:ACTIVE_SORT
    }));
  }catch(_){ }
}
function sddRestoreCatalogFilters(){
  try{
    const params=new URLSearchParams(location.search);
    const raw=sessionStorage.getItem(SDD_FILTER_STATE_KEY);
    const state=raw?JSON.parse(raw):null;
    if(state && state.path===location.pathname && Date.now()-state.at<30*60*1000){
      if(!params.has("brand") && typeof state.brand==="string") ACTIVE_CATEGORY=state.brand;
      if(!params.has("price") && typeof state.price==="string") ACTIVE_PRICE_FILTER=state.price;
      if(!params.has("cond") && typeof state.condition==="string") ACTIVE_CONDITION_FILTER=normalizeConditionFilter(state.condition);
      if(!params.has("sort") && typeof state.sort==="string") ACTIVE_SORT=state.sort;
    }
    if(params.has("brand")) ACTIVE_CATEGORY=params.get("brand")||"Tất cả";
    if(params.has("price")) ACTIVE_PRICE_FILTER=params.get("price")||"Tất cả giá";
    if(params.has("cond")) ACTIVE_CONDITION_FILTER=normalizeConditionFilter(params.get("cond"));
    if(params.has("sort")) ACTIVE_SORT=params.get("sort")||"default";
  }catch(_){ }
}
sddRestoreCatalogFilters();


let SEARCH_POPULAR_TERMS=[];
const SEARCH_POPULAR_CACHE_KEY="sdd-search-popularity-v1";
const SEARCH_POPULAR_CACHE_MAX_AGE=6*60*60*1000;

function normalizeSearchText(value=""){
  return String(value||"")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g,"")
    .replace(/đ/g,"d")
    .replace(/[^a-z0-9]+/g," ")
    .trim()
    .replace(/\s+/g," ");
}

function saveSearchPopularityCache(items){
  try{
    localStorage.setItem(SEARCH_POPULAR_CACHE_KEY,JSON.stringify({
      savedAt:Date.now(),
      items:Array.isArray(items)?items:[]
    }));
  }catch(_){}
}

function loadSearchPopularityCache(){
  try{
    const raw=localStorage.getItem(SEARCH_POPULAR_CACHE_KEY);
    if(!raw) return false;
    const cached=JSON.parse(raw);
    if(!Array.isArray(cached.items)) return false;
    if(Date.now()-Number(cached.savedAt||0)>SEARCH_POPULAR_CACHE_MAX_AGE) return false;
    SEARCH_POPULAR_TERMS=cached.items
      .map(x=>({query:String(x.query||""),count:Number(x.count||0)}))
      .filter(x=>x.query&&x.count>0);
    return SEARCH_POPULAR_TERMS.length>0;
  }catch(_){
    return false;
  }
}

async function loadSearchPopularity(){
  try{
    const res=await fetch("/api/search-popular",{cache:"no-store"});
    if(!res.ok) throw new Error("HTTP "+res.status);
    const data=await res.json();
    const items=Array.isArray(data.items)?data.items:[];
    const previous45=JSON.stringify(SEARCH_POPULAR_TERMS);
    SEARCH_POPULAR_TERMS=items
      .map(x=>({query:String(x.query||""),count:Number(x.count||0)}))
      .filter(x=>x.query&&x.count>0);
    saveSearchPopularityCache(SEARCH_POPULAR_TERMS);
    if(previous45===JSON.stringify(SEARCH_POPULAR_TERMS))return;

    // Khi khách đang ở chế độ mặc định và chưa gõ từ khóa,
    // cập nhật lại thứ tự ngay sau khi lấy được dữ liệu tìm kiếm.
    if(ACTIVE_SORT==="default" && !String(searchInput?.value||"").trim()){
      render();
    }
  }catch(err){
    console.error("Search popularity:",err);
    if(!SEARCH_POPULAR_TERMS.length) loadSearchPopularityCache();
  }
}

function searchPopularityScore(group){
  if(!SEARCH_POPULAR_TERMS.length) return 0;

  const name=normalizeSearchText(group?.name||"");
  if(!name) return 0;

  let score=0;

  SEARCH_POPULAR_TERMS.forEach((item,index)=>{
    const q=normalizeSearchText(item.query);
    if(!q) return;

    const count=Math.max(0,Number(item.count||0));
    if(!count) return;

    // Query dài/cụ thể được ưu tiên hơn query quá ngắn như "red".
    const specificity=Math.min(2.2,1+q.length/18);
    const recencyRankWeight=Math.max(.55,1-index*.012);

    if(name===q){
      score+=count*3*specificity*recencyRankWeight;
    }else if(name.includes(q)){
      score+=count*specificity*recencyRankWeight;
    }
  });

  return score;
}

function slugParam(value=""){
  return String(value || "").trim();
}

function sddMainCategoryPath(kind){
  if(kind === "tablet") return "/may-tinh-bang";
  if(kind === "used") return "/may-cu";
  return "/dien-thoai";
}
function sddKindFromPath(pathname=location.pathname){
  const p=String(pathname||"").toLowerCase().replace(/\/+$/,"");
  if(p==="/may-tinh-bang") return "tablet";
  if(p==="/may-cu") return "used";
  if(p==="/dien-thoai") return "phone";
  return "";
}
function sddCleanLegacyCategoryUrl(){
  const params=new URLSearchParams(location.search);
  const c=params.get("category")||"";
  if(!c) return;
  let kind="";
  if(/máy\s*cũ|like\s*new|likenew|used|secondhand/i.test(c)) kind="used";
  else if(/máy\s*tính\s*bảng|tablet|ipad/i.test(c)) kind="tablet";
  else if(/điện\s*thoại|smartphone|phone/i.test(c)) kind="phone";
  if(!kind) return;
  params.delete("category");
  const qs=params.toString();
  history.replaceState(history.state,"",sddMainCategoryPath(kind)+(qs?"?"+qs:""));
}

function updateUrlFromState(){
  const url = new URL(location.href);
  const q = searchInput?.value?.trim() || "";

  // Giữ URL trang chi tiết riêng biệt, chỉ sync filter ở trang danh sách.
  if(location.pathname.startsWith("/san-pham/")) return;

  url.searchParams.delete("category");
  const cleanKind = ACTIVE_NAV_KIND || sddKindFromPath(url.pathname);
  if(cleanKind) url.pathname = sddMainCategoryPath(cleanKind);

  if(ACTIVE_CATEGORY && ACTIVE_CATEGORY !== "Tất cả")
    url.searchParams.set("brand", ACTIVE_CATEGORY);
  else
    url.searchParams.delete("brand");

  if(ACTIVE_PRICE_FILTER && ACTIVE_PRICE_FILTER !== "Tất cả giá")
    url.searchParams.set("price", document.body.matches(".sdd-home-all-mode") ? priceSlugs48[PRICE_FILTERS.indexOf(priceFilterConfig())] : ACTIVE_PRICE_FILTER);
  else
    url.searchParams.delete("price");

  const condItem=CONDITION_FILTERS.find(x=>x.label===ACTIVE_CONDITION_FILTER);
  if(condItem && condItem.slug)
    url.searchParams.set("cond", condItem.slug);
  else
    url.searchParams.delete("cond");

  if(ACTIVE_SORT && ACTIVE_SORT !== "default")
    url.searchParams.set("sort", ACTIVE_SORT);
  else
    url.searchParams.delete("sort");

  if(q) url.searchParams.set("q", q);
  else url.searchParams.delete("q");

  sddSaveCatalogFilters();
  history.replaceState(history.state, "", url.pathname + (url.search ? url.search : ""));
}

function loadStateFromUrl(){
  const params = new URLSearchParams(location.search);

  const category = params.get("category");
  const brand = params.get("brand");
  const price = params.get("price");
  const cond = params.get("cond");
  const sort = params.get("sort");
  const q = params.get("q");

  const pathKind=sddKindFromPath(location.pathname);
  if(pathKind){ ACTIVE_NAV_KIND=pathKind; ACTIVE_MAIN_CATEGORY=""; }
  else if(category) ACTIVE_MAIN_CATEGORY = category;
  if(brand) ACTIVE_CATEGORY = brand;
  if(price && PRICE_FILTERS.some(x=>x.label===price)) ACTIVE_PRICE_FILTER = price;
  if(cond) ACTIVE_CONDITION_FILTER = normalizeConditionFilter(cond);
  if(["default","price-asc","price-desc","name-asc"].includes(sort || "")) ACTIVE_SORT = sort;
  if(q && searchInput) searchInput.value = q;
}

function sortGroups(groups){
  const list = [...groups];

  if(ACTIVE_SORT === "price-asc"){
    return list.sort((a,b)=>{
      const pa=Number(getDefaultVariantForGroup(a)?.price || 0);
      const pb=Number(getDefaultVariantForGroup(b)?.price || 0);
      if(pa===0) return 1;
      if(pb===0) return -1;
      return pa-pb;
    });
  }

  if(ACTIVE_SORT === "price-desc"){
    return list.sort((a,b)=>{
      const pa=Number(getDefaultVariantForGroup(a)?.price || 0);
      const pb=Number(getDefaultVariantForGroup(b)?.price || 0);
      return pb-pa;
    });
  }

  if(ACTIVE_SORT === "name-asc"){
    return list.sort((a,b)=>String(a.name||"").localeCompare(String(b.name||""),"vi"));
  }

  if(ACTIVE_NAV_KIND === "used" && ACTIVE_SORT === "default"){
    const byModel = new Intl.Collator("vi", {numeric:true, sensitivity:"base"});
    const price = group => Number(getDefaultVariantForGroup(group)?.price) || Infinity;
    return list.sort((a,b)=>byModel.compare(a.name,b.name) || (price(a)-price(b)) || 0);
  }

  // Mặc định: ưu tiên sản phẩm khớp các từ khóa khách tìm nhiều nhất.
  // Nếu hai máy cùng điểm thì giữ thứ tự dữ liệu gốc.
  if(ACTIVE_SORT === "default" && !String(searchInput?.value||"").trim()){
    return list
      .map((group,index)=>({group,index,score:searchPopularityScore(group)}))
      .sort((a,b)=>(b.score-a.score)||(a.index-b.index))
      .map(x=>x.group);
  }

  return list;
}


const PRICE_FILTERS = [
  { label:"Tất cả giá", min:0, max:Infinity },
  { label:"Dưới 5 triệu", min:0, max:5000000 },
  { label:"5 - 10 triệu", min:5000000, max:10000000 },
  { label:"10 - 15 triệu", min:10000000, max:15000000 },
  { label:"15 - 20 triệu", min:15000000, max:20000000 },
  { label:"Trên 20 triệu", min:20000000, max:Infinity }
];

// Preserve links generated by the old homepage.
const priceSlugs48=["","under-5","5-10","10-15","15-20","over-20"];
if(priceSlugs48.includes(ACTIVE_PRICE_FILTER))ACTIVE_PRICE_FILTER=PRICE_FILTERS[priceSlugs48.indexOf(ACTIVE_PRICE_FILTER)].label;

function priceFilterConfig(){
  return PRICE_FILTERS.find(x=>x.label===ACTIVE_PRICE_FILTER) || PRICE_FILTERS[0];
}

function getDefaultVariantForGroup(group){
  const variants=[...(group?.items || [])];
  if(!variants.length) return null;

  return variants.sort((a,b)=>{
    const stockDiff=(b.onHand>0)-(a.onHand>0);
    if(stockDiff!==0) return stockDiff;
    return Number(a.price||0)-Number(b.price||0);
  })[0] || null;
}

function groupMatchesPrice(group){
  if(ACTIVE_PRICE_FILTER==="Tất cả giá") return true;

  const variant=getDefaultVariantForGroup(group);
  const price=Number(variant?.price || 0);
  if(price<=0) return false;

  const cfg=priceFilterConfig();

  if(cfg.max===Infinity) return price >= cfg.min;
  return price >= cfg.min && price < cfg.max;
}

function renderPriceFilters(){
  const host=document.getElementById("priceFilters");
  if(!host) return;

  host.innerHTML="";

  PRICE_FILTERS.forEach(item=>{
    const btn=document.createElement("button");
    btn.type="button";
    btn.className="price-filter-btn" + (item.label===ACTIVE_PRICE_FILTER ? " active" : "");
    btn.textContent=item.label;
    btn.setAttribute("aria-pressed",String(item.label===ACTIVE_PRICE_FILTER));

    btn.addEventListener("click",()=>{
      ACTIVE_PRICE_FILTER=document.body.matches(".shop-used,.shop-list,.sdd-home-all-mode") && ACTIVE_PRICE_FILTER===item.label ? "Tất cả giá" : item.label;
      sendAnalytics("filter_click",{action:"Giá: "+item.label});
      renderPriceFilters();
      render();
      updateUrlFromState();
    });

    host.appendChild(btn);
  });
  renderConditionFilters();
}

function renderConditionFilters(){
  let host=document.getElementById("conditionFilters");
  if(!host){
    const priceSec=document.getElementById("priceFilters")?.closest(".sdd-price-section");
    if(!priceSec || !priceSec.parentElement) return;
    const sec=document.createElement("div");
    sec.className="sdd-condition-section";
    sec.innerHTML='<div class="sdd-catalog-section-title">Tình trạng máy</div><div id="conditionFilters" class="condition-filters sdd-condition-grid" aria-label="Lọc hàng mới, hàng lướt"></div>';
    priceSec.insertAdjacentElement("afterend",sec);
    host=sec.querySelector("#conditionFilters");
  }
  const secWrap=host.closest(".sdd-condition-section");
  const hideForUsed=document.body.classList.contains("shop-used") || ACTIVE_NAV_KIND==="used" || /^\/may-cu\/?$/.test(location.pathname);
  if(secWrap) secWrap.hidden=hideForUsed;
  if(hideForUsed) return;

  host.innerHTML="";
  CONDITION_FILTERS.forEach(item=>{
    const btn=document.createElement("button");
    btn.type="button";
    const isActive=item.label===ACTIVE_CONDITION_FILTER;
    btn.className="condition-filter-btn price-filter-btn" + (isActive ? " active" : "") + (item.slug ? " is-"+item.slug : "");
    btn.textContent=item.label;
    btn.setAttribute("aria-pressed",String(isActive));
    btn.addEventListener("click",()=>{
      ACTIVE_CONDITION_FILTER=(ACTIVE_CONDITION_FILTER===item.label && item.label!=="Tất cả") ? "Tất cả" : item.label;
      sendAnalytics("filter_click",{action:"Tình trạng: "+ACTIVE_CONDITION_FILTER});
      renderConditionFilters();
      render();
      updateUrlFromState();
    });
    host.appendChild(btn);
  });
}


let BEST_SELLER_PRODUCT_IDS = [];
let BEST_SELLER_READY = false;

const BEST_SELLER_CACHE_KEY = "sieudidong-bestsellers-30d-v1";
const BEST_SELLER_CACHE_MAX_AGE = 48 * 60 * 60 * 1000;

function saveBestSellerCache(payload){
  try{
    localStorage.setItem(BEST_SELLER_CACHE_KEY, JSON.stringify({
      savedAt: Date.now(),
      ranking: payload.ranking || []
    }));
  }catch(_){}
}

function loadBestSellerCache(){
  try{
    const raw = localStorage.getItem(BEST_SELLER_CACHE_KEY);
    if(!raw) return false;

    const cached = JSON.parse(raw);
    if(!Array.isArray(cached.ranking) || !cached.ranking.length) return false;
    if(Date.now() - Number(cached.savedAt || 0) > BEST_SELLER_CACHE_MAX_AGE) return false;

    BEST_SELLER_PRODUCT_IDS = cached.ranking.map(x=>Number(x.productId)).filter(Boolean);
    BEST_SELLER_READY = BEST_SELLER_PRODUCT_IDS.length > 0;
    return BEST_SELLER_READY;
  }catch(_){
    return false;
  }
}

async function loadBestSellers(){
  try{
    const res = await fetch("/api/bestsellers", { cache: "default" });
    if(!res.ok) throw new Error("HTTP " + res.status);

    const data = await res.json();
    const ranking = Array.isArray(data.ranking) ? data.ranking : [];

    if(!ranking.length) throw new Error("Empty best seller ranking");

    BEST_SELLER_PRODUCT_IDS = ranking.map(x=>Number(x.productId)).filter(Boolean);
    BEST_SELLER_READY = BEST_SELLER_PRODUCT_IDS.length > 0;

    saveBestSellerCache(data);

    if(ACTIVE_CATEGORY === "Bán chạy"){
      renderCategoryFilters();
      render();
    }
  }catch(err){
    console.error("Best sellers:", err);

    // Dùng cache gần nhất. Nếu chưa từng có cache thì chuyển về Tất cả
    // để không làm trắng trang.
    if(!BEST_SELLER_READY && !loadBestSellerCache()){
      if(ACTIVE_CATEGORY === "Bán chạy"){
        ACTIVE_CATEGORY = "Tất cả";
        renderCategoryFilters();
        render();
      }
    }
  }
}


function money(v){
  return new Intl.NumberFormat("vi-VN").format(Number(v || 0)) + " đ";
}

function cleanBaseName(name){
  let s = String(name || "").trim();

  s = s.replace(/\s*-\s*\d+\s*\/\s*(?:\d+|1T|2T)\s*$/i, "");
  s = s.replace(/\s*-\s*(Đen|Trắng|Xanh|Đỏ|Hồng|Tím|Bạc|Titan|Cam|Vàng|Green|Blue|Black|White|Silver)\s*$/i, "");

  return s.trim();
}


function attributeValue(attrs, keys){
  const list = Array.isArray(attrs) ? attrs : [];

  for(const a of list){
    const name = String(a.name || "").trim().toLowerCase();
    const value = String(a.value || "").trim();

    if(keys.some(k => name.includes(k)) && value){
      return value;
    }
  }

  return "";
}

function getMemory(attrs, name){
  const byAttr = attributeValue(attrs, [
    "dung lượng", "dung luong", "bộ nhớ", "bo nho",
    "ram/rom", "rom", "memory", "capacity"
  ]);

  if(byAttr) return byAttr;

  const m = String(name || "").match(/(\d+)\s*\/\s*(\d+|1T|2T)/i);
  return m ? `${m[1]}/${m[2]}` : "";
}

function getColor(attrs, name){
  const byAttr = attributeValue(attrs, [
    "màu", "mau", "color", "colour"
  ]);

  if(byAttr) return byAttr;

  const colors = [
    "Xanh Dương","Xanh Lá","Xanh Biển","Xanh Ngọc","Xanh Mint",
    "Đen Bạc","Đen Xám","Trắng Bạc","Titan Xám","Titan Đen","Titan Trắng",
    "Đen","Trắng","Xanh","Đỏ","Hồng","Tím","Bạc","Titan",
    "Cam","Vàng","Green","Blue","Black","White","Silver"
  ];

  const text = String(name || "");

  // Prefer longer compound names first.
  for(const c of colors.sort((a,b)=>b.length-a.length)){
    const re = new RegExp(`(?:^|\\s-\\s)${escapeRegExp(c)}(?:\\s-\\s|$)`,"i");
    if(re.test(text)) return c;
  }

  return "";
}

function getRom(attrs, name){
  const byAttr = attributeValue(attrs, [
    "rom", "ngôn ngữ", "ngon ngu", "phiên bản rom", "phien ban rom", "hệ điều hành", "he dieu hanh"
  ]);
  if(byAttr) return byAttr;
  const text=String(name||"");
  const m=text.match(/(?:^|\s-\s)(ROM\s+GỐC|ROM\s+GOC|TIẾNG\s+VIỆT|TIENG\s+VIET|ROM\s+QUỐC\s+TẾ|ROM\s+QUOC\s+TE)(?:\s-\s|$)/i);
  return m ? m[1] : "";
}

// V960: Nhận diện phụ kiện theo tên thực tế trước khi xét iPhone / máy cũ.
function sddIsAccessory(p){
  const name=String(typeof p === "string" ? p : (p?.fullName||p?.name||p?.baseName||"")).trim();
  const category=String(typeof p === "string" ? "" : [p?.categoryName,p?.rootCategoryName].filter(Boolean).join(" "));
  const clean=t=>String(t||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/Đ/g,"D").toLowerCase();
  const n=clean(name), c=clean(category);
  // Chỉ phân loại dựa vào đầu tên / danh mục, không bắt chữ "sạc" trong mô tả điện thoại.
  return /^(?:cu\s*sac|sac(?:\s|$)|cap(?:\s|$)|op\s*lung|op(?:\s|$)|kinh\s*cuong\s*luc|cuong\s*luc|tai\s*nghe|bao\s*da|dan\s*man|dan\s*kinh|phu\s*kien|adapter|charger|cable|case|pin\s*du\s*phong|sac\s*du\s*phong|so\s*lanh)(?:\b|$)/.test(n)
    || /(?:^|\b)(?:phu kien|cu sac|cap sac|op lung|cuong luc|sac du phong)(?:\b|$)/.test(c);
}

// V773: iPhone KiotViet là Máy cũ và được gom theo MODEL, giữ các thuộc tính thật của từng mã hàng.
function iphoneModelName(name){
  const text=String(name||"").replace(/\s+/g," ").trim();
  if(sddIsAccessory(text)) return "";
  // V952: phụ kiện có chữ iPhone không phải là điện thoại iPhone cũ.
  // Chặn ngay tại hàm nhận diện model, trước khi gán sourceType/categoryName.
  if(/(?:^|[\s\-–|])(?:củ\s*sạc|cu\s*sac|sạc|sac|cáp\s*sạc|cap\s*sac|cáp|cap|ốp\s*lưng|op\s*lung|ốp|op|kính\s*cường\s*lực|kinh\s*cuong\s*luc|cường\s*lực|tai\s*nghe|ốp\s*điện\s*thoại|bao\s*da|dán\s*màn|dan\s*man|phụ\s*kiện|phu\s*kien|adapter|charger|case|cable|kính\s*camera)(?=\s|$|[\-–|])/i.test(text)) return "";
  const m=text.match(/\biphone\s*(?:se\s*\d*|\d{1,2})(?:\s*(?:pro\s*max|pro|max|plus|mini|air|e))?/i);
  if(!m) return "";
  return m[0].replace(/^iphone/i,"iPhone").replace(/\s+/g," ").trim();
}

// V786: Tên iPhone trên card chỉ giữ tên sản phẩm, bỏ các thuộc tính KiotViet
// như Màu, dung lượng, tình trạng, Pin... vốn được nối vào sau dấu " - ".
function cleanIphoneDisplayName(name){
  const text=String(name||"").replace(/\s+/g," ").trim();
  if(!iphoneModelName(text)) return text;

  const parts=text.split(/\s+-\s+/).map(x=>x.trim()).filter(Boolean);
  if(parts.length<=1) return text;

  const colorRe=/^(?:đen|trắng|xanh(?:\s+(?:dương|lá|biển|ngọc|mint))?|đỏ|hồng|tím|bạc|titan(?:\s+(?:xám|đen|trắng))?|cam|vàng|black|white|blue|green|silver|gold|gray|grey|purple|pink|red)$/i;
  const storageRe=/^(?:\d{1,4}(?:\s*(?:gb|tb|g|t))?|\d+\s*\/\s*(?:\d+|1t|2t))$/i;
  const conditionRe=/^(?:\d{2,3}%|pin\s*[0-9xX]{1,5}%?|battery\b.*|like\s*new.*|newseal.*|fullbox.*|seal.*|máy\s*(?:đẹp|zin|cũ).*|tình\s*trạng.*)$/i;

  const kept=[];
  for(const part of parts){
    if(colorRe.test(part) || storageRe.test(part) || conditionRe.test(part)) break;
    kept.push(part);
  }
  return (kept.length ? kept.join(" - ") : parts[0]).trim();
}

function getIphoneQuality(attrs,name){
  // KiotViet có thể lưu chung một thuộc tính kiểu "Tình trạng / Pin = 98% - Pin 8X".
  // Không dùng name.includes("pin") để lấy battery vì sẽ đọc trùng cùng một thuộc tính.
  const list=Array.isArray(attrs)?attrs:[];
  let condition="", battery="";
  for(const a of list){
    const n=String(a?.name||"").trim().toLowerCase();
    const v=String(a?.value||"").trim();
    if(!v) continue;
    if(!condition && (/tình trạng|tinh trang|ngoại hình|ngoai hinh|condition/.test(n))) condition=v;
    if(!battery && (/^pin$|^battery$|dung lượng pin|dung luong pin/.test(n))) battery=v;
  }
  const text=String(name||"");
  let c=String(condition||"").trim();
  let b=String(battery||"").trim();

  // Nếu tình trạng đã chứa cả Pin (vd "98% - Pin 8X") thì dùng nguyên giá trị, không nối Pin lần hai.
  if(c && /\bpin\b/i.test(c)) return c.replace(/\s+-\s+/g," - ").trim();

  if(!c){ const m=text.match(/\b(\d{2,3}%)\b/); if(m) c=m[1]; }
  if(!b){ const m=text.match(/\bPin\s*([0-9xX]{1,4}%?)\b/i); if(m) b="Pin "+m[1].toUpperCase(); }
  if(b && !/^pin\b/i.test(b)) b="Pin "+b;
  return [c,b].filter(Boolean).join(" - ");
}

function extractMemory(name){
  const m = String(name || "").match(/(\d+)\s*\/\s*(\d+|1T|2T)/i);
  return m ? `${m[1]}/${m[2]}` : "";
}

function extractColor(name){
  const colors = ["Đen","Trắng","Xanh","Đỏ","Hồng","Tím","Bạc","Titan","Cam","Vàng","Green","Blue","Black","White","Silver"];
  const text = String(name || "");

  for(const c of colors){
    const re = new RegExp(`(?:^|\\s-\\s)${c}(?:\\s-\\s|$)`,"i");
    if(re.test(text)) return c;
  }

  return "";
}


function canonicalBrand(value){
  const raw=String(value||"").trim();
  if(!raw) return "";
  const text=raw.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/đ/g,"d").replace(/[^a-z0-9]+/g," ").trim();
  const aliases=[
    ["Xiaomi", ["xiaomi","redmi","mi"]],
    ["Samsung", ["samsung","galaxy"]],
    ["OPPO", ["oppo"]],
    ["vivo", ["vivo"]],
    ["Realme", ["realme"]],
    ["OnePlus", ["oneplus","one plus","1plus"]],
    ["iQOO", ["iqoo","i qoo"]],
    ["HONOR", ["honor"]],
    ["POCO", ["poco"]],
    ["TECNO", ["tecno"]],
    ["Apple", ["apple","iphone","ipad"]],
    ["Huawei", ["huawei"]],
    ["Nubia", ["nubia","redmagic","red magic"]],
    ["Motorola", ["motorola","moto"]],
    ["Google", ["google","pixel","google pixel"]],
    ["ASUS", ["asus","rog","rog phone"]],
    ["Sony", ["sony","xperia"]],
    ["Nothing", ["nothing","nothing phone","cmf","cmf phone"]]
  ];
  for(const [brand,names] of aliases){
    if(names.includes(text)) return brand;
  }
  // Nếu Sheet nhập kèm chữ thừa như "XIAOMI / REDMI", thử nhận diện theo từ khóa.
  const detected=detectBrand(raw);
  return detected!=="Khác" ? detected : raw;
}

function detectBrand(name){
  // Nhận diện theo ranh giới từ để tránh dính hãng do chuỗi con trong tên máy/danh mục.
  const text = String(name || "")
    .toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g,"d")
    .replace(/[^a-z0-9]+/g," ")
    .trim();
  const has=(term)=>new RegExp(`(?:^|\\s)${String(term).replace(/[^a-z0-9]+/g,"\\s+")}(?:$|\\s)`,"i").test(text);

  // Hãng con phải kiểm tra trước Xiaomi để POCO/Redmi không bị nhận sai.
  if(has("poco")) return "POCO";
  if(has("oneplus") || (has("one") && has("plus"))) return "OnePlus";
  if(has("realme")) return "Realme";
  if(has("iqoo") || (has("i") && has("qoo"))) return "iQOO";
  if(has("oppo")) return "OPPO";
  if(has("vivo")) return "vivo";
  if(has("honor")) return "HONOR";
  if(has("samsung") || has("galaxy")) return "Samsung";
  if(has("iphone") || has("ipad") || has("apple")) return "Apple";
  if(has("redmi") || has("xiaomi")) return "Xiaomi";
  if(has("tecno")) return "TECNO";
  if(has("huawei")) return "Huawei";
  if(has("nubia") || has("redmagic") || (has("red") && has("magic"))) return "Nubia";
  if(has("motorola") || has("moto")) return "Motorola";
  if(has("pixel") || (has("google") && has("pixel"))) return "Google";
  if(has("asus") || (has("rog") && has("phone"))) return "ASUS";
  if(has("sony") || has("xperia")) return "Sony";
  if(has("nothing") || (has("cmf") && has("phone"))) return "Nothing";
  return "Khác";
}

function resolveProductBrand(p, fullName){
  // 1. Hãng được khai báo rõ trong dữ liệu là ưu tiên cao nhất.
  const explicit=canonicalBrand(p?.brand);
  if(explicit && explicit!=="Khác") return explicit;

  // 2. Chỉ nhận diện từ tên model/sản phẩm. Không trộn tên danh mục vào cùng
  // chuỗi vì một danh mục có thể chứa nhiều hãng và làm bộ lọc bị sai.
  let brand=detectBrand([fullName,p?.name].filter(Boolean).join(" "));
  if(brand!=="Khác") return brand;

  // 3. Chỉ dùng category làm fallback khi tên máy thật sự không cho biết hãng.
  brand=detectBrand(p?.categoryName||"");
  if(brand!=="Khác") return brand;
  return detectBrand(p?.rootCategoryName||"");
}

function escapeRegExp(text){
  return String(text || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function normalizeProductBaseName(fullName, color, memory, rom, attrs){
  let s = String(fullName || "").replace(/\s+/g," ").trim();

  // V866: KiotViet can expose each attribute combination as a separate
  // top-level product. Remove only trailing attribute values repeatedly so
  // all variants still collapse into one model card. Specs inside parentheses
  // such as "Snapdragon 8s Gen 4 - Pin 7550mAh" stay untouched.
  const suffixes=[];
  const push=v=>{
    const x=String(v||"").replace(/\s+/g," ").trim();
    if(x && !suffixes.some(y=>y.toLowerCase()===x.toLowerCase())) suffixes.push(x);
  };

  push(color); push(memory); push(rom);
  (Array.isArray(attrs)?attrs:[]).forEach(a=>push(a?.value));
  ["ROM GỐC","ROM GOC","TIẾNG VIỆT","TIENG VIET","ROM QUỐC TẾ","ROM QUOC TE"].forEach(push);
  suffixes.sort((a,b)=>b.length-a.length);

  let changed=true;
  while(changed && s){
    changed=false;
    for(const value of suffixes){
      const e=escapeRegExp(value);
      let next=s.replace(new RegExp(`\\s*-\\s*${e}\\s*$`,"i"),"").trim();
      if(next===s) next=s.replace(new RegExp(`\\s+${e}\\s*$`,"i"),"").trim();
      next=next.replace(/\s+-\s*$/g,"").trim();
      if(next!==s){ s=next; changed=true; break; }
    }

    const storageTrim=s.replace(/\s*-\s*\d+\s*\/\s*(?:\d+|1T|2T)\s*$/i,"").trim();
    if(storageTrim!==s){ s=storageTrim; changed=true; }
  }

  return s.replace(/\s+-\s*$/g, "").replace(/\s{2,}/g, " ").trim();
}


let ACTIVE_MAIN_CATEGORY = "";
let ACTIVE_NAV_KIND = sddKindFromPath(location.pathname)||""; // phone | tablet | used; menu chính không phụ thuộc tên danh mục KiotViet
let MAIN_CATEGORIES = [];

function normalizeCategoryName(text=""){
  return String(text || "").trim();
}

function categoryKey(text=""){
  return normalizeCategoryName(text).toLowerCase();
}

function buildMainCategories(){
  const flat = catalog45();

  const counts = new Map();

  flat.forEach(p=>{
    const root = normalizeCategoryName(p.rootCategoryName || p.categoryName || "");
    if(!root) return;

    const key = categoryKey(root);
    const old = counts.get(key) || {name:root,count:0};
    old.count += 1;
    counts.set(key,old);
  });

  MAIN_CATEGORIES = [...counts.values()]
    .sort((a,b)=>{
      if(b.count !== a.count) return b.count - a.count;
      return a.name.localeCompare(b.name,"vi");
    });

  // V973: Không tự chọn danh mục đầu tiên khi dữ liệu cache/live thay đổi.
  // Trên trang chủ, danh mục rỗng nghĩa là hiển thị tất cả điện thoại.
  // Việc tự gán danh mục theo snapshot tạm khiến bộ lọc hãng biến mất khi cuộn.

}

function renderMainCategoryMenu(){
  const menu = document.getElementById("commerceCategoryDropdown");
  if(!menu) return;

  buildMainCategories();

  menu.innerHTML="";

  if(!MAIN_CATEGORIES.length){
    menu.innerHTML='<div class="category-menu-loading">Chưa có danh mục.</div>';
    return;
  }

  MAIN_CATEGORIES.forEach(cat=>{
    const btn=document.createElement("button");
    btn.type="button";
    btn.dataset.mainCategory=cat.name;

    const icon=document.createElement("span");
    icon.className="category-menu-icon";
    icon.textContent=/máy tính bảng|tablet|ipad/i.test(cat.name) ? "▭" : "▯";

    const text=document.createElement("span");

    const strong=document.createElement("strong");
    strong.textContent=cat.name;

    const small=document.createElement("small");
    small.textContent=`${cat.count} sản phẩm`;

    text.append(strong,small);
    btn.append(icon,text);

    btn.addEventListener("click",()=>{
      ACTIVE_MAIN_CATEGORY=cat.name;
      ACTIVE_CATEGORY="Tất cả";
      ACTIVE_PRICE_FILTER="Tất cả giá";
      ACTIVE_CONDITION_FILTER="Tất cả";

      const wrap=document.querySelector(".commerce-category-menu");
      const toggle=document.getElementById("commerceCategoryBtn");

      if(wrap) wrap.classList.remove("open");
      if(toggle) toggle.setAttribute("aria-expanded","false");

      renderCategoryFilters();
      render();
      updateUrlFromState();

      window.scrollTo({top:0,behavior:"smooth"});
    });

    menu.appendChild(btn);
  });
}

function sddProductKind(p){return cached45(kind45,computeKind45,p)}
function computeKind45(p){
  if(sddIsAccessory(p)) return "other";
  const sddName=[p?.fullName,p?.baseName,p?.name].filter(Boolean).join(" ");
  if(iphoneModelName(sddName)) return "used";
  if(p?.sourceType==="used" || p?.sourceType==="kiot-iphone-used" || p?.usedItemId || /^(máy cũ)$/i.test(String(p?.rootCategoryName||p?.categoryName||"").trim())) return "used";
  const haystack=[p.fullName,p.baseName,p.name,p.categoryName,p.rootCategoryName,p.brand].filter(Boolean).join(" ").toLowerCase();
  if(/ipad|máy\s*tính\s*bảng|tablet|galaxy\s*tab|redmi\s*pad|xiaomi\s*pad|oppo\s*pad|oneplus\s*pad|honor\s*pad|matepad|legion\s*tab/.test(haystack)) return "tablet";
  // V971: Không xem các từ mô tả cấu hình (Camera Leica, loa kép, sạc nhanh...) là phụ kiện.
  // Phụ kiện được nhận diện bằng sddIsAccessory() dựa vào tên đầu/danh mục ở trên.
  if(/^(?:sim(?:\s|$)|thẻ\s*cào|đồng\s*hồ|watch(?:\s|$)|loa(?:\s|$)|camera(?:\s|$))/.test(String(p?.fullName||p?.baseName||p?.name||'').trim().toLowerCase())) return "other";
  return "phone";
}

function sddIsActualPhoneOrTablet(p){return cached45(allowed45,computeAllowed45,p)}
function computeAllowed45(p){
  // V962: strict storefront guard. Accessory data must never enter the main phone/used grid.
  const text=[p?.fullName,p?.parentName,p?.baseName,p?.name].filter(Boolean).join(' ');
  const category=[p?.categoryName,p?.rootCategoryName].filter(Boolean).join(' ');
  if(sddIsAccessory(p) || sddIsAccessory(text) || sddIsAccessory({name:text,categoryName:category})) return false;
  const normalized=String(text).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
  if(/(?:^|\s)(?:cu sac|cap sac|op lung|kinh cuong luc|sac du phong|tai nghe|so lanh|bao da|dan man|adapter|charger|cable)(?:\s|$)/.test(normalized)) return false;
  return sddProductKind(p)!=='other';
}

function productMatchesMainCategory(p){
  // V961: Lưới điện thoại/máy cũ trên trang chủ KHÔNG bao gồm phụ kiện.
  // Phụ kiện có khu vực riêng, kể cả khi tên chứa iPhone hoặc dữ liệu KiotViet gắn sai danh mục.
  if(!sddIsActualPhoneOrTablet(p)) return false;
  if(ACTIVE_NAV_KIND) return sddProductKind(p) === ACTIVE_NAV_KIND;
  if(!ACTIVE_MAIN_CATEGORY) return true;

  const root = normalizeCategoryName(p.rootCategoryName || p.categoryName || "");
  return categoryKey(root) === categoryKey(ACTIVE_MAIN_CATEGORY);
}

// V34: use the unmodified KiotViet names, before model and variant grouping.
const likeNew34=/(?:^|[^\p{L}\p{N}])like[\s_-]+new(?=$|[^\p{L}\p{N}])/iu;
function kvCondition34(p,v){
  if(p.sourceType==="used" || p.usedItemId || p.usedData || v.usedData)return "";
  return [p.name,p.fullName,v.name,v.fullName].some(n=>likeNew34.test(n||""))?"Hàng lướt":"Hàng mới";
}
function showCondition34(host,item){
  host.querySelector(':scope > .kv-condition34')?.remove();
  // The used inventory (including KiotViet iPhones) keeps its original condition.
  if(!item?.kvCondition || sddProductKind(item)==="used")return;
  const badge=document.createElement('span');
  badge.className='kv-condition34'+(item.kvCondition==='Hàng lướt'?' like-new34':'');
  badge.textContent=item.kvCondition;
  host.append(badge);
}
function flattenProducts(raw){
  const items=[];

  raw.forEach(p=>{
    (p.variants || []).forEach(v=>{
      const attrs = Array.isArray(v.attributes) && v.attributes.length
        ? v.attributes
        : (p.attributes || []);

      const fullName = v.name || p.name || "";
      const iphoneModel = sddIsAccessory({...p, name:fullName}) ? "" : iphoneModelName(fullName);
      const memory = getMemory(attrs, fullName);
      const color = getColor(attrs, fullName);
      const rom = getRom(attrs, fullName);
      const quality = iphoneModel ? getIphoneQuality(attrs,fullName) : "";
      const sourceType = iphoneModel ? "kiot-iphone-used" : (p.sourceType || "");
      const brand = iphoneModel ? "Apple" : resolveProductBrand(p, fullName);

      items.push({
        id:v.id || p.id,
        fullName,
        // Giữ tên cha hiện tại từ KiotViet để tiêu đề card luôn bám theo tên đang đặt trên KiotViet.
        // groupKey iPhone vẫn dùng model để gom biến thể, nhưng tên hiển thị không còn bị ép thành tên model cũ.
        parentName:String(p.name || "").trim(),
        // Với iPhone KiotViet, mọi mã hàng iPhone 12 - Đen - 64 - 98% - Pin 8X...
        // đều dùng cùng key "iPhone 12". Vì vậy danh sách chỉ còn 1 card/model.
        // V865: KiotViet variants must always group under the parent product.
        // New attributes (ROM/language/etc.) are options, never separate product cards.
        baseName:iphoneModel || normalizeProductBaseName(fullName || p.name, color, memory, rom, attrs),
        memory,
        color,
        rom,
        quality,
        attributes:attrs,
        price:Number(v.price || 0),
        originalPrice:Number(v.originalPrice || p.originalPrice || 0),
        webBadge:String(v.webBadge || p.webBadge || "").trim(),
        webNote:String(v.webNote || p.webNote || "").trim(),
        onHand:Number(v.onHand || 0),
        image:v.image || p.image || "",
        categoryName:iphoneModel ? "Máy cũ" : (p.categoryName || "Khác"),
        rootCategoryName:iphoneModel ? "Máy cũ" : (p.rootCategoryName || p.categoryName || "Khác"),
        kvCondition:sourceType==="kiot-iphone-used" || [p.categoryName,p.rootCategoryName,v.categoryName,v.rootCategoryName].some(c=>/^máy cũ$/i.test(String(c||"").trim())) ? "" : kvCondition34(p,v),
        kvBrand: sourceType === "used" || sourceType === "kiot-iphone-used" ? brand : String(v.brand||p.brand||"").trim(),
        brand,
        sourceType,
        usedItemId:p.usedItemId || "",
        images:Array.isArray(v.images)&&v.images.length?v.images:(Array.isArray(p.images)?p.images:[]),
        referenceImages:p.referenceImages || [],
        usedData:v.usedData || p.usedData || null
      });
    });
  });

  return items;
}
function groupItems(items){
  const map=new Map();

  items.forEach(item=>{
    const key=item.sourceType==="used" && item.usedItemId ? `used:${item.usedItemId}` : (item.baseName || item.fullName);

    if(!map.has(key)){
      map.set(key,{
        // Mã key chỉ dùng để gom nhóm. Tên iPhone KiotViet lấy trực tiếp từ tên sản phẩm cha hiện tại.
        // Nhờ vậy đổi tên trên KiotViet sẽ đổi theo ở web, nhưng các biến thể vẫn gom thành 1 card/model.
        name:(item.sourceType==="used"
          ? (item.fullName || item.baseName || "Máy cũ")
          : (item.sourceType==="kiot-iphone-used" ? cleanIphoneDisplayName(item.parentName || item.fullName || key) : key)),
        groupKey:key,
        image:item.image || "",
        categoryName:item.categoryName || "Khác",
        rootCategoryName:item.rootCategoryName || "Khác",
        sourceType:item.sourceType || "",
        usedItemId:item.usedItemId || "",
        images:item.images || [],
        referenceImages:item.referenceImages || [],
        usedData:item.usedData || null,
        items:[]
      });
    }

    const group=map.get(key);

    if(!group.image && item.image){
      group.image=item.image;
    }

    group.items.push(item);
  });

  const groups=[...map.values()];
  // V781: ảnh card/chi tiết iPhone lấy trực tiếp từ đúng biến thể KiotViet đang được chọn làm mặc định.
  // Không dùng ảnh tĩnh/ảnh của biến thể đầu tiên trong nhóm nữa.
  for(const group of groups){
    if(group.sourceType==="kiot-iphone-used"){
      const def=getDefaultVariantForGroup(group);
      if(def?.image) group.image=def.image;
      if(Array.isArray(def?.images) && def.images.length) group.images=def.images;
    }
  }
  return groups.sort((a,b)=>{
    const cmp=a.name.localeCompare(b.name,"vi");
    if(cmp!==0) return cmp;
    if(a.sourceType==="used" && b.sourceType==="used"){
      return Number(a.items?.[0]?.price||0)-Number(b.items?.[0]?.price||0);
    }
    return 0;
  });
}

// V970: retry alternate images before showing a placeholder.
function sddImageUrls(...values){
  return [...new Set(values.flat(Infinity).map(v=>String(v?.url||v||"").trim()).filter(v=>/^https?:\/\//i.test(v)||/^\/(?!\/)/.test(v)))];
}
function sddImageAttr(v){return String(v??"").replace(/&/g,"&amp;").replace(/"/g,"&quot;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
function sddRetryProductImage(img){
  let urls=[];
  try{urls=JSON.parse(img.dataset.alternates||"[]");}catch(_){}
  if(urls.length){img.dataset.alternates=JSON.stringify(urls.slice(1));img.src=urls[0];return;}
  img.outerHTML='<div class="image-placeholder">Chưa có ảnh</div>';
}
function imageHTML(group){
  const isUsed=group.sourceType==="used";
  const urls=sddImageUrls(group.image,group.images,group.items?.map(v=>[v.image,v.images]),(!isUsed && !sddImageUrls(group.image,group.images).length?group.referenceImages:[]));
  if(!urls.length)return '<div class="image-placeholder">Chưa có ảnh</div>';
  return `<img class="product-image" src="${sddImageAttr(urls[0])}" alt="${sddImageAttr(group.name)}" loading="eager" decoding="async" referrerpolicy="no-referrer" data-alternates="${sddImageAttr(JSON.stringify(urls.slice(1)))}" onerror="sddRetryProductImage(this)">`;
}

function sddUsedImageReferences(products,used){
  // V135.3: Máy cũ chưa có ảnh thực tế sẽ để trống ("Chưa có ảnh"), không lấy ảnh minh họa của máy mới.
  return (Array.isArray(used)?used:[]).map(p=>({...p,referenceImages:[]}));
}

function variantLabel(v){
  const parts=[];

  if(v.memory){
    parts.push(`Dung lượng: ${v.memory}`);
  }

  if(v.color){
    parts.push(`Màu sắc: ${v.color}`);
  }

  return parts.length ? parts.join(" • ") : "Phiên bản";
}


function brandKey26(s){
  return String(s||'').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/[^a-z0-9]+/g,' ').trim();
}
const catalogBrandLogos = {
  "apple": "apple.svg",
  "xiaomi": "xiaomi.svg",
  "vivo": "vivo.svg",
  "oppo": "oppo.svg",
  "oneplus": "oneplus.svg",
  "honor": "honor.svg",
  "huawei": "huawei.png",
  "tecno": "tecno.svg",
  "realme": "realme.svg",
  "poco": "poco.svg",
  "nubia": "nubia.svg",
  "samsung": "samsung.svg",
  "motorola": "motorola.svg",
  "google": "google.svg",
  "asus": "asus.svg",
  "sony": "sony.svg",
  "iqoo": "iqoo.svg"
};

function renderCategoryFilters(){
  const flat = catalog45().filter(productMatchesMainCategory);

  const labels=new Map();
  for(const p of flat){
    const name=p.kvBrand;
    if(!name||/^(khác|không có|không thương hiệu|no brand|n\/a|tất cả|bán chạy|-)$/i.test(name))continue;
    const key=brandKey26(name);
    if(key&&!labels.has(key))labels.set(key,name);
  }
  const brandSet=new Set(labels.values());
  const preferredOrder = [
    "Xiaomi","Samsung","OPPO","vivo","Realme",
    "OnePlus","iQOO","HONOR","POCO","TECNO","Apple",
    "Huawei","Nubia","Motorola","Google","ASUS","Sony","Nothing"
  ];

  const brands = [...brandSet].map(name=>preferredOrder.find(x=>x.toLowerCase()===name.toLowerCase())||name).sort((a,b)=>{
    const ai=preferredOrder.indexOf(a);
    const bi=preferredOrder.indexOf(b);
    if(ai !== -1 || bi !== -1){
      if(ai === -1) return 1;
      if(bi === -1) return -1;
      return ai-bi;
    }
    return a.localeCompare(b,"vi");
  });

  if(PRODUCTS.length && ACTIVE_CATEGORY!=='Tất cả' && ACTIVE_CATEGORY!=='Bán chạy'){
    ACTIVE_CATEGORY=brands.find(name=>brandKey26(name)===brandKey26(ACTIVE_CATEGORY))||'Tất cả';
  }
  const scrollLeft = categoryFilters.scrollLeft;
  const focusedBrand = categoryFilters.contains(document.activeElement) ? document.activeElement.dataset.brand : null;
  let focusTarget;
  categoryFilters.replaceChildren();
  categoryFilters.parentElement.classList.toggle("sdd-brand-section-empty", !brands.length);
  const railBrands = brands.length > 1 ? [...brands, ...brands] : brands;
  railBrands.forEach((filter, index) => {
    const isCopy = index >= brands.length;
    const btn=document.createElement("button");
    btn.type="button";
    btn.className="category-btn sdd-brand-card" + (filter===ACTIVE_CATEGORY ? " active" : "");
    btn.dataset.brand=String(filter);
    btn.setAttribute('aria-label',filter);
    btn.setAttribute('aria-pressed',String(filter===ACTIVE_CATEGORY));
    if (isCopy) {
      btn.dataset.brandCopy = "";
      btn.tabIndex = -1;
      btn.setAttribute("aria-hidden", "true");
    }

    const label = document.createElement("span");
    label.className = "sdd-brand-fallback";
    label.textContent = filter;
    btn.appendChild(label);

    const key = brandKey26(filter);
    if (Object.hasOwn(catalogBrandLogos, key)) {
      const image = document.createElement("img");
      image.className = "sdd-brand-logo";
      image.alt = "";
      image.hidden = true;
      image.addEventListener("load", () => {
        image.hidden = false;
        label.hidden = true;
      }, { once: true });
      image.addEventListener("error", () => image.remove(), { once: true });
      btn.prepend(image);
      image.src = "/assets/brand-logos/" + catalogBrandLogos[key];
    }

    btn.addEventListener("click",()=>{
      ACTIVE_CATEGORY=document.body.matches(".shop-used,.shop-list,.sdd-home-all-mode") && ACTIVE_CATEGORY===filter ? "Tất cả" : filter;
      sddSaveCatalogFilters();
      sendAnalytics("filter_click",{action:"Hãng: "+filter});
      renderCategoryFilters();
      render();
      updateUrlFromState();
      document.querySelectorAll("[data-sdd-quick]").forEach(x=>x.classList.remove("active"));
    });

    if (!isCopy && focusedBrand === filter) focusTarget = btn;
    categoryFilters.appendChild(btn);
  });
  categoryFilters.scrollLeft = scrollLeft;
  focusTarget?.focus({ preventScroll: true });
  if(PRODUCTS.length)document.dispatchEvent(new Event('kv-brands-ready'));

  renderPriceFilters();
}

function startCatalogBrandMotion(rail) {
  if (!rail) return;
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  let frame = 0;
  let lastTime = 0;
  let offset = 0;
  let period = 0;
  let holdUntil = 0;
  let pointerInside = false;
  let touching = false;
  let visible = false;

  function canMove() {
    return period > 0 && visible && !reducedMotion.matches && !document.hidden &&
      !pointerInside && !touching && !rail.matches(":focus-within:has(:focus-visible)");
  }

  function schedule() {
    if (!frame && canMove()) {
      lastTime = 0;
      offset = rail.scrollLeft;
      frame = requestAnimationFrame(advance);
    }
  }

  function advance(now) {
    frame = 0;
    if (!canMove()) return;
    if (now >= holdUntil) {
      if (Math.abs(rail.scrollLeft - offset) > 1) offset = rail.scrollLeft;
      if (lastTime) offset = (offset + Math.min(50, now - lastTime) * 0.029) % period;
      rail.scrollLeft = offset;
      lastTime = now;
    } else {
      offset = rail.scrollLeft;
      lastTime = 0;
    }
    frame = requestAnimationFrame(advance);
  }

  function measure() {
    const cards = rail.querySelectorAll(".sdd-brand-card:not([data-brand-copy])");
    const copy = rail.querySelector("[data-brand-copy]");
    const width = rail.clientWidth;
    const gap = parseFloat(getComputedStyle(rail).columnGap) || 0;
    const minimum = width < 620 ? 88 : 120;
    if (width && cards.length) {
      const slot = Math.max(minimum, (width - gap * (cards.length - 1)) / cards.length);
      rail.style.setProperty("--brand-slot", Math.min(width, slot) + "px");
    }
    period = copy && width && !reducedMotion.matches
      ? copy.getBoundingClientRect().left - cards[0].getBoundingClientRect().left
      : 0;
    if (period > 0 && rail.scrollLeft >= period) rail.scrollLeft %= period;
    offset = rail.scrollLeft;
    schedule();
  }

  function restoreLater() {
    holdUntil = performance.now() + 1800;
    schedule();
  }

  rail.addEventListener("pointerenter", event => {
    if (event.pointerType === "mouse") pointerInside = true;
  });
  rail.addEventListener("pointerleave", () => {
    pointerInside = false;
    schedule();
  });
  rail.addEventListener("touchstart", () => { touching = true; }, { passive: true });
  for (const name of ["touchend", "touchcancel"]) {
    rail.addEventListener(name, () => {
      touching = false;
      restoreLater();
    }, { passive: true });
  }
  rail.addEventListener("wheel", restoreLater, { passive: true });
  rail.addEventListener("focusout", () => requestAnimationFrame(schedule));
  document.addEventListener("visibilitychange", schedule);
  reducedMotion.addEventListener("change", measure);
  new ResizeObserver(measure).observe(rail);
  new MutationObserver(measure).observe(rail, { childList: true });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    schedule();
  }).observe(rail);
}

startCatalogBrandMotion(categoryFilters);

function colorHex(name){
  const s=String(name||"").trim().toLowerCase();

  const map=[
    [["đen","black"], "#202124"],
    [["trắng","white"], "#f5f5f5"],
    [["xanh dương","blue","xanh biển"], "#6f8fe8"],
    [["xanh lá","green"], "#75b84f"],
    [["xanh"], "#70a7d9"],
    [["đỏ","red"], "#d84a4a"],
    [["hồng","pink"], "#e8a7bb"],
    [["tím","purple"], "#9a79d6"],
    [["bạc","silver"], "#c9ced4"],
    [["titan","titanium"], "#8a8a86"],
    [["xám","gray","grey"], "#8a8f98"],
    [["cam","orange"], "#e58a4a"],
    [["vàng","gold","yellow"], "#d8b15c"],
    [["nâu","brown"], "#8b6a55"],
    [["be","cream"], "#d8c8ae"]
  ];

  for(const [keys,hex] of map){
    if(keys.some(k=>s.includes(k))) return hex;
  }

  return "#d9dde3";
}


const COMPARE_STORAGE_KEY="sieudidong-compare-v1";
const MAX_COMPARE_ITEMS=2;
let COMPARE_ITEMS=[];

function saveCompareItems(){
  try{
    const payload=COMPARE_ITEMS.slice(0,2).map(group=>{
      const variant=getDefaultVariantForGroup(group);
      return {
        name:group.name,
        image:group.image||"",
        price:Number(variant?.price??group.price??0),
        onHand:Number(variant?.onHand??group.onHand??0)
      };
    });
    localStorage.setItem(COMPARE_STORAGE_KEY,JSON.stringify(payload));
  }catch(_){}
}

function loadCompareItems(){
  try{
    const saved=JSON.parse(localStorage.getItem(COMPARE_STORAGE_KEY)||"[]");
    if(!Array.isArray(saved)) return;
    const groups=groupItems(catalog45());
    const names=saved.map(x=>typeof x==="string"?x:x?.name).filter(Boolean);
    // Storage is the shared source of truth across search/detail navigation.
    // Preserve stored entries until live product data resolves, rather than dropping them.
    COMPARE_ITEMS=names.slice(0,MAX_COMPARE_ITEMS).map(name=>
      groups.find(g=>g.name===name)||COMPARE_ITEMS.find(g=>g.name===name)||
      (saved.find(x=>x&&x.name===name&&typeof x==="object")||{name,image:"",items:[]})
    );
  }catch(_){}
}

function isCompared(group){
  return COMPARE_ITEMS.some(x=>x.name===group.name);
}

function toggleCompare(group){
  // A product can be selected from another page or a different search result.
  // Always reconcile the shared selection before toggling, not only during fetch.
  loadCompareItems();
  const exists=isCompared(group);
  if(exists){
    COMPARE_ITEMS=COMPARE_ITEMS.filter(x=>x.name!==group.name);
  }else{
    if(COMPARE_ITEMS.length>=MAX_COMPARE_ITEMS){
      showCompareNotice("Chỉ có thể so sánh 2 máy cùng lúc.");
      return false;
    }
    COMPARE_ITEMS.push(group);
    sendAnalytics("filter_click",{action:"So sánh: "+group.name});
  }
  saveCompareItems();
  renderCompareBar();
  try{document.dispatchEvent(new CustomEvent("sdd-compare-changed",{detail:{items:COMPARE_ITEMS}}));}catch(_){}
  return true;
}

window.addEventListener("pageshow",()=>{loadCompareItems();renderCompareBar();});
window.addEventListener("storage",e=>{
  if(e.key===COMPARE_STORAGE_KEY){loadCompareItems();renderCompareBar();}
});

function showCompareNotice(message){
  let el=document.getElementById("compareNotice");
  if(!el){
    el=document.createElement("div");
    el.id="compareNotice";
    el.className="compare-notice";
    document.body.appendChild(el);
  }
  el.textContent=message;
  el.classList.add("show");
  clearTimeout(el._timer);
  el._timer=setTimeout(()=>el.classList.remove("show"),2200);
}

function renderCompareBar(){
  let bar=document.getElementById("compareBar");
  if(!COMPARE_ITEMS.length){bar?.remove();return;}
  if(!bar){
    bar=document.createElement("section");
    bar.id="compareBar";
    bar.setAttribute("aria-label","Máy đã chọn để so sánh");
    bar.setAttribute("aria-live","polite");
    document.body.append(bar);
  }
  const pair=COMPARE_ITEMS.length===2;
  bar.className="compare-bar show dock47"+(pair?" pair47":"");
  const el=(type,cls,label)=>{
    const n=document.createElement(type);n.className=cls;
    if(label)n.textContent=label;
    if(type==="button")n.type="button";
    return n;
  };
  const icon=path=>'<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
  function drop(index){
    loadCompareItems();
    if(index===-1)COMPARE_ITEMS=[];
    else COMPARE_ITEMS.splice(index,1);
    saveCompareItems();
    renderCompareBar();
    document.dispatchEvent(new CustomEvent("sdd-compare-changed",{detail:{items:COMPARE_ITEMS}}));
    if(!document.body.classList.contains("sdd-home-all-mode"))render();
  }
  const row=el("div","row47");
  COMPARE_ITEMS.forEach((g,i)=>{
    const card=el("div","device47");
    const art=el("div","pic47");
    art.innerHTML=icon("M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M11 18h2");
    if(g.image){
      const img=new Image();img.alt="";img.onerror=()=>img.remove();img.src=g.image;art.append(img);
    }
    const info=el("div","info47");
    const name=g.name.replace(/\s+\((?:Snapdragon|Dimensity|Pin |Chip |MediaTek|Exynos|Apple A|RAM |Helio).*\)$/i,"");
    info.title=g.name;
    info.append(el("strong","",name));
    const price=Number(getDefaultVariantForGroup(g)?.price||g.price);
    if(price>0)info.append(el("b","",price.toLocaleString("vi-VN")+" đ"));
    const remove=el("button","remove47");
    remove.setAttribute("aria-label","Bỏ "+g.name);
    remove.innerHTML=icon("M6 6l12 12M6 18L18 6");
    remove.onclick=()=>drop(i);
    card.append(art,info,remove);row.append(card);
  });
  if(pair)row.append(el("span","versus47","VS"));
  bar.replaceChildren(row);
  if(!pair){
    const hint=el("div","hint47","Chọn thêm 1 máy để so sánh");
    hint.prepend(el("b","","1/2"));bar.append(hint);return;
  }
  const actions=el("div","actions47");
  const clear=el("button","clear47");
  clear.innerHTML=icon("M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7")+"Xóa tất cả";
  clear.onclick=()=>drop(-1);
  const go=el("button","go47");
  go.innerHTML="So sánh 2 máy"+icon("M4 12h16m-6-6 6 6-6 6");
  go.onclick=openCompareModal;
  actions.append(clear,go);bar.append(actions);
}

async function fetchCompareSpecs(group){
  const cached=getCachedSpecs(group.name);
  if(cached?.specs?.length){
    return {
      ok:true,
      specs:cached.specs,
      source:"cache",
      error:""
    };
  }

  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),5000);

  try{
    const res=await fetch(
      "/api/specs?v=923&name="+encodeURIComponent(group.name),
      {cache:"no-store",signal:controller.signal}
    );

    if(!res.ok) throw new Error("HTTP "+res.status);

    const data=await res.json();

    if(Array.isArray(data.specs) && data.specs.length){
      saveCachedSpecs(group.name,data);
      return {
        ok:true,
        specs:data.specs,
        source:"api",
        error:""
      };
    }

    return {
      ok:false,
      specs:[],
      source:"none",
      error:"Chưa có dữ liệu thông số"
    };
  }catch(err){
    return {
      ok:false,
      specs:[],
      source:"error",
      error:err?.name==="AbortError"
        ? "Tải thông số quá lâu"
        : (err?.message||"Không tải được thông số")
    };
  }finally{
    clearTimeout(timer);
  }
}



let compareSpeechUtterance=null;
let compareSpeechText="";
let compareSpeechButton=null;

function cleanSpeechText(text=""){
  return String(text)
    .replace(/[#*_`>-]/g," ")
    .replace(/\s+/g," ")
    .trim();
}

function stopCompareSpeech(){
  try{
    speechSynthesis.cancel();
  }catch(_){}
  compareSpeechUtterance=null;
  if(compareSpeechButton){
    compareSpeechButton.classList.remove("speaking");
    compareSpeechButton.textContent="🔊 Nghe tư vấn";
  }
}

function getVietnameseSpeechVoice(){
  if(!("speechSynthesis" in window)) return null;

  const voices=speechSynthesis.getVoices?.()||[];

  // Chỉ chấp nhận voice tiếng Việt. Tuyệt đối không fallback sang voice mặc định.
  const exact=voices.find(v=>String(v.lang||"").toLowerCase()==="vi-vn");
  if(exact) return exact;

  const byLang=voices.find(v=>/^vi(?:-|_)/i.test(String(v.lang||"")));
  if(byLang) return byLang;

  const byName=voices.find(v=>/vietnamese|tiếng việt|tieng viet/i.test(String(v.name||"")));
  return byName||null;
}

async function waitForVietnameseSpeechVoice(timeoutMs=2000){
  const voice=getVietnameseSpeechVoice();
  if(voice) return voice;

  return new Promise(resolve=>{
    let finished=false;

    const finish=(value)=>{
      if(finished) return;
      finished=true;
      clearTimeout(timer);
      try{ speechSynthesis.removeEventListener("voiceschanged",onVoicesChanged); }catch(_){}
      resolve(value||null);
    };

    const onVoicesChanged=()=>{
      const found=getVietnameseSpeechVoice();
      if(found) finish(found);
    };

    try{
      speechSynthesis.addEventListener("voiceschanged",onVoicesChanged);
      speechSynthesis.getVoices?.();
    }catch(_){}

    const timer=setTimeout(()=>finish(getVietnameseSpeechVoice()),timeoutMs);
  });
}

async function speakCompareAdvice(text,button){
  if(!("speechSynthesis" in window)){
    showCompareNotice("Trình duyệt này chưa hỗ trợ đọc văn bản.");
    return;
  }

  const normalized=cleanSpeechText(text);
  if(!normalized){
    showCompareNotice("Chưa có nội dung AI để đọc.");
    return;
  }

  if(speechSynthesis.speaking && compareSpeechText===normalized){
    stopCompareSpeech();
    return;
  }

  stopCompareSpeech();

  const originalText=button.textContent;
  button.disabled=true;
  button.textContent="Đang tìm giọng Việt...";

  const viVoice=await waitForVietnameseSpeechVoice();

  button.disabled=false;
  button.textContent=originalText;

  if(!viVoice){
    showCompareNotice("Thiết bị chưa có giọng đọc tiếng Việt.");
    return;
  }

  compareSpeechText=normalized;
  compareSpeechButton=button;

  const utter=new SpeechSynthesisUtterance(normalized);
  utter.lang="vi-VN";
  utter.voice=viVoice;
  utter.rate=1.02;
  utter.pitch=1;
  utter.volume=1;

  utter.onstart=()=>{
    button.classList.add("speaking");
    button.textContent="⏹ Dừng đọc";
  };

  utter.onend=stopCompareSpeech;

  utter.onerror=()=>{
    stopCompareSpeech();
    showCompareNotice("Không phát được giọng đọc tiếng Việt trên thiết bị này.");
  };

  compareSpeechUtterance=utter;

  try{
    speechSynthesis.speak(utter);
  }catch(_){
    stopCompareSpeech();
    showCompareNotice("Không phát được giọng đọc tiếng Việt trên thiết bị này.");
  }
}

function mountAiVoiceButton(result,text){
  let bar=result.parentElement?.querySelector(".compare-ai-voicebar");
  if(!bar){
    bar=document.createElement("div");
    bar.className="compare-ai-voicebar";

    const hint=document.createElement("span");
    hint.textContent="Lười đọc? Nghe AI tư vấn";

    const btn=document.createElement("button");
    btn.type="button";
    btn.className="compare-ai-voice-btn";
    btn.textContent="🔊 Nghe tư vấn";

    bar.append(hint,btn);
    result.parentElement?.insertBefore(bar,result);

    btn.addEventListener("click",()=>{
      speakCompareAdvice(btn.dataset.text||"",btn);
    });
  }

  const btn=bar.querySelector(".compare-ai-voice-btn");
  if(btn){
    btn.dataset.text=String(text||"");
    btn.disabled=!String(text||"").trim();
  }
}


function renderAiCompareText(container,text){
  container.innerHTML="";
  const chunks=String(text||"").split(/\n+/).map(x=>x.trim()).filter(Boolean);

  chunks.forEach(line=>{
    const p=document.createElement("div");
    p.className="compare-ai-line";

    // Hỗ trợ tiêu đề/bullet đơn giản nhưng render bằng textContent để an toàn.
    if(/^#{1,3}\s+/.test(line)){
      p.classList.add("heading");
      line=line.replace(/^#{1,3}\s+/,"");
    }else if(/^(Nhận xét nhanh|Điểm mạnh|Máy phù hợp nhất|Kết luận|Lưu ý)\s*[:：]?/i.test(line)){
      p.classList.add("heading");
    }else if(/^[-•*]\s+/.test(line)){
      p.classList.add("bullet");
      line="• "+line.replace(/^[-•*]\s+/,"");
    }

    p.textContent=line;
    container.appendChild(p);
  });
}

function aiComparePayload(groups,specs){
  return groups.map((group,index)=>{
    const variant=getDefaultVariantForGroup(group);
    return {
      name:group.name,
      price:Number(variant?.price||0),
      inStock:Boolean(variant && Number(variant.onHand||0)>0),
      specs:Array.isArray(specs[index]) ? specs[index] : []
    };
  });
}

async function runAiCompare(groups,specs,need,button,result){
  stopCompareSpeech();
  button.disabled=true;
  delete button.dataset.retried;
  const requestId="cmp_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,10);
  const old=button.textContent;
  button.textContent="Gemini đang phân tích...";
  result.classList.add("loading");
  result.innerHTML='<div class="compare-ai-wait">Gemini đang đọc cấu hình và đối chiếu các máy...</div>';

  const waitNode=()=>result.querySelector(".compare-ai-wait");
  const statusTimer1=setTimeout(()=>{
    const el=waitNode();
    if(el) el.textContent="Gemini đang cân nhắc điểm mạnh, điểm yếu và mức giá...";
  },6000);
  const statusTimer2=setTimeout(()=>{
    const el=waitNode();
    if(el) el.textContent="Gemini đang hoàn thiện kết luận phù hợp với nhu cầu của bạn...";
  },14000);

  try{
    const controller=new AbortController();
    const timer=setTimeout(()=>controller.abort(),35000);

    let r;
    try{
      r=await fetch("/api/compare-ai",{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        signal:controller.signal,
        body:JSON.stringify({
          requestId,
          need,
          products:aiComparePayload(groups,specs)
        })
      });
    }finally{
      clearTimeout(timer);
    }

    const data=await r.json().catch(()=>({}));
    if(!r.ok){
      const sanitizePublicChatError=(value)=>{
        const raw=String(value||"").trim();
        if(!raw) return "Shop chưa phản hồi kịp. B thử lại xíu nha.";
        if(/\bAI\b|trí tuệ nhân tạo|gemini|model|token|rate limit|429/i.test(raw)){
          return "Shop chưa phản hồi kịp tin nhắn này. B thử lại sau xíu nha.";
        }
        return raw;
      };
      const message=sanitizePublicChatError(data.error);
      if((r.status===429 || r.status===502) && !button.dataset.retried){
        button.dataset.retried="1";
        const el=waitNode();
        if(el) el.textContent="Shop đang xử lý tin nhắn, chờ xíu nha...";
        await new Promise(resolve=>setTimeout(resolve,1200));

        const retryController=new AbortController();
        const retryTimer=setTimeout(()=>retryController.abort(),35000);
        try{
          const rr=await fetch("/api/compare-ai",{
            method:"POST",
            headers:{"Content-Type":"application/json"},
            signal:retryController.signal,
            body:JSON.stringify({
              requestId,
              need,
              products:aiComparePayload(groups,specs)
            })
          });
          const rd=await rr.json().catch(()=>({}));
          if(!rr.ok) throw new Error(rd.error||message);
          result.classList.remove("loading");
          renderAiCompareText(result,rd.text);
          mountAiVoiceButton(result,rd.text);
          return;
        }finally{
          clearTimeout(retryTimer);
        }
      }
      throw new Error(message);
    }

    result.classList.remove("loading");
    renderAiCompareText(result,data.text);
    mountAiVoiceButton(result,data.text);
  }catch(err){
    result.classList.remove("loading");
    result.innerHTML="";
    const error=document.createElement("div");
    error.className="compare-ai-error";
    error.textContent=err?.name==="AbortError" ? "Shop phản hồi hơi lâu, b thử lại xíu nha." : (err?.message||"Shop chưa phản hồi kịp, b thử lại sau xíu nha.");
    result.appendChild(error);
  }finally{
    clearTimeout(statusTimer1);
    clearTimeout(statusTimer2);
    button.disabled=false;
    button.textContent=old;
  }
}


function specMap(rows){
  const map=new Map();
  (rows||[]).forEach(r=>{
    if(r?.label) map.set(String(r.label).trim(),String(r.value||"").trim());
  });
  return map;
}

async function openCompareModal(){
  if(COMPARE_ITEMS.length<2){
    showCompareNotice("Chọn đủ 2 máy để so sánh.");
    return;
  }

  try{
    sendAnalytics("compare_create",{
      products:COMPARE_ITEMS.map(x=>x.name).slice(0,2)
    });
  }catch(_){}

  // V219: So sánh mở thành TRANG RIÊNG, không dùng popup/modal.
  saveCompareItems();
  window.location.href="/so-sanh.html";
}

// V45: one normalized catalog for the three home lanes.
let catalogReady45=false, homeSnapshot45=null, homeRank45=null, homePending45=false;
// V48. Apply every active criterion together, including after late grid updates.
function filterHome48(){
  if(!document.body.classList.contains("sdd-home-all-mode"))return;
  const home=document.getElementById("sddHomeAllProducts");
  const q=normalizeSearchText(searchInput.value);
  const tokens=q.split(" ").filter(Boolean);
  const brand=ACTIVE_CATEGORY==="Tất cả"?"":brandKey26(ACTIVE_CATEGORY);
  const range=priceFilterConfig(), priced=range!==PRICE_FILTERS[0];
  const cond=ACTIVE_CONDITION_FILTER!=="Tất cả"?ACTIVE_CONDITION_FILTER:"";
  const filtered=!!(brand||q||priced||cond);
  let visible=0,waiting=false;
  for(const section of home.querySelectorAll(".sdd-all-section")){
    const grid=section.querySelector(".sdd-all-grid");
    let count=0;
    for(const card of grid.children){
      if(!card.matches("article"))continue;
      const price=Number(card.dataset.price48);
      const cardCond=String(card.dataset.condition135||"");
      const match=(!brand || JSON.parse(card.dataset.kvBrands||"[]").includes(brand))
        && (!priced || price>0 && price>=range.min && price<range.max)
        && (!cond || cardCond===cond)
        && tokens.every(word=>card.dataset.search48.includes(word));
      card.classList.toggle("excluded48",!match);
      if(match)count++;
    }
    const loading=!!grid.querySelector(".wait44");
    waiting ||= loading;
    section.classList.toggle("excluded48",filtered&&!count&&!loading&&!grid.querySelector("a[href]")?.closest(".loading"));
    visible+=count;
  }
  document.getElementById("empty48").hidden=!filtered||waiting||visible>0;
}
document.addEventListener("sdd-home-grid-ready",filterHome48);
window.addEventListener("pageshow",filterHome48);

function queueHome45(){
  if(homePending45 || (homeSnapshot45===PRODUCTS && homeRank45===SEARCH_POPULAR_TERMS))return;
  homePending45=true;
  const paint=()=>{
    homePending45=false;
    if(!document.body.classList.contains("sdd-home-all-mode"))return;
    const lanes={phone:[],tablet:[],used:[]};
    for(const item of catalog45()){
      if(sddIsActualPhoneOrTablet(item))lanes[sddProductKind(item)]?.push(item);
    }
    for(const [kind,items] of Object.entries(lanes)){
      const path=sddMainCategoryPath(kind);
      const host=document.querySelector('[data-home-cat="'+path+'"]');
      if(!host)continue;
      const fragment=document.createDocumentFragment();
      appendCards45(sortGroups(groupItems(items)),fragment,true);
      if(!fragment.childElementCount){
        const empty=document.createElement("div");
        empty.className="empty loading";
        empty.textContent="Chưa có sản phẩm trong danh mục này.";
        fragment.append(empty);
      }
      host.replaceChildren(fragment);
    }
    document.dispatchEvent(new CustomEvent('sdd-home-grid-ready',{detail:{batch:true,path:'/may-cu'}}));
    homeSnapshot45=PRODUCTS;homeRank45=SEARCH_POPULAR_TERMS;
  };
  if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",paint,{once:true});
  else requestAnimationFrame(paint);
}
function render(){
  if(/^[/]phu-kien[/]?$/.test(location.pathname))return;
  if(document.body.classList.contains("sdd-home-all-mode")){
    if(PRODUCTS.length || catalogReady45)queueHome45();
    filterHome48();
    return;
  }
  if(!PRODUCTS.length && !catalogReady45)return;
  const q=searchInput.value.trim().toLowerCase();
  let items=catalog45().filter(p=>sddIsActualPhoneOrTablet(p) && (q ? true : productMatchesMainCategory(p)));

  if(!q && ACTIVE_CATEGORY==="Bán chạy"){
    const bestNames = typeof getBestSellerBaseNames==="function"
      ? new Set(getBestSellerBaseNames())
      : new Set();
    items = items.filter(x=>bestNames.has(x.baseName));
  }else if(ACTIVE_CATEGORY!=="Tất cả" && ACTIVE_CATEGORY!=="Bán chạy"){
    items=items.filter(x=>brandKey26(x.kvBrand)===brandKey26(ACTIVE_CATEGORY));
  }

  if(q){
    items=items.map((item,index)=>({item,index,rank:productSearchRank(item,q)}))
      .filter(entry=>entry.rank>0)
      .sort((a,b)=>b.rank-a.rank || a.index-b.index)
      .map(entry=>entry.item);
  }

  let groups=groupItems(items).filter(g=>g.items.some(sddIsActualPhoneOrTablet));
  groups=groups.filter(groupMatchesPrice).filter(groupMatchesCondition);
  const defaultSortOption=document.querySelector('#sortSelect option[value="default"]');
  if(defaultSortOption){
    defaultSortOption.textContent=ACTIVE_NAV_KIND==="used" ? "Theo mẫu máy" : "Tìm nhiều nhất";
  }
  groups=sortGroups(groups);


  summary.textContent="";

  if(!groups.length){
    if(q)__sddRefreshMissingSearch(q);
    grid.innerHTML='<div class="empty">Không tìm thấy sản phẩm phù hợp.</div>';
    return;
  }

  const fragment=document.createDocumentFragment();
  appendCards45(groups,fragment,false);
  grid.replaceChildren(fragment);
}
function appendCards45(groups,target,home){
  groups.forEach((group,index)=>{
    const variants=[...group.items];
    if(!variants.length) return;

    const defaultVariant=getDefaultVariantForGroup(group);

    const card=document.createElement("article");
    card.className="compact-product-card";
    card.dataset.price48=String(Number(defaultVariant?.price)||0);
    card.dataset.condition135=String(defaultVariant?.kvCondition || variants.find(v=>v?.kvCondition)?.kvCondition || "");
    card.dataset.search48=normalizeSearchText([group.name,...variants.map(v=>v.kvBrand)].join(" "));
    card.dataset.kvBrands=JSON.stringify([...new Set(group.items.map(v=>brandKey26(v.kvBrand)).filter(Boolean))]);
    card.tabIndex=0;

    const media=document.createElement("div");
    media.className="compact-product-media";
    media.innerHTML=imageHTML(group).replace('loading="eager"',index<5 && (!home || sddProductKind(variants[0])==="phone") ? 'loading="eager"' : 'loading="lazy"');
    const cardWebBadge=String(defaultVariant?.webBadge || variants.find(v=>v.webBadge)?.webBadge || "").trim();
    if(cardWebBadge){
      const wb=document.createElement("span");
      wb.className="sdd-web-badge-v132";
      wb.textContent=cardWebBadge;
      media.append(wb);
    }

    const body=document.createElement("div");
    body.className="compact-product-body";

    const title=document.createElement("div");
    title.className="compact-product-title";
    title.textContent=group.name;

    const price=document.createElement("div");
    price.className="compact-product-price";
    if(defaultVariant && Number(defaultVariant.originalPrice||0) > Number(defaultVariant.price||0) && Number(defaultVariant.price||0) > 0){
      const pct=Math.max(1,Math.round((1 - defaultVariant.price / defaultVariant.originalPrice) * 100));
      price.innerHTML=`<span>${money(defaultVariant.price)}</span><s class="sdd-orig-price-v132">${money(defaultVariant.originalPrice)}</s><em class="sdd-disc-pill-v132">-${pct}%</em>`;
    }else{
      price.textContent=defaultVariant ? money(defaultVariant.price) : "Liên hệ";
    }

    const meta=document.createElement("div");
    meta.className="compact-product-meta";

    const stock=document.createElement("span");
    const inStock=Boolean(defaultVariant && Number(defaultVariant.onHand||0)>0);
    stock.className="compact-stock " + (inStock ? "in-stock" : "out-stock");
    stock.textContent=inStock ? "✓ Còn hàng" : "Hết hàng";

    const buttons=document.createElement("div");
    buttons.className="compact-card-actions";

    const compareBtn=document.createElement("button");
    compareBtn.type="button";
    compareBtn.className="compact-compare-btn" + (isCompared(group) ? " active" : "");
    compareBtn.textContent=isCompared(group) ? "✓ Đã chọn" : "+ So sánh";
    compareBtn.addEventListener("click",(e)=>{
      e.stopPropagation();
      if(toggleCompare(group)){
        compareBtn.classList.toggle("active",isCompared(group));
        compareBtn.textContent=isCompared(group) ? "✓ Đã chọn" : "+ So sánh";
      }
    });

    const cta=document.createElement("button");
    cta.type="button";
    cta.className="compact-detail-btn";
    cta.textContent="Chi tiết";
    cta.addEventListener("click",(e)=>{
      e.stopPropagation();
      openInlineProductDetail(group,defaultVariant);
    });

    buttons.append(compareBtn,cta);
    meta.append(stock,buttons);

    body.append(title);
    showCondition34(body,defaultVariant||variants[0]);
    if(document.body.classList.contains('shop-used') && defaultVariant){
      const cond=defaultVariant.usedData?.condition || group.usedData?.condition || "";
      const details=[defaultVariant.memory,defaultVariant.color,cond].map(v=>String(v||'').trim()).filter(v=>v && !/^(mặc định|khác|chưa rõ|-)$/i.test(v));
      if(details.length){
        const info=document.createElement('div');
        info.className='used-variant';
        info.textContent=details.join(' · ');
        body.append(info);
      }
    }
    body.append(price,meta);
    card.append(media,body);

    const open=()=>openInlineProductDetail(group,defaultVariant);
    card.addEventListener("click",open);
    card.addEventListener("keydown",e=>{
      if(e.key==="Enter" || e.key===" "){
        e.preventDefault();
        open();
      }
    });

    target.appendChild(card);
  });
}


function relatedProductGroups(currentGroup, limit=3){
  const flat=catalog45();
  const allGroups=groupItems(flat);
  const currentVariant=getDefaultVariantForGroup(currentGroup);
  const currentPrice=Number(currentVariant?.price||0);
  const currentBrand=String(currentGroup.items?.[0]?.brand||"").trim().toLowerCase();
  const currentName=String(currentGroup.name||"").toLowerCase();

  // Nhận diện dòng máy để ưu tiên đúng họ sản phẩm, không lấy máy rẻ xa phân khúc để lấp đủ 3 ô.
  const familyOf=(name)=>{
    const n=String(name||"").toLowerCase();
    const rules=[
      [/\bk\s*\d{2,3}\b/, "redmi-k"],
      [/\bturbo\b/, "redmi-turbo"],
      [/\bnote\s*\d+\b/, "redmi-note"],
      [/\bfind\s*x\d+\b/, "oppo-find-x"],
      [/\bk\d+\s*turbo\b/, "oppo-k-turbo"],
      [/\bneo\s*\d+\b/, "iqoo-neo"],
      [/\bz\d+\b/, "iqoo-z"],
      [/\bx\d{2,3}\b/, "vivo-x"],
      [/\bace\s*\d+/, "oneplus-ace"],
      [/\boneplus\s*\d+/, "oneplus-number"],
      [/\bxiaomi\s*\d+/, "xiaomi-number"],
      [/\bhonor\s*win\b/, "honor-win"]
    ];
    for(const [re,key] of rules) if(re.test(n)) return key;
    return "";
  };

  const currentFamily=familyOf(currentName);
  if(!currentPrice || currentPrice<=0) return [];

  const minPrice=currentPrice*0.70;
  const maxPrice=currentPrice*1.30;

  return allGroups
    .filter(g=>g.name!==currentGroup.name)
    .map(g=>{
      const variant=getDefaultVariantForGroup(g);
      const price=Number(variant?.price||0);
      const brand=String(g.items?.[0]?.brand||"").trim().toLowerCase();
      const family=familyOf(g.name);
      const inStock=Number(variant?.onHand||0)>0;
      if(!price || price<minPrice || price>maxPrice) return null;

      const sameBrand=currentBrand && brand===currentBrand;
      const sameFamily=currentFamily && family===currentFamily;
      // Khác hãng chỉ được giữ khi cùng họ sản phẩm là bất khả thi; mặc định loại bỏ hoàn toàn.
      if(!sameBrand) return null;

      const priceGap=Math.abs(price-currentPrice)/currentPrice;
      let score=0;
      if(sameFamily) score+=1000;
      if(inStock) score+=150;
      score+=Math.max(0,300-Math.round(priceGap*1000));
      return {g,score,priceGap};
    })
    .filter(Boolean)
    .sort((a,b)=>(b.score-a.score)||(a.priceGap-b.priceGap))
    .slice(0,limit)
    .map(x=>x.g);
}



const SPEC_CACHE_PREFIX = "sieudidong-specs-v9-fixed-groups:";
const SPEC_CACHE_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

function specCacheKey(name){
  return SPEC_CACHE_PREFIX + String(name||"").toLowerCase().trim();
}

function getCachedSpecs(name){
  try{
    const raw=localStorage.getItem(specCacheKey(name));
    if(!raw) return null;

    const data=JSON.parse(raw);
    if(!data?.savedAt || !Array.isArray(data?.specs)) return null;
    if(Date.now()-Number(data.savedAt)>SPEC_CACHE_MAX_AGE) return null;

    return data;
  }catch(_){
    return null;
  }
}

function saveCachedSpecs(name,data){
  try{
    localStorage.setItem(specCacheKey(name),JSON.stringify({
      savedAt:Date.now(),
      specs:data.specs || [],
      sourceName:data.sourceName || "",
      sourceUrl:data.sourceUrl || ""
    }));
  }catch(_){}
}

function renderTechnicalSpecs(container,data){
  container.innerHTML="";

  if(!data || !Array.isArray(data.specs) || !data.specs.length){
    container.innerHTML='<div class="tech-spec-empty">Chưa có thông số kỹ thuật cho sản phẩm này.</div>';
    return;
  }

  const table=document.createElement("div");
  table.className="tech-spec-table";

  data.specs.forEach(row=>{
    const line=document.createElement("div");
    line.className="tech-spec-row";

    const label=document.createElement("div");
    label.className="tech-spec-label";

    const iconWrap=document.createElement("span");
    iconWrap.className="tech-spec-icon";
    const svgIcons={
      "Màn hình":'<svg viewBox="0 0 24 24"><rect x="4" y="3" width="16" height="14" rx="2"/><path d="M9 21h6M12 17v4"/></svg>',
      "Hệ điều hành":'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21h-4v-.09A1.7 1.7 0 0 0 8.6 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1.1-.4H3v-4h.09A1.7 1.7 0 0 0 4.6 8.6a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.1V3h4v.09A1.7 1.7 0 0 0 15.4 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9c.15.37.37.7.66.96.3.26.68.4 1.07.4H21v4h-.09a1.7 1.7 0 0 0-1.51.64z"/></svg>',
      "Camera sau":'<svg viewBox="0 0 24 24"><path d="M4 7h3l1.5-2h7L17 7h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z"/><circle cx="12" cy="13" r="4"/></svg>',
      "Camera trước":'<svg viewBox="0 0 24 24"><path d="M4 7h3l1.5-2h7L17 7h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2z"/><circle cx="12" cy="13" r="4"/></svg>',
      "CPU":'<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="1"/><rect x="9" y="9" width="6" height="6"/><path d="M9 2v4M15 2v4M9 18v4M15 18v4M2 9h4M2 15h4M18 9h4M18 15h4"/></svg>',
      "RAM":'<svg viewBox="0 0 24 24"><rect x="3" y="7" width="18" height="10" rx="2"/><path d="M7 10v4M10 10v4M14 10v4M17 10v4M6 17v2M18 17v2"/></svg>',
      "Bộ nhớ trong":'<svg viewBox="0 0 24 24"><ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12v7c0 1.7 3.6 3 8 3s8-1.3 8-3v-7"/></svg>',
      "Thẻ SIM":'<svg viewBox="0 0 24 24"><path d="M7 2h7l5 5v15H7z"/><path d="M10 12h2v2h-2zM14 12h2v2h-2zM10 16h2v2h-2zM14 16h2v2h-2z"/></svg>',
      "Dung lượng pin":'<svg viewBox="0 0 24 24"><rect x="2" y="6" width="18" height="12" rx="2"/><path d="M22 10v4M5 9h9v6H5z"/></svg>',
      "Thiết kế":'<svg viewBox="0 0 24 24"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M10 19h4"/></svg>'
    };
    iconWrap.innerHTML=svgIcons[row.label]||svgIcons["Thiết kế"];

    const labelText=document.createElement("span");
    labelText.className="tech-spec-label-text";
    labelText.textContent=row.label;
    label.append(iconWrap,labelText);

    const value=document.createElement("div");
    value.className="tech-spec-value";
    value.textContent=String(row.value || "").replace(/\r/g, "").replace(/\n[ \t]*\n+/g, "\n").trim();

    line.append(label,value);
    table.appendChild(line);
  });

  container.appendChild(table);
}

async function loadTechnicalSpecs(productName,container){
  const cached=getCachedSpecs(productName);

  if(cached){
    renderTechnicalSpecs(container,cached);
  }else{
    container.innerHTML='<div class="tech-spec-loading">Đang tải thông số kỹ thuật...</div>';
  }

  try{
    const res=await fetch(
      "/api/specs?v=923&name="+encodeURIComponent(productName),
      {cache:"no-store"}
    );

    if(!res.ok) throw new Error("HTTP "+res.status);

    const data=await res.json();

    if(Array.isArray(data.specs) && data.specs.length){
      saveCachedSpecs(productName,data);
      renderTechnicalSpecs(container,data);
    }else if(!cached){
      renderTechnicalSpecs(container,null);
    }
  }catch(err){
    console.error("Technical specs:",err);

    // Nếu đã có cache thì giữ nguyên cache; không làm ảnh hưởng trang sản phẩm.
    if(!cached){
      container.innerHTML='<div class="tech-spec-empty">Chưa xác minh được đúng model để lấy thông số kỹ thuật.</div>';
    }
  }
}


function slugifyProductName(text=""){
  return String(text)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g,"")
    .replace(/đ/g,"d")
    .replace(/Đ/g,"D")
    .toLowerCase()
    .replace(/\([^)]*\)/g," ")
    .replace(/[^a-z0-9]+/g,"-")
    .replace(/^-+|-+$/g,"");
}

function groupSlug(group){
  if(!group) return "";
  if(typeof group === "string") return slugifyProductName(group);
  const base=slugifyProductName(group.name || "");
  if(group.sourceType==="used" && group.usedItemId){
    const uid=slugifyProductName(group.usedItemId);
    if(uid) return `${base}--${uid}`;
  }
  return base;
}

function productUrl(groupOrName=""){
  return "/san-pham/" + groupSlug(groupOrName);
}

function currentProductSlug(){
  const m=location.pathname.match(/^\/san-pham\/([^/?#]+)/i);
  return m ? decodeURIComponent(m[1]) : "";
}

function findGroupBySlug(slug){
  if(!slug || !PRODUCTS.length) return null;

  const groups=groupItems(catalog45());
  return groups.find(g=>groupSlug(g)===slug) || groups.find(g=>slugifyProductName(g.name)===slug) || null;
}

function openProductFromUrl(){
  const slug=currentProductSlug();
  if(!slug) return false;

  const group=findGroupBySlug(slug);
  if(!group) return false;

  const variants=[...group.items];
  const defaultVariant=variants.sort((a,b)=>{
    const stockDiff=(b.onHand>0)-(a.onHand>0);
    if(stockDiff!==0) return stockDiff;
    return Number(a.price||0)-Number(b.price||0);
  })[0] || null;

  openInlineProductDetail(group,defaultVariant,{updateUrl:false});
  return true;
}

function openInlineProductDetail(group,initialVariant,options={}){
  
  sendAnalytics("product_view",{product:String(group?.name||"")});
  sendAnalytics("detail_click",{product:String(group?.name||"")});
  updateSeoForProduct(group,initialVariant || group?.items?.[0]);
if(!inlineProductDetail) return;

  if(options.updateUrl !== false){
    const slug=groupSlug(group);
    const url=productUrl(group);
    if(location.pathname !== url){
      history.pushState(
        {view:"detail", slug},
        "",
        url
      );
    }
  }

  const variants=[...group.items];

  // V868: khi mở chi tiết luôn chọn biến thể có giá thấp nhất đang còn hàng.
  // Nếu toàn bộ biến thể hết hàng thì dùng giá thấp nhất của toàn bộ model.
  // Không phụ thuộc vào biến thể tình cờ được truyền từ card, để giá đầu trang luôn ổn định.
  const initialCandidates=variants.filter(v=>Number(v.onHand||0)>0 && Number(v.price||0)>0);
  const fallbackCandidates=variants.filter(v=>Number(v.price||0)>0);
  const initialPool=initialCandidates.length ? initialCandidates : (fallbackCandidates.length ? fallbackCandidates : variants);
  let selected=[...initialPool].sort((a,b)=>{
    const pa=Number(a.price||0);
    const pb=Number(b.price||0);
    if(pa!==pb) return pa-pb;
    // Cùng giá thì ưu tiên ROM GỐC để trải nghiệm mặc định nhất quán.
    const ar=/rom\s*g[oố]c/i.test(String(a.rom||"")) ? 0 : 1;
    const br=/rom\s*g[oố]c/i.test(String(b.rom||"")) ? 0 : 1;
    return ar-br;
  })[0] || initialVariant || variants[0] || null;

  let selectedColor=selected?.color || "";
  let selectedMemory=selected?.memory || "";
  let selectedRom=selected?.rom || "";
  let selectedQuality=selected?.quality || "";

  inlineProductDetail.innerHTML="";

  const shell=document.createElement("div");
  shell.className="detail-page inline-detail-page product23 p24";

  const topbar=document.createElement("div");
  topbar.className="inline-detail-topbar";

  const backBtn=document.createElement("button");
  backBtn.type="button";
  backBtn.className="inline-back-btn";
  backBtn.textContent="← Về trang chủ";
  backBtn.addEventListener("click",()=>{
    // Về đúng trang chủ và xóa trạng thái sản phẩm/bộ lọc trên URL.
    window.location.href="/";
  });

  topbar.appendChild(backBtn);

  const breadcrumb=document.createElement("div");
  breadcrumb.className="detail-breadcrumb";
  const brand=group.items[0]?.brand || "Điện thoại";
  const kind=sddProductKind(group.items[0]||group);
  const category=document.createElement('a');
  category.href=kind==='used'?'/may-cu':kind==='tablet'?'/may-tinh-bang':'/dien-thoai';
  category.textContent=kind==='used'?'Máy cũ':kind==='tablet'?'Máy tính bảng':'Điện thoại';
  const homeLink=document.createElement('a');
  homeLink.href='/';homeLink.textContent='Trang chủ';
  breadcrumb.append(homeLink,'  ›  ',category);
  if(brand && category.textContent!==brand)breadcrumb.append('  ›  ',brand);
  const heading=document.createElement("div");
  heading.className="detail-heading";

  const title=document.createElement("h2");
  title.textContent=group.name;

  const statusTop=document.createElement("div");
  statusTop.className="detail-status-top";

  const detailCompareBtn=document.createElement("button");
  detailCompareBtn.type="button";
  detailCompareBtn.className="detail-compare-btn" + (isCompared(group) ? " active" : "");
  detailCompareBtn.setAttribute('aria-pressed',String(isCompared(group)));
  detailCompareBtn.innerHTML=isCompared(group)?'✓ Đã chọn':'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="7" height="15" rx="2"/><rect x="14" y="5" width="7" height="15" rx="2"/></svg>So sánh';
  detailCompareBtn.addEventListener("click",(e)=>{
    e.stopPropagation();
    if(toggleCompare(group)){
      detailCompareBtn.classList.toggle("active",isCompared(group));
      detailCompareBtn.setAttribute('aria-pressed',String(isCompared(group)));
  detailCompareBtn.innerHTML=isCompared(group)?'✓ Đã chọn':'<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="7" height="15" rx="2"/><rect x="14" y="5" width="7" height="15" rx="2"/></svg>So sánh';
    }
  });

  const modelParts=group.name.match(/^(.+?)\s*\(([^()]+)\)\s*$/);
  if(modelParts){
    title.textContent=modelParts[1];
    const subtitle=document.createElement('span');
    subtitle.className='p23sub';
    subtitle.textContent=modelParts[2];
    title.append(subtitle);
  }
  heading.append(title);

  const main=document.createElement("div");
  main.className="detail-main";

  const gallery=document.createElement("div");
  gallery.className="detail-gallery";

  const imageBox=document.createElement("div");
  imageBox.className="detail-image-box";
  imageBox.innerHTML=imageHTML(group);

  gallery.append(imageBox);

  const usedGalleryImages=group.sourceType==="used" ? (group.images?.length?group.images:(selected?.images||[])) : [];
  if(usedGalleryImages.length>1){
    const thumbs=document.createElement("div");
    thumbs.className="used-detail-thumbs";
    usedGalleryImages.forEach((src,i)=>{
      const b=document.createElement("button");
      b.type="button";
      b.className="used-detail-thumb"+(i===0?" active":"");
      b.innerHTML=`<img src="${src}" alt="Ảnh thực tế ${i+1}">`;
      b.addEventListener("click",()=>{
        thumbs.querySelectorAll(".used-detail-thumb").forEach(x=>x.classList.remove("active"));
        b.classList.add("active");
        imageBox.innerHTML=`<img class="product-image" src="${src}" alt="${group.name} - ảnh thực tế ${i+1}" loading="eager">`;
      });
      thumbs.appendChild(b);
    });
    gallery.appendChild(thumbs);
  }

  const info=document.createElement("div");
  info.className="detail-info";

  const priceRow=document.createElement("div");
  priceRow.className="detail-price-row";

  const price=document.createElement("div");
  price.className="detail-price";

  const webNoteBox=document.createElement("div");
  webNoteBox.className="sdd-web-note-v132";
  webNoteBox.hidden=true;

  priceRow.setAttribute("aria-live","polite");
  priceRow.append(price,statusTop);

  const chooseText=document.createElement("div");
  chooseText.className="detail-choose-text";
  chooseText.textContent="Chọn phiên bản";

  const compareHint=document.createElement("div");
  compareHint.className="detail-compare-hint";
  compareHint.textContent="Chọn máy này rồi chọn thêm ít nhất 1 máy khác để so cấu hình.";

  const colorRow=document.createElement("div");
  colorRow.className="detail-option-row";
  const colorLabel=document.createElement("div");
  colorLabel.className="detail-option-label";
  colorLabel.textContent="Màu sắc";
  const colorOptions=document.createElement("div");
  colorOptions.className="detail-color-options";
  const colorNote=document.createElement("span");
  colorNote.className="detail-color-note";
  colorRow.append(colorLabel,colorOptions);

  const memoryRow=document.createElement("div");
  memoryRow.className="detail-option-row";
  const memoryLabel=document.createElement("div");
  memoryLabel.className="detail-option-label";
  memoryLabel.textContent="Dung lượng";
  const memoryOptions=document.createElement("div");
  memoryOptions.className="detail-memory-options";
  memoryRow.append(memoryLabel,memoryOptions);

  const romRow=document.createElement("div");
  romRow.className="detail-option-row";
  const romLabel=document.createElement("div");
  romLabel.className="detail-option-label";
  romLabel.textContent="ROM";
  const romOptions=document.createElement("div");
  romOptions.className="detail-memory-options detail-rom-options";
  romRow.append(romLabel,romOptions);

  const qualityRow=document.createElement("div");
  qualityRow.className="detail-option-row";
  const qualityLabel=document.createElement("div");
  qualityLabel.className="detail-option-label";
  qualityLabel.textContent="Tình trạng / Pin";
  const qualityOptions=document.createElement("div");
  qualityOptions.className="detail-memory-options detail-quality-options";
  qualityRow.append(qualityLabel,qualityOptions);

  const detailActions=document.createElement("div");
  detailActions.className="detail-actions";

  const buyZaloBtn=document.createElement("a");
  buyZaloBtn.className="detail-buy-zalo-btn";
  buyZaloBtn.href=SIEUDIDONG_ZALO_URL;
  buyZaloBtn.target="_blank";
  buyZaloBtn.rel="noopener noreferrer";
  buyZaloBtn.dataset.analyticsZaloBound="1";
  buyZaloBtn.title="Liên hệ nhân viên qua Zalo";
  buyZaloBtn.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 14v-3a9 9 0 0 1 18 0v5q0 5-7 5M3 11h4v7H5a2 2 0 0 1-2-2zM21 11h-4v7h2a2 2 0 0 0 2-2z"/></svg>Liên hệ nhân viên';
  buyZaloBtn.addEventListener("click",()=>{
    try{ sendAnalytics("zalo_click",{source:"product_detail",product:group.name}); }catch(_){}
  });

  detailActions.append(buyZaloBtn,detailCompareBtn);
  const copy=document.createElement('button');
  copy.type='button';
  copy.className='p24copy';
  copy.title='Sao chép liên kết sản phẩm';
  copy.setAttribute('aria-label',copy.title);
  copy.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="8" width="12" height="13" rx="2"/><path d="M15 5V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h1"/></svg><span>Chia sẻ</span>';
  const copyLabel=copy.querySelector('span');
  let feedbackTimer;
  copy.onclick=async()=>{
    const url=new URL(productUrl(group),location.origin).href;
    try{
      await navigator.clipboard.writeText(url);
      copyLabel.textContent='Đã chép';
      clearTimeout(feedbackTimer);
      feedbackTimer=setTimeout(()=>copyLabel.textContent='Chia sẻ',1900);
    }catch{
      window.prompt('Sao chép liên kết sản phẩm',url);
    }
  };
  copyLabel.setAttribute('aria-live','polite');
  breadcrumb.append(copy);

  const infoBox=document.createElement("div");
  infoBox.className="detail-info-box";
  infoBox.innerHTML=`
    <div class="detail-info-box-title">Thông tin sản phẩm</div>
    <div class="detail-info-line"><span>Hãng</span><strong>${brand}</strong></div>
    <div class="detail-info-line"><span>Số phiên bản</span><strong>${variants.length}</strong></div>
    <div class="detail-info-line"><span>Tình trạng</span><strong class="js-stock-text"></strong></div>
  `;

  info.append(heading,priceRow);
  if(variants.some(v=>v.color||v.memory||v.rom||v.quality))info.append(chooseText);
  if(group.sourceType==="used" && group.usedData){
    const ud=group.usedData;
    const usedBox=document.createElement("div");
    usedBox.className="used-detail-info";
    usedBox.innerHTML=`
      <div class="used-detail-badge">Ảnh thực tế đúng chiếc máy đang bán</div>
      ${ud.condition?`<div><span>Ngoại hình</span><strong>${ud.condition}</strong></div>`:""}
      ${ud.rom?`<div><span>ROM</span><strong>${ud.rom}</strong></div>`:""}
      ${ud.battery?`<div><span>Tình trạng pin</span><strong>${ud.battery}</strong></div>`:""}
      ${ud.warranty?`<div><span>Bảo hành</span><strong>${ud.warranty}</strong></div>`:""}
      ${ud.accessories?`<div><span>Phụ kiện</span><strong>${ud.accessories}</strong></div>`:""}
      ${ud.note?`<p>${ud.note}</p>`:""}
    `;
    info.appendChild(usedBox);
  }
  if(variants.some(v=>v.color)) info.appendChild(colorRow);
  if(variants.some(v=>v.memory)) info.appendChild(memoryRow);
  if(variants.some(v=>v.rom)) info.appendChild(romRow);
  if(variants.some(v=>v.quality)) info.appendChild(qualityRow);
  info.appendChild(detailActions);

  const related=document.createElement("aside");
  related.className="detail-related";

  const relatedTitle=document.createElement("div");
  relatedTitle.className="detail-related-title";
  relatedTitle.textContent="Sản phẩm tương tự";
  related.appendChild(relatedTitle);

  const relatedGroups=relatedProductGroups(group,3);

  if(!relatedGroups.length){
    const empty=document.createElement("div");
    empty.className="detail-related-empty";
    empty.textContent="Chưa có sản phẩm tương tự.";
    related.appendChild(empty);
  }else{
    relatedGroups.forEach(rg=>{
      const rv=[...rg.items].sort((a,b)=>{
        const stockDiff=(b.onHand>0)-(a.onHand>0);
        if(stockDiff!==0) return stockDiff;
        return Number(a.price||0)-Number(b.price||0);
      })[0];

      const item=document.createElement("button");
      item.type="button";
      item.className="detail-related-item";
      item.setAttribute('role','link');item.tabIndex=0;
      item.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();item.click()}});

      const thumb=document.createElement("div");
      thumb.className="detail-related-thumb";
      thumb.innerHTML=imageHTML(rg);

      const text=document.createElement("div");
      text.className="detail-related-text";

      const name=document.createElement("div");
      name.className="detail-related-name";
      name.textContent=rg.name;

      const p=document.createElement("div");
      p.className="detail-related-price";
      p.textContent=rv ? money(rv.price) : "Liên hệ";

      text.append(name);
      showCondition34(text,rv);
      text.append(p);
      item.append(thumb,text);
      item.addEventListener("click",()=>openInlineProductDetail(rg,rv));

      related.appendChild(item);
    });
  }

  main.append(gallery,info);

  const note=document.createElement("section");
  note.className="detail-note detail-note-compact";
  const noteBody=document.createElement("div");
  noteBody.className="detail-note-body";
  noteBody.textContent="Giá và tình trạng hàng được cập nhật thường xuyên theo màu sắc và dung lượng đang chọn.";

  const technical=document.createElement("section");
  technical.className="technical-spec-section";

  const technicalTitle=document.createElement("div");
  technicalTitle.className="technical-spec-title";
  technicalTitle.textContent="Thông số kỹ thuật";

  const technicalBody=document.createElement("div");
  technicalBody.className="technical-spec-body";

  technical.append(technicalTitle,technicalBody);

  const lower=document.createElement('div');
  lower.className='p23lower';
  lower.append(technical,related);
  technical.tabIndex=-1;
  const links=document.createElement('div');
  links.className='p23links';
  links.innerHTML='<button type="button"><svg viewBox="0 0 24 24"><rect x="5" y="3" width="14" height="18" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/></svg>Thông số kỹ thuật</button><a href="/tra-cuu-bao-hanh"><svg viewBox="0 0 24 24"><path d="M12 2 3 6v6q1 6 9 10 8-4 9-10V6Z M8 12l3 3 5-6"/></svg>Chính sách bảo hành</a>';
  links.firstElementChild.onclick=()=>{technical.focus({preventScroll:true});technical.scrollIntoView({block:'start'})};
  info.append(links);
  const expand=document.createElement('button');
  expand.type='button';expand.className='p23zoom';expand.setAttribute('aria-label','Phóng to ảnh sản phẩm');
  expand.innerHTML='<svg viewBox="0 0 24 24"><circle cx="10" cy="10" r="7"/><path d="M15 15l6 6M7 10h6m-3-3v6"/></svg>';
  const zoom=document.createElement('dialog');
  zoom.className='p23viewer';zoom.setAttribute('aria-label','Ảnh sản phẩm');
  zoom.innerHTML='<button type="button" aria-label="Đóng ảnh">×</button><img alt="">';
  const enlarge=()=>{
    const img=imageBox.querySelector('img');
    if(!img||!img.naturalWidth||zoom.open)return;
    const big=zoom.querySelector('img');
    big.src=img.currentSrc||img.src;big.alt=img.alt||group.name;
    zoom.showModal();
  };
  expand.onclick=enlarge;
  imageBox.addEventListener('click',enlarge);
  zoom.onclick=()=>zoom.close();
  gallery.append(expand);
  shell.append(breadcrumb,main,lower,zoom);
  inlineProductDetail.appendChild(shell);

  const colors=[...new Set(variants.map(v=>v.color).filter(Boolean))];
  // V907: sắp dung lượng theo bộ nhớ lưu trữ trước, sau đó RAM.
  // Ví dụ: 12/256 → 16/256 → 12/512 → 16/512.
  const memories=[...new Set(variants.map(v=>v.memory).filter(Boolean))].sort((a,b)=>{
    const parseMemory=(value)=>{
      const text=String(value||"").trim().toUpperCase().replace(/\s+/g,"");
      const m=text.match(/^(\d+)(?:GB|G)?\/(\d+)(TB|T|GB|G)?$/i);
      if(m){
        const ram=Number(m[1])||0;
        let storage=Number(m[2])||0;
        if(/^(TB|T)$/i.test(m[3]||"")) storage*=1024;
        return {storage,ram};
      }
      const one=text.match(/^(\d+)(TB|T|GB|G)?$/i);
      if(one){
        let storage=Number(one[1])||0;
        if(/^(TB|T)$/i.test(one[2]||"")) storage*=1024;
        return {storage,ram:0};
      }
      return {storage:Number.MAX_SAFE_INTEGER,ram:Number.MAX_SAFE_INTEGER};
    };
    const A=parseMemory(a), B=parseMemory(b);
    return (A.storage-B.storage) || (A.ram-B.ram) || String(a).localeCompare(String(b),"vi",{numeric:true});
  });
  const roms=[...new Set(variants.map(v=>v.rom).filter(Boolean))].sort((a,b)=>{
    // V868: ROM GỐC luôn đứng trước các lựa chọn ROM/ngôn ngữ khác.
    const rank=(value)=>{
      const t=String(value||"").trim().toUpperCase();
      if(/ROM\s*G[ỐO]C/.test(t)) return 0;
      if(/TIẾNG\s*VIỆT|TIENG\s*VIET/.test(t)) return 1;
      return 2;
    };
    const d=rank(a)-rank(b);
    return d || String(a).localeCompare(String(b),"vi");
  });
  const qualities=[...new Set(variants.map(v=>v.quality).filter(Boolean))];
  const colorButtons=new Map();
  const memoryButtons=new Map();
  const romButtons=new Map();
  const qualityButtons=new Map();
  const stockText=statusTop;

  // V905: Mỗi thuộc tính chỉ sáng khi còn hàng trong đúng tổ hợp các thuộc tính đang chọn.
  // Không tự đổi ROM/màu/dung lượng sang biến thể khác khi khách bấm lựa chọn.
  function variantMatchesSelection(v, ignoreType=""){
    if(ignoreType!=="color" && selectedColor && v.color!==selectedColor) return false;
    if(ignoreType!=="memory" && selectedMemory && v.memory!==selectedMemory) return false;
    if(ignoreType!=="rom" && selectedRom && v.rom!==selectedRom) return false;
    if(ignoreType!=="quality" && selectedQuality && v.quality!==selectedQuality) return false;
    return true;
  }

  function findVariant(){
    const exact=variants.filter(v=>variantMatchesSelection(v));
    if(!exact.length) return null;
    return [...exact].sort((a,b)=>{
      const stockDiff=(Number(b.onHand||0)>0)-(Number(a.onHand||0)>0);
      if(stockDiff!==0) return stockDiff;
      return Number(a.price||0)-Number(b.price||0);
    })[0] || null;
  }

  // V906: tồn kho thuộc tính đi theo chuỗi lựa chọn thực tế của KiotViet.
  // ROM: chỉ cần ROM đó có ít nhất một variant còn hàng.
  // Màu: xét trong ROM đang chọn, KHÔNG khóa theo dung lượng cũ.
  // Dung lượng: xét đúng ROM + màu đang chọn.
  // Nhờ vậy một lựa chọn còn hàng trên web không bị làm mờ chỉ vì thuộc tính khác
  // của lần chọn trước không tương thích. Không tự nhảy lựa chọn của khách.
  function attrHasCompatibleStock(type,value){
    return variants.some(v=>{
      if(Number(v.onHand||0)<=0) return false;
      if(v[type]!==value) return false;

      if(type==="rom") return true;
      if(type==="color"){
        if(selectedRom && v.rom!==selectedRom) return false;
        if(selectedQuality && v.quality!==selectedQuality) return false;
        return true;
      }
      if(type==="memory"){
        if(selectedRom && v.rom!==selectedRom) return false;
        if(selectedColor && v.color!==selectedColor) return false;
        if(selectedQuality && v.quality!==selectedQuality) return false;
        return true;
      }
      if(type==="quality"){
        if(selectedRom && v.rom!==selectedRom) return false;
        if(selectedColor && v.color!==selectedColor) return false;
        if(selectedMemory && v.memory!==selectedMemory) return false;
        return true;
      }
      return true;
    });
  }

  function enforceMemoryButtonOrder(){
    // V908: DOM luôn giữ đúng thứ tự dung lượng, kể cả sau khi đổi ROM/màu
    // hoặc update trạng thái tồn kho. appendChild node cũ sẽ chỉ di chuyển vị trí,
    // không tạo lại nút và không làm mất event listener.
    memories.forEach((mem,index)=>{
      const btn=memoryButtons.get(mem);
      if(btn){
        btn.style.order=String(index);
        memoryOptions.appendChild(btn);
      }
    });
  }

  function updateAvailability(){
    enforceMemoryButtonOrder();
    colorButtons.forEach((btn,color)=>{
      const disabled=!attrHasCompatibleStock("color",color);
      btn.classList.toggle("disabled",disabled);
      btn.disabled=disabled;
      btn.setAttribute("aria-disabled",String(disabled));
      btn.title=disabled ? `${color} hiện hết hàng với ROM/phiên bản đang chọn` : color;
    });
    memoryButtons.forEach((btn,mem)=>{
      const disabled=!attrHasCompatibleStock("memory",mem);
      btn.classList.toggle("disabled",disabled);
      btn.disabled=disabled;
      btn.setAttribute("aria-disabled",String(disabled));
      btn.title=disabled ? `${mem} hiện hết hàng với màu/ROM đang chọn` : mem;
    });
    romButtons.forEach((btn,rom)=>{
      const disabled=!attrHasCompatibleStock("rom",rom);
      btn.classList.toggle("disabled",disabled);
      btn.disabled=disabled;
      btn.setAttribute("aria-disabled",String(disabled));
      btn.title=disabled ? `${displayRomLabel(rom)} hiện hết hàng với màu/dung lượng đang chọn` : displayRomLabel(rom);
    });
    qualityButtons.forEach((btn,q)=>{
      const disabled=!attrHasCompatibleStock("quality",q);
      btn.classList.toggle("disabled",disabled);
      btn.disabled=disabled;
      btn.setAttribute("aria-disabled",String(disabled));
    });
  }
  function updateUI(){
    selected=findVariant();
    showCondition34(heading,selected);

    if(selected){
      // V905: giữ nguyên lựa chọn khách đã bấm; không tự nhảy sang thuộc tính khác.

      // Đổi ảnh theo đúng biến thể màu/dung lượng đang chọn.
      // Nếu biến thể có ảnh riêng từ KiotViet thì dùng ảnh đó.
      if(selected.image && group.sourceType!=="used"){
        const currentImg=imageBox.querySelector(".product-image");

        if(currentImg){
          if(currentImg.src !== selected.image){
            currentImg.src=selected.image;
            currentImg.alt=`${group.name} - ${selectedColor || ""}`.trim();
          }
        }else{
          imageBox.innerHTML=`
            <img
              class="product-image"
              src="${selected.image}"
              alt="${group.name} - ${selectedColor || ""}"
              loading="eager"
              referrerpolicy="no-referrer"
              onerror="this.style.display='none';this.parentElement.innerHTML='<div class=&quot;image-placeholder&quot;>Chưa có ảnh</div>'"
            >
          `;
        }
      }

      if(Number(selected.originalPrice||0) > Number(selected.price||0) && Number(selected.price||0) > 0){
        const pct=Math.max(1,Math.round((1 - selected.price / selected.originalPrice) * 100));
        price.innerHTML=`<span>${money(selected.price)}</span><s class="sdd-orig-price-v132">${money(selected.originalPrice)}</s><em class="sdd-disc-pill-v132">-${pct}%</em>`;
      }else{
        price.textContent=money(selected.price);
      }
      const noteText=String(selected.webNote||"").trim();
      if(noteText){
        webNoteBox.textContent=noteText;
        webNoteBox.hidden=false;
        if(!webNoteBox.parentElement && priceRow.parentElement) priceRow.insertAdjacentElement("afterend",webNoteBox);
      }else{
        webNoteBox.hidden=true;
      }
      const inStock=Number(selected.onHand||0)>0;
      const stockLabel=inStock ? "✓ Còn hàng" : "Hết hàng";

      statusTop.textContent=stockLabel;
      statusTop.classList.toggle("out",!inStock);
      stockText.textContent=inStock ? "Còn hàng" : "Hết hàng";
      stockText.classList.toggle("out",!inStock);
    }else{
      // Tổ hợp khách đang giữ không tồn tại: tuyệt đối không tự nhảy sang variant khác.
      // Hiển thị hết hàng thay vì giữ lại giá/trạng thái của lựa chọn trước.
      price.textContent="—";
      statusTop.textContent="Hết hàng";
      statusTop.classList.add("out");
      stockText.textContent="Hết hàng";
      stockText.classList.add("out");
    }

    colorButtons.forEach((btn,color)=>{
      btn.classList.toggle("active",color===selectedColor);
    });

    memoryButtons.forEach((btn,mem)=>{
      btn.classList.toggle("active",mem===selectedMemory);
    });
    romButtons.forEach((btn,rom)=>{
      btn.classList.toggle("active",rom===selectedRom);
    });
    qualityButtons.forEach((btn,q)=>{
      btn.classList.toggle("active",q===selectedQuality);
    });

    colorNote.textContent=selectedColor||"";
    info.querySelectorAll('.detail-option-row button').forEach(b=>b.setAttribute('aria-pressed',String(b.classList.contains('active'))));
    updateAvailability();
  }

  colors.forEach(color=>{
    const btn=document.createElement("button");
    btn.type="button";
    btn.className="detail-color-swatch";
    btn.title=color;btn.setAttribute("aria-label",color);

    const swatch=document.createElement("span");
    swatch.style.background=colorHex(color);
    btn.append(swatch,document.createTextNode(color));

    btn.addEventListener("click",()=>{
      if(btn.disabled || btn.classList.contains("disabled")) return;
      selectedColor=color;
      updateUI();
    });

    colorButtons.set(color,btn);
    colorOptions.appendChild(btn);
  });

  if(colors.length){
    colorOptions.appendChild(colorNote);
  }

  memories.forEach(mem=>{
    const btn=document.createElement("button");
    btn.type="button";
    btn.className="detail-memory-btn";
    btn.textContent=mem;

    btn.addEventListener("click",()=>{
      if(btn.disabled || btn.classList.contains("disabled")) return;
      selectedMemory=mem;
      updateUI();
    });

    // V909: khóa thứ tự hiển thị ngay trên chính nút bằng CSS order.
    // Cách này không thể bị một lần append/render cũ phía sau làm đảo lại.
    btn.style.order=String(memories.indexOf(mem));
    memoryButtons.set(mem,btn);
    memoryOptions.appendChild(btn);
  });

  // V908: chốt lại thứ tự ngay sau khi render lần đầu.
  enforceMemoryButtonOrder();

  function displayRomLabel(value){
    const raw=String(value||"").trim();
    const t=raw.toUpperCase();
    if(/ROM\s*G[ỐO]C/.test(t)) return "ROM GỐC";
    if(/TIẾNG\s*VIỆT|TIENG\s*VIET/.test(t)) return "ROM TIẾNG VIỆT";
    return /^ROM\b/i.test(raw) ? raw : `ROM ${raw}`.trim();
  }

  roms.forEach(rom=>{
    const btn=document.createElement("button");
    btn.type="button";
    btn.className="detail-memory-btn";
    btn.textContent=displayRomLabel(rom);
    btn.addEventListener("click",()=>{
      if(btn.disabled || btn.classList.contains("disabled")) return;
      selectedRom=rom;
      updateUI();
    });
    romButtons.set(rom,btn);
    romOptions.appendChild(btn);
  });

  qualities.forEach(q=>{
    const btn=document.createElement("button");
    btn.type="button";
    btn.className="detail-memory-btn";
    btn.textContent=q;
    btn.addEventListener("click",()=>{
      if(btn.disabled || btn.classList.contains("disabled")) return;
      selectedQuality=q;
      updateUI();
    });
    qualityButtons.set(q,btn);
    qualityOptions.appendChild(btn);
  });

  productGrid.hidden=true;
  inlineProductDetail.hidden=false;

  document.body.classList.add("detail-view-active");
  window.scrollTo({top:0,left:0,behavior:"auto"});
  if(!history.state || history.state.view!=="detail"){
    history.pushState({view:"detail"},"",location.href);
  }
  updateUI();
  loadTechnicalSpecs(group.name,technicalBody);
}

function closeInlineProductDetail(){
  if(location.pathname.startsWith("/san-pham/")){
    history.back();
    return;
  }

  if(!inlineProductDetail) return;
  inlineProductDetail.hidden=true;
  inlineProductDetail.innerHTML="";
  productGrid.hidden=false;
  document.body.classList.remove("detail-view-active");
  window.scrollTo({top:0,left:0,behavior:"auto"});
}


window.addEventListener("popstate",()=>{
  const slug=currentProductSlug();

  if(slug){
    const group=findGroupBySlug(slug);
    if(group){
      const variants=[...group.items];
      const defaultVariant=variants.sort((a,b)=>{
        const stockDiff=(b.onHand>0)-(a.onHand>0);
        if(stockDiff!==0) return stockDiff;
        return Number(a.price||0)-Number(b.price||0);
      })[0] || null;

      openInlineProductDetail(group,defaultVariant,{updateUrl:false});
      return;
    }
  }

  if(inlineProductDetail){
    inlineProductDetail.hidden=true;
    inlineProductDetail.innerHTML="";
  }

  productGrid.hidden=false;
  document.body.classList.remove("detail-view-active");
  window.scrollTo({top:0,left:0,behavior:"auto"});
});


function usedPublicToProducts(items){
  const seenIds=new Set();
  return (Array.isArray(items)?items:[]).map((x,idx)=>{
    let uid=String(x.id||`row_${idx+1}`);
    if(seenIds.has(uid)) uid=`${uid}_${idx+1}`;
    seenIds.add(uid);
    const attrs=[{name:"Dung lượng",value:x.memory||""},{name:"Màu",value:x.color||""},{name:"ROM",value:x.rom||""},{name:"Tình trạng",value:x.condition||""},{name:"Pin",value:x.battery||""}].filter(v=>v.value);
    const usedData={condition:x.condition||"",rom:x.rom||"",battery:x.battery||"",warranty:x.warranty||"",accessories:x.accessories||"",note:x.note||"",status:x.status||"available"};
    const images=sddImageUrls(x.images);
    const image=images[0]||"";
    return {id:`used-${uid}`,code:`USED-${uid}`,name:x.name||"Máy cũ",brand:canonicalBrand(x.brand)||detectBrand(x.name||""),categoryName:"Máy cũ",rootCategoryName:"Máy cũ",
      sourceType:"used",usedItemId:uid,basePrice:Number(x.price||0),image,images,attributes:attrs,usedData,
      variants:[{id:`used-${uid}`,code:`USED-${uid}`,name:x.name||"Máy cũ",price:Number(x.price||0),onHand:x.status==="sold"?0:1,image,images,attributes:attrs,usedData}]};
  });
}
async function loadUsedPublicProducts(){
  try{const r=await fetch("/api/used-products?ts="+Date.now(),{cache:"no-store"});const d=await r.json();if(!r.ok) throw new Error(d?.error||"Không tải được máy cũ");return usedPublicToProducts(d.items||[])}
  catch(e){console.warn("Used products:",e);return []}
}

async function load(){
  try{
    const [res,usedProducts]=await Promise.all([
      fetch("/api/products?ts="+Date.now(),{cache:"no-store"}),
      loadUsedPublicProducts()
    ]);

    if(!res.ok){
      throw new Error("HTTP "+res.status);
    }

    const data=await res.json();

    if(!Array.isArray(data.products)){
      throw new Error("Invalid product data");
    }

    // V332: cập nhật dữ liệu nền nhưng KHÔNG dựng lại trang chi tiết đang mở.
    // Trước đây load() chạy định kỳ rồi gọi openProductFromUrl() -> openInlineProductDetail()
    // và hàm chi tiết có scrollTo(0,0), vì vậy khách đang đọc phía dưới bị nhảy lên đầu.
    const detailWasOpen=!!(currentProductSlug() && inlineProductDetail && !inlineProductDetail.hidden);

    const next45=[...data.products,...sddUsedImageReferences(data.products,usedProducts)];
    catalogReady45=true;
    if(PRODUCTS.length && JSON.stringify(PRODUCTS)===JSON.stringify(next45)){
      updatedAt.textContent="Cập nhật lúc "+new Date().toLocaleTimeString("vi-VN");
      return;
    }
    PRODUCTS=next45;
    saveProductCache(PRODUCTS);

    // V954: Rehydrate compare selections after the live product list arrives.
    // Previously this happened only when a product cache existed at startup;
    // on a cold load the detail button and bottom compare bar could disagree.
    loadCompareItems();
    renderCompareBar();

    updatedAt.textContent=data.stale
      ? "Đang hiển thị dữ liệu gần nhất"
      : "Cập nhật lúc "+new Date().toLocaleTimeString("vi-VN");

    if(detailWasOpen){
      // Chỉ làm mới dữ liệu trong bộ nhớ. DOM chi tiết hiện tại được giữ nguyên,
      // nên thông số/sản phẩm tương tự tải nền không làm mất vị trí cuộn.
      return;
    }

    renderMainCategoryMenu();
    renderCategoryFilters();
    render();

    if(currentProductSlug()){
      openProductFromUrl();
    }

  }catch(err){
    console.error(err);

    // Không xóa bảng đang hiển thị nếu lần refresh sau bị lỗi.
    if(PRODUCTS.length){
      updatedAt.textContent="Đang hiển thị dữ liệu gần nhất";
      return;
    }

    // Lần mở đầu tiên mà API lỗi thì thử cache trình duyệt.
    loadStateFromUrl();
if(document.getElementById("sortSelect")){
  document.getElementById("sortSelect").value=ACTIVE_SORT;
}

if(loadProductCache()){
      updatedAt.textContent="Đang hiển thị dữ liệu gần nhất";
      renderCategoryFilters();
      render();
      return;
    }

    updatedAt.textContent="Không thể cập nhật";
    document.querySelectorAll('[data-home-cat]:not([data-home-cat="/phu-kien"]) .wait44').forEach(el=>{
      const a=document.createElement('a');a.href=el.parentNode.dataset.homeCat;
      a.textContent="Chưa tải được sản phẩm. Thử lại";
      el.classList.remove('wait44');el.replaceChildren(a);
    });
    grid.innerHTML='<div class="empty">Không tải được bảng giá. Vui lòng tải lại trang sau ít phút.</div>';
  }
}

// Nạp dữ liệu tìm kiếm phổ biến gần nhất để trang mặc định sắp xếp ngay.
if(document.body.matches(".sdd-home-all-mode,.shop-list,.shop-used"))loadStateFromUrl();
loadSearchPopularityCache();

// Nạp danh sách bán chạy gần nhất trước để tab mặc định hiển thị ngay.
loadBestSellerCache();

// V785: tên/giá/tồn iPhone bám KiotViet theo dữ liệu sống, không giữ tên cũ trong cache 24h.
// Hiện cache sản phẩm ngay nếu có, rồi cập nhật nền.
if(loadProductCache()){
  updatedAt.textContent="Đang cập nhật...";
  renderMainCategoryMenu();
  loadCompareItems();
  renderCompareBar();
  renderCategoryFilters();
  render();

  if(currentProductSlug()){
    openProductFromUrl();
  }
}

load();

// Tự đồng bộ lại KiotViet mỗi 60 giây và khi người dùng quay lại tab.
// fetch /api/products có no-store + ts nên tên iPhone đổi trên KiotViet không bị trình duyệt giữ bản cũ.
let __sddLiveKiotSyncBusy=false;
async function __sddLiveKiotSync(){
  if(__sddLiveKiotSyncBusy) return;
  __sddLiveKiotSyncBusy=true;
  try{ await load(); }finally{ __sddLiveKiotSyncBusy=false; }
}
setInterval(()=>{ if(!document.hidden) __sddLiveKiotSync(); },60000);
document.addEventListener("visibilitychange",()=>{
  if(!document.hidden) __sddLiveKiotSync();
});

loadBestSellers();
loadSearchPopularity();
// V332: bỏ timer load() trùng lặp. __sddLiveKiotSync phía trên đã cập nhật KiotViet mỗi 60 giây.
setInterval(loadBestSellers,60*60*1000);


const searchSuggestions=document.getElementById("searchSuggestions");
// V968: A missing model may be absent from a stale KiotViet snapshot.
// Refresh at most once per exact query in this page session; never block typing.
const __sddSearchRefreshAttempted=new Set();
let __sddSearchRefreshTimer=null;
function __sddRefreshMissingSearch(query){
  const q=normalizeSearchText(query);
  if(q.length<3 || __sddSearchRefreshAttempted.has(q))return;
  clearTimeout(__sddSearchRefreshTimer);
  __sddSearchRefreshTimer=setTimeout(async()=>{
    if(normalizeSearchText(searchInput.value)!==q)return;
    if(catalog45().some(p=>sddIsActualPhoneOrTablet(p)&&productSearchRank(p,q)>0))return;
    __sddSearchRefreshAttempted.add(q);
    try{
      const r=await fetch('/api/products?refresh=1&ts='+Date.now(),{cache:'no-store'});
      if(!r.ok)return;
      const d=await r.json();
      if(!Array.isArray(d.products)||!d.products.length)return;
      const used=PRODUCTS.filter(p=>p?.sourceType==='used');
      PRODUCTS=[...d.products,...sddUsedImageReferences(d.products,used)];
      saveProductCache(PRODUCTS);
      renderMainCategoryMenu();renderCategoryFilters();render();renderSearchSuggestions();
    }catch(e){console.warn('Search catalog refresh:',e)}
  },850);
}


// V959: Ưu tiên tên bắt đầu bằng từ khóa, vẫn tìm được tên/model nằm giữa.
// Một ký tự chỉ gợi ý theo chữ đầu để tránh kết quả nhiễu.
function productSearchRank(item, query){
  const q=normalizeSearchText(query);
  if(!q) return 0;
  const names=[item?.fullName,item?.baseName,item?.parentName].map(normalizeSearchText);
  let rank=0;
  for(const name of names){
    if(!name) continue;
    if(name===q) rank=Math.max(rank,100);
    else if(name.startsWith(q)) rank=Math.max(rank,90);
    else if(q.length>=2 && name.split(' ').some(word=>word.startsWith(q))) rank=Math.max(rank,65);
    else if(q.length>=2 && name.includes(q)) rank=Math.max(rank,40);
  }
  return rank;
}

function getSearchSuggestionGroups(query,limit=5){
  const q=String(query||"").trim().toLowerCase();
  if(!q) return [];
  let items=catalog45().filter(p=>sddIsActualPhoneOrTablet(p));
  items=items.map((item,index)=>({item,index,rank:productSearchRank(item,q)}))
    .filter(entry=>entry.rank>0)
    .sort((a,b)=>b.rank-a.rank || a.index-b.index)
    .map(entry=>entry.item);
  // Gom theo model sau khi xếp hạng để các gợi ý đầu luôn phù hợp nhất.
  if(!items.length)__sddRefreshMissingSearch(q);
  return groupItems(items).slice(0,limit);
}

function closeSearchSuggestions(){
  if(!searchSuggestions) return;
  searchSuggestions.hidden=true;
  searchSuggestions.innerHTML="";
}

function renderSearchSuggestions(){
  if(!searchSuggestions) return;
  const q=searchInput.value.trim();
  if(!q){
    closeSearchSuggestions();
    return;
  }

  const groups=getSearchSuggestionGroups(q,5);
  searchSuggestions.innerHTML="";

  if(!groups.length){
    const empty=document.createElement("div");
    empty.className="search-suggestion-empty";
    empty.textContent="Không tìm thấy sản phẩm.";
    searchSuggestions.appendChild(empty);
    searchSuggestions.hidden=false;
    return;
  }

  groups.forEach(group=>{
    const variant=getDefaultVariantForGroup(group);
    const row=document.createElement("button");
    row.type="button";
    row.className="search-suggestion-item";

    const media=document.createElement("div");
    media.className="search-suggestion-image";
    media.innerHTML=imageHTML(group);

    const info=document.createElement("div");
    info.className="search-suggestion-info";

    const name=document.createElement("div");
    name.className="search-suggestion-name";
    name.textContent=group.name;

    const bottom=document.createElement("div");
    bottom.className="search-suggestion-bottom";

    const price=document.createElement("span");
    price.className="search-suggestion-price";
    price.textContent=variant?money(variant.price):"Liên hệ";

    const stock=document.createElement("span");
    const inStock=Boolean(variant&&Number(variant.onHand||0)>0);
    stock.className="search-suggestion-stock "+(inStock?"in":"out");
    stock.textContent=inStock?"Còn hàng":"Hết hàng";

    bottom.append(price,stock);
    info.append(name,bottom);
    row.append(media,info);

    row.addEventListener("pointerdown",e=>e.preventDefault());
    row.addEventListener("click",()=>{
      closeSearchSuggestions();
      searchInput.blur();
      openInlineProductDetail(group,variant);
    });

    searchSuggestions.appendChild(row);
  });

  const all=document.createElement("button");
  all.type="button";
  all.className="search-suggestion-all";
  all.textContent="Xem tất cả kết quả cho “"+q+"”";
  all.addEventListener("pointerdown",e=>e.preventDefault());
  all.addEventListener("click",()=>{
    closeSearchSuggestions();
    searchInput.blur();
    render();
    updateUrlFromState();
    document.querySelector(".catalog-overview")?.scrollIntoView({behavior:"smooth",block:"start"});
  });
  searchSuggestions.appendChild(all);
  searchSuggestions.hidden=false;
}

searchInput.addEventListener("focus",renderSearchSuggestions);
document.addEventListener("pointerdown",e=>{
  if(!e.target.closest(".commerce-search")) closeSearchSuggestions();
});

searchInput.addEventListener("input",()=>{
  render();
  renderSearchSuggestions();
  updateUrlFromState();
});
onlyStock.addEventListener("change",render);

clearSearch.addEventListener("click",()=>{
  searchInput.value="";
  updateUrlFromState();
  searchInput.focus();
  closeSearchSuggestions();
  render();
});



const commerceCategoryBtn=document.getElementById("commerceCategoryBtn");
const commerceCategoryMenu=document.querySelector(".commerce-category-menu");

if(commerceCategoryBtn && commerceCategoryMenu){
  commerceCategoryBtn.addEventListener("click",(e)=>{
    e.stopPropagation();
    const open=commerceCategoryMenu.classList.toggle("open");
    commerceCategoryBtn.setAttribute("aria-expanded",open ? "true":"false");
  });

  document.addEventListener("click",(e)=>{
    if(!commerceCategoryMenu.contains(e.target)){
      commerceCategoryMenu.classList.remove("open");
      commerceCategoryBtn.setAttribute("aria-expanded","false");
    }
  });
}





const sortSelect=document.getElementById("sortSelect");

if(sortSelect){
  sortSelect.value=ACTIVE_SORT;
  sortSelect.addEventListener("change",()=>{
    ACTIVE_SORT=sortSelect.value || "default";
    sendAnalytics("filter_click",{action:"Sắp xếp: "+ACTIVE_SORT});
    render();
    updateUrlFromState();
  });
}


if(searchInput){
  searchInput.addEventListener("input",trackSearchQuery);
  searchInput.addEventListener("change",()=>commitSearchAnalytics(false));
  searchInput.addEventListener("keydown",e=>{if(e.key==="Enter")commitSearchAnalytics(false);});
}
window.addEventListener("pagehide",()=>commitSearchAnalytics(true));
const analyticsZaloButton=document.getElementById("zaloConsultBtn");
if(analyticsZaloButton){ analyticsZaloButton.dataset.analyticsZaloBound="1"; analyticsZaloButton.addEventListener("click",()=>sendAnalytics("zalo_click",{source:"zalo_consult"})); }

if(!location.pathname.startsWith("/san-pham/")) updateSeoForHome();


if(document.visibilityState==="visible") sendAnalytics("heartbeat",{trafficSource:INITIAL_TRAFFIC_SOURCE});
setInterval(()=>{ if(document.visibilityState==="visible") sendAnalytics("heartbeat",{trafficSource:INITIAL_TRAFFIC_SOURCE}); },60000);
document.addEventListener("visibilitychange",()=>{
  if(document.visibilityState==="visible") sendAnalytics("heartbeat",{trafficSource:INITIAL_TRAFFIC_SOURCE});
});



/* =========================================================
   V137 - AI Chat tư vấn sản phẩm / Siêu Di Động
   ========================================================= */
window.__AI_CHAT_V138_READY=true;
const aiChatPanel=document.getElementById("aiChatPanel");
const aiChatClose=document.getElementById("aiChatClose");
const aiChatMore=document.getElementById("aiChatMore");
const aiChatMoreMenu=document.getElementById("aiChatMoreMenu");
const aiChatClearHistory=document.getElementById("aiChatClearHistory");
const aiChatMessages=document.getElementById("aiChatMessages");
const aiChatForm=document.getElementById("aiChatForm");
const aiChatInput=document.getElementById("aiChatInput");
const aiChatSend=document.getElementById("aiChatSend");
const aiChatEmojiToggle=document.getElementById("aiChatEmojiToggle");
const aiChatEmojiPicker=document.getElementById("aiChatEmojiPicker");
const aiChatSuggestions=document.getElementById("aiChatSuggestions");
const aiHumanHandoff=document.getElementById("aiHumanHandoff");
const aiHumanZaloBtn=document.getElementById("aiHumanZaloBtn");
const zaloConsultBtn=document.getElementById("zaloConsultBtn");
const aiChatFloatLabel=document.getElementById("aiChatFloatLabel");
const aiMobileZaloDirect=document.getElementById("aiMobileZaloDirect");

const aiChatIconImg=document.querySelector("#zaloConsultBtn .ai-round-logo img");

async function loadPublicAiChatIcon(){
  if(!aiChatIconImg) return;
  try{
    const r=await fetch("/api/ai-chat-icon?ts="+Date.now(),{cache:"no-store"});
    const data=await r.json().catch(()=>({}));
    if(r.ok && data.iconUrl) aiChatIconImg.src=data.iconUrl;
  }catch(_){}
}

loadPublicAiChatIcon();
document.addEventListener("visibilitychange",()=>{
  if(document.visibilityState==="visible") loadPublicAiChatIcon();
});


const AI_CHAT_HISTORY=[];
const AI_CHAT_SESSION_KEY="sdd_ai_chat_session_v473";
const AI_CHAT_CONVERSATION_KEY="sdd_ai_chat_conversation_v473";
const AI_CHAT_CONVERSATION_TTL=24*60*60*1000;
function aiChatReadConversation(){
  try{
    const data=JSON.parse(localStorage.getItem(AI_CHAT_CONVERSATION_KEY)||"null");
    if(!data||typeof data!=="object") return null;
    if(!Number(data.updatedAt)||Date.now()-Number(data.updatedAt)>AI_CHAT_CONVERSATION_TTL){
      localStorage.removeItem(AI_CHAT_CONVERSATION_KEY);
      localStorage.removeItem(AI_CHAT_SESSION_KEY);
      return null;
    }
    return data;
  }catch(_){ return null; }
}
function aiChatWriteConversation(patch={}){
  try{
    const prev=aiChatReadConversation()||{};
    const next={...prev,...patch,updatedAt:Date.now()};
    localStorage.setItem(AI_CHAT_CONVERSATION_KEY,JSON.stringify(next));
    return next;
  }catch(_){ return null; }
}
function aiChatGetSessionId(){
  try{
    const saved=aiChatReadConversation();
    let id=String(saved?.sessionId||localStorage.getItem(AI_CHAT_SESSION_KEY)||"");
    if(!/^[a-zA-Z0-9_-]{12,90}$/.test(id)){
      id="sdd_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,12);
    }
    localStorage.setItem(AI_CHAT_SESSION_KEY,id);
    aiChatWriteConversation({sessionId:id});
    return id;
  }catch(_){
    return "sdd_"+Date.now().toString(36)+"_"+Math.random().toString(36).slice(2,12);
  }
}
let AI_CHAT_SESSION_ID=aiChatGetSessionId();
function aiChatSaveHistory(userText,assistantText,data={}){
  const u=String(userText||"").trim(), a=String(assistantText||"").trim();
  if(!u&&!a)return;
  fetch("/api/ai-chat-history",{
    method:"POST",
    headers:{"Content-Type":"application/json"},
    keepalive:true,
    body:JSON.stringify({
      sessionId:AI_CHAT_SESSION_ID,
      visitorId:analyticsVisitorId(),
      userText:u,
      assistantText:a,
      sentAt:Date.now(),
      page:location.pathname+location.search,
      needsHuman:data?.needsHuman===true,
      source:data?.source||"",
      intent:data?.understoodIntent||data?.intent||""
    })
  }).catch(()=>{});
}


function parseAiChatSuggestions(raw=""){
  return String(raw||"")
    .split(/\r?\n/)
    .map(line=>line.trim())
    .filter(Boolean)
    .slice(0,8)
    .map(line=>{
      const pos=line.indexOf("|");
      if(pos<0){
        const text=line.slice(0,80).trim();
        return {label:text,question:text};
      }
      const label=line.slice(0,pos).trim().slice(0,50);
      const question=line.slice(pos+1).trim().slice(0,300);
      return {label:label||question,question:question||label};
    })
    .filter(x=>x.label&&x.question);
}

function renderAiChatSuggestions(raw=""){
  if(!aiChatSuggestions) return;
  const items=parseAiChatSuggestions(raw);
  if(!items.length) return;

  aiChatSuggestions.innerHTML="";
  items.forEach(item=>{
    const btn=document.createElement("button");
    btn.type="button";
    btn.dataset.aiQuestion=item.question;
    btn.textContent=item.label;
    aiChatSuggestions.appendChild(btn);
  });icons49();
}

let AI_CHAT_BEHAVIOR={typingEnabled:true,initialDelayMin:2800,initialDelayMax:4500,bubbleDelayMin:1500,bubbleDelayMax:2800,interMessageMin:900,interMessageMax:1800};
let AI_CHAT_STAFF_NAMES=["Hải","Minh Đang","Tiến"];
const AI_CHAT_STAFF_KEY="sdd_chat_staff_name_v2";
const AI_CHAT_LAST_STAFF_KEY="sdd_chat_last_staff_name_v1";
let AI_CHAT_ASSIGNED_STAFF="";
function aiChatApplyStaffFromConfig(rawNames){
  const names=(Array.isArray(rawNames)?rawNames:[]).map(x=>String(x||"").trim()).filter(Boolean).slice(0,20);
  if(names.length) AI_CHAT_STAFF_NAMES=names;
  let selected=AI_CHAT_ASSIGNED_STAFF;
  const savedConversation=aiChatReadConversation();
  const savedStaff=String(savedConversation?.staffName||"").trim();
  if(AI_CHAT_STAFF_NAMES.includes(savedStaff)){
    selected=savedStaff;
    AI_CHAT_ASSIGNED_STAFF=savedStaff;
  }
  if(!AI_CHAT_STAFF_NAMES.includes(selected)){
    let last="";
    try{last=localStorage.getItem(AI_CHAT_LAST_STAFF_KEY)||"";}catch(_){}
    let pool=AI_CHAT_STAFF_NAMES.filter(n=>n!==last);
    if(!pool.length) pool=AI_CHAT_STAFF_NAMES.slice();
    selected=pool[Math.floor(Math.random()*pool.length)]||AI_CHAT_STAFF_NAMES[0]||"Nhân viên";
    AI_CHAT_ASSIGNED_STAFF=selected;
    try{localStorage.setItem(AI_CHAT_LAST_STAFF_KEY,selected);}catch(_){}
    aiChatWriteConversation({staffName:selected,sessionId:AI_CHAT_SESSION_ID});
  }

  // Chỉ hiện tên + trạng thái online sau khi quy trình kết nối lần đầu hoàn tất.
  // Tránh vừa mở chat đã lộ tên nhân viên trước màn hình "Đang kết nối...".
  let hasWelcomed=false;
  try{hasWelcomed=aiChatReadConversation()?.welcomed===true;}catch(_){}
  if(hasWelcomed||!aiChatPanel.hidden){
    const el=document.getElementById("chatStaffName");
    const status=document.getElementById("chatStaffStatus") || el?.parentElement?.querySelector("span");
    if(el) el.textContent=selected;
    if(status) status.style.visibility="";
  }
  return selected;
}

let aiChatWelcomeLoaded=false;
let aiChatWelcomePromise=null;
let AI_CHAT_WELCOME_TEXT="Chào bạn, cần tìm máy tầm giá nào hoặc muốn hỏi gì về Siêu Di Động?";
let AI_CHAT_WELCOME_TEXTS=[AI_CHAT_WELCOME_TEXT];
const AI_CHAT_LAST_WELCOME_KEY="sdd_ai_chat_last_welcome_v1";
const AI_CHAT_WELCOME_SHOWN_KEY="sdd_ai_chat_welcome_shown_v471";
function aiChatPickWelcome(){
  const list=(Array.isArray(AI_CHAT_WELCOME_TEXTS)?AI_CHAT_WELCOME_TEXTS:[]).map(x=>String(x||"").trim()).filter(Boolean);
  if(!list.length) return AI_CHAT_WELCOME_TEXT;
  let last="";
  try{last=localStorage.getItem(AI_CHAT_LAST_WELCOME_KEY)||"";}catch(_){}
  let pool=list.filter(x=>x!==last);
  if(!pool.length) pool=list.slice();
  const chosen=pool[Math.floor(Math.random()*pool.length)]||list[0]||AI_CHAT_WELCOME_TEXT;
  try{localStorage.setItem(AI_CHAT_LAST_WELCOME_KEY,chosen);}catch(_){}
  return chosen;
}

async function aiChatGenerateLiveWelcome(staffName){
  let previous="";
  try{ previous=localStorage.getItem(AI_CHAT_LAST_WELCOME_KEY)||""; }catch(_){}
  try{
    const r=await fetch("/api/ai-welcome-live",{
      method:"POST",cache:"no-store",headers:{"Content-Type":"application/json"},
      body:JSON.stringify({staffName:String(staffName||""),previousGreeting:previous})
    });
    const data=await r.json().catch(()=>({}));
    const text=String(data?.greeting||"").trim();
    if(r.ok && text){
      try{ localStorage.setItem(AI_CHAT_LAST_WELCOME_KEY,text); }catch(_){}
      return text;
    }
  }catch(_){}
  return aiChatPickWelcome();
}

function aiChatLoadWelcome(){
  if(aiChatWelcomePromise) return aiChatWelcomePromise;
  aiChatWelcomeLoaded=true;
  aiChatWelcomePromise=(async()=>{
    try{
      const r=await fetch("/api/ai-chat",{cache:"no-store",signal:AbortSignal.timeout(8000)});
      const data=await r.json();
      if(data && (data.needsPhone===true || data.warrantyPending===true)) sddWarrantyPending=true;
      if(data && (data.warrantyCompleted===true || data.warrantyPending===false)) sddWarrantyPending=false;
      const text=String(data?.welcomeMessage||"").trim();
      if(!r.ok) return;
      const welcomeList=(Array.isArray(data?.welcomeMessages)?data.welcomeMessages:[]).map(x=>String(x||"").trim()).filter(Boolean);
      if(welcomeList.length) AI_CHAT_WELCOME_TEXTS=welcomeList;
      if(text) AI_CHAT_WELCOME_TEXT=text;
      if(!welcomeList.length && text) AI_CHAT_WELCOME_TEXTS=[text];
      document.getElementById("chatStaffName").dataset.badge=data.chatBadge||"Trợ lý ảo";
      aiChatPanel.dataset.online=data.chatOnline||"Đang trực tuyến";
      renderAiChatSuggestions(data?.suggestions||"");
      aiChatApplyStaffFromConfig(data?.staffNames||[]);
      if(data?.chatBehavior&&typeof data.chatBehavior==="object") AI_CHAT_BEHAVIOR={...AI_CHAT_BEHAVIOR,...data.chatBehavior};
      return true;
    }catch(_){}
  })();
  return aiChatWelcomePromise;
}



function aiChatShowAssigningStatus(show){
  let el=document.getElementById("aiChatAssigningStatus");
  if(show){
    if(el) return el;
    el=document.createElement("div");
    el.id="aiChatAssigningStatus";
    el.className="ai-chat-assigning-status";
    el.innerHTML='<span class="ai-chat-assigning-spinner" aria-hidden="true"></span><span>Đang kết nối với tư vấn viên...</span>';
    aiChatMessages.appendChild(el);
    requestAnimationFrame(()=>{
      try{ aiChatMessages.scrollTo({top:aiChatMessages.scrollHeight,behavior:"smooth"}); }catch(_){ aiChatMessages.scrollTop=aiChatMessages.scrollHeight; }
    });
    return el;
  }
  el?.remove();
}

let request49=null, greeting49=null, generation49=0, follow49=true;
const topics49=document.getElementById("topics49"), jump49=document.getElementById("jump49");
function svg49(path){
 return '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="'+path+'"/></svg>';
}
function icons49(){
 for(const btn of aiChatSuggestions.querySelectorAll("button")){
  const label=btn.textContent;
  const path=[
   [/bao hanh|\bbh\b/,"M12 2l8 3v6q0 7-8 11-8-4-8-11V5z M8.5 11l2.5 2.5 5-5"],
   [/tra gop|gia|trieu/,"M4 5h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M2 10h20M6 15h4"],
   [/thu cu/,"M4 10a8 8 0 0 1 14-3l2 2m0-5v5h-5M20 14a8 8 0 0 1-14 3l-2-2m0 5v-5h5"],
   [/shop|cua hang|dia chi/,"M4 11v10h16V11M2 8l2-5h16l2 5q0 6-5 2-2 4-5 0-3 4-5 0-5 4-5-2M10 21v-6h4v6"],
   [/pin/,"M2 6h18v12H2zM22 10v4M12 8l-3 4h4l-3 4"],
   [/anh/,"M2 7h5l2-3h6l2 3h5v13H2zM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0"]
  ].find(([re])=>re.test(normalizeSearchText(label)))?.[1]||"M6 2h12v20H6zM10 18h4M10 5h4";
  btn.innerHTML=svg49(path);btn.append(document.createTextNode(label));
 }
}
function resize49(){
 aiChatInput.style.setProperty("height","44px","important");
 aiChatInput.style.setProperty("height",Math.min(104,Math.max(44,aiChatInput.scrollHeight+2))+"px","important");
 aiChatSend.disabled=!aiChatInput.value.trim();
}
function bottom49(){
 follow49=true;jump49.hidden=true;
 aiChatMessages.scrollTop=aiChatMessages.scrollHeight;
}
aiChatMessages.addEventListener("scroll",()=>{
 follow49=aiChatMessages.scrollHeight-aiChatMessages.clientHeight-aiChatMessages.scrollTop<54;
 if(follow49)jump49.hidden=true;
},{passive:true});
jump49.onclick=bottom49;
aiChatInput.addEventListener("input",resize49);
document.getElementById("shade49").onclick=aiChatHide;
document.addEventListener("keydown",e=>{
 if(e.key!=="Escape"||aiChatPanel.hidden)return;
 if(!aiChatEmojiPicker.hidden)aiChatCloseEmojiPicker();
 else if(!aiChatMoreMenu.hidden)aiChatCloseMoreMenu();
 else aiChatHide();
});
function aiChatShowWelcomeOnce(){
 if(greeting49||aiChatMessages.querySelector(".ai-chat-message"))return;
 const gen=generation49;
 greeting49=(async()=>{
  if(!await aiChatLoadWelcome())return;
  if(gen!==generation49||aiChatMessages.querySelector(".ai-chat-message"))return;
  const name=aiChatApplyStaffFromConfig(AI_CHAT_STAFF_NAMES);
  document.getElementById("chatStaffName").textContent=AI_CHAT_ASSIGNED_STAFF||"Siêu Di Động";
  aiChatTyping(true);
  const [message]=await Promise.all([
   Promise.race([aiChatGenerateLiveWelcome(name),aiChatSleep(1800)]),
   aiChatSleep(delay51("bubbleDelay",1500,3000))
  ]);
  if(gen!==generation49||aiChatMessages.querySelector(".user"))return;
  document.getElementById("chatStaffName").textContent=AI_CHAT_ASSIGNED_STAFF||"Siêu Di Động";
  aiChatTyping(false);
  aiChatAppend("assistant",message||aiChatPickWelcome());
  aiChatWriteConversation({welcomed:true});
 })();
}
let aiChatBusy=false;
const AI_CHAT_PENDING_QUESTIONS=[];

let opening54=0;
async function connect54(){
 const token=++opening54;
 const status=document.getElementById("chatStaffStatus");
 aiChatPanel.classList.remove("ready54");
 const show=text=>{status.lastChild.textContent=" "+text};
 show("Đang kết nối…");
 aiChatWelcomePromise=null;
 const [ok]=await Promise.all([aiChatLoadWelcome(),aiChatSleep(900)]);
 if(token!==opening54||aiChatPanel.hidden)return;
 if(!ok||!navigator.onLine){show("Chưa kết nối · Thử lại");return;}
 document.getElementById("chatStaffName").textContent=AI_CHAT_ASSIGNED_STAFF||"Siêu Di Động";
 aiChatPanel.classList.add("ready54");
 show(aiChatPanel.dataset.online||"Đang trực tuyến");
 aiChatShowWelcomeOnce();
}
window.addEventListener("offline",()=>{
 if(aiChatPanel.hidden)return;
 opening54++;
 aiChatPanel.classList.remove("ready54");
 document.getElementById("chatStaffStatus").lastChild.textContent=" Mất kết nối · Thử lại";
});
window.addEventListener("online",()=>{if(!aiChatPanel.hidden)connect54()});
document.getElementById("chatStaffStatus").onclick=()=>{if(!aiChatPanel.classList.contains("ready54"))connect54()};
function aiChatOpen(){
  if(!aiChatPanel) return;
  aiChatDecorateShell();
  aiChatEnsureTodayDivider();
  const isMobile=window.matchMedia("(max-width:720px)").matches;

  // V468: phiên chat mới phải ở trạng thái kết nối, chưa được hiện tên/online.
  if(isMobile)document.activeElement?.blur?.();
  connect54();
  aiChatEnsureTodayDivider();
  document.getElementById("chatStaffName").textContent=AI_CHAT_ASSIGNED_STAFF||"Siêu Di Động";
  topics49.open=!aiChatMessages.querySelector(".user");
  aiChatPanel.hidden=false;
  document.body.classList.add("ai-chat-open");
  aiChatAdjustForKeyboard();resize49();requestAnimationFrame(bottom49);
  setTimeout(aiChatAdjustForKeyboard,120);
  if(zaloConsultBtn) zaloConsultBtn.style.setProperty("display","none","important");
  if(aiChatFloatLabel) aiChatFloatLabel.style.display="none";
  sendAnalytics("ai_chat_open",{action:"ai_chat_open"});

  if(!isMobile){
    if(!topics49.open)setTimeout(()=>{if(!aiChatPanel.hidden)aiChatInput.focus()},80);
  }
}
function aiChatHide(){
  if(!aiChatPanel) return;
  aiChatCloseEmojiPicker();
  aiChatInput.blur();aiChatCloseMoreMenu();document.body.classList.remove("ai-keyboard-open");aiChatPanel.hidden=true;
  document.body.classList.remove("ai-chat-open");
  if(zaloConsultBtn){
    zaloConsultBtn.style.removeProperty("display");
  }
  setTimeout(()=>{
    syncAiChatFloatLabel();
  },60);
}

function aiChatSetHumanHandoff(show,reason=""){
  if(!aiHumanHandoff) return;

  // V402: ẩn thật sự bằng cả hidden + inline display để không bị CSS !important cũ ghi đè.
  aiHumanHandoff.hidden=!show;
  aiHumanHandoff.classList.toggle("is-priority",Boolean(show));
  if(show){
    aiHumanHandoff.style.removeProperty("display");
  }else{
    aiHumanHandoff.style.setProperty("display","none","important");
  }

  const note=aiHumanHandoff.querySelector("span");
  if(note && show){
    note.textContent=reason || "Nội dung này cần nhân viên hỗ trợ trực tiếp.";
  }
}

function aiChatCustomerRequestsHuman(text=""){
  const s=normalizeSearchText(text);
  if(/\b(bot|chatbot|robot|nguoi that)\b/.test(s)&&!/\b(gap|chuyen|noi chuyen|nhan zalo)\b/.test(s))return false;
  const patterns=[
    "nhan vien",
    "tu van truc tiep",
    "nguoi tu van",
    "gap nhan vien",
    "noi chuyen nhan vien",
    "chat zalo",
    "nhan zalo",
    "zalo shop",
    "cho toi gap nguoi",
    "muon hoi nguoi that",
    "muon gap nguoi that",
    "tu van vien"
  ];
  return patterns.some(k=>s.includes(k));
}

function aiChatNeedsHuman(data={}){
  // V401: backend quyết định rõ khi nào cần chuyển nhân viên.
  // Không suy đoán từ các từ như “địa chỉ”, “liên hệ”, “xác nhận” vì AI có thể
  // đang tự trả lời đúng các thông tin đó mà không cần handoff.
  return data?.needsHuman===true;
}
let AI_CHAT_RESTORING=false;
function aiChatRenderReceipt(row, meta, stamp, received=false){
  const savedStamp=String(stamp||"");
  const legacyReceipt=/\s*·\s*[✓✔√\s]*Đã nhận\s*$/iu;
  const time=savedStamp.replace(legacyReceipt, "");
  const delivered=row.classList.contains("user") && (received || legacyReceipt.test(savedStamp));
  row.dataset.stamp=time;
  row.dataset.received=delivered?"1":"0";
  meta.textContent=time;
  if(delivered){
    const badge=document.createElement("span");
    badge.className="ai-chat-receipt";
    badge.textContent="Đã nhận";
    meta.appendChild(badge);
  }
}
function aiChatPersistMessages(){
  if(AI_CHAT_RESTORING||!aiChatMessages) return;
  const messages=[...aiChatMessages.querySelectorAll(".ai-chat-message")].filter(row=>row.id!=="aiChatTyping").map(row=>({
    stamp:row.dataset.stamp,received:row.dataset.received==="1",role:row.classList.contains("user")?"user":"assistant",
    text:String(row.querySelector(".ai-chat-bubble")?.textContent||"").trim()
  })).filter(x=>x.text).slice(-60);
  aiChatWriteConversation({messages,staffName:AI_CHAT_ASSIGNED_STAFF||aiChatReadConversation()?.staffName||"",sessionId:AI_CHAT_SESSION_ID});
}
function aiChatRestoreConversation(){
  if(!aiChatMessages) return;
  const saved=aiChatReadConversation();
  if(!saved) return;
  const staff=String(saved.staffName||"").trim();
  if(staff){
    AI_CHAT_ASSIGNED_STAFF=staff;
    const el=document.getElementById("chatStaffName");
    const status=document.getElementById("chatStaffStatus") || el?.parentElement?.querySelector("span");
    if(el){ el.dataset.assignedName=staff; el.textContent=staff; }
    if(status) status.style.visibility="";
  }
  const messages=Array.isArray(saved.messages)?saved.messages:[];
  if(messages.length && !aiChatMessages.querySelector(".ai-chat-message")){
    AI_CHAT_RESTORING=true;
    for(const item of messages){
      const role=item.role==="user"?"user":"assistant";
      const text=role==="assistant"?aiChatNormalizeReply(item.text):String(item.text||"");
      if(!text.trim())continue;
      const row=aiChatAppend(role,text);
      aiChatRenderReceipt(row,row.querySelector(".ai-chat-message-meta"),item.stamp,item.received===true);
      AI_CHAT_HISTORY.push({role,text});
    }
    if(AI_CHAT_HISTORY.length>24) AI_CHAT_HISTORY.splice(0,AI_CHAT_HISTORY.length-24);
    AI_CHAT_RESTORING=false;
    requestAnimationFrame(()=>{ aiChatMessages.scrollTop=aiChatMessages.scrollHeight; });
  }
}
function aiChatNormalizeReply(text){
  return String(text||"").replace(/\\r\\n|\\n/g,"\n")
    .replace(/(^|[\n.!?]\s+)Mình đã ghi lại để shop (?:kiểm tra|bổ sung)[^.!?\n]*(?:[.!?]+|$)/giu,"$1").trim();
}
function addFeedbackButton(row,token){
  const toggle=document.createElement("button");
  toggle.type="button";
  toggle.className="chat-feedback-link";
  toggle.textContent="Góp ý";
  const form=document.createElement("form");
  form.className="chat-feedback-form";
  form.hidden=true;
  form.innerHTML='<textarea required maxlength="500" rows="2" aria-label="Góp ý câu trả lời" placeholder="Bạn muốn shop sửa điểm nào?"></textarea><button type="submit">Gửi góp ý</button><span role="status"></span>';
  const input=form.querySelector("textarea");
  const send=form.querySelector("button");
  const status=form.querySelector("span");
  toggle.setAttribute("aria-expanded","false");
  toggle.onclick=()=>{
    form.hidden=!form.hidden;
    toggle.setAttribute("aria-expanded",String(!form.hidden));
    toggle.textContent=form.hidden?"Góp ý":"Đóng";
    if(!form.hidden) input.focus();
  };
  form.onsubmit=async event=>{
    event.preventDefault();
    if(!input.value.trim()||send.disabled)return;
    send.disabled=true;
    try{
      const response=await fetch("/api/ai-chat",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify({feedbackToken:token,note:input.value.trim()})});
      const data=await response.json();
      if(!response.ok||!data.feedbackSaved)throw new Error(data.error||"Bạn thử lại nhé.");
      form.remove();
      toggle.disabled=true;
      toggle.textContent="Đã gửi góp ý";
    }catch(error){
      status.textContent=error.message;
      send.disabled=false;
    }
  };
  row.querySelector(".ai-chat-message-meta").append(toggle);
  row.append(form);
}

function aiChatAppend(role,text){
  const row=document.createElement("div");
  row.className="ai-chat-message "+(role==="user"?"user":"assistant")+" ai-chat-message-enter";
  const bubble=document.createElement("div");
  bubble.className="ai-chat-bubble";
  bubble.textContent=role==="user"?String(text||""):aiChatNormalizeReply(text);
  row.appendChild(bubble);

  // V821: metadata nhỏ như live chat thật, nhưng vẫn ghi rõ đây là Hỗ trợ trực tuyến.
  const meta=document.createElement("div");
  meta.className="ai-chat-message-meta";
  const now=new Date();
  const hh=String(now.getHours()).padStart(2,"0");
  const mm=String(now.getMinutes()).padStart(2,"0");
  meta.textContent=hh+":"+mm;
  row.dataset.stamp=meta.textContent;
  row.appendChild(meta);
  aiChatMessages.appendChild(row);

  // V458: tin mới trượt nhẹ từ dưới lên + khung chat cuộn mượt như Messenger.
  if(!AI_CHAT_RESTORING){
    if(role==="user"||follow49)bottom49();else jump49.hidden=false;
  }
  setTimeout(()=>row.classList.remove("ai-chat-message-enter"),420);
  aiChatPersistMessages();
  return row;
}

// V404: chia câu trả lời thành nhiều bong bóng ngắn như người thật đang chat.
// Ưu tiên giữ nguyên từng câu/ý; không cắt giữa tên máy, giá hay cụm từ đang liền nghĩa.
function aiChatSplitReply(text=""){
  const raw=String(text||"")
    .replace(/\r/g,"")
    .replace(/[ \t]+\n/g,"\n")
    .trim();
  if(!raw) return [];

  const lines=raw.split(/\n+/).map(x=>x.trim()).filter(Boolean);
  const out=[];
  const push=(value)=>{
    let x=String(value||"").trim();
    if(!x) return;
    // Với câu quá dài, ưu tiên tách ở dấu ; hoặc dấu : nếu đó là hai ý độc lập.
    if(x.length>180){
      const parts=x.replace(/([;:])\s+/g,"$1\n").split("\n").map(v=>v.trim()).filter(Boolean);
      if(parts.length>1){ parts.forEach(push); return; }
    }
    out.push(x);
  };

  for(const line of lines){
    // Dòng đánh số/bullet là một tin nhắn riêng để dễ đọc.
    if(/^(?:[-•–—]|\d+[.)])\s+/.test(line)){
      push(line);
      continue;
    }
    const sentences=line
      .replace(/([.!?…])\s+(?=[A-ZÀ-Ỹ0-9Đ])/gu,"$1\n").split("\n")
      .map(x=>x.trim())
      .filter(Boolean);
    if(sentences.length>1) sentences.forEach(push);
    else push(line);
  }

  // Tránh spam quá nhiều bong bóng cho một câu trả lời dài bất thường.
  if(out.length<=6) return out;
  const compact=out.slice(0,5);
  compact.push(out.slice(5).join(" "));
  return compact;
}

function delay51(key,minimum,maximum){
 const bound=(value,fallback)=>Math.min(maximum,Math.max(minimum,Number(value)||fallback));
 const low=bound(AI_CHAT_BEHAVIOR[key+"Min"],minimum);
 const high=Math.max(low,bound(AI_CHAT_BEHAVIOR[key+"Max"],maximum));
 return low+Math.random()*(high-low);
}
function compose51(part){
 return Math.min(4800,delay51("bubbleDelay",900,1600)+Array.from(part.trim()).length*(21+Math.random()*12));
}
function aiChatSleep(ms){
  return new Promise(resolve=>setTimeout(resolve,ms));
}

function aiChatCurrentStaffName(){
  // V472: trạng thái đang soạn phải luôn dùng đúng nhân viên đang được phân công
  // trong header, không đọc lại key sessionStorage cũ từ các phiên trước.
  const el=document.getElementById("chatStaffName");
  const visible=String(el?.textContent||"").trim();
  const assigned=String(el?.dataset?.assignedName||AI_CHAT_ASSIGNED_STAFF||"").trim();
  if(visible && visible!=="Đang kết nối...") return visible;
  if(assigned) return assigned;
  return "Nhân viên";
}

function aiChatEnsureTodayDivider(){
  if(!aiChatMessages || aiChatMessages.querySelector('.ai-chat-day-divider')) return;
  const el=document.createElement('div');
  el.className='ai-chat-day-divider';
  el.innerHTML='<span>Hôm nay</span>';
  aiChatMessages.prepend(el);
}
function aiChatDecorateShell(){
  if(!aiChatPanel) return;
  const brand=aiChatPanel.querySelector('.ai-chat-brand > div');
  if(brand && !brand.querySelector('.ai-chat-storeline')){
    const line=document.createElement('small');
    line.className='ai-chat-storeline';
    line.textContent='Siêu Di Động · Tư vấn sản phẩm';
    brand.appendChild(line);
  }
  const status=document.getElementById('chatStaffStatus');
  if(status && !status.dataset.v823){
    status.dataset.v823='1';
    const textNode=[...status.childNodes].find(n=>n.nodeType===3);
    if(textNode) textNode.textContent=' Đang kết nối…';
  }
  if(aiChatSend && !aiChatSend.dataset.v823){
    aiChatSend.dataset.v823='1';
    aiChatSend.setAttribute('aria-label','Gửi tin nhắn');
    aiChatSend.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 20.5 21 12 3 3.5v6.7l12 1.8-12 1.8z"/></svg>';
  }
  const foot=aiChatPanel.querySelector('.ai-chat-foot');
  if(foot) foot.textContent='Có thể chuyển nhân viên khi cần';
  aiChatEnsureTodayDivider();
}
setTimeout(aiChatDecorateShell,0);

function aiChatCloseEmojiPicker(){
  if(!aiChatEmojiPicker) return;
  aiChatEmojiPicker.hidden=true;
  aiChatEmojiToggle?.setAttribute("aria-expanded","false");
}
function aiChatInsertEmoji(emoji){
  if(!aiChatInput) return;
  const value=String(emoji||"");
  if(!value) return;
  const start=Number.isFinite(aiChatInput.selectionStart)?aiChatInput.selectionStart:aiChatInput.value.length;
  const end=Number.isFinite(aiChatInput.selectionEnd)?aiChatInput.selectionEnd:start;
  aiChatInput.value=aiChatInput.value.slice(0,start)+value+aiChatInput.value.slice(end);
  const pos=start+value.length;
  try{ aiChatInput.setSelectionRange(pos,pos); }catch(_){}
  aiChatInput.dispatchEvent(new Event("input",{bubbles:true}));
  aiChatInput.focus();
}
aiChatEmojiToggle?.addEventListener("click",e=>{
  e.preventDefault();
  e.stopPropagation();
  if(!aiChatEmojiPicker) return;
  const willOpen=aiChatEmojiPicker.hidden;
  aiChatEmojiPicker.hidden=!willOpen;
  aiChatEmojiToggle.setAttribute("aria-expanded",willOpen?"true":"false");
});
aiChatEmojiPicker?.addEventListener("click",e=>{
  const btn=e.target.closest("[data-chat-emoji]");
  if(!btn) return;
  e.preventDefault();
  aiChatInsertEmoji(btn.dataset.chatEmoji||"");
  aiChatCloseEmojiPicker();
});
document.addEventListener("pointerdown",e=>{
  if(!aiChatEmojiPicker || aiChatEmojiPicker.hidden) return;
  if(e.target.closest("#aiChatEmojiPicker,#aiChatEmojiToggle")) return;
  aiChatCloseEmojiPicker();
});

function aiChatTyping(show){
  let el=document.getElementById("aiChatTyping");
  if(show && AI_CHAT_BEHAVIOR.typingEnabled===false){ el?.remove(); return; }
  if(show){
    if(el) return;
    el=document.createElement("div");
    el.id="aiChatTyping";
    el.className="ai-chat-message assistant ai-chat-typing-row";
    const staff=aiChatCurrentStaffName();
    el.innerHTML='<div class="ai-chat-typing-wrap"><div class="ai-chat-bubble ai-chat-typing"><span></span><span></span><span></span></div><div class="ai-chat-typing-label"></div></div>';
    const label=el.querySelector(".ai-chat-typing-label");
    if(label) label.textContent=staff+" đang soạn tin…";
    aiChatMessages.appendChild(el);
    if(follow49)bottom49();
  }else{
    el?.remove();
  }
}
function aiChatPriceFromText(text){
  const s=String(text||"").toLowerCase();
  const m=s.match(/(?:dưới|duoi|tầm|tam|khoảng|khoang)?\s*(\d+(?:[.,]\d+)?)\s*(?:triệu|trieu|tr|củ|cu)/i);
  if(!m) return null;
  return Math.round(Number(m[1].replace(",","."))*1000000);
}
function aiChatProductSnapshot(question,history=AI_CHAT_HISTORY){
  // V481: câu ngắn kiểu "bao nhiêu shop?", "còn không?" phải giữ đúng
  // model khách vừa hỏi ở các tin ngay trước đó.
  const recentUserContext=(Array.isArray(history)?history:[])
    .filter(x=>x?.role==="user" && String(x?.text||"").trim())
    .slice(-8)
    .map(x=>String(x.text||"").trim())
    .join(" ");

  const expandAiQuery=raw=>{
    let s=normalizeSearchText(raw);
    if(!s) return "";
    s=s.replace(/\b(one plus)\b/g,"oneplus");
    s=s.replace(/\bmi\s*(\d+[a-z]*)\b/g,"xiaomi $1");
    s=s.replace(/\bip\s*(\d+[a-z]*)\b/g,"iphone $1");
    s=s.replace(/\b(redmi|xiaomi|poco|oppo|oneplus|vivo|iqoo|honor|realme|iphone|samsung|galaxy|huawei)(?=[a-z]*\d)/g,"$1 ");
    s=s.replace(/\bfind\s*x\s*(\d+[a-z]*)\b/g,"find x$1");
    s=s.replace(/\b(reno|ace|note|turbo|neo|pad|tab|win|magic)(\d+[a-z]*)\b/g,"$1 $2");
    s=s.replace(/(\d+[a-z]?)(promax|pro\s*max|prm)\b/g,"$1 pro max");
    s=s.replace(/(\d+[a-z]?)(proplus|pro\s*plus|pro\+)\b/g,"$1 pro plus");
    s=s.replace(/(\d+[a-z]?)(ultra|plus|mini|turbo|pro|max|lite)\b/g,"$1 $2");
    s=s.replace(/\b(promax|prm)\b/g,"pro max");
    s=s.replace(/\b(proplus|pro\+)\b/g,"pro plus");
    return s.replace(/\s+/g," ").trim();
  };
  const contextText=`${recentUserContext} ${String(question||"")}`.trim();
  const q=expandAiQuery(contextText);
  const currentQ=expandAiQuery(question);
  const tokens=q.split(" ").filter(x=>x.length>=2);
  const target=aiChatPriceFromText(question) || aiChatPriceFromText(recentUserContext);
  const memoryLookup=target>0||/\b(tu van|goi y|may nao|con nao|mau nao|re hon|choi game|chien game|gaming|game|chup anh|camera|pin trau|may cu|hang cu|hang luot|like new|likenew|may moi|ram|rom|bo nho|dung luong|64|128|256|512|1024|1tb)\b/.test(q)||/\d+\s*[/+]\s*\d+/.test(contextText);
  const groups=groupItems(catalog45().filter(memoryLookup?sddIsActualPhoneOrTablet:productMatchesMainCategory));

  return groups.map((group,index)=>{
    const variants=((group.items||group.variants||[])).filter(Boolean);
    const prices=variants.map(v=>Number(v.price||0)).filter(x=>x>0);
    const minPrice=prices.length?Math.min(...prices):0;
    const maxPrice=prices.length?Math.max(...prices):0;
    // V176: dùng CHÍNH biến thể mặc định mà card website đang dùng.
    // Card gọi getDefaultVariantForGroup(group), nên AI cũng phải dùng đúng biến thể đó.
    // Không cộng tồn của toàn bộ variants vì như vậy có thể lệch trạng thái card.
    const webVariant=getDefaultVariantForGroup(group);
    const stockQty=Math.max(0,Number(webVariant?.onHand||0));
    const inStock=Boolean(webVariant && stockQty>0);
    const name=String(group.name||"");
    const normalized=expandAiQuery(name);
    let score=0;

    for(const t of tokens){
      if(normalized.includes(t)) score+=t.length>=5?5:2;
    }

    // Ưu tiên rất mạnh tên máy mà khách vừa gõ, kể cả thiếu chữ/sai nhẹ.
    const compactName=normalized.replace(/\s+/g,"");
    const compactCurrent=currentQ.replace(/\s+/g,"");
    const compactContext=q.replace(/\s+/g,"");
    if(compactCurrent && compactCurrent.length>=5 && (compactName.includes(compactCurrent) || compactCurrent.includes(compactName))) score+=45;
    if(compactContext && (compactContext.includes(compactName) || compactName.includes(compactContext))) score+=25;
    const matchedTokens=tokens.filter(t=>normalized.includes(t));
    if(tokens.length>=2 && matchedTokens.length>=Math.ceil(tokens.length*.65)) score+=20;

    const brand=String(group.brand||variants[0]?.brand||"");
    if(brand&&q.includes(normalizeSearchText(brand))) score+=8;

    if(target&&minPrice){
      const delta=Math.abs(minPrice-target);
      score+=Math.max(0,10-delta/1000000);
      if(/dưới|duoi|không quá|khong qua/i.test(question)&&minPrice<=target) score+=7;
    }

    const currentIds=currentQ.split(" ").filter(t=>/\d/.test(t)&&/[a-z]/.test(t)&&!/^\d+(gb|tb|mah|hz|w)$/.test(t));
    if(currentIds.length && currentIds.every(t=>normalized.split(" ").includes(t))) score+=120;
    if(inStock) score+=1;

    // Khi câu hỏi chung, dùng thứ tự phổ biến hiện tại làm tie-break.
    score+=Math.max(0,2-index*.02);

    return {
      name,
      minPrice,
      maxPrice,
      inStock,
      stockStatus:inStock?"Còn hàng":"Hết hàng",
      stockQty,
      webVariantId:String(webVariant?.id||webVariant?.productId||""),
      webVariantName:String(webVariant?.name||webVariant?.fullName||""),
      // V826: gửi toàn bộ màu/biến thể + tồn kho thật cho AI.
      // Không chỉ gửi biến thể mặc định vì khách có thể hỏi "còn màu khác không?".
      variants:variants.map(v=>({
        id:String(v?.id||v?.productId||""),
        name:String(v?.name||v?.fullName||""),
        color:String(v?.color||""),
        memory:String(v?.memory||""),
        price:Number(v?.price||0),
        onHand:Math.max(0,Number(v?.onHand||0))
      })),
      brand,sourceType:group.sourceType,categoryName:group.categoryName,
      score
    };
  })
  .sort((a,b)=>b.score-a.score)
  .slice(0,memoryLookup?120:30)
  .map(({score,...x})=>x);
}
// V840: sau khi khách gửi, nhân viên chỉ bắt đầu soạn sau khi tin đã có thời gian được nhận/xem.
function send49(){
 const text=aiChatInput.value.trim();
 if(!text)return;
 aiChatInput.value="";resize49();
 aiChatAsk(text);
}
function aiChatAsk(question,options={}){
 const text=String(question||"").trim();
 if(!text)return;
 aiChatCloseEmojiPicker();
 topics49.open=false;
 if(!aiChatBusy)aiChatTyping(false);
 const row=options.row||aiChatAppend("user",text);
 const meta=row.querySelector(".ai-chat-message-meta");
 const state={text,row,meta,active:false,done:false,received:0,typing:0};
 row.dataset.received="0";
 meta.textContent="Đang gửi…";
 const gen=generation49;
 function begin(){
  if(!state.active||!state.received||state.done||state.timer)return;
  state.timer=setTimeout(()=>{
   if(gen!==generation49||state.done)return;
   state.typing=performance.now();
   aiChatTyping(true);
  },Math.max(0,state.received+state.pause-performance.now()));
 }
 state.begin=begin;
 state.accept=()=>{
  if(gen!==generation49||state.done||state.received)return;
  state.received=performance.now();
  state.pause=650+Math.random()*450;
  aiChatRenderReceipt(row,meta,row.dataset.stamp,true);
  aiChatPersistMessages();
  begin();
 };
 const receipt=new AbortController();
 const stop=setTimeout(()=>receipt.abort(),5000);
 fetch("/api/chat-receipt",{method:"POST",signal:receipt.signal,headers:{"Content-Type":"application/json"},body:JSON.stringify({message:text})})
  .then(r=>r.ok?r.json():null).then(d=>{if(d?.received===true)state.accept()}).catch(()=>{}).finally(()=>clearTimeout(stop));
 AI_CHAT_PENDING_QUESTIONS.push(state);
 if(aiChatBusy){const typing=document.getElementById("aiChatTyping");if(typing)aiChatMessages.append(typing);return;}
 void drain49();
}
function checkCreditReply49(text,history,data){
  if(data.creditReviewed===true) return data;
  const credit=/\b(no ?xau|no nhom [1-5]|no chu y|no nhom|qua han|tre han|cham tra|tre tra|cic|lich su tin dung|dang no|no kho doi)\b/;
  const q=normalizeSearchText(text);
  const recent=history.filter(turn=>turn.role==="user").slice(-4,-1);
  const follow=/\b(gop|duyet|duoc|dc|ho so|tat toan|tra het)\b/.test(q);
  if(!credit.test(q) && !(follow && recent.some(turn=>credit.test(normalizeSearchText(turn.text))))) return data;
  return {
    source:"credit-handoff",needsHuman:true,historySaved:data.historySaved,suppressProductCard:true,
    text:"Shop chưa thể xác nhận kết quả duyệt hồ sơ. Bạn liên hệ đơn vị tài chính để kiểm tra lịch sử tín dụng nhé."
  };
}

async function drain49(){
 const gen=generation49;
 aiChatBusy=true;
 while(gen===generation49&&AI_CHAT_PENDING_QUESTIONS.length){
  const state=AI_CHAT_PENDING_QUESTIONS.shift();const {text,row,meta}=state;state.active=true;state.begin();
  const controller=request49=new AbortController();
  const timer=setTimeout(()=>controller.abort(),35000);
  const stamp=new Date().toLocaleTimeString("vi-VN",{hour:"2-digit",minute:"2-digit"});
  try{

   const human=aiChatCustomerRequestsHuman(text);
   sendAnalytics("ai_chat_question",{action:human?"ai_chat_human_requested":"ai_chat_question",question:text});
   const history=[...AI_CHAT_HISTORY,{role:"user",text}].slice(-12);
   let data={text:"Bạn nhấn Nhắn Zalo để trò chuyện trực tiếp với nhân viên Siêu Di Động nhé.",needsHuman:true,source:"human_request",suppressProductCard:true};
   if(!human){
    const r=await fetch("/api/ai-chat",{method:"POST",signal:controller.signal,headers:{"Content-Type":"application/json"},
      body:JSON.stringify({message:text,products:aiChatProductSnapshot(text,history),history,sessionId:AI_CHAT_SESSION_ID,visitorId:analyticsVisitorId(),page:location.pathname+location.search})});
    if(!r.ok)throw Error("chat");
    data=await r.json();
   }
   if(gen!==generation49)return;
   if(!human) data=checkCreditReply49(text,history,data);
   const reply=aiChatNormalizeReply(data.text).trim();
   const parts=Array.isArray(data.messages)?data.messages.map(x=>aiChatNormalizeReply(x).trim()).filter(Boolean):[];
   if(!parts.length&&reply)parts.push(...aiChatSplitReply(reply).filter(Boolean));
   if(!parts.length)throw Error("empty");
   clearTimeout(timer);
   state.accept();
   clearTimeout(state.timer);
   if(!state.typing){
    await aiChatSleep(Math.max(0,state.received+state.pause-performance.now()));
    if(gen!==generation49)return;
    state.typing=performance.now();
    aiChatTyping(true);
   }
   const answer=parts.join(" ");
   AI_CHAT_HISTORY.push({role:"user",text},{role:"assistant",text:answer});
   AI_CHAT_HISTORY.splice(0,Math.max(0,AI_CHAT_HISTORY.length-24));
   if(!data.historySaved)aiChatSaveHistory(text,answer,data);
   for(const [index,part] of parts.entries()){
    if(index){
     await aiChatSleep(delay51("interMessage",1000,2600));
     if(gen!==generation49)return;
    }
    aiChatTyping(true);
    await aiChatSleep(Math.max(350,compose51(part)-(index?0:performance.now()-state.typing)));
    if(gen!==generation49)return;
    aiChatTyping(false);
    const row=aiChatAppend("assistant",part);
    if(index===parts.length-1 && data.feedbackToken) addFeedbackButton(row,data.feedbackToken);
   }

   aiChatSetHumanHandoff(human||aiChatNeedsHuman(data),data.handoffReason);
  }catch(err){
   if(gen!==generation49)return;
   aiChatTyping(false);
   meta.textContent="Chưa có phản hồi · ";
   const retry=document.createElement("button");
   retry.className="retry49";retry.textContent="Gửi lại";retry.type="button";
   retry.onclick=()=>aiChatAsk(text,{row});
   meta.append(retry);
  }finally{state.done=true;clearTimeout(state.timer);clearTimeout(timer)}
 }
 if(gen===generation49){aiChatBusy=false;request49=null}
}

icons49();
document.querySelector("#contact49 a").insertAdjacentHTML("afterbegin",svg49("M4 3h4l2 5-3 2q2 5 7 7l2-3 5 2v4q0 2-3 1Q4 18 3 5q0-2 1-2"));
document.querySelector("#contact49 a+a").insertAdjacentHTML("afterbegin",svg49("M21 11a9 9 0 0 1-12 9l-6 1 1-5a9 9 0 1 1 17-5M8 12h.1M12 12h.1M16 12h.1"));
aiChatRestoreConversation();

zaloConsultBtn?.addEventListener("click",()=>{
  if(zaloConsultBtn.dataset.dragJustEnded==="1") return;
  // V461: chỉ mở lại khung chat, không tự chèn thêm tin nhắn mỗi lần bật icon.
  aiChatOpen();
});
// V835: menu 3 chấm + xóa lịch sử chat
function aiChatCloseMoreMenu(){
  if(!aiChatMoreMenu||!aiChatMore) return;
  aiChatMoreMenu.hidden=true;
  aiChatMore.setAttribute("aria-expanded","false");
}
function aiChatToggleMoreMenu(e){
  e?.stopPropagation?.();
  if(!aiChatMoreMenu||!aiChatMore) return;
  const opening=aiChatMoreMenu.hidden;
  aiChatMoreMenu.hidden=!opening;
  aiChatMore.setAttribute("aria-expanded",opening?"true":"false");
}
function aiChatClearConversation(){
  const ok=window.confirm("Xóa toàn bộ lịch sử chat và bắt đầu cuộc trò chuyện mới?");
  if(!ok) return;
  generation49++;request49?.abort();window.SDD_RESET_AI_CHAT_CONTEXT?.();greeting49=null;topics49.open=true;
  aiChatInput.value="";resize49();
  try{
    localStorage.removeItem(AI_CHAT_CONVERSATION_KEY);
    localStorage.removeItem(AI_CHAT_SESSION_KEY);
    localStorage.removeItem(AI_CHAT_LAST_WELCOME_KEY);
    localStorage.removeItem(AI_CHAT_WELCOME_SHOWN_KEY);
    sessionStorage.removeItem(AI_CHAT_WELCOME_SHOWN_KEY);
    sessionStorage.removeItem("sdd-chat-seen");
  }catch(_){}
  AI_CHAT_HISTORY.splice(0,AI_CHAT_HISTORY.length);
  AI_CHAT_PENDING_QUESTIONS.splice(0,AI_CHAT_PENDING_QUESTIONS.length);
  AI_CHAT_ASSIGNED_STAFF="";
  aiChatTyping(false);
  aiChatBusy=false;
  aiChatShowAssigningStatus(false);
  if(aiChatMessages) aiChatMessages.innerHTML="";
  aiChatSetHumanHandoff(false);
  aiChatCloseMoreMenu();
  const nameEl=document.getElementById("chatStaffName");
  const statusEl=document.getElementById("chatStaffStatus") || nameEl?.parentElement?.querySelector("span");
  if(nameEl) nameEl.textContent="Siêu Di Động";
  if(statusEl) statusEl.style.visibility="hidden";
  // Tạo session mới và hiển thị lời chào như một cuộc chat mới.
  AI_CHAT_SESSION_ID=aiChatGetSessionId();
  aiChatEnsureTodayDivider();connect54();
  setTimeout(()=>{ if(aiChatMessages) aiChatMessages.scrollTop=aiChatMessages.scrollHeight; },60);
}
aiChatMore?.addEventListener("click",aiChatToggleMoreMenu);
aiChatClearHistory?.addEventListener("click",e=>{e.stopPropagation();aiChatClearConversation();});
document.addEventListener("click",e=>{if(!e.target.closest?.(".ai-chat-more-wrap")) aiChatCloseMoreMenu();});
aiChatClose?.addEventListener("click",()=>{aiChatCloseMoreMenu();aiChatHide();});
aiChatForm?.addEventListener("submit",e=>{
  e.preventDefault();
  send49();
});
aiChatSend?.addEventListener("pointerdown",e=>{if(document.activeElement===aiChatInput)e.preventDefault()});
aiChatInput?.addEventListener("keydown",e=>{
 if(e.key==="Enter"&&!e.shiftKey&&!e.isComposing&&e.keyCode!==229){
   e.preventDefault();send49();
 }
});
aiChatInput.addEventListener("focus",()=>{topics49.open=false});
aiChatSuggestions?.addEventListener("click",e=>{
  const btn=e.target.closest("[data-ai-question]");
  if(btn) aiChatAsk(btn.dataset.aiQuestion||btn.textContent);
});

if(aiHumanZaloBtn) aiHumanZaloBtn.dataset.analyticsZaloBound="1";
aiHumanZaloBtn?.addEventListener("click",()=>{
  sendAnalytics("zalo_click",{source:"ai_handoff"});
  sendAnalytics("filter_click",{action:"ai_chat_handoff_zalo"});
});


function aiChatAdjustForKeyboard(){
  if(!aiChatPanel || aiChatPanel.hidden) return;
  const isMobile=window.matchMedia("(max-width:720px)").matches;
  if(!isMobile) return;

  // V437: luôn căn popup theo vùng màn hình THỰC SỰ đang nhìn thấy.
  // Khi bàn phím mở, visualViewport nhỏ lại nên chat tự nằm giữa phần còn trống,
  // không dính lên thanh địa chỉ và cũng không bị bàn phím che.
  const vv=window.visualViewport;
  const viewHeight=vv ? vv.height : window.innerHeight;
  const viewTop=vv ? vv.offsetTop : 0;
  const keyboard=Math.max(0,window.innerHeight-viewHeight-viewTop);
  const keyboardOpen=keyboard>120 || (aiChatInput && document.activeElement===aiChatInput && viewHeight < window.innerHeight*0.82);

  document.documentElement.style.setProperty("--ai-keyboard-offset",keyboard+"px");
  document.documentElement.style.setProperty("--ai-vv-height",viewHeight+"px");
  document.documentElement.style.setProperty("--ai-vv-top",viewTop+"px");
  document.documentElement.style.setProperty("--ai-vv-center",(viewTop + viewHeight/2)+"px");
  document.body.classList.toggle("ai-keyboard-open",Boolean(keyboardOpen));if(follow49)requestAnimationFrame(bottom49);
}
window.visualViewport?.addEventListener("resize",aiChatAdjustForKeyboard);
window.visualViewport?.addEventListener("scroll",aiChatAdjustForKeyboard);
aiChatInput?.addEventListener("focus",()=>setTimeout(aiChatAdjustForKeyboard,60));
aiChatInput?.addEventListener("blur",()=>{
  document.body.classList.remove("ai-keyboard-open");
  setTimeout(aiChatAdjustForKeyboard,120);
});


if(aiMobileZaloDirect) aiMobileZaloDirect.dataset.analyticsZaloBound="1";
aiMobileZaloDirect?.addEventListener("click",()=>{
  sendAnalytics("zalo_click",{source:"ai_mobile_direct"});
  sendAnalytics("filter_click",{action:"ai_chat_mobile_direct_zalo"});
});



function setAiSupportPositionImportant(btn,x,y){
  if(!btn) return;
  btn.style.setProperty("left",Math.round(x)+"px","important");
  btn.style.setProperty("top",Math.round(y)+"px","important");
  btn.style.setProperty("right","auto","important");
  btn.style.setProperty("bottom","auto","important");
  btn.style.setProperty("transform","none","important");
}


function syncAiChatFloatLabel(){
  if(!aiChatFloatLabel || !zaloConsultBtn) return;

  if(!window.matchMedia("(max-width:720px)").matches){
    aiChatFloatLabel.style.display="none";
    return;
  }

  aiChatFloatLabel.style.display="flex";
  const r=zaloConsultBtn.getBoundingClientRect();
  const lw=aiChatFloatLabel.offsetWidth||92;
  const lh=aiChatFloatLabel.offsetHeight||30;

  const preferLeft = r.left > window.innerWidth/2;
  let left = preferLeft ? r.left-lw-8 : r.right+8;
  left=Math.max(8,Math.min(window.innerWidth-lw-8,left));

  let top=r.top+(r.height-lh)/2;
  top=Math.max(8,Math.min(window.innerHeight-lh-8,top));

  aiChatFloatLabel.style.left=Math.round(left)+"px";
  aiChatFloatLabel.style.top=Math.round(top)+"px";
}

/* V142 - Kéo thả nút hỗ trợ AI trên mobile */
(function initDraggableAiSupport(){
  const btn=zaloConsultBtn;
  if(!btn) return;

  const KEY="sdd-ai-round-pos-v424";
  let dragging=false;
  let moved=false;
  let startX=0,startY=0,startLeft=0,startTop=0;
  let pointerId=null;

  function isMobile(){
    return window.matchMedia("(max-width:720px)").matches;
  }

  function clamp(v,min,max){ return Math.max(min,Math.min(max,v)); }

  function applySaved(){
    if(!isMobile()) return;
    try{
      const raw=localStorage.getItem(KEY);
      if(!raw){
        // Vị trí mặc định: mép phải, thấp vừa đủ để không che thanh điều hướng.
        const r=btn.getBoundingClientRect();
        setAiSupportPositionImportant(
          btn,
          Math.max(10,window.innerWidth-r.width-14),
          Math.max(90,window.innerHeight-r.height-110)
        );
        return;
      }
      const p=JSON.parse(raw);
      if(!Number.isFinite(p?.x)||!Number.isFinite(p?.y)) return;

      const r=btn.getBoundingClientRect();
      const maxX=Math.max(8,window.innerWidth-r.width-8);
      const maxY=Math.max(8,window.innerHeight-r.height-8);

      setAiSupportPositionImportant(btn,clamp(p.x,8,maxX),clamp(p.y,8,maxY));
    }catch(_){}
  }

  function savePos(){
    if(!isMobile()) return;
    const r=btn.getBoundingClientRect();
    try{
      localStorage.setItem(KEY,JSON.stringify({x:Math.round(r.left),y:Math.round(r.top)}));
    }catch(_){}
  }

  btn.addEventListener("pointerdown",e=>{
    if(!isMobile()) return;
    if(e.button!==undefined && e.button!==0) return;

    const r=btn.getBoundingClientRect();
    dragging=true;
    moved=false;
    pointerId=e.pointerId;
    startX=e.clientX;
    startY=e.clientY;
    startLeft=r.left;
    startTop=r.top;
    btn.setPointerCapture?.(e.pointerId);
    btn.classList.add("is-dragging");
  });

  btn.addEventListener("pointermove",e=>{
    if(!dragging || e.pointerId!==pointerId || !isMobile()) return;

    const dx=e.clientX-startX;
    const dy=e.clientY-startY;
    if(Math.abs(dx)+Math.abs(dy)>5) moved=true;
    if(!moved) return;

    e.preventDefault();
    const r=btn.getBoundingClientRect();
    const maxX=Math.max(8,window.innerWidth-r.width-8);
    const maxY=Math.max(8,window.innerHeight-r.height-8);

    setAiSupportPositionImportant(
      btn,
      clamp(startLeft+dx,8,maxX),
      clamp(startTop+dy,8,maxY)
    );
    syncAiChatFloatLabel();
  },{passive:false});

  function endDrag(e){
    if(!dragging) return;
    dragging=false;
    btn.classList.remove("is-dragging");
    try{ btn.releasePointerCapture?.(pointerId); }catch(_){}
    if(moved){
      savePos();
      setTimeout(()=>{snapAiSupportToEdge();syncAiChatFloatLabel();},40);
      // Chặn click phát sinh sau thao tác kéo.
      btn.dataset.dragJustEnded="1";
      setTimeout(()=>delete btn.dataset.dragJustEnded,180);
    }
    pointerId=null;
  }

  btn.addEventListener("pointerup",endDrag);
  btn.addEventListener("pointercancel",endDrag);

  btn.addEventListener("click",e=>{
    if(btn.dataset.dragJustEnded==="1"){
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  },true);

  window.addEventListener("resize",()=>setTimeout(()=>{applySaved();syncAiChatFloatLabel();},80));
  requestAnimationFrame(()=>{applySaved();setTimeout(syncAiChatFloatLabel,60);});
})();



function snapAiSupportToEdge(){
  const btn=zaloConsultBtn;
  if(!btn || !window.matchMedia("(max-width:720px)").matches) return;
  const r=btn.getBoundingClientRect();
  const margin=10;
  const targetLeft = r.left + r.width/2 < window.innerWidth/2
    ? margin
    : Math.max(margin,window.innerWidth-r.width-margin);
  const maxTop=Math.max(margin,window.innerHeight-r.height-margin);
  const targetTop=Math.max(margin,Math.min(maxTop,r.top));

  setAiSupportPositionImportant(btn,targetLeft,targetTop);

  try{
    localStorage.setItem("sdd-ai-round-pos-v424",JSON.stringify({
      x:Math.round(targetLeft),
      y:Math.round(targetTop)
    }));
  }catch(_){}
}



(function addAiDragHint(){
  if(!window.matchMedia("(max-width:720px)").matches) return;
  const btn=zaloConsultBtn;
  if(!btn) return;
  const KEY="sdd-ai-drag-hint-v1";
  try{
    if(localStorage.getItem(KEY)) return;
  }catch(_){}

  const hint=document.createElement("div");
  hint.className="ai-drag-hint";
  hint.textContent="Kéo để di chuyển";
  document.body.appendChild(hint);

  function place(){
    const r=btn.getBoundingClientRect();
    const w=hint.offsetWidth||110;
    let left=r.left+r.width/2-w/2;
    left=Math.max(8,Math.min(window.innerWidth-w-8,left));
    let top=r.top-42;
    if(top<8) top=r.bottom+10;
    hint.style.left=left+"px";
    hint.style.top=top+"px";
  }

  requestAnimationFrame(()=>{
    place();
    hint.classList.add("show");
  });

  setTimeout(()=>{
    hint.classList.remove("show");
    setTimeout(()=>hint.remove(),220);
    try{localStorage.setItem(KEY,"1");}catch(_){}
  },2600);
})();


window.addEventListener("load",()=>setTimeout(syncAiChatFloatLabel,150));
setTimeout(syncAiChatFloatLabel,500);

(function initChatNotifyDot(){
  const dot=document.querySelector(".ai-chat-notify-dot");
  if(!dot || !zaloConsultBtn) return;

  try{
    if(sessionStorage.getItem("sdd-chat-seen")==="1"){
      dot.style.display="none";
    }
  }catch(_){}

  zaloConsultBtn.addEventListener("click",()=>{
    try{sessionStorage.setItem("sdd-chat-seen","1");}catch(_){}
    dot.style.display="none";
  });
})();

aiChatInput?.addEventListener("pointerdown",()=>{
  aiChatInput.removeAttribute("readonly");
});
aiChatInput?.addEventListener("touchstart",()=>{
  aiChatInput.removeAttribute("readonly");
},{passive:true});

/* V153 - floating chat label + remove old header employee shortcut */
document.addEventListener("DOMContentLoaded",()=>{
  const oldEmployee=document.getElementById("aiMobileZaloDirect");
  if(oldEmployee) oldEmployee.remove();

  const label=document.getElementById("aiChatFloatLabel");
  if(label){
    label.textContent="Tư vấn ngay";
    label.setAttribute("aria-hidden","true");
  }
});


/* =========================================================
   V233 - Danh mục kiểu showroom giống mẫu tham chiếu
   ========================================================= */
function sddRefreshCatalogAfterQuickFilter(){
  renderCategoryFilters();
  render();
  updateUrlFromState();
  document.getElementById("productGrid")?.scrollIntoView({behavior:"smooth",block:"start"});
}

document.querySelectorAll("[data-sdd-quick]").forEach(btn=>{
  btn.addEventListener("click",()=>{
    const action=btn.dataset.sddQuick;
    document.querySelectorAll("[data-sdd-quick]").forEach(x=>x.classList.toggle("active",x===btn));

    if(action==="all"){
      ACTIVE_CATEGORY="Tất cả";
      ACTIVE_PRICE_FILTER="Tất cả giá";
      ACTIVE_CONDITION_FILTER="Tất cả";
      if(searchInput) searchInput.value="";
      sddRefreshCatalogAfterQuickFilter();
      return;
    }
    if(action==="featured"){
      ACTIVE_CATEGORY=BEST_SELLER_READY ? "Bán chạy" : "Tất cả";
      if(searchInput) searchInput.value="";
      sddRefreshCatalogAfterQuickFilter();
      return;
    }
    if(action==="new"){
      ACTIVE_CATEGORY="Tất cả";
      ACTIVE_SORT="default";
      if(searchInput) searchInput.value="";
      if(sortSelect) sortSelect.value="default";
      sddRefreshCatalogAfterQuickFilter();
      return;
    }
    if(action==="sim"){
      if(searchInput) searchInput.value="sim";
      ACTIVE_CATEGORY="Tất cả";
      sddRefreshCatalogAfterQuickFilter();
      return;
    }

    const questions={
      battery:"Tư vấn giúp tôi các máy pin trâu đang còn hàng",
      camera:"Tôi cần máy chụp ảnh đẹp, tư vấn giúp tôi",
      gaming:"Tư vấn giúp tôi máy chơi game tốt đang còn hàng"
    };
    if(questions[action]){
      try{ if(typeof aiChatOpen==="function") aiChatOpen(); }catch(_){}
      setTimeout(()=>{
        const input=document.getElementById("aiChatInput");
        if(input){ input.value=questions[action];resize49();input.focus(); }
      },80);
    }
  });
});

/* =========================================================
   V164 - Header interactions
   ========================================================= */
const sddMobileMenuBtn=document.getElementById("sddMobileMenuBtn");
const sddMobileDrawer=document.getElementById("sddMobileDrawer");
const sddMobileDrawerClose=document.getElementById("sddMobileDrawerClose");
const sddConsultAction=document.getElementById("sddConsultAction");
const sddNavConsultBtn=document.getElementById("sddNavConsultBtn");
const sddMobileConsultBtn=document.getElementById("sddMobileConsultBtn");
const sddNavCategoryBtn=document.getElementById("sddNavCategoryBtn");

function openSddMobileDrawer(){
  if(!sddMobileDrawer) return;
  sddMobileDrawer.hidden=false;
  document.documentElement.style.overflow="hidden";
}
function closeSddMobileDrawer(){
  if(!sddMobileDrawer) return;
  sddMobileDrawer.hidden=true;
  document.documentElement.style.overflow="";
}
sddMobileMenuBtn?.addEventListener("click",openSddMobileDrawer);
sddMobileDrawerClose?.addEventListener("click",closeSddMobileDrawer);
sddMobileDrawer?.addEventListener("click",e=>{
  if(e.target===sddMobileDrawer) closeSddMobileDrawer();
});
sddMobileDrawer?.querySelectorAll("a").forEach(a=>a.addEventListener("click",closeSddMobileDrawer));

function openHeaderAiConsult(){
  try{
    if(typeof aiChatOpen==="function"){
      aiChatOpen();
      return;
    }
  }catch(_){}
  document.getElementById("zaloConsultBtn")?.click();
}
sddConsultAction?.addEventListener("click",openHeaderAiConsult);
sddNavConsultBtn?.addEventListener("click",openHeaderAiConsult);
sddMobileConsultBtn?.addEventListener("click",()=>{
  closeSddMobileDrawer();
  setTimeout(openHeaderAiConsult,80);
});

sddNavCategoryBtn?.addEventListener("click",()=>{
  document.getElementById("commerceCategoryBtn")?.click();
});

function submit48(){
  closeSearchSuggestions();
  searchInput.blur();
  updateUrlFromState();
  render();
  const target=document.querySelector(document.body.matches(".sdd-home-all-mode")?"#sddHomeAllProducts":"#productGrid");
  target?.scrollIntoView({behavior:"smooth",block:"start"});
}
document.querySelector(".sdd-search-submit")?.addEventListener("click",submit48);
searchInput.addEventListener("keydown",e=>{
  if(e.key==="Enter"&&!e.isComposing){e.preventDefault();submit48();}
});

/* V188: normalize product stock badges by visible text */
(function(){
  function enhanceStockBadges(root){
    var scope=root || document;
    scope.querySelectorAll('.product-card button, .product-card span, .product-card div, .product-card a').forEach(function(el){
      if(el.children.length) return;
      var t=(el.textContent||'').trim().toLowerCase();
      if(t === 'còn hàng' || t === '✓ còn hàng' || t === '✔ còn hàng'){
        el.classList.add('stock-status','in-stock');
      } else if(t === 'hết hàng'){
        el.classList.add('stock-status','out-of-stock');
      }
    });
  }
  if(document.readyState === 'loading'){
    document.addEventListener('DOMContentLoaded',function(){ enhanceStockBadges(document); });
  }else{
    enhanceStockBadges(document);
  }
  new MutationObserver(records=>{for(const r of records)for(const n of r.addedNodes)if(n.nodeType===1 && (n.matches(".product-card")||n.querySelector(".product-card")))enhanceStockBadges(n);})
    .observe(document.documentElement,{childList:true,subtree:true});
})();


/* V197 - Mobile "Tư vấn ngay" mở thẳng Zalo, không mở AI chat */
(function(){
  function bindDirectZalo(){
    const btn=document.getElementById("sddMobileConsultBtn");
    if(!btn || btn.dataset.directZaloBound==="1") return;
    btn.dataset.directZaloBound="1";

    // Capture phase để chặn handler cũ mở AI chat.
    btn.addEventListener("click",function(e){
      e.preventDefault();
      e.stopPropagation();
      if(typeof e.stopImmediatePropagation==="function") e.stopImmediatePropagation();
      window.location.href='https://zalo.me/84901234567';
    },true);
  }
  if(document.readyState==="loading"){
    document.addEventListener("DOMContentLoaded",bindDirectZalo,{once:true});
  }else{
    bindDirectZalo();
  }
})();

/* =========================================================
   V224 - Public installment modal
   ========================================================= */
(function(){
  const modal=document.getElementById("installmentModal");
  const intro=document.getElementById("installmentIntroPublic");
  const list=document.getElementById("installmentProviderList");
  if(!modal || !intro || !list) return;

  let loaded=false;
  const fallback={
    intro:"Siêu Di Động hỗ trợ tư vấn trả góp theo hồ sơ và sản phẩm thực tế. Nhân viên sẽ hỗ trợ số tiền trả trước, kỳ hạn và khoản góp dự kiến trước khi đăng ký.",
    providers:[
      {id:"hd-saison",name:"HD SAISON",logo:"",enabled:true,staff:[]},
      {id:"mirae-asset",name:"Mirae Asset",logo:"",enabled:true,staff:[]}
    ]
  };

  function esc(v){
    return String(v??"").replace(/[&<>\"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  }
  function zaloUrl(v){
    let raw=String(v||"").trim();
    if(!raw) return "";
    if(/^https?:\/\//i.test(raw)) return raw;
    let n=raw.replace(/\D/g,"");
    if(n.startsWith("0")) n="84"+n.slice(1);
    return n ? "https://zalo.me/"+n : "";
  }
  function render(data){
    const settings=data&&typeof data==="object"?data:fallback;
    intro.textContent=settings.intro||fallback.intro;
    const providers=(Array.isArray(settings.providers)?settings.providers:[]).filter(p=>p&&p.enabled!==false);
    list.innerHTML=providers.map(p=>{
      const name=esc(p.name||"Công ty tài chính");
      const logo=p.logo ? `<img class="installment-public-logo" src="${esc(p.logo)}" alt="${name}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">` : "";
      const fallbackLogo=`<div class="installment-public-logo-fallback"${p.logo?' style="display:none"':''}>${name}</div>`;
      const staff=(Array.isArray(p.staff)?p.staff:[]).filter(s=>s&&s.enabled!==false&&zaloUrl(s.zalo));
      const staffHtml=staff.length ? staff.map(s=>`<div class="installment-zalo-person"><div class="installment-zalo-person-copy"><strong>${esc(s.name||"Nhân viên tư vấn")}</strong><span>${esc(s.note||"Tư vấn trả góp")}</span></div><a class="installment-zalo-link" href="${esc(zaloUrl(s.zalo))}" target="_blank" rel="noopener noreferrer">Nhắn Zalo</a></div>`).join("") : `<div class="installment-staff-public-empty">Chưa cấu hình nhân viên Zalo cho đơn vị này.</div>`;
      return `<article class="installment-public-provider"><div class="installment-public-provider-head">${logo}${fallbackLogo}<div><h3>${name}</h3><small>Công ty tài chính</small></div></div><div class="installment-staff-public">${staffHtml}</div></article>`;
    }).join("") || `<div class="installment-staff-public-empty">Hiện chưa có đơn vị trả góp đang bật.</div>`;
  }
  async function load(){
    if(loaded) return;
    intro.textContent="Đang tải thông tin trả góp...";
    try{
      const r=await fetch("/api/installment-settings",{cache:"no-store"});
      if(!r.ok) throw new Error("HTTP "+r.status);
      const d=await r.json();
      render(d.settings||fallback);
      loaded=true;
    }catch(_){
      render(fallback);
    }
  }
  function openInstallment(e){
    e?.preventDefault?.();
    document.getElementById("sddMobileDrawer")?.setAttribute("hidden","");
    document.documentElement.style.overflow="";
    modal.hidden=false;
    document.body.classList.add("installment-open");
    load();
  }
  function closeInstallment(){
    modal.hidden=true;
    document.body.classList.remove("installment-open");
  }
  document.querySelectorAll(".js-installment-open").forEach(el=>el.addEventListener("click",openInstallment));
  modal.querySelectorAll("[data-installment-close]").forEach(el=>el.addEventListener("click",closeInstallment));
  document.addEventListener("keydown",e=>{if(e.key==="Escape"&&!modal.hidden) closeInstallment();});
  if(location.hash==="#tra-gop") openInstallment();
})();


/* =========================================================
   V252 - Menu Điện thoại / Máy tính bảng / Máy cũ độc lập danh mục KiotViet
   ========================================================= */
function sddUpdateMainNavActive(kind){
  // V818: chỉ cho phép DUY NHẤT một tab menu chính active.
  // Trước đây "Trang chủ" có class active cứng trong HTML nên khi chọn
  // Điện thoại / Máy tính bảng / Máy cũ sẽ xuất hiện 2 tab cùng gạch cam.
  const nav=document.querySelector(".sdd-main-nav");
  if(!nav) return;

  nav.querySelectorAll("a.active").forEach(link=>link.classList.remove("active"));

  if(kind){
    nav.querySelectorAll("[data-sdd-main-nav]").forEach(link=>{
      link.classList.toggle("active", link.dataset.sddMainNav===kind);
    });
    return;
  }

  // Chỉ active Trang chủ khi URL thực sự là trang chủ.
  const path=String(location.pathname||"/").replace(/\/+$/,"/");
  if(path==="/"){
    const home=nav.querySelector('a[href="/"]');
    if(home) home.classList.add("active");
  }
}

function sddActivateMainCategory(kind){
  ACTIVE_NAV_KIND = kind === "tablet" ? "tablet" : (kind === "used" ? "used" : "phone");
  ACTIVE_MAIN_CATEGORY = "";
  ACTIVE_CATEGORY = "Tất cả";
  ACTIVE_PRICE_FILTER = "Tất cả giá";
  ACTIVE_CONDITION_FILTER = "Tất cả";

  if(searchInput) searchInput.value="";

  sddUpdateMainNavActive(ACTIVE_NAV_KIND);

  const url = new URL(location.href);
  url.pathname = sddMainCategoryPath(ACTIVE_NAV_KIND);
  url.searchParams.delete("category");
  url.searchParams.delete("brand");
  url.searchParams.delete("price");
  url.searchParams.delete("q");
  const qs=url.searchParams.toString();
  history.replaceState(history.state, "", url.pathname + (qs ? "?"+qs : ""));

  document.body.classList.toggle('shop-used',ACTIVE_NAV_KIND==='used');
  document.body.classList.toggle('shop-list',ACTIVE_NAV_KIND!=='used');
  const title=document.querySelector('.shopTitle');
  if(title)title.textContent={phone:'Điện thoại',tablet:'Máy tính bảng',used:'Máy cũ'}[ACTIVE_NAV_KIND];
  sddSaveCatalogFilters();
  renderCategoryFilters();
  render();
  document.querySelectorAll('[data-bottom-page]').forEach(el=>{
    if(ACTIVE_NAV_KIND==='used' && el.dataset.bottomPage==='used')el.setAttribute('aria-current','page');
    else el.removeAttribute('aria-current');
  });
  if(window.scrollY>0)window.scrollTo({top:0,behavior:"instant"});
  return true;
}

document.querySelectorAll("[data-sdd-main-nav]").forEach(link=>{
  link.addEventListener("click",event=>{
    event.preventDefault();
    if(document.body.matches('.detail-view-active,.sdd-accessory-route,.sdd-home-all-mode')){
      location.assign(link.href);return;
    }
    sddActivateMainCategory(link.dataset.sddMainNav);
    const drawer=document.getElementById("sddMobileMenu");
    if(drawer) drawer.classList.remove("open");
    document.body.classList.remove("sdd-mobile-menu-open");
  });
});

// Nếu URL được mở trực tiếp với ?category=Điện thoại / Máy tính bảng thì kích hoạt đúng tab.
(function sddInitNavFromUrl(){
  const pathKind=sddKindFromPath(location.pathname);
  const c=new URLSearchParams(location.search).get("category") || "";
  if(pathKind){ ACTIVE_NAV_KIND=pathKind; ACTIVE_MAIN_CATEGORY=""; }
  else if(/máy\s*cũ|like\s*new|likenew|used|secondhand/i.test(c)){ ACTIVE_NAV_KIND="used"; ACTIVE_MAIN_CATEGORY=""; }
  else if(/máy\s*tính\s*bảng|tablet|ipad/i.test(c)){ ACTIVE_NAV_KIND="tablet"; ACTIVE_MAIN_CATEGORY=""; }
  else if(/điện\s*thoại|smartphone|phone/i.test(c)){ ACTIVE_NAV_KIND="phone"; ACTIVE_MAIN_CATEGORY=""; }
  sddCleanLegacyCategoryUrl();
  sddUpdateMainNavActive(ACTIVE_NAV_KIND || "");
})();

/* V247 - Drawer active state */
(function sddSyncDrawerActive(){
  function sync(){
    const path=(location.pathname||'/').toLowerCase();
    let active='home';
    if(path.includes('tra-cuu-bao-hanh')) active='warranty';
    else if(path.includes('tra-gop')) active='installment';
    else if(typeof ACTIVE_NAV_KIND!=='undefined' && ACTIVE_NAV_KIND==='used') active='used';
    else if(typeof ACTIVE_NAV_KIND!=='undefined' && ACTIVE_NAV_KIND==='tablet') active='tablet';
    else if(typeof ACTIVE_NAV_KIND!=='undefined' && ACTIVE_NAV_KIND==='phone') active='phone';
    document.querySelectorAll('[data-sdd-drawer-nav]').forEach(el=>{
      el.classList.toggle('sdd-drawer-active',el.dataset.sddDrawerNav===active);
    });
  }
  document.addEventListener('DOMContentLoaded',sync);
  document.querySelectorAll('[data-sdd-main-nav]').forEach(el=>el.addEventListener('click',()=>setTimeout(sync,0)));
  window.addEventListener('popstate',sync);
})();

/* V817 - AI chat: nhấn giữ tin nhắn để sao chép */
(function sddAiChatLongPressCopy(){
  let timer=null, activeBubble=null, menu=null;
  const HOLD_MS=520;

  function removeMenu(){
    if(menu){ menu.remove(); menu=null; }
    activeBubble=null;
  }
  async function copyText(text){
    const value=String(text||"").trim();
    if(!value) return false;
    try{ await navigator.clipboard.writeText(value); return true; }catch(_){
      try{
        const ta=document.createElement("textarea");
        ta.value=value; ta.setAttribute("readonly","");
        ta.style.cssText="position:fixed;opacity:0;pointer-events:none;left:-9999px;top:0";
        document.body.appendChild(ta); ta.select();
        const ok=document.execCommand("copy"); ta.remove(); return ok;
      }catch(__){ return false; }
    }
  }
  function showMenu(bubble){
    removeMenu();
    activeBubble=bubble;
    menu=document.createElement("button");
    menu.type="button";
    menu.className="ai-chat-copy-action";
    menu.innerHTML=`<span class="ai-chat-copy-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><rect x="8" y="8" width="10" height="10" rx="2.2" stroke="currentColor" stroke-width="1.9"/><path d="M15 8V6.5A2.5 2.5 0 0 0 12.5 4h-6A2.5 2.5 0 0 0 4 6.5v6A2.5 2.5 0 0 0 6.5 15H8" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/></svg></span><span class="ai-chat-copy-label">Sao chép</span>`;
    menu.setAttribute("aria-label","Sao chép tin nhắn");
    const row=bubble.closest(".ai-chat-message");
    (row||bubble.parentElement).appendChild(menu);
    menu.addEventListener("click",async e=>{
      e.preventDefault(); e.stopPropagation();
      const ok=await copyText(bubble.textContent);
      if(ok){
        menu.classList.add("is-copied");
        menu.innerHTML=`<span class="ai-chat-copy-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none"><path d="m6.5 12.5 3.4 3.4 7.6-8" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span><span class="ai-chat-copy-label">Đã sao chép</span>`;
        setTimeout(removeMenu,780);
      }
    });
  }
  let pressBubble=null, startX=0, startY=0;
  function clearPress(){
    if(pressBubble){ pressBubble.classList.remove("ai-chat-copy-pressing"); pressBubble=null; }
  }
  function cancelHold(){
    if(timer){ clearTimeout(timer); timer=null; }
    clearPress();
  }
  document.addEventListener("pointerdown",e=>{
    const bubble=e.target.closest?.("#aiChatMessages .ai-chat-bubble");
    if(!bubble) return;
    cancelHold();
    pressBubble=bubble;
    startX=e.clientX||0; startY=e.clientY||0;
    bubble.classList.add("ai-chat-copy-pressing");
    timer=setTimeout(()=>{
      timer=null;
      bubble.classList.remove("ai-chat-copy-pressing");
      bubble.classList.add("ai-chat-copy-ready");
      setTimeout(()=>bubble.classList.remove("ai-chat-copy-ready"),220);
      try{ if(navigator.vibrate) navigator.vibrate(12); }catch(_){}
      showMenu(bubble);
    },HOLD_MS);
  },{passive:true});
  document.addEventListener("pointerup",cancelHold,{passive:true});
  document.addEventListener("pointercancel",cancelHold,{passive:true});
  document.addEventListener("pointermove",e=>{
    if(!timer) return;
    const dx=Math.abs((e.clientX||0)-startX), dy=Math.abs((e.clientY||0)-startY);
    if(dx>9 || dy>9) cancelHold();
  },{passive:true});
  document.addEventListener("contextmenu",e=>{
    const bubble=e.target.closest?.("#aiChatMessages .ai-chat-bubble");
    if(!bubble) return;
    e.preventDefault(); showMenu(bubble);
  });
  document.addEventListener("click",e=>{
    if(menu && !e.target.closest?.(".ai-chat-copy-action") && !e.target.closest?.("#aiChatMessages .ai-chat-bubble")) removeMenu();
  });
  document.addEventListener("scroll",e=>{ if(menu && e.target?.closest?.("#aiChatMessages")) removeMenu(); },true);
})();


/* V821 - live-chat polish: giao diện hỗ trợ trực tuyến */
(function sddAiLiveChatPolishV821(){
  function apply(){
    const panel=document.getElementById('aiChatPanel');
    if(!panel) return;
    panel.classList.add('ai-livechat-v821');

    const status=document.getElementById('chatStaffStatus');
    if(status){
      status.innerHTML='<i class="chat-online-dot" aria-hidden="true"></i> Đang kết nối…';
    }

    const foot=panel.querySelector('.ai-chat-foot');
    if(foot){
      foot.innerHTML='<span class="ai-chat-shield" aria-hidden="true">◈</span> Có thể chuyển nhân viên khi cần';
    }

    const name=document.getElementById('chatStaffName');
    if(name && !name.dataset.v821Observed){
      name.dataset.v821Observed='1';
      const sync=()=>{
        const value=String(name.textContent||'').trim();
        if(value && value!== 'Đang kết nối...' && !/trợ lý/i.test(value)) name.setAttribute('aria-label',value+' - trợ lý tư vấn AI');
      };
      new MutationObserver(sync).observe(name,{childList:true,characterData:true,subtree:true});
      sync();
    }
  }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',apply,{once:true}); else apply();
})();

/* V132: Scoped styling for Web Overrides (promo price, web badge, web note) */
(function(){
  if(document.getElementById('sdd-web-override-v132-css')) return;
  const st=document.createElement('style');
  st.id='sdd-web-override-v132-css';
  st.textContent=
    '.compact-product-media{position:relative}'+
    '.sdd-web-badge-v132{position:absolute;top:8px;left:8px;z-index:2;padding:3px 8px;border-radius:999px;background:linear-gradient(135deg,#f46109,#ff8126);color:#fff;font-size:10.5px;font-weight:800;letter-spacing:.02em;box-shadow:0 4px 10px rgba(244,97,9,.28);pointer-events:none;max-width:calc(100% - 16px);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}'+
    '.compact-product-price,.detail-price{display:flex;align-items:baseline;flex-wrap:wrap;gap:6px}'+
    '.sdd-orig-price-v132{font-size:.76em;font-weight:600;color:#94a3b8;text-decoration:line-through}'+
    '.sdd-disc-pill-v132{font-style:normal;font-size:10.5px;font-weight:800;padding:2px 6px;border-radius:6px;background:#fff1e8;color:#d9480f;border:1px solid #ffd4b8;line-height:1.2}'+
    '.sdd-web-note-v132{margin:6px 0 10px;padding:9px 12px;border-radius:10px;background:#fff7f0;border:1px solid #ffd7bc;color:#9a3412;font-size:12.5px;font-weight:600;line-height:1.45}'+
    '.sdd-condition-section{margin-top:10px}.sdd-condition-section[hidden]{display:none!important}'+
    '#conditionFilters{display:flex!important;flex-wrap:wrap!important;gap:8px!important;margin:8px 0 0!important;padding:0!important;justify-content:flex-start!important}'+
    '#conditionFilters .condition-filter-btn{flex:none!important;border-radius:30px!important;min-height:34px!important;height:34px!important;padding:0 16px!important;font-size:13px!important;font-weight:600!important;background:#fff!important;color:#34445c!important;border:1px solid #dde3ec!important;cursor:pointer!important;display:inline-flex!important;align-items:center!important;gap:6px!important;transition:all .14s!important}'+
    '#conditionFilters .condition-filter-btn.is-hang-moi::before{content:"";width:7px;height:7px;border-radius:50%;background:#2563eb;display:inline-block}'+
    '#conditionFilters .condition-filter-btn.is-hang-luot::before{content:"";width:7px;height:7px;border-radius:50%;background:#059669;display:inline-block}'+
    '#conditionFilters .condition-filter-btn:hover,#conditionFilters .condition-filter-btn.active{border-color:#ff7223!important;background:#fff1e6!important;color:#b84300!important}'+
    '@media(max-width:760px){.sdd-condition-section{margin-top:7px}#conditionFilters{gap:6px!important}#conditionFilters .condition-filter-btn{height:32px!important;min-height:32px!important;padding:0 13px!important;font-size:12px!important}}';
  document.head.appendChild(st);
})();



