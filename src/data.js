// Data fetchers. All sources are free public APIs (no keys).
const UA = { 'User-Agent': 'crypto-filin-cards/1.0 (+https://t.me/Filin1Radar)', Accept: 'application/json' };

let cgChain = Promise.resolve();
const sleep = ms => new Promise(s => setTimeout(s, ms));
// CoinGecko free tier: serialize calls with a gap to stay under the rate limit
function cgQueue(fn) { const p = cgChain.then(fn); cgChain = p.catch(() => {}).then(() => sleep(2500)); return p; }
function getJSON(url, tries = 4) {
  return url.includes('coingecko.com') ? cgQueue(() => rawJSON(url, tries)) : rawJSON(url, tries);
}
async function rawJSON(url, tries) {
  let last;
  for (let i = 0; i < tries; i++) {
    try {
      const r = await fetch(url, { headers: UA });
      if (r.status === 429) { last = new Error('429 rate limit ' + url); await sleep(20000 * (i + 1)); continue; }
      if (!r.ok) throw new Error(`${r.status} ${url}`);
      return await r.json();
    } catch (e) { last = e; await new Promise(s => setTimeout(s, 3000)); }
  }
  throw last;
}

const CG = 'https://api.coingecko.com/api/v3';

// UPPERCASE headline -> sentence case, keeping acronyms, tickers and common proper names
const ACR = new Set(['США', 'ФРС', 'ЕС', 'ЦБ', 'ВВП', 'ООН', 'НАТО', 'ОПЕК', 'ИИ', 'РФ', 'КНР', 'МВФ', 'СМИ', 'ВС', 'ПВО', 'ЕЦБ', 'КСИР', 'ФБР', 'ЦРУ', 'ОАЭ']);
const PROPER = /^(иран|израил|трамп|рубио|уорш|пауэлл|бессент|вэнс|венс|хегсет|нетаньяху|хаменеи|арагчи|герман|кита|росси|украин|бахрейн|ормуз|европ|япони|катар|ирак|вашингтон|тегеран|лондон|сенат|конгресс|белый|уолл|маск|сэйлор|ли |токио|пекин|москв|бразил|индия|инди|франц|британ|сауд|ливан|сири|йемен|хамас|хезболл|хуанг|зеленск|путин|си )/i;
function sentenceCase(t) {
  if (/[a-zа-яё]/.test(t)) return t; // already mixed case
  let first = true;
  return t.split(/(\s+)/).map(tok => {
    if (/^\s+$/.test(tok)) return tok;
    const out = tok.split('-').map(part => {
      const core = part.replace(/[^\p{L}\p{N}&$]/gu, '');
      let r;
      if (!/\p{L}/u.test(core)) r = part;
      else if (/[A-Z]/.test(core)) r = core.length <= 5 ? part : part.charAt(0) + part.slice(1).toLowerCase();
      else if (ACR.has(core)) r = part;
      else { const low = part.toLowerCase(); r = PROPER.test(low + ' ') ? low.replace(/\p{L}/u, c => c.toUpperCase()) : low; }
      return r;
    }).join('-');
    if (first && /\p{L}/u.test(out)) { first = false; return out.replace(/\p{L}/u, c => c.toUpperCase()); }
    return out;
  }).join('');
}

// latest headlines from our own channel (public web preview), newest first
async function channelHeadlines(hours = 14, max = 3) {
  try {
    const r = await fetch('https://t.me/s/Filin1Radar', { headers: { 'User-Agent': 'Mozilla/5.0' } });
    const html = await r.text();
    const out = [];
    const re = /<div class="tgme_widget_message_text[^"]*"[^>]*>([\s\S]*?)<\/div>[\s\S]*?<time[^>]*datetime="([^"]+)"/g;
    let m;
    while ((m = re.exec(html))) {
      const ts = Date.parse(m[2]);
      if (Date.now() - ts > hours * 3600e3) continue;
      const first = m[1].split(/<br\s*\/?>/)[0].replace(/<[^>]+>/g, '').replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16))).replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').trim();
      if (!first || /^(☀️|🌙|⏰|🗳|📊 S&P|💥 ЛИКВИДАЦИИ|🏦|⚖️|📅|🧭)/u.test(first) || /ДОБРОЕ УТРО|ИТОГИ ДНЯ|ОПРОС/i.test(first)) continue;
      const clean = first.replace(/^[^\p{L}\p{N}$]+/u, '').trim();
      out.push({ ts, t: sentenceCase(clean.length > 80 ? clean.slice(0, 78).replace(/\s+\S*$/, '') + '…' : clean) });
    }
    return out.sort((a, b) => b.ts - a.ts).slice(0, max).map(x => x.t);
  } catch { return []; }
}
const TOP = ['bitcoin', 'ethereum', 'solana', 'binancecoin', 'ripple'];

