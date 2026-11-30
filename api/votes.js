import { Redis } from '@upstash/redis';

// อ่าน KV_REST_API_URL / KV_REST_API_TOKEN (หรือ UPSTASH_REDIS_REST_*) ที่ Vercel ใส่ให้อัตโนมัติ
const redis = Redis.fromEnv();
const KEY = 'setlist:votes';

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  try {
    if (req.method === 'GET') {
      const all = (await redis.hgetall(KEY)) || {};
      const votes = Object.values(all).map(v => (typeof v === 'string' ? JSON.parse(v) : v));
      return res.status(200).json({ votes });
    }

    if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
      const name = String(b.name || '').trim().slice(0, 30);
      if (!name) return res.status(400).json({ ok: false, error: 'no name' });

      const scores = {};
      for (const k in b.scores || {}) {
        const i = Number(k), v = Number(b.scores[k]);
        if (Number.isInteger(i) && i >= 0 && i < 50 && v >= 1 && v <= 5) scores[i] = v;
      }

      // ชื่อเดิม (ไม่สนตัวพิมพ์เล็ก/ใหญ่) = เขียนทับของเดิม
      await redis.hset(KEY, {
        [name.toLowerCase()]: JSON.stringify({ name, scores, at: new Date().toISOString() }),
      });
      return res.status(200).json({ ok: true });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ ok: false });
  } catch (err) {
    return res.status(500).json({ ok: false, error: String(err) });
  }
}
