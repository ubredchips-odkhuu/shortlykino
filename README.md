# Shortlykino.mn

Монгол домог, гайхалтай түүхийг AI технологиор кино болгон хүргэх вэб сайт.

## Бүтэц
- `index.html`, `app.js`: сайт (хөтөч)
- `api/`: сервер (Vercel Functions)
  - `auth/start`, `auth/status`, `auth/logout`: Verify.mn-ээр утсаар нэвтрэх
  - `pay/create`, `pay/check`, `pay/callback`: Verify.mn-ийн QPay төлбөр
  - `play`: Bunny Stream-ийн хамгаалалттай тоглуулагч
  - `films`, `me`: кинонууд, хэрэглэгчийн эрх
- `supabase/schema.sql`: мэдээллийн сан

## 1. Supabase
SQL Editor → New query → `supabase/schema.sql`-ийг бүтнээр нь хуулж оруулаад **Run**.

Кино нэмэх, засах: Table Editor → `films`. `parts` баганад Bunny видео ID-уудыг хэсэг бүрээр бичнэ: `["id1","id2"]`.

## 2. Vercel → Settings → Environment Variables

| Нэр | Хаанаас авах |
|---|---|
| `SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase → Project Settings → API keys → `service_role` (нууц!) |
| `VERIFY_API_KEY` | Verify.mn → Төсөл → API түлхүүр |
| `VERIFY_CALLBACK_SECRET` | Verify.mn → Төсөл → Холболт → Callback secret |
| `BUNNY_LIBRARY_ID` | Bunny → Stream → Library → API |
| `BUNNY_TOKEN_KEY` | Bunny → Stream → Library → Security → Token Authentication Key |
| `SITE_URL` | `https://shortlykino.mn` (туршилтын үед `https://...vercel.app`) |

Эдгээр түлхүүрийг кодонд, чатад хэзээ ч бичихгүй.

## 3. Bunny Stream
Library → Security: **Embed view token authentication** асаана, **Allowed domains**-д `shortlykino.mn` нэмнэ, **MediaCage Basic DRM** асаана.

## 4. Meta Pixel
`app.js`-ийн эхэнд `PIXEL_ID`-д дугаараа бичнэ.

## Аюулгүй байдал
- Үнэ, эрхийг зөвхөн сервер тооцно.
- Нэвтрэлт: хэрэглэгч Verify.mn руу SMS илгээж утсаа баталгаажуулна. Дугаарт цагт 3, өдөрт 5; IP-д өдөрт 10 оролдлого.
- Нэг төхөөрөмж 90 хоног нэвтэрсэн хэвээр, нэг бүртгэлд 3 төхөөрөмж.
- Төлбөрийн callback-ийн гарын үсгийг шалгаж, нэхэмжлэхийг Verify.mn-ээс дахин шалгана.
- Бүх хүснэгтэд RLS асаалттай, хөтчөөс шууд хандах боломжгүй.
