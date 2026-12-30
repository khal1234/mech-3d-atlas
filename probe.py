from pathlib import Path
import subprocess,json,hashlib
from edition import H,modules_checked
modules=modules_checked()
from notebook import course_modules
extra,entries=course_modules({str(i):{'additional':[]} for i in range(1,62)},{str(i):dict(id=str(i),title=str(i))for i in range(1,62)})
assert len(entries)==36 and extra[0] in H.read_text('utf8')
process=subprocess.run(['node','--max-old-space-size=224','probe.cjs'],input=json.dumps(dict(modules=modules,extend=extra),ensure_ascii=False).encode(),stdout=subprocess.PIPE,check=True)
rows=json.loads(process.stdout)
output=dict(sha256=hashlib.sha256(H.read_bytes()).hexdigest(),rows=rows)
Path('atlas-proof/geometry-samples.json').write_text(json.dumps(output,ensure_ascii=False),'utf8')
print('samples',sum(len(x['points']) for x in rows))
report=['# 카메라를 제외한 200개 모형 변화 검사','',
'기존 61장면과 추가 36화면의 기본 조건을 탭별로 20시점에서 실행했다. 화면 이동, 자막, 2D 도해와 DOM 번호표를 제외했다. 보이는 물체별 월드 행렬과 일부 정점, 정점 수 및 표시 범위를 비교했다. 재질 색과 불투명도 변화는 별도 열에 적었다. 값은 19개 구간 중 직전 표본과 달랐던 구간 수다.','',
'한 물체의 화살표만 움직여도 변화로 집계될 수 있다. 축 대칭 물체의 회전은 실제 화면에서 안 보일 수 있다. 반대로 일부 정점만 샘플링해서 놓친 변화도 있을 수 있다. 모형의 물리적 타당성이나 모든 동작의 교육적 가치를 판정하는 수치가 아니다. 0인 행은 강조 색상, 안내문, 해석 결과가 바뀌는지와 실물의 변화가 필요한지 다시 본다.','',
'마지막 열은 선·점·화살표와 보조 표식을 제외하고 형상이나 위치가 바뀐 구간 수다. 이름과 도형 종류로 걸러내므로 재료의 운동을 단독 입증하지 않는다. x는 확장 번호다.','','| 번호 | 모형 | 위치·형상 또는 표시 대상 | 색·불투명도 | 표식 등 제외 |','|---|---|---:|---:|---:|']
for x in rows:
    m,c=[sum(bool(v) for v in x[z]) for z in ('geom','color')]
    b=sum(bool(z) for z in x['bodies'])
    report.append(f'| {x["k"]} | {x["name"]} | {m}/19 | {c}/19 | {b}/19 |')
    if b<=3:print(x['k'],x['i'],x['name'],m,c,b)
Path('모형변화검사.md').write_text('\n'.join(report)+'\n','utf8')
