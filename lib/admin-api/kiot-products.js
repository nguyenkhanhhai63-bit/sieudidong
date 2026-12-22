import { isAdmin } from "../admin-auth.js";
import { redisCommand } from "../redis.js";
import {
  appendStockLog,
  extractCommonAttributes,
  readNativeMeta,
  readNativeProducts,
  sanitizeNativeProduct,
  sanitizeVariant,
  saveNativeMeta,
  saveNativeProducts
} from "../native-inventory.js";
import {
  isOverrideEmpty,
  readWebOverrides,
  sanitizeWebOverride,
  saveWebOverrides
} from "../product-web-overrides.js";

const KV_TOKEN_URL = "https://id.kiotviet.vn/connect/token";
const KV_API_BASE = "https://public.kiotapi.com";
const PUBLIC_SNAPSHOT_KEY = "sdd:products:v26brands:snapshot";

let tokenCache = { token: null, expiresAt: 0 };

function parseBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body.trim()) {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}

function hasKiotConfig() {
  return Boolean(
    String(process.env.KIOTVIET_CLIENT_ID || "").trim() &&
    String(process.env.KIOTVIET_CLIENT_SECRET || "").trim() &&
    String(process.env.KIOTVIET_RETAILER || "").trim()
  );
}

async function getKvToken() {
  const now = Date.now();
  if (tokenCache.token && now < tokenCache.expiresAt - 60000) return tokenCache.token;
  const body = new URLSearchParams({
    scopes: "PublicApi.Access",
    grant_type: "client_credentials",
    client_id: String(process.env.KIOTVIET_CLIENT_ID || "").trim(),
    client_secret: String(process.env.KIOTVIET_CLIENT_SECRET || "").trim()
  });
  const res = await fetch(KV_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body
  });
  const raw = await res.text();
  if (!res.ok) throw new Error(`Không lấy được token KiotViet (${res.status}): ${raw.slice(0, 160)}`);
  const data = JSON.parse(raw);
  tokenCache = { token: data.access_token, expiresAt: now + Number(data.expires_in || 3600) * 1000 };
  return tokenCache.token;
}

async function kvRequest(path, { method = "GET", body } = {}) {
  const token = await getKvToken();
  const headers = {
    Authorization: `Bearer ${token}`,
    Retailer: String(process.env.KIOTVIET_RETAILER || "").trim()
  };
  const init = { method, headers };
  if (body !== undefined) {
    headers["Content-Type"] = "application/json";
    init.body = JSON.stringify(body);
  }
  const res = await fetch(`${KV_API_BASE}${path}`, init);
  const raw = await res.text();
  let data = {};
  try { data = raw ? JSON.parse(raw) : {}; } catch { data = { raw }; }
  if (!res.ok) {
    const msg = data?.responseStatus?.message || data?.message || `KiotViet HTTP ${res.status}`;
    const err = new Error(String(msg));
    err.status = res.status;
    throw err;
  }
  return data;
}

async function fetchAllKvPaginated(endpointBase, pageSize = 100, maxPages = 100) {
  const all = [];
  let offset = 0;
  for (let page = 0; page < maxPages; page++) {
    const sep = endpointBase.includes("?") ? "&" : "?";
    const payload = await kvRequest(`${endpointBase}${sep}pageSize=${pageSize}&currentItem=${offset}`);
    const rows = payload?.data || payload?.items || [];
    if (!Array.isArray(rows) || !rows.length) break;
    all.push(...rows);
    offset += rows.length;
    const total = Number(payload?.total ?? payload?.totalCount ?? payload?.Total);
    if ((Number.isFinite(total) && offset >= total) || rows.length < pageSize) break;
  }
  return all;
}

function extractKvImages(obj) {
  if (!obj) return [];
  const raw = Array.isArray(obj.images) ? obj.images : Array.isArray(obj.Images) ? obj.Images : [];
  const out = [];
  for (const x of raw) {
    const u = typeof x === "string" ? x : x?.image || x?.Image || x?.url || x?.Url || "";
    if (u && !out.includes(u)) out.push(u);
  }
  const single = obj.image || obj.Image || "";
  if (single && !out.includes(single)) out.unshift(single);
  return out;
}

function normalizeKvAttrs(obj) {
  const attrs = Array.isArray(obj?.attributes) ? obj.attributes : [];
  return attrs.map((a) => ({
    name: String(a?.attributeName || a?.name || a?.Name || "").trim(),
    value: String(a?.attributeValue || a?.value || a?.Value || "").trim()
  })).filter((a) => a.name || a.value);
}

