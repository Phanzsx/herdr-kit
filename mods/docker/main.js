import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { checking, closeOverlay, exec, focused, layout, nextCommand, notify, openOverlay, panes, props, run, setShared, shared, spaces, terminals, theme } from "herdr";

const MOD = "docker";
const STORE = "docker.cache.v1";
const POLL_MS = 60_000;
const MACHINE_CHECK_MS = 500;
const TIMEOUT = 15_000;
const REQUEST = "docker.request";
const MAX_PARALLEL = 5;
const EMPTY = () => ({ containers: [], images: [] });
const pool = globalThis[Symbol.for("herdr.docker.query-pool.v1")] ??= { active: 0, waiting: [] };

const text = value => String(value ?? "").trim();
const short = (value, n = 16) => text(value).length > n ? `${text(value).slice(0, n)}…` : text(value);
const localName = machine => machine == null ? "local" : "remote:" + machine;
const listKey = (machine, kind) => kind + ":" + localName(machine);
const machineLabel = machine => machine ?? "This machine";
function imageRef(row) {
  if (row.Repository && row.Repository !== "<none>") {
    if (row.Tag && row.Tag !== "<none>") return `${row.Repository}:${row.Tag}`;
    if (row.Digest && row.Digest !== "<none>") return `${row.Repository}@${row.Digest}`;
  }
  return row.ID;
}
const rowKey = (kind, row) => kind === "image" ? `${row.ID}/${imageRef(row)}` : row.ID;
const label = (kind, row) => kind === "image" ? imageRef(row) : row.Names || row.ID;

function dockVisible(node) {
  if (!node || node.hidden) return false;
  if (node.id === "dock-docker") return true;
  return node.children?.some(child => (!node.active || node.active === child.id) && dockVisible(child));
}

// Menus and dialogs disappear immediately. Only the panel owns asynchronous work.
function submit(request) {
  setShared(REQUEST, { ...request, at: Date.now() });
  run("docker.apply");
}

function confirmRemoval(request) {
  openOverlay({ mod: MOD, kind: "dialog", width: 480, height: 196 + Math.min(5, request.rows.length) * 28, props: { confirm: request } });
}

function addressMachine(address) {
  if (!address || !address.includes("/")) return null;
  return address.slice(0, address.indexOf("/")) || null;
}

// A mod pane or overlay can own focus, so fall back to the last terminal in the active tab.
export function currentMachine() {
  const f = focused();
  if (f?.terminal) return addressMachine(f.terminal);
  const active = spaces().find(s => s.active);
  const tab = f?.tab ?? active?.tabs?.find(t => t.active)?.id;
  const term = tab ? panes().find(p => p.tab === tab && p.terminal) : null;
  if (term?.terminal) return addressMachine(term.terminal);
  return active?.machine ?? null;
}

export function parseLines(stdout, fields, strict = false) {
  const rows = [];
  for (const line of String(stdout ?? "").split("\n")) {
    if (!line.trim()) continue;
    try {
      const value = JSON.parse(line);
      if (strict && !value?.ID) throw new Error();
      rows.push(Object.fromEntries(fields.map(field => [field, text(value[field])])));
    } catch {
      // Never interpret a malformed response as proof that a row disappeared.
      if (strict) throw new Error("Docker returned an incomplete list.");
    }
  }
  return rows;
}

const CONTAINER_FIELDS = ["ID", "Image", "Names", "State", "Ports"];
const IMAGE_FIELDS = ["Repository", "Tag", "ID", "CreatedSince", "Size", "Digest"];

// Formatting the entire Docker ps object can trigger expensive size calculations.
// Request only the displayed fields and the full identities needed for mutations.
function listFormat(fields) {
  return "{" + fields.map(field => `"${field}":{{json .${field}}}`).join(",") + "}";
}
const CONTAINER_LIST = ["ps", "-a", "--no-trunc", "--format", listFormat(CONTAINER_FIELDS)];
const IMAGE_LIST = ["image", "ls", "--no-trunc", "--format", listFormat(IMAGE_FIELDS)];

async function dockerExec(args, machine, timeout = TIMEOUT) {
  const result = await exec("docker", args, { on: machine, timeout });
  if (result.code !== 0) throw new Error(text(result.stderr || result.stdout) || `docker exited with ${result.code}`);
  return result.stdout;
}

