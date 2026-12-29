# Herdr Kit

A workspace and four installable mod packages for [Herdr](https://herdr.dev). Review a change, edit its working file and return to the patch without moving your terminal panes.

![Herdr Pulse with a sample project and simulated prices](workspace.png)

## Choose a package

| Package | What it adds | Source |
| --- | --- | --- |
| [Herdr Pulse](https://github.com/Phanzsx/herdr-pulse-layout) | Full layout with a shared right dock, project panel, provider selector and watchlist | [layouts/herdr-pulse](layouts/herdr-pulse) |
| [Files](https://github.com/Phanzsx/herdr-files) | Project tree, editor, quick open, search and history | [mods/files](mods/files) |
| [Git Review](https://github.com/Phanzsx/herdr-git) | Commit graph, patch review, staging and editing | [mods/git](mods/git) |
| [Providers](https://github.com/Phanzsx/herdr-cc-switch) | Standalone cc-switch chooser | [mods/cc-switch](mods/cc-switch) |
| [Pulse Watchlist](https://github.com/Phanzsx/herdr-pulse) | Quotes, charts and slower background refresh | [mods/pulse](mods/pulse) |

The layout already includes all four features. For an existing layout, open a package above and follow its setup notes. Files and Git Review share an editor, a diff viewer and a panel controller. Install matching copies only once. Each linked repository contains a build brief, a screenshot and the files used by Herdr.

## Get all sources

```sh
git clone --recurse-submodules https://github.com/Phanzsx/herdr-kit.git
cd herdr-kit
```

For an existing checkout run `git submodule update --init --recursive`. The GitHub ZIP of this index omits submodule contents. Download an individual repository for a standalone archive. Keep the checkout separate from the live Herdr configuration.

## Before installing

Read each package's RECIPE and inspect its code. Back up your configuration and test in a separate Herdr home. The tools can edit files and Git state. The optional commit writer can send repository content to a model provider. Pulse sends symbols to market services. Providers invokes the local CLI and changes the provider for new sessions. The images use a demonstration project, sample providers and simulated market data.

Tested on Windows with WSL and Linux under WSLg. The macOS bindings and platform branches are experimental. No native Mac test has been performed.

## 中文说明

想直接使用最右侧的 Diff 和编辑器，请安装 [Herdr Pulse 完整布局](https://github.com/Phanzsx/herdr-pulse-layout)。在 Git 面板打开变更文件，按 E 原位编辑，Esc 返回，Alt+Z 放大或还原。已有个人布局时，可按需选择上面的独立包。每个子仓库都包含安装说明和截图。请先备份配置，按系统合并快捷键，避免覆盖已有文件。

## Credits

Original work is MIT licensed. The packages preserve upstream licenses and notices for [Herdr](https://herdr.dev), [Herdr Power Tools](https://github.com/stefanoginella/herdr-powertools), [Pulse](https://github.com/fatwang2/Pulse) and [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme). This is an independent community project.
