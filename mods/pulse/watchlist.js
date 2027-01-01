// The watchlist and its refresh loop. Herdr's APIs come in through `host`,
// so tests drive it under Node with a fake clock and network.
import {
  BINANCE_BATCH, QuoteError, STARTER_SYMBOLS, binanceKlinesUrl, binanceUrl, decodeBinance, decodeKlines,
  decodeEastmoneyBatch, decodeEastmoneySingle, decodeEastmoneyTrends, decodeTencent, decodeTencentMinute, eastmoneyQuoteUrl,
  eastmoneyQuoteUrlEncoded, eastmoneyStockUrl, eastmoneyTarget, eastmoneyTrendsUrl, isCryptoPair, normalizeSymbol,
  tencentCode, tencentMinuteUrl,
} from "./quotes.js";

export const INTERVAL_MS = 20_000;
export const BACKGROUND_MS = 60_000;

// A hidden parent also hides Pulse, for example while the editor is enlarged.
export function foreground(win, node) {
  if (!win?.active || !win.visible || !node || node.hidden) return false;
  if (node.content?.mod === "pulse" && !node.content.props?.worker) return true;
  return (node.children ?? []).some(child =>
    (node.type !== "stack" || !node.active || node.active === child.id) && foreground(win, child));
}
// Eastmoney is quick but not free: requests are spaced, one round fits in the budget,
// and the minute lines are asked for a few at a time, round after round.
export const EM_BATCH = 50;
export const EM_SPACING_MS = 700;
export const EM_BUDGET_MS = 8_000;
export const EM_TRENDS_PER_ROUND = 24;

// The first line of an error, short enough to sit on one line in the panel.
const brief = (error) => {
  const text = String(error?.message ?? error).split("\n")[0].trim();
  return text.length > 72 ? `${text.slice(0, 72)}…` : text;
};

export function readPreferences(value) {
  // Nothing saved yet: a starter list, until the first edit saves the person's own.
  if (value === undefined || value === null) return { version: 1, symbols: [...STARTER_SYMBOLS], paused: false };
  const saved = typeof value === "object" ? value : null;
  const symbols = [];
  if (saved?.version === 1 && Array.isArray(saved.symbols)) {
    for (const raw of saved.symbols) {
      if (typeof raw !== "string") continue;
      try {
        const symbol = normalizeSymbol(raw);
        if (!symbols.includes(symbol)) symbols.push(symbol);
      } catch { /* Skip one bad entry, not the whole list. */ }
    }
  }
  return { version: 1, symbols, paused: saved?.version === 1 && saved.paused === true };
}

/**
 * host: {
 *   load(): unknown, save(preferences): void          // the saved watchlist
 *   fetch(url): Promise<{ status, ok, text }>          // GET, body read
 *   now(): number, sleep(ms): Promise<void>
 *   changed(): void                                    // redraw, from the loop only
 * }
 */
export class Watchlist {
  constructor(host, intervalMs = INTERVAL_MS) {
    this.host = host;
    this.intervalMs = intervalMs;
    this.preferences = readPreferences(host.load());
    this.quotes = {};
    this.errors = {};
    this.message = "";
    this.loading = false;
    this.revision = 0;
    this.stopped = false;
    this.manual = false;
    this.dirty = true;
    this.trendCursor = 0;
    this.wake = null;
  }

  // Edits are synchronous (the store is Herdr's shared state) and return a short notice.
  edit(change) {
    const preferences = readPreferences(this.host.load());
    const message = change(preferences);
    this.host.save(preferences);
    this.adopt(preferences);
    this.revision++;
    this.dirty = true;
    this.poke();
    return message;
  }

  add(input) {
    const symbol = normalizeSymbol(input);
    return this.edit((p) => {
      if (p.symbols.includes(symbol)) return `${symbol} is already on your watchlist.`;
      p.symbols.push(symbol);
      return `Added ${symbol}.`;
    });
  }

  remove(symbol) {
    return this.edit((p) => {
      if (!p.symbols.includes(symbol)) return `${symbol} is not on your watchlist.`;
      p.symbols = p.symbols.filter((s) => s !== symbol);
      return `Removed ${symbol}.`;
    });
  }

  // Drop onto row `index`: after it when moving down, before it when moving up
  // (removing the symbol first shifts the target, so one index serves both).
  move(symbol, index) {
    return this.edit((p) => {
      const from = p.symbols.indexOf(symbol);
      if (from === -1) return `${symbol} is not on your watchlist.`;
      const to = Math.max(0, Math.min(p.symbols.length - 1, index));
      if (from === to) return "";
      p.symbols.splice(from, 1);
      p.symbols.splice(to, 0, symbol);
      return "";
    });
  }

  pause(paused) {
    return this.edit((p) => {
      p.paused = paused;
      return paused ? "Automatic refresh paused." : "Automatic refresh resumed.";
    });
  }

  /** One round now, also while paused: a refresh on demand, without waiting for the interval. */
  refreshNow() {
    this.manual = true;
    this.poke();
  }