// ---------- DAILY ----------
async function daily(slot) {
  const evening = /ВЕЧЕР/i.test(slot || '');
  const [glob, coins, top100, fng, cal, news] = await Promise.all([
    getJSON(`${CG}/global`),
    getJSON(`${CG}/coins/markets?vs_currency=usd&ids=${TOP.join(',')}&sparkline=true&price_change_percentage=24h`),
    getJSON(`${CG}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=true`),
    getJSON('https://api.alternative.me/fng/?limit=31'),
    Promise.all([getJSON('https://nfs.faireconomy.media/ff_calendar_thisweek.json').catch(() => []), evening ? getJSON('https://nfs.faireconomy.media/ff_calendar_nextweek.json').catch(() => []) : []]).then(([a, b]) => [...(a || []), ...(b || [])]),
    channelHeadlines(evening ? 12 : 14, 5),
  ]);
  let liq24 = null;
  try { const L = await liq(); liq24 = { total: Math.round(L.total), long: Math.round(L.long), short: Math.round(L.short), source: L.source }; } catch (e) { console.error('daily liq24 failed:', e.message); }
  const g = glob.data;
  // 7d market-cap & dominance curves approximated from top-100 sparklines (price * circulating supply)
  // use only coins with a complete 7d sparkline so new listings don't create fake jumps
  const full = top100.slice(0, 30).filter(c => (c.sparkline_in_7d?.price?.length || 0) >= 150 && c.sparkline_in_7d.price.every(v => v > 0) && c.circulating_supply && !/usd|dai/i.test(c.symbol));
  const n = Math.min(...full.map(c => c.sparkline_in_7d.price.length));
  const capCurve = Array.from({ length: n }, (_, i) =>
    full.reduce((s, c) => s + c.sparkline_in_7d.price[c.sparkline_in_7d.price.length - n + i] * c.circulating_supply, 0));
  const btc = top100.find(c => c.id === 'bitcoin');
  const bp = btc.sparkline_in_7d.price.slice(-n);
  const domCurve = capCurve.map((v, i) => bp[i] * btc.circulating_supply / v * 100);
  const domNow = g.market_cap_percentage.btc;
  const domChg24 = domCurve[n - 1] - domCurve[Math.max(0, n - 25)];
  const order = Object.fromEntries(TOP.map((id, i) => [id, i]));
  coins.sort((a, b) => order[a.id] - order[b.id]);
  const f = fng.data.map(d => +d.value);
  return {
    cap: g.total_market_cap.usd, capChg: g.market_cap_change_percentage_24h_usd, capCurve: thin(capCurve, 42),
    dom: domNow, domChg: domChg24, domCurve: thin(domCurve, 42),
    vol: g.total_volume.usd,
    coins: coins.map(c => ({ sym: c.symbol.toUpperCase(), id: c.id, price: c.current_price, chg: c.price_change_percentage_24h, spark: thin(c.sparkline_in_7d.price.slice(-48), 24) })),
    fng: { now: f[0], label: fngLabel(f[0]), yesterday: f[1], week: f[7], month: f[30] },
    events: todaysEvents(cal, evening ? 1 : 0), eventsTomorrow: evening, news, liq24,
  };
}

