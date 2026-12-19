import crypto from 'node:crypto';
import { db, verifyApi, clientIp, bad } from '../../lib/core.js';

// Хязгаар: нэг дугаарт цагт 3, өдөрт 5; нэг IP-ээс өдөрт 10 оролдлого
const LIMITS = { phoneHour: 3, phoneDay: 5, ipDay: 10 };
const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const code = () => Array.from(crypto.randomBytes(4), b => ALPHA[b % ALPHA.length]).join('');

export default async function handler(req, res) {
  if (req.method !== 'POST') return bad(res, 405, 'method');
  const phone = String(req.body?.phone || '').replace(/\D/g, '').replace(/^(00976|976)/, '');
  if (!/^[6-9]\d{7}$/.test(phone)) return bad(res, 400, 'Утасны дугаар буруу байна');

  const ip = clientIp(req);
  const hourAgo = new Date(Date.now() - 3600e3).toISOString();
  const dayAgo = new Date(Date.now() - 86400e3).toISOString();
  const count = async (col, val, since) => (await db.from('verify_sessions')
    .select('id', { count: 'exact', head: true }).eq(col, val).gte('created_at', since)).count || 0;
  if (await count('phone', phone, hourAgo) >= LIMITS.phoneHour ||
      await count('phone', phone, dayAgo) >= LIMITS.phoneDay ||
      (ip && await count('ip', ip, dayAgo) >= LIMITS.ipDay)) {
    return bad(res, 429, 'Хэт олон оролдлого хийлээ. Түр хүлээгээд дахин оролдоно уу.');
  }

  for (let i = 0; i < 3; i++) {
    const { status, data } = await verifyApi('/sessions', { method: 'POST', body: { phone, text: code() } });
    if (status === 201 && data?.sessionId) {
      await db.from('verify_sessions').insert({ id: data.sessionId, phone, ip });
      return res.json({
        sessionId: data.sessionId, smsUri: data.smsUri, displayInstruction: data.displayInstruction,
        text: data.text, shortcode: data.shortcode, expiresAt: data.expiresAt
      });
    }
    if (status !== 409) {
      console.error('verify start', status, data);
      return bad(res, 502, 'Баталгаажуулалт эхлүүлж чадсангүй. Дахин оролдоно уу.');
    }
  }
  return bad(res, 502, 'Дахин оролдоно уу.');
}
