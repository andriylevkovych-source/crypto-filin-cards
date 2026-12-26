const path = require('path');
const A = p => 'file://' + path.join(__dirname, '..', 'assets', p);

// ---------- formatting ----------
const nb = ' ';
const grp = (n, d = 0) => n.toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/ | /g, ' ');
function price(v) { if (v > 0 && v < 0.01) { const d = Math.min(10, 1 - Math.floor(Math.log10(v)) + 1); return '$' + v.toFixed(d).replace('.', ','); } return '$' + (v >= 100 ? grp(Math.round(v)) : v >= 10 ? grp(v, 1) : grp(v, 2)); }
function big(v) { return v >= 1e12 ? `$${grp(v / 1e12, 2)} трлн` : v >= 1e9 ? `$${grp(v / 1e9, 1)} млрд` : `$${grp(v / 1e6, 0)} млн`; }
function pct(v, d = 1) { return grp(Math.abs(v), d) + '%'; }
function chg(v, suffix = '%', d = 1) { if (suffix === '%' && Math.abs(v) < 0.1 && v !== 0) d = 2; const up = v >= 0; return `<span class="chg ${up ? 'up' : 'dn'}">${up ? '▲' : '▼'} ${grp(Math.abs(v), d)}${suffix}</span>`; }
function signedM(v) { return (v >= 0 ? '+' : '−') + grp(Math.abs(v), Math.abs(v) < 10 ? 1 : 0); }
const esc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
const DOW = ['ВОСКРЕСЕНЬЕ', 'ПОНЕДЕЛЬНИК', 'ВТОРНИК', 'СРЕДА', 'ЧЕТВЕРГ', 'ПЯТНИЦА', 'СУББОТА'];
const MON = ['ЯНВАРЯ', 'ФЕВРАЛЯ', 'МАРТА', 'АПРЕЛЯ', 'МАЯ', 'ИЮНЯ', 'ИЮЛЯ', 'АВГУСТА', 'СЕНТЯБРЯ', 'ОКТЯБРЯ', 'НОЯБРЯ', 'ДЕКАБРЯ'];
function kyivParts(d = new Date()) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Europe/Kyiv', year: 'numeric', month: 'numeric', day: 'numeric', weekday: 'short', hour: 'numeric', hour12: false }).formatToParts(d).map(x => [x.type, x.value]));
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { day: +p.day, mon: +p.month - 1, year: +p.year, wd, hour: +p.hour };
}
function dateRu(iso) { const [y, m, d] = iso.split('-').map(Number); return `${d} ${MON[m - 1].toLowerCase()}`; }
function dShort(iso) { const [, m, d] = iso.split('-'); const wd = new Date(iso + 'T12:00:00Z').getUTCDay(); return `${['Вс', 'Пн', 'Вт', 'Ср', 'Чт', 'Пт', 'Сб'][wd]} ${d}.${m}`; }

// ---------- svg helpers ----------
function spark(vals, w, h, up, id) {
  if (!vals || vals.length < 2) return '';
  const mn = Math.min(...vals), mx = Math.max(...vals), k = mx - mn || 1;
  const xy = vals.map((v, i) => [3 + i * (w - 6) / (vals.length - 1), h - 4 - (v - mn) / k * (h - 10)]);
  const c = up ? '#2FD27A' : '#FF4D4F';
  const d = xy.map((p, i) => (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1)).join(' ');
  const L = xy.at(-1);
  return `<svg width="${w}" height="${h}"><defs><linearGradient id="g${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c}" stop-opacity=".28"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></linearGradient></defs><path d="${d} L${w - 3} ${h} L3 ${h} Z" fill="url(#g${id})"/><path d="${d}" fill="none" stroke="${c}" stroke-width="2.5" stroke-linejoin="round"/><circle cx="${L[0]}" cy="${L[1]}" r="3.5" fill="${c}"/></svg>`;
}
function gauge(val) {
  const cx = 165, cy = 172, R = 140;
  const seg = [['#FF4D4F', 0, 25], ['#FF8A3D', 25, 45], ['#9A958C', 45, 55], ['#9BD35A', 55, 75], ['#2FD27A', 75, 100]];
  const pt = (v, r) => { const a = Math.PI * (1 - v / 100); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
  let s = '';
  seg.forEach(([c, a, b]) => { const p1 = pt(a + .8, R), p2 = pt(b - .8, R); s += `<path d="M${p1} A${R} ${R} 0 0 1 ${p2}" stroke="${c}" stroke-width="22" fill="none" stroke-linecap="round" opacity="${val >= a && (val < b || b === 100) ? 1 : .35}"/>`; });
  const n = pt(val, R);
  return `<svg width="330" height="190" viewBox="0 0 330 190" style="margin-top:18px">${s}<circle cx="${n[0]}" cy="${n[1]}" r="15" fill="#0A0A0D" stroke="#F3F1EC" stroke-width="5"/></svg>`;
}
function niceStep(range, ticks = 5) { const raw = range / ticks, p = 10 ** Math.floor(Math.log10(raw)); return [1, 2, 2.5, 5, 10].map(m => m * p).find(s => s >= raw); }
// vertical diverging bars (ETF)
function vbars(items, W, H) {
  const pad = { l: 90, r: 20, t: 46, b: 56 };
  const vals = items.map(i => i.v), mx = Math.max(0, ...vals), mn = Math.min(0, ...vals);
  const step = niceStep((mx - mn) || 1);
  const top = Math.ceil(mx / step) * step + step * .5, bot = Math.floor(mn / step) * step - (mn < 0 ? step * .5 : 0);
  const y = v => pad.t + (top - v) / (top - bot) * (H - pad.t - pad.b);
  const bw = Math.min(150, (W - pad.l - pad.r) / items.length * .56), slot = (W - pad.l - pad.r) / items.length;
  let s = '';
  for (let t = Math.ceil(bot / step) * step; t <= top; t += step) s += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}" stroke="${t === 0 ? '#5A544A' : '#2A2620'}" stroke-width="${t === 0 ? 1.5 : 1}"/><text x="${pad.l - 14}" y="${y(t) + 6}" text-anchor="end" class="ax">${t === 0 ? '0' : (t > 0 ? '+' : '−') + grp(Math.abs(t))}</text>`;
  items.forEach((it, i) => {
    const cx = pad.l + slot * (i + .5), y0 = y(0), y1 = y(it.v), up = it.v >= 0;
    const h = Math.max(3, Math.abs(y1 - y0));
    s += `<rect x="${cx - bw / 2}" y="${up ? y0 - h : y0}" width="${bw}" height="${h}" rx="6" fill="${up ? '#2FD27A' : '#FF4D4F'}"/>`;
    s += `<text x="${cx}" y="${up ? y0 - h - 14 : y0 + h + 32}" text-anchor="middle" class="val">${it.label}</text>`;
    s += `<text x="${cx}" y="${H - 14}" text-anchor="middle" class="cat">${it.cat}</text>`;
  });
  return `<svg width="${W}" height="${H}">${s}</svg>`;
}
// horizontal bars with signed values (weekly movers, funding)
function hbars(items, W, rowH, color) {
  const lab = 150, valW = 140, mx = Math.max(...items.map(i => Math.abs(i.v))) || 1;
  let s = '';
  items.forEach((it, i) => {
    const y = i * rowH, w = Math.max(4, Math.abs(it.v) / mx * (W - lab - valW));
    s += `<text x="0" y="${y + rowH / 2 + 7}" class="cat2">${esc(it.cat)}</text><rect x="${lab}" y="${y + rowH * .2}" width="${w}" height="${rowH * .6}" rx="6" fill="${color || (it.v >= 0 ? '#2FD27A' : '#FF4D4F')}"/><text x="${lab + w + 14}" y="${y + rowH / 2 + 8}" class="val">${it.label}</text>`;
  });
  return `<svg width="${W}" height="${items.length * rowH}">${s}</svg>`;
}

// ---------- shared shell ----------
const CSS = `
@font-face{font-family:F;src:url(${A('fonts/Inter-Regular.otf')});font-weight:400}
@font-face{font-family:F;src:url(${A('fonts/Inter-SemiBold.otf')});font-weight:600}
@font-face{font-family:F;src:url(${A('fonts/Inter-Bold.otf')});font-weight:700}
@font-face{font-family:F;src:url(${A('fonts/Inter-ExtraBold.otf')});font-weight:800}
@font-face{font-family:F;src:url(${A('fonts/Inter-Black.otf')});font-weight:900}
:root{--bg:#0A0A0D;--line:#2A2620;--ink:#F3F1EC;--muted:#9A958C;--or:#F7A600;--or2:#FFCF5C;--gr:#2FD27A;--rd:#FF4D4F}
*{box-sizing:border-box;margin:0;padding:0}body{background:var(--bg);font-family:F,sans-serif;color:var(--ink)}
.page{position:relative;overflow:hidden;background:radial-gradient(900px 500px at 85% -10%,rgba(247,166,0,.22),transparent 60%),radial-gradient(700px 500px at -10% 110%,rgba(247,120,0,.16),transparent 60%),var(--bg)}
.hdr{display:flex;align-items:center;justify-content:space-between}.brand{display:flex;align-items:center;gap:16px}
.brand img{width:74px;height:62px;border-radius:14px;object-fit:cover;box-shadow:0 0 24px rgba(247,166,0,.35)}
.brand b{font-size:38px;font-weight:800;letter-spacing:-.5px}.brand b span{color:var(--or)}
.brand small{display:block;font-size:14px;letter-spacing:4px;color:var(--muted);font-weight:600;margin-top:2px}
.pill{border:1.5px solid rgba(247,166,0,.55);border-radius:16px;padding:12px 20px;text-align:right;background:rgba(20,19,24,.8)}
.pill b{display:block;font-size:24px;font-weight:800}.pill span{font-size:16px;color:var(--or);font-weight:700;letter-spacing:1px}
.card{background:linear-gradient(180deg,#17161B,#111014);border:1.5px solid var(--line);border-radius:22px}
.lbl{font-size:15px;letter-spacing:1.5px;color:var(--muted);font-weight:700;text-transform:uppercase}
.up{color:var(--gr)}.dn{color:var(--rd)}
.chg{display:inline-flex;align-items:center;gap:6px;font-weight:800;border-radius:10px;padding:5px 10px;font-size:18px;white-space:nowrap}
.chg.up{background:rgba(47,210,122,.13)}.chg.dn{background:rgba(255,77,79,.13)}
.foot{display:flex;justify-content:space-between;color:var(--muted);font-size:15px;font-weight:600}.foot b{color:var(--or)}
.wide{width:1280px;height:720px;padding:40px 48px}
.ttl{margin-top:26px;display:flex;align-items:flex-end;justify-content:space-between;gap:20px}
.ttl h1{font-size:42px;font-weight:900;letter-spacing:-.5px;line-height:1.05}.ttl p{font-size:19px;color:var(--muted);margin-top:8px;font-weight:600}
.sum{display:flex;gap:14px}.sum .card{padding:12px 18px;text-align:right}.sum b{font-size:30px;font-weight:900;display:block;white-space:nowrap}
.leg{display:flex;gap:22px;font-size:17px;font-weight:700;color:var(--muted)}.leg i{display:inline-block;width:14px;height:14px;border-radius:4px;margin-right:8px;vertical-align:-1px}
.wfoot{position:absolute;left:48px;right:48px;bottom:26px}
svg text{font-family:F}.ax{fill:#9A958C;font-size:16px;font-weight:600}.val{fill:#F3F1EC;font-size:22px;font-weight:800}.cat{fill:#F3F1EC;font-size:18px;font-weight:600}.cat2{fill:#F3F1EC;font-size:21px;font-weight:700}
`;
const brand = `<div class="brand"><img src="${A('icon.png')}"><div><b>Crypto <span>Filin</span></b><small>РЫНОК · АНАЛИЗ · ПРОФИТ</small></div></div>`;
const doc = (body, extra = '') => `<!doctype html><html><head><meta charset="utf-8"><style>${CSS}${extra}</style></head><body>${body}</body></html>`;

