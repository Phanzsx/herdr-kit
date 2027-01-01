// Symbols, the two quote sources and number formatting. No Herdr imports, so
// tests run it under Node. Ported from Pulse CC (plugins/claude-code/hooks).

// The hosts Pulse contacts: Eastmoney for shares, Binance for crypto pairs.
export const EASTMONEY_QUOTES = "https://push2.eastmoney.com/api/qt/ulist.np/get";
export const EASTMONEY_STOCK = "https://push2.eastmoney.com/api/qt/stock/get";
export const EASTMONEY_TRENDS = "https://push2his.eastmoney.com/api/qt/stock/trends2/get";
export const BINANCE_TICKERS = "https://data-api.binance.vision/api/v3/ticker/24hr";
export const BINANCE_KLINES = "https://data-api.binance.vision/api/v3/klines";
// The one page the mod opens, on a click (`open`, the system's browser), tagged
// with where the click came from.
export const PULSE_URLS = {
  panel: "https://www.pulseticker.app/?utm_source=herdr&utm_medium=mod&utm_content=panel",
  detail: "https://www.pulseticker.app/?utm_source=herdr&utm_medium=mod&utm_content=detail",
};
// Shown until the person saves a watchlist of their own.
export const STARTER_SYMBOLS = ["AAPL", "NVDA", "^GSPC", "BTC/USDT"];
export const BINANCE_BATCH = 100;

export class QuoteError extends Error {
  constructor(message, options = {}) {
    super(message);
    this.retryAfterMs = options.retryAfterMs;
    this.invalidSymbol = options.invalidSymbol === true;
  }
}

/** A Binance Spot pair is written BASE/QUOTE (BTC/USDT); a dash stays a plain ticker (BTC-USD). */
export function isCryptoPair(symbol) {
  return /^[A-Z0-9]{1,20}\/[A-Z0-9]{1,20}$/.test(symbol);
}

/** Tickers or Binance pairs, never company names or URLs. Throws a message for people. */
export function normalizeSymbol(input) {
  let symbol = String(input ?? "").trim().toUpperCase();
  if (isCryptoPair(symbol)) return symbol;
  if (!/^[A-Z0-9^][A-Z0-9.^=\-]{0,31}$/.test(symbol)) {
    throw new QuoteError("Enter a ticker, such as AAPL, 0700.HK or ^GSPC, or a pair, such as BTC/USDT.");
  }
  if (/^\d{6}\.SH$/.test(symbol)) symbol = symbol.replace(/\.SH$/, ".SS");
  const hk = /^(\d{1,5})\.HK$/.exec(symbol);
  if (hk) symbol = String(Number(hk[1])).padStart(4, "0") + ".HK";
  return symbol;
}

const positive = (value) => typeof value === "number" && Number.isFinite(value) && value > 0;

const cleanText = (value) => typeof value === "string"
  ? value.replace(/[\u0000-\u001f\u007f-\u009f]/g, "").slice(0, 100) || null
  : null;

// ---- Eastmoney: Hong Kong, China A-shares, US tickers, a few indexes.

const EM_INDEXES = { GSPC: "SPX", IXIC: "NDX", DJI: "DJIA", HSI: "HSI" };

/**
 * Where a ticker lives at Eastmoney. Hong Kong and China A-shares answer in one
 * batch (markets 116, 1 and 0); US tickers and indexes need a request each, and a
 * US ticker does not say which exchange it is on, so both are tried.
 */
export function eastmoneyTarget(symbol) {
  const raw = String(symbol ?? "").trim().toUpperCase();
  const hk = /^(\d{1,5})\.HK$/.exec(raw);
  if (hk) return { symbol, code: hk[1].padStart(5, "0"), market: 116, markets: [116], currency: "HKD", batch: true };
  const sh = /^(\d{6})\.(SS|SH)$/.exec(raw);
  if (sh) return { symbol, code: sh[1], market: 1, markets: [1], currency: "CNY", batch: true };
  const sz = /^(\d{6})\.SZ$/.exec(raw);
  if (sz) return { symbol, code: sz[1], market: 0, markets: [0], currency: "CNY", batch: true };
  const index = /^\^([A-Z]{2,6})$/.exec(raw);
  if (index && EM_INDEXES[index[1]]) return { symbol, code: EM_INDEXES[index[1]], market: 100, markets: [100], currency: null, batch: false };
  if (/^[A-Z][A-Z0-9.\-]{0,9}$/.test(raw)) return { symbol, code: raw, market: null, markets: [105, 106], currency: "USD", batch: false };
  return null;
}

