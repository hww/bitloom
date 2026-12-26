# BitLoom — Architecture Documentation Generator

You describe the essence (registers, bits, codes, state machines, memory maps, timings) in YAML. Diagrams (SVG) and tables (Markdown) are generated automatically and referenced from the text with `{{...}}` directives.

Requirements: Python 3, PyYAML (`pip install pyyaml`), and GNU Make for project builds.

## 1. Directory Structure

```text
Makefile
buildex.py
plugins/*.py                  global plugins
src/<project>/**/*.md         your text
src/<project>/spec/*.yaml     specifications (several documents per file, separated by ---)
src/<project>/images/         hand-made images
src/<project>/plugins/*.py    optional: project plugins
src/<project>/buildex.yaml    optional: lang: en | ru  ("Figure" / "Рис." captions)
out/<project>/                result: built .md, gen/, images/
```

A demo project showing most features is in `src/demo/`.

## 2. Usage

### Building with make

```sh
make -j4               # all projects
make demo              # one project
make -j4 -k            # keep going after errors
make clean             # remove the build results
```

The `Makefile` builds every `.md` file of a project, except those under `spec/`, `plugins/`, `gen/`, and `images/`. All `spec/*.yaml` files and plugins are made available to every document. To rely only on what documents declare themselves, run `make PRELUDE=`.

A document is rebuilt when one of its inputs changes. Stale files in `out/` are not removed automatically; use `make clean` after renaming or deleting things.

Generated files exist only in `out/`, so check diagrams and tables there rather than in the source preview.

### Building a single file

```sh
python3 buildex.py file doc.md -o out/doc.md [options]
```

The input may also be a `.yaml` specification: the result is a page with all the entities it declares.

| Option | Meaning |
|---|---|
| `-o FILE` | output document (required) |
| `-I DIR` | where to look for `require` and `include` (repeatable) |
| `--gen DIR` | where to put diagrams and tables (default: `gen/` next to the output) |
| `--require FILE` | a dependency not declared in the document (repeatable) |
| `--lang en\|ru` | caption language (default: `en`) |
| `--deps FILE` | write a dependency file for make |

In this mode `buildex.yaml` is not read and plugins are not loaded automatically: use `--lang`, and `--require` or `{{require:...}}`.

### Reference commands

```sh
python3 buildex.py kinds              # list entity kinds
python3 buildex.py explain bitfield   # schema and example
python3 buildex.py new fsm ctl        # YAML boilerplate (to stdout)
```

## 3. Dependencies

A file can declare what it needs:

```markdown
{{require:hw/regs.yaml}}
```

```yaml
# {{require:common.yaml}}
```

A dependency is a specification (`.yaml`) or a plugin (`.py`). Paths are searched next to the declaring file first, then in the `-I` directories. The directive does not appear in the output.

## 4. Markdown Directives

| Directive | Result |
|---|---|
| `{{auto:NAME}}` | diagram and table |
| `{{figure:NAME}}` | diagram with a "Figure N — …" caption |
| `{{table:NAME}}` | table with a "Table N — …" caption |
| `{{ref:NAME}}`, `{{ref:NAME.FIELD}}` | link to an entity, or to a field, code, register, or state |
| `{{const:NAME}}` | constant value |
| `{{include:file.md}}` | include another `.md` file |
| `{{require:path}}` | declare a dependency |

To write a directive literally, escape it with a backslash: `\{{auto:NAME}}`. This also applies inside code blocks. Figure and table numbering is automatic and scoped per file.

You can also use ordinary image links:

```markdown
![INSTRUCTION · 32 BIT](gen/insn.svg)
![diagram](images/board.png)
```

A `gen/NAME.svg` link is validated and gets a numbered caption. If the text right after the image starts with `*`, it is treated as a manual caption and nothing is added. The older forms `[include](gen/x-table.md)` and `[include](gen/x.svg)` still work.

## 5. Entities

| Kind | What it describes | Default views |
|---|---|---|
| `bitfield` | register or word made of fields | diagram, table |
| `enum` | lookup table of codes (arbitrary columns) | table |
| `encoding` | family of word formats (common fields and variants) | diagram, table |
| `regmap` | registers at offsets | table (diagram via `view:`) |
| `memmap` | address space | diagram, table |
| `timing` | timing diagram | diagram |
| `fsm` | finite state machine | diagram, table |
| `pins` | pinout: symbol block and table | diagram, table |
| `const` | named constants | table |
| `connector` | physical connector layout (plugin) | diagram, table |

Use `view: [diagram, table]` only to override the defaults.

### Fields in bitfield, encoding, and regmap

```yaml
- {name: OP,  bits: [31, 28], enum: alu_ops, access: rw, reset: 0, description: "..."}
- {name: F,   bit: 18}
- {name: RSV, bits: [17, 0], reserved: true}    # hatched
- {name: J,   bit: 30, value: 1}                # constant, shown as "J / 1"
- {name: REG, bits: [7, 4], overlay: true}      # alternative meaning of the same bits
```

The `msb: 31, lsb: 24` form is also accepted.

### Reuse

- `enum: alu_ops` on a field links the field to the codes and checks them against the width.
- `extends: base` with `fixed: {J: 0}` inherits fields.
- In `encoding`, shared fields are defined once under `common`, and each variant has a `when:` selector. A variant can override a common field by name or use a bitfield via `ref:`.
- `regmap` registers can use `ref: bitfield_name` or inline fields.

### Connectors

A connector adds geometry to an existing `pins` entity. Each pin needs `pin: N` (a list for a bus: `pin: [3, 4, 5, 6]`).
