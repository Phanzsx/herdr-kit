# Providers for Herdr

Choose a provider for each of Claude, Codex, Gemini and OpenCode. Changes apply to new sessions. Running agents keep their current provider.

[Herdr Kit](https://github.com/Phanzsx/herdr-kit) · [Build brief](RECIPE.md) · [Herdr](https://herdr.dev)

![Providers](preview.png)

## Install with an agent

> Read ~/.config/herdr-app/AGENTS.md and any local instructions, then inspect https://github.com/Phanzsx/herdr-kit/tree/main/mods/cc-switch and its RECIPE.md. Explain file, command and network access before installing. Add this mod package to my current Herdr setup. Preserve my settings and resolve any name or shortcut conflicts with me. Verify the result in Herdr.

## Access and dependencies

This package executes cc-switch. Selecting a new row changes provider configuration for future sessions. The screenshot uses example endpoints. No credentials or profiles are included.

## Manual setup

Back up your Herdr home first. For a trial, start Herdr with a separate `HERDR_APP_HOME` and let it generate its built-in files. Use the desktop's configuration directory, normally `~/.config/herdr-app` or `%USERPROFILE%\.config\herdr-app` on Windows.

Copy the following folders under `mods/` into the matching directory of your Herdr home. Keep existing copies if identical. Resolve differing copies before installing. Keep the shipped mods in place.

`cc-switch`

Install the cc-switch CLI with support for the provider list, current and switch commands. Press Alt+M or ⌘⇧M, or choose **Providers → Open** from the palette. Escape closes the dialog. No layout edits are required.

Merge only the bindings you want from [Windows](keys.json), [Linux](keys.linux.json) or [macOS](keys.macos.json) into the active `keys.json`, section by section. Keep unrelated bindings. The profile filenames are for distribution. Herdr reads one active keymap.

## Verify

From your Herdr home, run `herdr-app check mods/NAME` for each included mod, substituting its directory name. Check `herdr-app status`, then try the steps under **Done when** in [RECIPE.md](RECIPE.md). Loading was checked with Windows Herdr App 0.1.21 and Linux 0.1.20 under WSLg. macOS remains experimental.

## License

Original contributions by Phanzsx are covered by the [MIT License](../../LICENSE).
