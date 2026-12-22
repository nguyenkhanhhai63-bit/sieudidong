import { isAdmin } from "../admin-auth.js";
import { redisCommand, redisGet, redisSet } from "../redis.js";
import {
  isOverrideEmpty,
  readWebOverrides,
  sanitizeWebOverride,
  saveWebOverrides
} from "../product-web-overrides.js";

const KV_TOKEN_URL = "https://id.kiotviet.vn/connect/token";
const KV_API_BASE = "https://public.kiotapi.com";

const ADMIN_CATALOG_CACHE_KEY = "sdd:admin:kiot-catalog:v1";
const PUBLIC_SNAPSHOT_KEY = "sdd:products:v26brands:snapshot";
const ADMIN_CACHE_TTL_MS = 45 * 1000;

let tokenCache = { token: null, expiresAt: 0 };
let memCatalog = { data: null, savedAt: 0 };

function parseBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body.trim()) {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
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
  if (tokenCache.token && now < tokenCache.expiresAt - 60000) {
    return tokenCache.token;
  }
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
  if (!res.ok) {
    throw new Error(`Không lấy được token KiotViet (${res.status}): ${raw.slice(0, 180)}`);
  }
  const data = JSON.parse(raw);
  tokenCache = {
    token: data.access_token,
    expiresAt: now + Number(data.expires_in || 3600) * 1000
  };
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
  try {
    data = raw ? JSON.parse(raw) : {};
  } catch {
    data = { raw };
  }
  if (!res.ok) {
    const msg =
      data?.responseStatus?.message ||
      data?.responseStatus?.errors?.[0]?.message ||
      data?.message ||
      data?.error ||
      `KiotViet HTTP ${res.status}`;
    const err = new Error(String(msg));
    err.status = res.status;
    err.kvDetail = data;
    throw err;
  }
  return data;
}

function extractImages(obj) {
  if (!obj) return [];
  const raw = Array.isArray(obj.images)
    ? obj.images
    : Array.isArray(obj.Images)
    ? obj.Images
    : [];
  const out = [];
  for (const x of raw) {
    const u = typeof x === "string" ? x : x?.image || x?.Image || x?.url || x?.Url || "";
    if (u && !out.includes(u)) out.push(u);
  }
  const single = obj.image || obj.Image || "";
  if (single && !out.includes(single)) out.unshift(single);
  return out;
}

function normalizeAttrs(obj) {
  const attrs = Array.isArray(obj?.attributes) ? obj.attributes : [];
  return attrs
    .map((a) => ({
      name: String(a?.attributeName || a?.name || a?.Name || "").trim(),
      value: String(a?.attributeValue || a?.value || a?.Value || "").trim()
    }))
    .filter((a) => a.name || a.value);
}

function normalizeInventories(obj) {
  const invs = Array.isArray(obj?.inventories)
    ? obj.inventories
    : Array.isArray(obj?.Inventories)
    ? obj.Inventories
    : [];
  return invs.map((i) => ({
    branchId: Number(i?.branchId || 0),
    branchName: String(i?.branchName || "").trim() || `Chi nhánh #${i?.branchId || 1}`,
    cost: Number(i?.cost ?? 0),
    onHand: Number(i?.onHand ?? 0),
    reserved: Number(i?.reserved ?? 0),
    minQuantity: Number(i?.minQuantity ?? 0),
    maxQuantity: Number(i?.maxQuantity ?? 0),
    isActive: i?.isActive !== false
  }));
}

