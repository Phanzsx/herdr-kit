# Herdr Pulse

Keep a terminal in sight while you check a deployment, review a change or edit a file. A slim watchlist and a project panel sit between the terminal and a wide right column shared by Docker, Diff and Editor. The preview shows a sample route planner with three workers selected for a batch operation. The project, terminal output, containers and prices are demonstration data.

![Herdr Pulse](preview.png)

## What you see

Use the host’s UI and monospace fonts. At normal zoom the reference sizes are 13 px for UI text and 14 px for terminals. The optional VS Code Dark Modern palette uses #181818 for the canvas and chrome, #1f1f1f for terminal and editor surfaces, #cccccc for text, #9d9d9d for secondary labels and #2b2b2b for 1 px dividers. Highlight hovered rows with #2a2d2e and selected rows with #04395e.

- **Left edge.** Start with a 268 px sidebar, up to 480 px wide. Stack a draggable 46 px brand strip, equal shares for Spaces and Agents with a 90 px minimum each, and a 69 px footer. Below 160 px, use the compact rail. The fold control takes it to 44 px on Windows and Linux or 76 px on macOS.
- **Top and bottom.** A 42 px draggable tab bar spans the work area. Place the project panel buttons at its right edge. A 28 px status strip below the work area shows the machine, branch and agent count.
- **Terminal area.** Inset the work row by 8 px with 8 px gaps. Frame even a single pane with a 1 px border, 10 px corners and a 30 px header. Show program and folder in 12 px type. Give terminals 14 px horizontal and 12 px vertical padding. Use #0078d4 for the focused outline.
- **Pulse.** Start at 320 px, adjustable from 260 to 520. Above the list put a blue pulse mark, count, Refresh and Pause, a refresh indicator and a ticker input. Each row has a symbol and name, a small line chart, a price, a signed percentage and a remove control. Show gains in green and losses in red.
- **Project panel.** Start hidden at 368 px, adjustable from 280 to 900. Show one of four views. Files has a 43 px header and a 13 px tree with icons and Git marks. Changes puts a branch picker and Graph or Refs above the selected revision’s files. Use 26 px commit rows and 12 px graph lanes. Search groups matches by file. Providers groups choices by assistant.
- **Right column.** Start hidden. When open, divide the work row 5∶3 between the workspace and this column, with a 360 px minimum for the column. Use a 34 px header with 12 px text, zoom and close. Show Docker alone in the header when active. Otherwise show the available Diff and Editor buttons. Keep file tabs and patch actions below that header.
- **Docker.** Put the machine and Containers / Images tabs in a 42 px strip. A selection adds a 34 px batch bar. Give each row at least 42 px, a 16 px check area, a 12.5 px title and a 10.5 px detail line. Show container state, image and ports, or image ID, size and age. Reserve an 11 px footer for the update time, operation or error.

To match the preview, use a 2000 × 982 window at 120% zoom, fold the sidebar, set Pulse to 290 px and Changes to 324 px, then open Docker.

## How it behaves

**Agents and panes.** Working spins a 12 px gold indicator every 900 ms. Blocked shows a red Needs you badge or a compact exclamation mark. Done is a solid green 7 px dot. Idle is a gray 7 px ring in Agents. Give blocked the highest priority, then done, working and idle. Click an agent to focus its pane. Hover an agent for pinning and a pane header for split right, split down, zoom and close. Clicking the header focuses the pane.

| Control | Windows and Linux | macOS |
| --- | --- | --- |
| Files / Changes / Search / Providers | Alt+E / G / F / M | ⌘⇧E / G / F / M |
| Open by name / toggle Pulse | Alt+O / Alt+U | ⌘P / ⌘⇧U |
| Toggle Docker / zoom | Alt+Shift+D / Alt+Z | ⌥⇧D / ⌥Z |
| Next / previous search result | F4 / Shift+F4 | ⌘⌥N / ⌘⌥⇧N |
| Save / close in the focused editor or diff | Ctrl+S / Ctrl+W | ⌘S / ⌘W |

**Project tools.** Repeating Files, Changes or Providers hides that panel. Repeating Search returns to Files, including with the search field focused. Single-click a file to preview it. Double-click, Enter or typing keeps it. Right-click for file actions. Drag onto a folder to move or onto a terminal to paste a path. The name picker accepts a line number. Ctrl-click a terminal file link on Windows or Linux, or ⌘-click on macOS, to open it at the indicated position. Search as you type in a repository and on Enter elsewhere. Support filters, replacement previews and undo of the last replacement.

