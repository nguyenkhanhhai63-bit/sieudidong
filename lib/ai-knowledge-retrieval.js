// Smart Vietnamese retrieval & relevance ranking for Shop-trained AI knowledge.
// Shared between live customer chat (lib/public-api/ai-chat.js) and Admin preview (lib/admin-api/ai-knowledge.js).

const STOP_WORDS = new Set([
  "la", "va", "cua", "cho", "voi", "thi", "ma", "nhu", "nay", "kia", "do",
  "co", "khong", "duoc", "khong", "ban", "minh", "shop", "ad", "em", "anh",
  "chi", "toi", "oi", "nha", "ne", "a", "ah", "uh", "vay", "sao", "the",
  "nao", "gi", "bao", "nhieu", "may", "con", "cai", "chut", "xiu", "nhe",
  "duoc", "khong", "bi", "bi", "bi", "hay", "hoac", "nhung", "tu", "den",
  "trong", "ngoai", "tren", "duoi", "ve", "lai", "ra", "vao", "di", "len"
]);

const ABBREV_MAP = [
  [/\b(ko|k|kh|hong|hk|k0)\b/g, " khong "],
  [/\b(dc|dk|đc)\b/g, " duoc "],
  [/\b(bh)\b/g, " bao hanh "],
  [/\b(tg)\b/g, " tra gop "],
  [/\b(ubl)\b/g, " unlock bootloader "],
  [/\b(qt)\b/g, " quoc te "],
  [/\b(tv)\b/g, " tieng viet "],
  [/\b(cccd|cmnd)\b/g, " can cuoc cong dan cccd "],
  [/\b(cod)\b/g, " cod thu ho thanh toan khi nhan hang "],
  [/\b(tr|cu)\b/g, " trieu "],
  [/\b(ib)\b/g, " inbox nhan tin "],
  [/\b(sz|size)\b/g, " kich thuoc "],
  [/\b(qn)\b/g, " quy nhon "],
  [/\b(ln)\b/g, " like new may cu "],
  [/\b(sim)\b/g, " sim song "],
  [/\b(ota)\b/g, " ota cap nhat phan mem "]
];

const SYNONYM_GROUPS = [
  ["tra gop", "gop", "lai suat", "lai", "tra truoc", "gop moi thang", "no xau", "duyet ho so", "can cuoc", "cccd", "tai chinh", "home credit", "fe credit", "hd saison", "mirae", "kredivo", "the tin dung"],
  ["bao hanh", "doi tra", "loi 1 doi 1", "bao test", "nguon", "man hinh", "main", "roi vo", "vao nuoc", "soc man", "chay man", "phan cung", "phan mem"],
  ["rom", "rom quoc te", "rom goc", "rom noi dia", "viet hoa", "tieng viet", "unlock bootloader", "bootloader", "unlock sim", "mo khoa mang", "ch play", "google", "thong bao", "tre thong bao", "cham thong bao", "ota", "cap nhat", "ha rom", "root", "ngan hang", "vneid"],
  ["ship", "giao hang", "van chuyen", "cod", "thu ho", "thanh toan", "chuyen khoan", "coc", "dat coc", "ship tinh", "toan quoc", "nhan hang"],
  ["thu cu", "doi moi", "len doi", "ban lai", "dinh gia", "bu tru", "trade in"],
  ["giam gia", "uu dai", "khuyen mai", "tang qua", "qua tang", "tang kem", "tet", "dip le", "sinh vien", "hoc sinh", "ho ngheo", "voucher", "combo", "mien phi"],
  ["may cu", "like new", "99", "da qua su dung", "zin", "nguyen ban", "pin bao nhieu", "ngoai hinh", "tray xuoc", "fullbox", "phu kien"],
  ["dia chi", "o dau", "chi nhanh", "cua hang", "gio mo cua", "may gio", "lam viec", "lien he", "zalo", "hotline", "so dien thoai"],
  ["sua chua", "thay pin", "ep kinh", "thay man", "dich vu", "mo khoa", "pha mat khau", "cuu may", "unbrick"],
  ["chup anh", "camera", "quay phim", "selfie", "zoom", "chan dung"],
  ["choi game", "hieu nang", "chip", "snapdragon", "dimensity", "fps", "lien quan", "pubg", "genshin", "nong may", "tan nhiet"],
  ["pin", "pin trau", "sac nhanh", "mah", "watt", "su dung lau"]
];

const MODEL_SUFFIXES = ["ultra", "pro max", "pro plus", "pro+", "pro", "max", "plus", "mini", "lite", "turbo", "fe", "se", "neo", "gt", "air", "fold", "flip", "ace"];

