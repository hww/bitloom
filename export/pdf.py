#!/usr/bin/env python3
"""Главы проекта (собранные .md / .org) -> один PDF: pandoc -> HTML -> печать в Chromium.

pdf.py --out out/demo --src src/demo -o out/demo/demo.pdf [--sort] [--toc|--no-toc] глава.md ...
"""
import argparse
import html
import os
import re
import shutil
import subprocess
import sys
import urllib.parse
from html.parser import HTMLParser
from pathlib import Path

CSS = """
@page { size: A4; margin: 16mm 15mm 18mm; }
body { font: 10pt/1.5 "Noto Sans", "DejaVu Sans", sans-serif; color: #1f1e1b; }
section { break-before: page; }
section:first-of-type.no-toc { break-before: auto; }
h1, h2, h3, h4 { line-height: 1.25; break-after: avoid; }
h1.doc-title { font-size: 20pt; margin: 0 0 .6em; padding-bottom: .3em; border-bottom: 1.5pt solid #c9c5ba; }
a { color: #9a4426; text-decoration: none; }
code { font-size: .9em; background: #f0eee6; border-radius: 3px; padding: 0 3px; }
pre { background: #f0eee6; border-radius: 6px; padding: 8px 10px; white-space: pre-wrap; }
pre code { padding: 0; }
table { border-collapse: collapse; width: 100%; margin: .6em 0 1.2em; font-size: 9pt; }
th, td { border-bottom: 1px solid #d8d5cc; padding: 3px 8px 3px 0; text-align: left; vertical-align: top; overflow-wrap: anywhere; }
tr, img, pre, blockquote { break-inside: avoid; }
thead { display: table-header-group; }
img { max-width: 100%; max-height: 240mm; }
.fig { text-align: center; break-inside: avoid; margin: 1.2em 0; } .fig p { margin: .3em 0; }
.fig em { font-style: normal; }
sub { font-size: 8.5pt; line-height: 1.4; vertical-align: baseline; color: #5f5c54; }
p:has(> strong:only-child) { break-after: avoid; margin-bottom: .2em; }
blockquote { margin: 0 0 1em; padding: 6px 12px; border-left: 3px solid #c9c5ba; background: #f6f4ee; }
.note, .tip, .important, .warning, .caution { margin: 0 0 1em; padding: 6px 12px; border-left: 3px solid var(--alert); background: #f6f4ee; break-inside: avoid; }
.note { --alert: #3b76c4; } .tip { --alert: #3d8a52; } .important { --alert: #8a5cc2; } .warning { --alert: #b07a10; } .caution { --alert: #c4453a; }
.title p { font-weight: bold; color: var(--alert); margin: 0; } div > p:last-child { margin-bottom: 0; }
nav.toc { margin: .5em 0 1.5em; }
nav.toc ul { list-style: none; padding-left: 0; margin: 0; }
nav.toc li { margin: .25em 0; }
nav.toc li.l1 { font-weight: 600; margin-top: .5em; }
nav.toc li.l2 { padding-left: 1.6em; font-size: .95em; font-weight: normal; }
math { font-family: "Cambria Math", "Latin Modern Math", "STIX Two Math", serif; font-size: 1.05em; }
"""
CAPTIONS = {"figure": r"Figure|Рис\.", "table": r"Table|Таблица"}
FIGURE = re.compile(r'<p>(?:(?!</p>).)*?<img\b[^>]*></p>\s*<p><em>(?:Figure|Рис\.) (?:(?!</p>).)*</em></p>(?:\s*<p><sub>(?:(?!</p>).)*</sub></p>)?', re.S)
INCLUDE = re.compile(r"\{\{\s*include\s*:\s*([^{}]+?)\s*\}\}|\[(?:include|insert)\]\(((?!gen/)[^)]+\.(?:md|org))\)")


def plain(fragment):
    return "".join(html.unescape(re.sub(r"<[^>]+>", "", fragment)).split())


def natural(path):
    first = path.stem.lower() not in ("index", "readme")
    return first, [int(p) if p.isdigit() else p for p in re.split(r"(\d+)", path.as_posix().lower())]


class HeadingExtractor(HTMLParser):
    """Единый сборщик заголовков h1/h2 для MD и ORG."""
    def __init__(self):
        super().__init__()
        self.section_ids = []
        self.headings = []
        self._cur = None

    def handle_starttag(self, tag, attrs):
        d = dict(attrs)
        if tag == "section":
            self.section_ids.append(d.get("id"))
        elif tag in ("h1", "h2") and self._cur is None:
            hid = d.get("id") or next((s for s in reversed(self.section_ids) if s), None)
            self._cur = {"level": int(tag[1]), "id": hid, "parts": []}

    def handle_endtag(self, tag):
        if tag == "section" and self.section_ids:
            self.section_ids.pop()
        elif tag in ("h1", "h2") and self._cur and self._cur["level"] == int(tag[1]):
            text = " ".join("".join(self._cur["parts"]).split())
            if text and self._cur["id"]:
                self.headings.append((self._cur["level"], self._cur["id"], text))
            self._cur = None

    def handle_data(self, data):
        if self._cur is not None:
            self._cur["parts"].append(data)


