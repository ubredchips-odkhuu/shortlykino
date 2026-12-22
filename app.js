// Shortlykino.mn — хөтчийн код. Бүх төлбөр, эрхийг сервер (api/) шалгана.
{
const PIXEL_ID = '993946659654823';
const PLANS = [
  { id: 'w', t: '7 хоног', price: 9900, per: '/7 хоног' },
  { id: 'm', t: '1 сар', price: 24900, per: '/сар', best: 1 }
];
const WTXT = 'Нэвтэрч ороход тусгай дугаарын мессежийн төлбөрт 150₮ эсвэл 150 нэгж таны утасны данснаас хасагдахыг анхаарна уу.';
const LEGAL = {
  terms: ['Үйлчилгээний нөхцөл', [['Бүртгэл', 'Утасны дугаараар нэг алхмаар бүртгүүлнэ. Дугаар бүртгэлгүй бол шинэ бүртгэл автоматаар үүснэ.'], ['Төхөөрөмж', 'Нэг бүртгэлээр 3 хүртэлх төхөөрөмжөөс үзнэ. Бүртгэлээ бусадтай хуваалцахыг хориглоно.'], ['Зохиогчийн эрх', 'Кинонуудыг бичиж авах, хуулбарлах, дахин түгээхийг хориглоно. Видео бүр үзэгчийн бүртгэлийн тэмдэгтэй.']]],
  privacy: ['Нууцлалын бодлого', [['Цуглуулах мэдээлэл', 'Зөвхөн утасны дугаар, худалдан авалтын түүх.'], ['Ашиглалт', 'Нэвтрэх, төлбөр баталгаажуулах, хугацаа дуусахыг сануулахад ашиглана. Гуравдагч этгээдэд худалдахгүй.']]],
  refund: ['Буцаалт ба төлбөрийн бодлого', [['Төлбөр', 'QPay болон банкны аппаар төлнө. Төлбөр баталгаажмагц эрх шууд нээгдэнэ.'], ['Нэвтрэх SMS', 'Утасны дугаараа баталгаажуулахдаа тусгай дугаарт 1 SMS илгээнэ. Үүний 150₮ эсвэл 150 нэгжийг таны үүрэн оператор утасны данс/тооцооноос суутгана. Нэвтэрсэн төхөөрөмж 90 хоног нэвтэрсэн хэвээр байна.'], ['Кино худалдан авалт', 'Кино бүрийг нэг удаа төлж авна, сар бүрийн төлбөргүй. Худалдаж авсан кино «Миний кино» хэсэгт хадгалагдаж, хүссэн үедээ дахин үзнэ.'], ['Буцаалт', 'Кино тоглохгүй, эрх нээгдэхгүй зэрэг техникийн асуудал гарвал төлснөөс хойш 7 хоногийн дотор 8500-5050 утас эсвэл shortlymn@gmail.com хаягаар хандана уу: буцаан олгох эсвэл эрхийг сэргээнэ. Давхар төлсөн дүнг буцаана.'], ['Урьдчилсан захиалга', 'Бүтээгдэж буй киног гарсны дараах үнээс хямд урьдчилан захиална. Төлбөрийг захиалах үед нэг удаа авна. Кино гарсан өдөр «Миний кино» хэсэгт автоматаар нээгдэнэ. Тов хугацаандаа гарахгүй бол хүсэлтээр төлбөрийг бүрэн буцаана.']]]
};
const COLORS = [['#0b0d24', '#3A6FCA'], ['#3b1f0e', '#e08a3c'], ['#123b4a', '#9fe3e0'], ['#1a1a1a', '#8a8fb0'], ['#2a1240', '#c07ad8']];

const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n || 0).toLocaleString('en-US') + '₮';
let films = [], me = { user: null, owned: [], pre: [], planUntil: null }, pending = null, timers = [];

async function api(path, opts = {}) {
  const r = await fetch(path, { credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, ...opts });
  let data = {}; try { data = await r.json(); } catch {}
  return { ok: r.ok, status: r.status, data };
}

