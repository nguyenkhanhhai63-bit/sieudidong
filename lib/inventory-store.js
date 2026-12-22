import { redisGet, redisSet } from "./redis.js";

export const INVENTORY_META_KEY = "sdd:standalone-inv:meta:v1";
export const INVENTORY_PRODUCTS_KEY = "sdd:standalone-inv:products:v1";

let metaCache = { data: null, at: 0 };
let prodCache = { data: null, at: 0 };
const CACHE_TTL_MS = 10 * 1000;

export function defaultInventoryMeta() {
  return {
    updatedAt: 0,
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

export function sanitizeWebSettings(input = {}) {
  if (!input || typeof input !== "object") return null;
  const hiddenOnWeb = Boolean(input.hiddenOnWeb);
  const rawPromo = input.promoPrice;
  const parsedPromo = rawPromo === "" || rawPromo == null ? null : Math.round(Number(rawPromo));
  const promoPrice = Number.isFinite(parsedPromo) && parsedPromo > 0 ? parsedPromo : null;
  const webName = cleanStr(input.webName, 180);
  const webBadge = cleanStr(input.webBadge, 40);
  const webNote = cleanStr(input.webNote, 500);
  const internalNote = cleanStr(input.internalNote, 500);
  const webImages = cleanImages(input.webImages);

  const empty = !hiddenOnWeb && !promoPrice && !webName && !webBadge && !webImages.length && !webNote && !internalNote;
  if (empty) return null;

  return {
    hiddenOnWeb,
    promoPrice,
    webName,
    webBadge,
    webImages,
    webNote,
    internalNote,
    updatedAt: Number(input.updatedAt) || Date.now()
  };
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

export function sanitizeProduct(input = {}) {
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
          code: code || `SP${Date.now().toString().slice(-6)}`,
          barCode: input.barCode || "",
          name: name || code,
          price: basePrice,
          cost,
          onHand: cleanNum(input.onHand ?? 0),
          reserved: cleanNum(input.reserved ?? 0),
          attrs: input.attrs || {},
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

  const webOverride = sanitizeWebSettings(input.webOverride);

  return {
    id,
    code: code || variants[0]?.code || "",
    barCode: cleanStr(input.barCode || "", 80),
    name,
    categoryId: cleanStr(input.categoryId || "cat_phone", 80),
    categoryName: cleanStr(input.categoryName || "Điện thoại", 100),
    brand: cleanStr(input.brand || "", 80),
    supplier: cleanStr(input.supplier || "", 120),
    location: cleanStr(input.location || "", 100),
    productType: cleanStr(input.productType || "Hàng hóa", 60),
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

export async function readInventoryMeta(force = false) {
  const now = Date.now();
  if (!force && metaCache.data && now - metaCache.at < CACHE_TTL_MS) return metaCache.data;
  try {
    const raw = await redisGet(INVENTORY_META_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    const base = defaultInventoryMeta();
    const merged = {
      updatedAt: Number(parsed?.updatedAt || 0),
      categories: Array.isArray(parsed?.categories) && parsed.categories.length ? parsed.categories : base.categories,
      trademarks: Array.isArray(parsed?.trademarks) && parsed.trademarks.length ? parsed.trademarks : base.trademarks,
      suppliers: Array.isArray(parsed?.suppliers) ? parsed.suppliers : [],
      locations: Array.isArray(parsed?.locations) && parsed.locations.length ? parsed.locations : base.locations,
      stockLogs: Array.isArray(parsed?.stockLogs) ? parsed.stockLogs : []
    };
    metaCache = { data: merged, at: now };
    return merged;
  } catch (e) {
    console.warn("readInventoryMeta error:", e?.message || e);
    return metaCache.data || defaultInventoryMeta();
  }
}

export async function saveInventoryMeta(meta) {
  const base = defaultInventoryMeta();
  const next = {
    updatedAt: Date.now(),
    categories: Array.isArray(meta?.categories) && meta.categories.length ? meta.categories : base.categories,
    trademarks: Array.isArray(meta?.trademarks) ? meta.trademarks : base.trademarks,
    suppliers: Array.isArray(meta?.suppliers) ? meta.suppliers : [],
    locations: Array.isArray(meta?.locations) ? meta.locations : base.locations,
    stockLogs: Array.isArray(meta?.stockLogs) ? meta.stockLogs.slice(0, 800) : []
  };
  await safeRedisSet(INVENTORY_META_KEY, JSON.stringify(next));
  metaCache = { data: next, at: Date.now() };
  return next;
}

export async function readInventoryProducts(force = false) {
  const now = Date.now();
  if (!force && prodCache.data && now - prodCache.at < CACHE_TTL_MS) return prodCache.data;
  try {
    const raw = await redisGet(INVENTORY_PRODUCTS_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    const items = Array.isArray(parsed?.items) ? parsed.items : [];
    const data = { updatedAt: Number(parsed?.updatedAt || 0), items };
    prodCache = { data, at: now };
    return data;
  } catch (e) {
    console.warn("readInventoryProducts error:", e?.message || e);
    return prodCache.data || { updatedAt: 0, items: [] };
  }
}

export async function saveInventoryProducts(items) {
  const cleanItems = (Array.isArray(items) ? items : []).map((p) => sanitizeProduct(p));
  const data = { updatedAt: Date.now(), items: cleanItems };
  await safeRedisSet(INVENTORY_PRODUCTS_KEY, JSON.stringify(data));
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
    type: cleanStr(entry.type || "Điều chỉnh tồn", 60),
    delta: cleanNum(entry.delta, 0),
    afterQty: cleanNum(entry.afterQty, 0),
    cost: cleanNum(entry.cost, 0),
    note: cleanStr(entry.note || "", 240)
  });
  meta.stockLogs = logs.slice(0, 800);
  return meta;
}