const EM_BATCH_FIELDS = "f1,f2,f3,f4,f5,f6,f12,f13,f14,f15,f16,f17,f18,f124";
const EM_STOCK_FIELDS = "f43,f44,f45,f46,f47,f48,f57,f58,f59,f60,f86,f169,f170";

/** One request for many Hong Kong and China A-share quotes. */
export function eastmoneyQuoteUrl(targets) {
  const secids = targets.map((t) => `${t.market}.${t.code}`).join(",");
  return `${EASTMONEY_QUOTES}?secids=${secids}&fields=${EM_BATCH_FIELDS}`;
}

/** The same request, with the list percent-encoded: some servers split only on a plain comma. */
export function eastmoneyQuoteUrlEncoded(targets) {
  const secids = targets.map((t) => `${t.market}.${t.code}`).join(",");
  return `${EASTMONEY_QUOTES}?secids=${encodeURIComponent(secids)}&fields=${EM_BATCH_FIELDS}`;
}

/** One quote: the shape the batch endpoint does not answer for US tickers. */
export function eastmoneyStockUrl(target, market) {
  return `${EASTMONEY_STOCK}?secid=${market}.${encodeURIComponent(target.code)}&fields=${EM_STOCK_FIELDS}`;
}

/** Today's minutes: the line under the price, one point a minute. */
export function eastmoneyTrendsUrl(target) {
  const fields1 = "f1,f2,f3,f4,f5,f6,f7,f8", fields2 = "f51,f52,f53,f54,f55,f56,f57,f58";
  return `${EASTMONEY_TRENDS}?secid=${target.market}.${encodeURIComponent(target.code)}&fields1=${fields1}&fields2=${fields2}&iscr=0&ndays=1`;
}

const num = (value) => { const n = Number(value); return Number.isFinite(n) ? n : null; };
const scaled = (value, decimals) => { const n = num(value); return n === null ? null : n / 10 ** (decimals ?? 2); };

// Tencent's minute line: fast and steady where Eastmoney's intraday endpoint drops
// connections now and then. Its code is its own: hk02362, sz300139, sh600172.
export const TENCENT_MINUTE = "https://web.ifzq.gtimg.cn/appstock/app/minute/query";

/** Tencent's code for a Hong Kong or China A-share ticker; null for anything else. */
export function tencentCode(symbol) {
  const raw = String(symbol ?? "").trim().toUpperCase();
  const hk = /^(\d{1,5})\.HK$/.exec(raw);
  if (hk) return `hk${hk[1].padStart(5, "0")}`;
  const sh = /^(\d{6})\.(SS|SH)$/.exec(raw);
  if (sh) return `sh${sh[1]}`;
  const sz = /^(\d{6})\.SZ$/.exec(raw);
  if (sz) return `sz${sz[1]}`;
  return null;
}

export function tencentMinuteUrl(code) {
  return `${TENCENT_MINUTE}?code=${code}`;
}

/**
 * One Tencent answer carries both: the quote (`qt`, UTF-8) and the minute line.
 * Fields: 1 name, 3 price, 4 previous close, 5 open, 30 time, 32 percent, 33 high, 34 low.
 */
