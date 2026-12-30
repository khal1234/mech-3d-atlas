"""Compile the standalone 3D atlas from self-contained base/ and src/ trees."""
import json,re,subprocess
from edition import app_scenes
from notebook import course_modules
from pathlib import Path
from atlas_inputs import A,items,extras,seen,demo,read,sha
from build import three,src
def replace1(s,old,new):
    if s.count(old)!=1:raise ValueError(old)
    return s.replace(old,new,1)
def js(x):
    return json.dumps(x,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
def formal(s):
    endings={'한다':'합니다','했다':'했습니다','보인다':'보입니다','된다':'됩니다','온다':'옵니다','간다':'갑니다','내려온다':'내려옵니다','본다':'봅니다','준다':'줍니다','아니다':'아닙니다','않는다':'않습니다','있다':'있습니다','없다':'없습니다','남는다':'남습니다','다르다':'다릅니다','이다':'입니다','도해다':'도해입니다','별개다':'별개입니다','별도다':'별도입니다','자료다':'자료입니다','불가다':'불가합니다','참고다':'참고 자료입니다','진다':'집니다','난다':'납니다','킨다':'킵니다','춘다':'춥니다','른다':'릅니다','린다':'립니다','낸다':'냅니다','휜다':'휩니다','란다':'랍니다','짚는다':'짚습니다','붙는다':'붙습니다','삼는다':'삼습니다','읽는다':'읽습니다','않았다':'않았습니다','어렵다':'어렵습니다','필요하다':'필요합니다','굽는다':'굽습니다','다듬는다':'다듬습니다','다룹니다':'다룹니다','다룬다':'다룹니다','유용하다':'유용합니다'}
    return re.sub('('+'|'.join(endings)+r')(?=\.|$)',lambda m:endings[m[1]],s)
def create():
    catalog={}
    labels=dict(extrude='직접 압출',film='필름 인취',wear='공구 마멸',mill='상·하향 밀링',lathe='나사 절삭',hob='호빙')
    for i,x in items.items():
        title,url,note=extras[i][0]
        videos=[[{'실':'실물','가':'가상','사진':'사진'}[k],v,t,formal(m)] for k,v,t,m in seen[i] if k!='보']
        catalog[x['id']]=dict(title=title,url=url,note=formal(note),demo=demo.get(i),label=labels.get(demo.get(i),''),videos=videos,additional=[[t,u,formal(n)] for t,u,n in extras[i][1:]])
    added,lessons=course_modules(catalog,items)
    shell=read(A/'src/shell.html')
    shell=replace1(shell,'13과목 61장면',f'13과목 {len(items)+len(lessons)}장면')
    shell=replace1(shell,'</style>',read(src/'integrated.css')+'\n</style>')
    shell=replace1(shell,'<p class="question" id="sc-question"></p>','<p class="question" id="sc-question"></p>\n        <div class="fidelity-bar" id="sc-fidelity" hidden><span class="fid-tag" id="sc-fid-tag"></span><span class="fid-note" id="sc-fid-note"></span><a class="fid-jump" href="#lab-assumptions">가정·한계 전체 ↓</a></div>')
    shell=replace1(shell,'<div class="workbench">','''<div id="mode-row" hidden>
      <button id="watch-mode" type="button"></button>
      <button id="lab-mode" type="button">조건 조절·비교</button>
      <span>따라보기는 고정 조건의 확대 시연입니다.</span>
    </div>
    <div id="guided-stage" hidden></div>
    <div class="workbench" id="atlas-lab">''')
    shell=replace1(shell,'<div class="info-grid">','<div class="info-grid" id="lab-explanation">')
    shell=replace1(shell,'<div class="meta-foot">','''<div id="observations" hidden>
      <details id="investigate"><summary>영상에서 확인한 장면과 한계</summary><ul id="video-list"></ul></details>
    </div>
    <div class="meta-foot" id="lab-assumptions">''')
    shell=replace1(shell,'<button type="button" class="pill-btn" id="nav-home">전체 도감</button>','<button type="button" class="pill-btn" id="nav-home">전체 도감</button><a class="pill-btn atlas-back" href="https://mech-study-atlas.vercel.app/">← 전공 정리</a>')
    shell=replace1(shell,'<button type="button" id="btn-reset">','<button type="button" id="btn-focus" aria-pressed="false" hidden>요점 확대</button><button type="button" id="btn-reset">')
    doc=read(Path('공정연출.html'))
    doc=replace1(doc,'size();select(location.hash.slice(1),!reduce);',"size();select(window.frameElement.dataset.kind,!reduce);")
    doc=replace1(doc,'</style>','''header{display:none}body{background:#0d1a26}main{padding:0!important;max-width:none}
    #stage{height:475px}#steps{margin:8px 6px}#steps button{color:#aed1e6;background:#172738}
    #steps button b{color:#8ce4dd}#steps button[aria-pressed=true]{background:#d5fff7;color:#133547}#steps button[aria-pressed=true] b{color:#08756d}
    @media(max-width:1010px){#stage{height:410px}}
    @media(max-width:650px){#stage{height:300px}}
    </style>''')
    extra=replace1(read(src/'atlas-extension.js'),'__RESEARCH__',js(catalog))
    extra=replace1(extra,'__GUIDE_HTML__',js(doc))
    folder=A/'src/core'
    ui=read(folder/'ui.js')
    ui=replace1(ui,"    const links=new Map([...(info.refs||[]),...(dualMode?other.refs||[]:[])]);","""    const fidBar=$('sc-fidelity');
    if(fidBar){
      const course=(activeSpec.courses||[])[0]||'';
      const isProcess=course==='기계공작법';
      const isHybrid=course==='로봇·메카트로닉스'||course==='기계재료';
      const tagEl=$('sc-fid-tag');
      tagEl.textContent=isProcess?'공정·기구 원리 모형 · 정성 시각화':(isHybrid?'기구·미세구조 모형 · 척도 과장':'해석식 연동 모형 · 시각화 척도');
      tagEl.classList.toggle('is-analytic',!isProcess);
      const rawAssump=String(info.assumptions||'').replace(/\\s+/g,' ').trim();
      const firstSent=rawAssump?(rawAssump.split(/(?<=[.다요])\\s+/)[0]||rawAssump):'정성 원리와 핵심 메커니즘 이해를 위해 치수·시간·외란 척도를 단순화했습니다.';
      const brief=firstSent.length>150?firstSent.slice(0,149)+'…':firstSent;
      setMarkup($('sc-fid-note'),window.SVG2D.fmtMathHtml(brief));
      fidBar.hidden=false;
    }
    const links=new Map([...(info.refs||[]),...(dualMode?other.refs||[]:[])]);""")
    ui=replace1(ui,'  function showView(name) {',extra+'\n  function showView(name) {\n    closeLesson();')
    ui=replace1(ui,'    eng.setCameraFromSpec(spec);remount();','    eng.setCameraFromSpec(spec);remount();\n    lessonSources(spec,startDual);')
    shots={}
    for line in read(Path('references/camera.txt')).splitlines():
        n,t,factor,x,y,title,*notes=line.split('|')
        assert items[n]['id'] not in shots and (len(notes)==1 or len(notes)==len(items[n]['variants']))
        shots[items[n]['id']]=[float(t),float(factor),float(x),float(y),title,*notes]
    guide=replace1(read(src/'study-camera.js'),'__OBSERVATION_TABLE__',json.dumps(shots,ensure_ascii=False))
    ui=replace1(ui,'  function bindGlobal() {',guide+'\n'+read(src/'attention.js')+'\n  function bindGlobal() {\n    bindFocus();')
    ui=replace1(ui,'    if(playing)requestFrame();','    syncHold();if(playing&&!held)requestFrame();')
    ui=replace1(ui,'    prepare(spec,startDual);','    resetDirecting();prepare(spec,startDual);')
    ui=replace1(ui,'    enterVariant(i);','    held=0;enterVariant(i);')
    ui=replace1(ui,'    setMarkup($(\'cap-stage\'),fmtMath(s.title));',"    directView(a,s);setMarkup($('cap-stage'),fmtMath(s.title));")
    ui=replace1(ui,'progress=Math.min(1,progress+dt*rate/playSpan(activeSpec));','if(advanceStudy(dt)){lastFrameTs=ts;return}')
    ui=replace1(ui,'if (engine && activeSpec) { engine.setCameraFromSpec(activeSpec);','if (engine && activeSpec) { freeCamera();engine.setCameraFromSpec(activeSpec);')
    ui=replace1(ui,'=> { progress = 0; playing = true;', '=> { held=0;progress = 0; playing = true;')
    ui=replace1(ui,'progress=st.at;lastFrameTs=0;', 'held=0;progress=activeSpec.stageSeek?.(stateFor(activeVariantIdx),st)??st.at;lastFrameTs=0;')
    ui=replace1(ui,"progress = Number(e.target.value) / 1000;", "held=0;progress = Number(e.target.value) / 1000;")
    ui=replace1(ui,'setProgress: p => { playing = false;', 'setProgress: p => { held=0;playing = false;')
    ui=replace1(ui,'setCamera:(yaw,pitch,dist)=>{initEngine()', 'setCamera:(yaw,pitch,dist)=>{freeCamera();initEngine()')
    ui=replace1(ui,'progress, playing, dualMode, cutaway, activeVariantIdx,','progress, playing, dualMode, cutaway, activeVariantIdx,directing,held:timeLeft(),shot:activeSpec&&engine?.target?shotAt(stateFor(activeVariantIdx)):null,view:engine?.target?[...engine.target.toArray(),engine.yaw,engine.pitch,engine.dist]:[],')
    engine=read(folder/'engine3d.js')
    engine=replace1(engine,"if (!obj.isMesh || obj.userData.isHelper","if (obj.userData.noShadow || !obj.isMesh || obj.userData.isHelper")
    modules=[read(folder/name) for name in ('cad3d.js','diagram2d.js')]+[engine,ui]
    modules.extend(app_scenes())
    modules.extend(added)
    threejs='/*'+read(three/'LICENSE')+'*/\n'+read(three/'build/three.min.js')
    app='\n;\n'.join(modules)
    assert '</script>' not in app.lower()
    for js_code in (threejs,app):subprocess.run(['node','--check'],input=js_code.encode(),check=True)
    html=replace1(replace1(shell,'/*__THREE_BUNDLE__*/',threejs),'/*__APP_BUNDLE__*/',app)
    target=Path('기계공학-3D-도감-통합판.html')
    data=html.encode()
    target.write_bytes(data)
    print(target,sha(target))
if __name__=='__main__':create()
