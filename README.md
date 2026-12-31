# Herdr Kit

A workspace and four installable mod packages for [Herdr](https://herdr.dev). Review a change, edit its working file and return to the patch without moving your terminal panes.

![Herdr Pulse with a sample project and simulated prices](workspace.png)

## Choose a package

| Package | What it adds | Source |
| --- | --- | --- |
| [Herdr Pulse](https://github.com/Phanzsx/herdr-pulse-layout) | Full layout with a shared right dock, project panel, Docker controls, provider selector and watchlist | [layouts/herdr-pulse](layouts/herdr-pulse) |
| [Files](https://github.com/Phanzsx/herdr-files) | Project tree, editor, quick open, search and history | [mods/files](mods/files) |
| [Git Review](https://github.com/Phanzsx/herdr-git) | Commit graph, patch review, staging and editing | [mods/git](mods/git) |
| [Providers](https://github.com/Phanzsx/herdr-cc-switch) | Standalone cc-switch chooser | [mods/cc-switch](mods/cc-switch) |
| [Pulse Watchlist](https://github.com/Phanzsx/herdr-pulse) | Quotes, charts and slower background refresh | [mods/pulse](mods/pulse) |

The layout already includes all four features. For an existing layout, open a package above and follow its setup notes. Files and Git Review share an editor, a diff viewer and a panel controller. Install matching copies only once. Each linked repository contains a build brief, a screenshot and the files used by Herdr.

## Review and edit in the right column

Install the [Herdr Pulse layout](https://github.com/Phanzsx/herdr-pulse-layout) for a fixed editor on the far right. Select a changed file in the Git panel to open its diff. Press `E` to edit the working file below the live diff. Press `Esc` to collapse the editor. From the diff, press `O` to open the full editor. Press `Alt+Z` on Windows or Linux, or `Option+Z` on macOS, to enlarge or restore the view.

## Docker in Herdr Pulse

The [Docker mod](https://github.com/Phanzsx/herdr-pulse-layout/tree/main/mods/docker) ships inside the [Herdr Pulse layout](https://github.com/Phanzsx/herdr-pulse-layout). See the [Docker preview](https://github.com/Phanzsx/herdr-pulse-layout/blob/main/preview.png) and [build brief](https://github.com/Phanzsx/herdr-pulse-layout/blob/main/RECIPE.md).

Press `Alt+Shift+D` to toggle containers and images for the current machine. Open logs, a shell or Inspect from the context menu. You can also manage containers in batches. Confirmed removal uses Docker’s force flag and immediately stops running containers. See the [layout guide](https://github.com/Phanzsx/herdr-pulse-layout#docker) for requirements and controls.

## Get all sources

```sh
git clone --recurse-submodules https://github.com/Phanzsx/herdr-kit.git
cd herdr-kit
```

For an existing checkout run `git submodule update --init --recursive`. The GitHub ZIP of this index omits submodule contents. Download an individual repository for a standalone archive. Keep the checkout separate from the live Herdr configuration.

## Before installing

Read each package’s installation notes and `RECIPE.md`, then inspect its code. Back up your configuration and test in a separate Herdr home. Merge the shortcuts for your operating system and keep your existing bindings where they conflict.

The tools can edit files and Git state. The optional commit writer can send repository content to a model provider. Pulse sends symbols to market services. Providers invokes the local CLI and changes the provider for new sessions. The images use a demonstration project, sample providers and simulated market data.

Tested on Windows with WSL and Linux under WSLg. The macOS bindings and platform branches are experimental. No native Mac test has been performed.

## Credits

Original work is MIT licensed. The packages preserve upstream licenses and notices for [Herdr](https://herdr.dev), [Herdr Power Tools](https://github.com/stefanoginella/herdr-powertools), [Pulse](https://github.com/fatwang2/Pulse) and [Material Icon Theme](https://github.com/material-extensions/vscode-material-icon-theme). This is an independent community project.
