import { redisCommand } from "../redis.js";
import { isAdmin } from "../admin-auth.js";

export const SEO_SETTINGS_KEY = "seo:site:settings";
const BASE = "https://sieudidong.vn";

export const DEFAULT_PAGE_SEO = {
  "/dien-thoai": {
    label: "Điện thoại",
    title: "Điện thoại Android & iPhone giá tốt | Siêu Di Động Quy Nhơn",
    description: "Mua điện thoại Xiaomi, Redmi, OPPO, Vivo, OnePlus, iPhone chính hãng và xách tay giá tốt tại Siêu Di Động Quy Nhơn. Bảo hành uy tín, hỗ trợ trả góp.",
    ogDescription: "Bảng giá điện thoại cập nhật liên tục tại Siêu Di Động Quy Nhơn.",
    keywords: "điện thoại Quy Nhơn, điện thoại Xiaomi, Redmi, OPPO, Vivo, iPhone",
    index: true
  },
  "/may-cu": {
    label: "Máy cũ Like New",
    title: "Điện thoại cũ Like New giá rẻ, bảo hành rõ ràng | Siêu Di Động",
    description: "Điện thoại cũ đẹp keng, máy lướt Like New kiểm tra kỹ từng chức năng, bao test đổi trả và bảo hành dài hạn tại Siêu Di Động Quy Nhơn.",
    ogDescription: "Kho máy cũ Like New nguyên zin, giá tốt, bảo hành đầy đủ tại Siêu Di Động.",
    keywords: "điện thoại cũ Quy Nhơn, máy cũ like new, iPhone cũ, Xiaomi cũ",
    index: true
  },
  "/may-tinh-bang": {
    label: "Máy tính bảng",
    title: "Máy tính bảng Xiaomi Pad, Redmi Pad, iPad giá tốt | Siêu Di Động",
    description: "Chuyên máy tính bảng Android và iPad cấu hình mạnh, pin trâu, màn hình đẹp phục vụ học tập, giải trí và làm việc tại Siêu Di Động Quy Nhơn.",
    ogDescription: "Máy tính bảng chính hãng & xách tay giá tốt tại Siêu Di Động Quy Nhơn.",
    keywords: "máy tính bảng Quy Nhơn, Xiaomi Pad, Redmi Pad, Lenovo Xiaoxin, iPad",
    index: true
  },
  "/phu-kien": {
    label: "Phụ kiện",
    title: "Phụ kiện điện thoại chính hãng: Sạc nhanh, cáp, ốp lưng | Siêu Di Động",
    description: "Phụ kiện điện thoại chính hãng: củ sạc nhanh, cáp sạc, cường lực, ốp lưng, tai nghe chuẩn công suất cho Xiaomi, OPPO, Vivo, iPhone tại Siêu Di Động.",
    ogDescription: "Phụ kiện sạc nhanh, ốp lưng, cường lực chính hãng tại Siêu Di Động.",
    keywords: "phụ kiện điện thoại Quy Nhơn, sạc nhanh Xiaomi, ốp lưng, cường lực",
    index: true
  },
  "/dich-vu/": {
    label: "Dịch vụ Unlock & Up ROM",
    title: "Dịch vụ Unlock Bootloader, Up ROM Quốc Tế, Unlock SIM | Siêu Di Động",
    description: "Bảng giá dịch vụ Unlock Bootloader, cài ROM quốc tế tiếng Việt, sửa lỗi phần mềm Xiaomi, Redmi, OnePlus, OPPO, Realme nhanh chóng, an toàn tại Siêu Di Động.",
    ogDescription: "Bảng giá Unlock Bootloader & Up ROM quốc tế minh bạch tại Siêu Di Động.",
    keywords: "unlock bootloader, up rom quốc tế, cài tiếng Việt Xiaomi, unlock sim",
    index: true
  },
  "/tra-gop/": {
    label: "Chính sách Trả góp",
    title: "Mua điện thoại trả góp lãi suất thấp, duyệt nhanh | Siêu Di Động",
    description: "Hỗ trợ mua điện thoại trả góp qua CCCD hoặc thẻ tín dụng, thủ tục đơn giản, xét duyệt nhanh chóng, nhận máy ngay tại Siêu Di Động Quy Nhơn.",
    ogDescription: "Trả góp điện thoại thủ tục nhanh gọn, nhận máy ngay tại Siêu Di Động.",
    keywords: "mua điện thoại trả góp Quy Nhơn, trả góp CCCD, trả góp thẻ tín dụng",
    index: true
  },
  "/order-may/": {
    label: "Đặt máy theo yêu cầu",
    title: "Đặt mua điện thoại theo yêu cầu giá tốt | Siêu Di Động",
    description: "Nhận đặt mua các dòng điện thoại nội địa, flagship đời mới, bản RAM/ROM đặc biệt theo yêu cầu với mức giá minh bạch và bảo hành đầy đủ.",
    ogDescription: "Dịch vụ đặt máy theo yêu cầu uy tín, báo giá nhanh tại Siêu Di Động.",
    keywords: "order điện thoại nội địa, đặt điện thoại xách tay, đặt flagship",
    index: true
  },
  "/tra-cuu-bao-hanh/": {
    label: "Tra cứu bảo hành",
    title: "Tra cứu bảo hành điện tử theo SĐT | Siêu Di Động",
    description: "Kiểm tra nhanh thông tin máy đã mua, ngày mua và thời hạn bảo hành điện tử bằng số điện thoại tại Siêu Di Động Quy Nhơn.",
    ogDescription: "Tra cứu bảo hành điện tử chính xác trong 3 giây tại Siêu Di Động.",
    keywords: "tra cứu bảo hành Siêu Di Động, kiểm tra bảo hành điện thoại",
    index: true
  }
};

