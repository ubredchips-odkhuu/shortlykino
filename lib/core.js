// Серверийн нийтлэг туслах функцууд. Түлхүүрүүд зөвхөн Vercel-ийн Environment Variables-аас уншигдана.
import { createClient } from '@supabase/supabase-js';
import crypto from 'node:crypto';

// Supabase клиентийг анх хэрэгтэй үед үүсгэнэ (түлхүүр тохируулаагүй бол алдааг тухайн хүсэлтэд л буцаана)
let _db;
const client = () => _db || (_db = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false }
}));
export const db = new Proxy({}, { get: (_, k) => { const c = client(); const v = c[k]; return typeof v === 'function' ? v.bind(c) : v; } });

const VERIFY = 'https://api.verify.mn';

// Багцын үнэ серверт тогтоогдоно (хөтчөөс ирсэн үнэд итгэхгүй)
export const PLANS = {
  w: { title: '7 хоног', price: 9900, days: 7 },
  m: { title: '1 сар', price: 24900, days: 30 }
};

export const SESSION_DAYS = 90;
export const MAX_DEVICES = 3;
const COOKIE = 'sk_session';

export const sha256 = s => crypto.createHash('sha256').update(s).digest('hex');
export const mask = p => (p ? p.slice(0, 2) + '••••' + p.slice(-2) : '');

export async function verifyApi(path, { method = 'GET', body, headers = {} } = {}) {
  const r = await fetch(VERIFY + path, {
    method,
    headers: {
      Authorization: `Bearer ${process.env.VERIFY_API_KEY}`,
      'Content-Type': 'application/json',
      ...headers
    },
    body: body ? JSON.stringify(body) : undefined
  });
  let data = null;
  try { data = await r.json(); } catch {}
  return { status: r.status, data };
}

export function clientIp(req) {
  return (req.headers['x-forwarded-for'] || '').split(',')[0].trim() || req.socket?.remoteAddress || '';
}

function readCookie(req, name) {
  const m = (req.headers.cookie || '').match(new RegExp('(?:^|;\\s*)' + name + '=([^;]+)'));
  return m ? decodeURIComponent(m[1]) : null;
}

export function setSessionCookie(res, token) {
  res.setHeader('Set-Cookie',
    `${COOKIE}=${token}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${SESSION_DAYS * 86400}`);
}
export function clearSessionCookie(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`);
}

// Нэвтэрсэн хэрэглэгчийг cookie-оос олох. Хүчинтэй бол хугацааг 90 хоног болгож сунгана.
export async function currentUser(req) {
  const token = readCookie(req, COOKIE);
  if (!token) return null;
  const h = sha256(token);
  const { data: s } = await db.from('sessions').select('user_id, expires_at').eq('token_hash', h).maybeSingle();
  if (!s || new Date(s.expires_at) < new Date()) return null;
  const { data: u } = await db.from('users').select('*').eq('id', s.user_id).maybeSingle();
  if (!u) return null;
  const exp = new Date(Date.now() + SESSION_DAYS * 864e5).toISOString();
  await db.from('sessions').update({ last_seen: new Date().toISOString(), expires_at: exp }).eq('token_hash', h);
  return u;
}

// Шинэ төхөөрөмжийн сесс үүсгэж, 3-аас олон бол хамгийн удаан ашиглаагүйг гаргана.
export async function createSession(res, userId, userAgent) {
  const token = crypto.randomBytes(32).toString('base64url');
  await db.from('sessions').insert({
    token_hash: sha256(token), user_id: userId, user_agent: (userAgent || '').slice(0, 200),
    expires_at: new Date(Date.now() + SESSION_DAYS * 864e5).toISOString()
  });
  const { data: all } = await db.from('sessions').select('token_hash').eq('user_id', userId)
    .order('last_seen', { ascending: false });
  const extra = (all || []).slice(MAX_DEVICES).map(x => x.token_hash);
  if (extra.length) await db.from('sessions').delete().in('token_hash', extra);
  setSessionCookie(res, token);
}

// Хэрэглэгч киног үзэх эрхтэй эсэх
export async function entitlements(user) {
  if (!user) return { owned: [], pre: [], planUntil: null };
  const { data } = await db.from('orders').select('kind,item_id').eq('user_id', user.id).eq('status', 'paid');
  const owned = [...new Set((data || []).filter(o => o.kind === 'film').map(o => o.item_id))];
  const pre = [...new Set((data || []).filter(o => o.kind === 'pre').map(o => o.item_id))];
  const planUntil = user.plan_until && new Date(user.plan_until) > new Date() ? user.plan_until : null;
  return { owned, pre, planUntil };
}

export function canWatch(film, ent, part) {
  if (part <= (film.free_parts || 0)) return true;
  if (ent.planUntil) return true;
  if (ent.owned.includes(film.id)) return true;
  // урьдчилан захиалсан кино гарсан өдрөөс нээгдэнэ
  if (film.status === 'live' && ent.pre.includes(film.id)) return true;
  return false;
}

// Төлбөр төлөгдсөн захиалгыг нэг удаа биелүүлнэ
export async function fulfill(order) {
  const { data: upd } = await db.from('orders')
    .update({ status: 'paid', paid_at: new Date().toISOString() })
    .eq('id', order.id).eq('status', 'pending').select().maybeSingle();
  if (!upd) return; // аль хэдийн биелсэн
  if (order.kind === 'plan') {
    const plan = PLANS[order.item_id];
    const { data: u } = await db.from('users').select('plan_until').eq('id', order.user_id).single();
    const base = u.plan_until && new Date(u.plan_until) > new Date() ? new Date(u.plan_until) : new Date();
    await db.from('users').update({ plan_until: new Date(base.getTime() + plan.days * 864e5).toISOString() })
      .eq('id', order.user_id);
  }
}

// Захиалгын төлбөрийг Verify.mn-ээс шалгаж, төлөгдсөн бол биелүүлнэ
export async function refreshOrder(order) {
  if (order.status !== 'pending' || !order.invoice_id) return order.status;
  const { status, data } = await verifyApi(`/qpay/invoices/${encodeURIComponent(order.invoice_id)}`);
  if (status !== 200 || !data) return 'pending';
  if (data.status === 'PAID' && Number(data.amount) === order.amount) {
    await fulfill(order);
    return 'paid';
  }
  if (data.status === 'EXPIRED') {
    await db.from('orders').update({ status: 'expired' }).eq('id', order.id).eq('status', 'pending');
    return 'expired';
  }
  return 'pending';
}

export function bad(res, code, msg) {
  return res.status(code).json({ error: msg });
}
