# File Explorer

A lazy project tree with file icons, Git marks and file actions.

![File Explorer](preview.png)

## What you see

Render the module in the host theme using the dimensions and colors supplied by `theme()`. Keep the module’s controls aligned with the surrounding Herdr panels and preserve focus when the view is opened from a keyboard command.

## How it behaves

Reads folders through Herdr on the focused machine. It watches folders, opens files through `file-editor.open` and uses the host file tools for copy, move, Trash and rename. Keep asynchronous work in the view owner, notify the view after state changes and leave the last valid result visible during a slow request.

## Built from

Use the files in this directory, `gpui-kit`, `gpui-base` and the Herdr functions imported by `main.js` or `link.js`. The module manifest is `mod.json`. Mount it by its directory name in a layout block.

## Watch out

Guard initialization side effects with `checking()`. Keep paths, machines and tab IDs from the focused Herdr state. Do not replace an existing dock view or terminal pane owned by another module.

## Done when

Run `herdr-app check mods/file-explorer` from the repository root, open the module in an isolated Herdr home and verify the behavior described in its README.
