"""Bundle the fictional, offline demo. Run with py prototype/build.py."""
from base64 import b64encode
from hashlib import sha256
import json
from pathlib import Path

HERE = Path(__file__).resolve().parent


def read(name):
    return (HERE / name).read_text(encoding="utf-8-sig").rstrip()


def digest(source):
    return "'sha256-" + b64encode(sha256(source.encode("utf-8")).digest()).decode() + "'"


def bundle(policy=None):
    filenames = ["layout.js", "bed-tags.js", "sample.js", "records.js", "demo.js", "trends.js", "trend-view.js", "tag-search.js", "library.js", "keep-separates.js", "builder.js", "proposal.js", "review.js", "review-view.js", "destination.js", "intake.js", "intake-view.js", "tag-editor.js", "bed-editor.js", "app.js"]
    scripts = list(map(read, filenames))
    if policy is not None:
        data = json.dumps(policy, ensure_ascii=True, separators=(",", ":"), allow_nan=False)
        scripts.insert(0, "globalThis.HousingPolicy=" + data.replace("<", "\\u003c") + ";")
    theme = read("theme.js")
    css = read("styles.css")
    page = read("index.html")
    page = page.replace("script-src 'self'", "script-src " + " ".join(map(digest, [theme, *scripts])))
    page = page.replace('<script src="theme.js"></script>', '<script>' + theme + '</script>')
    page = page.replace("style-src 'self'", "style-src " + digest(css))
    page = page.replace('<link rel="stylesheet" href="styles.css">', '<style>' + css + '</style>')
    for filename in filenames:
        page = page.replace(f'  <script src="{filename}" defer></script>\n', "")
    embedded = "\n".join("<script>" + source + "</script>" for source in scripts)
    page = page.replace("</body>", embedded + "\n</body>")
    return page + "\n"


if __name__ == "__main__":
    (HERE.parent / "Housing-Demo.html").write_text(bundle(), encoding="utf-8", newline="\n")
