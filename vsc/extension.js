const vscode = require("vscode");
const cp = require("child_process");
const fs = require("fs");
const path = require("path");

let output, diagnostics;
let queue = Promise.resolve();
let previewPanel = null;
let shown = null;   // { loc, source, target }: что сейчас в окне Preview

const config = (uri) => vscode.workspace.getConfiguration("bitloom", uri);

function toUri(u) {
  if (!u) return null;
  if (u instanceof vscode.Uri) return u;
  if (typeof u === "string") return u.startsWith("file://") ? vscode.Uri.parse(u) : vscode.Uri.file(u);
  if (u.fsPath) return vscode.Uri.file(u.fsPath);
  return null;
}

function locate(rawUri) {
  const uri = toUri(rawUri);
  if (!uri) return;
  const folder = vscode.workspace.getWorkspaceFolder(uri);
  if (!folder) return;
  const root = folder.uri.fsPath;
  const cfg = config(uri);
  const parts = path.relative(path.join(root, cfg.get("srcDir")), uri.fsPath).split(path.sep);
  if (!(parts.length >= 2) || parts[0] === "..") return;
  const project = parts[0];
  const out = path.join(root, cfg.get("outDir"), project);
  return {
    root,
    project,
    rel: parts.slice(1).join(path.sep),
    out,
    src: path.join(root, cfg.get("srcDir"), project),
    gen: path.join(out, "gen"),
  };
}

function build(loc, uri) {
  const run = () => new Promise((resolve) => {
    const makeCmd = config(uri).get("make");
    const args = ["--no-print-directory", "-k", "-j4", `PROJECT=${loc.project}`];
    cp.execFile(makeCmd, args, { cwd: loc.root, maxBuffer: 16 * 1024 * 1024 },
      (error, stdout, stderr) => {
        output.appendLine(`$ [cwd=${loc.root}] ${makeCmd} ${args.join(" ")}\n${stdout}${stderr}`);
        if (error) output.appendLine(`[error] ${error.message}`);
        if (/[✅❌]/.test(stdout)) report(loc, stdout);
        if (error && !/❌/.test(stdout))
          vscode.window.showErrorMessage("Bitloom: make failed, see Output → Bitloom");
        resolve(!error);
      });
  });
  return (queue = queue.then(run, run));
}

function report(loc, stdout) {
  diagnostics.forEach((uri) => {
    if (uri.fsPath.startsWith(loc.src + path.sep)) diagnostics.delete(uri);
  });
  const found = new Map();
  for (const line of new Set(stdout.split("\n"))) {
    const m = line.match(/^\s*(❌|⚠️)\s+(.+?\.(?:ya?ml|md))(?::(\d+))?(?::\s*|\s+)(.*)$/u);
    if (!m) continue;
    const [, mark, name, num, message] = m;
    const file = [path.resolve(loc.root, name), path.join(loc.src, "spec", name), path.join(loc.src, name)]
      .find((f) => fs.existsSync(f));
    if (!file) continue;
    let row = num ? Number(num) - 1 : 0;
    const directive = !num && message.match(/\{\{[^}]*\}\}/);
    if (directive)
      row = Math.max(0, fs.readFileSync(file, "utf8").split("\n").findIndex((l) => l.includes(directive[0])));
    const severity = mark === "❌" ? vscode.DiagnosticSeverity.Error : vscode.DiagnosticSeverity.Warning;
    const list = found.get(file) || [];
    list.push(new vscode.Diagnostic(new vscode.Range(row, 0, row, 1000), message, severity));
    found.set(file, list);
  }
  for (const [file, list] of found) diagnostics.set(vscode.Uri.file(file), list);
}