export const SEO_DEFAULTS = {
  siteName: "Siêu Di Động",
  seoTitle: "Siêu Di Động | Chuyên điện thoại Android & iPhone giá tốt Quy Nhơn",
  description: "Siêu Di Động Quy Nhơn chuyên điện thoại Android, iPhone, máy cũ Like New, máy tính bảng và dịch vụ Unlock/Up ROM. Giá cập nhật hàng ngày, bảo hành uy tín.",
  ogTitle: "",
  ogDescription: "Điện thoại Android, iPhone, máy cũ Like New và dịch vụ phần mềm uy tín tại Siêu Di Động Quy Nhơn.",
  keywords: "Siêu Di Động, điện thoại Quy Nhơn, điện thoại Xiaomi, Redmi, OPPO, Vivo, máy cũ Like New, up rom quốc tế",
  robotsDirective: "index,follow,max-image-preview:large",
  favicon: "/assets/logo-square.jpg",
  logo: "/assets/logo-square.jpg",
  areaServed: "Quy Nhơn",
  shareImage: "/assets/share-logo-v265.jpg",
  googleVerification: "",
  bingVerification: "",
  indexNowKey: "",
  business: {
    phone: "0353 105 423",
    streetAddress: "228 Nguyễn Thái Học, P. Quy Nhơn Nam",
    locality: "Quy Nhơn",
    region: "Gia Lai",
    postalCode: "55000",
    openingHours: "Mo-Su 08:00-21:00",
    priceRange: "$$",
    mapsUrl: "https://maps.app.goo.gl/UiCEUDngLYEmbTWT7",
    facebookUrl: "https://www.facebook.com/dienthoaisieudidong/",
    tiktokUrl: "https://www.tiktok.com/@sieudidong",
    zaloUrl: "https://zalo.me/0353105423"
  },
  pages: DEFAULT_PAGE_SEO,
  faqs: [
    {
      q: "Siêu Di Động có chế độ bảo hành máy như thế nào?",
      a: "Shop hỗ trợ 1 đổi 1 trong 30 ngày nếu có lỗi từ nhà sản xuất và bảo hành mainboard 12 tháng, hỗ trợ cài đặt phần mềm trọn đời."
    },
    {
      q: "Mua điện thoại tại Siêu Di Động có hỗ trợ trả góp không?",
      a: "Có. Shop hỗ trợ trả góp qua CCCD và thẻ tín dụng với thủ tục nhanh gọn, duyệt hồ sơ và nhận máy ngay tại cửa hàng."
    },
    {
      q: "Shop có giao hàng COD toàn quốc và thu cũ đổi mới không?",
      a: "Siêu Di Động hỗ trợ ship COD toàn quốc được kiểm tra máy trước khi thanh toán, đồng thời hỗ trợ thu cũ đổi mới lên đời máy với mức trợ giá tốt."
    },
    {
      q: "Địa chỉ cửa hàng Siêu Di Động ở đâu và mở cửa mấy giờ?",
      a: "Cửa hàng tại 228 Nguyễn Thái Học, P. Quy Nhơn Nam, Gia Lai. Hotline & Zalo tư vấn: 0353 105 423, mở cửa từ 08:00 đến 21:00 mỗi ngày."
    }
  ]
};

