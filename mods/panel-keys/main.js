// This zero-height block remains mounted even when the terminal group is hidden.
import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { checking, focused, layout, nextCommand, panes, props, run, shared, setShared, theme, window as app } from "herdr";

function find(node, id) {
  if (!node) return null;
  if (node.id === id) return node;
  for (const child of node.children ?? []) {
    const hit = find(child, id);
    if (hit) return hit;
  }
  return null;
}

function visible(node, show) {
  if (node && Boolean(node.hidden) !== !show)
    run(show ? "layout.show" : "layout.hide", { id: node.id });
}

export default class PanelKeys extends View {
  init(_props, cx) {
    this.header = props()?.header === true;
    if (checking() || this.header) return;
    cx.spawn(async cx => {
      for (;;) {
        this.command(await nextCommand(), cx);
        cx.notify();
      }
    });
  }

  // Keep the dock selection independent of terminal focus and of other tabs.
  select(tab, active, diff, cx, focus = false) {
    if (!tab || focused()?.tab !== tab) return;
    const views = { ...shared("dock.views") };
    if (active === "docker") {
      const previous = views[tab];
      views[tab] = { active, diff, back: previous?.active === "docker" ? previous.back : previous?.active };
    } else if (active) views[tab] = { active, diff };
    else delete views[tab];
    const last = shared("dock.views")?.[tab];
    if (last?.active !== views[tab]?.active || last?.diff !== views[tab]?.diff) setShared("dock.views", views);
    const root = layout(), dock = find(root, "editor-dock");
    if (!active) {
      this.restore(cx, false);
      visible(dock, false);
      if (focused()?.pane) run("pane.focus", { pane: focused().pane });
      return;
    }
    const child = "dock-" + active;
    if (find(root, "dock-view")?.active !== child) run("layout.select", { stack: "dock-view", child });
    visible(dock, true);
    if (focus) cx.timer.after(45, () => {
      if (focused()?.tab === tab && shared("dock.views")?.[tab]?.active === active)
        run(active === "diff" ? "git-diff.focus" : active === "file" ? "file-editor.focus" : "docker.focus");
    });
  }

  command(name, cx) {
    const root = layout(), group = find(root, "workspace"), dock = find(root, "editor-dock");
    const panel = find(root, "panel"), body = find(root, "panel-body");
    const f = focused();
    const tab = f?.tab, saved = shared("dock.views")?.[tab];
    const diff = find(root, "dock-view")?.active === "dock-diff";
    const dockerActive = !dock?.hidden && find(root, "dock-view")?.active === "dock-docker";
    if (name === "toggle-docker") {
      return this.command(dockerActive ? "close-docker" : "open-docker", cx);
    }
    if (name === "open-docker") {
      setShared("docker.open", { open: true, at: Date.now() });
      return this.select(tab, "docker", !!saved?.diff, cx, true);
    }
    if (name === "close-docker") {
      if (!dockerActive) return;
      setShared("docker.open", null);
      const file = shared("file-editor.shown")?.[tab]?.docked;
      const back = saved?.back === "file" && file ? "file" : saved?.diff ? "diff" : file ? "file" : null;
      return this.select(tab, back, !!saved?.diff, cx, true);
    }
    if (name === "open-file" || name === "open-diff") {
      const next = name === "open-diff" ? "diff" : "file";
      const req = shared(next === "diff" ? "git-diff.open" : "file-editor.open");
      if (req && req.tab !== tab) return;
      if (shared("docker.open")) setShared("docker.open", null);
      return this.select(tab, next, next === "diff" || !!saved?.diff, cx, next === "diff");
    }
    if (name === "show-diff" && saved?.diff) return this.select(tab, "diff", true, cx, true);
    if (name === "show-file" && shared("file-editor.shown")?.[tab]?.docked)
      return this.select(tab, "file", !!saved?.diff, cx, true);
    if (name === "close-diff") {
      const file = shared("file-editor.shown")?.[tab]?.docked;
      return this.select(tab, file ? "file" : null, false, cx, true);
    }
    if (name === "from-files" || name === "from-editor" || name === "from-diff") {
      if (this.origin) this.origin.kind = name;
      return;
    }
    if (name === "zoom") {
      if (!group || !dock || dock.hidden) {
        if (group?.hidden) visible(group, true);
        else run("pane.zoom");
        return;
      }
      if (group.hidden || this.origin) {
        this.restore(cx, true);
      } else {
        const origin = this.origin = { tab: f?.tab, pane: f?.pane };
        const view = diff ? "git-diff" : "file-editor";
        if (panel && !panel.hidden && body?.active === "files") run("file-explorer.remember-focus");
        if (!dockerActive) run(view + ".remember-focus");
        // Let the active view report its keyboard focus before hiding it.
        cx.timer.after(30, () => {
          if (this.origin !== origin || focused()?.tab !== origin.tab) return;
          visible(find(layout(), "workspace"), false);
          const active = find(layout(), "dock-view")?.active;
          run(active === "dock-docker" ? "docker.focus" : active === "dock-diff" ? "git-diff.focus" : "file-editor.focus");
        });
      }
      return;
    }
    if (name === "dock-closed") {
      return this.select(tab, saved?.diff ? "diff" : null, !!saved?.diff, cx, true);
    }
    if (name === "restore") {
      if (group?.hidden || this.origin) this.restore(cx, false);
      return;
    }
    if (!panel || !body?.children?.some(c => c.id === name)) return;
    if (group?.hidden) this.restore(cx, false);
    if (!group?.hidden && !panel.hidden && body.active === name) visible(panel, false);
    else {
      run("layout.select", { stack: "panel-body", child: name });
      visible(panel, true);
    }
  }

