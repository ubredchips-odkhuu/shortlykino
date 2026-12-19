import { db, currentUser, entitlements, canWatch, sha256, mask, bad } from '../lib/core.js';

// Үзэх эрхтэй бол Bunny-ийн 2 цагийн хүчинтэй, гарын үсэгтэй тоглуулагчийн холбоос өгнө
export default async function handler(req, res) {
  const { data: film } = await db.from('films').select('*').eq('id', String(req.query.film || '')).maybeSingle();
  const part = Math.max(1, parseInt(req.query.part, 10) || 1);
  if (!film || film.status !== 'live') return bad(res, 404, 'Кино олдсонгүй');
  const videoId = (film.parts || [])[part - 1];
  if (!videoId) return bad(res, 404, 'Хэсэг олдсонгүй');
  if (!process.env.BUNNY_LIBRARY_ID || !process.env.BUNNY_TOKEN_KEY || videoId.startsWith('BUNNY_'))
    return bad(res, 503, 'Кино удахгүй байршина. Түр хүлээнэ үү.');

  const user = await currentUser(req);
  const ent = await entitlements(user);
  if (!canWatch(film, ent, part)) return bad(res, user ? 402 : 401, user ? 'Худалдан авна уу' : 'Нэвтэрнэ үү');

  const expires = Math.floor(Date.now() / 1000) + 7200;
  const token = sha256(process.env.BUNNY_TOKEN_KEY + videoId + expires);
  const url = `https://iframe.mediadelivery.net/embed/${process.env.BUNNY_LIBRARY_ID}/${videoId}` +
    `?token=${token}&expires=${expires}&autoplay=true&preload=true`;
  res.json({ url, watermark: user ? mask(user.phone) : '' });
}
