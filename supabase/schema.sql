-- Shortlykino.mn мэдээллийн сан
-- Supabase → SQL Editor → New query → энэ файлыг бүтнээр нь хуулж оруулаад Run дарна.

create table if not exists films (
  id text primary key,                 -- холбоосны нэр: shortlykino.mn/t/namjil
  title text not null,
  genre text,
  description text,
  length_text text,                    -- '12 мин 29 сек'
  credits text,
  poster text,                         -- '/poster.jpg' эсвэл бүтэн URL
  status text not null default 'soon', -- live | making | soon
  release_text text,                   -- '1-р сарын 15'
  price int not null default 0,        -- бүтэн кино, төгрөг
  pre_price int,                       -- урьдчилсан захиалгын үнэ
  progress int default 0,              -- бүтээлийн явц %
  stages jsonb default '[]',           -- [["Кино зохиол",true],...]
  free_parts int not null default 1,   -- үнэгүй хэсгийн тоо
  parts jsonb not null default '[]',   -- Bunny видео ID-ууд, хэсэг бүрээр
  trailer text, -- YouTube холбоос эсвэл Bunny видео ID
  sort int default 100,
  created_at timestamptz default now()
);

create table if not exists users (
  id uuid primary key default gen_random_uuid(),
  phone text unique not null,
  plan_until timestamptz,
  created_at timestamptz default now()
);

create table if not exists sessions (
  token_hash text primary key,
  user_id uuid not null references users(id) on delete cascade,
  user_agent text,
  created_at timestamptz default now(),
  last_seen timestamptz default now(),
  expires_at timestamptz not null
);
create index if not exists sessions_user on sessions(user_id);

create table if not exists verify_sessions (
  id text primary key,                 -- Verify.mn sessionId
  phone text not null,
  ip text,
  used boolean default false,
  created_at timestamptz default now()
);
create index if not exists verify_sessions_phone on verify_sessions(phone, created_at);
create index if not exists verify_sessions_ip on verify_sessions(ip, created_at);

create table if not exists orders (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references users(id) on delete cascade,
  kind text not null,                  -- film | pre | plan
  item_id text not null,               -- кино ID эсвэл багцын ID (w, m)
  amount int not null,
  status text not null default 'pending', -- pending | paid | expired
  invoice_id text,
  paid_at timestamptz,
  created_at timestamptz default now()
);
create index if not exists orders_user on orders(user_id, status);

-- Аюулгүй байдал: бүх хүснэгтэд RLS асаалттай, ямар ч policy байхгүй.
-- Иймд хөтчөөс шууд хандах боломжгүй; зөвхөн Vercel дээрх сервер (service_role түлхүүр) ханддаг.
alter table films enable row level security;
alter table users enable row level security;
alter table sessions enable row level security;
alter table verify_sessions enable row level security;
alter table orders enable row level security;

-- Эхний хоёр кино
insert into films (id,title,genre,description,length_text,credits,poster,status,price,free_parts,parts,sort)
values ('namjil','Хөхөө Намжил','Морин хуурын домог',
 'Эрт цагт Монголын зүүн хязгаарын адуучин хүү Намжил баруун хязгаарт цэргийн алба хааж, уянгалаг дуугаараа олныг байлдан дагуулж «Хөхөө Намжил» хэмээн алдаршина. Тэнд ноёны гүнжтэй сэтгэл холбож, түүнээс бэлэг болгон авсан далавчит Жонон хар мориороо шөнө бүр хайртдаа нисэн очих болно. Гэвч атаач ховч хүүхэн морины нууцыг олж мэдсэнээр Жонон хар үхэж, түүний дурсгалаас монголчуудын үүрдийн эгшиг болох морин хуур мэндэлнэ.',
 '12 мин 29 сек','Ардын домгоос сэдэвлэв. Кино зохиол, дууны үг, найруулга: Х.Одхүү','/poster.jpg','live',2900,1,
 '["BUNNY_VIDEO_ID_1","BUNNY_VIDEO_ID_2"]',1)
on conflict (id) do nothing;

insert into films (id,title,genre,status,release_text,price,pre_price,progress,stages,sort)
values ('bor','Болдоггүй бор өвгөн','Монгол ардын үлгэр','making','1-р сарын 15',2900,1900,40,
 '[["Кино зохиол",true],["Дүрс бүтээлт",false],["Дуу оруулга",false],["Хөгжим, эвлүүлэг",false]]',2)
on conflict (id) do nothing;
