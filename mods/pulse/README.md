# Pulse Watchlist for Herdr

Track stocks, indices and crypto beside your terminal. After each update, Pulse waits 20 seconds in the foreground or 60 seconds in the background before refreshing again.

[Herdr Kit](https://github.com/Phanzsx/herdr-kit) · [Build brief](RECIPE.md) · [Herdr](https://herdr.dev)

![Pulse Watchlist](preview.png)

## Install with an agent

> Read ~/.config/herdr-app/AGENTS.md and any local instructions, then inspect https://github.com/Phanzsx/herdr-kit/tree/main/mods/pulse and its RECIPE.md. Explain file, command and network access before installing. Add this mod package to my current Herdr setup. Preserve my settings and resolve any name or shortcut conflicts with me. Verify the result in Herdr.

## Access and dependencies

The panel makes public quote requests with curl or Herdr fetch. Symbols go to Tencent, Eastmoney or Binance. The screenshot shows simulated data. Quotes may be delayed or unavailable.

## Manual setup

Back up your Herdr home first. For a trial, start Herdr with a separate `HERDR_APP_HOME` and let it generate its built-in files. Use the desktop's configuration directory, normally `~/.config/herdr-app` or `%USERPROFILE%\.config\herdr-app` on Windows.

Copy the following folders under `mods/` into the matching directory of your Herdr home. Keep existing copies if identical. Resolve differing copies before installing. Keep the shipped mods in place.

`pulse`

Herdr docks the panel on the right when it first discovers it. If needed, add a block using the pulse mod to a personal layout. Enter a symbol, drag to reorder and click a quote for the chart. Pause stops automatic refresh. No key bindings are required.

## Verify

From your Herdr home, run `herdr-app check mods/NAME` for each included mod, substituting its directory name. Check `herdr-app status`, then try the steps under **Done when** in [RECIPE.md](RECIPE.md). Loading was checked with Windows Herdr App 0.1.21 and Linux 0.1.20 under WSLg. macOS remains experimental.

## License

Original contributions by Phanzsx are covered by the [MIT License](../../LICENSE). Upstream work keeps its own terms. See [NOTICE](../../layouts/herdr-pulse/NOTICE) and [Pulse license](../../layouts/herdr-pulse/LICENSES/Pulse-MIT.txt). Includes [Pulse](https://github.com/fatwang2/Pulse) by fatwang2 under MIT.
