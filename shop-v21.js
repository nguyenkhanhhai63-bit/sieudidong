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

// Lời chúc Giáng sinh đi cùng đoàn tuần lộc trên trang chủ.
(() => {
  if (new URLSearchParams(location.search).has("_homeall")) return;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Ho_Chi_Minh", month: "numeric", day: "numeric"
  }).formatToParts();
  const month = Number(parts.find(part => part.type === "month")?.value);
  const day = Number(parts.find(part => part.type === "day")?.value);
  if (month !== 12 || day < 15 || day > 26 || !document.body.classList.contains("shop21")) return;
  if (document.getElementById("sdd-santa-flight")) return;

  const style = document.createElement("style");
  style.id = "sdd-santa-flight-style";
  style.textContent = `
    #sdd-santa-flight{position:fixed;top:clamp(108px,17vh,200px);left:0;width:660px;height:150px;z-index:9498;pointer-events:none;will-change:transform;animation:sdd-santa-travel 52s linear 2s infinite;filter:drop-shadow(0 8px 10px #233b5850)}
    #sdd-santa-flight .sdd-santa-greeting{position:absolute;right:4px;top:0;width:265px;box-sizing:border-box;padding:10px 14px;background:#fffaf0;border:2px solid #f8a039;border-radius:17px;color:#603004;font:700 15px/1.35 Arial,sans-serif;text-align:center;box-shadow:0 5px 0 #d8471c;white-space:normal}
    #sdd-santa-flight .sdd-santa-greeting strong{display:block;color:#c5321c;font-size:17px}
    #sdd-santa-flight svg{position:absolute;left:0;bottom:0;width:660px;height:119px;overflow:visible}
    #sdd-santa-flight[data-inactive]{animation-play-state:paused}
    @keyframes sdd-santa-travel{0%{transform:translate3d(calc(100vw + 24px),0,0)}30%{transform:translate3d(-690px,-28px,0)}100%{transform:translate3d(-690px,-28px,0)}}
    @media(max-width:650px){#sdd-santa-flight{top:105px;transform-origin:left top;animation-name:sdd-santa-travel-mobile}#sdd-santa-flight .sdd-santa-greeting{top:7px;right:60px;width:245px;font-size:14px}#sdd-santa-flight .sdd-santa-greeting strong{font-size:15px}@keyframes sdd-santa-travel-mobile{0%{transform:translate3d(calc(100vw + 24px),0,0) scale(.72)}30%{transform:translate3d(-500px,-15px,0) scale(.72)}100%{transform:translate3d(-500px,-15px,0) scale(.72)}}}
    @media(prefers-reduced-motion:reduce){#sdd-santa-flight{animation:none;top:auto;bottom:82px;left:auto;right:10px;width:265px;height:67px;filter:none}#sdd-santa-flight svg{display:none}#sdd-santa-flight .sdd-santa-greeting{position:static;width:100%;font-size:12px;padding:7px 9px}#sdd-santa-flight .sdd-santa-greeting strong{font-size:13px}}
  `;
  document.head.appendChild(style);

  const flight = document.createElement("div");
  flight.id = "sdd-santa-flight";
  flight.setAttribute("role", "status");
  flight.setAttribute("aria-label", "Chào mừng Giáng sinh! Chúc bạn mùa lễ an lành và ấm áp.");
  flight.toggleAttribute("data-inactive", document.hidden);
  flight.innerHTML = `<div class="sdd-santa-greeting" aria-hidden="true"><strong>🎄 Chào mừng Giáng sinh!</strong>Chúc bạn mùa lễ an lành và ấm áp.</div>
    <svg viewBox="0 0 660 119" aria-hidden="true" xmlns="http://www.w3.org/2000/svg">
      <defs><linearGradient id="sdd-sleigh-red" x2="0" y2="1"><stop stop-color="#f65b48"/><stop offset="1" stop-color="#a91d25"/></linearGradient></defs>
      <path d="M164 79 Q216 60 263 76 M269 78 Q330 62 393 78" fill="none" stroke="#85482c" stroke-width="3" stroke-dasharray="5 5"/>
      <g fill="#9b623b" stroke="#6e3d25" stroke-width="2.5" stroke-linejoin="round">
        <g transform="translate(35 19)"><path d="M10 79 17 45 38 44 46 79 M27 46 44 24 60 27 57 42 39 50Z"/><path d="M56 27 70 33 58 37Z" fill="#7d462a"/><path d="M14 48 3 31 M3 31 0 18 M3 31 12 19 M42 26 48 8 M48 8 42 0 M48 8 57 1" fill="none" stroke="#7a482d" stroke-width="3"/><path d="M18 79 12 91 M44 79 51 90" fill="none" stroke="#7a482d" stroke-width="4"/><circle cx="49" cy="27" r="2" fill="#1f2430" stroke="none"/><circle cx="68" cy="33" r="3" fill="#d9272f" stroke="none"/></g>
        <g transform="translate(115 27) scale(.84)"><path d="M10 79 17 45 38 44 46 79 M27 46 44 24 60 27 57 42 39 50Z"/><path d="M56 27 70 33 58 37Z" fill="#7d462a"/><path d="M14 48 3 31 M3 31 0 18 M3 31 12 19 M42 26 48 8 M48 8 42 0 M48 8 57 1" fill="none" stroke="#7a482d" stroke-width="3"/><path d="M18 79 12 91 M44 79 51 90" fill="none" stroke="#7a482d" stroke-width="4"/><circle cx="49" cy="27" r="2" fill="#1f2430" stroke="none"/></g>
      </g>
      <path d="M375 78 Q393 67 419 70 L447 84" fill="none" stroke="#6b452d" stroke-width="3"/>
      <g transform="translate(410 5)">
        <path d="M20 68 Q52 79 92 71 L124 58 Q118 99 81 103 L17 102 Q2 96 0 83Z" fill="url(#sdd-sleigh-red)" stroke="#852331" stroke-width="3"/>
        <path d="M14 104 Q74 114 125 96 M34 99 Q30 110 18 111 M90 99 Q92 111 112 109" fill="none" stroke="#e8af52" stroke-width="5" stroke-linecap="round"/>
        <path d="M53 65 Q39 54 48 34 Q57 17 80 27 Q98 36 94 65Z" fill="#d9212b" stroke="#9a1927" stroke-width="3"/>
        <ellipse cx="74" cy="67" rx="22" ry="10" fill="#fff6e6"/>
        <circle cx="73" cy="30" r="14" fill="#ffd8ad"/>
        <path d="M58 22 Q58 -1 82 1 Q96 10 88 22Z" fill="#d5252b"/><path d="M56 22 Q74 17 93 23" fill="none" stroke="#fff8ed" stroke-width="7" stroke-linecap="round"/><circle cx="86" cy="2" r="5" fill="#fff8ed"/>
        <path d="M63 32 Q69 49 82 42 Q91 35 85 32" fill="#fffaf1"/><circle cx="77" cy="30" r="1.7" fill="#2c2430"/>
        <path d="M94 49 113 58" stroke="#d9212b" stroke-width="10" stroke-linecap="round"/><circle cx="115" cy="59" r="6" fill="#fff8ed"/>
        <rect x="4" y="48" width="29" height="31" rx="6" fill="#20915e" stroke="#126240" stroke-width="2"/><path d="M19 48V79 M4 61h29" stroke="#ffe4a4" stroke-width="3"/>
      </g>
      <path d="M12 109h35 M555 111h45 M615 106h19" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".9"/>
    </svg>`;
  document.body.appendChild(flight);
  document.addEventListener("visibilitychange", () => {
    flight.toggleAttribute("data-inactive", document.hidden);
  });
})();
