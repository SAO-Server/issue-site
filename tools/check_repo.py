"""Static, link, UTF-8, and git diff checks for issue-site."""

from __future__ import annotations

import pathlib
import re
import subprocess
import sys
import urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent.parent
TEXT_SUFFIXES = {".md", ".html", ".toml", ".yml", ".yaml", ".py"}
TEXT_NAMES = {".editorconfig", ".gitattributes", ".gitignore", "CNAME"}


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
    if "<html" not in html.lower() or "</html>" not in html.lower():
        errors.append("index.html: missing <html> root tags")
    if 'charset="utf-8"' not in html.lower():
        errors.append("index.html: missing utf-8 meta charset")

    static_html = re.sub(r"<script\b[^>]*>.*?</script>", "", html, flags=re.IGNORECASE | re.DOTALL)
    for attr, ref in re.findall(r'\b(src|href)="([^"]+)"', static_html):
        if ref.startswith(("http://", "https://", "#", "data:", "mailto:")):
            continue
        ref_path = (ROOT / urllib.parse.unquote(ref.split("#", 1)[0])).resolve()
        if not ref_path.exists():
            errors.append(f"index.html: missing {attr} target '{ref}'")
    return errors


def check_markdown_links(files: list[pathlib.Path]) -> list[str]:
    errors: list[str] = []
    for md_path in [p for p in files if p.suffix.lower() == ".md"]:
        rel_src = md_path.relative_to(ROOT).as_posix()
        for lineno, line in enumerate(md_path.read_text(encoding="utf-8").splitlines(), start=1):
            for match in re.finditer(r"(?<!!)\[([^\]]+)\]\(([^)]+)\)", line):
                target = match.group(2).strip()
                if not target or target.startswith(("http://", "https://", "mailto:", "#")):
                    continue
                target_path = urllib.parse.unquote(target.partition("#")[0])
                resolved = (md_path.parent / target_path).resolve()
                try:
                    resolved.relative_to(ROOT.resolve())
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
    errors.extend(check_markdown_links(files))
    errors.extend(check_git_diff())
    if errors:
        for err in errors:
            print(f"[FAIL] {err}", file=sys.stderr)
        return 1
    print(f"[OK] Checked {len(files)} files, static assets, Markdown links, and git diff --check.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
