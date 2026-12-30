"""One set of modules for the browser, the numerical probes and regression tests."""
from pathlib import Path
import json,hashlib
import lab_geometry,lab_film,lab_radiation,lab_cutting
from lab_geometry import change
A=Path('base')
src=Path('src')
H=Path('기계공학-3D-도감-통합판.html')
def read(p):return p.read_text('utf-8-sig')
def between(s,a,b,value):
    i=s.index(a)
    j=s.index(b,i+len(a))
    return s[:i]+value+s[j:]
def forming(s):
    # Allow room for the time labels even at the largest reservoir setting.
    s=change(s,"let a='',x=t=>88+t*151;", "let a='',x=t=>88+t*140;")
    s=change(s,"end*151,14,", "end*140,14,")
    s=change(s,"151*Math.min(d.t,end)", "140*Math.min(d.t,end)")
    s=change(s,"x(end)+22,y+4,end.toFixed(2)", "x(end)+31,y+4,end.toFixed(5)")
    s=change(s,"210,234,d.status,'#79e4ce'", "210,234,d.status+'  ·  경과 '+d.t.toFixed(5),'#79e4ce'")
    # The slider can cross a freezing threshold inside one two-decimal interval.
    # Display the same unrounded state that determines the status, to five places.
    s=change(s,"d.t.toFixed(2)+' / '+d.C.toFixed(2)", "d.t.toFixed(5)+' / '+d.C.toFixed(5)")
    s=change(s,"d.N.toFixed(2)+' / '+d.R.toFixed(2)", "d.N.toFixed(5)+' / '+d.R.toFixed(5)")
    lead=s.index("    id: 'mold-draft-core'")
    i=s.index("    stages: [",lead)
    j=s.index("    info: {",i)
    s=s[:i]+read(src/'draft.js')+'\n'+s[j:]
    s=change(s,"구배 0°·부적절 분할면(손상·언더컷)","언더컷·중자 받침 누락")
    s=change(s,"구배각 0°나 부적절한 분할면에서 모형을 빼면 주형 벽과 중자에 어떤 일이 생기나요?","모형을 뺀 다음 중자를 왜 따로 얹을까요? 모형의 구배와 중자 받침은 각각 어떤 역할을 할까요?")
    s=change(s,"사형에서 모형을 수직으로 빼낼 때 마찰로 모래벽이 뜯기지 않도록 분할면 기준 1~3°의 구배각(Draft)을 줍니다. 또한 내부 중공을 만드는 중자는 양단의 코어 프린트(Core Print)로 위치와 부력을 지지합니다.","모형을 빼는 방향에서 측벽을 조금 기울여 인출 중 생기는 마찰을 줄입니다. 모형 양쪽의 코어 프린트가 남긴 자리는 사각 중자의 끝을 받칩니다. 상형은 중자를 놓은 다음 닫습니다.")
    s=change(s,"언더컷이 분할선과 어긋나 있으면 직선 인출 자체가 불가능하며, 코어 프린트 길이가 짧으면 용탕 부력 때문에 중자가 위로 뜹니다.","구배가 0°면 측벽의 여유가 없고, 언더컷은 모래에 기하학적으로 걸립니다. 두 현상은 다릅니다. 주입 전 중자가 처지는 현상과 주입 후 용탕이 가하는 부력도 구분하세요.")
    s=change(s,"모형과 중자의 탄성 변형은 무시한 기하학적 간극 해석 모델입니다.","테이퍼부 높이는 80 mm입니다. 절단면에서 구배와 안착 위치를 봅니다. 모래 조각과 중자의 낙하 속도는 설명을 위한 예시이며 파괴·주입 해석은 포함하지 않습니다.")
    s=change(s,"    thumbAt: 0.72,\n    camera: { pos: [3.2, 3.0, 7.6]", "    defaultCutaway: true,\n    thumbAt: 0.72,\n    camera: { pos: [3.2, 3.0, 7.6]")
    # Old piercing and extrusion bodies are discarded, not merely hidden.
    s=between(s,'      // ---- MANNESMANN ----','      // ---- RING ROLLING ----','')
    s=change(s,'root.add(manGrp, ringGrp);','root.add(ringGrp);')
    s=between(s,"          const isMan = state.variantId === 'mannesmann';",'            mainRoll.rotation.y =','          {\n')
    s=between(s,'          return {\n            skewRoll: [0.0, midY','        }\n      };\n    },\n    readout(state)',"          return {};\n")
    s=change(s,'      // ---- RING ROLLING ----',"""      if(ctx.variantId==='mannesmann')return window.formingMotion.piercing(ctx);
      // ---- RING ROLLING ----""")
    # The lower guide must clear the bed, and the moving outer rim must clear its post.
    s=change(s,"const bedRing = CAD.box(5.6, 0.25, 2.8,", "const bedRing = CAD.box(5.97, 0.14, 3.72,")
    s=change(s,"bedRing.position.set(0, baseTop + 0.125, 0);","bedRing.position.set(.06, baseTop+.07, 0);")
    s=change(s,"const axPost = makeCol(.10,1.75,2.55,0,baseTop,'dark');",
      """const axPost = makeCol(.10,1.57,2.55,0,baseTop+.14,'dark');
      [axPost,mainRoll,mandrelRing,axTop,axBot,bedRing].forEach((o,i)=>o.name=['roller-post','drive','mandrel','upper-idler','lower-idler','ring-bed'][i]);
      const posts=[axTop,axBot].map((guide,i)=>{
        const axle=CAD.cyl(.055,.055,.315,'dark',{axis:'x',radialSegs:16,partId:'frame'});
        axle.position.y=guide.position.y;ringGrp.add(axle);
        const tick=CAD.box(.028,.038,.09,'die',{partId:'frame'});
        tick.position.set(-.254,.09,0);guide.add(tick);
        return axle
      });
      const stems=[mainRoll,mandrelRing].map(o=>{
        const stem=CAD.cyl(.113,.113,.135,'dark',{radialSegs:20,partId:'frame'});
        stem.position.y=baseTop+.2075;ringGrp.add(stem);return stem
      });""")
    s=change(s,'axPost.position.x = axTop.position.x + .36;', '')
    s=change(s,"axBot.position.x = axTop.position.x = ringMesh.position.x + d.mean;",
        """axBot.position.x = axTop.position.x = ringMesh.position.x + d.mean;
            axPost.position.x=axTop.position.x+.55;
            posts.forEach(o=>o.position.x=axTop.position.x+.3975);
            stems[0].position.x=mainRoll.position.x;stems[1].position.x=mandrelRing.position.x;""")
    s=change(s,"      root.add(ringGrp);","""      root.add(ringGrp);
      // Place paint on the moving faces. The cutaway plane stays in the laboratory frame.
      const mainPaint=CAD.box(.53,.012,.086,'die',{partId:'skewRoll'});
      mainPaint.position.set(.40,.732,0);mainRoll.add(mainPaint);
      const pinPaint=CAD.box(.18,.012,.056,'die',{partId:'plug'});
      pinPaint.position.set(.14,.732,0);mandrelRing.add(pinPaint);
      const marks=Array.from({length:8},(_,i)=>{
        const stripe=CAD.box(1,.012,i===0?.093:.042,i===0?'dark':'steelLight',{partId:'workpiece'});
        stripe.name='ring-scale-'+i;stripe.userData.noCollision=true;ringGrp.add(stripe);return stripe
      });
      const step=1/384,rot=[];
      let prev;
      for(let i=0;i<=384;i++){
        const d=ringSection({...ctx,p:i*step});
        const v0=TAU*2.4*.75,speed=[-v0/d.outer,-v0*d.inner/d.outer/.28,v0*d.mean/d.outer/.17];
        rot.push(i?speed.map((v,j)=>rot[i-1][j]+(v+prev[j])*.5*step):[0,0,0]);
        prev=speed
      }""")
    s=change(s,"mandrelRing.rotation.y = -mainRoll.rotation.y * .75 / .28;", """const idx=Math.min(383,Math.floor(p/step));
            const [angle,mandrel,guideAngle]=rot[idx].map((v,i)=>v+(rot[idx+1][i]-v)*(p/step-idx));
            mandrelRing.rotation.y=mandrel;axBot.rotation.x=guideAngle;axTop.rotation.x=-guideAngle;
            root.userData.rolling=[angle,mandrel,guideAngle];
            marks.forEach((stripe,i)=>{
              const a=angle+TAU*i/8;
              stripe.position.set(ringMesh.position.x+d.mean*Math.cos(a),ringMesh.position.y+.417,-d.mean*Math.sin(a));
              stripe.visible=(!ctx.cutaway||stripe.position.z<-.06)&&!(Math.cos(a)>.45&&Math.abs(stripe.position.z)<.16);
              stripe.rotation.y=a;stripe.scale.x=d.wall*.84
            });""")
    s=change(s,'pos: [2.6, 4.6, 6.6], target: [0, -0.50, 0], fov: 36, span: 5.8','pos: [2.15, 3.76, 8.01], target: [0, -0.82, 0], fov: 36, span: 6.55')
    s=change(s,"{ id: 'mannesmann',","{ id: 'mannesmann',hiddenParams:['dr'],")
    s=change(s,'hasCutaway: true, defaultCutaway:false,\n    period: 11,','hasCutaway: true, defaultCutaway:true,\n    period: 11,')
    s=change(s,"label: '만네스만 경사 롤 천공', presetParams: { dr: 0.30, beta: 9 }","label: '만네스만 경사 롤 천공', presetParams: { beta: 8 }")
    s=change(s,"{at:0,title:'빌릿 물림',desc:'봉이 경사진 구동 롤 사이에 들어갑니다.'}","{at:0,title:'경사 롤 사이의 봉',desc:'정상 상태입니다. 절개를 켜면 금색 띠와 가운데 플러그가 보입니다. 절개를 끄면 띠 위 표점이 전진하면서 돌아갑니다.'}")
    s=change(s,'봉이 이음매 없는 관으로 가공됩니다. 압하율은 설정 예시이며 치수는 개념도입니다.','같은 양의 금속이 얇은 관 벽을 이루어 출구에서 띠 간격이 더 넓어집니다.')
    s=change(s,"['천공 압하율', `${Math.round(dr * 100)}%`]", """['입구 대비 롤 간극', '87.5% 고정'],
            ['출구 / 입구 속도비', (.46**2/(.49**2-.36**2)).toFixed(3)+'배'],
            ['롤 원주속도의 이송 성분', (100*Math.sin(beta*Math.PI/180)).toFixed(1)+'%']""")
    s=change(s,'링 높이(h) 일정 및 이상 체적 보존 가정의 교육용 해석입니다.','천공에서 봉 지름과 롤 간극 비는 문헌 사례 120 대 105입니다. 롤 크기와 길이, 관 단면은 보기 좋게 단순화했고 가이드와 타원 변형, 미끄럼을 생략했습니다. 경사에 따른 회전은 목 단면의 무미끄럼 근사입니다. 링은 높이를 일정하게 두고 안팎의 접촉점과 높이 안내 롤 중앙에서 원주속도를 일치시켰습니다. 폭 방향 미끄럼과 탄성 변형은 생략했습니다.')
    first=s.index("    id: 'extrusion-drawing'")
    tail=s[first:]
    tail=change(tail,"{ id: 'indirect', label: '간접 압출(벽 상대마찰 소거)'","{ id: 'indirect', hiddenParams:['mu'],label: '간접 압출(벽 상대마찰 소거)'")
    tail=change(tail,'    hasCutaway: true,\n    period: 11,\n    rebuildOnParam: false,\n    variants: [\n      { id: \'direct\'',"""    hasCutaway: true, defaultCutaway:true,
    period: 11,
    rebuildOnParam: true,
    sharedParams:['ratio'],
    variants: [
      { id: 'direct'""")
    tail=change(tail,'왜 직접 압출은 초기에 하중 피크가 크고, 간접 압출은 용기 벽 마찰이 사라질까요?', '같은 거리만큼 램을 밀 때, 금속은 어느 쪽으로 얼마나 길게 나올까요?')
    tail=change(tail,'직접 압출은 빌릿 전체가 고정된 컨테이너 벽을 긁으며 전진해 큰 마찰 저항과 초기 하중 피크, 그리고 다이스 코너의 사역대(Dead-Metal Zone)가 발생합니다. 간접 압출은 중공 램의 다이스가 정지한 빌릿 속으로 들어가므로 벽 상대마찰이 소거됩니다.','직접 압출은 빌릿과 용기 벽 사이에 미끄럼이 생기며 다이 모서리에 정체 구역이 남을 수 있습니다. 간접 압출에서는 중공 램의 다이가 들어가고, 용기 벽에 닿아 있는 빌릿은 제자리에 머뭅니다. 두 공정의 길이는 다이 출구를 기준으로 비교합니다.')
    tail=change(tail,'간접 압출(벽 상대마찰 소거)','간접 압출 · 중공 램')
    tail=between(tail,"      { at: 0.0, title: '빌릿 장입'","    ],\n    parts:", """      {at:0,title:'다이가 채워진 상태',desc:s=>s.variantIndex?'오른쪽 끝막이와 가까운 띠를 보세요. 소재를 담은 용기는 움직이지 않습니다.':'금색 띠가 어느 위치에서 얇아지는지 살펴보세요. 오른쪽 다이는 고정돼 있습니다.'},
      {at:.20,title:'상대운동',desc:s=>s.variantIndex?'왼쪽 중공 램의 금색 줄이 하나씩 용기 안으로 들어갑니다. 오른쪽 벽 근처의 재료는 제자리에 남습니다.':'램이 오른쪽으로 밀면 빌릿이 용기 벽을 따라 미끄러집니다. 금색 벽 표시는 마찰 기여가 줄며 짧아집니다.'},
      {at:.44,title:'단면 감소',desc:s=>s.variantIndex?'재료가 다이를 통과해 왼쪽 중공 램 속으로 나옵니다. 길이는 움직이는 다이 출구부터 잽니다.':'다이 앞의 어두운 적색 쐐기는 정체 구역의 예입니다. 중심부 금색 띠는 다이를 통과하며 길어집니다.'},
      {at:.82,title:'길이 비교',desc:s=>'압출비가 '+s.params.ratio.toFixed(1)+'배이므로 다이 기준으로 늘어난 길이는 램 이동 거리의 '+s.params.ratio.toFixed(1)+'배입니다.'}
""")
    tail=between(tail,'    mount(ctx) {','    info: {',read(src/'extrusion-ui.js'))
    tail=change(tail,'압출비(R=A0/Af)가 커지면 하중은 ln(R)로 증가하므로 열간 가공이나 윤활 개선이 필수입니다.','ln R은 이상 변형률입니다. 실제 하중에는 재료의 유동응력, 접촉, 마찰과 불균일 변형도 영향을 줍니다.')
    tail=change(tail,'이상 소성 변형률 ln(R)과 선형 감소 마찰 항으로 구성한 교육용 정성 비교 곡선입니다.','채워진 다이에서 시작해 정상 압출 일부만 보입니다. 길이는 체적 보존으로 계산합니다. 하중은 정성 모형으로 시작 충전과 최종 버트는 생략했습니다. 간접 탭은 직접 압출 비교선의 마찰계수를 0.20으로 고정합니다.')
    return s[:first]+tail