// ---------- DAILY ----------
const COIN = { BTC: ['#F7931A', '₿', 'Bitcoin'], ETH: ['#8EA2FF', 'Ξ', 'Ethereum'], SOL: ['linear-gradient(135deg,#9945FF,#14F195)', 'S', 'Solana'], BNB: ['#F3BA2F', 'B', 'BNB'], XRP: ['#E6E6E6', 'X', 'XRP'] };
const ICON = {
  globe: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="#F3F1EC" stroke-width="1.6"><circle cx="12" cy="12" r="9.5"/><path d="M2.5 12h19M12 2.5c3 3.2 3 15.8 0 19M12 2.5c-3 3.2-3 15.8 0 19M4.5 7h15M4.5 17h15"/></svg>',
  bars: '<svg viewBox="0 0 24 24" width="30" height="30" fill="#F3F1EC"><rect x="3" y="13" width="4" height="8" rx="1"/><rect x="10" y="8" width="4" height="13" rx="1"/><rect x="17" y="3" width="4" height="18" rx="1"/></svg>',
  cal: '<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="#F3F1EC" stroke-width="1.7"><rect x="3" y="4.5" width="18" height="16.5" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/><g fill="#F3F1EC" stroke="none"><rect x="6.5" y="12" width="3" height="2.4" rx=".5"/><rect x="10.5" y="12" width="3" height="2.4" rx=".5"/><rect x="14.5" y="12" width="3" height="2.4" rx=".5"/><rect x="6.5" y="16" width="3" height="2.4" rx=".5"/><rect x="10.5" y="16" width="3" height="2.4" rx=".5"/></g></svg>',
  news: '<svg viewBox="0 0 24 24" width="34" height="34" fill="none" stroke="#F3F1EC" stroke-width="1.7"><rect x="5" y="4" width="16" height="16" rx="1.5"/><path d="M5 8H3v10a2 2 0 0 0 2 2M8 8h10M8 12h4M8 16h4M14 12h4v4h-4z"/></svg>',
};
const CC = { BTC: ['#F7931A', '₿'], ETH: ['#627EEA', 'Ξ'], SOL: ['#14F1C5', '≡'], BNB: ['#F3BA2F', '◆'], XRP: ['#E9E9E9', '✕'] };
function dailyOwl(d, slot = 'УТРО') {
  const k = kyivParts();
  const dd = String(k.day).padStart(2, '0');
  const sgn = (v, dec = 2) => `${v >= 0 ? '+' : '−'}${grp(Math.abs(v), dec)}%`;
  const T = [[20, 260], [270, 508], [520, 744], [755, 992], [1003, 1236]];
  const PL = [[40, 240], [290, 490], [538, 725], [775, 973], [1022, 1217]];
  const GL = ['247,147,26', '47,128,237', '20,200,190', '243,186,47', '210,210,215'];
  const coins = d.coins.slice(0, 5).map((c, i) => { const up = c.chg >= 0;
    return `<div class="gl" style="left:${T[i][0] + 5}px;width:${T[i][1] - T[i][0] - 10}px;--g:${GL[i]}"></div><div class="cp" style="left:${T[i][0]}px;width:${T[i][1] - T[i][0]}px">${price(c.price)}</div>
<div class="pl ${up ? 'u' : 'd'}" style="left:${PL[i][0]}px;width:${PL[i][1] - PL[i][0]}px">${up ? '▲' : '▼'} ${sgn(c.chg)}</div>`; }).join('');
  const fl = v => v < 25 ? 'СИЛЬНЫЙ СТРАХ' : v < 45 ? 'СТРАХ' : v <= 55 ? 'НЕЙТРАЛЬНО' : v <= 75 ? 'ЖАДНОСТЬ' : 'СИЛЬНАЯ ЖАДНОСТЬ';
  const fcol = d.fng.now < 45 ? '#FF4D4F' : d.fng.now > 55 ? '#2FE07A' : '#F3F1EC';
  const cx = 879, cy = 675, R = 121, ang = Math.PI * (1 - Math.max(2, Math.min(98, d.fng.now)) / 100);
  const kx = cx + R * Math.cos(ang), ky = cy - R * Math.sin(ang);
  const ev = (d.events || []).slice(0, 3).map(e => `${d.eventsTomorrow ? 'Завтра' : 'Сегодня'} ${e.time} Киев — ${e.title}`);
  const news = d.news || [];
  const rows = [...news.slice(0, 2), ...ev, ...news.slice(2)].slice(0, 5);
  if (!ev.length && rows.length < 5) rows.push(`Важной статистики США ${d.eventsTomorrow ? 'завтра' : 'сегодня'} нет`);
  const BY = [815, 888, 958, 1025, 1092];
  const list = BY.map((y, i) => rows[i] ? `<div class="nr" style="top:${y - 36}px">${esc(rows[i])}</div>` : `<div class="hide" style="top:${y - 14}px"></div>`).join('');
  const capUp = d.capChg >= 0;
  return doc(`<div id="card" class="ow">
 <div class="dt"><b>${dd} ${MON[k.mon]} ${k.year}</b><span>${DOW[k.wd]} · ${slot}</span></div>
 <div class="kv" style="left:46px">${big(d.cap).replace(' трлн', 'T').replace(' млрд', 'B')}</div>
 <div class="kv" style="left:466px">${grp(d.dom, 1)}%</div>
 <div class="kv ${capUp ? 'up' : 'dn'}" style="left:866px">${sgn(d.capChg)}</div>
 ${coins}
 <svg class="kn" width="1254" height="1254"><circle cx="${kx}" cy="${ky}" r="14" fill="#2b2b2b" stroke="#F3F1EC" stroke-width="4"/></svg>
 <div class="gv"><b>${d.fng.now}</b><small>/100</small><i style="color:${fcol}">${fl(d.fng.now)}</i></div>
 ${list}
 <div class="src">Данные: CoinGecko · ${dd}.${String(k.mon + 1).padStart(2, '0')}.${k.year}, ${String(k.hour).padStart(2, '0')}:00 Киев <i>•</i> @Filin1Radar</div>
</div>`, `
@font-face{font-family:MS;src:url(${A('fonts/MS-cyr-800.woff2')});font-weight:800;unicode-range:U+0400-04FF}
@font-face{font-family:MS;src:url(${A('fonts/MS-lat-800.woff2')});font-weight:800}
@font-face{font-family:MS;src:url(${A('fonts/MS-cyr-700.woff2')});font-weight:700;unicode-range:U+0400-04FF}
@font-face{font-family:MS;src:url(${A('fonts/MS-lat-700.woff2')});font-weight:700}
@font-face{font-family:RC;src:url(${A('fonts/RC-cyr-500.woff2')});font-weight:500;unicode-range:U+0400-04FF}
@font-face{font-family:RC;src:url(${A('fonts/RC-lat-500.woff2')});font-weight:500}
@font-face{font-family:RC;src:url(${A('fonts/RC-cyr-700.woff2')});font-weight:700;unicode-range:U+0400-04FF}
@font-face{font-family:RC;src:url(${A('fonts/RC-lat-700.woff2')});font-weight:700}
@font-face{font-family:RC;src:url(${A('fonts/RC-cyr-800.woff2')});font-weight:800;unicode-range:U+0400-04FF}
@font-face{font-family:RC;src:url(${A('fonts/RC-lat-800.woff2')});font-weight:800}
@font-face{font-family:RC;src:url(${A('fonts/RC-cyr-900.woff2')});font-weight:900;unicode-range:U+0400-04FF}
@font-face{font-family:RC;src:url(${A('fonts/RC-lat-900.woff2')});font-weight:900}
.ow{position:relative;width:1254px;height:1254px;background:url(${A('daily-owl-base.jpg')}) 0 0/1254px 1254px;font-family:RC,sans-serif;color:#fff}
.ow>*{position:absolute}
.dt{left:768px;top:50px}.dt b{display:block;font-size:40px;font-weight:800;line-height:1.05}.dt span{display:block;font-size:37px;font-weight:900;color:#F7A600;line-height:1.08}
.kv{top:226px;font-family:MS;font-size:76px;font-weight:800;letter-spacing:-2px;line-height:1;text-shadow:0 3px 10px rgba(0,0,0,.65);white-space:nowrap}.kv.dn{color:#FF3B30}.kv.up{color:#2FE07A}
.cp{top:398px;text-align:center;font-family:MS;font-size:40px;font-weight:800;letter-spacing:-1.5px;white-space:nowrap;text-shadow:0 2px 8px rgba(0,0,0,.6)}
.pl{top:458px;height:47px;line-height:43px;text-align:center;font-family:MS;font-size:27px;font-weight:800;letter-spacing:-.5px;border-radius:9px;border:2.5px solid;box-sizing:border-box}
.pl.d{color:#FF5A5A;border-color:#E53935;background:linear-gradient(180deg,rgba(150,18,22,.95),rgba(70,6,8,.95));box-shadow:0 0 14px rgba(255,50,50,.45),inset 0 0 12px rgba(255,80,80,.35)}.pl.u{color:#45F590;border-color:#25B864;background:linear-gradient(180deg,rgba(18,120,58,.95),rgba(6,58,26,.95));box-shadow:0 0 14px rgba(50,230,120,.4),inset 0 0 12px rgba(80,255,150,.3)}
.kn{left:0;top:0}
.gl{top:350px;height:163px;border-radius:0 0 15px 15px;-webkit-mask-image:linear-gradient(180deg,transparent 0,#000 38%);background:radial-gradient(ellipse 75% 70% at 50% 50%,rgba(var(--g),.42),rgba(var(--g),.16) 55%,rgba(var(--g),0) 85%),linear-gradient(180deg,rgba(var(--g),0),rgba(var(--g),.22) 70%,rgba(var(--g),.32));mix-blend-mode:screen}
.gv{left:${cx - 100}px;width:200px;top:${cy - 92}px;text-align:center}.gv b{font-family:MS;font-size:54px;font-weight:800;letter-spacing:-1px;line-height:1}.gv small{font-size:26px;font-weight:800;color:#ddd}
.gv i{display:block;font-style:normal;font-size:23px;font-weight:900;margin-top:4px}
.nr{left:797px;width:420px;height:72px;display:flex;align-items:center;font-size:25px;font-weight:500;line-height:1.14;color:#F3F1EC}
.hide{left:757px;width:30px;height:30px;border-radius:50%;background:#0c0c0e}
.src{right:24px;top:1216px;font-size:20px;font-weight:700;color:#E8E2D6;text-shadow:0 1px 4px #000,0 0 8px #000}.src i{color:#F7A600;font-style:normal;margin:0 6px}`);
}

// morning: illustrated owl card; evening: classic dark card (alternating looks)
function daily(d, slot = 'УТРО') { return /ВЕЧЕР/i.test(slot) ? dailyClassic(d, slot) : dailyOwl(d, slot); }

