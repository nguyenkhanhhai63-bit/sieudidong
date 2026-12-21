import { readSeoSettings } from "../admin-api/seo-settings.js";

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "public, max-age=60, s-maxage=300, stale-while-revalidate=600");
  if (req.method !== "GET") return res.status(405).json({ error: "Method not allowed" });
  const settings = await readSeoSettings();
  return res.status(200).json({ ok: true, settings });
}