**Review.** Clicking a changed file opens its patch on the right without splitting the terminal. Offer unified and split views. On a working change, E or Edit puts the patch above a focused editor in two equal-height, full-width halves. Recompute the patch 200 ms after typing stops. Escape folds the editor away and focuses the patch. E recovers the draft. O opens the saved working file in the full editor. From history, E and O both open the current working file. Disable editing for deleted files.

**Docker.** Show only the current machine. Spaces on that machine share results. Switching machines clears selection and shows the destination’s cached rows. Refresh both lists independently on open, on machine change and every minute while visible. Keep rows usable during refresh. A slow query leaves the other list available. Show errors on the affected tab.

- Click to select one row, Shift-click a range or Ctrl/⌘-click to toggle individual rows. Changing list tabs clears selection. The batch bar starts, stops, restarts or removes containers. Images only get batch removal.
- Right-click acts on the pointed row. Containers offer Logs, Attach shell, Inspect, Start, Stop, Restart and Remove. Images offer Inspect and Remove. Open the menu at the pointer with 12.8 px text and 31 px rows. Escape dismisses the menu.
- Logs follows the last 200 lines. Attach shell starts an interactive shell. Inspect shows the object details. Each action opens a terminal split to the right and replaces its own previous split in that tab. Container and image inspection share one split. Press lowercase q in the pager or Enter at the fallback prompt to finish.
- Before force removal, show the machine, names, 12-character IDs and the effect on running containers. Cancel leaves everything intact. Dim and lock targeted rows at 65% opacity through Checking, Removing and Verifying. If any target changed, cancel the entire batch. If verification fails, show Unverified and retry the lookup. Report partial success and keep survivors visible.

**Focus and background work.** Zoom hides the workspace and enlarges the dock. Preserve zoom between Diff and Editor. Toggle again to restore the workspace and focus. Without a dock, zoom the pane. Closing Docker with its shortcut, × or Escape while focused restores the prior available view. Closing a file prompts for unsaved edits. Collapse the dock after its last view closes. Switching tabs restores normal sizing and each tab’s drafts. An open Docker panel follows the active machine across tabs.

Drag tickers to reorder, click one for its chart or remove it with ×. Refresh every 20 seconds in the foreground and 60 seconds when hidden, minimized or unfocused. Pause stops automatic updates. Manual refresh still works. Providers offers Claude, Codex, Gemini and OpenCode. Switching applies to future sessions.

## Built from

Start with a fresh Herdr home and let the app supply its built-in mods. Create `layouts/herdr-pulse.json` from the native main layout. Use the following IDs. Brackets describe block content and braces describe props.

```text
root row
  sidebar column
    brand [workspace-chrome]
    sidebar-lists column
      spaces [spaces]
      agents [agents]
    sidebar-footer [workspace-chrome {footer:true}]
  work column
    tabs [tabs]
    work-body row
      workspace row, weight 5
        main [tab:active, pane header:pane, reveal:always, lone:true]
        pulse [pulse]
        panel column, hidden
          panel-body stack, active files
            files [file-explorer]
            changes [git-panel]
            search [project-search {back:{stack:"panel-body",child:"files"}}]
            ccswitch [cc-switch]
      editor-dock column, weight 3, hidden
        dock-header [panel-keys {header:true}]
        dock-view stack, active dock-file
          dock-file [file-editor {dock:true}]
          dock-diff [git-diff {dock:true}]
          dock-docker [docker {dock:true}]
    search-keys [project-search {keys:true,show:{stack:"panel-body",child:"search",panel:"panel"}}]
    pulse-worker [pulse {worker:true}]
    panel-keys [panel-keys]
    status [workspace-status]
```

Use `titlebar:"none"`, `traffic_lights:[12,16]`, `terminal_padding:[14,12]`, `link_handlers:["editor-links"]` and `preview:"layouts/herdr-pulse.png"` on the root. Copy the root screenshot to that picker path. Leave the font and theme selectable. Supply `themes/vscode-dark-modern.json`. Keep shipped `workspace-chrome`, `spaces`, `agents`, `tabs`, `pane` and `workspace-status` in the host. Make the three blocks above status zero pixels tall and keep them mounted when the workspace hides.

