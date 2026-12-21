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
const px = v => '$' + (v >= 1000 ? grp(Math.round(v)) : v >= 10 ? grp(v, 1) : grp(v, 3));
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
  const fresh = evs.map(e => ({ id: `${e.addr.slice(2, 10)}-${e.coin}-${e.type}-${ts}`, ts, type: e.type, coin: e.coin, value: Math.round(e.value), text: post_(e) }));
  write('events.json', { generatedAt: new Date(ts).toISOString(), whales: list.length, events: [...fresh, ...old] });
  console.log('whales', list.length, 'tracked,', Object.keys(now).length, 'ok,', fresh.length, 'new events');
  fresh.forEach(e => console.log(e.text.split('\n')[0]));
})().catch(e => { console.error(e); process.exit(1); });
