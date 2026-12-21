import { db, currentUser, mask, bad } from '../lib/core.js';

// Санал асуулга: дараагийн кино ямар домог байх вэ.
// GET  — сонголтууд, санал тоо, сүүлд санал өгсөн дугаарууд (нууцалсан), миний санал
// POST — { option } санал өгөх/солих, эсвэл { title } шинэ домог нэмээд түүнд санал өгөх
async function list(user) {
  const [{ data: opts, error: e1 }, { data: votes, error: e2 }] = await Promise.all([
    db.from('vote_options').select('id,title,note,sort,created_at').eq('hidden', false),
    db.from('votes').select('option_id,user_id,created_at,users(phone)').order('created_at', { ascending: false })
  ]);
  if (e1 || e2) throw e1 || e2;
  const byOpt = new Map();
  for (const v of votes || []) {
    const o = byOpt.get(v.option_id) || { count: 0, voters: [] };
    o.count++;
    if (o.voters.length < 4) o.voters.push(mask(v.users?.phone || ''));
    byOpt.set(v.option_id, o);
  }
  const options = (opts || []).map(o => ({ id: o.id, title: o.title, note: o.note, user: o.sort >= 100, ...(byOpt.get(o.id) || { count: 0, voters: [] }) }))
    .sort((a, b) => b.count - a.count || a.id - b.id);
  const mine = user ? (votes || []).find(v => v.user_id === user.id)?.option_id ?? null : null;
  return { options, total: (votes || []).length, mine, me: user ? mask(user.phone) : null };
}

export default async function handler(req, res) {
  try {
    const user = await currentUser(req);
    if (req.method === 'GET') return res.json(await list(user));
    if (req.method !== 'POST') return bad(res, 405, 'method');
    if (!user) return bad(res, 401, 'Санал өгөхийн тулд нэвтэрнэ үү.');
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    let optionId = Number(body.option) || null;

    if (!optionId && body.title) {
      const title = String(body.title).replace(/\s+/g, ' ').trim();
      if (title.length < 2 || title.length > 60) return bad(res, 400, 'Нэр 2–60 тэмдэгт байна.');
      if (/https?:|www\.|<|>/i.test(title)) return bad(res, 400, 'Холбоос оруулах боломжгүй.');
      const { data: same } = await db.from('vote_options').select('id,hidden').ilike('title', title.replace(/[%_]/g, '\\$&')).maybeSingle();
      if (same) {
        if (same.hidden) return bad(res, 400, 'Энэ саналыг нэмэх боломжгүй.');
        optionId = same.id;
      } else {
        const { count } = await db.from('vote_options').select('id', { count: 'exact', head: true }).eq('created_by', user.id);
        if ((count || 0) >= 3) return bad(res, 429, 'Нэг хүн 3 хүртэл шинэ санал нэмнэ.');
        const { data: ins, error } = await db.from('vote_options').insert({ title, created_by: user.id }).select('id').single();
        if (error) return bad(res, 400, 'Нэмж чадсангүй. Дахин оролдоно уу.');
        optionId = ins.id;
      }
    }
    if (!optionId) return bad(res, 400, 'Сонголтоо хийнэ үү.');
    const { data: opt } = await db.from('vote_options').select('id').eq('id', optionId).eq('hidden', false).maybeSingle();
    if (!opt) return bad(res, 404, 'Сонголт олдсонгүй.');
    const { error } = await db.from('votes').upsert({ user_id: user.id, option_id: optionId, created_at: new Date().toISOString() });
    if (error) return bad(res, 500, 'Санал хадгалж чадсангүй.');
    res.json(await list(user));
  } catch (e) {
    console.error('vote', e);
    bad(res, 500, 'db');
  }
}
