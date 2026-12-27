#!/usr/bin/env python3
"""C-заголовок из спецификации bitloom: c_header.py spec.yaml -o out.h [--require FILE]... [--deps FILE]

Только #define и комментарии /* */: подходит для C89, C++, SDCC и Z88DK.
"""
import argparse
import contextlib
import io
import os
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
import bitloom  # noqa: E402


def ident(*parts):
    name = "_".join(re.sub(r"\W+", "_", str(p), flags=re.A).strip("_") or "X" for p in parts).upper()
    return "_" + name if name[0].isdigit() else name


class Header:
    def __init__(self, P):
        self.P, self.lines, self.names = P, [], {}

    def comment(self, text):
        text = " ".join(str(text).replace("*/", "* /").split())
        self.lines.append(f"/* {text} */")

    def define(self, name, value, note=None, args=""):
        if name in self.names and self.names[name] != value:
            self.P.diag.err("header", f"имя {name} получается дважды с разными значениями")
        if name not in self.names:
            self.names[name] = value
            note = f"  /* {' '.join(str(note).replace('*/', '* /').split())} */" if note else ""
            self.lines.append(f"#define {name + args:<36} {value}{note}")

    def number(self, name, value, note=None, wide=False, hexa=0):
        """wide: на 16-битном int (Z80) маска 32-битного регистра обязана быть long."""
        suffix = "ul" if wide or value > 0xFFFF else "u"
        text = f"0x{value:0{hexa}X}" if hexa else str(abs(value))
        self.define(name, f"(-{abs(value)})" if value < 0 else text + suffix, note)


def enum_values(h, name):
    other = h.P.REG.get(str(name)) or {}
    return [(lo, str(nm)) for lo, hi, nm in other.get("_ranges", []) if lo == hi]


