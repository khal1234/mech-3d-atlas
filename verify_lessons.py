"""Smoke tests and independent checks of additional lessons embedded in this exact build."""
from edition import H,modules_checked,read,Path
import json,subprocess,hashlib
from notebook import course_modules
x,entries=course_modules({str(i):{'additional':[]} for i in range(1,62)},{str(i):dict(id=str(i),title=str(i))for i in range(1,62)})
assert x[0] in read(H)
payload=json.dumps(dict(modules=modules_checked()+x),ensure_ascii=False).encode()
js=read(Path('probe.cjs')).split('assert.equal(map.size,61)')[0]+read(Path('checks/lessons.cjs'))
p=subprocess.run(['node','--max-old-space-size=240','-e',js],input=payload,stdout=subprocess.PIPE)
if p.returncode:raise SystemExit(p.returncode)
report=json.loads(p.stdout)
assert len(report)==len(entries)
report['sha256']=hashlib.sha256(H.read_bytes()).hexdigest()
Path('atlas-proof/lessons.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),'utf8')
print(report)
