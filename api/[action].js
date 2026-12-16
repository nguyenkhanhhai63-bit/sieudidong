const handlers = {
  "ai-chat": () => import("../lib/public-api/ai-chat.js"),
  "ai-chat-history": () => import("../lib/public-api/ai-chat-history.js"),
  "ai-chat-icon": () => import("../lib/public-api/ai-chat-icon.js"),
  "ai-welcome-live": () => import("../lib/public-api/ai-welcome-live.js"),
  "analytics": () => import("../lib/public-api/analytics.js"),
  "bestsellers": () => import("../lib/public-api/bestsellers.js"),
  "installment-settings": () => import("../lib/public-api/installment-settings.js"),
  "service-pricing": () => import("../lib/public-api/service-pricing.js"),
  "compare-ai": () => import("../lib/public-api/compare-ai.js"),
  "products": () => import("../lib/public-api/products.js"),
  "ai-data": () => import("../lib/public-api/ai-data.js"),
  "search-popular": () => import("../lib/public-api/search-popular.js"),
  "seo-settings": () => import("../lib/public-api/seo-settings.js"),
  "share-image": () => import("../lib/public-api/share-image.js"),
  "sitemap": () => import("../lib/public-api/sitemap.js"),
  "specs": () => import("../lib/public-api/specs.js"),
  "version": () => import("../lib/public-api/version.js"),
  "accessory-settings": () => import("../lib/public-api/accessory-settings.js"),
  "accessory-images": () => import("../lib/public-api/accessory-images.js"),
  "accessory-sheet": () => import("../lib/public-api/accessory-sheet.js"),
  "used-products": () => import("../lib/public-api/used-products.js"),
  "order-products": () => import("../lib/public-api/order-products.js"),
  "order-visibility": () => import("../lib/public-api/order-visibility.js"),
  "footer-settings": () => import("../lib/public-api/footer-settings.js"),
  "facebook-webhook": () => import("../lib/public-api/facebook-webhook.js"),
  "community-chat": () => import("../lib/public-api/community-chat.js"),
  "price-table-settings": () => import("../lib/public-api/price-table-settings.js"),
  "config-table-settings": () => import("../lib/public-api/config-table-settings.js")
};

export default async function handler(req,res){
  const action=String(req.query?.action||"").trim();
  if(action==="chat-receipt"){
    res.setHeader("Cache-Control","no-store");
    if(req.method!=="POST")return res.status(405).json({received:false});
    const msg=req.body?.message;
    if(typeof msg!=="string"||!msg.trim()||msg.length>1200)return res.status(400).json({received:false});
    return res.status(200).json({received:true});
  }
  const load=handlers[action];
  if(!load) return res.status(404).json({error:"API không tồn tại"});
  try{
    const mod=await load();
    return await mod.default(req,res);
  }catch(error){
    console.error("Public API dispatch error:",action,error);
    return res.status(500).json({error:"Lỗi API"});
  }
}