function clean(v, max = 300) {
  return String(v ?? "").replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F<>]/g, "").trim().slice(0, max);
}

function cleanUrl(v, max = 500) {
  const s = clean(v, max);
  if (!s) return "";
  if (s.startsWith("/") || /^https?:\/\//i.test(s)) return s;
  return "";
}

function cleanVerification(v) {
  let s = String(v ?? "").trim();
  const m = s.match(/content=["']([^"']+)["']/i);
  if (m) s = m[1];
  return s.replace(/[^a-zA-Z0-9._-]/g, "").slice(0, 120);
}

function normalizeBusiness(raw = {}) {
  const b = raw && typeof raw === "object" ? raw : {};
  const d = SEO_DEFAULTS.business;
  return {
    phone: clean(b.phone, 40) || d.phone,
    streetAddress: clean(b.streetAddress, 180) || d.streetAddress,
    locality: clean(b.locality, 80) || d.locality,
    region: clean(b.region, 80) || d.region,
    postalCode: clean(b.postalCode, 20) || d.postalCode,
    openingHours: clean(b.openingHours, 80) || d.openingHours,
    priceRange: clean(b.priceRange, 30) || d.priceRange,
    mapsUrl: cleanUrl(b.mapsUrl, 500) || d.mapsUrl,
    facebookUrl: cleanUrl(b.facebookUrl, 500) || d.facebookUrl,
    tiktokUrl: cleanUrl(b.tiktokUrl, 500) || d.tiktokUrl,
    zaloUrl: cleanUrl(b.zaloUrl, 500) || d.zaloUrl
  };
}

function normalizePages(raw = {}) {
  const src = raw && typeof raw === "object" ? raw : {};
  const out = {};
  for (const [pathKey, def] of Object.entries(DEFAULT_PAGE_SEO)) {
    const item = src[pathKey] && typeof src[pathKey] === "object" ? src[pathKey] : {};
    out[pathKey] = {
      label: def.label,
      title: clean(item.title, 120) || def.title,
      description: clean(item.description, 320) || def.description,
      ogDescription: clean(item.ogDescription, 320) || def.ogDescription,
      keywords: clean(item.keywords, 260) || def.keywords,
      index: item.index === undefined ? def.index : Boolean(item.index)
    };
  }
  return out;
}

function normalizeFaqs(raw) {
  if (!Array.isArray(raw)) return SEO_DEFAULTS.faqs.map(x => ({ ...x }));
  return raw
    .map(item => ({
      q: clean(item?.q, 220),
      a: clean(item?.a, 600)
    }))
    .filter(item => item.q && item.a)
    .slice(0, 12);
}

export function normalizeSeoSettings(b = {}) {
  const raw = b && typeof b === "object" ? b : {};
  const allowedRobots = new Set([
    "index,follow,max-image-preview:large",
    "index,follow",
    "noindex,follow",
    "noindex,nofollow"
  ]);
  const robots = clean(raw.robotsDirective, 80);
  return {
    siteName: clean(raw.siteName, 80) || SEO_DEFAULTS.siteName,
    seoTitle: clean(raw.seoTitle, 120) || SEO_DEFAULTS.seoTitle,
    description: clean(raw.description, 320) || SEO_DEFAULTS.description,
    ogTitle: clean(raw.ogTitle, 120),
    ogDescription: clean(raw.ogDescription, 320) || SEO_DEFAULTS.ogDescription,
    keywords: clean(raw.keywords, 300) || SEO_DEFAULTS.keywords,
    robotsDirective: allowedRobots.has(robots) ? robots : SEO_DEFAULTS.robotsDirective,
    favicon: cleanUrl(raw.favicon, 300) || SEO_DEFAULTS.favicon,
    logo: cleanUrl(raw.logo, 300) || SEO_DEFAULTS.logo,
    areaServed: clean(raw.areaServed, 100) || SEO_DEFAULTS.areaServed,
    shareImage: cleanUrl(raw.shareImage, 500) || SEO_DEFAULTS.shareImage,
    googleVerification: cleanVerification(raw.googleVerification),
    bingVerification: cleanVerification(raw.bingVerification),
    indexNowKey: cleanVerification(raw.indexNowKey),
    business: normalizeBusiness(raw.business),
    pages: normalizePages(raw.pages),
    faqs: raw.faqs !== undefined ? normalizeFaqs(raw.faqs) : SEO_DEFAULTS.faqs.map(x => ({ ...x }))
  };
}

export async function readSeoSettings() {
  try {
    const raw = await redisCommand(["GET", SEO_SETTINGS_KEY]);
    if (!raw) return normalizeSeoSettings({});
    return normalizeSeoSettings(JSON.parse(raw));
  } catch (_) {
    return normalizeSeoSettings({});
  }
}

/* --- Built-in AI SEO Generator (V131.1: works directly on /api/admin/seo-settings) --- */
function extractGeminiText(data) {
  const out = [];
  for (const c of Array.isArray(data?.candidates) ? data.candidates : []) {
    for (const p of Array.isArray(c?.content?.parts) ? c.content.parts : []) {
      if (typeof p?.text === "string" && p.text.trim()) out.push(p.text.trim());
    }
  }
  return out.join("\n").trim();
}

function parseAiOptions(text) {
  const cleaned = String(text || "").replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start < 0 || end <= start) return null;
  try {
    const parsed = JSON.parse(cleaned.slice(start, end + 1));
    if (!Array.isArray(parsed)) return null;
    return parsed
      .map(x => ({
        label: clean(x?.label || "Phương án SEO", 60),
        title: clean(x?.title, 120),
        description: clean(x?.description, 320),
        ogDescription: clean(x?.ogDescription || x?.description, 320),
        keywords: clean(x?.keywords, 260)
      }))
      .filter(x => x.title.length >= 20 && x.description.length >= 50)
      .slice(0, 3);
  } catch (_) {
    return null;
  }
}