export function decodeTencent(target, response, now) {
  if (!response.ok) throw new QuoteError(`Tencent returned HTTP ${response.status}.`);
  let body;
  try { body = JSON.parse(response.text); } catch { throw new QuoteError("Tencent returned an unreadable response."); }
  const code = tencentCode(target.symbol);
  const node = body?.data?.[code] ?? body?.data?.[Object.keys(body?.data ?? {})[0]];
  const qt = node?.qt?.[code];
  const price = Number(qt?.[3]);
  if (!Array.isArray(qt) || !positive(price)) throw new QuoteError(`No quote for ${target.symbol}.`);
  if (String(qt[2]) !== target.code) throw new QuoteError("Tencent answered with another ticker.");
  const previousClose = Number(qt[4]);
  const stamp = Date.parse(String(qt[30]).replace(" ", "T"));
  const minute = decodeTencentMinute(response, now);
  return {
    symbol: target.symbol,
    name: cleanText(qt[1]) ?? target.symbol,
    price,
    changePercent: positive(previousClose) ? (price - previousClose) / previousClose * 100 : num(qt[32]),
    currency: target.currency,
    timestamp: Number.isFinite(stamp) ? stamp : now,
    fetchedAt: now,
    delaySeconds: 0,
    series: minute.series,
    open: num(qt[5]),
    high: num(qt[33]),
    low: num(qt[34]),
    previousClose: positive(previousClose) ? previousClose : null,
    periods: null,
  };
}

/** The minute line: "0930 0.460 0 0.000" a minute, oldest first. */
export function decodeTencentMinute(response, now) {
  if (!response.ok) throw new QuoteError(`Tencent returned HTTP ${response.status}.`);
  let body;
  try { body = JSON.parse(response.text); } catch { throw new QuoteError("Tencent returned an unreadable response."); }
  const data = body?.data;
  if (!data || typeof data !== "object") throw new QuoteError("Tencent returned no minute line.");
  const node = data[Object.keys(data)[0]]?.data;
  const rows = Array.isArray(node?.data) ? node.data : [];
  const series = [];
  for (const row of rows) {
    const price = Number(String(row).split(/\s+/)[1]);
    if (positive(price)) series.push(price);
  }
  return { series: cleanSeries(series), previousClose: null, name: null, timestamp: now };
}

function eastmoneyQuote(target, row, now, fields) {
  const decimals = num(row[fields.decimals]) ?? 2;
  const price = scaled(row[fields.price], decimals);
  if (!positive(price)) return null;
  const previousClose = scaled(row[fields.previousClose], decimals);
  const change = num(row[fields.changePercent]);
  const stamp = num(row[fields.timestamp]);
  return {
    symbol: target.symbol,
    name: cleanText(row[fields.name]) ?? target.symbol,
    price,
    changePercent: positive(previousClose) ? (price - previousClose) / previousClose * 100 : (change !== null ? change / 100 : null),
    currency: target.currency,
    timestamp: stamp ? stamp * 1000 : now,
    fetchedAt: now,
    delaySeconds: 0,
    series: [],
    open: scaled(row[fields.open], decimals),
    high: scaled(row[fields.high], decimals),
    low: scaled(row[fields.low], decimals),
    previousClose: positive(previousClose) ? previousClose : null,
    periods: null,
  };
}

/** Quotes for the Hong Kong and China A-share batch, by symbol. */
export function decodeEastmoneyBatch(targets, response, now) {
  if (!response.ok) throw new QuoteError(`Eastmoney returned HTTP ${response.status}.`);
  let body;
  try { body = JSON.parse(response.text); } catch { throw new QuoteError("Eastmoney returned an unreadable response."); }
  const diff = body?.data?.diff;
  if (!Array.isArray(diff)) throw new QuoteError("Eastmoney returned no quotes.");
  const rows = new Map();
  for (const row of diff) if (row && row.f12 != null) rows.set(`${row.f13}.${row.f12}`, row);
  const quotes = {};
  for (const target of targets) {
    const row = rows.get(`${target.market}.${target.code}`);
    if (!row) continue;
    const quote = eastmoneyQuote(target, row, now, {
      price: "f2", high: "f15", low: "f16", open: "f17", previousClose: "f18",
      changePercent: "f3", decimals: "f1", name: "f14", timestamp: "f124",
    });
    if (quote) quotes[target.symbol] = quote;
  }
  return quotes;
}

