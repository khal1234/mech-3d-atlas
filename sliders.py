"""Isolated endpoint screening, not a model correctness test."""
from pathlib import Path
import subprocess,json,hashlib
scope={}
exec(Path('probe.py').read_text('utf8').split('process=subprocess.run')[0],scope)
js=Path('probe.cjs').read_text('utf8').split('const rows=[]')[0]+Path('checks/slider.cjs').read_text('utf8')
r=subprocess.run(['node','--max-old-space-size=240','-e',js],input=json.dumps({'modules':scope['modules'],'extend':scope['extra']},ensure_ascii=False).encode(),stdout=subprocess.PIPE,check=True)
rows=json.loads(r.stdout)
target=Path('atlas-proof/sliders.json')
target.write_text(json.dumps(dict(sha256=hashlib.sha256(scope['H'].read_bytes()).hexdigest(),rows=rows),ensure_ascii=False),'utf8')
unmoved=[x for x in rows if not x.get('switch') and not x['change'][0]]
same=[x for x in unmoved if not any(x['change'])]
zero=[x for x in same if not any(x['interior']['change'])]
n=sum(bool(x.get('switch')) for x in rows)
summary=f"표시되는 조절 항목 {len(rows)}건 가운데 탭을 바꾼 항목 {n}건, 3D 위치·형상·표시 대상 신호가 그대로인 항목 {len(unmoved)}건, 양끝에서 네 가지 신호가 모두 같은 항목 {len(same)}건이다. 이 중 내부 입력도 그대로인 항목은 {len(zero)}건이다."
print(summary)
print('no signal',[(x['k'],x['key']) for x in zero])
extra=[f"• {x['k']} {x['label']}에서 {x['key']}={x['interior']['mid']}일 때 최솟값 대비 형상, 색, 수치, 도해 변화 횟수는 {x['interior']['change']}다." for x in same]
doc=['# 조절 입력 양끝 비교','',summary,'',*extra,'',
'한 바퀴를 도는 조절기 양끝은 물리적으로 같은 지점이다. 중간값 검사는 전체 구간의 1/4에 가장 가까운 유효 입력으로 했다. 그래프와 수치로만 변화를 나타내는 경우도 별도 확인한다.','',
'기존 61장면과 확장 36화면을 포함한 통합판과 본문이 같은 장면 소스를 사용했다. 숨긴 항목은 제외하고 한 번에 한 변수를 최솟값과 최댓값으로 바꿨다. 비교 모드 전용 제한은 적용하지 않았다. 11·33·58·74·94%에서 바뀐 시점 수를 센다. 재조립 여부는 각 장면 선언을 따랐다. 브라우저에서 실제 슬라이더에 입력 이벤트를 보낸 검사는 49번에서 별도로 진행했다.','',
'행렬·일부 정점·표시 대상으로 형상 변화를 선별한다. 화살표나 축대칭 물체의 변화도 포함할 수 있다. 색은 재질과 투명도 및 표본 정점의 RGB 값이다. 동일 형상으로 나온 항목은 최소 입력을 반복해 잡음 여부도 [원자료](atlas-proof/sliders.json)에 남겼다. 정점 일부만 읽어 놓친 변화나 임의 배치에 따른 차이가 있을 수 있다. 수치만 바뀌어도 실제 현상을 바르게 전달하는지는 따로 판단한다.','',
'|장면|탭|키|범위|형상|색|수치|도해|','|---|---|---|---|---:|---:|---:|---:|']
for x in sorted(rows,key=lambda x:(x not in zero,x not in unmoved,x['k'].startswith('x'),int(x['k'].lstrip('x')))):
 d=x.get('change',['탭 전환','—','—','—'])
 doc.append('| '+' | '.join(map(str,[x['k'],x['label'].replace('|','∣'),x['key'],str(x['lo'])+' ~ '+str(x['hi']),*d]))+' |')
Path('입력변화검사.md').write_text('\n'.join(doc)+'\n','utf8')
assert not zero, [(x['k'],x['i'],x['key']) for x in zero]
