"""Use the exact JS of the offline file. Refuse stale probes and avoid trusting DOM strings alone."""
import hashlib,json,subprocess
from edition import modules_checked,H,read,Path
modules=modules_checked()
data=json.dumps(dict(modules=modules),ensure_ascii=False).encode()
js=read(Path('probe.cjs')).split('const round=')[0]+read(Path('controls-param.cjs'))
p=subprocess.run(['node','-e',js],input=data,stdout=subprocess.PIPE,check=True)
report=json.loads(p.stdout)
print(report)
report['sha256']=hashlib.sha256(H.read_bytes()).hexdigest()
Path('atlas-proof/controls.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),'utf8')
