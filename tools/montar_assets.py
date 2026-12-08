#!/usr/bin/env python3
"""Monta a pasta assets/ a partir dos zips de emojis.
Uso:  python3 tools/montar_assets.py 1.zip 2.zip 3.zip
Extrai os .webp para ../assets/ e remove sufixos " (1)", " (2)" dos nomes."""
import re, sys, zipfile, pathlib
if len(sys.argv) < 2: sys.exit(__doc__)
dest = pathlib.Path(__file__).resolve().parent.parent / 'assets'; dest.mkdir(exist_ok=True)
n = 0
for z in sys.argv[1:]:
    with zipfile.ZipFile(z) as f:
        for info in f.infolist():
            name = pathlib.PurePosixPath(info.filename).name
            if not name.lower().endswith('.webp'): continue
            clean = re.sub(r' \(\d+\)(?=\.webp$)', '', name)
            (dest / clean).write_bytes(f.read(info)); n += 1
print(f'{n} arquivos em {dest}')