function dailyClassic(d, slot = 'УТРО') {
  const k = kyivParts();
  const ev = d.events.length ? d.events.map(e => `<div class="e"><div class="t">${e.time}</div><div>${esc(e.title)}</div><div class="imp ${e.high ? 'h' : ''}">● ${e.high ? 'ВАЖНО' : 'СРЕДНЕ'}</div></div>`).join('')
    : `<div class="e"><div class="t">—</div><div style="color:var(--muted)">Важной макростатистики США ${d.eventsTomorrow ? 'завтра' : 'сегодня'} нет</div><div></div></div>`;
  const rows = d.coins.map((c, i) => { const [bg, g, name] = COIN[c.sym] || ['#888', c.sym[0], c.sym]; return `<div class="row"><div class="coin" style="background:${bg}">${g}</div><div class="n"><b>${name}</b><small>${c.sym}</small></div><div class="p">${price(c.price)}</div><div>${chg(c.chg)}</div>${spark(c.spark, 96, 40, c.chg >= 0, 'c' + i)}</div>`; }).join('');
  const fc = v => v < 45 ? 'dn' : v > 55 ? 'up' : '';
  return doc(`<div id="card" class="page" style="width:1080px;padding:48px">
 <div class="hdr">${brand}<div class="pill"><b>${k.day} ${MON[k.mon]} ${k.year}</b><span>${DOW[k.wd]} · ${slot}</span></div></div>
 <div class="kpis">
  <div class="card kpi"><div class="lbl">Капитализация</div><div class="v">${big(d.cap)}</div>${chg(d.capChg)}${spark(d.capCurve, 270, 46, d.capChg >= 0, 'k1')}</div>
  <div class="card kpi"><div class="lbl">Доминация BTC</div><div class="v">${grp(d.dom, 1)}%</div>${chg(d.domChg, ' п.п.', 2)}${spark(d.domCurve, 270, 46, d.domChg >= 0, 'k2')}</div>
  <div class="card kpi"><div class="lbl">Объём за 24 ч</div><div class="v">${big(d.vol)}</div><span class="chg" style="background:rgba(247,166,0,.12);color:var(--or2)">${grp(d.vol / d.cap * 100, 1)}% от капитализации</span><div class="vnote">оборот спота и деривативов по данным CoinGecko</div></div>
 </div>
 <div class="mid">
  <div class="card coins">${rows}</div>
  <div class="card fg"><div class="lbl" style="align-self:flex-start">Страх и жадность</div>${gauge(d.fng.now)}<div class="big">${d.fng.now}</div><div class="st ${fc(d.fng.now)}">${d.fng.label}</div>
   <div class="hist"><div><b class="${fc(d.fng.yesterday)}">${d.fng.yesterday}</b><small>вчера</small></div><div><b class="${fc(d.fng.week)}">${d.fng.week}</b><small>неделя</small></div><div><b class="${fc(d.fng.month)}">${d.fng.month}</b><small>месяц</small></div></div></div>
 </div>
 <div class="card ev"><h3><i></i>${d.eventsTomorrow ? 'Завтра на радаре' : 'Сегодня на радаре'}</h3>${ev}</div>
 <div class="foot" style="margin-top:22px"><span>Данные: CoinGecko · alternative.me · ForexFactory</span><span><b>@Filin1Radar</b></span></div>
</div>`, `
.kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:34px}.kpi{padding:22px 24px}
.kpi .v{font-size:42px;font-weight:800;margin:10px 0 8px;letter-spacing:-1px;white-space:nowrap}.kpi svg{display:block;margin-top:10px}.vnote{font-size:15px;color:var(--muted);font-weight:600;margin-top:14px;line-height:1.35}
.mid{display:grid;grid-template-columns:minmax(0,1.55fr) minmax(0,1fr);gap:18px;margin-top:18px}.coins{padding:10px 24px}
.row{display:grid;grid-template-columns:52px minmax(0,1fr) 128px 104px 96px;align-items:center;gap:12px;height:76px;border-bottom:1px solid var(--line)}.row:last-child{border:0}
.coin{width:46px;height:46px;border-radius:50%;display:grid;place-items:center;font-weight:900;font-size:20px;color:#111}
.row .n b{font-size:22px;font-weight:800;display:block}.row .n small{color:var(--muted);font-size:14px}.row .p{font-size:23px;font-weight:800;text-align:right;white-space:nowrap}
.fg{padding:24px;display:flex;flex-direction:column;align-items:center}.fg .big{font-size:76px;font-weight:900;margin-top:-62px;line-height:1}
.fg .st{font-size:19px;font-weight:800;margin-top:6px;letter-spacing:1px;text-align:center}
.fg .hist{display:flex;gap:10px;margin-top:18px;width:100%}.fg .hist div{flex:1;text-align:center;background:#0E0D11;border:1px solid var(--line);border-radius:12px;padding:10px 4px}
.fg .hist b{display:block;font-size:22px}.fg .hist small{font-size:13px;color:var(--muted)}
.ev{margin-top:18px;padding:22px 26px}.ev h3{font-size:22px;font-weight:800;margin-bottom:10px;display:flex;align-items:center;gap:10px}
.ev h3 i{width:10px;height:22px;background:var(--or);border-radius:3px;display:inline-block}
.e{display:grid;grid-template-columns:96px 1fr auto;gap:16px;align-items:center;padding:13px 0;border-top:1px solid var(--line);font-size:20px;font-weight:600}
.t{background:rgba(247,166,0,.14);color:var(--or2);border-radius:10px;text-align:center;padding:7px 0;font-weight:800;font-size:17px}
.imp{font-size:14px;color:var(--muted);font-weight:700;letter-spacing:1px}.imp.h{color:var(--rd)}`);
}

// ---------- ETF ----------
function etf(d) {
  const items = d.sessions.map(s => ({ v: s.m, label: signedM(s.m), cat: dShort(s.date) }));
  const lead = [...d.perFund].sort((a, b) => b.m - a.m)[0];
  const funds = d.perFund.map(f => `<span class="${f.m >= 0 ? 'up' : 'dn'}">${f.fund} ${signedM(f.m)}</span>`).join('<i>·</i>');
  return doc(`<div id="card" class="page wide">
 <div class="hdr">${brand}<div class="leg"><span><i style="background:var(--gr)"></i>Приток</span><span><i style="background:var(--rd)"></i>Отток</span></div></div>
 <div class="ttl"><div><h1>ПОТОКИ В BITCOIN-ETF</h1><p>Чистый приток и отток за 5 торговых дней, млн $</p></div>
  <div class="sum"><div class="card"><div class="lbl">За ${dateRu(d.date)}</div><b class="${d.last >= 0 ? 'up' : 'dn'}">${signedM(d.last)} млн $</b></div><div class="card"><div class="lbl">За 5 дней</div><b class="${d.week >= 0 ? 'up' : 'dn'}">${signedM(d.week)} млн $</b></div></div></div>
 ${vbars(items, 1184, 420)}
 <div class="funds">${funds ? 'По фондам за ' + dateRu(d.date) + ': ' + funds : ''}</div>
 <div class="foot wfoot"><span>Данные: TFTC / SoSoValue · активы ETF ${big(d.aum)}</span><span><b>@Filin1Radar</b></span></div>
</div>`, `.funds{font-size:18px;font-weight:700;color:var(--muted);margin-top:4px}.funds span{margin:0 4px}.funds i{color:#5A544A;font-style:normal}`);
}

// ---------- DERIVATIVES ----------
function deriv(d) {
  const rows = d.rows.map(r => {
    const f8 = r.funding; // CoinGecko funding_rate is in % per funding interval
    const fc = f8 > 0.03 ? 'dn' : f8 < 0 ? 'up' : '';
    const bar = Math.min(100, Math.abs(f8) / 0.02 * 100);
    return `<div class="dr"><div class="s">${r.sym}</div><div class="p">${r.price ? price(r.price) : ''}</div><div>${chg(r.chg)}</div><div class="oi">${big(r.oi)}</div>
    <div class="fb"><div class="track"><div class="mid"></div><div class="fill ${f8 >= 0 ? 'pos' : 'neg'}" style="${f8 >= 0 ? 'left:50%' : 'right:50%'};width:${bar / 2}%"></div></div><b class="${fc}">${f8 >= 0 ? '+' : '−'}${grp(Math.abs(f8), 4)}%</b></div></div>`;
  }).join('');
  const avg = d.rows[0].funding;
  const mood = avg > 0.03 ? 'Перегрев лонгов: фандинг высокий' : avg > 0 ? 'Фандинг умеренно положительный: лонги платят шортам' : 'Фандинг отрицательный: рынок перекошен в шорты';
  return doc(`<div id="card" class="page wide">
 <div class="hdr">${brand}<div class="leg"><span><i style="background:var(--gr)"></i>Шорты платят</span><span><i style="background:var(--or)"></i>Лонги платят</span></div></div>
 <div class="ttl"><div><h1>ОТКРЫТЫЙ ИНТЕРЕС И ФАНДИНГ</h1><p>${mood}</p></div>
  <div class="sum"><div class="card"><div class="lbl">Открытый интерес</div><b>${big(d.totalOI)}</b></div></div></div>
 <div class="tbl card"><div class="dr hd"><div>Монета</div><div style="text-align:right">Цена</div><div>24 ч</div><div style="text-align:right">Откр. интерес</div><div>Фандинг (средний, взвешенный по OI)</div></div>${rows}</div>
 <div class="foot wfoot"><span>Данные: CoinGecko Derivatives · Binance, Bybit, OKX, Bitget, Hyperliquid и др.</span><span><b>@Filin1Radar</b></span></div>
</div>`, `.tbl{margin-top:22px;padding:2px 28px}.dr{display:grid;grid-template-columns:110px 170px 130px 190px 1fr;align-items:center;gap:20px;height:70px;border-bottom:1px solid var(--line);font-size:24px;font-weight:800}
.dr:last-child{border:0}.dr.hd{height:52px;font-size:14px;color:var(--muted);letter-spacing:1.2px;text-transform:uppercase;font-weight:700}.dr .p,.dr .oi{text-align:right}.dr .s{font-weight:900}
.fb{display:flex;align-items:center;gap:16px}.fb b{width:120px;text-align:right;font-size:22px}.track{position:relative;flex:1;height:14px;background:#1C1A20;border-radius:8px}
.track .mid{position:absolute;left:50%;top:-6px;bottom:-6px;width:2px;background:#5A544A}.fill{position:absolute;top:0;bottom:0;border-radius:8px}.fill.pos{background:var(--or)}.fill.neg{background:var(--gr)}`);
}

// ---------- WEEKLY ----------
function weekly(d) {
  const k = kyivParts();
  const g = d.gainers.map(c => ({ v: c.chg, label: '+' + pct(c.chg), cat: c.sym }));
  const l = d.losers.map(c => ({ v: c.chg, label: '−' + pct(c.chg), cat: c.sym }));
  const st = d.stable ? `<div class="card k"><div class="lbl">Стейблкоины</div><div class="v">${big(d.stable.now)}</div><div class="${d.stable.d7 >= 0 ? 'up' : 'dn'} s">${d.stable.d7 >= 0 ? '+' : '−'}${big(Math.abs(d.stable.d7)).replace('$', '$')} за неделю</div></div>` : '';
  return doc(`<div id="card" class="page" style="width:1080px;padding:48px">
 <div class="hdr">${brand}<div class="pill"><b>ИТОГИ НЕДЕЛИ</b><span>${k.day} ${MON[k.mon]} ${k.year}</span></div></div>
 <div class="kp">
  <div class="card k"><div class="lbl">Bitcoin за неделю</div><div class="v">${price(d.btc.close)}</div>${chg(d.btc.chg)}<div class="rng">диапазон ${price(d.btc.lo)} — ${price(d.btc.hi)}</div></div>
  <div class="card k"><div class="lbl">Ethereum за неделю</div><div class="v">${d.eth.price ? price(d.eth.price) : ''}</div>${chg(d.eth.chg)}</div>
  ${st}
 </div>
 <div class="card blk"><h3><i style="background:var(--gr)"></i>Лидеры роста · топ-100</h3>${hbars(g, 920, 54)}</div>
 <div class="card blk"><h3><i style="background:var(--rd)"></i>Лидеры падения · топ-100</h3>${hbars(l, 920, 54)}</div>
 <div class="foot" style="margin-top:22px"><span>Данные: CoinGecko · DefiLlama</span><span><b>@Filin1Radar</b></span></div>
</div>`, `.kp{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:18px;margin-top:34px}.k{padding:22px 24px}.k .v{font-size:40px;font-weight:900;margin:10px 0 8px;white-space:nowrap}
.k .rng,.k .s{font-size:16px;color:var(--muted);font-weight:600;margin-top:10px}.k .s{font-size:18px;font-weight:800}
.blk{margin-top:18px;padding:22px 28px}.blk h3{font-size:22px;font-weight:800;margin-bottom:14px;display:flex;align-items:center;gap:10px}.blk h3 i{width:10px;height:22px;border-radius:3px;display:inline-block}`);
}

