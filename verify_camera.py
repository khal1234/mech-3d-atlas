from pathlib import Path
import json,subprocess,hashlib
scope={}
exec(Path('probe.py').read_text('utf8').split('process=subprocess.run')[0],scope)
html=scope['H'].read_text('utf8')
start=html.index('  const studyMoments=')
end=html.index('  function resetDirecting()',start)
src=Path('probe.cjs').read_text('utf8').split('const round=')[0]+html[start:end]+Path('checks/camera.cjs').read_text('utf8')+'\n'+Path('checks/framing.cjs').read_text('utf8')
payload=json.dumps(dict(modules=scope['modules'],extend=scope['extra']),ensure_ascii=False).encode()
p=subprocess.run(['node','--max-old-space-size=220','-e',src],input=payload,stdout=subprocess.PIPE)
if p.returncode:raise SystemExit(p.returncode)
plans=json.loads(p.stdout)
Path('atlas-proof/shots.json').write_text(json.dumps(dict(sha256=hashlib.sha256(scope['H'].read_bytes()).hexdigest(),plans=plans),ensure_ascii=False),'utf8')
print(len(plans),'camera paths,',5*len(plans),'states')
