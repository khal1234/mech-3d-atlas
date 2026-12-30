/* 기계공작법 확장 7종 — 진공/세라믹·다단/직렬 압연·성형성 FLD·전단/스프링백·블로운 필름·머시닝센터/채터·EDM/FSW (공개 배포용) */
(function () {
  'use strict';
  const T = window.THREE;
  const CAD = window.CAD;
  const SVG = window.SVG2D;
  const lerp = CAD.lerp;
  const clamp = CAD.clamp;
  const smooth = CAD.smooth;
  const TAU = CAD.TAU;

  const FLOOR_Y = -2.2;

  function makeBase(w, d, h) {
    const bh = h || 0.24;
    const b = CAD.box(w, bh, d, 'dark', { bevel: 0.03 });
    b.position.y = FLOOR_Y + bh / 2;
    return b;
  }

  function makeCol(r, h, x, z, yBot, matName) {
    const m = CAD.cyl(r, r, h, matName || 'die', { radialSegs: 18 });
    m.position.set(x, yBot + h / 2, z);
    return m;
  }

  function dynMat(hex, opts) {
    return new T.MeshStandardMaterial(Object.assign({
      color: hex,
      metalness: 0.35,
      roughness: 0.38,
      side: T.DoubleSide
    }, opts || {}));
  }

  function safeNum(v, fb) { return Number.isFinite(v) ? v : fb; }

  /* =========================================================================
   * 1. vacuum-ceramic-casting — 감압 흡상 진공주조·저압주조와 세라믹형·셸 주조
   * ========================================================================= */
  function suction(p,dp){
    const head=dp*1000/(2400*9.81),lift=head*smooth(p,.1,.545);
    const level=.98+Math.min(1.96,lift),drain=smooth(p,.78,.965);
    return {head,level,drain,f:clamp((level-2.005)/.935),tube:lerp(Math.min(2.005,level),.98,drain)}
  }
  function topPour(s){return {...s,p:.399+.523*s.p,variantIndex:0,variantId:'investment',params:{perm:.5}}}
  window.registerScene({
    id: 'vacuum-ceramic-casting',
    title:'감압 흡상과 세라믹형 상부 주입',enTitle:'Countergravity and gravity filling',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '11장 · 특수 정밀 주조',
    liveDiagram:true,question:'쇳물을 아래에서 끌어올릴 때와 위에서 부을 때 어느 길을 먼저 지날까요?',thumbAt:.42,camera:{pos:[2.8,1.8,8.6],target:[0,.12,0],fov:35,span:5.9},
    hasCutaway: true,
    defaultCutaway: true,
    period: 11,
    rebuildOnParam: false,
    variants: [
      { id: 'vacuum', label: '감압 흡상 진공주조 (반중력 스토크)', presetParams: { dp: 45 } },
      {id:'ceramic-shell',label:'세라믹형 상부 주입',hiddenParams:['dp'],
        parts:[
          {id:'shell',name:'세라믹 주형',role:'금속이 채워질 공간을 만듭니다.'},
          {id:'melt',name:'주입 금속',role:'중력에 의해 주형 안으로 흐릅니다.'},
          {id:'cup',name:'레이들과 주입 컵',role:'쇳물을 위에서 붓고 받습니다.'}
        ]}
    ],
    params: [
      { key: 'dp', label: '진공 감압차 ΔP', min: 15, max: 75, step: 5, unit: 'kPa', default: 45 }
    ],
    stages: [
      {at:0,title:'준비',desc:s=>s.variantIndex?'비어 있는 세라믹 주형 위에서 쇳물을 붓습니다.':'주형의 흡상관을 도가니의 쇳물 속에 담급니다.'},
      {at:.10,title:'유입',desc:s=>s.variantIndex?'입구를 통과한 쇳물이 주형 안으로 떨어집니다.':'주형 쪽 압력을 낮추면 외부 압력이 쇳물을 밀어 올립니다.'},
      {at:.39,title:'수위',desc:s=>s.variantIndex?'바닥에 고인 금속이 아래부터 차오릅니다.':'압력차가 작으면 높이 차를 이기지 못해 위까지 못 채웁니다.'},
      {at:.55,title:'충전 한계',desc:s=>s.variantIndex?'수면이 올라오며 남은 공간을 채웁니다.':suction(s.p,s.params.dp).f<1?'수두가 부족해 미충전부가 남습니다.':'주형 안의 금속이 굳는 동안 압력차를 유지합니다.'},
      {at:.78,title:'마무리',desc:s=>s.variantIndex?'주입을 멈추고 주물이 굳기를 기다립니다.':'감압을 풀면 관 속 액상은 도가니로 내려갑니다.'}
    ],
    parts: [
      { id: 'crucible', name: '보온 도가니', role: '용탕을 대기압 또는 저압 상태로 유지하는 하부 용해로' },
      {id:'stalk',name:'흡상관 또는 탕구',role:'두 방식에서 쇳물이 통과하는 길입니다.'},
      { id: 'chamber', name: '진공 챔버 / 세라믹 셸', role: '감압 배기 공간 또는 내열 박각 정밀 주형' },
      {id:'casting',name:'주물',role:'주형 안에서 굳은 금속입니다.'},
      { id: 'vacPort', name: '진공 배기 포트', role: '챔버 내 압력을 낮추어 ΔP = ρgh 수두를 형성' }
    ],
    mount(ctx) {
      if(ctx.variantIndex===1){
        const top=window.ATLAS.sceneMap.get('expendable-mold').mount(topPour(ctx));
        return {root:top.root,update:s=>top.update(topPour(s)),anchors:s=>top.anchors(topPour(s||ctx))};
      }
      const root = new T.Group();
      const baseTop = FLOOR_Y + 0.24;
      root.add(makeBase(7.2, 3.8, 0.24));

      // ---- VARIANT 0: VACUUM COUNTER-GRAVITY CASTING ----
      const vacGrp = new T.Group();
      const furnaceWall = CAD.tubeHollow(1.55, 1.24, 1.25, 'die', { segs: 34, axis: 'y', halfSection: !!ctx.cutaway, partId: 'crucible' });
      furnaceWall.position.set(0, baseTop + 0.625, 0);
      const furnaceFloor = CAD.cyl(1.56, 1.56, 0.14, 'dark', { radialSegs: 34, partId: 'crucible' });
      furnaceFloor.position.set(0, baseTop + 0.07, 0);
      const meltMat = dynMat(0xf97316, { emissive: 0xc2410c, emissiveIntensity: 0.45, roughness: 0.26 });
      const bath = CAD.cyl(1.20, 1.20, 0.85, meltMat, { radialSegs: 28, thetaStart: Math.PI * 0.5, thetaLength: ctx.cutaway ? Math.PI : TAU, capCut: true, cutMat: meltMat, partId: 'crucible' });
      bath.position.set(0, baseTop + 0.56, 0);

      // Seal plate & stalk tube
      const sealPlate=CAD.tubeHollow(1.66,.245,.16,'steelLight',{halfSection:ctx.cutaway,partId:'chamber'});sealPlate.position.y=baseTop+1.32;
      const stalk = CAD.tubeHollow(0.24, 0.16, 1.65, 'brass', { segs: 22, axis: 'y', halfSection: !!ctx.cutaway, partId: 'stalk' });
      stalk.position.set(0, baseTop + 1.18, 0);
      const stalkMelt=CAD.cyl(.15,.15,1.65,meltMat,{radialSegs:40,thetaStart:Math.PI/2,thetaLength:ctx.cutaway?Math.PI:TAU,cutMat:meltMat,partId:'stalk',edges:false});
      stalkMelt.position.set(0, baseTop + 1.18, 0);

      // Upper vacuum bell jar & permeable sand/investment mold inside
      const bellWall = CAD.tubeHollow(1.48, 1.36, 1.93, dynMat(0x7dd3fc, { transparent: true, opacity: 0.28, depthWrite: false }), {
        segs: 34, axis: 'y', halfSection: !!ctx.cutaway, edges: true, capCut: false, partId: 'chamber'
      });
      bellWall.position.set(0, baseTop + 2.365, 0);
      const bellCap = CAD.cyl(1.62, 1.62, 0.14, 'steelLight', { radialSegs: 34, partId: 'chamber' });
      bellCap.position.set(0, baseTop + 3.40, 0);
      for (const sx of [-1.55, 1.55]) {
        const tie = CAD.cyl(0.055, 0.055, 1.93, 'steelLight', { radialSegs: 16, partId: 'chamber' });
        tie.position.set(sx, baseTop + 2.365, -0.18);
        vacGrp.add(tie);
      }
      const moldSeat = CAD.tubeHollow(1.05, 0.245, 0.136, 'die', { segs: 34, halfSection: !!ctx.cutaway, partId: 'chamber' });
      moldSeat.position.set(0, baseTop + 1.47, 0);
      const vacPipe = CAD.cyl(0.14, 0.14, 0.815, 'machined', { axis: 'x', radialSegs: 16, partId: 'vacPort' });
      vacPipe.position.set(1.8475, baseTop + 2.85, 0);
      const vacValve = CAD.cyl(0.18, 0.18, 0.10, 'brass', { axis: 'x', radialSegs: 16, partId: 'vacPort' });
      vacValve.position.set(1.86, baseTop + 2.85, 0);
      const vacGaugeStem = CAD.cyl(0.032, 0.032, 0.20, 'steelLight', { radialSegs: 12, partId: 'vacPort' });
      vacGaugeStem.position.set(1.86, baseTop + 3.07, 0);
      const vacGaugeBody = CAD.cyl(0.15, 0.15, 0.08, 'dark', { axis: 'z', radialSegs: 20, partId: 'vacPort' });
      vacGaugeBody.position.set(1.86, baseTop + 3.24, 0.01);
      const vacGaugeFace = CAD.cyl(0.12, 0.12, 0.02, dynMat(0xe2e8f0, { roughness: 0.4, metalness: 0.1 }), { axis: 'z', radialSegs: 20, edges: false, partId: 'vacPort' });
      vacGaugeFace.position.set(1.86, baseTop + 3.24, 0.055);
      const vacRiser = CAD.cyl(0.11, 0.11, 2.63, 'machined', { radialSegs: 16, partId: 'vacPort' });
      vacRiser.position.set(2.255, baseTop + 1.677, 0);
      const vacPump = CAD.box(0.56, 0.36, 0.56, 'dark', { partId: 'vacPort' });
      vacPump.position.set(2.255, baseTop + 0.18, 0);
      const vacMotor = CAD.cyl(0.15, 0.15, 0.26, 'steelLight', { axis: 'x', radialSegs: 18, partId: 'vacPort' });
      vacMotor.position.set(2.64, baseTop + 0.18, 0);
      const vacArr = CAD.arrow3D([1.50, baseTop + 2.85, 0.20], [2.45, baseTop + 2.85, 0.20], 0x38bdf8);

      const base=baseTop;
      const castVacMat=dynMat(0xff8d27,{emissive:0xb34b09,emissiveIntensity:.45});
      const sleeve=(r,h,m,y,id)=>{const part=CAD.cyl(r,r,h,m,{radialSegs:48,thetaStart:Math.PI/2,thetaLength:ctx.cutaway?Math.PI:TAU,cutMat:m,partId:id,edges:false});part.position.y=base+y;return part};
      const moldRear=CAD.lathe([[.24,1.54],[1.05,1.54],[1.05,3.13],[0,3.13],[0,2.94],[.36,2.94],[.36,2.46],[.77,2.46],[.77,2.005],[.24,2.005],[.24,1.54]],'sand',{phiStart:Math.PI/2,phiLength:ctx.cutaway?Math.PI:TAU,partId:'chamber',cutMat:'sandCut',edges:false});
      moldRear.position.y=base;
      const castVac=sleeve(.77,1,castVacMat,2.005,'casting'),castVacTop=sleeve(.36,1,castVacMat,2.46,'casting');
      vacGrp.add(furnaceWall,furnaceFloor,bath,sealPlate,moldSeat,stalk,stalkMelt,bellWall,bellCap,vacPipe,vacValve,vacGaugeStem,vacGaugeBody,vacGaugeFace,vacRiser,vacPump,vacMotor,vacArr,moldRear,castVac,castVacTop);
      root.add(vacGrp);
      return {root,update(s){
        const d=suction(s.p,s.params.dp);
        for(const [m,a,b] of [[castVac,2.005,2.46],[castVacTop,2.46,2.94]]){
          const h=clamp(d.level-a,0,b-a);m.visible=h>.0001;m.position.y=base+a+h/2;m.scale.y=Math.max(.0001,h)
        }
        stalkMelt.scale.y=(d.tube-.355)/1.65;stalkMelt.position.y=base+(.355+d.tube)/2;stalkMelt.position.z=.016;
        castVacMat.color.set(0xff8d27).lerp(new T.Color(0x91aabc),smooth(s.p,.55,.766));
        castVacMat.emissiveIntensity=.46*(1-smooth(s.p,.55,.766));
        vacArr.visible=s.p>.1&&s.p<.78;root.userData.lift=d
      },anchors(){return {crucible:[-1.13,base+.65,.1],stalk:[0,base+1.51,.2],chamber:[-1.15,base+2.43,.15],casting:[0,base+2.28,.25],vacPort:[2.05,base+2.85,.2]}}};
    },
    readout(s){
      if(s.variantIndex)return window.ATLAS.sceneMap.get('expendable-mold').readout(topPour(s)).slice(1);
      const d=suction(s.p,s.params.dp);
      return [['설정 감압차',s.params.dp+' kPa'],['이론 최대 수두',d.head.toFixed(2)+' m'],['충전 높이',Math.round(100*d.f)+'%']]
    },
    annotations(state){
      const p=state.p??state.progress??0, isCer=(state.variantIndex??(state.variantId==='ceramic-shell'?1:0))===1;
      if(isCer)return [
        {kind:'vector',from:[0,1.55,.24],to:[0,.65,.24],label:'중력 상부 주입',color:'#f59e0b'},
        {kind:'dim',from:[1.12,-1.25,.18],to:[1.12,.95,.18],offset:14,label:'세라믹 셸 높이',color:'#38bdf8'}
      ];
      const base=FLOOR_Y+.24, dp=safeNum(state.params?.dp,45), d=suction(p,dp);
      return [
        {kind:'datum',baseFrom:[-1.25,base+.98,.22],baseTo:[1.25,base+.98,.22],label:'자유 표면 기준',color:'#2dd4bf'},
        p<.78
          ?{kind:'dim',from:[.96,base+.98,.22],to:[.96,base+Math.min(2.94,d.level),.22],offset:14,label:'수두 '+d.head.toFixed(2)+' m',color:'#38bdf8'}
          :{kind:'vector',from:[0,base+1.95,.24],to:[0,base+1.15,.24],label:'잔탕 하강',color:'#f59e0b'}
      ];
    },
    render2D(state) {
      const dp = safeNum(state.params.dp, 45);
      const isVac = state.variantId === 'vacuum';
      let s = '';
      if (isVac) {
        const ax = 52, ay = 58, aw = 210, ah = 152;
        s += SVG.axes({ x: ax, y: ay, w: aw, h: ah, xLabel: '감압차 ΔP (kPa)', yLabel: 'Al 상승 높이 h (m)', xTicks: [[0, '0'], [0.5, '40'], [1, '80']], yTicks: [[0, '0'], [0.5, '1.7'], [1, '3.4']] });
        const pts = [];
        for (let d = 0; d <= 80; d += 4) {
          const hm = (d * 1000) / (2400 * 9.81);
          pts.push([ax + (d / 80) * aw, ay + ah - clamp(hm / 3.4, 0, 1) * ah]);
        }
        s += SVG.polyline(pts, '#2dd4bf', 2.4);
        const hNow=(dp*1000)/(2400*9.81);
        const px = ax + (dp / 80) * aw;
        const py = ay + ah - clamp(hNow / 3.4, 0, 1) * ah;
        s += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="#f59e0b"/>`;
        s += `<rect x="278" y="72" width="124" height="128" rx="6" fill="#0f1f30" stroke="#264159"/>`;
        s += SVG.badge(340, 100, 'ΔP = ρ·g·h', '#2dd4bf');
        s += SVG.badge(340, 128, `ΔP = ${dp} kPa`, '#f59e0b');
        s+=SVG.badge(340,152,'상승 '+(suction(state.p,dp).tube-.98).toFixed(2)+' m','#7dd3fc');
        s+=SVG.badge(340,178,'ρ ≈ 2400 kg/m³','#94a3b8');
      } else {
        return window.ATLAS.sceneMap.get('expendable-mold').render2D(topPour(state)).replace('인베스트먼트','세라믹형 주입').replace('왁스는 주입 전에 제거','빈 세라믹 주형');
      }
      return SVG.wrap(s,'흡상 가능 높이','정수압 기준');
    },
    info: {
      mechanism:'흡상관을 담근 뒤 위쪽 주형을 감압하면 압력차로 액체가 상승합니다. 세라믹형에 위에서 중력으로 붓는 경우와 비교합니다.',
      pitfall: '저압주조는 도가니 쪽에 압축 공기를 불어넣고, 감압 흡상 진공주조는 상부 주형 쪽을 배기한다는 압력 기준점을 혼동하기 쉽습니다.',
      checkQ: '알루미늄 용탕(ρ=2400 kg/m³)을 감압차 ΔP = 48 kPa로 흡상하면 이론상 최대 상승 높이는 약 몇 m인가요?',
      checkA: 'h = ΔP / (ρg) = 48000 / (2400 × 9.81) ≈ 2.04 m 입니다.',
      assumptions:'흡상관 입구에서 공동의 바닥과 꼭대기까지 필요한 상승 높이를 도가니의 자유 표면 기준 1.025 m와 1.96 m로 설정했습니다. 마찰 손실과 응고 중의 유동은 생략합니다.',refs:[['Hitchiner · Countergravity casting','https://www.hitchiner.com/countergravity-casting-services']]
    }
  });

  /* =========================================================================
   * 2. cluster-tandem-rolling — 다단 클러스터(센지미어) 압연 & 직렬(탠덤) 연속 압연
   * ========================================================================= */
  // Equal reduction at each stand, constant width and volume flow.
  function tandemHeights(red) {
    return [0,1,2,3].map(i=>Math.pow(1-red,i/3));
  }
  window.registerScene({
    id: 'cluster-tandem-rolling',
    title: '다단 클러스터(센지미어) 압연기와 직렬(탠덤) 연속 압연',
    enTitle: 'Cluster (Sendzimir) Mill & 3-Stand Tandem Continuous Rolling',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '13장 · 다단·직렬 압연',
    question: '왜 초박판 압연에는 소구경 작업롤을 12~20단으로 둘러싸고, 직렬 스탠드에서는 뒤쪽 롤이 점점 빨리 돌아야 할까요?',
    thumbAt: 0.45,
    camera: { pos: [3.2, 2.5, 8.2], target: [0, -0.35, 0], fov: 36, span: 6.2 },
    hasCutaway: false,
    period: 10,
    rebuildOnParam: false,
    variants: [
      { id: 'cluster', label: '다단 클러스터(센지미어 12단)', presetParams: { red: 45, rWork: 0.35 } },
      {id:'tandem',label:'3스탠드 직렬(탠덤) 연속 압연',presetParams:{red:55},hiddenParams:['rWork'],
        stages:[
          {at:0,title:'판재 진입',desc:'주황 표식이 판재를 따라 이동합니다. 판의 폭은 일정합니다.'},
          {at:.28,title:'반복 압하',desc:'세 스탠드가 각각 같은 비율로 두께를 줄입니다.'},
          {at:.56,title:'연속 가속',desc:'폭이 일정하므로 두께와 속도의 곱은 각 구간에서 같습니다.'},
          {at:.82,title:'최종 인출',desc:'얇아진 출구 쪽에서 표식이 더 빨리 움직입니다.'}
        ],
        parts:[
          {id:'workRoll',name:'스탠드 작업롤',role:'세 번에 나눠 판을 압하합니다.'},
          {id:'strip',name:'압연 스트립',role:'두께 감소에 반비례해 가속됩니다.'},
          {id:'looper',name:'루퍼 롤',role:'스탠드 사이에서 판재를 받칩니다.'}
        ]}
    ],
    params: [
      { key: 'red', label: '총 압하율 r', min: 20, max: 70, step: 5, unit: '%', default: 50 },
      {key:'rWork',label:'작업롤 반경비 R/R₀',min:.25,max:.85,step:.05,unit:'',default:.35}
    ],
    stages: [
      { at: 0.0, title: '소재 진입', desc: '초기 두께 h₀의 스트립이 입구 가이드 롤을 지나 압연 롤 틈에 치입됩니다.' },
      { at: 0.28, title: '압하력 분산', desc: '소구경 작업롤은 접촉호 길이 L=√(R·Δh)를 줄여 하중을 낮추고, 다단 백업롤이 휨을 막습니다.' },
      {at:.56,title:'백업롤 지지',desc:'중간 롤과 외곽 백업롤이 작업롤의 휨을 줄여 줍니다.'},
      {at:.82,title:'박판 인출',desc:'출구 두께는 입구 두께에 (1 − 압하율)을 곱한 값입니다.'}
    ],
    parts: [
      { id: 'workRoll', name: '소구경 작업롤', role: '접촉호 길이 L을 줄여 압연하중을 대폭 감소' },
      { id: 'backup', name: '중간·외곽 백업롤', role: '부채꼴 클러스터로 작업롤 휨과 크라운 차단' },
      {id:'strip',name:'압연 스트립',role:'두께 감소에 반비례해 가속됩니다.'}
    ],
    mount() {
      const root = new T.Group();
      const baseTop = FLOOR_Y + 0.24;
      root.add(makeBase(8.2, 3.8, 0.24));
      const midY = baseTop + 1.85;

      // ---- VARIANT 0: 12-HIGH CLUSTER (SENDZIMIR) MILL ----
      const clGrp = new T.Group();
      // Frame posts + horizontal bearing crossbars + rear housing tie plates grounding all 12 rolls!
      for (const sx of [-1.42, 1.42]) {
        const postB = CAD.box(0.28, 3.65, 0.30, 'dark', { bevel: 0.02 });
        postB.position.set(sx, baseTop + 1.825, -1.24);
        const postF = CAD.box(0.24, 3.65, 0.22, 'dark', { bevel: 0.02 });
        postF.position.set(sx, baseTop + 1.825, 1.24);
        const cap = CAD.box(0.30, 0.24, 2.74, 'die');
        cap.position.set(sx, baseTop + 3.60, 0);
        clGrp.add(postB, postF, cap);
      }
      // Front upper/lower bearing cross-rails (above/below outer rolls so zero overlap!) + rear pinion housing plate
      for (const sy of [-1, 1]) {
        const railF = CAD.box(2.96, 0.14, 0.16, 'die');
        railF.position.set(0, midY + sy * 1.72, 1.24);
        const railB = CAD.box(2.96, 0.22, 0.22, 'die');
        railB.position.set(0, midY + sy * 1.72, -1.24);
        const rearSaddle = CAD.box(2.84, 1.20, 0.12, 'dark');
        rearSaddle.position.set(0, midY + sy * 1.00, -1.42);
        clGrp.add(railF, railB, rearSaddle);
      }
      // Grounded rear drive pinion stand & motor powering the cluster mill
      const driveStand = CAD.box(1.56, 2.15, 0.36, 'dark');
      driveStand.position.set(0, baseTop + 1.075, -1.68);
      const driveMotor = CAD.cyl(0.24, 0.24, 0.44, 'steelLight', { axis: 'z', radialSegs: 20 });
      driveMotor.position.set(0, baseTop + 0.48, -1.78);
      clGrp.add(driveStand, driveMotor);
      const clRolls = [];
      const clChocks = [];
      function addClusterRoll(x, y, r, matName, pid) {
        const g = new T.Group();
        const cyl = CAD.cyl(r, r, 2.15, matName, { axis: 'z', radialSegs: 24, partId: pid });
        const journal = CAD.cyl(Math.min(0.11, r * 0.48), Math.min(0.11, r * 0.48), 2.26, 'steelLight', { axis: 'z', radialSegs: 16, partId: pid });
        const stripe = CAD.box(r * 1.65, 0.05, 2.20, 'dark', { partId: pid });
        g.add(cyl, journal, stripe);
        g.position.set(x, y, 0);
        clGrp.add(g);
        clRolls.push({ g, r });
        // Front & rear bearing chock sleeves anchored to upper/lower frame cross-rails (no overlap!)
        const jr = Math.min(0.13, r * 0.50);
        const chF = CAD.cyl(jr, jr, 0.12, 'dark', { axis: 'z', radialSegs: 14, partId: 'backup' });
        const chB = CAD.cyl(jr, jr, 0.14, 'dark', { axis: 'z', radialSegs: 14, partId: 'backup' });
        const hangerF = CAD.box(0.055, 1, 0.07, 'steelLight', { partId: 'backup' });
        const hangerB = CAD.box(0.065, 1, 0.08, 'steelLight', { partId: 'backup' });
        clGrp.add(chF, chB, hangerF, hangerB);
        clChocks.push({ chF, chB, hangerF, hangerB, jr });
      }
      // Symmetric 12-roll Sendzimir cluster (top 6 + bottom 6)
      for (const sy of [-1, 1]) {
        // 1 small work roll
        addClusterRoll(0, midY + sy * 0.34, 0.22, 'tool', 'workRoll');
        // 2 intermediate rolls cradling the work roll
        addClusterRoll(-0.46, midY + sy * 0.68, 0.33, 'machined', 'backup');
        addClusterRoll(0.46, midY + sy * 0.68, 0.33, 'machined', 'backup');
        // 3 large outer backup rolls
        addClusterRoll(-0.98, midY + sy * 1.18, 0.44, 'steelLight', 'backup');
        addClusterRoll(0.0, midY + sy * 1.32, 0.44, 'steelLight', 'backup');
        addClusterRoll(0.98, midY + sy * 1.18, 0.44, 'steelLight', 'backup');
      }
      const clStripIn = CAD.box(2.9, 0.26, 1.55, 'stock', { partId: 'strip' });
      clStripIn.position.set(-1.45, midY, 0);
      const clStripOut = CAD.box(2.9, 0.14, 1.55, 'machined', { partId: 'strip' });
      clStripOut.position.set(1.45, midY, 0);
      clGrp.add(clStripIn, clStripOut);

      // ---- VARIANT 1: 3-STAND TANDEM MILL ----
      const tdGrp = new T.Group();
      const standXs = [-2.2, 0.0, 2.2];
      const tdRolls = [];
      const tdScrews = [];
      const tdMarks=[],strips=[],loopers=[];
      standXs.forEach((sx, idx) => {
        for (const sz of [-0.98, 0.98]) {
          const post = CAD.box(0.38, 2.95, 0.22, 'die');
          post.position.set(sx, baseTop + 1.475, sz);
          tdGrp.add(post);
        }
        // Closed crown crossbeam capping each stand housing
        const tdCap = CAD.box(0.44, 0.24, 2.48, 'die');
        tdCap.position.set(sx, baseTop + 3.07, 0);
        tdGrp.add(tdCap);
        const r = 0.42 - idx * 0.04;
        for (const sy of [-1, 1]) {
          const g = new T.Group();
          const rc = CAD.cyl(r, r, 1.72, idx === 2 ? 'machined' : 'tool', { axis: 'z', radialSegs: 22, partId: 'workRoll' });
          const jn = CAD.cyl(0.13, 0.13, 1.738, 'steelLight', { axis: 'z', radialSegs: 16, partId: 'workRoll' });
          const st = CAD.box(r * 1.65, 0.05, 1.76, 'dark', { partId: 'workRoll' });
          g.add(rc, jn, st);
          g.position.set(sx, midY + sy * (r + 0.14 - idx * 0.03), 0);
          tdGrp.add(g);
          tdRolls.push({g,idx,sy,r});
          // Outer bearing chock caps + screwdown/saddle columns mounted flush on post outer faces (z=±1.14, zero post overlap!)
          for (const sz of [-1, 1]) {
            const chock = CAD.box(0.30, 0.30, 0.10, 'steelLight', { partId: 'workRoll' });
            const screw = CAD.cyl(0.068, 0.068, 1, 'machined', { radialSegs: 14 });
            const capNut = CAD.cyl(0.14, 0.14, 0.06, 'dark', { axis: 'z', radialSegs: 16, partId: 'workRoll' });
            tdGrp.add(chock, screw, capNut);
            tdScrews.push({ chock, screw, capNut, sx, sz, sy, rollIdx: tdRolls.length - 1 });
          }
        }
      });
      // Grounded looper tension rolls between stands with pedestal bases & hydraulic actuator columns
      for (const lx of [-1.1, 1.1]) {
        const lp = CAD.cyl(0.14, 0.14, 1.6, 'brass', { axis: 'z', radialSegs: 16, partId: 'looper' });
        lp.position.set(lx, midY - 0.30, 0);
        const lpAxle = CAD.cyl(0.055, 0.055, 1.88, 'steelLight', { axis: 'z', radialSegs: 14, partId: 'looper' });
        lpAxle.position.set(lx, midY - 0.30, 0);
        const parts = { lp, lpAxle, stems: [], brgs: [] };
        for (const sz of [-0.88, 0.88]) {
          const ped = CAD.box(0.24, 0.32, 0.18, 'dark', { partId: 'looper' });
          ped.position.set(lx, baseTop + 0.16, sz);
          const cylBody = CAD.cyl(0.075, 0.075, 0.56, 'die', { radialSegs: 14, partId: 'looper' });
          cylBody.position.set(lx, baseTop + 0.60, sz);
          const stem = CAD.cyl(0.044, 0.044, 1, 'steelLight', { radialSegs: 12, partId: 'looper' });
          const brg = CAD.cyl(0.095, 0.095, 0.12, 'dark', { axis: 'z', radialSegs: 14, partId: 'looper' });
          tdGrp.add(ped, cylBody, stem, brg);
          parts.stems.push({ stem, sz });
          parts.brgs.push({ brg, sz });
        }
        tdGrp.add(lp, lpAxle);
        loopers.push(parts);
      }
      // 4 progressive strip segments showing thinning & speed markers
      const ends=[-3.9,...standXs,3.9];
      const segLens=ends.slice(1).map((x,i)=>x-ends[i]);
      const segXs=segLens.map((len,i)=>ends[i]+len/2);
      segLens.forEach((len,i)=>{
        const th=.36;
        const sMesh = CAD.box(segLens[i], th, 1.32, i === 3 ? 'machined' : 'stock', { partId: 'strip' });
        sMesh.position.set(segXs[i], midY, 0);
        tdGrp.add(sMesh);
        strips.push(sMesh);
      });
      for (let i = 0; i < 6; i++) {
        const mk = CAD.box(0.10, 0.42, 0.16, 'hot');
        mk.userData.noCollision = true;
        tdGrp.add(mk);
        tdMarks.push(mk);
      }

      root.add(clGrp, tdGrp);

      return {
        root,
        update(state) {
          const p = clamp(state.p);
          const isCl = state.variantId === 'cluster';
          const red = safeNum(state.params.red, 50) / 100;
          const rw = safeNum(state.params.rWork, 0.35);

          clGrp.visible = isCl;
          tdGrp.visible = !isCl;

          if (isCl) {
            const r=.44*rw,halfGap=.13*(1-red);
            const dx=.415,midOffset=Math.sqrt((r+.33)**2-dx**2);
            const outerOffset=Math.sqrt((.33+.44)**2-.47**2);
            for (let i=0;i<clRolls.length;i++){
              const {g,r:base}=clRolls[i],sign=i<6?-1:1,j=i%6;
              const radius=j===0?r:base;
              g.scale.set(radius/base,radius/base,1);
              const x=[0,-dx,dx,-dx-.47,0,dx+.47][j];
              const dy=j===0 ? 0 : j<3 ? midOffset : midOffset+(j===4?Math.sqrt(.77**2-dx**2):outerOffset);
              const wy=midY+sign*(halfGap+r+dy);
              g.position.set(x,wy,0);
              g.rotation.z=p*TAU*.42*sign*(j===1||j===2?-1:1)/radius;
              const ck=clChocks[i];
              ck.chF.position.set(x,wy,1.19);
              ck.chB.position.set(x,wy,-1.20);
              const railInnerF=midY+sign*(1.72-0.071);
              const railInnerB=midY+sign*(1.72-0.111);
              const chOuter=wy+sign*(ck.jr+0.002);
              const spanHF=Math.max(0.04,Math.abs(railInnerF-chOuter));
              const spanHB=Math.max(0.04,Math.abs(railInnerB-chOuter));
              ck.hangerF.visible=(sign>0?railInnerF>chOuter+0.01:railInnerF<chOuter-0.01);
              ck.hangerB.visible=(sign>0?railInnerB>chOuter+0.01:railInnerB<chOuter-0.01);
              ck.hangerF.scale.y=spanHF;
              ck.hangerB.scale.y=spanHB;
              ck.hangerF.position.set(x,(railInnerF+chOuter)*0.5,1.24);
              ck.hangerB.position.set(x,(railInnerB+chOuter)*0.5,-1.24);
            }
            clStripOut.scale.y=2*halfGap/.14;
            const dhCl=Math.max(0,.13-halfGap),xBiteCl=Math.sqrt(Math.max(0,r*r-Math.max(0,r-dhCl)**2));
            const inRight=-xBiteCl-.012,inW=Math.max(.2,inRight-(-2.90)),outLeft=inRight+.002,outW=Math.max(.2,2.90-outLeft);
            clStripIn.scale.x=inW/2.9;clStripIn.position.x=-2.90+inW*.5;
            clStripOut.scale.x=outW/2.9;clStripOut.position.x=outLeft+outW*.5;
          } else {
            const h=tandemHeights(red);
            const dxBites=standXs.map((_,idx)=>{
              const r=.42-idx*.04,dh=Math.max(0,.18*(h[idx]-h[idx+1]));
              return Math.sqrt(Math.max(0,r*r-Math.max(0,r-dh)**2));
            });
            strips.forEach((m,i)=>{
              m.scale.y=h[i];
              const xL=i===0?-3.9:(standXs[i-1]-dxBites[i-1]-.010);
              const xR=i===3?3.9:(standXs[i]-dxBites[i]-.012);
              m.scale.x=Math.max(.05,(xR-xL)/segLens[i]);
              m.position.x=(xL+xR)*.5;
            });
            tdRolls.forEach(({g,r,sy,idx})=>{
              g.position.y=midY+sy*(r+.18*h[idx+1]);
              g.rotation.z=p*TAU*.45*sy/(r*h[idx+1]);
            });
            tdScrews.forEach(({chock,screw,capNut,sx,sz,sy,rollIdx})=>{
              const ry=tdRolls[rollIdx].g.position.y;
              chock.position.set(sx,ry,sz*1.14);
              capNut.position.set(sx,ry,sz*1.221);
              const endY=sy>0?(baseTop+2.948):(baseTop+0.002);
              const chEdge=ry+sy*0.151;
              const sH=Math.max(0.04,Math.abs(endY-chEdge));
              screw.scale.y=sH;
              screw.position.set(sx,(endY+chEdge)*0.5,sz*1.14);
            });
            loopers.forEach(({lp,lpAxle,stems,brgs},i)=>{
              const ly=midY-.18*h[i+1]-.14;
              lp.position.y=lpAxle.position.y=ly;
              const lx=lp.position.x;
              stems.forEach(({stem,sz})=>{
                const bot=baseTop+0.88,sH=Math.max(0.08,ly-bot);
                stem.scale.y=sH;
                stem.position.set(lx,bot+sH*0.5,sz);
              });
              brgs.forEach(({brg,sz})=>{
                brg.position.set(lx,ly,sz);
              });
            });
            // Integrate residence time L / v ∝ L h instead of using a fixed easing curve.
            const spans=segLens.map((len,i)=>len*h[i]);
            const cycle=spans.reduce((a,b)=>a+b,0);
            tdMarks.forEach((mk,i)=>{
              let t=(p*TAU*.45+i*cycle/tdMarks.length)%cycle,j=0;
              while(j<3&&t>spans[j]) t-=spans[j++];
              mk.position.set(ends[j]+t/h[j],midY,.68);
              mk.scale.y=.36*h[j]/.42;
            });
          }
        },
        anchors() {
          return {
            workRoll:tdGrp.visible?[2.45,midY+.43,.38]:[0,clRolls[6].g.position.y,1.05],
            backup: [0.98, midY + 1.18, 0.6],
            strip:tdGrp.visible?[-1.35,midY,.67]:[-2.1,midY,.78],
            looper: [1.1, midY - 0.32, 0.85]
          };
        }
      };
    },
    readout(state) {
      const red = safeNum(state.params.red, 50) / 100;
      const rw = safeNum(state.params.rWork, 0.35);
      const vRatio = 1 / Math.max(0.25, 1 - red);
      if(state.variantId==='tandem'){
        const h=tandemHeights(red);
        return [['총 압하율 r',Math.round(red*100)+'%'],['스탠드별 두께비',h.slice(1).map(x=>x.toFixed(2)).join(' → ')],
          ['출구/입구 속도비',vRatio.toFixed(2)+'배']];
      }
      const fFactor=Math.sqrt(rw);
      return [
        ['총 압하율 r', `${Math.round(red * 100)}%`],
        ['출구/입구 속도비',vRatio.toFixed(2)+'배'],
        ['작업롤 하중비 (압하량 동일)',fFactor.toFixed(2)+'배']
      ];
    },
    annotations(state){
      const red=safeNum(state.params?.red,50)/100, rw=safeNum(state.params?.rWork,.35);
      const midY=FLOOR_Y+.24+1.85, isCl=(state.variantId??(state.variantIndex===1?'tandem':'cluster'))==='cluster';
      if(isCl)return [
        {kind:'dim',from:[-1.85,midY-.13,.88],to:[-1.85,midY+.13,.88],offset:-14,label:'압하 '+Math.round(red*100)+'%',color:'#38bdf8'},
        {kind:'vector',from:[0,midY+.25,.92],to:[0,midY+1.45,.92],label:'하중비 '+Math.sqrt(rw).toFixed(2)+'배',color:'#f59e0b'}
      ];
      return [
        {kind:'datum',baseFrom:[-3.7,midY,.82],baseTo:[3.7,midY,.82],label:'연속 압연 중심선',color:'#2dd4bf'},
        {kind:'vector',from:[2.45,midY+.32,.78],to:[3.35,midY+.32,.78],label:'속도비 '+(1/Math.max(.25,1-red)).toFixed(2)+'×',color:'#f59e0b'}
      ];
    },
    render2D(state) {
      const isCl = state.variantId === 'cluster';
      const red = safeNum(state.params.red, 50) / 100;
      const rw = safeNum(state.params.rWork, 0.35);
      let s = '';
      if (isCl) {
        const ax = 54, ay = 58, aw = 326, ah = 148;
        s += SVG.axes({ x: ax, y: ay, w: aw, h: ah, xLabel: '작업롤 반경비 R / R₀', yLabel: '상대 압연하중 F', xTicks: [[0, '0.2'], [0.5, '0.6'], [1, '1.0']], yTicks: [[0, '0'], [0.5, '0.5'], [1, '1.0']] });
        const pts = [];
        for (let r = 0.2; r <= 1.01; r += 0.05) {
          pts.push([ax + ((r - 0.2) / 0.8) * aw, ay + ah - Math.sqrt(r) * ah]);
        }
        s += SVG.polyline(pts, '#2dd4bf', 2.5);
        const cx = ax + ((rw - 0.2) / 0.8) * aw;
        const cy = ay + ah - Math.sqrt(rw) * ah;
        s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.8" fill="#f59e0b"/>`;
        s+=SVG.badge(226,178,'작업롤 하중비 ≈ '+Math.sqrt(rw).toFixed(2),'#fde68a');
        s += SVG.badge(217, 248, '작업롤을 가늘게 줄이면 접촉호 L=√(RΔh)가 짧아져 압연하중이 급감', '#94a3b8');
      } else {
        const hs=tandemHeights(red);
        const vs = hs.map(h => 1 / h);
        s+=SVG.axes({x:54,y:64,w:326,h:138,xLabel:'직렬 스탠드 위치',yLabel:'입구 대비 비율',xTicks:[[.12,'입구'],[.38,'#1'],[.64,'#2'],[.90,'#3 출구']],yTicks:[[0,'0'],[.5,'1.75'],[1,'3.5']]});
        const hPts=hs.map((h,i)=>[54+(.12+i*.26)*326,202-h*138/3.5]);
        const vPts=vs.map((v,i)=>[54+(.12+i*.26)*326,202-v*138/3.5]);
        s += SVG.polyline(hPts, '#38bdf8', 2.4);
        s += SVG.polyline(vPts, '#f59e0b', 2.4);
        s += SVG.badge(118, 92, '속도 v ↑', '#f59e0b');
        s+=SVG.badge(165,194,'두께 h ↓','#38bdf8');
        s += SVG.badge(217, 248, '연속방정식 h₁v₁ = h₂v₂ = h₃v₃  (폭 일정 가정)', '#cbd5e1');
      }
      return SVG.wrap(s, isCl ? '작업롤 반경과 압연하중 (L=√RΔh)' : '3스탠드 두께·속도 연속방정식', isCl ? '센지미어 다단' : '직렬(탠덤)');
    },
    info: {
      mechanism: '압연하중은 접촉호 길이 L = √(R·Δh)에 비례하므로 초박판이나 경질 스테인리스는 작업롤을 매우 가늘게 만들어야 합니다. 가느다란 작업롤의 휨을 막기 위해 중간 롤과 대구경 백업롤로 부채꼴처럼 감싼 것이 센지미어 다단(12·20단) 압연기입니다.',
      pitfall: '직렬(탠덤) 연속 압연에서 모든 스탠드의 롤 속도를 같게 두면 판이 뒤로 밀려 주름지거나 뜯어집니다. 각 스탠드의 두께 감소비에 정확히 맞춰 속도를 높여야 합니다.',
      checkQ: '동일 압하량 Δh에서 작업롤 직경을 1/4로 줄이면 이상적인 접촉호 길이 L과 압연하중은 대략 몇 배가 되나요?',
      checkA: 'L = √(R·Δh) 이므로 √(1/4) = 0.5배(절반)로 줄어듭니다.',
      assumptions: '폭 퍼짐 없음(평면변형률), 일정 마찰 조건의 개념 모델입니다.',
      refs: [['Sendzimir mill (Wikipedia)', 'https://en.wikipedia.org/wiki/Sendzimir_mill'], ['Rolling (metalworking)', 'https://en.wikipedia.org/wiki/Rolling_(metalworking)']]
    }
  });

  /* =========================================================================
   * 3. sheet-forming-fld-cupping — 딥 드로잉 주름·찢어짐과 에릭슨 성형성 시험(FLD)
   * ========================================================================= */
  window.registerScene({
    id: 'sheet-forming-fld-cupping',
    title: '딥 드로잉 압축 주름·인장 찢어짐과 에릭슨 성형성 시험(FLD)',
    enTitle: 'Deep Drawing Wrinkling/Tearing & Erichsen Cupping FLD Test',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '16장 · 판재 결함과 성형성 시험',
    question: '왜 플랜지에서는 압축 주름이, 벽면 코너에서는 인장 찢어짐이 나며, 에릭슨 시험과 FLD 선도는 이를 어떻게 예측하나요?',
    thumbAt: 0.65,
    camera: { pos: [3.6, 3.2, 9.6], target: [0, 0.35, 0], fov: 36, span: 6.9 },
    hasCutaway: true,
    defaultCutaway: true,
    period: 11,
    rebuildOnParam: false,
    variants: [
      { id: 'draw-defect', label: '딥 드로잉(주름 vs 건전 vs 찢어짐)', presetParams: { bh: 0.22, depth: 0.85 } },
      {id:'erichsen',label:'에릭슨(Erichsen) 커핑 성형성 시험',presetParams:{depth:.8},hiddenParams:['bh'],
        stages:[
          {at:0,title:'외곽 고정',desc:'판재를 고정해 가장자리에서 재료가 유입되지 않게 합니다.'},
          {at:.14,title:'구형 펀치 상승',desc:'펀치가 판재를 밀어 올리면 돔에 이축 인장이 생깁니다.'},
          {at:.58,title:'돔 관찰',desc:'펀치가 올라가면서 돔의 높이가 커집니다.'},
          {at:.86,title:'균열 판정',desc:'첫 균열이 생기는 순간의 펀치 깊이가 에릭슨 지수입니다.'}
        ]}
    ],
    params: [
      { key: 'bh', label: '블랭크 홀더 구속도', min: 0.0, max: 1.0, step: 0.02, unit: '', default: 0.22 },
      { key: 'depth', label: '펀치 성형 깊이비', min: 0.2, max: 1.0, step: 0.05, unit: '', default: 0.85 }
    ],
    stages: [
      { at: 0.0, title: '블랭크 안착', desc: '원형 판재 블랭크를 다이 위에 놓고 블랭크 홀더로 외곽을 눌러 구속합니다.' },
      {at:.14,title:'성형 개시',desc:'원통 펀치가 판재를 아래로 밀어 컵을 만듭니다.'},
      {at:.58,title:'응력 한계',desc:'구속이 작으면 원주 방향 주름이, 너무 크면 벽면 찢어짐이 생길 수 있습니다.'},
      {at:.82,title:'성형 결과',desc:'판재와 성형한계선도에서 결함의 종류와 위치를 확인합니다.'}
    ],
    parts: [
      { id: 'punch', name: '원통 / 구형 볼 펀치', role: '컵 드로잉 또는 에릭슨 이축 인장 돔 성형' },
      { id: 'holder', name: '블랭크 홀더', role: '플랜지 압축 주름을 억제하는 압력 링' },
      { id: 'sheet', name: '성형 판재(주름/파단)', role: '원주 압축 주름 또는 벽면 인장 찢어짐이 나타나는 블랭크' },
      { id: 'die', name: '성형 다이', role: '반단면 절개된 하부 성형 금형' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const baseTop = FLOOR_Y + 0.24;
      root.add(makeBase(7.2, 3.8, 0.24));

      // ---- VARIANT 0: DEEP DRAWING WRINKLING vs TEARING ----
      const ddGrp = new T.Group();
      const dieRing = CAD.tubeHollow(2.15, 1.08, 1.35, 'die', { segs: 36, axis: 'y', halfSection: !!ctx.cutaway, partId: 'die' });
      dieRing.position.set(0, baseTop + 0.675, 0);
      const dieFloor = CAD.cyl(2.15, 2.15, 0.14, 'dark', { radialSegs: 36, partId: 'die' });
      dieFloor.position.set(0, baseTop + 0.07, 0);
      const holder = CAD.tubeHollow(2.05, 1.12, 0.34, 'brass', { segs: 36, axis: 'y', halfSection: !!ctx.cutaway, partId: 'holder' });
      holder.position.set(0, baseTop + 1.54, 0);
      const holderRods = [];
      for (const sx of [-1.62, 1.62]) {
        const rod = CAD.cyl(0.085, 0.085, 1, 'steelLight', { radialSegs: 14, partId: 'holder' });
        ddGrp.add(rod);
        holderRods.push({ rod, sx });
      }
      for (const sx of [-2.52, 2.52]) {
        const colDD = CAD.box(0.24, 5.10, 0.32, 'dark');
        colDD.position.set(sx, baseTop + 2.55, -0.35);
        ddGrp.add(colDD);
      }
      const crownDD = CAD.box(5.32, 0.26, 0.92, 'dark');
      crownDD.position.set(0, baseTop + 5.23, -0.18);
      const ddRam = CAD.cyl(0.24, 0.24, 1, 'steelLight', { radialSegs: 18 });
      ddGrp.add(crownDD, ddRam);
      const punchGrp = new T.Group();
      const punch = CAD.cyl(0.95, 0.95, 1.65, 'tool', { radialSegs: 32, partId: 'punch' });
      punch.position.set(0, baseTop + 2.48, 0);
      const stem = CAD.cyl(0.42, 0.42, 1.0, 'steelLight', { radialSegs: 20, partId: 'punch' });
      stem.position.set(0, baseTop + 3.807, 0);
      punchGrp.add(punch, stem);

      const cupMat = dynMat(0x2dd4bf, { roughness: 0.34, metalness: 0.42 });
      const cupBody = CAD.tubeHollow(1.04, 0.96, 1.15, cupMat, { segs: 36, axis: 'y', halfSection: !!ctx.cutaway, partId: 'sheet' });
      const cupBot = CAD.cyl(1.04, 1.04, 0.08, cupMat, { radialSegs: 32, partId: 'sheet' });
      const tearBand = CAD.tubeHollow(1.08, 0.94, 0.14, 'danger', { segs: 32, axis: 'y', halfSection: !!ctx.cutaway, partId: 'sheet' });
      tearBand.userData.noCollision = true;
      const flgGeo = new T.RingGeometry(1.04, 1.98, 48, 2);
      flgGeo.rotateX(-Math.PI / 2);
      const flgOrig = flgGeo.attributes.position.array.slice();
      const flgMesh = new T.Mesh(flgGeo, cupMat);
      flgMesh.position.y = baseTop + 1.36;
      CAD.tag(flgMesh, 'sheet');
      ddGrp.add(dieRing, dieFloor, holder, punchGrp, cupBody, cupBot, tearBand, flgMesh);

      // ---- VARIANT 1: ERICHSEN CUPPING TEST ----
      const erGrp = new T.Group();
      const erOff = 0.35;
      const erPed = CAD.tubeHollow(2.12, 1.02, erOff - 0.002, 'dark', { segs: 36, axis: 'y', halfSection: !!ctx.cutaway, partId: 'die' });
      erPed.position.set(0, baseTop + (erOff - 0.002) * 0.5, 0);
      const erBotDie = CAD.tubeHollow(2.12, 1.02, 1.15, 'die', { segs: 36, axis: 'y', halfSection: !!ctx.cutaway, partId: 'die' });
      erBotDie.position.set(0, baseTop + erOff + 0.575, 0);
      const erClamp = CAD.tubeHollow(2.12, 1.02, 0.38, 'brass', { segs: 36, axis: 'y', halfSection: !!ctx.cutaway, partId: 'holder' });
      erClamp.position.set(0, baseTop + erOff + 1.40, 0);
      for (const sx of [-2.22, 2.22]) {
        const erRod = CAD.cyl(0.065, 0.065, erOff + 1.66, 'steelLight', { radialSegs: 14, partId: 'holder' });
        erRod.position.set(sx, baseTop + (erOff + 1.66) * 0.5, -0.36);
        const erLug = CAD.box(0.24, 0.16, 0.24, 'brass', { partId: 'holder' });
        erLug.position.set(sx > 0 ? 2.18 : -2.18, baseTop + erOff + 1.40, -0.36);
        const erNut = CAD.cyl(0.125, 0.125, 0.09, 'dark', { radialSegs: 6, partId: 'holder' });
        erNut.position.set(sx, baseTop + erOff + 1.635, -0.36);
        erGrp.add(erRod, erLug, erNut);
      }
      const ballPunch = new T.Mesh(new T.SphereGeometry(0.55, 28, 20), CAD.mat.tool);
      CAD.tag(ballPunch, 'punch');
      const ballStem = CAD.cyl(0.24, 0.24, 1, 'steelLight', { radialSegs: 20, partId: 'punch' });
      const ballGrp = new T.Group();
      ballGrp.add(ballPunch);
      // Circular dome sheet with polar strain grid rings seated flush between erBotDie (1.15) and erClamp (1.21)
      const domeMat = dynMat(0x38bdf8, { roughness: 0.35, metalness: 0.35 });
      const domeDisk=CAD.tubeHollow(1.9,.95,.06,domeMat,{partId:'sheet',halfSection:!!ctx.cutaway});
      domeDisk.position.y = baseTop + erOff + 1.18;
      const domeCap=new T.Mesh(new T.SphereGeometry(.95,28,16,0,ctx.cutaway?Math.PI:TAU,0,Math.PI*.5),domeMat);
      if(ctx.cutaway)domeCap.rotation.y=Math.PI;
      domeCap.position.y = baseTop + erOff + 1.18;
      CAD.tag(domeCap, 'sheet');
      const gridRing = new T.Mesh(new T.TorusGeometry(0.45, 0.022, 8, 24), CAD.mat.wire);
      gridRing.userData.noCollision = true;
      gridRing.rotation.x = Math.PI / 2;
      gridRing.position.y = baseTop + erOff + 1.56;
      const crackRing = new T.Mesh(new T.TorusGeometry(0.36, 0.035, 8, 24), CAD.mat.danger);
      crackRing.userData.noCollision = true;
      crackRing.rotation.x = Math.PI / 2;
      crackRing.position.y = baseTop + erOff + 1.72;
      erGrp.add(erPed, erBotDie, erClamp, ballGrp, ballStem, domeDisk, domeCap, gridRing, crackRing);

      root.add(ddGrp, erGrp);

      return {
        root,
        update(state) {
          const p = clamp(state.p);
          const isDD = state.variantId === 'draw-defect';
          const bh = safeNum(state.params.bh, 0.22);
          const depth = safeNum(state.params.depth, 0.85);
          ddGrp.visible = isDD;
          erGrp.visible = !isDD;

          if (isDD) {
            const app = smooth(p, 0.0, 0.14);
            const draw = smooth(p, 0.14, 0.82) * depth;
            const isWrinkle = bh < 0.36;
            const isTear=bh>.78&&draw>.65;
            punchGrp.position.y = lerp(0.45, -0.235, app) - draw * 1.14;
            const stemTop = punchGrp.position.y + baseTop + 4.309;
            const ddRamH = Math.max(0.08, (baseTop + 5.098) - stemTop);
            ddRam.scale.y = ddRamH;
            ddRam.position.set(0, stemTop + ddRamH * 0.5, 0);
            cupBody.visible = draw > 0.005;
            cupBody.scale.set(1, Math.max(0.005, draw), 1);
            cupBody.position.y = baseTop + 1.36 - draw * 0.575;
            cupBot.position.y = baseTop + 1.316 - draw * 1.14;
            cupMat.color.setHex(isWrinkle ? 0xf59e0b : (isTear ? 0xef4444 : 0x2dd4bf));
            tearBand.visible=isTear;
            tearBand.position.y = baseTop + 1.36 - draw * 0.92;

            // 3D flange circumferential compressive wrinkling — strictly above dieRing top (1.35) & holder lifts to match!
            const pa = flgGeo.attributes.position;
            const amp = isWrinkle ? ((0.36 - bh) / 0.36) * 0.16 * draw : 0;
            for (let i = 0; i < pa.count; i++) {
              const ox = flgOrig[i * 3], oz = flgOrig[i * 3 + 2];
              const ang = Math.atan2(oz, ox);
              const rN = clamp((Math.hypot(ox, oz) - 1.04) / 0.94, 0, 1);
              pa.setY(i, 0.5 * amp * rN * (1 + Math.sin(ang * 8)));
            }
            pa.needsUpdate = true;
            holder.position.y = baseTop + 1.37 + amp + 0.17;
            const hTop = holder.position.y + 0.17, rH = Math.max(0.08, (baseTop + 5.10) - hTop);
            holderRods.forEach(({ rod, sx }) => {
              rod.scale.y = rH;
              rod.position.set(sx, hTop + rH * 0.5, -0.35);
            });
          } else {
            const push=Math.min(.72,smooth(p,.14,.86)*depth);
            ballGrp.position.y=baseTop+erOff+.615+push*.80;
            const bBot=baseTop+.002,bTop=ballGrp.position.y-.552,bH=Math.max(.08,bTop-bBot);
            ballStem.scale.y=bH;ballStem.position.set(0,bBot+bH*.5,0);
            domeCap.visible = push > 0.005;
            domeCap.scale.set(1, Math.max(0.005, push * 0.87), 1);
            gridRing.position.y = baseTop + erOff + 1.24 + push * 0.62;
            gridRing.scale.setScalar(1 + push * 0.35);
            crackRing.visible=push>=.72;
            crackRing.position.y = baseTop + erOff + 1.24 + push * 0.78;
            domeMat.color.setHex(push>=.72?0xf59e0b:0x38bdf8);
          }
        },
        anchors() {
          if(ctx.variantId==='erichsen')return {punch:[0,ballGrp.position.y,ctx.cutaway?0.02:.38],holder:[1.48,baseTop+erOff+1.45,ctx.cutaway?-0.02:.22],sheet:[-.63,baseTop+erOff+1.28,ctx.cutaway?-0.02:.20],die:[-2.12,baseTop+erOff+1.15,0]};
          return {
            punch:[0,punchGrp.position.y+punch.position.y,.88],
            holder:[1.58,holder.position.y,0],
            sheet: [-0.85, baseTop + 1.36, 0.65],
            die: [-1.72, baseTop + 0.68, ctx.cutaway ? -0.4 : 0.4]
          };
        }
      };
    },
    readout(state) {
      const bh = safeNum(state.params.bh, 0.22);
      const depth = safeNum(state.params.depth, 0.85);
      if (state.variantId === 'draw-defect') {
        const draw=smooth(state.p,.14,.82)*depth;
        const res=draw<.005?'준비':bh<.36?'압축 주름':bh>.78&&draw>.65?'벽면 인장 찢어짐':'건전 성형창';
        return [
          ['홀더 구속도', `${Math.round(bh * 100)}%`],
          ['현재 깊이비',Math.round(draw*100)+'%'],
          ['결함 판정', res]
        ];
      }
      const push=Math.min(.72,smooth(state.p,.14,.86)*depth);
      return [
        ['현재 펀치 깊이 (예시)',(push*11.2).toFixed(1)+' mm'],
        ['에릭슨 지수 IE',push>=.72?(push*11.2).toFixed(1)+' mm':'균열 전 · 미정'],
        ['판정',push>=.72?'첫 균열':'이축 인장 시험']
      ];
    },
    annotations(state){
      const p=state.p??state.progress??0, baseTop=FLOOR_Y+.24;
      const isDD=(state.variantId??(state.variantIndex===1?'erichsen':'draw-defect'))==='draw-defect';
      const bh=safeNum(state.params?.bh,.22), depth=safeNum(state.params?.depth,.85);
      if(isDD){
        const draw=smooth(p,.14,.82)*depth;
        const def=bh<.36?'압축 주름 위험':(bh>.78&&draw>.65?'인장 찢어짐':'건전 성형');
        return [
          {kind:'vector',from:[0,baseTop+2.75-draw*1.14,.92],to:[0,baseTop+1.95-draw*1.14,.92],label:'깊이 '+Math.round(draw*100)+'%',color:'#f59e0b'},
          {kind:'pin',at:[bh<.36?1.45:.98,baseTop+(bh<.36?1.48:1.36-draw*.82),.25],label:def,color:def==='건전 성형'?'#2dd4bf':'#ef4444'}
        ];
      }
      const erOff=.35, push=Math.min(.72,smooth(p,.14,.86)*depth);
      return [
        {kind:'datum',baseFrom:[-1.9,baseTop+erOff+1.18,.25],baseTo:[1.9,baseTop+erOff+1.18,.25],label:'초기 판재면',color:'#2dd4bf'},
        {kind:'dim',from:[.58,baseTop+erOff+1.18,.25],to:[.58,baseTop+erOff+1.18+push*.80,.25],offset:14,label:'IE '+(push*11.2).toFixed(1)+' mm',color:'#38bdf8'}
      ];
    },
    render2D(state) {
      const isDD = state.variantId === 'draw-defect';
      const bh = safeNum(state.params.bh, 0.22);
      const depth=safeNum(state.params.depth,.85)*smooth(state.p,.14,isDD ? .82 : .86);
      if(!isDD){
        const y=178-Math.min(.72,depth)*145;
        let s=SVG.polyline([[44,178],[376,178]],'#64748b',1.5,'4 4');
        s+='<path d="M44 178 H110 C130 178 140 '+y+' 210 '+y+' S290 178 310 178 H376" fill="none" stroke="#38bdf8" stroke-width="4"/>';
        if(depth>=.72)s+=SVG.polyline([[207,y-5],[213,y+1],[207,y+6]],'#ef4444',3);
        s+=SVG.dim(210,y,210,178,-124,(Math.min(depth,.72)*11.2).toFixed(1)+' mm','#f59e0b');
        s+=SVG.badge(210,220,'첫 균열이 나타난 순간의 깊이로 성형성을 비교합니다.','#e2effa');
        s+=SVG.badge(210,244,'교육용 예시 · 실제 시험값과 다를 수 있습니다.','#94a3b8');
        return SVG.wrap(s,'에릭슨 시험 · 돔 높이',depth>=.72?'첫 균열':'균열 전');
      }
      const ax = 58, ay = 52, aw = 320, ah = 158;
      let s = '';
      // Forming Limit Diagram (FLD: e2 horizontal, e1 vertical)
      s += SVG.axes({ x: ax, y: ay, w: aw, h: ah, xLabel: '부변형률 ε₂ (압축 ← 0 → 이축인장)', yLabel: '주변형률 ε₁', xTicks: [[0, '-0.3'], [0.5, '0'], [1, '+0.3']], yTicks: [[0, '0'], [0.5, '0.3'], [1, '0.6']] });
      // V-shaped Forming Limit Curve (FLC)
      const flc = [[ax, ay + 30], [ax + aw * 0.25, ay + 64], [ax + aw * 0.50, ay + 92], [ax + aw * 0.78, ay + 68], [ax + aw, ay + 46]];
      s += SVG.polyline(flc, '#ef4444', 2.6);
      s += SVG.badge(ax + aw * 0.52, ay + 18, '파단(네킹) 위험 영역', '#fca5a5');
      // Wrinkling limit diagonal on left (e1 = -e2)
      s += SVG.polyline([[ax + aw * 0.50, ay + ah], [ax + aw * 0.08, ay + ah - 110]], '#f59e0b', 1.8, '4 3');
      s += SVG.badge(ax + 30, ay + ah - 8, '주름 구역', '#f59e0b', 'start');
      // Operating point
      let e2, e1, label, col;
      if(depth<.005){
        e1=e2=0;label='준비';col='#94a3b8';
      }else if(bh<.36){
        e2 = -0.24 * depth; e1 = 0.14 * depth;
        label = '압축 주름!'; col = '#f59e0b';
      } else if (bh > 0.78 && depth > 0.65) {
        e2 = 0.03; e1 = 0.42 * depth;
        label = '인장 찢어짐!'; col = '#ef4444';
      } else {
        e2 = -0.09 * depth; e1 = 0.24 * depth;
        label = '안전 성형창'; col = '#2dd4bf';
      }
      const px = ax + ((e2 + 0.3) / 0.6) * aw;
      const py = ay + ah - clamp(e1 / 0.6, 0, 1) * ah;
      s += `<line x1="${(ax + aw * 0.5).toFixed(1)}" y1="${ay + ah}" x2="${px.toFixed(1)}" y2="${py.toFixed(1)}" stroke="${col}" stroke-width="1.6" stroke-dasharray="3 2"/>`;
      s += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5.5" fill="${col}" stroke="#0b1520" stroke-width="1.4"/>`;
      s+=SVG.badge(310,95,label,col);
      return SVG.wrap(s,'성형한계선도 · 개념도','딥 드로잉');
    },
    info: {
      mechanism: '딥 드로잉의 플랜지 외곽은 반경이 줄어들면서 원주 방향 압축응력을 받아 파형 주름(Wrinkling)이 생깁니다. 이를 막으려 홀더 압력을 지나치게 높이면 펀치 코너 벽면에 축방향 인장응력이 집중되어 찢어짐(Tearing)이 납니다. 에릭슨 시험은 구형 펀치로 이축 인장 파단 높이(IE)를 재어 성형성을 평가합니다.',
      pitfall: 'FLD(성형한계선도)에서 파단 곡선(FLC)의 최저점은 이축 인장(ε₂>0)이 아니라 평면변형률(ε₂=0) 부근입니다.',
      checkQ: '성형한계선도(FLD)에서 좌측 영역(ε₂<0)과 우측 영역(ε₂>0)이 뜻하는 변형 모드는 각각 무엇인가요?',
      checkA: '좌측은 딥 드로잉 같은 인장-압축 복합 변형, 우측은 에릭슨·장출 성형 같은 이축 인장 변형입니다.',
      assumptions: 'FLC 한계 곡선과 에릭슨 지수 IE는 연강 박판의 교육용 대표 형상입니다.',
      refs: [['Forming limit diagram (Wikipedia)', 'https://en.wikipedia.org/wiki/Forming_limit_diagram'], ['Erichsen test', 'https://en.wikipedia.org/wiki/Erichsen_test']]
    }
  });

  /* =========================================================================
   * 4. shearing-bending-springback — 피어싱·블랭킹 전단 간극 & V-굽힘 스프링백
   * ========================================================================= */
  const springbackDegrees=rt=>1.5*rt; // teaching curve, total included-angle recovery
  window.registerScene({
    id: 'shearing-bending-springback',
    title: '피어싱·블랭킹 전단 간극(버·파단면)과 V-굽힘 스프링백',
    enTitle: 'Sheet Shearing Clearance/Burr & V-Bending Springback',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '16장 · 전단·굽힘',
    question: '왜 전단 간극이 크면 버(Burr)가 커지고, V-굽힘 후 펀치를 올리면 판재가 다시 벌어질까요?',
    thumbAt: 0.62,
    camera: { pos: [3.0, 2.5, 7.2], target: [0, -0.35, 0], fov: 36, span: 5.5 },
    hasCutaway: true,
    defaultCutaway: true,
    period: 10,
    rebuildOnParam: false,
    variants: [
      {id:'shear',label:'피어싱/블랭킹과 전단 간극 c',presetParams:{clearance:6},hiddenParams:['radius']},
      {id:'bend',label:'V-굽힘과 스프링백',presetParams:{radius:5.4},hiddenParams:['clearance'],
        stages:[
          {at:0,title:'접근',desc:'V 펀치가 판재 위로 내려옵니다.'},
          {at:.14,title:'굽힘',desc:'펀치가 내려가면 판재 안쪽은 압축되고 바깥쪽은 늘어납니다.'},
          {at:.58,title:'제하',desc:'펀치가 올라가면서 판재 양쪽이 조금씩 벌어집니다.'},
          {at:.92,title:'스프링백',desc:'제하 전후 판재의 두 날개 사이 각도 차이가 복원각입니다.'}
        ]}
    ],
    params: [
      {key:'clearance',label:'전단 간극비 c/t',min:1.2,max:12,step:.6,unit:'%',default:6},
      {key:'radius',label:'굽힘 반경비 R/t',min:1.8,max:9,step:.4,unit:'',default:5.4}
    ],
    stages: [
      {at:0,title:'가압 접촉',desc:'펀치가 판재에 접근합니다.'},
      {at:.14,title:'전단',desc:'펀치와 다이 사이에서 판재가 분리됩니다.'},
      {at:.65,title:'버 관찰',desc:'전단 간극비를 바꿔 잘린 조각에 남는 버를 비교합니다.'},
      {at:.85,title:'제품 구분',desc:'피어싱은 구멍을 낸 판이, 블랭킹은 떨어진 조각이 제품입니다.'}
    ],
    parts: [
      { id: 'punch', name: '전단 / V-펀치', role: '판재를 전단하거나 V-각도로 가압하는 상부 공구' },
      { id: 'die', name: '하부 다이', role: '전단 간극 c 또는 V-홈을 형성하는 지지 금형' },
      { id: 'sheet', name: '판재 소재', role: '롤오버·전단면·파단면·버 또는 스프링백 복원이 일어나는 판' },
      { id: 'slug', name: '전단 슬러그/블랭크', role: '피어싱 시 스크랩, 블랭킹 시 제품이 되는 원판' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const baseTop = FLOOR_Y + 0.24;
      root.add(makeBase(6.8, 3.6, 0.24));

      // ---- VARIANT 0: SHEARING ----
      const shGrp = new T.Group();
      const shD = ctx.cutaway ? 1.05 : 2.1, shZ = ctx.cutaway ? -0.52 : 0;
      const dieL = CAD.box(1.9, 1.25, shD, 'die', { partId: 'die' });
      dieL.position.set(-1.95, baseTop + 0.625, shZ);
      const dieR = CAD.box(1.9, 1.25, shD, 'die', { partId: 'die' });
      dieR.position.set(1.95, baseTop + 0.625, shZ);
      const shPunch = CAD.box(1.65, 1.45, ctx.cutaway ? 1.05 : 1.9, 'tool', { partId: 'punch' });
      const sheetL = CAD.box(2.05, 0.34, shD, 'machined', { partId: 'sheet' });
      sheetL.position.set(-1.85, baseTop + 1.42, shZ);
      const sheetR = CAD.box(2.05, 0.34, shD, 'machined', { partId: 'sheet' });
      sheetR.position.set(1.85, baseTop + 1.42, shZ);
      const slug = CAD.box(1.64, 0.34, shD, 'hot', { partId: 'slug' });
      const burrL = CAD.box(0.08, 0.16, shD, 'danger', { edges: false });
      const burrR = CAD.box(0.08, 0.16, shD, 'danger', { edges: false });
      burrL.userData.noCollision = true;
      burrR.userData.noCollision = true;
      for (const sx of [-2.98, 2.98]) {
        const pCol = CAD.box(0.24, 3.55, 0.28, 'dark');
        pCol.position.set(sx, baseTop + 1.775, -1.32);
        root.add(pCol);
      }
      const pCrown = CAD.box(6.24, 0.24, 1.62, 'dark');
      pCrown.position.set(0, baseTop + 3.67, -0.68);
      const pressRamSB = CAD.cyl(0.20, 0.20, 1, 'steelLight', { radialSegs: 16 });
      root.add(pCrown, pressRamSB);
      shGrp.add(dieL, dieR, shPunch, sheetL, sheetR, slug, burrL, burrR);

      // ---- VARIANT 1: V-BENDING SPRINGBACK ----
      const bnGrp = new T.Group();
      const vAng = Math.atan(0.90 / 1.45);
      const vDieProf = [[-2.3, 0], [2.3, 0], [2.3, 1.35], [1.45, 1.35], [0, 0.45], [-1.45, 1.35], [-2.3, 1.35]];
      const vDie = CAD.extrude(vDieProf, ctx.cutaway ? 1.15 : 2.2, 'die', { partId: 'die' });
      vDie.position.set(0, baseTop, ctx.cutaway ? -0.55 : 0);
      const vPunchProf = [[-1.1, 1.1], [1.1, 1.1], [0, 0]];
      const vPunch = CAD.extrude(vPunchProf, ctx.cutaway ? 1.10 : 2.1, 'tool', { partId: 'punch' });
      vPunch.position.set(0, baseTop + 1.5, ctx.cutaway ? -0.55 : 0);
      const wingL = CAD.box(1.53, 0.16, 1.12, 'machined', { partId: 'sheet' });
      const wingR = CAD.box(1.53, 0.16, 1.12, 'machined', { partId: 'sheet' });
      const bendApex = CAD.cyl(0.08, 0.08, 1.12, 'machined', { axis: 'z', radialSegs: 20, partId: 'sheet' });
      const pivL = new T.Group(); const pivR = new T.Group();
      wingL.position.set(-0.885, 0.08, 0); wingR.position.set(0.885, 0.08, 0);
      pivL.add(wingL); pivR.add(wingR);
      pivL.position.set(0, baseTop + 0.56, ctx.cutaway ? -0.52 : 0);
      pivR.position.set(0, baseTop + 0.56, ctx.cutaway ? -0.52 : 0);
      bendApex.position.set(0, baseTop + 0.64, ctx.cutaway ? -0.52 : 0);
      // Ghost reference target die angle aligned to exact V-die wall slope and cutaway Z face
      const refZ = ctx.cutaway ? 0.045 : 1.12;
      const refL = CAD.box(1.5, 0.03, 0.06, 'tool', { edges: false });
      refL.userData.noCollision = true;
      refL.position.set(-0.62, baseTop + 0.90, refZ); refL.rotation.z = -vAng;
      const refR = CAD.box(1.5, 0.03, 0.06, 'tool', { edges: false });
      refR.userData.noCollision = true;
      refR.position.set(0.62, baseTop + 0.90, refZ); refR.rotation.z = vAng;
      bnGrp.add(vDie, vPunch, pivL, pivR, bendApex, refL, refR);

      root.add(shGrp, bnGrp);

      return {
        root,
        update(state) {
          const p = clamp(state.p);
          const isSh = state.variantId === 'shear';
          const val=state.params.clearance/12;
          shGrp.visible = isSh;
          bnGrp.visible = !isSh;

          if (isSh) {
            const app = smooth(p, 0.0, 0.14);
            const cut = smooth(p, 0.14, 0.65);
            const gap = 0.04 + val * 0.28;
            dieL.position.x = -1.90 - gap;
            dieR.position.x = 1.90 + gap;
            shPunch.position.set(0, lerp(baseTop + 2.65, baseTop + 2.315, app) - cut * 0.95, ctx.cutaway ? -0.52 : 0);
            const rBotS = shPunch.position.y + 0.727, rHS = Math.max(0.08, (baseTop + 3.548) - rBotS);
            pressRamSB.scale.y = rHS;
            pressRamSB.position.set(0, rBotS + rHS * 0.5, shPunch.position.z);
            slug.position.set(0, baseTop + 1.42 - cut * 0.95, shZ);
            burrL.visible = cut > 0.55;
            burrR.visible = cut > 0.55;
            burrL.scale.y = 0.35 + val * 1.6;
            burrR.scale.y = 0.35 + val * 1.6;
            burrL.position.set(-0.80, baseTop + 1.42 - cut * 0.95 + 0.20, shZ);
            burrR.position.set(0.80, baseTop + 1.42 - cut * 0.95 + 0.20, shZ);
          } else {
            const app = smooth(p, 0.0, 0.14);
            const press = smooth(p, 0.14, 0.54);
            const release = smooth(p, 0.58, 0.92);
            const sbAngle=springbackDegrees(state.params.radius)*Math.PI/360;
            const bendAng = lerp(0.0, vAng, press) - sbAngle * release;
            vPunch.position.y = lerp(baseTop + 1.85, baseTop + 1.515, app) - press * 0.895 + release * 1.10;
            const rBotB = vPunch.position.y + 1.102, rHB = Math.max(0.08, (baseTop + 3.548) - rBotB);
            pressRamSB.scale.y = rHB;
            pressRamSB.position.set(0, rBotB + rHB * 0.5, vPunch.position.z);
            pivL.rotation.z = -bendAng;
            pivR.rotation.z = bendAng;
            const rise=1.45*(Math.tan(vAng)-Math.tan(bendAng))*release;
            pivL.position.y=pivR.position.y=baseTop+1.352-press*.895+rise;
            bendApex.position.y=pivL.position.y+.08;
          }
        },
        anchors() {
          return {
            punch:[0,shGrp.visible?shPunch.position.y+.22:vPunch.position.y+.72,.1],
            die: [-1.85, baseTop + 0.72, 0.2],
            sheet: [-1.35, baseTop + 1.45, 0.25],
            ...(shGrp.visible?{slug:[0,slug.position.y,.16]}:{})
          };
        }
      };
    },
    readout(state) {
      const val=state.params.clearance/12;
      return state.variantId === 'shear'
        ? [
            ['간극비 c/t', `${(val * 12).toFixed(1)}%`],
            ['간극 판정 (예시)',val<1/3?'과소 · 2차 전단 위험':val>2/3?'과대 · 버 위험':'적정 범위'],
            ['제품 구분', '피어싱=판 / 블랭킹=조각']
          ]
        : [
            ['굽힘 반경비 R/t',state.params.radius.toFixed(1)],
            ['현재 복원각','+'+(springbackDegrees(state.params.radius)*smooth(state.p,.58,.92)).toFixed(1)+'°'],
            ['제하 후 예상 복원각','+'+springbackDegrees(state.params.radius).toFixed(1)+'°'],
            ['보정법', '과굽힘 / 코이닝']
          ];
    },
    annotations(state){
      const p=state.p??state.progress??0, baseTop=FLOOR_Y+.24;
      const isSh=(state.variantId??(state.variantIndex===1?'bend':'shear'))==='shear';
      if(isSh){
        const c=safeNum(state.params?.clearance,6), cut=smooth(p,.14,.65), gap=.04+(c/12)*.28;
        return [
          {kind:'vector',from:[0,baseTop+2.55-cut*.90,.15],to:[0,baseTop+1.90-cut*.90,.15],label:'전단 하중',color:'#f59e0b'},
          {kind:'dim',from:[-.82,baseTop+1.30,.15],to:[-.95-gap,baseTop+1.30,.15],offset:-14,label:'간극 '+c.toFixed(1)+'%',color:'#38bdf8'}
        ];
      }
      const rt=safeNum(state.params?.radius,5.4), sbNow=springbackDegrees(rt)*smooth(p,.58,.92);
      return [
        {kind:'datum',baseFrom:[0,baseTop+.56,.15],baseTo:[1.45,baseTop+1.45,.15],label:'금형 목표각',color:'#2dd4bf'},
        {kind:'vector',from:[1.05,baseTop+1.05,.15],to:[1.05,baseTop+1.45,.15],label:'복원 +'+sbNow.toFixed(1)+'°',color:'#f59e0b'}
      ];
    },
    render2D(state) {
      const isSh = state.variantId === 'shear';
      const val=state.params.clearance/12;
      let s = '';
      if (isSh) {
        // Sheared edge 4-zone profile
        const burrH = 6 + val * 26;
        s += `<path d="M 80 78 Q 108 82 118 106 L 118 148 L 146 196 L 146 ${(196 + burrH).toFixed(1)} L 80 196 Z" fill="#2dd4bf" opacity="0.32" stroke="#2dd4bf" stroke-width="2"/>`;
        s += SVG.badge(188, 92, '① 롤오버(Rollover)', '#7dd3fc', 'start');
        s += SVG.badge(188, 128, '② 전단면(Burnish)', '#2dd4bf', 'start');
        s += SVG.badge(188, 166, '③ 파단면(Fracture)', '#f59e0b', 'start');
        s += SVG.badge(188, 206, `④ 버(Burr) ↑ (c/t=${(val * 12).toFixed(1)}%)`, '#ef4444', 'start');
        s += SVG.badge(210, 248, '적정 간극(보통 4~8%t)을 벗어나면 2차 전단 또는 큰 버 발생', '#94a3b8');
      } else {
        const ax = 54, ay = 58, aw = 320, ah = 148;
        s+=SVG.axes({x:ax,y:ay,w:aw,h:ah,xLabel:'굽힘 반경비 R / t',yLabel:'제하 후 예상 복원각',xTicks:[[0,'1'],[.5,'5'],[1,'9']],yTicks:[[0,'0°'],[.5,'7°'],[1,'14°']]});
        const pts = [];
        for (let r = 1; r <= 9; r += 0.5) {
          pts.push([ax+(r-1)*aw/8,ay+ah-springbackDegrees(r)*ah/14]);
        }
        s += SVG.polyline(pts, '#f59e0b', 2.5);
        const rt=state.params.radius;
        const px = ax + ((rt - 1) / 8) * aw;
        const py=ay+ah-springbackDegrees(rt)*ah/14;
        s += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.8" fill="#2dd4bf"/>`;
        s += SVG.badge(214, 248, 'R/t 와 항복비(Y/E)가 클수록 탄성 회복량(스프링백) 증가', '#cbd5e1');
      }
      return SVG.wrap(s, isSh ? '전단 절단면 4영역' : 'R/t 대비 스프링백 경향', isSh ? '전단 간극' : 'V-굽힘');
    },
    info: {
      mechanism: '판재 전단 시 펀치-다이 간극 c는 절단면 품질과 버 높이를 결정하며, 피어싱(구멍 가공)과 블랭킹(외곽 추출)은 떨어져 나온 조각을 스크랩으로 쓰느냐 제품으로 쓰느냐의 차이입니다. V-굽힘은 제하 시 탄성 변형분이 회복되어 각도가 벌어지는 스프링백이 생깁니다.',
      pitfall: '간극이 지나치게 작아도 1·2차 균열이 어긋나 버가 생기고, 간극이 너무 커도 판재가 딸려 들어가 큰 버가 형성됩니다.',
      checkQ: '같은 두께·재료에서 굽힘 반경 R을 키우면 스프링백은 커지나요, 작아지나요?',
      checkA: 'R/t 가 커질수록 단면 중 탄성 영역 비율이 커져 스프링백(탄성 복원 각도)이 증가합니다.',
      assumptions: '간극-버 및 R/t-스프링백 곡선은 교육용 정성 추세 모델입니다.',
      refs: [['Shearing (manufacturing)', 'https://en.wikipedia.org/wiki/Shearing_(manufacturing)'], ['Bending (metalworking)', 'https://en.wikipedia.org/wiki/Bending_(metalworking)']]
    }
  });

  /* =========================================================================
   * 5. plastics-blownfilm-blowmold — 블로운 필름 & 중공 블로우 성형
   * ========================================================================= */
  function bottleMotion(p){
    return {close:smooth(p,.04,.24),stretch:smooth(p,.18,.44),inflate:smooth(p,.36,.72),open:smooth(p,.80,.96),
      lift:smooth(p,.93,1),withdraw:smooth(p,.72,.88)};
  }
  window.registerScene({
    id: 'plastics-blownfilm-blowmold',
    title: '블로운 필름(Blown Film) 수직 기포 압출과 중공 블로우 성형',
    enTitle: 'Blown Film Extrusion Tower & Stretch Blow Molding',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '19장 · 고분자 필름·중공 성형',
    question: '필름 기포와 중공 병은 각각 무엇으로 모양을 정할까요?',
    thumbAt: 0.56,
    camera: { pos: [3.6, 2.8, 9.6], target: [0, 0.55, 0], fov: 36, span: 7.4 },
    hasCutaway: true,
    defaultCutaway: true,
    period: 10,
    rebuildOnParam: true,
    variants: [
      { id: 'blown-film', label: '블로운 필름(버블 타워·닙 롤)', presetParams: { bur: 2.4, air: 0.65 } },
      { id:'blow-mold',label:'패리슨 연신 블로우 성형(중공 병)', hiddenParams:['bur','air'],
        stages:[
          {at:0,title:'분할 금형 닫기',desc:'패리슨의 목 부분을 고정하고 양쪽 금형을 닫습니다.'},
          {at:.24,title:'축방향 연신',desc:'연신봉이 바닥을 밀어 패리슨을 길게 늘립니다.'},
          {at:.36,title:'공기 주입과 팽창',desc:'주입 헤드에서 들어오는 공기로 몸통을 금형 벽까지 부풀립니다.'},
          {at:.72,title:'냉각·봉 회수',desc:'병 모양을 고정하고 연신봉과 주입 헤드를 빼냅니다.'},
          {at:.80,title:'금형 열기·취출',desc:'금형이 양옆으로 열린 뒤 병을 위로 꺼냅니다.'}
        ],
        parts:[
          {id:'die',name:'분할 금형',role:'공기를 불어넣을 때 병의 외형을 정합니다.'},
          {id:'bubble',name:'패리슨과 병',role:'목은 그대로 두고 몸통만 늘립니다.'},
          {id:'frost',name:'공기 주입 헤드',role:'목을 통해 압축 공기를 공급합니다.'},
          {id:'nip',name:'연신봉',role:'패리슨의 바닥을 밀어 축방향으로 늘립니다.'}
        ],
        info:{
          mechanism:'예열한 패리슨을 분할 금형에 넣고 연신봉으로 늘립니다. 내부에 공기를 주입하면 몸통이 금형 모양을 따라 팽창합니다.',
          assumptions:'연신과 팽창의 진행 정도를 보여 주는 개념도입니다. 공기압과 벽 두께는 계산하지 않습니다.',
          checkQ:'병의 나사 목도 몸통과 함께 커지나요?',
          checkA:'목은 고정되어 있고 몸통만 연신·팽창합니다.'
        }}
    ],
    params: [
      { key: 'bur', label: '팽창비 (BUR = D_f/D_d)', min: 1.5, max: 3.5, step: 0.1, unit: '배', default: 2.4 },
      { key:'air',label:'고화선 높이 지수',min:.3,max:1,step:.05,unit:'',default:.65 }
    ],
    stages: [
      { at:0,title:'환형 압출',desc:'용융 수지가 환형 다이를 통해 얇은 튜브로 나옵니다.' },
      { at: 0.25, title: '공기 팽창', desc: '내부 압축 공기로 원주 방향 연신(BUR)하고 상부 인취로 축 방향 이축 연신합니다.' },
      { at: 0.55, title: '냉각·고화', desc: '에어링 냉각으로 프로스트 라인(고화선)을 지나며 필름이 투명→반투명하게 고정됩니다.' },
      { at:.80,title:'닙 롤 인취',desc:'안내판이 기포를 납작하게 모으면 닙 롤이 필름을 위로 당깁니다.' }
    ],
    parts: [
      {id:'die',name:'환형 다이',role:'용융 수지를 관 모양으로 압출합니다.'},
      {id:'bubble',name:'필름 기포',role:'내부 공기로 팽창하는 얇은 튜브입니다.'},
      {id:'frost',name:'고화선과 에어링',role:'냉각으로 필름이 굳는 경계입니다.'},
      {id:'nip',name:'닙 롤',role:'기포를 밀봉하고 필름을 위로 당깁니다.'}
    ],
    mount(ctx) {
      const root = new T.Group();
      const baseTop = FLOOR_Y + 0.24;
      root.add(makeBase(7.0, 3.8, 0.24));

      // ---- VARIANT 0: BLOWN FILM TOWER (True cutaway annular die + internal air bore + parallel nip rolls!) ----
      const bfGrp = new T.Group();
      const extBarrel = CAD.cyl(0.24, 0.24, 1.95, 'die', { axis: 'x', radialSegs: 24, partId: 'die' });
      extBarrel.position.set(-1.42, baseTop + 0.36, 0);
      // Annular die cutaway showing outer steel body, molten polymer ring slit, inner mandrel, and central air bore
      const dieOuter = CAD.tubeHollow(0.58, 0.36, 0.72, 'die', { segs: 36, halfSection: !!ctx.cutaway, cutMat: 'cutCap', partId: 'die' });
      dieOuter.position.set(0, baseTop + 0.36, 0);
      const diePolymerSlit = CAD.tubeHollow(0.35, 0.23, 0.76, 'hot', { segs: 36, halfSection: !!ctx.cutaway, cutMat: 'hot', partId: 'bubble' });
      diePolymerSlit.position.set(0, baseTop + 0.37, 0);
      const dieMandrel = CAD.tubeHollow(0.22, 0.09, 0.78, 'steelLight', { segs: 32, halfSection: !!ctx.cutaway, cutMat: 'steelLight', partId: 'die' });
      dieMandrel.position.set(0, baseTop + 0.36, 0);
      const airCorePipe = CAD.cyl(0.065, 0.065, 1.12, 'fluid', { radialSegs: 16, partId: 'frost' });
      airCorePipe.position.set(0, baseTop + 0.56, 0);
      const airRing = CAD.tubeHollow(0.76, 0.50, 0.20, 'machined', { segs: 36, axis: 'y', halfSection: !!ctx.cutaway, partId: 'frost' });
      airRing.position.set(0, baseTop + 0.825, 0);

      // Rising translucent polymer bubble starting from annular slit lip (r=0.29) up to flat nip pinch gap
      const bPts = [];
      const bubbleR=.29*ctx.params.bur;
      const freezeHeight=1.38+.50*ctx.params.air;
      for (let i = 0; i <= 20; i++) {
        const u = i / 20;
        const y = u * 2.38;
        const r = y < freezeHeight-.74 ? lerp(.29,bubbleR,smooth(y,0,freezeHeight-.74))
          : lerp(bubbleR,.07,smooth(u,.74,1));
        bPts.push([r, y]);
      }
      const bMat=dynMat(0x8b5cf6,{transparent:true,opacity:.54,roughness:.22,depthWrite:false});
      const bubble = CAD.lathe(bPts, bMat, { segs: 36, phiStart: Math.PI * 0.5, phiLength: ctx.cutaway ? Math.PI : TAU, capCut: false, edges: false, partId: 'bubble' });
      bubble.position.set(0, baseTop + 0.74, 0);

      // Frost line luminous ring
      const frostRing = new T.Mesh(new T.TorusGeometry(0.95, 0.030, 10, 40), CAD.mat.fluid);
      frostRing.rotation.x = Math.PI / 2;
      frostRing.position.set(0, baseTop + 1.56, 0);
      CAD.tag(frostRing, 'frost');

      // Tower guide posts + angled V-shaped collapsing frame + parallel horizontal Nip Rolls + lay-flat film sheet
      for (const sx of [-1.58, 1.58]) {
        bfGrp.add(makeCol(0.08, 3.68, sx, -0.35, baseTop, 'dark'));
      }
      const topBeam = CAD.box(3.32, 0.14, 0.22, 'dark');
      topBeam.position.set(0, baseTop + 3.62, -0.35);
      bfGrp.add(topBeam);

      const guideL = CAD.box(0.06, 0.88, 1.55, 'steelLight', { partId: 'nip' });
      guideL.position.set(-0.52, baseTop + 2.94, 0);
      guideL.rotation.z = -0.68;
      const guideR = CAD.box(0.06, 0.88, 1.55, 'steelLight', { partId: 'nip' });
      guideR.position.set(0.52, baseTop + 2.94, 0);
      guideR.rotation.z = 0.68;
      const flatFilm = CAD.box(0.04, 0.72, 1.48, bMat, { partId: 'bubble' });
      flatFilm.position.set(0, baseTop + 3.46, 0);

      const nipL = CAD.cyl(0.16, 0.16, 2.08, 'tool', { axis: 'z', radialSegs: 24, partId: 'nip' });
      nipL.position.set(-0.18, baseTop + 3.30, 0);
      const nipR = CAD.cyl(0.16, 0.16, 2.08, 'tool', { axis: 'z', radialSegs: 24, partId: 'nip' });
      nipR.position.set(0.18, baseTop + 3.30, 0);
      const nipCapL = CAD.box(0.88, 0.18, 0.12, 'dark', { partId: 'nip' });
      nipCapL.position.set(0, baseTop + 3.30, -1.06);
      const nipCapR = CAD.box(0.88, 0.18, 0.12, 'dark', { partId: 'nip' });
      nipCapR.position.set(0, baseTop + 3.30, 1.06);

      // Internal compressed-air jet arrows shooting UP central bore + radial expansion arrows
      const airUp1 = CAD.arrow3D([0, baseTop + 0.16, 0.08], [0, baseTop + 1.08, 0.08], 0x0ea5e9, { shaftR: 0.028, headR: 0.075 });
      const airUp2 = CAD.arrow3D([0, baseTop + 1.08, 0.08], [0, baseTop + 1.90, 0.08], 0x0ea5e9, { shaftR: 0.028, headR: 0.075 });
      const aL = CAD.arrow3D([0, baseTop + 1.90, 0.08], [-0.70, baseTop + 1.90, 0.08], 0x0ea5e9);
      const aR = CAD.arrow3D([0, baseTop + 1.90, 0.08], [0.70, baseTop + 1.90, 0.08], 0x0ea5e9);
      bfGrp.add(extBarrel, dieOuter, diePolymerSlit, dieMandrel, airCorePipe, airRing, bubble, frostRing, guideL, guideR, flatFilm, nipL, nipR, nipCapL, nipCapR, airUp1, airUp2, aL, aR);

      // ---- VARIANT 1: STRETCH BLOW MOLDING (Carved female bottle cavity + FIXED clamped preform neck!) ----
      const bmGrp = new T.Group();
      function makeBottleMoldHalf(side) {
        // Outer split steel half with recessed bottle silhouette carved from inner mating face (x=0)!
        const grp = new T.Group();
        const moldD = ctx.cutaway ? 1.05 : 1.76;
        const zOff = ctx.cutaway ? -0.525 : 0;
        const outerPts = [
          [0.0, 0.0],
          [1.22, 0.0],
          [1.22, 2.38],
          [0.32, 2.38],
          [0.32, 2.18],
          [0.26, 2.18],
          [0.26, 1.88],
          [0.75, 1.38],
          [0.75, 0.28],
          [0.64, 0.14],
          [0.0, 0.14]
        ];
        const shapePts = outerPts.map(([x, y]) => [side * x, y]);
        const halfMesh = CAD.extrude(shapePts, moldD, 'die', { partId: 'die' });
        halfMesh.position.set(0, baseTop + 0.05, zOff);
        // Back wall enclosing the rear of the cavity
        const backW = CAD.box(0.76, 2.24, 0.20, 'dark', { partId: 'die' });
        backW.position.set(side * 0.38, baseTop + 1.24, zOff - moldD / 2 + 0.10);
        // Neck clamp collar lip
        const neckLip=CAD.box(.18,.30,moldD*.98,'steelLight',{partId:'die'});
        neckLip.position.set(side * 0.33, baseTop + 2.18, zOff);
        // Moving backing platen & linear guide shoes seating mold half onto grounded rails/tie bars
        const platen = CAD.box(0.10, 2.38, moldD * 1.04, 'dark', { partId: 'die' });
        platen.position.set(side * 1.27, baseTop + 1.24, zOff);
        const shoeRear = CAD.box(0.28, 0.16, 0.12, 'steelLight', { partId: 'die' });
        shoeRear.position.set(side * 1.27, baseTop + 0.45, -1.14);
        const shoeTop = CAD.box(0.28, 0.16, 0.12, 'steelLight', { partId: 'die' });
        shoeTop.position.set(side * 1.27, baseTop + 2.02, -1.14);
        grp.add(halfMesh, backW, neckLip, platen, shoeRear, shoeTop);
        return grp;
      }
      const moldL = makeBottleMoldHalf(-1);
      const moldR = makeBottleMoldHalf(1);
      // Grounded horizontal clamp press frame: base linear rails, end platens, rear tie bars, hydraulic actuators
      for (const rz of [-0.82, -0.22]) {
        const rail = CAD.box(6.76, 0.048, 0.18, 'steelLight');
        rail.position.set(0, baseTop + 0.024, rz);
        bmGrp.add(rail);
      }
      for (const ry of [0.45, 2.02]) {
        const tieBar = CAD.cyl(0.055, 0.055, 6.56, 'steelLight', { axis: 'x', radialSegs: 16 });
        tieBar.position.set(0, baseTop + ry, -1.258);
        bmGrp.add(tieBar);
      }
      const bmEndPlatens = [];
      const bmClampRods = [];
      for (const sgn of [-1, 1]) {
        const ep = CAD.box(0.20, 2.48, 1.46, 'dark');
        ep.position.set(sgn * 3.38, baseTop + 1.24, -0.60);
        const cylHousing = CAD.cyl(0.14, 0.14, 0.08, 'die', { axis: 'x', radialSegs: 16 });
        cylHousing.position.set(sgn * 3.24, baseTop + 1.24, -0.525);
        const cRod = CAD.cyl(0.065, 0.065, 1, 'steelLight', { axis: 'x', radialSegs: 14 });
        bmGrp.add(ep, cylHousing, cRod);
        bmEndPlatens.push(ep);
        bmClampRods.push({ cRod, sgn });
      }

      // Fixed clamped threaded PET preform neck finish (radius NEVER expands!)
      const neckFixed = CAD.tubeHollow(0.25, 0.18, 0.42, 'fluid', { segs: 32, halfSection: !!ctx.cutaway, cutMat: 'fluid', partId: 'bubble' });
      neckFixed.position.set(0, baseTop + 2.14, 0);
      const neckRing1 = CAD.tubeHollow(0.285, 0.24, 0.06, 'steelLight', { segs: 28, halfSection: !!ctx.cutaway, partId: 'bubble' });
      neckRing1.position.set(0, baseTop + 2.02, 0);
      const neckRing2 = CAD.tubeHollow(0.275, 0.24, 0.05, 'fluid', { segs: 28, halfSection: !!ctx.cutaway, partId: 'bubble' });
      neckRing2.position.set(0, baseTop + 2.22, 0);

      // Dynamic inflating bottle BODY below fixed neck (y=0..1.90 local)
      const bmSegY = 20, bmSegA = 32;
      const bmPhiLen = ctx.cutaway ? Math.PI : TAU;
      const bmPhiStart = ctx.cutaway ? Math.PI * 0.5 : 0;
      const bmGeo = new T.BufferGeometry();
      const bmPos = new Float32Array((bmSegY + 1) * (bmSegA + 1) * 3);
      const bmIdx = [];
      for (let iy = 0; iy < bmSegY; iy++) {
        for (let ia = 0; ia < bmSegA; ia++) {
          const a = iy * (bmSegA + 1) + ia, b = a + 1, c = a + bmSegA + 1, d = c + 1;
          bmIdx.push(a, b, c, b, d, c);
        }
      }
      bmGeo.setAttribute('position', new T.BufferAttribute(bmPos, 3));
      bmGeo.setIndex(bmIdx);
      const bottleMat=dynMat(0x0ea5e9,{transparent:true,opacity:.72,roughness:.14,side:T.DoubleSide});
      const bottleBody = new T.Mesh(bmGeo, bottleMat);
      bottleBody.position.set(0, baseTop + 0.19, 0);
      CAD.tag(bottleBody, 'bubble');

      function updateBottleBody(stretchFrac, inflateFrac) {
        const curH = lerp(1.05, 1.74, stretchFrac);
        const yTop = 1.74;
        for (let iy = 0; iy <= bmSegY; iy++) {
          const u = iy / bmSegY; // 0 = bottom, 1 = neck junction
          const y = lerp(yTop - curH, yTop, u);
          // Preform narrow profile (r=0.22) -> target cavity bottle profile
          const rPreform = u < 0.12 ? lerp(0.0, 0.22, Math.sqrt(u / 0.12)) : 0.22;
          let rBottle;
          if (u < 0.08) rBottle = lerp(0.0, 0.62, u / 0.08);
          else if (u < 0.18) rBottle = lerp(0.62, 0.73, (u - 0.08) / 0.10);
          else if (u < 0.68) rBottle = 0.73;
          else rBottle = lerp(0.73, 0.23, smooth(u, 0.68, 1.0));
          const r = u > 0.96 ? lerp(lerp(rPreform, rBottle, inflateFrac), 0.23, (u - 0.96) / 0.04) : lerp(rPreform, rBottle, inflateFrac);
          for (let ia = 0; ia <= bmSegA; ia++) {
            const ang = bmPhiStart + (ia / bmSegA) * bmPhiLen;
            const k = (iy * (bmSegA + 1) + ia) * 3;
            bmPos[k] = r * Math.sin(ang);
            bmPos[k + 1] = y;
            bmPos[k + 2] = r * Math.cos(ang);
          }
        }
        bmGeo.attributes.position.needsUpdate = true;
        bmGeo.computeVertexNormals();
      }
      updateBottleBody(1, 1);

      const stretchRod = CAD.cyl(0.055, 0.055, 1.95, 'steelLight', { radialSegs: 16, partId: 'nip' });
      stretchRod.position.set(0, baseTop + 1.50, 0);
      const blowHead = CAD.tubeHollow(0.28, 0.072, 0.24, 'tool', { segs: 24, halfSection: !!ctx.cutaway, partId: 'frost' });
      blowHead.position.set(0, baseTop + 2.46, 0);
      // Grounded blow-molding rear mast & telescoping head/stretch-rod actuators (untagged press frame)
      const bmMast = CAD.box(0.42, 4.62, 0.34, 'dark');
      bmMast.position.set(0, baseTop + 2.31, -1.26);
      const bmCrown = CAD.box(0.76, 0.22, 1.62, 'dark');
      bmCrown.position.set(0, baseTop + 4.73, -0.62);
      const bmRodAct = CAD.cyl(0.046, 0.046, 1, 'steelLight', { radialSegs: 14 });
      const bmHeadActL = CAD.cyl(0.036, 0.036, 1, 'dark', { radialSegs: 12 });
      const bmHeadActR = CAD.cyl(0.036, 0.036, 1, 'dark', { radialSegs: 12 });
      const bottle=new T.Group();
      bottle.add(neckFixed,neckRing1,neckRing2,bottleBody);
      bmGrp.add(moldL,moldR,bottle,stretchRod,blowHead,bmMast,bmCrown,bmRodAct,bmHeadActL,bmHeadActR);

      root.add(bfGrp, bmGrp);

      let curVariantBF = true;
      return {
        root,
        update(state) {
          const p = clamp(state.p);
          const isBF = state.variantId === 'blown-film';
          curVariantBF = isBF;
          const bur = safeNum(state.params.bur, 2.4);
          bfGrp.visible = isBF;
          bmGrp.visible = !isBF;

          if (isBF) {
            frostRing.scale.setScalar(bubbleR/.95);
            aL.scale.x=aR.scale.x=bubbleR/.94;
            // Safe quaternion spin around Z (ZERO Euler propeller twist bug!)
            CAD.spinMesh(nipL, 'z', p * TAU * 2.4);
            CAD.spinMesh(nipR, 'z', -p * TAU * 2.4);
            const flY = baseTop + 1.38 + (safeNum(state.params.air, 0.65) * 0.50);
            frostRing.position.y = flY;
            const airPulse = (p * 3) % 1;
            airUp1.position.y = airPulse * 0.28;
            airUp2.position.y = airPulse * 0.28;
          } else {
            const {close,stretch,inflate,open,lift,withdraw}=bottleMotion(p);
            const gap = lerp(0.88, 0.02, close) + open * 0.92;
            moldL.position.x = -gap;
            moldR.position.x = gap;
            bmClampRods.forEach(({ cRod, sgn }) => {
              const innerX = sgn * (gap + 1.32), outerX = sgn * 3.20;
              const len = Math.max(0.06, Math.abs(outerX - innerX));
              cRod.scale.y = len;
              cRod.position.set((innerX + outerX) * 0.5, baseTop + 1.24, -0.525);
            });
            updateBottleBody(stretch, inflate);
            stretchRod.position.y=baseTop+.975+lerp(.90,.21,stretch)+withdraw*2.23;
            blowHead.position.y=baseTop+2.47+withdraw*.92;
            bottle.position.y=lift*.65;
            const crownBot=baseTop+4.618;
            const srTop=stretchRod.position.y+.977,srH=Math.max(.08,crownBot-srTop);
            bmRodAct.scale.y=srH;bmRodAct.position.set(0,srTop+srH*.5,0);
            const bhTop=blowHead.position.y+.122,bhH=Math.max(.08,crownBot-bhTop);
            bmHeadActL.scale.y=bmHeadActR.scale.y=bhH;
            bmHeadActL.position.set(-.18,bhTop+bhH*.5,-.06);
            bmHeadActR.position.set(.18,bhTop+bhH*.5,-.06);
          }
        },
        anchors() {
          if (curVariantBF) {
            return {
              die: [0.0, baseTop + 0.36, 0.60],
              bubble:[-bubbleR,baseTop+1.98,.05],
              frost:[bubbleR,frostRing.position.y,.05],
              nip: [0.35, baseTop + 3.30, 0.55]
            };
          }
          return {
            die:[moldR.position.x+.95,baseTop+1.05,.45],
            bubble:[-.23,baseTop+1.55+bottle.position.y,.05],
            frost:[.18,blowHead.position.y,.2],
            nip:[0,stretchRod.position.y+.04,.05]
          };
        }
      };
    },
    readout(state) {
      if(state.variantId==='blow-mold'){
        const b=bottleMotion(state.p);
        return [['분할 금형',b.open===1?'열림':b.open>0?'열리는 중':b.close===1?'닫힘':b.close>0?'닫히는 중':'열림'],
          ['연신봉',b.withdraw===1?'회수 완료':b.withdraw>0?'회수 중':b.stretch===1?'하단 도달':b.stretch>0?'하강':'대기'],
          ['패리슨',state.p<.36?'연신 준비·진행':state.p<.72?'공기 주입':b.lift>0?'취출':'성형 완료']];
      }
      const bur=safeNum(state.params.bur,2.4), air=safeNum(state.params.air,.65);
      const ddr = 6.0;
      const tUm = (1200 / (bur * ddr));
      const flH = Math.round((0.64 + 0.50 * air) * 100);
      return [
        ['팽창비 BUR', `${bur.toFixed(1)}배`],
        ['냉각 · 고화선 높이', `${(air * 100).toFixed(0)}% · ${flH} cm`],
        ['예상 필름 두께', `${tUm.toFixed(0)} μm`]
      ];
    },
    annotations(state){
      const p=state.p??state.progress??0, baseTop=FLOOR_Y+.24;
      const isBF=(state.variantId??(state.variantIndex===1?'blow-mold':'blown-film'))==='blown-film';
      if(isBF){
        const bur=safeNum(state.params?.bur,2.4), air=safeNum(state.params?.air,.65);
        const bubbleR=.29*bur, flY=baseTop+1.38+air*.50;
        return [
          {kind:'datum',baseFrom:[-bubbleR-.1,flY,.22],baseTo:[bubbleR+.1,flY,.22],label:'고화선(Frost)',color:'#2dd4bf'},
          {kind:'dim',from:[-bubbleR,flY+.25,.22],to:[bubbleR,flY+.25,.22],offset:12,label:'BUR '+bur.toFixed(1)+'배',color:'#38bdf8'}
        ];
      }
      const b=bottleMotion(p), gap=lerp(.88,.02,b.close)+b.open*.92;
      return [
        {kind:'vector',from:[0,baseTop+2.05,.25],to:[0,baseTop+1.35,.25],label:'축방향 연신',color:'#f59e0b'},
        b.open>.05
          ?{kind:'dim',from:[-gap,baseTop+.95,.55],to:[gap,baseTop+.95,.55],offset:-18,label:'금형 개방',color:'#38bdf8'}
          :{kind:'dim',from:[-.75,baseTop+.22,.55],to:[.75,baseTop+.22,.55],offset:-18,label:'형폐 성형',color:'#38bdf8'}
      ];
    },
    render2D(state) {
      if (state.variantId==='blow-mold'){
        let s='';
        const b=bottleMotion(state.p);
        const tracks=[['형 닫기',b.close],['축방향 연신',b.stretch],['공기 팽창',b.inflate],['봉 회수',b.withdraw],['형 열기',b.open],['취출',b.lift]];
        tracks.forEach(([label,f],i)=>{
          const y=58+i*29;
          s+=SVG.badge(98,y+4,label,'#e2effa','end');
          s+='<rect x="115" y="'+(y-6)+'" width="214" height="12" rx="5" fill="#234059"/>';
          s+='<rect x="115" y="'+(y-6)+'" width="'+214*f+'" height="12" rx="5" fill="#2dd4bf"/>';
          s+=SVG.badge(345,y+4,f===1?'완료':f>0?'진행':'대기',f?'#2dd4bf':'#94a3b8','start');
        });
        s+=SVG.badge(210,247,'단계별 진행 정도를 표시한 개념도입니다.','#cbd5e1');
        return SVG.wrap(s,'중공 병 · 연신 블로우 성형','패리슨 → 병');
      }
      const bur=safeNum(state.params.bur,2.4), air=safeNum(state.params.air,.65);
      const ax = 54, ay = 58, aw = 326, ah = 148;
      let s = SVG.axes({ x: ax, y: ay, w: aw, h: ah, xLabel: '팽창비 BUR = D_f / D_d', yLabel: '필름 두께 t_f (μm)', xTicks: [[0, '1.5'], [0.5, '2.5'], [1, '3.5']], yTicks: [[0, '0'], [0.5, '80'], [1, '160']] });
      const pts = [];
      for (let b = 1.5; b <= 3.51; b += 0.1) {
        const tf = 1200 / (b * 6.0);
        pts.push([ax + ((b - 1.5) / 2.0) * aw, ay + ah - clamp(tf / 160, 0, 1) * ah]);
      }
      s += SVG.polyline(pts, '#a78bfa', 2.5);
      const tfNow = 1200 / (bur * 6.0);
      const px = ax + ((bur - 1.5) / 2.0) * aw;
      const py = ay + ah - clamp(tfNow / 160, 0, 1) * ah;
      s += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.8" fill="#2dd4bf"/>`;
      s += SVG.badge(217, 248, `t_f = t_d / (BUR × DDR) · 공냉 ${(air * 100).toFixed(0)}% (고화선 ${(64 + 50 * air).toFixed(0)} cm)`, '#cbd5e1');
      return SVG.wrap(s, '블로운 필름 두께 감소 (BUR × DDR)', `${tfNow.toFixed(0)} μm`);
    },
    info: {
      mechanism: '블로운 필름 압출은 환형 다이에서 나온 용융 튜브 내부에 공기를 가두어 원주 방향(BUR)으로 팽창시키면서 상부 닙 롤로 축 방향(DDR) 인취해 이축 배향 강도가 우수한 초박막 필름을 연속 제조합니다. 프로스트 라인에서 고화가 끝납니다.',
      pitfall: '블로운 필름과 병 블로우 성형 모두 내부 공기로 부풀리지만, 필름은 금형 없이 자유 기포를 상부 닙 롤로 닫는 연속 압출이고 병은 분할 금형 안에서 패리슨을 성형하는 단속 공정입니다.',
      checkQ: '다이 간극 t_d와 인취비 DDR이 일정할 때 팽창비 BUR를 2.0에서 3.0으로 키우면 필름 두께는 어떻게 변하나요?',
      checkA: 't_f = t_d / (BUR × DDR) 이므로 필름 두께가 2/3(약 67%)로 얇아집니다.',
      assumptions: '용융·고상 밀도 차이 무시, 일정 인취비 DDR=6.0의 개념 계산 모델입니다.',
      refs: [['Film blowing (Wikipedia)', 'https://en.wikipedia.org/wiki/Film_blowing'], ['Blow molding', 'https://en.wikipedia.org/wiki/Blow_molding']]
    }
  });

  /* =========================================================================
   * 6. machining-center-chatter — 머시닝센터 ATC & 공작기계 재생 채터·안정 선도
   * ========================================================================= */
  const lobeDepth = rpm => 2.4+3.4*Math.sin(rpm*Math.PI*1.15/3000)**2;
  function exchange(p) {
    const u=(p-.38)/.30;
    return {spin:smooth(u,.26,.74),drop:smooth(u,0,.26)-smooth(u,.74,1),
      stage:p<.22?'기존 공구 가공':p<.38?'교환 위치 정렬':p<.458?'두 공구 인출':p<.602?'180° 회전':p<=.68?'새 공구 장착':p<.86?'암 복귀':'새 공구 가공'};
  }
  window.registerScene({
    id: 'machining-center-chatter',
    title: '머시닝센터 자동공구교환(ATC)과 공작기계 재생 채터·안정 선도',
    enTitle: 'Machining Center ATC & Regenerative Chatter Stability Lobes',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '25장 · 머시닝센터·공작기계 진동',
    question: '왜 한 대에서 공구를 바꿔 다공정을 끝내는 머시닝센터가 유리하며, 특정 회전수에서만 떨림(채터)이 사라질까요?',
    thumbAt: 0.48,
    camera: { pos: [3.6, 2.8, 8.2], target: [0, -0.25, 0], fov: 36, span: 6.2 },
    hasCutaway: false,
    period: 11,
    rebuildOnParam: false,
    variants: [
      {id:'atc',label:'회전 매거진과 트윈 암 ATC',hiddenParams:['rpm','ap'],
        info:{
          mechanism:'회전 매거진에서 다음 공구를 준비하고 주축을 정지합니다. 트윈 암이 두 공구를 동시에 빼낸 뒤 반 바퀴 돌려 서로의 자리에 끼웁니다.',
          pitfall:'공구를 빼내기 전에 암을 돌리면 주축과 포켓에 걸립니다.',
          assumptions:'교환 순서를 보여 주기 위해 이동 거리와 시간을 단순화했습니다.',
          checkQ:'트윈 암이 180° 회전하는 이유는 무엇인가요?',
          checkA:'두 끝에 잡힌 기존 공구와 새 공구의 위치를 한 번에 바꾸기 위해서입니다.'
        }},
      {id:'chatter',label:'재생 채터와 안정 로브',presetParams:{rpm:6200,ap:5.5},
        parts:[
          {id:'spindle',name:'주축과 엔드밀',role:'절삭 중 생기는 진동을 확대해 보여 줍니다.'},
          {id:'pallet',name:'공작물',role:'엔드밀이 지나면서 표면에 가공 흔적이 남습니다.'}
        ],
        stages:[
          {at:0,title:'절삭 조건',desc:'회전수에 따라 달라지는 한계 깊이와 설정한 절삭깊이를 비교합니다.'},
          {at:.22,title:'절삭 중',desc:'앞날이 남긴 표면을 뒷날이 다시 깎으면서 순간 칩 두께가 달라집니다.'},
          {at:.55,title:'안정 판정',desc:s=>s.params.ap>lobeDepth(s.params.rpm)?'절삭깊이가 예시 한계를 넘어 진동과 물결 자국이 커집니다.':'예시 한계 이내입니다. 절삭이 안정적으로 이어집니다.'},
          {at:.86,title:'표면 관찰',desc:s=>s.params.ap>lobeDepth(s.params.rpm)?'표면의 붉은 물결 자국은 채터가 난 구간입니다.':'채터 자국 없이 절삭이 진행됩니다.'}
        ]}
    ],
    params: [
      { key: 'rpm', label: '주축 회전수 N', min: 3000, max: 12000, step: 50, unit: 'rpm', default: 8500 },
      { key: 'ap', label: '축방향 절삭깊이 aₚ', min: 1.0, max: 8.0, step: 0.5, unit: 'mm', default: 3.0 }
    ],
    stages: [
      {at:0,title:'기존 공구 가공',desc:'매거진이 다음 공구를 교환 위치로 옮깁니다.'},
      {at:.22,title:'주축 정지·정렬',desc:'주축이 멈추고 올라오면 트윈 암이 두 공구를 잡습니다.'},
      {at:.38,title:'동시 인출',desc:'두 공구를 주축과 매거진에서 아래로 빼냅니다.'},
      {at:.458,title:'180° 교환',desc:'트윈 암이 두 공구를 잡고 반 바퀴 회전합니다.'},
      {at:.602,title:'공구 장착',desc:'새 공구를 주축에, 기존 공구를 매거진에 밀어 넣습니다.'},
      {at:.68,title:'복귀',desc:'암이 대기 위치로 돌아가고 주축이 내려옵니다.'},
      {at:.86,title:'가공 재개',desc:'새 공구로 가공을 이어 갑니다.'}
    ],
    parts: [
      { id: 'spindle', name: '수직 주축 헤드', role: '고속 회전하며 공구 홀더를 클램핑하는 스핀들' },
      { id: 'magazine', name: '회전 공구 매거진', role: '다수의 밀링·드릴·보링 공구를 자동 보관' },
      { id: 'atcArm', name: '트윈 스윙 암(ATC)', role: '180° 회전으로 사용 공구와 대기 공구를 동시 교환' },
      { id: 'pallet', name: '공작물·인덱스 팔레트', role: '한 번의 셋업으로 다면·다공정을 수행' }
    ],
    mount() {
      const root = new T.Group();
      const baseTop = FLOOR_Y + 0.24;
      root.add(makeBase(7.6, 3.8, 0.24));

      // ---- VARIANT 0: MACHINING CENTER ATC (Parallel vertical-axis carousel + true 4-step twin-arm swap!) ----
      const atcGrp = new T.Group();
      const col = CAD.box(1.30, 3.80, 0.88, 'die');
      col.position.set(0.0, baseTop + 1.90, -1.32);
      const head = CAD.box(0.84, 0.92, 1.28, 'stock', { partId: 'spindle' });
      head.position.set(0, baseTop + 2.24, -0.22);
      const spindleNose = CAD.cyl(0.24, 0.19, 0.36, 'steelLight', { radialSegs: 24, partId: 'spindle' });
      spindleNose.position.set(0, baseTop + 1.598, 0.15);

      // Horizontal carousel magazine (axis Y) holding 8 VERTICAL BT40 toolholders parallel to spindle!
      const magCx = -1.96, magCz = 0.15, magR = 0.62, magY = baseTop + 2.52;
      const magRearArm = CAD.box(0.22, 0.18, 0.36, 'dark', { partId: 'magazine' });
      magRearArm.position.set(-0.56, magY + 0.354, -0.698);
      const magMount = CAD.box(1.62, 0.18, 0.22, 'dark', { partId: 'magazine' });
      magMount.position.set(-1.26, magY + 0.354, -0.52);
      const magFwdArm = CAD.box(0.22, 0.18, 0.78, 'dark', { partId: 'magazine' });
      magFwdArm.position.set(magCx, magY + 0.354, -0.13);
      const magSidePost = CAD.cyl(0.10, 0.10, 0.26, 'dark', { radialSegs: 16, partId: 'magazine' });
      magSidePost.position.set(magCx, magY + 0.212, magCz);
      const magPivot = new T.Group();
      magPivot.position.set(magCx, magY, magCz);
      const magDrum = CAD.cyl(magR + 0.08, magR + 0.08, 0.16, 'dark', { radialSegs: 32, partId: 'magazine' });
      magPivot.add(magDrum);
      const magPockets = [];
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * TAU; // i=0 at +X -> x = magCx + magR = -1.34 (exchange position!)
        const lug = CAD.box(0.12, 0.24, 0.10, 'dark', { partId: 'magazine' });
        lug.position.set((magR - 0.02) * Math.cos(a), -0.202, (magR - 0.02) * Math.sin(a));
        lug.rotation.y = -a;
        magPivot.add(lug);
        const pGrp = new T.Group();
        pGrp.position.set(magR * Math.cos(a), -0.374, magR * Math.sin(a));
        // Taper collar + vertical shank (parallel to spindle!)
        const taper = CAD.cyl(0.14, 0.14, 0.10, 'steelLight', { radialSegs: 16, partId: 'magazine' });
        taper.position.y = 0.0;
        const toolTip = CAD.cyl(0.085, 0.075, 0.52, i === 0 ? 'machined' : 'brass', { radialSegs: 14, partId: 'magazine' });
        toolTip.position.y = -0.312;
        pGrp.add(taper, toolTip);
        magPivot.add(pGrp);
        magPockets.push(pGrp);
      }

      // Vertical toolholders during active machining vs twin-arm swap
      function makeToolAssembly(colorKey, pid) {
        const g = new T.Group();
        const tagId = pid || 'spindle';
        const fl = CAD.cyl(0.14, 0.14, 0.10, 'steelLight', { radialSegs: 18, partId: tagId });
        fl.position.y = 0.05;
        const sh = CAD.cyl(0.085, 0.075, 0.52, colorKey, { radialSegs: 16, partId: tagId });
        sh.position.y = -0.262;
        g.add(fl, sh);
        return g;
      }
      const spindleTool = makeToolAssembly('tool', 'spindle');
      spindleTool.position.set(0, baseTop + 1.316, 0.15);

      // Horizontal Twin Swing Arm centered at midpoint (-0.67, exchY, 0.15) between waiting pocket (-1.34) and spindle (0.0)
      const exchY = baseTop + 2.01;
      const armPivot = new T.Group();
      armPivot.position.set(-0.67, exchY, 0.15);
      const armBar = CAD.box(0.94, 0.11, 0.16, 'machined', { partId: 'atcArm' });
      armPivot.add(armBar);
      for (const sgn of [-1, 1]) {
        const wrist = CAD.box(0.10, 0.11, 0.24, 'tool', { partId: 'atcArm' });
        wrist.position.set(sgn * 0.522, 0, 0);
        const spine = CAD.box(0.22, 0.10, 0.044, 'tool', { partId: 'atcArm' });
        spine.position.set(sgn * 0.684, 0, -sgn * 0.132);
        const tipHook = CAD.box(0.042, 0.10, 0.14, 'tool', { partId: 'atcArm' });
        tipHook.position.set(sgn * 0.785, 0, -sgn * 0.084);
        armPivot.add(wrist, spine, tipHook);
      }
      const armToolL = makeToolAssembly('machined', 'atcArm');
      armToolL.position.set(-0.67, 0.086, 0);
      const armToolR = makeToolAssembly('tool', 'atcArm');
      armToolR.position.set(0.67, 0.086, 0);
      armToolL.visible = false;
      armToolR.visible = false;
      armPivot.add(armToolL, armToolR);

      // ATC cam gearbox on column (untagged stationary frame) + telescoping vertical spline shaft driving armPivot
      const armBracket = CAD.box(0.24, 0.22, 1.12, 'dark');
      armBracket.position.set(-0.67, baseTop + 3.22, -0.318);
      const armHub = CAD.cyl(0.072, 0.072, 1, 'dark', { radialSegs: 16, partId: 'atcArm' });
      armHub.position.set(-0.67, exchY + 0.55, 0.15);

      // Table & pallet with workpiece
      const table = CAD.box(3.4, 0.28, 1.80, 'steelLight', { partId: 'pallet' });
      table.position.set(0.2, baseTop + 0.14, 0.25);
      const wp = CAD.box(1.65, 0.50, 1.15, 'machined', { partId: 'pallet' });
      wp.position.set(0.2, baseTop + 0.53, 0.25);
      atcGrp.add(col, head, spindleNose, spindleTool, magRearArm, magMount, magFwdArm, magSidePost, magPivot, armPivot, armHub, armBracket, table, wp);

      // ---- VARIANT 1: REGENERATIVE CHATTER ----
      const chGrp = new T.Group();
      const chColL = CAD.box(0.32, 3.35, 0.36, 'dark');
      chColL.position.set(-2.55, baseTop + 1.675, -1.05);
      const chColR = CAD.box(0.32, 3.35, 0.36, 'dark');
      chColR.position.set(2.55, baseTop + 1.675, -1.05);
      const chBeam = CAD.box(5.44, 0.26, 1.92, 'dark');
      chBeam.position.set(0, baseTop + 3.48, -0.27);
      const chSaddle = CAD.box(0.84, 0.30, 0.72, 'die');
      const chQuill = CAD.cyl(0.22, 0.22, 1, 'steelLight', { radialSegs: 18 });
      const chTable = CAD.box(4.74, 0.16, 1.56, 'steelLight', { partId: 'pallet' });
      chTable.position.set(0, baseTop + 0.08, -0.18);
      const chBlockBack = CAD.box(4.56, 0.66, 0.80, 'stock', { bevel: 0.015, partId: 'pallet' });
      chBlockBack.position.set(0, baseTop + 0.49, -0.38);
      const chBlock = CAD.box(4.56, 0.34, 0.36, 'stock', { bevel: 0.015, partId: 'pallet' });
      chBlock.position.set(0, baseTop + 0.33, 0.20);
      for (const cx of [-2.30, 2.30]) {
        const chClamp = CAD.box(0.08, 0.28, 1.16, 'dark', { partId: 'pallet' });
        chClamp.position.set(cx, baseTop + 0.30, -0.20);
        chGrp.add(chClamp);
      }
      const chSpindleGrp = new T.Group();
      const chNose = CAD.cyl(0.45, 0.36, 1.05, 'die', { radialSegs: 24, partId: 'spindle' });
      chNose.position.y = 1.15;
      const chMill = CAD.cyl(0.26, 0.26, 0.98, 'tool', { radialSegs: 20, partId: 'spindle' });
      chMill.position.y = 0.132;
      chSpindleGrp.add(chNose, chMill);
      chSpindleGrp.position.set(0, baseTop + 1.15, 0.29);
      // Wavy surface chatter marks along milled front shoulder engagement path
      const waveMarks = [];
      for (let i = 0; i < 14; i++) {
        const w = CAD.box(0.14, 0.08, 0.34, 'danger', { edges: false });
        w.userData.noCollision = true;
        w.position.set(-2.0 + i * 0.31, baseTop + 0.51, 0.20);
        waveMarks.push(w);
        chGrp.add(w);
      }
      chGrp.add(chColL, chColR, chBeam, chSaddle, chQuill, chTable, chBlockBack, chBlock, chSpindleGrp);

      root.add(atcGrp, chGrp);


      return {
        root,
        update(state) {
          const p = clamp(state.p);
          const isAtc = state.variantId === 'atc';
          const rpm = safeNum(state.params.rpm, 8500);
          const ap = safeNum(state.params.ap, 3.0);
          atcGrp.visible = isAtc;
          chGrp.visible = !isAtc;

          if (isAtc) {
            // 4-step physical vertical ATC swap:
            // 0.00..0.24 machine -> 0.24..0.38 retract & swing to grip -> 0.38..0.68 pull down, 180° swap, push up -> 0.68..1.00 park & machine
            const inSwap = p >= 0.38 && p <= 0.68;
            const postSwap = p > 0.68;
            const retract = smooth(p, 0.22, 0.36) - smooth(p, 0.72, 0.86);
            const headY=baseTop+2.24+retract*.78;
            head.position.y = headY;
            spindleNose.position.y = headY - 0.642;
            spindleTool.position.y = headY - 0.924;
            spindleTool.rotation.y = (Math.min(.22,p)+Math.max(0,p-.86))*TAU*6;
            spindleTool.visible = !inSwap;
            magPockets[0].visible = !inSwap;
            magPivot.rotation.y = smooth(p, 0.08, 0.24) * (TAU / 8) - (TAU / 8);

            if (p < 0.28) {
              armPivot.rotation.y = Math.PI * 0.5;
              armPivot.position.y = exchY;
              armToolL.visible = false;
              armToolR.visible = false;
            } else if (p < 0.38) {
              const g = smooth(p, 0.28, 0.38);
              armPivot.rotation.y = lerp(Math.PI * 0.5, 0, g);
              armPivot.position.y = exchY;
              armToolL.visible = false;
              armToolR.visible = false;
            } else if (p <= 0.68) {
              const {spin:spin180,drop:pullDown}=exchange(p);
              armPivot.position.y = exchY - pullDown * 0.62;
              armPivot.rotation.y = spin180 * Math.PI;
              armToolL.visible = true;
              armToolR.visible = true;
            } else {
              const pk = smooth(p, 0.68, 0.80);
              armPivot.rotation.y = lerp(Math.PI, Math.PI * 1.5, pk);
              armPivot.position.y = exchY;
              armToolL.visible = false;
              armToolR.visible = false;
            }
            const hubBot = armPivot.position.y + 0.057, hubH = Math.max(0.08, (baseTop + 3.108) - hubBot);
            armHub.scale.y = hubH;
            armHub.position.y = hubBot + hubH * 0.5;
            // Swap tool visual color after exchange completes
            spindleTool.children[1].material = CAD.mat[postSwap ? 'machined' : 'tool'];
            magPockets[0].children[1].material = CAD.mat[postSwap ? 'tool' : 'machined'];
            wp.position.x = Math.sin(p * TAU) * 0.45 * (1 - retract);
          } else {
            const chatter=ap>lobeDepth(rpm);
            const amp=chatter ? .18 : .015;
            // 엔드밀 하단(로컬 y=-0.358)이 가공 단차(baseTop+0.50)와 후면 어깨벽(z=+0.02)에 실제 절입되도록 배치
            chSpindleGrp.position.x = lerp(-1.8, 1.8, p) + amp * Math.sin(p * TAU * 22);
            chSpindleGrp.position.y = baseTop + 0.84 - ap * 0.036 + amp * 0.35 * Math.cos(p * TAU * 22);
            chSpindleGrp.position.z = 0.20;
            chMill.rotation.y = p * TAU * (rpm / 1200);
            chSaddle.position.set(chSpindleGrp.position.x, baseTop + 3.20, 0.20);
            const qBot = chSpindleGrp.position.y + 1.677, qH = Math.max(0.08, (baseTop + 3.05) - qBot);
            chQuill.scale.y = qH;
            chQuill.position.set(chSpindleGrp.position.x, qBot + qH * 0.5, 0.20);
            waveMarks.forEach((w, i) => {
              w.visible=chatter && w.position.x<=chSpindleGrp.position.x;
              w.scale.y = 0.6 + 0.8 * Math.abs(Math.sin(i * 1.1));
            });
          }
        },
        anchors(state) {
          if (state && state.variantId === 'chatter') {
            return {
              spindle: [chSpindleGrp.position.x, chSpindleGrp.position.y + 1.15, 0.72],
              pallet: [0.0, baseTop + 0.55, 0.36]
            };
          }
          return {
            spindle: [0.0, head.position.y, 0.42],
            magazine:[-1.96,baseTop+2.60,.48],
            atcArm:[-.67,armPivot.position.y,.32],
            pallet:[wp.position.x,baseTop+.58,.65]
          };
        }
      };
    },
    readout(state) {
      if(state.variantId==='atc'){
        const a=exchange(state.p),sw=state.p>=.38&&state.p<.68;
        return [['공구 교환',a.stage],['암 교환각',Math.round(180*a.spin)+'°'],
          ['주축',sw?'암이 이송 중':state.p<.38?'기존 공구':'새 공구'],
          ['매거진',sw?'암이 이송 중':state.p<.38?'새 공구':'기존 공구']];
      }
      const rpm=safeNum(state.params.rpm,8500);
      const ap = safeNum(state.params.ap, 3.0);
      const lim=lobeDepth(rpm);
      const bad = ap > lim;
      return [
        ['예시 한계 깊이',lim.toFixed(2)+' mm'],
        ['설정 절삭깊이 aₚ', `${ap.toFixed(1)} mm`],
        ['상태 판정', bad ? '재생 채터 발생!' : '안정 가공 영역']
      ];
    },
    annotations(state){
      const p=state.p??state.progress??0, baseTop=FLOOR_Y+.24;
      const isAtc=(state.variantId??(state.variantIndex===1?'chatter':'atc'))==='atc';
      if(isAtc){
        const ex=exchange(p), exchY=baseTop+2.01-ex.drop*.62;
        return [
          {kind:'dim',from:[-1.34,exchY+.35,.28],to:[0,exchY+.35,.28],offset:12,label:'교환 피치',color:'#38bdf8'},
          {kind:'vector',from:[-.67,exchY,.32],to:[-.67,exchY-.45,.32],label:'암 '+Math.round(180*ex.spin)+'°',color:'#f59e0b'}
        ];
      }
      const rpm=safeNum(state.params?.rpm,8500), ap=safeNum(state.params?.ap,3.0), bad=ap>lobeDepth(rpm);
      const chX=lerp(-1.8,1.8,p);
      return [
        {kind:'vector',from:[chX-.55,baseTop+1.30,.38],to:[chX+.55,baseTop+1.30,.38],label:bad?'재생 채터!':'안정 절삭',color:bad?'#ef4444':'#2dd4bf'},
        {kind:'dim',from:[chX+.34,baseTop+.82,.38],to:[chX+.34,baseTop+.82-ap*.055,.38],offset:12,label:'깊이 '+ap.toFixed(1)+' mm',color:'#38bdf8'}
      ];
    },
    render2D(state) {
      if (state.variantId==='atc'){
        const a=exchange(state.p);
        const r=103,dx=r*Math.cos(Math.PI*a.spin),dy=r*Math.sin(Math.PI*a.spin)*.60;
        let s=SVG.badge(107,55,'매거진','#e2effa')+SVG.badge(313,55,'주축','#e2effa');
        for (const x of [107,313]) s+='<circle cx="'+x+'" cy="135" r="24" fill="#102839" stroke="#9fb2c2" stroke-dasharray="4 3"/>';
        s+=SVG.polyline([[210-dx,135+dy],[210+dx,135-dy]],'#94a3b8',7);
        for(const [side,color,id] of [[1,'#f59e0b','기존'],[-1,'#2dd4bf','새']]){
          const x=210+side*dx,y=135-side*dy;
          s+='<circle cx="'+x+'" cy="'+y+'" r="17" fill="'+color+'"/>';
          s+=SVG.badge(x,y+4,id,'#0b1520');
        }
        s+=SVG.badge(210,230,'공구 위치 교환 · '+Math.round(180*a.spin)+'° / 180°','#e2effa');
        s+=SVG.badge(210,251,'동시 인출 → 반 바퀴 회전 → 두 자리에 삽입','#94a3b8');
        return SVG.wrap(s,'자동공구교환 · 위에서 본 위치',a.stage);
      }
      const rpm=safeNum(state.params.rpm,8500);
      const ap = safeNum(state.params.ap, 3.0);
      const ax = 52, ay = 54, aw = 336, ah = 152;
      let s = SVG.axes({ x: ax, y: ay, w: aw, h: ah, xLabel: '주축 회전수 N (rpm)', yLabel: '절삭깊이 aₚ (mm)', xTicks: [[0, '3k'], [0.33, '6k'], [0.67, '9k'], [1, '12k']], yTicks: [[0, '0'], [0.5, '4'], [1, '8']] });
      const pts = [];
      for (let n = 3000; n <= 12000; n += 150) {
        const lim=lobeDepth(n);
        pts.push([ax + ((n - 3000) / 9000) * aw, ay + ah - clamp(lim / 8, 0, 1) * ah]);
      }
      s += SVG.polyline(pts, '#2dd4bf', 2.4);
      const px = ax + ((rpm - 3000) / 9000) * aw;
      const py = ay + ah - clamp(ap / 8, 0, 1) * ah;
      const limNow=lobeDepth(rpm);
      const col = ap > limNow ? '#ef4444' : '#4ade80';
      s += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="5.5" fill="${col}" stroke="#0b1520" stroke-width="1.4"/>`;
      s+=SVG.badge(210,250,'개념 예시 · 녹색 곡선보다 깊게 깎으면 채터가 발생합니다.','#cbd5e1');
      return SVG.wrap(s, '재생 채터 안정 로브 선도 (SLD)', `${rpm} rpm`);
    },
    info: {
      mechanism: '머시닝센터는 회전 매거진과 트윈 암 ATC로 공구를 자동 교환해 한 번의 공작물 셋업으로 밀링·드릴링·보링을 연속 수행합니다. 재생 채터는 앞선 절삭날이 남긴 물결 표면을 다음 날이 위상차 있게 다시 깎아 칩 두께가 자려 증폭되는 현상입니다.',
      pitfall: '채터가 발생했을 때 무조건 절삭깊이만 줄이면 생산성이 급락합니다. 안정 로브 곡선의 산(Sweet Spot) 회전수로 주축 속도를 옮기면 깊은 절삭에서도 떨림이 사라집니다.',
      checkQ: '머시닝센터가 전용기 라인(트랜스퍼 라인)보다 다품종 소량 생산에 유리한 핵심 이유는?',
      checkA: '치공구 재설치 없이 NC 프로그램과 ATC 공구 조합만 바꾸면 같은 기계에서 다른 부품을 즉시 가공할 수 있는 유연성 때문입니다.',
      assumptions: '안정 한계는 교육용 예시 곡선입니다. 실제 장비의 진동 특성이나 안전 가공 한계를 예측하지 않습니다.',
      refs: [['Machining center (Wikipedia)', 'https://en.wikipedia.org/wiki/Machining_center'], ['Chatter (machining)', 'https://en.wikipedia.org/wiki/Chatter_(machining)']]
    }
  });

  /* =========================================================================
   * 7. nonconv-edm-fsw-welding — 방전가공(EDM)과 마찰교반용접(FSW)·HAZ
   * ========================================================================= */
  window.registerScene({
    id: 'nonconv-edm-fsw-welding',
    title: '비접촉 방전가공(EDM)과 마찰교반용접(FSW)·용접 열영향부(HAZ)',
    enTitle: 'Electrical Discharge Machining (EDM) & Friction Stir Welding (FSW)',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '27·31장 · 특수가공과 접합',
    question: '왜 공구와 공작물이 닿지 않아도 단단한 금형강이 깎이고(EDM), 재료를 녹이지 않고도 판재가 붙을까요(FSW)?',
    thumbAt: 0.54,
    camera: { pos: [3.2, 2.7, 7.6], target: [0, -0.35, 0], fov: 36, span: 5.8 },
    hasCutaway: true,
    defaultCutaway: true,
    period: 10,
    rebuildOnParam: false,
    variants: [
      {id:'edm',label:'유전액 방전가공(형조 EDM)',presetParams:{energy:.62},paramLabels:{energy:'펄스 에너지 지수 · 홈 깊이'}},
      {id:'fsw',label:'고상 마찰교반용접(FSW)과 HAZ',presetParams:{energy:.58},paramLabels:{energy:'입열 지수 · 열영향부 폭'}}
    ],
    params: [
      { key: 'energy', label: '방전 펄스 에너지 / 입열량', min: 0.2, max: 1.0, step: 0.05, unit: '', default: 0.62 }
    ],
    stages: [
      {at:0,title:'접근',desc:s=>s.variantIndex?'회전하는 핀이 맞대기 이음에 들어갑니다.':'전극과 소재 사이에 작은 간격을 둡니다.'},
      {at:.22,title:'가공',desc:s=>s.variantIndex?'숄더는 윗면을 누르고 핀은 판 안쪽을 휘젓습니다.':'절연액에서 짧은 방전이 반복되며 소재가 일부 녹거나 기화합니다.'},
      {at:.58,title:'진행',desc:s=>s.variantIndex?'핀 뒤쪽에 접합부가 남습니다. 주황 띠는 열영향부입니다.':'전극이 들어간 만큼 소재 표면에 홈이 생깁니다.'},
      {at:.88,title:'후퇴',desc:s=>s.variantIndex?'공구를 빼면 교반된 접합부가 남습니다.':'방전을 멈추고 전극을 들어 올립니다.'}
    ],
    parts: [
      { id: 'tool', name: '흑연 전극 / FSW 숄더·핀', role: '비접촉 스파크 인가(EDM) 또는 마찰 교반(FSW)' },
      { id: 'work', name: '금형강 / 맞대기 판재', role: '가공·접합 대상 금속' },
      { id: 'tank', name: '유전액 탱크 / 클램프', role: '절연·냉각·플러싱 유조 또는 판재 고정 치구' },
      { id: 'zone', name: '플라즈마 방전 / 소성·HAZ', role: '국부 에너지가 집중되는 미소 가공·접합 구역' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const baseTop = FLOOR_Y + 0.24;
      root.add(makeBase(7.2, 3.8, 0.24));

      // ---- VARIANT 0: EDM ----
      const edmGrp = new T.Group();
      const tankBack = CAD.box(4.6, 1.85, 0.28, 'die', { partId: 'tank' });
      tankBack.position.set(0, baseTop + 0.925, -1.25);
      const tankL = CAD.box(0.24, 1.85, 2.5, 'die', { partId: 'tank' });
      tankL.position.set(-2.22, baseTop + 0.925, -0.1);
      const tankR = CAD.box(0.24, 1.85, 2.5, 'die', { partId: 'tank' });
      tankR.position.set(2.22, baseTop + 0.925, -0.1);
      const tankFront = CAD.box(4.6, 1.85, 0.14, dynMat(0x38bdf8, { transparent: true, opacity: 0.22, depthWrite: false }), { edges: true, partId: 'tank' });
      tankFront.position.set(0, baseTop + 0.925, 1.15);
      const fluidVol = new T.Mesh(new T.BoxGeometry(4.18, 1.52, 2.2), dynMat(0x0284c7, { transparent: true, opacity: 0.20, depthWrite: false }));
      fluidVol.position.set(0, baseTop + 0.85, -0.05);
      const wpEdm=new T.Group(),floorEdm=CAD.box(1.25,1,1.65,'stock',{edges:false,partId:'work'});
      for(const i of [-1,1]){const m=CAD.box(1.075,.82,1.65,'stock',{partId:'work'});m.position.set(1.1625*i,.41,-.1);wpEdm.add(m)}
      wpEdm.add(floorEdm);wpEdm.position.y=baseTop;
      const electrode = CAD.box(1.15, 1.55, 1.05, 'copper', { bevel: 0.02, partId: 'tool' });
      const edmCol = CAD.box(0.56, 3.82, 0.36, 'dark');
      edmCol.position.set(0, baseTop + 1.91, -1.62);
      const edmHead = CAD.box(0.76, 0.24, 2.02, 'dark');
      edmHead.position.set(0, baseTop + 3.94, -0.79);
      const edmServo = CAD.box(0.84, 0.30, 0.78, 'die');
      edmServo.position.set(0, baseTop + 4.21, -1.32);
      const edmQuill = CAD.cyl(0.18, 0.18, 1, 'steelLight', { radialSegs: 16 });
      // Dielectric flushing nozzle & supply pipe (dielectric flushing nozzle) grounded on baseTop
      const flushRiser = CAD.cyl(0.055, 0.055, 1.24, 'steelLight', { radialSegs: 12, partId: 'tank' });
      flushRiser.position.set(1.88, baseTop + 0.62, -0.35);
      const flushPipe = CAD.cyl(0.045, 0.045, 1.05, 'steelLight', { axis: 'x', radialSegs: 12, partId: 'tank' });
      flushPipe.position.set(1.36, baseTop + 1.18, -0.35);
      const flushNozzle = CAD.cyl(0.032, 0.055, 0.22, 'brass', { axis: 'x', radialSegs: 12, partId: 'tank' });
      flushNozzle.position.set(0.78, baseTop + 1.14, -0.35);
      flushNozzle.rotation.z = 0.28;
      const sparkGrp = new T.Group();
      CAD.tag(sparkGrp,'zone');
      for (let i = 0; i < 6; i++) {
        const sp = new T.Mesh(new T.OctahedronGeometry(0.12, 0), new T.MeshBasicMaterial({ color: 0xfef08a }));
        sp.position.set((i - 2.5) * 0.20, 0, (i % 2) * 0.03);
        sparkGrp.add(sp);
      }
      edmGrp.add(tankBack, tankL, tankR, tankFront, fluidVol, wpEdm, electrode, edmCol, edmHead, edmServo, edmQuill, flushRiser, flushPipe, flushNozzle, sparkGrp);

      // ---- VARIANT 1: FSW / HAZ ----
      const fswGrp = new T.Group();
      const plateL = CAD.box(2.19, 0.42, 2.35, 'stock', { partId: 'work' });
      plateL.position.set(-1.255, baseTop + 0.45, 0);
      const plateR = CAD.box(2.19, 0.42, 2.35, 'steelLight', { partId: 'work' });
      plateR.position.set(1.255, baseTop + 0.45, 0);
      const aheadL = CAD.box(0.156, 0.42, 1, 'stock', { partId: 'work' });
      const aheadR = CAD.box(0.156, 0.42, 1, 'steelLight', { partId: 'work' });
      const bedPlate=CAD.box(4.82,.24,2.4,'die',{partId:'tank'});bedPlate.position.y=baseTop+.12;fswGrp.add(bedPlate);
      const clampL = CAD.box(0.55, 0.24, 2.35, 'dark', { partId: 'tank' });
      clampL.position.set(-2.12, baseTop + 0.78, 0);
      const clampR = CAD.box(0.55, 0.24, 2.35, 'dark', { partId: 'tank' });
      clampR.position.set(2.12, baseTop + 0.78, 0);
      const clampBoltsR = [];
      for (const bz of [-0.85, 0, 0.85]) {
        const bL = CAD.cyl(0.065, 0.065, 0.12, 'steelLight', { radialSegs: 12, partId: 'tank' });
        bL.position.set(-2.12, baseTop + 0.96, bz);
        const bR = CAD.cyl(0.065, 0.065, 0.12, 'steelLight', { radialSegs: 12, partId: 'tank' });
        bR.position.set(2.12, baseTop + 0.96, bz);
        fswGrp.add(bL, bR);
        clampBoltsR.push(bR);
      }
      for (const sx of [-2.68, 2.68]) {
        for (const sz of [-1.22, 1.22]) {
          const gPost = CAD.box(0.20, 2.52, 0.20, 'dark');
          gPost.position.set(sx, baseTop + 1.26, sz);
          fswGrp.add(gPost);
        }
        const gRail = CAD.box(0.22, 0.16, 2.74, 'dark');
        gRail.position.set(sx, baseTop + 2.60, 0);
        fswGrp.add(gRail);
      }
      const fswBridge = CAD.box(5.62, 0.20, 0.34, 'dark');
      const fswShoeL = CAD.box(0.32, 0.14, 0.42, 'steelLight');
      const fswShoeR = CAD.box(0.32, 0.14, 0.42, 'steelLight');
      const fswHeadBox = CAD.box(0.62, 0.40, 0.56, 'die');
      const fswQuill = CAD.cyl(0.17, 0.17, 1, 'steelLight', { radialSegs: 16 });
      const fswTool = new T.Group();
      const shoulder = CAD.cyl(0.46, 0.46, 0.65, 'tool', { radialSegs: 26, partId: 'tool' });
      shoulder.position.y = 0.56;
      const pin = CAD.cyl(0.14, 0.10, 0.42, 'danger', { radialSegs: 16, partId: 'tool' });
      pin.position.y=.057;const indexMark=CAD.box(.07,.52,.09,'machined',{edges:false,partId:'tool'});indexMark.position.set(.442,.56,0);fswTool.add(indexMark);
      fswTool.add(shoulder, pin);
      const weldSeam = CAD.box(0.42, 0.06, 2.2, 'machined', { edges: false, partId: 'zone' });
      weldSeam.position.set(0, baseTop + 0.66, 0);
      const hazBand = CAD.box(1.15, 0.04, 2.2, dynMat(0xf97316, { transparent: true, opacity: 0.52 }), { edges: false, partId: 'zone' });
      hazBand.position.set(0, baseTop + 0.655, 0);
      fswGrp.add(plateL, plateR, aheadL, aheadR, clampL, clampR, fswBridge, fswShoeL, fswShoeR, fswHeadBox, fswQuill, fswTool, weldSeam, hazBand);

      root.add(edmGrp, fswGrp);

      return {
        root,
        update(state) {
          const p = clamp(state.p);
          const isEdm = state.variantId === 'edm';
          const energy = safeNum(state.params.energy, 0.62);
          edmGrp.visible = isEdm;
          fswGrp.visible = !isEdm;
          tankFront.visible = isEdm && !state.cutaway;

          if (isEdm) {
          const height=.82-(.20+.44*energy)*smooth(p,.22,.88);
          floorEdm.position.set(0,height/2,-.1);floorEdm.scale.y=height;
          const gap=.063+.82*(1-smooth(p,.03,.22)+smooth(p,.88,1));
          electrode.position.set(0,baseTop+height+.775+gap,-.1);
          const eTop=electrode.position.y+.777,eH=Math.max(.08,(baseTop+3.818)-eTop);
          edmQuill.scale.y=eH;edmQuill.position.set(0,eTop+eH*.5,-.1);
          sparkGrp.visible=p>=.22&&p<=.88;
          sparkGrp.position.set(0,baseTop+height+.032,.445);
            sparkGrp.children.forEach((sp, i) => {
              const blink = Math.sin(p * TAU * 18 + i * 2.1) > 0.15;
              sp.visible = blink;
            sp.scale.setScalar(.32+energy*.28);
            });
          } else {
        // A longitudinal section follows the joint. Hide the near plate so the shoulder and probe are exposed.
        plateL.position.x=-1.255;plateR.position.x=1.255;
        plateR.visible=clampR.visible=!state.cutaway;
        clampBoltsR.forEach(b=>b.visible=!state.cutaway);
        const zPos=lerp(-.68,.68,smooth(p,.22,.88)),plunge=smooth(p,.03,.21)-smooth(p,.88,.99);
        fswTool.position.set(0,baseTop+.425+.77*(1-plunge),zPos);
        fswTool.rotation.y=p*TAU*10;
        fswBridge.position.set(0,baseTop+2.782,zPos);
        fswShoeL.position.set(-2.68,baseTop+2.75,zPos);
        fswShoeR.position.set(2.68,baseTop+2.75,zPos);
        fswHeadBox.position.set(0,baseTop+2.64,zPos);
        const fqBot=fswTool.position.y+.887,fqH=Math.max(.08,(baseTop+2.44)-fqBot);
        fswQuill.scale.y=fqH;fswQuill.position.set(0,fqBot+fqH*.5,zPos);
        const zAhead0=zPos+.16,aheadLen=1.175-zAhead0;
        aheadL.visible=aheadLen>.04;
        aheadR.visible=aheadLen>.04&&!state.cutaway;
        if(aheadLen>.04){
          aheadL.scale.z=aheadR.scale.z=aheadLen;
          aheadL.position.set(-.080,baseTop+.45,zAhead0+aheadLen*.5);
          aheadR.position.set(.080,baseTop+.45,zAhead0+aheadLen*.5);
        }
        const len=Math.max(.001,zPos+.68);
        hazBand.scale.set(.65+energy*1.05,1,len/2.2);hazBand.position.z=-.68+len/2;
        weldSeam.scale.z=len/2.2;weldSeam.position.z=hazBand.position.z;weldSeam.visible=hazBand.visible=p>.22;
        weldSeam.position.y=baseTop+.46;weldSeam.scale.y=6.6;
        if(state.cutaway){weldSeam.scale.x=.5;weldSeam.position.x=-.104;hazBand.scale.x*=.5;hazBand.position.x=-hazBand.scale.x*.575}
          }
        },
        anchors() {
          return {
            tool:ctx.variantIndex?[0,fswTool.position.y+.45,fswTool.position.z]:[0,electrode.position.y,.2],
            work: [-1.25, baseTop + 0.52, 0.55],
            tank:ctx.variantIndex?[-2.12,baseTop+.78,.6]:[2.05,baseTop+.95,.3],
            zone:ctx.variantIndex?[-.25,baseTop+.67,hazBand.position.z]:[0,sparkGrp.position.y,.4]
          };
        }
      };
    },
    readout(state) {
      const e = safeNum(state.params.energy, 0.62);
      return state.variantId === 'edm'
        ? [
          ['방전 에너지 지수',e.toFixed(2)],['제거 원리','국부 용융·기화'],['공구 접촉','방전 간극 유지'],
          ]
        : [
            ['입열 지수',e.toFixed(2)],
            ['접합 상태', '고상 소성 유동(융점 이하)'],
          ['열영향부','입열에 따른 폭의 변화']
          ];
    },
    annotations(state){
      const p=state.p??state.progress??0, baseTop=FLOOR_Y+.24, e=safeNum(state.params?.energy,.62);
      const isEdm=(state.variantId??(state.variantIndex===1?'fsw':'edm'))==='edm';
      if(isEdm){
        const h=.82-(.20+.44*e)*smooth(p,.22,.88), gap=.063+.82*(1-smooth(p,.03,.22)+smooth(p,.88,1));
        return [
          {kind:'dim',from:[.68,baseTop+h,.25],to:[.68,baseTop+h+gap,.25],offset:24,label:'방전 간극',color:'#38bdf8'},
          {kind:'vector',from:[0,baseTop+h+1.6+gap,.35],to:[0,baseTop+h+.9+gap,.35],label:'에너지 '+e.toFixed(2),color:'#f59e0b'}
        ];
      }
      const zPos=lerp(-.68,.68,smooth(p,.22,.88)), hw=.575*(.65+e*1.05);
      return [
        {kind:'vector',from:[0,baseTop+.98,zPos],to:[0,baseTop+.98,zPos+.52],label:'용접 이송',color:'#2dd4bf'},
        {kind:'dim',from:[-hw,baseTop+.72,zPos-.20],to:[hw,baseTop+.72,zPos-.20],offset:14,label:'열영향부 HAZ',color:'#f59e0b'}
      ];
    },
    render2D(state) {
      const isEdm = state.variantId === 'edm';
      const e = safeNum(state.params.energy, 0.62);
      const ax = 54, ay = 58, aw = 326, ah = 148;
      let s = '';
      if (isEdm) {
        s += SVG.axes({ x: ax, y: ay, w: aw, h: ah, xLabel: '방전 펄스 에너지 E', yLabel: 'MRR / 표면거칠기 Rₐ', xTicks: [[0, '저'], [0.5, '중'], [1, '고']], yTicks: [[0, '낮음'], [1, '높음']] });
        s += SVG.polyline([[ax, ay + ah], [ax + aw, ay + 24]], '#2dd4bf', 2.4);
        s += SVG.polyline([[ax, ay + ah - 10], [ax + aw, ay + 46]], '#f59e0b', 2.4, '4 3');
        const px = ax + e * aw;
        s += `<line x1="${px.toFixed(1)}" y1="${ay}" x2="${px.toFixed(1)}" y2="${ay + ah}" stroke="#e2e8f0" stroke-width="1.3" stroke-dasharray="3 2"/>`;
        s += SVG.badge(160, 82, 'MRR ↑', '#2dd4bf');
        s += SVG.badge(296, 180, 'Rₐ (거칠기) ↑', '#f59e0b');
        s += SVG.badge(217, 248, '전도성 재료라면 경도와 무관하게 비접촉 가공 가능', '#94a3b8');
      } else {
        s+=SVG.axes({x:ax,y:ay,w:aw,h:ah,xLabel:'접합선에서의 상대 거리',yLabel:'온도 (개념도)',xTicks:[[0,'왼쪽'],[.5,'중심'],[1,'오른쪽']],yTicks:[[0,'낮음'],[.6,'융점'],[1,'높음']]});
        const arcPts = [], fswPts = [];
        for (let i = 0; i <= 40; i++) {
          const u = (i / 40) * 2 - 1;
          const tArc = Math.exp(-u * u * (3.8 - 1.6 * e)) * 0.96;
          const tFsw = Math.exp(-u * u * (5.2 - 1.6 * e)) * 0.56;
          arcPts.push([ax + (i / 40) * aw, ay + ah - tArc * ah]);
          fswPts.push([ax + (i / 40) * aw, ay + ah - tFsw * ah]);
        }
        s += `<line x1="${ax}" y1="${(ay + ah * 0.40).toFixed(1)}" x2="${ax + aw}" y2="${(ay + ah * 0.40).toFixed(1)}" stroke="#ef4444" stroke-width="1.2" stroke-dasharray="4 3"/>`;
        s += SVG.badge(ax + 8, ay + ah * 0.40 - 6, '용융점 Tₘ', '#ef4444', 'start');
        s += SVG.polyline(arcPts, '#f97316', 2.2, '4 3');
        s += SVG.polyline(fswPts, '#2dd4bf', 2.5);
        s += SVG.badge(217, 248, '실선: FSW(Tₘ 이하 고상 접합) · 점선: 아크 용접(용융·HAZ 큼)', '#cbd5e1');
      }
      return SVG.wrap(s, isEdm ? '방전 에너지 vs MRR·조도 트레이드오프' : 'FSW vs 아크 용접 최고온도 분포', isEdm ? '형조 EDM' : 'FSW·HAZ');
    },
    info: {
      mechanism: '방전가공(EDM)은 유전액 속에서 전극과 전도성 공작물 사이의 미소 간극에 고주파 펄스 스파크를 일으켜 경도와 무관하게 열적 침식으로 가공합니다. 마찰교반용접(FSW)은 회전하는 숄더·핀이 융점 아래에서 금속을 소성 교반해 기공·응고균열 없이 접합합니다.',
      pitfall: 'EDM은 절연체(세라믹·유리·플라스틱)에는 적용할 수 없으며, 재료제거율(MRR)을 높여 거칠게 가공하면 표면에 백층(Recast layer)이 두껍게 남습니다.',
      checkQ: '알루미늄 합금 맞대기 용접에서 아크 용접 대신 마찰교반용접(FSW)을 쓰면 얻을 수 있는 가장 큰 야금학적 장점은?',
      checkA: '융점 이하의 고상 상태에서 접합되므로 용융·응고에 따른 수축공, 기공, 열간균열이 발생하지 않고 열영향부(HAZ) 연화가 작습니다.',
      assumptions: '방전 펄스 에너지 및 최고온도 분포는 교육용 정성 곡선입니다.',
      refs: [['TWI · FSW 공구 형상과 기능','https://www.twi-global.com/technical-knowledge/faqs/friction-stir-welding-tools'],['Electrical discharge machining', 'https://en.wikipedia.org/wiki/Electrical_discharge_machining'], ['Friction stir welding', 'https://en.wikipedia.org/wiki/Friction_stir_welding']]
    }
  });
})();
