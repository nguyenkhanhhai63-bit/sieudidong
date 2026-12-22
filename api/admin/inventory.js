import { isAdmin } from "../../lib/admin-auth.js";
import {
  appendStockLog,
  readInventoryMeta,
  readInventoryProducts,
  sanitizeProduct,
  sanitizeVariant,
  sanitizeWebSettings,
  saveInventoryMeta,
  saveInventoryProducts
} from "../../lib/inventory-store.js";

function parseBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body.trim()) {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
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

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  if (!(await isAdmin(req))) {
    return res.status(401).json({ error: "Chưa đăng nhập quản trị" });
  }

  const body = req.method === "GET" ? {} : parseBody(req);
  const op = String(req.query?.op || body?.op || (req.method === "GET" ? "native-list" : "")).trim();

  try {
    // 1. LIST STANDALONE INVENTORY
    if (req.method === "GET" && (op === "native-list" || op === "list")) {
      const force = String(req.query?.refresh || "") === "1";
      const [prodData, meta] = await Promise.all([
        readInventoryProducts(force),
        readInventoryMeta(force)
      ]);
      return res.status(200).json({
        ok: true,
        products: prodData.items,
        meta,
        updatedAt: prodData.updatedAt || meta.updatedAt || Date.now(),
        summary: computeSummary(prodData.items)
      });
    }

    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    // 2. CREATE OR UPDATE PRODUCT (+ VARIANTS)
    if (op === "native-save") {
      const [prodData, meta] = await Promise.all([readInventoryProducts(true), readInventoryMeta(true)]);
      const items = [...prodData.items];
      const incoming = body.product || body;
      if (!String(incoming?.name || "").trim()) {
        return res.status(400).json({ error: "Vui lòng nhập tên hàng hóa." });
      }

      const idx = incoming.id ? items.findIndex((x) => String(x.id) === String(incoming.id)) : -1;
      const prev = idx >= 0 ? items[idx] : null;

      const cat = (meta.categories || []).find((c) => String(c.id) === String(incoming.categoryId));
      const clean = sanitizeProduct({
        ...(prev || {}),
        ...incoming,
        categoryName: cat ? cat.name : (incoming.categoryName || prev?.categoryName || "Điện thoại"),
        createdAt: prev ? prev.createdAt : Date.now(),
        updatedAt: Date.now()
      });

      clean.variants = clean.variants.map((v, i) => ({
        ...v,
        code: v.code || `${clean.code || "SP"}-${i + 1}`
      }));
      if (!clean.code) clean.code = clean.variants[0]?.code || `SP${Date.now().toString().slice(-6)}`;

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

      const [savedProd, savedMeta] = await Promise.all([
        saveInventoryProducts(items),
        saveInventoryMeta(meta)
      ]);
      return res.status(200).json({
        ok: true,
        product: clean,
        meta: savedMeta,
        summary: computeSummary(savedProd.items)
      });
    }

    // 3. FAST PARTIAL PATCH (SINGLE OR BULK)
    if (op === "native-patch") {
      const ids = Array.isArray(body.ids)
        ? body.ids.map((x) => String(x))
        : body.id != null
        ? [String(body.id)]
        : [];
      if (!ids.length) return res.status(400).json({ error: "Chưa chọn hàng hóa nào." });

      const [prodData, meta] = await Promise.all([readInventoryProducts(true), readInventoryMeta(true)]);
      const patch = body.patch && typeof body.patch === "object" ? body.patch : {};
      const idSet = new Set(ids);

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
          copy.webOverride = sanitizeWebSettings(patch.webOverride);
        } else if (patch.webOverridePatch && typeof patch.webOverridePatch === "object") {
          copy.webOverride = sanitizeWebSettings({ ...(copy.webOverride || {}), ...patch.webOverridePatch });
        }

        const sanitized = sanitizeProduct(copy);
        updated.push(sanitized);
        return sanitized;
      });

      await saveInventoryProducts(nextItems);
      return res.status(200).json({
        ok: true,
        updated,
        summary: computeSummary(nextItems)
      });
    }

    // 4. STOCK ADJUSTMENT / RECEIPT / AUDIT (Ghi Thẻ kho)
    if (op === "native-adjust-stock") {
      const productId = String(body.productId || "");
      const variantId = String(body.variantId || "");
      const mode = String(body.mode || "set");
      const qtyVal = Number(body.quantity);
      const actionType = String(body.type || (mode === "add" ? "Nhập hàng" : mode === "sub" ? "Xuất bán" : "Kiểm kho")).trim();
      const note = String(body.note || "").trim();
      const newCost = body.cost !== undefined && body.cost !== "" ? Math.max(0, Math.round(Number(body.cost))) : null;

      if (!productId || !Number.isFinite(qtyVal) || qtyVal < 0) {
        return res.status(400).json({ error: "Số lượng điều chỉnh không hợp lệ." });
      }

      const [prodData, meta] = await Promise.all([readInventoryProducts(true), readInventoryMeta(true)]);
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

      const clean = sanitizeProduct({ ...prod, updatedAt: Date.now() });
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

      const [savedProd, savedMeta] = await Promise.all([saveInventoryProducts(items), saveInventoryMeta(meta)]);
      return res.status(200).json({
        ok: true,
        product: clean,
        meta: savedMeta,
        summary: computeSummary(savedProd.items)
      });
    }

    // 5. SAVE SERIALS / IMEI
    if (op === "native-save-serials") {
      const productId = String(body.productId || "");
      const variantId = String(body.variantId || "");
      const serials = Array.isArray(body.serials) ? body.serials : [];
      const syncStockToSerials = Boolean(body.syncStockToSerials);

      const [prodData, meta] = await Promise.all([readInventoryProducts(true), readInventoryMeta(true)]);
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
      const clean = sanitizeProduct({ ...prod, updatedAt: Date.now() });
      items[pIdx] = clean;

      const [savedProd, savedMeta] = await Promise.all([saveInventoryProducts(items), saveInventoryMeta(meta)]);
      return res.status(200).json({ ok: true, product: clean, meta: savedMeta, summary: computeSummary(savedProd.items) });
    }

    // 6. DELETE PRODUCT(S)
    if (op === "native-delete") {
      const ids = Array.isArray(body.ids) ? body.ids.map(String) : body.id ? [String(body.id)] : [];
      if (!ids.length) return res.status(400).json({ error: "Chưa chọn hàng hóa cần xóa." });
      const idSet = new Set(ids);
      const prodData = await readInventoryProducts(true);
      const next = prodData.items.filter((p) => !idSet.has(String(p.id)));
      await saveInventoryProducts(next);
      return res.status(200).json({ ok: true, deleted: ids.length, summary: computeSummary(next) });
    }

    // 6b. CLEAR ALL STANDALONE INVENTORY DATA
    if (op === "native-clear-all") {
      const [savedProd, savedMeta] = await Promise.all([
        saveInventoryProducts([]),
        saveInventoryMeta({ stockLogs: [] })
      ]);
      return res.status(200).json({ ok: true, products: savedProd.items, meta: savedMeta, summary: computeSummary([]) });
    }

    // 7. ADD CATEGORY / BRAND / SUPPLIER / LOCATION
    if (op === "native-meta-add") {
      const kind = String(body.kind || "category");
      const name = String(body.name || "").trim();
      if (!name) return res.status(400).json({ error: "Vui lòng nhập tên." });
      const meta = await readInventoryMeta(true);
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
      const saved = await saveInventoryMeta(meta);
      return res.status(200).json({ ok: true, meta: saved });
    }

    // 8. IMPORT FROM CSV ROWS
    if (op === "native-import-csv") {
      const rows = Array.isArray(body.rows) ? body.rows.slice(0, 1500) : [];
      if (!rows.length) return res.status(400).json({ error: "File không có dòng dữ liệu hợp lệ." });

      const [prodData, meta] = await Promise.all([readInventoryProducts(true), readInventoryMeta(true)]);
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
          items[existingIdx] = sanitizeProduct({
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
          const created = sanitizeProduct({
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

      const [savedProd, savedMeta] = await Promise.all([saveInventoryProducts(items), saveInventoryMeta(meta)]);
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
    console.error("Standalone inventory API error:", op, err);
    return res.status(500).json({
      error: err?.message || "Lỗi xử lý kho hàng",
      op
    });
  }
}