const TITLE_RU = [
  [/^CPI m\/m/i, 'Инфляция CPI м/м'], [/^CPI y\/y/i, 'Инфляция CPI г/г'], [/^Core CPI/i, 'Базовая инфляция CPI'],
  [/^PPI/i, 'Цены производителей PPI'], [/^Core PPI/i, 'Базовый PPI'], [/Core PCE/i, 'Базовый PCE'],
  [/Non-Farm Employment Change/i, 'Занятость вне с/х (NFP)'], [/Unemployment Rate/i, 'Уровень безработицы'],
  [/Unemployment Claims/i, 'Заявки на пособие по безработице'], [/Federal Funds Rate/i, 'Решение ФРС по ставке'],
  [/FOMC Statement/i, 'Заявление FOMC'], [/FOMC Press Conference/i, 'Пресс-конференция ФРС'], [/FOMC Meeting Minutes/i, 'Протокол FOMC'],
  [/Advance GDP|GDP q\/q/i, 'ВВП США'], [/Core Retail Sales/i, 'Базовые розничные продажи'], [/Retail Sales/i, 'Розничные продажи'], [/ISM Manufacturing PMI/i, 'ISM в промышленности'],
  [/ISM Services PMI/i, 'ISM в услугах'], [/Flash Services PMI/i, 'PMI в сфере услуг (предв.)'], [/Flash Manufacturing PMI/i, 'PMI в производстве (предв.)'], [/JOLTS/i, 'Вакансии JOLTS'], [/Prelim UoM Consumer Sentiment/i, 'Потребдоверие Мичигана'], [/CB Consumer Confidence/i, 'Доверие потребителей CB'],
  [/Fed Chair .* Speaks/i, 'Выступление главы ФРС'], [/ADP Non-Farm/i, 'Занятость ADP'], [/Treasury Currency Report/i, 'Отчёт Минфина по валютам'],
  [/Philly Fed/i, 'Индекс ФРБ Филадельфии'], [/Crude Oil Inventories/i, 'Запасы нефти EIA'], [/Warsh Speaks/i, 'Выступление Уорша (ФРС)'],
];
const KEY_EV = /CPI|PPI|Non-Farm|Unemployment|Retail Sales|GDP|PCE|FOMC Statement|FOMC Press|FOMC Meeting Minutes|Federal Funds|Fed Chair|Warsh|Powell|Philly Fed|Crude Oil Inventories|ISM|PMI|JOLTS|CB Consumer Confidence/i;
function todaysEvents(cal, dayOffset = 0) {
  const today = kyivDate(new Date(Date.now() + dayOffset * 864e5));
  return (cal || [])
    .filter(e => e.country === 'USD' && !/UoM|Consumer Sentiment|Inflation Expectations/i.test(e.title) && (e.impact === 'High' || KEY_EV.test(e.title)) && (/Warsh|Powell|Fed Chair/i.test(e.title) || !/FOMC Member|Speaks/i.test(e.title)))
    .filter(e => kyivDate(new Date(e.date)) === today)
    .map(e => {
      const ru = TITLE_RU.find(([re]) => re.test(e.title));
      const t = new Date(e.date).toLocaleTimeString('ru-RU', { timeZone: 'Europe/Kyiv', hour: '2-digit', minute: '2-digit' });
      const fc = e.forecast ? ` — прогноз ${String(e.forecast).replace('.', ',')}` : '';
      return { time: t, title: (ru ? ru[1] : e.title) + fc, high: e.impact === 'High' };
    })
    .sort((a, b) => b.high - a.high || a.time.localeCompare(b.time))
    .slice(0, 4)
    .sort((a, b) => a.time.localeCompare(b.time));
}

// ---------- ETF ----------
async function etf() {
  const d = await getJSON('https://www.tftc.io/bitcoin-etf-flows/latest.json');
  // stale guard: latest session must be the previous US weekday (ETF data lands the morning after)
  { const t = new Date(kyivDate(new Date()) + 'T12:00:00Z'); do { t.setUTCDate(t.getUTCDate() - 1); } while ([0, 6].includes(t.getUTCDay()));
    const expect = t.toISOString().slice(0, 10);
    if (process.env.ETF_ALLOW_STALE !== '1' && d.latestSession.date < expect) throw new Error(`ETF data stale: ${d.latestSession.date} < ${expect}`); }
  const sessions = [...d.recentSessions].sort((a, b) => a.date.localeCompare(b.date));
  const per = Object.entries(d.latestSession.perEtfUsd || {}).filter(([, v]) => Math.abs(v) >= 1e6)
    .sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 6);
  return {
    date: d.latestSession.date,
    sessions: sessions.map(s => ({ date: s.date, m: s.netFlowUsd / 1e6 })),
    last: d.latestSession.netFlowUsd / 1e6,
    week: sessions.reduce((s, x) => s + x.netFlowUsd, 0) / 1e6,
    perFund: per.map(([k, v]) => ({ fund: k, m: v / 1e6 })),
    aum: d.latestSession.totalNetAssetsUsd, btc: d.latestSession.btcCloseUsd,
    cumulative: d.cumulativeNetFlowUsd,
  };
}

