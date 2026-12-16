export default function handler(_req, res) {
  res.setHeader("Cache-Control", "no-store");
  return res.status(410).json({ error: "Đã gỡ tính năng tự động trả lời bình luận Facebook." });
}
