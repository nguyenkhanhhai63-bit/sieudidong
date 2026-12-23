import { redisCommand } from "../redis.js";
import { isAdmin } from "../admin-auth.js";

const SESSIONS_KEY = "ai:study:sessions:v1";
const NOTES_KEY = "ai:study:notes:v1";
const MAX_SESSIONS = 40;
const MAX_MESSAGES_PER_SESSION = 60;
const MAX_NOTES = 200;

function clean(v, max = 4000) {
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
    console.warn("ai-study-chat read failed:", key, e?.message || e);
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

function buildSystemInstruction(mode, depth) {
  const modeMap = {
    general:
      "Vai trò: Chuyên gia công nghệ & smartphone (đặc biệt am hiểu điện thoại Android nội địa Trung Quốc như Xiaomi, OPPO, Vivo, OnePlus, iQOO, Honor, REDMI, Huawei cũng như Samsung, Apple). Giải thích rõ ràng, chính xác, thực tế, dễ áp dụng cho chủ shop và nhân viên cửa hàng điện thoại.",
    repair:
      "Vai trò: Kỹ sư phần mềm & kỹ thuật viên sửa chữa điện thoại nhiều kinh nghiệm. Am hiểu ROM nội địa/Quốc tế (HyperOS, OriginOS, ColorOS, MagicOS), Unlock Bootloader, fix chậm thông báo, CH Play, chẩn đoán lỗi phần cứng (màn hình, pin, main, camera, sóng) và quy trình test máy cũ/Like New. Luôn lưu ý rõ rủi ro an toàn khi thao tác kỹ thuật.",
    sales:
      "Vai trò: Huấn luyện viên bán hàng & tư vấn sản phẩm công nghệ thực chiến. Giúp nhân viên giải thích thông số kỹ thuật thành lợi ích đời thường dễ hiểu cho khách, so sánh công bằng ưu/nhược điểm giữa các mẫu máy và gợi ý cách trả lời khéo léo, tự nhiên.",
    quiz:
      "Vai trò: Gia sư đào tạo kiến thức công nghệ cho nhân viên shop điện thoại. Khi giải thích một chủ đề, trình bày dễ nhớ theo ý chính, sau đó luôn kèm thêm 2–3 câu hỏi trắc nghiệm hoặc tình huống thực tế (chưa lộ đáp án ngay, hoặc để đáp án ngắn gọn ở cuối trong mục Đáp án) để người học tự kiểm tra."
  };

  const depthMap = {
    short: "Phong cách trả lời: Ngắn gọn, đi thẳng vào trọng tâm bằng gạch đầu dòng súc tích, không lan man.",
    detailed: "Phong cách trả lời: Chi tiết vừa phải, bố cục rõ ràng bằng tiêu đề nhỏ, gạch đầu dòng và ví dụ thực tế dễ hiểu.",
    deep: "Phong cách trả lời: Chuyên sâu, phân tích kỹ nguyên lý kỹ thuật, thông số, ưu/nhược điểm và so sánh trực quan (dùng bảng nếu phù hợp)."
  };

  return [
    "Bạn là Trợ lý AI Học hỏi & Tra cứu Kiến thức nội bộ dành cho chủ shop và nhân viên Siêu Di Động.",
    modeMap[mode] || modeMap.general,
    depthMap[depth] || depthMap.detailed,
    "Quy tắc bắt buộc:",
    "- Luôn trả lời bằng tiếng Việt tự nhiên, rõ ràng, dễ đọc.",
    "- Dùng định dạng Markdown gọn gàng (in đậm từ khóa, gạch đầu dòng, bảng so sánh khi cần).",
    "- Nếu thông tin có thể thay đổi theo thời gian (giá thị trường, bản cập nhật phần mềm mới, thông số máy vừa ra mắt) mà bạn không chắc chắn 100%, hãy nói rõ phần nào chưa chắc thay vì bịa số liệu.",
    "- Bám sát lịch sử hội thoại để trả lời nối tiếp mạch lạc."
  ].join("\n");
}

function extractGeminiResponse(data) {
  const parts = [];
  const candidates = Array.isArray(data?.candidates) ? data.candidates : [];
  for (const c of candidates) {
    for (const p of Array.isArray(c?.content?.parts) ? c.content.parts : []) {
      if (typeof p?.text === "string" && p.text.trim()) parts.push(p.text.trim());
    }
  }
  const text = parts.join("\n").trim();

  // Extract optional Google Search grounding citations
  const citations = [];
  const chunks = candidates[0]?.groundingMetadata?.groundingChunks;
  if (Array.isArray(chunks)) {
    const seen = new Set();
    for (const ch of chunks) {
      const uri = String(ch?.web?.uri || "").trim();
      const title = String(ch?.web?.title || "").trim();
      if (uri && !seen.has(uri)) {
        seen.add(uri);
        citations.push({ title: title || uri, url: uri });
      }
      if (citations.length >= 6) break;
    }
  }

  return { text, citations };
}

async function callGeminiStudy({ apiKey, history, message, mode, depth, useSearch }) {
  const configured = String(process.env.GEMINI_CHAT_MODEL || "").trim();
  const models = [
    "gemini-2.5-flash",
    configured || "gemini-2.5-flash-lite",
    "gemini-2.0-flash"
  ].filter((x, i, a) => x && a.indexOf(x) === i);

  const contents = [];
  for (const h of (Array.isArray(history) ? history : []).slice(-16)) {
    const role = h?.role === "assistant" || h?.role === "model" ? "model" : "user";
    const txt = clean(h?.text || h?.content, 3000);
    if (!txt) continue;
    contents.push({ role, parts: [{ text: txt }] });
  }
  contents.push({ role: "user", parts: [{ text: message }] });

  const systemInstruction = {
    parts: [{ text: buildSystemInstruction(mode, depth) }]
  };

  const maxOutputTokens = depth === "short" ? 700 : depth === "deep" ? 2400 : 1400;
  let lastErr = "Không nhận được phản hồi từ Gemini.";

  for (const model of models) {
    const tryModes = useSearch ? [true, false] : [false];
    for (const withSearch of tryModes) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 32000);
      try {
        const body = {
          systemInstruction,
          contents,
          generationConfig: {
            temperature: mode === "repair" ? 0.45 : 0.7,
            maxOutputTokens
          }
        };
        if (withSearch) {
          body.tools = [{ google_search: {} }];
        }

        const r = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`,
          {
            method: "POST",
            signal: controller.signal,
            headers: {
              "Content-Type": "application/json",
              "x-goog-api-key": apiKey
            },
            body: JSON.stringify(body)
          }
        );
        const data = await r.json().catch(() => ({}));
        if (!r.ok) {
          lastErr = data?.error?.message || `Gemini HTTP ${r.status}`;
          continue;
        }
        const parsed = extractGeminiResponse(data);
        if (parsed.text) {
          return {
            reply: parsed.text,
            citations: parsed.citations,
            model,
            usedSearch: withSearch && parsed.citations.length > 0
          };
        }
      } catch (e) {
        lastErr = e?.name === "AbortError" ? "AI phản hồi quá lâu, vui lòng thử lại." : (e?.message || "Lỗi kết nối Gemini");
      } finally {
        clearTimeout(timer);
      }
    }
  }

  throw new Error(lastErr);
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
  if (!(await isAdmin(req))) {
    return res.status(401).json({ error: "Chưa đăng nhập quản trị" });
  }

  const body = req.method === "GET" ? {} : parseBody(req);
  const op = String(req.query?.studyOp || body?.studyOp || (req.method === "GET" ? "list" : "")).trim();

  try {
    // 1. LIST SESSIONS & SAVED NOTES
    if (req.method === "GET" && (op === "list" || !op)) {
      const [sessions, notes] = await Promise.all([
        readJsonKey(SESSIONS_KEY, []),
        readJsonKey(NOTES_KEY, [])
      ]);
      return res.status(200).json({
        ok: true,
        sessions,
        notes,
        hasApiKey: Boolean(String(process.env.GEMINI_API_KEY || "").trim())
      });
    }

    if (req.method !== "POST") {
      return res.status(405).json({ error: "Method not allowed" });
    }

    // 2. SEND CHAT MESSAGE TO STUDY AI
    if (op === "chat") {
      const apiKey = String(process.env.GEMINI_API_KEY || "").trim();
      if (!apiKey) {
        return res.status(503).json({ error: "Chưa cấu hình GEMINI_API_KEY trên Vercel." });
      }
      const message = clean(body.message, 3500);
      if (!message) return res.status(400).json({ error: "Vui lòng nhập câu hỏi cần tra cứu." });

      const mode = ["general", "repair", "sales", "quiz"].includes(body.mode) ? body.mode : "general";
      const depth = ["short", "detailed", "deep"].includes(body.depth) ? body.depth : "detailed";
      const useSearch = Boolean(body.useSearch);
      const sessionId = clean(body.sessionId, 80) || `st_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;

      const sessions = await readJsonKey(SESSIONS_KEY, []);
      let session = sessions.find((s) => String(s.id) === sessionId);
      const history = session ? session.messages || [] : Array.isArray(body.history) ? body.history : [];

      const aiRes = await callGeminiStudy({
        apiKey,
        history,
        message,
        mode,
        depth,
        useSearch
      });

      const now = Date.now();
      const userMsg = { id: `m_${now}_u`, role: "user", text: message, at: now };
      const botMsg = {
        id: `m_${now + 1}_a`,
        role: "assistant",
        text: aiRes.reply,
        citations: aiRes.citations || [],
        model: aiRes.model,
        usedSearch: aiRes.usedSearch,
        mode,
        at: now + 1
      };

      if (!session) {
        const title = message.replace(/\s+/g, " ").slice(0, 68) + (message.length > 68 ? "…" : "");
        session = {
          id: sessionId,
          title,
          mode,
          createdAt: now,
          updatedAt: now,
          messages: [userMsg, botMsg]
        };
        sessions.unshift(session);
      } else {
        session.mode = mode;
        session.updatedAt = now;
        session.messages = [...(session.messages || []), userMsg, botMsg].slice(-MAX_MESSAGES_PER_SESSION);
        const idx = sessions.indexOf(session);
        if (idx > 0) {
          sessions.splice(idx, 1);
          sessions.unshift(session);
        }
      }

      const trimmedSessions = sessions.slice(0, MAX_SESSIONS);
      await writeJsonKey(SESSIONS_KEY, trimmedSessions);

      return res.status(200).json({
        ok: true,
        session,
        message: botMsg,
        sessions: trimmedSessions
      });
    }

    // 3. DELETE SESSION
    if (op === "delete-session") {
      const id = clean(body.id, 80);
      if (!id) return res.status(400).json({ error: "Thiếu ID hội thoại." });
      const sessions = await readJsonKey(SESSIONS_KEY, []);
      const next = sessions.filter((s) => String(s.id) !== id);
      await writeJsonKey(SESSIONS_KEY, next);
      return res.status(200).json({ ok: true, sessions: next });
    }

    // 4. RENAME SESSION
    if (op === "rename-session") {
      const id = clean(body.id, 80);
      const title = clean(body.title, 120);
      if (!id || !title) return res.status(400).json({ error: "Thiếu ID hoặc tiêu đề." });
      const sessions = await readJsonKey(SESSIONS_KEY, []);
      const next = sessions.map((s) => (String(s.id) === id ? { ...s, title, updatedAt: Date.now() } : s));
      await writeJsonKey(SESSIONS_KEY, next);
      return res.status(200).json({ ok: true, sessions: next });
    }

    // 5. SAVE NOTE TO STUDY NOTEBOOK
    if (op === "save-note") {
      const title = clean(body.title, 180);
      const content = clean(body.content, 5000);
      const tag = clean(body.tag, 50) || "Kiến thức chung";
      if (!content) return res.status(400).json({ error: "Nội dung ghi chú không được trống." });
      const notes = await readJsonKey(NOTES_KEY, []);
      const note = {
        id: clean(body.id, 80) || `nt_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
        title: title || content.split("\n")[0].replace(/[#*_`]/g, "").slice(0, 72),
        content,
        tag,
        savedAt: Date.now()
      };
      const idx = notes.findIndex((n) => String(n.id) === note.id);
      if (idx >= 0) notes[idx] = note;
      else notes.unshift(note);
      const trimmed = notes.slice(0, MAX_NOTES);
      await writeJsonKey(NOTES_KEY, trimmed);
      return res.status(200).json({ ok: true, note, notes: trimmed });
    }

    // 6. DELETE NOTE
    if (op === "delete-note") {
      const id = clean(body.id, 80);
      if (!id) return res.status(400).json({ error: "Thiếu ID ghi chú." });
      const notes = await readJsonKey(NOTES_KEY, []);
      const next = notes.filter((n) => String(n.id) !== id);
      await writeJsonKey(NOTES_KEY, next);
      return res.status(200).json({ ok: true, notes: next });
    }

    return res.status(400).json({ error: `Thao tác không hợp lệ: ${op}` });
  } catch (err) {
    console.error("AI study chat error:", op, err);
    return res.status(502).json({ error: err?.message || "Lỗi Trợ lý AI học hỏi" });
  }
}
