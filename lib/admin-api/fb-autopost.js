import { redisCommand } from "../redis.js";
import { isAdmin } from "../admin-auth.js";

const SETTINGS_KEY = "sdd:fb-autopost:settings:v1";
const QUEUE_KEY = "sdd:fb-autopost:queue:v1";
const HISTORY_KEY = "sdd:fb-autopost:history:v1";
const MAX_QUEUE = 60;
const MAX_HISTORY = 300;

const DEFAULT_SETTINGS = {
  rootFolder: "D:\\SIÊU DI ĐỘNG\\ẢNH SẢN PHẨM",
  postsPerDay: 3,
  timeSlots: ["08:30", "12:00", "19:00"],
  cooldownDays: 7,
  pageName: "Siêu Di Động",
  hotline: "0353 105 423",
  address: "Quy Nhơn, Bình Định",
  websiteUrl: "https://sieudidong.vn",
  stylePrompt:
    "Viết bài bán điện thoại đăng Fanpage tự nhiên, gần gũi, dễ đọc, có icon vừa phải (không lạm dụng). Nêu rõ điểm mạnh nổi bật của máy, giá bán công khai, tình trạng sẵn hàng tại Quy Nhơn, hỗ trợ trả góp & ship toàn quốc. Kết bài kêu gọi inbox hoặc xem giá/tồn kho tại sieudidong.vn.",
  hashtags: "#SieuDiDong #QuyNhon #DienThoaiAndroid #SmartphoneNoiDia",
  folderOverrides: {},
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
  const postsPerDay = Math.min(10, Math.max(1, Number(s.postsPerDay || DEFAULT_SETTINGS.postsPerDay) || 3));
  const cooldownDays = Math.min(60, Math.max(0, Number(s.cooldownDays ?? DEFAULT_SETTINGS.cooldownDays) || 0));
  let timeSlots = Array.isArray(s.timeSlots)
    ? s.timeSlots.map((x) => clean(x, 20)).filter(Boolean)
    : String(s.timeSlots || "")
        .split(/[,;\n]+/)
        .map((x) => clean(x, 20))
        .filter(Boolean);
  if (!timeSlots.length) timeSlots = [...DEFAULT_SETTINGS.timeSlots];
  const folderOverrides = {};
  if (s.folderOverrides && typeof s.folderOverrides === "object") {
    for (const [k, v] of Object.entries(s.folderOverrides)) {
      const ck = clean(k, 120);
      const cv = clean(v, 300);
      if (ck && cv) folderOverrides[ck] = cv;
    }
  }
  return {
    rootFolder: clean(s.rootFolder, 300) || DEFAULT_SETTINGS.rootFolder,
    postsPerDay,
    timeSlots: timeSlots.slice(0, 10),
    cooldownDays,
    pageName: clean(s.pageName, 120) || DEFAULT_SETTINGS.pageName,
    hotline: clean(s.hotline, 60) || DEFAULT_SETTINGS.hotline,
    address: clean(s.address, 140) || DEFAULT_SETTINGS.address,
    websiteUrl: clean(s.websiteUrl, 200) || DEFAULT_SETTINGS.websiteUrl,
    stylePrompt: clean(s.stylePrompt, 1500) || DEFAULT_SETTINGS.stylePrompt,
    hashtags: clean(s.hashtags, 400) || DEFAULT_SETTINGS.hashtags,
    folderOverrides,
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
    errorNote: clean(x.errorNote, 400),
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

async function writeJson(key, value) {
  await redisCommand(["SET", key, JSON.stringify(value)]);
}

function buildFallbackCaption(item, settings) {
  const isUsed = item.sourceType === "used" || /like new|máy cũ/i.test(item.modelName);
  const tag = isUsed ? "MÁY LƯỚT ĐẸP" : "SẴN HÀNG TẠI SHOP";
  const lines = [
    `🔥 ${item.modelName.toUpperCase()} — ${tag}!`,
    "",
    `💰 Giá bán: ${item.priceText || "Liên hệ shop"}`,
    item.variantSummary ? `📱 Phiên bản sẵn có: ${item.variantSummary}` : "",
    item.stockQty > 0 ? `✅ Tình trạng: Đang có sẵn tại ${settings.pageName} (${settings.address})` : "",
    "",
    `👉 Hỗ trợ trả góp nhanh gọn · Cài sẵn CH Play & tối ưu thông báo trước khi giao · Ship toàn quốc.`,
    `🌐 Xem giá & tồn kho cập nhật trực tiếp: ${settings.websiteUrl}`,
    `📞 Hotline / Zalo: ${settings.hotline}`,
    "",
    settings.hashtags
  ];
  return lines.filter((l, i, arr) => l !== "" || (i > 0 && arr[i - 1] !== "")).join("\n").trim();
}

const ANGLES = [
  "nhấn mạnh hiệu năng mạnh mẽ, pin trâu và trải nghiệm thực tế mượt mà",
  "nhấn mạnh mức giá cực tốt so với cấu hình, sẵn hàng giao ngay tại Quy Nhơn",
  "mở đầu bằng câu hỏi gần gũi đánh trúng nhu cầu người tìm máy Android ngon trong tầm giá",
  "nhấn mạnh sự yên tâm khi mua tại Siêu Di Động: test kỹ, bảo hành rõ ràng, hỗ trợ phần mềm & trả góp"
];

async function generateAiCaption(item, settings) {
  const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
  if (!apiKey) {
    return { caption: buildFallbackCaption(item, settings), model: "template-fallback" };
  }

  const angle = ANGLES[(Number(item.variationCount || 0) + Math.floor(Math.random() * ANGLES.length)) % ANGLES.length];
  const prompt = [
    `Bạn là chuyên viên viết bài bán hàng Fanpage Facebook cho cửa hàng "${settings.pageName}" tại ${settings.address}.`,
    `PHONG CÁCH SHOP YÊU CẦU: ${settings.stylePrompt}`,
    `GÓC TIẾP CẬN LẦN NÀY (để không trùng các bài trước): ${angle}.`,
    "",
    "DỮ LIỆU SẢN PHẨM THỰC TẾ (BẮT BUỘC CHÍNH XÁC 100%, KHÔNG BỊA GIÁ/THÔNG SỐ):",
    `- Tên máy: ${item.modelName}`,
    `- Loại hàng: ${item.sourceType === "used" ? "Máy cũ / Like New" : "Máy mới / Sẵn kho"}`,
    `- Giá bán công khai: ${item.priceText || "Liên hệ"}`,
    item.variantSummary ? `- Phiên bản / Màu / Tình trạng đang có: ${item.variantSummary}` : "",
    `- Tồn kho hiện tại: ${item.stockQty > 0 ? `Đang có sẵn (${item.stockQty} máy)` : "Liên hệ"}`,
    `- Website xem tồn kho & giá: ${settings.websiteUrl}`,
    `- Hotline / Zalo: ${settings.hotline}`,
    `- Hashtags cuối bài: ${settings.hashtags}`,
    "",
    "YÊU CẦU ĐẦU RA:",
    "- Viết duy nhất 1 bài đăng Facebook hoàn chỉnh bằng tiếng Việt tự nhiên (110–190 từ), chia đoạn thoáng dễ đọc trên điện thoại.",
    "- Có tiêu đề mở đầu thu hút (in hoa nhẹ + 1 icon phù hợp), 3–4 gạch đầu dòng súc tích, lời kêu gọi inbox/truy cập sieudidong.vn và dòng hashtag cuối bài.",
    "- TUYỆT ĐỐI không viết lời dẫn kiểu 'Dưới đây là bài viết...', không dùng markdown **sao đậm**, trả thẳng nội dung đăng được ngay lên Facebook."
  ]
    .filter(Boolean)
    .join("\n");

  const models = ["gemini-2.5-flash", "gemini-2.0-flash", "gemini-2.5-flash-lite"];
  for (const model of models) {
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: AbortSignal.timeout(14000),
          body: JSON.stringify({
            contents: [{ role: "user", parts: [{ text: prompt }] }],
            generationConfig: { temperature: 0.85, maxOutputTokens: 700 }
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
      if (text && text.length >= 40) {
        return { caption: clean(text, 3500), model };
      }
    } catch (_) {}
  }

  return { caption: buildFallbackCaption(item, settings), model: "template-fallback" };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, max-age=0");
  if (!(await isAdmin(req))) {
    return res.status(401).json({ error: "Chưa đăng nhập quản trị." });
  }

  const op = String(req.query?.fbOp || req.body?.fbOp || "state").trim();

  if (req.method === "GET" || op === "state") {
    const [rawSettings, rawQueue, rawHistory] = await Promise.all([
      readJson(SETTINGS_KEY, DEFAULT_SETTINGS),
      readJson(QUEUE_KEY, []),
      readJson(HISTORY_KEY, [])
    ]);
    return res.status(200).json({
      ok: true,
      settings: normalizeSettings(rawSettings),
      queue: (Array.isArray(rawQueue) ? rawQueue : []).map(normalizeQueueItem).slice(0, MAX_QUEUE),
      history: (Array.isArray(rawHistory) ? rawHistory : []).map(normalizeHistoryItem).slice(0, MAX_HISTORY)
    });
  }

  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (op === "save-settings") {
    const current = normalizeSettings(await readJson(SETTINGS_KEY, DEFAULT_SETTINGS));
    const merged = normalizeSettings({ ...current, ...(req.body?.settings || {}) });
    await writeJson(SETTINGS_KEY, merged);
    return res.status(200).json({ ok: true, settings: merged });
  }

  if (op === "save-queue") {
    const items = (Array.isArray(req.body?.queue) ? req.body.queue : [])
      .map(normalizeQueueItem)
      .slice(0, MAX_QUEUE);
    await writeJson(QUEUE_KEY, items);
    return res.status(200).json({ ok: true, queue: items });
  }

  if (op === "mark-posted") {
    const id = clean(req.body?.id, 100);
    const postUrl = clean(req.body?.postUrl, 500);
    if (!id) return res.status(400).json({ error: "Thiếu mã bài đăng." });

    const [rawQueue, rawHistory] = await Promise.all([readJson(QUEUE_KEY, []), readJson(HISTORY_KEY, [])]);
    const queue = (Array.isArray(rawQueue) ? rawQueue : []).map(normalizeQueueItem);
    const history = (Array.isArray(rawHistory) ? rawHistory : []).map(normalizeHistoryItem);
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
    const id = clean(req.body?.id, 100);
    const errorNote = clean(req.body?.errorNote, 400) || "Đăng thất bại";
    const rawQueue = await readJson(QUEUE_KEY, []);
    const nextQueue = (Array.isArray(rawQueue) ? rawQueue : [])
      .map(normalizeQueueItem)
      .map((item) => (item.id === id ? { ...item, status: "error", errorNote, updatedAt: new Date().toISOString() } : item));
    await writeJson(QUEUE_KEY, nextQueue);
    return res.status(200).json({ ok: true, queue: nextQueue });
  }

  if (op === "delete-history") {
    const id = clean(req.body?.id, 100);
    const rawHistory = await readJson(HISTORY_KEY, []);
    const nextHistory = (Array.isArray(rawHistory) ? rawHistory : [])
      .map(normalizeHistoryItem)
      .filter((h) => h.id !== id);
    await writeJson(HISTORY_KEY, nextHistory);
    return res.status(200).json({ ok: true, history: nextHistory });
  }

  if (op === "generate-caption") {
    const settings = normalizeSettings(await readJson(SETTINGS_KEY, DEFAULT_SETTINGS));
    const item = normalizeQueueItem(req.body?.item || {});
    if (!item.modelName) return res.status(400).json({ error: "Thiếu tên dòng máy." });
    const result = await generateAiCaption(item, settings);
    return res.status(200).json({ ok: true, caption: result.caption, model: result.model });
  }

  return res.status(400).json({ error: `Thao tác fbOp không hợp lệ: ${op}` });
}
