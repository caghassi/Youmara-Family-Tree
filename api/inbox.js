const { ready, redis, same, tooMany, isOver } = require('../lib/store');
module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  if (!ready()) return res.status(503).json({ ok: false, why: 'setup' });
  try {
    const b = req.body || {};
    if (await isOver(req, 'try', 20)) return res.status(429).json({ ok: false });
    if (!same(b.password || '', process.env.INBOX_PASSWORD)) { await tooMany(req, 'try', 20); return res.status(401).json({ ok: false }); }
    if (typeof b.remove === 'string') await redis('HDEL', 'names', b.remove);
    const items = (await redis('HVALS', 'names')).map(s => JSON.parse(s)).sort((x, y) => y.at.localeCompare(x.at));
    return res.status(200).json({ ok: true, items });
  } catch { return res.status(500).json({ ok: false }); }
};
