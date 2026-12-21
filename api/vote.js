import crypto from 'node:crypto';
import { db, currentUser, mask, bad, clientIp, sha256 } from '../lib/core.js';

// Санал асуулга: дараагийн кино ямар домог байх вэ.
// Жагсаалтад байгаа домогт санал өгөх — нэвтрэх шаардлагагүй (төхөөрөмж бүр 1 санал).
// Шинэ домог нэмэх — нэвтэрсэн (утас баталгаажуулсан) хэрэглэгч л нэмнэ.
// GET  — сонголтууд, санал тоо, санал өгсөн нэвтэрсэн хүмүүсийн нууцалсан дугаар, миний санал
// POST — { option } санал өгөх/солих, эсвэл { title } шинэ домог нэмээд түүнд санал өгөх
const VID = 'sk_vid';
const IP_DAY_LIMIT = 30;

function anonId(req, res) {
  const m = (req.headers.cookie || '').match(/(?:^|;\s*)sk_vid=([a-f0-9]{32})/);
  if (m) return m[1];
  const id = crypto.randomBytes(16).toString('hex');
  res.setHeader('Set-Cookie', `${VID}=${id}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${400 * 86400}`);
  return id;
}

async function list(user, keys) {
  const [{ data: opts, error: e1 }, { data: votes, error: e2 }] = await Promise.all([
    db.from('vote_options').select('id,title,note,sort,created_by,users(phone)').eq('hidden', false),
    db.from('votes').select('option_id,voter,user_id,created_at,users(phone)').order('created_at', { ascending: false })
  ]);
  if (e1 || e2) throw e1 || e2;
  const byOpt = new Map();
  for (const v of votes || []) {
    const o = byOpt.get(v.option_id) || { count: 0, voters: [] };
    o.count++;
    if (v.users?.phone && o.voters.length < 4) o.voters.push(mask(v.users.phone));
    byOpt.set(v.option_id, o);
  }
  const options = (opts || []).map(o => ({
    id: o.id, title: o.title, note: o.note, user: o.sort >= 100,
    by: o.sort >= 100 && o.users?.phone ? mask(o.users.phone) : null,
    ...(byOpt.get(o.id) || { count: 0, voters: [] })
  })).sort((a, b) => b.count - a.count || a.id - b.id);
  const mineVote = (votes || []).find(v => keys.includes(v.voter));
  return { options, total: (votes || []).length, mine: mineVote ? mineVote.option_id : null, me: user ? mask(user.phone) : null };
}

export default async function handler(req, res) {
  try {
    const user = await currentUser(req);
    const aid = anonId(req, res);
    const keys = user ? ['u:' + user.id, 'a:' + aid] : ['a:' + aid];
    if (req.method === 'GET') return res.json(await list(user, keys));
    if (req.method !== 'POST') return bad(res, 405, 'method');
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    let optionId = Number(body.option) || null;

    if (!optionId && body.title) {
      if (!user) return bad(res, 401, 'Шинэ домог нэмэхийн тулд нэвтэрнэ үү.');
      const title = String(body.title).replace(/\s+/g, ' ').trim();
      if (title.length < 2 || title.length > 60) return bad(res, 400, 'Нэр 2–60 тэмдэгт байна.');
      if (/https?:|www\.|<|>/i.test(title)) return bad(res, 400, 'Холбоос оруулах боломжгүй.');
      const { data: same } = await db.from('vote_options').select('id,hidden').ilike('title', title.replace(/[%_\\]/g, '\\$&')).maybeSingle();
      if (same) {
        if (same.hidden) return bad(res, 400, 'Энэ саналыг нэмэх боломжгүй.');
        optionId = same.id;
      } else {
        const { count } = await db.from('vote_options').select('id', { count: 'exact', head: true }).eq('created_by', user.id);
        if ((count || 0) >= 3) return bad(res, 429, 'Нэг хүн 3 хүртэл шинэ домог нэмнэ.');
        const { data: ins, error } = await db.from('vote_options').insert({ title, created_by: user.id }).select('id').single();
        if (error) return bad(res, 400, 'Нэмж чадсангүй. Дахин оролдоно уу.');
        optionId = ins.id;
      }
    }
    if (!optionId) return bad(res, 400, 'Сонголтоо хийнэ үү.');
    const { data: opt } = await db.from('vote_options').select('id').eq('id', optionId).eq('hidden', false).maybeSingle();
    if (!opt) return bad(res, 404, 'Сонголт олдсонгүй.');

    const voter = keys[0];
    const ipHash = sha256('vote:' + clientIp(req));
    if (!user) {
      const since = new Date(Date.now() - 864e5).toISOString();
      const { count } = await db.from('votes').select('voter', { count: 'exact', head: true })
        .eq('ip_hash', ipHash).gte('created_at', since).neq('voter', voter);
      if ((count || 0) >= IP_DAY_LIMIT) return bad(res, 429, 'Энэ сүлжээнээс хэт олон санал ирлээ. Маргааш дахин оролдоно уу.');
    }
    const { error } = await db.from('votes').upsert({ voter, user_id: user ? user.id : null, option_id: optionId, ip_hash: ipHash, created_at: new Date().toISOString() });
    if (error) return bad(res, 500, 'Санал хадгалж чадсангүй.');
    // Нэвтэрсэн хүн өмнө нь нэвтрэлгүй санал өгсөн бол давхардуулахгүй
    if (user) await db.from('votes').delete().eq('voter', 'a:' + aid);
    res.json(await list(user, keys));
  } catch (e) {
    console.error('vote', e);
    bad(res, 500, 'db');
  }
}