// Meta Pixel
if (PIXEL_ID) {
  !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments) }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s) }(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
  fbq('init', PIXEL_ID); fbq('track', 'PageView');
}
const track = (ev, data) => { if (window.fbq) fbq('track', ev, data); };

const hasPlan = () => !!me.planUntil;
const canWatch = (f, part = 99) => part <= (f.free_parts || 0) || hasPlan() || me.owned.includes(f.id) || (f.status === 'live' && me.pre.includes(f.id));
const mask = p => p || '';

const poster = (f, i = 0) => f.poster ? `<img src="${esc(f.poster)}" alt="${esc(f.title)} постер" loading="lazy">` :
  `<svg viewBox="0 0 200 300" aria-hidden="true"><defs><linearGradient id="g${esc(f.id)}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${COLORS[i % 5][0]}"/><stop offset="1" stop-color="${COLORS[i % 5][1]}"/></linearGradient></defs><rect width="200" height="300" fill="url(#g${esc(f.id)})"/><circle cx="140" cy="90" r="38" fill="#fff" opacity=".18"/><circle cx="140" cy="90" r="20" fill="#fff" opacity=".35"/><path d="M0 230 Q60 205 110 222 T200 212 V300 H0Z" fill="#000" opacity=".35"/><text x="16" y="268" fill="#fff" font-family="Oswald,sans-serif" font-weight="700" font-size="${f.title.length > 12 ? 13 : 18}">${esc(f.title.length > 18 ? f.title.slice(0, 17) + '…' : f.title)}</text></svg>`;

