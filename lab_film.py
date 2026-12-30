"""Use the same continuous envelope in the demonstration and both adjustable views."""
from pathlib import Path
from lab_geometry import change
def film():
    raw=Path('src/film.js').read_text('utf8')
    a=raw[raw.index('  const T='):raw.index('  const rise=')]
    a=change(a,'R=.82','R=.29*ctx.params.bur, frostY=.64+.50*ctx.params.air')
    a=change(a,'nip=4.02, end=5.05','nip=3.095, end=3.83')
    a=change(a,'blend(.33,R,ease(y,0,1.5))','blend(.29,R,ease(y,0,frostY))')
    a=change(a,'ease(y,2.37,3.94)','ease(y,1.48,2.99)')
    b=raw[raw.index('    const root='):raw.index('    box(root,3.68')]
    c=raw[raw.index('    const rolls='):raw.index('    const steps=')]
    for old,new in [('.108,4.84,.108,frame,side*1.586,1.773,-.58','.108,3.84,.108,frame,side*1.82,1.18,-.58'),
                    ('side*1.586,-.62','side*1.82,-.7135'),('.15,.39,.95,frame,side*1.586,nip,-.16','.15,.22,.95,frame,side*1.82,nip-.196,-.16'),
                    ('roll,2.83','roll,3.30'),('sign*1.4475','sign*1.6825'),('sign*1.5815','sign*1.815'),('sign*1.685','sign*1.92'),
                    ('2.828','3.298'),('1.49+v*.024','frostY+(v-.5)*.024'),('length:20','length:23'),('.06+(i-9)*.092','.03+(i-11)/11')]:
        c=change(c,old,new)
    c=c.replace("i===9?","i===11?")
    c=c.replace("    function sheet", "    CAD.tag(root,'nip');\n    function sheet")
    c=c.replace('obj.name=name;', "obj.name=name;if(name!=='film')obj.userData.noCollision=true;CAD.tag(obj,name==='frost'?'frost':'bubble');")
    return 'window.filmLine=function(ctx){\n'+a+b+c+"""
    // v_exit/v_die=6. Integrate a linear acceleration in time below the frost line.
    const V=(end+5*frostY/7)/.94,tf=12*frostY/(7*V);
    function rise(dt){
      const u=dt/tf;
      return dt<tf?frostY*(u+2.5*u*u)/3.5:frostY+V*(dt-tf);
    }
    function update(time){
      for(const {obj,start} of bands){
        const dt=time-start,half=obj.name==='tracer'?.010:.0016;
        obj.visible=dt>=-half&&dt<.94+half;
        if(obj.visible)obj.fill((s,v)=>section(Math.max(0,Math.min(end,rise(dt+(v*2-1)*half))),s,.0001));
      }
      for(const {side,rotor} of rolls)rotor.rotation.x=side*time*V/roll;
    }
    update(0);
    return {root,update,nip,frostY,R,rise,section,V};
  };
"""
def adapt(s):
    i=s.index('      // Rising translucent polymer')
    j=s.index('      // ---- VARIANT 1: STRETCH',i)
    s=s[:i]+"""      const stream=window.filmLine(ctx),bubbleR=stream.R;
      stream.root.position.y=baseTop+.74;
      bfGrp.add(extBarrel,dieOuter,diePolymerSlit,dieMandrel,airCorePipe,airRing,stream.root);

"""+s[j:]
    i=s.index('            frostRing.scale.setScalar')
    j=s.index('          } else {',i)
    s=s[:i]+'            stream.update(p);\n'+s[j:]
    for before,after in [('bubble:[-bubbleR,baseTop+1.98,.05]','bubble:[-bubbleR,baseTop+2.04,.05]'),
                         ('frost:[bubbleR,frostRing.position.y,.05]','frost:[bubbleR,baseTop+.74+stream.frostY,.05]'),
                         ('nip: [0.35, baseTop + 3.30, 0.55]','nip: [0.35, baseTop+.74+stream.nip, .327]'),
                         ('용융 수지가 환형 다이를 통해 얇은 튜브로 나옵니다.','환형 다이에서 올라오는 금색 띠를 따라가세요. 가는 선은 같은 시간 간격으로 표시한 재료입니다.'),
                         ("at: 0.25, title: '공기 팽창'", "at: 0.14, title: '공기 팽창'"),
                         ("at: 0.55, title: '냉각·고화'", "at: 0.47, title: '냉각·고화'"),
                         ('에어링 냉각으로 프로스트 라인(고화선)을 지나며 필름이 투명→반투명하게 고정됩니다.','남색 고화선 위에서는 둘레가 일정합니다. 금색 띠는 계속 올라가면서 앞뒤로 납작해집니다.'),
                         ('안내판이 기포를 납작하게 모으면 닙 롤이 필름을 위로 당깁니다.','닙 롤 사이를 지나면 관이 두 겹으로 접힙니다. 펴진 폭은 고화선 둘레의 절반에 가깝습니다.')]:
        s=change(s,before,after)
    return s
