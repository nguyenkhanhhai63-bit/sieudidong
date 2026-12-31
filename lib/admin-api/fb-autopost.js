import { redisCommand } from "../redis.js";
import { isAdmin } from "../admin-auth.js";

const SETTINGS_KEY = "sdd:fb-autopost:settings:v1";
const QUEUE_KEY = "sdd:fb-autopost:queue:v1";
const HISTORY_KEY = "sdd:fb-autopost:history:v1";
const MAX_QUEUE = 60;
const MAX_HISTORY = 300;

const DEFAULT_SETTINGS = {
  rootFolder: "G:\\My Drive\\SIÊU DI ĐỘNG\\ẢNH SẢN PHẨM",
  macRootFolder: "~/Library/CloudStorage/GoogleDrive/My Drive/SIÊU DI ĐỘNG/ẢNH SẢN PHẨM",
  postsPerDay: 4,
  timeSlots: ["08:30", "11:30", "15:30", "19:30"],
  cooldownDays: 7,
  pageName: "Siêu Di Động - 228 Nguyễn Thái Học, Quy Nhơn",
  hotline: "0353 105 423",
  address: "228 Nguyễn Thái Học, Quy Nhơn",
  websiteUrl: "https://sieudidong.vn",
  stylePrompt:
    "Viết ngắn gọn 5-6 dòng tự nhiên, cực cuốn như chủ shop có khiếu hài hước tự đăng Facebook. DÒNG 1 PHẢI LÀ 1 CÂU HOOK CỰC SỐC + HÀI HƯỚC MẠNH, TỰ SÁNG TẠO MỚI HOÀN TOÀN theo đúng thế mạnh riêng của từng máy (mỗi bài 1 ý tưởng độc lạ, KHÔNG lặp lại 1 kiểu so sánh cho nhiều máy). KHÔNG rào đón, KHÔNG dùng icon/emoji, KHÔNG dùng gạch đầu dòng. Nêu thẳng tên máy + tình trạng + dung lượng; máy like new / máy cũ báo giá dạng hashtag (#10tr550), máy new nguyên seal KHÔNG ghi giá số (mời inbox shop báo giá tốt nhất hôm nay); câu chốt ngắn dí dỏm. Dòng cuối để 3 hashtag: #SieuDiDong #QuyNhon #TenMay.",
  hashtags: "#SieuDiDong #QuyNhon",
  folderOverrides: {},
  folderLinks: {},
  folderLinksByName: {},
  driveRootUrl: "",
  fbPageId: "",
  fbAccessToken: ""
};

function clean(v, max = 2000) {
  return String(v ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/\r\n?/g, "\n")
    .trim()
    .slice(0, max);
}

function normalizeSettings(raw = {}) {
  const s = raw && typeof raw === "object" ? raw : {};
  let postsPerDay = Math.min(10, Math.max(1, Number(s.postsPerDay || DEFAULT_SETTINGS.postsPerDay) || 4));
  const cooldownDays = Math.min(60, Math.max(0, Number(s.cooldownDays ?? DEFAULT_SETTINGS.cooldownDays) || 0));
  let timeSlots = Array.isArray(s.timeSlots)
    ? s.timeSlots.map((x) => clean(x, 20)).filter(Boolean)
    : String(s.timeSlots || "")
        .split(/[,;\n]+/)
        .map((x) => clean(x, 20))
        .filter(Boolean);
  if (!timeSlots.length) timeSlots = [...DEFAULT_SETTINGS.timeSlots];
  if (postsPerDay === 3 && timeSlots.join(",") === "08:30,12:00,19:00") {
    postsPerDay = 4;
    timeSlots = [...DEFAULT_SETTINGS.timeSlots];
  }
  if (!timeSlots.length) timeSlots = [...DEFAULT_SETTINGS.timeSlots];
  const folderOverrides = {};
  if (s.folderOverrides && typeof s.folderOverrides === "object") {
    for (const [k, v] of Object.entries(s.folderOverrides)) {
      const ck = clean(k, 120);
      const cv = clean(v, 300);
      if (ck && cv) folderOverrides[ck] = cv;
    }
  }
  const folderLinks = {};
  if (s.folderLinks && typeof s.folderLinks === "object") {
    for (const [k, v] of Object.entries(s.folderLinks)) {
      const ck = clean(k, 120);
      const cv = clean(v, 400);
      if (ck && /^https?:\/\//i.test(cv)) folderLinks[ck] = cv;
    }
  }
  const rawStyle = clean(s.stylePrompt, 1500);
  const isOldDefaultStyle =
    rawStyle.startsWith("Viết bài bán điện thoại đăng Fanpage tự nhiên, gần gũi, dễ đọc, có icon") ||
    rawStyle.includes("giá dạng hashtag (#16tr950, #10tr550)");
  const rawHashtags = clean(s.hashtags, 400);
  const isOldDefaultTags = rawHashtags === "#SieuDiDong #QuyNhon #DienThoaiAndroid #SmartphoneNoiDia";
  const rawRoot = clean(s.rootFolder, 300);
  const upgradedRoot = (!rawRoot || rawRoot === "D:\\SIÊU DI ĐỘNG\\ẢNH SẢN PHẨM") ? DEFAULT_SETTINGS.rootFolder : rawRoot;
  const folderLinksByName = {};
  if (s.folderLinksByName && typeof s.folderLinksByName === "object") {
    for (const [k, v] of Object.entries(s.folderLinksByName)) {
      const ck = clean(k, 160);
      const cv = clean(v, 400);
      if (ck && /^https?:\/\//i.test(cv)) folderLinksByName[ck] = cv;
    }
  }
  return {
    rootFolder: upgradedRoot,
    macRootFolder: clean(s.macRootFolder, 350) || DEFAULT_SETTINGS.macRootFolder,
    postsPerDay,
    timeSlots: timeSlots.slice(0, 10),
    cooldownDays,
    pageName: clean(s.pageName, 120) || DEFAULT_SETTINGS.pageName,
    hotline: clean(s.hotline, 60) || DEFAULT_SETTINGS.hotline,
    address: clean(s.address, 140) || DEFAULT_SETTINGS.address,
    websiteUrl: clean(s.websiteUrl, 200) || DEFAULT_SETTINGS.websiteUrl,
    stylePrompt: (!rawStyle || isOldDefaultStyle) ? DEFAULT_SETTINGS.stylePrompt : rawStyle,
    hashtags: (!rawHashtags || isOldDefaultTags) ? DEFAULT_SETTINGS.hashtags : rawHashtags,
    folderOverrides,
    folderLinks,
    folderLinksByName,
    driveRootUrl: clean(s.driveRootUrl, 400),
    fbPageId: clean(s.fbPageId, 120),
    fbAccessToken: clean(s.fbAccessToken, 500)
  };
}

function normalizeQueueItem(x = {}) {
  const now = new Date().toISOString();
  const status = ["draft", "ready", "posted", "error"].includes(String(x.status)) ? String(x.status) : "ready";
  return {
    id: clean(x.id, 100) || `fb_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
    date: clean(x.date, 20) || now.slice(0, 10),
    slot: clean(x.slot, 20) || "08:30",
    modelKey: clean(x.modelKey, 140),
    modelName: clean(x.modelName, 160),
    brand: clean(x.brand, 80),
    sourceType: clean(x.sourceType, 40) || "new",
    priceText: clean(x.priceText, 120),
    stockQty: Math.max(0, Number(x.stockQty || 0) || 0),
    variantSummary: clean(x.variantSummary, 400),
    image: clean(x.image, 800),
    folderPath: clean(x.folderPath, 350),
    caption: clean(x.caption, 3500),
    status,
    postUrl: clean(x.postUrl, 500),
    postedCaption: clean(x.postedCaption, 3500),
    postedPhotos: Array.isArray(x.postedPhotos)
      ? x.postedPhotos.map((u) => clean(u, 800)).filter((u) => /^https?:\/\//i.test(u)).slice(0, 8)
      : [],
    errorNote: clean(x.errorNote, 400),
    verifyStatus: ["found", "missing", ""].includes(x.verifyStatus) ? x.verifyStatus : "",
    verifiedAt: clean(x.verifiedAt, 50),
    variationCount: Math.max(0, Number(x.variationCount || 0) || 0),
    createdAt: clean(x.createdAt, 50) || now,
    updatedAt: now,
    postedAt: clean(x.postedAt, 50)
  };
}

function normalizeHistoryItem(x = {}) {
  const now = new Date().toISOString();
  return {
    id: clean(x.id, 100) || `fbh_${Date.now().toString(36)}`,
    date: clean(x.date, 20) || now.slice(0, 10),
    slot: clean(x.slot, 20),
    modelKey: clean(x.modelKey, 140),
    modelName: clean(x.modelName, 160),
    priceText: clean(x.priceText, 120),
    folderPath: clean(x.folderPath, 350),
    postUrl: clean(x.postUrl, 500),
    captionPreview: clean(x.captionPreview || x.caption, 280),
    postedAt: clean(x.postedAt, 50) || now
  };
}

async function readJson(key, fallback) {
  try {
    const raw = await redisCommand(["GET", key]);
    if (!raw) return fallback;
    return JSON.parse(raw);
  } catch (_) {
    return fallback;
  }
}

function extractDriveFolderId(url = "") {
  const s = String(url || "").trim();
  const m = s.match(/\/folders\/([A-Za-z0-9_-]{10,})/) || s.match(/[?&]id=([A-Za-z0-9_-]{10,})/);
  return m ? m[1] : "";
}

function normFolderKey(name = "") {
  return String(name || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function decodeHtmlEntities(s = "") {
  return String(s || "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .trim();
}

async function fetchDriveChildrenOnce(parentId) {
  const embedUrl = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(parentId)}#list`;
  const r = await fetch(embedUrl, {
    signal: AbortSignal.timeout(12000),
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
  });
  const html = await r.text();
  if (!r.ok || /accounts\.google\.com\/ServiceLogin|Sign in - Google Accounts/i.test(html)) {
    throw new Error("Thư mục Drive đang để chế độ Riêng tư. Hãy bật chia sẻ 'Bất kỳ ai có đường liên kết → Người xem' cho thư mục ẢNH SẢN PHẨM rồi bấm đồng bộ lại!");
  }

  const children = [];
  const seen = new Set();
  const entryRx = /href="https:\/\/drive\.google\.com\/drive\/folders\/([A-Za-z0-9_-]{10,})[^"]*"[\s\S]*?<div[^>]*class="flip-entry-title"[^>]*>([\s\S]*?)<\/div>/gi;
  let m;
  while ((m = entryRx.exec(html)) !== null) {
    const id = m[1];
    const title = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ""));
    if (id && title && id !== parentId && !seen.has(id)) {
      seen.add(id);
      children.push({ id, title });
    }
  }
  if (!children.length) {
    const altRx = /href="https:\/\/drive\.google\.com\/drive\/folders\/([A-Za-z0-9_-]{10,})[^"]*"[^>]*>([\s\S]*?)<\/a>/gi;
    while ((m = altRx.exec(html)) !== null) {
      const id = m[1];
      const title = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ""));
      if (id && title && id !== parentId && !seen.has(id)) {
        seen.add(id);
        children.push({ id, title });
      }
    }
  }
  return children;
}

