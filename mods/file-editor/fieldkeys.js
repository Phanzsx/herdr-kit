// Adapted for Herdr Kit by Phanzsx. Upstream Apache-2.0 notices are in NOTICE and LICENSES.
// The keys of this mod's text fields: the section `mod:<name> > Input` of keys.json.
//
// A text field (and the editor's text) binds keys of its own, Up, Down, Tab, Cmd+F, and passes
// nothing on: a binding has to sit as deep as the field to win. Up to Herdr 0.1.16 the section's
// name did that, read as the key context `mod == <name> > Input`. Since 0.1.17 a section's name
// is one literal mod name, so that section binds nothing by itself and Herdr says nothing about
// it (no keys.error).
//
// So the mod installs those keys itself (`cx.bind_keys`), under that context and with the same
// actions: Herdr runs a script's action as it runs one of keys.json, and the command arrives at
// `nextCommand()` as before. keys.json stays the one place to change them.
//
// Herdr rebuilds its keymap even when a save leaves the parsed bindings identical.
// Watch for those saves as well as changes reported by keys().
import { appHome, keys, watchFolder } from "herdr";

// What was last installed, for every copy of this mod: the keymap is the app's, not a copy's.
let bound = null;

const sign = () => JSON.stringify(keys() ?? []);

// Installs the keys unless they are in already. Not from render(): see watch().
export function bind(name, cx, force = false) {
  const all = sign();
  if (!force && all === bound) return;
  const section = `mod:${name} > Input`;
  const list = (keys() ?? []).filter((k) => k.section === section && k.keys && k.action)
    .map((k) => ({ keystroke: k.keys, action: k.action, context: `mod == ${name} > Input` }));
  try {
    if (list.length) cx.bind_keys(list);
    bound = all;
  } catch (e) {
    console.log(`${name}: the keys of ${section} were not installed: ${e}`);
    bound = all; // not tried again until keys.json changes: the same list would fail the same way
  }
}

// From render(), which may not bind: installs them again a step later when keys.json changed.
// The step is a sleep, not `await null`: that continuation waits in the job queue every mod
// shares and can run under another mod, whose bindings these would then be, dropped when it
// reloads. A sleep resumes as this mod.
export function watch(name, cx) {
  if (sign() === bound) return;
  cx.spawn(async (cx) => { await cx.sleep(0); bind(name, cx); });
}

// Watch once per editor view, with a separate session for each tab in the dock.
// Wait for Herdr's own keymap reload before restoring bindings to native inputs.
export function watchReloads(name, cx) {
  const home = appHome();
  const windows = /^[a-z]:[\\/]|^\\\\/i.test(home);
  const normalize = path => {
    const slash = path.replaceAll("\\", "/").replace(/\/$/, "");
    if (!windows) return slash;
    return slash.toLowerCase().replace(/^\/\/\?\/unc\//, "//").replace(/^\/\/\?\//, "");
  };
  const root = normalize(home);
  let pending, closed = false, revision = 0;
  cx.spawn(async cx => {
    try {
      while (!closed) {
        pending = watchFolder(home);
        const paths = await pending;
        if (closed || !paths.length) return;
        if (!paths.some(path => {
          const changed = normalize(path);
          return changed === root || changed === root + "/keys.json";
        })) continue;
        const turn = ++revision;
        cx.timer.after(500, cx => {
          if (!closed && turn === revision) bind(name, cx, true);
        });
      }
    } catch {
      // The parsed keymap check still works when the host cannot watch this directory.
    }
  });
  return () => {
    closed = true;
    pending?.cancel();
  };
}
