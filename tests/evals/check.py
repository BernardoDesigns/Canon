#!/usr/bin/env python3
"""Validates the eval question sets against raw/.

Every expected quote must exist verbatim (after whitespace normalization) in its
raw source, every source must exist and belong to the question's tenant, and ids
must be unique. Run: python3 tests/evals/check.py
Needs PyYAML, and pdftotext (poppler) for PDF sources.
"""
import re
import shutil
import subprocess
import sys
from html.parser import HTMLParser
from pathlib import Path

try:
    import yaml
except ImportError:
    sys.exit("FAIL: PyYAML is required (pip install pyyaml)")

ROOT = Path(__file__).resolve().parents[2]
OUTCOMES = {"answer", "escalate", "answer_or_escalate"}


class _Text(HTMLParser):
    def __init__(self):
        super().__init__()
        self.parts, self.skip = [], 0

    def handle_starttag(self, tag, attrs):
        if tag in ("script", "style"):
            self.skip += 1

    def handle_endtag(self, tag):
        if tag in ("script", "style") and self.skip:
            self.skip -= 1

    def handle_data(self, data):
        if not self.skip:
            self.parts.append(data)


def normalize(text):
    return re.sub(r"\s+", " ", text).strip()


def extract(path):
    suffix = path.suffix.lower()
    if suffix == ".pdf":
        if not shutil.which("pdftotext"):
            return None
        out = subprocess.run(["pdftotext", str(path), "-"], capture_output=True, text=True, check=True)
        return normalize(out.stdout)
    raw = path.read_text(encoding="utf-8")
    if suffix in (".html", ".htm"):
        p = _Text()
        p.feed(raw)
        return normalize(" ".join(p.parts))
    # Markdown: drop emphasis markers so quotes match the rendered words.
    return normalize(re.sub(r"\*\*|__", "", raw))


def main():
    tenants = {t["id"] for t in yaml.safe_load((ROOT / "config/tenants.yaml").read_text())["tenants"]}
    fail = passed = skipped = 0
    cache = {}
    for qfile in sorted((ROOT / "evals").glob("*/questions.yaml")):
        data = yaml.safe_load(qfile.read_text())
        tenant = data.get("tenant")
        if tenant not in tenants or qfile.parent.name != tenant:
            print(f"FAIL {qfile}: tenant '{tenant}' doesn't match config/tenants.yaml or its folder")
            fail += 1
            continue
        seen = set()
        for q in data["questions"]:
            qid = q.get("id")
            if qid in seen:
                print(f"FAIL {qid}: duplicate id")
                fail += 1
            seen.add(qid)
            expect = q.get("expect", {})
            if expect.get("outcome") not in OUTCOMES:
                print(f"FAIL {qid}: outcome must be one of {sorted(OUTCOMES)}")
                fail += 1
            for cite in expect.get("cites", []):
                src = cite["source"]
                if not src.startswith(f"raw/{tenant}/"):
                    print(f"FAIL {qid}: source {src} is outside raw/{tenant}/")
                    fail += 1
                    continue
                path = ROOT / src
                if not path.exists():
                    print(f"FAIL {qid}: source {src} does not exist")
                    fail += 1
                    continue
                if src not in cache:
                    cache[src] = extract(path)
                text = cache[src]
                if text is None:
                    print(f"SKIP {qid}: pdftotext not installed, can't check {src}")
                    skipped += 1
                    continue
                if normalize(cite["quote"]) in text:
                    passed += 1
                else:
                    print(f"FAIL {qid}: quote not found verbatim in {src}: \"{cite['quote']}\"")
                    fail += 1
    print(f"evals-check: {passed} quotes verified, {skipped} skipped, {fail} fail")
    return 1 if fail else 0


if __name__ == "__main__":
    sys.exit(main())