function buildFallbackSeoOptions({ mode, siteName, area, pageLabel, pagePath, focusKeywords }) {
  const brand = siteName || "Siêu Di Động";
  const city = area || "Quy Nhơn";
  if (mode === "page" && pagePath) {
    const topic = pageLabel || pagePath;
    return [
      {
        label: "Chuẩn SEO chuyển đổi",
        title: `${topic} giá tốt, uy tín tại ${city} | ${brand}`.slice(0, 62),
        description: `${topic} tại ${brand} ${city}. Giá minh bạch, cập nhật liên tục, hỗ trợ tư vấn tận tâm, bảo hành rõ ràng và giao hàng toàn quốc.`.slice(0, 158),
        ogDescription: `Xem bảng giá và thông tin ${topic} mới nhất tại ${brand} ${city}.`,
        keywords: focusKeywords || `${topic}, ${topic} ${city}, ${brand}`
      },
      {
        label: "Nhấn mạnh giá & ưu đãi",
        title: `${brand} — ${topic} chính hãng, hỗ trợ trả góp 0%`.slice(0, 62),
        description: `Khám phá ${topic} chất lượng cao tại ${brand} ${city}. Nhiều lựa chọn phù hợp ngân sách, hỗ trợ trả góp nhanh, thu cũ đổi mới tiện lợi.`.slice(0, 158),
        ogDescription: `${topic} giá tốt kèm hỗ trợ trả góp & bảo hành tại ${brand}.`,
        keywords: focusKeywords || `${topic} giá rẻ, ${topic} trả góp, ${brand}`
      },
      {
        label: "Tập trung địa phương (Local SEO)",
        title: `${topic} ${city} — Bảng giá mới nhất | ${brand}`.slice(0, 62),
        description: `Địa chỉ ${topic} đáng tin cậy tại ${city}. ${brand} cam kết sản phẩm rõ nguồn gốc, tư vấn đúng nhu cầu, hỗ trợ kỹ thuật và bảo hành chu đáo.`.slice(0, 158),
        ogDescription: `Cập nhật ${topic} mới nhất tại cửa hàng ${brand} ${city}.`,
        keywords: focusKeywords || `${topic} ${city}, cửa hàng điện thoại ${city}, ${brand}`
      }
    ];
  }
  return [
    {
      label: "Chuẩn SEO tổng thể (Khuyên dùng)",
      title: `${brand} | Điện thoại Android & iPhone giá tốt ${city}`.slice(0, 62),
      description: `${brand} ${city} chuyên điện thoại Xiaomi, Redmi, OPPO, Vivo, iPhone mới & Like New. Giá cập nhật hàng ngày, bảo hành 12 tháng, hỗ trợ trả góp.`.slice(0, 158),
      ogDescription: `Bảng giá điện thoại Android & iPhone mới nhất tại ${brand} ${city}. Hỗ trợ trả góp & ship COD toàn quốc.`,
      keywords: focusKeywords || `điện thoại ${city}, Xiaomi, Redmi, OPPO, Vivo, iPhone, máy cũ like new, ${brand}`
    },
    {
      label: "Mạnh về tỷ lệ nhấp (CTR)",
      title: `${brand} ${city} — Điện thoại xách tay, máy cũ đẹp keng`.slice(0, 62),
      description: `Mua điện thoại giá tốt tại ${brand} ${city}: bao test 1 đổi 1 30 ngày, hỗ trợ Unlock/Up ROM tiếng Việt, thu cũ đổi mới & trả góp duyệt nhanh.`.slice(0, 158),
      ogDescription: `Điện thoại đẹp keng, giá minh bạch, hỗ trợ Unlock & Up ROM tại ${brand} ${city}.`,
      keywords: focusKeywords || `điện thoại xách tay ${city}, máy cũ like new, unlock bootloader, up rom, ${brand}`
    },
    {
      label: "Tối ưu thương hiệu & tin cậy",
      title: `${brand} — Cửa hàng điện thoại & công nghệ uy tín ${city}`.slice(0, 62),
      description: `Hệ thống ${brand} tại ${city}: điện thoại, máy tính bảng, phụ kiện chính hãng và dịch vụ phần mềm. Tư vấn rõ ràng, tra cứu bảo hành online.`.slice(0, 158),
      ogDescription: `${brand} ${city} — Điện thoại, máy tính bảng, phụ kiện & dịch vụ phần mềm uy tín.`,
      keywords: focusKeywords || `${brand}, cửa hàng điện thoại ${city}, máy tính bảng, phụ kiện điện thoại`
    }
  ];
}