async function fetchDriveFilesInFolder(folderId) {
  const embedUrl = `https://drive.google.com/embeddedfolderview?id=${encodeURIComponent(folderId)}#list`;
  const r = await fetch(embedUrl, {
    signal: AbortSignal.timeout(12000),
    headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
  });
  const html = await r.text();
  if (!r.ok || /accounts\.google\.com\/ServiceLogin|Sign in - Google Accounts/i.test(html)) {
    throw new Error("Thư mục Drive đang để chế độ Riêng tư. Hãy bật chia sẻ 'Bất kỳ ai có đường liên kết → Người xem' cho thư mục ẢNH SẢN PHẨM.");
  }
  const files = [];
  const seen = new Set();
  const rx = /href="https:\/\/drive\.google\.com\/file\/d\/([A-Za-z0-9_-]{10,})\/[^"]*"[\s\S]*?<div[^>]*class="flip-entry-title"[^>]*>([\s\S]*?)<\/div>/gi;
  let m;
  while ((m = rx.exec(html)) !== null) {
    const id = m[1];
    const name = decodeHtmlEntities(m[2].replace(/<[^>]+>/g, ""));
    if (id && name && !seen.has(id)) {
      seen.add(id);
      files.push({ id, name });
    }
  }
  return files;
}

async function syncDriveSubfolders(rootUrl = "") {
  const parentId = extractDriveFolderId(rootUrl);
  if (!parentId) throw new Error("Link Google Drive tổng chưa hợp lệ (cần có dạng https://drive.google.com/drive/folders/...).");

  const topChildren = await fetchDriveChildrenOnce(parentId);
  const found = {};
  for (const c of topChildren) {
    const k = normFolderKey(c.title);
    if (k) found[k] = `https://drive.google.com/drive/folders/${c.id}`;
  }

  // If user pasted the grandparent folder (e.g. "SIÊU DI ĐỘNG" containing "ẢNH SẢN PHẨM"),
  // automatically descend 1 level into its child folders to collect all 94 phone folders!
  if (topChildren.length > 0 && topChildren.length <= 5) {
    for (const child of topChildren) {
      try {
        const subChildren = await fetchDriveChildrenOnce(child.id);
        for (const sc of subChildren) {
          const k = normFolderKey(sc.title);
          if (k) found[k] = `https://drive.google.com/drive/folders/${sc.id}`;
        }
      } catch (_) {}
    }
  }

  return { parentId, count: Object.keys(found).length, map: found };
}

async function scanAndDeletePattern(pattern, keepKeys = new Set(), maxDelete = 800) {
  let cursor = "0";
  let deleted = 0;
  let loops = 0;
  do {
    loops++;
    const res = await redisCommand(["SCAN", cursor, "MATCH", pattern, "COUNT", "200"]);
    cursor = String(res?.[0] ?? "0");
    const keys = (Array.isArray(res?.[1]) ? res[1] : []).filter((k) => k && !keepKeys.has(k));
    if (keys.length) {
      const batch = keys.slice(0, Math.max(1, maxDelete - deleted));
      await redisCommand(["DEL", ...batch]);
      deleted += batch.length;
    }
  } while (cursor !== "0" && deleted < maxDelete && loops < 30);
  return deleted;
}

async function cleanupRedisSafe() {
  let deleted = 0;
  // 1. Delete obsolete unused inventory keys & old versioned sheet caches (100% safe)
  const staticTrash = [
    "sdd:standalone-inv:products:v1",
    "sdd:standalone-inv:meta:v1",
    "sdd:inv:products:v1",
    "sdd:inv:meta:v1",
    "sdd:inv:history:v1",
    "used:sheet:cache:v1",
    "used:sheet:cache:v2",
    "used:sheet:cache:v3",
    "used:sheet:cache:v4",
    "used:sheet:cache:v5",
    "used:sheet:last-good:v1",
    "ai:diagnostics:logs:v1"
  ];
  try {
    deleted += Number(await redisCommand(["DEL", ...staticTrash])) || 0;
  } catch (_) {}

  // 2. Delete ephemeral rate-limit, dedup, old cache & excess chat history keys
  const patterns = [
    "ai-chat:rate:*",
    "ai:chat:history:*",
    "analytics:online:*",
    "analytics:dedup:*",
    "analytics:heartbeat:*",
    "specs:cache:*",
    "kiot:cache:*"
  ];
  for (const pat of patterns) {
    try {
      deleted += await scanAndDeletePattern(pat, new Set(), 500);
    } catch (_) {}
  }

  let memInfo = "";
  try {
    const info = String(await redisCommand(["INFO", "memory"]) || "");
    const used = info.match(/used_memory_human:([^\r\n]+)/)?.[1]?.trim();
    const max = info.match(/maxmemory_human:([^\r\n]+)/)?.[1]?.trim();
    if (used) memInfo = max ? `${used} / ${max}` : used;
  } catch (_) {}

  return { deleted, memInfo };
}

async function writeJson(key, value) {
  const payload = JSON.stringify(value);
  try {
    await redisCommand(["SET", key, payload]);
  } catch (err) {
    if (/OOM|maxmemory/i.test(String(err?.message || err))) {
      await cleanupRedisSafe();
      await redisCommand(["SET", key, payload]);
      return;
    }
    throw err;
  }
}

