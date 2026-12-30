"""Numerical constraints independent from the Three.js transformations and UI timings."""
import hashlib,json,subprocess
from edition import modules_checked,H,read,Path
payload=json.dumps(dict(modules=modules_checked()),ensure_ascii=False).encode()
js=read(Path('probe.cjs')).split('const round=')[0]+read(Path('controls-param.cjs')).split('for(let dk')[0]+read(Path('checks/motion.cjs'))
p=subprocess.run(['node','-e',js],input=payload,stdout=subprocess.PIPE,check=True)
report=json.loads(p.stdout)
report['sha256']=hashlib.sha256(H.read_bytes()).hexdigest()
Path('atlas-proof/contact.json').write_text(json.dumps(report,ensure_ascii=False,indent=1),'utf8')
print(report)
