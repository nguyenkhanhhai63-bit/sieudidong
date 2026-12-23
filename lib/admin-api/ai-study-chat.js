import { redisCommand } from "../redis.js";
import { isAdmin } from "../admin-auth.js";
import { inferKnowledgeTopic } from "../ai-knowledge-retrieval.js";

const SESSIONS_KEY = "ai:trainer:sessions:v1";
const KNOWLEDGE_KEY = "ai:knowledge:items:v1";
const MAX_SESSIONS = 30;
const MAX_MESSAGES = 50;
const MAX_KNOWLEDGE = 500;

function clean(v, max = 3000) {
  return String(v ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/\r\n?/g, "\n")
    .trim()
    .slice(0, max);
}

function parseBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string" && req.body.trim()) {
    try { return JSON.parse(req.body); } catch { return {}; }
  }
  return {};
}

async function readJsonKey(key, fallback = []) {
  try {
    const raw = await redisCommand(["GET", key]);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : fallback;
  } catch (e) {
    console.warn("ai-trainer read failed:", key, e?.message || e);
    return fallback;
  }
}

async function writeJsonKey(key, value) {
  const payload = JSON.stringify(value);
  let lastErr = null;
  for (let i = 0; i < 2; i++) {
    try {
      await redisCommand(["SET", key, payload]);
      return;
    } catch (e) {
      lastErr = e;
      if (i === 0) await new Promise((r) => setTimeout(r, 200));
    }
  }
  throw lastErr || new Error("Không lưu được dữ liệu vào Redis.");
}

function extractGeminiText(data) {
  const out = [];
  for (const c of Array.isArray(data?.candidates) ? data.candidates : []) {
    for (const p of Array.isArray(c?.content?.parts) ? c.content.parts : []) {
      if (typeof p?.text === "string" && p.text.trim()) out.push(p.text.trim());
    }
  }
  return out.join("\n").trim();
}

function parseTrainerResponse(rawText) {
  const fallback = { reply: clean(rawText, 3000) || "Đã ghi nhận thông tin anh vừa hướng dẫn.", proposals: [] };
  const s = String(rawText || "").trim();
  const jsonMatch = s.match(/\{[\s\S]*\}/);
  if (!jsonMatch) return fallback;
  try {
    const parsed = JSON.parse(jsonMatch[0]);
    const reply = clean(parsed.reply || parsed.message || "", 2500) || fallback.reply;
    const rawList = Array.isArray(parsed.proposals) ? parsed.proposals : [];
    const proposals = rawList
      .map((x) => {
        const question = clean(x?.question, 400);
        const answer = clean(x?.answer, 1800);
        if (!question || !answer) return null;
        return {
          question,
          answer,
          keywords: clean(x?.keywords, 300),
          reasoningHint: clean(x?.reasoningHint, 400),
          topic: clean(x?.topic, 80) || inferKnowledgeTopic({ question, answer })
        };
      })
      .filter(Boolean)
      .slice(0, 4);
    return { reply, proposals };
  } catch {
    return fallback;
  }
}

