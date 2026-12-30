from pathlib import Path
import subprocess,hashlib,json,lab_film
source=lab_film.film()
bundle=Path('기계공학-3D-도감-통합판.html').read_text('utf8')
assert source in bundle and 'stream.update(p)' in bundle
out=subprocess.run(['node','film-param.cjs'],input=source.encode(),stdout=subprocess.PIPE)
print(out.stdout.decode())
out.check_returncode()
Path('proof/film-parameters.json').write_text(json.dumps(dict(source=hashlib.sha256(source.encode()).hexdigest(),output=json.loads(out.stdout.decode()),exit=out.returncode),indent=2),'utf8')
