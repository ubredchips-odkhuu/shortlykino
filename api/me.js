import { currentUser, entitlements, mask, bad } from '../lib/core.js';

export default async function handler(req, res) {
  if (req.method !== 'GET') return bad(res, 405, 'method');
  const user = await currentUser(req);
  if (!user) return res.json({ user: null });
  const ent = await entitlements(user);
  res.json({ user: { phone: mask(user.phone) }, ...ent });
}
