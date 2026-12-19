import { db, sha256, clearSessionCookie } from '../../lib/core.js';

export default async function handler(req, res) {
  const m = (req.headers.cookie || '').match(/(?:^|;\s*)sk_session=([^;]+)/);
  if (m) await db.from('sessions').delete().eq('token_hash', sha256(decodeURIComponent(m[1])));
  clearSessionCookie(res);
  res.json({ ok: true });
}
