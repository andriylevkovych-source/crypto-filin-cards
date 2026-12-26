// Sample data for local preview (node src/render.js all --mock)
const walk = (n, start, drift, vol, seed = 1) => { let s = seed, v = start; return Array.from({ length: n }, () => { s = (s * 9301 + 49297) % 233280; v += (s / 233280 - .5) * vol + drift; return v; }); };
module.exports = {
  flows: (() => { const now = Date.now(); const st = [3,2,1,0].map(w => now - (w*7+3)*864e5);
    const W = [[-1.5e9,-1.6e9,-1.25e9,-0.95e9,-0.4e9],[0.66e9,0.55e9,0.81e9,-0.05e9,-0.1e9],[0.18e9,-0.33e9,0.41e9,-0.27e9,-0.12e9],[0.01e9,-0.17e9,0.26e9,0.09e9,-0.08e9]];
    const weeks = W.map((w,i)=>({from:st[i],to:i<3?st[i+1]-1:now,perp:{asia:w[0],eu:w[1],us:w[2],late:w[3]},spot:{asia:w[4]/4,eu:w[4]/4,us:w[4]/4,late:w[4]/4},perpTotal:w[0]+w[1]+w[2]+w[3],spotTotal:w[4]}));
    const tot={perp:{asia:0,eu:0,us:0,late:0},spot:{asia:0,eu:0,us:0,late:0}}; weeks.forEach(w=>['asia','eu','us','late'].forEach(k=>{tot.perp[k]+=w.perp[k];tot.spot[k]+=w.spot[k];}));
    return { weeks, tot, sess:[{k:'asia',name:'Азия',kyiv:'02–10'},{k:'eu',name:'Европа',kyiv:'10–16'},{k:'us',name:'США',kyiv:'16–00'},{k:'late',name:'Поздняя',kyiv:'00–02'}], price: walk(200, 60000, -60, 900, 11), p0: 60200, p1: 50100, from: st[0], to: now }; })(),
  fng: { now: 6, label: 'ЭКСТРЕМАЛЬНЫЙ СТРАХ', yesterday: 5, week: 5, month: 10, hist: [24,22,18,20,15,12,14,11,10,9,12,15,13,11,9,8,10,7,6,8,9,7,5,6,5,4,6,5,5,6], min30: 4, max30: 24, btc: { price: 44168, chg: -3.6 } },
  market: (() => {
    const syms = [['BTC', 44338, 1.5, 880e9], ['ETH', 1391, 2.5, 168e9], ['XRP', .74, .6, 44e9], ['BNB', 431, 2.8, 62e9], ['SOL', 55.3, 1.0, 29e9], ['TRX', .21, -.4, 19e9], ['DOGE', .11, -2.1, 16e9], ['ADA', .31, 3.4, 11e9], ['HYPE', 63.2, 3.8, 21e9], ['LINK', 9.1, 1.2, 6e9], ['BCH', 310, -1.4, 6.1e9], ['XLM', .17, .2, 5e9], ['AVAX', 13.2, 4.6, 5.4e9], ['SUI', 1.8, -3.9, 6e9], ['LTC', 61, .8, 4.6e9], ['TON', 2.1, -.7, 5.1e9], ['HBAR', .12, 5.9, 4.9e9], ['DOT', 2.9, 1.6, 4.4e9], ['XMR', 210, -.3, 3.9e9], ['UNI', 5.2, 7.8, 3.2e9], ['AAVE', 160, 2.2, 2.4e9], ['NEAR', 1.9, -5.2, 2.3e9], ['PEPE', .000006, 9.1, 2.5e9], ['APT', 3.1, .4, 1.9e9], ['ICP', 4.2, -1.1, 2.2e9], ['ONDO', .61, 2.9, 1.9e9], ['ETC', 12.4, .3, 1.8e9], ['TAO', 240, -6.4, 2.1e9], ['ENA', .29, 4.4, 1.7e9], ['ARB', .21, -2.6, 1.1e9]];
    const heat = syms.map(([sym, price, chg, cap]) => ({ sym, name: sym, price, chg, cap, ch7: chg * 2 }));
    const s = [...heat].sort((a, b) => b.chg - a.chg);
    return { cap: 1.67e12, capChg: 1.2, vol: 69.9e9, dom: 53.2, domEth: 10.4,
      btc: { price: 44338, chg: 1.5, ch1: .2, ch7: -3.1, spark: walk(84, 46000, -25, 400, 7), hi: 44890, lo: 43410 },
      heat, up: 71, down: 29, n: 100, gainers: s.slice(0, 3), losers: s.slice(-3).reverse(), alt: 38,
      fng: { now: 6, label: 'ЭКСТРЕМАЛЬНЫЙ СТРАХ', yesterday: 9, week: 21 },
      sectors: [['Meme', 4.8], ['AI', 3.1], ['DeFi', 2.4], ['Layer 2', 1.9], ['Gaming', .6], ['RWA', -.4], ['DePIN', -1.2], ['Privacy', -2.3]].map(([name, chg]) => ({ name, chg })),
      liq24: { total: 373e6, long: 182.7e6, short: 190.4e6, source: 'all', hours: walk(24, 15e6, 0, 9e6, 3).map(Math.abs) } };
  })(),
  daily: {
    cap: 2.64e12, capChg: 1.2, capCurve: walk(42, 2.55e12, 2e9, 2e10, 3),
    dom: 59.7, domChg: -0.18, domCurve: walk(42, 60.2, -0.015, 0.12, 5), vol: 61.3e9,
    coins: [
      { sym: 'BTC', price: 73696, chg: 1.8, spark: walk(24, 72000, 70, 500, 11) },
      { sym: 'ETH', price: 2984, chg: 2.4, spark: walk(24, 2900, 4, 25, 13) },
      { sym: 'SOL', price: 138.6, chg: -0.9, spark: walk(24, 140, -0.1, 1.2, 17) },
      { sym: 'BNB', price: 712, chg: 0.7, spark: walk(24, 705, 0.3, 4, 19) },
      { sym: 'XRP', price: 1.25, chg: -0.2, spark: walk(24, 1.26, 0, 0.01, 23) },
    ],
    fng: { now: 24, label: 'ЭКСТРЕМАЛЬНЫЙ СТРАХ', yesterday: 19, week: 38, month: 61 },
    news: ['Иран объявил о завершении переговоров с США', 'Bitcoin-ETF за неделю минус $1,07 млрд — третья неделя оттока подряд', 'Coinbase получила национальную трастовую лицензию'],
    events: [{ time: '15:30', title: 'Инфляция CPI г/г — прогноз 2,9%', high: true }, { time: '15:30', title: 'Заявки на пособие по безработице', high: false }, { time: '17:00', title: 'Выступление главы ФРС', high: true }],
  },
  etf: {
    date: '2026-11-10', last: -95.0, week: -304.2, aum: 92.8e9, btc: 73696, cumulative: 55.4e9,
    sessions: [{ date: '2026-11-04', m: 312.4 }, { date: '2026-11-05', m: -148.1 }, { date: '2026-11-06', m: -171.4 }, { date: '2026-11-09', m: -201.1 }, { date: '2026-11-10', m: -95.0 }],
    perFund: [{ fund: 'IBIT', m: -78.2 }, { fund: 'FBTC', m: -36.8 }, { fund: 'MSBT', m: 20.0 }],
  },
  deriv: {
    totalOI: 71.4e9,
    rows: [
      { sym: 'BTC', price: 73696, chg: 1.8, oi: 41.2e9, funding: 0.0071 },
      { sym: 'ETH', price: 2984, chg: 2.4, oi: 18.9e9, funding: 0.0102 },
      { sym: 'SOL', price: 138.6, chg: -0.9, oi: 5.6e9, funding: -0.0064 },
      { sym: 'XRP', price: 1.25, chg: -0.2, oi: 3.4e9, funding: 0.0038 },
      { sym: 'BNB', price: 712, chg: 0.7, oi: 2.3e9, funding: 0.0015 },
    ],
  },
  liq: {
    total: 182e6, long: 131e6, short: 51e6, biggest: null, peakHour: { v: 31e6, i: 17 }, source: 'all', exchanges: ['Binance', 'Bybit', 'OKX', 'Bitget', 'Hyperliquid'],
    rows: [{ sym: 'BTC', long: 62e6, short: 21e6 }, { sym: 'ETH', long: 38e6, short: 16e6 }, { sym: 'SOL', long: 17e6, short: 7e6 }, { sym: 'XRP', long: 8e6, short: 4e6 }, { sym: 'DOGE', long: 6e6, short: 3e6 }],
    hours: Array.from({ length: 24 }, (_, i) => ({ long: (Math.sin(i) + 1.3) * 3e6 + (i === 17 ? 25e6 : 0), short: (Math.cos(i * 1.3) + 1.2) * 1.6e6 })),
  },
  gap: {
    es: { sym: 'ES=F', filled: false, up: true, fri: 6812.5, open: 6841.25, last: 6836, gap: 0.42, now: 0.34, before: walk(28, 6790, 0.8, 6, 7).concat([6812.5]), after: walk(6, 6841, -1, 4, 9) },
    nq: { sym: 'NQ=F', fri: 25400, open: 25530, last: 25510, gap: 0.51, now: 0.43 },
  },
  weekly: {
    gainers: [{ sym: 'HYPE', chg: 24.6 }, { sym: 'ZEC', chg: 18.2 }, { sym: 'TAO', chg: 12.9 }, { sym: 'SUI', chg: 9.4 }, { sym: 'AAVE', chg: 7.1 }],
    losers: [{ sym: 'PEPE', chg: -21.3 }, { sym: 'WIF', chg: -17.8 }, { sym: 'ENA', chg: -14.2 }, { sym: 'APT', chg: -12.6 }, { sym: 'ARB', chg: -10.9 }],
    btc: { open: 78100, close: 73696, hi: 79420, lo: 71850, chg: -5.6 }, eth: { price: 2984, chg: -3.1 },
    stable: { now: 312.4e9, d7: 1.8e9, d30: 6.2e9 },
  },
};