// ---------- LIQUIDATIONS ----------
function liqChart(hours, W, H) {
  const pad = { l: 80, r: 16, t: 20, b: 40 };
  const mx = Math.max(1, ...hours.map(h => Math.max(h.long, h.short))) / 1e6;
  const step = niceStep(mx, 3), top = Math.ceil(mx / step) * step;
  const mid = pad.t + (H - pad.t - pad.b) / 2, half = (H - pad.t - pad.b) / 2;
  const slot = (W - pad.l - pad.r) / hours.length, bw = slot * .62;
  let s = '';
  for (let t = step; t <= top + 1e-9; t += step) {
    const dy = t / top * half;
    s += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${mid - dy}" y2="${mid - dy}" stroke="#2A2620"/><line x1="${pad.l}" x2="${W - pad.r}" y1="${mid + dy}" y2="${mid + dy}" stroke="#2A2620"/>`;
    s += `<text x="${pad.l - 12}" y="${mid - dy + 6}" text-anchor="end" class="ax">${grp(t, t < 1 ? 1 : 0)}</text><text x="${pad.l - 12}" y="${mid + dy + 6}" text-anchor="end" class="ax">${grp(t, t < 1 ? 1 : 0)}</text>`;
  }
  s += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${mid}" y2="${mid}" stroke="#5A544A" stroke-width="1.5"/>`;
  const now = new Date();
  hours.forEach((h, i) => {
    const x = pad.l + slot * i + (slot - bw) / 2;
    const hs = h.short / 1e6 / top * half, hl = h.long / 1e6 / top * half;
    if (hs > 0) s += `<rect x="${x}" y="${mid - Math.max(2, hs) - 1}" width="${bw}" height="${Math.max(2, hs)}" rx="3" fill="#2FD27A"/>`;
    if (hl > 0) s += `<rect x="${x}" y="${mid + 1}" width="${bw}" height="${Math.max(2, hl)}" rx="3" fill="#FF4D4F"/>`;
    if (i % 4 === 3) {
      const t = new Date(now.getTime() - (23 - i) * 3600e3).toLocaleTimeString('ru-RU', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' }).replace(/:\d\d$/, ':00');
      s += `<text x="${x + bw / 2}" y="${H - 10}" text-anchor="middle" class="ax">${t}</text>`;
    }
  });
  return `<svg width="${W}" height="${H}">${s}</svg>`;
}
function mln(v) { return v >= 1e9 ? big(v) : `$${grp(v / 1e6, v < 1e7 ? 1 : 0)} млн`; }
function liq(d) {
  const share = d.total ? d.long / d.total * 100 : 0;
  const mood = share >= 65 ? 'Выносило в основном лонги' : share <= 35 ? 'Выносило в основном шорты' : 'Ликвидации примерно поровну в обе стороны';
  const mx = Math.max(...d.rows.map(r => r.long + r.short)) || 1;
  const rows = d.rows.map(r => `<div class="lr"><div class="s">${r.sym}</div><div class="bar"><div class="l" style="width:${r.long / mx * 100}%"></div><div class="sh" style="width:${r.short / mx * 100}%"></div></div><div class="nums"><span class="dn">${mln(r.long)}</span><span class="up">${mln(r.short)}</span></div></div>`).join('');
  const ph = d.peakHour ? new Date(Date.now() - (23 - d.peakHour.i) * 3600e3).toLocaleTimeString('ru-RU', { timeZone: 'Europe/Kyiv', hour: '2-digit' }) + ':00' : '';
  const b = d.biggest ? `Крупнейшая: ${d.biggest.sym} ${d.biggest.side === 'long' ? 'лонг' : 'шорт'} на ${mln(d.biggest.usd)}` : (d.peakHour ? `Пик — около ${ph} (${mln(d.peakHour.v)} за час)` : '');
  return doc(`<div id="card" class="page wide">
 <div class="hdr">${brand}<div class="leg"><span><i style="background:var(--rd)"></i>Лонги</span><span><i style="background:var(--gr)"></i>Шорты</span></div></div>
 <div class="ttl"><div><h1>ЛИКВИДАЦИИ ЗА 24 ЧАСА</h1><p>${mood} · ${b}</p></div>
  <div class="sum"><div class="card"><div class="lbl">${d.source === 'all' ? 'Всего по рынку' : 'Всего на OKX'}</div><b>${mln(d.total)}</b></div><div class="card"><div class="lbl">Лонги</div><b class="dn">${grp(share, 0)}%</b></div></div></div>
 <div class="lq"><div class="card ch"><div class="lbl">По часам, млн $ (шорты вверх, лонги вниз)</div>${liqChart(d.hours, 640, 380)}</div>
  <div class="card co"><div class="lbl">По монетам</div>${rows}</div></div>
 <div class="foot wfoot"><span>${d.source === 'all' ? `Данные: Coinalyze · ${esc((d.exchanges || []).slice(0, 6).join(', ') || 'Binance, Bybit, OKX и др.')} — бессрочные фьючерсы` : 'Данные: OKX (USDT-фьючерсы) · только одна биржа, по рынку в целом суммы в разы больше'}</span><span><b>@Filin1Radar</b></span></div>
</div>`, `.lq{display:grid;grid-template-columns:680px 1fr;gap:18px;margin-top:22px}.ch,.co{padding:18px 20px}.ch svg{display:block;margin-top:8px}
.lr{display:grid;grid-template-columns:70px 1fr;grid-template-rows:auto auto;column-gap:14px;padding:12px 0;border-bottom:1px solid var(--line)}.lr:last-child{border:0}
.lr .s{grid-row:span 2;font-size:22px;font-weight:900;align-self:center}.bar{display:flex;gap:3px;height:14px}.bar div{border-radius:6px;min-width:3px}.bar .l{background:var(--rd)}.bar .sh{background:var(--gr)}
.nums{display:flex;justify-content:space-between;font-size:17px;font-weight:800;margin-top:6px}`);
}

// ---------- FUTURES WEEKLY GAP ----------
function gapChart(es, W, H) {
  const pad = { l: 96, r: 30, t: 30, b: 40 };
  const all = [...es.before, es.fri, es.open, ...es.after];
  let mn = Math.min(...all), mx = Math.max(...all); const m = (mx - mn) * .15 || 5; mn -= m; mx += m;
  const n = es.before.length + es.after.length + 3; // 3 empty slots mark the weekend
  const x = i => pad.l + i / (n - 1) * (W - pad.l - pad.r), y = v => pad.t + (mx - v) / (mx - mn) * (H - pad.t - pad.b);
  const step = niceStep(mx - mn, 4);
  let s = '';
  for (let t = Math.ceil(mn / step) * step; t <= mx; t += step) s += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(t)}" y2="${y(t)}" stroke="#2A2620"/><text x="${pad.l - 14}" y="${y(t) + 6}" text-anchor="end" class="ax">${grp(t)}</text>`;
  const up = es.open >= es.fri, col = up ? '#2FD27A' : '#FF4D4F';
  const bx = es.before.length - 1, ax = es.before.length + 3;
  s += `<rect x="${x(bx)}" y="${Math.min(y(es.fri), y(es.open))}" width="${x(ax) - x(bx)}" height="${Math.max(3, Math.abs(y(es.fri) - y(es.open)))}" fill="${col}" opacity=".22"/>`;
  s += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y(es.fri)}" y2="${y(es.fri)}" stroke="#F7A600" stroke-width="2" stroke-dasharray="8 7"/>`;
  s += `<text x="${W - pad.r}" y="${y(es.fri) + (up ? 26 : -12)}" text-anchor="end" style="fill:#F7A600;font-size:17px;font-weight:700">закрытие пятницы ${grp(es.fri)}</text>`;
  const line = (arr, off) => arr.map((v, i) => `${i ? 'L' : 'M'}${x(off + i)},${y(v)}`).join('');
  s += `<path d="${line(es.before, 0)}" fill="none" stroke="#9A958C" stroke-width="3"/>`;
  s += `<path d="${line(es.after, ax)}" fill="none" stroke="${col}" stroke-width="3.5"/>`;
  s += `<circle cx="${x(ax)}" cy="${y(es.open)}" r="7" fill="${col}"/>`;
  s += `<text x="${(x(bx) + x(ax)) / 2}" y="${(y(es.fri) + y(es.open)) / 2 + 6}" text-anchor="middle" style="fill:${col};font-size:17px;font-weight:800">ГЭП</text><text x="${(x(bx) + x(ax)) / 2}" y="${H - 12}" text-anchor="middle" class="ax">выходные</text><text x="${x(0)}" y="${H - 12}" class="ax">пятница</text><text x="${W - pad.r}" y="${H - 12}" text-anchor="end" class="ax">открытие недели</text>`;
  return `<svg width="${W}" height="${H}">${s}</svg>`;
}
function gap(d) {
  const sg = v => `${v >= 0 ? '+' : '−'}${grp(Math.abs(v), 2)}%`;
  const es = d.es, nq = d.nq, up = es.gap >= 0;
  const k = kyivParts();
  return doc(`<div id="card" class="page wide">
 <div class="hdr">${brand}<div class="pill"><b>ОТКРЫТИЕ НЕДЕЛИ</b><span>${k.day} ${MON[k.mon]} ${k.year}</span></div></div>
 <div class="ttl"><div><h1 style="font-size:36px;white-space:nowrap">S&amp;P 500 ОТКРЫЛСЯ ${up ? 'ВЫШЕ' : 'НИЖЕ'} ПЯТНИЦЫ: ${sg(es.gap)}</h1><p>Гэп ${up ? 'снизу' : 'сверху'}: ${grp(Math.min(es.fri, es.open))}–${grp(Math.max(es.fri, es.open))} · ${es.filled ? 'уже закрыт' : 'пока не закрыт'}</p></div>
  <div class="sum"><div class="card"><div class="lbl">S&amp;P 500 сейчас</div><b class="${es.now >= 0 ? 'up' : 'dn'}">${sg(es.now)}</b></div><div class="card"><div class="lbl">Nasdaq 100 открытие</div><b class="${nq.gap >= 0 ? 'up' : 'dn'}">${sg(nq.gap)}</b></div></div></div>
 <div class="card" style="margin-top:20px;padding:14px 18px">${gapChart(es, 1144, 350)}</div>
 <div class="foot wfoot"><span>Данные: Yahoo Finance · ES=F, NQ=F · пятница ${grp(es.fri)} → открытие ${grp(es.open)}</span><span><b>@Filin1Radar</b></span></div>
</div>`);
}