function renderGrid() {
  $('#grid').innerHTML = films.map((f, i) => {
    const making = f.status === 'making', soon = f.status === 'soon';
    const badge = making ? `<span class="badge soon">🎬 Бүтээгдэж байна</span><span class="pbar"><i style="width:${Number(f.progress) || 0}%"></i></span>` :
      soon ? `<span class="badge soon">Удахгүй${f.release_text ? ' · ' + esc(f.release_text) : ''}</span>` : '<span class="badge">Шинэ</span>';
    const own = f.status === 'live' && canWatch(f) ? '<span class="own">Үзэх боломжтой</span>' : making && me.pre.includes(f.id) ? '<span class="own">Захиалсан</span>' : '';
    const sub = making ? ` · ${esc(f.release_text || '')}-нд · урьдчилсан захиалга ${fmt(f.pre_price)}` : soon ? '' : ` · ${fmt(f.price)}`;
    return `<button class="card" data-open="${esc(f.id)}"><div class="poster">${poster(f, i)}${badge}${own}</div><h3>${esc(f.title)}</h3><small>${esc(f.genre)}${sub}</small></button>`;
  }).join('');
}
function renderPlans() {
  const pl = $('#planList'); if (!pl) return; pl.innerHTML = PLANS.map(p => `<div class="plan${p.best ? ' best' : ''}"><h3>${p.t}${p.best ? ' · Хамгийн ашигтай' : ''}</h3><div class="p">${fmt(p.price)} <span>${p.per}</span></div><ul><li>Бүх кино</li><li>Шинэ кинонууд гарсан өдрөө</li><li>Автоматаар сунгагдахгүй</li></ul><button class="btn ${p.best ? 'pri' : 'sec'}" data-plan="${p.id}">${me.user ? 'Багц авах' : 'Нэвтэрч гишүүн болох'}</button></div>`).join('');
}
function renderMine() {
  const own = films.filter(f => f.status === 'live' && (hasPlan() || me.owned.includes(f.id) || me.pre.includes(f.id)));
  const pres = films.filter(f => f.status !== 'live' && me.pre.includes(f.id)).map(f => `<p>🎬 Урьдчилан захиалсан: «${esc(f.title)}» · ${esc(f.release_text || '')}-нд нээгдэнэ</p>`).join('');
  const plan = hasPlan() ? `<p>Гишүүнчлэл: ${new Date(me.planUntil).toLocaleDateString('mn-MN')} хүртэл</p>` : '';
  $('#mineBox').innerHTML = !me.user ? `<p>Худалдаж авсан кинонуудаа харахын тулд утасны дугаараараа нэвтэрнэ үү.</p><button class="btn pri" data-auth>Нэвтрэх</button>` :
    `<p>${esc(me.user.phone)} дугаартай бүртгэл</p>${plan}${pres}` + (own.length ? `<div class="grid">${own.map((f, i) => `<button class="card" data-open="${esc(f.id)}"><div class="poster">${poster(f, i)}</div><h3>${esc(f.title)}</h3><small>${f.part_count} хэсэг</small></button>`).join('')}</div>` : `<p>Та одоогоор кино худалдаж аваагүй байна.</p><a class="btn pri" href="#films">Кино сонгох</a>`);
  $('#authBtn').textContent = me.user ? 'Гарах' : 'Нэвтрэх'; const ln = $('#lnote'); if (ln) ln.hidden = !!me.user;
}
function renderTrailers() {
  $('#trList').innerHTML = films.map(f => `<button class="tr" data-trailer="${esc(f.id)}"><div class="th">${f.poster ? `<img src="${esc(f.poster)}" alt="" loading="lazy">` : ''}<span class="pl">${f.has_trailer ? '<b>▶</b>' : '<b class="off">Trailer удахгүй</b>'}</span></div><h3>${esc(f.title)} · trailer</h3><small>${esc(f.genre)}${f.status === 'making' ? ' · ' + esc(f.release_text || '') + '-нд гарна' : ''}</small></button>`).join('');
}
async function trailer(id) {
  const f = films.find(x => x.id === id); if (!f) return;
  if (!f.has_trailer) return toast('«' + f.title + '» киноны trailer удахгүй нэмэгдэнэ');
  const { ok, data } = await api('/api/trailer?film=' + encodeURIComponent(id));
  if (!ok) return toast(data.error || 'Trailer тоглуулж чадсангүй');
  track('ViewContent', { content_ids: [id], content_name: f.title + ' trailer' });
  const cta = f.status === 'live' ? (canWatch(f) ? `<button class="btn pri full" data-ep="${esc(id)}:1">▶ Кино үзэх</button>` : `<div class="acts" style="margin-top:14px"><button class="btn pri" data-ep="${esc(id)}:1">▶ 1-р хэсгийг үнэгүй үзэх</button><button class="btn sec" data-buy="${esc(id)}">Бүтэн кино · ${fmt(f.price)}</button></div>`)
    : f.pre_price && !me.pre.includes(id) && !hasPlan() ? `<button class="btn pri full" data-pre="${esc(id)}">Урьдчилан захиалах · ${fmt(f.pre_price)}</button>` : '';
  open(`<h2>${esc(f.title)} · trailer</h2><div class="player"><iframe src="${esc(data.url)}" title="${esc(f.title)} trailer" referrerpolicy="strict-origin-when-cross-origin" style="position:absolute;inset:0;width:100%;height:100%;border:0" allow="accelerometer;autoplay;clipboard-write;encrypted-media;gyroscope;picture-in-picture;web-share;fullscreen" allowfullscreen></iframe></div><div style="margin-top:14px">${cta}</div>`, true);
}
// Санал асуулга
let V = { options: [], total: 0, mine: null };
async function loadVotes() { const r = await api('/api/vote'); if (r.ok) { V = r.data; renderVotes(); } }
function renderVotes() {
  const box = $('#vlist'); if (!box) return;
  const max = Math.max(1, ...V.options.map(o => o.count));
  $('#vtot').textContent = V.total ? `Нийт ${V.total} санал` : 'Анхны саналыг та өгөөрэй!';
  box.innerHTML = V.options.map((o, i) => {
    const my = V.mine === o.id, pct = V.total ? Math.round(o.count / V.total * 100) : 0;
    const who = o.count ? `<div class="who">${o.voters.map(v => `<span>${esc(v)}</span>`).join('')}${o.count > o.voters.length ? `<span>${o.voters.length ? '+' : ''}${o.count - o.voters.length}${o.voters.length ? '' : ' хүн'}</span>` : ''} санал өгсөн</div>` : '';
    return `<div class="vo${my ? ' my' : ''}"><i class="fill" style="width:${Math.round(o.count / max * 100)}%"></i><span class="rk${i < 3 && o.count ? ' g' : ''}">${i + 1}</span><div><b>${esc(o.title)}</b>${o.note ? `<span class="nt">${esc(o.note)}</span>` : o.user ? `<span class="nt">Үзэгчийн санал${o.by ? ' · ' + esc(o.by) + ' санал болгосон' : ''}</span>` : ''}${who}</div><div class="r"><span class="c">${o.count}<small>санал · ${pct}%</small></span><button class="vb${my ? ' on' : ''}" data-vote="${o.id}">${my ? '✓ Таны санал' : 'Санал өгөх'}</button></div></div>`;
  }).join('');
}
async function sendVote(body) {
  const r = await api('/api/vote', { method: 'POST', body: JSON.stringify(body) });
  if (r.status === 401) { pending = { vote: body }; return auth(); }
  if (!r.ok) return toast(r.data.error || 'Алдаа гарлаа');
  V = r.data; renderVotes(); toast('Баярлалаа! Таны санал бүртгэгдлээ');
  if (window.fbq) fbq('trackCustom', 'Vote');
}

