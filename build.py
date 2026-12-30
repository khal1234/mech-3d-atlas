"""Rebuild the standalone player, using the atlas' self-contained vendor copy of Three.js."""
import hashlib, subprocess
from pathlib import Path
base = Path(__file__).resolve().parent
src = base / 'src'
three = base / 'vendor/three'
cad = base / 'base/src/core/cad3d.js'
def read(path):
    return path.read_text(encoding='utf-8')
def build():
    code = ['/*'+read(three/'LICENSE')+'*/',read(three/'build/three.min.js'),read(cad),'window.demos={};']
    for name in ['film','extrude','wear','lathe','mill','hob','player']:
        code.append(read(src/(name+'.js')))
    app='\n;\n'.join(code)
    assert '</script' not in app.lower()
    subprocess.run(['node','--check'],input=app.encode(),check=True)
    template=read(src/'index.template')
    html=template.replace('/*PLAYER*/',app)
    target=base/'공정연출.html'
    target.write_bytes(html.encode())
    print(target.name,hashlib.sha256(target.read_bytes()).hexdigest())
if __name__=='__main__': build()