async function fetchAllPaginated(endpointBase, pageSize = 100, maxPages = 100) {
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

async function fetchStockMap() {
  const map = new Map();
  try {
    const rows = await fetchAllPaginated("/productOnHands", 100, 50);
    for (const row of rows) {
      const invs = Array.isArray(row?.inventories)
        ? row.inventories
        : Array.isArray(row?.Inventories)
        ? row.Inventories
        : [];
      const qty = invs.length
        ? invs.reduce((s, inv) => s + Number(inv?.onHand ?? inv?.onhand ?? inv?.OnHand ?? 0), 0)
        : Number(row?.onHand ?? row?.onhand ?? row?.OnHand ?? 0);
      const id = row?.id ?? row?.productId ?? row?.ProductId;
      const code = row?.code ?? row?.productCode ?? row?.ProductCode;
      if (id != null) map.set(`id:${id}`, qty);
      if (code) map.set(`code:${String(code).trim().toLowerCase()}`, qty);
    }
  } catch (err) {
    console.warn("Admin KiotViet /productOnHands warning:", err?.message || err);
  }
  return map;
}

function mapStock(stockMap, item, fallbackOnHand) {
  if (!stockMap || !item) return fallbackOnHand;
  const byId = stockMap.get(`id:${item.id}`);
  if (Number.isFinite(byId)) return byId;
  const byCode = item.code ? stockMap.get(`code:${String(item.code).trim().toLowerCase()}`) : undefined;
  if (Number.isFinite(byCode)) return byCode;
  return fallbackOnHand;
}

function normalizeAdminProduct(item, stockMap, catMap, tmMap) {
  const invs = normalizeInventories(item);
  const invOnHand = invs.reduce((s, x) => s + x.onHand, 0);
  const reserved = invs.reduce((s, x) => s + x.reserved, 0);
  const minQty = invs.reduce((s, x) => Math.max(s, x.minQuantity), 0);
  const maxQty = invs.reduce((s, x) => Math.max(s, x.maxQuantity), 0);
  const cost = invs.find((x) => x.cost > 0)?.cost ?? Number(item.cost ?? 0);
  const onHand = mapStock(stockMap, item, invOnHand);
  const images = extractImages(item);

  const catId = item.categoryId != null ? Number(item.categoryId) : null;
  const catName =
    String(item.categoryName || "").trim() ||
    (catId != null ? catMap.get(String(catId))?.categoryName || "" : "") ||
    "Chưa phân nhóm";

  const tmIdRaw = item.tradeMarkId ?? item.trademarkId ?? item.brandId;
  const tmId = tmIdRaw != null && Number(tmIdRaw) > 0 ? Number(tmIdRaw) : null;
  const tmName =
    String(item.tradeMarkName || item.trademarkName || item.brandName || "").trim() ||
    (tmId != null ? tmMap.get(String(tmId)) || "" : "");

  const rawChildren = Array.isArray(item.children) ? item.children : [];
  const children = rawChildren.map((ch) => {
    const chInvs = normalizeInventories(ch);
    const chInvOnHand = chInvs.reduce((s, x) => s + x.onHand, 0);
    const chOnHand = mapStock(stockMap, ch, chInvOnHand);
    const chCost = chInvs.find((x) => x.cost > 0)?.cost ?? Number(ch.cost ?? cost ?? 0);
    const chImages = extractImages(ch);
    return {
      id: Number(ch.id),
      code: String(ch.code || ""),
      barCode: String(ch.barCode || ""),
      name: String(ch.fullName || ch.name || ch.code || ""),
      basePrice: Number(ch.basePrice ?? item.basePrice ?? 0),
      cost: chCost,
      onHand: chOnHand,
      reserved: chInvs.reduce((s, x) => s + x.reserved, 0),
      allowsSale: ch.allowsSale !== false,
      isActive: ch.isActive !== false && !ch.isDeleted,
      images: chImages.length ? chImages : images,
      attributes: normalizeAttrs(ch),
      inventories: chInvs
    };
  });

  const totalOnHand = children.length
    ? children.reduce((s, c) => s + Number(c.onHand || 0), 0)
    : onHand;
  const totalReserved = children.length
    ? children.reduce((s, c) => s + Number(c.reserved || 0), 0)
    : reserved;

  return {
    id: Number(item.id),
    code: String(item.code || ""),
    barCode: String(item.barCode || ""),
    name: String(item.name || item.fullName || item.code || ""),
    fullName: String(item.fullName || item.name || item.code || ""),
    categoryId: catId,
    categoryName: catName,
    tradeMarkId: tmId,
    tradeMarkName: tmName,
    type: Number(item.type || 2),
    unit: String(item.unit || "Cái"),
    basePrice: Number(item.basePrice ?? 0),
    cost,
    onHand: totalOnHand,
    reserved: totalReserved,
    minQuantity: minQty,
    maxQuantity: maxQty,
    allowsSale: item.allowsSale !== false,
    isActive: item.isActive !== false && !item.isDeleted,
    isLotSerialControl: Boolean(item.isLotSerialControl),
    hasVariants: Boolean(item.hasVariants || children.length > 0),
    masterProductId: item.masterProductId ? Number(item.masterProductId) : null,
    weight: Number(item.weight || 0),
    description: String(item.description || ""),
    orderTemplate: String(item.orderTemplate || ""),
    images,
    attributes: normalizeAttrs(item),
    inventories: invs,
    children,
    createdDate: item.createdDate || null,
    modifiedDate: item.modifiedDate || null
  };
}

async function fetchFullAdminCatalog() {
  const [rawProducts, rawCategories, rawTrademarks, rawBranches, stockMap] = await Promise.all([
    fetchAllPaginated("/products?includeInventory=true&includePricebook=true", 100, 100),
    fetchAllPaginated("/categories", 100, 30).catch(() => []),
    fetchAllPaginated("/trademark", 100, 30).catch(() => []),
    fetchAllPaginated("/branches", 100, 10).catch(() => []),
    fetchStockMap()
  ]);

  const categories = rawCategories
    .filter((c) => c && !c.isDeleted)
    .map((c) => ({
      categoryId: Number(c.categoryId ?? c.id),
      categoryName: String(c.categoryName || c.name || "").trim(),
      parentId: c.parentId != null ? Number(c.parentId) : null,
      hasChild: Boolean(c.hasChild)
    }))
    .filter((c) => Number.isFinite(c.categoryId) && c.categoryName);

  const catMap = new Map(categories.map((c) => [String(c.categoryId), c]));

  const trademarks = rawTrademarks
    .filter((t) => t && !t.isDeleted && t.isActive !== false)
    .map((t) => ({
      id: Number(t.tradeMarkId ?? t.trademarkId ?? t.id),
      name: String(t.tradeMarkName || t.trademarkName || t.name || "").trim()
    }))
    .filter((t) => Number.isFinite(t.id) && t.name);

  const tmMap = new Map(trademarks.map((t) => [String(t.id), t.name]));

  const branches = rawBranches
    .filter((b) => b && !b.isDeleted && b.isActive !== false)
    .map((b) => ({
      id: Number(b.id),
      branchName: String(b.branchName || b.name || `Chi nhánh #${b.id}`).trim(),
      address: String(b.address || "").trim(),
      contactNumber: String(b.contactNumber || "").trim()
    }))
    .filter((b) => Number.isFinite(b.id));

  const seen = new Set();
  const products = [];
  for (const raw of rawProducts) {
    if (!raw || raw.isDeleted) continue;
    const key = raw.id != null ? String(raw.id) : String(raw.code || "");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    products.push(normalizeAdminProduct(raw, stockMap, catMap, tmMap));
  }

  return {
    products,
    categories,
    trademarks,
    branches,
    syncedAt: Date.now()
  };
}

async function getAdminCatalog(force = false) {
  const now = Date.now();
  if (!force && memCatalog.data && now - memCatalog.savedAt < ADMIN_CACHE_TTL_MS) {
    return memCatalog.data;
  }
  if (!force) {
    try {
      const raw = await redisGet(ADMIN_CATALOG_CACHE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.products) && now - Number(parsed.syncedAt || 0) < ADMIN_CACHE_TTL_MS * 3) {
          memCatalog = { data: parsed, savedAt: Number(parsed.syncedAt || now) };
          return parsed;
        }
      }
    } catch (err) {
      console.warn("Admin catalog cache read failed:", err?.message || err);
    }
  }
  const fresh = await fetchFullAdminCatalog();
  memCatalog = { data: fresh, savedAt: Date.now() };
  try {
    await redisSet(ADMIN_CATALOG_CACHE_KEY, JSON.stringify(fresh));
  } catch (err) {
    console.warn("Admin catalog cache write failed:", err?.message || err);
  }
  return fresh;
}