  stop() {
    this.stopped = true;
    this.revision++;
    this.poke();
  }

  poke() {
    const wake = this.wake;
    this.wake = null;
    wake?.();
  }

  /** Picks up another copy's edit of the shared list at once (the main view calls it on render). */
  sync() {
    const preferences = readPreferences(this.host.load());
    if (JSON.stringify(preferences) === JSON.stringify(this.preferences)) return false;
    this.adopt(preferences);
    this.revision++;
    this.dirty = true;
    this.poke();
    return true;
  }

  adopt(preferences) {
    this.preferences = preferences;
    const keep = new Set(preferences.symbols);
    for (const record of [this.quotes, this.errors]) {
      for (const key of Object.keys(record)) if (!keep.has(key)) delete record[key];
    }
  }

  // Re-evaluate the deadline on visibility changes. Waking a sleeper does
  // not itself request a refresh or interrupt an in-flight round.
  cadence(ms) {
    if (this.intervalMs === ms) return;
    this.intervalMs = ms;
    this.poke();
  }

  async waitForNext() {
    const ended = this.host.now();
    while (!this.stopped && !this.manual && !this.dirty) {
      const idle = this.preferences.paused || !this.preferences.symbols.length;
      const remaining = ended + this.intervalMs - this.host.now();
      if (!idle && remaining <= 0) return;
      await new Promise(resolve => {
        this.wake = resolve;
        if (!idle) this.host.sleep(remaining).then(resolve);
      });
      this.wake = null;
    }
  }

  /** Runs until stop(). Each round starts the interval after the previous one ends. */
  async run() {
    while (!this.stopped) {
      const manual = this.manual;
      this.manual = false;
      this.dirty = false;
      // Another copy may have edited the shared list.
      this.adopt(readPreferences(this.host.load()));
      const due = manual || (!this.preferences.paused && this.preferences.symbols.length > 0);
      if (due) await this.round(manual);
      if (this.stopped) return;
      this.host.changed();
      await this.waitForNext();
    }
  }

  async round(manual) {
    const revision = this.revision;
    const current = () => !this.stopped && revision === this.revision;
    const symbols = this.preferences.symbols;
    this.loading = true;
    this.message = "";
    this.host.changed();
    try {
      const pairs = symbols.filter(isCryptoPair);
      for (let i = 0; i < pairs.length && current(); i += BINANCE_BATCH) {
        await this.crypto(pairs.slice(i, i + BINANCE_BATCH), current);
      }
      const shares = symbols.filter((s) => !isCryptoPair(s));
      if (shares.length && current()) await this.shares(shares, current);
    } finally {
      this.loading = false;
    }
  }