async function callGeminiTrainer({ apiKey, history, message, existingKnowledge }) {
  const configured = String(process.env.GEMINI_CHAT_MODEL || "").trim();
  const models = [
    "gemini-2.5-flash",
    configured || "gemini-2.5-flash-lite",
    "gemini-2.0-flash"
  ].filter((x, i, a) => x && a.indexOf(x) === i);

  const existingSummary = (existingKnowledge || [])
    .filter((k) => k?.status === "answered" && k?.question)
    .slice(0, 25)
    .map((k, i) => `${i + 1}. [${k.topic || "Chung"}] ${String(k.question).slice(0, 90)}`)
    .join("\n");

  const systemText = [
    "Bạn là Trợ lý Huấn luyện AI nội bộ của cửa hàng điện thoại Siêu Di Động (Quy Nhơn, sieudidong.vn).",
    "Nhiệm vụ duy nhất của bạn: lắng nghe chủ shop nói/dạy các chính sách, kinh nghiệm tư vấn, cách trả lời khách hàng hoặc kiến thức sản phẩm, rồi tóm gọn thành các mục KIẾN THỨC CHUẨN để nạp cho chatbot bán hàng ngoài website tự suy luận trả lời khách.",
    "",
    "Danh sách 1 số kiến thức đang có trong kho (để tránh trùng lặp):",
    existingSummary || "(Kho đang trống)",
    "",
    "BẮT BUỘC trả về JSON hợp lệ theo đúng cấu trúc sau (không bọc markdown thừa nếu không cần):",
    "{",
    '  "reply": "Câu phản hồi ngắn gọn, tự nhiên bằng tiếng Việt xác nhận đã hiểu ý anh/chị dạy, hoặc hỏi thêm 1 ý ngắn nếu thông tin còn thiếu.",',
    '  "proposals": [',
    "    {",
    '      "question": "Tình huống / câu hỏi tiêu biểu mà khách hàng hay nhắn trên web",',
    '      "answer": "Kiến thức chuẩn, đầy đủ, trung thực để AI bán hàng đọc hiểu và tự suy luận trả lời tự nhiên (không viết theo kiểu mẫu tin nhắn cứng nhắc)",',
    '      "keywords": "từ khóa 1, từ khóa 2, từ khóa 3",',
    '      "reasoningHint": "Nguyên tắc áp dụng / lưu ý ngắn cho AI khi trả lời tình huống này",',
    '      "topic": "Chính sách | Bảo hành | Trả góp | Kỹ thuật & ROM | Tư vấn máy | Giao hàng & Đặt máy | Chung"',
    "    }",
    "  ]",
    "}",
    "",
    "Quy tắc:",
    "- Nếu chủ shop đang truyền đạt kiến thức / quy tắc / cách xử lý câu hỏi khách hàng -> tạo 1 đến 3 mục trong proposals rõ ràng, súc tích, bám sát 100% ý chủ shop (tuyệt đối không bịa thêm giá hay chính sách chủ shop không nói).",
    "- Nếu chủ shop chỉ đang chào hỏi hoặc hỏi cách dùng -> để proposals là mảng rỗng [] và trả lời ngắn gọn trong reply."
  ].join("\n");

  const contents = [];
  for (const h of (Array.isArray(history) ? history : []).slice(-12)) {
    const role = h?.role === "assistant" || h?.role === "model" ? "model" : "user";
    const txt = clean(h?.text || h?.content, 2000);
    if (!txt) continue;
    contents.push({ role, parts: [{ text: txt }] });
  }
  contents.push({ role: "user", parts: [{ text: message }] });

  let lastErr = "Không nhận được phản hồi từ Gemini.";
  for (const model of models) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 28000);
    try {
      const r = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
        {
          method: "POST",
          signal: controller.signal,
          headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": apiKey
          },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemText }] },
            contents,
            generationConfig: {
              temperature: 0.45,
              maxOutputTokens: 1400,
              responseMimeType: "application/json"
            }
          })
        }
      );
      const data = await r.json().catch(() => ({}));
      if (!r.ok) {
        lastErr = data?.error?.message || `Gemini HTTP ${r.status}`;
        continue;
      }
      const txt = extractGeminiText(data);
      if (txt) return { ...parseTrainerResponse(txt), model };
    } catch (e) {
      lastErr = e?.name === "AbortError" ? "AI phản hồi quá lâu, vui lòng thử lại." : (e?.message || "Lỗi kết nối Gemini");
    } finally {
      clearTimeout(timer);
    }
  }
  throw new Error(lastErr);
}