def solids(s):
    # 한 응력 단위의 길이는 두 축에서 같고 영벡터는 방향이 없다.
    mohr_start = s.index('  function mohrState(')
    mohr_end = s.index('  function torsionCalc(', mohr_start)
    mohr = s[mohr_start:mohr_end]
    mohr=change(mohr, 'const px = sig => cx0 + (sig - m.avg) * sc * 0.92;', 'const px = sig => cx0 + (sig - m.avg) * sc;')
    mohr=change(mohr, 'const zeroX = cx0 - m.avg * sc * 0.92;', 'const zeroX = px(0);')
    mohr=change(mohr, 'const rad = Math.max(12, m.R * sc);', 'const rad = m.R * sc;')
    mohr=change(mohr, '      // 모어원 원주', '      if (m.R === 0) {\n        s += `<circle cx="${cX}" cy="${cy0}" r="3.5" fill="#f59e0b"/>`;\n        s += SVG.badge(296, 56, \'모어원 · 한 점\', \'#2dd4bf\', \'middle\');\n        s += SVG.badge(296, 254, \'R = 0 · 모든 방향이 주방향\', \'#cbd5e1\', \'middle\');\n        return SVG.wrap(s, \'응력 변환과 모어원\', \'무하중\');\n      }\n      // 모어원 원주')
    mohr=change(mohr, '      if (m.sn >= 0) s += SVG.arrow', '      if (m.sn > 1e-9) s += SVG.arrow')
    mohr=change(mohr, '      else s += SVG.arrow(f0[0]', '      else if (m.sn < -1e-9) s += SVG.arrow(f0[0]')
    mohr=change(mohr, '      s += SVG.arrow(f1[0]', '      if (Math.abs(m.tnt) > 1e-9) s += SVG.arrow(f1[0]')
    mohr=change(mohr, '      if (Math.abs(m.thetaDeg) > 3) {', '      if (m.R > 0 && Math.abs(m.thetaDeg) > 3) {')
    mohr=change(mohr, '`주응력각 θₚ = ${fmt(m.thetaPDeg, 1)}°`', "m.R === 0 ? '모든 절단면이 주면' : `주응력각 θₚ = ${fmt(m.thetaPDeg, 1)}°`")
    mohr=change(mohr, '      if (idx === 0) {', "      if (m.R === 0) {\n        return [{ kind: 'datum', baseFrom: [-2.4, barY, 0.62], baseTo: [2.4, barY, 0.62], label: '무하중 · 모든 절단면이 주면', color: '#2dd4bf' }];\n      }\n      if (idx === 0) {")
    mohr=change(mohr, "        ];\n      }\n      return [\n        { kind: 'datum', baseFrom: [-2.4, barY, 0.62]", "        ].filter((_, i) => Math.abs(i === 0 ? m.sn : m.tnt) > 1e-9);\n      }\n      return [\n        { kind: 'datum', baseFrom: [-2.4, barY, 0.62]")
    mohr=change(mohr, 'arrowN.visible = Math.abs(m.sn) > 0.8;', 'arrowN.visible = Math.abs(m.sn) > 1e-9;')
    mohr=change(mohr, 'arrowT.visible = Math.abs(m.tnt) > 0.8;', 'arrowT.visible = Math.abs(m.tnt) > 1e-9;')
    mohr=change(mohr, 'const maxAbs = Math.max(45, Math.abs(m.avg) + m.R + 12);', 'const maxAbs = m.isPure && m.R > 0 ? m.R * 1.3 : Math.max(45, Math.abs(m.avg) + m.R + 12);')
    mohr=change(mohr, "'순수 전단 상태' : '일반 평면응력'", "'순수 전단 · 자동 축척' : '일반 평면응력'")
    s=s[:mohr_start]+mohr+s[mohr_end:]
    s=change(s,'botShell.rotation.x = Math.PI * 0.5;', 'botShell.rotation.x = 0;')
    s=change(s,'topShell.rotation.x = Math.PI * 0.5;', 'topShell.rotation.x = 0;')
    s=change(s,"(y0 - R * 0.82) - (FLOOR_Y + 0.22)","(y0 - R) - (FLOOR_Y + 0.22)")
    s=between(s,"const capRing = CAD.tubeHollow(R, rIn, 0.05,", "capR.add(capMesh, capRing);","""const capRing=new T.Mesh(new T.RingGeometry(rIn,R,48),CAD.mat.cutCap);
        capRing.rotation.y=-Math.PI/2;
        """)
    s=between(s,'const openY = state.cutaway ? 0.42','            CAD.updateArrow3D(hoopF,',"""const p=state.p, extra=state.cutaway?.20:0;
            const first=CAD.smooth(p,.075,.30)*(1-CAD.smooth(p,.385,.52));
            const second=CAD.smooth(p,.52,.725);
            const sHoop=1.1*c.lvl,sAx=sHoop/2;
            topShell.position.y=y0+first*(1.26+extra);
            capR.position.x=L/2+second*(.94+extra);
            """)
    s=change(s,'fluidCore.scale.set(1, 1, 1);',"""hoopF.visible=hoopB.visible=topShell.position.y-y0>sHoop+.05;
            axR.visible=capR.position.x-L/2>sAx+.06;""")
    s=change(s,'cutPart: [0.5, y0 + 1.1, 0],',"""cutPart: capR.position.x>L/2+.1?[capR.position.x+.73,y0+.75,0]:[.5,topShell.position.y+.96,0],""")
    s=change(s,'stressVec: [0, y0 + 0.65, R]',"stressVec: axR.visible?[L/2+.29,y0,R]:[0,y0+.38,R]")
    s=change(s,'내압이 원통 벽을 바깥으로 밉니다.','닫힌 원통에 내압이 작용합니다. 벽 두께와 절단 간격은 확대했습니다.')
    s=change(s,'길이 방향으로 잘라 양쪽 벽이 내압을 버티는 모습을 봅니다.','위 절반을 들어 내면 두 절단면에 원주응력이 작용합니다. 이어서 다시 닫습니다.')
    s=change(s,'끝판을 떼면 축 방향으로 힘을 받는 고리 모양 단면이 보입니다.','이번에는 오른쪽 끝판을 떼어 축방향 응력을 받는 고리 단면을 봅니다.')
    # Eccentricity is measured along the 180 mm side both in plan and in elevation.
    s=change(s,'bw = 84, hh = 126','bw = 126, hh = 84')
    s=change(s,'colW = 1.4, colD = 0.95','colW = 1.8, colD = 1.2')
    s=change(s,'민트색 띠는 단면의 핵입니다.','민트색 띠는 이 방향에서 인장이 생기지 않는 하중 위치입니다.')
    s=change(s,'const inKern = e <= eKern + 1e-6;', 'const inKern = e <= eKern + 1e-12;')
    s=change(s,'root.add(naPlane);',"""root.add(naPlane);
        const shoe=CAD.box(.12,.15,.64,'brass',{partId:'cutPart',bevel:.014});
        shoe.position.set(0,colY0+colH+.215,0);
        // The band indicates the kern on the chosen diameter. It is printed on the plate.
        kernBand.scale.set(1,.04,(colD+.12)/(colD+.16));
        kernBand.position.y=colY0+colH+.1408;
        shoe.position.y+=.0016;
        const line=CAD.box(.024,colH,.019,'dark',{partId:'stressVec'});
        line.position.set(0,colY0+colH/2,colD/2+.011);
        root.add(shoe,line);""")
    s=change(s,'CAD.updateArrow3D(loadArrow, [eX,','shoe.position.x=eX; CAD.updateArrow3D(loadArrow, [eX,')
    s=change(s,'[eX, colY0 + colH + 0.16, 0]','[eX, colY0 + colH + .3, 0]')
    s=between(s,'const t = sig < 0','            colA.setXYZ(i, cl.r, cl.g, cl.b);',"""const cl=new T.Color(0xe4ecee).lerp(new T.Color(sig>0?0xc3371a:0x163e9d),Math.min(1,Math.sqrt(Math.abs(sig)/(sig>0?3.7:13))));
""")
    s=change(s,'naPlane.visible = Math.abs(c.yNAMm) <= 90;',"""naPlane.visible=line.visible=Math.abs(c.yNAMm)<=90+1e-8;
          line.position.x=CAD.clamp(naX,-colW/2,colW/2);""")
    s=between(s,"const x0 = 300, top = 84, bot = 212;",'s += SVG.badge(300, 248,',"""const left=222,right=378,y=124,yL=y-c.sigMax*7,yR=y-c.sigMin*7;
        const neg='rgba(56,189,248,.25)',pos='rgba(239,68,68,.22)';
        s+=SVG.badge(300,64,'왼쪽 끝에서 오른쪽 끝까지의 응력','#e2effa','middle');
        s+=SVG.badge(300,88,'인장 (+) ↑','#f97316','middle');
        if(c.sigMax>0){
          const n=left+(right-left)*(90+c.yNAMm)/180;
          s+=SVG.polygon([[left,y],[left,yL],[n,y]],pos,'#f97316',2);
          s+=SVG.polygon([[n,y],[right,yR],[right,y]],neg,'#38bdf8',2);
        }else s+=SVG.polygon([[left,y],[left,yL],[right,yR],[right,y]],neg,'#38bdf8',2);
        s+='<path d="M210 124 H390" stroke="#e2effa" stroke-width="1.5"/>';
        s+=SVG.badge(300,220,'압축 (−) ↓','#38bdf8','middle');
        """)
    # The guide and nodal solution must be shown under the same load.
    s=change(s,'const anim = 0.2 + 0.8 * CAD.smooth(state.p, 0.08, 0.72);',"""const anim = 0.2 + 0.8 * CAD.smooth(state.p, 0.08, 0.72);
          ghostGrp.children.forEach((o,k)=>{
            const g=o.geometry.attributes.position,B=beamY+(k?-1:1)*sol.H*scY/2;
            for(let j=0;j<g.count;j++){
              const u=j/(g.count-1);
              const dy=-(sol.exactEB*.5*u*u*(3-u)+(sol.exact-sol.exactEB)*u)*dispExag;
              g.setY(j,B+dy*anim);
            }
            g.needsUpdate=true;o.frustumCulled=false
          });""")
    s=change(s,"tipDrop + 0.85, 0], [xStart + scX,", "tipDrop + 0.04 + 0.81*anim, 0], [xStart + scX,")
    s=change(s,"tipLoad: [xStart + scX, beamY + 0.75, 0]", "tipLoad: loadArr.position.toArray()")
    s=change(s,"const s = getFEM(type, nx, nu);\n      return [","const s = getFEM(type, nx, nu),f=.2+.8*CAD.smooth(state.p,.08,.72);\n      return [['현재 하중',fmt(100*f,1)+' kN'],")
    for v in ('s.tipDefl * 1000','s.exact * 1000','s.maxVM'):
        s=change(s,'fmt('+v+',','fmt(f*'+v+',')
    s=change(s,'자유단에 인가된 100 kN 집중 횡하중','자유단의 등가 절점력 합계를 20 kN에서 100 kN으로 올립니다.')
    s=change(s,'이론 처짐선(점선 윤곽)과 비교하면 CST의 과도한 강성과 Q4의 빠른 수렴이 뚜렷하게 갈립니다.','같은 하중의 파란 기준선과 격자의 끝을 비교합니다. 처짐은 확대했습니다. 색은 각 요소 중심 응력을 이 격자의 중심 응력 최댓값에 맞춰 표시합니다.')
    s=change(s,'최대 von Mises','요소 중심 최대 von Mises')
    s=change(s,'실제 계산된 변형·von Mises 응력 컨투어','변형 격자와 요소 중심의 von Mises 응력 분포')
    s=change(s,'CST 삼각형 메쉬의 외관만 매끄럽다고 믿고 성긴 격자(nx ≤ 4) 결과를 그대로 설계에 쓰면 처짐과 굽힘응력이 실제보다 수십 % 낮게 계산됩니다.','처짐이 보 기준값에 가까워도 고정단의 최대 응력까지 정확하다고 볼 수 없습니다. 각 요소 중심에서만 응력을 비교합니다. 격자가 다르면 같은 색이어도 응력값이 다를 수 있습니다.')
    s=change(s,'P = 100 kN)를 순수 JS 2D FEM 솔버로 실시간 해석하며','P = 20~100 kN)를 2차원 유한요소법으로 해석하며')
    s=change(s,'높이 h가 커질수록 단면2차모멘트 I는 h³에 비례해 커지며 굽힘응력이 크게 줄어듭니다.','높이 120→240 mm에서 폭이 고정된 미결합 직사각형 두 판의 I 합은 8배입니다. 이 I형보는 플랜지와 복부 두께가 일정해 I가 약 5.02배가 됩니다.')
    s=change(s,'실시간으로 전체 강성행렬 K를 조립하고 u = K⁻¹F를 풀어 절점 변위와 응력을 계산합니다.','격자와 물성이 정해지면 Ku = F를 풉니다. 선형 탄성 범위에서 힘에 비례해 변위와 응력이 커집니다.')
    s=change(s,'ghostGrp.add(makeLine(gTop, 0x38bdf8, 0.72), makeLine(gBot, 0x38bdf8, 0.72));',"""ghostGrp.add(makeLine(gTop, 0x00519b, 1),makeLine(gBot, 0x00519b, 1));
      const tipRef=new T.Mesh(new T.SphereGeometry(.051,16,12),new T.MeshBasicMaterial({color:0x00519b}));tipRef.userData.noShadow=true;root.add(tipRef);""")
    s=change(s,'const tipDrop = -sol.tipDefl * dispExag * anim;',"""tipRef.position.set(xStart+scX,beamY-(sol.H/2)*scY-.92*anim,thick/2+.04);
          const tipDrop = -sol.tipDefl * dispExag * anim;""")
    # The same view convention is used in both plots. The 3rd principal
    # axis remains up, so the 2nd points away from the viewer (-world z).
    s=change(s,'space.position.set(0, originY, 0);','space.position.set(0,originY,0);space.scale.z=-1;')
    s=change(s,'const rotY = (x, yy, z) => [x * Math.cos(ry) + z * Math.sin(ry), originY + yy, -x * Math.sin(ry) + z * Math.cos(ry)];','const rotY=(x,y,z)=>[x,originY+y,-z];')
    s=change(s,"pos: [-4.1, 4.8, 5.3], target: [0, 0.0, 0], fov: 36, span: 5.2","pos: [4.1, 4.8, 5.3], target: [0, 0.0, 0], fov: 36, span: 5.2")
    s=change(s,"space.add(sliceGrp);","""space.add(sliceGrp);
      for (const [pts,col] of [[ellPts,0x0c9ede],[hexPts,0xe38b05]]) {
        const path=new T.CurvePath();
        for(let i=1;i<pts.length;i++)path.add(new T.LineCurve3(new T.Vector3(...pts[i-1]),new T.Vector3(...pts[i])));
        const edge=new T.Mesh(new T.TubeGeometry(path,144,.017,6,false),new T.MeshBasicMaterial({color:col}));
        CAD.tag(edge,'slicePlane');sliceGrp.add(edge)
      }""")
    # Draw a proportional trial path while keeping the target and the section fixed.
    s=between(s,'    const s1 = safeNum(state.params.s1, 0.7);','    const s3 = 0;',"""    const scale=CAD.clamp((state.p-.10)/.68);
    const s1=scale*safeNum(state.params.s1,.52),s2=scale*safeNum(state.params.s2,-.52);
""")
    s=change(s,'const nVM = vm > 1e-4 ? 1 / vm : 99.9;', 'const nVM=vm>0?1/vm:null;')
    s=change(s,'const nTr = tr > 1e-4 ? 1 / tr : 99.9;', 'const nTr=tr>0?1/tr:null;')
    s=change(s,"let status = '탄성 (둘 다 안전)';","let status = '두 기준 이내';")
    s=change(s,"if (vm >= 1.0) status = '항복 (둘 다 초과)';","if(vm>=1-1e-9)status='두 항복 기준에 도달';")
    s=change(s,"else if (tr >= 1.0) status = 'Tresca 항복 · vM 안전';","else if(tr>=1-1e-9)status='Tresca만 도달';")
    s=change(s,'return { s1, s2, vm, tr, nVM, nTr, diffPct, status };','return {s1,s2,vm,tr,nVM,nTr,diffPct,status,scale};')
    for tag in ('nVM','nTr'):
        srcfmt='fmt(y.'+tag+', 2)'
        assert s.count(srcfmt)==2
        s=s.replace(srcfmt,'y.'+tag+'===null?"∞":'+srcfmt)
    s=change(s,"['σ₁, σ₂ (σY 정규화)',","['목표 대비 하중',Math.round(100*y.scale)+'%'],['σ₁, σ₂ (σY 정규화)',")
    s=change(s,"주응력 σ₁ / σY","목표 σ₁ / σY")
    s=change(s,"주응력 σ₂ / σY","목표 σ₂ / σY")
    s=change(s,'등방성 연성 재료, σ₃ = 0 평면응력 단면, σY 정규화 좌표 기준입니다.','등방성 연성재료의 평면응력 시험 경로입니다. σ₃ = 0으로 놓고 목표 주응력까지 비례해서 키웁니다. 경계 밖의 점은 탄성으로 가정한 시험 응력이며 실제 항복 이후의 경화나 소성 이력은 계산하지 않습니다.')
    s=change(s,'σ₁ = σ₂ = σ₃ 대각선 방향의 정수압 축은 연성 금속의 항복에 영향을 주지 않습니다.','세 주응력을 똑같이 바꾸는 대각선 방향으로는 두 항복 조건이 변하지 않습니다. 빈 고리가 가리키는 목표를 향해 평면 위의 점을 옮깁니다.')
    s=change(s,'단축 인장·압축 꼭짓점 6곳에서 두 곡면이 만나며, 그 사이에서 Tresca가 안쪽으로 들어갑니다.','두 반지름 사이에서 먼저 만나는 경계가 무엇인지 보세요. 주응력 비율은 일정하고 크기만 커집니다.')
    s=change(s,'space.add(dropLine);',"""space.add(dropLine);
      const goal=new T.Mesh(new T.TorusGeometry(.108,.018,8,36),new T.MeshBasicMaterial({color:0x101e32}));
      goal.rotation.x=Math.PI/2;space.add(goal);
      const track=makeLine([[0,.028,0],[0,.028,0]],0x263b55,1);space.add(track);""")
    s=change(s,'new T.SphereGeometry(0.125, 20, 20), dotMat','new T.SphereGeometry(.071, 20, 20), dotMat')
    s=change(s,'stateDot.position.set(px, 0.025, pz);',"""stateDot.position.set(px,.025,pz);
          goal.position.set(state.params.s1*sc,.03,state.params.s2*sc);
          track.geometry.attributes.position.setXYZ(1,goal.position.x,.028,goal.position.z);
          track.geometry.attributes.position.needsUpdate=true;track.frustumCulled=false;dropLine.frustumCulled=false;""")
    s=change(s,'y.vm >= 1.0 ? 0xef4444 : y.tr >= 1.0','y.vm >= 1-1e-9 ? 0xef4444 : y.tr >= 1-1e-9')
    s=change(s,"y.vm >= 1 ? '#ef4444' : y.tr >= 1","y.vm >= 1-1e-9 ? '#ef4444' : y.tr >= 1-1e-9")
    s=change(s,'// 현재 상태점\n      const dotX',"""s+=`<circle cx="${cx+state.params.s1*sc}" cy="${cy-state.params.s2*sc}" r="8.1" fill="none" stroke="#cde6ff" stroke-width="1.8"/>`;
      const dotX""")
    s=change(s,'space.add(track);','space.add(track);space.traverse(o=>o.userData.noShadow=true);')
    s=change(s,'// 부드러운 호흡 회전\n          space.rotation.y = Math.sin(state.p * TAU) * 0.14;','space.rotation.y=0;')
    s=change(s,'const ry = Math.sin(state.p * TAU) * 0.14;','const ry=0;')
    s=change(s,"return { isFatigue, modeIdx, dk, rpStress, rpStrain, dadN_nm, kIc, kTh, region };","""const cycles=Math.round(4000*CAD.clamp(state.p/.72));
    return { isFatigue, modeIdx, dk, rpStress, rpStrain, dadN_nm, kIc, kTh, region, cycles,advanceMM:cycles*dadN*1000 };""")
    s=between(s,'        const blockBaseY = FLOOR_Y + 0.22;','      // 피로 파단면 원통 시편',read(src/'crack-modes.js'))
    s=change(s,'pos: [3.8, 2.8, 5.8], target: [0, -0.35, 0], fov: 36, span: 5.2 },\n    hasCutaway: false', 'pos: [-2.4, 1.9, 6.55], target: [0, -0.35, 0], fov: 36, span: 5.2 },\n    hasCutaway: true,defaultCutaway:false')
    s=change(s,"{ id: 'fatigue', hiddenParams:", "{ id: 'fatigue',hasCutaway:false, hiddenParams:")
    s=change(s,"{at:0,title:'균열 선단',desc:'선형탄성 모형에서 균열 끝에 가까울수록 응력의 크기가 커집니다.'}","{at:0,title:'균열 선단',desc:'위아래 금색 표점 세 쌍을 보세요. 왼쪽은 변위가 크고 오른쪽 선단에서는 두 면이 이어집니다.'}")
    s=change(s,"{at:.75,title:'변위 방향',desc:'화살표는 변위 모드의 방향을 보여 줍니다. 변위는 알아보기 쉽게 확대했습니다.'}", """{at:.55,title:s=>s.params.modeIdx===1?(s.cutaway?'두께 중앙 · 구속 큼':'표면 · 구속 작음'):'금색 표점의 상대변위',
            desc:s=>s.params.modeIdx===1?'단면 절개로 표면과 중앙을 바꿔 보세요. 같은 K에서 주황색의 앞쪽 길이는 중앙에서 표면의 약 1/3입니다.':'선단은 그대로 이어집니다. 표점이 좌우로 어긋나는지, 앞뒤로 어긋나는지 비교하세요.'},
          {at:.82,title:'원위치',desc:'변위 방향을 확대해 반복합니다. 주황색은 설정한 K에서의 소성역 크기 예시로, 흔들리는 동안 K는 다시 계산하지 않습니다.'}""")
    s=change(s,"'보정 소성역 '+fmt(c.rpStress,1)","(state.cutaway?'중앙 ':'표면 ')+fmt(state.cutaway?c.rpStrain:c.rpStress,2)")
    s=change(s,"Math.min(0.45, c.rpStress / 16)", "Math.min(0.45, (state.cutaway?c.rpStrain:c.rpStress) / 16)")
    s=change(s,'강재 σY = 350 MPa, KIc = 50 MPa√m,','모드 I에서 표면과 두께 중앙은 각각 평면응력과 평면변형률의 이상화입니다. 주황 표식은 재분배 보정 후 선단 앞 길이의 비교용으로 실제 소성역 윤곽과 다릅니다. 강재 σY = 350 MPa, KIc = 50 MPa√m,')
    s=between(s,'      // 피로 파단면 원통 시편','    },\n    readout(state) {\n      const c = fractureCalc(state);',read(src/'fatigue.js'))
    s=between(s,"        stages:[\n          {at:0,title:'피로 균열'","presetParams: { modeIdx: 1, dk: 28 } }", """        parts:[
          {id:'block',name:'지름 10 mm 단면',role:'아래쪽에 길이 1 mm의 초기 균열이 있는 원형 시편입니다.'},
          {id:'crackFront',name:'피로 균열 전선',role:'금색은 현재 위치, 청록색은 반복하중으로 자란 영역입니다.'},
          {id:'modeArr',name:'깊이 눈금',role:'한 칸은 길이 1 mm입니다. 금색 눈금이 중심선을 따라 전진한 깊이를 짚습니다.'}
        ],
        stages:[
          {at:0,title:'1 mm 초기 균열',desc:'아래쪽 진한 반원을 보세요. ΔK를 일정하게 제어한 예시에서 금색 전선의 깊이를 따라갑니다.'},
          {at:.18,title:'같은 반복수에서 비교',desc:'같은 재생 위치에서 ΔK를 바꿔 보세요. Paris 식의 지수가 3이면 ΔK가 두 배일 때 진전량은 여덟 배입니다.'},
          {at:.52,title:'균열이 남긴 자취',desc:'가는 띠는 800회마다 표시한 위치입니다. 실제 비치마크는 하중 이력에 따라 생기며 띠 하나가 한 회를 뜻하지 않습니다.'},
          {at:.72,title:'4,000회 후 비교',desc:'반복수를 고정합니다. 회색으로 남은 단면은 이 계산에서 아직 피로 균열이 닿지 않은 부분입니다.'},
          {at:.8,title:'별도 과하중 예시',desc:'이후 별도의 큰 하중으로 남은 부분이 파단되는 예입니다. 붉은 면적이나 파단 시점을 Paris 식으로 예측한 것은 아닙니다.'}
        ], label: '반복하중 4,000회와 별도 과하중 파단', """)
    s=change(s,"['계산 조건',c.region]","""['반복수',c.cycles.toLocaleString('ko-KR')+'회'],
          ['피로 진전량',fmt(c.advanceMM,4)+' mm'],
          ['계산 조건',c.region]""")
    s=change(s,'42 초과는 외삽 예이며 실제 불안정 파괴 기준은 아닙니다.','초기 깊이 1 mm부터 ΔK를 일정하게 유지한 4,000회 예시입니다. 42 초과는 단순 외삽으로 실제 수명에 쓸 수 없습니다. 단면은 균열 관찰용이며 최종 과하중은 별개입니다.')
    return s