async function handleAiGenerate(req, res) {
  const mode = req.body?.mode === "page" ? "page" : "site";
  const siteName = clean(req.body?.siteName, 80) || "Siêu Di Động";
  const area = clean(req.body?.areaServed, 80) || "Quy Nhơn";
  const pagePath = clean(req.body?.pagePath, 100);
  const pageLabel = clean(req.body?.pageLabel, 100);
  const currentTitle = clean(req.body?.currentTitle, 140);
  const currentDesc = clean(req.body?.currentDescription, 320);
  const focusKeywords = clean(req.body?.keywords, 260);
  const fallback = buildFallbackSeoOptions({ mode, siteName, area, pageLabel, pagePath, focusKeywords });
  const apiKey = process.env.GEMINI_API_KEY || "";
  if (!apiKey) return res.status(200).json({ ok: true, source: "template", options: fallback });

  const targetDesc = mode === "page"
    ? `trang con "${pageLabel || pagePath}" (${pagePath}) của website bán điện thoại ${siteName} tại ${area}`
    : `trang chủ website bán điện thoại ${siteName} tại ${area} (Xiaomi/Redmi/OPPO/Vivo/OnePlus, iPhone mới & máy cũ Like New, máy tính bảng, Unlock Bootloader/Up ROM, trả góp, ship COD)`;

  const prompt = `Bạn là chuyên gia SEO Google thực chiến ngành điện thoại tại Việt Nam.
Viết đúng 3 phương án SEO khác nhau cho ${targetDesc}.
- Mỗi "title" dài 45-60 ký tự, từ khóa chính ở đầu, có thương hiệu ${siteName}.
- Mỗi "description" dài 125-155 ký tự, nêu lợi ích rõ (giá cập nhật, bảo hành 1 đổi 1/12 tháng, trả góp, khu vực ${area}).
- Mỗi "ogDescription" dài 70-130 ký tự, hấp dẫn khi chia sẻ Facebook/Zalo.
- Mỗi "keywords" gồm 5-8 từ khóa tiếng Việt cách nhau bằng dấu phẩy.
- Hiện tại: title="${currentTitle}", description="${currentDesc}", từ khóa="${focusKeywords}".
Chỉ trả về JSON Array hợp lệ: [{"label":"...","title":"...","description":"...","ogDescription":"...","keywords":"..."}]`;

  const configured = String(process.env.GEMINI_CHAT_MODEL || "").trim();
  const models = [configured || "gemini-2.5-flash-lite", "gemini-2.5-flash"].filter((x, i, a) => x && a.indexOf(x) === i);
  for (const model of models) {
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 16000);
      try {
        const r = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
          method: "POST",
          signal: controller.signal,
          headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { maxOutputTokens: 900, temperature: 0.7 }
          })
        });
        const data = await r.json().catch(() => ({}));
        if (!r.ok) continue;
        const parsed = parseAiOptions(extractGeminiText(data));
        if (parsed && parsed.length >= 2) return res.status(200).json({ ok: true, source: "ai", model, options: parsed });
      } finally { clearTimeout(timer); }
    } catch (_) {}
  }
  return res.status(200).json({ ok: true, source: "template", options: fallback });
}

