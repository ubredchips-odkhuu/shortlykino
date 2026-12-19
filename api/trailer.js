import { db, sha256, bad } from '../lib/core.js';

// Трайлер бүх хүнд нээлттэй. films.trailer нь YouTube холбоос эсвэл Bunny видео ID байна.
export default async function handler(req, res) {
  const { data: f } = await db.from('films').select('trailer').eq('id', String(req.query.film || '')).maybeSingle();
  const t = (f?.trailer || '').trim();
  if (!t) return bad(res, 404, 'Трайлер удахгүй нэмэгдэнэ.');
  const yt = t.match(/(?:youtu\.be\/|v=|shorts\/|embed\/)([\w-]{11})/);
  if (yt) return res.json({ url: `https://www.youtube.com/embed/${yt[1]}?autoplay=1&rel=0&playsinline=1&origin=${encodeURIComponent(process.env.SITE_URL || 'https://shortlykino.mn')}` });
  if (!process.env.BUNNY_LIBRARY_ID || !process.env.BUNNY_TOKEN_KEY) return bad(res, 503, 'Трайлер удахгүй байршина.');
  const expires = Math.floor(Date.now() / 1000) + 7200;
  const token = sha256(process.env.BUNNY_TOKEN_KEY + t + expires);
  res.json({ url: `https://iframe.mediadelivery.net/embed/${process.env.BUNNY_LIBRARY_ID}/${encodeURIComponent(t)}?token=${token}&expires=${expires}&autoplay=true` });
}
