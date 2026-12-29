"""Assemble la maquette : les sources de ce dossier deviennent une seule page, `../index.html`.

Lancer depuis la racine du dépôt : `python3 docs/maquette/src/build.py`.
Rien d'autre n'est lu : la même source redonne toujours la même page.
"""

from pathlib import Path

SOURCE = Path(__file__).resolve().parent
PAGE = SOURCE.parent / "index.html"
STYLES = ["assets.css", "charter.css", "site.css"]
SCRIPTS = ["data.js", "icons.js", "ui.js", "pages.js", "player.js"]


def read(name: str) -> str:
    return (SOURCE / name).read_text(encoding="utf-8")


page = read("page.html")
page = page.replace("/*CSS*/", "\n".join(map(read, STYLES)))
page = page.replace("/*JS*/", "\n".join(map(read, SCRIPTS)))
PAGE.write_text(page, encoding="utf-8")
print(f"{PAGE.name} : {PAGE.stat().st_size // 1000} ko")