function all() { renderGrid(); renderTrailers(); renderPlans(); renderMine(); }

const ov = $('#ov'), dlg = $('#dlg');
function stopTimers() { timers.forEach(clearInterval); timers = []; }
function open(html, wide) { stopTimers(); dlg.className = 'dlg' + (wide ? ' wide' : ''); dlg.innerHTML = '<button class="x" aria-label="Хаах" data-close>×</button>' + html; ov.classList.add('on'); const i = dlg.querySelector('input'); i && i.focus(); }
function close() { stopTimers(); ov.classList.remove('on'); dlg.innerHTML = ''; }
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toast.h); toast.h = setTimeout(() => t.classList.remove('on'), 2800); }
const warn = `<div class="smsbox"><b>📱 Нууц үггүй, нэг SMS-ээр нэвтэрнэ. SMS-ийн тусгай дугаарын үнэ 150₮. Нэвтэрсэн төхөөрөмжөөсөө дахин ороход SMS илгээх шаардлагагүй.</b><br>SMS-ийн 150₮ (эсвэл 150 нэгж)-ийг таны үүрэн оператор утасны данс/тооцооноос суутгана. Гарах товч дарсан, хөтчийн түүхээ цэвэрлэсэн эсвэл 90 хоног ороогүй тохиолдолд л дахин SMS шаардлагатай.</div>`;

