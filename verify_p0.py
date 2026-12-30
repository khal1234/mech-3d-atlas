"""Check the handoff's concrete counterexamples, including modal response from complex equilibrium."""
from pathlib import Path
import hashlib,json,cmath,math,subprocess
scope={}
exec(Path('probe.py').read_text('utf8').split('process=subprocess.run')[0],scope)
js=Path('probe.cjs').read_text('utf8').split('const round=')[0]+Path('checks/p0.cjs').read_text('utf8')
r=subprocess.run(['node','-e',js],input=json.dumps({'modules':scope['modules']},ensure_ascii=False).encode(),stdout=subprocess.PIPE,check=True)
out=json.loads(r.stdout)
def response(y):
    # Sine convention: fitted displacement = Im(X exp(iωt)).
    return 2*1j*sum(x*cmath.exp(-2j*math.pi*i/len(y)) for i,x in enumerate(y))/len(y)
for z in out['single']:
    r,b=z['r'],2j*z['zeta']*z['r']
    X=(1+(b if z['base'] else 0))/(1-r*r+b)
    actual=response(z['ys'])
    assert abs(abs(X)-z['amplitude'])<.00051
    assert abs(-math.degrees(cmath.phase(X))-z['degrees'])<.051
    assert abs(actual/abs(actual)-X/abs(X))<1e-6
    z['observedLag']=-math.degrees(cmath.phase(actual))
    if z['base']:assert abs(actual/response(z['floor'])-X)<1e-6
for z in out['double']:
    r,mu=z['r'],z['mu']
    # Solve via the ratio in the unforced second equation, then substitute in first equation.
    k=mu*(1+.016j*r)
    ratio=k/(k-mu*r*r)
    X=1/(1-r*r+.03j*r+k*(1-ratio))
    assert abs(abs(X)-z['A'])<.00051 and abs(abs(X*ratio)-z['B'])<.00051
    assert abs(response(z['abs'])/response(z['main'])-ratio)<1e-6
    assert abs(cmath.phase(response(z['main'])/X))<1e-6
from independent_beam import check_beam
for sample in out['fem']:check_beam(sample)
print({k:len(v) for k,v in out.items()})
out['sha256']=hashlib.sha256(scope['H'].read_bytes()).hexdigest()
Path('atlas-proof/p0.json').write_text(json.dumps(out,ensure_ascii=False),'utf8')
