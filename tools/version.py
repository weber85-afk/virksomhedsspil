# Giver hver fil i index.html et versionsnummer ud fra indholdet (fx js/main.js?v=3f2a1b),
# så browseren henter den nye udgave, når spillet er blevet opdateret online.
import hashlib
import pathlib
import re

root = pathlib.Path(__file__).resolve().parent.parent
index = root / 'index.html'
html = index.read_text()

def stamp(match):
    attr, path = match.group(1), match.group(2)
    file = root / path
    if not file.exists():
        return match.group(0)
    digest = hashlib.sha1(file.read_bytes()).hexdigest()[:8]
    return f'{attr}="{path}?v={digest}"'

html = re.sub(r'(src|href)="([^"?:]+\.(?:js|css))(?:\?v=[0-9a-f]+)?"', stamp, html)
index.write_text(html)
print('Versionsnumre opdateret i index.html')