// ---------- DERIVATIVES (funding, OI, liquidation-proxy) ----------
async function deriv() {
  const [tickers, coins] = await Promise.all([
    getJSON(`${CG}/derivatives`),
    getJSON(`${CG}/coins/markets?vs_currency=usd&ids=${TOP.join(',')}&price_change_percentage=24h`),
  ]);
  const syms = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB'];
  const major = /binance|bybit|okx|bitget|hyperliquid|gate|deribit|coinbase/i;
  const rows = syms.map(s => {
    const t = tickers.filter(x => x.contract_type === 'perpetual' && major.test(x.market) &&
      (x.index_id === s || x.symbol?.toUpperCase().startsWith(s)) && /USDT|USD|USDC/i.test(x.symbol || '') && x.open_interest > 1e6);
    const oi = t.reduce((a, x) => a + x.open_interest, 0);
    const fr = oi ? t.reduce((a, x) => a + (x.funding_rate || 0) * x.open_interest, 0) / oi : 0;
    const c = coins.find(c => c.symbol.toUpperCase() === s);
    return { sym: s, oi, funding: fr, chg: c?.price_change_percentage_24h ?? 0, price: c?.current_price };
  });
  return { rows, totalOI: rows.reduce((a, r) => a + r.oi, 0) };
}

// ---------- WEEKLY ----------
async function weekly() {
  const [mk, stable, btcChart] = await Promise.all([
    getJSON(`${CG}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&price_change_percentage=7d`),
    getJSON('https://stablecoins.llama.fi/stablecoincharts/all').catch(() => null),
    getJSON(`${CG}/coins/bitcoin/market_chart?vs_currency=usd&days=7&interval=daily`),
  ]);
  const stables = /usd|dai|tusd|fdusd|pyusd|usde|eurc|xaut|paxg|_|^w?steth$|^weth$|^wbtc$|^cbbtc$|bsc-usd|buidl|ousg|usyc/i;
  const pool = mk.filter(c => !stables.test(c.symbol) && c.price_change_percentage_7d_in_currency != null);
  const by = [...pool].sort((a, b) => b.price_change_percentage_7d_in_currency - a.price_change_percentage_7d_in_currency);
  let st = null;
  if (stable?.length) {
    const v = stable.map(x => +x.totalCirculatingUSD.peggedUSD);
    st = { now: v.at(-1), d7: v.at(-1) - v.at(-8), d30: v.at(-1) - v.at(-31) };
  }
  const p = btcChart.prices.map(x => x[1]);
  const pick = c => ({ sym: c.symbol.toUpperCase(), name: c.name, price: c.current_price, chg: c.price_change_percentage_7d_in_currency });
  return {
    gainers: by.slice(0, 5).map(pick), losers: by.slice(-5).reverse().map(pick),
    btc: { open: p[0], close: p.at(-1), hi: Math.max(...p), lo: Math.min(...p), chg: (p.at(-1) / p[0] - 1) * 100, curve: p },
    eth: pick(mk.find(c => c.id === 'ethereum')),
    stable: st,
  };
}