async function readRows(kind, machine) {
  const image = kind === "image";
  const stdout = await dockerExec(image ? IMAGE_LIST : CONTAINER_LIST, machine);
  return parseLines(stdout, image ? IMAGE_FIELDS : CONTAINER_FIELDS, true);
}

function sameTargets(kind, rows, current) {
  const live = new Map(current.map(row => [rowKey(kind, row), row]));
  return rows.length > 0 && rows.every(row => {
    const found = live.get(rowKey(kind, row));
    if (!found) return false;
    if (kind === "container") return /^[a-f0-9]{64}$/.test(row.ID) && row.Names === found.Names;
    return /^sha256:[a-f0-9]{64}$/.test(row.ID);
  });
}

async function dockerRead(kind, machine) {
  while (pool.active >= MAX_PARALLEL) await new Promise(resolve => pool.waiting.push(resolve));
  pool.active++;
  try {
    return await readRows(kind, machine);
  } finally {
    pool.active--;
    pool.waiting.shift()?.();
  }
}

function loadCache() {
  const value = shared(STORE);
  return value && typeof value === "object" ? value : {};
}

function brief(error) {
  const value = text(error?.message ?? error).split("\n")[0];
  return value.length > 180 ? `${value.slice(0, 180)}…` : value;
}

function actionArgs(kind, action, rows) {
  const values = [...new Set(rows.map(row => kind === "image" ? imageRef(row) : row.ID).filter(Boolean))];
  if (!values.length) return null;
  if (kind === "image") {
    if (action === "inspect") return ["image", "inspect", ...values];
    if (action === "remove") return ["image", "rm", "-f", ...values];
    return null;
  }
  if (action === "inspect") return ["container", "inspect", ...values];
  if (action === "remove") return ["rm", "-f", ...values];
  if (["start", "stop", "restart"].includes(action)) return [action, ...values];
  return null;
}

// The app closes a terminal as soon as its command exits. Keep inspect output
// readable even without a pager. Pass every Docker argument separately.
const ACTION_SCRIPT = String.raw`
printf '\033]0;%s\007' "$1"
shift
if [ "$0" = herdr-docker-inspect ] && command -v less >/dev/null; then
  "$@" 2>&1 | LESSSECURE=1 LESSHISTFILE=- less -+F
else
  "$@"
  code=$?
  if [ "$0" != herdr-docker-shell ] || [ "$code" != 0 ]; then
    printf '\nPress Enter to close.'
    read -r answer
  fi
fi`;

export default class Docker extends View {
  init(_props, cx) {
    this.spec = props() ?? {};
    this.docked = this.spec.dock === true;
    this.handle = cx.focus_handle();
    if (this.spec.menu || this.spec.confirm) {
      this.handle.focus();
      return;
    }
    this.tab = "containers";
    this.selection = new Set();
    this.anchor = null;
    this.cache = loadCache();
    // Never persist a pending flag. A reload cancels the task that would clear it.
    this.reading = new Map();
    this.removals = new Map();
    this.again = new Set();
    this.busy = new Map();
    this.machine = currentMachine();
    if (checking()) return;
    this.sync(cx);
    cx.spawn(async cx => {
      for (;;) {
        const command = await nextCommand();
        if (command === "focus") this.handle.focus();
        if (command === "apply") {
          const request = shared(REQUEST);
          setShared(REQUEST, null);
          if (request && Date.now() - request.at < 10000) this.perform(request, cx);
        }
        cx.notify();
      }
    });
    cx.timer.every(MACHINE_CHECK_MS, cx => this.sync(cx));
  }

  sync(cx) {
    const visible = !this.docked || dockVisible(layout());
    const opened = shared("docker.open")?.at;
    const refresh = visible && (!this.visible || opened !== this.opened);
    this.visible = visible;
    this.opened = opened;
    if (!visible) return;
    const machine = currentMachine(), changed = machine !== this.machine;
    if (changed) {
      this.machine = machine;
      this.selection.clear();
      this.anchor = null;
      cx.notify();
    }
    if (changed || refresh || Date.now() >= this.pollAt) this.ensure(machine, cx);
  }

  entry(machine = this.machine) {
    return this.cache[localName(machine)] ?? EMPTY();
  }