async function saveProposalsToKnowledge(proposals = []) {
  if (!Array.isArray(proposals) || !proposals.length) return [];
  const items = await readJsonKey(KNOWLEDGE_KEY, []);
  const now = new Date().toISOString();
  const saved = [];

  for (const p of proposals) {
    const question = clean(p?.question, 1200);
    const answer = clean(p?.answer, 2000);
    if (!question || !answer) continue;
    const normQ = question.toLowerCase().replace(/\s+/g, " ");
    const existingIdx = items.findIndex(
      (x) => String(x?.question || "").toLowerCase().replace(/\s+/g, " ") === normQ
    );
    const entry = {
      id: existingIdx >= 0 ? items[existingIdx].id : `k_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`,
      question,
      missing: "",
      answer,
      topic: clean(p?.topic, 80) || inferKnowledgeTopic({ question, answer }),
      keywords: clean(p?.keywords, 500),
      reasoningHint: clean(p?.reasoningHint, 600),
      count: existingIdx >= 0 ? Number(items[existingIdx].count || 1) : 1,
      firstAskedAt: existingIdx >= 0 ? items[existingIdx].firstAskedAt || now : now,
      lastAskedAt: now,
      status: "answered",
      source: "chat-trainer",
      updatedAt: now
    };
    if (existingIdx >= 0) items[existingIdx] = entry;
    else items.unshift(entry);
    saved.push(entry);
  }

  if (saved.length) {
    await writeJsonKey(KNOWLEDGE_KEY, items.slice(0, MAX_KNOWLEDGE));
  }
  return saved;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  if (!(await isAdmin(req))) {
    return res.status(401).json({ error: "Chưa đăng nhập quản trị" });
  }

  const body = req.method === "GET" ? {} : parseBody(req);
  const op = String(req.query?.studyOp || body?.studyOp || (req.method === "GET" ? "list" : "")).trim();

  try {
    if (req.method === "GET" && (op === "list" || !op)) {
      const [sessions, knowledge] = await Promise.all([
        readJsonKey(SESSIONS_KEY, []),
        readJsonKey(KNOWLEDGE_KEY, [])
      ]);
      const answeredCount = knowledge.filter((x) => x?.status === "answered" && x?.answer).length;
      const pendingCount = knowledge.filter((x) => x?.status === "pending").length;
      return res.status(200).json({
        ok: true,
        sessions,
        stats: { answeredCount, pendingCount, totalKnowledge: knowledge.length }
      });
    }

    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    if (op === "chat") {
      const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
      if (!apiKey) return res.status(503).json({ error: "Chưa cấu hình GEMINI_API_KEY trên Vercel." });

      const message = clean(body.message, 3000);
      if (!message) return res.status(400).json({ error: "Vui lòng nhập nội dung cần dạy cho AI." });

      const autoSave = Boolean(body.autoSave);
      const sessionId = clean(body.sessionId, 80) || `tr_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const [sessions, existingKnowledge] = await Promise.all([
        readJsonKey(SESSIONS_KEY, []),
        readJsonKey(KNOWLEDGE_KEY, [])
      ]);
      let session = sessions.find((s) => String(s.id) === sessionId);
      const history = session ? session.messages || [] : [];

      const aiRes = await callGeminiTrainer({ apiKey, history, message, existingKnowledge });
      let proposals = (aiRes.proposals || []).map((p, idx) => ({
        ...p,
        pid: `p_${Date.now().toString(36)}_${idx}`,
        saved: false
      }));

      if (autoSave && proposals.length) {
        await saveProposalsToKnowledge(proposals);
        proposals = proposals.map((p) => ({ ...p, saved: true }));
      }

      const now = Date.now();
      const userMsg = { id: `m_${now}_u`, role: "user", text: message, at: now };
      const botMsg = {
        id: `m_${now + 1}_a`,
        role: "assistant",
        text: aiRes.reply,
        proposals,
        model: aiRes.model,
        at: now + 1
      };

      if (!session) {
        const title = message.replace(/\s+/g, " ").slice(0, 64) + (message.length > 64 ? "…" : "");
        session = { id: sessionId, title, createdAt: now, updatedAt: now, messages: [userMsg, botMsg] };
        sessions.unshift(session);
      } else {
        session.updatedAt = now;
        session.messages = [...(session.messages || []), userMsg, botMsg].slice(-MAX_MESSAGES);
        const idx = sessions.indexOf(session);
        if (idx > 0) { sessions.splice(idx, 1); sessions.unshift(session); }
      }

      const trimmed = sessions.slice(0, MAX_SESSIONS);
      await writeJsonKey(SESSIONS_KEY, trimmed);

      const refreshedKnowledge = autoSave && proposals.length ? await readJsonKey(KNOWLEDGE_KEY, []) : existingKnowledge;
      return res.status(200).json({
        ok: true,
        session,
        message: botMsg,
        sessions: trimmed,
        stats: {
          answeredCount: refreshedKnowledge.filter((x) => x?.status === "answered" && x?.answer).length,
          pendingCount: refreshedKnowledge.filter((x) => x?.status === "pending").length,
          totalKnowledge: refreshedKnowledge.length
        }
      });
    }

    if (op === "apply-proposals") {
      const sessionId = clean(body.sessionId, 80);
      const messageId = clean(body.messageId, 80);
      const proposals = Array.isArray(body.proposals) ? body.proposals : [];
      if (!proposals.length) return res.status(400).json({ error: "Không có mục kiến thức nào để lưu." });

      const saved = await saveProposalsToKnowledge(proposals);
      const savedPids = new Set(proposals.map((p) => String(p.pid || "")).filter(Boolean));

      const sessions = await readJsonKey(SESSIONS_KEY, []);
      if (sessionId && messageId) {
        const sess = sessions.find((s) => String(s.id) === sessionId);
        const msg = sess?.messages?.find((m) => String(m.id) === messageId);
        if (msg && Array.isArray(msg.proposals)) {
          msg.proposals = msg.proposals.map((p) =>
            savedPids.has(String(p.pid || "")) ? { ...p, saved: true } : p
          );
          await writeJsonKey(SESSIONS_KEY, sessions);
        }
      }

      const knowledge = await readJsonKey(KNOWLEDGE_KEY, []);
      return res.status(200).json({
        ok: true,
        savedCount: saved.length,
        sessions,
        stats: {
          answeredCount: knowledge.filter((x) => x?.status === "answered" && x?.answer).length,
          pendingCount: knowledge.filter((x) => x?.status === "pending").length,
          totalKnowledge: knowledge.length
        }
      });
    }

    if (op === "delete-session") {
      const id = clean(body.id, 80);
      if (!id) return res.status(400).json({ error: "Thiếu ID phiên dạy AI." });
      const sessions = await readJsonKey(SESSIONS_KEY, []);
      const next = sessions.filter((s) => String(s.id) !== id);
      await writeJsonKey(SESSIONS_KEY, next);
      return res.status(200).json({ ok: true, sessions: next });
    }

    return res.status(400).json({ error: `Thao tác không hợp lệ: ${op}` });
  } catch (err) {
    console.error("AI trainer chat error:", op, err);
    return res.status(502).json({ error: err?.message || "Lỗi Trợ lý dạy AI" });
  }
}
