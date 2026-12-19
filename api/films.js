import { db, bad } from '../lib/core.js';

// Кинонуудын нийтийн мэдээлэл (видео ID-г гаргахгүй)
export default async function handler(req, res) {
  if (req.method !== 'GET') return bad(res, 405, 'method');
  const { data, error } = await db.from('films')
    .select('id,title,genre,description,length_text,credits,poster,status,release_text,price,pre_price,progress,stages,free_parts,parts,trailer,sort')
    .order('sort');
  if (error) return bad(res, 500, 'db');
  const films = data.map(({ parts, trailer, ...f }) => ({ ...f, has_trailer: !!trailer, part_count: Array.isArray(parts) ? parts.length : 0 }));
  res.setHeader('Cache-Control', 'public, s-maxage=60');
  res.json({ films });
}
