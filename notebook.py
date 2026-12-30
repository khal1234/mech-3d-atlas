"""Additional course entries share the atlas player, renderer and offline routing."""
import json,re
from pathlib import Path
base=Path(__file__).parent
def rows(filename):
    return [x.split('|') for x in (base/'references'/filename).read_text('utf8').splitlines() if x.strip()]
def course_modules(catalog,items):
    course=['기계공작법','기계요소설계','고체역학','피로파괴 및 소성역학','유한요소해석','기계재료','동역학','진동공학','로봇·메카트로닉스','유체역학','열역학','열전달','항공역학']
    sources=rows('expansion-sources.txt')
    head=(base/'lessons/kit.js').read_text('utf8')
    additions=[];lessons={}
    for n,(_,code,name,key,note,q) in enumerate(rows('expansion.txt'),1):
        path=base/'lessons'/('%02d.js'%n)
        if not path.exists():continue
        extra=[[title,url,scope] for sec,title,scope,url in sources if sec==code]
        title,url,scope=extra[0]
        sid='explore-%02d'%n
        part,chapter,num=map(int,code.split('.'))
        unit=str(chapter)+'장 · '+('확장' if key=='신규' or n==3 else '평면 비교' if n==35 else '보충')
        lessons[n]=dict(id=sid,title=name,courses=[course[part-1]],unit=unit,question=q)
        catalog[sid]=dict(title=title,url=url,note=scope,additional=extra[1:],label='',videos=[])
        if key.isdigit():
            back=items[key]['id']
            catalog[sid]['additional'].append(['관련 장면','#'+back,items[key]['title']])
            catalog[back]['additional'].append(['이어 보기','#'+sid,name])
        body=path.read_text('utf8')
        assert body.startswith('lesson('+str(n)+',')
        additions.append(body)
    return ['(function(){\n"use strict";\nconst directory='+json.dumps(lessons,ensure_ascii=False)+';\n'+head+'\n'+'\n'.join(additions)+'\n})();'],lessons