  updateCache(machine, patch) {
    const key = localName(machine);
    const { containers, images, updated = {}, errors = {} } = this.entry(machine);
    for (const tab of Object.keys(patch)) {
      updated[tab] = Date.now();
      delete errors[tab];
    }
    this.cache[key] = { containers, images, updated, errors, ...patch };
    if (machine === this.machine && patch[this.tab]) {
      const kind = this.tab === "images" ? "image" : "container";
      const keys = new Set(this.rows().map(row => rowKey(kind, row)));
      this.selection = new Set([...this.selection].filter(k => keys.has(k)));
      if (!keys.has(this.anchor)) this.anchor = null;
    }
    setShared(STORE, this.cache);
  }

  ensure(machine, cx, afterAction = false) {
    const pending = this.removals.get(machine);
    if (pending && !pending.unverified) return;
    if (machine === this.machine) this.pollAt = Date.now() + POLL_MS;
    if (pending) return this.refreshList(machine, pending.kind, cx);
    this.refreshList(machine, "container", cx, afterAction);
    this.refreshList(machine, "image", cx, afterAction);
  }

  // A slow or unavailable list must not hold up or erase the other one.
  refreshList(machine, kind, cx, afterAction = false) {
    const key = listKey(machine, kind), tab = kind + "s";
    if (this.reading.has(key)) {
      if (afterAction) this.again.add(key);
      return;
    }
    // Removal invalidates an older poll even if it finishes after verification.
    const token = {};
    this.reading.set(key, token);
    cx.notify();
    cx.spawn(async cx => {
      try {
        const rows = await dockerRead(kind, machine);
        if (this.reading.get(key) !== token) return;
        this.updateCache(machine, { [tab]: rows });
        const pending = this.removals.get(machine);
        if (pending?.unverified && pending.kind === kind) this.finishRemoval(machine, pending, rows);
      } catch (error) {
        if (this.reading.get(key) !== token) return;
        const entry = this.entry(machine);
        this.cache[localName(machine)] = { ...entry, errors: { ...entry.errors, [tab]: brief(error) } };
      } finally {
        if (this.reading.get(key) === token) {
          this.reading.delete(key);
          if (this.again.delete(key)) this.refreshList(machine, kind, cx);
          cx.notify();
        }
      }
    });
  }

  pending(kind, id) {
    const removal = this.removals.get(this.machine);
    return removal?.kind === kind && removal.keys.has(id) ? removal.phase : null;
  }

  select(kind, id, event, cx) {
    if (this.tab !== kind + "s" || this.pending(kind, id)) return;
    const rows = this.rows();
    const index = rows.findIndex(row => rowKey(kind, row) === id);
    if (index < 0) return;
    const anchor = rows.findIndex(row => rowKey(kind, row) === this.anchor);
    if (event?.modifiers?.shift && anchor >= 0) {
      const from = Math.min(anchor, index), to = Math.max(anchor, index);
      this.selection = new Set(rows.slice(from, to + 1).map(row => rowKey(kind, row)).filter(k => !this.pending(kind, k)));
    } else if (event?.modifiers?.control || event?.modifiers?.platform) {
      const next = new Set(this.selection);
      if (next.has(id)) next.delete(id); else next.add(id);
      this.selection = next;
      this.anchor = id;
    } else {
      this.selection = new Set([id]);
      this.anchor = id;
    }
    cx.notify();
  }

  rows() {
    return this.tab === "images" ? this.entry().images : this.entry().containers;
  }

  menu(row, kind) {
    if (this.pending(kind, rowKey(kind, row))) return;
    // Match Files' popup behavior. The overlay uses the current pointer by default and
    // treats height as a maximum when the content is allowed to size itself.
    openOverlay({ mod: MOD, kind: "popup", width: 236, height: 620,
      props: { menu: { row, kind, machine: this.machine, tab: focused()?.tab } } });
  }

  perform(request, cx) {
    const { action, kind, rows, machine, tab } = request;
    if (machine !== currentMachine() || tab !== focused()?.tab) {
      notify({ title: "Docker target changed", body: "Select the item again on the current machine.", level: "warning" });
      return;
    }
    if (["logs", "shell", "inspect"].includes(action)) return this.openAction(action, rows[0], kind, tab);
    const args = actionArgs(kind, action, rows);
    if (!args) return;
    if (this.removals.has(machine)) {
      notify({ title: "Waiting for Docker to verify removal", level: "warning" });
      return;
    }
    if (this.busy.has(machine)) {
      notify({ title: "Docker operation still running", level: "warning" });
      return;
    }
    if (action === "remove") return this.remove(request, args, cx);
    const target = rows.length === 1 ? label(kind, rows[0]) : `${rows.length} ${kind}s`;
    const description = `${action[0].toUpperCase() + action.slice(1)} · ${target}`;
    this.busy.set(machine, description);
    cx.notify();
    cx.spawn(async cx => {
      try {
        await dockerExec(args, machine, 120_000);
        notify({ title: description, body: "Completed", level: "success" });
      } catch (error) {
        notify({ title: description + " failed", body: brief(error), level: "error", timeout: 10000 });
      } finally {
        this.busy.delete(machine);
        // A batch can partially succeed even when Docker returns an error.
        this.ensure(machine, cx, true);
        cx.notify();
      }
    });
  }

