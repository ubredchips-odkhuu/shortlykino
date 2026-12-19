import { db, verifyApi, createSession, bad } from '../../lib/core.js';

// Хөтөч 3 секунд тутам дуудна. Баталгаажвал нэвтрүүлж cookie тавина.
export default async function handler(req, res) {
  if (req.method !== 'GET') return bad(res, 405, 'method');
  const id = String(req.query.id || '');
  const { data: vs } = await db.from('verify_sessions').select('*').eq('id', id).maybeSingle();
  if (!vs || vs.used) return bad(res, 404, 'Сесс олдсонгүй');

  const { status, data } = await verifyApi(`/sessions/${encodeURIComponent(id)}`);
  if (status !== 200) return res.json({ status: 'PENDING' });
  if (data.sessionStatus !== 'VERIFIED') return res.json({ status: data.sessionStatus });

  // Баталгаажсан дугаарыг серверээс давхар шалгана
  const ph = await verifyApi(`/sessions/${encodeURIComponent(id)}/phone`);
  if (ph.status !== 200 || String(ph.data?.phone).slice(-8) !== vs.phone) return bad(res, 403, 'Дугаар таарсангүй');

  // Нэг сессээр нэг л удаа нэвтэрнэ
  const { data: claimed } = await db.from('verify_sessions').update({ used: true })
    .eq('id', id).eq('used', false).select().maybeSingle();
  if (!claimed) return bad(res, 409, 'Аль хэдийн ашигласан');

  let { data: user } = await db.from('users').select('id').eq('phone', vs.phone).maybeSingle();
  if (!user) {
    const ins = await db.from('users').insert({ phone: vs.phone }).select('id').single();
    user = ins.data;
  }
  await createSession(res, user.id, req.headers['user-agent']);
  res.json({ status: 'VERIFIED' });
}