Create each custom mod under `mods/<name>/` with a `mod.json` manifest and a `main.js` view or a `link.js` handler. Build views with `gpui-kit` and `gpui-base`. Read `props()`, `theme()`, `settings()` and `window()`. Guard side effects with `checking()`. Use `cx.spawn`, timers, `cx.notify()`, `nextCommand()` and `run()` for asynchronous work and commands.

### Routing and input

- Mount `panel-keys` as both the header and the persistent controller. Use `layout()`, `layout.select`, `layout.show` and `layout.hide` to drive the stacks. Wire `panel-keys.files`, `.changes`, `.ccswitch`, `.toggle-docker`, `.zoom`, `project-search.toggle`, `layout.toggle:pulse` and `mod.open:go-to-file` to the controls above. Restore focus with `pane.focus` or the active mod’s focus command. Fall back to `pane.zoom`.
- Use `shared()` and `setShared()` for `dock.views` keyed by tab, `file-editor.shown` and the open Docker flag `docker.open`. Send timestamped `file-editor.open` or `git-diff.open` requests with tab, machine and path or revision, then run `panel-keys.open-file` or `panel-keys.open-diff`. Keep native editor buffers per tab. Retain dirty drafts across reconnects and dispose of watchers when their owners close.
- Give `file-editor`, `git-diff` and `docker` focusable manifests. Merge platform bindings from `keys.json`, `keys.linux.json` or `keys.macos.json` into the host’s single active keymap. Put zoom in `layout:herdr-pulse`. Use `cx.bind_keys` and separate input contexts for fields that consume shortcuts. Bind Search toggle inside its input as well as globally.

### Project and market data

- Resolve the project with `focused()`, `panes()` and `spaces()`. Use `hc get` and procfs or `lsof` when a shell changes directory. The optional `pane-edited` header also resolves shell directories. Leave it inactive by default.
- Have `file-explorer` load folders lazily. Use `watchFolder`, `pickFiles`, `readTextFile`, `writeTextFile` and `exec` on the appropriate machine. Shell helpers handle file operations, Trash and SSH transfers. Route `editor-links`, `go-to-file` and `project-search` to the same editor. Register a file link rule matching `.` in `editor-links/mod.json` and export `handleLink` from `link.js`. Pass unsupported links to the host. Use `rg` for names and contents. Give the name picker a 640 px popup with ten visible 30 px rows.
- Build `file-editor` around native editor state, preview tabs, find and replace, save checks and local history. HTML preview uses Python 3 and Chromium, PDF uses Poppler and image conversion uses sips or ImageMagick. Expose `powertools-settings` as an 880 px dialog for external apps, using `appHome()`, `pickFolder` and `external-apps.json`.
- Use `git-panel` to read Git status, refs, stashes and history and to stage, commit, fetch, pull and push. Use `gh` for GitHub information. The optional commit writer calls Claude or Codex and can send diffs, untracked content and commit history to the provider. In `git-diff`, compare the inline `EditorState` draft against the index, HEAD for staged changes or an empty base for untracked files. Compute the live patch in memory and check disk contents before saving.
- Have `cc-switch` poll the local `cc-switch provider list` and `current` commands every 30 seconds for the selected assistant. Run `provider switch` with its provider ID and assistant selector. Show setup guidance when the CLI is unavailable.
- Give only `pulse-worker` the polling loop. Share one watchlist with `pulse`, persist preferences in `pulse.watchlist.v1` and use `detail` props for a chart dialog. Fetch with `curl` and fall back to `fetch` if missing. Use Tencent and Eastmoney for stocks and Binance for crypto. Draw sparklines with `PathBuilder`.

### Docker execution

