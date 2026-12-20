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

(() => {
  if (new URLSearchParams(location.search).has("_homeall")) return;
  const date = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh", month: "numeric", day: "numeric"
  }).formatToParts();
  const month = Number(date.find(part => part.type === "month")?.value);
  const day = Number(date.find(part => part.type === "day")?.value);
  if (month !== 12 || day < 15 || day > 26) return;

  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const id = "sdd-christmas-snow";

  function update() {
    const existing = document.getElementById(id);
    if (reducedMotion.matches) {
      existing?.remove();
      return;
    }
    if (existing) return;

    if (!document.getElementById(id + "-style")) {
      const style = document.createElement("style");
      style.id = id + "-style";
      style.textContent = `
        #sdd-christmas-snow {
          position: fixed; inset: 0; z-index: 9500; overflow: hidden;
          pointer-events: none; contain: strict;
        }
        #sdd-christmas-snow span {
          position: absolute; top: -12px; left: var(--snow-left);
          width: var(--snow-size); height: var(--snow-size);
          border-radius: 50%; background: #fff;
          box-shadow: 0 0 0 1px #84a6c887, 0 0 5px #e8f4ff;
          animation: sdd-christmas-fall var(--snow-time) var(--snow-delay) linear infinite;
        }
        #sdd-christmas-snow[data-inactive] span { animation-play-state: paused; }
        @keyframes sdd-christmas-fall {
          0% { transform: translate3d(0,0,0); opacity: 0; }
          8%, 84% { opacity: var(--snow-opacity); }
          100% { transform: translate3d(var(--snow-drift),calc(100vh + 22px),0); opacity: 0; }
        }
        @media (max-width: 650px) {
          #sdd-christmas-snow span:nth-child(n+13) { display: none; }
        }
        @media (prefers-reduced-motion: reduce) {
          #sdd-christmas-snow { display: none; }
        }
      `;
      document.head.appendChild(style);
    }

    const snow = document.createElement("div");
    snow.id = id;
    snow.setAttribute("aria-hidden", "true");
    snow.toggleAttribute("data-inactive", document.hidden);
    for (let i = 0; i < 24; i++) {
      const flake = document.createElement("span");
      const duration = 9 + Math.random() * 10;
      flake.style.setProperty("--snow-left", (2 + Math.random() * 95) + "%");
      flake.style.setProperty("--snow-size", (2.5 + Math.random() * 3.5) + "px");
      flake.style.setProperty("--snow-time", duration + "s");
      flake.style.setProperty("--snow-delay", (-duration * Math.random()) + "s");
      flake.style.setProperty("--snow-drift", (-45 + Math.random() * 90) + "px");
      flake.style.setProperty("--snow-opacity", (0.42 + Math.random() * 0.42).toFixed(2));
      snow.appendChild(flake);
    }
    document.body.appendChild(snow);
  }

  document.addEventListener("visibilitychange", () => {
    document.getElementById(id)?.toggleAttribute("data-inactive", document.hidden);
  });
  reducedMotion.addEventListener("change", update);
  update();
})();