def machine(s):
    s=between(s,"        const halfLen = ctx.cutaway ? Math.PI : TAU;\n        const pStart = Math.PI * 0.5;\n        const isDB", "      },\n      readout(state) {", read(src/'races.js'))
    s=change(s,'전동체와 궤도면 사이 법선력이 접촉각 α 방향으로 기울어 반경·축 방향 하중을 동시에 분담합니다.','외륜 앞쪽을 잘라 내륜에 얹힌 구름체를 드러냈습니다. 단면에 겹쳐 그린 점선이 접촉 법선입니다. 접촉각이 0°면 법선은 축에 수직입니다.')
    s=change(s,'3D 치수는 개략적이며','배면 쌍은 바깥 궤도 접촉선의 반경과 열 중심 거리의 비를 맞췄습니다. 0°는 원통 극한입니다. 궤도 턱과 케이지, 구름체 자전은 생략하고 공전은 평균 반경을 이용한 근사로 보입니다.')
    s=change(s,'정면(DF) 조합은 열팽창으로 축이 늘어날 때 틈새 관리와 축 정렬 오차 허용엔 유리하지만, 지지 스팬 L_DF가 좁아져 캔틸레버 하중·모멘트가 걸리는 축에서는 수명이 크게 줄어듭니다.','같은 간격과 접촉각에서 정면 조합의 유효 지지 간격은 더 짧습니다. 실제 수명은 하중과 정렬, 윤활 조건도 함께 검토해야 합니다.')
    s=change(s,'shaftGrp.add(filletBand);',"""shaftGrp.add(filletBand);
        if(ctx.variantId==='fillet'){
          // Bottom right quarter of the construction circle is the actual shoulder blend.
          filletBand.visible=false;
          const C=[-.78-fR,rSmall+fR,0];
          const guide=new T.Group();guide.userData.noCollision=true;root.add(guide);
          const ink=new T.MeshBasicMaterial({color:0x8e3506,transparent:true,depthTest:false,depthWrite:false});
          function trace(a,b,r,material){
            const v=new T.Vector3(...a),w=new T.Vector3(...b);
            const link=new T.Mesh(new T.CylinderGeometry(r,r,v.distanceTo(w),10),material);
            link.position.copy(v).lerp(w,.5);
            link.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),w.sub(v).normalize());
            link.renderOrder=23;guide.add(link);
          }
          const edge=new T.MeshBasicMaterial({color:0xff9f23,transparent:true,depthTest:false,depthWrite:false});
          for(let i=2;i<=10;i++){
            const a=prof[i],b=prof[i+1];if(i<10)trace([a[1],a[0],0],[b[1],b[0],0],.0037,edge);
          }
          const p=prof[6];
          trace(C,[p[1],p[0],0],.0025,ink);
          trace([C[0]-.02,C[1],0],[C[0]+.02,C[1],0],.002,ink);
          trace([C[0],C[1]-.02,0],[C[0],C[1]+.02,0],.002,ink);
          // Enlarged parallel section above the left support, readable in the split view.
          const leader=new T.MeshBasicMaterial({color:0x15586c});
          const inset=([r,x])=>[-1.32+(x+.78)*5,1.08+(r-rSmall)*5,.14];
          const points=[[rSmall,-.975],...prof.slice(2,11),[rBig,-.78],[rBig,-.66]].map(inset);
          for(let i=1;i<points.length;i++)trace(points[i-1],points[i],i>=2&&i<=9?.036:.021,i>=2&&i<=9?edge:leader);
          trace(inset([C[1],C[0]]),inset(p),.012,ink);
          trace([-.78-fR,.54,0],[-1.32-fR*5,1.015,.14],.009,leader);
          CAD.tag(guide,'fillet');
        }""")
    s=between(s,"        let g1, g2;\n        let meshPt = [0, 0, 0];","      },\n      readout(state) {",read(src/'gear-forces.js'))
    s=change(s,"형상은 개념도로, 웜휠의 치형과 치간 간격은 실제 가공 치수가 아닙니다.","실제 이의 외형을 생략하고 힘 계산에 쓰는 피치면과 흰 표선만 그렸습니다. 점선은 작용점에서 옆으로 옮겨 그린 세 힘을 잇습니다. 웜은 한 줄, 휠은 22치입니다. 리드각을 바꿀 때 화면에서는 휠 크기를 고정해 비율을 보여 줍니다.")
    s=change(s,"전달 토크 T = Wt·(d/2)에 직접 비례하는 동력 전달 분력입니다.","흰 선이 피치면에서 만나는 지점을 보세요. 점선 끝에 옮겨 그린 주황색 화살표가 구동축의 접선력 Wt = 2T/d입니다.")
    s=change(s,"치형 압력각 φn에 의해 두 축을 서로 밀어내는 분리력입니다.","파란색은 구동 기어를 축 중심으로 미는 반경력입니다. 나머지 두 힘을 흐리게 표시했습니다.")
    s=change(s,"비틀림각·원추각·리드각 때문에 축방향 추력이 발생해 스러스트 지지 베어링이 필요합니다.","빨간색 화살표를 구동축과 비교해 보세요. 헬리컬 기어의 비틀림각을 0°로 줄이면 축추력은 사라집니다.")
    s=change(s,'웜 리드각은 피치원 기준입니다.','웜 리드각은 피치원 기준입니다. 기어 종류와 각도가 같으면 화살표 길이는 전달 토크에 비례합니다. 종류나 각도를 바꾸면 그 조건의 최대 토크를 기준으로 축척을 다시 잡습니다.')
    s=change(s,"new T.TorusGeometry(rSmall + 0.025, 0.045, 10, 36)","new T.TorusGeometry(rSmall+.008, .008, 10, 48)")
    s=change(s,"filletBand.position.x = -0.82;","filletBand.position.x = -.79-fR;")
    s=change(s,"0.68, rBig * 0.99, 0.78","0.68, rBig, 0.78")
    s=change(s,"new T.BoxGeometry(0.28, 0.18, 0.28)","new T.SphereGeometry(.075,24,16)")
    s=change(s,"ptA.position.set(-0.88, -rSmall - 0.05, 0);","ptA.position.set(-.83-fR, -rSmall - .05, 0);")
    s=change(s,"CAD.box(4.6, 0.07, 0.08, 'tool'","CAD.box(.87,.012,.068, 'tool'")
    s=change(s,"shaftStripe.position.set(0.0, rSmall + 0.015, 0);","shaftStripe.position.set(1.135,rSmall+.006,0);")
    s=change(s,"0.46, 0.44, 0.18, k === 0","0.46, 0.38, 0.18, k === 0")
    s=change(s,"shaftGrp.add(pulley, rim, key, shaftStripe);","shaftGrp.add(pulley,rim,shaftStripe);")
    s=change(s,"const fBend = CAD.arrow3D([0, 2.25, 0], [0, 1.28, 0]", "const fBend = CAD.arrow3D([0, 1.28+ctx.params.M/420, 0], [0, 1.28, 0]")
    s=change(s,"'x', 0.62, -0.6, 1.4, 0x2dd4bf","'x', 0.72, -0.6, -0.6+ctx.params.T/145, 0x2dd4bf")
    s=change(s,'root.add(fBend, tArc);',"""fBend.name='bending-load';tArc.name='steady-torque';
        root.add(fBend,tArc);""")
    s=change(s,'A점의 굽힘응력은 ${fmt(stress, 1)} MPa입니다. 축이 한 바퀴 도는 동안 굽힘은 한 주기를 이루고 비틀림 전단은 일정합니다.','A점 굽힘응력 ${fmt(stress,1)} MPa · 전단응력 ${fmt(calc(state.params).sigMp/Math.sqrt(3),1)} MPa. 주황색 하중은 굽힘, 청록색 호의 길이는 일정한 토크를 나타냅니다.')
    s=change(s,"shaftGrp.add(ptA);","""ptA.userData.noCollision=true;shaftGrp.add(ptA);
        const rimA=new T.Mesh(new T.SphereGeometry(.098,24,16),new T.MeshBasicMaterial({color:0x112638,side:T.BackSide}));
        rimA.userData.noCollision=true;rimA.position.copy(ptA.position);shaftGrp.add(rimA);""")
    s=change(s,'ptAMat.color.copy(col);',"""col.lerp(new T.Color(0xf4f8fc),.82*(1-ctx.params.M/500));
          ptAMat.color.copy(col);""")
    s=change(s,"'마찰면 한 쌍, 외반경 150 mm, 밀착 시 축력 2 kN입니다.","'마찰면 한 쌍, 외반경 150 mm, 밀착 시 축력 2 kN입니다. 청록색 호는 밀착 중 균일 마모 가정의 최대 전달 토크를 나타냅니다.")
    s=between(s,'        // Drum brake assembly','      },\n      readout(state) {',read(src/'drum.js'))
    s=change(s,"title: '드럼 브레이크 자기배력·자기록킹과 원판 클러치'","title: '외접식 슈 브레이크의 자기배력·자기잠김과 원판 클러치'")
    s=change(s,'드럼 브레이크에서 마찰력 μN이','도감에서는 짧은 한 개의 슈가 드럼 바깥을 누릅니다. 영상 속 자동차 브레이크는 안쪽에서 두 슈가 벌어지는 내확식입니다. 이 모형에서 마찰력 μN이')
    s=change(s,'1. 작동력 인가','1. 슈의 접근')
    s=change(s,'슈 상단에 작동력 F가 가해집니다. 아래 선도에서 피벗 A를 기준으로 힘의 방향을 확인합니다.','금색 줄이 회전 방향을 보여 줍니다. 오른쪽 슈가 앞쪽 핀을 중심으로 회전해 드럼에 닿습니다. 수치는 밀착 중의 평형값입니다.')
    s=change(s,'자기배력 방향에서만 μ·s ≥ a이면 드럼이 스스로 잠깁니다. 역회전 시에는 분모가 a + μ·s입니다.','자기배력에서 μs가 a에 이르면 유한한 미끄럼 평형을 구할 수 없습니다. 이때는 접촉력 화살표를 숨깁니다. 역회전에서는 분모가 a + μs입니다.')
    s=change(s,"'작동 실린더', role: '외부 조작력 F 인가'","'작동력', role: '상단을 왼쪽으로 미는 힘 F'") 
    s=change(s,'실제 긴 슈 설계는 sin θ, cos θ 분포 적분을 사용합니다.','앞쪽 링크는 드럼에서 떨어져 있습니다. 접촉 뒤의 힘과 모멘트만 계산합니다. 정지 시간과 화살표 길이는 흐름을 보여 주는 예시입니다.')
    s=change(s,'[1.55, 0.85, 0], [0.42, 0.85, 0]', '[1.55, .20, 1.13], [.42, .20, 1.13]')
    s=change(s,'[1.1 + drivenGrp.position.x, 0.9, 0.1]','[1.1 + drivenGrp.position.x,.2,1.13]')
    s=change(s,'          root.add(clampArr);',"""          const capacity=CAD.arcArrow3D([1.42,0,0],'x',.76,-.35,-.35+c.tUW/43,0x006658,{tubeR:.046});
          capacity.name='wear-limit';
          for(const g of [clampArr,capacity])g.traverse(o=>{
            if(o.isMesh){o.renderOrder=10;o.material.depthTest=false;o.material.depthWrite=false}
          });
          root.add(clampArr,capacity);
          for(const [group,x,r,col] of [[driveGrp,-.34,rOut*1.05,'tool'],[drivenGrp,.27,rOut*1.02,'machined']]){
            const stripe=CAD.box(.19,.016,.16,col,{partId:group===driveGrp?'drum':'shoe'});
            stripe.position.set(x,r+.008,0);group.add(stripe);
            const tick=CAD.box(.012,.75,.12,col,{partId:group===driveGrp?'drum':'shoe'});
            tick.position.set(group===driveGrp?-.466:.386,.93,0);group.add(tick);
          }""")
    s=change(s,'            clampArr.position.x = drivenGrp.position.x;',"""            clampArr.position.x = drivenGrp.position.x;
            clampArr.visible=state.p>=.12&&state.p<.85;
            capacity.visible=state.p>=.55&&state.p<.85;""")
    return s
