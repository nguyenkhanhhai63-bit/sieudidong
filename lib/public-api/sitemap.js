import { readSeoSettings } from "../admin-api/seo-settings.js";

const BASE = "https://sieudidong.vn";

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

function escapeXml(value = "") {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function pickProductImage(product) {
  const candidates = [
    product?.image,
    ...(Array.isArray(product?.images) ? product.images : []),
    ...((Array.isArray(product?.variants) ? product.variants : []).flatMap(v => [v?.image, ...(Array.isArray(v?.images) ? v.images : [])]))
  ];
  for (const raw of candidates) {
    const s = String(raw || "").trim();
    if (/^https?:\/\//i.test(s)) return s;
    if (s.startsWith("/")) return `${BASE}${s}`;
  }
  return "";
}

export default async function handler(req, res) {
  try {
    const proto = req.headers["x-forwarded-proto"] || "https";
    const host = req.headers.host;

    const [prodRes, seoSettings] = await Promise.all([
      fetch(`${proto}://${host}/api/products`).then(r => r.json()).catch(() => ({ products: [] })),
      readSeoSettings().catch(() => ({ pages: {} }))
    ]);

    const products = Array.isArray(prodRes?.products) ? prodRes.products : [];
    const modelMap = new Map();

    for (const product of products) {
      const img = pickProductImage(product);
      const names = [product?.name, ...((product?.variants || []).map(v => v?.name))].filter(Boolean);
      for (const rawName of names) {
        const model = cleanBaseName(rawName);
        if (!model) continue;
        const key = slugify(model);
        if (!key) continue;
        if (!modelMap.has(key)) {
          modelMap.set(key, { name: model, slug: key, image: img });
        } else if (img && !modelMap.get(key).image) {
          modelMap.get(key).image = img;
        }
      }
    }

    const models = [...modelMap.values()].sort((a, b) => a.name.localeCompare(b.name, "vi"));
    const today = new Date().toISOString().slice(0, 10);
    const pagesCfg = seoSettings?.pages || {};

    const landingPages = [
      { path: "/dien-thoai", priority: "0.9", changefreq: "daily" },
      { path: "/may-cu", priority: "0.9", changefreq: "daily" },
      { path: "/may-tinh-bang", priority: "0.85", changefreq: "daily" },
      { path: "/phu-kien", priority: "0.85", changefreq: "weekly" },
      { path: "/dich-vu/", priority: "0.9", changefreq: "weekly" },
      { path: "/tra-gop/", priority: "0.85", changefreq: "weekly" },
      { path: "/order-may/", priority: "0.8", changefreq: "weekly" },
      { path: "/tra-cuu-bao-hanh/", priority: "0.75", changefreq: "monthly" },
      { path: "/so-sanh/", priority: "0.75", changefreq: "weekly" }
    ].filter(p => pagesCfg[p.path]?.index !== false);

    const legalSlugs = [
      "thong-tin-phap-ly",
      "chinh-sach-bao-mat",
      "chinh-sach-thanh-toan",
      "chinh-sach-doi-tra",
      "chinh-sach-van-chuyen"
    ];

    const urls = [
      `<url><loc>${BASE}/</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>`,
      ...landingPages.map(p =>
        `<url><loc>${BASE}${p.path}</loc><lastmod>${today}</lastmod><changefreq>${p.changefreq}</changefreq><priority>${p.priority}</priority></url>`
      ),
      ...legalSlugs.map(slug =>
        `<url><loc>${BASE}/${slug}/</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>0.5</priority></url>`
      ),
      ...models.map(item => {
        const imgXml = item.image
          ? `<image:image><image:loc>${escapeXml(item.image)}</image:loc><image:title>${escapeXml(item.name)}</image:title></image:image>`
          : "";
        return `<url><loc>${escapeXml(`${BASE}/san-pham/${item.slug}`)}</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq><priority>0.8</priority>${imgXml}</url>`;
      })
    ];

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${urls.join("\n")}\n</urlset>`;

    res.setHeader("Content-Type", "application/xml; charset=utf-8");
    res.setHeader("Cache-Control", "s-maxage=3600, stale-while-revalidate=86400");
    return res.status(200).send(xml);
  } catch (err) {
    console.error("Sitemap:", err);
    return res.status(500).send("Sitemap unavailable");
  }
}