// V70: đoàn xe Noel với lời chúc tách riêng.
(()=>{
 const date=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Ho_Chi_Minh',month:'numeric',day:'numeric'}).formatToParts();
 const val=t=>Number(date.find(p=>p.type===t)?.value);
 if(val('month')!==12||val('day')<15||val('day')>26||!document.body.classList.contains('shop21')||new URLSearchParams(location.search).has('_homeall')||document.getElementById('sdd-santa-flight'))return;
 try{if(sessionStorage.getItem('sdd-santa-shown-v76'))return;sessionStorage.setItem('sdd-santa-shown-v76','1')}catch(_){}
 const style=document.createElement('style');
 style.textContent=`
 #sdd-santa-flight{--scale:1;position:fixed;left:0;top:clamp(120px,21vh,230px);width:480px;height:210px;z-index:9498;pointer-events:none;transform:translate3d(-600px,0,0);transform-origin:top left;animation:santa-pass-v76 12s ease-in-out 1s 1 both}
 #sdd-santa-flight .greeting{position:absolute;top:0;left:112px;width:345px;box-sizing:border-box;padding:10px 12px;background:#fffcf5;border:1px solid #e5c28a;border-radius:18px;box-shadow:0 4px 15px #5a29171a;text-align:center;color:#735245;font:400 13px/1.5 Arial,sans-serif}
 #sdd-santa-flight strong{display:block;font-size:17px;color:#ac2534}
 #sdd-santa-flight svg{position:absolute;top:78px;left:0;width:480px;height:130px;overflow:visible;filter:drop-shadow(0 5px 5px #5b372b20)}
 #sdd-santa-flight .deer{animation:santa-hop-v70 .7s ease-in-out infinite alternate}
 #sdd-santa-flight .back{animation-delay:-.35s}
 #sdd-santa-flight .leg{transform-box:fill-box;transform-origin:top center;animation:santa-stride-v70 .7s ease-in-out infinite alternate}
 #sdd-santa-flight .alt{animation-delay:-.7s}
 #sdd-santa-flight .sleigh{animation:santa-hop-v70 1.5s ease-in-out infinite alternate}
 #sdd-santa-flight[data-inactive],#sdd-santa-flight[data-inactive] *{animation-play-state:paused!important}
 @keyframes santa-pass-v76{0%{transform:translate3d(calc(100vw + 30px),0,0) scale(var(--scale))}15%{transform:translate3d(calc(100vw - 520px),-8px,0) scale(var(--scale))}55%{transform:translate3d(20px,-22px,0) scale(var(--scale))}100%{transform:translate3d(-520px,-30px,0) scale(var(--scale))}}
 @keyframes santa-hop-v70{to{translate:0 -4px}}
 @keyframes santa-stride-v70{from{rotate:-18deg}to{rotate:18deg}}
 @media(max-width:650px){#sdd-santa-flight{--scale:.72;top:112px}}
 @media(prefers-reduced-motion:reduce){#sdd-santa-flight{display:none}}
 `;
 document.head.appendChild(style);
 const deer=`<g stroke-linecap="round" stroke-linejoin="round">
 <path d="M78 65 91 81 105 86" stroke="#925635" stroke-width="8" fill="none" class="leg alt"/><path d="M42 64 32 81 18 86" stroke="#925635" stroke-width="8" fill="none" class="leg"/>
 <ellipse cx="62" cy="53" rx="31" ry="19" fill="#bc8150"/><path d="M38 55Q16 54 18 27L35 25Q40 42 49 44" fill="#bc8150"/>
 <ellipse cx="22" cy="25" rx="19" ry="14" fill="#c18a58"/><ellipse cx="11" cy="30" rx="12" ry="8" fill="#e4ba86"/>
 <path d="M31 16Q45 1 46 15Q44 22 31 23" fill="#a3633d"/><path d="M24 12 27 0 19 -10 M27 0 36 -9 M20 4 12 -3" fill="none" stroke="#734931" stroke-width="4"/>
 <circle cx="17" cy="22" r="2.5" fill="#332b2b"/><circle cx="16.5" cy="21" r=".8" fill="white"/><circle cx="1" cy="29" r="5" fill="#d63843"/><ellipse cx="0" cy="27" rx="2" ry="1" fill="#ffafa5"/>
 <path d="M87 45Q104 32 100 45L91 51" fill="#e4ba86"/>
 <path d="M42 65 50 81 66 88" stroke="#b77848" stroke-width="8" fill="none" class="leg alt"/><path d="M78 65 67 79 55 89" stroke="#b77848" stroke-width="8" fill="none" class="leg"/>
 <path d="M28 36 42 41" stroke="#ae2638" stroke-width="6"/><circle cx="34" cy="41" r="4" fill="#edc66f"/><path d="M44 42Q57 49 77 42" fill="none" stroke="#ae2638" stroke-width="3"/></g>`;
 const el=document.createElement('div');el.id='sdd-santa-flight';el.setAttribute('role','img');el.setAttribute('aria-label','Chào mừng Giáng sinh! Siêu Di Động chúc bạn an lành và hạnh phúc.');
 el.innerHTML=`<div class="greeting" aria-hidden="true"><strong>Chào mừng Giáng sinh!</strong>Siêu Di Động chúc bạn an lành &amp; hạnh phúc.</div><svg viewBox="0 0 480 130" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
 <defs><linearGradient id="santa-red-v70" x1="0" y1="0" x2="0" y2="1"><stop stop-color="#e64c53"/><stop offset="1" stop-color="#a71932"/></linearGradient></defs>
 <path d="M58 65Q187 87 340 69 M165 66Q240 81 340 74" fill="none" stroke="#bc975d" stroke-width="1.8"/>
 <g transform="translate(14 24)"><g class="deer">${deer}</g></g><g transform="translate(137 28) scale(.88)"><g class="deer back">${deer}</g></g>
 <g class="sleigh"><path d="M365 64Q364 27 396 32Q426 27 431 73" fill="#358168"/><path d="M387 33 380 20 398 26 410 20 405 33" fill="#226b52"/>
 <rect x="407" y="55" width="29" height="30" rx="4" fill="#dda647"/><path d="M422 55V85 M408 65h28" stroke="#fff0bf" stroke-width="3"/>
 <path d="M302 82Q293 61 304 50Q323 39 340 51Q354 61 348 88" fill="url(#santa-red-v70)"/><path d="M302 76Q321 85 348 79" fill="none" stroke="#fff7e8" stroke-width="7"/>
 <path d="M312 56Q295 53 285 65" fill="none" stroke="#d93446" stroke-width="12" stroke-linecap="round"/><ellipse cx="283" cy="66" rx="7" ry="6" fill="#fff3e4"/>
 <ellipse cx="323" cy="34" rx="18" ry="20" fill="#ffe0bc"/><path d="M307 37Q302 60 324 62Q346 57 340 36Q332 47 324 44Q314 46 307 37" fill="#fff9ed"/>
 <path d="M306 23Q307 0 328 6Q342 6 350 20Q336 15 334 25" fill="url(#santa-red-v70)"/><path d="M305 24Q321 18 339 25" stroke="#fff9ed" stroke-width="8" fill="none" stroke-linecap="round"/><circle cx="350" cy="20" r="6" fill="#fff9ed"/>
 <circle cx="316" cy="32" r="1.7" fill="#363031"/><circle cx="331" cy="32" r="1.7" fill="#363031"/><ellipse cx="323" cy="37" rx="4" ry="3" fill="#efae91"/><path d="M318 49Q324 53 329 48" fill="none" stroke="#cb7465" stroke-width="1.5" stroke-linecap="round"/>
 <path d="M283 75Q313 92 384 83Q413 81 440 67Q433 105 398 108L326 108Q296 105 283 75" fill="url(#santa-red-v70)"/><path d="M285 75Q340 99 439 68" fill="none" stroke="#f8d99d" stroke-width="4" stroke-linecap="round"/>
 <path d="M320 105 314 118 M403 105 410 117 M293 118H424Q447 118 454 104" stroke="#dba64f" stroke-width="5" stroke-linecap="round" fill="none"/><path d="M335 100Q347 93 360 100Q350 101 351 106" fill="none" stroke="#efbc68" stroke-width="2"/></g>
 <g fill="#eacb86"><path d="m252 95 2-5 2 5 5 2-5 2-2 5-2-5-5-2Z"/><path d="m465 74 1-4 2 4 4 1-4 2-2 4-1-4-4-2Z"/><circle cx="473" cy="107" r="2"/></g></svg>`;
 el.toggleAttribute('data-inactive',document.hidden);document.body.appendChild(el);document.addEventListener('visibilitychange',()=>el.toggleAttribute('data-inactive',document.hidden));
})();
