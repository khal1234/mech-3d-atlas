"""Test exactly the multi-pass function compiled into the atlas."""
from pathlib import Path
import subprocess,hashlib,json,lab_geometry
source=lab_geometry.lathe()
bundle=Path('기계공학-3D-도감-통합판.html').read_text('utf8')
assert source in bundle and 'if(!isBoring)return window.atlasThread(ctx);' in bundle
out=subprocess.run(['node','checks/lathe-param.cjs'],input=source.encode(),stdout=subprocess.PIPE,check=True)
print(out.stdout.decode())
Path('proof/lathe-parameters.json').write_text(json.dumps(dict(source=hashlib.sha256(source.encode()).hexdigest(),output=out.stdout.decode(),exit=out.returncode),indent=2),'utf8')
