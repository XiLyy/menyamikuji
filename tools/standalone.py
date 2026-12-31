"""Pack a local copy of the site into a single file. Only public assets are read."""
from base64 import b64encode
from functools import lru_cache
from pathlib import Path
import argparse
import json
import re

ROOT = Path(__file__).resolve().parents[1]
MIME = {
    ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png",
    ".mp3": "audio/mpeg", ".woff2": "font/woff2",
}


@lru_cache
def data_url(relative_path):
    path = ROOT / relative_path
    payload = b64encode(path.read_bytes()).decode("ascii")
    return f"data:{MIME[path.suffix]};base64,{payload}"


def bundle():
    page = (ROOT / "index.html").read_text(encoding="utf8")
    # The inline stylesheet loads its own fonts.
    page = re.sub(r'  <link rel="preload".*?>\n', "", page)
    css = (ROOT / "style.css").read_text(encoding="utf8")
    page = page.replace('<link rel="stylesheet" href="style.css">', f"<style>{css}</style>")
    charms = {
        p.stem: data_url(p.relative_to(ROOT).as_posix())
        for p in sorted((ROOT / "assets/charms").glob("[0-9]*.webp"))
    }
    for filename in ["fortunes.js", "card.js", "links.js", "share.js", "app.js"]:
        page = page.replace(f'  <script defer src="{filename}"></script>\n', "")
        js = (ROOT / filename).read_text(encoding="utf8")
        if filename == "app.js":
            original = "const imagePath = (id) => 'assets/charms/' + id + '.webp';"
            if original not in js:
                raise ValueError("Update the imagePath transform in tools/standalone.py.")
            js = js.replace(original, "const charms = " + json.dumps(charms) +
                            ";\n  const imagePath = (id) => charms[id];")
        page = page.replace("</body>", f"<script>\n{js}\n</script>\n</body>")
    page = re.sub(r"""(?<=["'])assets/[\w-]+\.(?:svg|webp|woff2|png|mp3)""",
                  lambda m: data_url(m[0]), page)
    licenses = [(ROOT / "assets" / f"{family}-OFL.txt").read_text(encoding="utf8")
                for family in ["zenmarugothic", "yujisyuku"]]
    return page.replace("</head>", "<!--\n" + "\n".join(licenses) + "\n-->\n</head>")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("output", type=Path)
    opt = parser.parse_args()
    if opt.output.resolve() == ROOT / "index.html":
        parser.error("Choose a location other than the source index.html.")
    opt.output.parent.mkdir(exist_ok=True, parents=True)
    opt.output.write_text(bundle(), encoding="utf8")