function detail(id) {
  const f = films.find(x => x.id === id); if (!f) return;
  const i = films.indexOf(f);
  if (f.status === 'making') return making(f, i);
  if (f.status === 'soon') return open(`<div class="det"><div class="poster">${poster(f, i)}</div><div><span class="tag">Удахгүй</span><h2>${esc(f.title)}</h2><p>${esc(f.genre)}</p><p>${f.release_text ? esc(f.release_text) + '-нд' : 'Удахгүй'} нэмэгдэнэ. </p></div></div>`, true);
  const ok = canWatch(f);
  track('ViewContent', { content_ids: [id], content_name: f.title, value: f.price, currency: 'MNT' });
  const parts = Array.from({ length: f.part_count || 1 }, (_, k) => { const n = k + 1, o = ok || n <= f.free_parts; return `<li><button data-ep="${esc(id)}:${n}"><span>${n}-р хэсэг</span><span>${o ? (n <= f.free_parts && !ok ? 'Үнэгүй ▶' : '▶ Үзэх') : '🔒'}</span></button></li>`; }).join('');
  const free = f.free_parts && !ok ? `<button class="btn sec full" style="margin-top:8px" data-ep="${esc(id)}:1">▶ 1-р хэсэг үнэгүй</button>` : '';
  open(`<div class="dtop"><div class="poster">${poster(f, i)}</div><div class="dbuy"><span class="tag">${esc(f.genre)}</span><h2>${esc(f.title)}</h2><p class="dmeta">${esc(f.length_text)} · ${f.part_count} хэсэг · Монгол хэлээр</p>
  ${ok ? `<p><b style="color:var(--ok)">✓ Та энэ киног үзэх эрхтэй</b></p><button class="btn pri full" data-ep="${esc(id)}:1">▶ Үзэх</button>` : `<div class="dprice"><span>Бүтэн кино</span><b>${fmt(f.price)}</b></div><button class="btn pri full" data-buy="${esc(id)}">Худалдаж авах</button>${free}`}</div></div>
  <div class="dbody"><p>${esc(f.description)}</p><p style="font-size:14px">${esc(f.credits)}</p>
  ${ok ? '' : `<div class="terms"><b>Юу авах вэ?</b><ul><li><b>Нэг удаа</b> төлнө, сар бүрийн төлбөргүй.</li><li>Бүх ${f.part_count || 1} хэсгийг үзнэ.</li><li>Кино «Миний кино» хэсэгт хадгалагдаж, хүссэн үедээ <b>дахин үзнэ</b>.</li><li>Нэг бүртгэлээр 3 хүртэлх төхөөрөмжөөс үзнэ.</li></ul></div>`}
  ${f.has_trailer ? `<button class="btn sec full" style="margin-top:10px" data-trailer="${esc(id)}">🎞 Trailer үзэх</button>` : ''}
  <ul class="eps">${parts}</ul>
  <div class="links"><a class="btn sec" href="https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(location.origin + '/t/' + id)}" target="_blank" rel="noopener">Facebook-т хуваалцах</a><button class="btn sec" data-copy="${esc(id)}">Холбоос хуулах</button></div></div>`, true);
}
function making(f, i) {
  const done = me.pre.includes(f.id), pl = hasPlan(), stages = Array.isArray(f.stages) ? f.stages : [];
  track('ViewContent', { content_ids: [f.id], content_name: f.title, value: f.pre_price, currency: 'MNT' });
  open(`<div class="det"><div class="poster">${poster(f, i)}</div><div><span class="tag">🎬 Бүтээгдэж байна</span><h2>${esc(f.title)}</h2><p>${esc(f.genre)} · <b>${esc(f.release_text || '')}-нд гарна</b></p>
  <div class="prog"><div class="ph"><span>Бүтээлийн явц</span><b>${Number(f.progress) || 0}%</b></div><div class="pbar big"><i style="width:${Number(f.progress) || 0}%"></i></div><ul>${stages.map(([n, o]) => `<li class="${o ? 'dn' : ''}">${o ? '✓' : '○'} ${esc(n)}</li>`).join('')}</ul></div>
  ${done ? '<p><b style="color:var(--ok)">✓ Та урьдчилан захиалсан. Гарсан өдөр автоматаар нээгдэнэ.</b></p>' : pl ? '<p><b style="color:var(--ok)">✓ Гишүүнчлэлтэй тул гарсан өдрөө тусад нь төлөхгүйгээр үзнэ.</b></p>' : f.pre_price ? `<div class="price">${fmt(f.pre_price)} <s style="font-size:16px;color:var(--mut)">${fmt(f.price)}</s></div><button class="btn pri full" data-pre="${esc(f.id)}">Урьдчилан захиалах · ${fmt(f.pre_price)}</button>` : ''}
  ${f.has_trailer ? `<button class="btn sec full" style="margin-top:10px" data-trailer="${esc(f.id)}">🎞 Trailer үзэх</button>` : ''}
  ${f.pre_price ? `<div class="terms"><b>Урьдчилсан захиалга гэж юу вэ?</b><ul><li><b>Юу авах:</b> гарсны дараах үнэ ${fmt(f.price)} байх бүтэн киног ${fmt(f.pre_price)}-өөр (${fmt(f.price - f.pre_price)} хямд) авна.</li><li><b>Төлбөр хэзээ:</b> захиалах үед нэг удаа төлнө. Дараа нь дахин төлбөр авахгүй.</li><li><b>Хэзээ үзэх:</b> кино ${esc(f.release_text || '')}-нд гармагц таны «Миний кино» хэсэгт автоматаар нээгдэнэ.</li><li><b>Гарахгүй бол:</b> кино тов хугацаандаа гарахгүй бол та хүсвэл ${fmt(f.pre_price)}-ийг бүрэн буцааж авна. 8500-5050 эсвэл shortlymn@gmail.com-оор хандана уу.</li></ul></div>` : ''}</div></div>`, true);
}

