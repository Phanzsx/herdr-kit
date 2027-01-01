// Adapted for Herdr Kit by Phanzsx. Upstream Apache-2.0 notices are in NOTICE and LICENSES.
// The folder a pane's shell is really in.
//
// If core cannot see the foreground process, ask for the shell's own
// directory on the terminal's machine. Its OS may differ from the desktop.
import { checking, exec, focused, hc, panes } from "herdr";

const TTL = 4000;
const SHELL_CWD = `if [ -L "/proc/$1/cwd" ]; then
  exec readlink "/proc/$1/cwd"
elif [ "$(uname -s)" = Darwin ]; then
  PATH="$PATH:/usr/sbin" lsof -a -p "$1" -d cwd -Fn 2>/dev/null | sed -n 's/^n//p'
fi`;
// terminal -> { at, cwd, blind, busy }: `blind` — core could not read the foreground process.
const cache = new Map();

/** The folder to show for a pane: the shell's own when Herdr's is stale. */
export function trueCwd(p) {
  const entry = p?.terminal ? cache.get(p.terminal) : null;
  return (entry && entry.blind && entry.cwd) || p?.cwd || null;
}

/** Look the focused pane's folder up, if the last answer is old. Returns the pane. */
export function resolveFocused(cx) {
  const f = focused();
  const pane = f?.pane ? panes().find((p) => p.pane === f.pane) : null;
  if (pane?.terminal) resolve(pane.terminal, cx);
  return pane;
}

/** Look one terminal's folder up; a redraw follows when the answer changes. */
export function resolve(terminal, cx) {
  const entry = cache.get(terminal);
  if (checking() || !terminal || (entry && (entry.busy || Date.now() - entry.at < TTL))) return;
  cache.set(terminal, { ...(entry ?? {}), busy: true });
  cx.spawn(async (cx) => {
    await cx.sleep(0); // out of the draw
    let cwd = null, blind = false;
    try {
      const got = await hc(["get", terminal]);
      if (got.code === 0) {
        const info = JSON.parse(got.stdout || "{}");
        blind = !info.foreground;
        const pid = Number(info.pid);
        if (blind && Number.isSafeInteger(pid) && pid > 0) {
          const on = terminal.includes("/") ? terminal.split("/")[0] : null;
          const r = await exec("sh", ["-c", SHELL_CWD, "real-cwd", String(pid)], { on, timeout: 5000 });
          const path = (r.stdout || "").replace(/\r?\n$/, "");
          if (r.code === 0 && path.startsWith("/") && !/[\r\n]/.test(path)) cwd = path;
        }
      }
    } catch { /* Herdr's folder stands */ }
    cache.set(terminal, { at: Date.now(), cwd, blind, busy: false });
    if (cwd) cx.notify();
  });
}