class Book:
    def __init__(self, out, pandoc):
        self.out, self.pandoc = out.resolve(), pandoc
        self.ids, self.entity_tables, self.problems = set(), {}, []
        for page in sorted((self.out / "gen").glob("*.md")):
            if page.stem != "index":
                for table in re.findall(r"<table.*?</table>", self.convert(page), re.S):
                    self.entity_tables.setdefault(plain(table), page.stem)

    def convert(self, path):
        is_org = path.suffix.lower() == ".org"
        fmt = "org" if is_org else "gfm"
        raw = path.read_text(encoding="utf-8")
        if is_org:
            m = re.search(r"^[ \t]*#\+TITLE:[ \t]*(.+)$", raw, re.M | re.I)
            if m and not re.search(r"^\*[ \t]+", raw, re.M):
                raw = re.sub(r"^[ \t]*#\+TITLE:[ \t]*.+\n?", "", raw, count=1, flags=re.M | re.I)
                raw = f"* {m.group(1).strip()}\n\n{raw}"
        r = subprocess.run([self.pandoc, "-f", fmt, "-t", "html", "--mathml", "--wrap=none"],
                           input=raw, capture_output=True, text=True, encoding="utf-8")
        if r.returncode:
            sys.exit(f"❌ pandoc {path}: {r.stderr.strip()}")
        return r.stdout
    def section(self, path, prefix):
        """HTML файла: уникальные id, пометки сущностей, картинки с путями от корня out/."""
        body = self.convert(path)

        def image(m):
            src = urllib.parse.unquote(m[2])
            if re.match(r"(https?|data):", src):
                return m[0]
            file = Path(os.path.normpath(path.parent / src))
            if not file.is_file():
                self.problems.append(f"❌ {path.relative_to(self.out)}: нет картинки {src}")
                return m[0]
            mark = ""
            if file.parent == self.out / "gen" and f"ent-{file.stem}" not in self.ids:
                self.ids.add(f"ent-{file.stem}")
                mark = f'<span id="ent-{file.stem}"></span>'
            return f'{mark}{m[1]}{urllib.parse.quote(os.path.relpath(file, self.out))}{m[3]}'

        def table(m):
            name = self.entity_tables.get(plain(m[0]))
            if not name:
                return m[0]
            mark = ""
            if f"ent-{name}" not in self.ids:
                self.ids.add(f"ent-{name}")
                mark = f'<span id="ent-{name}"></span>'

            def anchor(a):
                key = f"ent-{name}-{a[1]}"
                if key in self.ids:
                    return "<a></a>"
                self.ids.add(key)
                return f'<a id="{key}"></a>'

            return mark + re.sub(r'<a id="([^"]+)"></a>', anchor, m[0])

        body = re.sub(r'(<img\b[^>]*?\ssrc=")([^"]+)("[^>]*>)', image, body)
        body = re.sub(r"<table.*?</table>", table, body, flags=re.S)
        body = re.sub(r'(<(?!span id="ent-)[^>]*?\sid=")(?!ent-)([^"]+)(")', lambda m: f"{m[1]}{prefix}-{m[2]}{m[3]}", body)
        self.ids.update(re.findall(r'\sid="([^"]+)"', body))
        body = FIGURE.sub(lambda m: f'<div class="fig">{m[0]}</div>', body)
        return re.sub(r"<p>\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(?:<br ?/?>)?",
                      lambda m: f"<p><strong>{m[1].title()}.</strong> ", body)


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--src", type=Path, required=True)
    ap.add_argument("-o", "--output", type=Path, required=True)
    ap.add_argument("--title")
    ap.add_argument("--sort", action="store_true", help="упорядочить главы по именам")
    toc_grp = ap.add_mutually_exclusive_group()
    toc_grp.add_argument("--toc", action="store_true", help="принудительно добавить авто-оглавление")
    toc_grp.add_argument("--no-toc", action="store_true", help="не генерировать авто-оглавление")
    ap.add_argument("chapters", nargs="+", type=Path, help="пути относительно --src")
    a = ap.parse_args()

    pandoc = os.environ.get("PANDOC") or shutil.which("pandoc")
    if not pandoc:
        sys.exit("❌ не найден pandoc: sudo apt install pandoc")
    try:
        from playwright.sync_api import Error, sync_playwright
    except ImportError:
        sys.exit("❌ не найден playwright: pip install playwright && playwright install --with-deps chromium")

    included = {os.path.normpath(base / (m[1] or m[2]))
                for ext in ("*.md", "*.org")
                for f in a.src.rglob(ext) for m in INCLUDE.finditer(f.read_text(encoding="utf-8"))
                for base in (f.parent, a.src)}
    chapters = [c for c in a.chapters if os.path.normpath(a.src / c) not in included
                and not any(part.startswith("_") for part in c.parts)]
    if a.sort:
        chapters.sort(key=natural)

    book = Book(a.out, pandoc)
    order = {(book.out / c).resolve(): f"c{i}" for i, c in enumerate(chapters, 1)}
    parts = [(path, book.section(path, prefix), prefix) for path, prefix in order.items()]
    book.ids.update(order.values())

    def link(path, prefix):
        def one(m):
            href = html.unescape(m[1])
            if re.match(r"[a-z][\w+.-]*:", href, re.I):
                return m[0]
            file, _, anchor = href.partition("#")
            anchor = urllib.parse.unquote(anchor)
            if not file:
                key = anchor if anchor.startswith("ent-") else f"{prefix}-{anchor}"
                return f'href="#{key}"'
            target = Path(os.path.normpath(path.parent / urllib.parse.unquote(file)))
            if target.parent == book.out / "gen" and target.suffix in (".md", ".org"):
                key = f"ent-{target.stem}-{anchor}"
                if f"ent-{target.stem}" not in book.ids and target.stem not in appendix and target.is_file():
                    appendix.append(target.stem)
                return f'href="#{key}" data-fallback="ent-{target.stem}"'
            if target in order:
                return f'href="#{order[target] + ("-" + anchor if anchor else "")}"'
            book.problems.append(f"⚠️ {path.relative_to(book.out)}: ссылка {href} ведёт за пределы PDF")
            return ""
        return one

    appendix, linked = [], []
    for path, body, prefix in parts:
        linked.append(re.sub(r'href="([^"]*)"', link(path, prefix), body))
    extra, done = [], 0
    while done < len(appendix):
        name, done = appendix[done], done + 1
        page = book.out / "gen" / f"{name}.md"
        shown = f"ent-{name}" in book.ids
        body = book.section(page, "a")
        if not shown and f"ent-{name}" not in book.ids:
            book.ids.add(f"ent-{name}")
            body = f'<span id="ent-{name}"></span>' + body
        extra.append(re.sub(r'href="([^"]*)"', link(page, "a"), body))
    if extra:
        russian = re.search("[а-яё]", " ".join(linked), re.I)
        linked.append(f'<h1 id="appendix">{"Справочник" if russian else "Reference"}</h1>' + "".join(extra))

    has_index = any(p.stem.lower() in ("index", "readme") for p, _, _ in parts)
    show_toc = True if a.toc else (False if a.no_toc else not has_index)
    sec_cls = "" if show_toc else ' class="no-toc"'

    text = "".join(f'<section id="{f"c{i}" if i <= len(parts) else "app"}"{sec_cls}>{body}</section>'
                   for i, body in enumerate(linked, 1))

    def check(m):
        key, fallback = m[1], m[2]
        if key not in book.ids:
            key = fallback or key
        if key.rstrip("-") not in book.ids:
            book.problems.append(f"⚠️ ссылка #{key} никуда не ведёт")
        return f'href="#{key.rstrip("-")}"'

    text = re.sub(r'href="#([^"]*)"(?: data-fallback="([^"]*)")?', check, text)

    for kind, words in CAPTIONS.items():
        counter = iter(range(1, 100000))
        text = re.sub(rf"(<(?:em|strong)>(?:{words}) )\d+( —)", lambda m: f"{m[1]}{next(counter)}{m[2]}", text)

    parser = HeadingExtractor()
    parser.feed(text)

    raw_title = a.title
    if not raw_title and has_index and parser.headings:
        raw_title = parser.headings[0][2]
    if not raw_title and parser.headings:
        raw_title = parser.headings[0][2]
    title = html.escape(raw_title or a.out.name)

    toc_html = ""
    if show_toc and parser.headings:
        items_html = "".join(
            f'<li class="l{lvl}"><a href="#{hid}">{html.escape(htext)}</a></li>'
            for lvl, hid, htext in parser.headings
        )
        toc_html = f'<h1 class="doc-title">{title}</h1><nav class="toc"><ul>{items_html}</ul></nav>'

    page = (f'<!DOCTYPE html><html><head><meta charset="utf-8"><title>{title}</title><style>{CSS}</style></head>'
            f'<body>{toc_html}{text}</body></html>')
    source = book.out / f".{a.output.stem}.print.html"
    source.write_text(page, encoding="utf-8")

    for message in dict.fromkeys(book.problems):
        print("  " + message)
    if any(m.startswith("❌") for m in book.problems):
        return 1
    footer = '<div style="font-size:8px;width:100%;text-align:center"><span class="pageNumber"></span></div>'
    try:
        with sync_playwright() as p:
            browser = p.chromium.launch()
            tab = browser.new_page(java_script_enabled=False)
            tab.goto(source.as_uri(), wait_until="load")
            tab.pdf(path=str(a.output), prefer_css_page_size=True, outline=True, tagged=True,
                    display_header_footer=True, header_template="<span></span>", footer_template=footer)
            browser.close()
    except Error as e:
        sys.exit(f"❌ Chromium: {str(e).splitlines()[0]}\n   установка: playwright install --with-deps chromium")
    print(f"✅ {a.output}  (глав: {len(parts)}, в приложении: {len(extra)})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