  restore(cx, focus) {
    const origin = this.origin;
    this.origin = null;
    visible(find(layout(), "workspace"), true);
    if (!focus || !origin) return;
    cx.timer.after(40, () => {
      if (this.origin || focused()?.tab !== origin.tab) return;
      const root = layout();
      if (find(root, "editor-dock")?.hidden) return;
      if (origin.kind === "from-diff" || origin.kind === "from-editor")
        run(find(root, "dock-view")?.active === "dock-diff" ? "git-diff.focus" : "file-editor.focus");
      else if (origin.kind === "from-files") run("file-explorer.focus");
      else if (panes().some(p => p.pane === origin.pane && p.tab === origin.tab))
        run("pane.focus", { pane: origin.pane });
    });
  }

  bar(tab) {
    const shortcut = app()?.platform === "macos" ? "⌥Z" : "Alt+Z";
    const t = theme(), root = layout(), zoom = !!find(root, "workspace")?.hidden;
    const diff = find(root, "dock-view")?.active === "dock-diff";
    const docker = find(root, "dock-view")?.active === "dock-docker";
    const hasDiff = shared("dock.views")?.[tab]?.diff;
    const file = shared("file-editor.shown")?.[tab];
    const button = (id, label, tip, action, on = false) =>
      h_flex().id("dock-" + id).h(24).px(7).gap(5).items_center().rounded(5).flex_none()
        .text_color(on ? t.foreground : t.muted).cursor_pointer().tooltip(tip)
        .when(on, el => el.bg(t.selected)).hover(s => s.bg(t.hover))
        .on_click((_e, cx) => { cx.stop_propagation(); run(action); }).child(label);
    return h_flex().size_full().px(7).gap(4).items_center().bg(t.chrome).text_size(12)
      .border_b(1).border_color(t.border)
      .when(docker, el => el.child(div().px(6).font_semibold().child("Docker")))
      .when(!docker && (diff || !!hasDiff), el => el.child(button("back", "Diff", "Show changes", "panel-keys.show-diff", diff)))
      .when(!docker && (!diff || !!file?.docked), el => el.child(button("edit", "Editor", "Show open files", "panel-keys.show-file", !diff)))
      .child(div().flex_1())
      .child(button("zoom", svg(zoom ? "mods/pane/unzoom.svg" : "mods/pane/zoom.svg").size(14),
        `${zoom ? "Restore" : "Maximize"} (${shortcut})`, "panel-keys.zoom", zoom).child(shortcut))
      .child(button("close", svg("mods/pane/close.svg").size(13),
        diff ? "Close diff" : docker ? "Close Docker" : "Close active file",
        diff ? "panel-keys.close-diff" : docker ? "panel-keys.close-docker" : "file-editor.dock-close"));
  }

  render(cx) {
    const tab = focused()?.tab ?? null;
    if (this.header) return this.bar(tab);
    if (!checking() && this.tab !== tab) {
      this.tab = tab;
      cx.spawn(async cx => {
        await cx.sleep(0);
        if ((focused()?.tab ?? null) !== tab) return;
        const root = layout(), dock = find(root, "editor-dock");
        if (!dock) return;
        this.restore(cx, false);
        if (!tab) return visible(dock, false);
        const saved = shared("dock.views")?.[tab];
        const fresh = o => o?.tab === tab && Date.now() - o.at < 10000;
        const file = shared("file-editor.shown")?.[tab]?.docked;
        const docker = Boolean(shared("docker.open"));
        const diff = fresh(shared("git-diff.open")) || !!saved?.diff;
        const active = docker ? "docker" : fresh(shared("file-editor.open")) ? "file"
          : diff && (!file || saved?.active === "diff") ? "diff" : file ? "file" : null;
        if (active) this.select(tab, active, diff, cx);
        else visible(dock, false);
      });
    }
    return div();
  }
}
