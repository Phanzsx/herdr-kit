import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";

const source = readFileSync(new URL("../mods/docker/main.js", import.meta.url), "utf8")
  .replace(/^import .*$/gm, "")
  .replace(/^export default /gm, "")
  .replace(/^export function /gm, "function ");

function api(overrides = {}) {
  return runInNewContext(`${source}\n({ Docker, parseLines, currentMachine, actionArgs, rowKey, ACTION_SCRIPT })`, {
    View: class {},
    Symbol,
    globalThis: {},
    focused: () => null,
    spaces: () => [],
    panes: () => [],
    ...overrides,
  });
}

test("Docker JSON lines keep the fields needed by the list", () => {
  const { parseLines } = api();
  assert.deepEqual(JSON.parse(JSON.stringify(parseLines('{"ID":"abc","Names":"web"}\nwarning\n', ["ID", "Names"]))), [
    { ID: "abc", Names: "web" },
  ]);
});

test("current machine follows a remote terminal address", () => {
  const { currentMachine } = api({ focused: () => ({ terminal: "server-a/t7", tab: "tab" }) });
  assert.equal(currentMachine(), "server-a");
});

test("current machine falls back to the active space when a mod has focus", () => {
  const { currentMachine } = api({
    focused: () => ({ pane: "docker", tab: "tab" }),
    spaces: () => [{ active: true, machine: "server-b", tabs: [{ id: "tab", active: true }] }],
    panes: () => [{ pane: "docker", tab: "tab", terminal: null }],
  });
  assert.equal(currentMachine(), "server-b");
});

test("force removal uses all selected containers and only the selected image references", () => {
  const { actionArgs, rowKey } = api();
  const containers = [{ ID: "c1" }, { ID: "c2" }];
  for (const action of ["start", "stop", "restart"]) {
    assert.deepEqual([...actionArgs("container", action, containers)], [action, "c1", "c2"]);
  }
  assert.deepEqual([...actionArgs("container", "remove", containers)], ["rm", "-f", "c1", "c2"]);
  const images = [
    { ID: "i1", Repository: "registry:5000/app", Tag: "test" },
    { ID: "i2", Repository: "<none>", Tag: "<none>" },
    { ID: "i3", Repository: "<none>", Tag: "<none>" },
  ];
  assert.notEqual(rowKey("image", images[1]), rowKey("image", images[2]));
  assert.deepEqual([...actionArgs("image", "remove", images)], ["image", "rm", "-f", "registry:5000/app:test", "i2", "i3"]);
  assert.equal(actionArgs("image", "stop", images), null);
});

test("inspect passes docker as the executable and reuses just this tab's inspect split", () => {
  const calls = [], terms = [];
  const { Docker, ACTION_SCRIPT } = api({
    terminals: () => terms,
    panes: () => [
      { tab: "a", pane: "other", name: "Inspect · work", terminal: "t0" },
      { tab: "a", pane: "old", terminal: "t1" },
      { tab: "a", pane: "logs", terminal: "t2" },
      { tab: "b", pane: "elsewhere", terminal: "t3" },
    ],
    run: (command, options) => calls.push([command, options]),
  });
  for (const [address, action] of [["t1", "inspect"], ["t2", "logs"], ["t3", "inspect"]]) {
    terms.push({ address, argv: ["sh", "-c", ACTION_SCRIPT, "herdr-docker-" + action] });
  }
  for (const kind of ["container", "image"]) {
    calls.length = 0;
    new Docker().openAction("inspect", { ID: "abc" }, kind, "a");
    assert.deepEqual(calls.filter(([cmd]) => cmd === "pane.close").map(([, args]) => args.pane), ["old"]);
    const [cmd, split] = calls.at(-1);
    assert.equal(cmd, "pane.split");
    assert.equal(split.pane, "other");
    assert.equal(split.direction, "right");
    assert.deepEqual([...split.argv.slice(-4)], ["docker", kind, "inspect", "abc"]);
  }
});

test("menu submits to the panel and removal waits for confirmation", () => {
  const state = {}, commands = [], dialogs = [];
  const { Docker } = api({
    closeOverlay() {}, openOverlay: options => dialogs.push(options),
    setShared: (k, v) => state[k] = v, run: cmd => commands.push(cmd),
  });
  const menu = new Docker();
  menu.spec = { menu: { row: { ID: "abc" }, tab: "a", machine: "server", kind: "container" } };
  menu.performMenu("remove");
  assert.equal(dialogs[0].props.confirm.rows[0].ID, "abc");
  assert.equal(commands.length, 0);
  menu.performMenu("stop");
  assert.deepEqual(commands, ["docker.apply"]);
  assert.equal(state["docker.request"].action, "stop");
  assert.equal(state["docker.request"].machine, "server");
});

