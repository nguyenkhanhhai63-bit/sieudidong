import { redisGet, redisSet } from "./redis.js";

export const WEB_OVERRIDES_KEY = "sdd:products:web-overrides:v1";

let memCache = { data: null, loadedAt: 0 };
const MEM_TTL_MS = 12 * 1000;

function cleanText(value, maxLen = 200) {
  return String(value ?? "").replace(/\r\n/g, "\n").trim().slice(0, maxLen);
}

function cleanUrl(value) {
  const s = String(value ?? "").trim();
  if (!s) return "";
  if (/^https?:\/\/\S+$/i.test(s) || /^\/[^\s]+$/.test(s)) return s.slice(0, 600);
  return "";
}

export function sanitizeWebOverride(input = {}) {
  const hiddenOnWeb = Boolean(input.hiddenOnWeb);
  const rawPromo = input.promoPrice;
  const parsedPromo = rawPromo === "" || rawPromo == null ? null : Math.round(Number(rawPromo));
  const promoPrice = Number.isFinite(parsedPromo) && parsedPromo > 0 ? parsedPromo : null;
  const webName = cleanText(input.webName, 180);
  const webBadge = cleanText(input.webBadge, 40);
  const webNote = cleanText(input.webNote, 500);
  const internalNote = cleanText(input.internalNote, 500);

  const rawImages = Array.isArray(input.webImages) ? input.webImages : [];
  const webImages = [];
  for (const item of rawImages) {
    const u = cleanUrl(item);
    if (u && !webImages.includes(u)) webImages.push(u);
    if (webImages.length >= 10) break;
  }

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

export function isOverrideEmpty(ov) {
  if (!ov || typeof ov !== "object") return true;
  return (
    !ov.hiddenOnWeb &&
    !(Number(ov.promoPrice) > 0) &&
    !ov.webName &&
    !ov.webBadge &&
    (!Array.isArray(ov.webImages) || ov.webImages.length === 0) &&
    !ov.webNote &&
    !ov.internalNote
  );
}

export function normalizeOverridesStore(raw) {
  const out = { updatedAt: Number(raw?.updatedAt || 0), items: {} };
  const src = raw && typeof raw.items === "object" && raw.items ? raw.items : {};
  for (const [k, v] of Object.entries(src)) {
    const key = String(k || "").trim();
    if (!key || !v || typeof v !== "object") continue;
    const clean = sanitizeWebOverride(v);
    if (!isOverrideEmpty(clean)) out.items[key] = clean;
  }
  return out;
}

export async function readWebOverrides(force = false) {
  const now = Date.now();
  if (!force && memCache.data && now - memCache.loadedAt < MEM_TTL_MS) {
    return memCache.data;
  }
  try {
    const raw = await redisGet(WEB_OVERRIDES_KEY);
    const parsed = raw ? normalizeOverridesStore(JSON.parse(raw)) : { updatedAt: 0, items: {} };
    memCache = { data: parsed, loadedAt: now };
    return parsed;
  } catch (err) {
    console.warn("Read web overrides failed:", err?.message || err);
    return memCache.data || { updatedAt: 0, items: {} };
  }
}

export async function saveWebOverrides(store) {
  const normalized = normalizeOverridesStore(store);
  normalized.updatedAt = Date.now();
  const payload = JSON.stringify(normalized);
  let lastErr = null;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await redisSet(WEB_OVERRIDES_KEY, payload);
      memCache = { data: normalized, loadedAt: Date.now() };
      return normalized;
    } catch (err) {
      lastErr = err;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 250));
    }
  }
  throw lastErr || new Error("Không lưu được tùy chỉnh web vào Redis");
}

function resolveOverrideFor(itemsMap, id, code) {
  if (!itemsMap) return null;
  if (id != null && itemsMap[String(id)]) return itemsMap[String(id)];
  if (code && itemsMap[`code:${String(code).trim().toLowerCase()}`]) {
    return itemsMap[`code:${String(code).trim().toLowerCase()}`];
  }
  return null;
}

export function applyWebOverridesToCatalog(products, store) {
  const list = Array.isArray(products) ? products : [];
  const itemsMap = store && typeof store.items === "object" ? store.items : null;
  if (!itemsMap || !Object.keys(itemsMap).length) return list;

  const result = [];
  for (const product of list) {
    if (!product || typeof product !== "object") continue;
    const parentOv = resolveOverrideFor(itemsMap, product.id, product.code);
    if (parentOv?.hiddenOnWeb) continue;

    const rawVariants = Array.isArray(product.variants) ? product.variants : [];
    const nextVariants = [];

    for (const variant of rawVariants) {
      if (!variant || typeof variant !== "object") continue;
      const vOv = resolveOverrideFor(itemsMap, variant.id, variant.code);
      if (vOv?.hiddenOnWeb) continue;

      const effectiveOv = vOv || parentOv;
      const basePrice = Number(variant.price || 0);
      const promo = effectiveOv?.promoPrice ? Number(effectiveOv.promoPrice) : 0;
      const hasPromo = promo > 0 && (basePrice <= 0 || promo < basePrice);

      const customImages =
        (vOv?.webImages?.length ? vOv.webImages : null) ||
        (parentOv?.webImages?.length ? parentOv.webImages : null);

      const nextVariant = {
        ...variant,
        price: hasPromo ? promo : basePrice,
        originalPrice: hasPromo && basePrice > promo ? basePrice : undefined,
        hasPromo: hasPromo || undefined,
        image: customImages?.length ? customImages[0] : variant.image,
        images: customImages?.length ? customImages : variant.images,
        webBadge: (vOv?.webBadge || parentOv?.webBadge || "") || undefined,
        webNote: (vOv?.webNote || parentOv?.webNote || "") || undefined
      };
      if (vOv?.webName) nextVariant.name = vOv.webName;
      nextVariants.push(nextVariant);
    }

    if (rawVariants.length && !nextVariants.length) continue;

    const parentBasePrice = Number(product.basePrice || 0);
    const parentPromo = parentOv?.promoPrice ? Number(parentOv.promoPrice) : 0;
    const parentHasPromo = parentPromo > 0 && (parentBasePrice <= 0 || parentPromo < parentBasePrice);
    const parentImages = parentOv?.webImages?.length ? parentOv.webImages : null;

    result.push({
      ...product,
      name: parentOv?.webName || product.name,
      basePrice: parentHasPromo ? parentPromo : parentBasePrice,
      originalPrice: parentHasPromo && parentBasePrice > parentPromo ? parentBasePrice : undefined,
      hasPromo: parentHasPromo || undefined,
      image: parentImages?.length ? parentImages[0] : product.image,
      images: parentImages?.length ? parentImages : product.images,
      webBadge: parentOv?.webBadge || undefined,
      webNote: parentOv?.webNote || undefined,
      variants: nextVariants.length ? nextVariants : rawVariants
    });
  }

  return result;
}