function formatHashPrice(priceText = "") {
  const m = String(priceText || "").match(/(\d[\d.,]*)/);
  if (!m) return "";
  const digits = Number(m[1].replace(/[^\d]/g, ""));
  if (!Number.isFinite(digits) || digits <= 0) return "";
  if (digits >= 1000000) {
    const tr = Math.floor(digits / 1000000);
    const rem = Math.round((digits % 1000000) / 1000);
    if (rem === 0) return `#${tr}tr`;
    const remStr = String(rem).padStart(3, "0").replace(/0+$/, "");
    return `#${tr}tr${remStr.length === 1 ? remStr + "00" : remStr.length === 2 ? remStr + "0" : remStr}`;
  }
  if (digits >= 1000) return `#${Math.round(digits / 1000)}k`;
  return `#${digits}`;
}

function modelHashtag(modelName = "") {
  const cleaned = String(modelName || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .replace(/\([^)]*\)/g, " ")
    .replace(/\b(?:like new|may cu|chinh hang|5g|4g)\b/gi, " ")
    .replace(/[^a-zA-Z0-9\s]+/g, " ")
    .trim();
  const words = cleaned.split(/\s+/).filter(Boolean);
  if (!words.length) return "#SieuDiDong";
  // Drop generic brand prefix if model already has recognizable series (e.g. Oppo Find X9s -> FindX9s, Redmi Turbo 5 Max -> Turbo5Max)
  const dropFirst = words.length >= 3 && /^(oppo|redmi)$/i.test(words[0]);
  const pick = dropFirst ? words.slice(1) : words;
  const tag = pick.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join("");
  return `#${tag}`;
}

function extractFirstMemory(variantSummary = "") {
  const m = String(variantSummary || "").match(/\b(\d{1,2}\s*\/\s*(?:64|128|256|512|1T|1TB))\b/i);
  return m ? m[1].replace(/\s+/g, "") : "";
}

function isUsedModel(item = {}) {
  return item.sourceType === "used" || /like new|likenew|máy cũ|\bcũ\b|lướt|99%|98%/i.test(String(item.modelName || ""));
}

function buildFallbackCaption(item, settings) {
  const isUsed = isUsedModel(item);
  const hashPrice = formatHashPrice(item.priceText);
  const mem = extractFirstMemory(item.variantSummary);
  const tagModel = modelHashtag(item.modelName);
  const baseTag = (settings.hashtags || "#SieuDiDong").split(/\s+/)[0] || "#SieuDiDong";
  const cleanName = String(item.modelName || "").replace(/\s*\(Máy cũ\)\s*/gi, "").trim();
  const v = Math.abs(Number(item.variationCount || 0)) % 5;

  const usedVariants = [
    [
      `Sẵn ${cleanName} đẹp nét không vết xước${mem ? ` bản ${mem}` : ""}`,
      `Máy đã test kỹ mọi chức năng`,
      `Dùng cực ổn áp trong tầm giá`,
      hashPrice ? `Giá thì siêu rẻ ${hashPrice}` : `Giá cực tốt cho anh em`,
      `Chốt liền anh em`,
      `${baseTag} #QuyNhon ${tagModel}`
    ],
    [
      `${cleanName}${mem ? ` ${mem}` : ""} máy lướt đẹp keng`,
      `Ngoại hình còn rất mới, cầm là ưng`,
      `Hiệu năng mượt mà, dùng hàng ngày quá ngon`,
      hashPrice ? `Giá lại cực kì hấp dẫn ${hashPrice}` : `Giá mềm tại shop`,
      `Qua lụm ngay anh em`,
      `${baseTag} #QuyNhon ${tagModel}`
    ],
    [
      `Hàng tuyển ${cleanName}${mem ? ` bản ${mem}` : ""} sẵn tại shop`,
      `Máy zin nguyên bản, bao test thoải mái`,
      `Tầm giá này kiếm con ngon hơn hơi khó`,
      hashPrice ? `Chỉ ${hashPrice} là rinh về dùng ngay` : `Giá cực êm cho anh em`,
      `Khách cần liên hệ shop giữ máy ngay`,
      `${baseTag} #QuyNhon ${tagModel}`
    ],
    [
      `Con này không bao giờ hết hot`,
      `${cleanName}${mem ? ` ${mem}` : ""} sẵn hàng đẹp nét`,
      `Máy mượt, pin ổn, không có gì để chê`,
      hashPrice ? `Giá cực mềm ${hashPrice}` : `Giá tốt nhất phân khúc`,
      `Inbox shop chốt liền nha anh em`,
      `${baseTag} #QuyNhon ${tagModel}`
    ],
    [
      `Mới về thêm ${cleanName}${mem ? ` ${mem}` : ""}`,
      `Ngoại hình đẹp, chức năng đầy đủ không lỗi lầm`,
      `Mua về chỉ việc lắp sim là chiến`,
      hashPrice ? `Giá yêu thương ${hashPrice}` : `Giá siêu tốt tại Siêu Di Động`,
      `Qua shop xem máy trực tiếp nha anh em`,
      `${baseTag} #QuyNhon ${tagModel}`
    ]
  ];

  const newVariants = [
    [
      `${cleanName} new nguyên seal${mem ? ` ${mem}` : ""}`,
      `Thiết kế quá đỉnh không có gì để chê`,
      `Chip mạnh pin lại trâu dùng cực đã`,
      `Nhắn shop báo giá tốt nhất hôm nay nha`,
      `Qua lụm ngay anh em`,
      `${baseTag} #QuyNhon ${tagModel}`
    ],
    [
      `Siêu phẩm tuyệt đối điện ảnh`,
      `Thiết kế quá đỉnh`,
      `${cleanName} new nguyên seal${mem ? ` ${mem}` : ""} sẵn hàng`,
      `Không có gì để chê, inbox shop nhận giá cực êm`,
      `Khách cần liên hệ shop đặt ngay`,
      `${baseTag} #QuyNhon ${tagModel}`
    ],
    [
      `Sẵn ${cleanName} new nguyên seal${mem ? ` bản ${mem}` : ""}`,
      `Con này không bao giờ hết hot`,
      `Chip khỏe pin trâu, camera chụp cực nét`,
      `Hàng mới sẵn kho, nhắn shop chốt giá thơm liền`,
      `Chốt liền anh em`,
      `${baseTag} #QuyNhon ${tagModel}`
    ],
    [
      `${cleanName}${mem ? ` ${mem}` : ""} hàng mới nguyên seal sẵn kho`,
      `Cầm trên tay sang xịn khỏi bàn`,
      `Cấu hình mạnh mẽ chiến mượt mọi tác vụ`,
      `Inbox shop báo giá ưu đãi hôm nay cho anh em`,
      `Qua shop đập hộp ngay anh em`,
      `${baseTag} #QuyNhon ${tagModel}`
    ],
    [
      `Lên sóng em ${cleanName} new seal${mem ? ` ${mem}` : ""}`,
      `Màn đẹp, pin trâu, hiệu năng quá đã`,
      `Sẵn máy tại shop không phải chờ đợi`,
      `Nhắn shop báo giá tốt nhất tại Siêu Di Động`,
      `Nhắn shop chốt đơn liền nha anh em`,
      `${baseTag} #QuyNhon ${tagModel}`
    ]
  ];

  const pool = isUsed ? usedVariants : newVariants;
  return pool[v].join("\n");
}

