import crypto from 'node:crypto';
import { db, refreshOrder } from '../../lib/core.js';

// Verify.mn төлбөр орох үед GET хүсэлт илгээнэ. Гарын үсгийг шалгаад, нэхэмжлэхийг дахин шалгаж биелүүлнэ.
function validSignature(req) {
  const secret = process.env.VERIFY_CALLBACK_SECRET;
  const header = req.headers['x-verify-signature'] || '';
  const t = (header.match(/t=([^,]+)/) || [])[1];
  const s = (header.match(/s=([0-9a-f]{64})/) || [])[1];
  if (!secret || !t || !s) return false;
  if (Math.abs(Date.now() / 1000 - Number(t)) > 300) return false;
  const target = req.url; // зам ба query, задлахгүйгээр
  const expect = crypto.createHmac('sha256', secret).update(`${t}.${target}`).digest('hex');
  return crypto.timingSafeEqual(Buffer.from(expect), Buffer.from(s));
}

export default async function handler(req, res) {
  if (!validSignature(req)) return res.status(401).end();
  const { data: order } = await db.from('orders').select('*').eq('id', String(req.query.order || '')).maybeSingle();
  if (order) await refreshOrder(order); // callback-т итгэхгүй, Verify.mn-ээс дахин шалгана
  res.status(200).end();
}
