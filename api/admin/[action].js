const handlers = {
  "used-warranty": () => import("../../lib/admin-api/used-warranty.js"),
  "r2-images": () => import("../../lib/admin-api/r2-images.js"),
  "kiot-serials": () => import("../../lib/admin-api/kiot-serials.js"),
  "ai-settings": () => import("../../lib/admin-api/ai-settings.js"),
  "ai-chat-training": () => import("../../lib/admin-api/ai-chat-training.js"),
  "ai-welcome-generate": () => import("../../lib/admin-api/ai-welcome-generate.js"),
  "ai-knowledge": () => import("../../lib/admin-api/ai-knowledge.js"),
  "ai-diagnostics": () => import("../../lib/admin-api/ai-diagnostics.js"),
  "ai-chat-history": () => import("../../lib/admin-api/ai-chat-history.js"),
  "ai-chat-icon": () => import("../../lib/admin-api/ai-chat-icon.js"),
  "installment-settings": () => import("../../lib/admin-api/installment-settings.js"),
  "service-pricing": () => import("../../lib/admin-api/service-pricing.js"),
  "session": () => import("../../lib/admin-api/session.js"),
  "login": () => import("../../lib/admin-api/login.js"),
  "logout": () => import("../../lib/admin-api/logout.js"),
  "seo-settings": () => import("../../lib/admin-api/seo-settings.js"),
  "spec-links": () => import("../../lib/admin-api/spec-links.js"),
  "manual-specs": () => import("../../lib/admin-api/manual-specs.js"),
  "used-products": () => import("../../lib/admin-api/used-products.js"),
  "accessory-images": () => import("../../lib/admin-api/accessory-images.js"),
  "accessory-settings": () => import("../../lib/admin-api/accessory-settings.js"),
  "accessory-sheet-settings": () => import("../../lib/admin-api/accessory-sheet-settings.js"),
  "used-sheet-settings": () => import("../../lib/admin-api/used-sheet-settings.js"),
  "cloudinary-signature": () => import("../../lib/admin-api/cloudinary-signature.js"),
  "order-visibility": () => import("../../lib/admin-api/order-visibility.js"),
  "footer-settings": () => import("../../lib/admin-api/footer-settings.js"),
  "facebook-comment-settings": () => import("../../lib/admin-api/facebook-comment-settings.js"),
  "community-chat": () => import("../../lib/admin-api/community-chat.js"),
  "price-table-settings": () => import("../../lib/admin-api/price-table-settings.js"),
  "config-table-settings": () => import("../../lib/admin-api/config-table-settings.js")
};

export default async function handler(req, res) {
  const action = String(req.query?.action || "").trim();
  const load = handlers[action];

  if (!load) {
    return res.status(404).json({ error: "API admin không tồn tại" });
  }

  try {
    const mod = await load();
    return await mod.default(req, res);
  } catch (error) {
    console.error("Admin API dispatch error:", action, error);
    return res.status(500).json({ error: "Lỗi API quản trị" });
  }
}
