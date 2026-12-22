import { redisGet, redisSet } from "./redis.js";
import { applyWebOverridesToCatalog, isOverrideEmpty, sanitizeWebOverride } from "./product-web-overrides.js";

export const NATIVE_META_KEY = "sdd:native-inv:meta:v1";
export const NATIVE_PRODUCTS_KEY = "sdd:native-inv:products:v1";

let metaCache = { data: null, at: 0 };
let prodCache = { data: null, at: 0 };
const CACHE_TTL_MS = 10 * 1000;

export function defaultNativeMeta() {
  return {
    storefrontSource: "kiotviet", // "kiotviet" | "native"
    updatedAt: 0,
    lastImportedFromKiotAt: 0,
    categories: [
      { id: "cat_phone", name: "Điện thoại", parentId: null },
      { id: "cat_tablet", name: "Máy tính bảng", parentId: null },
      { id: "cat_used", name: "Máy cũ", parentId: null },
      { id: "cat_acc", name: "Phụ kiện", parentId: null }
    ],
    trademarks: ["Xiaomi", "OPPO", "Vivo", "OnePlus", "iQOO", "REDMI", "Realme", "Honor", "Samsung", "Apple"],
    suppliers: [],
    locations: ["Tủ trưng bày", "Kho chính"],
    stockLogs: []
  };
}

function cleanStr(v, max = 240) {
  return String(v ?? "").replace(/\r\n/g, "\n").trim().slice(0, max);
}

function cleanNum(v, fallback = 0) {
  const n = Number(v);
  return Number.isFinite(n) ? n : fallback;
}

function cleanImages(arr) {
  if (!Array.isArray(arr)) return [];
  const out = [];
  for (const x of arr) {
    const u = String(x ?? "").trim();
    if ((/^https?:\/\/\S+$/i.test(u) || /^\/[^\s]+$/.test(u)) && !out.includes(u)) {
      out.push(u.slice(0, 600));
    }
    if (out.length >= 10) break;
  }
  return out;
}

export function extractCommonAttributes(name = "", attrs = []) {
  let color = "";
  let capacity = "";
  let condition = "";
  if (Array.isArray(attrs)) {
    for (const a of attrs) {
      const k = String(a?.name || a?.attributeName || "").toLowerCase();
      const val = cleanStr(a?.value || a?.attributeValue || "", 60);
      if (!val) continue;
      if (/màu|color|mau/.test(k)) color = val;
      else if (/dung lượng|bộ nhớ|ram|rom|capacity|memory/.test(k)) capacity = val;
      else if (/tình trạng|ngoại hình|chất lượng|condition|loại/.test(k)) condition = val;
    }
  }
  const s = String(name || "");
  if (!capacity) {
    const m = s.match(/\b(\d{1,2}\s*\/\s*(?:64|128|256|512|1024|1TB)|\d{1,2}\s*GB\s*\/\s*\d{2,4}\s*(?:GB|TB)|(?:64|128|256|512)\s*GB|1\s*TB)\b/i);
    if (m) capacity = m[1].replace(/\s+/g, "").toUpperCase();
  }
  if (!condition) {
    if (/like\s*new|99%|lướt|máy cũ/i.test(s)) condition = "Like New";
    else if (/không hộp|nobox|trần/i.test(s)) condition = "New Không Hộp";
    else if (/chính hãng/i.test(s)) condition = "Chính hãng";
    else if (/new|mới|nguyên seal|fullbox/i.test(s)) condition = "New";
  }
  if (!color) {
    const cm = s.match(/\b(Đen|Trắng|Xanh Dương|Xanh Lá|Xanh Ngọc|Xanh|Bạc|Vàng Cát|Vàng|Cam|Đỏ|Tím|Xám|Titan|Hồng|Nâu)\b/i);
    if (cm) color = cm[1];
  }
  return { color, capacity, condition };
}