  remove({ kind, rows, machine, tab }, args, cx) {
    const key = listKey(machine, kind);
    const pending = { kind, keys: new Set(rows.map(row => rowKey(kind, row))), phase: "Checking…" };
    this.removals.set(machine, pending);
    this.reading.delete(key);
    this.again.delete(key);
    cx.notify();
    cx.spawn(async cx => {
      try {
        const before = await readRows(kind, machine);
        if (machine !== currentMachine() || tab !== focused()?.tab || !sameTargets(kind, rows, before)) {
          this.updateCache(machine, { [kind + "s"]: before });
          notify({ title: "Nothing removed", body: "The target changed. Review the current list and select again.", level: "error" });
          return;
        }
        pending.submitted = true;
        pending.phase = "Removing…";
        cx.notify();
        // Docker can remove part of a batch even on a nonzero exit or timeout.
        try {
          await dockerExec(args, machine, 120_000);
        } catch (error) {
          pending.error = brief(error);
        }
        pending.phase = "Verifying…";
        cx.notify();
        const after = await readRows(kind, machine);
        this.updateCache(machine, { [kind + "s"]: after });
        this.finishRemoval(machine, pending, after);
      } catch (error) {
        if (!pending.submitted) {
          notify({ title: "Removal cancelled", body: brief(error), level: "error" });
        } else {
          // Keep the rows locked. A later successful poll may verify the result,
          // but must never replay the destructive command.
          pending.phase = "Unverified";
          pending.unverified = true;
          if (this.machine === machine) this.pollAt = Date.now() + 2000;
          notify({ title: "Could not verify removal", body: brief(error), level: "warning" });
        }
      } finally {
        if (!pending.unverified) this.removals.delete(machine);
        cx.notify();
      }
    });
  }

  finishRemoval(machine, pending, current) {
    this.removals.delete(machine);
    const remaining = current.filter(row => pending.keys.has(rowKey(pending.kind, row)));
    const total = pending.keys.size;
    if (!remaining.length && pending.error) {
      notify({ title: "Targets no longer listed", body: pending.error, level: "warning" });
    } else if (!remaining.length) {
      notify({ title: `Removed ${total} ${pending.kind}${total === 1 ? "" : "s"}`, level: "success" });
    } else {
      const names = remaining.map(row => label(pending.kind, row)).join(", ");
      notify({ title: `Removed ${total - remaining.length} of ${total}`, level: "error", timeout: 10000,
        body: brief("Still present: " + names) + (pending.error ? "\n" + pending.error : "") });
    }
  }

  openAction(action, row, kind, tab) {
    const here = panes().filter(p => p.tab === tab);
    const marker = "herdr-docker-" + action;
    const owned = new Set(terminals().filter(t => t.argv?.[2] === ACTION_SCRIPT && t.argv[3] === marker).map(t => t.address));
    const previous = here.filter(p => owned.has(p.terminal));
    const remaining = here.filter(p => !owned.has(p.terminal));
    const base = remaining.find(p => p.focused) ?? remaining[0] ?? previous[0];
    if (!base) return;
    const args = action === "logs" ? ["logs", "--tail", "200", "-f", row.ID]
      : action === "shell" ? ["exec", "-it", row.ID, "/bin/sh"]
      : actionArgs(kind, "inspect", [row]);
    const title = `Docker · ${action[0].toUpperCase() + action.slice(1)} · ${label(kind, row)}`;
    run("panel-keys.restore");
    const zoomed = here.find(p => p.zoomed);
    if (zoomed) run("pane.zoom", { pane: zoomed.pane });
    // Splitting the previous view before closing it halves the width on each reuse.
    const closePrevious = () => previous.forEach(p => run("pane.close", { pane: p.pane }));
    if (remaining.length) closePrevious();
    run("pane.split", { pane: base.pane, direction: "right", argv: ["sh", "-c", ACTION_SCRIPT, marker, title, "docker", ...args] });
    if (!remaining.length) closePrevious();
  }