function panel(exec, focus = () => ({ tab: "a", terminal: "host/t1" })) {
  const messages = [], tasks = [];
  const { Docker } = api({
    focused: focus,
    notify: message => messages.push(message),
    exec, setShared() {}, shared: () => null, checking: () => true, props: () => ({ dock: true }),
    layout: () => ({ id: "dock-docker" }),
  });
  const cx = { spawn: fn => tasks.push(fn(cx)), notify() {}, focus_handle() {} };
  const view = new Docker();
  view.init({}, cx);
  return { cx, view, messages, async settle() { while (tasks.length) await tasks.shift(); } };
}

test("a stale refreshing flag cannot block a read or a refresh after a concurrent stop", async () => {
  const calls = [];
  const { cx, view, settle } = panel(async (cmd, args, opts) => {
    assert.equal(opts.on, "host");
    calls.push(args[0]);
    return { code: 0, stdout: '{"ID":"new"}' };
  });
  view.cache["remote:host"] = { containers: [{ ID: "old" }], images: [], refreshing: true };
  view.sync(cx);
  assert.equal(view.rows()[0].ID, "old");
  view.ensure("host", cx, true);
  await settle();
  assert.deepEqual(calls, ["ps", "image", "ps", "image"]);
  assert.equal(view.rows()[0].ID, "new");
  assert.equal(view.reading.size, 0);
  assert.equal(view.entry().refreshing, undefined);
});

test("an operation cannot follow a machine switch or force-remove a retagged image", async () => {
  const calls = [];
  const { cx, view, messages, settle } = panel(async (_, args) => {
    calls.push(args.join(" "));
    return { code: 0, stdout: '{"ID":"new","Repository":"demo","Tag":"v1"}' };
  });
  const request = { tab: "a", action: "remove", kind: "image", rows: [{ ID: "old", Repository: "demo", Tag: "v1" }] };
  view.perform({ ...request, machine: "other" }, cx);
  assert.equal(calls.length, 0);
  view.perform({ ...request, machine: "host" }, cx);
  await settle();
  assert.equal(messages.at(-1).level, "error");
  assert.ok(!calls.some(cmd => cmd.includes("rm -f")));
  assert.equal(view.entry().images[0].ID, "new");
  assert.equal(view.busy.size, 0);
});

const first = { ID: "a".repeat(64), Names: "first" };
const second = { ID: "b".repeat(64), Names: "second" };
const image = { ID: "sha256:" + "c".repeat(64), Repository: "demo", Tag: "test" };
const list = (...rows) => ({ code: 0, stdout: rows.map(r => JSON.stringify(r)).join("\n") });
const remove = (rows = [first], kind = "container") => ({
  action: "remove", machine: "host", tab: "a", rows, kind,
});

test("selection follows IDs across reordering and a stale batch is never submitted", async () => {
  const calls = [];
  const { cx, view, settle, messages } = panel(async (_, args) => {
    calls.push(args[0]);
    return list(first, { ...second, ID: "d".repeat(64) });
  });
  view.updateCache("host", { containers: [first, second] });
  view.updateCache("host", { containers: [second, first] });
  view.select("container", first.ID, {}, cx);
  assert.deepEqual([...view.selection], [first.ID]);
  view.select("container", second.ID, { modifiers: { shift: true } }, cx);
  view.perform(remove([first, second]), cx);
  await settle();
  assert.deepEqual(calls, ["ps"]);
  assert.deepEqual([...view.selection], [first.ID]);
  assert.equal(messages.at(-1).title, "Nothing removed");
  assert.equal(view.removals.size, 0);
});

test("a reused container name and an existing ID with a new name both cancel removal", async () => {
  for (const changed of [{ ...second, Names: first.Names }, { ...first, Names: second.Names }]) {
    const calls = [];
    const { cx, view, settle } = panel(async (_, args) => {
      calls.push(args[0]);
      return list(changed);
    });
    view.perform(remove(), cx);
    await settle();
    assert.deepEqual(calls, ["ps"]);
  }
});

test("pending rows stay locked through verification and late polls cannot bring them back", async () => {
  const poll = Promise.withResolvers(), verify = Promise.withResolvers();
  const verifying = Promise.withResolvers();
  const calls = [];
  let reads = 0;
  const { cx, view, settle, messages } = panel(async (_, args) => {
    calls.push([...args]);
    if (args[0] === "image") return list();
    if (args[0] === "rm") return { code: 0, stdout: first.ID };
    if (++reads === 1) return poll.promise;
    if (reads === 2) return list(first, second);
    verifying.resolve();
    return verify.promise;
  });
  view.updateCache("host", { containers: [first, second] });
  view.ensure("host", cx);
  view.perform(remove(), cx);
  assert.equal(view.pending("container", first.ID), "Checking…");
  assert.equal(view.pending("container", second.ID), null);
  view.select("container", first.ID, {}, cx);
  assert.equal(view.selection.size, 0);
  await verifying.promise;
  assert.equal(view.pending("container", first.ID), "Verifying…");
  view.perform(remove(), cx);
  view.ensure("host", cx);
  assert.equal(view.rows().length, 2);
  verify.resolve(list(second));
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(view.rows().length, 1);
  poll.resolve(list(first, second));
  await settle();
  assert.deepEqual(calls.filter(a => a[0] === "rm"), [["rm", "-f", first.ID]]);
  assert.deepEqual([...view.rows()].map(row => row.ID), [second.ID]);
  assert.equal(messages.at(-1).level, "success");
  assert.equal(view.removals.size, 0);
});