function entityAt(document, row) {
  const lines = document.getText().split(/\r?\n/);
  let start = row, end = row + 1;
  while (start > 0 && !lines[start].startsWith("---")) start--;
  while (!(end >= lines.length) && !lines[end].startsWith("---")) end++;
  for (const l of lines.slice(start, end)) {
    const m = l.match(/^name:\s*["']?([\w-]+)/);
    if (m) return m[1];
  }
}

const theme = () => vscode.workspace.getConfiguration("bitloom").get("preview.theme") || "auto";

// из проводника и с вкладки команда получает uri файла, который может быть не открыт
async function openIfNeeded(uri) {
  if (uri?.fsPath && vscode.window.activeTextEditor?.document.uri.toString() !== uri.toString())
    await vscode.window.showTextDocument(uri);
}

async function setTheme(value, uri) {
  const cfg = vscode.workspace.getConfiguration("bitloom");
  const scope = cfg.inspect("preview.theme")?.workspaceValue === undefined
    ? vscode.ConfigurationTarget.Global : vscode.ConfigurationTarget.Workspace;
  await cfg.update("preview.theme", value, scope);
  if (previewPanel && (!uri || shown?.source.toString() === uri.toString())) await render();
  else await preview(uri);
}

async function preview(uri) {
  await openIfNeeded(uri);
  const editor = vscode.window.activeTextEditor;
  const loc = editor && locate(editor.document.uri);
  if (!loc) {
    // фокус в самом окне Preview: перерисовываем то, что уже открыто
    if (shown) return render();
    return vscode.window.showInformationMessage("Bitloom: open a file inside a project folder");
  }
  const { document } = editor;
  const name = document.languageId === "markdown" ? null : entityAt(document, editor.selection.active.line);
  if (document.isDirty) await document.save();
  await build(loc, document.uri);

  const target = document.languageId === "markdown"
    ? path.join(loc.out, loc.rel)
    : path.join(loc.gen, `${name || "index"}.md`);
  back = [];
  shown = { loc, source: document.uri, target };
  await render();
}

// > [!WARNING] и т.п. -> цитата с заголовком и иконкой
const ALERT_ICONS = {
  note: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.01"/>',
  tip: '<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.5 10.9V15h7v-1.1A6 6 0 0 0 12 3z"/>',
  important: '<path d="M4 4h16v12H10l-5 4v-4H4zM12 7v4M12 13.5v.01"/>',
  warning: '<path d="M12 4 2.5 20h19zM12 10v4M12 17v.01"/>',
  caution: '<path d="M8 3h8l5 5v8l-5 5H8l-5-5V8zM12 8v5M12 16v.01"/>',
};

function alerts(html) {
  const marker = /<blockquote([^>]*)>\s*<p([^>]*)>\s*\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(?:<br\s*\/?>)?\s*/gi;
  return html.replace(marker, (all, quote, para, type) => {
    const kind = type.toLowerCase();
    const cls = `markdown-alert markdown-alert-${kind}`;
    const attrs = /class="/.test(quote) ? quote.replace('class="', `class="${cls} `) : `${quote} class="${cls}"`;
    const icon = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ALERT_ICONS[kind]}</svg>`;
    const title = kind[0].toUpperCase() + kind.slice(1);
    return `<blockquote${attrs}><p class="markdown-alert-title">${icon}${title}</p><p${para}>`;
  }).replace(/<p[^>]*><\/p>/g, "");
}

// ---- синхронная прокрутка ----
// Исходник и собранный документ различаются (таблицы, include), поэтому опираемся
// на строки, которые есть в обоих ровно по одному разу, а между ними интерполируем.
function lineMap(source, built) {
  const a = source.split(/\r?\n/), b = built.split(/\r?\n/);
  const index = (lines) => {
    const seen = new Map();
    lines.forEach((l, i) => seen.set(l.trim(), seen.has(l.trim()) ? -1 : i));
    return seen;
  };
  const ia = index(a), ib = index(b);
  const pairs = [[0, 0]];
  a.forEach((l, i) => {
    const key = l.trim(), j = ib.get(key);
    if (key.length > 3 && ia.get(key) === i && j > pairs[pairs.length - 1][1] && i > 0) pairs.push([i, j]);
  });
  pairs.push([a.length, b.length]);
  return pairs;
}

function translate(pairs, x, from) {
  const to = 1 - from;
  let k = 1;
  while (k < pairs.length - 1 && pairs[k][from] < x) k++;
  const p = pairs[k - 1], q = pairs[k];
  const part = q[from] === p[from] ? 0 : Math.min(1, Math.max(0, (x - p[from]) / (q[from] - p[from])));
  return p[to] + part * (q[to] - p[to]);
}

// ---- переходы по ссылкам внутри Preview ----
let back = [];
const compiled = (s) => s.target === path.join(s.loc.out, s.loc.rel);
const inside = (dir, file) => !path.relative(dir, file).startsWith("..");

async function openLink(href) {
  if (!shown) return;
  if (/^(https?|mailto):/i.test(href)) return vscode.env.openExternal(vscode.Uri.parse(href));
  if (href === "bx:back") {
    const prev = back.pop();
    if (prev) await goTo(prev);
    return;
  }
  if (href === "bx:def") {
    const found = findDefinition(shown.source, path.basename(shown.target, ".md"), shown.at);
    if (found) await vscode.window.showTextDocument(vscode.Uri.file(found.file),
      { viewColumn: vscode.ViewColumn.One, selection: new vscode.Range(found.line, 0, found.line, 0) });
    return;
  }
  if (/^[a-z][\w+.-]+:/i.test(href)) return;          // прочие схемы (command: и т.п.) не выполняем

  const [link, hash] = href.split("#");
  const file = path.resolve(path.dirname(shown.target), decodeURIComponent(link.split("?")[0]));
  const { root } = shown.loc;
  if (!inside(root, file)) return;
  if (!fs.existsSync(file)) return vscode.window.showWarningMessage(`Bitloom: broken link ${href}`);
  if (!file.endsWith(".md")) return vscode.commands.executeCommand("vscode.open", vscode.Uri.file(file));

  const anchor = hash && decodeURIComponent(hash);
  const cfg = config(shown.source);
  const source = path.join(root, cfg.get("srcDir"), path.relative(path.join(root, cfg.get("outDir")), file));
  const loc = !inside(path.join(shown.loc.out, "gen"), file) && path.basename(path.dirname(file)) !== "gen"
    && fs.existsSync(source) && locate(vscode.Uri.file(source));
  back.push(shown);
  await goTo(loc ? { loc, source: vscode.Uri.file(source), target: file, anchor }
                 : { ...shown, target: file, anchor, at: anchor });
}

// показать страницу; для собранного документа открыть рядом и его исходник
async function goTo(page) {
  shown = page;
  if (compiled(page)) {
    const column = vscode.window.visibleTextEditors[0]?.viewColumn || vscode.ViewColumn.One;
    await vscode.window.showTextDocument(page.source, { viewColumn: column, preserveFocus: false });
  }
  await render();
}

// ---- имена сущностей: автодополнение и переход к определению ----
function yamlFiles(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return ["gen", "images"].includes(d.name) ? [] : yamlFiles(p);
    return /\.ya?ml$/.test(d.name) && d.name !== "bitloom.yaml" ? [p] : [];
  });
}

const textOf = (file) => vscode.workspace.textDocuments.find((d) => d.uri.fsPath === file)?.getText()
  ?? fs.readFileSync(file, "utf8");

// строки .md, где оставлен только YAML из блоков ```yaml bitloom (нумерация сохраняется)
function embedded(text) {
  let fence = null, ours = false, indent = 0;
  return text.split(/\r?\n/).map((line) => {
    const m = line.match(/^([ \t]*)(`{3,}|~{3,})[ \t]*(.*?)[ \t]*$/);
    if (!fence && m) {
      fence = m[2];
      indent = m[1].length;
      ours = /^ya?ml\s+(bitloom|bitloom)$/.test(m[3]);
      return ours ? "---" : "";
    }
    if (fence && m && !m[3] && m[2][0] === fence[0] && m[2].length >= fence.length) {
      fence = null;
      ours = false;
      return "";
    }
    return ours ? line.slice(indent) : "";
  });
}

function entities(uri) {
  const loc = locate(uri);
  if (!loc) return [];
  const files = new Set(yamlFiles(loc.src));
  // сам документ и всё, что он подключает через require и include (в том числе вне проекта)
  const queue = [uri.fsPath], seen = new Set();
  while (queue.length) {
    const self = queue.pop();
    if (seen.has(self)) continue;
    seen.add(self);
    if (/\.(ya?ml|md)$/.test(self)) files.add(self);
    for (const m of textOf(self).matchAll(/\{\{\s*(?:require|include)\s*:\s*([^{}]+?\.(?:ya?ml|md))\s*\}\}/g)) {
      const file = [path.dirname(self), loc.src, path.join(loc.src, "spec")]
        .map((d) => path.resolve(d, m[1])).find((f) => fs.existsSync(f));
      if (file) queue.push(file);
    }
  }
  const list = [];
  for (const file of files) {
    const lines = file.endsWith(".md") ? embedded(textOf(file)) : textOf(file).split(/\r?\n/);
    let start = 0;
    for (let i = 0; i <= lines.length; i++) {
      if (i < lines.length && !lines[i].startsWith("---")) continue;
      const block = lines.slice(start, i);
      const get = (key) => block.map((l) => l.match(new RegExp(`^${key}:\\s*["']?([^"'#]+)`))).find(Boolean)?.[1].trim();
      const name = get("name");
      if (name) list.push({ name, kind: get("kind"), title: get("title"), file, lines,
        line: start + block.findIndex((l) => l.startsWith("name:")), start, end: i });
      start = i + 1;
    }
  }
  return list;
}

// id якорей из собранной таблицы: поля, коды, регистры, константы
function anchors(loc, name) {
  const table = path.join(loc.gen, `${name}.md`);
  if (!fs.existsSync(table)) return [];
  return [...fs.readFileSync(table, "utf8").matchAll(/\x3ca id="([^"]+)"/g)].map((m) => m[1]);
}

function findDefinition(uri, name, field) {
  const all = entities(uri);
  let e = all.find((x) => x.name === name);
  if (!e) {                                     // имя константы внутри сущности const
    field = name;
    const loc = locate(uri);
    e = all.find((x) => x.kind === "const" && anchors(loc, x.name).includes(name));
  }
  if (!e) return;
  let line = e.line;
  if (field) {
    const word = field.replace(/[^\w-]/g, ".");
    for (const re of [`name:\\s*["']?${word}(?![\\w-])`, `^\\s*["']?${word}["']?\\s*:`, `(?<![\\w-])${word}(?![\\w-])`]) {
      const i = e.lines.findIndex((l, n) => n >= e.start && n < e.end && n !== e.line && new RegExp(re).test(l));
      if (i >= 0) { line = i; break; }
    }
  }
  return { file: e.file, line };
}

const USES = [
  /\{\{\s*(?:figure|table|auto|ref|const)\s*:\s*([\w-]+)(?:\.([\w-]+))?[^{}]*\}\}/g,
  /gen\/([\w-]+?)(?:-table)?\.(?:svg|md)(?:#([\w-]+))?/g,
  /\b(?:enum|ref|extends|pins):\s*["']?([\w-]+)/g,
];

function definition(document, position) {
  const line = document.lineAt(position.line).text;
  for (const pattern of USES) {
    for (const m of line.matchAll(pattern)) {
      if (position.character < m.index || position.character > m.index + m[0].length) continue;
      const found = findDefinition(document.uri, m[1], m[2]);
      if (found) return new vscode.Location(vscode.Uri.file(found.file), new vscode.Position(found.line, 0));
    }
  }
}

const DIRECTIVES = ["figure", "table", "auto", "ref", "const", "include", "require"];
const NO_DIAGRAM = ["enum", "const"], NO_TABLE = ["timing"];
const YAML_KEYS = { enum: "enum", ref: "bitfield", extends: "bitfield", pins: "pins" };

function complete(document, position) {
  const loc = locate(document.uri);
  if (!loc) return;
  const before = document.lineAt(position.line).text.slice(0, position.character);
  const items = (typed, values) => values.map(([label, detail]) => {
    const item = new vscode.CompletionItem(label, vscode.CompletionItemKind.Reference);
    item.detail = detail;
    item.range = new vscode.Range(position.line, position.character - typed.length, position.line, position.character);
    return item;
  });
  const names = (filter) => entities(document.uri).filter(filter)
    .map((e) => [e.name, [e.kind, e.title].filter(Boolean).join(" · ")]);
  let m;
  if (document.languageId === "yaml" || embedded(document.getText())[position.line]) {
    m = before.match(/\b(enum|ref|extends|pins):\s*["']?([\w-]*)$/);
    return m && items(m[2], names((e) => e.kind === YAML_KEYS[m[1]]));
  }
  if ((m = before.match(/\{\{\s*ref\s*:\s*([\w-]+)\.([\w-]*)$/)))
    return items(m[2], anchors(loc, m[1]).map((a) => [a, m[1]]));
  if ((m = before.match(/\{\{\s*const\s*:\s*([\w-]*)$/)))
    return items(m[1], entities(document.uri).filter((e) => e.kind === "const")
      .flatMap((e) => anchors(loc, e.name).map((a) => [a, e.name])));
  if ((m = before.match(/\{\{\s*(figure|table|auto|ref)\s*:\s*([\w-]*)$/))) {
    const skip = { figure: NO_DIAGRAM, table: NO_TABLE }[m[1]] || [];
    return items(m[2], names((e) => !skip.includes(e.kind)));
  }
  if ((m = before.match(/(!?)\[[^\]]*\]\((?:\.\/)?gen\/([\w-]*)$/))) {
    const ext = m[1] ? ".svg" : ".md";
    return items(m[2], names((e) => !m[1] || !NO_DIAGRAM.includes(e.kind)).map(([n, d]) => [n + ext, d]));
  }
  if ((m = before.match(/(?<!\\)\{\{([a-z]*)$/))) return items(m[1], DIRECTIVES.map((d) => [d + ":", "bitloom"]));
}

// открытое окно Preview следует за активным .md
async function follow(editor) {
  if (!previewPanel || !editor || editor.document.languageId !== "markdown") return;
  const uri = editor.document.uri;
  const loc = locate(uri);
  if (!loc || uri.toString() === shown?.source.toString()) return;
  const target = path.join(loc.out, loc.rel);
  if (!fs.existsSync(target)) await build(loc, uri);
  // пока собирали, могли переключиться дальше; документ без результата не трогает окно
  if (vscode.window.activeTextEditor !== editor || !fs.existsSync(target)) return;
  back = [];
  shown = { loc, source: uri, target };
  await render();
}

const sourceEditor = () => shown && vscode.window.visibleTextEditors
  .find((e) => e.document.uri.toString() === shown.source.toString());

// выполняется внутри webview
const SCROLL_SCRIPT = `
const api = acquireVsCodeApi();
let mute = 0, current = Number(document.body.dataset.line);
function points() {
  const list = [[0, 0]];
  for (const el of document.querySelectorAll("[data-bx-line]")) {
    const line = Number(el.dataset.bxLine), y = el.getBoundingClientRect().top + scrollY;
    if (line > list[list.length - 1][0] && y >= list[list.length - 1][1]) list.push([line, y]);
  }
  list.push([Math.max(Number(document.body.dataset.lines), list[list.length - 1][0] + 1), document.body.scrollHeight]);
  return list;
}
function interpolate(list, x, from) {
  let k = 1;
  while (k < list.length - 1 && list[k][from] < x) k++;
  const p = list[k - 1], q = list[k], to = 1 - from;
  return p[to] + (q[from] === p[from] ? 0 : (x - p[from]) / (q[from] - p[from])) * (q[to] - p[to]);
}
function show(line) {
  if (line < 0) return;
  current = line;
  mute = Date.now() + 200;
  scrollTo(0, interpolate(points(), line, 0));
}
addEventListener("message", (e) => show(e.data.line));
function jump(id) {
  const el = document.getElementById(id) || document.getElementsByName(id)[0];
  if (!el) return false;
  mute = Date.now() + 200;
  el.scrollIntoView();
  return true;
}
addEventListener("load", () => {
  if (!jump(document.body.dataset.anchor)) show(current);
});
document.addEventListener("click", (e) => {
  const link = e.target.closest("a[href]");
  if (!link) return;
  e.preventDefault();
  e.stopPropagation();
  const href = link.getAttribute("href");
  if (href.startsWith("#")) jump(decodeURIComponent(href.slice(1)));
  else api.postMessage({ open: href });
}, true);
addEventListener("scroll", () => {
  if (Date.now() < mute) return;
  current = interpolate(points(), scrollY, 1);
  api.postMessage({ line: current });
});
`;

// рисунок, подпись и примечание — один центрированный блок
function figures(html) {
  const re = /<p[^>]*>(?:(?!<\/p>)[\s\S])*?<img\b[^>]*>\s*<\/p>\s*<p[^>]*><em[^>]*>(?:Figure|Рис\.) (?:(?!<\/p>)[\s\S])*<\/em><\/p>(?:\s*<p[^>]*><sub[^>]*>(?:(?!<\/p>)[\s\S])*<\/sub><\/p>)?/g;
  return html.replace(re, (block) => `<div class="fig">${block}</div>`);
}

// Показывает СОБРАННЫЙ документ из out/: там уже есть нумерация, ссылки и include
async function render() {
  if (!shown) return;
  const current = shown;
  const { loc, target } = current;
  if (!fs.existsSync(target))
    return vscode.window.showWarningMessage("Bitloom: nothing to preview, see Problems and Output → Bitloom");

  if (!previewPanel) {
    previewPanel = vscode.window.createWebviewPanel(
      "bitloomPreview",
      "Bitloom Preview",
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
      { enableScripts: true, localResourceRoots: [vscode.Uri.file(loc.root), vscode.Uri.file(__dirname)] }
    );
    previewPanel.onDidDispose(() => { previewPanel = null; });
    previewPanel.webview.onDidReceiveMessage(({ line, open }) => {
      if (open) return openLink(open);
      const editor = sourceEditor();
      if (!editor || !shown.map) return;
      const row = Math.max(0, Math.min(editor.document.lineCount - 1, Math.round(translate(shown.map, line, 1))));
      shown.muteUntil = Date.now() + 200;   // чтобы прокрутка не вернулась эхом обратно
      editor.revealRange(new vscode.Range(row, 0, row, 0), vscode.TextEditorRevealType.AtTop);
    });
  }
  const { webview } = previewPanel;
  const text = fs.readFileSync(target, "utf8");
  const rendered = await vscode.commands.executeCommand("markdown.api.render", text);
  if (shown !== current || !previewPanel) return;   // пока рендерили, окно переключили или закрыли
  const editor = sourceEditor();
  // для предпросмотра сущности из YAML синхронизировать нечего
  shown.map = editor && editor.document.languageId === "markdown" && compiled(shown) ? lineMap(editor.document.getText(), text) : null;
  const top = shown.map && editor.visibleRanges[0];
  const line = top ? translate(shown.map, top.start.line, 0) : -1;
  const nonce = require("crypto").randomBytes(16).toString("hex");

  // относительные пути картинок -> адреса webview; ?v= сбрасывает кэш после пересборки
  const body = figures(alerts(rendered)).replace(/(<img\b[^>]*?\ssrc=")([^"]+)(")/g, (all, head, src, tail) => {
    if (/^(https?:|data:|vscode-)/.test(src)) return all;
    const file = path.resolve(path.dirname(target), decodeURIComponent(src.split(/[?#]/)[0]));
    if (!fs.existsSync(file)) return all;
    return `${head}${webview.asWebviewUri(vscode.Uri.file(file))}?v=${fs.statSync(file).mtimeMs}${tail}`;
  });
  const anchor = current.anchor || "";
  current.anchor = undefined;                   // прыгаем к якорю один раз
  const inGen = path.basename(path.dirname(target)) === "gen";
  const nav = [back.length ? '\x3ca href="bx:back">← Назад\x3c/a>' : "",
    inGen ? '\x3ca href="bx:def">Открыть в YAML\x3c/a>' : ""].filter(Boolean).join(" · ");
  // сборка не прошла: в out/ лежит прошлая версия, об этом надо сказать
  const stale = compiled(current) && fs.existsSync(current.source.fsPath)
    && fs.statSync(current.source.fsPath).mtimeMs > fs.statSync(target).mtimeMs;
  const warning = stale
    ? '\x3cblockquote class="markdown-alert markdown-alert-caution">Показана прошлая сборка: исходник новее. Ошибки смотрите на панели Problems.\x3c/blockquote>' : "";
  const cssUri = webview.asWebviewUri(vscode.Uri.file(path.join(__dirname, "preview.css")));

  previewPanel.title = `Preview: ${path.basename(target)}`;
  webview.html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} https: data:; font-src ${webview.cspSource} data:; style-src ${webview.cspSource} 'unsafe-inline'; script-src 'nonce-${nonce}';">
<link rel="stylesheet" href="${cssUri}">
</head>
<body class="bx-${theme()}" data-line="${line}" data-lines="${text.split("\n").length}" data-anchor="${anchor.replace(/[&"<>]/g, "")}">
<div class="markdown-body">${warning}${nav ? `<p>${nav}</p>` : ""}${body}</div>
<script nonce="${nonce}">${SCROLL_SCRIPT}</script>
</body>
</html>`;
}

const REFERENCES = [
  [/\{\{\s*(figure|table|auto|ref)\s*:\s*([\w-]+)[^{}]*\}\}/g, (m) => [m[2], m[1]]],
  [/!\[[^\]]*\]\((?:\.\/)?gen\/([\w-]+)\.svg\)/g, (m) => [m[1], "figure"]],
  [/\[(?:include|insert)\]\((?:\.\/)?gen\/([\w-]+?)(?:-table)?\.(md|svg)\)/g,
    (m) => [m[1], m[2] === "svg" ? "figure" : "table"]],
  [/^name:\s*["']?([\w-]+)/g, (m) => [m[1], "auto"]],
];

function hover(document, position) {
  const loc = locate(document.uri);
  if (!loc) return;
  const line = document.lineAt(position.line).text;
  for (const [pattern, parse] of REFERENCES) {
    for (const m of line.matchAll(pattern)) {
      if (!(position.character >= m.index) || position.character > m.index + m[0].length) continue;
      const [name, what] = parse(m);
      const svg = path.join(loc.gen, `${name}.svg`), table = path.join(loc.gen, `${name}.md`);
      const parts = [];
      const picture = what !== "table" && fs.existsSync(svg);
      if (picture) parts.push(`![${name}](${vscode.Uri.file(svg)}|width=600)`);
      if (fs.existsSync(table) && (what !== "figure" || !picture))
        parts.push(fs.readFileSync(table, "utf8").replace(/\x3ca id="[^"]*"\x3e\x3c\/a\x3e/g, "")
          .replace(/!\[[^\]]*\]\([^)]*\.svg\)/g, ""));
      if (!parts.join("").trim()) parts.push(`\`${name}\` is not built yet: save the file or run Bitloom: Preview`);
      const text = new vscode.MarkdownString(parts.join("\n\n"));
      text.baseUri = vscode.Uri.file(loc.gen + path.sep);
      return new vscode.Hover(text, new vscode.Range(position.line, m.index, position.line, m.index + m[0].length));
    }
  }
}

function renderDirective(loc, name, what, md) {
  const svg = path.join(loc.gen, `${name}.svg`);
  const table = path.join(loc.gen, `${name}.md`);
  const html = [];

  const hasSvg = what !== "table" && fs.existsSync(svg);
  if (hasSvg) {
    const b64 = fs.readFileSync(svg).toString("base64");
    html.push(`\x3cp\x3e\x3cimg src="data:image/svg+xml;base64,${b64}" alt="${name}" style="max-width: 100%;"\x3e\x3c/p\x3e`);
  }

  if (fs.existsSync(table) && (what !== "figure" || !hasSvg)) {
    let rawMd = fs.readFileSync(table, "utf8")
      .replace(/\x3ca id="[^"]*"\x3e\x3c\/a\x3e/g, "")
      .replace(/!\[([^\]]*)\]\(([^)]*\.svg)\)/g, (m, alt, src) => {
        const p = path.resolve(path.dirname(table), src);
        if (!fs.existsSync(p)) return "";
        const b64 = fs.readFileSync(p).toString("base64");
        return `![${alt}](data:image/svg+xml;base64,${b64})`;
      });
    if (rawMd.trim()) {
      html.push(md.render(rawMd));
    }
  }

  if (!html.length) {
    return `\x3cdiv style="padding: 6px 10px; border-left: 3px solid #cca700; opacity: 0.85;"\x3e\x3ccode\x3e${name}\x3c/code\x3e не собран — сохраните файл (Ctrl+S)\x3c/div\x3e`;
  }

  return html.join("\n").replace(/<p>\s*<\/p>/g, "").replace(/^\s*\.\s*$/gm, "");
}

function activate(context) {
  output = vscode.window.createOutputChannel("Bitloom");
  diagnostics = vscode.languages.createDiagnosticCollection("bitloom");

  context.subscriptions.push(
    output,
    diagnostics,

    vscode.commands.registerCommand("bitloom.preview", preview),
    vscode.commands.registerCommand("bitloom.previewLight", (uri) => setTheme("light", uri)),
    vscode.commands.registerCommand("bitloom.previewDark", (uri) => setTheme("dark", uri)),
    vscode.commands.registerCommand("bitloom.previewAuto", (uri) => setTheme("auto", uri)),

    vscode.window.onDidChangeActiveTextEditor(follow),
    vscode.languages.registerDefinitionProvider(
      [{ language: "markdown" }, { language: "yaml" }], { provideDefinition: definition }),
    vscode.languages.registerCompletionItemProvider(
      [{ language: "markdown" }, { language: "yaml" }], { provideCompletionItems: complete }, ":", ".", "{", "/"),

    vscode.window.onDidChangeTextEditorVisibleRanges(({ textEditor, visibleRanges }) => {
      if (!previewPanel || !shown?.map || !visibleRanges.length) return;
      if (textEditor.document.uri.toString() !== shown.source.toString()) return;
      if (Date.now() < (shown.muteUntil || 0)) return;
      previewPanel.webview.postMessage({ line: translate(shown.map, visibleRanges[0].start.line, 0) });
    }),

    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("bitloom.preview.theme") && previewPanel) return render();
    }),

    vscode.languages.registerHoverProvider(
      [{ language: "markdown" }, { language: "yaml" }],
      { provideHover: hover }
    ),

    vscode.workspace.onDidSaveTextDocument(async (document) => {
      const loc = locate(document.uri);
      if (!loc || !config(document.uri).get("buildOnSave")) return;
      if (!["markdown", "yaml"].includes(document.languageId)) return;
      if (!fs.existsSync(path.join(loc.root, "Makefile"))) return;

      await build(loc, document.uri);
      if (previewPanel) await render();
    })
  );

  return {
    extendMarkdownIt(md) {
      // номер строки на каждом блоке — по нему webview выставляет прокрутку
      md.core.ruler.push("bitloom_lines", (state) => {
        for (const t of state.tokens) if (t.map && t.nesting !== -1) t.attrSet("data-bx-line", String(t.map[0]));
      });
      const defaultRender =
        md.renderer.rules.text ||
        ((tokens, idx, options, env, self) =>
          self.renderToken(tokens, idx, options));

      md.renderer.rules.text = (tokens, idx, options, env, self) => {
        const text = tokens[idx].content;
        if (!text.includes("{{")) {
          return defaultRender(tokens, idx, options, env, self);
        }

        let loc =
          locate(env && env.currentDocument) ||
          locate(
            vscode.window.activeTextEditor &&
              vscode.window.activeTextEditor.document.uri
          );

        if (!loc) {
          for (const doc of vscode.workspace.textDocuments) {
            if (doc.languageId === "markdown") {
              loc = locate(doc.uri);
              if (loc) break;
            }
          }
        }

        if (!loc) {
          return defaultRender(tokens, idx, options, env, self);
        }

        const re = /\{\{\s*(figure|table|auto|ref)\s*:\s*([\w-]+)[^{}]*\}\}/g;
        const matches = [...text.matchAll(re)];
        if (!matches.length) {
          return defaultRender(tokens, idx, options, env, self);
        }

        let last = 0;
        let out = "";

        for (const m of matches) {
          out += md.utils.escapeHtml(text.slice(last, m.index));
          out += renderDirective(loc, m[2], m[1], md);
          last = m.index + m[0].length;
        }

        out += md.utils.escapeHtml(text.slice(last));
        return out;
      };

      return md;
    }
  };
}

module.exports = { activate };