  performMenu(action) {
    const { row, kind, machine, tab } = this.spec.menu;
    const request = { action, kind, rows: [row], machine, tab };
    closeOverlay(this.spec.overlay);
    if (action === "remove") confirmRemoval(request);
    else submit(request);
  }

  renderConfirm() {
    const t = theme(), request = this.spec.confirm;
    const { kind, rows, machine } = request;
    const target = `${rows.length} ${kind}${rows.length === 1 ? "" : "s"}`;
    const close = () => closeOverlay(this.spec.overlay);
    const warning = kind === "image" ? "Docker will force-remove the selected image references (-f)."
      : "Docker will immediately kill any running containers selected for removal (-f).";
    return v_flex().id("docker-confirm").size_full().p(18).gap(10).bg(t.popover).text_color(t.foreground).text_size(13)
      .track_focus(this.handle)
      .child(div().font_semibold().text_size(15).child(`Force remove ${target} on ${machineLabel(machine)}?`))
      .child(v_flex().id("remove-targets").h(Math.min(rows.length, 5) * 28).flex_none().overflow_y_scrollbar()
        .children(rows.map(row => h_flex().h(28).flex_none().items_center().gap(8)
          .child(div().flex_1().min_w(0).truncate().tooltip(label(kind, row)).child(label(kind, row)))
          .child(div().flex_none().text_color(t.muted).text_size(11).tooltip(row.ID).child(row.ID.replace(/^sha256:/, "").slice(0, 12))))))
      .child(div().flex_1().min_h(0).text_color(t.muted).child(warning))
      .child(h_flex().justify_end().gap(8)
        .child(h_flex().id("docker-cancel").h(32).px(14).items_center().rounded(7).cursor_pointer().bg(t.raised).hover(e => e.bg(t.hover)).on_click(close).child("Cancel"))
        .child(h_flex().id("docker-remove").h(32).px(14).items_center().rounded(7).cursor_pointer().bg(t.solid).text_color(t.solid_foreground).hover(e => e.opacity(0.88))
          .on_click(() => { close(); submit(request); }).child("Force remove")));
  }

  renderMenu() {
    const t = theme(), { row, kind } = this.spec.menu;
    const items = kind === "image"
      ? [["Inspect", "inspect"], ["Remove image", "remove"]]
      : [["Logs", "logs"], ["Attach shell", "shell"], ["Inspect", "inspect"], ["Start", "start"], ["Stop", "stop"], ["Restart", "restart"], ["Remove container", "remove"]];
    const title = label(kind, row);
    const draw = ([label, action], i) => h_flex().id(`docker-menu-${i}`).flex_none().h(31).px(8).gap(9).items_center().rounded(7).cursor_pointer().hover(e => e.bg(t.hover))
      .on_click(() => this.performMenu(action)).child(label);
    const itemsView = items.map(draw);
    return v_flex().id("docker-menu").w_full().min_h(0).p(5).bg(t.popover).text_color(t.foreground).text_size(12.8)
      .track_focus(this.handle)
      .on_key_down((e, cx) => {
        if (e.key === "escape") closeOverlay(this.spec.overlay);
        else return;
        cx.stop_propagation();
      })
      .child(div().px(8).pt(3).pb(5).flex_none().text_size(11).text_color(t.dim).truncate().child(title))
      .children(itemsView);
  }

  batch(action, cx) {
    const kind = this.tab === "images" ? "image" : "container";
    if (this.removals.has(this.machine)) return;
    const rows = this.rows().filter(row => this.selection.has(rowKey(kind, row)));
    if (!rows.length || this.tab === "images" && ["start", "stop", "restart"].includes(action)) return;
    const request = { kind, action, rows, machine: this.machine, tab: focused()?.tab };
    if (action === "remove") confirmRemoval(request);
    else this.perform(request, cx);
  }

