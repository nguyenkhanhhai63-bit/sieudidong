import { readSeoSettings } from "../lib/admin-api/seo-settings.js";

const BASE = "https://sieudidong.vn";

function esc(s = "") {
  return String(s)
    .replace(/&/g, "&amp;")
    .replace(/"/g, "&quot;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function slugify(text = "") {
  return String(text)
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/đ/g, "d")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
}

function cleanBaseName(name = "") {
  let s = String(name || "").trim();
  s = s.replace(/\s*-\s*\d+\s*\/\s*(?:\d+|1T|2T)\s*$/i, "");
  s = s.replace(/\s*-\s*(Đen|Trắng|Xanh Dương|Xanh Lá|Xanh|Đỏ|Hồng|Tím|Bạc|Titan|Xám|Cam|Vàng|Nâu|Be|Green|Blue|Black|White|Silver|Gray|Grey|Gold|Purple|Pink|Red)\s*$/i, "");
  s = s.replace(/\s*-\s*\d+\s*\/\s*(?:\d+|1T|2T)\s*$/i, "");
  s = s.replace(/\s*-\s*(Đen|Trắng|Xanh Dương|Xanh Lá|Xanh|Đỏ|Hồng|Tím|Bạc|Titan|Xám|Cam|Vàng|Nâu|Be|Green|Blue|Black|White|Silver|Gray|Grey|Gold|Purple|Pink|Red)\s*$/i, "");
  return s.trim();
}

function titleFromSlug(slug = "") {
  return decodeURIComponent(slug)
    .split("-")
    .filter(Boolean)
    .map(w => (w.toLowerCase() === "5g" ? "5G" : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

function fmtVnd(price) {
  const n = Number(price || 0);
  return n > 0 ? n.toLocaleString("vi-VN") + "đ" : "";
}

function findMatchingProduct(products, slug) {
  const target = slugify(decodeURIComponent(slug));
  let matched = null;
  let prices = [];
  let inStock = false;
  let image = "";
  let brand = "";

  for (const p of Array.isArray(products) ? products : []) {
    const variants = Array.isArray(p?.variants) && p.variants.length ? p.variants : [p];
    for (const v of variants) {
      const base = cleanBaseName(v?.name || p?.name || "");
      if (!base) continue;
      if (slugify(base) === target) {
        if (!matched) matched = base;
        const pr = Number(v?.price || p?.price || 0);
        if (pr > 0) prices.push(pr);
        if (Number(v?.onHand ?? p?.onHand ?? 0) > 0) inStock = true;
        if (!image) {
          const img = String(v?.image || v?.images?.[0] || p?.image || p?.images?.[0] || "").trim();
          if (img) image = img.startsWith("http") ? img : `${BASE}${img.startsWith("/") ? "" : "/"}${img}`;
        }
        if (!brand) brand = String(v?.brand || p?.brand || "").trim();
      }
    }
  }
  if (!matched) return null;
  prices.sort((a, b) => a - b);
  return {
    name: matched,
    minPrice: prices[0] || 0,
    maxPrice: prices[prices.length - 1] || 0,
    inStock,
    image,
    brand
  };
}

export default async function handler(req, res) {
  try {
    const slug = String(req.query.slug || "").replace(/^\/+|\/+$/g, "");
    if (!slug) return res.redirect(301, "/");
    const proto = req.headers["x-forwarded-proto"] || "https";
    const host = req.headers.host;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const [htmlRes, prodRes, seo] = await Promise.all([
      fetch(`${proto}://${host}/`, { signal: controller.signal }),
      fetch(`${proto}://${host}/api/products`, { signal: controller.signal }).then(r => r.json()).catch(() => ({ products: [] })),
      readSeoSettings().catch(() => ({ siteName: "Siêu Di Động", areaServed: "Quy Nhơn" }))
    ]).finally(() => clearTimeout(timer));

    let html = await htmlRes.text();
    const canonical = `${BASE}/san-pham/${encodeURI(slug)}`;
    const product = findMatchingProduct(prodRes?.products, slug);
    const siteName = seo?.siteName || "Siêu Di Động";
    const area = seo?.areaServed || "Quy Nhơn";
    const name = product?.name || titleFromSlug(slug);
    const priceLabel = product?.minPrice ? ` giá ${fmtVnd(product.minPrice)}` : "";
    const stockText = product ? (product.inStock ? "Còn hàng sẵn tại shop." : "Liên hệ kiểm tra hàng.") : "Cập nhật giá & tình trạng hàng mỗi ngày.";
    const pageTitle = `${name}${priceLabel} | ${siteName}`;
    const pageDesc = `${name}${priceLabel} tại ${siteName} ${area}. ${stockText} Hỗ trợ trả góp, bao test 1 đổi 1 30 ngày, bảo hành uy tín.`;
    const ogImg = product?.image || `${BASE}/api/share-image`;

    const graph = [
      {
        "@context": "https://schema.org",
        "@type": "Product",
        name,
        description: pageDesc,
        image: [ogImg],
        ...(product?.brand ? { brand: { "@type": "Brand", name: product.brand } } : {}),
        offers: {
          "@type": "Offer",
          priceCurrency: "VND",
          ...(product?.minPrice ? { price: product.minPrice } : {}),
          availability: product?.inStock === false ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
          itemCondition: /cũ|like new/i.test(name) ? "https://schema.org/UsedCondition" : "https://schema.org/NewCondition",
          url: canonical,
          seller: { "@type": "Organization", name: siteName }
        }
      },
      {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Trang chủ", item: `${BASE}/` },
          { "@type": "ListItem", position: 2, name: "Sản phẩm", item: `${BASE}/dien-thoai` },
          { "@type": "ListItem", position: 3, name, item: canonical }
        ]
      }
    ];

    html = html
      .replace(/<link rel="canonical"[^>]*>/i, `<link rel="canonical" href="${esc(canonical)}">`)
      .replace(/<title>[\s\S]*?<\/title>/i, `<title>${esc(pageTitle)}</title>`)
      .replace(/<meta name="description"[^>]*>/i, `<meta name="description" content="${esc(pageDesc)}">`)
      .replace(/<meta property="og:type"[^>]*>/i, `<meta property="og:type" content="product">`)
      .replace(/<meta property="og:url"[^>]*>/i, `<meta property="og:url" content="${esc(canonical)}">`)
      .replace(/<meta property="og:title"[^>]*>/i, `<meta property="og:title" content="${esc(pageTitle)}">`)
      .replace(/<meta property="og:description"[^>]*>/i, `<meta property="og:description" content="${esc(pageDesc)}">`)
      .replace(/<meta property="og:image"[^>]*>/i, `<meta property="og:image" content="${esc(ogImg)}">`)
      .replace(/<meta property="og:image:secure_url"[^>]*>/i, `<meta property="og:image:secure_url" content="${esc(ogImg)}">`)
      .replace(/<meta name="twitter:image"[^>]*>/i, `<meta name="twitter:image" content="${esc(ogImg)}">`)
      .replace(
        /<script id="seoProductJsonLd" type="application\/ld\+json"><\/script>/i,
        `<script id="seoProductJsonLd" type="application/ld+json">${JSON.stringify(graph).replace(/<\//g, "<\\/")}</script>`
      );

    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=3600");
    return res.status(200).send(html);
  } catch (e) {
    return res.status(500).send("Page unavailable");
  }
}
