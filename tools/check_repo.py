"""Static, link, JavaScript syntax, unit test, UTF-8, and git diff checks for issue-site."""

from __future__ import annotations

import pathlib
import re
import shutil
import subprocess
import sys
import tempfile
import urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent.parent
TEXT_SUFFIXES = {".md", ".html", ".toml", ".yml", ".yaml", ".py", ".js", ".css", ".json"}
TEXT_NAMES = {".editorconfig", ".gitattributes", ".gitignore", "CNAME"}
JS_MIME_TYPES = {"", "text/javascript", "application/javascript", "module"}


def iter_repo_files() -> list[pathlib.Path]:
    proc = subprocess.run(
        ["git", "-C", str(ROOT), "ls-files", "--cached", "--others", "--exclude-standard"],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=True,
    )
    return [ROOT / rel for rel in proc.stdout.splitlines() if rel and (ROOT / rel).is_file()]


def check_text_files(files: list[pathlib.Path]) -> list[str]:
    errors: list[str] = []
    for path in files:
        if path.suffix.lower() not in TEXT_SUFFIXES and path.name not in TEXT_NAMES:
            continue
        raw = path.read_bytes()
        rel = path.relative_to(ROOT).as_posix()
        if raw.startswith(b"\xef\xbb\xbf"):
            errors.append(f"{rel}: unexpected UTF-8 BOM")
        try:
            text = raw.decode("utf-8")
        except UnicodeDecodeError as exc:
            errors.append(f"{rel}: invalid UTF-8 ({exc})")
            continue
        if "\ufffd" in text:
            errors.append(f"{rel}: contains U+FFFD replacement character")
        if text and not text.endswith("\n"):
            errors.append(f"{rel}: missing trailing newline")
    return errors


def check_static_site() -> list[str]:
    errors: list[str] = []
    cname = ROOT / "CNAME"
    if not cname.is_file() or cname.read_text(encoding="utf-8").strip() != "issue.saooath.com":
        errors.append("CNAME must contain 'issue.saooath.com'")

    index_html = ROOT / "index.html"
    if not index_html.is_file():
        errors.append("index.html is missing")
        return errors

    html = index_html.read_text(encoding="utf-8")
    lower = html.lower()
    if "<html" not in lower or "</html>" not in lower:
        errors.append("index.html: missing <html> root tags")
    if 'charset="utf-8"' not in lower:
        errors.append("index.html: missing utf-8 meta charset")
    if 'http-equiv="content-security-policy"' not in lower:
        errors.append("index.html: missing Content-Security-Policy meta tag")
    else:
        csp_match = re.search(
            r'<meta\b[^>]*http-equiv="Content-Security-Policy"[^>]*content="([^"]+)"',
            html,
            flags=re.IGNORECASE,
        )
        if not csp_match:
            errors.append("index.html: could not parse Content-Security-Policy content attribute")
        else:
            csp = csp_match.group(1)
            for required in ("default-src 'none'", "script-src 'self'", "base-uri 'none'", "form-action 'none'"):
                if required not in csp:
                    errors.append(f"index.html: CSP missing required directive '{required}'")
            for forbidden in ("'unsafe-inline'", "'unsafe-eval'"):
                if forbidden in csp:
                    errors.append(f"index.html: CSP must not allow {forbidden}")

    # Strip inline <script>/<style> bodies while preserving tag attributes (e.g. <script src="...">).
    static_html = re.sub(
        r"(<(?:script|style)\b[^>]*>).*?(</(?:script|style)>)",
        r"\1\2",
        html,
        flags=re.IGNORECASE | re.DOTALL,
    )
    if re.search(r'\bon[a-z]+\s*=', static_html, flags=re.IGNORECASE):
        errors.append("index.html: inline event handler attributes (on*=) are disallowed under strict CSP")
    for tag in re.findall(r"<a\b[^>]*>", static_html, flags=re.IGNORECASE):
        if re.search(r'\btarget\s*=\s*"_blank"', tag, flags=re.IGNORECASE):
            rel_match = re.search(r'\brel\s*=\s*"([^"]*)"', tag, flags=re.IGNORECASE)
            tokens = set(rel_match.group(1).lower().split()) if rel_match else set()
            if not {"noopener", "noreferrer"}.issubset(tokens):
                errors.append(f"index.html: target=_blank link missing rel='noopener noreferrer': {tag}")
    root_resolved = ROOT.resolve()
    for attr, ref in re.findall(r'\b(src|href)="([^"]+)"', static_html, flags=re.IGNORECASE):
        if ref.startswith(("http://", "https://", "#", "data:", "mailto:")):
            continue
        rel_target = urllib.parse.unquote(urllib.parse.urlsplit(ref).path)
        if not rel_target:
            continue
        ref_path = (ROOT / rel_target).resolve()
        try:
            ref_path.relative_to(root_resolved)
        except ValueError:
            errors.append(f"index.html: {attr} target escapes repository '{ref}'")
            continue
        if not ref_path.exists():
            errors.append(f"index.html: missing {attr} target '{ref}'")
    return errors