  render() {
    if (this.spec.menu) return this.renderMenu();
    if (this.spec.confirm) return this.renderConfirm();
    const t = theme(), entry = this.entry(), rows = this.rows(), selected = this.selection;
    const machine = this.machine;
    const kind = this.tab === "images" ? "image" : "container";
    const refreshing = this.reading.has(listKey(machine, kind));
    const updatedAt = entry.updated?.[this.tab] ?? entry.updatedAt;
    const error = entry.errors?.[this.tab];
    const removal = this.removals.get(this.machine);
    const status = (removal && `${removal.phase} · ${removal.keys.size} ${removal.kind}${removal.keys.size === 1 ? "" : "s"}`)
      ?? this.busy.get(this.machine) ?? error
      ?? (refreshing ? "Refreshing…" : updatedAt ? `Updated ${new Date(updatedAt).toLocaleTimeString()}` : "Not loaded");
    const buttons = action => h_flex().id("docker-batch-" + action).h(26).px(9).items_center().rounded(6).cursor_pointer().bg(t.raised).hover(e => e.bg(t.hover))
      .on_click((_e, cx) => this.batch(action, cx)).child(action[0].toUpperCase() + action.slice(1));
    const header = h_flex().flex_none().h(42).px(12).gap(8).items_center().border_b(1).border_color(t.border)
      .child(div().flex_1().min_w(0).font_semibold().truncate().tooltip(machineLabel(this.machine)).child(machineLabel(this.machine)))
      .child(h_flex().gap(4).children([["containers", "Containers"], ["images", "Images"]].map(([id, label]) =>
        h_flex().id("docker-tab-" + id).h(26).px(8).items_center().rounded(6).cursor_pointer().when(this.tab === id, e => e.bg(t.selected)).hover(e => e.bg(t.hover))
          .on_click((_e, cx) => { this.tab = id; this.selection.clear(); this.anchor = null; cx.notify(); }).child(label))));
    const batchBar = selected.size ? h_flex().flex_none().h(34).px(12).gap(5).items_center().border_b(1).border_color(t.border)
      .child(div().text_size(11).text_color(t.muted).child(`${selected.size} selected`))
      .child(div().flex_1())
      .when(!!removal, e => e.child(div().text_color(t.muted).child(removal.phase)))
      .when(!removal && this.tab === "containers", e => e.child(buttons("start")).child(buttons("stop")).child(buttons("restart")))
      .when(!removal, e => e.child(buttons("remove"))) : null;
    const body = !updatedAt && refreshing && !rows.length
      ? div().flex_1().p(18).text_color(t.dim).child("Reading Docker…")
      : !rows.length ? div().flex_1().p(18).text_color(t.dim).child(error ?? `No ${this.tab}.`)
      : v_flex().id("docker-rows-" + this.tab).flex_1().min_h(0).overflow_y_scrollbar().p(6).gap(2).children(rows.map(row => {
        const id = rowKey(kind, row), on = selected.has(id), title = label(kind, row);
        const phase = this.pending(kind, id);
        const sub = this.tab === "images" ? `${short(row.ID)} · ${row.Size || ""} · ${row.CreatedSince || ""}` : `${row.State || ""} · ${row.Image || ""} · ${row.Ports || ""}`;
        const item = h_flex().id(`docker-row-${localName(machine)}-${kind}-${id}`).min_h(42).px(9).gap(8).items_center().rounded(7)
          .child(div().flex_none().w(16).text_color(on ? t.accent : t.dim).child(phase ? "…" : on ? "✓" : ""))
          .child(v_flex().flex_1().min_w(0).gap(1).child(div().truncate().child(title)).child(div().text_size(10.5).text_color(t.dim).truncate().child(sub)));
        if (phase) return item.bg(t.raised).text_color(t.muted).opacity(0.65)
          .child(div().flex_none().text_size(11).font_semibold().child(phase));
        return item.cursor_pointer().when(on, e => e.bg(t.selected)).hover(e => e.bg(t.hover))
          .on_click((event, cx) => { if (this.machine === machine) this.select(kind, id, event, cx); })
          .on_mouse_down("right", (_e, cx) => {
            if (this.machine === machine) this.menu(row, kind);
            cx.stop_propagation();
          });
      }));
    return v_flex().id("docker").size_full().min_h(0).bg(t.background).text_color(t.foreground).text_size(12.5)
      .track_focus(this.handle)
      .on_key_down((e, cx) => { if (e.key === "escape") { if (this.docked) run("panel-keys.close-docker"); else closeOverlay(this.spec.overlay); cx.stop_propagation(); } })
      .child(header).when(Boolean(batchBar), e => e.child(batchBar)).child(body)
      .child(div().flex_none().px(12).py(5).text_size(11).text_color(error ? t.ansi1 : t.dim).truncate().tooltip(status).child(status));
  }
}
