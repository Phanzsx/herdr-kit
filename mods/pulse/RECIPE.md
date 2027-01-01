# Pulse Watchlist for Herdr

Keep a watchlist beside a terminal, compare small price charts and inspect one instrument without leaving the workspace. The screenshot uses simulated prices.

![Pulse Watchlist for Herdr](preview.png)

## What you see

Start with a 300 px right panel on the chrome surface. Place an 18 px Pulse icon, 13.5 px semibold title, count, Refresh and Pause across the top. Use #6AB0FF for the dark theme brand and #1066C6 on light surfaces. Follow with a status dot and a 30 px ticker input. In each row show the symbol and muted name, a 56 × 22 sparkline, 108 px of right-aligned price and change, and a small remove button. Color gains green and losses red. A footer explains sources and delays.

Under 72 px tall, draw one clipped horizontal band with the logo, symbols, prices and changes. Keep the full input and management controls in the tall view.

## How it behaves

Start a new list with AAPL, NVDA, ^GSPC and BTC/USDT. Enter adds a normalized symbol. Show validation and duplicate feedback. Drag a row to reorder, fade the moving row and draw a guide above or below its target. Clicking the remove mark never opens a chart. A click on a loaded row opens a 440 px day-detail dialog with session, range and a larger chart. Escape dismisses it.

Pulse the loading dot, show cached or unavailable rows on failure, and keep successful prices visible through partial failures. Wait 20 seconds after a foreground round and 60 seconds when hidden, minimized or unfocused. On return, catch up once if due. Pause persists across focus changes and restarts. Manual refresh works during a pause. Agent states have no effect on prices or cadence.

## Built from

Use `mods/pulse/mod.json` with `place: "right"` and `size: 300`. Implement the view in `main.js` using GPUI flex, input, `PathBuilder`, `window.paint_path` and a local `icon.svg`. Draw a dashed previous-close reference, scale points with 8% padding and fill the detail chart at 16% opacity. Dispatch a `detail` prop through `openOverlay`. Use `shared` and `setShared` for `pulse.watchlist.v1` with version 1, ordered symbols and a paused flag.

In `quotes.js` separate parsing, symbol normalization, session labels and formatting from rendering. Use public read-only requests to Tencent minute data, Eastmoney quotes and trends, and Binance Spot ticker and kline endpoints. In `watchlist.js` inject the clock, sleep, fetch and preference store. Use a single cancellable refresh loop with a wake signal for edits. Run `curl` with deadlines and bounded retries, with Herdr fetch as a fallback for recognized missing-command responses. Check `window()`, ancestor visibility and the active child of each stack in `layout()` every two seconds. Handle `pulse.refresh` and `pulse.pause`. Use the visible view as loop owner in ordinary layouts. The companion Herdr Pulse layout mounts a separate zero-height `worker` sharing the same list.

## Watch out

Ticker symbols leave the machine. Prices can be delayed or rate limited. Use batches of 50 for Eastmoney and 100 for Binance, space Eastmoney calls by 700 ms, and rotate trend requests with a limit of 24 per round. Never start network work in `checking()`. A hidden standalone panel has to be mounted once before it can refresh. Reserve the layout name `herdr-pulse` for the variant with a worker, or explicitly mount its worker. Stop the owning loop on close. Keep the original Pulse MIT notice and artwork attribution.

## Done when

- A clean load passes the Herdr check without fetching prices.
- Add a ticker, enter it again, reorder it, restart and see one copy in the saved position.
- Verify both chart sizes, the short band and an unavailable quote with a simulated failed response.
- Observe the two refresh intervals. Pause, hide and restore, then refresh once and confirm automatic polling stays paused.