def _node_syntax_check(node_bin: str, js_path: pathlib.Path, label: str) -> str | None:
    proc = subprocess.run(
        [node_bin, "--check", str(js_path)],
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    if proc.returncode != 0:
        detail = (proc.stderr or proc.stdout).strip()
        return f"{label}: JS syntax check failed:\n{detail}"
    return None


def check_javascript(files: list[pathlib.Path]) -> list[str]:
    errors: list[str] = []
    node_bin = shutil.which("node")
    if not node_bin:
        return ["node is required in PATH to syntax-check JavaScript"]

    for js_path in [p for p in files if p.suffix.lower() in {".js", ".mjs", ".cjs"}]:
        rel = js_path.relative_to(ROOT).as_posix()
        err = _node_syntax_check(node_bin, js_path, rel)
        if err:
            errors.append(err)
        if not rel.startswith("tests/"):
            code = js_path.read_text(encoding="utf-8")
            if re.search(r"\b(?:innerHTML|outerHTML|document\.write)\b", code):
                errors.append(f"{rel}: disallowed unsafe HTML sink (innerHTML/outerHTML/document.write)")
            for match in re.finditer(r'target\s*:\s*["\']_blank["\']', code):
                window = code[max(0, match.start() - 120) : min(len(code), match.end() + 120)]
                rel_match = re.search(r'rel\s*:\s*["\']([^"\']+)["\']', window)
                tokens = set(rel_match.group(1).lower().split()) if rel_match else set()
                if not {"noopener", "noreferrer"}.issubset(tokens):
                    errors.append(
                        f"{rel}: target: '_blank' must specify rel: 'noopener noreferrer'"
                    )

    script_pattern = re.compile(
        r"<script\b([^>]*)>(.*?)</script>",
        flags=re.IGNORECASE | re.DOTALL,
    )
    type_pattern = re.compile(r'\btype\s*=\s*"([^"]*)"', flags=re.IGNORECASE)

    for html_path in [p for p in files if p.suffix.lower() == ".html"]:
        rel = html_path.relative_to(ROOT).as_posix()
        html = html_path.read_text(encoding="utf-8")
        for idx, match in enumerate(script_pattern.finditer(html), start=1):
            attrs, body = match.group(1), match.group(2)
            if not body.strip():
                continue
            type_match = type_pattern.search(attrs)
            script_type = type_match.group(1).strip().lower() if type_match else ""
            if script_type not in JS_MIME_TYPES:
                continue
            if re.search(r"\b(?:innerHTML|outerHTML|document\.write)\b", body):
                errors.append(
                    f"{rel}: inline <script> #{idx} uses disallowed unsafe HTML sink"
                )
            suffix = ".mjs" if script_type == "module" else ".js"
            with tempfile.NamedTemporaryFile("w", suffix=suffix, encoding="utf-8", delete=False) as tmp:
                tmp.write(body)
                tmp_path = pathlib.Path(tmp.name)
            try:
                err = _node_syntax_check(node_bin, tmp_path, f"{rel} <script> #{idx}")
                if err:
                    errors.append(err)
            finally:
                tmp_path.unlink(missing_ok=True)
    return errors


def run_js_tests(files: list[pathlib.Path]) -> list[str]:
    test_files = sorted(
        p for p in files if p.parent.name == "tests" and p.name.endswith(".test.js")
    )
    if not test_files:
        return []
    node_bin = shutil.which("node")
    if not node_bin:
        return ["node is required in PATH to run JavaScript tests"]
    proc = subprocess.run(
        [node_bin, "--test", *[str(p) for p in test_files]],
        cwd=str(ROOT),
        capture_output=True,
        text=True,
        encoding="utf-8",
    )
    if proc.returncode != 0:
        detail = (proc.stdout + "\n" + proc.stderr).strip()
        return [f"node --test failed:\n{detail}"]
    return []


def check_markdown_links(files: list[pathlib.Path]) -> list[str]:
    errors: list[str] = []
    root_resolved = ROOT.resolve()
    for md_path in [p for p in files if p.suffix.lower() == ".md"]:
        rel_src = md_path.relative_to(ROOT).as_posix()
        for lineno, line in enumerate(md_path.read_text(encoding="utf-8").splitlines(), start=1):
            cleaned = re.sub(r"`[^`]*`", "", line)
            for match in re.finditer(r"!?\[([^\]]+)\]\(([^)]+)\)", cleaned):
                target = match.group(2).strip().strip("<>")
                if not target or target.startswith(("http://", "https://", "mailto:", "#")):
                    continue
                target_path = urllib.parse.unquote(urllib.parse.urlsplit(target).path)
                if not target_path:
                    continue
                resolved = (md_path.parent / target_path).resolve()
                try:
                    resolved.relative_to(root_resolved)
                except ValueError:
                    errors.append(f"{rel_src}:{lineno}: link escapes repository ({target})")
                    continue
                if not resolved.exists():
                    errors.append(f"{rel_src}:{lineno}: broken link target ({target})")
    return errors


def check_git_diff() -> list[str]:
    errors: list[str] = []
    for args in (["git", "-C", str(ROOT), "diff", "--check"], ["git", "-C", str(ROOT), "diff", "--cached", "--check"]):
        proc = subprocess.run(args, capture_output=True, text=True, encoding="utf-8")
        if proc.returncode != 0:
            errors.append(f"{' '.join(args)} failed:\n{(proc.stdout + proc.stderr).strip()}")
    return errors


def main() -> int:
    files = iter_repo_files()
    errors = check_text_files(files)
    errors.extend(check_static_site())
    errors.extend(check_javascript(files))
    errors.extend(run_js_tests(files))
    errors.extend(check_markdown_links(files))
    errors.extend(check_git_diff())
    if errors:
        for err in errors:
            print(f"[FAIL] {err}", file=sys.stderr)
        return 1
    print(
        f"[OK] Checked {len(files)} files, static assets, JS syntax, JS tests, Markdown links, and git diff --check."
    )
    return 0


if __name__ == "__main__":
    sys.exit(main())