def fields(h, prefix, items, width):
    """_SHIFT, _MASK и готовые сдвинутые значения; регистр шире 32 бит делится на слова."""
    wide = width > 16
    digits = (min(width, 32) + 3) // 4
    for f in sorted(items, key=lambda f: f.lsb):
        if f.reserved:
            continue
        name = ident(prefix, f.name)
        words = range(f.lsb // 32, f.msb // 32 + 1)
        for i, word in enumerate(words):
            part = name + (("_LO", "_HI", "_X2", "_X3")[i] if len(words) > 1 else "")
            lo, hi = max(f.lsb, word * 32) % 32, min(f.msb, word * 32 + 31) % 32
            if width > 32:
                h.define(part + "_WORD", str(word))
            h.define(part + "_SHIFT", str(lo), f.desc if i == 0 else None)
            h.number(part + "_MASK", ((1 << (hi - lo + 1)) - 1) << lo, wide=wide, hexa=digits)
        if len(words) > 1:
            continue
        shift = f.lsb % 32
        if f.fixed is not None:
            h.number(name + "_FIXED", f.fixed << shift, wide=wide, hexa=digits)
        for value, entry in enum_values(h, f.enum):
            if value < (1 << f.nb):
                h.number(ident(name, entry), value << shift, wide=wide, hexa=digits)


def bitfield(h, name, s):
    width, items = s["_res"]
    fields(h, name, items, width)


def enum(h, name, s):
    for lo, hi, entry in s["_ranges"]:
        if lo == hi:
            h.number(ident(name, entry), lo)
        else:
            h.number(ident(name, entry, "MIN"), lo)
            h.number(ident(name, entry, "MAX"), hi)


def regmap(h, name, s):
    for r in s["_regs"]:
        h.number(ident(name, r.name, "OFFSET"), r.offset, r.desc, hexa=2)
        source = next((x for x in s.get("registers", []) if x.get("name") == r.name), {})
        if source.get("ref"):
            h.comment(f"{r.name}: поля см. {ident(source['ref'])}_*")
        else:
            fields(h, ident(name, r.name), r.fields, r.width)


def memmap(h, name, s):
    for r in s["_regions"]:
        wide = s["_aw"] > 16
        h.number(ident(name, r.name, "BASE"), r.start, r.purpose, wide, 4)
        h.number(ident(name, r.name, "END"), r.end, wide=wide, hexa=4)
        h.number(ident(name, r.name, "SIZE"), r.end - r.start + 1, wide=wide, hexa=4)


def const(h, name, s):
    for key, value, note in s["_items"]:
        number = bitloom.as_int(value)
        if number is not None:
            h.number(ident(key), number, note, hexa=4 if str(value).lower().startswith("0x") else 0)
        elif isinstance(value, float):
            h.define(ident(key), repr(value), note)
        else:
            text = str(value).replace("\\", "\\\\").replace('"', '\\"').replace("\n", "\\n")
            h.define(ident(key), f'"{text}"', note)


def encoding(h, name, s):
    width = s["_W"]
    for v in s["_vars"]:
        mask = match = 0
        for f in v.fields:
            if f.name in v.when:
                mask |= ((1 << f.nb) - 1) << f.lsb
                match |= f.fixed << f.lsb
        prefix = ident(name, v.name)
        fields(h, prefix, v.fields, width)
        if mask and width <= 32:
            h.number(prefix + "_MATCH_MASK", mask, wide=width > 16, hexa=(width + 3) // 4)
            h.number(prefix + "_MATCH", match, wide=width > 16, hexa=(width + 3) // 4)


def packet(h, name, s):
    """Смещения в байтах; после поля переменной длины смещение зависит от неё."""
    variable = []
    for f in s["_fields"]:
        prefix = ident(name, f["name"])
        byte, bit = divmod(f["pos"], 8)
        if variable:
            args = ", ".join(ident(v).lower() for v in variable)
            total = " + ".join(f"({ident(v).lower()})" for v in variable)
            h.define(prefix + "_OFFSET", f"({byte}u + {total})", args=f"({args})")
        else:
            h.number(prefix + "_OFFSET", byte, f.get("description"))
        if f["var"]:
            variable.append(f["name"] if f["var"] == "*" else f["var"])
            continue
        bits = f["bits"]
        if bit == 0 and bits % 8 == 0:
            h.number(prefix + "_SIZE", bits // 8)
        elif bit + bits <= 8:
            h.number(prefix + "_SHIFT", 8 - bit - bits)
            h.number(prefix + "_MASK", ((1 << bits) - 1) << (8 - bit - bits), hexa=2)
        else:
            h.comment(f"{f['name']}: {bits} бит с бита {f['pos']}, пересекает границу байта")
        if f.get("number") is not None:
            h.number(prefix + "_VALUE", f["number"], hexa=(bits + 3) // 4)
    total = sum(f["bits"] or 0 for f in s["_fields"])
    if not variable and total % 8 == 0:
        h.number(ident(name, "SIZE"), total // 8)
    h.comment("порядок байт: " + ("младший первым" if s.get("order") == "lsb" else "старший первым"))


WRITERS = {"bitfield": bitfield, "enum": enum, "regmap": regmap, "memmap": memmap,
           "const": const, "encoding": encoding, "packet": packet}


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("spec", type=Path)
    ap.add_argument("-o", "--output", type=Path, required=True)
    ap.add_argument("--require", action="append", default=[], metavar="FILE")
    ap.add_argument("--deps")
    a = ap.parse_args()

    P = bitloom.Project(a.spec.parent, cfg=False)
    files = bitloom.collect_requires(a.spec, P.diag)
    for extra in a.require:
        seen = {f.resolve() for f in files}
        files += [f for f in bitloom.collect_requires(Path(extra), P.diag) if f.resolve() not in seen]
    items = []
    with contextlib.redirect_stdout(io.StringIO()):     # ход отрисовки здесь не нужен
        for f in files:
            if f.suffix == ".py":
                bitloom.load_plugin(f.resolve())
        for f in files:
            if f.suffix in (".yaml", ".yml"):
                bitloom.load_spec_file(P, f, items)
        ok = not P.diag.errors and bitloom.compile_specs(P, items, lambda *_: None)

    h = Header(P)
    if ok:
        for s in items:                                  # только объявленное в самой спецификации, по порядку
            if s["_file"] != a.spec.name:
                continue
            name, writer = s["name"], WRITERS.get(s["kind"])
            h.lines.append("")
            h.comment(f"{name} ({s['kind']}): {s.get('title', name)}")
            if writer:
                writer(h, name, s)
            else:
                h.comment("этот вид в C не экспортируется")
    if P.diag.errors:          # предупреждения уже показала сборка документов
        P.diag.report()
        return 1

    guard = ident("BITLOOM", a.spec.stem, "H")
    text = "\n".join([f"/* Создано bitloom из {a.spec.name}. Не править руками. */",
                      f"#ifndef {guard}", f"#define {guard}", *h.lines, "", "#endif", ""])
    bitloom.write_if_changed(a.output, text, set())
    os.utime(a.output)
    if a.deps:
        bitloom.write_depfile(a.deps, a.output, files + [Path(__file__), Path(bitloom.__file__)])
    print(f"✅ {a.spec} -> {a.output}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
