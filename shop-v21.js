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
