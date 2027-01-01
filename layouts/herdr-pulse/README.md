# Herdr Pulse

Keep terminals, a watchlist and project tools in view. Docker, Git Diff and the editor share the far-right column. Press `E` on a working-tree diff to edit below it. The top half updates as you type. Use `Alt+Z` (`Option+Z` on macOS) to enlarge or restore both halves together.

[Herdr Kit](https://github.com/Phanzsx/herdr-kit) · [Build brief](RECIPE.md) · [Docker source](../../mods/docker) · [Git Diff preview](docs/diff.png) · [Herdr](https://herdr.dev)

![Herdr Pulse with three Docker workers selected beside a terminal, Pulse and Git](preview.png)

Captured in Herdr with a sample project, simulated terminal output, quotes and Docker rows. The three selected workers show the batch controls.

## Install with an agent

> Read ~/.config/herdr-app/AGENTS.md and any local instructions, then inspect https://github.com/Phanzsx/herdr-kit/tree/main/layouts/herdr-pulse and its RECIPE.md. Explain file, command and network access before installing. Add this layout to my current Herdr setup. Preserve my settings and resolve any name or shortcut conflicts with me. Verify the result in Herdr.

## Access and dependencies

Git and file tools read and change project content. The optional commit writer can send diffs, untracked content and commit history to a model provider. Providers runs cc-switch and can change the configuration for new sessions. Pulse requests prices for your symbols from Tencent, Eastmoney and Binance. Docker reads container and image metadata on the active machine and can run commands, open interactive shells and force-remove resources.

## Manual setup

Back up your Herdr home first. For a trial, start Herdr with a separate `HERDR_APP_HOME` and let it generate its built-in files. Use the desktop's configuration directory, normally `~/.config/herdr-app` or `%USERPROFILE%\.config\herdr-app` on Windows.

From the repository root, copy the following folders under `mods/` into the matching directory of your Herdr home. Keep existing copies if identical. Resolve differing copies before installing. Keep the shipped mods in place.

`cc-switch`, `docker`, `editor-links`, `file-editor`, `file-explorer`, `git-diff`, `git-panel`, `go-to-file`, `pane-edited`, `panel-keys`, `powertools-settings`, `project-search`, `pulse`

Copy `layouts/herdr-pulse/layouts/herdr-pulse.json` and `layouts/herdr-pulse/layouts/herdr-pulse.png` to your personal layouts directory. Include the companion PNG for the layout picker. The dark theme in themes/ is optional. Keep the layout name herdr-pulse. Switch to it from the layout picker after checking the mods. The repository includes all required custom mods in its top-level `mods/` directory. The optional pane-edited header is supplied for customization and is inactive by default.

Merge only the bindings you want from [Windows](keys.json), [Linux](keys.linux.json) or [macOS](keys.macos.json) into the active `keys.json`, section by section. Keep unrelated bindings. The profile filenames are for distribution. Herdr reads one active keymap.

## Controls

| Action | Windows and Linux | macOS |
| --- | --- | --- |
| Files / Changes / Search | Alt+E / G / F | ⌘⇧E / G / F |
| Toggle Docker | Alt+Shift+D | ⌥⇧D |
| Providers / Pulse | Alt+M / U | ⌘⇧M / U |
| Open by name | Alt+O | ⌘P |
| Edit below Diff / Collapse | E / Esc | E / Esc |
| Open full editor from Diff | O | O |
| Enlarge or restore | Alt+Z | ⌥Z |
| Save / Close | Ctrl+S / W | ⌘S / W |

Use Git and ripgrep on the project machine. Optional features use curl, cc-switch, gh, Python 3, Chromium, Poppler and image conversion tools. Esc keeps the inline draft in the current tab. Press E again on the same file to resume. Save before switching to the full editor with O, since it opens the saved file and keeps its own drafts. Editing from history opens the current working file.

## Docker

The [Docker mod](../../mods/docker) ships with this layout and uses [panel-keys](../../mods/panel-keys) to share the right dock with Diff and Editor. It runs the Docker CLI on the current machine. Spaces on the same machine share cached container and image lists. Opening the panel refreshes both lists independently. Docker returns only the fields the panel needs. If one query times out, its tab keeps the last results while the other tab updates. While it stays open, background updates run every minute and leave the current rows available. Close the panel to return to the editor or diff.

Right-click a container to open Logs, Attach shell or Inspect in a right split. Repeating one of these actions replaces its previous split in the current tab. These actions use `sh` on the host. Attach shell also needs `/bin/sh` in the running container. Press `q` to exit Inspect in `less`, or Enter if no pager is installed.

Shift-click a range or Ctrl/Cmd-click individual rows. You can start, stop, restart or remove containers, and inspect or remove images. **Confirming removal runs `docker rm -f` or `docker image rm -f`.** Running containers are killed immediately. Check the machine, names and short IDs in the confirmation dialog.

The panel checks every selected ID and container name or image reference against a fresh Docker listing before removal. If any target changed, it cancels the batch. Rows stay dimmed while Docker checks, removes and verifies them. If verification fails, the panel marks the rows `Unverified` and retries the lookup without repeating removal. A partial failure leaves the remaining rows available for review.

## Verify

From your Herdr home, run `herdr-app check mods/NAME` for each included mod, substituting its directory name. Check `herdr-app status`, then try the steps under **Done when** in [RECIPE.md](RECIPE.md). Loading was checked with Windows Herdr App 0.1.21 and Linux 0.1.20 under WSLg. macOS remains experimental.

## License

Original contributions by Phanzsx are covered by the [MIT License](LICENSE). Upstream work keeps its own terms. See [NOTICE](NOTICE) and [LICENSES](LICENSES). Includes work from [Herdr Power Tools](https://github.com/stefanoginella/herdr-powertools) and [Herdr](https://herdr.dev) under Apache-2.0. Includes [Pulse](https://github.com/fatwang2/Pulse) by fatwang2 under MIT. The [icon license](../../mods/file-explorer/icons/LICENSE) covers the Material Icon Theme assets.