export function sanitizeVariant(v = {}, parent = {}) {
  const id = cleanStr(v.id || `var_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, 80);
  const code = cleanStr(v.code || "", 80).toUpperCase();
  const attrs = {
    color: cleanStr(v.attrs?.color ?? v.color ?? "", 60),
    capacity: cleanStr(v.attrs?.capacity ?? v.capacity ?? "", 60),
    condition: cleanStr(v.attrs?.condition ?? v.condition ?? "", 60)
  };
  const fallbackNameParts = [parent.name, attrs.capacity, attrs.color, attrs.condition].filter(Boolean);
  const name = cleanStr(v.name || fallbackNameParts.join(" - ") || code || "Phiên bản", 220);

  const serials = Array.isArray(v.serials)
    ? v.serials
        .map((s) => {
          if (typeof s === "string") return { serial: cleanStr(s, 60), status: "in_stock", note: "" };
          return {
            serial: cleanStr(s?.serial || s?.serialNumber || "", 60),
            status: s?.status === "sold" ? "sold" : "in_stock",
            note: cleanStr(s?.note || "", 160)
          };
        })
        .filter((s) => s.serial)
        .slice(0, 300)
    : [];

  return {
    id,
    kiotId: v.kiotId != null && Number.isFinite(Number(v.kiotId)) ? Number(v.kiotId) : null,
    code,
    barCode: cleanStr(v.barCode || "", 80),
    name,
    price: Math.max(0, Math.round(cleanNum(v.price ?? parent.basePrice ?? 0))),
    cost: Math.max(0, Math.round(cleanNum(v.cost ?? parent.cost ?? 0))),
    onHand: Math.max(0, cleanNum(v.onHand ?? 0)),
    reserved: Math.max(0, cleanNum(v.reserved ?? 0)),
    attrs,
    images: cleanImages(v.images),
    serials,
    allowsSale: v.allowsSale !== false,
    isActive: v.isActive !== false
  };
}

export function sanitizeNativeProduct(input = {}) {
  const id = cleanStr(input.id || `prd_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`, 80);
  const name = cleanStr(input.name || input.fullName || "", 240);
  const code = cleanStr(input.code || "", 80).toUpperCase();
  const basePrice = Math.max(0, Math.round(cleanNum(input.basePrice ?? 0)));
  const cost = Math.max(0, Math.round(cleanNum(input.cost ?? 0)));
  const images = cleanImages(input.images);

  const rawVariants = Array.isArray(input.variants) && input.variants.length
    ? input.variants
    : [
        {
          id: `${id}_v1`,
          kiotId: input.kiotId ?? null,
          code: code || `SP${Date.now().toString().slice(-6)}`,
          barCode: input.barCode || "",
          name: name || code,
          price: basePrice,
          cost,
          onHand: cleanNum(input.onHand ?? 0),
          reserved: cleanNum(input.reserved ?? 0),
          attrs: input.attrs || extractCommonAttributes(name),
          images,
          serials: input.serials || [],
          allowsSale: input.allowsSale !== false,
          isActive: input.isActive !== false
        }
      ];

  const variants = rawVariants.map((v) => sanitizeVariant(v, { name, basePrice, cost }));
  const totalOnHand = variants.reduce((s, v) => s + cleanNum(v.onHand, 0), 0);
  const totalReserved = variants.reduce((s, v) => s + cleanNum(v.reserved, 0), 0);
  const avgPrice = variants.length
    ? Math.round(variants.reduce((s, v) => s + v.price, 0) / variants.length)
    : basePrice;
  const avgCost = variants.length
    ? Math.round(variants.reduce((s, v) => s + v.cost, 0) / variants.length)
    : cost;

  const ovRaw = input.webOverride && typeof input.webOverride === "object" ? sanitizeWebOverride(input.webOverride) : null;
  const webOverride = ovRaw && !isOverrideEmpty(ovRaw) ? ovRaw : null;

  return {
    id,
    kiotId: input.kiotId != null && Number.isFinite(Number(input.kiotId)) ? Number(input.kiotId) : null,
    code: code || variants[0]?.code || "",
    barCode: cleanStr(input.barCode || "", 80),
    name,
    categoryId: cleanStr(input.categoryId || "cat_phone", 80),
    categoryName: cleanStr(input.categoryName || "Điện thoại", 100),
    brand: cleanStr(input.brand || "", 80),
    supplier: cleanStr(input.supplier || "", 120),
    location: cleanStr(input.location || "", 100),
    productType: cleanStr(input.productType || "Hàng hóa", 60), // Hàng hóa | Máy cũ | Phụ kiện | Dịch vụ | Combo
    unit: cleanStr(input.unit || "Cái", 40) || "Cái",
    basePrice: basePrice > 0 ? basePrice : avgPrice,
    cost: cost > 0 ? cost : avgCost,
    onHand: totalOnHand,
    reserved: totalReserved,
    minQuantity: Math.max(0, cleanNum(input.minQuantity ?? 0)),
    maxQuantity: Math.max(0, cleanNum(input.maxQuantity ?? 0)),
    hasWarranty: input.hasWarranty !== false,
    warrantyMonths: Math.max(0, Math.round(cleanNum(input.warrantyMonths ?? 12))),
    allowsSale: input.allowsSale !== false,
    isActive: input.isActive !== false,
    isLotSerialControl: Boolean(input.isLotSerialControl),
    starred: Boolean(input.starred),
    description: cleanStr(input.description || "", 3000),
    images: images.length ? images : variants[0]?.images || [],
    variants,
    webOverride,
    createdAt: Number(input.createdAt) || Date.now(),
    updatedAt: Number(input.updatedAt) || Date.now()
  };
}

async function safeRedisSet(key, value) {
  let lastErr = null;
  for (let i = 0; i < 2; i++) {
    try {
      await redisSet(key, value);
      return;
    } catch (e) {
      lastErr = e;
      if (i === 0) await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw lastErr || new Error("Không lưu được dữ liệu vào Redis");
}

export async function readNativeMeta(force = false) {
  const now = Date.now();
  if (!force && metaCache.data && now - metaCache.at < CACHE_TTL_MS) return metaCache.data;
  try {
    const raw = await redisGet(NATIVE_META_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    const merged = { ...defaultNativeMeta(), ...(parsed && typeof parsed === "object" ? parsed : {}) };
    if (!Array.isArray(merged.categories) || !merged.categories.length) {
      merged.categories = defaultNativeMeta().categories;
    }
    if (!Array.isArray(merged.trademarks)) merged.trademarks = defaultNativeMeta().trademarks;
    if (!Array.isArray(merged.suppliers)) merged.suppliers = [];
    if (!Array.isArray(merged.locations)) merged.locations = defaultNativeMeta().locations;
    if (!Array.isArray(merged.stockLogs)) merged.stockLogs = [];
    metaCache = { data: merged, at: now };
    return merged;
  } catch (e) {
    console.warn("readNativeMeta error:", e?.message || e);
    return metaCache.data || defaultNativeMeta();
  }
}

export async function saveNativeMeta(meta) {
  const next = {
    ...defaultNativeMeta(),
    ...(meta || {}),
    stockLogs: Array.isArray(meta?.stockLogs) ? meta.stockLogs.slice(0, 800) : [],
    updatedAt: Date.now()
  };
  await safeRedisSet(NATIVE_META_KEY, JSON.stringify(next));
  metaCache = { data: next, at: Date.now() };
  return next;
}

export async function readNativeProducts(force = false) {
  const now = Date.now();
  if (!force && prodCache.data && now - prodCache.at < CACHE_TTL_MS) return prodCache.data;
  try {
    const raw = await redisGet(NATIVE_PRODUCTS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    const items = Array.isArray(parsed?.items) ? parsed.items : [];
    const data = { updatedAt: Number(parsed?.updatedAt || 0), items };
    prodCache = { data, at: now };
    return data;
  } catch (e) {
    console.warn("readNativeProducts error:", e?.message || e);
    return prodCache.data || { updatedAt: 0, items: [] };
  }
}

export async function saveNativeProducts(items) {
  const cleanItems = (Array.isArray(items) ? items : []).map((p) => sanitizeNativeProduct(p));
  const data = { updatedAt: Date.now(), items: cleanItems };
  await safeRedisSet(NATIVE_PRODUCTS_KEY, JSON.stringify(data));
  prodCache = { data, at: Date.now() };
  return data;
}

export function appendStockLog(meta, entry) {
  const logs = Array.isArray(meta.stockLogs) ? [...meta.stockLogs] : [];
  logs.unshift({
    id: `log_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    at: Date.now(),
    productId: String(entry.productId || ""),
    variantId: String(entry.variantId || ""),
    code: cleanStr(entry.code || "", 80),
    productName: cleanStr(entry.productName || "", 200),
    type: cleanStr(entry.type || "Điều chỉnh tồn", 60), // Nhập hàng | Kiểm kho | Xuất bán | Tạo mới | Import KiotViet
    delta: cleanNum(entry.delta, 0),
    afterQty: cleanNum(entry.afterQty, 0),
    cost: cleanNum(entry.cost, 0),
    note: cleanStr(entry.note || "", 240)
  });
  meta.stockLogs = logs.slice(0, 800);
  return meta;
}