def adapted(name):
    s=read(A/'src/scenes'/name)
    if name=='p1_mfg_forming.js':s=forming(s)
    if name=='p1_mfg_cutting.js':
        s=lab_cutting.adapt(lab_geometry.adapt(s))
        # Stage times are local to a threading pass. Seek inside the chosen
        # phase so rounding the 1000-step slider cannot flip the caption.
        s=change(s, "    stageAt(state) {\n      if (state.variantId === 'boring') return;", """    stageSeek(state, step) {
      if (state.variantId !== 'threading') return step.at;
      const n = state.params.passes;
      const pass = Math.min(n - 1, Math.floor(n * state.p));
      const phase = step.at === 0 ? .10 : .89;
      return (pass + phase) / n;
    },
    stageAt(state) {
      if (state.variantId === 'boring') return;""")
        s=change(s,'상향·하향 밀링(백래시 끌림)과 평·정면 밀링','평밀링의 상향·하향 절삭과 백래시')
        s=change(s,'선반 외경·보링과 다중 패스 동기 나사 절삭','선반의 외경 나사 절삭과 내경 보링')
    if name=='p1b_mfg_advanced.js':s=lab_film.adapt(s)
    if name=='p2_machine_elements.js':s=machine(s)
    if name=='p3_solids_fem.js':s=solids(s)
    if name=='p4_5_mat_dyn_vib.js':s=materials(s)
    if name=='p6_thermo_fluids.js':s=lab_radiation.adapt(s)
    # Increase framing distances in the scene definition, including comparison and reset.
    if name=='p2_machine_elements.js':
        # At full lift the load vector starts 3.74 units above the origin.
        s=change(s,"pos: [5.4, 3.6, 6.2], target: [0, 0.15, 0], fov: 36, span: 5.8", "pos: [6.91, 5.28, 7.94], target: [0, .86, 0], fov: 36, span: 7.4")
        s=change(s,"pos: [0.4, 1.4, 7.6], target:", "pos: [.43,1.51,8.21], target:")
        s=change(s,"pos: [0.0, 0.8, 7.6], target:", "pos: [0,.90,8.55], target:")
    if name=='p6_thermo_fluids.js':
        s=change(s,"pos: [3.2, 2.2, 7.6], target: [0, 0.2, 0]", "pos: [3.78,2.56,8.97], target: [0, .2, 0]")
    return s