const POST_STYLES = [
  {
    name: "Mở thẳng tên máy & tình trạng",
    guide: "Dòng 1 nêu thẳng tên máy + tình trạng + bản dung lượng, dòng 2-3 khen đúng 1-2 điểm mạnh thực tế, dòng 4 báo giá hashtag, dòng 5 chốt ngắn."
  },
  {
    name: "Mở bằng câu khen ấn tượng",
    guide: "Dòng 1 mở bằng câu khen ngắn 4-6 chữ thật cuốn (kiểu 'Siêu phẩm tuyệt đối điện ảnh' hoặc 'Cầm trên tay quá đã'), dòng 2-3 mới giới thiệu tên máy và điểm nổi bật, dòng 4 giá hashtag, dòng 5 câu chốt."
  },
  {
    name: "Mở bằng câu hỏi trúng nhu cầu khách",
    guide: "Dòng 1 đặt 1 câu hỏi ngắn đánh trúng nhu cầu mua máy trong tầm giá (VD: 'Tầm 10 triệu kiếm máy pin trâu chip khỏe thì chọn con nào?'), dòng 2 trả lời bằng tên máy, dòng 3-4 điểm mạnh + giá hashtag, dòng 5 câu chốt."
  },
  {
    name: "Mở bằng độ hot của dòng máy",
    guide: "Dòng 1 nhấn mạnh độ hot/săn đón (kiểu 'Con này về đợt nào bay đợt đó' hoặc 'Không bao giờ hết hot'), dòng 2 nêu tên máy + bản dung lượng, dòng 3-4 khen hiệu năng/cam/pin + giá hashtag, dòng 5 chốt ngắn."
  },
  {
    name: "Mở bằng mức giá hấp dẫn",
    guide: "Dòng 1 nhấn thẳng vào mức giá hời dạng hashtag (VD: 'Chỉ #10tr250 có ngay...'), dòng 2-3 nêu điểm đáng tiền nhất của máy, dòng 4 tình trạng sẵn hàng tại shop, dòng 5 câu chốt."
  },
  {
    name: "Mở bằng đúng nhu cầu thực tế",
    guide: "Dòng 1 gọi đúng nhóm khách hợp máy này (VD: 'Anh em thích chụp ảnh nét...', 'Anh em cần máy cày game mượt...', 'Cần máy phụ nhỏ gọn ổn định...'), dòng 2-3 nêu tên máy và thế mạnh thật, dòng 4 giá hashtag, dòng 5 câu chốt."
  },
  {
    name: "Mở bằng hàng sẵn tại shop Quy Nhơn",
    guide: "Dòng 1 báo ngắn gọn hàng đang sẵn tại 228 Nguyễn Thái Học Quy Nhơn, dòng 2 nêu tên máy + phiên bản, dòng 3-4 điểm ăn tiền + giá hashtag, dòng 5 mời ghé xem hoặc nhắn shop."
  },
  {
    name: "Mở bằng cảm nhận cầm nắm thực tế",
    guide: "Dòng 1 chia sẻ cảm nhận thật khi cầm máy trên tay (màn đẹp, lưng sang, máy mượt, ngoại hình keng...), dòng 2 nêu tên máy + tình trạng, dòng 3-4 điểm nổi bật + giá hashtag, dòng 5 chốt ngắn."
  }
];

const CLOSING_LINES = [
  "Qua lụm ngay anh em",
  "Chốt liền anh em",
  "Khách cần liên hệ shop đặt ngay",
  "Inbox shop giữ máy sớm nha anh em",
  "Ghé 228 Nguyễn Thái Học xem máy trực tiếp nha",
  "Nhắn shop báo chi tiết màu còn sẵn liền",
  "Số lượng không nhiều, anh em tranh thủ nha",
  "Ai đang ngắm em này thì chốt sớm khỏi lỡ"
];

function detectModelStrengthHint(modelName = "") {
  const n = String(modelName || "").toLowerCase();
  if (/vivo\s*x\d+|x\d{3}\s*(pro|ultra)/i.test(n)) {
    return "Camera ZEISS chụp chân dung xóa phông & zoom tele chuyên nghiệp, thiết kế sang trọng";
  }
  if (/find\s*x|oppo\s*find/i.test(n)) {
    return "Camera Hasselblad màu ảnh cực nghệ, hoàn thiện flagship cao cấp, sạc siêu nhanh";
  }
  if (/xiaomi\s*(14|15|16|17|18|19)\s*(pro|max|ultra)?/i.test(n)) {
    return "Cụm camera LEICA đậm chất điện ảnh, chip đầu bảng, thiết kế sang chảnh";
  }
  if (/honor\s*magic/i.test(n)) {
    return "Màn hình bảo vệ mắt siêu nét, camera tele chụp đêm đỉnh, pin silicon-carbon siêu bền";
  }
  if (/honor\s*(win|gt|x\d+)|win\s*(rt|turbo|2)/i.test(n)) {
    return "Chip gaming cực mạnh, màn tần số quét cao mượt mà, pin dung lượng siêu lớn";
  }
  if (/redmi\s*k\d+/i.test(n)) {
    return "Cấu hình chuẩn flagship với mức giá cực hời, chip Snapdragon đầu bảng, màn 2K sắc nét";
  }
  if (/turbo|k13\s*turbo|k12\s*turbo/i.test(n)) {
    return "Vua hiệu năng tầm trung, chip cực khỏe chiến mượt game nặng mát máy, pin cực trâu";
  }
  if (/oneplus|ace\s*\d+/i.test(n)) {
    return "Độ mượt top đầu phân khúc, chơi game giữ FPS cực ổn định, sạc siêu tốc";
  }
  if (/iqoo|neo\s*\d+|z1\d/i.test(n)) {
    return "Quái vật gaming tản nhiệt mát lạnh, thao tác nhạy, pin khỏe sạc nhanh";
  }
  if (/poco/i.test(n)) {
    return "Cấu hình mạnh nhất phân khúc so với tầm giá, chiến game mượt, màn đẹp";
  }
  if (/iphone/i.test(n)) {
    return "Nhỏ gọn bền bỉ, hệ điều hành ổn định lâu dài, quay chụp chân thực";
  }
  if (/redmi\s*(13|14|15)r|redmi\s*note|a\d+/i.test(n)) {
    return "Giá siêu mềm dễ mua, pin cực bền dùng thoải mái 2 ngày, màn lớn mượt mà";
  }
  return "Hiệu năng ổn định, thiết kế đẹp, pin khỏe và mức giá cực hời trong phân khúc";
}

function detectSeasonalContextVN() {
  const vn = new Date(Date.now() + 7 * 3600 * 1000);
  const m = vn.getUTCMonth() + 1;
  const d = vn.getUTCDate();
  if ((m === 12 && d >= 20) || (m === 1 && d <= 5)) {
    return "Cuối năm / sắp đón Tết Dương Lịch & chuẩn bị Tết Nguyên Đán, trời Quy Nhơn cuối năm se lạnh gió biển, nhiều ưu đãi xả kho đón năm mới";
  }
  if (m === 1 || (m === 2 && d <= 10)) {
    return "Không khí cận Tết & du xuân đầu năm, nhu cầu sắm máy đẹp chụp ảnh Tết, lì xì ưu đãi đầu xuân tại Quy Nhơn";
  }
  if (m === 2 && d > 10 && d <= 16) {
    return "Dịp Valentine 14/2, tặng người yêu hoặc tự thưởng máy mới chụp ảnh đôi cực đẹp tại Quy Nhơn";
  }
  if (m === 3 && d <= 10) {
    return "Dịp Quốc tế Phụ nữ 8/3, ưu đãi mua máy làm quà hoặc lên đời máy chụp ảnh đẹp";
  }
  if (m === 4 && d >= 15) {
    return "Sắp tới kỳ nghỉ lễ 30/4 - 1/5, đi du lịch biển Quy Nhơn / Kỳ Co / Eo Gió cần máy pin trâu cam đẹp";
  }
  if (m >= 5 && m <= 7) {
    return "Mùa hè nắng đẹp ở biển Quy Nhơn, sinh viên nghỉ hè cày game cực đã và đi biển chụp hình sống ảo";
  }
  if (m === 8 || (m === 9 && d <= 10)) {
    return "Mùa tựu trường Back to School & dịp lễ 2/9, ưu đãi cho học sinh sinh viên Quy Nhơn sắm máy mới";
  }
  if (m === 10 && d >= 12 && d <= 22) {
    return "Dịp 20/10 Phụ nữ Việt Nam, trời Quy Nhơn bắt đầu mát mẻ, ưu đãi quà tặng công nghệ";
  }
  if (m === 11 || (m === 12 && d < 20)) {
    return "Mùa đông trời Quy Nhơn se lạnh và có mưa, thời tiết quá hợp nằm trùm chăn cày game hoặc săn sale cuối năm";
  }
  return "Thời tiết Quy Nhơn mát mẻ dễ chịu, nhiều ưu đãi hấp dẫn cho anh em ghé 228 Nguyễn Thái Học lên đời máy";
}

