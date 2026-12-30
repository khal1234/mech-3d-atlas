"""Read only the archived atlas and its reference ledger. No course-site access."""
import collections, hashlib, json
from pathlib import Path
from edition import A,read
refs=Path('references')
def sha(p):
    return hashlib.sha256(p.read_bytes().replace(b'\r\n', b'\n')).hexdigest()
def rows(pattern):
    for f in sorted(refs.glob(pattern)):
        for n,line in enumerate(read(f).splitlines(),1):
            yield f.name,n,line.split('|')
directory=json.loads(read(refs/'catalog.json'))
items=directory['items']
pinned=json.loads(read(refs/'base-modules.json'))
if not directory['hashes'].items() <= pinned.items():
    raise ValueError('조사 시점과 빌드 대상 원본이 다릅니다.')
for name,expected in pinned.items():
    actual=sha(A/'src'/name)
    if actual!=expected:
        raise ValueError(f"원본 변경 · {name} · {expected} → {actual}. 변경된 모듈과 해당 검증 사례를 먼저 대조한다.")
seen=collections.defaultdict(list)
extras=collections.defaultdict(list)
for f,n,(numbers,kind,key,times,memo) in rows('[0-9]*.txt'):
    assert len(key)==11 and kind in ('실','가','보'),(f,n)
    if kind=='실' and '사진' in memo:kind='사진'
    for k in numbers.split(','):
        assert k in items and not any(rec[1]==key for rec in seen[k]),(f,n)
        seen[k].append((kind,key,[int(t) for t in times.split(',')],memo))
for f,n,(k,name,href,scope) in rows('source-*.txt'):
    assert k in items and href.startswith('https://'),(f,n)
    extras[k].append((name,href,scope))
assert set(items)==set(seen)==set(extras)
demo={'11':'extrude','16':'film','20':'wear','21':'lathe','23':'mill','24':'hob'}