/** One quote: US tickers and indexes, which the batch endpoint does not answer. */
export function decodeEastmoneySingle(target, market, response, now) {
  if (!response.ok) throw new QuoteError(`Eastmoney returned HTTP ${response.status}.`);
  let body;
  try { body = JSON.parse(response.text); } catch { throw new QuoteError("Eastmoney returned an unreadable response."); }
  const row = body?.data;
  if (!row || row.f57 == null) throw new QuoteError(`No quote for ${target.symbol}.`);
  // Never show another instrument's answer under the requested ticker.
  if (String(row.f57).toUpperCase() !== target.code.toUpperCase()) throw new QuoteError("Eastmoney answered with another ticker.");
  const quote = eastmoneyQuote(target, row, now, {
    price: "f43", high: "f44", low: "f45", open: "f46", previousClose: "f60",
    changePercent: "f170", decimals: "f59", name: "f58", timestamp: "f86",
  });
  if (!quote) throw new QuoteError(`No quote for ${target.symbol}.`);
  return quote;
}

/** Today's minute line: the closes, the previous close and the name. */
export function decodeEastmoneyTrends(response, now) {
  if (!response.ok) throw new QuoteError(`Eastmoney returned HTTP ${response.status}.`);
  let body;
  try { body = JSON.parse(response.text); } catch { throw new QuoteError("Eastmoney returned an unreadable response."); }
  const data = body?.data;
  const rows = Array.isArray(data?.trends) ? data.trends : [];
  const series = [];
  for (const row of rows) {
    const parts = String(row).split(",");
    const close = Number(parts[2]);
    if (positive(close)) series.push(close);
  }
  const close = num(data?.preClose) ?? num(data?.preSettlement);
  return { series: cleanSeries(series), previousClose: positive(close) ? close : null, name: cleanText(data?.name), timestamp: now };
}

const MAX_POINTS = 400;

/** Finite closes in order; gaps (null bars) are dropped. */
function cleanSeries(values) {
  if (!Array.isArray(values)) return [];
  const series = values.filter((value) => positive(value));
  return series.length > MAX_POINTS ? series.slice(series.length - MAX_POINTS) : series;
}

/** One request for up to BINANCE_BATCH pairs: `?symbols=["BTCUSDT","ETHUSDT"]`. */
export function binanceUrl(pairs) {
  return `${BINANCE_TICKERS}?symbols=${encodeURIComponent(JSON.stringify(pairs.map((pair) => pair.replace("/", ""))))}`;
}

/** Quotes by requested pair; a pair Binance did not return is absent. */
export function decodeBinance(pairs, response, now) {
  // -1121 Invalid symbol: one unknown or delisted pair fails the whole batch.
  if (response.status === 400) throw new QuoteError("Binance has no Spot pair with this name.", { invalidSymbol: true });
  if (response.status === 429 || response.status === 418) throw new QuoteError("Binance rate limited requests.");
  if (!response.ok) throw new QuoteError(`Binance returned HTTP ${response.status}.`);
  let body;
  try { body = JSON.parse(response.text); } catch { throw new QuoteError("Binance returned an unreadable response."); }
  const wanted = new Map(pairs.map((pair) => [pair.replace("/", ""), pair]));
  const quotes = {};
  for (const ticker of Array.isArray(body) ? body : [body]) {
    const pair = typeof ticker?.symbol === "string" ? wanted.get(ticker.symbol) : undefined;
    if (!pair) continue;
    const price = Number(ticker.lastPrice);
    const close = Number(ticker.prevClosePrice);
    const time = Number(ticker.closeTime);
    if (!positive(price) || !positive(time)) continue;
    quotes[pair] = {
      symbol: pair,
      name: "Binance Spot",
      price,
      // Against the price 24 hours before the last trade.
      changePercent: positive(close) ? (price - close) / close * 100 : null,
      currency: pair.split("/")[1],
      timestamp: time,
      fetchedAt: now,
      delaySeconds: 0,
      series: [],
      open: positive(Number(ticker.openPrice)) ? Number(ticker.openPrice) : null,
      high: positive(Number(ticker.highPrice)) ? Number(ticker.highPrice) : null,
      low: positive(Number(ticker.lowPrice)) ? Number(ticker.lowPrice) : null,
      previousClose: positive(close) ? close : null,
      periods: null,
    };
  }
  return quotes;
}