  /**
   * Shares: Tencent first for Hong Kong and China A-shares — one answer carries the
   * quote and the minute line, and it stays up when Eastmoney drops connections.
   * Eastmoney is the fallback (batch quotes, then the minute line), and the only source
   * for US tickers and indexes. Requests are spaced and capped per round, so a long list
   * never trips a limit and one round stays inside the budget.
   */
  async shares(symbols, current) {
    const targets = [];
    for (const symbol of symbols) {
      const target = eastmoneyTarget(symbol);
      if (target) targets.push(target);
      else this.errors[symbol] = "This ticker is not covered (Hong Kong, China A-shares, US tickers).";
    }
    const batch = targets.filter((t) => t.batch);
    const singles = targets.filter((t) => !t.batch);
    const spacing = Math.max(EM_SPACING_MS, Math.floor(EM_BUDGET_MS / Math.max(1, batch.length + singles.length)));
    const failed = [];
    for (const target of this.rotate(batch, Math.min(batch.length, EM_TRENDS_PER_ROUND))) {
      if (!current()) return;
      await this.host.sleep(spacing);
      try {
        const quote = decodeTencent(target, await this.get(tencentMinuteUrl(tencentCode(target.symbol))), this.host.now());
        if (!current()) return;
        this.quotes[target.symbol] = { ...(this.quotes[target.symbol] ?? {}), ...quote };
        delete this.errors[target.symbol];
      } catch { failed.push(target); }
      this.host.changed();
    }
    for (let i = 0; i < failed.length && current(); i += EM_BATCH) {
      const chunk = failed.slice(i, i + EM_BATCH);
      try {
        // The plain comma first, the encoded list second: some servers split only on one of them.
        let response = null, last = null;
        for (const url of [eastmoneyQuoteUrl(chunk), eastmoneyQuoteUrlEncoded(chunk)]) {
          try { response = await this.get(url); last = null; break; } catch (error) { last = error; }
        }
        if (!response) throw last;
        if (!current()) return;
        const quotes = decodeEastmoneyBatch(chunk, response, this.host.now());
        for (const target of chunk) {
          const quote = quotes[target.symbol];
          if (quote) {
            this.quotes[target.symbol] = { ...(this.quotes[target.symbol] ?? {}), ...quote };
            delete this.errors[target.symbol];
          } else this.errors[target.symbol] = "No quote from Eastmoney.";
        }
      } catch (error) {
        if (!current()) return;
        const reason = error instanceof QuoteError ? error.message : `Could not reach Eastmoney: ${brief(error)}`;
        for (const target of chunk) this.errors[target.symbol] = reason;
        this.host.changed();
      }
    }
    for (const target of singles) {
      if (!current()) return;
      await this.host.sleep(EM_SPACING_MS);
      try {
        const quote = await this.singleQuote(target);
        if (!current()) return;
        this.quotes[target.symbol] = { ...(this.quotes[target.symbol] ?? {}), ...quote };
        delete this.errors[target.symbol];
      } catch (error) {
        if (!current()) return;
        const reason = error instanceof QuoteError ? error.message : `Could not reach Eastmoney: ${brief(error)}`;
        this.errors[target.symbol] = reason;
      }
      this.host.changed();
    }
    // The minute line under each price, spaced out and capped per round: a long list
    // gets its lines over several rounds rather than in one burst.
    const withQuote = targets.filter((t) => this.quotes[t.symbol] && !this.quotes[t.symbol].series?.length);
    const slice = this.rotate(withQuote, Math.min(withQuote.length, EM_TRENDS_PER_ROUND));
    const lineSpacing = Math.max(EM_SPACING_MS, Math.floor(EM_BUDGET_MS / Math.max(1, slice.length)));
    for (const target of slice) {
      if (!current()) return;
      await this.host.sleep(lineSpacing);
      // The minute line: Tencent first (quick and steady), Eastmoney's intraday as the fallback.
      let trends = null, last = null;
      const code = tencentCode(target.symbol);
      if (code) {
        try { trends = decodeTencentMinute(await this.get(tencentMinuteUrl(code)), this.host.now()); }
        catch (error) { last = error; }
      }
      if (!trends?.series.length) {
        try { trends = decodeEastmoneyTrends(await this.get(eastmoneyTrendsUrl(target)), this.host.now()); }
        catch (error) { last = error; trends = null; }
      }
      if (!current()) return;
      const quote = this.quotes[target.symbol];
      if (quote && trends?.series.length) {
        quote.series = trends.series;
        if (!quote.previousClose && trends.previousClose) quote.previousClose = trends.previousClose;
        delete this.errors[target.symbol];
      } else if (last && !this.errors[target.symbol]) {
        this.errors[target.symbol] = "The minute line is unavailable for now.";
      }
      this.host.changed();
    }
  }

  // A US ticker does not say which exchange it is on: ask both, keep the answer that
  // is about the ticker that was asked for.
  async singleQuote(target) {
    let last = null;
    for (const market of target.markets) {
      const response = await this.get(eastmoneyStockUrl(target, market));
      try {
        const quote = decodeEastmoneySingle(target, market, response, this.host.now());
        if (quote) { target.market = market; return quote; }
      } catch (error) { last = error; }
    }
    throw last ?? new QuoteError(`No quote for ${target.symbol}.`);
  }

  // The next slice of the list, so every ticker gets its line eventually.
  rotate(list, count) {
    if (list.length <= count) return list;
    const start = this.trendCursor % list.length;
    const out = [];
    for (let i = 0; i < count; i++) out.push(list[(start + i) % list.length]);
    this.trendCursor = (start + count) % list.length;
    return out;
  }

  async get(url) {
    return await this.host.get(url);
  }

  /** One request per batch; an unknown pair fails the batch, so then ask pair by pair. */
  async crypto(pairs, current) {
    const fetchPairs = async (list) => {
      const response = await this.get(binanceUrl(list));
      if (!current()) return;
      const quotes = decodeBinance(list, response, this.host.now());
      for (const pair of list) {
        if (quotes[pair]) {
          // Keep the last line until a new one arrives.
          quotes[pair].series = this.quotes[pair]?.series ?? [];
          this.quotes[pair] = quotes[pair];
          delete this.errors[pair];
        } else this.errors[pair] = "Binance returned no quote for this pair.";
      }
    };
    const fail = (list, error) => {
      for (const pair of list) this.errors[pair] = error instanceof QuoteError ? error.message : "Could not reach Binance.";
    };
    try {
      await fetchPairs(pairs);
    } catch (error) {
      if (!current()) return;
      if (error instanceof QuoteError && error.invalidSymbol && pairs.length > 1) {
        for (const pair of pairs) {
          if (!current()) return;
          try { await fetchPairs([pair]); } catch (cause) { if (current()) fail([pair], cause); }
        }
      } else fail(pairs, error);
    }
    if (!current()) return;
    this.host.changed();
    // The 24-hour line, one request a pair; a failure only leaves the line as it was.
    for (const pair of pairs) {
      if (!current()) return;
      if (!this.quotes[pair]) continue;
      try {
        const series = decodeKlines(await this.get(binanceKlinesUrl(pair)));
        if (current() && this.quotes[pair]) this.quotes[pair].series = series;
      } catch { /* The quote itself is fine. */ }
    }
    if (current()) this.host.changed();
  }
}