export function normVi(text = "") {
  let s = String(text ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase();
  for (const [re, rep] of ABBREV_MAP) s = s.replace(re, rep);
  return s.replace(/[^a-z0-9]+/g, " ").replace(/\s+/g, " ").trim();
}

function tokenize(normText = "") {
  return [...new Set(
    normText
      .split(/\s+/)
      .filter(w => w.length >= 2 && !STOP_WORDS.has(w))
  )];
}

function detectTopicClusters(normText = "") {
  const matched = [];
  for (let i = 0; i < SYNONYM_GROUPS.length; i++) {
    const group = SYNONYM_GROUPS[i];
    if (group.some(term => normText.includes(term))) matched.push(i);
  }
  return matched;
}

function extractModelNumbers(normText = "") {
  const nums = new Set();
  for (const m of normText.matchAll(/\b(?:iphone|xiaomi|redmi|poco|oneplus|oppo|vivo|iqoo|realme|honor|samsung|galaxy|pixel|nubia|ipad|pad|tab|note|k|ace|find|reno|turbo)\s*[a-z]{0,4}\s*\d{1,3}\b/g)) {
    nums.add(m[0].replace(/\s+/g, " ").trim());
  }
  return [...nums];
}

function extractSuffixes(normText = "") {
  return MODEL_SUFFIXES.filter(sf => new RegExp(`\\b${sf.replace(/\+/g, "\\+")}\\b`).test(normText));
}

export function inferKnowledgeTopic(item = {}) {
  const explicit = String(item?.topic || "").trim();
  if (explicit && explicit !== "Tự động") return explicit;
  const text = normVi(`${item.question || ""} ${item.keywords || ""} ${item.answer || ""}`);
  if (/\b(tra gop|lai suat|tra truoc|ho so|cccd|no xau|tai chinh)\b/.test(text)) return "Trả góp";
  if (/\b(bao hanh|doi tra|1 doi 1|man hinh|nguon|camera|phan cung)\b/.test(text)) return "Bảo hành";
  if (/\b(rom|bootloader|unlock|tieng viet|viet hoa|ch play|ota|thong bao|sua chua|thay pin|dich vu)\b/.test(text)) return "Dịch vụ & ROM";
  if (/\b(thu cu|doi moi|len doi|trade in|bu tru)\b/.test(text)) return "Thu cũ đổi mới";
  if (/\b(ship|van chuyen|giao hang|cod|thu ho|thanh toan|chuyen khoan|dat coc)\b/.test(text)) return "Vận chuyển";
  if (/\b(dia chi|gio mo cua|cua hang|chi nhanh|zalo|hotline|lien he)\b/.test(text)) return "Thông tin shop";
  return "Sản phẩm";
}

export function retrieveRelevantKnowledge(query = "", items = [], options = {}) {
  const limit = Math.max(1, Math.min(12, Number(options.limit || 8)));
  const minScore = Number(options.minScore ?? 2.2);
  const history = Array.isArray(options.history) ? options.history : [];
  const approved = (Array.isArray(items) ? items : [])
    .filter(x => x && x.status === "answered" && String(x.answer || "").trim());

  if (!approved.length) return [];

  const qNorm = normVi(query);
  const recentContext = history
    .slice(-4)
    .map(h => normVi(h?.text || h?.content || ""))
    .filter(Boolean)
    .join(" ");
  const qTokens = tokenize(qNorm);
  const ctxTokens = tokenize(recentContext).filter(t => !qTokens.includes(t));
  const qClusters = detectTopicClusters(qNorm);
  const ctxClusters = detectTopicClusters(recentContext);
  const qModels = extractModelNumbers(qNorm);
  const qSuffixes = extractSuffixes(qNorm);

  const scored = [];
  for (const item of approved) {
    const qField = normVi(item.question || "");
    const kwField = normVi(item.keywords || "");
    const ansField = normVi(item.answer || "");
    const hintField = normVi(item.reasoningHint || "");
    const topicField = normVi(inferKnowledgeTopic(item));
    const combined = `${qField} ${kwField} ${topicField} ${ansField} ${hintField}`.trim();
    if (!combined) continue;

    let score = 0;
    const matchedTerms = new Set();

    // 1. Direct phrase match (high signal)
    if (qNorm.length >= 6 && (qField.includes(qNorm) || qNorm.includes(qField) && qField.length >= 6)) {
      score += 8;
      matchedTerms.add("khớp chủ đề trực tiếp");
    }

    // 2. Explicit admin-configured keywords match (very high signal)
    if (kwField) {
      const kwList = String(item.keywords || "")
        .split(/[,;\n|]+/)
        .map(normVi)
        .filter(k => k.length >= 2);
      for (const kw of kwList) {
        if (qNorm.includes(kw)) {
          score += kw.includes(" ") ? 5.5 : 3.5;
          matchedTerms.add(kw);
        } else if (recentContext && recentContext.includes(kw)) {
          score += 1.4;
          matchedTerms.add(`ngữ cảnh:${kw}`);
        }
      }
    }

    // 3. Token matching with field weighting
    for (const tok of qTokens) {
      const inQ = qField.includes(tok);
      const inKw = kwField.includes(tok);
      const inAns = ansField.includes(tok);
      const inTopic = topicField.includes(tok);
      if (inQ || inKw || inAns || inTopic) {
        const lenBonus = tok.length >= 5 ? 1.35 : 1;
        if (inKw) score += 2.6 * lenBonus;
        else if (inQ) score += 2.2 * lenBonus;
        else if (inTopic) score += 1.6 * lenBonus;
        else if (inAns) score += 1.15 * lenBonus;
        matchedTerms.add(tok);
      }
    }

    // 4. Context carryover tokens (stronger boost for short elliptical follow-ups like "sinh viên thì sao?", "phí bao nhiêu?")
    const ctxWeight = qTokens.length <= 4 ? 1.65 : 0.85;
    for (const tok of ctxTokens) {
      if (qField.includes(tok) || kwField.includes(tok)) {
        score += ctxWeight;
        matchedTerms.add(`mạch:${tok}`);
      } else if (qTokens.length <= 4 && ansField.includes(tok)) {
        score += 0.9;
        matchedTerms.add(`mạch:${tok}`);
      }
    }

    // 5. Synonym / semantic topic cluster matching
    const itemClusters = detectTopicClusters(combined);
    let clusterHits = 0;
    for (const cid of qClusters) {
      if (itemClusters.includes(cid)) {
        clusterHits++;
        score += 2.6;
        // Extra bonus if specific synonyms from same cluster appear in both
        const group = SYNONYM_GROUPS[cid];
        const qSyns = group.filter(t => qNorm.includes(t));
        const itemSyns = group.filter(t => combined.includes(t));
        const shared = qSyns.filter(t => itemSyns.includes(t));
        if (shared.length) {
          score += Math.min(3, shared.length * 1.2);
          shared.slice(0, 2).forEach(t => matchedTerms.add(t));
        } else if (itemSyns.length) {
          matchedTerms.add(`cùng chủ đề (${itemSyns[0]})`);
        }
      }
    }
    if (!clusterHits && ctxClusters.length) {
      for (const cid of ctxClusters) {
        if (itemClusters.includes(cid)) {
          score += 1.2;
          matchedTerms.add("theo mạch hội thoại");
          break;
        }
      }
    }

    // 6. Model number & suffix guard (prevent Xiaomi 15 matching Xiaomi 15 Ultra wrongly)
    const itemModels = extractModelNumbers(`${qField} ${kwField}`);
    if (qModels.length && itemModels.length) {
      const exactModelHit = qModels.some(m => itemModels.includes(m));
      if (exactModelHit) {
        score += 4;
        const itemSuffixes = extractSuffixes(`${qField} ${kwField}`);
        if (qSuffixes.length && itemSuffixes.length) {
          const sameSuffix = qSuffixes.some(sf => itemSuffixes.includes(sf));
          if (!sameSuffix) score -= 3.5;
        } else if (qSuffixes.length !== itemSuffixes.length) {
          score -= 1.8;
        }
      } else {
        score -= 2.2;
      }
    }

    if (score >= minScore) {
      scored.push({
        item,
        topic: inferKnowledgeTopic(item),
        score: Math.round(score * 10) / 10,
        matchedTerms: [...matchedTerms].slice(0, 6)
      });
    }
  }

  scored.sort((a, b) => b.score - a.score || String(b.item.updatedAt || "").localeCompare(String(a.item.updatedAt || "")));
  return scored.slice(0, limit);
}

export function formatRetrievedKnowledgeForPrompt(matches = [], maxChars = 6500) {
  if (!Array.isArray(matches) || !matches.length) {
    return "Chưa tìm thấy mục kiến thức cụ thể nào khớp trực tiếp trong Kho kiến thức đã đào tạo.";
  }
  const lines = [];
  let total = 0;
  for (let i = 0; i < matches.length; i++) {
    const { item, topic } = matches[i];
    const parts = [
      `${i + 1}. [Chủ đề: ${topic}] Tình huống/Chủ đề: ${String(item.question || "").trim()}`,
      `   Kiến thức chuẩn của Shop: ${String(item.answer || "").trim()}`
    ];
    if (String(item.reasoningHint || "").trim()) {
      parts.push(`   Cách áp dụng/suy luận: ${String(item.reasoningHint).trim()}`);
    }
    const block = parts.join("\n");
    if (total + block.length > maxChars && lines.length > 0) break;
    lines.push(block);
    total += block.length + 1;
  }
  return lines.join("\n");
}
