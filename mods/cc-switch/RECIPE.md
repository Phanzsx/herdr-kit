# Providers for Herdr

Open a compact provider chooser, check the active model for a coding assistant and switch the provider used for future sessions. The screenshot shows example providers.

![Providers for Herdr](preview.png)

## What you see

A 460 × 440 dialog uses the active theme's background and 12.5 px text. A 32 px top strip holds Claude, Codex, Gemini and OpenCode tabs with 24 px high buttons. Under it, show the selected name, the main model when reported, and a reminder about new sessions.

Each 40 px row contains a green check slot, name and muted 10.5 px endpoint. Use selected fill for the current provider, hover fill on other rows, 7 px corners and a right-aligned switching indicator. Scroll only the list. Separate the footer with a one-pixel rule.

## How it behaves

Open with Alt+M or ⌘⇧M, or choose Providers in the command palette. Start on Claude. Switching tabs shows each assistant's cached list and fetches missing data. Refresh the selected assistant every 30 seconds. Selecting the active row does nothing. Selecting another row immediately requests a switch. Allow only one switch at a time, show success for three seconds and reload that assistant. Put a short error in the footer on failure. Escape closes the dialog.

Working, blocked, done and idle agents keep their provider and remain under Herdr's own status controls. The next session uses the updated configuration.

## Built from

Create `mods/cc-switch/mod.json` with `place: "none"`, title Providers and a dialog overlay of width 460 and height 440. Add palette entries for `mod.open` with `{"name":"cc-switch"}` and `cc-switch.refresh`. Bind the open action through `mod.open:cc-switch`. The same view can render as a layout block. It needs no other custom mod or artwork.

In `main.js` use a GPUI View with horizontal and vertical flex rows, `theme()`, `nextCommand()`, a timer and asynchronous `exec` calls. For each of `claude`, `codex`, `gemini` and `open-code`, run `cc-switch provider list -a APP` and `cc-switch provider current -a APP`. Remove ANSI escapes, parse the box table's check, ID, name and URL, and recognize the current-provider footer. Accept Chinese and English main-model labels. Pass the ID as a separate argument to `cc-switch provider switch ID -a APP`. Keep per-assistant request counters to discard late reads.

## Watch out

Require the CLI on the executable path of Herdr's command environment. The chooser runs the CLI with the user's privileges. A switch changes provider configuration and can change where future prompts are sent. Never package profiles or credentials. Show distinct loading, missing-program and empty-list states. Time out reads at 20 seconds and switches at 30 seconds. The parser expects the CLI's table format. Avoid program calls during `checking()`. A list refresh does not change a running session.

## Done when

- The mod passes Herdr's load check and opens from a stock layout without Power Tools.
- A missing executable produces an installation hint. An empty list names its assistant.
- With a test CLI, switch between two assistants during a slow read and verify their lists remain separate.
- Selecting the current row sends no switch. Selecting a second test row sends its ID once, updates the check and preserves running agents.