function invSummary(item) {
  const invs = Array.isArray(item?.inventories) ? item.inventories : [];
  const onHand = invs.reduce((s, i) => s + Number(i?.onHand ?? 0), 0);
  const reserved = invs.reduce((s, i) => s + Number(i?.reserved ?? 0), 0);
  const cost = invs.find((i) => Number(i?.cost || 0) > 0)?.cost ?? Number(item?.cost ?? 0);
  const minQuantity = invs.reduce((s, i) => Math.max(s, Number(i?.minQuantity ?? 0)), 0);
  const maxQuantity = invs.reduce((s, i) => Math.max(s, Number(i?.maxQuantity ?? 0)), 0);
  return { onHand, reserved, cost: Number(cost || 0), minQuantity, maxQuantity };
}

async function importFromKiotViet(mode = "merge") {
  if (!hasKiotConfig()) {
    throw new Error("Thiếu cấu hình KiotViet API trong biến môi trường để thực hiện Import.");
  }

  const [rawProducts, rawCategories, rawTrademarks, stockRows, existingData, existingMeta, webOverrides] =
    await Promise.all([
      fetchAllKvPaginated("/products?includeInventory=true&includePricebook=true", 100, 100),
      fetchAllKvPaginated("/categories", 100, 30).catch(() => []),
      fetchAllKvPaginated("/trademark", 100, 30).catch(() => []),
      fetchAllKvPaginated("/productOnHands", 100, 50).catch(() => []),
      readNativeProducts(true),
      readNativeMeta(true),
      readWebOverrides(false)
    ]);

  const stockMap = new Map();
  for (const row of stockRows) {
    const invs = Array.isArray(row?.inventories) ? row.inventories : Array.isArray(row?.Inventories) ? row.Inventories : [];
    const qty = invs.length
      ? invs.reduce((s, i) => s + Number(i?.onHand ?? i?.onhand ?? i?.OnHand ?? 0), 0)
      : Number(row?.onHand ?? row?.onhand ?? row?.OnHand ?? 0);
    const id = row?.id ?? row?.productId ?? row?.ProductId;
    const code = row?.code ?? row?.productCode ?? row?.ProductCode;
    if (id != null) stockMap.set(`id:${id}`, qty);
    if (code) stockMap.set(`code:${String(code).trim().toLowerCase()}`, qty);
  }
  const getStock = (obj, fallback) => {
    if (obj?.id != null && stockMap.has(`id:${obj.id}`)) return stockMap.get(`id:${obj.id}`);
    if (obj?.code && stockMap.has(`code:${String(obj.code).trim().toLowerCase()}`)) {
      return stockMap.get(`code:${String(obj.code).trim().toLowerCase()}`);
    }
    return fallback;
  };

  // Build categories & trademarks
  const catMap = new Map();
  const mergedCats = [...(existingMeta.categories || [])];
  for (const c of rawCategories) {
    if (!c || c.isDeleted) continue;
    const cid = String(c.categoryId ?? c.id);
    const name = String(c.categoryName || c.name || "").trim();
    if (!cid || !name) continue;
    const parentId = c.parentId != null ? String(c.parentId) : null;
    catMap.set(cid, name);
    if (!mergedCats.some((x) => String(x.id) === cid || x.name.toLowerCase() === name.toLowerCase())) {
      mergedCats.push({ id: cid, name, parentId });
    }
  }

  const tmMap = new Map();
  const mergedTms = new Set(existingMeta.trademarks || []);
  for (const t of rawTrademarks) {
    if (!t || t.isDeleted || t.isActive === false) continue;
    const tid = String(t.tradeMarkId ?? t.trademarkId ?? t.id);
    const name = String(t.tradeMarkName || t.trademarkName || t.name || "").trim();
    if (tid && name) {
      tmMap.set(tid, name);
      mergedTms.add(name);
    }
  }

  // Group KiotViet products: KiotViet sometimes returns flat masterProductId children OR nested item.children
  const byId = new Map();
  for (const r of rawProducts) {
    if (!r || r.isDeleted) continue;
    if (r.id != null) byId.set(Number(r.id), r);
  }

  const masterGroups = new Map(); // masterId -> { master, children[] }
  const standalone = [];

  for (const r of rawProducts) {
    if (!r || r.isDeleted) continue;
    const mId = r.masterProductId ? Number(r.masterProductId) : null;
    if (mId && mId !== Number(r.id)) {
      if (!masterGroups.has(mId)) masterGroups.set(mId, { master: byId.get(mId) || null, children: [] });
      masterGroups.get(mId).children.push(r);
    }
  }

  const consumedIds = new Set();
  for (const [mId, grp] of masterGroups.entries()) {
    consumedIds.add(mId);
    for (const ch of grp.children) consumedIds.add(Number(ch.id));
  }

  for (const r of rawProducts) {
    if (!r || r.isDeleted) continue;
    if (consumedIds.has(Number(r.id))) continue;
    standalone.push(r);
  }

  const importedList = [];
  const toNativeVariant = (obj, parentName, parentImages, fallbackPrice, fallbackCost) => {
    const inv = invSummary(obj);
    const onHand = getStock(obj, inv.onHand);
    const attrs = extractCommonAttributes(obj.fullName || obj.name || "", normalizeKvAttrs(obj));
    const imgs = extractKvImages(obj);
    return {
      id: `kv_${obj.id}`,
      kiotId: Number(obj.id),
      code: String(obj.code || "").trim().toUpperCase(),
      barCode: String(obj.barCode || "").trim(),
      name: String(obj.fullName || obj.name || parentName || obj.code || "").trim(),
      price: Number(obj.basePrice ?? fallbackPrice ?? 0),
      cost: inv.cost > 0 ? inv.cost : Number(fallbackCost || 0),
      onHand,
      reserved: inv.reserved,
      attrs,
      images: imgs.length ? imgs : parentImages,
      serials: [],
      allowsSale: obj.allowsSale !== false,
      isActive: obj.isActive !== false && !obj.isDeleted
    };
  };

  const buildParent = (master, childrenRaw) => {
    const lead = master || childrenRaw[0];
    const inv = invSummary(lead);
    const parentImgs = extractKvImages(lead);
    const catId = lead.categoryId != null ? String(lead.categoryId) : "cat_phone";
    const catName =
      String(lead.categoryName || "").trim() ||
      catMap.get(catId) ||
      "Điện thoại";
    const tmId = lead.tradeMarkId ?? lead.trademarkId ?? lead.brandId;
    const brand =
      String(lead.tradeMarkName || lead.trademarkName || lead.brandName || "").trim() ||
      (tmId != null ? tmMap.get(String(tmId)) || "" : "");

    // Clean parent display name when grouping variants (strip trailing color/capacity from lead if children exist)
    const rawName = String(lead.name || lead.fullName || lead.code || "").trim();
    const childList = childrenRaw.length
      ? childrenRaw
      : Array.isArray(lead.children) && lead.children.length
      ? lead.children
      : [lead];

    const variants = childList.map((ch) =>
      toNativeVariant(ch, rawName, parentImgs, lead.basePrice, inv.cost)
    );

    const existingOv = webOverrides?.items?.[String(lead.id)] || null;
    const createdTs = lead.createdDate ? new Date(lead.createdDate).getTime() : Date.now();
    const modifiedTs = lead.modifiedDate ? new Date(lead.modifiedDate).getTime() : createdTs;

    return sanitizeNativeProduct({
      id: `kv_${lead.id}`,
      kiotId: Number(lead.id),
      code: variants.length === 1 ? variants[0].code : String(lead.code || variants[0]?.code || ""),
      barCode: String(lead.barCode || ""),
      name: rawName,
      categoryId: catId,
      categoryName: catName,
      brand,
      supplier: "",
      location: "",
      productType: /máy cũ|like new/i.test(catName + " " + rawName)
        ? "Máy cũ"
        : /phụ kiện/i.test(catName)
        ? "Phụ kiện"
        : "Hàng hóa",
      unit: String(lead.unit || "Cái").trim() || "Cái",
      basePrice: Number(lead.basePrice || variants[0]?.price || 0),
      cost: inv.cost || variants[0]?.cost || 0,
      minQuantity: inv.minQuantity,
      maxQuantity: inv.maxQuantity,
      hasWarranty: !/phụ kiện/i.test(catName),
      warrantyMonths: /phụ kiện/i.test(catName) ? 0 : 12,
      allowsSale: lead.allowsSale !== false,
      isActive: lead.isActive !== false && !lead.isDeleted,
      isLotSerialControl: Boolean(lead.isLotSerialControl),
      description: String(lead.description || ""),
      images: parentImgs.length ? parentImgs : variants[0]?.images || [],
      variants,
      webOverride: existingOv,
      createdAt: Number.isFinite(createdTs) && createdTs > 0 ? createdTs : Date.now(),
      updatedAt: Number.isFinite(modifiedTs) && modifiedTs > 0 ? modifiedTs : Date.now()
    });
  };

  for (const [, grp] of masterGroups.entries()) {
    importedList.push(buildParent(grp.master, grp.children));
  }
  for (const r of standalone) {
    importedList.push(buildParent(r, []));
  }

  let finalItems = [];
  if (mode === "replace") {
    finalItems = importedList;
  } else {
    // Merge: keep existing native-only products, update matched kiotId/code preserving custom fields (supplier, location, starred, serials, webOverride)
    const map = new Map();
    for (const old of existingData.items || []) {
      const k = old.kiotId ? `kv:${old.kiotId}` : `id:${old.id}`;
      map.set(k, old);
    }
    for (const imp of importedList) {
      const k = imp.kiotId ? `kv:${imp.kiotId}` : `id:${imp.id}`;
      const prev = map.get(k);
      if (prev) {
        // Merge variants preserving serials
        const prevVarMap = new Map((prev.variants || []).map((v) => [v.code || v.id, v]));
        const mergedVars = imp.variants.map((v) => {
          const pv = prevVarMap.get(v.code) || prevVarMap.get(v.id);
          return pv ? { ...v, serials: pv.serials?.length ? pv.serials : v.serials } : v;
        });
        map.set(k, sanitizeNativeProduct({
          ...imp,
          id: prev.id,
          supplier: prev.supplier || imp.supplier,
          location: prev.location || imp.location,
          starred: prev.starred,
          hasWarranty: prev.hasWarranty,
          warrantyMonths: prev.warrantyMonths,
          webOverride: prev.webOverride || imp.webOverride,
          variants: mergedVars
        }));
      } else {
        map.set(k, imp);
      }
    }
    finalItems = [...map.values()];
  }

  existingMeta.categories = mergedCats;
  existingMeta.trademarks = [...mergedTms].sort((a, b) => a.localeCompare(b, "vi"));
  existingMeta.lastImportedFromKiotAt = Date.now();
  appendStockLog(existingMeta, {
    productId: "SYSTEM",
    code: "KIOT-IMPORT",
    productName: `Nhập ${importedList.length} nhóm hàng từ KiotViet (${mode === "replace" ? "Thay thế" : "Gộp thông minh"})`,
    type: "Import KiotViet",
    delta: 0,
    afterQty: finalItems.reduce((s, p) => s + Number(p.onHand || 0), 0),
    cost: 0,
    note: `Tổng kho sau import: ${finalItems.length} hàng hóa`
  });

  const [savedProd, savedMeta] = await Promise.all([
    saveNativeProducts(finalItems),
    saveNativeMeta(existingMeta)
  ]);

  return {
    importedCount: importedList.length,
    totalProducts: savedProd.items.length,
    products: savedProd.items,
    meta: savedMeta
  };
}