// Нэвтрэх: хэрэглэгч кодыг Verify.mn-ийн дугаар руу SMS-ээр илгээнэ
function auth() {
  open(`<h2>Утасны дугаараар нэвтрэх</h2><p>Дугаараа оруулна уу. Бүртгэлгүй бол шинэ бүртгэл автоматаар үүснэ.</p>${warn}
  <form id="fPhone"><label class="field"><span>+976</span><input id="ph" inputmode="numeric" maxlength="8" placeholder="8800 0000" autocomplete="tel-national" aria-label="Утасны дугаар"></label><div class="err" id="e1"></div><button class="btn pri full" id="phBtn">Үргэлжлүүлэх</button></form>`);
}
async function startAuth(phone) {
  $('#phBtn').disabled = true; $('#phBtn').textContent = 'Түр хүлээнэ үү…';
  const { ok, data } = await api('/api/auth/start', { method: 'POST', body: JSON.stringify({ phone }) });
  if (!ok) { $('#e1').textContent = data.error || 'Алдаа гарлаа'; $('#phBtn').disabled = false; $('#phBtn').textContent = 'Үргэлжлүүлэх'; return; }
  const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
  open(`<h2>SMS илгээж баталгаажуулна уу</h2><p>${esc(data.displayInstruction || '')}</p>
  <div class="amt" style="margin:10px 0">${esc(data.text || '')} → ${esc(data.shortcode || '')}</div>
  ${mobile && data.smsUri ? `<a class="btn pri full" href="${esc(data.smsUri)}">SMS илгээх</a>` : ''}
  <p class="note" style="text-align:center">SMS-ийн 150₮-ийг таны үүрэн оператор суутгана.</p><p id="aw" style="text-align:center;margin-top:14px">⏳ Таны SMS-ийг хүлээж байна…</p>
  <div class="hint">SMS илгээсний дараа энэ хуудас автоматаар нэвтэрнэ. Дараа нь энэ төхөөрөмжөөс ороход SMS дахин илгээх шаардлагагүй. Код 5 минут хүчинтэй.</div>`);
  const t0 = Date.now();
  timers.push(setInterval(async () => {
    if (Date.now() - t0 > 310e3) { stopTimers(); $('#aw').textContent = 'Хугацаа дууслаа. Дахин оролдоно уу.'; return; }
    const r = await api('/api/auth/status?id=' + encodeURIComponent(data.sessionId));
    if (r.data.status === 'VERIFIED') { stopTimers(); await loadMe(); track('CompleteRegistration', {}); toast('Амжилттай нэвтэрлээ'); afterLogin(); }
    else if (r.data.status === 'EXPIRED' || r.status === 404) { stopTimers(); $('#aw').textContent = 'Хугацаа дууслаа. Дахин оролдоно уу.'; }
  }, 3000));
}
function afterLogin() {
  const p = pending; pending = null;
  if (!p) return close();
  if (p.vote) { close(); return sendVote(p.vote); }
  if (p.plan) return pay('plan', p.plan);
  const f = films.find(x => x.id === p.id);
  if (p.pre) return (me.pre.includes(p.id) || hasPlan()) ? detail(p.id) : pay('pre', p.id);
  if (p.play) return play(p.id, p.part);
  if (f && canWatch(f)) return detail(p.id);
  pay('film', p.id);
}

