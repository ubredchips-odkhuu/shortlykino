import { db, verifyApi, currentUser, entitlements, canWatch, PLANS, bad } from '../../lib/core.js';

// Захиалга үүсгэж QPay нэхэмжлэх гаргана. Үнийг зөвхөн серверт тооцно.
export default async function handler(req, res) {
  if (req.method !== 'POST') return bad(res, 405, 'method');
  const user = await currentUser(req);
  if (!user) return bad(res, 401, 'Нэвтэрнэ үү');

  const kind = String(req.body?.kind || '');
  const itemId = String(req.body?.id || '');
  let amount, description;

  if (kind === 'plan' && process.env.PLANS_ENABLED === '1') {
    const p = PLANS[itemId];
    if (!p) return bad(res, 400, 'Багц олдсонгүй');
    amount = p.price; description = `Shortlykino гишүүнчлэл ${p.title}`;
  } else if (kind === 'film' || kind === 'pre') {
    const { data: f } = await db.from('films').select('id,title,status,price,pre_price').eq('id', itemId).maybeSingle();
    if (!f) return bad(res, 400, 'Кино олдсонгүй');
    if (kind === 'film' && f.status !== 'live') return bad(res, 400, 'Кино хараахан гараагүй');
    if (kind === 'pre' && (f.status === 'live' || !f.pre_price)) return bad(res, 400, 'Урьдчилсан захиалга боломжгүй');
    const ent = await entitlements(user);
    if (kind === 'film' && canWatch({ ...f, free_parts: 0 }, ent, 99)) return bad(res, 409, 'Та энэ киног үзэх эрхтэй байна.');
    if (kind === 'pre' && (ent.pre.includes(f.id) || ent.planUntil)) return bad(res, 409, 'Та энэ киног аль хэдийн захиалсан эсвэл гишүүнчлэлтэй байна.');
    amount = kind === 'pre' ? f.pre_price : f.price;
    description = `Shortlykino ${kind === 'pre' ? 'урьдчилсан захиалга' : 'кино'}: ${f.title}`.slice(0, 100);
  } else return bad(res, 400, 'Төрөл буруу');

  const { data: order, error } = await db.from('orders')
    .insert({ user_id: user.id, kind, item_id: itemId, amount }).select().single();
  if (error) return bad(res, 500, 'db');

  const callbackUrl = `${process.env.SITE_URL}/api/pay/callback?order=${order.id}`;
  const { status, data } = await verifyApi('/qpay/invoices', {
    method: 'POST',
    headers: { 'Idempotency-Key': order.id },
    body: { amount, description, callbackUrl }
  });
  if (status !== 201 || !data?.invoiceId) {
    console.error('qpay create', status, data);
    await db.from('orders').update({ status: 'expired' }).eq('id', order.id);
    return bad(res, 502, 'Нэхэмжлэх үүсгэж чадсангүй. Дахин оролдоно уу.');
  }
  await db.from('orders').update({ invoice_id: data.invoiceId }).eq('id', order.id);
  res.json({ orderId: order.id, amount, description, qrImage: data.qrImage, urls: data.urls || [] });
}