async function handleCheckShareImage(req, res) {
  const rawUrl = String(req.body?.url || "/api/share-image").trim();
  const target = rawUrl.startsWith("http") ? rawUrl : `${BASE}${rawUrl.startsWith("/") ? "" : "/"}${rawUrl}`;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    try {
      const r = await fetch(target, { method: "HEAD", redirect: "follow", signal: controller.signal });
      return res.status(200).json({
        ok: r.ok,
        status: r.status,
        finalUrl: r.url || target,
        contentType: r.headers.get("content-type") || "",
        contentLength: Number(r.headers.get("content-length") || 0)
      });
    } finally { clearTimeout(timer); }
  } catch (e) {
    return res.status(200).json({ ok: false, status: 0, error: String(e?.message || e) });
  }
}

async function handleIndexNow(req, res) {
  const settings = await readSeoSettings();
  const key = cleanVerification(req.body?.key || settings.indexNowKey || "");
  if (!key || key.length < 8) {
    return res.status(400).json({
      ok: false,
      error: "Chưa nhập mã IndexNow Key (tối thiểu 8 ký tự). Tạo file <key>.txt ở thư mục gốc website và lưu mã tại đây."
    });
  }
  const inputUrls = Array.isArray(req.body?.urls) ? req.body.urls : [];
  const urlList = [...new Set(
    inputUrls
      .map(u => {
        const s = String(u || "").trim();
        if (!s) return "";
        if (s.startsWith("/")) return `${BASE}${s}`;
        return s.startsWith(BASE) ? s : "";
      })
      .filter(Boolean)
  )].slice(0, 100);
  if (!urlList.length) return res.status(400).json({ ok: false, error: "Cần ít nhất 1 URL thuộc sieudidong.vn." });

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 10000);
    let r;
    try {
      r = await fetch("https://api.indexnow.org/indexnow", {
        method: "POST",
        signal: controller.signal,
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({ host: "sieudidong.vn", key, keyLocation: `${BASE}/${key}.txt`, urlList })
      });
    } finally { clearTimeout(timer); }
    const ok = r.status >= 200 && r.status < 300;
    const text = await r.text().catch(() => "");
    return res.status(200).json({
      ok,
      status: r.status,
      submitted: urlList.length,
      detail: ok
        ? `Đã gửi ${urlList.length} URL lên IndexNow (HTTP ${r.status}).`
        : `IndexNow trả về HTTP ${r.status}${text ? ": " + text.slice(0, 160) : ""}. Kiểm tra file ${BASE}/${key}.txt.`
    });
  } catch (e) {
    return res.status(502).json({ ok: false, error: "Không kết nối được IndexNow: " + String(e?.message || e) });
  }
}