/**
 * Converts Siêu Di Động's independent Native Inventory into the exact public `/api/products` format
 * consumed by index.html, app.js, AI chat, price tables, comparison page, and SSR product pages.
 */
export function convertNativeToPublicCatalog(nativeItems, externalOverridesStore = null) {
  const active = (Array.isArray(nativeItems) ? nativeItems : []).filter(
    (p) => p && p.isActive !== false && p.allowsSale !== false && !p.webOverride?.hiddenOnWeb
  );

  const mapped = active.map((p) => {
    const parentOv = p.webOverride || null;
    const parentImgs = parentOv?.webImages?.length ? parentOv.webImages : p.images || [];
    const variants = (Array.isArray(p.variants) && p.variants.length ? p.variants : [
      { id: p.id, code: p.code, name: p.name, price: p.basePrice, onHand: p.onHand, images: parentImgs, attrs: {} }
    ])
      .filter((v) => v && v.isActive !== false && v.allowsSale !== false)
      .map((v) => {
        const baseP = Number(v.price || p.basePrice || 0);
        const promo = parentOv?.promoPrice && parentOv.promoPrice > 0 && (baseP <= 0 || parentOv.promoPrice < baseP)
          ? Number(parentOv.promoPrice)
          : 0;
        const attrs = [];
        if (v.attrs?.color) attrs.push({ name: "Màu sắc", value: v.attrs.color });
        if (v.attrs?.capacity) attrs.push({ name: "Dung lượng", value: v.attrs.capacity });
        if (v.attrs?.condition) attrs.push({ name: "Tình trạng", value: v.attrs.condition });
        const vImgs = parentOv?.webImages?.length
          ? parentOv.webImages
          : (v.images?.length ? v.images : parentImgs);

        return {
          id: v.kiotId || v.id,
          brand: p.brand || "",
          code: v.code || p.code,
          name: v.name || p.name,
          price: promo > 0 ? promo : baseP,
          originalPrice: promo > 0 && baseP > promo ? baseP : undefined,
          hasPromo: promo > 0 || undefined,
          onHand: Number(v.onHand || 0),
          image: vImgs[0] || "",
          images: vImgs,
          attributes: attrs,
          webBadge: parentOv?.webBadge || undefined,
          webNote: parentOv?.webNote || undefined
        };
      });

    const pBase = Number(p.basePrice || variants[0]?.price || 0);
    const pPromo = parentOv?.promoPrice && parentOv.promoPrice > 0 && (pBase <= 0 || parentOv.promoPrice < pBase)
      ? Number(parentOv.promoPrice)
      : 0;

    return {
      id: p.kiotId || p.id,
      code: p.code,
      name: parentOv?.webName || p.name,
      brand: p.brand || "",
      categoryId: p.categoryId,
      categoryName: p.categoryName || "Điện thoại",
      rootCategoryName: p.categoryName || "Điện thoại",
      basePrice: pPromo > 0 ? pPromo : pBase,
      originalPrice: pPromo > 0 && pBase > pPromo ? pBase : undefined,
      hasPromo: pPromo > 0 || undefined,
      image: parentImgs[0] || "",
      images: parentImgs,
      attributes: [],
      webBadge: parentOv?.webBadge || undefined,
      webNote: parentOv?.webNote || undefined,
      variants
    };
  }).filter((p) => p.variants.length > 0);

  if (externalOverridesStore?.items && Object.keys(externalOverridesStore.items).length) {
    return applyWebOverridesToCatalog(mapped, externalOverridesStore);
  }
  return mapped;
}
