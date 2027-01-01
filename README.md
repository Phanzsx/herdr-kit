# Herdr Kit

The single public release repository for Herdr layouts and mods. It contains the complete Herdr Pulse layout, its Docker integration and every reusable mod used by the layout. Each module keeps its source, build brief, README and preview image here.

![Herdr Pulse with a sample project and simulated prices](workspace.png)

## Packages

| Package | What it adds | Files and preview |
| --- | --- | --- |
| Herdr Pulse layout | Shared right dock, project panel, Docker controls, provider selector and watchlist | [layout](layouts/herdr-pulse) · [preview](layouts/herdr-pulse/preview.png) |
| Docker | Current-machine containers and images, logs, shell, Inspect and batch actions | [mod](mods/docker) · [preview](mods/docker/preview.png) |
| Files | Project tree, editor, quick open, search and history | [modules](mods/file-explorer) [editor](mods/file-editor) · [preview](mods/file-explorer/preview.png) |
| Git Review | Commit graph, patch review, staging and editing | [panel](mods/git-panel) [diff](mods/git-diff) · [preview](mods/git-panel/preview.png) |
| Providers | cc-switch provider chooser | [mod](mods/cc-switch) · [preview](mods/cc-switch/preview.png) |
| Pulse Watchlist | Stock and crypto quotes, charts and background refresh | [mod](mods/pulse) · [preview](mods/pulse/preview.png) |

The Herdr Pulse layout already includes the Docker, Files, Git Review, Providers and Pulse features. The remaining modules provide the shared editor, routing, project search, pane header and panel controller. Use the layout package for the complete experience so that shared editor and panel state is configured once.

## Review and edit in the right column

Select a changed file in the Git panel to open its diff. Press `E` to edit the working file below the live diff. Press `Esc` to collapse the editor. From the diff, press `O` to open the full editor. Press `Alt+Z` on Windows or Linux, or `Option+Z` on macOS, to enlarge or restore the view.

## Docker in Herdr Pulse

The [Docker mod](mods/docker) is included in the [Herdr Pulse layout](layouts/herdr-pulse). Press `Alt+Shift+D` to toggle containers and images for the current machine. Open logs, a shell or Inspect from the context menu. Batch start, stop, restart and force-remove containers after a fresh target check. The [Docker README](mods/docker/README.md) and [Docker recipe](mods/docker/RECIPE.md) describe its behavior and dependencies.

## Get the release

```sh
git clone https://github.com/Phanzsx/herdr-kit.git
cd herdr-kit
```

This repository is self-contained. It has no Git submodules and the GitHub ZIP includes the layout, mods, documentation and screenshots. Keep the checkout separate from the live Herdr configuration.

Read the layout and module installation notes and their `RECIPE.md` files before installing. Back up your configuration and test in a separate Herdr home. Merge shortcuts for your operating system and keep existing bindings where they conflict.

The tools can edit files and Git state. The optional commit writer can send diffs, untracked content and commit history to a model provider. Providers runs the local cc-switch CLI and can change the configuration for new sessions. Pulse requests prices from Tencent, Eastmoney and Binance. Docker reads metadata from the active Docker machine and can run commands, open interactive shells and force-remove resources. The preview images use demonstration projects, simulated terminal output, quotes and Docker rows.

Tested on Windows with WSL and Linux under WSLg. The macOS bindings and platform branches are experimental. No native Mac test has been performed.

## Credits

Original work is MIT licensed. The packages preserve upstream licenses and notices for [Herdr](https://herdr.dev), [Herdr Power Tools](https://github.com/stefanoginella/herdr-powertools), [Pulse](https://github.com/fatwang2/Pulse) and [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme). This is an independent community project.
