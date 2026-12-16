export default function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");

  // Acknowledge deliveries from existing subscriptions without processing them.
  if (req.method === "POST") {
    return res.status(200).json({ ok: true, received: 0 });
  }

  return res.status(410).json({ error: "Facebook comment automation was removed." });
}