test("partial removal keeps the failed rows selected and reports the actual count", async () => {
  const results = [list(first, second), { code: 1, stderr: "permission denied" }, list(second)];
  const { cx, view, settle, messages } = panel(async () => results.shift());
  view.updateCache("host", { containers: [first, second] });
  view.selection = new Set([first.ID, second.ID]);
  view.perform(remove([first, second]), cx);
  await settle();
  assert.deepEqual([...view.selection], [second.ID]);
  assert.equal(view.pending("container", second.ID), null);
  assert.equal(messages.at(-1).title, "Removed 1 of 2");
  assert.match(messages.at(-1).body, /second.*\npermission denied/);
});

test("unverified image removal retries the read only and preserves unrelated tags", async () => {
  const alias = { ...image, Tag: "other" };
  const results = [list(image, alias), list(), { code: 0, stdout: "truncated {" }, list(alias)];
  const commands = [];
  const { cx, view, messages, settle } = panel(async (_, args) => {
    if (args[0] === "ps") return list();
    commands.push([...args]);
    return results.shift();
  });
  view.updateCache("host", { images: [image, alias] });
  view.perform(remove([image], "image"), cx);
  await settle();
  assert.equal(view.pending("image", image.ID + "/demo:test"), "Unverified");
  assert.equal(view.pending("image", image.ID + "/demo:other"), null);
  assert.equal(messages.at(-1).level, "warning");
  view.ensure("host", cx);
  await settle();
  assert.equal(view.entry().images.length, 1);
  assert.equal(view.entry().images[0].Tag, "other");
  assert.equal(view.removals.size, 0);
  assert.deepEqual(commands.filter(a => a[1] === "rm"), [["image", "rm", "-f", "demo:test"]]);
});

test("a machine switch during preflight cancels the command", async () => {
  let terminal = "host/t1";
  const calls = [];
  const { cx, view, settle, messages } = panel(async (_, args) => {
    calls.push(args[0]);
    terminal = "elsewhere/t2";
    return list(first);
  }, () => ({ tab: "a", terminal }));
  view.perform(remove(), cx);
  await settle();
  assert.deepEqual(calls, ["ps"]);
  assert.equal(messages.at(-1).title, "Nothing removed");
});

test("list queries request only visible fields and full identities, including during removal checks", async () => {
  const calls = [];
  const { cx, view, settle } = panel(async (_, args) => {
    calls.push([...args]);
    return args[0] === "ps" ? list(first) : list(image);
  });
  view.ensure("host", cx);
  await settle();
  const expected = {
    ps: ["ID", "Image", "Names", "State", "Ports"],
    image: ["Repository", "Tag", "ID", "CreatedSince", "Size", "Digest"],
  };
  assert.equal(calls.length, 2);
  for (const args of calls) {
    const format = args[args.indexOf("--format") + 1];
    assert.ok(args.includes("--no-trunc"));
    assert.ok(!format.includes("{{json .}}"));
    const fields = JSON.parse(format.replace(/{{json \.(\w+)}}/g, '"$1"'));
    assert.deepEqual(Object.keys(fields), expected[args[0]]);
    assert.deepEqual(Object.values(fields), expected[args[0]]);
  }
  view.perform(remove([second]), cx);
  await settle();
  assert.deepEqual(calls[2], calls[0]);
});

test("a stalled container query leaves fresh images usable and a timeout keeps cached containers", async () => {
  const slow = Promise.withResolvers();
  const { cx, view, settle } = panel(async (_, args) => args[0] === "ps" ? slow.promise : list(image));
  view.updateCache("host", { containers: [first] });
  view.ensure("host", cx);
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(view.entry().images[0].ID, image.ID);
  assert.equal(view.reading.size, 1);
  slow.reject(new Error("docker timed out"));
  await settle();
  assert.equal(view.rows()[0].ID, first.ID);
  assert.match(view.entry().errors.containers, /timed out/);
  assert.equal(view.entry().errors.images, undefined);
  assert.equal(view.reading.size, 0);
});

test("image errors stay on Images and a successful retry clears them", async () => {
  let fail = true;
  const { cx, view, settle } = panel(async (_, args) => {
    if (args[0] === "ps") return list(second);
    return fail ? { code: 1, stderr: "image lookup failed" } : list(image);
  });
  view.ensure("host", cx);
  await settle();
  assert.equal(view.rows()[0].ID, second.ID);
  assert.equal(view.entry().errors.containers, undefined);
  assert.equal(view.entry().errors.images, "image lookup failed");
  fail = false;
  view.ensure("host", cx);
  await settle();
  assert.equal(view.entry().errors.images, undefined);
  assert.equal(view.entry().images[0].ID, image.ID);
});