// Төлбөр: QPay нэхэмжлэх
async function pay(kind, id) {
  open(`<h2>Төлбөр төлөх</h2><p>Нэхэмжлэх үүсгэж байна…</p>`);
  const { ok, status, data } = await api('/api/pay/create', { method: 'POST', body: JSON.stringify({ kind, id }) });
  if (status === 401) { pending = kind === 'plan' ? { plan: id } : { id, pre: kind === 'pre' }; return auth(); }
  if (status === 409) { await loadMe(); return kind === 'plan' ? close() : detail(id); }
  if (!ok) return open(`<h2>Алдаа</h2><p>${esc(data.error || 'Дахин оролдоно уу.')}</p>`);
  track('InitiateCheckout', { value: data.amount, currency: 'MNT' });
  const img = data.qrImage ? (data.qrImage.startsWith('data:') ? data.qrImage : 'data:image/png;base64,' + data.qrImage) : '';
  const banks = (data.urls || []).map(u => `<a href="${esc(u.link)}">${u.logo ? `<img src="${esc(u.logo)}" alt="" style="width:28px;height:28px;border-radius:6px">` : ''}<span>${esc(u.name)}</span></a>`).join('');
  open(`<h2>Төлбөр төлөх</h2><p>${esc(data.description)}</p><div class="amt">${fmt(data.amount)}</div>${kind === 'film' ? '<p class="note" style="text-align:center">Нэг удаа төлнө. Кино «Миний кино» хэсэгт хадгалагдаж, хүссэн үедээ дахин үзнэ.</p>' : kind === 'pre' ? '<p class="note" style="text-align:center">Төлбөрийг одоо нэг удаа авна. Кино гарсан өдөр автоматаар нээгдэнэ.</p>' : ''}
  ${img ? `<div class="qr"><img src="${img}" alt="QPay QR код" style="width:100%;height:100%"></div>` : ''}<p style="text-align:center">QR кодыг QPay эсвэл банкныхаа аппаар уншуулна уу</p>
  ${banks ? `<p><b>Утсаар үзэж байгаа бол банкныхаа аппыг сонгоно уу:</b></p><div class="bankg">${banks}</div>` : ''}
  <button class="btn pri full" id="chk">Төлбөр шалгах</button><p id="pw" class="note" style="text-align:center">Төлбөр орохыг автоматаар шалгаж байна…</p>`);
  const check = async manual => {
    const r = await api('/api/pay/check?order=' + encodeURIComponent(data.orderId));
    if (r.data.status === 'paid') { stopTimers(); await loadMe(); paid(kind, id, data.amount); }
    else if (r.data.status === 'expired') { stopTimers(); $('#pw').textContent = 'Нэхэмжлэхийн хугацаа дууслаа. Дахин оролдоно уу.'; }
    else if (manual) toast('Төлбөр хараахан ороогүй байна');
  };
  $('#chk').onclick = () => check(true);
  timers.push(setInterval(() => check(false), 3000));
}
function paid(kind, id, amount) {
  const f = films.find(x => x.id === id);
  track(kind === 'plan' ? 'Subscribe' : 'Purchase', { content_ids: [id], value: amount, currency: 'MNT' });
  const msg = kind === 'plan' ? 'Гишүүнчлэл идэвхжлээ. Бүх киног үзэх боломжтой.' : kind === 'pre' ? `«${f?.title}» ${f?.release_text || ''}-нд гармагц автоматаар нээгдэнэ.` : `«${f?.title}» таны «Миний кино» хэсэгт нэмэгдлээ.`;
  const next = kind === 'pre' ? '' : `<button class="btn pri full" data-ep="${esc(kind === 'plan' ? (films.find(x => x.status === 'live') || {}).id : id)}:1">▶ Үзэж эхлэх</button>`;
  open(`<div class="ok">✓</div><h2 style="text-align:center;padding:0">Төлбөр амжилттай</h2><p style="text-align:center">${esc(msg)}</p>${next || '<button class="btn pri full" data-close>Ойлголоо</button>'}`);
}

