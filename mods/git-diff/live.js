// Adapted for Herdr Kit by Phanzsx. Upstream Apache-2.0 notices are in NOTICE and LICENSES.
// The live diff of edit mode: the base blob against the draft in the editor, printed as git
// would print it, so diff.js's rows, word marks and both layouts draw it unchanged.
// No git and no disk write: this runs on every debounced keystroke.
import { parse, MOST } from "./diff.js";

// Past these, one replace hunk: aligning a whole rewrite costs more than it shows.
const LINES = 2000, DEPTH = 600;

function lines(text) {
  return text === "" ? [] : text.replace(/\r?\n$/, "").split(/\r?\n/);
}

// Myers O(ND) over lines: the edit script as [{ kind: " " | "+" | "-", text }].
function script(a, b) {
  const n = a.length, m = b.length;
  const replace = () => [...a.map((text) => ({ kind: "-", text })), ...b.map((text) => ({ kind: "+", text }))];
  if (n > LINES || m > LINES) return replace();
  const max = n + m, off = max, v = new Int32Array(2 * max + 2), trace = [];
  let found = -1;
  for (let d = 0; d <= Math.min(max, DEPTH); d++) {
    trace.push(v.slice());
    for (let k = -d; k <= d; k += 2) {
      let x = k === -d || (k !== d && v[off + k - 1] < v[off + k + 1]) ? v[off + k + 1] : v[off + k - 1] + 1;
      let y = x - k;
      while (x < n && y < m && a[x] === b[y]) { x++; y++; }
      v[off + k] = x;
      if (x >= n && y >= m) { found = d; break; }
    }
    if (found >= 0) break;
  }
  if (found < 0) return replace();
  const out = [];
  let x = n, y = m;
  for (let d = trace.length - 1; d >= 0; d--) {
    const row = trace[d], k = x - y;
    const prevK = k === -d || (k !== d && row[off + k - 1] < row[off + k + 1]) ? k + 1 : k - 1;
    const prevX = row[off + prevK], prevY = prevX - prevK;
    while (x > prevX && y > prevY) { out.push({ kind: " ", text: a[x - 1] }); x--; y--; }
    if (d === 0) break;
    if (x === prevX) { out.push({ kind: "+", text: b[y - 1] }); y = prevY; }
    else { out.push({ kind: "-", text: a[x - 1] }); x = prevX; }
  }
  return out.reverse();
}

// The script as unified diff text, three lines of context around each change, hunks merged
// when their context meets. Line endings and a missing final newline are not compared live.
function unifiedText(ops) {
  const changes = [];
  ops.forEach((op, i) => { if (op.kind !== " ") changes.push(i); });
  if (!changes.length) return "";
  const spans = [];
  for (const i of changes) {
    const start = Math.max(0, i - 3), end = Math.min(ops.length, i + 4);
    const last = spans[spans.length - 1];
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else spans.push([start, end]);
  }
  const out = [];
  let oldBefore = 0, newBefore = 0, at = 0, drawn = 0;
  for (const [start, end] of spans) {
    while (at < start) { if (ops[at].kind !== "+") oldBefore++; if (ops[at].kind !== "-") newBefore++; at++; }
    let oldCount = 0, newCount = 0;
    for (let i = start; i < end; i++) { if (ops[i].kind !== "+") oldCount++; if (ops[i].kind !== "-") newCount++; }
    out.push(`@@ -${oldCount ? oldBefore + 1 : oldBefore},${oldCount} +${newCount ? newBefore + 1 : newBefore},${newCount} @@`);
    for (let i = start; i < end && drawn < MOST; i++, drawn++) out.push(ops[i].kind + ops[i].text);
    oldBefore += oldCount; newBefore += newCount; at = end;
  }
  return out.join("\n") + "\n";
}

// What open() would have got from git, for the base and the draft as they are now.
export function liveParse(base, draft) {
  const raw = unifiedText(script(lines(base), lines(draft)));
  return { parsed: parse(raw), raw };
}
