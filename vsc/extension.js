const vscode = require("vscode");
const cp = require("child_process");
const fs = require("fs");
const path = require("path");

let output, diagnostics;
let queue = Promise.resolve();
let previewPanel = null;
let shown = null;   // { loc, source, target }: что сейчас в окне Preview

const config = (uri) => vscode.workspace.getConfiguration("buildex", uri);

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
          vscode.window.showErrorMessage("Buildex: make failed, see Output → Buildex");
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

const theme = () => vscode.workspace.getConfiguration("buildex").get("preview.theme") || "auto";

async function setTheme(value) {
  const cfg = vscode.workspace.getConfiguration("buildex");
  const scope = cfg.inspect("preview.theme")?.workspaceValue === undefined
    ? vscode.ConfigurationTarget.Global : vscode.ConfigurationTarget.Workspace;
  await cfg.update("preview.theme", value, scope);
  if (previewPanel) await render();
  else await preview();
}

async function preview() {
  const editor = vscode.window.activeTextEditor;
  const loc = editor && locate(editor.document.uri);
  if (!loc) {
    // фокус в самом окне Preview: перерисовываем то, что уже открыто
    if (shown) return render();
    return vscode.window.showInformationMessage("Buildex: open a file inside a project folder");
  }
  const { document } = editor;
  const name = document.languageId === "markdown" ? null : entityAt(document, editor.selection.active.line);
  if (document.isDirty) await document.save();
  await build(loc, document.uri);

  const target = document.languageId === "markdown"
    ? path.join(loc.out, loc.rel)
    : path.join(loc.gen, `${name || "index"}.md`);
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

// Показывает СОБРАННЫЙ документ из out/: там уже есть нумерация, ссылки и include
async function render() {
  if (!shown) return;
  const { loc, target } = shown;
  if (!fs.existsSync(target))
    return vscode.window.showWarningMessage("Buildex: nothing to preview, see Problems and Output → Buildex");

  if (!previewPanel) {
    previewPanel = vscode.window.createWebviewPanel(
      "buildexPreview",
      "Buildex Preview",
      { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
      { enableScripts: false, localResourceRoots: [vscode.Uri.file(loc.root)] }
    );
    previewPanel.onDidDispose(() => { previewPanel = null; });
  }
  const { webview } = previewPanel;
  const rendered = await vscode.commands.executeCommand("markdown.api.render", fs.readFileSync(target, "utf8"));

  // относительные пути картинок -> адреса webview; ?v= сбрасывает кэш после пересборки
  const body = alerts(rendered).replace(/(<img\b[^>]*?\ssrc=")([^"]+)(")/g, (all, head, src, tail) => {
    if (/^(https?:|data:|vscode-)/.test(src)) return all;
    const file = path.resolve(path.dirname(target), decodeURIComponent(src.split(/[?#]/)[0]));
    if (!fs.existsSync(file)) return all;
    return `${head}${webview.asWebviewUri(vscode.Uri.file(file))}?v=${fs.statSync(file).mtimeMs}${tail}`;
  });
  const css = fs.readFileSync(path.join(__dirname, "preview.css"), "utf8");

  previewPanel.title = `Preview: ${path.basename(target)}`;
  webview.html = `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${webview.cspSource} https: data:; style-src 'unsafe-inline';">
<style>${css}</style>
</head>
<body class="bx-${theme()}">
<div class="markdown-body">${body}</div>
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
      if (!parts.join("").trim()) parts.push(`\`${name}\` is not built yet: save the file or run Buildex: Preview`);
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
  output = vscode.window.createOutputChannel("Buildex");
  diagnostics = vscode.languages.createDiagnosticCollection("buildex");

  context.subscriptions.push(
    output,
    diagnostics,

    vscode.commands.registerCommand("buildex.preview", preview),
    vscode.commands.registerCommand("buildex.previewLight", () => setTheme("light")),
    vscode.commands.registerCommand("buildex.previewDark", () => setTheme("dark")),

    vscode.workspace.onDidChangeConfiguration((e) => {
      if (e.affectsConfiguration("buildex.preview.theme") && previewPanel) return render();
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