// ---------- MARKET TODAY (heatmap) ----------
function squarify(items, x, y, w, h) {
  // items: [{v,...}] sorted desc; returns [{...item, x,y,w,h}]
  const out = [], total = items.reduce((a, b) => a + b.v, 0);
  let rest = items.map(i => ({ ...i, a: i.v / total * w * h }));
  while (rest.length) {
    const side = Math.min(w, h); let row = [rest[0]], best = worst(row, side), i = 1;
    while (i < rest.length) { const r2 = [...row, rest[i]], w2 = worst(r2, side); if (w2 > best) break; row = r2; best = w2; i++; }
    const sum = row.reduce((a, b) => a + b.a, 0);
    if (w >= h) { const cw = sum / h; let cy = y; row.forEach(r => { const rh = r.a / cw; out.push({ ...r, x, y: cy, w: cw, h: rh }); cy += rh; }); x += cw; w -= cw; }
    else { const rh = sum / w; let cx = x; row.forEach(r => { const cw = r.a / rh; out.push({ ...r, x: cx, y, w: cw, h: rh }); cx += cw; }); y += rh; h -= rh; }
    rest = rest.slice(row.length);
  }
  return out;
  function worst(row, side) { const s = row.reduce((a, b) => a + b.a, 0), mx = Math.max(...row.map(r => r.a)), mn = Math.min(...row.map(r => r.a)); return Math.max(side * side * mx / (s * s), s * s / (side * side * mn)); }
}
function heatColor(v) {
  const t = Math.max(-1, Math.min(1, v / 7));
  const mix = (a, b, k) => a.map((c, i) => Math.round(c + (b[i] - c) * k));
  const mid = [46, 43, 40], g = [22, 163, 84], r = [214, 48, 49];
  const c = t >= 0 ? mix(mid, g, Math.pow(t, .7)) : mix(mid, r, Math.pow(-t, .7));
  return `rgb(${c.join(',')})`;
}
function heatmap(coins, W, H) {
  const items = coins.map(c => ({ ...c, v: Math.pow(c.cap, .55) })).sort((a, b) => b.v - a.v);
  const tiles = squarify(items, 0, 0, W, H);
  return `<div class="hm" style="width:${W}px;height:${H}px">${tiles.map(t => {
    const s = Math.min(t.w, t.h), fs = Math.max(13, Math.min(46, s * .26)), big = t.w > 150 && t.h > 110;
    const sg = (t.chg >= 0 ? '+' : '−') + grp(Math.abs(t.chg), Math.abs(t.chg) < 10 ? 1 : 0) + '%';
    return `<div class="tl" style="left:${t.x + 2}px;top:${t.y + 2}px;width:${t.w - 4}px;height:${t.h - 4}px;background:${heatColor(t.chg)}">
<b style="font-size:${fs}px">${esc(t.sym)}</b>${s > 46 ? `<span style="font-size:${Math.max(12, fs * .56)}px">${sg}</span>` : ''}${big ? `<small>${price(t.price)}</small>` : ''}</div>`;
  }).join('')}</div>`;
}
function meter(val, stops, label, sub) {
  return `<div class="mt"><div class="mh"><span class="lbl">${label}</span><b>${val}</b></div><div class="mbar" style="background:linear-gradient(90deg,${stops})"><i style="left:${Math.max(1, Math.min(99, val))}%"></i></div><div class="ms">${sub}</div></div>`;
}
function verdict(d) {
  const c = d.median != null ? (d.capChg + d.median) / 2 : d.capChg, br = d.up / d.n;
  const b = d.btc.chg, m = d.median ?? c;
  if (Math.abs(b) < .7 && m >= 1.2 && br > .65) return ['АЛЬТЫ ТЯНУТ РЫНОК', 'up'];
  if (Math.abs(b) < .7 && m <= -1.2 && br < .35) return ['АЛЬТЫ ПОД ДАВЛЕНИЕМ', 'dn'];
  if (b >= 1.5 && m < b - 2) return ['BITCOIN ВЕДЁТ РЫНОК', 'up'];
  if (b <= -1.5 && m > b + 2) return ['BITCOIN ДАВИТ НА РЫНОК', 'dn'];
  if (c >= 3) return ['РЫНОК РАСТЁТ', 'up'];
  if (c >= 1) return [br > .75 && c >= 1.5 ? 'ШИРОКИЙ РОСТ' : 'УВЕРЕННЫЙ ПЛЮС', 'up'];
  if (c >= 0) return ['ОСТОРОЖНЫЙ ПЛЮС', 'up'];
  if (c > -1) return ['ЛЁГКИЙ МИНУС', 'dn'];
  if (c > -3) return [br < .3 ? 'ШИРОКОЕ СНИЖЕНИЕ' : 'РЫНОК ПОД ДАВЛЕНИЕМ', 'dn'];
  return ['РАСПРОДАЖА', 'dn'];
}
function market(d) {
  const k = kyivParts();
  const hh = new Date().toLocaleTimeString('ru-RU', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' });
  const [vt, vc] = verdict(d);
  const glow = d.capChg >= 1 ? '47,210,122' : d.capChg <= -1 ? '255,77,79' : '247,166,0';
  const sg = (v, dd = 1) => (v >= 0 ? '+' : '−') + grp(Math.abs(v), dd) + '%';
  const lead = d.gainers[0], lag = d.losers[0];
  const sub = `Растут ${d.up} из ${d.n} монет топ-100 · лидер ${lead.sym} ${sg(lead.chg)} · аутсайдер ${lag.sym} ${sg(lag.chg)}`;
  const nm = n => n.replace(/\s*\(.*?\)/g, '').replace(/^Decentralized Finance$/, 'DeFi').slice(0, 26);
  // rotating spotlight: changes every run (2 slots a day)
  const turn = (Math.floor(Date.now() / 864e5) * 2 + (k.hour >= 15 ? 1 : 0)) % 3;
  const mv = (arr, cls) => arr.map(c => `<div class="mr"><b>${esc(c.sym)}</b><span>${price(c.price)}</span><em class="${cls}">${sg(c.chg)}</em></div>`).join('');
  const movers = `<div class="lbl">Лидеры и аутсайдеры · топ-100 · 24 ч</div><div class="mv"><div>${mv(d.gainers, 'up')}</div><div>${mv(d.losers, 'dn')}</div></div>`;
  const smx = Math.max(1, ...d.sectors.map(s => Math.abs(s.chg)));
  const sectors = d.sectors.length >= 4 ? `<div class="lbl">Сектора рынка · изменение капитализации за 24 ч</div><div class="sc">${[...d.sectors.slice(0, 4), ...d.sectors.slice(-4)].filter((s, i, a) => a.indexOf(s) === i).map(s => `<div class="sr"><span>${esc(nm(s.name))}</span><div class="st"><i class="${s.chg >= 0 ? 'p' : 'n'}" style="width:${Math.max(3, Math.abs(s.chg) / smx * 100)}%"></i></div><em class="${s.chg >= 0 ? 'up' : 'dn'}">${sg(s.chg)}</em></div>`).join('')}</div>` : movers;
  const L = d.liq24;
  const liqHtml = L ? (() => { const ls = L.long / L.total * 100, mx = Math.max(...L.hours) || 1;
    return `<div class="lbl">Ликвидации за 24 ч</div><div class="lq2"><b>${mln(L.total)}</b><span>${ls >= 60 ? 'выносило лонги' : ls <= 40 ? 'выносило шорты' : 'в обе стороны'}</span></div>
<div class="ls"><i style="width:${ls}%"></i></div><div class="ln"><span class="dn">Лонги ${mln(L.long)}</span><span class="up">Шорты ${mln(L.short)}</span></div>
<div class="lh">${L.hours.map(v => `<i style="height:${Math.max(4, v / mx * 100)}%"></i>`).join('')}</div>`; })() : movers;
  const spot = [sectors, movers, liqHtml][turn];
  const spot2 = turn === 2 ? sectors : liqHtml;
  const fngStops = '#FF4D4F,#FF8A3D 30%,#9A958C 50%,#9BD35A 70%,#2FD27A';
  const altStops = '#F7931A,#C9A15A 50%,#8EA2FF';
  return doc(`<div id="card" class="page mk" style="--glow:${glow}">
 <div class="hdr">${brand}<div class="pill"><b>КРИПТОРЫНОК СЕГОДНЯ</b><span>${k.day} ${MON[k.mon]} · ${DOW[k.wd]} · ${hh}</span></div></div>
 <div class="hero">
  <div><div class="lbl">Состояние рынка</div><h1 class="${vc}">${vt}</h1><p>${esc(sub)}</p></div>
  <div class="card bt"><div class="bh"><span class="coin">₿</span><div><div class="lbl">Bitcoin</div><b>${price(d.btc.price)}</b></div><div class="bc">${chg(d.btc.chg)}<small>7 д ${sg(d.btc.ch7)}</small></div></div>${spark(d.btc.spark, 380, 62, d.btc.ch7 >= 0, 'bt')}<div class="rg"><span>мин 24ч ${price(d.btc.lo)}</span><span>макс 24ч ${price(d.btc.hi)}</span></div></div>
 </div>
 <div class="main">
  <div class="card hmw"><div class="hmh"><span class="lbl">Тепловая карта · топ-30 · 24 ч</span><span class="hl"><i style="background:${heatColor(-7)}"></i>−7%<i style="background:${heatColor(0)}"></i>0<i style="background:${heatColor(7)}"></i>+7%</span></div>${heatmap(d.heat, 748, 552)}</div>
  <div class="side">
   <div class="card kp"><div><div class="lbl">Капитализация</div><b>${big(d.cap).replace(' трлн', 'T').replace(' млрд', 'B')}</b>${chg(d.capChg)}</div><div><div class="lbl">Объём 24 ч</div><b>${big(d.vol).replace(' трлн', 'T').replace(' млрд', 'B')}</b><small>${grp(d.vol / d.cap * 100, 1)}% от кап.</small></div>
    <div><div class="lbl">Доминация BTC</div><b>${grp(d.dom, 1)}%</b></div><div><div class="lbl">Доминация ETH</div><b>${grp(d.domEth, 1)}%</b></div></div>
   <div class="card">${meter(d.fng.now, fngStops, 'Страх и жадность', `${d.fng.label} · вчера ${d.fng.yesterday} · неделя назад ${d.fng.week}`)}</div>
   <div class="card">${meter(d.alt, altStops, 'Сезон альтов', d.alt >= 75 ? 'АЛЬТСЕЗОН · альты сильнее BTC' : d.alt <= 25 ? 'СЕЗОН BITCOIN · BTC сильнее альтов' : 'НЕЙТРАЛЬНО · ' + d.alt + '% альтов из топ-50 обгоняют BTC за 30 дней')}</div>
   <div class="card br"><div class="mh"><span class="lbl">Ширина рынка · топ-100</span><b><span class="up">${d.up}</span> / <span class="dn">${d.down}</span></b></div><div class="bb"><i style="width:${d.up / d.n * 100}%"></i></div><div class="ms">растут / падают за 24 часа</div></div>
  </div>
 </div>
 <div class="bot"><div class="card sp">${spot}</div><div class="card sp">${spot2}</div></div>
 <div class="foot" style="margin-top:18px"><span>Данные: CoinGecko · alternative.me${L ? ' · Coinalyze' : ''}</span><span><b>@Filin1Radar</b></span></div>
</div>`, `
.mk{width:1280px;padding:40px 46px 30px;background:radial-gradient(900px 520px at 88% -12%,rgba(var(--glow),.24),transparent 60%),radial-gradient(700px 500px at -10% 112%,rgba(247,120,0,.14),transparent 60%),var(--bg)}
.hero{display:grid;grid-template-columns:1fr 440px;gap:22px;margin-top:26px;align-items:stretch}
.hero h1{font-size:60px;font-weight:900;letter-spacing:-1px;margin:8px 0 10px;line-height:1}.hero p{font-size:19px;color:var(--muted);font-weight:600;line-height:1.4}
.bt{padding:16px 22px}.bh{display:flex;align-items:center;gap:14px}.bh .coin{width:48px;height:48px;border-radius:50%;background:#F7931A;color:#111;display:grid;place-items:center;font-weight:900;font-size:26px}
.bh b{font-size:36px;font-weight:900;letter-spacing:-.5px}.bc{margin-left:auto;text-align:right}.bc small{display:block;color:var(--muted);font-size:15px;font-weight:700;margin-top:6px}
.bt svg{display:block;margin-top:6px}.rg{display:flex;justify-content:space-between;font-size:14px;color:var(--muted);font-weight:700}
.main{display:grid;grid-template-columns:780px 1fr;gap:18px;margin-top:18px}
.hmw{padding:14px 16px 16px}.hmh{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.hl{font-size:14px;color:var(--muted);font-weight:700;display:flex;align-items:center;gap:6px}.hl i{width:16px;height:12px;border-radius:3px;display:inline-block;margin-left:8px}
.hm{position:relative}.tl{position:absolute;border-radius:10px;display:flex;flex-direction:column;align-items:center;justify-content:center;overflow:hidden;text-align:center;line-height:1.05;box-shadow:inset 0 0 0 1px rgba(255,255,255,.06)}
.tl b{font-weight:900;letter-spacing:-.5px;color:#fff}.tl span{font-weight:800;color:rgba(255,255,255,.92);margin-top:3px}.tl small{font-size:14px;font-weight:700;color:rgba(255,255,255,.75);margin-top:5px}
.side{display:flex;flex-direction:column;gap:14px}.side .card{padding:14px 18px}
.kp{display:grid;grid-template-columns:1fr 1fr;gap:12px 16px}.kp b{display:block;font-size:28px;font-weight:900;margin:4px 0 4px;white-space:nowrap}.kp small{font-size:14px;color:var(--muted);font-weight:700}.kp .chg{font-size:15px;padding:3px 8px}
.mh{display:flex;justify-content:space-between;align-items:baseline}.mh b{font-size:30px;font-weight:900}
.mbar{position:relative;height:12px;border-radius:7px;margin:10px 0 8px}.mbar i{position:absolute;top:-6px;width:8px;height:24px;margin-left:-4px;border-radius:4px;background:#F3F1EC;box-shadow:0 0 0 3px #0A0A0D}
.ms{font-size:14px;color:var(--muted);font-weight:700}
.bb{height:12px;border-radius:7px;background:var(--rd);margin:10px 0 8px;overflow:hidden}.bb i{display:block;height:100%;background:var(--gr)}
.bot{display:grid;grid-template-columns:1fr 1fr;gap:18px;margin-top:18px}.sp{padding:16px 20px;min-height:236px}
.mv{display:grid;grid-template-columns:1fr 1fr;gap:20px;margin-top:10px}.mr{display:grid;grid-template-columns:1fr auto 92px;gap:10px;align-items:center;height:52px;border-bottom:1px solid var(--line);font-size:20px}.mr:last-child{border:0}
.mr b{font-weight:900}.mr span{color:var(--muted);font-weight:700;font-size:17px}.mr em{font-style:normal;font-weight:900;text-align:right}
.sc{margin-top:8px}.sr{display:grid;grid-template-columns:230px 1fr 82px;gap:12px;align-items:center;height:23.5px;font-size:15px;font-weight:700}.sr em{font-style:normal;font-weight:900;text-align:right}
.st{height:10px;background:#1C1A20;border-radius:6px;overflow:hidden}.st i{display:block;height:100%;border-radius:6px}.st i.p{background:var(--gr)}.st i.n{background:var(--rd)}
.lq2{display:flex;align-items:baseline;gap:14px;margin-top:8px}.lq2 b{font-size:38px;font-weight:900}.lq2 span{color:var(--muted);font-weight:700;font-size:17px}
.ls{height:12px;border-radius:7px;background:var(--gr);overflow:hidden;margin-top:10px}.ls i{display:block;height:100%;background:var(--rd)}
.ln{display:flex;justify-content:space-between;font-size:16px;font-weight:800;margin-top:6px}
.lh{display:flex;align-items:flex-end;gap:3px;height:62px;margin-top:12px}.lh i{flex:1;background:linear-gradient(180deg,var(--or2),var(--or));border-radius:3px 3px 0 0;opacity:.85}`);
}


function heatmap2(coins, W, H) {
  const items = coins.map(c => ({ ...c, v: Math.pow(c.cap, .5) })).sort((a, b) => b.v - a.v);
  const tiles = squarify(items, 0, 0, W, H);
  return `<div class="hm2" style="width:${W}px;height:${H}px">${tiles.map((t, i) => {
    const up = t.chg >= 0, k = Math.min(1, Math.abs(t.chg) / 6);
    const base = up ? [18, 120 + 90 * k, 70 + 20 * k] : [140 + 95 * k, 34, 44];
    const c1 = `rgb(${base.map(v => Math.round(Math.min(255, v * 1.18))).join(',')})`, c2 = `rgb(${base.map(v => Math.round(v * .55)).join(',')})`;
    const gap = 5, w = t.w - gap, h = t.h - gap, s = Math.min(w, h);
    const fs = Math.max(14, Math.min(54, s * .27)), big = w > 170 && h > 120;
    const sg = Math.abs(t.chg) < .05 ? '0,0%' : (up ? '+' : '−') + grp(Math.abs(t.chg), Math.abs(t.chg) < 10 ? 1 : 0) + '%';
    const sp = big && t.spark?.length > 2 ? (() => { const v = t.spark, mn = Math.min(...v), mx = Math.max(...v), r = mx - mn || 1;
      const d = v.map((y, j) => `${(j / (v.length - 1) * w).toFixed(1)},${(h - 8 - (y - mn) / r * h * .38).toFixed(1)}`).join(' ');
      return `<svg class="hsp" width="${w}" height="${h}"><polyline points="${d}" fill="none" stroke="rgba(255,255,255,.35)" stroke-width="3" stroke-linejoin="round"/></svg>`; })() : '';
    return `<div class="t2" style="left:${t.x}px;top:${t.y}px;width:${w}px;height:${h}px;background:linear-gradient(160deg,${c1},${c2});box-shadow:0 0 ${10 + 26 * k}px rgba(${up ? '47,224,122' : '255,77,79'},${.15 + .35 * k}),inset 0 1px 0 rgba(255,255,255,.25)">${sp}
<b style="font-size:${fs}px">${esc(t.sym)}</b>${s > 50 ? `<span style="font-size:${Math.max(13, fs * .52)}px">${sg}</span>` : ''}${big ? `<small>${price(t.price)}</small>` : ''}</div>`;
  }).join('')}</div>`;
}

// ---------- MARKET TODAY v2 (owl hero, mood-driven) ----------
function ring(val, color, label, sub, id) {
  const R = 62, C = 2 * Math.PI * R, v = Math.max(0, Math.min(100, val));
  return `<div class="rg2"><svg width="118" height="118" viewBox="0 0 160 160"><defs><filter id="f${id}"><feGaussianBlur stdDeviation="4"/></filter></defs>
<circle cx="80" cy="80" r="${R}" stroke="#26232B" stroke-width="14" fill="none"/>
<circle cx="80" cy="80" r="${R}" stroke="${color}" stroke-width="14" fill="none" stroke-linecap="round" stroke-dasharray="${C * v / 100} ${C}" transform="rotate(-90 80 80)" filter="url(#f${id})" opacity=".7"/>
<circle cx="80" cy="80" r="${R}" stroke="${color}" stroke-width="14" fill="none" stroke-linecap="round" stroke-dasharray="${C * v / 100} ${C}" transform="rotate(-90 80 80)"/>
<text x="80" y="92" text-anchor="middle" style="font-size:40px;font-weight:900;fill:#fff">${Math.round(val)}</text></svg>
<div><div class="rl">${label}</div><div class="rs" style="color:${color}">${sub}</div></div></div>`;
}
const MOOD = {
  up: { c: '#2FE07A', rgb: '47,224,122', tint: 'rgba(30,200,110,.35)' },
  dn: { c: '#FF4D4F', rgb: '255,77,79', tint: 'rgba(230,40,50,.38)' },
  alt: { c: '#B77BFF', rgb: '183,123,255', tint: 'rgba(150,90,255,.35)' },
  flat: { c: '#F7A600', rgb: '247,166,0', tint: 'rgba(247,166,0,.18)' },
};
const OWL_SAYS = {
  'АЛЬТЫ ТЯНУТ РЫНОК': ['Альты бегут впереди биткоина — смотрим, хватит ли объёмов', 'Биткоин отдыхает, альты работают'],
  'АЛЬТЫ ПОД ДАВЛЕНИЕМ': ['Альты сливают сильнее биткоина — осторожнее с плечами', 'Биткоин держится, альтам тяжело'],
  'BITCOIN ВЕДЁТ РЫНОК': ['Биткоин тащит рынок за собой — альты догоняют', 'День биткоина: деньги идут в первую монету'],
  'BITCOIN ДАВИТ НА РЫНОК': ['Биткоин тянет рынок вниз — следим за уровнями', 'Первая монета под давлением, альты держатся'],
  'РЫНОК РАСТЁТ': ['Быки проснулись — главное не гнаться за зелёными свечами', 'Зелёный день на рынке'],
  'ШИРОКИЙ РОСТ': ['Растёт почти всё — настроение улучшается', 'Покупатели вернулись по всему рынку'],
  'УВЕРЕННЫЙ ПЛЮС': ['Рынок спокойно подрастает', 'Покупатели понемногу берут своё'],
  'ОСТОРОЖНЫЙ ПЛЮС': ['Рынок думает, но склоняется к росту', 'Тихий плюс — импульса пока нет'],
  'ЛЁГКИЙ МИНУС': ['Рынок немного выдыхает — без паники', 'Небольшая коррекция, ждём импульс'],
  'РЫНОК ПОД ДАВЛЕНИЕМ': ['Продавцы сильнее — смотрим на поддержки', 'Рынок под давлением, кэш тоже позиция'],
  'ШИРОКОЕ СНИЖЕНИЕ': ['Падает почти всё — рынок нервничает', 'Красный день по всему рынку'],
  'РАСПРОДАЖА': ['Жёсткая распродажа — паника не стратегия', 'Красный день: эмоции на максимуме'],
};
function marketV2(d) {
  const k = kyivParts();
  const hh = new Date().toLocaleTimeString('ru-RU', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' });
  const [vt, vc] = verdict(d);
  const key = /АЛЬТЫ ТЯНУТ/.test(vt) || d.alt >= 75 && vc === 'up' ? 'alt' : Math.abs((d.capChg + (d.median ?? d.capChg)) / 2) < .4 ? 'flat' : vc;
  const M = MOOD[key];
  const turn = Math.floor(Date.now() / 3600e3);
  const says = (OWL_SAYS[vt] || ['Следим за рынком'])[turn % 2];
  const sg = (v, dd = 1) => (v >= 0 ? '+' : '−') + grp(Math.abs(v), dd) + '%';
  const words = vt.split(' '), half = Math.ceil(words.length / 2);
  const title = words.length > 2 ? words.slice(0, half).join(' ') + '<br>' + words.slice(half).join(' ') : vt;
  const mover = (c, up) => `<div class="mv2 ${up ? 'u' : 'd'}"><b>${esc(c.sym)}</b><em>${sg(c.chg)}</em><span>${price(c.price)}</span></div>`;
  const fcol = d.fng.now < 25 ? '#FF4D4F' : d.fng.now < 45 ? '#FF8A3D' : d.fng.now <= 55 ? '#C9C2B4' : '#2FE07A';
  const acol = d.alt >= 75 ? '#B77BFF' : d.alt <= 25 ? '#F7931A' : '#C9A15A';
  const bcol = d.up / d.n >= .5 ? '#2FE07A' : '#FF4D4F';
  const L = d.liq24, ls = L ? L.long / L.total * 100 : 0;
  return doc(`<div id="card" class="m2" style="--c:${M.c};--rgb:${M.rgb}">
 <div class="hero2"><div class="owl" style="background-image:url(${A('owl-hoodie.png')})"></div><div class="tint" style="background:${M.tint}"></div><div class="fade"></div>
  <div class="hc">
   <div class="tp">${brand}</div>
   <div class="tag">КРИПТОРЫНОК СЕГОДНЯ · ${k.day} ${MON[k.mon]} · ${hh}</div>
   <h1>${title}</h1>
   <div class="bub">🦉 ${esc(says)}</div>
   <div class="bx"><span class="coin">₿</span><b>${price(d.btc.price)}</b><em class="${d.btc.chg >= 0 ? 'up' : 'dn'}">${sg(d.btc.chg, 2)}</em><small>за 24 ч</small></div>
  </div>
 </div>
 <div class="row3">
  <div class="kp2"><span>Капитализация</span><b>${big(d.cap).replace(' трлн', 'T').replace(' млрд', 'B')}</b><em class="${d.capChg >= 0 ? 'up' : 'dn'}">${sg(d.capChg)}</em></div>
  <div class="kp2"><span>Объём 24 ч</span><b>${big(d.vol).replace(' трлн', 'T').replace(' млрд', 'B')}</b><em style="color:var(--muted)">${grp(d.vol / d.cap * 100, 1)}% от кап.</em></div>
  <div class="kp2"><span>Доминация BTC</span><b>${grp(d.dom, 1)}%</b><em style="color:var(--muted)">ETH ${grp(d.domEth, 1)}%</em></div>
  <div class="kp2"><span>Ликвидации 24 ч</span><b>${L ? mln(L.total).replace(' млн', 'M') : '—'}</b><em class="${ls >= 60 ? 'dn' : ls <= 40 ? 'up' : ''}" style="${ls > 40 && ls < 60 ? 'color:var(--muted)' : ''}">${L ? (ls >= 60 ? 'лонги ' + Math.round(ls) + '%' : ls <= 40 ? 'шорты ' + Math.round(100 - ls) + '%' : 'поровну') : ''}</em></div>
 </div>
 <div class="hw2"><div class="hh2"><h3>🔥 Тепловая карта рынка</h3><span>топ-20 · изменение за 24 ч · линия — цена за сутки</span></div>${heatmap2(d.heat.slice(0, 20), 1160, 390)}</div>
 <div class="mid2">
  <div class="pn"><h3>🚀 Ракеты дня</h3>${d.gainers.map(c => mover(c, true)).join('')}</div>
  <div class="pn"><h3>🩸 Аутсайдеры</h3>${d.losers.map(c => mover(c, false)).join('')}</div>
 </div>
 <div class="rings">
  ${ring(d.fng.now, fcol, 'Страх и жадность', d.fng.label.replace('ЭКСТРЕМАЛЬНЫЙ', 'СИЛЬНЫЙ').replace('ЭКСТРЕМАЛЬНАЯ', 'СИЛЬНАЯ'), 'a')}
  ${ring(d.alt, acol, 'Сезон альтов', d.alt >= 75 ? 'АЛЬТСЕЗОН' : d.alt <= 25 ? 'СЕЗОН BITCOIN' : 'НЕЙТРАЛЬНО', 'b')}
  ${ring(d.up / d.n * 100, bcol, 'Монет в плюсе', `${d.up} из ${d.n}`, 'c')}
 </div>
 ${(d.events || []).length && d.showEvents ? `<div class="ev2"><h3>📅 Сегодня на радаре</h3>${d.events.slice(0, 4).map(e => `<div class="er"><i>${e.time}</i><span>${esc(e.title)}</span>${e.high ? '<em>ВАЖНО</em>' : ''}</div>`).join('')}</div>` : ''}
 <div class="foot2"><span>CoinGecko · alternative.me${L ? ' · Coinalyze' : ''}</span><b>@Filin1Radar</b></div>
</div>`, `
.m2{width:1280px;background:radial-gradient(900px 600px at 50% 120%,rgba(var(--rgb),.22),transparent 60%),#0A0A0D;padding-bottom:34px;position:relative;overflow:hidden}
.hero2{position:relative;height:520px;overflow:hidden}
.owl{position:absolute;right:-20px;top:0;width:640px;height:540px;background-size:cover;background-position:center 30%;-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 35%),linear-gradient(0deg,transparent 0%,#000 20%);-webkit-mask-composite:source-in;mask-composite:intersect}
.tint{position:absolute;right:-20px;top:0;width:640px;height:540px;mix-blend-mode:color;-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 35%)}
.fade{position:absolute;inset:0;background:linear-gradient(90deg,#0A0A0D 0%,#0A0A0D 45%,rgba(10,10,13,.4) 60%,rgba(10,10,13,0) 72%),linear-gradient(0deg,#0A0A0D 0%,rgba(10,10,13,0) 25%)}
.hc{position:absolute;left:52px;top:36px;bottom:30px;width:720px;display:flex;flex-direction:column;align-items:flex-start}.hc .bx{margin-top:auto}
.tag{display:inline-block;margin-top:24px;padding:10px 18px;border-radius:14px;border:2px solid rgba(var(--rgb),.6);background:rgba(var(--rgb),.12);color:var(--c);font-weight:800;font-size:20px;letter-spacing:1.5px}
.hc h1{font-size:80px;font-weight:900;line-height:.96;letter-spacing:-2px;margin-top:22px;color:#fff;text-shadow:0 0 40px rgba(var(--rgb),.55)}
.hc h1{background:linear-gradient(180deg,#fff 10%,var(--c) 120%);-webkit-background-clip:text;color:transparent}
.bub{margin-top:18px;display:inline-block;font-size:24px;font-weight:700;color:#EDE8DF;background:rgba(20,19,24,.85);border:1.5px solid #3A352E;border-radius:18px 18px 18px 4px;padding:14px 20px;max-width:640px;line-height:1.3}
.bx{display:flex;align-items:center;gap:16px;margin-top:30px}.bx .coin{width:58px;height:58px;border-radius:50%;background:#F7931A;color:#111;display:grid;place-items:center;font-weight:900;font-size:32px;box-shadow:0 0 30px rgba(247,147,26,.6)}
.bx b{font-size:58px;font-weight:900;letter-spacing:-1px}.bx em{font-style:normal;font-size:30px;font-weight:900}.bx small{color:var(--muted);font-size:18px;font-weight:700}
.row3{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;padding:0 46px;margin-top:-10px;position:relative}
.kp2{background:linear-gradient(180deg,#19171D,#121115);border:1.5px solid #2A2620;border-radius:20px;padding:18px 20px}
.kp2 span{display:block;font-size:15px;letter-spacing:1.5px;color:var(--muted);font-weight:700;text-transform:uppercase}.kp2 b{display:block;font-size:40px;font-weight:900;margin:6px 0 2px}.kp2 em{font-style:normal;font-weight:800;font-size:19px}
.mid2{display:grid;grid-template-columns:1fr 1fr;gap:16px;padding:0 46px;margin-top:16px}
.pn{background:linear-gradient(180deg,#19171D,#121115);border:1.5px solid #2A2620;border-radius:20px;padding:16px 20px}.pn h3{font-size:24px;font-weight:900;margin-bottom:8px}
.mv2{display:grid;grid-template-columns:1fr auto 130px;align-items:center;gap:14px;height:50px;border-top:1px solid #2A2620}
.mv2 b{font-size:30px;font-weight:900}.mv2 span{font-size:20px;color:var(--muted);font-weight:700;text-align:right}
.mv2 em{font-style:normal;font-size:28px;font-weight:900;padding:4px 14px;border-radius:12px}.mv2.u em{color:#2FE07A;background:rgba(47,224,122,.13)}.mv2.d em{color:#FF4D4F;background:rgba(255,77,79,.13)}
.rings{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;padding:0 46px;margin-top:16px}
.rg2{background:linear-gradient(180deg,#19171D,#121115);border:1.5px solid #2A2620;border-radius:20px;padding:12px 16px;display:flex;align-items:center;gap:14px}.rg2 svg{display:block;flex:none}
.rl{font-size:15px;letter-spacing:1.2px;color:var(--muted);font-weight:800;text-transform:uppercase;line-height:1.25}.rs{font-size:20px;font-weight:900;margin-top:4px;letter-spacing:.5px}
.hw2{margin:16px 46px 0;background:linear-gradient(180deg,#19171D,#121115);border:1.5px solid #2A2620;border-radius:20px;padding:16px 16px 11px}
.hh2{display:flex;justify-content:space-between;align-items:baseline;padding:0 4px 12px}.hh2 h3{font-size:24px;font-weight:900}.hh2 span{font-size:15px;color:var(--muted);font-weight:700}
.hm2{position:relative}.t2{position:absolute;border-radius:14px;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;line-height:1.05}
.t2 .hsp{position:absolute;left:0;top:0}.t2 b{position:relative;font-weight:900;color:#fff;letter-spacing:-.5px;text-shadow:0 2px 10px rgba(0,0,0,.35)}
.t2 span{position:relative;font-weight:900;color:#fff;margin-top:4px;background:rgba(0,0,0,.22);padding:2px 10px;border-radius:9px}.t2 small{position:relative;font-size:17px;font-weight:800;color:rgba(255,255,255,.85);margin-top:6px}
.ev2{margin:16px 46px 0;background:linear-gradient(180deg,#19171D,#121115);border:1.5px solid #2A2620;border-radius:20px;padding:16px 22px}.ev2 h3{font-size:24px;font-weight:900;margin-bottom:6px}
.er{display:grid;grid-template-columns:90px 1fr auto;gap:16px;align-items:center;padding:10px 0;border-top:1px solid #2A2620;font-size:21px;font-weight:700}
.er i{font-style:normal;background:rgba(var(--rgb),.15);color:var(--c);border-radius:10px;text-align:center;padding:6px 0;font-weight:900;font-size:18px}.er em{font-style:normal;color:#FF4D4F;font-weight:900;font-size:14px;letter-spacing:1px}
.foot2{display:flex;justify-content:space-between;padding:22px 46px 0;color:var(--muted);font-size:16px;font-weight:600}.foot2 b{color:var(--or)}`);
}

// ---------- FEAR & GREED card ----------
function fngLab(v) { return v < 25 ? 'ЭКСТРЕМАЛЬНЫЙ СТРАХ' : v < 45 ? 'СТРАХ' : v <= 55 ? 'НЕЙТРАЛЬНО' : v < 75 ? 'ЖАДНОСТЬ' : 'ЭКСТРЕМАЛЬНАЯ ЖАДНОСТЬ'; }
function fngColor(v) { return v < 25 ? '#FF4D4F' : v < 45 ? '#FF8A3D' : v <= 55 ? '#E8C547' : v < 75 ? '#9BD35A' : '#2FE07A'; }
const FNG_SAYS = [
  [12, ['Паника на максимуме — рынок боится всего', 'Толпа в ужасе. Именно в такие дни рождаются истории']],
  [25, ['Страх правит рынком — эмоции зашкаливают', 'Рынок нервничает, держим голову холодной']],
  [45, ['Осторожность берёт верх', 'Рынок сомневается — ждёт сигнала']],
  [55, ['Баланс: ни страха, ни эйфории', 'Рынок взвешивает — нейтральная зона']],
  [75, ['Аппетит к риску возвращается', 'Жадность просыпается — следим за перегревом']],
  [101, ['Эйфория! Время быть внимательнее', 'Жадность зашкаливает — рынок разогрет']],
];
function fngCard(d) {
  const k = kyivParts();
  const col = fngColor(d.now);
  const says = FNG_SAYS.find(([lim]) => d.now < lim)[1][k.day % 2];
  // gauge: semicircle 0..100, center (300,300) r=240
  const cx = 300, cy = 300, R = 240;
  const pt = (v, r) => { const a = Math.PI * (1 - v / 100); return [cx + r * Math.cos(a), cy - r * Math.sin(a)]; };
  const arc = (a, b, c) => { const [x1, y1] = pt(a, R), [x2, y2] = pt(b, R); return `<path d="M${x1} ${y1} A${R} ${R} 0 0 1 ${x2} ${y2}" stroke="${c}" stroke-width="44" fill="none" stroke-linecap="butt"/>`; };
  const segs = [[0, 24.5, '#FF4D4F'], [25.5, 44.5, '#FF8A3D'], [45.5, 54.5, '#E8C547'], [55.5, 74.5, '#9BD35A'], [75.5, 100, '#2FE07A']];
  const [nx, ny] = pt(d.now, R - 70);
  const [dx, dy] = pt(d.now, R);
  const ticks = [0, 25, 50, 75, 100].map(v => { const [x, y] = pt(v, R + 40); return `<text x="${x}" y="${y + 6}" text-anchor="middle" style="font-size:20px;font-weight:800;fill:#7C766C">${v}</text>`; }).join('');
  const gauge = `<svg width="600" height="330" viewBox="0 0 600 330"><defs><filter id="gl" x="-100%" y="-100%" width="300%" height="300%"><feGaussianBlur stdDeviation="10"/></filter></defs>
${segs.map(([a, b, c]) => arc(a, b, c).replace('stroke-width="44"', 'stroke-width="44" opacity=".22"')).join('')}
${segs.filter(([a]) => a <= d.now).map(([a, b, c]) => arc(a, Math.min(b, d.now), c)).join('')}
<circle cx="${dx}" cy="${dy}" r="30" fill="${col}" filter="url(#gl)" opacity=".9"/><circle cx="${dx}" cy="${dy}" r="16" fill="#fff" stroke="${col}" stroke-width="6"/>
${ticks}</svg>`;
  const tile = (lbl, v) => `<div class="ft"><span>${lbl}</span><b style="color:${fngColor(v)}">${v}</b><em>${fngLab(v).toLowerCase()}</em></div>`;
  const mx = Math.max(30, d.max30 * 1.15);
  const bars = d.hist.map((v, i) => `<i data-v="${v}" style="height:${Math.max(6, v / mx * 100)}%;background:${fngColor(v)};opacity:${i === d.hist.length - 1 ? 1 : .55}"></i>`).join('');
  const tint = d.now < 45 ? 'rgba(230,40,50,.30)' : d.now <= 55 ? 'rgba(232,197,71,.18)' : 'rgba(40,210,110,.30)';
  return doc(`<div id="card" class="fg" style="--c:${col}">
 <div class="fgo" style="background-image:url(${A('owl-hoodie.png')})"></div><div class="fgt" style="background:${tint}"></div><div class="fgf"></div>
 <div class="fgi">
  <div class="hdr">${brand}<div class="pill"><b>ИНДЕКС СТРАХА И ЖАДНОСТИ</b><span>${k.day} ${MON[k.mon]} · ${DOW[k.wd]}</span></div></div>
  <div class="fgm">
   <div class="gw">${gauge}<div class="gv"><b>${d.now}</b><span>${esc(d.label)}</span></div></div>
   <div class="fsay">🦉 ${esc(says)}</div>
  </div>
  <div class="fts">${tile('Сейчас', d.now)}${tile('Вчера', d.yesterday)}${tile('Неделю назад', d.week)}${tile('Месяц назад', d.month)}</div>
  <div class="fh"><div class="fhh"><span>30 дней</span><span>мин ${d.min30} · макс ${d.max30}</span></div><div class="fb">${bars}</div></div>
  <div class="foot2"><span>alternative.me${d.btc ? ` · BTC ${price(d.btc.price)} (${d.btc.chg >= 0 ? '+' : '−'}${grp(Math.abs(d.btc.chg), 1)}%)` : ''}</span><b>@Filin1Radar</b></div>
 </div>
</div>`, `
.fg{width:1280px;height:1024px;position:relative;overflow:hidden;background:#0A0A0D}
.fgo{position:absolute;right:-60px;top:40px;width:640px;height:620px;background-size:cover;background-position:center 30%;-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 40%),linear-gradient(0deg,transparent 0%,#000 30%);-webkit-mask-composite:source-in}
.fgt{position:absolute;right:-60px;top:40px;width:640px;height:620px;mix-blend-mode:color;-webkit-mask-image:linear-gradient(90deg,transparent 0%,#000 40%)}
.fgf{position:absolute;inset:0;background:radial-gradient(700px 500px at 25% 45%,color-mix(in srgb,var(--c) 18%,transparent),transparent 70%)}
.fgi{position:relative;padding:40px 46px 30px;height:100%;display:flex;flex-direction:column}
.fgm{display:flex;flex-direction:column;align-items:flex-start;margin-top:26px}
.gw{position:relative;width:600px;height:330px}.gv{position:absolute;left:0;right:0;top:128px;text-align:center}
.gv b{display:block;font-size:124px;font-weight:900;line-height:1;color:#fff;text-shadow:0 0 40px var(--c)}
.gv span{display:inline-block;margin-top:10px;font-size:22px;font-weight:900;letter-spacing:2px;color:var(--c)}
.fsay{margin-top:34px;white-space:nowrap;font-size:25px;font-weight:700;color:#EDE8DF;background:rgba(20,19,24,.88);border:1.5px solid #3A352E;border-radius:18px 18px 18px 4px;padding:14px 22px;max-width:680px}
.fts{display:grid;grid-template-columns:repeat(4,1fr);gap:16px;margin-top:auto}
.ft{background:linear-gradient(180deg,#19171D,#121115);border:1.5px solid #2A2620;border-radius:20px;padding:16px 20px}
.ft span{display:block;font-size:15px;letter-spacing:1.5px;color:var(--muted);font-weight:800;text-transform:uppercase}.ft b{display:block;font-size:52px;font-weight:900;line-height:1.1;margin-top:4px}.ft em{font-style:normal;font-size:16px;font-weight:800;color:var(--muted)}
.fh{margin-top:16px;background:linear-gradient(180deg,#19171D,#121115);border:1.5px solid #2A2620;border-radius:20px;padding:14px 20px}
.fhh{display:flex;justify-content:space-between;font-size:15px;letter-spacing:1.5px;color:var(--muted);font-weight:800;text-transform:uppercase}
.fb{display:flex;align-items:flex-end;gap:5px;height:100px;margin-top:26px}.fb i{flex:1;border-radius:5px 5px 2px 2px;position:relative}.fb i::after{content:attr(data-v);position:absolute;top:-20px;left:0;right:0;text-align:center;font-size:12px;font-weight:800;color:#8C867C;font-style:normal}
.foot2{display:flex;justify-content:space-between;padding:18px 0 0;color:var(--muted);font-size:16px;font-weight:600}.foot2 b{color:var(--or)}`);
}

// ---------- WHO BUYS BTC (net taker flow by session) ----------
function flowsCard(d) {
  const k = kyivParts();
  const SC = { asia: '#9AA0B4', eu: '#2BB3C0', us: '#9B8CFF', late: '#4F74FF' };
  const bn = v => (v >= 0 ? '+' : '−') + '$' + (Math.abs(v) >= 1e9 ? grp(Math.abs(v) / 1e9, 2) + ' млрд' : grp(Math.abs(v) / 1e6, 0) + ' млн');
  const W3 = d.weeks.slice(1), sum = (o, kk) => W3.reduce((a, w) => a + w[o][kk], 0);
  const P = { asia: sum('perp', 'asia'), eu: sum('perp', 'eu'), us: sum('perp', 'us'), late: sum('perp', 'late') }, S = { asia: sum('spot', 'asia'), eu: sum('spot', 'eu'), us: sum('spot', 'us'), late: sum('spot', 'late') };
  const pAll = P.asia + P.eu + P.us + P.late, sAll = S.asia + S.eu + S.us + S.late, pOther = pAll - P.us;
  const lead = ['us', 'asia', 'eu', 'late'].sort((a, b) => P[b] - P[a])[0];
  const leadName = { us: 'американцы', asia: 'Азия', eu: 'Европа', late: 'ночная сессия' }[lead];
  let title, sub, col;
  if (pAll > 0 && sAll < 0) { title = lead === 'us' ? 'ОТСКОК ВЫКУПАЮТ АМЕРИКАНЦЫ НА ФЬЮЧЕРСАХ' : 'РОСТ ДЕРЖИТСЯ НА ФЬЮЧЕРСАХ'; sub = `Покупки идут через фьючерсы (больше всех — ${leadName}), а спот продают — спрос на плечах`; col = '#F7A600'; }
  else if (pAll > 0 && sAll >= 0) { title = 'ПОКУПАЮТ И ФЬЮЧЕРСЫ, И СПОТ'; sub = `Спрос широкий: чистые покупки и на деривативах, и на споте. Активнее всех — ${leadName}`; col = '#2FE07A'; }
  else if (pAll <= 0 && sAll > 0) { title = 'СПОТ ВЫКУПАЕТ, ФЬЮЧЕРСЫ ПРОДАЮТ'; sub = 'Реальные покупки идут на споте, а на фьючерсах преобладают продажи'; col = '#2BB3C0'; }
  else { title = 'ПРОДАЮТ И ФЬЮЧЕРСЫ, И СПОТ'; sub = 'Чистые продажи на обоих рынках — давление на цену сохраняется'; col = '#FF4D4F'; }
  // price chart
  const W = 1188, H = 230, pr = d.price, mn = Math.min(...pr), mx = Math.max(...pr), rg = mx - mn || 1;
  const pts = pr.map((v, i) => `${(i / (pr.length - 1) * W).toFixed(1)},${(10 + (1 - (v - mn) / rg) * (H - 20)).toFixed(1)}`).join(' ');
  const wx = i => i * W / 4;
  const sep = [1, 2, 3].map(i => `<line x1="${wx(i)}" y1="0" x2="${wx(i)}" y2="${H}" stroke="#3A3640" stroke-dasharray="6 6"/>`).join('');
  const ylab = [mx, (mx + mn) / 2, mn].map((v, i) => `<text x="${W - 4}" y="${[22, H / 2 + 6, H - 8][i]}" text-anchor="end" style="font-size:15px;font-weight:700;fill:#7C766C">$${grp(Math.round(v / 100) * 100)}</text>`).join('');
  const priceSvg = `<svg width="${W}" height="${H}">${sep}<polyline points="${pts}" fill="none" stroke="#F3F1EC" stroke-width="3" stroke-linejoin="round"/>${ylab}</svg>`;
  // bars
  const BH = 380, mid = BH / 2, all = d.weeks.flatMap(w => [w.perp.asia, w.perp.eu, w.perp.us, w.perp.late, w.spotTotal]);
  const m = Math.max(...all.map(Math.abs), 1), sc = v => v / m * (mid - 40);
  const keys = ['asia', 'eu', 'us', 'late'];
  const bars = d.weeks.map((w, i) => {
    const x0 = wx(i) + 30, bw = 46, gap = 8;
    const b = keys.map((kk, j) => { const v = w.perp[kk], hgt = Math.abs(sc(v)), x = x0 + j * (bw + gap), y = v >= 0 ? mid - hgt : mid;
      return `<rect x="${x}" y="${y}" width="${bw}" height="${Math.max(2, hgt)}" rx="5" fill="${SC[kk]}" opacity="${kk === 'us' ? 1 : .85}"/>` + (kk === 'us' && Math.abs(v) > m * .15 ? `<text x="${x + bw / 2}" y="${v >= 0 ? y - 10 : y + hgt + 24}" text-anchor="middle" style="font-size:17px;font-weight:900;fill:${SC.us}">${bn(v).replace(' млн', 'M').replace(' млрд', 'B')}</text>` : ''); }).join('');
    const sv = w.spotTotal, sh = Math.abs(sc(sv)), sx = x0 + 4 * (bw + gap) + 6;
    const spotBar = `<rect x="${sx}" y="${sv >= 0 ? mid - sh : mid}" width="22" height="${Math.max(2, sh)}" rx="4" fill="none" stroke="#F7931A" stroke-width="3" stroke-dasharray="5 3"/>`;
    const f = new Date(w.from), tt = new Date(w.to);
    const fd = x => x.toLocaleDateString('ru-RU', { timeZone: 'Europe/Kyiv', day: 'numeric', month: 'short' }).replace('.', '');
    const lbl = `${fd(f)} – ${fd(i < 3 ? new Date(w.from + 6 * 864e5 + 3600e3) : tt)}`;
    return b + spotBar + `<text x="${wx(i) + W / 8}" y="${BH - 6}" text-anchor="middle" style="font-size:17px;font-weight:800;fill:#9A948A">${lbl}</text>`;
  }).join('');
  const barSvg = `<svg width="${W}" height="${BH}">${sep.replace(/y2="230"/g, `y2="${BH - 30}"`)}<line x1="0" y1="${mid}" x2="${W}" y2="${mid}" stroke="#55505A" stroke-width="1.5"/>${bars}</svg>`;
  const legend = d.sess.map(s => `<span><i style="background:${SC[s.k]}"></i>${s.name} <em>${s.kyiv}</em></span>`).join('') + `<span><i style="background:none;border:2.5px dashed #F7931A"></i>Спот (все часы)</span>`;
  const kpi = (lbl, v, c, note) => `<div class="fk"><span>${lbl}</span><b style="color:${c}">${bn(v)}</b><em>${note}</em></div>`;
  const chg = (d.p1 / d.p0 - 1) * 100;
  return doc(`<div id="card" class="fl" style="--c:${col}">
 <div class="hdr">${brand}<div class="pill"><b>КТО ПОКУПАЕТ BITCOIN</b><span>итоги за 3 недели · ${k.day} ${MON[k.mon]}</span></div></div>
 <h1>${title}</h1><p class="fsub">${esc(sub)}</p>
 <div class="fks">${kpi('Фьючерсы · часы США', P.us, SC.us, 'чистые покупки маркет-ордерами')}${kpi('Фьючерсы · остальные 16 ч', pOther, '#C9C2B4', 'Азия + Европа + ночь')}${kpi('Спот · все часы', sAll, sAll >= 0 ? '#2FE07A' : '#FF4D4F', sAll >= 0 ? 'спот покупает' : 'спот продаёт')}</div>
 <div class="fpanel"><div class="fph"><span>Цена BTC</span><span>$${grp(Math.round(d.p0))} → $${grp(Math.round(d.p1))} (${chg >= 0 ? '+' : '−'}${grp(Math.abs(chg), 1)}%)</span></div>${priceSvg}</div>
 <div class="fpanel"><div class="fph"><span>Чистые покупки на фьючерсах по сессиям, за неделю</span><span>время киевское</span></div>${barSvg}<div class="flg">${legend}</div></div>
 <div class="foot2"><span>Данные: Binance (BTCUSDT perp и спот) · Coinalyze · net taker volume</span><b>@Filin1Radar</b></div>
</div>`, `
.fl{width:1280px;padding:40px 46px 30px;background:radial-gradient(900px 500px at 85% -10%,color-mix(in srgb,var(--c) 22%,transparent),transparent 60%),#0A0A0D}
.fl h1{font-size:52px;font-weight:900;line-height:1.02;letter-spacing:-1px;margin-top:28px;background:linear-gradient(180deg,#fff 20%,var(--c) 130%);-webkit-background-clip:text;color:transparent}
.fsub{font-size:21px;color:#C9C2B4;font-weight:600;margin-top:12px}
.fks{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:24px}
.fk{background:linear-gradient(180deg,#19171D,#121115);border:1.5px solid #2A2620;border-radius:20px;padding:16px 20px}.fk span{display:block;font-size:14px;letter-spacing:1.4px;color:var(--muted);font-weight:800;text-transform:uppercase}.fk b{display:block;font-size:42px;font-weight:900;margin:6px 0 2px}.fk em{font-style:normal;font-size:15px;color:var(--muted);font-weight:700}
.fpanel{margin-top:16px;background:linear-gradient(180deg,#19171D,#121115);border:1.5px solid #2A2620;border-radius:20px;padding:14px 0 12px 0;overflow:hidden}.fpanel svg{display:block;margin:0 auto}
.fph{display:flex;justify-content:space-between;padding:0 20px 8px;font-size:15px;letter-spacing:1.2px;color:var(--muted);font-weight:800;text-transform:uppercase}
.flg{display:flex;gap:22px;justify-content:center;flex-wrap:wrap;font-size:16px;font-weight:800;color:#C9C2B4;margin-top:6px}.flg i{display:inline-block;width:16px;height:16px;border-radius:4px;margin-right:7px;vertical-align:-2px}.flg em{font-style:normal;color:var(--muted)}
.foot2{display:flex;justify-content:space-between;padding:20px 0 0;color:var(--muted);font-size:15px;font-weight:600}.foot2 b{color:var(--or)}`);
}

module.exports = { daily, etf, deriv, weekly, liq, gap, market: marketV2, marketHeat: market, fng: fngCard, flows: flowsCard };
