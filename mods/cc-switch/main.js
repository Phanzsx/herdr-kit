// cc-switch without a terminal: one tab per app, the configured providers as rows,
// a click switches. The switch applies to agents started afterwards; running ones keep
// their provider. Run the cc-switch CLI in the active environment.
import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { checking, exec, nextCommand, theme } from "herdr";

const APPS = [
  { id: "claude", label: "Claude" },
  { id: "codex", label: "Codex" },
  { id: "gemini", label: "Gemini" },
  { id: "open-code", label: "OpenCode" },
];
const REFRESH_MS = 30_000;

const ansi = (text) => String(text ?? "").replace(/\x1b\[[0-9;]*m/g, "");
const brief = (error) => {
  const text = String(error?.message ?? error).split("\n")[0].trim();
  return text.length > 90 ? `${text.slice(0, 90)}…` : text;
};
const missing = (text) => /not found|not recognized|cannot start|no such file/i.test(text);

// The list is a box table: │ mark ┆ id ┆ name ┆ url │, plus a "→ Current: id" footer.
function parseList(stdout) {
  const providers = [];
  let current = null;
  for (const raw of ansi(stdout).split("\n")) {
    const line = raw.trim();
    const tail = /→\s*Current:\s*(\S+)/.exec(line);
    if (tail) current = tail[1];
    if (!line.startsWith("│") || !line.includes("┆")) continue;
    const cells = line.split("┆").map((cell) => cell.replace(/^[│\s]+/, "").replace(/[│\s]+$/, ""));
    if (cells.length < 4 || !cells[1] || cells[1] === "ID") continue;
    providers.push({ id: cells[1], name: cells[2] || cells[1], url: cells[3] || "" });
    if (cells[0].includes("✓")) current = cells[1];
  }
  return { providers, current };
}

// Accept English and Chinese CLI labels. Only the model identifier appears in the header.
function parseModel(stdout) {
  return /(?:Main model|Primary model|\u4e3b\u6a21\u578b):\s*(\S+)/.exec(ansi(stdout))?.[1] ?? null;
}

export default class CcSwitch extends View {
  init(_props, cx) {
    this.app = APPS[0].id;
    this.cache = {};
    this.turns = {};
    this.flash = null;
    this.busy = null;
    if (checking()) return;
    this.load(this.app, cx);
    cx.timer.every(REFRESH_MS, (cx) => this.load(this.app, cx));
    cx.spawn(async (cx) => {
      for (;;) {
        const command = await nextCommand();
        if (command === "refresh") this.load(this.app, cx);
        cx.notify();
      }
    });
  }

  load(app, cx) {
    const turn = this.turns[app] = (this.turns[app] ?? 0) + 1;
    cx.spawn(async (cx) => {
      try {
        const r = await exec("cc-switch", ["provider", "list", "-a", app], { timeout: 20_000 });
        if (this.turns[app] !== turn) return;
        if (r.code !== 0) {
          const said = String(r.stderr || r.stdout || "");
          this.cache[app] = { providers: [], current: null, model: null, error: null, unavailable: r.code === 127 || missing(said) };
          if (!this.cache[app].unavailable) this.cache[app].error = brief(said) || `cc-switch exited with ${r.code}`;
        } else {
          const { providers, current } = parseList(r.stdout);
          this.cache[app] = { providers, current, model: this.cache[app]?.model ?? null, error: null, unavailable: false };
          const c = await exec("cc-switch", ["provider", "current", "-a", app], { timeout: 20_000 });
          if (this.turns[app] !== turn) return;
          if (c.code === 0) this.cache[app].model = parseModel(c.stdout);
        }
      } catch (e) {
        if (this.turns[app] !== turn) return;
        const said = String(e?.message ?? e);
        this.cache[app] = { providers: [], current: null, model: null, error: missing(said) ? null : brief(e), unavailable: missing(said) };
      }
      cx.notify();
    });
  }

  switchTo(provider, cx) {
    if (this.busy) return;
    const app = this.app;
    this.busy = provider.id;
    cx.notify();
    cx.spawn(async (cx) => {
      try {
        const r = await exec("cc-switch", ["provider", "switch", provider.id, "-a", app], { timeout: 30_000 });
        if (r.code !== 0) throw new Error(String(r.stderr || r.stdout || "").trim() || `cc-switch exited with ${r.code}`);
        this.flash = `Switched to ${provider.name} · new agents use it`;
        cx.timer.after(3000, (cx) => { this.flash = null; cx.notify(); });
        this.load(app, cx);
      } catch (e) {
        const entry = this.cache[app] ?? (this.cache[app] = { providers: [], current: null, model: null, unavailable: false });
        entry.error = brief(e);
      } finally {
        this.busy = null;
        cx.notify();
      }
    });
  }

  render(cx) {
    const t = theme();
    const entry = this.cache[this.app] ?? null;
    const tabs = h_flex().flex_none().h(32).px(8).gap(4).items_center().border_b(1).border_color(t.border)
      .children(APPS.map((a) => h_flex().id(`ccs-tab-${a.id}`).h(24).px(9).items_center().rounded(6).cursor_pointer()
        .text_size(11.5).text_color(a.id === this.app ? t.foreground : t.muted)
        .when(a.id === this.app, (el) => el.bg(t.selected))
        .hover((s) => s.bg(t.hover))
        .on_click((_e, cx) => { this.app = a.id; if (!this.cache[a.id]) this.load(a.id, cx); cx.notify(); })
        .child(a.label)));

    const current = entry?.providers.find((p) => p.id === entry.current) ?? null;
    const head = v_flex().flex_none().px(12).py(8).gap(2).border_b(1).border_color(t.border)
      .child(div().text_size(12).font_semibold().truncate()
        .child(current ? `Current: ${current.name}` : entry?.unavailable ? "cc-switch unavailable" : "Current: —"))
      .child(div().text_size(11).text_color(t.dim).truncate()
        .child(entry?.model ? `${entry.model} · switches apply to new agents` : "Switches apply to agents started afterwards"));

    let body;
    if (!entry) body = div().p(16).text_size(12).text_color(t.dim).child("Reading providers…");
    else if (entry.unavailable) body = div().p(16).text_size(12).text_color(t.dim)
      .child("Install the cc-switch CLI in this environment or open a space where it is available.");
    else if (!entry.providers.length) body = div().p(16).text_size(12).text_color(t.dim).child(`No providers for ${this.app}.`);
    else body = v_flex().flex_1().min_h(0).overflow_y_scrollbar().p(6)
      .children(entry.providers.map((p) => {
        const on = p.id === entry.current;
        return h_flex().id(`ccs-row-${p.id}`).flex_none().h(40).px(10).gap(8).items_center().rounded(7).cursor_pointer()
          .when(on, (el) => el.bg(t.selected))
          .hover((s) => s.bg(t.hover))
          .on_click((_e, cx) => { if (!on) this.switchTo(p, cx); })
          .child(div().flex_none().w(14).text_color(on ? t.ansi2 : t.dim).child(on ? "✓" : ""))
          .child(v_flex().flex_1().min_w(0).gap(1)
            .child(div().font_medium().truncate().child(p.name))
            .child(div().text_size(10.5).text_color(t.dim).truncate().child(p.url)))
          .when(this.busy === p.id, (el) => el.child(div().flex_none().text_size(10.5).text_color(t.dim).child("switching…")));
      }));

    const foot = h_flex().flex_none().px(12).py(6).gap(6).items_center().border_t(1).border_color(t.border)
      .child(div().flex_1().min_w(0).truncate().text_size(11)
        .text_color(this.flash ? t.ansi2 : entry?.error ? t.ansi1 : t.dim)
        .child(this.flash ?? entry?.error ?? `cc-switch · ${this.app}`));

    return v_flex().id("cc-switch").size_full().min_h(0).bg(t.background).text_color(t.foreground).text_size(12.5)
      .child(tabs).child(head).child(body).child(foot);
  }
}
