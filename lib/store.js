// Talks to the Redis database that Vercel connects to this project.
const crypto = require('crypto');
// Vercel may put a prefix in front of these names, so match on how they end.
const find = re => process.env[Object.keys(process.env).find(k => re.test(k) && !/READ_ONLY/.test(k))];
const url = () => find(/(KV_REST_API|REDIS_REST)_URL$/);
const token = () => find(/(KV_REST_API|REDIS_REST)_TOKEN$/);
exports.ready = () => !!(url() && token() && (process.env.INBOX_PASSWORD || '').length >= 10);
exports.redis = async (...cmd) => {
  const r = await fetch(url(), { method: 'POST', headers: { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' }, body: JSON.stringify(cmd) });
  const j = await r.json();
  if (!r.ok || j.error) throw new Error('storage');
  return j.result;
};
const hash = s => crypto.createHash('sha256').update(String(s)).digest();
exports.same = (a, b) => crypto.timingSafeEqual(hash(a), hash(b));
const keyOf = (req, kind) => {
  const ip = req.headers['x-real-ip'] || String(req.headers['x-forwarded-for'] || '').split(',')[0] || 'unknown';
  return `limit:${kind}:` + hash(ip + process.env.INBOX_PASSWORD).toString('hex').slice(0, 24);
};
exports.isOver = async (req, kind, max) => Number(await exports.redis('GET', keyOf(req, kind))) > max;
// Counts calls per visitor per hour. Only a scrambled form of the address is kept, for one hour.
exports.tooMany = async (req, kind, max) => {
  const key = keyOf(req, kind);
  const n = await exports.redis('INCR', key);
  if (n === 1) await exports.redis('EXPIRE', key, 3600);
  return n > max;
};
