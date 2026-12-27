"""kind: sequence — обмен пакетами между участниками."""

FRAMES = ("alt", "opt", "loop")
MESSAGE_KEYS = ["from", "to", "label", "packet", "note", "reply", "lost"]
TOP, LEFT = 90, 40

HELP = """kind: sequence
name: NAME
title: "Exchange"
actors: [CPU, DEVICE]
steps:
  - {from: CPU, to: DEVICE, label: "command"}        # packet: ИМЯ — ссылка на kind: packet
  - {from: DEVICE, to: CPU, label: "status", reply: true}
  - {delay: "timeout 10 ms"}
  - {note: "text", over: [CPU, DEVICE]}
  - loop: "while busy"
    steps: [{from: CPU, to: DEVICE, label: "poll"}]
  - alt: "status == OK"
    steps: [{from: CPU, to: CPU, label: "done"}]
    else:  [{from: CPU, to: DEVICE, label: "retry", lost: true}]"""


def register(api):
    def validate(spec, P):
        where = api.W_(spec)
        api.check_keys(spec, api.BASE_KEYS + ["actors", "steps"], where, P)
        actors = []
        for a in api.as_list(spec.get("actors")):
            a = a if isinstance(a, dict) else {"name": a}
            api.check_keys(a, ["name", "title"], where, P)
            actors.append((str(a.get("name")), str(a.get("title", a.get("name")))))
        names = [a for a, _ in actors]
        if len(names) < 1 or len(set(names)) != len(names):
            P.diag.err(where, "'actors' must be a non-empty list of unique names")

        def actor(name, at):
            if str(name) not in names:
                close = api.difflib.get_close_matches(str(name), names, n=1)
                P.diag.err(at, f"unknown actor '{name}'" + (f" — did you mean '{close[0]}'?" if close else ""))

        def walk(steps, path):
            for i, s in enumerate(api.as_list(steps), 1):
                at = f"{where}: step {path}{i}"
                if not isinstance(s, dict):
                    P.diag.err(at, f"not a mapping: {s!r}")
                    continue
                frame = next((k for k in FRAMES if k in s), None)
                if frame:
                    api.check_keys(s, [frame, "steps"] + (["else"] if frame == "alt" else []), at, P)
                    walk(s.get("steps"), f"{path}{i}.")
                    walk(s.get("else"), f"{path}{i}.else.")
                elif "from" in s or "to" in s:
                    api.check_keys(s, MESSAGE_KEYS, at, P)
                    actor(s.get("from"), at)
                    actor(s.get("to"), at)
                    packet = s.get("packet")
                    other = P.REG.get(str(packet)) if packet else None
                    if packet and (not other or other["kind"] != "packet"):
                        P.diag.err(at, f"'{packet}' is not a 'packet' entity")
                    s["_label"] = str(s.get("label") or (other or {}).get("title") or packet or "")
                elif "note" in s:
                    api.check_keys(s, ["note", "over"], at, P)
                    for a in api.as_list(s.get("over")):
                        actor(a, at)
                elif "delay" not in s:
                    P.diag.err(at, "expected from/to, note, delay, alt, opt or loop")

        walk(spec.get("steps"), "")
        if not spec.get("steps"):
            P.diag.err(where, "'steps' must be a non-empty list")
        spec["_actors"] = actors

    def diagram(spec, P):
        names = [a for a, _ in spec["_actors"]]

        def labels(steps):
            for s in api.as_list(steps):
                if "_label" in s:
                    yield s
                yield from labels(s.get("steps"))
                yield from labels(s.get("else"))

        gap = max([200] + [api.tw(s["_label"], 13, bold=True) + 40 for s in labels(spec["steps"])]
                  + [api.tw(str(s.get("note", "")), 12) + 40 for s in labels(spec["steps"])]
                  + [api.tw(t, 14, bold=True) + 40 for _, t in spec["_actors"]])
        x = {a: LEFT + gap / 2 + i * gap for i, a in enumerate(names)}
        width = LEFT * 2 + gap * len(names)
        svg, y = api.Svg(), [TOP + 56]

        def arrow(s):
            a, b = x[str(s["from"])], x[str(s["to"])]
            dash = "7 4" if s.get("reply") else None
            y[0] += 20
            if a == b:
                svg.text(a + 46, y[0] + 14, s["_label"], 13, anchor="start", bold=True)
                svg.path(f"M {a} {y[0]} h 36 v 22 h -36", marker=True, dash=dash)
                if s.get("note"):
                    svg.text(a + 46, y[0] + 30, str(s["note"]), 12, anchor="start", fill=api.GRAY_TXT)
                y[0] += 40
                return
            end = (a + b) / 2 + (b - a) * 0.2 if s.get("lost") else b
            svg.text((a + b) / 2, y[0], s["_label"], 13, bold=True)
            y[0] += 8
            svg.path(f"M {a} {y[0]} L {end} {y[0]}", marker=not s.get("lost"), dash=dash)
            if s.get("lost"):
                for d in (-6, 6):
                    svg.line(end - 6, y[0] - d, end + 6, y[0] + d, sw=2)
            if s.get("note"):
                y[0] += 16
                svg.text((a + b) / 2, y[0], str(s["note"]), 12, fill=api.GRAY_TXT)
            y[0] += 10

        def walk(steps, depth):
            for s in api.as_list(steps):
                frame = next((k for k in FRAMES if k in s), None)
                if frame:
                    left, right = 16 + depth * 10, width - 16 - depth * 10
                    y[0] += 12
                    top = y[0]
                    svg.rect(left, top, api.tw(f"{frame}  [{s[frame]}]", 12, bold=True) + 18, 22, fill=api.FILL_B, sw=1)
                    svg.text(left + 9, top + 15, f"{frame}  [{s[frame]}]", 12, anchor="start", bold=True)
                    y[0] += 28
                    walk(s.get("steps"), depth + 1)
                    if s.get("else"):
                        y[0] += 8
                        svg.line(left, y[0], right, y[0], dash="4 4")
                        svg.text(left + 9, y[0] + 15, "[else]", 12, anchor="start", bold=True)
                        y[0] += 18
                        walk(s["else"], depth + 1)
                    y[0] += 10
                    svg.rect(left, top, right - left, y[0] - top, sw=1)
                elif "from" in s:
                    arrow(s)
                elif "note" in s:
                    over = [x[str(a)] for a in api.as_list(s.get("over"))] or list(x.values())
                    w = max(max(over) - min(over) + 120, api.tw(str(s["note"]), 12) + 24)
                    mid = (max(over) + min(over)) / 2
                    y[0] += 10
                    svg.rect(mid - w / 2, y[0], w, 26, fill=api.FILL_FIXED, sw=1)
                    svg.text(mid, y[0] + 17, str(s["note"]), 12)
                    y[0] += 34
                else:
                    y[0] += 22
                    w = api.tw(f"⋮  {s['delay']}", 12) + 20
                    svg.rect(width / 2 - w / 2, y[0] - 14, w, 20, fill="#FFFFFF", stroke="none")
                    svg.text(width / 2, y[0], f"⋮  {s['delay']}", 12, fill=api.GRAY_TXT)
                    y[0] += 16

        walk(spec["steps"], 0)
        lines = api.Svg()                       # линии жизни — под стрелками и заметками
        for a, title in spec["_actors"]:
            w = api.tw(title, 14, bold=True) + 32
            lines.line(x[a], TOP + 34, x[a], y[0] + 20, stroke=api.GRAY_TXT, dash="3 4")
            lines.rect(x[a] - w / 2, TOP, w, 34, fill=api.FILL_A)
            lines.text(x[a], TOP + 22, title, 14, bold=True)
        return api.svg_doc(width, y[0] + 40, spec.get("title", spec["name"]), spec.get("subtitle", ""),
                           lines.inner() + "\n" + svg.inner())

    def table(spec, P):
        titles, rows = dict(spec["_actors"]), []

        def walk(steps, when):
            for s in api.as_list(steps):
                frame = next((k for k in FRAMES if k in s), None)
                if frame:
                    walk(s.get("steps"), when + [f"{frame}: {s[frame]}"])
                    walk(s.get("else"), when + [f"else: not ({s[frame]})"])
                elif "from" in s:
                    message = s["_label"]
                    if s.get("packet"):
                        link = f"{{{{ref:{s['packet']}}}}}"
                        message = f"{s['label']} ({link})" if s.get("label") else link
                    note = str(s.get("note", "")) + (" (lost)" if s.get("lost") else "")
                    rows.append([len(rows) + 1, titles[str(s["from"])], titles[str(s["to"])], message,
                                 "; ".join(when) or "—", note.strip() or "—"])

        walk(spec["steps"], [])
        return api.md_table(["#", "From", "To", "Message", "When", "Note"], rows)

    api.register_kind("sequence", validate=validate, diagram=diagram, table=table, order=2,
                      help=("Обмен пакетами между участниками.", HELP))
