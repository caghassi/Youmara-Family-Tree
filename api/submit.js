const crypto = require('crypto');
const { ready, redis, tooMany } = require('../lib/store');
const SITES = ['https://caghassi.github.io'];
const cut = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
module.exports = async (req, res) => {
  const from = req.headers.origin;
  if (SITES.includes(from)) { res.setHeader('Access-Control-Allow-Origin', from); res.setHeader('Vary', 'Origin'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type'); }
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method === 'GET') return res.status(200).json({ ready: ready() });
  if (req.method !== 'POST') return res.status(405).json({ ok: false });
  if (!ready()) return res.status(503).json({ ok: false });
  try {
    const b = req.body || {};
    if (b.trap) return res.status(200).json({ ok: true });
    const item = { id: crypto.randomUUID(), at: new Date().toISOString(), text: cut(b.text, 5000), name: cut(b.name, 120), reach: cut(b.reach, 160) };
    if (!item.text || !item.name) return res.status(400).json({ ok: false });
    if (await tooMany(req, 'send', 15)) return res.status(429).json({ ok: false, why: 'many' });
    if (await redis('HLEN', 'names') >= 2000) return res.status(503).json({ ok: false });
    await redis('HSET', 'names', item.id, JSON.stringify(item));
    return res.status(200).json({ ok: true });
  } catch { return res.status(500).json({ ok: false }); }
};