async function invalidateCaches(includeStorefront = true) {
  memCatalog = { data: null, savedAt: 0 };
  const keys = [ADMIN_CATALOG_CACHE_KEY];
  if (includeStorefront) keys.push(PUBLIC_SNAPSHOT_KEY);
  try {
    await redisCommand(["DEL", ...keys]);
  } catch (err) {
    console.warn("Cache invalidation warning:", err?.message || err);
  }
}

function attachOverridesAndSummary(catalog, overridesStore) {
  const itemsMap = overridesStore?.items || {};
  let totalOnHand = 0;
  let totalStockValue = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let inactiveCount = 0;
  let hiddenOnWebCount = 0;
  let promoCount = 0;
  let customImageCount = 0;

  const products = (catalog.products || []).map((p) => {
    const ov = itemsMap[String(p.id)] || null;
    if (!p.isActive) inactiveCount++;
    else {
      totalOnHand += Number(p.onHand || 0);
      totalStockValue += Number(p.onHand || 0) * Number(p.cost || 0);
      if (Number(p.onHand || 0) <= 0) outOfStockCount++;
      else if (Number(p.minQuantity || 0) > 0 && Number(p.onHand || 0) <= Number(p.minQuantity || 0)) {
        lowStockCount++;
      } else if (Number(p.onHand || 0) <= 2) {
        lowStockCount++;
      }
    }
    if (ov?.hiddenOnWeb) hiddenOnWebCount++;
    if (ov?.promoPrice && ov.promoPrice > 0 && (p.basePrice <= 0 || ov.promoPrice < p.basePrice)) {
      promoCount++;
    }
    if (Array.isArray(ov?.webImages) && ov.webImages.length) customImageCount++;
    return { ...p, webOverride: ov };
  });

  return {
    products,
    categories: catalog.categories || [],
    trademarks: catalog.trademarks || [],
    branches: catalog.branches || [],
    syncedAt: catalog.syncedAt || Date.now(),
    overridesUpdatedAt: overridesStore?.updatedAt || 0,
    summary: {
      totalProducts: products.length,
      activeProducts: products.length - inactiveCount,
      inactiveProducts: inactiveCount,
      totalOnHand,
      totalStockValue,
      lowStockCount,
      outOfStockCount,
      hiddenOnWebCount,
      promoCount,
      customImageCount
    }
  };
}