// ---------- LIQUIDATIONS (OKX public API, no key) ----------
const OKX = 'https://www.okx.com/api/v5/public';
// Aggregated liquidations across major exchanges via Coinalyze (free API key in COINALYZE_KEY)
const CZ = 'https://api.coinalyze.net/v1';
async function czGet(path) {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(CZ + path, { headers: { api_key: process.env.COINALYZE_KEY, Accept: 'application/json' } });
    if (r.status === 429) { const ra = +(r.headers.get('retry-after') || 0); console.log('coinalyze 429, retry-after', ra); await sleep(Math.max(ra, 15) * 1000 + 1000); continue; }
    if (!r.ok) throw new Error('coinalyze ' + r.status + ' ' + path.split('?')[0]);
    return r.json();
  }
  throw new Error('coinalyze 429 (rate limit) ' + path.split('?')[0]);
}
async function liqCoinalyze() {
  const syms = ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE'];
  const exchanges = await czGet('/exchanges'); await sleep(1600); const markets = await czGet('/future-markets'); await sleep(1600);
  const major = /binance|bybit|okx|bitget|hyperliquid|gate|deribit|bitmex|coinbase|kraken|htx|huobi/i;
  const exName = Object.fromEntries(exchanges.map(e => [e.code, e.name]));
  const pick = {};
  for (const m of markets) {
    if (!m.is_perpetual || !syms.includes(String(m.base_asset).toUpperCase())) continue;
    if (!major.test(exName[m.exchange] || '')) continue;
    if (!/^(USDT|USD|USDC)$/i.test(m.quote_asset || '')) continue;
    const b = m.base_asset.toUpperCase(), key = b + '|' + m.exchange, rank = /^USDT$/i.test(m.quote_asset) ? 0 : /^USD$/i.test(m.quote_asset) ? 1 : 2;
    if (!pick[key] || rank < pick[key].rank) pick[key] = { b, sym: m.symbol, rank };
  }
  // one market per exchange per coin (USDT preferred), so every major exchange is counted once
  const all = Object.values(pick).map(x => [x.b, x.sym]);
  if (!all.length) throw new Error('coinalyze: no markets');
  const to = Math.floor(Date.now() / 1000), from = to - 24 * 3600;
  const bySym = Object.fromEntries(all.map(([b, s]) => [s, b]));
  const hours = Array.from({ length: 24 }, () => ({ long: 0, short: 0 }));
  const rows = Object.fromEntries(syms.map(s => [s, { sym: s, long: 0, short: 0 }]));
  const exUsed = new Set();
  for (let i = 0; i < all.length; i += 10) {
    const chunk = all.slice(i, i + 10).map(x => x[1]);
    const res = await czGet(`/liquidation-history?symbols=${encodeURIComponent(chunk.join(','))}&interval=1hour&from=${from}&to=${to}&convert_to_usd=true`);
    for (const it of res || []) {
      const b = bySym[it.symbol]; if (!b) continue;
      for (const h of it.history || []) {
        const l = +h.l || 0, sh = +h.s || 0; if (!l && !sh) continue;
        rows[b].long += l; rows[b].short += sh;
        const idx = 23 - Math.floor((to - h.t) / 3600); if (idx >= 0 && idx < 24) { hours[idx].long += l; hours[idx].short += sh; }
        exUsed.add(exName[markets.find(m => m.symbol === it.symbol)?.exchange] || '');
      }
    }
    await sleep(3000);
  }
  const R = syms.map(s => rows[s]);
  const total = R.reduce((a, r) => a + r.long + r.short, 0);
  if (!total) throw new Error('coinalyze: empty');
  const maxH = hours.reduce((m, h, i) => (h.long + h.short > m.v ? { v: h.long + h.short, i } : m), { v: 0, i: 0 });
  return { rows: R, hours, biggest: null, peakHour: maxH, total, long: R.reduce((a, r) => a + r.long, 0), short: R.reduce((a, r) => a + r.short, 0),
    source: 'all', exchanges: [...exUsed].filter(Boolean) };
}
async function liq() {
  if (process.env.COINALYZE_KEY) {
    try { const d = await liqCoinalyze(); console.log('liq source: coinalyze', d.exchanges.join(',')); return d; }
    catch (e) { console.error('coinalyze failed, falling back to OKX:', e.message); }
  } else console.log('liq source: OKX (no COINALYZE_KEY)');
  return liqOkx();
}
async function liqOkx() {
  const syms = ['BTC', 'ETH', 'SOL', 'XRP', 'DOGE'];
  const inst = await getJSON(`${OKX}/instruments?instType=SWAP`);
  const ctVal = Object.fromEntries((inst.data || []).map(i => [i.instId, +i.ctVal]));
  const since = Date.now() - 24 * 3600e3;
  const hours = Array.from({ length: 24 }, () => ({ long: 0, short: 0 }));
  let biggest = null;
  const rows = [];
  for (const s of syms) {
    const instId = `${s}-USDT-SWAP`;
    let after = '', long = 0, short = 0, n = 0;
    for (let page = 0; page < 150; page++) {
      const r = await getJSON(`${OKX}/liquidation-orders?instType=SWAP&instFamily=${s}-USDT&state=filled&limit=100${after ? '&after=' + after : ''}`);
      const det = (r.data || []).flatMap(x => x.details || []);
      if (!det.length) break;
      let oldest = Infinity;
      for (const d of det) {
        const ts = +d.ts; oldest = Math.min(oldest, ts);
        if (ts < since) continue;
        const usd = +d.sz * (ctVal[instId] || 0) * +d.bkPx;
        const isLong = d.side === 'sell' || d.posSide === 'long';
        if (isLong) long += usd; else short += usd;
        n++;
        const h = 23 - Math.floor((Date.now() - ts) / 3600e3);
        if (h >= 0 && h < 24) hours[h][isLong ? 'long' : 'short'] += usd;
        if (!biggest || usd > biggest.usd) biggest = { sym: s, usd, side: isLong ? 'long' : 'short', ts };
      }
      if (oldest < since) break;
      after = String(oldest);
      await sleep(250);
    }
    rows.push({ sym: s, long, short, n });
  }
  const total = rows.reduce((a, r) => a + r.long + r.short, 0);
  if (!total) throw new Error('OKX liquidations: empty');
  return { rows, hours, biggest, total, long: rows.reduce((a, r) => a + r.long, 0), short: rows.reduce((a, r) => a + r.short, 0), source: 'okx' };
}

