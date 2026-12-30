"""Run the repository verifier without changing its flags, home or source files."""
import subprocess,sys,json,hashlib
from pathlib import Path
here=Path(__file__).resolve().parent
root=here.parent
assert (root/'tools/verify.py').is_file()
html=here/'기계공학-3D-도감-통합판.html'
manifest=here/'atlas_manifest.json'
sha=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()
data=json.loads(manifest.read_text('utf8'))
assert data['html_sha256']==sha(html)
assert all(sha(here/item['png'])==item['png_sha256'] for item in data['items'])
args=[sys.executable,'-X','utf8','tools/verify.py',str(html.relative_to(root)),'--jobs','1','--visual-proof',str(manifest.relative_to(root))]
run=subprocess.run(args,capture_output=True,cwd=root,encoding='utf8',errors='replace')
note=' '.join(args[1:])+'\n'+sha(html)+'\n'+run.stdout+run.stderr+'\nexit '+str(run.returncode)+'\n'
print(note[-2000:])
(here/'atlas-proof').mkdir(exist_ok=True)
(here/'atlas-proof/layout.txt').write_text(note,'utf8')
sys.exit(run.returncode)
