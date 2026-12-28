#!/usr/bin/env python3
"""Тесты bitloom.  run.py — сравнить с эталоном;  run.py --update — принять текущий результат за эталон."""
import difflib
import filecmp
import importlib.util
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

TESTS = Path(__file__).resolve().parent
TOOL = TESTS.parent
EXPECTED = TESTS / "expected"

# испорченная спецификация -> что обязано быть в сообщении об ошибке
ERRORS = {
    "unknown kind": ("kind: bitfeild\nname: x\n", "unknown kind 'bitfeild'"),
    "typo in key": ("kind: bitfield\nname: x\nwidht: 8\nfields: [{name: A, bit: 0}]\n", "did you mean 'width'"),
    "bits out of range": ("kind: bitfield\nname: x\nwidth: 8\nfields: [{name: A, bits: [9, 0]}]\n", "x"),
    "duplicate name": ("kind: const\nname: t_const\nentries: []\n", "duplicate name"),
    "missing enum": ("kind: bitfield\nname: x\nwidth: 8\nfields: [{name: A, bits: [1, 0], enum: nope}]\n", "nope"),
    "packet value": ("kind: packet\nname: x\nfields: [{name: A, size: 8, value: 0x1FF}]\n", "does not fit 8 bits"),
    "sequence actor": ("kind: sequence\nname: x\nactors: [A]\nsteps: [{from: A, to: B}]\n", "unknown actor 'B'"),
}


def make(work, *args):
    env = {k: v for k, v in os.environ.items() if not k.startswith(("MAKE", "MFLAGS"))}
    r = subprocess.run(["make", "--no-print-directory", f"BITLOOM_HOME={TOOL}", *args],
                       cwd=work, env=env, capture_output=True, text=True)
    return r.returncode, r.stdout + r.stderr


def compile_headers(work):
    """Все заголовки вместе должны компилироваться как C89 и как C++, а каждый #define — вычисляться."""
    headers = sorted((work / "out").glob("*/include/*.h"))
    uses = []
    for h in headers:
        for name, args, value in re.findall(r"^#define (\w+)(\([^)]*\))? +(\S.*)$", h.read_text(encoding="utf-8"), re.M):
            call = f"({', '.join('1' for _ in args.split(','))})" if args else ""
            uses.append(f"    {'(void)sizeof' if value.startswith(chr(34)) else '(void)'}({name}{call});")
    code = "".join(f'#include "{h.as_posix()}"\n' for h in headers) + "int main(void)\n{\n" + "\n".join(uses) + "\n    return 0;\n}\n"
    problems = []
    for compiler, std, suffix in (("cc", "c89", "c"), ("c++", "c++11", "cpp")):
        if not shutil.which(compiler):
            print(f"{compiler} не найден: заголовки не компилировались")
            continue
        source = work / f"check.{suffix}"
        source.write_text(code, encoding="utf-8")
        r = subprocess.run([compiler, f"-std={std}", "-Wall", "-Werror", "-fsyntax-only", str(source)],
                           capture_output=True, text=True)
        if r.returncode:
            problems.append(f"заголовки, {std}:\n{r.stderr[:800]}")
    return problems


def results(root):
    """Результаты сборки без служебных файлов (и без HTML: он зависит от версии Emacs)."""
    return {p.relative_to(root).as_posix(): p for p in sorted(root.rglob("*"))
            if p.is_file() and p.suffix not in (".html", ".pdf") and not any(s.startswith(".") for s in p.relative_to(root).parts)}


def compare(out):
    old, new = results(EXPECTED), results(out)
    problems = [f"пропал файл: {n}" for n in old.keys() - new.keys()]
    problems += [f"новый файл: {n}" for n in new.keys() - old.keys()]
    for name in sorted(old.keys() & new.keys()):
        if not filecmp.cmp(old[name], new[name], shallow=False):
            diff = difflib.unified_diff(old[name].read_text(encoding="utf-8").splitlines(),
                                        new[name].read_text(encoding="utf-8").splitlines(),
                                        f"эталон/{name}", f"сейчас/{name}", lineterm="", n=1)
            problems.append("\n".join(list(diff)[:12]))
    return problems


def main():
    update = "--update" in sys.argv
    if not update and not EXPECTED.is_dir():
        sys.exit("эталона ещё нет: запустите make test-update, просмотрите tests/expected/ и закоммитьте")
    failed = []
    with tempfile.TemporaryDirectory(prefix="bitloom-test-") as tmp:
        work = Path(tmp)
        shutil.copytree(TESTS / "project", work, dirs_exist_ok=True)
        shutil.copy(TESTS / "Makefile.docs", work / "Makefile")

        code, log = make(work, "-j4")
        if code:
            sys.exit(f"тестовый проект не собрался:\n{log}")
        code, log = make(work, "-j4")
        if "✅" in log:
            failed.append("повторный make пересобирает без изменений")
        code, log = make(work, "check")
        if code:
            failed.append(f"check:\n{log}")
        code, log = make(work, "headers")
        if code:
            failed.append(f"headers:\n{log[-800:]}")
        else:
            failed += compile_headers(work)
        if (os.environ.get("PANDOC") or shutil.which("pandoc")) and importlib.util.find_spec("playwright"):
            code, log = make(work, "pdf")
            if code or "⚠️ ссылка" in log:
                failed.append(f"pdf:\n{log[-800:]}")
        else:
            print("pandoc или playwright не найдены: PDF не проверялся")
        if shutil.which("emacs"):
            code, log = make(work, "html")
            if code:
                failed.append(f"html:\n{log[-800:]}")
        else:
            print("emacs не найден: экспорт в HTML не проверялся")

        if update:
            if failed:
                sys.exit("\n".join(failed))
            shutil.rmtree(EXPECTED, ignore_errors=True)
            for name, path in results(work / "out").items():
                (EXPECTED / name).parent.mkdir(parents=True, exist_ok=True)
                shutil.copy(path, EXPECTED / name)
            print(f"эталон обновлён: {len(results(EXPECTED))} файлов")
        else:
            failed += compare(work / "out")

        bad = work / "src/t/spec/zz_bad.yaml"
        for title, (yaml, message) in ERRORS.items():
            bad.write_text(yaml, encoding="utf-8")
            code, log = make(work)
            if not code or message not in log:
                failed.append(f"ошибка «{title}»: ожидалось «{message}», получено:\n{log[-600:]}")

    ok = f"OK: все проверки пройдены (испорченные описания отвергнуты: {len(ERRORS)} из {len(ERRORS)})"
    print("\n\n".join(failed) if failed else ok)
    sys.exit(1 if failed else 0)


if __name__ == "__main__":
    main()