const HOOK_ANGLES = [
  "Góc thú nhận thật thà hài hước của chủ shop (VD kiểu: cầm máy test xong suýt nữa không muốn bán, bán giá này xong chắc ăn mì gói...)",
  "Góc cảnh báo hài hước cực sốc (VD kiểu: cảnh báo anh em cầm con này dễ nghiện màn đẹp / dễ quên giờ về / dễ bị bạn bè hỏi mượn...)",
  "Góc cà khịa nhẹ máy đắt tiền (VD kiểu: bỏ nửa số tiền mà trải nghiệm ngang ngửa máy hai ba chục triệu, ai mua mắc quá nhìn thấy chắc tiếc...)",
  "Góc tình huống đời thường hài hước (VD kiểu: mang ra quán cafe Quy Nhơn đặt lên bàn ai cũng liếc nhìn, chụp cho người yêu phát nào ưng phát đó...)",
  "Góc gây sốc về độ hời của giá bán (VD kiểu: nhìn bảng giá mà tưởng ghi thiếu một số, tầm tiền này kiếm đâu ra con máy thế này...)",
  "Góc ví von cực mặn về tốc độ / độ mượt (VD kiểu: vuốt mượt hơn cả cách người yêu cũ trở mặt, mở game nhanh tới mức đối thủ chưa kịp vào trận...)",
  "Góc khen ngoại hình & độ mới theo kiểu hài (VD kiểu: máy đẹp keng như vừa bế từ tủ trưng bày ra, soi kính lúp cũng khó thấy vết xước...)",
  "Góc đánh thẳng vào nỗi đau của người dùng điện thoại cũ (VD kiểu: ai đang bực mình vì máy giật lag, nóng ran hay tụt pin thì đổi sang em này là hết bệnh ngay...)",
  "Góc THỜI TIẾT QUY NHƠN hài hước (lồng ghép khéo thời tiết hiện tại ở Quy Nhơn: trời se lạnh / gió biển / mưa mát trời / nắng đẹp đi biển Kỳ Co chụp hình...)",
  "Góc SẮP TỚI NGÀY LỄ / TẾT & ƯU ĐÃI (lồng ghép tự nhiên dịp lễ/mùa hiện tại: sắm máy đón lễ/Tết, ưu đãi xả kho cuối năm, tự thưởng cho bản thân sau cả năm cày cuốc...)",
  "Góc CHỦ SHOP QUY NHƠN GIAO LƯU GẦN GŨI (kiểu rủ anh em Quy Nhơn ghé 228 Nguyễn Thái Học trải nghiệm thực tế, cầm thử là mê ngay không cần quảng cáo nhiều...)",
  "Góc SO SÁNH BẤT NGỜ ĐỜI THƯỜNG (so sánh dí dỏm mức giá/sức mạnh của máy với 1 chuyện hài hước hàng ngày khiến khách đọc bật cười ngay dòng 1...)"
];