def materials(s):
    # Round only after scaling the sphere volume, for both readouts and bars.
    s=change(s,'  function radialFraction(state) {','  const bccPercent = 100 * Math.PI * Math.sqrt(3) / 8;\n  const closePackedPercent = 100 * Math.PI / (3 * Math.sqrt(2));\n  function radialFraction(state) {')
    s=change(s,'(74*mult)','(closePackedPercent * mult)')
    s=change(s,'(74.0 * mult)','(closePackedPercent * mult)')
    s=change(s,'(68.0 * mult)','(bccPercent * mult)')
    s=change(s,'apf: 68.0,','apf: bccPercent,')
    s=change(s,"apf: 74.0, col: '#f59e0b'","apf: closePackedPercent, col: '#f59e0b'")
    s=change(s,"apf: 74.0, col: '#f97316'","apf: closePackedPercent, col: '#f97316'")
    # Reveal the selected Miller plane from an actual intercept. Keep atomic sites fixed.
    s=change(s,'[h, -h, 0]; sTo = [-h, h, 0]','[h, -h, -h]; sTo = [-h, h, -h]')
    s=change(s,'anim.slipArrow = sArr;',"""anim.slipArrow = sArr;
        anim.reveal=(p)=>{
          const g=CAD.smooth(p,.21,.63),M=anim.planeMeshes[0];
          M.scale.setScalar(Math.max(.0001,g));
          M.position.set(h*(1-g),-h*(1-g),-h*(1-g));
          M.visible=g>0;
          const tip=CAD.smooth(p,.64,.92);
          if(tip>.02)CAD.updateArrow3D(sArr,off(sFrom),off(sTo.map((u,i)=>sFrom[i]+tip*(u-sFrom[i]))));
          sArr.visible=tip>.02;
          for(const [atom,inside] of anim.sites){
            const f=CAD.smooth(p,.05,.38);
            if(inside)atom.material.color.copy(atom.userData.baseTint).lerp(new T.Color(0xf3b03b),f);
            else atom.material.opacity=1-.92*f;
          }
        };""")
    s=change(s,"if(!isMiller)for(const [x,name]","""if(isMiller){
        anim.sites=spheres.map(atom=>{
          const q=atom.position.toArray().map(v=>v/2.65+.5);
          const inside=Math.abs(q.slice(0,planeIdx).reduce((a,b)=>a+b,0)-1)<1e-5;
          atom.material=atom.material.clone();
          atom.userData.baseTint=atom.material.color.clone();atom.userData.noShadow=true;atom.castShadow=false;
          if(!inside){atom.material.transparent=true;atom.material.depthWrite=false;atom.castShadow=false;atom.userData.noShadow=true}
          return [atom,inside];
        })
      }
      if(!isMiller)for(const [x,name]""")
    s=between(s,"if(anim.slipArrow){","for(const bl of anim.bondLines)","""if(isMiller)anim.reveal(p);
          """)
    s=change(s,"['면 안의 방향',","['면과 나란한 방향',")
    s=change(s,'화살표는 (111) 안에 놓인 조밀 방향입니다.','화살표를 면 위로 띄워 (111)에 평행한 조밀 방향을 표시했습니다.')
    s=between(s,'        // Ductile cylindrical dog-bone specimen','      } else {\n        // Composite flat coupon',read(src/'tensile-profile.js'))
    s=between(s,'            const neckAmt={uniform:', '            CAD.updateArrow3D(anim.fArrow,[0,anim.topGripGrp.position.y+.3',"""            const sep=CAD.smooth(p,.88,1)*.24,stations=anim.gauge(q);
            const Lhalf=stations.at(-1).y,mid=anim.botFaceY+Lhalf,mark=stations[13];
            anim.specBot.geometry.dispose();
            anim.specBot.geometry=anim.shape(stations,q.broken?-1:0);
            anim.specBot.position.y=mid;
            anim.specTop.geometry.dispose();
            anim.specTop.visible=q.broken;
            if(q.broken)anim.specTop.geometry=anim.shape(stations,1);
            anim.specTop.position.y=mid+sep;
            anim.paint.forEach((o,i)=>{o.position.y=mid+(i?mark.y+sep:-mark.y);o.scale.setScalar(mark.x)});
            anim.topGripGrp.position.y=mid+Lhalf+sep+.32;
            anim.mSpec.color.setHex(0x91abc5);
""")
    s=change(s,'specimen: [0.45, -0.35, 0.3],','specimen: isComp?[.42,anim.compGrp.position.y-.25,.15]:[0,anim.specBot.position.y,.32],')
    s=change(s,"진응력은 좁아진 단면으로 추정합니다.","파란 두 띠 사이에서 가장 가는 단면으로 진응력을 추정합니다.")
    s=change(s,"네킹 뒤 진응력은 예시 곡선으로 가정합니다.","네킹 뒤 진응력은 예시 곡선입니다. 파란 띠는 같은 재료점을 따라갑니다. 평행부 부피는 일정하다고 가정하고 파단면은 단순화했습니다.")
    s=change(s,'320+200*((e-ey)/(.14-ey))**.45','320+200*((e-ey)/(.14-ey))**.45*(1+.45*(.14-e)/(.14-ey))')
    s=change(s,'연성 금속 인장 시편은 UTS까지는 전체 길이가 균일하게 늘어나며 가공경화되지만, dσ/dε = σ(Considère 조건)에 도달하면 단면 감소가 경화를 이겨 국부 네킹이 시작됩니다. 이때 초기 단면적 기준 공칭응력은 떨어지지만 실제 단면적 기준 진응력은 계속 상승합니다.','이 예시에서 공칭변형률 0.14일 때 하중이 최대입니다. 균일 변형과 체적 보존을 가정하면 이때 진응력 σ와 진변형률 ε 사이에 dσ/dε = σ가 성립합니다(Considère 조건). 선도의 가로축은 공칭변형률입니다. 네킹 뒤의 국부 진응력은 예시로 계속 증가하도록 잡았습니다.')
    s=change(s,'  function metalResponse(p){',"""  function couponLoad(params,p){
    const a=CAD.clamp(params.theta,0,90)*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
    const compliance=c**4/140+(1/5.5-.60/140)*s*s*c*c+s**4/10;
    const sig=40*p;
    return {sig,eps:sig*compliance/1000};
  }
  function metalResponse(p){""")
    s=between(s,'            // Composite stretches much less','            const curH = anim.couponH',"""            const q=couponLoad(state.params,p);
            const scaleY=1+26*q.eps;
            anim.compGrp.scale.set(1,scaleY,1);
""")
    s=change(s,'anim.topGripGrp.position.y + 0.95, 0.65','anim.topGripGrp.position.y + 0.35 + .6*p, 0.65')
    s=change(s,"['유효 탄성계수 E(θ)',","['현재 응력',(p*40).toFixed(1)+' MPa'],['축변형률',(couponLoad(state.params,p).eps*100).toFixed(3)+'%'],['유효 탄성계수 E(θ)',")
    s=change(s,'점은 선택한 초기 배향각의 예측 강도입니다. 시편 신장은 설명용으로 확대했습니다.','강도 곡선의 점은 선택한 각도에서의 예측 파단강도입니다. 현재 하중은 파단에 미치지 않습니다. 축변형률만 26배 확대했습니다.')
    s=change(s,'강도는 각각 1500, 50, 70 MPa입니다.','강도는 각각 1500, 50, 70 MPa입니다. 복합재의 인장 응력을 0에서 40 MPa까지 올립니다. 초기 배향각에서 계산한 축방향 변형률을 26배 확대하고 횡변형과 전단변형은 생략했습니다.')
    return s

def app_scenes():
    order=['p1_mfg_forming.js','p1b_mfg_advanced.js','p1c_powder.js','p1_mfg_cutting.js','p2_machine_elements.js','p3_solids_fem.js','p4_5_mat_dyn_vib.js','p6_thermo_fluids.js']
    assert sorted(order)==sorted(f.name for f in (A/'src/scenes').glob('*.js'))
    return [lab_geometry.lathe(),lab_film.film(),read(src/'forming-motion.js'),lab_cutting.mill(),lab_cutting.wear(),lab_cutting.hob()]+[adapted(n) for n in order]
def modules_checked():
    mods=[read(A/'src/core'/n) for n in ['cad3d.js','diagram2d.js']]+app_scenes()
    bundle=read(H)
    assert all(s in bundle for s in mods)
    return mods
