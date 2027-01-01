# Go to File

A searchable project file picker with recent files and optional line locations.

![Go to File](preview.png)

Builds a project index with ripgrep on the focused machine, then sends the chosen path to `file-editor.open`. It caps the local index at 20,000 paths.

This module is part of the single [Herdr Kit release](../../README.md). The complete integration is in the [Herdr Pulse layout](../../layouts/herdr-pulse).
