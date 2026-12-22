// Hyperliquid whale-position tracker. Usage: node src/whales.js <dataDir>
// Keeps a snapshot of the biggest Hyperliquid accounts' positions in <dataDir>/state.json and
// writes recent position changes (opened / closed / flipped / increased) to <dataDir>/events.json
// as ready-to-send Russian HTML posts. Make.com picks them up and sends drafts to the editorial chat.
const fs = require('fs');
const path = require('path');
const dir = process.argv[2] || 'whales-data';
fs.mkdirSync(dir, { recursive: true });
const API = 'https://api.hyperliquid.xyz/info';
const MAJOR = { BTC: 10e6, ETH: 10e6 };          // threshold in $ notional
const OTHER = { SOL: 5e6, HYPE: 5e6, XRP: 5e6 };   // other tracked coins
const TH = { ...MAJOR, ...OTHER };
const TOP_N = 40, LIST_TTL_H = 24, KEEP_EVENTS_H = 3;

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function post(body) {
  for (let i = 0; i < 3; i++) {
    try {
      const r = await fetch(API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
      if (r.ok) return r.json();
      if (r.status === 429) { await sleep(2000 * (i + 1)); continue; }
      throw new Error('HTTP ' + r.status);
    } catch (e) { if (i === 2) throw e; await sleep(1500); }
  }
}
const read = (f, d) => { try { return JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')); } catch { return d; } };
const write = (f, v) => fs.writeFileSync(path.join(dir, f), JSON.stringify(v, null, 1));

const grp = (v, d = 0) => v.toLocaleString('ru-RU', { minimumFractionDigits: d, maximumFractionDigits: d }).replace(/\u00a0/g, ' ');
const usd = v => v >= 1e9 ? '$' + grp(v / 1e9, 2) + ' млрд' : v >= 1e6 ? '$' + grp(v / 1e6, 1) + ' млн' : '$' + grp(Math.round(v));
const px = v => '$' + (v >= 1000 ? grp(Math.round(v)) : v >= 10 ? grp(v, 1) : v >= 1 ? grp(v, 2) : v >= 0.01 ? grp(v, 4) : grp(v, 6));
const short = a => a.slice(0, 6) + '…' + a.slice(-4);

async function whaleList() {
  const cached = read('list2.json', null);
  if (cached && Date.now() - cached.ts < LIST_TTL_H * 3600e3) return cached.list;
  const r = await fetch('https://stats-data.hyperliquid.xyz/Mainnet/leaderboard');
  if (!r.ok) { if (cached) return cached.list; throw new Error('leaderboard HTTP ' + r.status); }
  const rows = (await r.json()).leaderboardRows || [];
  const vol = x => { const m = (x.windowPerformances || []).find(w => w[0] === 'month'); return m ? +m[1].vlm || 0 : 0; };
  const ok = rows.filter(x => +x.accountValue > 2e6 && !/hlp|vault|liquidator|assistance/i.test(x.displayName || ''));
  const byVal = [...ok].sort((a, b) => +b.accountValue - +a.accountValue).slice(0, 20);
  const byVol = [...ok].sort((a, b) => vol(b) - vol(a)).slice(0, TOP_N);
  const seen = new Set();
  const list = [...byVol, ...byVal].filter(x => !seen.has(x.ethAddress) && seen.add(x.ethAddress))
    .map(x => ({ a: x.ethAddress.toLowerCase(), name: x.displayName || null }));
  write('list2.json', { ts: Date.now(), list });
  return list;
}

function post_(ev) {
  const side = ev.side === 'long' ? 'ЛОНГ' : 'ШОРТ';
  const who = ev.name ? `${ev.name} (<code>${short(ev.addr)}</code>)` : `<code>${short(ev.addr)}</code>`;
  const head = {
    open: `🐋 <b>КИТ ОТКРЫЛ ${side} ПО ${ev.coin} НА ${usd(ev.value).toUpperCase()}</b>`,
    add: `🐋 <b>КИТ НАРАСТИЛ ${side} ПО ${ev.coin} ДО ${usd(ev.value).toUpperCase()}</b>`,
    flip: `🔄 <b>КИТ ПЕРЕВЕРНУЛСЯ В ${side} ПО ${ev.coin} НА ${usd(ev.value).toUpperCase()}</b>`,
    close: `🐋 <b>КИТ ЗАКРЫЛ ${side} ПО ${ev.coin} НА ${usd(ev.value).toUpperCase()}</b>`,
  }[ev.type];
  const L = [head, '', `Кошелёк ${who} на Hyperliquid:`];
  if (ev.type === 'close') {
    L.push(`▫️ Позиция была: ${grp(ev.size, ev.size < 100 ? 2 : 0)} ${ev.coin}, вход ${px(ev.entry)}`);
    if (ev.pnl != null) L.push(`▫️ Результат на последней проверке: ${ev.pnl >= 0 ? '+' : '−'}${usd(Math.abs(ev.pnl))}`);
  } else {
    L.push(`▫️ Размер: ${grp(ev.size, ev.size < 100 ? 2 : 0)} ${ev.coin}${ev.lev ? ` · плечо ${ev.lev}x` : ''}`);
    if (ev.type === 'add') L.push(`▫️ Было: ${usd(ev.prev)}`);
    L.push(`▫️ Средний вход: ${px(ev.entry)}`);
    if (ev.liq) L.push(`▫️ Ликвидация: ${px(ev.liq)}`);
  }
  if (ev.acct) L.push(`▫️ Баланс счёта: ${usd(ev.acct)}`);
  L.push('', `#${ev.coin}`);
  return L.join('\n');
}

// ---------- big movers among top-150 coins (CoinGecko) ----------
const STABLE_RE = /^(usdt|usdc|dai|fdusd|usde|usds|tusd|pyusd|usdd|usd1|busd|usdtb|rlusd|gho|frax|eurc|susde|xaut|paxg|wbtc|weth|steth|wsteth|weeth|cbbtc|wbeth|reth|lbtc|jitosol|bnsol|usdg|usyc|usdy|bsc-usd)$/i;
const pct = (v, d = 1) => (v >= 0 ? '+' : '−') + grp(Math.abs(v), d) + '%';
const pick = a => a[Math.floor(Math.random() * a.length)];
function moverPost(c, kind, rankUp, rankDown) {
  const up = c.ch >= 0, sym = c.symbol.toUpperCase(), name = c.name;
  const per = kind === '1h' ? 'ЗА ЧАС' : 'ЗА СУТКИ';
  const verb = up ? (Math.abs(c.ch) >= 25 ? pick(['ВЗЛЕТЕЛ', 'ВЫСТРЕЛИЛ']) : pick(['ВЗЛЕТЕЛ', 'РЕЗКО ВЫРОС', 'РВАНУЛ ВВЕРХ'])) : (Math.abs(c.ch) >= 25 ? pick(['РУХНУЛ', 'ОБВАЛИЛСЯ']) : pick(['РЕЗКО УПАЛ', 'ПРОВАЛИЛСЯ']));
  const head = `${up ? '🚀' : '🩸'} <b>${name.toUpperCase()} (${sym}) ${verb} НА ${grp(Math.abs(c.ch), 1)}% ${per}</b>`;
  let lead = `${sym} сейчас стоит ${px(c.price)}`;
  if (kind === '24h' && up && rankUp === 1) lead += ' — это лучший результат среди топ-100 монет за сутки.';
  else if (kind === '24h' && !up && rankDown === 1) lead += ' — это худший результат среди топ-100 монет за сутки.';
  else if (kind === '1h') lead += `, за сутки ${pct(c.ch24)}.`;
  else lead += '.';
  const L = [head, '', lead];
  if (c.ch7 != null) L.push(`▫️ За 7 дней: ${pct(c.ch7)}`);
  L.push(`▫️ Капитализация: ${usd(c.cap)} (#${c.rank})`);
  if (c.vol) L.push(`▫️ Объём за сутки: ${usd(c.vol)}${c.cap ? ` — ${grp(c.vol / c.cap * 100, 0)}% от капитализации` : ''}`);
  if (c.athPct != null && c.athPct < -5) L.push(`▫️ До исторического максимума: ${pct(c.athPct, 0)}`);
  else if (c.athPct != null) L.push('▫️ Монета у исторического максимума 🔥');
  L.push('', `#${sym}`);
  return L.join('\n');
}
async function movers() {
  const r = await fetch('https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=150&page=1&price_change_percentage=1h,24h,7d', { headers: { 'User-Agent': 'crypto-filin' } });
  if (!r.ok) throw new Error('coingecko ' + r.status);
  const all = (await r.json()).filter(c => !STABLE_RE.test(c.symbol) && !/usd|wrapped|staked|bridged|tokenized/i.test(c.name) && c.price_change_percentage_24h != null)
    .map(c => ({ id: c.id, symbol: c.symbol, name: c.name, price: c.current_price, cap: c.market_cap, rank: c.market_cap_rank, vol: c.total_volume,
      ch24: c.price_change_percentage_24h, ch1: c.price_change_percentage_1h_in_currency, ch7: c.price_change_percentage_7d_in_currency, athPct: c.ath_change_percentage }));
  const top100 = all.filter(c => c.rank && c.rank <= 100);
  const byUp = [...top100].sort((a, b) => b.ch24 - a.ch24), byDn = [...top100].sort((a, b) => a.ch24 - b.ch24);
  const seen = read('movers.json', {}); const ts = Date.now(); const out = [];
  for (const c of all) {
    const big = c.rank <= 20;
    const th24 = big ? 12 : 20, th1 = big ? 5 : 10;
    let kind = null, ch = 0;
    if (Math.abs(c.ch24) >= th24) { kind = '24h'; ch = c.ch24; } else if (c.ch1 != null && Math.abs(c.ch1) >= th1) { kind = '1h'; ch = c.ch1; }
    if (!kind) continue;
    if (/^(btc|eth)$/i.test(c.symbol) && kind === '1h') continue;
    const last = seen[c.id];
    if (last && ts - last.ts < 12 * 3600e3 && Math.sign(last.ch) === Math.sign(ch) && Math.abs(ch) < Math.abs(last.ch) + 15) continue;
    seen[c.id] = { ts, ch };
    out.push({ id: `mv-${c.id}-${kind}-${ts}`, ts, type: 'mover', coin: c.symbol.toUpperCase(), value: Math.round(ch * 10) / 10,
      text: moverPost({ ...c, ch }, kind, byUp.indexOf(c) + 1, byDn.indexOf(c) + 1) });
  }
  for (const k of Object.keys(seen)) if (ts - seen[k].ts > 48 * 3600e3) delete seen[k];
  write('movers.json', seen);
  return out;
}

(async () => {
  const list = await whaleList();
  const prev = read('state.json', null);
  const now = {};
  const evs = [];
  for (const w of list) {
    let st;
    try { st = await post({ type: 'clearinghouseState', user: w.a }); } catch (e) { console.error('fail', w.a, e.message); if (prev?.[w.a]) now[w.a] = prev[w.a]; continue; }
    const acct = +st.marginSummary?.accountValue || 0;
    const pos = {};
    for (const { position: p } of st.assetPositions || []) {
      if (!TH[p.coin]) continue;
      const szi = +p.szi; if (!szi) continue;
      pos[p.coin] = { szi, value: Math.abs(+p.positionValue), entry: +p.entryPx, liq: p.liquidationPx ? +p.liquidationPx : null, lev: p.leverage?.value || null, pnl: +p.unrealizedPnl };
    }
    now[w.a] = { acct, pos };
    await sleep(250);
    if (!prev || !prev[w.a]) continue; // first sighting: just remember
    const old = prev[w.a].pos || {};
    for (const coin of new Set([...Object.keys(old), ...Object.keys(pos)])) {
      const o = old[coin], n = pos[coin], th = TH[coin];
      const base = { addr: w.a, name: w.name, coin, acct };
      if (n && n.value >= th && (!o || Math.sign(o.szi) !== Math.sign(n.szi))) {
        evs.push({ ...base, type: o ? 'flip' : 'open', side: n.szi > 0 ? 'long' : 'short', value: n.value, size: Math.abs(n.szi), entry: n.entry, liq: n.liq, lev: n.lev });
      } else if (o && n && Math.sign(o.szi) === Math.sign(n.szi) && n.value >= th && Math.abs(n.szi) >= Math.abs(o.szi) * 1.5 && n.value - o.value >= th / 2) {
        evs.push({ ...base, type: 'add', side: n.szi > 0 ? 'long' : 'short', value: n.value, prev: o.value, size: Math.abs(n.szi), entry: n.entry, liq: n.liq, lev: n.lev });
      } else if (o && !n && o.value >= th) {
        evs.push({ ...base, type: 'close', side: o.szi > 0 ? 'long' : 'short', value: o.value, size: Math.abs(o.szi), entry: o.entry, pnl: o.pnl });
      }
    }
  }
  write('state.json', now);
  const ts = Date.now();
  const old = read('events.json', { events: [] }).events.filter(e => ts - e.ts < KEEP_EVENTS_H * 3600e3);
  let mv = [];
  try { mv = await movers(); } catch (e) { console.error('movers failed:', e.message); }
  const fresh = evs.map(e => ({ id: `${e.addr.slice(2, 10)}-${e.coin}-${e.type}-${ts}`, ts, type: e.type, coin: e.coin, value: Math.round(e.value), text: post_(e) }));
  write('events.json', { generatedAt: new Date(ts).toISOString(), whales: list.length, events: [...fresh, ...mv, ...old] });
  console.log('whales', list.length, 'tracked,', Object.keys(now).length, 'ok,', fresh.length, 'new events');
  fresh.forEach(e => console.log(e.text.split('\n')[0]));
})().catch(e => { console.error(e); process.exit(1); });