1. Every 500 ms check visibility and the machine prefix of `focused().terminal`, falling back to a terminal in the current tab and then the active space’s machine. Use `exec("docker", args, {on:machine, timeout:15000})` for lists. Store rows, timestamps and errors in `docker.cache.v1`, keyed by local or remote machine and list kind.
2. Run `docker ps -a --no-trunc` and `docker image ls --no-trunc` independently. Construct `--format` JSON lines with only ID, Image, Names, State and Ports for containers and Repository, Tag, ID, CreatedSince, Size and Digest for images. Limit the shared pool to five concurrent background reads. Deduplicate each in-flight machine and list pair. Invalidate stale reads before removal.
3. Use `openOverlay` with `menu` props for the 236 px popup or `confirm` for a 480 px dialog. Close with `closeOverlay`. Pass a timestamped `docker.request` to the mounted panel via `docker.apply`. Check tab and machine again. Run `start`, `stop` and `restart` by full container ID with a 120 second timeout. Refresh after success or failure. Use `notify` for outcomes.
4. Before removal, reread the list strictly and match every full container ID and name or image ID and reference. Use `docker rm -f` by ID or `docker image rm -f` by tag, digest reference or untagged ID. Verify against another fresh list even on command failure. Retry failed verification after two seconds while visible. Never replay removal.
5. Restore the workspace, undo pane zoom and use `pane.split` to the right with `sh -c` and separate arguments for `docker logs --tail 200 -f`, `docker exec -it ID /bin/sh`, `docker container inspect` or `docker image inspect`. Match `terminals()` by both wrapper script and action marker before calling `pane.close` on an older split in this tab. Keep at least one pane alive. Use `less` for Inspect when available.

Use the host’s pane and chrome SVGs, including zoom, unzoom, close and spinner. Include `mods/pulse/icon.svg`, the project tools’ action SVGs, Material Icon Theme 5.40.0 file icons and Lucide/Feather chevrons. Preserve the licenses and notices for Herdr, Herdr Power Tools, Pulse and the artwork.

## Watch out

- Keep the name `herdr-pulse`. Request routing and the quote worker check it. Ignore open and action requests older than ten seconds. Keep transient Docker locks in memory. A closed popup cannot own long-running work.
- Docker needs CLI access to its daemon on the target machine. Detail panes require a host shell. Attach shell requires a running container with `/bin/sh`. Force removal kills running containers immediately. Show up to five confirmation rows before scrolling. A preflight check cannot make separate Docker commands atomic.
- Avoid formatting entire Docker objects on busy hosts. A malformed list or timeout never proves a target disappeared. Keep the last valid rows. Never identify targets by row index or shortened ID.
- Hide Pulse or the project panel when space is tight. Pulse becomes a single band below 72 px high. The Files tree caps each folder at 500 entries and the total at 5,000. Go to File indexes 20,000 paths before falling back to remote queries. Search draws 100 matches per page and reads up to 500 matching lines per file and 2,000 matches overall.
- Load Git history in pages of 1,000 up to 10,000. Limit patch display to 6,000 lines and 2,000 characters per line. Live comparison falls back to a replacement hunk above 2,000 lines per side or edit depth 600. The full editor truncates text over 400,000 characters. Keep inline and full-editor drafts separate.
- Power Tools Settings also exposes preferences for Quick Actions and Agent Usage. Those companion mods are outside this package. Keep personal settings, credentials, runtime state and generated type files out of the distribution.
- In a separate `HERDR_APP_HOME`, run `herdr-app check mods/NAME` for every custom mod. Open the app, run `herdr-app do layout.switch --name herdr-pulse` and check `herdr-app status`. Run `node --test tests/docker.test.mjs` from the package root.

## Done when

- All 13 mods pass their load checks and the layout opens with no errors. Fold the sidebar and verify that the tab strip and status bar stay visible.
- Open Files, Changes and Search twice each. Verify the first two hide and Search returns to Files even when you press its shortcut from the search field.
- Open a file, a search match and a changed file from different terminal panes. The dock stays on the right and the terminal count stays fixed. Edit below a patch, see it change before saving, zoom and restore, collapse and recover the draft. Switch tabs and back, save, then open the saved file in Editor.
- Toggle Docker over a diff, switch between two spaces on the same machine and then a different machine. Confirm the machine label and rows follow. Keep a selection through a refresh. Delay one list and verify the other still updates. Close Docker and recover the previous view.
- On disposable resources, open two logs in succession, then inspect a container and an image. Only one log split and one inspect split remain alongside the original terminal. Start and stop a range. Cancel a removal, then rename one target before confirming another attempt. Verify the whole batch is refused. Confirm a fresh selection and compare the dimmed rows and final result with Docker’s listing.
- Hide Pulse and verify the slower cadence. Pause it, refresh manually and reopen a chart. Open Providers without the CLI and check the setup message.
