"""
build.py - assemble the site from src/ into two self-contained pages.

  dist/portfolio.html  the shareable page: content only (the host adds <html>/<head>), CSS and JS inlined,
                       no file downloads (the host blocks them).
  index.html           the same page as a complete document, for opening locally or hosting anywhere
                       (keeps the "Download PDF" button).

Usage: python tools/build.py
"""
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
SRC = ROOT / "src"
CSS = ["base.css", "profile.css", "demo.css", "resume.css", "film.css"]
JS = ["demos.js", "app.js", "film.js"]

TITLE = "Harshal Pawar Portfolio"
DESCRIPTION = ("Harshal Pawar, QA Engineer for banking and payment systems: ATM, POS, e-commerce, UPI and IMPS testing, "
               "ISO 8583 and core banking. Includes step-by-step demos of three real testing tools built with AI.")
FONTS = ('<link rel="preconnect" href="https://fonts.googleapis.com">\n'
         '<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>\n'
         '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@100..125,500..900'
         '&family=Geist+Mono:wght@400..600&family=Instrument+Sans:ital,wght@0,400..700;1,400..700&display=swap">')
THEME_INIT = ("<script>try{var t=localStorage.getItem('theme');"
              "document.documentElement.setAttribute('data-theme',t==='light'?t:'dark')}catch(e){document.documentElement.setAttribute('data-theme','dark')}</script>")
FAVICON = ("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'%3E%3Cpolygon fill='%23ffb98a' "
           "points='106.8,33 106.8,87 60,114 13.2,87 13.2,33 60,6'/%3E%3Cpath d='M36 61l17 17 32-37' fill='none' "
           "stroke='%2307080e' stroke-width='12'/%3E%3C/svg%3E")


def read(p):
    return p.read_text(encoding="utf-8")


def main():
    css = "\n".join(read(SRC / "css" / f) for f in CSS)
    js = "\n".join(read(SRC / "js" / f) for f in JS)
    page = read(SRC / "page.html")
    if "</script" in js.lower():
        sys.exit("JS contains '</script', which would end the inline script early")

    shared_page = re.sub(r"<!-- standalone:start -->.*?<!-- standalone:end -->\s*", "", page, flags=re.S)
    standalone_page = page.replace("<!-- standalone:start -->", "").replace("<!-- standalone:end -->", "")

    artifact = "\n".join([
        f"<title>{TITLE}</title>",
        f'<meta name="description" content="{DESCRIPTION}">',
        '<meta name="theme-color" content="#07080e">',
        FONTS,
        THEME_INIT,
        f"<style>\n{css}\n</style>",
        shared_page,
        f"<script>\n{js}\n</script>",
        "",
    ])
    bad = [s for s in (" download", "window.print", "mailto:", "alert(", "confirm(", "prompt(") if s in artifact]
    if bad:
        sys.exit(f"Shareable page contains things the host blocks: {bad}")

    standalone = "\n".join([
        "<!doctype html>",
        '<html lang="en-IN">',
        "<head>",
        '<meta charset="utf-8">',
        '<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">',
        f"<title>{TITLE}</title>",
        f'<meta name="description" content="{DESCRIPTION}">',
        f'<meta property="og:title" content="{TITLE}">',
        '<meta property="og:description" content="QA Engineer for banking and payment systems, with step-by-step demos of three real testing tools built with AI.">',
        '<meta property="og:type" content="website">',
        '<meta name="theme-color" content="#07080e">',
        f'<link rel="icon" href="{FAVICON}">',
        FONTS,
        THEME_INIT,
        "<style>:root{padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}</style>",
        f"<style>\n{css}\n</style>",
        "</head>",
        "<body>",
        standalone_page,
        f"<script>\n{js}\n</script>",
        "</body>",
        "</html>",
        "",
    ])

    (ROOT / "dist").mkdir(exist_ok=True)
    (ROOT / "dist" / "portfolio.html").write_text(artifact, encoding="utf-8", newline="\n")
    (ROOT / "index.html").write_text(standalone, encoding="utf-8", newline="\n")
    print(f"dist/portfolio.html  {len(artifact.encode('utf-8')):,} bytes")
    print(f"index.html           {len(standalone.encode('utf-8')):,} bytes")


if __name__ == "__main__":
    main()