function computeSummary(items) {
  let activeProducts = 0, inactiveProducts = 0, totalOnHand = 0, totalReserved = 0;
  let totalStockValue = 0, lowStock = 0, outOfStock = 0, hiddenOnWeb = 0, promoCount = 0;
  for (const p of items || []) {
    if (p.isActive === false) inactiveProducts++;
    else {
      activeProducts++;
      const qty = Number(p.onHand || 0);
      totalOnHand += qty;
      totalReserved += Number(p.reserved || 0);
      totalStockValue += qty * Number(p.cost || 0);
      if (qty <= 0) outOfStock++;
      else if ((Number(p.minQuantity || 0) > 0 && qty <= Number(p.minQuantity || 0)) || qty <= 2) lowStock++;
    }
    if (p.webOverride?.hiddenOnWeb) hiddenOnWeb++;
    if (p.webOverride?.promoPrice > 0 && (p.basePrice <= 0 || p.webOverride.promoPrice < p.basePrice)) promoCount++;
  }
  return {
    totalProducts: (items || []).length,
    activeProducts,
    inactiveProducts,
    totalOnHand,
    totalReserved,
    totalStockValue,
    lowStock,
    outOfStock,
    hiddenOnWeb,
    promoCount
  };
}

async function clearPublicSnapshot() {
  try { await redisCommand(["DEL", PUBLIC_SNAPSHOT_KEY]); } catch (_) {}
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  if (!(await isAdmin(req))) {
    return res.status(401).json({ error: "Chưa đăng nhập quản trị" });
  }

  const body = req.method === "GET" ? {} : parseBody(req);
  const op = String(req.query?.op || body?.op || (req.method === "GET" ? "native-list" : "")).trim();

  try {
    // 1. LIST NATIVE INVENTORY
    if (req.method === "GET" && (op === "native-list" || op === "list")) {
      const force = String(req.query?.refresh || "") === "1";
      const [prodData, meta] = await Promise.all([
        readNativeProducts(force),
        readNativeMeta(force)
      ]);
      return res.status(200).json({
        ok: true,
        products: prodData.items,
        meta,
        storefrontSource: meta.storefrontSource || "kiotviet",
        hasKiotConfig: hasKiotConfig(),
        updatedAt: prodData.updatedAt || meta.updatedAt || Date.now(),
        summary: computeSummary(prodData.items)
      });
    }

    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    // 2. IMPORT FROM KIOTVIET INTO NATIVE INVENTORY
    if (op === "native-import-kiot") {
      const mode = body.mode === "replace" ? "replace" : "merge";
      const result = await importFromKiotViet(mode);
      await clearPublicSnapshot();
      return res.status(200).json({
        ok: true,
        ...result,
        storefrontSource: result.meta.storefrontSource || "kiotviet",
        hasKiotConfig: hasKiotConfig(),
        summary: computeSummary(result.products)
      });
    }

    // 3. SWITCH STOREFRONT SOURCE ("kiotviet" <-> "native")
    if (op === "set-storefront-source") {
      const nextSource = body.source === "native" ? "native" : "kiotviet";
      const [meta, prodData] = await Promise.all([readNativeMeta(true), readNativeProducts(true)]);
      if (nextSource === "native" && !prodData.items.length) {
        return res.status(400).json({
          error: "Kho hàng riêng đang trống! Hãy Import từ KiotViet hoặc tạo hàng hóa trước khi tách khỏi KiotViet."
        });
      }
      meta.storefrontSource = nextSource;
      const savedMeta = await saveNativeMeta(meta);
      await clearPublicSnapshot();
      return res.status(200).json({ ok: true, storefrontSource: savedMeta.storefrontSource, meta: savedMeta });
    }

    // 4. CREATE OR UPDATE PRODUCT (+ VARIANTS) IN NATIVE INVENTORY
    if (op === "native-save") {
      const [prodData, meta] = await Promise.all([readNativeProducts(true), readNativeMeta(true)]);
      const items = [...prodData.items];
      const incoming = body.product || body;
      if (!String(incoming?.name || "").trim()) {
        return res.status(400).json({ error: "Vui lòng nhập tên hàng hóa." });
      }

      const idx = incoming.id ? items.findIndex((x) => String(x.id) === String(incoming.id)) : -1;
      const prev = idx >= 0 ? items[idx] : null;

      // Sync categoryName from meta if categoryId matches
      const cat = (meta.categories || []).find((c) => String(c.id) === String(incoming.categoryId));
      const clean = sanitizeNativeProduct({
        ...(prev || {}),
        ...incoming,
        categoryName: cat ? cat.name : (incoming.categoryName || prev?.categoryName || "Điện thoại"),
        createdAt: prev ? prev.createdAt : Date.now(),
        updatedAt: Date.now()
      });

      // Ensure unique non-empty codes on variants
      clean.variants = clean.variants.map((v, i) => ({
        ...v,
        code: v.code || `${clean.code || "SP"}-${i + 1}`
      }));
      if (!clean.code) clean.code = clean.variants[0]?.code || `SP${Date.now().toString().slice(-6)}`;

      // Sync new brand/supplier/location to meta automatically
      if (clean.brand && !meta.trademarks.includes(clean.brand)) meta.trademarks.push(clean.brand);
      if (clean.supplier && !meta.suppliers.includes(clean.supplier)) meta.suppliers.push(clean.supplier);
      if (clean.location && !meta.locations.includes(clean.location)) meta.locations.push(clean.location);

      const prevQty = prev ? Number(prev.onHand || 0) : 0;
      const diff = Number(clean.onHand || 0) - prevQty;
      if (!prev) {
        appendStockLog(meta, {
          productId: clean.id,
          code: clean.code,
          productName: clean.name,
          type: "Tạo mới",
          delta: clean.onHand,
          afterQty: clean.onHand,
          cost: clean.cost,
          note: `${clean.variants.length} mã hàng`
        });
      } else if (diff !== 0) {
        appendStockLog(meta, {
          productId: clean.id,
          code: clean.code,
          productName: clean.name,
          type: diff > 0 ? "Nhập / Tăng tồn" : "Xuất / Giảm tồn",
          delta: diff,
          afterQty: clean.onHand,
          cost: clean.cost,
          note: "Cập nhật từ phiếu sửa hàng hóa"
        });
      }

      if (idx >= 0) items[idx] = clean;
      else items.unshift(clean);

      // Keep external web overrides in sync if linked to kiotId while still in kiotviet storefront mode
      if (clean.kiotId && meta.storefrontSource !== "native") {
        try {
          const ovStore = await readWebOverrides(true);
          if (clean.webOverride && !isOverrideEmpty(clean.webOverride)) {
            ovStore.items[String(clean.kiotId)] = sanitizeWebOverride(clean.webOverride);
          } else {
            delete ovStore.items[String(clean.kiotId)];
          }
          await saveWebOverrides(ovStore);
        } catch (_) {}
      }

      const [savedProd, savedMeta] = await Promise.all([
        saveNativeProducts(items),
        saveNativeMeta(meta)
      ]);
      return res.status(200).json({
        ok: true,
        product: clean,
        meta: savedMeta,
        summary: computeSummary(savedProd.items)
      });
    }

    // 5. FAST PARTIAL PATCH (SINGLE OR BULK: STAR, WEB OVERRIDE, ACTIVE, CATEGORY, DIRECT SALE)
    if (op === "native-patch") {
      const ids = Array.isArray(body.ids)
        ? body.ids.map((x) => String(x))
        : body.id != null
        ? [String(body.id)]
        : [];
      if (!ids.length) return res.status(400).json({ error: "Chưa chọn hàng hóa nào." });

      const [prodData, meta] = await Promise.all([readNativeProducts(true), readNativeMeta(true)]);
      const patch = body.patch && typeof body.patch === "object" ? body.patch : {};
      const idSet = new Set(ids);
      let ovStore = null;
      const needSyncKiotOv = meta.storefrontSource !== "native" && (patch.webOverride !== undefined || patch.webOverridePatch !== undefined);
      if (needSyncKiotOv) ovStore = await readWebOverrides(true);

      const updated = [];
      const nextItems = prodData.items.map((p) => {
        if (!idSet.has(String(p.id))) return p;
        const copy = { ...p, updatedAt: Date.now() };
        if (patch.starred !== undefined) copy.starred = Boolean(patch.starred);
        if (patch.isActive !== undefined) copy.isActive = Boolean(patch.isActive);
        if (patch.allowsSale !== undefined) copy.allowsSale = Boolean(patch.allowsSale);
        if (patch.hasWarranty !== undefined) copy.hasWarranty = Boolean(patch.hasWarranty);
        if (patch.categoryId !== undefined) {
          const cat = (meta.categories || []).find((c) => String(c.id) === String(patch.categoryId));
          copy.categoryId = String(patch.categoryId);
          if (cat) copy.categoryName = cat.name;
        }
        if (patch.basePrice !== undefined) {
          const bp = Math.max(0, Math.round(Number(patch.basePrice || 0)));
          copy.basePrice = bp;
          if (copy.variants?.length === 1) copy.variants = [{ ...copy.variants[0], price: bp }];
        }
        if (patch.cost !== undefined) {
          const ct = Math.max(0, Math.round(Number(patch.cost || 0)));
          copy.cost = ct;
          if (copy.variants?.length === 1) copy.variants = [{ ...copy.variants[0], cost: ct }];
        }
        if (patch.webOverride === null) {
          copy.webOverride = null;
        } else if (patch.webOverride && typeof patch.webOverride === "object") {
          const cleanOv = sanitizeWebOverride(patch.webOverride);
          copy.webOverride = isOverrideEmpty(cleanOv) ? null : cleanOv;
        } else if (patch.webOverridePatch && typeof patch.webOverridePatch === "object") {
          const merged = sanitizeWebOverride({ ...(copy.webOverride || {}), ...patch.webOverridePatch });
          copy.webOverride = isOverrideEmpty(merged) ? null : merged;
        }

        const sanitized = sanitizeNativeProduct(copy);
        if (ovStore && sanitized.kiotId) {
          if (sanitized.webOverride) ovStore.items[String(sanitized.kiotId)] = sanitized.webOverride;
          else delete ovStore.items[String(sanitized.kiotId)];
        }
        updated.push(sanitized);
        return sanitized;
      });

      await saveNativeProducts(nextItems);
      if (ovStore) await saveWebOverrides(ovStore);
      return res.status(200).json({
        ok: true,
        updated,
        summary: computeSummary(nextItems)
      });
    }

    // 6. STOCK ADJUSTMENT / RECEIPT / AUDIT (Ghi Thẻ kho)
    if (op === "native-adjust-stock") {
      const productId = String(body.productId || "");
      const variantId = String(body.variantId || "");
      const mode = String(body.mode || "set"); // "add" | "sub" | "set"
      const qtyVal = Number(body.quantity);
      const actionType = String(body.type || (mode === "add" ? "Nhập hàng" : mode === "sub" ? "Xuất bán" : "Kiểm kho")).trim();
      const note = String(body.note || "").trim();
      const newCost = body.cost !== undefined && body.cost !== "" ? Math.max(0, Math.round(Number(body.cost))) : null;

      if (!productId || !Number.isFinite(qtyVal) || qtyVal < 0) {
        return res.status(400).json({ error: "Số lượng điều chỉnh không hợp lệ." });
      }

      const [prodData, meta] = await Promise.all([readNativeProducts(true), readNativeMeta(true)]);
      const items = [...prodData.items];
      const pIdx = items.findIndex((x) => String(x.id) === productId);
      if (pIdx < 0) return res.status(404).json({ error: "Không tìm thấy hàng hóa." });

      const prod = { ...items[pIdx], variants: [...(items[pIdx].variants || [])] };
      let vIdx = variantId ? prod.variants.findIndex((v) => String(v.id) === variantId) : 0;
      if (vIdx < 0) vIdx = 0;

      const targetVar = { ...prod.variants[vIdx] };
      const before = Number(targetVar.onHand || 0);
      const after = mode === "add" ? before + qtyVal : mode === "sub" ? Math.max(0, before - qtyVal) : qtyVal;
      const delta = after - before;
      targetVar.onHand = after;
      if (newCost !== null && Number.isFinite(newCost)) targetVar.cost = newCost;
      prod.variants[vIdx] = sanitizeVariant(targetVar, prod);

      const clean = sanitizeNativeProduct({ ...prod, updatedAt: Date.now() });
      items[pIdx] = clean;

      appendStockLog(meta, {
        productId: clean.id,
        variantId: targetVar.id,
        code: targetVar.code || clean.code,
        productName: prod.variants.length > 1 ? targetVar.name : clean.name,
        type: actionType,
        delta,
        afterQty: after,
        cost: targetVar.cost,
        note: note || `${actionType} (${before} → ${after})`
      });

      const [savedProd, savedMeta] = await Promise.all([saveNativeProducts(items), saveNativeMeta(meta)]);
      return res.status(200).json({
        ok: true,
        product: clean,
        meta: savedMeta,
        summary: computeSummary(savedProd.items)
      });
    }

    // 7. SAVE SERIALS / IMEI FOR PRODUCT OR VARIANT
    if (op === "native-save-serials") {
      const productId = String(body.productId || "");
      const variantId = String(body.variantId || "");
      const serials = Array.isArray(body.serials) ? body.serials : [];
      const syncStockToSerials = Boolean(body.syncStockToSerials);

      const [prodData, meta] = await Promise.all([readNativeProducts(true), readNativeMeta(true)]);
      const items = [...prodData.items];
      const pIdx = items.findIndex((x) => String(x.id) === productId);
      if (pIdx < 0) return res.status(404).json({ error: "Không tìm thấy hàng hóa." });

      const prod = { ...items[pIdx], variants: [...(items[pIdx].variants || [])] };
      let vIdx = variantId ? prod.variants.findIndex((v) => String(v.id) === variantId) : 0;
      if (vIdx < 0) vIdx = 0;

      const v = { ...prod.variants[vIdx], serials };
      if (syncStockToSerials) {
        const before = Number(v.onHand || 0);
        const inStockCount = serials.filter((s) => (typeof s === "string" ? true : s?.status !== "sold")).length;
        v.onHand = inStockCount;
        if (inStockCount !== before) {
          appendStockLog(meta, {
            productId: prod.id,
            variantId: v.id,
            code: v.code,
            productName: v.name,
            type: "Đồng bộ IMEI",
            delta: inStockCount - before,
            afterQty: inStockCount,
            cost: v.cost,
            note: `Cập nhật theo ${inStockCount} IMEI còn hàng`
          });
        }
      }
      prod.variants[vIdx] = sanitizeVariant(v, prod);
      prod.isLotSerialControl = true;
      const clean = sanitizeNativeProduct({ ...prod, updatedAt: Date.now() });
      items[pIdx] = clean;

      const [savedProd, savedMeta] = await Promise.all([saveNativeProducts(items), saveNativeMeta(meta)]);
      return res.status(200).json({ ok: true, product: clean, meta: savedMeta, summary: computeSummary(savedProd.items) });
    }

    // 8. DELETE PRODUCT(S)
    if (op === "native-delete") {
      const ids = Array.isArray(body.ids) ? body.ids.map(String) : body.id ? [String(body.id)] : [];
      if (!ids.length) return res.status(400).json({ error: "Chưa chọn hàng hóa cần xóa." });
      const idSet = new Set(ids);
      const prodData = await readNativeProducts(true);
      const next = prodData.items.filter((p) => !idSet.has(String(p.id)));
      await saveNativeProducts(next);
      return res.status(200).json({ ok: true, deleted: ids.length, summary: computeSummary(next) });
    }

    // 9. ADD CATEGORY / BRAND / SUPPLIER / LOCATION
    if (op === "native-meta-add") {
      const kind = String(body.kind || "category");
      const name = String(body.name || "").trim();
      if (!name) return res.status(400).json({ error: "Vui lòng nhập tên." });
      const meta = await readNativeMeta(true);
      if (kind === "category") {
        const id = `cat_${Date.now().toString(36)}`;
        const parentId = body.parentId ? String(body.parentId) : null;
        if (!meta.categories.some((c) => c.name.toLowerCase() === name.toLowerCase())) {
          meta.categories.push({ id, name, parentId });
        }
      } else if (kind === "trademark") {
        if (!meta.trademarks.includes(name)) meta.trademarks.push(name);
      } else if (kind === "supplier") {
        if (!meta.suppliers.includes(name)) meta.suppliers.push(name);
      } else if (kind === "location") {
        if (!meta.locations.includes(name)) meta.locations.push(name);
      }
      const saved = await saveNativeMeta(meta);
      return res.status(200).json({ ok: true, meta: saved });
    }

    // 10. IMPORT FROM CSV ROWS
    if (op === "native-import-csv") {
      const rows = Array.isArray(body.rows) ? body.rows.slice(0, 1500) : [];
      if (!rows.length) return res.status(400).json({ error: "File không có dòng dữ liệu hợp lệ." });

      const [prodData, meta] = await Promise.all([readNativeProducts(true), readNativeMeta(true)]);
      const items = [...prodData.items];
      const byCode = new Map(items.map((p, i) => [String(p.code || "").toUpperCase(), i]));
      let added = 0, updated = 0;

      for (const r of rows) {
        const name = String(r.name || "").trim();
        if (!name) continue;
        const code = String(r.code || `SP${Date.now().toString().slice(-5)}${added}`).trim().toUpperCase();
        const catName = String(r.categoryName || "Điện thoại").trim() || "Điện thoại";
        let cat = meta.categories.find((c) => c.name.toLowerCase() === catName.toLowerCase());
        if (!cat) {
          cat = { id: `cat_${Date.now().toString(36)}_${added}`, name: catName, parentId: null };
          meta.categories.push(cat);
        }
        const brand = String(r.brand || "").trim();
        if (brand && !meta.trademarks.includes(brand)) meta.trademarks.push(brand);
        const supplier = String(r.supplier || "").trim();
        if (supplier && !meta.suppliers.includes(supplier)) meta.suppliers.push(supplier);

        const attrs = {
          color: String(r.color || "").trim(),
          capacity: String(r.capacity || "").trim(),
          condition: String(r.condition || "").trim()
        };
        const basePrice = Math.max(0, Math.round(Number(r.basePrice || 0)));
        const cost = Math.max(0, Math.round(Number(r.cost || 0)));
        const onHand = Math.max(0, Number(r.onHand || 0));

        const existingIdx = byCode.get(code);
        if (existingIdx !== undefined) {
          const prev = items[existingIdx];
          items[existingIdx] = sanitizeNativeProduct({
            ...prev,
            name,
            categoryId: cat.id,
            categoryName: cat.name,
            brand: brand || prev.brand,
            supplier: supplier || prev.supplier,
            basePrice,
            cost,
            variants: prev.variants.length === 1
              ? [{ ...prev.variants[0], name, price: basePrice, cost, onHand, attrs }]
              : prev.variants,
            updatedAt: Date.now()
          });
          updated++;
        } else {
          const created = sanitizeNativeProduct({
            code,
            name,
            categoryId: cat.id,
            categoryName: cat.name,
            brand,
            supplier,
            location: String(r.location || "").trim(),
            basePrice,
            cost,
            onHand,
            attrs,
            images: r.image ? [String(r.image).trim()] : []
          });
          items.unshift(created);
          byCode.set(code, 0);
          added++;
        }
      }

      appendStockLog(meta, {
        productId: "SYSTEM",
        code: "CSV-IMPORT",
        productName: `Import CSV: +${added} mới, ${updated} cập nhật`,
        type: "Import file",
        delta: 0,
        afterQty: items.reduce((s, p) => s + Number(p.onHand || 0), 0),
        cost: 0,
        note: `Tổng ${rows.length} dòng từ file`
      });

      const [savedProd, savedMeta] = await Promise.all([saveNativeProducts(items), saveNativeMeta(meta)]);
      return res.status(200).json({
        ok: true,
        added,
        updated,
        products: savedProd.items,
        meta: savedMeta,
        summary: computeSummary(savedProd.items)
      });
    }

    return res.status(400).json({ error: `Thao tác không hợp lệ: ${op}` });
  } catch (err) {
    console.error("Native inventory API error:", op, err);
    return res.status(Number(err?.status) >= 400 && Number(err?.status) < 500 ? Number(err.status) : 500).json({
      error: err?.message || "Lỗi xử lý kho hàng",
      op
    });
  }
}