async function generateAiCaption(item, settings, recentCaptions = []) {
  const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return { caption: buildFallbackCaption(item, settings), model: "template-fallback" };
  }

  const isUsed = isUsedModel(item);
  const hashPrice = isUsed ? formatHashPrice(item.priceText) : "";
  const mem = extractFirstMemory(item.variantSummary);
  const tagModel = modelHashtag(item.modelName);
  const baseTag = (settings.hashtags || "#SieuDiDong").split(/\s+/)[0] || "#SieuDiDong";
  const seed = Math.abs(Number(item.variationCount || 0)) + Math.floor(Math.random() * 100);
  const stylePool = isUsed
    ? POST_STYLES
    : POST_STYLES.filter((s) => !/mức giá/i.test(s.name));
  const rawStyle = stylePool[seed % stylePool.length];
  const style = isUsed
    ? rawStyle
    : {
        ...rawStyle,
        guide: rawStyle.guide
          .replace(/báo giá hashtag|giá hashtag/gi, "mời nhắn tin/inbox shop báo giá tốt nhất (KHÔNG ghi giá số)")
          .replace(/trong tầm giá \(VD:[^)]+\)/gi, "thực tế của khách")
      };
  const hookPool = isUsed
    ? HOOK_ANGLES
    : HOOK_ANGLES.filter((h) => !/độ hời của giá bán/i.test(h));
  const hookAngle = hookPool[(seed + Math.floor(Math.random() * hookPool.length)) % hookPool.length];
  const useSeasonal = /THỜI TIẾT|NGÀY LỄ/i.test(hookAngle) || Math.random() < 0.25;
  const seasonalContext = useSeasonal ? detectSeasonalContextVN() : "";
  const suggestedClosing = CLOSING_LINES[(seed + 3) % CLOSING_LINES.length];

  const prevCaption = clean(item.caption, 1200);
  const recentList = (Array.isArray(recentCaptions) ? recentCaptions : [])
    .map((x) => clean(x, 400))
    .filter(Boolean)
    .slice(0, 4);

  const prompt = [
    `Bạn là chủ shop "${settings.pageName}" đang tự viết status đăng Fanpage Facebook bán điện thoại.`,
    `PHONG CÁCH CỐT LÕI (4 bài mẫu thật của shop để học nhịp ngắn gọn, tự nhiên, KHÔNG copy rập khuôn từng chữ):`,
    `Mẫu A (máy new - KHÔNG ghi giá số): Oppo Find X9s chính hãng new nguyên seal 12/256 / Hàng chính hãng không phải lo / Sở hữu ngay chiếc máy cao cấp chụp hình đẹp / Nhắn shop báo giá tốt nhất hôm nay / Qua lụm ngay anh em / #SieuDiDong #QuyNhon #FindX9s`,
    `Mẫu B (like new - CÓ báo giá): Redmi turbo 5 max like new đẹp nét không vết xước / Fullbox phụ kiện / Con này không bao giờ hết hot / Chip mạnh pin lại trâu / Giá thì siêu rẻ #10tr550 với bản 16/256 / #SieuDiDong #QuyNhon #Turbo5max`,
    `Mẫu C (máy new - KHÔNG ghi giá số): Siêu phẩm tuyệt đối điện ảnh / Thiết kế quá đỉnh / Xiaomi 18Pro new nguyên seal 12/256 màu đặc biệt / Không có gì để chê / Khách cần liên hệ shop đặt ngay / #SieuDiDong #QuyNhon #Xiaomi18Pro`,
    `Mẫu D (like new - CÓ báo giá): Sẵn Xiaomi 17Max like new full tiếng việt sẵn / Giá lại cực kì hấp dẫn #15tr950 / Có ngay cụm cam cực chất lượng LEICA / Chip lại khỏe pin thì trâu / Chốt liền anh em / #SieuDiDong #QuyNhon #Xiaomi17Max`,
    "",
    `KIỂU VIẾT BẮT BUỘC CHO LẦN NÀY (${style.name}): ${style.guide}`,
    `GÓC HOOK MỞ ĐẦU CHO BÀI NÀY: ${hookAngle}`,
    seasonalContext ? `BỐI CẢNH MÙA / THỜI TIẾT QUY NHƠN (chỉ bài này mới lồng ghép nhẹ, đừng nhồi nhét): ${seasonalContext}` : "",
    `GỢI Ý CÂU CHỐT (có thể biến tấu tự nhiên, KHÔNG lặp lại câu chốt của các bài trước): "${suggestedClosing}"`,
    `PHONG CÁCH BỔ SUNG TỪ CÀI ĐẶT: ${settings.stylePrompt}`,
    prevCaption ? `BẢN CŨ CỦA CHÍNH BÀI NÀY (PHẢI VIẾT KHÁC HẲN BẢN NÀY):\n${prevCaption}` : "",
    recentList.length ? `CÁC BÀI KHÁC ĐÃ TẠO TRONG NGÀY (TUYỆT ĐỐI KHÔNG LẶP LẠI CÂU MỞ ĐẦU HAY CÂU CHỐT CỦA CÁC BÀI NÀY):\n${recentList.map((c, i) => `[Bài khác ${i + 1}]\n${c}`).join("\n---\n")}` : "",
    "",
    "DỮ LIỆU MÁY CẦN VIẾT BÀI (CHÍNH XÁC 100%, KHÔNG BỊA THÔNG TIN):",
    `- Tên máy: ${item.modelName}`,
    `- ĐIỂM MẠNH NHẤT PHẢI ƯU TIÊN NHẤN MẠNH: ${detectModelStrengthHint(item.modelName)}`,
    `- Loại hàng: ${isUsed ? "Máy cũ / Like new (TUYỆT ĐỐI KHÔNG ghi new nguyên seal)" : "New nguyên seal"}`,
    isUsed
      ? `- Giá bán: ${item.priceText || "Liên hệ"}${hashPrice ? ` (viết dạng hashtag: ${hashPrice})` : ""}`
      : `- Giá bán: KHÔNG BÁO GIÁ BẰNG SỐ TRONG BÀI (máy NEW nguyên seal — tuyệt đối không ghi bất kỳ con số giá tiền, #xxtr, triệu, củ hay đ nào; thay bằng lời mời khách nhắn tin/inbox shop báo giá tốt nhất hôm nay).`,
    mem ? `- Bản dung lượng: ${mem}` : "",
    item.variantSummary ? `- Chi tiết phiên bản có sẵn: ${item.variantSummary}` : "",
    `- Dòng hashtag cuối bài: ${baseTag} #QuyNhon ${tagModel}`,
    "",
    "QUY TẮC BẮT BUỘC:",
    "- MỖI BÀI CHỈ CHỌN 1 Ý TRỌNG TÂM DUY NHẤT, KHÔNG nhồi nhét tất cả yếu tố vào cùng 1 bài (bài nào có bối cảnh mùa/thời tiết thì mới nhắc, bài nào không có thì KHÔNG nhắc lễ/Tết/thời tiết; lúc thì hài hước cực sốc, lúc thì ngắn gọn thẳng thắn kiểu chủ shop, lúc thì khen đúng 1 điểm mạnh nổi bật nhất của máy).",
    "- CẤM LẠM DỤNG 1 MẪU SO SÁNH (đặc biệt KHÔNG dùng lặp cụm từ 'sạc dự phòng' hay copy nguyên văn câu ví dụ; viết tự do, đa dạng và đời thường nhất có thể).",
    "- Viết 5 đến 6 dòng ngắn gọn tự nhiên (mỗi dòng 4–14 từ), xuống dòng dứt khoát, sáng tạo và đa dạng câu chữ giữa các bài.",
    "- KHÔNG tự bịa 'đủ màu' hay 'fullbox' nếu dữ liệu phiên bản không ghi rõ.",
    "- TUYỆT ĐỐI KHÔNG dùng emoji/icon (🔥💰📱✅👉...), KHÔNG dùng gạch đầu dòng (-, •), KHÔNG dùng markdown (**).",
    isUsed
      ? "- Giá bán viết dạng hashtag (VD: " + (hashPrice || "#10tr550") + ")."
      : "- QUAN TRỌNG: Đây là máy NEW nguyên seal nên TUYỆT ĐỐI KHÔNG GHI GIÁ BÁN BẰNG SỐ trong bài (không ghi #xxtr, không ghi số tiền/triệu/củ/đ). Chỉ máy like new và máy cũ mới báo giá; máy new mời khách inbox/nhắn shop báo giá tốt nhất hôm nay.",
    "- Dòng cuối cùng có đúng 3 hashtag: " + baseTag + " #QuyNhon " + tagModel,
    "- Trả thẳng nội dung bài đăng, không viết lời mở đầu."
  ]
    .filter(Boolean)
    .join("\n");

  const configured = String(process.env.GEMINI_CHAT_MODEL || process.env.GEMINI_MODEL || "").replace(/^models\//, "").trim();
  const models = [...new Set([configured, "gemini-3.1-flash-lite", "gemini-2.5-flash-lite", "gemini-2.5-flash", "gemini-2.0-flash"].filter(Boolean))];
  for (const model of models) {
    try {
      const genCfg = {
        temperature: 1.0,
        maxOutputTokens: 700,
        ...(model.startsWith("gemini-2.5") ? { thinkingConfig: { thinkingBudget: 0 } } : {})
      };
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(14000),
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: genCfg
          })
        }
      );
      if (!r.ok) continue;
      const d = await r.json().catch(() => ({}));
      const text = (d?.candidates?.[0]?.content?.parts || [])
        .map((p) => p?.text || "")
        .join("")
        .replace(/\*\*/g, "")
        .trim();
      if (text && text.length >= 30 && text !== prevCaption) {
        let finalText = text;
        if (!isUsed) {
          finalText = finalText
            .replace(/#\d{1,2}\s*(?:tr|triệu|củ)\d*\b/gi, "")
            .replace(/\b\d{1,2}[.,]\d{3}(?:[.,]\d{3})\s*(?:đ|vnđ|vnd)?\b/gi, "")
            .replace(/\b\d{1,2}\s*(?:tr|triệu|củ)\d{0,3}\b/gi, "")
            .replace(/[ \t]{2,}/g, " ")
            .replace(/[ \t]+\n/g, "\n")
            .trim();
        }
        if (!/#quynhon\b/i.test(finalText)) {
          finalText = /#[a-zA-Z0-9_À-ỹ]+\s*$/.test(finalText)
            ? `${finalText} #QuyNhon`
            : `${finalText}\n${baseTag} #QuyNhon ${tagModel}`;
        }
        return { caption: clean(finalText, 3500), model };
      }
    } catch (_) {}
  }

  return { caption: buildFallbackCaption(item, settings), model: "template-fallback" };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  try {
    if (!(await isAdmin(req))) {
      return res.status(401).json({ error: "Chưa đăng nhập quản trị." });
    }

    let body = {};
    if (req.body && typeof req.body === "string") {
      try { body = JSON.parse(req.body); } catch (_) { body = {}; }
    } else if (req.body && typeof req.body === "object") {
      body = req.body;
    }

    const op = String(req.query?.fbOp || body.fbOp || "state").trim();

    if (req.method === "GET" && op === "drive-image-proxy") {
      const fileId = clean(req.query?.id, 120).replace(/[^A-Za-z0-9_-]/g, "");
      if (!fileId) return res.status(400).json({ error: "Thiếu ID ảnh Drive." });
      const urls = [
        `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fileId)}`,
        `https://drive.google.com/thumbnail?id=${encodeURIComponent(fileId)}&sz=w2400`
      ];
      for (const u of urls) {
        try {
          const r = await fetch(u, {
            signal: AbortSignal.timeout(15000),
            headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
          });
          const ct = String(r.headers.get("content-type") || "");
          if (r.ok && ct.startsWith("image/")) {
            const buf = Buffer.from(await r.arrayBuffer());
            if (buf.length > 4200000 && u.includes("export=download")) continue;
            res.setHeader("Content-Type", ct);
            res.setHeader("Cache-Control", "private, max-age=300");
            return res.status(200).send(buf);
          }
        } catch (_) {}
      }
      return res.status(404).json({ error: "Không tải được ảnh từ Google Drive." });
    }

function getFbVerifyCredentials(settings) {
  const envPageId = clean(process.env.FB_PAGE_ID, 120);
  const envToken = clean(process.env.FB_PAGE_ACCESS_TOKEN, 500);
  if (envPageId && envToken) {
    return { pageId: envPageId, token: envToken, viaEnv: true };
  }
  return {
    pageId: clean(settings?.fbPageId, 120),
    token: clean(settings?.fbAccessToken, 500),
    viaEnv: false
  };
}

function sanitizeSettingsForClient(settings) {
  const creds = getFbVerifyCredentials(settings);
  return {
    ...settings,
    fbAccessToken: "",
    fbVerifyConfigured: Boolean(creds.pageId && creds.token),
    fbVerifyViaEnv: creds.viaEnv,
    fbPageIdPreview: creds.pageId ? `${creds.pageId.slice(0, 4)}…${creds.pageId.slice(-3)}` : ""
  };
}

function foldForMatch(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

function toVnDateIso(iso) {
  const ms = Date.parse(iso || "");
  if (!ms) return "";
  return new Date(ms + 7 * 3600 * 1000).toISOString().slice(0, 10);
}

function escapeRegex(str) {
  return String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function scoreQueueItemToFbPost(item, p) {
  const itemDateMs = Date.parse(`${item.date || new Date().toISOString().slice(0, 10)}T00:00:00+07:00`) || Date.now();
  const minTimeMs = itemDateMs - 1 * 3600 * 1000;
  const maxTimeMs = Math.max(itemDateMs + 48 * 3600 * 1000, Date.now() + 2 * 3600 * 1000);
  const pTime = Date.parse(p?.created_time || "") || 0;
  if (pTime && (pTime < minTimeMs || pTime > maxTimeMs)) return 0;

  const rawMsg = String(p?.message || "");
  const msgFold = foldForMatch(rawMsg);
  if (!msgFold) return 0;

  const modelFold = foldForMatch(item.modelName || "")
    .replace(/\b(may cu|like new|likenew|chinh hang|new|nguyen seal|luot|99%|98%|fullbox|tieng viet)\b/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const shortModelFold = modelFold
    .replace(/^(oppo|vivo|xiaomi|redmi|honor|oneplus|iqoo|poco|realme|samsung|apple|iphone|nubia|huawei|tecno|infinix|asus|rog|nothing)\s+/i, "")
    .trim();

  const tagFold = foldForMatch(modelHashtag(item.modelName || "")).replace(/\s+/g, "");
  const shortTagFold = shortModelFold.replace(/\s+/g, "");
  const postTags = (rawMsg.match(/#[a-zA-Z0-9_À-ỹ]+/g) || []).map((t) => foldForMatch(t).replace(/\s+/g, ""));

  let score = 0;
  // 1. Exact hashtag match (strongest signal)
  if (tagFold && tagFold.length >= 4 && postTags.includes(tagFold)) {
    score = Math.max(score, 120 + tagFold.length);
  }
  if (shortTagFold && shortTagFold.length >= 4 && postTags.includes(shortTagFold)) {
    score = Math.max(score, 110 + shortTagFold.length);
  }

  // 2. Full model name with word boundaries (e.g. "oppo find x9s", "oneplus ace 6", "vivo x200 pro mini")
  if (modelFold && modelFold.length >= 5) {
    const reFull = new RegExp(`(?:^|\\s)${escapeRegex(modelFold)}(?:$|\\s)`);
    if (reFull.test(msgFold)) {
      score = Math.max(score, 100 + modelFold.length);
    }
  }

  // 3. Short model name without brand (e.g. "find x9s", "ace 6", "x200 pro mini")
  if (shortModelFold && shortModelFold.length >= 4) {
    const reShort = new RegExp(`(?:^|\\s)${escapeRegex(shortModelFold)}(?:$|\\s)`);
    if (reShort.test(msgFold)) {
      score = Math.max(score, 80 + shortModelFold.length);
    }
  }

  return score;
}

function matchQueueItemsToFbPosts(queue, fbPosts, onlyId = "") {
  const matchedByItemId = new Map();
  const usedPostIds = new Set();

  // Score all (item, post) pairs and greedily assign highest-confidence matches first
  // so no two queue items ever claim the same Facebook post, and exact models win first.
  const candidates = [];
  for (const item of queue) {
    if (onlyId && item.id !== onlyId) continue;
    for (const p of fbPosts) {
      const score = scoreQueueItemToFbPost(item, p);
      if (score > 0) {
        candidates.push({ item, post: p, score, pTime: Date.parse(p.created_time || "") || 0 });
      }
    }
  }
  candidates.sort((a, b) => (b.score - a.score) || (b.pTime - a.pTime));

  for (const c of candidates) {
    const pid = c.post?.id || c.post?.permalink_url || "";
    if (matchedByItemId.has(c.item.id)) continue;
    if (pid && usedPostIds.has(pid)) continue;
    matchedByItemId.set(c.item.id, c.post);
    if (pid) usedPostIds.add(pid);
  }
  return matchedByItemId;
}

    if (req.method === "GET" || op === "state") {
      const [rawSettings, rawQueue, rawHistory] = await Promise.all([
        readJson(SETTINGS_KEY, DEFAULT_SETTINGS),
        readJson(QUEUE_KEY, []),
        readJson(HISTORY_KEY, [])
      ]);
      const normSet = normalizeSettings(rawSettings);
      return res.status(200).json({
        ok: true,
        settings: sanitizeSettingsForClient(normSet),
        queue: (Array.isArray(rawQueue) ? rawQueue : []).map(normalizeQueueItem).slice(0, MAX_QUEUE),
        history: (Array.isArray(rawHistory) ? rawHistory : []).map(normalizeHistoryItem).slice(0, MAX_HISTORY)
      });
    }

    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    if (op === "save-settings") {
      const current = normalizeSettings(await readJson(SETTINGS_KEY, DEFAULT_SETTINGS));
      const incoming = { ...(body.settings || {}) };
      if (!clean(incoming.fbAccessToken, 500)) delete incoming.fbAccessToken;
      const merged = normalizeSettings({ ...current, ...incoming });
      await writeJson(SETTINGS_KEY, merged);
      return res.status(200).json({ ok: true, settings: sanitizeSettingsForClient(merged) });
    }

    if (op === "verify-fanpage") {
      const [rawSettings, rawQueue, rawHistory] = await Promise.all([
        readJson(SETTINGS_KEY, DEFAULT_SETTINGS),
        readJson(QUEUE_KEY, []),
        readJson(HISTORY_KEY, [])
      ]);
      const settings = normalizeSettings(rawSettings);
      const creds = getFbVerifyCredentials(settings);
      if (!creds.pageId || !creds.token) {
        return res.status(400).json({
          error: "Chưa cấu hình FB_PAGE_ID và FB_PAGE_ACCESS_TOKEN (chế độ Chỉ Đọc) trên Vercel Environment Variables."
        });
      }
function extractFbPostPhotos(post) {
  const urls = [];
  const seen = new Set();
  const push = (u) => {
    const s = clean(u, 800);
    if (!s || !/^https?:\/\//i.test(s) || seen.has(s)) return;
    seen.add(s);
    urls.push(s);
  };
  const atts = Array.isArray(post?.attachments?.data) ? post.attachments.data : [];
  for (const att of atts) {
    const subs = Array.isArray(att?.subattachments?.data) ? att.subattachments.data : [];
    if (subs.length) {
      for (const sub of subs) push(sub?.media?.image?.src);
    } else {
      push(att?.media?.image?.src);
    }
  }
  if (!urls.length && post?.full_picture) push(post.full_picture);
  return urls.slice(0, 8);
}

      const graphUrl = `https://graph.facebook.com/v21.0/${encodeURIComponent(creds.pageId)}/posts?fields=id,message,created_time,permalink_url,full_picture,attachments{media,subattachments{media}}&limit=25&access_token=${encodeURIComponent(creds.token)}`;
      const r = await fetch(graphUrl, { signal: AbortSignal.timeout(15000) });
      const data = await r.json().catch(() => ({}));
      if (!r.ok || data?.error) {
        const fbMsg = data?.error?.message || `Facebook API trả lỗi HTTP ${r.status}`;
        return res.status(400).json({ error: `Không đọc được bài từ Fanpage: ${fbMsg}` });
      }
      const fbPosts = Array.isArray(data.data) ? data.data : [];
      const queue = (Array.isArray(rawQueue) ? rawQueue : []).map(normalizeQueueItem);
      const history = (Array.isArray(rawHistory) ? rawHistory : []).map(normalizeHistoryItem);
      const onlyId = clean(body.id, 100);
      const nowIso = new Date().toISOString();
      let checked = 0;
      let foundCount = 0;
      let missingCount = 0;
      let dirtyQueue = false;
      let dirtyHistory = false;
      const nextHistory = [...history];

      const matchedMap = matchQueueItemsToFbPosts(queue, fbPosts, onlyId);

      for (const item of queue) {
        if (onlyId && item.id !== onlyId) continue;
        checked++;
        const matched = matchedMap.get(item.id) || null;
        if (matched) {
          const nextUrl = clean(matched.permalink_url || item.postUrl, 500);
          const nextCap = matched.message ? clean(matched.message, 3500) : item.postedCaption;
          const realPhotos = extractFbPostPhotos(matched);
          const nextPhotos = realPhotos.length ? realPhotos : item.postedPhotos;
          const nextPostedAt = clean(matched.created_time || item.postedAt || nowIso, 50);
          const actualDate = toVnDateIso(matched.created_time) || item.date;

          if (
            item.status !== "posted" ||
            item.verifyStatus !== "found" ||
            item.postUrl !== nextUrl ||
            item.postedCaption !== nextCap ||
            item.date !== actualDate ||
            JSON.stringify(item.postedPhotos || []) !== JSON.stringify(nextPhotos || [])
          ) {
            dirtyQueue = true;
          }
          item.verifyStatus = "found";
          item.status = "posted";
          item.postUrl = nextUrl;
          item.postedCaption = nextCap;
          item.postedPhotos = nextPhotos;
          item.postedAt = nextPostedAt;
          item.date = actualDate;
          item.verifiedAt = nowIso;
          item.errorNote = "";
          foundCount++;
          if (!nextHistory.some((h) => h.id === item.id || (item.postUrl && h.postUrl === item.postUrl))) {
            dirtyHistory = true;
            nextHistory.unshift(normalizeHistoryItem({
              id: item.id,
              date: item.date,
              slot: item.slot,
              modelKey: item.modelKey,
              modelName: item.modelName,
              brand: item.brand,
              priceText: item.priceText,
              postUrl: item.postUrl,
              postedAt: item.postedAt,
              captionPreview: item.caption.slice(0, 220)
            }));
          }
        } else {
          if (item.status !== "ready" || item.verifyStatus !== "missing" || item.postUrl) {
            dirtyQueue = true;
          }
          item.status = "ready";
          item.verifyStatus = "missing";
          item.postUrl = "";
          item.postedCaption = "";
          item.postedPhotos = [];
          item.postedAt = "";
          item.verifiedAt = nowIso;
          const hi = nextHistory.findIndex((h) => h.id === item.id);
          if (hi !== -1) {
            nextHistory.splice(hi, 1);
            dirtyHistory = true;
          }
          missingCount++;
        }
      }

      const trimmedHistory = nextHistory.slice(0, MAX_HISTORY);
      if (dirtyQueue || dirtyHistory) {
        try {
          if (dirtyQueue) await writeJson(QUEUE_KEY, queue.slice(0, MAX_QUEUE));
          if (dirtyHistory) await writeJson(HISTORY_KEY, trimmedHistory);
        } catch (saveErr) {
          console.warn("verify-fanpage Redis save warning (non-fatal):", saveErr?.message || saveErr);
        }
      }
      return res.status(200).json({
        ok: true,
        checked,
        foundCount,
        missingCount,
        recentPostsCount: fbPosts.length,
        queue: queue.slice(0, MAX_QUEUE),
        history: trimmedHistory
      });
    }

    if (op === "save-queue") {
      const items = (Array.isArray(body.queue) ? body.queue : [])
        .filter(Boolean)
        .map((x) => normalizeQueueItem(x))
        .slice(0, MAX_QUEUE);
      await writeJson(QUEUE_KEY, items);
      return res.status(200).json({ ok: true, queue: items });
    }

    if (op === "delete-queue") {
      const id = clean(body.id, 100);
      if (!id) return res.status(400).json({ error: "Thiếu mã bài cần xóa." });
      const rawQueue = await readJson(QUEUE_KEY, []);
      const curList = (Array.isArray(rawQueue) ? rawQueue : []).filter(Boolean).map((x) => normalizeQueueItem(x));
      const target = curList.find((x) => x.id === id);
      if (target && target.status === "posted") {
        return res.status(400).json({ error: "Bài đã đăng lên Fanpage không được phép xóa để lưu đối chiếu!" });
      }
      const nextQueue = curList.filter((x) => x.id !== id);
      await writeJson(QUEUE_KEY, nextQueue);
      return res.status(200).json({ ok: true, queue: nextQueue });
    }

    if (op === "mark-posted") {
      const id = clean(body.id, 100);
      const postUrl = clean(body.postUrl, 500);
      if (!id) return res.status(400).json({ error: "Thiếu mã bài đăng." });

      const [rawQueue, rawHistory] = await Promise.all([readJson(QUEUE_KEY, []), readJson(HISTORY_KEY, [])]);
      const queue = (Array.isArray(rawQueue) ? rawQueue : []).filter(Boolean).map((x) => normalizeQueueItem(x));
      const history = (Array.isArray(rawHistory) ? rawHistory : []).filter(Boolean).map((x) => normalizeHistoryItem(x));
      const now = new Date().toISOString();

      let target = null;
      const nextQueue = queue.map((item) => {
        if (item.id === id) {
          target = { ...item, status: "posted", postUrl: postUrl || item.postUrl, errorNote: "", postedAt: now, updatedAt: now };
          return target;
        }
        return item;
      });
      if (!target) return res.status(404).json({ error: "Không tìm thấy bài trong hàng đợi." });

      const histEntry = normalizeHistoryItem({
        id: `fbh_${target.id}`,
        date: target.date,
        slot: target.slot,
        modelKey: target.modelKey,
        modelName: target.modelName,
        priceText: target.priceText,
        folderPath: target.folderPath,
        postUrl: target.postUrl,
        captionPreview: target.caption.slice(0, 220),
        postedAt: now
      });
      const nextHistory = [histEntry, ...history.filter((h) => h.id !== histEntry.id)].slice(0, MAX_HISTORY);

      await Promise.all([writeJson(QUEUE_KEY, nextQueue), writeJson(HISTORY_KEY, nextHistory)]);
      return res.status(200).json({ ok: true, queue: nextQueue, history: nextHistory, item: target });
    }

    if (op === "mark-error") {
      const id = clean(body.id, 100);
      const errorNote = clean(body.errorNote, 400) || "Đăng thất bại";
      const rawQueue = await readJson(QUEUE_KEY, []);
      const nextQueue = (Array.isArray(rawQueue) ? rawQueue : [])
        .filter(Boolean)
        .map((x) => normalizeQueueItem(x))
        .map((item) => (item.id === id ? { ...item, status: "error", errorNote, updatedAt: new Date().toISOString() } : item));
      await writeJson(QUEUE_KEY, nextQueue);
      return res.status(200).json({ ok: true, queue: nextQueue });
    }

    if (op === "delete-history") {
      const id = clean(body.id, 100);
      const rawHistory = await readJson(HISTORY_KEY, []);
      const nextHistory = (Array.isArray(rawHistory) ? rawHistory : [])
        .filter(Boolean)
        .map((x) => normalizeHistoryItem(x))
        .filter((h) => h.id !== id);
      await writeJson(HISTORY_KEY, nextHistory);
      return res.status(200).json({ ok: true, history: nextHistory });
    }

    if (op === "cleanup-redis") {
      const result = await cleanupRedisSafe();
      return res.status(200).json({ ok: true, ...result });
    }

    if (op === "drive-folder-images") {
      const current = normalizeSettings(await readJson(SETTINGS_KEY, DEFAULT_SETTINGS));
      const directUrl = clean(body.folderUrl, 400);
      const folderName = clean(body.folderName, 160);
      let folderId = extractDriveFolderId(directUrl);
      if (!folderId && folderName) {
        const mapped = current.folderLinksByName?.[normFolderKey(folderName)];
        if (mapped) folderId = extractDriveFolderId(mapped);
      }
      if (!folderId && current.driveRootUrl && folderName) {
        try {
          const synced = await syncDriveSubfolders(current.driveRootUrl);
          const mapped = synced.map?.[normFolderKey(folderName)];
          if (mapped) folderId = extractDriveFolderId(mapped);
        } catch (_) {}
      }
      if (!folderId) {
        return res.status(404).json({ error: "Chưa tìm thấy link thư mục Drive của máy này. Hãy bấm 'Đồng bộ link thư mục con' trước." });
      }
      const files = await fetchDriveFilesInFolder(folderId);
      const images = files.filter((f) => /\.(jpe?g|png|webp|heic|bmp|gif)$/i.test(f.name) || !/\./.test(f.name)).slice(0, 20);
      return res.status(200).json({ ok: true, folderId, files: images });
    }

    if (op === "sync-drive-subfolders") {
      const current = normalizeSettings(await readJson(SETTINGS_KEY, DEFAULT_SETTINGS));
      const rootUrl = clean(body.driveRootUrl || current.driveRootUrl, 400);
      const synced = await syncDriveSubfolders(rootUrl);
      const merged = normalizeSettings({
        ...current,
        driveRootUrl: rootUrl,
        folderLinksByName: { ...(current.folderLinksByName || {}), ...synced.map }
      });
      await writeJson(SETTINGS_KEY, merged);
      return res.status(200).json({ ok: true, count: synced.count, settings: sanitizeSettingsForClient(merged) });
    }

    if (op === "generate-caption") {
      const settings = normalizeSettings(await readJson(SETTINGS_KEY, DEFAULT_SETTINGS));
      const item = normalizeQueueItem(body.item || {});
      const recentCaptions = Array.isArray(body.recentCaptions) ? body.recentCaptions : [];
      if (!item.modelName) return res.status(400).json({ error: "Thiếu tên dòng máy." });
      const result = await generateAiCaption(item, settings, recentCaptions);
      return res.status(200).json({ ok: true, caption: result.caption, model: result.model });
    }

    return res.status(400).json({ error: `Thao tác fbOp không hợp lệ: ${op}` });
  } catch (err) {
    console.error("fb-autopost error:", err);
    return res.status(500).json({ error: err?.message || "Lỗi xử lý Đăng bài Facebook" });
  }
}
