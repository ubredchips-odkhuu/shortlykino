import { db, currentUser, refreshOrder, bad } from '../../lib/core.js';

// Хөтөч 3 секунд тутам эсвэл «Төлбөр шалгах» дарахад дуудна
export default async function handler(req, res) {
  const user = await currentUser(req);
  if (!user) return bad(res, 401, 'Нэвтэрнэ үү');
  const { data: order } = await db.from('orders').select('*')
    .eq('id', String(req.query.order || '')).eq('user_id', user.id).maybeSingle();
  if (!order) return bad(res, 404, 'Захиалга олдсонгүй');
  res.json({ status: await refreshOrder(order), kind: order.kind, item: order.item_id });
}
