from pathlib import Path
import subprocess,json
from edition import adapted
s=adapted('p6_thermo_fluids.js')
assert s in Path('기계공학-3D-도감-통합판.html').read_text('utf8')
q=subprocess.run(['node','radiation-param.cjs'],input=s.encode(),stdout=subprocess.PIPE,check=True)
data=json.loads(q.stdout)
print({k:v for k,v in data.items() if k!='data'},data['data'][10:13])
Path('proof/radiation-parameters.json').write_bytes(q.stdout)