// Тоглуулагч: Bunny-ийн гарын үсэгтэй холбоос + усан тэмдэг
async function play(id, part) {
  const f = films.find(x => x.id === id); if (!f) return;
  const { ok, status, data } = await api(`/api/play?film=${encodeURIComponent(id)}&part=${part}`);
  if (status === 401) { pending = { id, play: 1, part }; return auth(); }
  if (status === 402) return pay('film', id);
  if (!ok) return open(`<h2>${esc(f.title)}</h2><p>${esc(data.error || 'Тоглуулж чадсангүй. Дахин оролдоно уу.')}</p><button class="btn pri full" data-close>Ойлголоо</button>`);
  open(`<h2>${esc(f.title)} · ${part}-р хэсэг</h2><div class="player" style="position:relative"><iframe src="${esc(data.url)}" style="position:absolute;inset:0;width:100%;height:100%;border:0" allow="accelerometer;gyroscope;autoplay;encrypted-media;picture-in-picture;fullscreen" allowfullscreen></iframe><span class="wm-logo" style="pointer-events:none"><img src="/mark.png" alt="" style="height:18px;vertical-align:-4px;margin-right:6px">shortlykino.mn</span>${data.watermark ? `<span class="wm-user" id="wm">${esc(data.watermark)}</span>` : ''}</div>
  ${part < f.part_count ? `<button class="btn sec full" style="margin-top:14px" data-ep="${esc(id)}:${part + 1}">Дараагийн хэсэг →</button>` : ''}`, true);
  const wm = $('#wm'); if (wm) { const mv = () => { wm.style.top = (10 + Math.random() * 75) + '%'; wm.style.left = (5 + Math.random() * 70) + '%'; }; mv(); timers.push(setInterval(mv, 6000)); }
}
function legal(k) { const [t, items] = LEGAL[k]; open(`<div class="legal"><h2>${t}</h2>${items.map(([h, p]) => `<h3>${h}</h3><p>${p}</p>`).join('')}</div>`); }

document.addEventListener('click', async e => {
  const t = e.target.closest('[data-open],[data-trailer],[data-buy],[data-pre],[data-ep],[data-close],[data-auth],[data-plan],[data-copy],[data-legal],[data-vote],#authBtn');
  if (e.target === ov) return close();
  if (!t) return;
  const d = t.dataset;
  if ('close' in d) { close(); if (t.tagName !== 'A') return; }
  if (d.vote) sendVote({ option: +d.vote });
  else if (d.trailer) trailer(d.trailer);
  else if (d.open) detail(d.open);
  else if (d.ep) { const [i, n] = d.ep.split(':'); play(i, +n); }
  else if (d.buy) { const f = films.find(x => x.id === d.buy); me.user ? (f && canWatch(f) ? detail(d.buy) : pay('film', d.buy)) : (pending = { id: d.buy }, auth()); }
  else if (d.pre) me.user ? pay('pre', d.pre) : (pending = { id: d.pre, pre: 1 }, auth());
  else if (d.plan) me.user ? pay('plan', d.plan) : (pending = { plan: d.plan }, auth());
  else if (d.copy) { const u = location.origin + '/t/' + d.copy; navigator.clipboard.writeText(u).then(() => toast('Холбоос хуулагдлаа: ' + u)).catch(() => toast(u)); }
  else if (d.legal) legal(d.legal);
  else if ('auth' in d) auth();
  else if (t.id === 'authBtn') {
    if (me.user) { await api('/api/auth/logout', { method: 'POST' }); await loadMe(); toast('Та гарлаа'); }
    else { pending = null; auth(); }
  }
});
document.addEventListener('submit', e => {
  e.preventDefault();
  if (e.target.id === 'fPhone') {
    const v = $('#ph').value.replace(/\D/g, '');
    if (!/^[6-9]\d{7}$/.test(v)) { $('#e1').textContent = '8 оронтой зөв дугаар оруулна уу'; return; }
    startAuth(v);
  } else if (e.target.id === 'vadd') {
    const t = $('#vtitle').value.trim();
    if (t.length < 2) return toast('Домог, үлгэрийн нэрийг бичнэ үү');
    sendVote({ title: t }); $('#vtitle').value = '';
  }
});
document.addEventListener('keydown', e => { if (e.key === 'Escape') close(); });

async function loadMe() { const r = await api('/api/me'); me = r.data.user ? r.data : { user: null, owned: [], pre: [], planUntil: null }; all(); loadVotes(); }
async function init() {
  const [f] = await Promise.all([api('/api/films'), loadMe()]);
  films = f.data.films || []; all();
  // Зарын холбоос: /t/namjil → /?f=namjil, эсвэл #namjil
  const q = new URLSearchParams(location.search).get('f') || location.hash.slice(1);
  if (films.some(x => x.id === q)) detail(q);
}
window.addEventListener('hashchange', () => { const h = location.hash.slice(1); if (films.some(x => x.id === h)) detail(h); });
init();
}