function buildKvProductPayload(body, existing = null) {
  const payload = {};
  if (existing && typeof existing === "object") {
    const keepFields = [
      "id",
      "code",
      "barCode",
      "name",
      "fullName",
      "categoryId",
      "tradeMarkId",
      "type",
      "unit",
      "basePrice",
      "weight",
      "allowsSale",
      "isActive",
      "isLotSerialControl",
      "description",
      "orderTemplate",
      "images",
      "inventories",
      "attributes"
    ];
    for (const k of keepFields) {
      if (existing[k] !== undefined) payload[k] = existing[k];
    }
  }

  if (body.name !== undefined) {
    const name = String(body.name || "").trim();
    if (!name) throw new Error("Vui lòng nhập tên hàng hóa.");
    payload.name = name;
    payload.fullName = name;
  }
  if (body.code !== undefined) {
    const code = String(body.code || "").trim();
    if (code) payload.code = code;
    else if (!existing) delete payload.code;
  }
  if (body.barCode !== undefined) {
    payload.barCode = String(body.barCode || "").trim();
  }
  if (body.categoryId !== undefined && body.categoryId !== "" && body.categoryId !== null) {
    const cid = Number(body.categoryId);
    if (Number.isFinite(cid) && cid > 0) payload.categoryId = cid;
  }
  if (body.tradeMarkId !== undefined) {
    const tid = Number(body.tradeMarkId);
    if (Number.isFinite(tid) && tid > 0) payload.tradeMarkId = tid;
    else delete payload.tradeMarkId;
  }
  if (body.unit !== undefined) {
    payload.unit = String(body.unit || "Cái").trim() || "Cái";
  } else if (!existing) {
    payload.unit = "Cái";
  }
  if (body.basePrice !== undefined && body.basePrice !== "") {
    const price = Math.max(0, Math.round(Number(body.basePrice)));
    if (!Number.isFinite(price)) throw new Error("Giá bán không hợp lệ.");
    payload.basePrice = price;
  }
  if (body.weight !== undefined && body.weight !== "") {
    const w = Number(body.weight);
    if (Number.isFinite(w) && w >= 0) payload.weight = w;
  }
  if (body.allowsSale !== undefined) payload.allowsSale = Boolean(body.allowsSale);
  else if (!existing) payload.allowsSale = true;

  if (body.isActive !== undefined) payload.isActive = Boolean(body.isActive);
  else if (!existing) payload.isActive = true;

  if (body.isLotSerialControl !== undefined) {
    payload.isLotSerialControl = Boolean(body.isLotSerialControl);
  }
  if (body.description !== undefined) payload.description = String(body.description || "");
  if (body.orderTemplate !== undefined) payload.orderTemplate = String(body.orderTemplate || "");
  if (!existing && payload.type === undefined) payload.type = 2; // Hàng hóa

  if (Array.isArray(body.images)) {
    const imgs = body.images
      .map((u) => String(u || "").trim())
      .filter((u) => /^https?:\/\/\S+$/i.test(u))
      .slice(0, 10);
    payload.images = imgs;
  }

  const hasInvUpdate =
    body.cost !== undefined ||
    body.onHand !== undefined ||
    body.minQuantity !== undefined ||
    body.maxQuantity !== undefined ||
    body.branchId !== undefined;

  if (hasInvUpdate) {
    const existingInvs = Array.isArray(payload.inventories) ? [...payload.inventories] : [];
    const targetBranchId =
      Number(body.branchId) ||
      Number(existingInvs[0]?.branchId) ||
      Number(body.defaultBranchId) ||
      0;

    if (targetBranchId > 0) {
      let idx = existingInvs.findIndex((i) => Number(i?.branchId) === targetBranchId);
      const baseInv =
        idx >= 0
          ? { ...existingInvs[idx] }
          : {
              branchId: targetBranchId,
              cost: 0,
              onHand: 0,
              minQuantity: 0,
              maxQuantity: 0
            };

      if (body.cost !== undefined && body.cost !== "") {
        const c = Math.max(0, Math.round(Number(body.cost)));
        if (Number.isFinite(c)) baseInv.cost = c;
      }
      if (body.onHand !== undefined && body.onHand !== "") {
        const q = Number(body.onHand);
        if (Number.isFinite(q) && q >= 0) baseInv.onHand = q;
      }
      if (body.minQuantity !== undefined && body.minQuantity !== "") {
        const mn = Math.max(0, Number(body.minQuantity));
        if (Number.isFinite(mn)) baseInv.minQuantity = mn;
      }
      if (body.maxQuantity !== undefined && body.maxQuantity !== "") {
        const mx = Math.max(0, Number(body.maxQuantity));
        if (Number.isFinite(mx)) baseInv.maxQuantity = mx;
      }

      if (idx >= 0) existingInvs[idx] = baseInv;
      else existingInvs.push(baseInv);
      payload.inventories = existingInvs;
    }
  }

  return payload;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  if (!(await isAdmin(req))) {
    return res.status(401).json({ error: "Chưa đăng nhập quản trị" });
  }

  const body = req.method === "GET" ? {} : parseBody(req);
  const op = String(req.query?.op || body?.op || (req.method === "GET" ? "list" : "")).trim();

  if (!hasKiotConfig() && op !== "save-web-override") {
    return res.status(503).json({ error: "Thiếu biến môi trường KiotViet (CLIENT_ID / CLIENT_SECRET / RETAILER)." });
  }

  try {
    // 1. LIST FULL CATALOG + WEB OVERRIDES
    if (req.method === "GET" && op === "list") {
      const force = String(req.query?.refresh || "") === "1";
      const [catalog, overrides] = await Promise.all([
        getAdminCatalog(force),
        readWebOverrides(force)
      ]);
      return res.status(200).json({ ok: true, ...attachOverridesAndSummary(catalog, overrides) });
    }

    // 2. LIVE PRODUCT DETAIL (INCLUDES FRESH INVENTORIES + SERIALS/IMEI)
    if (req.method === "GET" && op === "detail") {
      const id = Number(req.query?.id || req.query?.productId);
      if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Thiếu ID sản phẩm hợp lệ." });
      }
      const [raw, overrides] = await Promise.all([
        kvRequest(`/products/${id}?includeInventory=true&includePricebook=true`),
        readWebOverrides(false)
      ]);
      const serials = Array.isArray(raw?.productSerials)
        ? raw.productSerials.map((s) => ({
            serialNumber: String(s?.serialNumber || "").trim(),
            branchId: Number(s?.branchId || 0),
            status: Number(s?.status ?? 1),
            quantity: Number(s?.quantity ?? 1),
            description: String(s?.description || "")
          }))
        : [];
      const priceBooks = Array.isArray(raw?.priceBooks) ? raw.priceBooks : [];
      return res.status(200).json({
        ok: true,
        product: {
          id: Number(raw?.id || id),
          code: String(raw?.code || ""),
          barCode: String(raw?.barCode || ""),
          name: String(raw?.name || raw?.fullName || ""),
          fullName: String(raw?.fullName || raw?.name || ""),
          categoryId: raw?.categoryId ? Number(raw.categoryId) : null,
          categoryName: String(raw?.categoryName || ""),
          tradeMarkId: raw?.tradeMarkId ? Number(raw.tradeMarkId) : null,
          tradeMarkName: String(raw?.tradeMarkName || ""),
          unit: String(raw?.unit || "Cái"),
          basePrice: Number(raw?.basePrice || 0),
          weight: Number(raw?.weight || 0),
          allowsSale: raw?.allowsSale !== false,
          isActive: raw?.isActive !== false && !raw?.isDeleted,
          isLotSerialControl: Boolean(raw?.isLotSerialControl),
          description: String(raw?.description || ""),
          orderTemplate: String(raw?.orderTemplate || ""),
          images: extractImages(raw),
          inventories: normalizeInventories(raw),
          attributes: normalizeAttrs(raw),
          priceBooks,
          serials,
          webOverride: overrides?.items?.[String(id)] || null
        }
      });
    }

    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    // 3. SAVE WEB OVERRIDE (SINGLE OR BULK — INSTANT, REDIS ONLY)
    if (op === "save-web-override") {
      const store = await readWebOverrides(true);
      const ids = Array.isArray(body.ids)
        ? body.ids.map((x) => String(x || "").trim()).filter(Boolean)
        : body.productId != null
        ? [String(body.productId).trim()]
        : [];

      if (!ids.length) {
        return res.status(400).json({ error: "Thiếu ID sản phẩm cần cập nhật trên Web." });
      }

      if (body.reset === true) {
        for (const id of ids) delete store.items[id];
      } else if (body.patch && typeof body.patch === "object") {
        // Partial bulk patch (e.g. only hiddenOnWeb or only webBadge)
        for (const id of ids) {
          const prev = store.items[id] || {};
          const merged = sanitizeWebOverride({ ...prev, ...body.patch, updatedAt: Date.now() });
          if (isOverrideEmpty(merged)) delete store.items[id];
          else store.items[id] = merged;
        }
      } else {
        const clean = sanitizeWebOverride({ ...(body.override || body), updatedAt: Date.now() });
        for (const id of ids) {
          if (isOverrideEmpty(clean)) delete store.items[id];
          else store.items[id] = clean;
        }
      }

      const saved = await saveWebOverrides(store);
      return res.status(200).json({
        ok: true,
        updatedIds: ids,
        overrides: ids.reduce((acc, id) => {
          acc[id] = saved.items[id] || null;
          return acc;
        }, {}),
        updatedAt: saved.updatedAt
      });
    }

    // 4. CREATE NEW PRODUCT ON KIOTVIET (+ OPTIONAL WEB OVERRIDE)
    if (op === "create") {
      const kvPayload = buildKvProductPayload(body, null);
      if (!kvPayload.categoryId) {
        return res.status(400).json({ error: "Vui lòng chọn Nhóm hàng trước khi thêm lên KiotViet." });
      }
      const created = await kvRequest("/products", { method: "POST", body: kvPayload });
      const createdId = Number(created?.id || created?.data?.id || 0);

      if (createdId > 0 && body.webOverride && typeof body.webOverride === "object") {
        const cleanOv = sanitizeWebOverride({ ...body.webOverride, updatedAt: Date.now() });
        if (!isOverrideEmpty(cleanOv)) {
          const store = await readWebOverrides(true);
          store.items[String(createdId)] = cleanOv;
          await saveWebOverrides(store);
        }
      }

      await invalidateCaches(true);
      return res.status(200).json({ ok: true, id: createdId, product: created });
    }

    // 5. UPDATE PRODUCT ON KIOTVIET (+ OPTIONAL WEB OVERRIDE)
    if (op === "update" || op === "quick-price") {
      const id = Number(body.id || body.productId);
      if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Thiếu ID sản phẩm cần cập nhật." });
      }

      let kvUpdated = null;
      const shouldUpdateKv =
        op === "update" ||
        body.basePrice !== undefined ||
        body.cost !== undefined ||
        body.onHand !== undefined ||
        body.allowsSale !== undefined ||
        body.isActive !== undefined;

      if (shouldUpdateKv) {
        const existing = await kvRequest(`/products/${id}?includeInventory=true`);
        const kvPayload = buildKvProductPayload(body, existing);
        kvUpdated = await kvRequest(`/products/${id}`, { method: "PUT", body: kvPayload });
        await invalidateCaches(true);
      }

      let savedOv = undefined;
      if (body.webOverride !== undefined) {
        const store = await readWebOverrides(true);
        if (body.webOverride === null) {
          delete store.items[String(id)];
          savedOv = null;
        } else {
          const prev = store.items[String(id)] || {};
          const merged =
            op === "quick-price"
              ? sanitizeWebOverride({ ...prev, ...body.webOverride, updatedAt: Date.now() })
              : sanitizeWebOverride({ ...body.webOverride, updatedAt: Date.now() });
          if (isOverrideEmpty(merged)) {
            delete store.items[String(id)];
            savedOv = null;
          } else {
            store.items[String(id)] = merged;
            savedOv = merged;
          }
        }
        await saveWebOverrides(store);
      }

      return res.status(200).json({
        ok: true,
        id,
        product: kvUpdated,
        webOverride: savedOv
      });
    }

    // 6. TOGGLE ACTIVE / ALLOWS SALE ON KIOTVIET (SINGLE OR BULK)
    if (op === "toggle-active") {
      const ids = (Array.isArray(body.ids) ? body.ids : [body.id || body.productId])
        .map((x) => Number(x))
        .filter((x) => Number.isSafeInteger(x) && x > 0)
        .slice(0, 30);

      if (!ids.length) {
        return res.status(400).json({ error: "Chưa chọn sản phẩm nào." });
      }

      const nextActive = Boolean(body.isActive);
      const nextAllowsSale = body.allowsSale !== undefined ? Boolean(body.allowsSale) : nextActive;
      const updated = [];
      const failed = [];

      for (const id of ids) {
        try {
          const existing = await kvRequest(`/products/${id}?includeInventory=true`);
          const kvPayload = buildKvProductPayload(
            { isActive: nextActive, allowsSale: nextAllowsSale },
            existing
          );
          await kvRequest(`/products/${id}`, { method: "PUT", body: kvPayload });
          updated.push(id);
        } catch (err) {
          failed.push({ id, error: err?.message || "Lỗi cập nhật" });
        }
      }

      if (updated.length) await invalidateCaches(true);
      return res.status(200).json({
        ok: failed.length === 0,
        updated,
        failed,
        message:
          failed.length === 0
            ? `Đã cập nhật ${updated.length} hàng hóa trên KiotViet.`
            : `Thành công ${updated.length}, lỗi ${failed.length}: ${failed[0]?.error || ""}`
      });
    }

    // 7. DELETE PRODUCT ON KIOTVIET
    if (op === "delete") {
      const id = Number(body.id || body.productId);
      if (!Number.isSafeInteger(id) || id <= 0) {
        return res.status(400).json({ error: "Thiếu ID sản phẩm cần xóa." });
      }
      await kvRequest(`/products/${id}`, { method: "DELETE" });
      try {
        const store = await readWebOverrides(true);
        if (store.items[String(id)]) {
          delete store.items[String(id)];
          await saveWebOverrides(store);
        }
      } catch (_) {}
      await invalidateCaches(true);
      return res.status(200).json({ ok: true, id });
    }

    // 8. CREATE CATEGORY ON KIOTVIET
    if (op === "create-category") {
      const categoryName = String(body.categoryName || "").trim();
      if (!categoryName) {
        return res.status(400).json({ error: "Vui lòng nhập tên nhóm hàng." });
      }
      const payload = { categoryName };
      const parentId = Number(body.parentId);
      if (Number.isSafeInteger(parentId) && parentId > 0) payload.parentId = parentId;
      const created = await kvRequest("/categories", { method: "POST", body: payload });
      await invalidateCaches(false);
      return res.status(200).json({ ok: true, category: created });
    }

    // 9. FORCE SYNC STOREFRONT CACHE
    if (op === "sync-storefront") {
      await invalidateCaches(true);
      const [catalog, overrides] = await Promise.all([
        getAdminCatalog(true),
        readWebOverrides(true)
      ]);
      return res.status(200).json({ ok: true, ...attachOverridesAndSummary(catalog, overrides) });
    }

    return res.status(400).json({ error: `Thao tác không hợp lệ: ${op}` });
  } catch (err) {
    console.error("Admin kiot-products error:", op, err);
    const status = Number(err?.status) >= 400 && Number(err?.status) < 500 ? Number(err.status) : 502;
    return res.status(status).json({
      error: err?.message || "Lỗi kết nối KiotViet API",
      op
    });
  }
}
