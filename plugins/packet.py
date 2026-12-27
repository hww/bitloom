"""kind: packet — структура пакета по байтам и словам."""

KEYS = ["name", "size", "value", "enum", "ref", "description", "covers"]
ROW, ROW_H, LEFT = 512, 46, 110

HELP = """kind: packet
name: NAME
title: "Command"
unit: 8            # бит в строке: 8 | 16 | 32
order: msb         # msb | lsb — порядок байт в многобайтовых полях
fields:
  - {name: SOF,  size: 8, value: 0xA5}
  - {name: LEN,  size: 16}
  - {name: DATA, size: LEN}          # длина в байтах из поля LEN; "*" — до конца пакета
  - {name: CRC,  size: 8, covers: [LEN, DATA]}"""


def offset(bits, extra):
    """Смещение в байтах: '4', '3.2' (байт.бит) или '4+LEN'."""
    byte, bit = divmod(bits, 8)
    text = f"{byte}.{bit}" if bit else str(byte)
    return "+".join([text] + extra)


def register(api):
    def validate(spec, P):
        where = api.W_(spec)
        api.check_keys(spec, api.BASE_KEYS + ["unit", "order", "fields"], where, P)
        unit = spec.get("unit", 8)
        if unit not in (8, 16, 32):
            P.diag.err(where, "'unit' must be 8 | 16 | 32")
            unit = 8
        if spec.get("order", "msb") not in ("msb", "lsb"):
            P.diag.err(where, "'order' must be msb | lsb")
        fields, seen, bits, extra = [], {}, 0, []
        for i, f in enumerate(api.as_list(spec.get("fields"))):
            if not isinstance(f, dict) or "name" not in f or "size" not in f:
                P.diag.err(where, f"field #{i + 1} needs 'name' and 'size': {f!r}")
                continue
            name = str(f["name"])
            at = f"{where}: field '{name}'"
            api.check_keys(f, KEYS, at, P)
            if name in seen:
                P.diag.err(at, "duplicate field name")
            size = api.as_int(f["size"])
            var = None
            if size is None:
                var = str(f["size"])
                if var != "*" and seen.get(var) is None:
                    P.diag.err(at, f"size '{var}' must be a number of bits, '*' or an earlier fixed field")
                if bits % 8:
                    P.diag.err(at, "variable-length field must start on a byte boundary")
            elif size <= 0:
                P.diag.err(at, "'size' must be positive")
                continue
            item = dict(f, name=name, bits=size, var=var, pos=bits, extra=list(extra), offset=offset(bits, extra))
            check_value(item, at, P)
            for c in api.as_list(f.get("covers")):
                if str(c) not in seen:
                    P.diag.err(at, f"covers: '{c}' is not an earlier field")
            fields.append(item)
            seen[name] = size
            if var:
                extra.append(name if var == "*" else var)
            else:
                bits += size
        if not fields:
            P.diag.err(where, "'fields' must be a non-empty list")
        spec["_unit"], spec["_fields"] = unit, fields

    def check_value(f, at, P):
        enum, ref, value = f.get("enum"), f.get("ref"), f.get("value")
        for key, name, kind in (("enum", enum, "enum"), ("ref", ref, "bitfield")):
            if name is None:
                continue
            other = P.REG.get(str(name))
            if not other or other["kind"] != kind:
                P.diag.err(at, f"{key}: '{name}' is not a '{kind}' entity")
            elif f["bits"] and api.as_int(other.get("width")):
                width = api.as_int(other["width"])
                if (kind == "bitfield" and width != f["bits"]) or width > f["bits"]:
                    P.diag.err(at, f"{key} '{name}' is {width} bits wide, field is {f['bits']}")
        if value is None:
            return
        number = api.as_int(value)
        if number is None and enum in P.REG:
            found = [lo for lo, hi, nm in P.REG[enum].get("_ranges", []) if str(nm) == str(value)]
            number = found[0] if found else None
        if number is None:
            P.diag.err(at, f"value '{value}' is neither a number nor a name from enum")
        elif f["bits"] and not 0 <= number < (1 << f["bits"]):
            P.diag.err(at, f"value {value} does not fit {f['bits']} bits")
        f["number"] = number

    def layout(spec):
        """Разложить поля по строкам: (строка, первый бит, ширина, поле, подпись)."""
        unit, msb = spec["_unit"], spec.get("order", "msb") == "msb"
        cells, starts, row, col = [], [], 0, 0
        for f in spec["_fields"]:
            if col == 0:
                starts.append(f["offset"])
            if f["var"]:
                size = "до конца" if f["var"] == "*" else f"{f['var']} байт"
                cells.append((row, col, unit - col, f, f"{f['name']} · {size}"))
                row, col = row + 1, 0
                continue
            left, done = f["bits"], 0
            while left:
                if col == 0 and len(starts) <= row:
                    starts.append(offset(f["pos"] + done, f["extra"]))   # продолжение поля
                width = min(left, unit - col)
                label = f["name"]
                if width < f["bits"]:
                    lo = f["bits"] - done - width if msb else done
                    label += f" [{lo + width - 1}:{lo}]"
                cells.append((row, col, width, f, label))
                col, left, done = col + width, left - width, done + width
                if col == unit:
                    row, col = row + 1, 0
        return cells, starts, row + (1 if col else 0)

    def diagram(spec, P):
        cells, starts, rows = layout(spec)
        unit = spec["_unit"]
        bit_w, top = ROW / unit, 110
        svg = api.Svg()
        if unit == 8:
            for b in range(8):
                svg.text(LEFT + (b + 0.5) * bit_w, top - 8, str(7 - b), 11, mono=True, fill=api.GRAY_TXT)
        else:
            for b in range(unit // 8):
                svg.text(LEFT + (b * 8 + 4) * bit_w, top - 8, f"+{b}", 11, mono=True, fill=api.GRAY_TXT)
        svg.text(LEFT - 14, top - 8, "offset", 11, anchor="end", fill=api.GRAY_TXT)
        for r, start in enumerate(starts[:rows]):
            svg.text(LEFT - 14, top + r * ROW_H + ROW_H / 2 + 4, start, 12, anchor="end", mono=True)
        for r, col, width, f, label in cells:
            x, y, w = LEFT + col * bit_w, top + r * ROW_H, width * bit_w
            fixed = f.get("number") is not None
            fill = api.FILL_FIXED if fixed else api.FILL_B if f["var"] else api.FILL_A
            svg.rect(x, y, w, ROW_H, fill=fill, dash="6 4" if f["var"] else None)
            if fixed and f["bits"] == width:
                svg.fit_label(x + w / 2, y + ROW_H / 2 - 8, label, w, ROW_H / 2)
                svg.text(x + w / 2, y + ROW_H - 9, api.hexw(f["number"], f["bits"]), 11, mono=True)
            else:
                svg.fit_label(x + w / 2, y + ROW_H / 2, label, w, ROW_H)
        # скобки контрольных сумм справа
        x = LEFT + ROW + 14
        for f in spec["_fields"]:
            covered = [str(c) for c in api.as_list(f.get("covers"))]
            span = [r for r, _, _, other, _ in cells if other["name"] in covered]
            if not span:
                continue
            y1, y2 = top + min(span) * ROW_H + 3, top + (max(span) + 1) * ROW_H - 3
            svg.path(f"M {x} {y1} h 8 V {y2} h -8")
            svg.text(x + 22, (y1 + y2) / 2, f["name"], 12, rot=-90, bold=True)
            x += 34
        order = "MSB first" if spec.get("order", "msb") == "msb" else "LSB first"
        return api.svg_doc(max(x, LEFT + ROW) + 32, top + rows * ROW_H + 24, spec.get("title", spec["name"]),
                           spec.get("subtitle", f"{unit} bits per row · {order}"), svg.inner())

    def table(spec, P):
        rows = []
        for f in spec["_fields"]:
            name = f["name"]
            size = ("rest" if f["var"] == "*" else f"{f['var']} bytes") if f["var"] else f"{f['bits']} bit"
            value = api.hexw(f["number"], f["bits"] or 8) if f.get("number") is not None else "—"
            text = [str(f["description"])] if f.get("description") else []
            text += [f"{{{{ref:{f[k]}}}}}" for k in ("enum", "ref") if f.get(k)]
            if f.get("covers"):
                text.append("covers " + ", ".join(map(str, api.as_list(f["covers"]))))
            rows.append([f"`{f['offset']}`", f'<a id="{api.anchor_id(name)}"></a>**{name}**', size, value,
                         " ".join(text) or "—"])
        return api.md_table(["Offset", "Field", "Size", "Value", "Description"], rows)

    api.register_kind("packet", validate=validate, diagram=diagram, table=table, order=1,
                      anchors=lambda spec: {f["name"] for f in spec.get("_fields", [])},
                      help=("Структура пакета: поля по байтам и словам.", HELP))