// ---------- WEEKLY FUTURES GAP (Yahoo Finance chart API, no key) ----------
async function futGap(sym) {
  const j = await getJSON(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(sym)}?range=5d&interval=15m`);
  const r = j.chart.result[0], ts = r.timestamp, q = r.indicators.quote[0];
  const bars = ts.map((t, i) => ({ t, o: q.open[i], c: q.close[i] })).filter(b => b.c != null && b.o != null);
  let gi = -1, gmax = 0;
  for (let i = 1; i < bars.length; i++) { const d = bars[i].t - bars[i - 1].t; if (d > gmax) { gmax = d; gi = i; } }
  if (gi < 1 || gmax < 24 * 3600) throw new Error(sym + ': no weekend gap found');
  const fri = bars[gi - 1].c, open = bars[gi].o, last = bars.at(-1).c;
  const after = bars.slice(gi).map(b => b.c);
  const filled = open >= fri ? Math.min(...after) <= fri : Math.max(...after) >= fri;
  return { sym, fri, open, last, filled, up: open >= fri, gap: (open / fri - 1) * 100, now: (last / fri - 1) * 100,
    before: bars.slice(Math.max(0, gi - 28), gi).map(b => b.c), after: bars.slice(gi).map(b => b.c), openTs: bars[gi].t };
}
async function gap() {
  const [es, nq] = await Promise.all([futGap('ES=F'), futGap('NQ=F')]);
  return { es, nq };
}

// ---------- MARKET TODAY (heatmap card) ----------
const STABLE = /^(usdt|usdc|dai|fdusd|usde|usds|tusd|pyusd|usdd|usd1|bsc-usd|busd|usdtb|usdf|rlusd|gho|frax|eurc|susde|xaut|paxg|wbtc|weth|steth|wsteth|weeth|cbbtc|wbeth|reth|lbtc|jitosol|bnsol|figr_heloc)$/i;
async function market() {
  const [glob, top, fng, cats] = await Promise.all([
    getJSON(`${CG}/global`),
    getJSON(`${CG}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=150&page=1&sparkline=true&price_change_percentage=1h,24h,7d,30d`),
    getJSON('https://api.alternative.me/fng/?limit=8'),
    getJSON(`${CG}/coins/categories`).catch(() => []),
  ]);
  let liq24 = null;
  try { const L = await liq(); liq24 = { total: L.total, long: L.long, short: L.short, source: L.source, hours: L.hours.map(h => h.long + h.short) }; } catch (e) { console.error('market liq failed:', e.message); }
  const g = glob.data;
  const flat = c => { const p = c.sparkline_in_7d?.price || []; return p.length > 10 && Math.max(...p) / Math.min(...p) < 1.02; };
  const coins = top.filter(c => !STABLE.test(c.symbol) && !/^usd|usd$|eur$/i.test(c.symbol) && !/usd|wrapped|staked|bridged|treasury|tokenized|yield|fund/i.test(c.name) && !flat(c) && c.price_change_percentage_24h != null);
  const btc = coins.find(c => c.id === 'bitcoin');
  const t100 = coins.slice(0, 100);
  const up = t100.filter(c => c.price_change_percentage_24h >= 0).length;
  // altseason-style index: share of top-50 alts beating BTC over 30d
  const alts = coins.filter(c => c.id !== 'bitcoin').slice(0, 50);
  const b30 = btc.price_change_percentage_30d_in_currency ?? 0;
  const alt = Math.round(alts.filter(c => (c.price_change_percentage_30d_in_currency ?? -999) > b30).length / alts.length * 100);
  const sorted = [...t100].sort((a, b) => b.price_change_percentage_24h - a.price_change_percentage_24h);
  const pick = c => ({ sym: c.symbol.toUpperCase(), name: c.name, price: c.current_price, chg: c.price_change_percentage_24h, ch7: c.price_change_percentage_7d_in_currency, cap: c.market_cap, spark: thin((c.sparkline_in_7d?.price || []).slice(-24), 24) });
  let events = [];
  try { const cal = await getJSON('https://nfs.faireconomy.media/ff_calendar_thisweek.json'); events = todaysEvents(cal, 0); } catch (e) { console.error('market events failed:', e.message); }
  const bigCats = (cats || []).filter(c => c.market_cap > 3e9 && c.market_cap_change_24h != null && !/stablecoin|wrapped|exchange-based|bridged|ecosystem|portfolio|tokenized|fan token|alleged|binance-hodler|yzi|liquid staking|restaking|smart contract platform|layer 1 \(l1\)|proof of|made in|world liberty|gmci|index|coinbase 50|pump/i.test(c.name));
  const sectors = bigCats.sort((a, b) => b.market_cap - a.market_cap).slice(0, 14).map(c => ({ name: c.name, chg: c.market_cap_change_24h }))
    .sort((a, b) => b.chg - a.chg);
  const f = fng.data.map(d => +d.value);
  // 24h change of the non-stable top-100 basket (CoinGecko's global figure is skewed by stablecoins and odd tokens)
  const capNow = t100.reduce((a, c) => a + c.market_cap, 0), capPrev = t100.reduce((a, c) => a + c.market_cap / (1 + c.price_change_percentage_24h / 100), 0);
  const chgs = t100.map(c => c.price_change_percentage_24h).sort((a, b) => a - b);
  return {
    basketChg: (capNow / capPrev - 1) * 100, median: chgs[Math.floor(chgs.length / 2)],
    cap: g.total_market_cap.usd, capChg: (capNow / capPrev - 1) * 100, vol: g.total_volume.usd,
    dom: g.market_cap_percentage.btc, domEth: g.market_cap_percentage.eth,
    btc: { price: btc.current_price, chg: btc.price_change_percentage_24h, ch1: btc.price_change_percentage_1h_in_currency, ch7: btc.price_change_percentage_7d_in_currency, hi: btc.high_24h, lo: btc.low_24h, spark: thin(btc.sparkline_in_7d.price, 84) },
    up, down: t100.length - up, n: t100.length,
    gainers: sorted.slice(0, 3).map(c => ({ ...pick(c), spark: undefined })), losers: sorted.slice(-3).reverse().map(c => ({ ...pick(c), spark: undefined })),
    alt, fng: { now: f[0], label: fngLabel(f[0]), yesterday: f[1], week: f[7] }, events, sectors, liq24,
    heat: coins.slice(0, 30).map(pick), // keep last: the caption AI reads only the first 6000 chars
  };
}

// ---------- FEAR & GREED card ----------
async function fng() {
  const [f, btcP] = await Promise.all([
    getJSON('https://api.alternative.me/fng/?limit=31'),
    getJSON(`${CG}/simple/price?ids=bitcoin&vs_currencies=usd&include_24hr_change=true`).catch(() => null),
  ]);
  const v = f.data.map(d => +d.value);
  return { now: v[0], label: fngLabel(v[0]), yesterday: v[1], week: v[7], month: v[30], hist: v.slice(0, 30).reverse(),
    min30: Math.min(...v.slice(0, 30)), max30: Math.max(...v.slice(0, 30)),
    btc: btcP ? { price: btcP.bitcoin.usd, chg: btcP.bitcoin.usd_24h_change } : null };
}

// ---------- WHO BUYS BTC: net taker flow by session, perps vs spot (Binance) ----------
const SESS = [ // UTC hour ranges
  { k: 'asia', name: 'Азия', from: 0, to: 8 },
  { k: 'eu', name: 'Европа', from: 8, to: 14 },
  { k: 'us', name: 'США', from: 14, to: 22 },
  { k: 'late', name: 'Поздняя', from: 22, to: 24 },
];
const sessOf = h => SESS.find(s => h >= s.from && h < s.to).k;
async function flows() {
  const now = Date.now();
  // weeks: Monday 00:00 Kyiv boundaries, current (partial) week + 3 previous
  const kyivNow = new Date(new Date(now).toLocaleString('en-US', { timeZone: 'Europe/Kyiv' }));
  const offset = kyivNow.getTime() - now; // ms Kyiv ahead of UTC (approx, fine for week cut)
  const k = new Date(now + offset); const dow = (k.getUTCDay() + 6) % 7;
  let monKyiv = Date.UTC(k.getUTCFullYear(), k.getUTCMonth(), k.getUTCDate() - dow) - offset;
  // early in the week (Mon/Tue) show the 4 last complete weeks instead of an almost empty one
  const end = now - monKyiv < 2 * 864e5 ? monKyiv : now; if (end !== now) monKyiv -= 7 * 864e5;
  const starts = [3, 2, 1, 0].map(w => monKyiv - w * 7 * 864e5);
  const from = starts[0];
  // perps: Binance BTCUSDT perpetual via Coinalyze (buy volume)
  let perp = [];
  const fm = await czGet('/future-markets'); await sleep(1600);
  const m = fm.find(x => x.exchange === 'A' && x.symbol_on_exchange === 'BTCUSDT' && x.is_perpetual) || fm.find(x => /^BTCUSDT_PERP\.A$/.test(x.symbol));
  if (!m) throw new Error('flows: binance perp not found on coinalyze');
  const h = await czGet(`/ohlcv-history?symbols=${m.symbol}&interval=1hour&from=${Math.floor(from / 1000)}&to=${Math.floor(now / 1000)}`);
  perp = (h[0]?.history || []).map(x => ({ t: x.t * 1000, c: x.c, net: (2 * x.bv - x.v) * x.c })).filter(x => x.t < end);
  // spot: Binance spot klines (public mirror)
  const sp = await getJSON(`https://data-api.binance.vision/api/v3/klines?symbol=BTCUSDT&interval=1h&startTime=${from}&limit=1000`);
  const spot = sp.map(r => ({ t: r[0], c: +r[4], net: 2 * +r[10] - +r[7] })).filter(x => x.t < end);
  if (perp.length < 100 || spot.length < 100) throw new Error(`flows: too little data perp=${perp.length} spot=${spot.length}`);
  const weekIdx = t => { for (let i = 3; i >= 0; i--) if (t >= starts[i]) return i; return -1; };
  const weeks = starts.map((st, i) => ({ from: st, to: i < 3 ? starts[i + 1] - 1 : end, perp: { asia: 0, eu: 0, us: 0, late: 0 }, spot: { asia: 0, eu: 0, us: 0, late: 0 }, perpTotal: 0, spotTotal: 0 }));
  for (const x of perp) { const w = weekIdx(x.t); if (w < 0) continue; const s = sessOf(new Date(x.t).getUTCHours()); weeks[w].perp[s] += x.net; weeks[w].perpTotal += x.net; }
  for (const x of spot) { const w = weekIdx(x.t); if (w < 0) continue; const s = sessOf(new Date(x.t).getUTCHours()); weeks[w].spot[s] += x.net; weeks[w].spotTotal += x.net; }
  const tot = { perp: { asia: 0, eu: 0, us: 0, late: 0 }, spot: { asia: 0, eu: 0, us: 0, late: 0 } };
  weeks.forEach(w => SESS.forEach(s => { tot.perp[s.k] += w.perp[s.k]; tot.spot[s.k] += w.spot[s.k]; }));
  const price = thin(spot.map(x => x.c), 200);
  const W3 = weeks.slice(1), m3 = (o, k) => Math.round(W3.reduce((a, w) => a + w[o][k], 0) / 1e6);
  const P3 = { asia: m3('perp', 'asia'), eu: m3('perp', 'eu'), us: m3('perp', 'us'), late: m3('perp', 'late') };
  const S3 = { asia: m3('spot', 'asia'), eu: m3('spot', 'eu'), us: m3('spot', 'us'), late: m3('spot', 'late') };
  const pAll = P3.asia + P3.eu + P3.us + P3.late, sAll = S3.asia + S3.eu + S3.us + S3.late;
  const lw = weeks[3];
  const summary = { note: 'суммы в $ млн, чистые покупки (taker buy − sell) BTCUSDT на Binance за последние 3 недели; сессии по Киеву: asia 02–10, eu 10–16, us 16–00, late 00–02',
    perp3w: P3, perp3wTotal: pAll, perpUS3w: P3.us, perpOther3w: pAll - P3.us, spot3w: S3, spot3wTotal: sAll,
    lastWeek: { perp: Math.round(lw.perpTotal / 1e6), perpUS: Math.round(lw.perp.us / 1e6), spot: Math.round(lw.spotTotal / 1e6) },
    btc4wStart: Math.round(spot[0].c), btcNow: Math.round(spot[spot.length - 1].c), btc4wChgPct: +((spot[spot.length - 1].c / spot[0].c - 1) * 100).toFixed(1) };
  return { summary, weeks, tot, sess: SESS.map(s => ({ k: s.k, name: s.name, kyiv: `${String((s.from + 2) % 24).padStart(2, '0')}–${String((s.to + 2) % 24).padStart(2, '0')}` })),
    price, p0: spot[0].c, p1: spot[spot.length - 1].c, from, to: end, market: m.symbol };
}

function thin(a, n) { if (a.length <= n) return a; const s = (a.length - 1) / (n - 1); return Array.from({ length: n }, (_, i) => a[Math.round(i * s)]); }
function fngLabel(v) { return v < 25 ? 'ЭКСТРЕМАЛЬНЫЙ СТРАХ' : v < 45 ? 'СТРАХ' : v <= 55 ? 'НЕЙТРАЛЬНО' : v <= 75 ? 'ЖАДНОСТЬ' : 'ЭКСТРЕМАЛЬНАЯ ЖАДНОСТЬ'; }
function kyivDate(d) { return d.toLocaleDateString('en-CA', { timeZone: 'Europe/Kyiv' }); }

module.exports = { sentenceCase, daily, etf, deriv, weekly, liq, gap, market, fng, flows, fngLabel };