async function parseBody(req) {
  let b = req?.body;
  if (b && typeof b === "object" && !Buffer.isBuffer(b)) return b;
  if (typeof b === "string" && b.trim()) {
    try { return JSON.parse(b); } catch (_) { return {}; }
  }
  if (Buffer.isBuffer(b) && b.length) {
    try { return JSON.parse(b.toString("utf8")); } catch (_) { return {}; }
  }
  try {
    if (req && typeof req[Symbol.asyncIterator] === "function") {
      const chunks = [];
      for await (const chunk of req) chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
      const raw = Buffer.concat(chunks).toString("utf8").trim();
      if (raw) return JSON.parse(raw);
    }
  } catch (_) {}
  return {};
}

async function saveToRedis(value) {
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await redisCommand(["SET", SEO_SETTINGS_KEY, value]);
      return;
    } catch (e) {
      lastErr = e;
      if (attempt === 0) await new Promise(r => setTimeout(r, 180));
    }
  }
  throw lastErr || new Error("Redis write failed");
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  try {
    if (!(await isAdmin(req))) return res.status(401).json({ error: "Unauthorized" });
    if (req.method === "GET") return res.status(200).json({ ok: true, settings: await readSeoSettings() });
    if (req.method === "POST") {
      const body = await parseBody(req);
      const action = String(body?.action || "").trim();
      if (action === "ai-generate") return await handleAiGenerate({ ...req, body }, res);
      if (action === "check-share-image") return await handleCheckShareImage({ ...req, body }, res);
      if (action === "indexnow") return await handleIndexNow({ ...req, body }, res);

      const settings = normalizeSeoSettings(body);
      await saveToRedis(JSON.stringify(settings));
      return res.status(200).json({ ok: true, settings, updatedAt: Date.now() });
    }
    if (req.method === "DELETE") {
      await redisCommand(["DEL", SEO_SETTINGS_KEY]);
      return res.status(200).json({ ok: true, settings: normalizeSeoSettings({}) });
    }
    res.setHeader("Allow", "GET, POST, DELETE");
    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    console.error("SEO settings API error:", err);
    return res.status(500).json({
      ok: false,
      error: "Không xử lý được yêu cầu SEO: " + String(err?.message || err),
      detail: String(err?.message || err)
    });
  }
}
