"""Run the six geometry checks against the sources embedded by build.py."""
from pathlib import Path
import hashlib, subprocess,json
base=Path(__file__).resolve().parent
out=base/'proof'
out.mkdir(exist_ok=True)
def sha(f):return hashlib.sha256(f.read_bytes()).hexdigest()
log={}
bundle=(base/'공정연출.html').read_text('utf8')
for test in sorted((base/'checks').glob('*.cjs')):
    if test.stem in {'lathe-param','p0','slider'}:continue  # Integrated edition checks have their own runners.
    src=base/'src'/(test.stem+'.js')
    assert src.read_text('utf8') in bundle, 'Rebuild before testing'
    run=subprocess.run(['node',str(test)],cwd=base,text=True,capture_output=True,encoding='utf8')
    log[test.stem]={'source':sha(src),'test':sha(test),'exit':run.returncode,'result':run.stdout}
    print(test.stem,run.returncode,run.stdout[-200:],run.stderr,flush=True)
    run.check_returncode()
assert set(log)=={'film','wear','extrude','lathe','hob','mill'}
(out/'geometry.json').write_text(json.dumps(log,indent=2,ensure_ascii=False),encoding='utf8')