/** The last 24 hours of one pair in 15-minute bars. */
export function binanceKlinesUrl(pair) {
  return `${BINANCE_KLINES}?symbol=${encodeURIComponent(pair.replace("/", ""))}&interval=15m&limit=96`;
}

/** Closing prices, oldest first; throws when Binance answers with anything else. */
export function decodeKlines(response) {
  if (!response.ok) throw new QuoteError(`Binance returned HTTP ${response.status}.`);
  let body;
  try { body = JSON.parse(response.text); } catch { throw new QuoteError("Binance returned an unreadable response."); }
  if (!Array.isArray(body)) throw new QuoteError("Binance returned an unreadable response.");
  return cleanSeries(body.map((bar) => Array.isArray(bar) ? Number(bar[4]) : NaN));
}

/** Where a stock's market is now: "pre", "open", "post" or "closed"; a pair trades around the clock. */
export function marketSession(quote, now) {
  if (!quote.periods) return "24h";
  const within = (range) => range && now >= range[0] && now < range[1];
  if (within(quote.periods.regular)) return "open";
  if (within(quote.periods.pre)) return "pre";
  if (within(quote.periods.post)) return "post";
  return "closed";
}

export const SESSION_LABELS = {
  open: "Market open", pre: "Pre-market", post: "After hours", closed: "Market closed", "24h": "Trades 24h",
};

/**
 * The line through `series`, scaled into its box as [x%, y%] points, and where
 * the reference price (the previous close) falls, or null when it is outside.
 * Fewer than two points draw nothing.
 */
export function chartGeometry(series, reference) {
  if (!Array.isArray(series) || series.length < 2) return null;
  const values = positive(reference) ? [...series, reference] : series;
  let min = Math.min(...values);
  let max = Math.max(...values);
  if (max - min < max * 1e-9) { min -= 1; max += 1; }
  // 8% headroom keeps the stroke inside the box.
  const pad = (max - min) * 0.08;
  min -= pad; max += pad;
  const y = (value) => Math.round((1 - (value - min) / (max - min)) * 10000) / 100;
  const last = series.length - 1;
  return {
    points: series.map((value, index) => [Math.round(index / last * 10000) / 100, y(value)]),
    reference: positive(reference) ? y(reference) : null,
  };
}

// Herdr's QuickJS runtime has no Intl, so numbers and dates are formatted by hand.
const group = (digits) => digits.replace(/\B(?=(\d{3})+(?!\d))/g, ",");

function significant(price) {
  // Below 1, keep 2 to 4 significant digits: 0.00000441 must not round to 0.000004.
  const places = Math.min(20, 3 - Math.floor(Math.log10(price)));
  let text = price.toFixed(places);
  const count = (s) => s.replace(".", "").replace(/^0+/, "").length;
  while (text.endsWith("0") && count(text) > 2) text = text.slice(0, -1);
  return text;
}

export function formatPrice(quote) {
  const [whole, fraction] = (quote.price < 1 ? significant(quote.price) : quote.price.toFixed(2)).split(".");
  const price = group(whole) + (fraction === undefined ? "" : "." + fraction);
  return quote.currency ? `${price} ${quote.currency}` : price;
}

/** The compact band leaves out USD and a pair's own quote currency. */
export function formatBandPrice(quote) {
  const named = quote.currency === "USD" || quote.symbol.endsWith(`/${quote.currency}`);
  return formatPrice(named ? { ...quote, currency: null } : quote);
}

export function formatChange(value) {
  return value === null || value === undefined ? "—" : `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A quote from an earlier local day gets its date, so a closed market never reads as today's. */
export function formatStaleDate(timestamp, now) {
  const quoted = new Date(timestamp);
  const today = new Date(now);
  if (quoted.getFullYear() === today.getFullYear() && quoted.getMonth() === today.getMonth()
    && quoted.getDate() === today.getDate()) return "";
  return `${MONTHS[quoted.getMonth()]} ${quoted.getDate()}`;
}

/** Local wall-clock time, 24-hour: "15:04". */
export function formatTime(timestamp) {
  const date = new Date(timestamp);
  return `${String(date.getHours()).padStart(2, "0")}:${String(date.getMinutes()).padStart(2, "0")}`;
}
