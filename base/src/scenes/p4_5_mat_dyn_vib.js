/* 공개판 기계공학 3D 원리 도감 — 기계재료(4장면) + 동역학·진동·로봇(6장면) */
(function () {
  'use strict';
  const T = window.THREE;
  const CAD = window.CAD;
  const S2 = window.SVG2D;
  const reg = window.registerScene;
  const FLOOR_Y = -2.2;

  function safe(v, fallback) {
    return Number.isFinite(v) ? v : (fallback === undefined ? 0 : fallback);
  }
  const clip01 = x => Math.min(1, Math.max(0, x));

  function makeDynMat(color, opts) {
    const m = CAD.makeMat(color, opts || {});
    m.userData.shared = false;
    return m;
  }

  function makeLine(pts, color, opacity, dashed) {
    const vecs = pts.map(p => (p instanceof T.Vector3 ? p : new T.Vector3(p[0], p[1], p[2])));
    const geo = new T.BufferGeometry().setFromPoints(vecs);
    const mat = dashed
      ? new T.LineDashedMaterial({ color: color || 0x38bdf8, dashSize: 0.14, gapSize: 0.09, transparent: opacity !== undefined, opacity: opacity === undefined ? 1 : opacity })
      : new T.LineBasicMaterial({ color: color || 0x38bdf8, transparent: opacity !== undefined, opacity: opacity === undefined ? 1 : opacity });
    const ln = new T.Line(geo, mat);
    if (dashed) ln.computeLineDistances();
    return ln;
  }

  function updateLinePts(ln, pts) {
    const arr = new Float32Array(pts.length * 3);
    for (let i = 0; i < pts.length; i++) {
      arr[i * 3] = safe(pts[i][0]);
      arr[i * 3 + 1] = safe(pts[i][1]);
      arr[i * 3 + 2] = safe(pts[i][2]);
    }
    ln.geometry.dispose();
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(arr, 3));
    ln.geometry = g;
    if (ln.material.isLineDashedMaterial) ln.computeLineDistances();
  }

  function makeRod(a, b, r, matName) {
    const va = new T.Vector3(a[0], a[1], a[2]);
    const vb = new T.Vector3(b[0], b[1], b[2]);
    const d = new T.Vector3().subVectors(vb, va);
    const len = d.length();
    if (len < 1e-4) return new T.Group();
    const g = new T.Group();
    const cyl = CAD.cyl(r, r, len, matName || 'die', { radialSegs: 12, edges: false });
    g.add(cyl);
    g.position.copy(va).add(vb).multiplyScalar(0.5);
    g.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    return g;
  }

  function updateRod(rod, a, b) {
    const va = new T.Vector3(a[0], a[1], a[2]);
    const vb = new T.Vector3(b[0], b[1], b[2]);
    const d = new T.Vector3().subVectors(vb, va);
    const len = d.length();
    if (len < 1e-4) { rod.visible = false; return; }
    rod.visible = true;
    rod.position.copy(va).add(vb).multiplyScalar(0.5);
    rod.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
    rod.scale.set(1, len, 1);
  }

  function makeUnitRod(r, matName) {
    const m = CAD.cyl(r, r, 1, matName || 'stock', { radialSegs: 12, edges: false });
    return m;
  }

  function makePedestal(w, h, d, matName, partId) {
    const p = CAD.box(w, h, d, matName || 'dark', { bevel: 0.04, partId });
    p.position.y = FLOOR_Y + h / 2;
    return p;
  }

  function makeAtom(r, matObj, partId) {
    const m = new T.Mesh(new T.SphereGeometry(Math.max(0.02, r), 24, 18), typeof matObj === 'string' ? CAD.mat[matObj] : matObj);
    if (partId) CAD.tag(m, partId);
    return m;
  }

  function makeTriad(len) {
    const L = len || 0.75;
    const g = new T.Group();
    g.add(CAD.arrow3D([0, 0, 0], [L, 0, 0], 0xef4444, { shaftR: 0.022, headR: 0.06, headLen: 0.14 }));
    g.add(CAD.arrow3D([0, 0, 0], [0, L, 0], 0x4ade80, { shaftR: 0.022, headR: 0.06, headLen: 0.14 }));
    g.add(CAD.arrow3D([0, 0, 0], [0, 0, L], 0x38bdf8, { shaftR: 0.022, headR: 0.06, headLen: 0.14 }));
    return g;
  }

  function stageBlend(p, a, b) {
    return CAD.smooth(p, a, b);
  }

  /* =========================================================================
   * 1. crystal-cells-miller — BCC·FCC·HCP 결정격자 충전율과 밀러 슬립면
   * ========================================================================= */

  function radialFraction(state) {
    const target=CAD.clamp(safe(state.params.rScale,1),.45,1);
    return state.variantId==='compare'?target*(.46+.54*CAD.smooth(state.p,.18,.96)):target;
  }
  function millerIndex(state){
    return Math.round(CAD.clamp(safe(state.params.plane,3),1,3));
  }
  function latticeCaptions(state){
    const i=millerIndex(state),index=state.p<.33?0:state.p<.67?1:2;
    const labels=['','(100)','(110)','(111)'],p=labels[i];
    const compare=[
      ['단위격자','왼쪽은 체심, 가운데는 면중심, 오른쪽은 육방조밀 구조입니다.'],
      ['접촉 방향','구를 키우면 체대각선과 면대각선을 따라 이웃 원자의 틈이 닫힙니다.'],
      ['충전율',state.params.rScale<.999?'반경비를 1까지 올리면 원자가 맞닿는 크기를 볼 수 있습니다.':'밀착해도 빈틈은 남습니다. FCC와 HCP는 같은 비율로 채워집니다.']
    ];
    const miller=[
      ['FCC의 '+p,'입방체의 모서리와 면 가운데 있는 원자의 위치를 봅니다.'],
      ['결정면',i===3?'세 축을 한 칸씩 자르면 삼각형이 됩니다.':i===2?'두 축을 한 칸씩 자르고 나머지 축과 평행합니다.':'한 축을 한 칸에서 자르고 나머지 두 축과 평행합니다.'],
      ['면 안의 방향',i===3?'화살표는 (111) 안에 놓인 조밀 방향입니다.':'선택한 면 안의 방향입니다. FCC의 대표 슬립면은 (111)입니다.']
    ];
    const [title,desc]=(state.variantId==='compare'?compare:miller)[index];
    return {title,desc,index};
  }
  function millerPlot(state){
    const i=millerIndex(state),r=radialFraction(state);
    const pos=i===1?[[38,202],[38,67],[173,67],[173,202]]:i===2?[[24,186],[193,186],[193,67],[24,67]]:[[27,197],[191,197],[109,55]];
    const middle=(i,j)=>[(pos[i][0]+pos[j][0])/2,(pos[i][1]+pos[j][1])/2];
    const dots=i===1?[middle(0,2)]:i===2?[middle(0,1),middle(2,3)]:[middle(0,1),middle(1,2),middle(0,2)];
    const g=CAD.smooth(state.p,.19,.62);
    let s=S2.polygon(pos,'rgba(45,212,191,'+(.24*g)+')','#27d9c0',1.8);
    const rMax = i === 1 ? 135 * Math.SQRT2 / 4 : i === 2 ? 169 / 4 : 164 / 4;
    for(const [x,y] of pos.concat(dots))s+='<circle cx="'+x+'" cy="'+y+'" r="'+(r*rMax).toFixed(1)+'" fill="#febb62" stroke="#edc779" fill-opacity="0.82"/>';
    const a=pos[0],b=pos[i===1?2:1];
    if(state.p>.64)s+=S2.arrow(a[0],a[1],b[0],b[1],'#ebfaff',2.3);
    for(const [j,name,den] of [[1,'(100)','2.00'],[2,'(110)','1.41'],[3,'(111)','2.31']]){
      const y=71+(j-1)*52,c=i===j?'#4ce3cb':'#94a3b8';
      s+=matText(243,y,name,c,12)+matText(389,y,den+' / a²',c,12,'end');
      s+='<rect x="223" y="'+(y+9)+'" width="'+(Number(den)*72)+'" height="6" rx="3" fill="'+c+'"/>';
    }
    return S2.wrap(s+matText(210,243,'면 안 〈110〉 방향   '+(i===1?'[0 1 1]':'[−1 1 0]')+'     ·     가장 조밀한 면은 {111}'), 'FCC 결정면 위 원자 중심','면밀도 · a는 격자 상수')
  }
  reg({
    id: 'crystal-cells-miller',
    title: 'BCC·FCC·HCP 충전율과 FCC 결정면',
    enTitle: 'BCC, FCC & HCP Unit Cells, APF & Miller Slip Planes',
    pillar: '재료·미세구조',
    courses: ['기계재료'],
    unit: '3장 · 결정 구조',
    question: '왜 같은 금속 원자도 배열 방식(BCC·FCC·HCP)에 따라 충전율과 소성 변형성이 달라질까요?',
    thumbAt: 0.35,
    camera: { pos: [2.3, 3.1, 12.3], target: [0, -0.35, 0], fov: 36, span: 6.4 },
    hasCutaway: false,
    period: 12,
    rebuildOnParam: true,
    variants: [
      { id: 'compare', label: 'BCC(68%) · FCC(74%) · HCP(74%) 비교', presetParams: { rScale: 1, plane: 3 } },
      { id: 'miller', label: 'FCC 결정면 · 밀러 지수', presetParams: { rScale: 0.56, plane: 3 } }
    ],
    params: [
      { key: 'rScale', label: '최종 반경 / 접촉 반경', min: 0.45, max: 1.0, step: 0.01, default: 0.72, unit: '×Rmax' },
      { key: 'plane', label: '밀러 면 (1=100, 2=110, 3=111)', min: 1, max: 3, step: 1, default: 3, unit: '' }
    ],
    stageAt:latticeCaptions,
    annotations(state) {
      const p = state.p ?? state.progress ?? 0;
      const isMiller = state.variantId === 'miller';
      const pIdx = millerIndex(state);
      const pName = pIdx === 1 ? '(100)' : pIdx === 2 ? '(110)' : '(111)';
      const pDens = pIdx === 1 ? '2.00/a²' : pIdx === 2 ? '1.41/a²' : '2.31/a²';
      const baseTopY = FLOOR_Y + 0.28;
      if (!isMiller) {
        const a = 1.9, h = a / 2, cy = baseTopY + 1.95;
        const aH = 1.05, cH = aH * Math.sqrt(8 / 3);
        if (p < 0.33) return [
          { kind: 'dim', from: [-3.56 - h, cy - h, h], to: [-3.56 + h, cy - h, h], label: '격자상수 a (BCC)', color: '#38bdf8' },
          { kind: 'dim', from: [-h, cy - h, h], to: [h, cy - h, h], label: '격자상수 a (FCC)', color: '#2dd4bf' }
        ];
        if (p < 0.67) return [
          { kind: 'vector', from: [-3.56 - h, cy - h, -h], to: [-3.56 + h, cy + h, h], label: '체대각 √3a = 4R', color: '#f59e0b' },
          { kind: 'vector', from: [-h, cy - h, h], to: [h, cy + h, h], label: '면대각 √2a = 4R', color: '#f97316' }
        ];
        return [
          { kind: 'dim', from: [3.56 + aH, cy - cH / 2, 0], to: [3.56 + aH, cy + cH / 2, 0], label: '축비 c/a = 1.633', color: '#38bdf8' },
          { kind: 'datum', baseFrom: [3.56 - aH, cy - cH / 2, 0], baseTo: [3.56 + aH, cy - cH / 2, 0], label: '기저면 · APF 74%', color: '#2dd4bf' }
        ];
      }
      const a = 2.65, h = a / 2, cy = baseTopY + 1.12 + h;
      if (p < 0.33) return [
        { kind: 'dim', from: [-h, cy - h, -h], to: [h, cy - h, -h], label: '격자상수 a', color: '#38bdf8' },
        { kind: 'datum', baseFrom: [-h, cy - h, -h], baseTo: [-h, cy - h, h], label: '기준축 [001]', color: '#2dd4bf' }
      ];
      if (p < 0.67) {
        const pt = pIdx === 1 ? [h, cy, 0] : pIdx === 2 ? [0, cy + h * 0.25, 0] : [h / 3, cy + h / 3, -h / 3];
        const bF = pIdx === 1 ? [h, cy - h, -h] : pIdx === 2 ? [h, cy - h, 0] : [h, cy - h, -h];
        const bT = pIdx === 1 ? [h, cy + h, h] : pIdx === 2 ? [-h, cy + h, 0] : [-h, cy + h, -h];
        return [
          { kind: 'datum', baseFrom: bF, baseTo: bT, label: pName + ' 면 절편', color: '#2dd4bf' },
          { kind: 'pin', at: pt, label: pName + ' · ' + pDens, color: '#f59e0b' }
        ];
      }
      const rF = (Math.sqrt(2) / 4) * a * radialFraction(state);
      const sF = pIdx === 1 ? [h, cy - h, -h] : pIdx === 2 ? [h, cy - h, -h] : [h, cy - h, -h];
      const sT = pIdx === 1 ? [h, cy + h, h] : pIdx === 2 ? [-h, cy + h, -h] : [-h, cy + h, -h];
      const nrm = pIdx === 1 ? [1, 0, 0] : pIdx === 2 ? [0.707, 0.707, 0] : [0.577, 0.577, 0.577];
      const off = v => [v[0] + nrm[0] * (rF + 0.1), v[1] + nrm[1] * (rF + 0.1), v[2] + nrm[2] * (rF + 0.1)];
      return [
        { kind: 'vector', from: off(sF), to: off(sT), label: '조밀방향 〈110〉', color: '#f97316' },
        { kind: 'dim', from: [-h, cy - h, h], to: [h, cy - h, h], label: pName + ' ' + pDens, color: '#38bdf8' }
      ];
    },
    stages: [
      { at: 0.00, title: '1단계 · 격자 골격', desc: '단위격자 모서리·면·체심의 기준 좌표와 받침 구조를 확인합니다.' },
      { at: 0.33, title: '2단계 · 최근접 접촉 방향', desc: 'BCC는 체대각선, FCC는 면대각선, HCP는 기저면에서 원자가 맞닿습니다.' },
      { at: 0.67, title: '3단계 · 충전율·슬립면', desc: '조밀면({111}, 기저면)은 원자 간 거리가 짧아 전위 활주에 유리합니다.' }
    ],
    parts: [
      { id: 'bcc', name: 'BCC 격자', role: '유효 원자 2개, 충전율 68.0% (체대각선 접촉)' },
      { id: 'fcc', name: 'FCC 격자', role: '유효 원자 4개, 충전율 74.0% ({111} 12슬립계)' },
      { id: 'hcp', name: 'HCP 격자', role: '유효 원자 6개, 충전율 74.0% (기저면 3슬립계)' },
      { id: 'plane', name: '결정면', role: '선택된 결정면(100)/(110)/(111)과 원자 밀도' },
      { id: 'base', name: '시편 받침대', role: '격자 구조를 수평 지지하는 기준 플레이트' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isMiller = ctx.variantId === 'miller';
      const rScale = CAD.clamp(safe(ctx.params.rScale, 0.72), 0.45, 1.0);
      const planeIdx = Math.round(CAD.clamp(safe(ctx.params.plane, 3), 1, 3));

      // Grounded base plate
      const baseW = isMiller ? 5.2 : 11.11;
      const base = makePedestal(baseW, 0.28, 3.8, 'dark', 'base');
      root.add(base);
      const baseTopY = FLOOR_Y + 0.28;

      const planeMat = makeDynMat(0x2dd4bf, { transparent: true, opacity: 0.34, depthWrite: false, emissive: 0x0f766e, emissiveIntensity: 0.35 });
      const bondMat = makeDynMat(0xf59e0b, { metalness: 0.3, roughness: 0.4 });
      const cellCenterY = baseTopY + 1.95;

      const anim = { planeMeshes: [], bondLines: [], bccGrp: null, fccGrp: null, hcpGrp: null, slipArrow: null, midLayer: null };

      function addCubeEdges(grp, a, col) {
        const h = a / 2;
        const c = [
          [-h, -h, -h], [h, -h, -h], [h, -h, h], [-h, -h, h],
          [-h, h, -h], [h, h, -h], [h, h, h], [-h, h, h]
        ];
        const pairs = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
        pairs.forEach(([i, j]) => {
          const r = makeRod(c[i], c[j], 0.025, col || 'die');
          r.userData.noCollision = true;
          grp.add(r);
        });
        return c;
      }

      function addColumnSupports(x, zCoords, cellBottomY, padH = 0.14) {
        const yBot = baseTopY + padH;
        const colH = Math.max(0.05, cellBottomY - yBot);
        zCoords.forEach(([px, pz]) => {
          const post = CAD.cyl(0.055, 0.075, colH, 'die', { radialSegs: 12, partId: 'base' });
          post.position.set(x + px, yBot + colH / 2, pz);
          root.add(post);
        });
      }

      function buildMillerPlane(grp, a, idx, partId) {
        const h = a / 2;
        let geo;
        if (idx === 1) {
          // (100) plane at x = +h
          geo = new T.BufferGeometry().setFromPoints([
            new T.Vector3(h, -h, -h), new T.Vector3(h, h, -h), new T.Vector3(h, h, h),
            new T.Vector3(h, -h, -h), new T.Vector3(h, h, h), new T.Vector3(h, -h, h)
          ]);
        } else if (idx === 2) {
          // (110) plane relative to origin (-h,-h,-h): (x+h) + (y+h) = a => x + y = 0
          geo = new T.BufferGeometry().setFromPoints([
            new T.Vector3(h, -h, -h), new T.Vector3(h, -h, h), new T.Vector3(-h, h, h),
            new T.Vector3(h, -h, -h), new T.Vector3(-h, h, h), new T.Vector3(-h, h, -h)
          ]);
        } else {
          // (111) close-packed triangle connecting (h,-h,-h), (-h,h,-h), (-h,-h,h)
          geo = new T.BufferGeometry().setFromPoints([
            new T.Vector3(h, -h, -h), new T.Vector3(-h, h, -h), new T.Vector3(-h, -h, h)
          ]);
        }
        geo.computeVertexNormals();
        const mesh = new T.Mesh(geo, planeMat);
        CAD.tag(mesh, partId);
        grp.add(mesh);
        anim.planeMeshes.push(mesh);
      }

      if (!isMiller) {
        const a = 1.9;
        const h = a / 2;
        const cellBottomY = cellCenterY - h;

        // BCC (left)
        const bcc = new T.Group();
        bcc.position.set(-3.56, cellCenterY, 0);
        const bcCorners = addCubeEdges(bcc, a, 'die');
        const rBcc = (Math.sqrt(3) / 4) * a * rScale;
        bcCorners.forEach(p => {
          const at = makeAtom(rBcc, 'steelLight', 'bcc');
          at.position.set(p[0], p[1], p[2]);
          bcc.add(at);
        });
        const bcCenter = makeAtom(rBcc, 'machined', 'bcc');
        bcc.add(bcCenter);
        const bcDiag = makeRod([-h, -h, -h], [h, h, h], 0.045, bondMat);
        bcDiag.userData.noCollision = true;
        bcc.add(bcDiag);
        anim.bondLines.push(bcDiag);
        addColumnSupports(-3.56, [[-h, -h], [h, -h], [h, h], [-h, h]], cellBottomY - (Math.sqrt(3) / 4) * a - 0.008);
        const bccPad = CAD.box(2.5, 0.14, 2.5, 'die', { bevel: 0.03, partId: 'base' });
        bccPad.position.set(-3.56, baseTopY + 0.07, 0);
        root.add(bccPad, bcc);
        anim.bccGrp = bcc;

        // FCC (center)
        const fcc = new T.Group();
        fcc.position.set(0, cellCenterY, 0);
        const fcCorners = addCubeEdges(fcc, a, 'die');
        const rFcc = (Math.sqrt(2) / 4) * a * rScale;
        fcCorners.forEach(p => {
          const at = makeAtom(rFcc, 'steelLight', 'fcc');
          at.position.set(p[0], p[1], p[2]);
          fcc.add(at);
        });
        const faces = [[h,0,0],[-h,0,0],[0,h,0],[0,-h,0],[0,0,h],[0,0,-h]];
        faces.forEach(p => {
          const at = makeAtom(rFcc, 'tool', 'fcc');
          at.position.set(p[0], p[1], p[2]);
          fcc.add(at);
        });
        const fcDiag = makeRod([-h, -h, h], [h, h, h], 0.045, bondMat);
        fcDiag.userData.noCollision = true;
        fcc.add(fcDiag);
        anim.bondLines.push(fcDiag);
        buildMillerPlane(fcc, a, planeIdx, 'plane');
        addColumnSupports(0, [[-h, -h], [h, -h], [h, h], [-h, h]], cellBottomY - (Math.sqrt(2) / 4) * a - 0.008);
        const fccPad = CAD.box(2.5, 0.14, 2.5, 'die', { bevel: 0.03, partId: 'base' });
        fccPad.position.set(0, baseTopY + 0.07, 0);
        root.add(fccPad, fcc);
        anim.fccGrp = fcc;

        // HCP (right)
        const hcp = new T.Group();
        hcp.position.set(3.56, cellCenterY, 0);
        const aH = 1.05;
        const cH = aH * Math.sqrt(8/3);
        const rH = (aH / 2) * rScale;
        const topY = cH / 2, botY = -cH / 2;
        const hexTop = [], hexBot = [];
        for (let i = 0; i < 6; i++) {
          const ang = (i * CAD.TAU) / 6;
          hexTop.push([aH * Math.cos(ang), topY, aH * Math.sin(ang)]);
          hexBot.push([aH * Math.cos(ang), botY, aH * Math.sin(ang)]);
        }
        for (let i = 0; i < 6; i++) {
          const j = (i + 1) % 6;
          [makeRod(hexTop[i], hexTop[j], 0.025, 'die'),
           makeRod(hexBot[i], hexBot[j], 0.025, 'die'),
           makeRod(hexTop[i], hexBot[i], 0.025, 'die')].forEach(r => {
            r.userData.noCollision = true;
            hcp.add(r);
          });
        }
        hexTop.forEach(p => { const at = makeAtom(rH, 'steelLight', 'hcp'); at.position.set(p[0], p[1], p[2]); hcp.add(at); });
        hexBot.forEach(p => { const at = makeAtom(rH, 'steelLight', 'hcp'); at.position.set(p[0], p[1], p[2]); hcp.add(at); });
        const tc = makeAtom(rH, 'steelLight', 'hcp'); tc.position.set(0, topY, 0); hcp.add(tc);
        const bc = makeAtom(rH, 'steelLight', 'hcp'); bc.position.set(0, botY, 0); hcp.add(bc);

        const midLayer = new T.Group();
        const rMid = aH / Math.sqrt(3);
        for (let i = 0; i < 3; i++) {
          const ang = (i * CAD.TAU) / 3 + Math.PI / 6;
          const at = makeAtom(rH, 'hot', 'hcp');
          at.position.set(rMid * Math.cos(ang), 0, rMid * Math.sin(ang));
          midLayer.add(at);
        }
        hcp.add(midLayer);
        anim.midLayer = midLayer;

        // Basal plane highlight disc
        const basalGeo = new T.CylinderGeometry(aH, aH * 1.03, 0.04, 6);
        const basal = new T.Mesh(basalGeo, planeMat);
        basal.position.y = botY;basal.rotation.y=Math.PI/6;
        CAD.tag(basal, 'plane');
        hcp.add(basal);
        anim.planeMeshes.push(basal);

        addColumnSupports(3.56, [hexBot[0], hexBot[2], hexBot[4]].map(v => [v[0], v[2]]), cellCenterY + botY - (aH / 2) - 0.008);
        const hcpPad = CAD.cyl(1.32, 1.38, 0.14, 'die', { radialSegs: 6, partId: 'base' });
        hcpPad.position.set(3.56, baseTopY + 0.07, 0);
        root.add(hcpPad, hcp);
        anim.hcpGrp = hcp;
      } else {
        // Large single FCC unit cell with Miller index axes & slip direction arrow
        const a = 2.65;
        const h = a / 2;
        const fcc = new T.Group();
        fcc.position.set(0, baseTopY + 1.12 + h, 0);
        const corners = addCubeEdges(fcc, a, 'stock');
        const rF = (Math.sqrt(2) / 4) * a * rScale;
        corners.forEach(p => {
          const at = makeAtom(rF, 'steelLight', 'fcc');
          at.position.set(p[0], p[1], p[2]);
          fcc.add(at);
        });
        [[h,0,0],[-h,0,0],[0,h,0],[0,-h,0],[0,0,h],[0,0,-h]].forEach(p => {
          const at = makeAtom(rF, 'tool', 'fcc');
          at.position.set(p[0], p[1], p[2]);
          fcc.add(at);
        });
        buildMillerPlane(fcc, a, planeIdx, 'plane');

        // Axes from back-bottom-left corner (-h, -h, -h)
        const ox = -h, oy = -h, oz = -h;
        fcc.add(CAD.arrow3D([ox, oy, oz], [ox + a + 0.7, oy, oz], 0xef4444, { shaftR: 0.032, headR: 0.085, headLen: 0.2 }));
        fcc.add(CAD.arrow3D([ox, oy, oz], [ox, oy + a + 0.7, oz], 0x4ade80, { shaftR: 0.032, headR: 0.085, headLen: 0.2 }));
        fcc.add(CAD.arrow3D([ox, oy, oz], [ox, oy, oz + a + 0.7], 0x38bdf8, { shaftR: 0.032, headR: 0.085, headLen: 0.2 }));

        // Slip direction <110> arrow lying on selected plane
        let sFrom = [h, -h, -h], sTo = [-h, h, -h];
        if (planeIdx === 1) { sFrom = [h, -h, -h]; sTo = [h, h, h]; }
        else if (planeIdx === 2) { sFrom = [h, -h, 0]; sTo = [-h, h, 0]; }
        const nrm = planeIdx===1?[1,0,0]:planeIdx===2?[.7,.7,0]:[.577,.577,.577];
        const off=v=>v.map((u,i)=>u+nrm[i]*(rF+.10));
        const sArr = CAD.arrow3D(off(sFrom), off(sTo), 0xf97316, { shaftR: 0.055, headR: 0.14, headLen: 0.30, partId: 'plane' });
        fcc.add(sArr);
        anim.slipArrow = sArr;

        const pad = CAD.box(3.3, 0.16, 3.3, 'die', { bevel: 0.03, partId: 'base' });
        pad.position.set(0, baseTopY + 0.08, 0);
        addColumnSupports(0, [[-h, -h], [h, -h], [h, h], [-h, h]], baseTopY + 1.12 - (Math.sqrt(2) / 4) * a - 0.008, 0.16);
        root.add(pad, fcc);
        anim.fccGrp = fcc;
      }


      const spheres=[],plates=[];
      for(const group of [anim.bccGrp,anim.fccGrp,anim.hcpGrp])if(group)group.traverse(item=>{
        if(item.isMesh && item.geometry.type==='SphereGeometry')spheres.push(item)
      });
      if(!isMiller)for(const [x,name] of [[-3.56,'BCC  ·  체심입방'],[0,'FCC  ·  면심입방'],[3.56,'HCP  ·  육방조밀']]){
        const plate=metalLabel(2.85,'base');plate.mesh.position.set(x,-1.71,2.05);plate.write(name);
        root.add(plate.mesh);plates.push(plate)
      }
      return {
        root,
        dispose(){for(const plate of plates)plate.map.dispose()},
        update(state){
          const p=clip01(state.p),fs=radialFraction(state)/rScale;
          planeMat.opacity=(isMiller?.56:.30)*CAD.smooth(p,.18,.64);
          for(const atom of spheres)atom.scale.setScalar(fs);
          if(anim.slipArrow){
            anim.slipArrow.visible=p>.64;
            anim.slipArrow.scale.setScalar(Math.max(.001,CAD.smooth(p,.64,.96)))
          }
          for(const bl of anim.bondLines)bl.visible=p>.26&&fs<.98;
        },
        anchors() {
          if (isMiller) {
            return {
              fcc: [-1.1, 0.6, 1.0],
              plane: [0.2, 0.4, 0.2],
              base: [0, FLOOR_Y + 0.16, 1.7]
            };
          }
          return {
            bcc: [-3.56, 0.75, 0],
            fcc: [0, 0.75, 0],
            hcp: [3.56, 0.8, 0],
            plane: [0, -0.3, 0.8],
            base: [1.85, FLOOR_Y + 0.14, 1.85]
          };
        }
      };
    },
    readout(state) {
      const rs = radialFraction(state);
      const pIdx = Math.round(CAD.clamp(safe(state.params.plane, 3), 1, 3));
      const mult = Math.pow(rs, 3);
      const pName = pIdx === 1 ? '(100)' : pIdx === 2 ? '(110)' : '(111)';
      const pDens = pIdx === 1 ? '2.00 /a²' : pIdx === 2 ? '1.41 /a²' : '2.31 /a² (최대)';
      if(state.variantId==='miller')return [
        ['FCC 표시 충전율', (74*mult).toFixed(1)+'%'],
        ['FCC 밀착 이론값','74.0%'],
        ['FCC 선택면', pName+' · '+pDens]
      ];
      return [
        ['BCC / FCC·HCP APF', `${(68.0 * mult).toFixed(1)}% / ${(74.0 * mult).toFixed(1)}%`],
        ['표준 밀착 이론값', '68.0% / 74.0% / 74.0%'],
        ['FCC 선택면', `${pName} · ${pDens}`]
      ];
    },
    render2D(state) {
      const rs = radialFraction(state);
      const pIdx = Math.round(CAD.clamp(safe(state.params.plane, 3), 1, 3));
      if(state.variantId==='miller')return millerPlot(state);
      const m3 = Math.pow(rs, 3);
      const pLabel = pIdx === 1 ? '(100) 면밀도 2.00/a²' : pIdx === 2 ? '(110) 면밀도 1.41/a²' : '(111) 면밀도 2.31/a²';

      // Left table: Effective atom count per cell
      let s = `<rect x="14" y="40" width="196" height="172" rx="8" fill="#102030" stroke="#233c54" stroke-width="1.2"/>`;
      s += S2.badge(112, 59, '단위격자 유효 원자 수 n', '#e2effa');
      const rows = [
        { name: 'BCC', eq: '8×(1/8) + 1 = 2', apf: 68.0, col: '#2dd4bf', y: 92 },
        { name: 'FCC', eq: '8×(1/8) + 6×(1/2) = 4', apf: 74.0, col: '#f59e0b', y: 138 },
        { name: 'HCP', eq: '12×(1/6)+2×(1/2)+3 = 6', apf: 74.0, col: '#f97316', y: 184 }
      ];
      rows.forEach(r => {
        s += `<circle cx="32" cy="${r.y - 4}" r="9" fill="${r.col}" opacity="0.9"/>`
           + `<text x="32" y="${r.y}" text-anchor="middle" fill="#0b1520" font-size="9.5" font-weight="800">${r.name[0]}</text>`
           + `<text x="48" y="${r.y - 8}" fill="${r.col}" font-size="11.5" font-weight="700">${r.name} (배위수 ${r.name === 'BCC' ? 8 : 12})</text>`
           + `<text x="48" y="${r.y + 8}" fill="#cbd5e1" font-size="10">${S2.esc(r.eq)}</text>`;
      });

      // Right bar chart: APF comparison
      s += `<rect x="220" y="40" width="186" height="172" rx="8" fill="#102030" stroke="#233c54" stroke-width="1.2"/>`;
      s += S2.badge(313, 59, '원자 충전율 (APF %)', '#e2effa');
      const barBaseX = 258, barMaxW = 122;
      rows.forEach((r, i) => {
        const by = 84 + i * 42;
        const wMax = (r.apf / 100) * barMaxW;
        const wAct = wMax * m3;
        s += `<text x="252" y="${by + 12}" text-anchor="end" fill="#cbd5e1" font-size="10.5" font-weight="700">${r.name}</text>`
           + `<rect x="${barBaseX}" y="${by}" width="${barMaxW}" height="17" rx="3" fill="#0b1520" stroke="#29435c"/>`
           + `<rect x="${barBaseX}" y="${by}" width="${wMax.toFixed(1)}" height="17" rx="3" fill="${r.col}" opacity="0.28"/>`
           + `<rect x="${barBaseX}" y="${by}" width="${wAct.toFixed(1)}" height="17" rx="3" fill="${r.col}"/>`
           + `<text x="${barBaseX + barMaxW + 4}" y="${by + 12}" text-anchor="end" fill="#f8fafc" font-size="9.5" font-weight="700">${(r.apf * m3).toFixed(0)}%</text>`;
      });
      s += `<text x="313" y="203" text-anchor="middle" fill="#94a3b8" font-size="9.5">연한 막대: 접촉 이론값 · 진한 막대: 현재 r³ 비</text>`;

      // Bottom strip: Miller plane summary
      s += `<rect x="14" y="222" width="392" height="34" rx="7" fill="#0f2334" stroke="#2dd4bf" stroke-width="1.1"/>`;
      s += `<text x="210" y="243" text-anchor="middle" fill="#2dd4bf" font-size="11.5" font-weight="700">${S2.esc(`FCC 선택 결정면: ${pLabel}  |  슬립계 = 조밀면 × 조밀방향 (12계)`)}</text>`;

      return S2.wrap(s, '단위격자 유효 원자 수와 충전율(APF)', `r/Rmax = ${rs.toFixed(2)}`);
    },
    info: {
      mechanism: '원자를 강체 구로 가정할 때 단위격자 전체 부피 중 원자가 차지하는 비율이 충전율(APF)입니다. BCC는 체대각선(√3 a = 4R)을 따라 닿아 68.0%, FCC는 면대각선(√2 a = 4R)을 따라 닿아 74.0%, HCP는 ABAB 조밀 적층으로 74.0%의 최대 이론 충전율을 갖습니다.',
      pitfall:'충전율만으로 연성을 정할 수 없습니다. FCC의 대표 슬립계는 {111} 면 4개와 면 안의 〈110〉 방향 3개를 조합한 12개입니다. HCP는 기저면 외의 슬립계도 있고 활성화 조건은 재료와 온도에 따라 다릅니다.',
      checkQ: 'FCC 단위격자에서 원자 면밀도가 가장 높은 슬립면과 밀러 지수는 무엇인가요?',
      checkA: 'FCC의 최조밀면은 {111} 면으로, 유효 원자 면밀도가 4/(√3 a²) ≈ 2.31/a²입니다. (100) 면(2/a²)이나 (110) 면(√2/a²)보다 조밀해 전위 활주에 필요한 전단응력이 가장 낮습니다.',
      assumptions: '강체 구 모형과 이상적인 HCP 축비(c/a = √(8/3) ≈ 1.633)를 가정했으며, 격자 상수는 화면 비교를 위해 정규화했습니다.',
      refs: [
        ['Wikipedia · Atomic packing factor', 'https://en.wikipedia.org/wiki/Atomic_packing_factor'],
        ['Wikipedia · Miller index', 'https://en.wikipedia.org/wiki/Miller_index']
      ]
    }
  });

  /* =========================================================================
   * 2. dislocation-strengthening — 칼날전위 활주와 석출물 강화
   * ========================================================================= */

  function dislocationState(state) {
    const p=clip01(state.p),orowan=state.variantId==='orowan';
    const tau=CAD.clamp(safe(state.params.tau,.7),.2,1),gap=CAD.clamp(safe(state.params.gap,1.5),1,2.6);
    const above=tau*gap>=1-1e-8;
    const reach=.36-.14*tau,pass=.83-.14*tau;
    const travel=clip01(p/(1.04-.14*tau));
    const pos=CAD.lerp(-1.55,8.55,travel),core=(pos-3.5)*.82;
    const fraction=CAD.smooth(pos,6.1,8.55);
    const h=.38+.69*gap,r=.47,bypass=above&&p>=pass;
    const u=above?CAD.smooth(p,reach,pass):.48*tau*gap*CAD.smooth(p,reach,.95);
    const path=[];
    if(orowan){
      const add=(x,z)=>path.push([x,z]);
      if(p<=reach||bypass){
        const z=bypass?CAD.lerp(r,1.31,CAD.smooth(p,pass,1)):CAD.lerp(-1.27,-r,p/reach);
        for(let i=0;i<=24;i++)add(-3.06+i*6.12/24,z)
      }else{
        const center=-Math.PI/2,A=Math.PI*u,w=r*Math.sin(A),z=-r*Math.cos(A);
        const bend=.86*Math.sin(Math.PI*u);
        const arc=x=>{for(let k=1;k<=28;k++){const t=center+A*(k/14-1);add(x+r*Math.cos(t),r*Math.sin(t))}};
        for(let i=0;i<=7;i++)add(CAD.lerp(-3.06,-h-w,i/7),z+bend*(1-i/7));
        arc(-h);
        for(let i=1;i<=26;i++)add(CAD.lerp(-h+w,h-w,i/26),z+bend*Math.sin(Math.PI*i/26));
        arc(h);
        for(let i=1;i<=7;i++)add(CAD.lerp(h+w,3.06,i/7),z+bend*i/7)
      }
    }
    return {p,tau,gap,above,orowan,h,r,u,reach,pass,travel,pos,core,fraction,path,bypass,
      xOf:i=>(i-3.5)-.5*Math.tanh((i-pos)*1.55)}
  }
  function dislocationCaption(state){
    const d=dislocationState(state);
    let index,title,desc;
    if(!d.orowan){
      index=d.travel<.25?0:d.pos<6.1?1:2;
      [title,desc]=[['활주 시작','윗줄에는 아랫줄보다 원자 기둥이 하나 더 있습니다.'],['결합 재배열','주황색은 한 원자의 궤적이 아니라 밀집한 위치를 따라갑니다.'],['표면 단차','끝까지 통과하면 오른쪽 표면에 원자 간격 하나의 단차가 남습니다.']][index]
    }else{
      index=d.p<d.reach?0:d.p<d.pass?1:2;
      [title,desc]=[['접근','빨간 전위선이 두 석출물로 다가갑니다.'],['고정과 휨','석출물에 걸린 부분과 달리 그 사이의 선은 앞으로 나갑니다.'],d.above?['우회','전위선이 빠져나가며 각 석출물 주위에 고리를 남깁니다.']:['고정 유지','작용 응력이 임계값에 못 미쳐 전위선이 빠져나가지 못합니다.']][index]
    }
    return {index,title,desc}
  }
  function dislocationPlot(state){
    const d=dislocationState(state),tag=dislocationCaption(state);
    let s='';
    if(!d.orowan){
      const X=n=>204+37*n;
      const row=(x,y,c)=>'<line x1="'+x+'" y1="'+y+'" x2="'+x+'" y2="'+(y+36)+'" stroke="'+c+'" stroke-width="3"/>'+
       [y,y+36].map(v=>'<circle cx="'+x+'" cy="'+v+'" r="8" fill="'+c+'"/>').join('');
      for(let i=0;i<7;i++)s+=row(X(i-3),153,'#97afc7');
      for(let i=0;i<8;i++)s+=row(X(d.xOf(i)),66,Math.abs(i-d.pos)<.72?'#ff9b44':'#cee1ec');
      s+=S2.polyline([[22,128],[395,128]],'#49c5ec',1.3,'5 4')+matText(373,120,'활주면','#49c5ec');
      if(Math.abs(d.core)<3.54)s+=matText(X(d.core/.82),121,'⊥','#ff9466',18);
      s+=S2.arrow(50,42,126,42,'#ffc055',2.5)+S2.arrow(362,215,286,215,'#ffc055',2.5);
      if(d.fraction>.05)s+=S2.arrow(X(3),82,X(3+d.fraction),82,'#38ede0',2.2);
      return S2.wrap(s+matText(210,250,'오른쪽 단차  '+d.fraction.toFixed(2)+' b   ·   b = 0.25 nm'), '원자열의 재배열',tag.title)
    }
    const X=x=>211+x*50,Y=z=>89+z*36;
    for(const x of [-d.h,d.h]){
      s+='<ellipse cx="'+X(x)+'" cy="89" rx="19" ry="13.68" fill="#d9aa51"/>';
      if(d.bypass)s+='<ellipse cx="'+X(x)+'" cy="89" rx="23.5" ry="16.92" fill="none" stroke="#fb945a" stroke-width="2"/>';
    }
    s+=S2.polyline(d.path.map(([x,z])=>[X(x),Y(z)]),'#ff7171',3);
    s+=S2.axes({x:54,y:169,w:330,h:66,yLabel:'Δτ (MPa)',xTicks:[[0,'40'],[.5,'72'],[1,'104 nm']],yTicks:[[0,'0'],[1,'500']]});
    s+=S2.polyline(Array.from({length:51},(_,i)=>[54+330*i/50,235-66/(1+1.6*i/50)]),'#ffca79',2.4);
    const x=54+330*(d.gap-1)/1.6,y=235-66/d.gap;
    s+='<circle cx="'+x+'" cy="'+y+'" r="4.6" fill="#3fe6c1"/>';
    s+=matText(382,164,'간격 λ = '+(40*d.gap).toFixed(0)+' nm   ·   Δτ ≈ Gb/λ','#bccfdf',11,'end');
    return S2.wrap(s,'석출물 사이 전위선 · 위에서 본 모습',tag.title)
  }

  reg({
    id: 'dislocation-strengthening',
    title: '칼날전위(Edge Dislocation) 활주와 석출물 강화',
    enTitle: 'Edge Dislocation Glide & Orowan Precipitate Strengthening',
    pillar: '재료·미세구조',
    courses: ['기계재료'],
    unit: '5·8장 · 결함·강화',
    question: '금속은 이론 전단강도보다 훨씬 낮은 힘에서 변형되는데, 석출물은 어떻게 전위를 막아 강도를 높일까요?',
    thumbAt: 0.45,
    camera: { pos: [1.90, 5.9, 8.7], target: [0, -0.35, 0], fov: 36, span: 6.2 },
    hasCutaway: false,
    period: 11,
    rebuildOnParam: true,
    variants: [
      { id: 'glide', label: '단결정 자유 활주(낮은 전단응력)', hiddenParams:['gap'],presetParams: { tau: 0.65, gap: 2.2 } },
      { id: 'orowan', label: '석출물 Orowan 휨·차단(강화)', presetParams: { tau: 0.75, gap: 1.5 } }
    ],
    params: [
      { key: 'tau', label: '작용 전단응력비', min: 0.2, max: 1.0, step: 0.05, default: 0.65, unit: 'τ/τ₀' },
      { key: 'gap', label: '석출물 간격 λ/λ₀', min: 1.0, max: 2.6, step: 0.1, default: 1.6, unit: '×λ₀' }
    ],
    stageAt:dislocationCaption,
    annotations(state) {
      const p = state.p ?? state.progress ?? 0;
      const d = dislocationState(state);
      const topY = FLOOR_Y + 0.28;
      if (!d.orowan) {
        const sp = 0.82, botY0 = topY + 0.36, botY1 = botY0 + sp, slipY = botY1 + sp * 0.55;
        const topY0 = slipY + sp * 0.55, topY1 = topY0 + sp;
        if (d.travel < 0.25) return [
          { kind: 'datum', baseFrom: [-2.9, slipY, 0.9], baseTo: [2.9, slipY, 0.9], label: '슬립면 기준', color: '#2dd4bf' },
          { kind: 'vector', from: [-2.9, topY1 + 0.55, 0], to: [-1.3, topY1 + 0.55, 0], label: '전단응력 τ', color: '#f59e0b' }
        ];
        if (d.pos < 6.1) {
          const cx = CAD.clamp(d.core, -2.8, 2.8);
          return [
            { kind: 'pin', at: [cx, topY1 + 0.18, 0.48], label: '칼날전위 ⊥ 활주', color: '#ef4444' },
            { kind: 'vector', from: [cx + 0.1, slipY, 0.96], to: [cx + 1.18, slipY, 0.96], label: '활주 방향', color: '#f97316' }
          ];
        }
        return [
          { kind: 'dim', from: [2.65, topY0, 1.05], to: [2.65 + Math.max(0.22, d.fraction * sp), topY0, 1.05], label: '단차 ' + d.fraction.toFixed(2) + 'b', color: '#38bdf8' },
          { kind: 'datum', baseFrom: [-2.9, slipY, 0.9], baseTo: [2.9, slipY, 0.9], label: '슬립면 통과 완료', color: '#2dd4bf' }
        ];
      }
      const slipY = topY + 0.38, y = slipY + 0.38, h = d.h;
      if (p < d.reach) return [
        { kind: 'dim', from: [-h, y + 0.48, 0], to: [h, y + 0.48, 0], label: '간격 λ ' + Math.round(40 * d.gap) + ' nm', color: '#38bdf8' },
        { kind: 'vector', from: [0, y, -1.65], to: [0, y, -0.75], label: '작용 전단력 τ', color: '#f59e0b' }
      ];
      if (p < d.pass) return [
        { kind: 'datum', baseFrom: [-h - 0.5, y, 0], baseTo: [h + 0.5, y, 0], label: '석출물 고정선', color: '#2dd4bf' },
        { kind: 'vector', from: [0, y + 0.08, -0.15], to: [0, y + 0.08, 0.72], label: '전위선 휨 진행', color: '#f97316' }
      ];
      return [
        { kind: 'dim', from: [-h, y + 0.48, 0], to: [h, y + 0.48, 0], label: 'Δτ ≈ Gb/λ', color: '#38bdf8' },
        { kind: 'pin', at: [h, y, 0.46], label: d.above ? 'Orowan 루프 잔류' : '임계 미달 고정', color: '#f97316' }
      ];
    },
    stages: [
      { at: 0.00, title: '1단계 · 결함 형성', desc: '칼날전위는 잉여 반평면 끝선(⊥)을 따라 국부적인 압축·인장 응력장을 만듭니다.' },
      { at: 0.38, title: '2단계 · 결합 재배열/고정', desc: '자유 활주에서는 한 줄씩 결합을 바꿔 이동하며, 석출물이 있으면 전위선이 휩니다.' },
      { at: 0.75, title: '3단계 · 버거스 단차/루프', desc: '전위가 통과하면 표면에 버거스 벡터 b만큼 단차가 남고 석출물 주위에 루프가 남습니다.' }
    ],
    parts: [
      { id: 'lattice', name: '모재 결정격자', role: '전위가 활주하는 정돈된 금속 원자 배열' },
      { id: 'core', name: '잉여 반평면·전위선', role: '버거스 벡터 b를 수반하는 칼날전위 핵심' },
      { id: 'precip', name: '경질 석출물', role: '전위선을 pinning해 Orowan 휨을 유발하는 장애물' },
      { id: 'shear', name: '전단응력 τ 화살표', role: '슬립면에 작용하는 전단 하중 방향' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isOrowan = ctx.variantId === 'orowan';
      const tau = CAD.clamp(safe(ctx.params.tau, 0.65), 0.2, 1.0);
      const gap = CAD.clamp(safe(ctx.params.gap, 1.6), 1.0, 2.6);
      const base = makePedestal(7.6, 0.28, 3.8, 'dark', 'lattice');
      root.add(base);
      const topY = FLOOR_Y + 0.28;

      const anim = { topAtoms: [], extraAtoms: [], bonds: [], dislTube: null, loopL: null, loopR: null, stepArrow: null, isOrowan, tau, gap };

      if (!isOrowan) {
        // 3D atomic slab with movable edge dislocation (extra half-plane)
        const cols = 7, sp = 0.82;
        const rows = 2, rz = 0.75;
        const botY0 = topY + 0.36;
        const botY1 = botY0 + sp;
        const slipY = botY1 + sp * 0.55;
        const topY0 = slipY + sp * 0.55;
        const topY1 = topY0 + sp;

        // Bottom fixed layers (2 layers)
        for (let r = 0; r < rows; r++) {
          const z = (r - 0.5) * rz;
          for (let c = 0; c < cols; c++) {
            const x = (c - (cols - 1) / 2) * sp;
            [botY0, botY1].forEach(y => {
              const a = makeAtom(0.24, 'steelLight', 'lattice');
              a.position.set(x, y, z);
              root.add(a);
            });
            const rV = makeRod([x, botY0, z], [x, botY1, z], 0.04, 'die');
            rV.userData.noCollision = true;
            root.add(rV);
            if (c < cols - 1) {
              const rH0 = makeRod([x, botY0, z], [x + sp, botY0, z], 0.04, 'die');
              const rH1 = makeRod([x, botY1, z], [x + sp, botY1, z], 0.04, 'die');
              rH0.userData.noCollision = true;
              rH1.userData.noCollision = true;
              root.add(rH0, rH1);
            }
          }
        }
        // Slip plane translucent ribbon
        const spPlate = CAD.box(cols * sp + 0.7, 0.04, 2.2, 'fluid', { edges: false, partId: 'core' });
        spPlate.position.set(0, slipY, 0);
        root.add(spPlate);

        // Upper layers (with 1 extra column visually compressed around dislocation index)
        const upperCols = 8;
        for (let c = 0; c < upperCols; c++) {
          const pair = [];
          for (let r = 0; r < rows; r++) {
            const z = (r - 0.5) * rz;
            const a0 = makeAtom(0.24, 'stock', 'lattice');
            const a1 = makeAtom(0.24, 'stock', 'lattice');
            root.add(a0, a1);
            const bond = makeUnitRod(0.038, 'die');
            bond.userData.noCollision = true;
            root.add(bond);
            pair.push({ a0, a1, bond, z });
          }
          anim.topAtoms.push(pair);
        }
        // Extra dislocation core line (hot glowing bar connecting front & back row)
        const coreBar = CAD.cyl(0.085, 0.085, 1.55, 'danger', { axis: 'z', radialSegs: 16, partId: 'core' });
        coreBar.position.set(0, topY0 - 0.14, 0);
        root.add(coreBar);
        anim.coreBar = coreBar;

        // Opposing shear arrows
        root.add(CAD.arrow3D([-2.9, topY1 + 0.55, 0], [-1.3, topY1 + 0.55, 0], 0xf59e0b, { shaftR: 0.045, headR: 0.11, headLen: 0.25, partId: 'shear' }));
        root.add(CAD.arrow3D([2.9, botY0 - 0.1, 1.15], [1.3, botY0 - 0.1, 1.15], 0xf59e0b, { shaftR: 0.045, headR: 0.11, headLen: 0.25, partId: 'shear' }));
        anim.stepArrow = CAD.arrow3D([2.6, topY0, 0.9], [3.4, topY0, 0.9], 0x2dd4bf, { shaftR: 0.038, headR: 0.09, headLen: 0.2, partId: 'core' });
        root.add(anim.stepArrow);

        anim.sp = sp; anim.cols = cols; anim.upperCols = upperCols; anim.topY0 = topY0; anim.topY1 = topY1; anim.slipY = slipY;
      } else {
        // Orowan bowing across two spherical precipitates resting on slip plane plate
        const slab = CAD.box(6.6, 0.36, 3.2, 'die', { bevel: 0.03, partId: 'lattice' });
        slab.position.set(0, topY + 0.18, 0);
        root.add(slab);
        const slipY = topY + 0.38;

        const pHalf = .38 + gap * .69;
        const pR = 0.38;
        const prL = makeAtom(pR, 'brass', 'precip');
        prL.position.set(-pHalf, slipY + pR, 0);
        const prR = makeAtom(pR, 'brass', 'precip');
        prR.position.set(pHalf, slipY + pR, 0);
        root.add(prL, prR);

        // Pin support caps tying precipitates to matrix slab
        [-pHalf, pHalf].forEach(px => {
          const pin = CAD.cyl(0.16, 0.22, 0.12, 'brass', { radialSegs: 16, partId: 'precip' });
          pin.position.set(px, slipY + 0.06, 0);
          root.add(pin);
        });

        // Slip plane grid guide lines
        const sPlate = CAD.box(6.4, 0.03, 3.0, 'fluid', { edges: false, partId: 'lattice' });
        sPlate.position.set(0, slipY + 0.01, 0);
        root.add(sPlate);

        // Dynamic bowed dislocation tube placeholder
        const dMat = makeDynMat(0xef4444, { emissive: 0x7f1d1d, emissiveIntensity: 0.4, roughness: 0.32 });
        const initPts = [new T.Vector3(-3, slipY + 0.38, -1.2), new T.Vector3(0, slipY + 0.38, -1.2), new T.Vector3(3, slipY + 0.38, -1.2)];
        const dMesh = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(initPts), 44, 0.065, 10, false), dMat);
        CAD.tag(dMesh, 'core');
        root.add(dMesh);
        anim.dislTube = dMesh;
        anim.dMat = dMat;
        anim.slipY = slipY;
        anim.pHalf = pHalf;
        anim.pR = pR;

        // Orowan loops around precipitates (appear only after bypass)
        const loopMat = makeDynMat(0xf97316, { emissive: 0x9a3412, emissiveIntensity: 0.35 });
        const lL = new T.Mesh(new T.TorusGeometry(pR + 0.09, 0.045, 10, 28), loopMat);
        lL.rotation.x = Math.PI / 2; lL.position.set(-pHalf, slipY + 0.38, 0);
        const lR = lL.clone(); lR.position.x = pHalf;
        CAD.tag(lL, 'core'); CAD.tag(lR, 'core');
        lL.visible = false; lR.visible = false;
        root.add(lL, lR);
        anim.loopL = lL; anim.loopR = lR;

        // Shear direction arrow pushing line from -Z toward +Z
        root.add(CAD.arrow3D([0, slipY + 0.38, -1.7], [0, slipY + 0.38, -1.0], 0xf59e0b, { shaftR: 0.042, headR: 0.11, headLen: 0.24, partId: 'shear' }));
      }

      return {
        root,
        update(state) {
          const p = safe(state.p, 0);
          if (!anim.isOrowan) {
            const sp = anim.sp;
            const d=dislocationState(state),dislPos=d.pos;
            anim.coreBar.position.x=d.core;
            anim.coreBar.visible=Math.abs(d.core)<3.3;

            for (let c = 0; c < anim.upperCols; c++) {
              // Positive edge dislocation glides left->right under top-right shear:
              // swept atoms (c < dislPos) shift +0.5*sp right, leaving +b step on right face
              const diff = c - dislPos;
              const x=d.xOf(c)*sp;
              const lift = Math.exp(-diff * diff * 0.9) * 0.12;
              const isExtra = Math.abs(diff) < 0.72;
              const pair = anim.topAtoms[c];
              pair.forEach(item => {
                item.a0.position.set(x, anim.topY0 + lift, item.z);
                item.a1.position.set(x, anim.topY1 + lift * 0.5, item.z);
                item.a0.material = isExtra ? CAD.mat.hot : CAD.mat.stock;
                item.a1.material = isExtra ? CAD.mat.hot : CAD.mat.stock;
                updateRod(item.bond, [x, anim.topY0 + lift, item.z], [x, anim.topY1 + lift * 0.5, item.z]);
              });
            }
            CAD.updateArrow3D(anim.stepArrow, [2.65, anim.topY0, 1.05], [2.65 + d.fraction * sp, anim.topY0, 1.05]);
          }else{
            const d=dislocationState(state),y=anim.slipY+.38;
            if(anim.lastProgress!==p){
              const curve=new T.CatmullRomCurve3(d.path.map(v=>new T.Vector3(v[0],y,v[1])));
              anim.dislTube.geometry.dispose();
              anim.dislTube.geometry=new T.TubeGeometry(curve,112,.055,8,false);
              anim.lastProgress=p
            }
            anim.loopL.visible=anim.loopR.visible=d.bypass;
          
          }
        },
        anchors() {
          if (!anim.isOrowan) {
            return {
              lattice: [-2.2, FLOOR_Y + 0.8, 0.4],
              core: [anim.coreBar ? anim.coreBar.position.x : 0, FLOOR_Y + 1.8, 0.8],
              shear: [-2.1, FLOOR_Y + 3.0, 0]
            };
          }
          return {
            lattice: [-2.6, FLOOR_Y + 0.45, 0.9],
            precip: [-anim.pHalf, FLOOR_Y + 1.15, 0],
            core: [0, FLOOR_Y + 1.05, 0.4],
            shear: [0, FLOOR_Y + 1.05, -1.4]
          };
        }
      };
    },
    readout(state) {
      const d=dislocationState(state);
      return d.orowan?[['작용 응력',(500*d.tau).toFixed(0)+' MPa'],['우회 임계값',(500/d.gap).toFixed(0)+' MPa'],['거동',dislocationCaption(state).title]]:
        [['작용 응력',(500*d.tau).toFixed(0)+' MPa'],['오른쪽 단차',(d.fraction*.25).toFixed(3)+' nm'],['거동',dislocationCaption(state).title]]
    },
    render2D:dislocationPlot,
    info: {
      mechanism: '칼날전위는 결정 격자에 끼어든 잉여 반평면의 끝선으로, 전체 평면을 동시에 미끄러뜨리지 않고 결합을 한 줄씩 끊어 재배열하며 활주하므로 변형 응력이 매우 낮아집니다. 석출물 간격 λ가 좁으면 전위선이 장애물 사이에서 크게 휘어야 통과할 수 있어 Δτ = Gb/λ 만큼 항복강도가 증가합니다.',
      pitfall: '석출물이 무조건 많거나 클수록 좋은 것은 아닙니다. 과시효(over-aging)로 석출물이 조대화되면 같은 부피 분율에서도 입자 간격 λ가 넓어져 Δτ = Gb/λ가 오히려 감소합니다.',
      checkQ: '석출물 부피 분율이 일정할 때 입자 간격 λ가 절반으로 줄어들면 Orowan 강화량은 몇 배가 되나요?',
      checkA: 'Δτ = Gb/λ로 간격에 반비례하므로, 미세하고 균일하게 분산되어 λ가 절반이 되면 Orowan 강화량은 이론상 2배로 증가합니다.',
      assumptions: '장애물이 없는 경우에는 모든 응력에서 활주하는 예입니다. 기준 응력 500 MPa, 모재 자체의 저항 0인 단순 비교입니다. 강성 석출물과 등방성 전단계수 G = 80 GPa, 버거스 벡터 크기 b = 0.25 nm, 기준 간격 λ₀ = 40 nm를 사용했습니다.',
      refs: [
        ['Wikipedia · Dislocation', 'https://en.wikipedia.org/wiki/Dislocation'],
        ['Wikipedia · Precipitation hardening', 'https://en.wikipedia.org/wiki/Precipitation_hardening']
      ]
    }
  });

  /* =========================================================================
   * 3. fe-c-ttt-martensite — Fe–Fe₃C 평형 냉각과 급랭 BCT 마텐자이트 변태
   * ========================================================================= */

  // 서랭의 질량분율과 급랭의 체적분율은 의미가 다르다. 화면과 수치는 모두 한 상태를 참조한다.
  const steelA1 = 727, steelCe = .76;
  const steelUpper = c => c < steelCe ? 912 - 185*c/steelCe : steelA1+(c-steelCe)*420/(2.14-steelCe);
  function steelFrame(state) {
    const p=clip01(state.p), c=CAD.clamp(safe(state.params.carbon,.50),.20,1.20);
    const q=state.variantId==='quench', cool=CAD.clamp(safe(state.params.cool,q?.90:.20),.10,1);
    // van Bohemen, Mater. Sci. Technol. 28 (2012), 식 2. 나머지 합금 원소를 0으로 둔다.
    const ms=Math.round(565-600*(1-Math.exp(-.96*c)));
    const alpha=c<steelCe, eutect=Math.abs(c-steelCe)<1e-8, t0=steelUpper(c);
    const proMax=clip01(alpha?(steelCe-c)/(steelCe-.022):(c-steelCe)/(6.67-steelCe));
    const atMs=.70-.15*clip01((cool-.6)/.40);
    const start=.26-.06*clip01((cool-.10)/.45), hold=.48-.06*clip01((cool-.10)/.45);
    const finish=.86-.035*clip01((cool-.10)/.45);
    let temp,primary=0,pearl=0,mart=0,idx=0;
    if(q){
      if(p<=atMs) temp=940-(940-ms)*Math.pow(p/atMs,.88);
      else temp=ms-(ms-20)*(p-atMs)/(1-atMs);
      mart=temp<ms?-Math.expm1(-.011*(ms-temp)):0;
      idx=p<.23?0:p<atMs?1:2;
    }else{
      if(eutect)temp=CAD.lerp(940,steelA1,clip01(p/hold));
      else if(p<start)temp=CAD.lerp(940,t0,p/start);
      else temp=CAD.lerp(t0,steelA1,clip01((p-start)/(hold-start)));
      if(p>=hold)temp=steelA1-(steelA1-20)*clip01((p-finish)/(1-finish));
      if(!eutect && p>=start){
        const Ttie=Math.max(temp,steelA1);
        const gc=alpha?(912-Ttie)*steelCe/185:steelCe+(Ttie-steelA1)*(2.14-steelCe)/420;
        const ac=.022*(912-Ttie)/185;
        primary=clip01(alpha?(gc-c)/(gc-ac):(c-gc)/(6.67-gc));
      }
      if(p>=hold)primary=proMax;
      pearl=(1-proMax)*CAD.smooth(p,hold,finish);
      idx=p<start?0:p<hold?1:2;
    }
    return {p,c,q,cool,temp,ms,atMs,idx,t0,primary,pearl,mart,proMax,eutect,alpha,hold,start,finish,
      gamma:Math.max(0,1-primary-pearl-mart),proName:alpha?'초석 페라이트':'초석 시멘타이트',
      ratio:1+.045*c};
  }
  function steelCaption(state){
    const b=steelFrame(state),index=b.idx;
    let title,desc;
    if(index===0){
      title='오스테나이트';
      desc='왼쪽은 이웃한 두 FCC 셀입니다. 오른쪽 결정립 안은 모두 γ입니다.';
    }else if(b.q){
      if(index===1){
        title='급랭 중';
        desc='확산 변태를 피해 냉각합니다. '+b.ms+' °C에 이를 때까지 γ가 남습니다.';
      }else{
        title='마텐자이트 생성';
        desc='Ms 아래에서 침상 조직이 자랍니다. 왼쪽 셀은 탄소를 가둔 채 정방형으로 바뀝니다.';
      }
    }else if(index===1){
      title=b.eutect?'공석 조성':b.proName;
      desc=b.eutect?'공석강은 초석 없이 727 °C까지 오스테나이트로 남습니다.':
        (b.alpha?'밝은 페라이트':'금빛 시멘타이트')+'가 먼저 입계를 따라 자랍니다. 안쪽은 아직 γ입니다.';
    }else if(b.p<b.finish){
      title='공석 변태';
      desc='727 °C에서 남은 γ가 밝은 페라이트와 어두운 시멘타이트의 층상 조직으로 바뀝니다.';
    }else{
      title='서랭 후 조직';
      desc=b.eutect?'전체가 펄라이트입니다. 결정립마다 줄무늬 방향이 다릅니다.':b.proName+' 사이를 채운 줄무늬가 펄라이트입니다.';
    }
    return {index,title,desc};
  }
  function matText(x,y,v,c='#d5e4ef',size=11,anchor='middle'){
    return '<text x="'+x+'" y="'+y+'" font-size="'+size+'" font-weight="600" fill="'+c+'" text-anchor="'+anchor+'">'+S2.esc(String(v))+'</text>'
  }
  function steelPlot(state) {
    const b=steelFrame(state),code=b.q?'급랭':'서랭';
    const X=c=>43+c*252, Y=t=>187-142*t/1000;
    const sub=b.c.toFixed(2)+' wt%  ·  '+b.temp.toFixed(1)+' °C';
    let s=S2.axes({x:43,y:45,w:353,h:142,yLabel:'°C',
      xTicks:b.q?[[.02,'짧음'],[.52,'시간 (로그 축)'],[.97,'김']]:[[0,'0'],[.76/1.4,'0.76'],[1.20/1.4,'1.2'],[1,'wt% C']],
      yTicks:[[0,'0'],[.4,'400'],[.727,'727'],[1,'1000']]});
    let dx;
    if(!b.q){
      s+=S2.polyline([0,.76,1.4].map(c=>[X(c),Y(steelUpper(c))]),'#e2e8f0',2);
      s+=S2.polyline([[X(.022),Y(727)],[X(1.4),Y(727)]],'#6cd0ec',1.8,'4 3');
      s+=S2.polyline([[X(0),Y(912)],[X(.022),Y(727)]],'#e2e8f0',1.6);
      s+=matText(202,62,'γ','#ffbf75',14)+matText(97,42,'A₃')+matText(344,42,'Acm');
      s+=matText(134,128,'초석 α + 펄라이트','#c7f1ef')+matText(312,147,'펄라이트 + 초석 Fe₃C','#fdd78c');
      dx=X(b.c);
      s+=S2.polyline([[dx,Y(940)],[dx,Y(20)]],'#50dcca',1.4,'3 4');
      s+=S2.polyline([[dx,Y(940)],[dx,Y(b.temp)]],'#50dcca',2.9);
    }else{
      // TTT의 코는 등온 변태 회피를 설명하는 기준이다. 실측 CCT 예측선이 아니다.
      const Xq=t=>51+(1-t/940)*(125-65*b.cool);
      dx=Xq(b.temp);
      const nose=Array.from({length:51},(_,i)=>{
        const t=714-i*(714-Math.max(255,b.ms+12))/50;
        return [179+.0023*(t-544)**2,Y(t)]
      });
      s+=S2.polyline(nose,'#ffc66e',2.4);
      s+=matText(289,83,'등온 변태 시작선','#ffd28d')+matText(291,100,'TTT 개념도','#a5b8c7',10);
      s+=S2.polyline([[43,Y(b.ms)],[397,Y(b.ms)]],'#fb8792',1.7,'5 3');
      s+=matText(388,Y(b.ms)-7,'Ms '+b.ms+' °C','#ff9aa4',12,'end');
      s+=S2.polyline([[Xq(940),Y(940)],[Xq(20),Y(20)]],'#66caf4',1.5,'4 4');
      s+=S2.polyline([[Xq(940),Y(940)],[dx,Y(b.temp)]],'#66caf4',2.8);
    }
    const dy=Y(b.temp);
    s+='<circle cx="'+dx+'" cy="'+dy+'" r="4.7" fill="#ee6469" stroke="#fff" stroke-width="1.2"/>';
    const items=b.q?[['γ',b.gamma,'#df9168'],['마텐자이트',b.mart,'#8cb5e4']]:
      [['γ',b.gamma,'#df9168'],[b.eutect?'초석 없음':b.alpha?'초석 α':'초석 Fe₃C',b.primary,b.alpha?'#bde9df':'#f9cd65'],['펄라이트',b.pearl,'#9eafca']];
    let xx=26;
    for(let i=0;i<items.length;i++){
      const [name,val,color]=items[i],width=368*val;
      if(width>0)s+='<rect x="'+xx+'" y="216" width="'+width+'" height="10" fill="'+color+'"/>';
      xx+=width;
      s+=matText(26+368*(i+.5)/items.length,244,name+(b.eutect&&!b.q&&i===1?'':' '+(val*100).toFixed(1)+'%'),color,11)
    }
    s+=matText(210,261,b.q?'현재 체적분율 · 동일 온도 기준':'현재 조직의 질량분율 · 공석 변태 중 시간 확대','#8fa6ba',10);
    return S2.wrap(s,b.q?'TTT와 급랭 경로 · 개념도':'Fe–Fe₃C 상태도 · 공석 부근',sub)
  }

  // 동일 시편을 되감아도 같은 위치에 핵이 생기도록 결정립별 성장 순서와 명암을 한 번만 만든다.
  let steelSurfaceCache;
  function steelSurface(){
    if(steelSurfaceCache)return steelSurfaceCache;
    const N=360,L=N*N,edge=new Uint16Array(L),front=new Uint16Array(L),
      lath=new Uint16Array(L),layer=new Uint8Array(L),needle=new Uint8Array(L),gray=new Uint8Array(L);
    const seeds=[],hash=n=>{const r=Math.sin(n*91.718+31.04)*6241.319;return r-Math.floor(r)};
    for(let j=0;j<6;j++)for(let i=0;i<6;i++){
      const k=i+6*j,t=hash(k+30)*Math.PI;
      seeds.push([(i+.13+.74*hash(k+210))*N/6,(j+.13+.74*hash(k+100))*N/6,Math.cos(t),Math.sin(t),hash(k+44)])
    }
    const hist=new Uint32Array(4096),histM=new Uint32Array(4096),inside=[];
    for(let n=0;n<L;n++){
      const x=n%N,y=Math.floor(n/N);
      if(Math.hypot(x-N/2,y-N/2)>N/2+1)continue;
      inside.push(n);
      const nx=x+1.2*Math.sin(.081*y)+.56*Math.sin(.17*y+.13*x),ny=y+1.3*Math.cos(.073*x)+.63*Math.sin(.18*x-.16*y);
      let k=0,u=1e8,v=1e8;
      for(let j=0;j<seeds.length;j++){
        const pt=seeds[j],d=(nx-pt[0])**2+(ny-pt[1])**2;
        if(d<u){v=u;u=d;k=j}else if(d<v)v=d;
      }
      const [cx,cy,a,b,h]=seeds[k],d=Math.sqrt(v)-Math.sqrt(u),w=(x-cx)*a+(y-cy)*b,r=(x-cx)*b-(y-cy)*a;
      const jitter=hash(n+91);
      edge[n]=Math.min(4095,Math.floor(d*39));hist[edge[n]]++;
      front[n]=Math.min(4095,Math.floor(29*(Math.hypot(w+29,r-h*21)+h*32)));
      // 결정립별로 방향과 휨이 다른 페라이트·시멘타이트 층.
      const band=Math.cos((r+.035*w+1.80*Math.sin(w*.108+h)+.007*w*w)/(1.25+h*.51)+.06*jitter);
      layer[n]=Math.floor((band<-.69?52:band<-.36?121:206)+24*h+12*jitter);
      // Grain-specific sheaves of long plates. The advance coordinate includes distance from a nucleation edge.
      let best=5,tone=0;
      for(let g=0;g<2;g++){
        const U=g?w*.36+r*.93295:w,V=g?r*.36-w*.93295:r;
        const step=7.4+4.5*h,idx=Math.round(V/step),frac=V/step-idx,seed=hash(53.2*idx+g*7+11*k),sign=seed>.5?1:-1;
        const tapered=Math.abs(frac+.026*Math.sin(U*.18))+.0048*Math.abs(U);
        const val=.58*tapered+.19*clip01((sign*U+43)/87)+.51*seed+.16*g;
        if(val<best){best=val;tone=70+seed*112+g*26+(frac>0?36:0)+jitter*14}
      }
      lath[n]=Math.min(4095,Math.floor(best*3150));histM[lath[n]]++;
      needle[n]=Math.min(244,tone);
      gray[n]=d<1.55?59:143+53*h+13*jitter;
    }
    function ranks(arr,H){
      let total=0;
      for(let k=0;k<H.length;k++){const m=H[k];H[k]=Math.round(65535*(total+.5*m)/inside.length);total+=m}
      for(const n of inside)arr[n]=H[arr[n]]
    }
    ranks(edge,hist);ranks(lath,histM);
    return steelSurfaceCache={N,L,edge,front,lath,layer,needle,gray,inside:Int32Array.from(inside)}
  }
  function metallograph(){
    const {N,L,edge,front,lath,layer,needle,gray,inside}=steelSurface();
    const rgba=new Uint8Array(L*4),texture=new T.DataTexture(rgba,N,N,T.RGBAFormat);
    texture.colorSpace=T.SRGBColorSpace;
    texture.minFilter=T.LinearMipmapLinearFilter;texture.magFilter=T.LinearFilter;texture.generateMipmaps=true;
    const order=new Uint16Array(L);
    let prevC=-1,prevKey='';
    function paint(b){
      if(b.c!==prevC){
        const H=new Uint32Array(4096);
        let count=0;
        for(const i of inside)if(edge[i]>=65535*b.proMax){H[front[i]]++;count++}
        let n=0;
        for(let i=0;i<4096;i++){const v=H[i];H[i]=Math.round((n+.5*v)/Math.max(1,count)*65535);n+=v}
        for(const i of inside)order[i]=H[front[i]];
        prevC=b.c;
      }
      const key=[b.q,b.c,Math.round(b.temp),Math.round(800*b.pearl),Math.round(800*b.primary),Math.round(800*b.mart)].join('/');
      if(prevKey===key)return;
      prevKey=key;
      const heat=clip01((b.temp-225)/715),primary=b.primary*65535,pearl=b.pearl*65535/(1-b.proMax),mart=b.mart*65535;
      for(let n=0;n<inside.length;n++){
        const i=inside[n],j=i*4,z=gray[i],boundary=z<70;
        let R,G,B;
        if(mart>0&&lath[i]<mart){
          const h=needle[i]*(boundary?.62:1);R=h*.78;G=h*.94;B=h*1.12;
        }else if(primary>0&&edge[i]<primary){
          const shade=boundary?.74:1;
          R=(b.alpha?170:238)*shade+z*.08;G=(b.alpha?210:174)*shade+z*.08;B=(b.alpha?203:61)*shade+z*.08;
        }else if(pearl>0&&order[i]<=pearl){
          const h=layer[i]*(boundary?.58:1);R=h*(.96+.25*heat);G=h*(.97-.12*heat);B=h*(1.04-.43*heat);
        }else{
          R=z*(.74+.6*heat);G=z*(.64+.09*heat);B=z*(.78-.43*heat)
        }
        rgba[j]=Math.min(255,R);rgba[j+1]=Math.min(255,G);rgba[j+2]=Math.min(255,B);rgba[j+3]=255;
      }
      texture.needsUpdate=true;
    }
    return {texture,paint};
  }

  function metalLabel(width,id){
    const canvas=document.createElement('canvas');canvas.width=640;canvas.height=92;
    const ctx=canvas.getContext('2d');
    const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
    const mesh=new T.Mesh(new T.PlaneGeometry(width,width*92/640),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}));
    CAD.tag(mesh,id);let last='';
    return {mesh,map,write(text,color){
      if(last===text)return;
      last=text;ctx.clearRect(0,0,640,92);ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='700 45px "Malgun Gothic", sans-serif';
      ctx.lineWidth=8;ctx.strokeStyle='#0a1520';ctx.strokeText(text,320,46,615);ctx.fillStyle=color||'#e0ecf6';ctx.fillText(text,320,46,615);map.needsUpdate=true;
    }}
  }
  reg({
    id:'fe-c-ttt-martensite',title:'Fe–C 상태도와 급랭 조직',enTitle:'Steel microstructure during slow cooling and quenching',
    pillar:'재료·미세구조',courses:['기계재료'],unit:'10·11장 · 상태도·상변태',
    question:'탄소량이 같아도 어떤 강에는 줄무늬가, 어떤 강에는 바늘 모양이 생기는 이유는 뭘까요?',
    camera:{pos:[1.05,1.18,9.75],target:[0,-.06,0],fov:35,span:5.1},
    thumbAt:.94,hasCutaway:false,period:11.5,rebuildOnParam:false,
    variants:[
      {id:'equilibrium',label:'서랭 · 공석 변태',presetParams:{carbon:.50,cool:.20},compareLimits:{cool:[.1,.55]}},
      {id:'quench',label:'급랭 · 마텐자이트',presetParams:{carbon:.50,cool:.90},compareLimits:{cool:[.60,1]}}
    ],
    sharedParams:['carbon'],
    resolveVariant(params,idx){return Number.isFinite(params.cool)?(params.cool>=.60?1:0):idx},
    params:[
      {key:'carbon',label:'탄소 함량 · 공석 0.76',min:.20,max:1.20,step:.01,default:.50,unit:'wt%'},
      {key:'cool',label:'냉각 경로 지수 · 0.60부터 급랭 예시',min:.10,max:1,step:.05,default:.20,unit:''}
    ],
    stages:[
      {at:0,title:'고온 조직',desc:'두 FCC 셀과 고온의 오스테나이트를 봅니다.'},
      {at:.27,title:'냉각 경로',desc:'탄소 확산이 가능한지에 따라 냉각 경로가 달라집니다.'},
      {at:.70,title:'변태 조직',desc:'시편의 결을 따라 조직 변화를 확인합니다.'}
    ],
    stageAt:steelCaption,
    annotations(state){
      const p=state.p??state.progress??0;
      const b=steelFrame({...state,p});
      const cx=-1.93,cy=.15,h=.76;
      if(b.idx===0)return[
        {kind:'dim',from:[cx-.78,cy-h,.68],to:[cx-.78,cy+h,.68],label:'c/a = √2 (FCC)',color:'#38bdf8'},
        {kind:'datum',baseFrom:[.15,.13,.2],baseTo:[3.47,.13,.2],label:'오스테나이트 γ',color:'#2dd4bf'}
      ];
      if(b.idx===1)return[
        {kind:'datum',baseFrom:[cx-.9,cy,.65],baseTo:[cx+.9,cy,.65],label:b.q?'급랭 · 무확산':'서랭 · 확산 변태',color:'#2dd4bf'},
        {kind:'vector',from:[cx,cy+.65,.45],to:b.q?[cx,cy+.05,.45]:[cx+1.05,cy+.65,.45],label:b.q?'c축 수축 전단':'탄소 확산 이동',color:'#f59e0b'}
      ];
      const lbl=b.q?'침상 마텐자이트':b.eutect?'펄라이트 100%':'펄라이트+초석';
      return[
        {kind:'dim',from:[cx-.92,cy-.60,.65],to:[cx-.92,cy+.60,.65],label:b.q?'BCT c/a = '+b.ratio.toFixed(3):'BCC α 페라이트',color:'#38bdf8'},
        {kind:'pin',at:[1.81,1.72,.22],label:lbl,color:'#f97316'}
      ];
    },
    parts:[
      {id:'cell',name:'철 격자',role:'두 FCC 단위격자에서 체심정방 셀을 골라 축의 변화를 보입니다.'},
      {id:'carbon',name:'탄소 원자',role:'노란 점은 침입형 탄소 한 개의 대표 위치입니다.'},
      {id:'micro',name:'조직 단면',role:'입계에서 먼저 자라는 상과 남은 조직을 비교합니다.'},
      {id:'stage',name:'관찰 받침대',role:'격자 모형과 확대 조직을 나란히 놓습니다.'}
    ],
    mount(){
      const root=new T.Group(),structure=new T.Group(),disk=new T.Group();
      const cart=makePedestal(7.68,.18,1.72,'dark','stage');
      root.add(cart);structure.position.set(-1.93,.15,0);structure.rotation.set(.32,-.49,.02);root.add(structure);
      const a=1.52,h=a/2,fcc=makeDynMat(0xf38a45,{metalness:.28,roughness:.34}),middle=makeDynMat(0x81cffa,{metalness:.28,roughness:.3});
      const outer=new T.Group(),chosen=new T.Group();structure.add(outer,chosen);
      const frameEdges=[];
      // 두 FCC 셀의 공유면 중심과 꼭짓점·면중심을 한 번씩만 만든다.
      // x/a ∈ {−1,0,1}, y/a,z/a=±1/2. y축은 Bain 셀의 긴 축이다.
      const addAtom=(x,y,z,inner)=>{
        const atom=makeAtom(.162,inner?middle:fcc,'cell');
        atom.position.set(x,y,z);(inner?chosen:outer).add(atom);
      };
      for(const x of [-a,0,a]){
        for(const y of [-h,h])for(const z of [-h,h])addAtom(x,y,z,x===0);
        addAtom(x,0,0,x===0);
        for(const k of [-h,h]){
          frameEdges.push([[x,-h,k],[x,h,k]],[[x,k,-h],[x,k,h]]);
        }
      }
      for(const x of [-h,h])for(const d of [-h,h]){addAtom(x,d,0,true);addAtom(x,0,d,false)}
      for(const y of [-h,h])for(const z of [-h,h])frameEdges.push([[-a,y,z],[a,y,z]]);
      for(const [a0,b0] of frameEdges){const r=makeRod(a0,b0,.012,'stock');r.userData.noCollision=true;outer.add(r)}
      const square=[[h,0],[0,h],[-h,0],[0,-h]];
      const rods=new T.Group();rods.userData.noCollision=true;structure.add(rods);
      for(let i=0;i<4;i++){
        const [x,z]=square[i],[u,v]=square[(i+1)%4];
        for(const y of [-h,h])rods.add(makeRod([x,y,z],[u,y,v],.023,'machined'));
        rods.add(makeRod([x,-h,z],[x,h,z],.022,'machined'))
      }
      const carbon=makeAtom(.112,makeDynMat(0xffdc37,{emissive:0xe8930d,emissiveIntensity:.83}),'carbon');
      structure.add(carbon);
      const ped=CAD.box(2.95,.13,1.47,'die',{bevel:.035,partId:'stage'});ped.position.set(-1.93,-1.955,0);root.add(ped);
      disk.position.set(1.81,.13,0);disk.rotation.set(-.17,.07,0);root.add(disk);
      const rim=CAD.cyl(1.805,1.83,.37,'die',{radialSegs:96,partId:'stage'});rim.rotation.x=Math.PI/2;disk.add(rim);
      const edge=new T.Mesh(new T.TorusGeometry(1.748,.036,10,128),CAD.mat.steelLight);edge.position.z=.193;CAD.tag(edge,'stage');disk.add(edge);
      const micro=metallograph();
      const section=new T.Mesh(new T.CircleGeometry(1.724,128),new T.MeshBasicMaterial({map:micro.texture}));
      section.position.z=.196;CAD.tag(section,'micro');disk.add(section);
      const left=metalLabel(3.30,'cell'),right=metalLabel(3.57,'micro');
      for(const [lab,x] of [[left,-1.93],[right,1.81]]){
        lab.mesh.position.set(x,-1.77,.98);root.add(lab.mesh)
      }
      const orange=new T.Color(0xff8a42),cold=new T.Color(0x92c9df),pale=new T.Color(0xc5dedf);

      return {
        root,
        update(state){
          const b=steelFrame(state);
          // 서랭 셀은 펄라이트 속 페라이트 한 영역을, 급랭 셀은 먼저 변태하는 영역을 확대한다.
          const d=b.q?CAD.smooth(b.mart,0,.32):CAD.smooth(b.pearl/(1-b.proMax),0,.55);
          const focus=CAD.smooth(b.p,.095,b.q?.33:b.hold-.035);
          const axial=CAD.lerp(Math.SQRT2,b.q?b.ratio:1,d),s=Math.cbrt(Math.SQRT2/axial),heat=clip01((b.temp-30)/910);
          outer.visible=focus<.9999;
          for (const mesh of outer.children){if(mesh.isGroup)mesh.scale.set(1-focus,1,1-focus);else mesh.scale.setScalar(1-focus)}
          const thermal=.979+.021*heat;
          structure.scale.setScalar(thermal);rods.scale.set(s,1/(s*s),s);
          rods.visible=focus>.08;
          for(const atom of chosen.children){
            if(!atom.userData.origin)atom.userData.origin=atom.position.clone();
            const v=atom.userData.origin;
            atom.position.set(v.x*s,v.y/(s*s),v.z*s);
            atom.scale.setScalar(1+.42*focus);
          }
          fcc.color.copy(pale).lerp(orange,heat);
          middle.color.copy(fcc.color).lerp(b.q?cold:pale,d);
          carbon.position.set(b.q?0:d*1.34,h/(s*s),b.q?0:-d*.13);
          carbon.scale.setScalar(b.q?1:1-.7*d);carbon.visible=b.q||d<.98;
          micro.paint(b);
          const label=d===0?(focus<.18?'γ  ·  FCC × 2':'γ  ·  Bain 셀   c/a = √2'):d<.999?'격자 변태 중':b.q?'BCT  ·  c/a = '+b.ratio.toFixed(3):'펄라이트 속 α  ·  BCC';
          left.write(label,'#c9eee9');
          const rightName=b.q?b.mart>0?'마텐자이트':'오스테나이트':b.pearl>0?'펄라이트':b.primary>0?b.proName:'오스테나이트';
          right.write(rightName+'  ·  '+b.temp.toFixed(1)+' °C',b.temp>700?'#ffd296':'#cbeafb');

        },
        anchors(){
          const pt=carbon.getWorldPosition(new T.Vector3()).toArray();
          const mPt=section.localToWorld(new T.Vector3(0,1.68,0.01)).toArray();
          return {cell:[-2.53,.03,.41],carbon:pt,micro:mPt,stage:[3.42,-2.02,.78]};
        },
        dispose(){micro.texture.dispose();left.map.dispose();right.map.dispose()}
      }
    },
    readout(state){
      const b=steelFrame(state),pr=x=>(x*100).toFixed(1)+'%';
      return b.q?[['온도',b.temp.toFixed(1)+' °C'],['Ms 추정',b.ms+' °C'],['마텐자이트',pr(b.mart)],['오스테나이트',pr(b.gamma)]]:
        [['온도',b.temp.toFixed(1)+' °C'],['오스테나이트',pr(b.gamma)],[b.eutect?'초석':b.proName,pr(b.primary)],['펄라이트',pr(b.pearl)]]
    },
    render2D:steelPlot,
    info:{
      mechanism:'서랭하면 0.76 wt%보다 탄소가 적은 강에서는 초석 페라이트가, 많은 강에서는 초석 시멘타이트가 먼저 생깁니다. 727 °C에서 남은 오스테나이트가 층상 펄라이트로 바뀝니다. 급랭하면 탄소의 장거리 확산이 억제되고 Ms 아래에서 마텐자이트가 생깁니다.',
      pitfall:'왼쪽 청록 모서리는 처음부터 FCC 안에 잡을 수 있는 체심정방 셀입니다. c/a가 √2에서 작아지며 서랭에서는 펄라이트 속 BCC 페라이트를, 급랭에서는 탄소가 갇힌 BCT 마텐자이트를 보여 줍니다. 오른쪽은 여러 결정립을 확대한 개념도입니다.',
      checkQ:'0.50 wt% 강의 서랭 후 조직 중 펄라이트의 질량분율은 얼마일까요?',
      checkA:'(0.50 − 0.022)/(0.76 − 0.022) ≈ 64.8%입니다. 나머지 35.2%는 초석 페라이트입니다.',
      assumptions:'Fe–Fe₃C 경계는 직선 근사이며 공석점 아래에서는 조직 분율을 고정합니다. Ms는 다른 합금 성분을 0으로 둔 van Bohemen 경험식 565 − 600[1 − exp(−0.96 C)] °C로 추정하고, 그 아래 마텐자이트 체적분율은 1 − exp[−0.011(Ms − T)]로 근사합니다. 축비는 1 + 0.045 C를 사용합니다. 격자 변화는 대응 관계만 보입니다. 조직 색과 형태는 설명용입니다. 냉각 지수는 두 극단적인 경로의 예시이며 시간은 변태 부근을 늘렸습니다. 실제 연속 냉각 결과는 강종별 CCT 선도로 판단합니다.',
      refs:[
        ['Cambridge · Bain 격자 대응','https://www.phase-trans.msm.cam.ac.uk/2003/Lattices/bain.html'],
        ['Princeton · 공석 변태','https://www.princeton.edu/~maelabs/mae324/09/09mae_35.htm'],
        ['van Bohemen · Ms 경험식','https://doi.org/10.1179/1743284711Y.0000000097'],
        ['Materials · Koistinen–Marburger 식','https://www.mdpi.com/1996-1944/12/14/2327']
      ]
    }
  });

  /* =========================================================================
   * 4. tensile-necking-composites — 인장 네킹(컵앤콘) vs 섬유강화 복합재 이방성
   * ========================================================================= */
  // e is the gauge strain. Estimate the local cross-section from the post-UTS stress model.
  function metalResponse(p){
    const t=Math.min(1,p/.88), e=.28*t, peak=520, ey=320/200000;
    const engS=e<ey?200000*e:e<=.14?320+200*((e-ey)/(.14-ey))**.45:peak-110*((e-.14)/.14)**1.4;
    const trueSig=e<=.14?engS*(1+e):peak*1.14+190*(e-.14)/.14;
    const areaRatio=e<=.14?1/(1+e):engS/trueSig;
    return {e,engS,trueSig,areaRatio,broken:p>.88};
  }
  reg({
    id: 'tensile-necking-composites',
    title: '인장 네킹(컵앤콘) vs 섬유강화 복합재 이방성',
    enTitle: 'Ductile Tensile Necking vs Anisotropic Fiber Composite',
    pillar: '재료·미세구조',
    courses: ['기계재료'],
    unit: '7·13장 · 기계적 성질·복합재',
    question: '왜 연성 금속은 최대하중 이후 가운데가 잘록해지며, 탄소섬유 복합재는 섬유 각도만 틀어도 강도가 급락할까요?',
    thumbAt: 0.55,
    camera: { pos: [4.2, 2.2, 8.2], target: [0, .32, 0], fov: 36, span: 6.2, pad:1.12 },
    hasCutaway: false,
    period: 11,
    rebuildOnParam: true,
    variants: [
      { id: 'necking', label: '연성 금속 인장 네킹', hiddenParams:['theta'], presetParams: { theta: 0 } },
      { id: 'composite', label: '일방향 탄소섬유 복합재 방향성', presetParams: { theta: 30 }, stages:[
        {at:0,title:'섬유 배향',desc:'주황 화살표는 섬유 방향입니다. θ는 하중 방향과 이루는 각입니다.'},
        {at:.42,title:'하중 분담',desc:'하중축과 섬유가 어긋나면 기지에도 전단과 횡방향 응력이 생깁니다.'},
        {at:.78,title:'강도 비교',desc:'점은 선택한 초기 배향각의 예측 강도입니다. 시편 신장은 설명용으로 확대했습니다.'}
      ] }
    ],
    params: [
      { key: 'theta', label: '섬유 배향각 θ', min: 0, max: 90, step: 5, default: 30, unit: '°' }
    ],
    stages: [
      { at: 0, title: '균일 신장', desc: '초기 탄성 구간을 지나 항복하면 소성 변형과 가공경화가 나타납니다.' },
      { at: .44, title: '네킹 개시', desc: '최대하중 이후 변형이 가운데로 집중됩니다. 진응력은 좁아진 단면으로 추정합니다.' },
      { at: .881, title: '파단', desc: '두 파단면이 벌어지고 하중이 사라집니다. 선도와 응력은 파단 직전 값으로 고정합니다.' }
    ],
    parts: [
      { id: 'frame', name: '인장 시험기 프레임', role: '고정 하부 그립과 이동 크로스헤드를 지지하는 기둥' },
      { id: 'specimen', name: '인장 시편', role: '연성 금속 봉 또는 일방향 탄소섬유 복합재 시편' },
      { id: 'fibers', name: '탄소섬유 보강재', role: '하중 방향 대비 각도 θ로 배열된 고강도 섬유 다발' },
      { id: 'force', name: '인장 하중 F', role: '상부 크로스헤드가 가하는 단축 인장력' }
    ],
    annotations(state) {
      const p = state.p ?? state.progress ?? 0;
      const isComp = state.variantId === 'composite';
      const botFaceY = FLOOR_Y + 0.34 + 0.65;
      if (!isComp) {
        const q = metalResponse(p);
        const Lhalf = 1.2 * (1 + q.e);
        const sep = CAD.smooth(p, 0.88, 1) * 0.24;
        const mid = botFaceY + Lhalf;
        const rN = 0.38 * Math.sqrt(q.areaRatio);
        if (p < 0.44) return [
          { kind: 'dim', from: [0.76, botFaceY, 0.25], to: [0.76, botFaceY + 2 * Lhalf, 0.25], label: '표점 길이 L', color: '#38bdf8' },
          { kind: 'vector', from: [0, botFaceY + 2 * Lhalf + 0.65, 0.65], to: [0, botFaceY + 2 * Lhalf + 1.25, 0.65], label: '인장력 F', color: '#ef4444' }
        ];
        if (p < 0.88) return [
          { kind: 'dim', from: [-rN, mid, 0.45], to: [rN, mid, 0.45], label: '네킹 국부직경 d', color: '#38bdf8' },
          { kind: 'vector', from: [0, botFaceY + 2 * Lhalf + 0.36, 0.65], to: [0, botFaceY + 2 * Lhalf + 0.82, 0.65], label: '공칭 ' + q.engS.toFixed(0) + ' MPa', color: '#f97316' }
        ];
        return [
          { kind: 'datum', baseFrom: [-1.05, mid + sep / 2, 0.45], baseTo: [1.05, mid + sep / 2, 0.45], label: '컵앤콘 파단면', color: '#2dd4bf' },
          { kind: 'dim', from: [0.62, mid, 0.4], to: [0.62, mid + sep, 0.4], label: '파단 간격 Δ', color: '#f97316' }
        ];
      }
      const thDeg = CAD.clamp(safe(state.params.theta, 30), 0, 90);
      const th = (thDeg * Math.PI) / 180;
      const c = Math.cos(th), sn = Math.sin(th);
      const comp = (c ** 4) / 140 + (1 / 5.5 - 0.6 / 140) * sn * sn * c * c + (sn ** 4) / 10;
      const curH = 2.4 * (1 + 26 * (40 * p) * comp / 1000);
      const cy = botFaceY + curH / 2;
      const sx = 1 / Math.sqrt((c ** 4) / (1500 ** 2) + (1 / (70 ** 2) - 1 / (1500 ** 2)) * c * c * sn * sn + (sn ** 4) / (50 ** 2));
      if (p < 0.42) return [
        { kind: 'datum', baseFrom: [0, botFaceY, 0.28], baseTo: [0, botFaceY + curH, 0.28], label: '하중축 (0°)', color: '#2dd4bf' },
        { kind: 'vector', from: [0, cy, 0.25], to: [sn * 0.85, cy + c * 0.85, 0.25], label: '섬유 각 θ=' + Math.round(thDeg) + '°', color: '#f59e0b' }
      ];
      if (p < 0.78) return [
        { kind: 'vector', from: [0, botFaceY + curH + 0.36, 0.65], to: [0, botFaceY + curH + 0.82, 0.65], label: '응력 ' + (p * 40).toFixed(0) + ' MPa', color: '#ef4444' },
        { kind: 'dim', from: [0.68, botFaceY + 0.16, 0.22], to: [0.68, botFaceY + curH - 0.16, 0.22], label: '축변형 26배 확대', color: '#38bdf8' }
      ];
      return [
        { kind: 'vector', from: [0, cy, 0.25], to: [sn * 0.85, cy + c * 0.85, 0.25], label: '배향 θ=' + Math.round(thDeg) + '°', color: '#f59e0b' },
        { kind: 'pin', at: [0.54, cy + 0.12, 0.2], label: '파단 ' + sx.toFixed(0) + ' MPa', color: '#a78bfa' }
      ];
    },
    mount(ctx) {
      const root = new T.Group();
      const isComp = ctx.variantId === 'composite';
      const thetaDeg = CAD.clamp(safe(ctx.params.theta, 30), 0, 90);
      const theta = (thetaDeg * Math.PI) / 180;

      // Grounded tensile testing frame
      const base = makePedestal(4.6, 0.34, 2.8, 'dark', 'frame');
      root.add(base);
      const topY = FLOOR_Y + 0.34;

      const colH = 5.08;
      [-1.75, 1.75].forEach(cx => {
        const col = CAD.cyl(0.14, 0.14, colH, 'stock', { radialSegs: 20, partId: 'frame' });
        col.position.set(cx, topY + colH / 2, 0);
        root.add(col);
      });
      const crown = CAD.box(4.4, 0.32, 1.1, 'dark', { bevel: 0.04, partId: 'frame' });
      crown.position.set(0, topY + colH + 0.16, 0);
      // Hydraulic actuator cap on crown top and load-cell collar beneath crown (leaves >0.22 clearance above topGrip at p=1)
      const actCap = CAD.cyl(0.36, 0.44, 0.28, 'die', { radialSegs: 24, partId: 'frame' });
      actCap.position.set(0, topY + colH + 0.46, 0);
      const actCollar = CAD.tubeHollow(0.36, 0.188, 0.22, 'die', { segs: 24, partId: 'frame' });
      actCollar.position.set(0, topY + colH - 0.11, 0);
      root.add(crown, actCap, actCollar);

      const botGrip = CAD.box(1.15, 0.65, 1.0, 'die', { bevel: 0.03, partId: 'frame' });
      botGrip.position.set(0, topY + 0.325, 0);
      root.add(botGrip);

      const topGripGrp = new T.Group();
      const topGrip = CAD.box(1.15, 0.65, 1.0, 'die', { bevel: 0.03, partId: 'frame' });
      const loadRod = CAD.cyl(0.18, 0.18, 1, 'steelLight', { radialSegs: 16, partId: 'frame' });
      if (isComp) {
        // Front/back wedge clamp jaws gripping flat coupon faces cleanly outside coupon thickness (z=±0.13)
        [-0.21, 0.21].forEach(jz => {
          const jBot = CAD.box(1.06, 0.16, 0.14, 'steelLight', { bevel: 0.01, partId: 'frame' });
          jBot.position.set(0, topY + 0.65 + 0.08, jz);
          root.add(jBot);
          const jTop = CAD.box(1.06, 0.16, 0.14, 'steelLight', { bevel: 0.01, partId: 'frame' });
          jTop.position.set(0, -0.325 - 0.08, jz);
          topGripGrp.add(jTop);
        });
      } else {
        // Collet clamp collars flanking cylindrical specimen shoulders (ID 0.394 clears R=0.380 for all e>=0)
        const cBot = CAD.tubeHollow(0.49, 0.394, 0.14, 'steelLight', { segs: 28, partId: 'frame' });
        cBot.position.set(0, topY + 0.65 + 0.07, 0);
        root.add(cBot);
        const cTop = CAD.tubeHollow(0.49, 0.394, 0.14, 'steelLight', { segs: 28, partId: 'frame' });
        cTop.position.set(0, -0.325 - 0.07, 0);
        topGripGrp.add(cTop);
      }
      [-1.75, 1.75].forEach(cx => {
        const sleeve = CAD.tubeHollow(0.21, 0.152, 0.46, 'die', { segs: 24, partId: 'frame' });
        sleeve.position.set(cx, 0, 0);
        const arm = CAD.box(0.96, 0.24, 0.30, 'die', { partId: 'frame' });
        arm.position.set(Math.sign(cx) * 1.06, 0, 0);
        topGripGrp.add(sleeve, arm);
      });
      topGripGrp.add(topGrip, loadRod);
      root.add(topGripGrp);

      const fArrow = CAD.arrow3D([0, topY + 3.8, 0.72], [0, topY + 4.45, 0.72], 0xef4444, { shaftR: 0.055, headR: 0.13, headLen: 0.28, partId: 'force' });
      root.add(fArrow);

      const anim = { isComp, topY, botFaceY: topY + 0.65, topGripGrp, fArrow, specTop: null, specBot: null, neckCore: null, compGrp: null, compSplit: null, theta };

      if (!isComp) {
        // Ductile cylindrical dog-bone specimen split into lower/upper half for clean necking & cup-cone separation
        const makeHalfGeo = (neckAmt, Lhalf, isTop) => {
          const pts = [new T.Vector2(0,.09)];
          const N = 22;
          for (let i = 0; i <= N; i++) {
            const u = i / N; // 0 = neck center, 1 = grip end
            const y = isTop ? u * Lhalf : -u * Lhalf;
            const shoulder = CAD.smooth(u, .75, 1) * .14;
            const r = .38*Math.sqrt(neckAmt.uniform+(neckAmt.local-neckAmt.uniform)*Math.exp(-(u*u)/.13))+shoulder;
            pts.push(new T.Vector2(r, y));
          }
          pts.push(new T.Vector2(0.01, isTop ? Lhalf : -Lhalf));
          return new T.LatheGeometry(isTop?pts:pts.reverse(), 32);
        };
        const mSpec = makeDynMat(0xcbd5e1, { metalness: 0.62, roughness: 0.30 });
        const sTop = new T.Mesh(makeHalfGeo({uniform:1,local:1}, 1.2, true), mSpec);
        const sBot = new T.Mesh(makeHalfGeo({uniform:1,local:1}, 1.2, false), mSpec);
        CAD.tag(sTop, 'specimen'); CAD.tag(sBot, 'specimen');
        root.add(sTop,sBot);
        Object.assign(anim,{specTop:sTop,specBot:sBot,makeHalfGeo,mSpec});
      } else {
        // Composite flat coupon with embedded angled fibers inside translucent matrix
        const compGrp = new T.Group();
        const couponW = 1.08, couponH = 2.4, couponD = 0.26;
        const mtxMat = makeDynMat(0xa78bfa, { transparent: true, opacity: 0.36, depthWrite: false, roughness: 0.35 });
        const mtx = CAD.box(couponW, couponH, couponD, mtxMat, { edges: true, partId: 'specimen' });
        compGrp.add(mtx);

        // Build parallel fibers clipped nicely inside coupon bounds
        const dirX = Math.sin(theta), dirY = Math.cos(theta);
        const nFib = 9;
        for (let k = -nFib; k <= nFib; k++) {
          const off = k * 0.19;
          // Normal to fiber direction is (dirY, -dirX)
          const px = off * dirY, py = -off * dirX;
          // Clip line p + t*dir inside [-hw, hw] x [-hh, hh]
          const hw = couponW * 0.46, hh = couponH * 0.47;
          let tMin = -10, tMax = 10;
          if (Math.abs(dirX) > 1e-4) {
            const tx1 = (-hw - px) / dirX, tx2 = (hw - px) / dirX;
            tMin = Math.max(tMin, Math.min(tx1, tx2));
            tMax = Math.min(tMax, Math.max(tx1, tx2));
          } else if (Math.abs(px) > hw) continue;
          if (Math.abs(dirY) > 1e-4) {
            const ty1 = (-hh - py) / dirY, ty2 = (hh - py) / dirY;
            tMin = Math.max(tMin, Math.min(ty1, ty2));
            tMax = Math.min(tMax, Math.max(ty1, ty2));
          } else if (Math.abs(py) > hh) continue;
          if (tMax - tMin > 0.12) {
            const a = [px + tMin * dirX, py + tMin * dirY, 0];
            const b = [px + tMax * dirX, py + tMax * dirY, 0];
            compGrp.add(CAD.tag(makeRod(a, b, 0.032, 'dark'),'fibers'));
          }
        }
        // Highlight fiber angle vector indicator on front face
        const angArrow = CAD.arrow3D([0, 0, couponD / 2 + 0.05], [dirX * 0.65, dirY * 0.65, couponD / 2 + 0.05], 0xf59e0b, { shaftR: 0.025, headR: 0.07, headLen: 0.16, partId: 'fibers' });
        compGrp.add(angArrow);
        compGrp.position.y = anim.botFaceY + couponH / 2;
        root.add(compGrp);
        anim.compGrp = compGrp;
        anim.couponH = couponH;
      }

      return {
        root,
        update(state) {
          const p = safe(state.p, 0);
          if (!anim.isComp) {
            const q=metalResponse(p);
            const neckAmt={uniform:1/(1+Math.min(q.e,.14)),local:q.areaRatio};
            const sep = CAD.smooth(p,.88,1)*.24;
            const Lhalf = 1.2*(1+q.e);
            anim.specBot.geometry.dispose();
            anim.specBot.geometry = anim.makeHalfGeo(neckAmt, Lhalf, false);
            anim.specBot.position.y = anim.botFaceY + Lhalf;

            anim.specTop.geometry.dispose();
            anim.specTop.geometry = anim.makeHalfGeo(neckAmt, Lhalf, true);
            anim.specTop.position.y = anim.botFaceY + Lhalf + sep;

            anim.topGripGrp.position.y = anim.botFaceY + Lhalf * 2 + sep + 0.32;
            anim.mSpec.color.setHex(0xcbd5e1).lerp(new T.Color(0xf97316), CAD.smooth(p,.44,.88)*.22);
            CAD.updateArrow3D(anim.fArrow,[0,anim.topGripGrp.position.y+.3,.65],[0,anim.topGripGrp.position.y+.3+(q.broken?0:q.engS/800),.65]);
          } else {
            // Composite stretches much less before failure; high angle stretches less strength
            const elong = p * 0.14;
            const scaleY = 1 + elong * 0.55;
            anim.compGrp.scale.set(1 - elong * 0.12, scaleY, 1);
            const curH = anim.couponH * scaleY;
            anim.compGrp.position.y = anim.botFaceY + curH / 2;
            anim.topGripGrp.position.y = anim.botFaceY + curH + 0.32;
            CAD.updateArrow3D(anim.fArrow, [0, anim.topGripGrp.position.y + 0.35, 0.65], [0, anim.topGripGrp.position.y + 0.95, 0.65]);
          }
          const rodBot = 0.328, rodTop = (crown.position.y - 0.162) - anim.topGripGrp.position.y;
          const height = Math.max(0.08, rodTop - rodBot);
          loadRod.position.y = rodBot + height / 2;
          loadRod.scale.y = height;
        },
        anchors() {
          return {
            frame: [-1.75, 0.5, 0],
            specimen: [0.45, -0.35, 0.3],
            ...(isComp?{fibers:[.12,anim.compGrp.position.y+.2,.1]}:{}),
            ...(anim.fArrow.visible?{force:[0,anim.topGripGrp.position.y+.45,.65]}:{})
          };
        }
      };
    },
    readout(state) {
      const p = safe(state.p, 0);
      if (state.variantId === 'composite') {
        const th = (CAD.clamp(safe(state.params.theta, 30), 0, 90) * Math.PI) / 180;
        const c = Math.cos(th), s = Math.sin(th);
        const E1 = 140, E2 = 10, G12 = 5.5, nu12 = 0.30;
        const Ex = 1 / ((c ** 4) / E1 + (1 / G12 - (2 * nu12) / E1) * s * s * c * c + (s ** 4) / E2);
        const S1 = 1500, S2 = 50, S12 = 70;
        const sx = 1 / Math.sqrt((c ** 4) / (S1 * S1) + (1 / (S12 * S12) - 1 / (S1 * S1)) * c * c * s * s + (s ** 4) / (S2 * S2));
        return [
          ['유효 탄성계수 E(θ)', `${Ex.toFixed(1)} GPa`],
          ['Tsai-Hill 파단강도', `${sx.toFixed(0)} MPa`],
          ['섬유 배향각 θ', `${safe(state.params.theta, 30).toFixed(0)}°`]
        ];
      }
      const {e,engS,trueSig,broken}=metalResponse(p);
      return [
        ['공칭응력 / 변형률', engS.toFixed(0)+' MPa / '+(e*100).toFixed(2)+'%'],
        ['진응력 추정', trueSig.toFixed(0)+' MPa'],
        ['상태',broken?'파단 · 직전 값':e<.0016?'탄성 영역':e<.14?'균일 소성·가공경화':'국부 네킹 진행']
      ];
    },
    render2D(state) {
      const p = safe(state.p, 0);
      const isComp = state.variantId === 'composite';
      const thDeg = CAD.clamp(safe(state.params.theta, 30), 0, 90);
      const x0 = 54, y0 = 46, w = 336, h = 178;
      let s = '';

      if (!isComp) {
        s += S2.axes({
          x: x0, y: y0, w, h,
          xLabel: '',
          yLabel: '응력 (MPa)',
          xTicks: [[0,'0'],[.5,'0.14'],[1,'0.28']],
          yTicks: [[0, '0'], [0.5, '400'], [1, '800']]
        });
        const engPts = [], truePts = [];
        for (const t of [0,.0016/.28,...Array.from({length:100},(_,i)=>(i+1)/100)]){
          const {engS,trueSig}=metalResponse(t*.88);
          engPts.push([x0+t*w,y0+h-engS/800*h]);
          truePts.push([x0+t*w,y0+h-trueSig/800*h]);
        }
        // UTS dashed line
        s += `<line x1="${(x0 + 0.5 * w).toFixed(1)}" y1="${y0}" x2="${(x0 + 0.5 * w).toFixed(1)}" y2="${y0 + h}" stroke="#475569" stroke-dasharray="3 3"/>`;
        s += S2.polyline(truePts, '#f97316', 2.4);
        s += S2.polyline(engPts, '#2dd4bf', 2.4);

        const {e:eNow,engS:esNow,trueSig:tsNow}=metalResponse(p);
        const teNow=eNow;
        s += `<circle cx="${(x0 + (eNow / 0.28) * w).toFixed(1)}" cy="${(y0 + h - (esNow / 800) * h).toFixed(1)}" r="4.5" fill="#2dd4bf" stroke="#0b1520" stroke-width="1.3"/>`;
        s += `<circle cx="${(x0 + (teNow / 0.28) * w).toFixed(1)}" cy="${(y0 + h - (tsNow / 800) * h).toFixed(1)}" r="4.5" fill="#f97316" stroke="#0b1520" stroke-width="1.3"/>`;
        s += S2.badge(x0+86,y0+18,'진응력 추정','#f97316');
        s += S2.badge(x0+242,y0+122,'공칭응력','#2dd4bf');
        s += S2.badge(222,256,'공칭변형률 e · 점선은 최대하중 지점','#94a3b8');
        return S2.wrap(s,'공칭변형률에 따른 응력',p>.88?'파단 직전':'인장');
      } else {
        s += S2.axes({
          x: x0, y: y0, w, h,
          xLabel: '',
          yLabel: '파단강도 σx (MPa)',
          xTicks: [[0,'0°'],[1/3,'30°'],[2/3,'60°'],[1,'90°']],
          yTicks: [[0, '0'], [0.5, '750'], [1, '1500']]
        });
        const S1 = 1500, S2v = 50, S12 = 70;
        const pts = [];
        for (let i = 0; i <= 45; i++) {
          const deg = i * 2;
          const th = (deg * Math.PI) / 180;
          const c = Math.cos(th), sn = Math.sin(th);
          const sx = 1 / Math.sqrt((c ** 4) / (S1 * S1) + (1 / (S12 * S12) - 1 / (S1 * S1)) * c * c * sn * sn + (sn ** 4) / (S2v * S2v));
          pts.push([x0 + (deg / 90) * w, y0 + h - (sx / 1500) * h]);
        }
        s += S2.polyline(pts, '#a78bfa', 2.6);
        const thN = (thDeg * Math.PI) / 180;
        const c = Math.cos(thN), sn = Math.sin(thN);
        const sxN = 1 / Math.sqrt((c ** 4) / (S1 * S1) + (1 / (S12 * S12) - 1 / (S1 * S1)) * c * c * sn * sn + (sn ** 4) / (S2v * S2v));
        const cx = x0 + (thDeg / 90) * w, cy = y0 + h - (sxN / 1500) * h;
        s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="5" fill="#f59e0b" stroke="#0b1520" stroke-width="1.4"/>`;
        s += `<text x="${Math.min(350, cx + 10).toFixed(1)}" y="${Math.max(y0 + 18, cy - 8).toFixed(1)}" fill="#fde68a" font-size="10.5" font-weight="700">${sxN.toFixed(0)} MPa</text>`;
        s += S2.badge(220,258,'초기 배향각 θ · 섬유와 하중 사이의 각도','#cbd5e1');
        return S2.wrap(s, '일방향 CFRP 배향각별 강도(Tsai-Hill)', `θ=${thDeg.toFixed(0)}°`);
      }
    },
    info: {
      mechanism: '연성 금속 인장 시편은 UTS까지는 전체 길이가 균일하게 늘어나며 가공경화되지만, dσ/dε = σ(Considère 조건)에 도달하면 단면 감소가 경화를 이겨 국부 네킹이 시작됩니다. 이때 초기 단면적 기준 공칭응력은 떨어지지만 실제 단면적 기준 진응력은 계속 상승합니다. 일방향 복합재는 섬유 방향(0°)으로 극단적 강도를 내지만, 각도가 틀어지면 약한 수지 기지가 전단·인장을 부담해 급격히 약해집니다.',
      pitfall: '네킹 뒤에는 국부 단면적으로 진응력을 구합니다. 균일 변형 때의 환산식을 그대로 쓸 수 없습니다. 복합재의 방향별 강도는 별도의 파손 기준으로 구합니다.',
      checkQ: '일방향 탄소섬유 복합재가 θ = 0°에서 1500 MPa를 견디는데 θ = 30°로 비스듬히 당기면 강도가 급감하는 이유는 무엇인가요?',
      checkA: '30°에서는 섬유-수지 계면에 큰 전단응력(S₁₂ ≈ 70 MPa)과 수직응력이 걸리므로, 강한 섬유가 끊어지기 훨씬 전에 약한 기지나 계면이 먼저 파손되기 때문입니다.',
      assumptions: '탄소강 예시(E=200 GPa, 항복 320 MPa, 최대 520 MPa)에서 네킹 뒤 진응력은 예시 곡선으로 가정합니다. 복합재는 E₁=140, E₂=10, G₁₂=5.5 GPa, ν₁₂=0.3이며 강도는 각각 1500, 50, 70 MPa입니다.',
      refs: [
        ['Wikipedia · Stress–strain curve', 'https://en.wikipedia.org/wiki/Stress%E2%80%93strain_curve'],
        ['Wikipedia · Tsai–Hill criterion', 'https://en.wikipedia.org/wiki/Tsai%E2%80%93Hill_failure_criterion']
      ]
    }
  });

  /* =========================================================================
   * 5. instant-center-mechanisms — 구름 바퀴·슬라이더-크랭크의 순간회전중심(IC)
   * ========================================================================= */
  const wheelRadius=1.28,wheelTravel=5.4;
  reg({
    id: 'instant-center-mechanisms',
    title: '구름 바퀴·슬라이더-크랭크의 순간회전중심(IC)',
    enTitle: 'Instant Center of Rotation: Rolling Wheel & Slider-Crank',
    pillar: '운동·진동·로봇',
    courses: ['동역학'],
    unit: '16장 · 강체 평면운동',
    question: '병진과 회전이 동시에 일어나는 강체에서 어느 점의 속도가 0이며, 왜 피스톤 가속도는 상·하사점에서 비대칭일까요?',
    thumbAt: 0.25,
    camera: { pos: [2.8, 2.5, 9.2], target: [0.3, -0.3, 0], fov: 36, span: 6.4 },
    hasCutaway: false,
    period: 8,
    rebuildOnParam: true,
    variants: [
      { id: 'wheel', label: '순수 구름 바퀴(접점 0 · 중심 v · 정점 2v)', hiddenParams:['rl'], presetParams: { rl: 0.30 },stages:[
        {at:0,title:'바닥 접점',desc:'접점 속도는 0입니다. 이 점이 지금의 순간회전중심입니다.'},
        {at:.35,title:'중심과 정점',desc:'정점은 접점에서 중심보다 두 배 멀어 오른쪽 속도도 두 배입니다.'},
        {at:.7,title:'바퀴 둘레의 궤적',desc:'주황색 점은 바퀴가 구르면서 사이클로이드를 그립니다.'}
      ] },
      { id: 'slider', label: '슬라이더-크랭크(IC 교점과 비대칭 피스톤 가속도)', presetParams: { rl: 0.30 } }
    ],
    params: [
      { key: 'rl', label: '크랭크/커넥팅로드 비 r/ℓ', min: 0.18, max: 0.42, step: 0.02, default: 0.30, unit: '' }
    ],
    stages: [
      { at: 0.00, title: '1단계 · 순간중심 위치', desc: '속도 벡터들에 수직선을 내려 만나는 교점이 순간적으로 정지한 회전중심(IC)입니다.' },
      { at: 0.35, title: '2단계 · 속도 선형 분포', desc: '강체 위의 모든 점 속도는 IC로부터의 거리에 비례합니다(v = ω × r_IC).' },
      { at: 0.70, title: '3단계 · 비대칭 가속도', desc: '슬라이더-크랭크의 r/ℓ이 클수록 2차 고조파가 커져 상사점 가속도가 더 커집니다.' }
    ],
    parts: [
      { id: 'wheel', name: '구름 바퀴/크랭크', role: '회전하며 순간중심(IC)을 결정하는 주 구동체' },
      { id: 'rod', name: '커넥팅로드', role: '회전운동과 왕복운동을 연결하는 평면 강체' },
      { id: 'piston', name: '피스톤/레일', role: '수평 직선 경로를 따라 왕복하는 슬라이더' },
      { id: 'ic', name: '순간회전중심(IC)', role: '두 속도 수직선의 교점으로 순간 속도 0인 기준점' }
    ],
    annotations(state) {
      const p = state.p ?? state.progress ?? 0;
      const topY = FLOOR_Y + 0.28;
      if (state.variantId !== 'slider') {
        const R = wheelRadius, surfY = topY + 0.2;
        const cx = -wheelTravel / 2 + wheelTravel * p;
        if (p < 0.35) return [
          { kind: 'pin', at: [cx, surfY + 0.04, 0.32], label: 'IC · 접점 속도 0', color: '#ef4444' },
          { kind: 'datum', baseFrom: [-4.1, surfY, 0.55], baseTo: [4.1, surfY, 0.55], label: '무미끄럼 접지면', color: '#2dd4bf' }
        ];
        if (p < 0.70) return [
          { kind: 'vector', from: [cx, surfY + R, 0.38], to: [cx + 0.95, surfY + R, 0.38], label: '중심 v = ωR', color: '#2dd4bf' },
          { kind: 'vector', from: [cx, surfY + 2 * R, 0.38], to: [cx + 1.9, surfY + 2 * R, 0.38], label: '정점 2v = 2ωR', color: '#f97316' }
        ];
        return [
          { kind: 'dim', from: [cx - 0.48, surfY, 0.35], to: [cx - 0.48, surfY + 2 * R, 0.35], label: '팔길이 2R', color: '#38bdf8' },
          { kind: 'vector', from: [cx, surfY + 2 * R, 0.38], to: [cx + 1.9, surfY + 2 * R, 0.38], label: '정점 속도 2v', color: '#f97316' }
        ];
      }
      const rl = CAD.clamp(safe(state.params.rl, 0.30), 0.18, 0.42);
      const r = 0.92, L = r / rl, y0 = topY + 1.45, ox = -2.2;
      const th = p * CAD.TAU;
      const ax = ox + r * Math.cos(th), ay = y0 + r * Math.sin(th);
      const sinB = CAD.clamp(rl * Math.sin(th), -0.95, 0.95), cosB = Math.sqrt(1 - sinB * sinB);
      const bx = ax + L * cosB, beta = Math.asin(sinB);
      const vNorm = -Math.sin(th + beta) / Math.max(0.15, cosB);
      const aNorm = -(Math.cos(th) + rl * Math.cos(2 * th));
      const dx = Math.cos(th);
      let icY = y0, showIC = Math.abs(dx) > 1e-8;
      if (showIC) { icY = y0 + r * Math.sin(th) * (bx - ox) / (r * dx); if (Math.abs(icY - y0) > 2.4) showIC = false; }
      if (p < 0.35) return [
        { kind: 'datum', baseFrom: [ox - 0.4, y0, 0.35], baseTo: [bx + 0.85, y0, 0.35], label: '피스톤 왕복축', color: '#2dd4bf' },
        showIC
          ? { kind: 'pin', at: [bx, icY, 0.28], label: '로드 IC (v = 0)', color: '#ef4444' }
          : { kind: 'dim', from: [ox, y0, 0.3], to: [ax, ay, 0.3], label: '크랭크 반경 r', color: '#38bdf8' }
      ];
      if (p < 0.70) return [
        { kind: 'vector', from: [bx, y0, 0.48], to: [bx + vNorm * 0.9, y0, 0.48], label: 'v_B = ' + vNorm.toFixed(2) + ' rω', color: '#f97316' },
        { kind: 'dim', from: [ax, ay, 0.32], to: [bx, y0, 0.32], label: '로드 ℓ (r/ℓ=' + rl.toFixed(2) + ')', color: '#38bdf8' }
      ];
      return [
        { kind: 'datum', baseFrom: [bx, y0, 0.3], baseTo: [bx, showIC ? icY : y0 + 1.4, 0.3], label: '속도 수직선', color: '#38bdf8' },
        { kind: 'vector', from: [bx, y0, 0.48], to: [bx + aNorm * 0.72, y0, 0.48], label: 'a=' + aNorm.toFixed(2) + ' rω²', color: '#f97316' }
      ];
    },
    mount(ctx) {
      const root = new T.Group();
      const isSlider = ctx.variantId === 'slider';
      const rl = CAD.clamp(safe(ctx.params.rl, 0.30), 0.18, 0.42);
      const base = makePedestal(9.2, 0.28, 2.8, 'dark', 'piston');
      root.add(base);
      const topY = FLOOR_Y + 0.28;

      const anim = { isSlider, rl, topY };

      if (!isSlider) {
        const R=wheelRadius;
        // Rolling rail surface
        const rail = CAD.box(8.8, 0.2, 1.3, 'die', { bevel: 0.02, partId: 'piston' });
        rail.position.set(0, topY + 0.1, 0);
        root.add(rail);
        const surfY = topY + 0.2;

        const wGrp = new T.Group();
        const rim = CAD.tubeHollow(R, R - 0.18, 0.38, 'machined', { axis: 'z', segs: 42, partId: 'wheel' });
        const hub = CAD.cyl(0.24, 0.24, 0.44, 'brass', { axis: 'z', radialSegs: 20, partId: 'wheel' });
        wGrp.add(rim, hub);
        for (let i = 0; i < 6; i++) {
          const ang = (i * CAD.TAU) / 6;
          const spk = makeRod([0.244 * Math.cos(ang), 0.244 * Math.sin(ang), 0], [(R - 0.182) * Math.cos(ang), (R - 0.182) * Math.sin(ang), 0], 0.05, 'steelLight');
          CAD.tag(spk, 'wheel');
          wGrp.add(spk);
        }
        const marker = makeAtom(0.11, 'hot', 'wheel');
        marker.userData.noCollision = true;
        marker.position.set(0,R,.21);
        wGrp.add(marker);
        root.add(wGrp);

        // Live IC dot + radial line + v_C and v_top arrows
        const icDot = makeAtom(0.11, 'danger', 'ic');
        icDot.userData.noCollision = true;
        const vCenterArr = CAD.arrow3D([0, surfY + R, 0.35], [1.0, surfY + R, 0.35], 0x2dd4bf, { shaftR: 0.04, headR: 0.1, headLen: 0.22, partId: 'ic' });
        const vTopArr = CAD.arrow3D([0, surfY + 2 * R, 0.35], [2.0, surfY + 2 * R, 0.35], 0xf97316, { shaftR: 0.04, headR: 0.1, headLen: 0.22, partId: 'ic' });
        const icLine = makeLine([[0, surfY, 0.3], [0, surfY + 2 * R, 0.3]], 0xef4444, 0.9, true);
        // Cycloid trail line
        const cycLine = makeLine([[0, surfY, 0.25], [0.1, surfY, 0.25]], 0xf59e0b, 0.85, false);
        root.add(icDot, vCenterArr, vTopArr, icLine, cycLine);
        Object.assign(anim, { R, surfY, wGrp, icDot, vCenterArr, vTopArr, icLine, cycLine });
      } else {
        // Slider-crank on grounded bed
        const crankR = 0.92;
        const rodL = crankR / rl;
        const axisY = topY + 1.45;
        const crankX = -2.2;

        // Main bearing block at O (bored sleeve housing + lower pedestal + rear drive motor behind crank plane)
        const brgPedH = (axisY - 0.238) - topY;
        const brgO = CAD.box(0.55, brgPedH, 0.52, 'die', { bevel: 0.02, partId: 'wheel' });
        brgO.position.set(crankX, topY + brgPedH / 2, -0.42);
        const brgSleeve = CAD.tubeHollow(0.24, 0.152, 0.44, 'die', { axis: 'z', segs: 28, partId: 'wheel' });
        brgSleeve.position.set(crankX, axisY, -0.38);
        const driveMotor = CAD.cyl(0.28, 0.28, 0.42, 'dark', { axis: 'z', radialSegs: 22, partId: 'wheel' });
        driveMotor.position.set(crankX, axisY, -0.86);
        const motorFootH = (axisY - 0.278) - topY;
        const motorFoot = CAD.box(0.46, motorFootH, 0.36, 'dark', { bevel: 0.015, partId: 'wheel' });
        motorFoot.position.set(crankX, topY + motorFootH / 2, -0.86);
        const motorShaft = CAD.cyl(0.11, 0.11, 0.12, 'stock', { axis: 'z', radialSegs: 16, partId: 'wheel' });
        motorShaft.position.set(crankX, axisY, -0.62);
        root.add(brgO, brgSleeve, driveMotor, motorFoot, motorShaft);

        // Full-stroke machined C-channel linear guideway covering rl in [0.18, 0.42] (x in [-1.65, +4.55])
        const guideH = (axisY - 0.384) - topY;
        const guideBase = CAD.box(6.2, guideH, 0.50, 'die', { bevel: 0.02, partId: 'piston' });
        guideBase.position.set(1.45, topY + guideH / 2, -0.37);
        const guideBack = CAD.box(6.2, 0.94, 0.18, 'die', { bevel: 0.015, partId: 'piston' });
        guideBack.position.set(1.45, axisY + 0.08, -0.44);
        const guideTop = CAD.box(6.2, 0.12, 0.34, 'die', { bevel: 0.015, partId: 'piston' });
        guideTop.position.set(1.45, axisY + 0.49, -0.34);
        root.add(guideBase, guideBack, guideTop);

        const crankGrp = new T.Group();
        crankGrp.position.set(crankX, axisY, 0);
        const crankArm = CAD.box(crankR + 0.25, 0.24, 0.20, 'tool', { bevel: 0.02, partId: 'wheel' });
        crankArm.position.x = crankR / 2;
        const pinO = CAD.cyl(0.14, 0.14, 0.49, 'stock', { axis: 'z', partId: 'wheel' });
        pinO.position.z = -0.345;
        const pinA = CAD.cyl(0.095, 0.095, 0.25, 'brass', { axis: 'z', partId: 'wheel' });
        pinA.position.set(crankR, 0, 0.225);
        crankGrp.add(crankArm, pinO, pinA);
        root.add(crankGrp);

        const rodMesh = new T.Group();
        const rodShank = CAD.box(rodL - 0.336, 0.18, 0.16, 'machined', { bevel: 0.015, partId: 'rod' });
        const eyeL = CAD.tubeHollow(0.165, 0.106, 0.16, 'machined', { axis: 'z', segs: 24, partId: 'rod' });
        eyeL.position.x = -rodL / 2;
        const eyeR = CAD.tubeHollow(0.165, 0.106, 0.16, 'machined', { axis: 'z', segs: 24, partId: 'rod' });
        eyeR.position.x = rodL / 2;
        rodMesh.add(rodShank, eyeL, eyeR);
        CAD.tag(rodMesh, 'rod');
        const piston = CAD.box(0.88, 0.76, 0.42, 'steelLight', { bevel: 0.02, partId: 'piston' });
        const pinB = CAD.cyl(0.095, 0.095, 0.18, 'brass', { axis: 'z', partId: 'piston' });
        root.add(rodMesh, piston, pinB);

        // Translucent construction lines meeting at IC
        const rayOA = makeLine([[crankX, axisY, 0.25], [crankX, axisY + 1, 0.25]], 0x38bdf8, 0.85, true);
        const rayB = makeLine([[0, axisY, 0.25], [0, axisY + 1, 0.25]], 0x38bdf8, 0.85, true);
        const icRing = new T.Mesh(new T.TorusGeometry(0.16, 0.035, 10, 24), makeDynMat(0xef4444, { emissive: 0x7f1d1d, emissiveIntensity: 0.4 }));
        icRing.userData.noCollision = true;
        CAD.tag(icRing, 'ic');
        const vBArr = CAD.arrow3D([0, axisY, 0.45], [0.5, axisY, 0.45], 0xf97316, { shaftR: 0.038, headR: 0.09, headLen: 0.2, partId: 'piston' });
        root.add(rayOA, rayB, icRing, vBArr);
        Object.assign(anim, { crankR, rodL, axisY, crankX, crankGrp, rodMesh, piston, pinB, rayOA, rayB, icRing, vBArr });
      }

      return {
        root,
        update(state) {
          const p = safe(state.p, 0);
          if (!anim.isSlider) {
            const R = anim.R, sY = anim.surfY;
            const travel=wheelTravel;
            const cx = -travel / 2 + travel * p;
            const phi = -(cx + travel / 2) / R;
            anim.wGrp.position.set(cx, sY + R, 0);
            anim.wGrp.rotation.z = phi;
            anim.icDot.position.set(cx, sY + 0.04, 0.3);
            CAD.updateArrow3D(anim.vCenterArr, [cx, sY + R, 0.35], [cx + 0.95, sY + R, 0.35]);
            CAD.updateArrow3D(anim.vTopArr, [cx, sY + 2 * R, 0.35], [cx + 1.9, sY + 2 * R, 0.35]);
            updateLinePts(anim.icLine, [[cx, sY, 0.3], [cx, sY + 2 * R, 0.3]]);
            // Cycloid curve traced by wheel marker (starts at top, angle = phi + PI/2)
            const cPts = [];
            for (let i = 0; i <= 48; i++) {
              const u = (i / 48) * p;
              const xw = -travel / 2 + travel * u;
              const pw = -(xw + travel / 2) / R;
              const ang = pw + Math.PI / 2;
              cPts.push([xw+R*Math.cos(ang),sY+R+R*Math.sin(ang),.25]);
            }
            if (cPts.length >= 2) updateLinePts(anim.cycLine, cPts);
          } else {
            const r = anim.crankR, L = anim.rodL, y0 = anim.axisY, ox = anim.crankX;
            const th = p * CAD.TAU;
            const ax = ox + r * Math.cos(th), ay = y0 + r * Math.sin(th);
            const sinB = CAD.clamp((r / L) * Math.sin(th), -0.95, 0.95);
            const cosB = Math.sqrt(1 - sinB * sinB);
            const bx = ox + r * Math.cos(th) + L * cosB;
            const beta = -Math.asin(sinB);

            anim.crankGrp.rotation.z = th;
            anim.rodMesh.position.set((ax + bx) / 2, (ay + y0) / 2, 0.235);
            anim.rodMesh.rotation.z = beta;
            anim.piston.position.set(bx, y0, -0.10);
            anim.pinB.position.set(bx, y0, 0.226);

            // Piston velocity v_B = -r*sin(th+beta)/cos(beta) (for omega = 1)
            const vB = -(r * Math.sin(th + Math.asin(sinB))) / Math.max(0.15, cosB);
            CAD.updateArrow3D(anim.vBArr, [bx, y0, 0.45], [bx + vB * 0.95, y0, 0.45]);

            // IC intersection of line O-A and vertical line x = bx
            const dx = Math.cos(th);
            let icY = y0;
            let showIC = Math.abs(dx)>1e-8;
            if (showIC) {
              const t = (bx - ox) / (r * dx);
              icY = y0 + r * Math.sin(th) * t;
              if (Math.abs(icY-y0)>2.4) showIC=false;
            }
            if (showIC) {
              anim.icRing.visible = true;
              anim.icRing.position.set(bx, icY, 0.25);
              updateLinePts(anim.rayOA, [[ox, y0, 0.25], [bx, icY, 0.25]]);
              updateLinePts(anim.rayB, [[bx, y0, 0.25], [bx, icY, 0.25]]);
            } else {
              anim.icRing.visible = false;
              const sign=Math.abs(dx)<1e-8?Math.sign(Math.sin(th)):Math.sign(Math.tan(th));
              const dy=sign*1.4;
              updateLinePts(anim.rayOA,[[ax,ay,.25],[ax+dy*dx/Math.sin(th),ay+dy,.25]]);
              updateLinePts(anim.rayB,[[bx,y0,.25],[bx,y0+dy,.25]]);
            }
          }
        },
        anchors() {
          if (!anim.isSlider) {
            return {
              wheel:[anim.wGrp.position.x,anim.wGrp.position.y,.3],
              piston: [3.2, FLOOR_Y + 0.42, 0.55],
              ic:anim.icDot.position.toArray()
            };
          }
          return {
            wheel: [anim.crankX, anim.axisY + 0.6, 0.2],
            rod:anim.rodMesh.position.toArray(),
            piston:anim.piston.position.toArray(),
            ...(anim.icRing.visible?{ic:anim.icRing.position.toArray()}:{})
          };
        }
      };
    },
    readout(state) {
      const p = safe(state.p, 0);
      const rl = CAD.clamp(safe(state.params.rl, 0.30), 0.18, 0.42);
      if (state.variantId !== 'slider') {
        return [
          ['v_IC (접점)', '0.00 v'],
          ['v_중심 / v_정점', '1.00 v / 2.00 v'],
          ['시계 방향 회전각',(p*wheelTravel/wheelRadius*180/Math.PI).toFixed(1)+'°']
        ];
      }
      const th = p * CAD.TAU;
      const sinB = rl * Math.sin(th);
      const beta = Math.asin(CAD.clamp(sinB, -0.95, 0.95));
      const vNorm = -Math.sin(th + beta) / Math.max(0.15, Math.cos(beta));
      const aNorm = -(Math.cos(th) + rl * Math.cos(2 * th));
      const offset=.92*(Math.cos(th)+Math.cos(beta)/rl)*Math.tan(th);
      const ic=Math.abs(Math.cos(th))<1e-8?'무한원 · 순간 병진':Math.abs(Math.sin(th))<1e-8?'사점 · 피스톤 핀':Math.abs(offset)>2.4?(offset>0?'상단 밖 ↑':'하단 밖 ↓'):'두 선의 교점';
      return [
        ['로드 순간중심',ic],
        ['크랭크각 θ', `${(p * 360).toFixed(0)}°`],
        ['정규화 속도 v/(rω)', `${vNorm.toFixed(2)}`],
        ['정규화 가속도 a/(rω²)', `${aNorm.toFixed(2)} (상사점 ${(-(1 + rl)).toFixed(2)})`]
      ];
    },
    render2D(state) {
      const p = safe(state.p, 0);
      const rl = CAD.clamp(safe(state.params.rl, 0.30), 0.18, 0.42);
      let s = '';
      if (state.variantId !== 'slider') {
        // Rolling wheel linear velocity distribution triangle
        const cx = 148, cy = 152, R = 74;
        s += `<line x1="22" y1="${cy + R}" x2="398" y2="${cy + R}" stroke="#64748b" stroke-width="2"/>`;
        s += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#102030" stroke="#2dd4bf" stroke-width="2.4"/>`;
        s += `<circle cx="${cx}" cy="${cy + R}" r="4.5" fill="#ef4444"/>`;
        s += S2.badge(cx, cy + R + 16, 'IC (v = 0)', '#fca5a5');
        // Velocity triangle from IC to top
        const tipTop = cx + 140;
        s += S2.polygon([[cx, cy + R], [cx, cy - R], [tipTop, cy - R]], 'rgba(249,115,22,0.16)', '#f97316', 1.4);
        s += S2.arrow(cx, cy, cx + 70, cy, '#2dd4bf', 2.4, 'v = ωR', [0, -8]);
        s += S2.arrow(cx, cy - R, tipTop, cy - R, '#f97316', 2.4, '2v = 2ωR', [0, -8]);
        s += S2.arrow(cx, cy + R * 0.5, cx + 35, cy + R * 0.5, '#38bdf8', 1.8, '0.5v', [70, 4]);
        s += S2.arrow(cx, cy - R * 0.5, cx + 105, cy - R * 0.5, '#38bdf8', 1.8, '1.5v', [80, 4]);
        s += `<text x="300" y="152" text-anchor="middle" fill="#cbd5e1" font-size="10.5">속도는 접점(IC)으로부터</text>`
           + `<text x="300" y="168" text-anchor="middle" fill="#2dd4bf" font-size="11" font-weight="700">거리에 정확히 비례</text>`;
        return S2.wrap(s, '순수 구름 바퀴의 순간중심과 속도 분포', 'v(y) = ω·y');
      } else {
        // Piston velocity & asymmetric acceleration curves over 0..360 deg
        const x0 = 50, y0 = 46, w = 344, h = 176;
        s += S2.axes({
          x: x0, y: y0, w, h,
          xLabel: '',
          yLabel: '정규화 v, a',
          xTicks: [[0,'0°'],[.5,'180°'],[1,'360°']],
          yTicks: [[0, '-1.5'], [0.5, '0'], [1, '+1.5']]
        });
        s += `<line x1="${x0}" y1="${y0 + h / 2}" x2="${x0 + w}" y2="${y0 + h / 2}" stroke="#334155" stroke-dasharray="3 3"/>`;
        const vPts = [], aPts = [];
        for (let i = 0; i <= 72; i++) {
          const th = (i / 72) * CAD.TAU;
          const b = Math.asin(rl * Math.sin(th));
          const v = -Math.sin(th + b) / Math.cos(b);
          const a = -(Math.cos(th) + rl * Math.cos(2 * th));
          const px = x0 + (i / 72) * w;
          vPts.push([px, y0 + h / 2 - (v / 1.5) * (h / 2)]);
          aPts.push([px, y0 + h / 2 - (a / 1.5) * (h / 2)]);
        }
        s += S2.polyline(vPts, '#2dd4bf', 2.2);
        s += S2.polyline(aPts, '#f97316', 2.3);
        const curX = x0 + p * w;
        s += `<line x1="${curX.toFixed(1)}" y1="${y0}" x2="${curX.toFixed(1)}" y2="${y0 + h}" stroke="#f8fafc" stroke-width="1.3" stroke-dasharray="3 2"/>`;
        s += S2.badge(126,256,'속도 v/(rω)','#2dd4bf');
        s += S2.badge(284,256,'가속도 a/(rω²) · 근사','#f97316');
        return S2.wrap(s, '슬라이더-크랭크 피스톤 속도·가속도 곡선', `r/ℓ=${rl.toFixed(2)}`);
      }
    },
    info: {
      mechanism: '평면운동하는 강체의 임의 순간 속도는 순간회전중심(IC)을 축으로 한 순수 회전으로 해석할 수 있습니다. 미끄럼 없는 바퀴는 바닥 접점이 IC이므로 정점 속도가 중심 속도의 2배가 됩니다. 슬라이더-크랭크에서는 크랭크 연장선과 피스톤 운동 수직선이 만나는 점이 커넥팅로드의 IC입니다.',
      pitfall: 'IC는 속도 분석에서만 순간 중심이 0일 뿐, 가속도까지 0인 점은 아닙니다. 구름 바퀴 접점의 속도는 0이지만 위쪽 구심 가속도 a_IC = ω²R이 존재합니다.',
      checkQ: '크랭크/커넥팅로드 비(r/ℓ)를 키우면 상사점(θ = 0°) 피스톤 가속도 크기는 어떻게 변하나요?',
      checkA: '근사식 a ≈ −rω²(cos θ + (r/ℓ)cos 2θ)에서 θ = 0°일 때 |a| ≈ (1 + r/ℓ)rω²로 커져, 하사점(1 − r/ℓ)rω²와의 비대칭이 더 심해집니다.',
      assumptions: '등각속도 크랭크 회전과 미끄럼 없는 구름 접촉을 가정했으며, 슬라이더 가속도 곡선은 2차 고조파 근사를 표시합니다.',
      refs: [
        ['Wikipedia · Instant centre of rotation', 'https://en.wikipedia.org/wiki/Instant_centre_of_rotation'],
        ['Wikipedia · Slider-crank linkage', 'https://en.wikipedia.org/wiki/Slider-crank_linkage']
      ]
    }
  });

  /* =========================================================================
   * 6. gyroscope-coriolis-3d — 자이로스코프 세차운동과 회전판 코리올리 가속도
   * ========================================================================= */
  reg({
    id: 'gyroscope-coriolis-3d',
    title: '자이로스코프 세차운동과 회전판 코리올리 가속도',
    enTitle: 'Gyroscopic Precession & Rotating-Frame Coriolis Deflection',
    pillar: '운동·진동·로봇',
    courses: ['동역학'],
    unit: '16·19장 · 3D 회전운동',
    question: '고속 회전하는 팽이는 왜 중력 토크를 받아도 넘어지지 않고 수평으로 도는 세차운동을 할까요?',
    thumbAt: 0.35,
    camera: { pos: [5.4, 4.2, 7.6], target: [0, -.65, 0], fov: 36, span: 6.2, pad:1.17 },
    hasCutaway: false,
    period: 10,
    rebuildOnParam: false,
    variants: [
      { id: 'gyro', label: '자이로스코프 수평 세차', presetParams: { ws: 2.5, ratio: 1.0 },paramLabels:{ws:'스핀 속도비',ratio:'토크 비'} },
      { id: 'coriolis', label: '회전 원판 위의 코리올리 편향', presetParams: { ws: 2.0, ratio: 1.0 },
        paramLabels:{ws:'원판 각속도비',ratio:'관성계 이송 속력'},paramUnits:{ratio:'m/s'},
        stages:[
          {at:0,title:'중심에서 출발',desc:'물체가 관성계에서 반지름 방향으로 등속 직선 운동합니다.'},
          {at:.36,title:'원판 기준 궤적',desc:'원판이 반시계로 도는 동안 원판 위에 남는 자취는 오른쪽으로 휩니다.'},
          {at:.72,title:'편향 성분',desc:'빨간 화살표는 관성계 진행 방향에 수직인 겉보기 코리올리 가속도 성분입니다.'}
        ] }
    ],
    params: [
      { key: 'ws', label: '스핀/회전 각속도 ω_s', min: 1.0, max: 4.0, step: 0.1, default: 2.5, unit: '×ω₀' },
      { key: 'ratio', label: '토크/이송 비', min: 0.4, max: 1.8, step: 0.1, default: 1.0, unit: '' }
    ],
    stages: [
      {at:0,title:'각운동량',desc:'스핀축을 따라 각운동량이 향합니다.'},
      {at:.36,title:'중력 토크',desc:'중력에 의한 토크는 각운동량과 직교합니다.'},
      {at:.72,title:'정상 세차',desc:'같은 토크에서는 스핀이 빠를수록 세차가 느립니다.'}
    ],
    parts: [
      { id: 'pedestal', name: '회전 피벗/받침', role: '자이로 또는 회전 원판을 수직 지지하는 베어링' },
      { id: 'rotor', name: '회전자/원판', role: '각운동량 H_s를 저장하거나 회전 좌표계를 만드는 강체' },
      {id:'vecH',name:'각운동량 / 이송 속도',role:'스핀 각운동량 또는 관성계 직선 속도입니다.'},
      {id:'vecM',name:'토크 / 편향 성분',role:'중력 토크 또는 원판에서 본 겉보기 코리올리 가속도의 횡방향 성분입니다.'}
    ],
    annotations(state) {
      const p = state.p ?? state.progress ?? 0;
      const ws = CAD.clamp(safe(state.params.ws, 2.5), 1.0, 4.0);
      const ratio = CAD.clamp(safe(state.params.ratio, 1.0), 0.4, 1.8);
      const topY = FLOOR_Y + 0.28;
      if (state.variantId !== 'coriolis') {
        const pivotY = topY + 2.28;
        const omegaP = 1.4 * ratio / ws;
        const yaw = p * 10 * omegaP;
        const c = Math.cos(yaw), s = Math.sin(yaw);
        const rot = (x, y, z) => [x * c + z * s, pivotY + y, -x * s + z * c];
        const hLen = 1.65 + ws * 0.42, mLen = 0.85 + ratio * 0.65, omLen = 0.65 + Math.min(1.4, omegaP * 0.55);
        if (p < 0.36) return [
          { kind: 'vector', from: rot(0, 0, 0), to: rot(hLen, 0, 0), label: '각운동량 H_s', color: '#38bdf8' },
          { kind: 'dim', from: rot(0, -0.42, 0), to: rot(1.72, -0.42, 0), label: '모멘트 팔 L', color: '#2dd4bf' }
        ];
        if (p < 0.72) return [
          { kind: 'vector', from: rot(0, 0, 0), to: rot(0, 0, -mLen), label: '토크 M = r×mg', color: '#f59e0b' },
          { kind: 'vector', from: rot(1.72, 0, 0), to: rot(1.72, -mLen * 0.85, 0), label: '중력 mg', color: '#ef4444' }
        ];
        return [
          { kind: 'vector', from: [0, pivotY + 0.12, 0], to: [0, pivotY + 0.12 + omLen, 0], label: 'Ω_p = ' + omegaP.toFixed(2) + ' rad/s', color: '#4ade80' },
          { kind: 'datum', baseFrom: [-1.72, pivotY, 0], baseTo: [1.72, pivotY, 0], label: '수평 세차면', color: '#2dd4bf' }
        ];
      }
      const diskY = topY + 0.84, R = 2.65, rad = R * 0.9 * p;
      const acLen = CAD.clamp(0.45 + 0.32 * ws * ratio, 0.4, 1.5);
      if (p < 0.36) return [
        { kind: 'datum', baseFrom: [0, diskY + 0.16, 0], baseTo: [R * 0.92, diskY + 0.16, 0], label: '관성계 직진축', color: '#38bdf8' },
        { kind: 'vector', from: [rad, diskY + 0.34, 0], to: [rad + 0.65 * ratio, diskY + 0.34, 0], label: '이송 속도 v', color: '#4ade80' }
      ];
      if (p < 0.72) return [
        { kind: 'dim', from: [0, diskY + 0.28, -0.35], to: [Math.max(0.25, rad), diskY + 0.28, -0.35], label: '반경 r', color: '#38bdf8' },
        { kind: 'vector', from: [rad, diskY + 0.34, 0], to: [rad + 0.65 * ratio, diskY + 0.34, 0], label: 'v = ' + ratio.toFixed(1) + ' m/s', color: '#4ade80' }
      ];
      return [
        { kind: 'vector', from: [rad, diskY + 0.34, 0], to: [rad, diskY + 0.34, acLen], label: '2ωv=' + (2 * ws * 0.7 * ratio).toFixed(1) + ' m/s²', color: '#ef4444' },
        { kind: 'datum', baseFrom: [0, diskY + 0.16, 0], baseTo: [R * 0.92, diskY + 0.16, 0], label: '관성 기준선', color: '#38bdf8' }
      ];
    },
    mount(ctx) {
      const root = new T.Group();
      const isCor = ctx.variantId === 'coriolis';
      const base = makePedestal(6.4, 0.28, 6.4, 'dark', 'pedestal');
      root.add(base);
      const topY = FLOOR_Y + 0.28;
      const anim = { isCor, topY };

      if (!isCor) {
        // Vertical pivot stand
        const pivotY = topY + 2.28;
        const postH = 2.134;
        const post = CAD.cyl(0.11, 0.32, postH, 'die', { radialSegs: 24, partId: 'pedestal' });
        post.position.y = topY + postH / 2;
        const pivotBall = makeAtom(0.14, 'brass', 'pedestal');
        pivotBall.position.y = pivotY;
        root.add(post, pivotBall);

        // Precessing gimbal arm + pivot bearing socket + spinning flywheel hub collar
        const armGrp = new T.Group();
        armGrp.position.y = pivotY;
        const pivotSocket = CAD.tubeHollow(0.145, 0.084, 0.16, 'die', { axis: 'x', segs: 20, partId: 'pedestal' });
        pivotSocket.position.x = 0.16;
        const axle = CAD.cyl(0.08, 0.08, 1.54, 'stock', { axis: 'x', radialSegs: 20, partId: 'rotor' });
        axle.position.x = 0.90;
        const axleTip = CAD.cyl(0.08, 0.08, 0.56, 'stock', { axis: 'x', radialSegs: 20, partId: 'rotor' });
        axleTip.position.x = 2.075;
        const hubColL = CAD.tubeHollow(0.22, 0.088, 0.12, 'brass', { axis: 'x', segs: 24, partId: 'rotor' });
        hubColL.position.x = 1.59;
        const hubColR = CAD.tubeHollow(0.22, 0.088, 0.12, 'brass', { axis: 'x', segs: 24, partId: 'rotor' });
        hubColR.position.x = 1.85;
        const endCap = CAD.cyl(0.11, 0.11, 0.10, 'brass', { axis: 'x', radialSegs: 16, partId: 'rotor' });
        endCap.position.x = 2.38;
        // Gimbal yoke ring framing the rotor hub
        const yokeRing = CAD.tubeHollow(1.30, 1.24, 0.16, 'die', { axis: 'x', segs: 44, partId: 'rotor' });
        yokeRing.position.x = 1.72;
        armGrp.add(pivotSocket, axle, axleTip, hubColL, hubColR, endCap, yokeRing);

        const rotorGrp = new T.Group();
        rotorGrp.position.x = 1.72;
        const rim = CAD.tubeHollow(1.22, 0.94, 0.36, 'brass', { axis: 'x', segs: 40, partId: 'rotor' });
        const web = CAD.cyl(0.95, 0.95, 0.14, 'die', { axis: 'x', radialSegs: 32, partId: 'rotor' });
        const stripe = CAD.box(0.40, 2.25, 0.14, 'hot', { edges: false, partId: 'rotor' });
        stripe.userData.noCollision = true;
        rotorGrp.add(rim, web, stripe);
        armGrp.add(rotorGrp);

        // Vectors anchored to pivot & rotor center
        const hArr = CAD.arrow3D([0, 0, 0], [2.85, 0, 0], 0x38bdf8, { shaftR: 0.048, headR: 0.12, headLen: 0.28, partId: 'vecH' });
        const mArr = CAD.arrow3D([0, 0, 0], [0, 0, -1.65], 0xf59e0b, { shaftR: 0.048, headR: 0.12, headLen: 0.26, partId: 'vecM' });
        const gArr = CAD.arrow3D([1.72, 0, 0], [1.72, -1.35, 0], 0xef4444, { shaftR: 0.038, headR: 0.10, headLen: 0.22, partId: 'vecM' });
        const omArr = CAD.arrow3D([0, 0.15, 0], [0, 1.55, 0], 0x4ade80, { shaftR: 0.042, headR: 0.11, headLen: 0.24, partId: 'vecH' });
        armGrp.add(hArr, mArr, gArr, omArr);
        root.add(armGrp);

        // Horizontal circular precession guide ring
        const guide = new T.Mesh(new T.TorusGeometry(1.72, 0.025, 8, 64), makeDynMat(0x2dd4bf, { transparent: true, opacity: 0.45 }));
        guide.userData.noCollision = true;
        guide.rotation.x = Math.PI / 2; guide.position.y = pivotY;
        root.add(guide);

        Object.assign(anim, { armGrp, rotorGrp, hArr, mArr, gArr, omArr, pivotY });
      } else {
        // Rotating turntable disk
        const ped = CAD.cyl(0.65, 0.85, 0.72, 'die', { radialSegs: 28, partId: 'pedestal' });
        ped.position.y = topY + 0.36;
        root.add(ped);
        const diskY = topY + 0.84;

        const diskGrp = new T.Group();
        diskGrp.position.y = diskY;
        const R = 2.65;
        const plate = CAD.cyl(R, R, 0.24, 'stock', { radialSegs: 48, partId: 'rotor' });
        const rim = CAD.tubeHollow(R + 0.06, R - 0.08, 0.30, 'mintDark', { segs: 48, partId: 'rotor' });
        const slot = CAD.box(R * 1.9, 0.03, 0.10, 'dark', { edges: false, partId: 'rotor' });
        slot.position.set(0, 0.125, 0);
        const crossSlot = CAD.box(0.10, 0.03, R * 1.9, 'dark', { edges: false, partId: 'rotor' });
        crossSlot.position.set(0, 0.125, 0);
        diskGrp.add(plate, rim, slot, crossSlot);

        // Curved Coriolis deflection trail painted in the rotating frame
        const trail = makeLine([[0, 0.15, 0], [0.1, 0.15, 0]], 0xf97316, 0.95, false);
        diskGrp.add(trail);
        root.add(diskGrp);

        // Inertial straight reference line & sliding puck
        const inertialLine = makeLine([[0, diskY + 0.16, 0], [R * 0.92, diskY + 0.16, 0]], 0x38bdf8, 0.85, true);
        const puck = CAD.cyl(0.20, 0.22, 0.24, 'hot', { radialSegs: 20, partId: 'rotor' });
        const vArr = CAD.arrow3D([0, diskY + 0.32, 0], [0.8, diskY + 0.32, 0], 0x4ade80, { shaftR: 0.038, headR: 0.095, headLen: 0.2, partId: 'vecH' });
        const acArr = CAD.arrow3D([0, diskY + 0.32, 0], [0, diskY + 0.32, 0.8], 0xef4444, { shaftR: 0.042, headR: 0.105, headLen: 0.22, partId: 'vecM' });
        const omegaArc = CAD.arcArrow3D([0, diskY + 0.72, 0], 'y', 0.85, -.2, -2.2, 0x38bdf8, { tubeR: 0.035 });
        root.add(inertialLine, puck, vArr, acArr, omegaArc);

        Object.assign(anim, { diskGrp, R, diskY, trail, puck, vArr, acArr });
      }

      return {
        root,
        update(state) {
          const p = safe(state.p, 0);
          const ws = CAD.clamp(safe(state.params.ws, 2.5), 1.0, 4.0);
          const ratio = CAD.clamp(safe(state.params.ratio, 1.0), 0.4, 1.8);
          if (!anim.isCor) {
            // Omega_p = M / H_s proportional to ratio / ws
            const omegaP=1.4*ratio/ws;
            anim.armGrp.rotation.y=p*10*omegaP;
            anim.rotorGrp.rotation.x = p * CAD.TAU * ws * 4.0;
            const hLen = 1.65 + ws * 0.42;
            const mLen = 0.85 + ratio * 0.65;
            const omLen = 0.65 + Math.min(1.4, omegaP * 0.55);
            CAD.updateArrow3D(anim.hArr, [0, 0, 0], [hLen, 0, 0]);
            CAD.updateArrow3D(anim.mArr,[0,0,0],[0,0,-mLen]);
            CAD.updateArrow3D(anim.gArr, [1.72, 0, 0], [1.72, -mLen * 0.85, 0]);
            CAD.updateArrow3D(anim.omArr, [0, 0.12, 0], [0, 0.12 + omLen, 0]);
          } else {
            const diskAng=.7*ws*p/ratio; // 1 m inertial travel at speed ratio, seen from +Y
            anim.diskGrp.rotation.y = diskAng;
            const rMax = anim.R * 0.9;
            const rad = rMax * p;
            // Puck travels straight along inertial +X!
            anim.puck.position.set(rad, anim.diskY + 0.24, 0);
            CAD.updateArrow3D(anim.vArr,[rad,anim.diskY+.34,0],[rad+.65*ratio,anim.diskY+.34,0]);
            // Apparent transverse component of -2 Ω × v_rel, projected normal to inertial travel.
            const acLen = CAD.clamp(.45+.32*ws*ratio,.4,1.5);
            CAD.updateArrow3D(anim.acArr, [rad, anim.diskY + 0.34, 0], [rad, anim.diskY + 0.34, acLen]);

            // Rotating frame trail points (inverse-rotated into diskGrp local frame)
            const pts = [];
            for (let i = 0; i <= 40; i++) {
              const u = (i / 40) * p;
              const ru = rMax * u;
              const au=.7*ws*u/ratio;
              // Local coordinates in rotating frame: R(-au) * (ru, 0)
              pts.push([ru * Math.cos(au), 0.15, ru * Math.sin(au)]);
            }
            if (pts.length >= 2) updateLinePts(anim.trail, pts);
          }
        },
        anchors() {
          if (!anim.isCor) {
            return {
              pedestal: [0, FLOOR_Y + 1.0, 0.35],
              rotor: [1.72*Math.cos(anim.armGrp.rotation.y),anim.pivotY+1.05,-1.72*Math.sin(anim.armGrp.rotation.y)],
              vecH: [2.55*Math.cos(anim.armGrp.rotation.y),anim.pivotY,-2.55*Math.sin(anim.armGrp.rotation.y)],
              vecM: [-1.35*Math.sin(anim.armGrp.rotation.y),anim.pivotY,-1.35*Math.cos(anim.armGrp.rotation.y)]
            };
          }
          return {
            pedestal: [0, FLOOR_Y + 0.55, 0.7],
            rotor: [-1.4, anim.diskY + 0.2, 1.2],
            vecH:[anim.puck.position.x+.55,anim.diskY+.36,0],
            vecM:[anim.puck.position.x,anim.diskY+.36,.74]
          };
        }
      };
    },
    readout(state) {
      const ws = CAD.clamp(safe(state.params.ws, 2.5), 1.0, 4.0);
      const ratio = CAD.clamp(safe(state.params.ratio, 1.0), 0.4, 1.8);
      if (state.variantId === 'gyro') {
        const omegaP = (ratio / ws) * 1.4;
        return [
          ['세차 각속도 Ω = M/H_s', `${omegaP.toFixed(2)} rad/s`],
          ['스핀 속도비 ω_s', `${ws.toFixed(1)}×`],
          ['토크 M / H_s 관계', 'Ω × H_s = M (직교)']
        ];
      }
      const ac = 2 * ws * 0.7 * ratio;
      return [
        ['겉보기 횡성분 2ωv',ac.toFixed(2)+' m/s²'],
        ['원판 각속도 ω', `${(ws * 0.7).toFixed(2)} rad/s`],
        ['편향 방향', '진행 방향 우측 직교']
      ];
    },
    render2D(state) {
      const ws = CAD.clamp(safe(state.params.ws, 2.5), 1.0, 4.0);
      const ratio = CAD.clamp(safe(state.params.ratio, 1.0), 0.4, 1.8);
      const p = safe(state.p, 0);
      let s = '';
      if (state.variantId === 'gyro') {
        const ox = 86, oy = 186;
        const hLen = 180;
        const dPsi = CAD.clamp((ratio / ws) * 0.55, 0.14, 0.62);
        const hx1 = ox + hLen, hy1 = oy;
        const hx2 = ox + hLen * Math.cos(dPsi), hy2 = oy - hLen * Math.sin(dPsi);
        s += S2.arrow(ox, oy, hx1, hy1, '#38bdf8', 2.8, 'H_s(t)', [0, 18]);
        s += S2.arrow(ox, oy, hx2, hy2, '#2dd4bf', 2.8, 'H_s(t+dt)', [-22, -10]);
        s += S2.arrow(hx1, hy1, hx2, hy2, '#f59e0b', 2.6, 'dH = M dt', [36, 4]);
        s += S2.arcArrow(ox, oy, 74, 0, (dPsi * 180) / Math.PI, '#4ade80', 'dψ');
        s += S2.badge(210, 56, '상면도: 중력 토크 M이 H_s에 직교하므로 방향만 회전', '#cbd5e1');
        s += `<rect x="26" y="218" width="368" height="34" rx="7" fill="#0f2334" stroke="#f59e0b"/>`;
        s += `<text x="210" y="239" text-anchor="middle" fill="#fde68a" font-size="11.5" font-weight="700">${S2.esc(`Ω_p = M / (I_s·ω_s)  ∝  ${ratio.toFixed(1)} / ${ws.toFixed(1)} = ${(ratio / ws).toFixed(2)}`)}</text>`;
        return S2.wrap(s, '자이로스코프 각운동량 벡터 직교도', 'M = Ω × H_s');
      } else {
        const cx = 195, cy = 148, R = 96;
        s += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="#102030" stroke="#38bdf8" stroke-width="2"/>`;
        // Straight inertial path along +x
        s += S2.polyline([[cx, cy], [cx + R * 0.9, cy]], '#38bdf8', 2.0, '4 3');
        // Curved path in rotating frame
        const pts = [];
        for (let i = 0; i <= 32; i++) {
          const u = i / 32;
          const r = R * 0.88 * u;
          const a=u*.7*ws/ratio;
          pts.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]);
        }
        s += S2.polyline(pts, '#f97316', 2.6);
        const a=p*.7*ws/ratio;
        const px = cx + R * 0.88 * p, py = cy;
        s += `<circle cx="${px.toFixed(1)}" cy="${py.toFixed(1)}" r="4.5" fill="#4ade80"/>`;
        s += S2.arrow(px,py,px,py+44,'#ef4444',2.4,'횡성분',[32,4]);
        s += S2.arcArrow(cx, cy, 34, 15, 110, '#38bdf8', 'ω');
        s += S2.badge(346, 86, '관성계 직선', '#38bdf8');
        s += S2.badge(346, 108, '회전계 편향', '#f97316');
        s += `<circle cx="${cx+R*.88*p*Math.cos(a)}" cy="${cy+R*.88*p*Math.sin(a)}" fill="#f97316" r="4"/>`;
        return S2.wrap(s, '회전 원판 코리올리 편향 상면도', `ω=${(ws * 0.7).toFixed(1)} rad/s`);
      }
    },
    info: {
      mechanism:'수평 세차에서 중력 토크는 각운동량과 직교합니다. 회전 원판의 물체는 관성계에서 직진해도 원판 기준으로 휘어 보입니다. 회전계 운동방정식에 나타나는 겉보기 코리올리 가속도는 −2ω × 상대속도입니다.',
      pitfall:'관성계 가속도를 분해할 때 더하는 코리올리 항과 회전계에서 느끼는 겉보기 항은 부호가 반대입니다. 빨간 화살표는 후자의 횡방향 성분만 표시합니다.',
      checkQ: '자이로스코프의 스핀 각속도 ω_s를 2배로 높이면 정상 수평 세차 속도 Ω_p는 어떻게 변하나요?',
      checkA: '토크 M = mgL이 같을 때 Ω_p = M / (I_s ω_s)이므로, 회전자를 2배 빨리 돌리면 세차 각속도는 절반으로 느려집니다.',
      assumptions:'자이로는 장동 없는 수평 세차입니다. 원판은 반시계 회전하고 물체는 마찰 없이 관성계에서 1 m 직진합니다. 재생 시간은 정규화했으며 화살표는 방향을 강조합니다.',
      refs: [
        ['Wikipedia · Precession', 'https://en.wikipedia.org/wiki/Precession'],
        ['Wikipedia · Coriolis force', 'https://en.wikipedia.org/wiki/Coriolis_force']
      ]
    }
  });

  /* =========================================================================
   * 7. sdof-phase-isolation — 1자유도 공진·위상 반전과 진동 절연(r > √2)
   * ========================================================================= */
  // 단자유도 선형 조화응답. 입력은 F₀/k 또는 기초 변위 Y, 출력은 질량의 절대변위 X.
  function sdofResponse(r,z,base) {
    const loss=2*z*r;
    const amplitude=(base?Math.hypot(1,loss):1)/Math.hypot(1-r*r,loss);
    const lag=Math.atan2(loss,1-r*r)-(base?Math.atan(loss):0);
    return {amplitude,lag,degrees:lag*180/Math.PI};
  }
  reg({
    id: 'sdof-phase-isolation',
    title: '1자유도 공진·위상 반전과 진동 절연(r > √2)',
    enTitle: 'SDOF Resonance, Phase Inversion & Vibration Isolation',
    pillar: '운동·진동·로봇',
    courses: ['진동공학'],
    unit: '3장 · 조화가진',
    question: '주파수비가 1일 때 외력과 기초 변위에 대한 위상 지연은 어떻게 다르며, 어느 구간에서 기초 진동이 줄어들까요?',
    thumbAt: 0.25,
    camera: { pos: [4.2, 2.2, 8.6], target: [0, 0, 0], fov: 36, span: 6.2, pad:1.07 },
    hasCutaway: false,
    period: 5,
    rebuildOnParam: false,
    variants: [
      { id: 'force', label: '외력 가진(위상 0°→90°→180°)', presetParams: { r: 1.0, zeta: 0.15 } },
      { id: 'base', label: '기초 가진 진동 절연(r > √2 저감)', presetParams: { r: 2.0, zeta: 0.15 } }
    ],
    params: [
      { key: 'r', label: '주파수비 r = ω/ωₙ', min: 0.2, max: 3.0, step: 0.05, default: 1.0, unit: '' },
      { key: 'zeta', label: '감쇠비 ζ', min: 0.05, max: 0.65, step: 0.02, default: 0.15, unit: '' }
    ],
    stages: [
      { at: 0, title: '입력 영점', desc: '입력이 양의 방향으로 영점을 지납니다.' },
      { at: .125, title: '입력 최댓값', desc: '입력이 위쪽으로 최대입니다.' },
      { at: .375, title: '입력 최솟값', desc: '입력이 아래쪽으로 최대입니다.' }
    ],
    stageAt(state) {
      const {r,zeta}=state.params, base=state.variantId==='base';
      const q=sdofResponse(r,zeta,base), phase=state.p*2%1;
      const index=phase<.125?0:phase<.375?1:2;
      const title=base?(r>Math.SQRT2?'기초 진동 절연':'기초 진동 증폭'):
        (r===1?'외력과 변위의 직교':r<1?'고유진동수 아래':'고유진동수 위');
      const desc=(base?'기초 변위':'외력')+'보다 질량의 변위가 '+q.degrees.toFixed(1)+'° 늦습니다. 입력은 현재 진폭의 '+(100*Math.sin(phase*CAD.TAU)).toFixed(0)+'%입니다.';
      return {index,title,desc};
    },
    parts: [
      { id: 'frame', name: '수직 가이드 프레임', role: '질량 블록의 순수 1자유도 수직 운동 안내' },
      { id: 'spring', name: '코일 스프링 k', role: '변위에 비례하는 탄성 복원력 제공' },
      { id: 'damper', name: '점성 감쇠기 c', role: '속도에 비례해 공진 에너지를 소산하는 댐퍼' },
      { id: 'mass', name: '질량 블록 m', role: '조화 응답 x(t)로 진동하는 시스템 관성' }
    ],
    annotations(state) {
      const p = state.p ?? state.progress ?? 0;
      const r = CAD.clamp(safe(state.params.r, 1.0), 0.2, 3.0);
      const z = CAD.clamp(safe(state.params.zeta, 0.15), 0.05, 0.65);
      const isBase = state.variantId === 'base';
      const { amplitude, lag, degrees } = sdofResponse(r, z, isBase);
      const omT = p * CAD.TAU * 2.0;
      const gain = Math.min(0.25, 0.76 / amplitude);
      const yBaseOff = isBase ? gain * Math.sin(omT) : 0;
      const xVis = gain * amplitude * Math.sin(omT - lag);
      const topY = FLOOR_Y + 0.28;
      const eqMass = topY + 2.25 + 0.425;
      const eqShaker = topY + 0.48;
      if (isBase) return [
        { kind: 'datum', baseFrom: [-1.58, eqMass, 0.85], baseTo: [1.58, eqMass, 0.85], basePt: [1.5, eqMass, 0.85], currPt: [1.5, eqMass + xVis, 0.85], label: 'TR=' + amplitude.toFixed(2) + (r > Math.SQRT2 ? ' (절연)' : ' (증폭)'), color: '#2dd4bf' },
        { kind: 'datum', baseFrom: [-1.58, eqShaker, 0.92], baseTo: [1.58, eqShaker, 0.92], basePt: [-1.5, eqShaker, 0.92], currPt: [-1.5, eqShaker + yBaseOff, 0.92], label: '기초 가진 Y(t)', color: '#38bdf8' }
      ];
      return [
        { kind: 'datum', baseFrom: [-1.58, eqMass, 0.85], baseTo: [1.58, eqMass, 0.85], basePt: [1.5, eqMass, 0.85], currPt: [1.5, eqMass + xVis, 0.85], label: 'M=' + amplitude.toFixed(2) + ' · φ=' + degrees.toFixed(0) + '°', color: '#2dd4bf' },
        { kind: 'vector', from: [0, eqMass + xVis + 0.45, 0.55], to: [0, eqMass + xVis + 0.45 + Math.sin(omT) * 0.52, 0.55], label: '외력 F(t)', color: '#f97316' }
      ];
    },
    mount(ctx) {
      const root = new T.Group();
      const isBase = ctx.variantId === 'base';
      const basePlate = makePedestal(4.6, 0.28, 2.8, 'dark', 'frame');
      root.add(basePlate);
      const topY = FLOOR_Y + 0.28;

      // Twin vertical guide columns
      [-1.75, 1.75].forEach(cx => {
        const col = CAD.cyl(0.095, 0.095, 4.4, 'stock', { radialSegs: 16, partId: 'frame' });
        col.position.set(cx, topY + 2.2, 0);
        root.add(col);
      });
      const crown = CAD.box(4.1, 0.2, 0.9, 'dark', { bevel: 0.03, partId: 'frame' });
      crown.position.set(0, topY + 4.50, 0);
      root.add(crown);

      // Moving/fixed shaker base table (+ untagged linear guide sleeves riding on columns)
      const shaker = CAD.box(3.2, 0.24, 1.8, 'die', { bevel: 0.03, partId: 'frame' });
      shaker.position.y = topY + 0.48;
      const shakerGuides = new T.Group();
      [-1.75, 1.75].forEach(cx => {
        const sl = CAD.tubeHollow(0.145, 0.103, 0.22, 'die');
        sl.position.x = cx;
        shakerGuides.add(sl);
      });
      root.add(shaker, shakerGuides);

      // Mass block m (+ untagged linear guide sleeves riding on ±1.75 columns)
      const mass = CAD.box(3.15, 0.85, 1.65, 'machined', { bevel: 0.05, partId: 'mass' });
      mass.position.y = topY + 2.6;
      const massGuides = new T.Group();
      [-1.75, 1.75].forEach(cx => {
        const sl = CAD.tubeHollow(0.145, 0.103, 0.28, 'die');
        sl.position.x = cx;
        const arm = CAD.box(0.12, 0.22, 0.24, 'die');
        arm.position.x = Math.sign(cx) * 1.60;
        massGuides.add(sl, arm);
      });
      // Vertical voice-coil exciter housing & telescoping piston connecting basePlate to shaker underside
      const exciterHousing = CAD.tubeHollow(0.50, 0.23, 0.09, 'dark', { segs: 24, partId: 'frame' });
      exciterHousing.position.set(0, topY + 0.045, 0);
      const exciterRod = CAD.cyl(0.22, 0.22, 1, 'steelLight', { radialSegs: 20, partId: 'frame' });
      root.add(mass, massGuides, exciterHousing, exciterRod);

      // Parallel spring & damper connecting shaker top to mass bottom
      const spring = CAD.coilSpring({ meanRadius: 0.36, wireRadius: 0.058, coils: 5.5, length: 1.7, mat: 'tool', partId: 'spring' });
      spring.position.x = -0.68;
      root.add(spring);

      const dOuter = CAD.tubeHollow(0.24, 0.095, 0.95, 'die', { segs: 24, partId: 'damper' });
      dOuter.position.x = 0.68;
      const dRod = CAD.cyl(0.075, 0.075, 1.15, 'steelLight', { radialSegs: 14, partId: 'damper' });
      dRod.position.x = 0.68;
      root.add(dOuter, dRod);

      // Input force/base arrow and response arrow
      const fArr = CAD.arrow3D([0, topY + 3.8, 0.6], [0, topY + 3.1, 0.6], 0xf97316, { shaftR: 0.05, headR: 0.13, headLen: 0.26, partId: 'mass' });
      const bArr = CAD.arrow3D([0, topY + 0.1, 0.9], [0, topY + 0.55, 0.9], 0x38bdf8, { shaftR: 0.045, headR: 0.11, headLen: 0.22, partId: 'frame' });
      bArr.visible = isBase;
      fArr.visible = !isBase;
      root.add(fArr, bArr);

      return {
        root,
        update(state) {
          const p = safe(state.p, 0);
          const r = CAD.clamp(safe(state.params.r, 1.0), 0.2, 3.0);
          const z = CAD.clamp(safe(state.params.zeta, 0.15), 0.05, 0.65);
          const omT = p * CAD.TAU * 2.0;

          const {amplitude,lag}=sdofResponse(r,z,isBase);
          // Apply a common display gain to both displacements to preserve X/Y.
          const gain=Math.min(.25,.76/amplitude);
          const yBaseOff = isBase ? gain * Math.sin(omT) : 0;
          const xVis = gain * amplitude * Math.sin(omT - lag);

          const shakerTop = topY + 0.6 + yBaseOff;
          shaker.position.y = shakerTop - 0.12;
          shakerGuides.position.y = shaker.position.y;
          const massBot = topY + 2.25 + xVis;
          mass.position.y = massBot + 0.425;
          massGuides.position.y = mass.position.y;
          const excH = Math.max(0.08, (shakerTop - 0.24) - topY);
          exciterRod.position.y = topY + excH * 0.5;
          exciterRod.scale.y = excH;

          const span = Math.max(0.45, massBot - shakerTop);
          const spSpan = Math.max(0.32, span - 0.125);
          const spSY = spSpan / 1.7;
          spring.scale.set(1, spSY, 1);
          spring.position.y = shakerTop + 0.058 * spSY + 0.004 + spSpan * 0.5;

          dOuter.position.y = shakerTop + span * .29;
          dOuter.scale.y = span * .58 / .95;
          dRod.position.y = massBot - span * .28;
          dRod.scale.y = span * .56 / 1.15;

          if (!isBase) {
            const fVal = Math.sin(omT) * 0.65;
            CAD.updateArrow3D(fArr, [0, mass.position.y + 0.55, 0.55], [0, mass.position.y + 0.55 + fVal, 0.55]);
          } else {
            CAD.updateArrow3D(bArr, [0, shakerTop - 0.25, 0.95], [0, shakerTop - 0.25 + Math.sin(omT) * 0.55, 0.95]);
          }
        },
        anchors() {
          return {
            frame: [-1.75, 0.9, 0],
            spring: [-0.68, -0.5, 0.4],
            damper: [0.68, -0.5, 0.3],
            mass: [0.5, mass.position.y, 0.6]
          };
        }
      };
    },
    readout(state) {
      const r = CAD.clamp(safe(state.params.r, 1.0), 0.2, 3.0);
      const z = CAD.clamp(safe(state.params.zeta, 0.15), 0.05, 0.65);
      const {amplitude,degrees}=sdofResponse(r,z,state.variantId==='base');
      if (state.variantId === 'base') {
        return [
          ['전달률 TR = X/Y', amplitude.toFixed(3)+(r>Math.SQRT2?' (절연)':' (증폭)')],
          ['위상지연 φ', degrees.toFixed(1)+'°'],
          ['입력 기준', '기초 변위 · r='+r.toFixed(2)]
        ];
      }
      return [
        ['증폭률 M = X/X_st', amplitude.toFixed(3)],
        ['위상지연 φ', degrees.toFixed(1)+'°'],
        ['입력 기준', '외력 · r='+r.toFixed(2)]
      ];
    },
    render2D(state) {
      const r = CAD.clamp(safe(state.params.r, 1.0), 0.2, 3.0);
      const z = CAD.clamp(safe(state.params.zeta, 0.15), 0.05, 0.65);
      const isBase = state.variantId === 'base';
      const x0 = 52, w = 342;
      const y1 = 52, h1 = 82;
      const y2 = 166, h2 = 74;
      const rToX = rr => x0 + ((rr - 0.2) / 2.8) * w;
      let s = '';

      // Shade isolation region r > sqrt(2)
      const isoX = rToX(Math.SQRT2);
      const ceiling=Math.max(3,Math.ceil(.5/z+.25));
      if(isBase) s += `<rect x="${isoX}" y="${y1}" width="${x0+w-isoX}" height="${h1}" fill="rgba(74,222,128,0.09)"/>`;
      s += S2.axes({
        x: x0, y: y1, w, h: h1,
        xLabel: '', yLabel: isBase ? '전달률 TR' : '증폭률 M',
        xTicks: [[.8/2.8, '1'], ...(isBase?[[(Math.SQRT2-.2)/2.8,'√2']]:[]), [1,'3']],
        yTicks: [[0, '0'], ...(ceiling>6?[]:[[1/ceiling,'1']]), [1, String(ceiling)]]
      });
      // TR=1 reference line
      s += `<line x1="${x0}" y1="${y1+h1-h1/ceiling}" x2="${x0+w}" y2="${y1+h1-h1/ceiling}" stroke="#64748b" stroke-dasharray="3 3"/>`;
      if(isBase) s += `<line x1="${isoX}" y1="${y1}" x2="${isoX}" y2="${y1+h1}" stroke="#4ade80" stroke-dasharray="4 3"/>`;
      const q=sdofResponse(r,z,isBase);
      const curve=[],pCurve=[];
      for(let i=0;i<=280;i++){
        const rr=.2+i/100, sample=sdofResponse(rr,z,isBase);
        curve.push([rToX(rr),y1+h1-h1*sample.amplitude/ceiling]);
        pCurve.push([rToX(rr),y2+h2-h2*sample.degrees/180]);
      }
      s += S2.polyline(curve,'#2dd4bf',2.4);
      s += `<circle cx="${rToX(r)}" cy="${y1+h1-h1*q.amplitude/ceiling}" r="5" fill="#f97316" stroke="#fff" stroke-width="1.3"/>`;
      s += S2.badge(x0+w,y1-6,isBase?'r > √2 에서 TR < 1':'점선은 증폭률 1','#cbd5e1','end');

      // Bottom phase plot
      s += S2.axes({
        x: x0, y: y2, w, h: h2,
        xLabel: '',
        yLabel: '위상 φ (°)',
        xTicks: [[.8/2.8, 'r=1'], [1, '3']],
        yTicks: [[0, '0°'], [0.5, '90°'], [1, '180°']]
      });
      s += S2.polyline(pCurve,'#f59e0b',2.2);
      s += `<circle cx="${rToX(r)}" cy="${y2+h2-h2*q.degrees/180}" r="4.5" fill="#ef4444" stroke="#fff" stroke-width="1.2"/>`;
      s += S2.badge(x0+w-28,y2-5,(isBase?'기초 변위':'외력')+' 기준 · '+q.degrees.toFixed(1)+'°','#fde68a','end');

      return S2.wrap(s, isBase ? '기초 가진 전달률(TR)과 위상지연' : '외력 가진 증폭률(M)과 위상지연', `r=${r.toFixed(2)}, ζ=${z.toFixed(2)}`);
    },
    info: {
      mechanism: '외력에 대한 변위의 지연각은 복소수 1−r²+i2ζr의 편각입니다. 기초 가진은 분자 1+i2ζr의 편각을 여기서 뺍니다. 따라서 r=1일 때 외력 기준은 90°, 기초 기준은 90°보다 작습니다. 기초 전달률 X/Y는 r=√2에서 1입니다.',
      pitfall: '절연 영역(r > √2)에서 감쇠 ζ를 크게 키우면 오히려 기초로 전달되는 진동이 증가합니다! 감쇠는 공진점 통과(r ≈ 1) 시에는 유리하지만, 고주파 절연 영역에서는 손해가 됩니다.',
      checkQ: '방진 마운트를 설계해 장비로 들어오는 바닥 진동을 줄이려면 r = ω/ω_n은 최소 몇 이상이어야 하나요?',
      checkA: '전달률이 1보다 작아지는 조건은 r > √2 ≈ 1.414입니다. 경계에서는 진폭이 같습니다.',
      assumptions: '단자유도 선형 감쇠 진동계의 정상상태 조화응답입니다. 재생은 입력 두 주기이며, 기초와 질량의 변위에 같은 화면 배율을 적용합니다. 진폭비 축의 범위는 감쇠비에 따라 바뀝니다.',
      refs: [
        ['Wikipedia · Vibration isolation', 'https://en.wikipedia.org/wiki/Vibration_isolation'],
        ['Wikipedia · Resonance', 'https://en.wikipedia.org/wiki/Resonance']
      ]
    }
  });

  /* =========================================================================
   * 8. tuned-absorber-whirling — 2자유도 동흡진기(TMD)와 회전축 위험속도(Whirling)
   * ========================================================================= */
  // 2자유도 동흡진기 조화응답. [K − r²M + irC] X = [1,0]ᵀ, 둘째 행은 질량비로 나눈다.
  function absorberResponse(r,mu) {
    const a=1+mu-r*r, b=.03*r+mu*.016*r, c=1-r*r, d=.016*r;
    const re=a*c-b*d-mu*(1-d*d), im=a*d+b*c-2*mu*d;
    const norm=re*re+im*im;
    const divide=(x,y)=>({re:(x*re+y*im)/norm,im:(y*re-x*im)/norm,amp:Math.hypot(x,y)/Math.sqrt(norm)});
    return {main:divide(c,d),absorber:divide(1,d)};
  }
  function whirlResponse(r) {
    // Representative mode shapes. r₂/r₁ is a teaching parameter, not a universal shaft property.
    const mix=CAD.smooth(r,1.18,1.42);
    const mode=mix===0?'1차 반파':mix===1?'2차 중앙 절점':'두 모드 혼합';
    const proximity=Math.abs(r-1)<.14?'1차 근접':Math.abs(r-1.42)<.14?'2차 근접':'예시 구간 밖';
    return {mix,mode,proximity};
  }
  reg({
    id: 'tuned-absorber-whirling',
    title: '2자유도 동흡진기(TMD)와 회전축 위험속도(Whirling)',
    enTitle: '2-DOF Tuned Mass Damper & Rotor Shaft Whirling Modes',
    pillar: '운동·진동·로봇',
    courses: ['진동공학', '기계요소설계'],
    unit: '5장 · 2자유도·위험속도',
    question: '동조점에 감쇠가 있으면 주 질량도 움직일까요? 회전축의 휨 모드가 바뀌면 절점은 어디에 생길까요?',
    thumbAt: 0.25,
    camera: { pos: [4.8, 2.5, 8.8], target: [0, -.17, 0], fov: 36, span: 6.4, pad:1.06 },
    hasCutaway: false,
    period: 5,
    rebuildOnParam: true,
    variants: [
      { id: 'tmd', label: '동흡진기 · 미소 감쇠', presetParams: { rr: 1.0, mu: 0.15 } },
      { id: 'whirl', label: '편심 회전축 1·2차 휨 고유모드', presetParams: { rr: 1.0 }, hiddenParams:['mu'],
        paramLabels:{rr:'회전속도비 ω/ω₁'},
        parts:[
          {id:'main',name:'탄성 회전축',role:'중심선에서 벗어나 선회하는 축입니다.'},
          {id:'absorber',name:'편심 원판',role:'모드별 큰 변위 지점을 표시합니다.'},
          {id:'bearing',name:'양단 베어링',role:'회전축 양쪽 끝을 지지합니다.'}
        ],
        stages:[
          {at:0,title:'기준 방향',desc:'축의 초기 휨 방향입니다.'},
          {at:1/12,title:'¼회전',desc:'축의 휨 방향이 90° 돌아갑니다.'},
          {at:1/6,title:'½회전',desc:'축의 휨 방향이 뒤집힙니다.'}
        ] }
    ],
    params: [
      { key: 'rr', label: '진동수비 ω/ωₙ', min: 0.5, max: 1.5, step: 0.02, default: 1.0, unit: '' },
      { key: 'mu', label: '질량비 μ', min: 0.05, max: 0.30, step: 0.01, default: 0.15, unit: '' }
    ],
    stages: [
      { at: 0, title: '외력 영점', desc: '외력이 양의 방향으로 증가합니다.' },
      { at: .125, title: '외력 최댓값', desc: '외력이 위쪽으로 최대입니다.' },
      { at: .375, title: '외력 최솟값', desc: '외력이 아래쪽으로 최대입니다.' }
    ],
    stageAt(state) {
      const {rr,mu}=state.params;
      if(state.variantId==='whirl'){
        const {mode,proximity}=whirlResponse(rr), phase=state.p*3%1;
        return {index:phase<.25?0:phase<.5?1:2,title:mode+' · '+proximity,desc:'회전축의 휨 방향이 선회합니다. 예시 위험속도비는 1과 1.42입니다.'};
      }
      const phase=state.p*2%1, x=absorberResponse(rr,mu);
      return {index:phase<.125?0:phase<.375?1:2,title:rr===1?'동조 · 미소 감쇠':'동조점 '+(rr<1?'아래':'위'),
        desc:'주 질량의 진폭은 정적 처짐의 '+x.main.amp.toFixed(3)+'배입니다. 흡진기 감쇠가 있어 동조점에서도 변위가 남습니다.'};
    },
    annotations(state) {
      const p = state.p ?? state.progress ?? 0;
      const rr = CAD.clamp(safe(state.params.rr, 1.0), 0.5, 1.5);
      const mu = CAD.clamp(safe(state.params.mu, 0.15), 0.05, 0.30);
      const topY = FLOOR_Y + 0.28;
      if (state.variantId === 'whirl') {
        const { mode, mix } = whirlResponse(rr);
        const y0 = topY + 1.85;
        return [
          { kind: 'datum', baseFrom: [-2.8, y0, 0], baseTo: [2.8, y0, 0], label: '기준축 · ' + mode, color: '#2dd4bf' },
          mix > 0.5
            ? { kind: 'pin', at: [0, y0, 0.22], label: '2차 중앙 절점', color: '#f97316' }
            : { kind: 'dim', from: [-2.8, y0 - 0.9, 0.22], to: [2.8, y0 - 0.9, 0.22], label: '베어링 간격 L', color: '#38bdf8' }
        ];
      }
      const { main, absorber } = absorberResponse(rr, mu);
      const omT = p * CAD.TAU * 2.0;
      const relative = Math.hypot(main.re - absorber.re, main.im - absorber.im);
      const gain = Math.min(.25, .68 / main.amp, .82 / absorber.amp, .68 / Math.max(1e-12, relative));
      const x1 = gain * (main.re * Math.sin(omT) + main.im * Math.cos(omT));
      const x2 = gain * (absorber.re * Math.sin(omT) + absorber.im * Math.cos(omT));
      const eq1 = topY + 1.48 + 0.36;
      const eq2 = topY + 1.48 + 0.72 + 1.08 + 0.24;
      const halfAbs = 0.575 * (0.65 + mu * 2.2) + 0.14;
      return [
        { kind: 'datum', baseFrom: [-1.52, eq1, 0.76], baseTo: [1.52, eq1, 0.76], basePt: [1.48, eq1, 0.76], currPt: [1.48, eq1 + x1, 0.76], label: '|X₁/X_st|=' + main.amp.toFixed(3), color: '#2dd4bf' },
        { kind: 'datum', baseFrom: [-halfAbs, eq2, 0.49], baseTo: [halfAbs, eq2, 0.49], basePt: [-halfAbs, eq2, 0.49], currPt: [-halfAbs, eq2 + x2, 0.49], label: '흡진기 비 ' + absorber.amp.toFixed(2), color: '#f59e0b' }
      ];
    },
    parts: [
      { id: 'main', name: '주 질량 m / 회전축', role: '제어하려는 주 기계 질량 또는 편심 탄성 회전축' },
      { id: 'absorber', name: '동흡진기 m_a / 원판', role: '역위상으로 외력을 상쇄하는 보조 질량 또는 편심 원판' },
      { id: 'spring', name: '스프링 k / k_a', role: '고유진동수를 결정하는 탄성 지지 요소' },
      { id: 'bearing', name: '지지 프레임/베어링', role: '지면과 축을 지지하는 강성 구조체' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isWhirl = ctx.variantId === 'whirl';
      const mu = CAD.clamp(safe(ctx.params.mu, 0.15), 0.05, 0.30);
      const anim = { isWhirl, mu };

      if (!isWhirl) {
        const base = makePedestal(4.6, 0.28, 2.8, 'dark', 'bearing');
        root.add(base);
        const topY = FLOOR_Y + 0.28;

        [-1.65, 1.65].forEach(cx => {
          const col = CAD.cyl(0.085, 0.085, 4.5, 'die', { radialSegs: 14, partId: 'bearing' });
          col.position.set(cx, topY + 2.25, 0);
          root.add(col);
        });
        const topBar = CAD.box(3.65, 0.16, 0.48, 'dark', { bevel: 0.02, partId: 'bearing' });
        topBar.position.set(0, topY + 4.58, 0);
        root.add(topBar);

        const spMain = CAD.coilSpring({ meanRadius: 0.38, wireRadius: 0.06, coils: 5, length: 1.5, mat: 'tool', partId: 'spring' });
        const dMainOuter = CAD.tubeHollow(0.11, 0.055, 0.72, 'die');
        dMainOuter.position.x = 0.78;
        const dMainRod = CAD.cyl(0.045, 0.045, 0.85, 'steelLight', { radialSegs: 12 });
        dMainRod.position.x = 0.78;
        const massMain = CAD.box(2.9, 0.72, 1.5, 'machined', { bevel: 0.04, partId: 'main' });
        const mainGuides = new T.Group();
        [-1.65, 1.65].forEach(cx => {
          const sl = CAD.tubeHollow(0.135, 0.094, 0.24, 'die');
          sl.position.x = cx;
          const arm = CAD.box(0.14, 0.18, 0.22, 'die');
          arm.position.x = Math.sign(cx) * 1.51;
          mainGuides.add(sl, arm);
        });
        const spAbs = CAD.coilSpring({ meanRadius: 0.24, wireRadius: 0.042, coils: 4.5, length: 1.1, mat: 'copper', partId: 'spring' });
        const dAbsOuter = CAD.tubeHollow(0.055, 0.028, 0.48, 'die');
        dAbsOuter.position.x = 0.36;
        const dAbsRod = CAD.cyl(0.022, 0.022, 0.56, 'steelLight', { radialSegs: 10 });
        dAbsRod.position.x = 0.36;
        const absScale = 0.65 + mu * 2.2;
        const massAbs = CAD.box(1.15 * absScale, 0.48, 0.95, 'hot', { bevel: 0.04, partId: 'absorber' });
        const fArr = CAD.arrow3D([1.1, topY + 1.8, 0.85], [1.1, topY + 2.4, 0.85], 0xef4444, { shaftR: 0.045, headR: 0.11, headLen: 0.24, partId: 'main' });
        root.add(spMain, dMainOuter, dMainRod, massMain, mainGuides, spAbs, dAbsOuter, dAbsRod, massAbs, fArr);
        Object.assign(anim, { topY, spMain, dMainOuter, dMainRod, massMain, mainGuides, spAbs, dAbsOuter, dAbsRod, massAbs, fArr });
      } else {
        const bed = makePedestal(7.8, 0.28, 2.8, 'dark', 'bearing');
        root.add(bed);
        const topY = FLOOR_Y + 0.28;
        const shaftY = topY + 1.85;
        const L = 5.6;

        [-L / 2, L / 2].forEach(bx => {
          const blkH = (shaftY - 0.285) - topY;
          const blk = CAD.box(0.24, blkH, 1.25, 'die', { bevel: 0.02, partId: 'bearing' });
          blk.position.set(bx, topY + blkH / 2, 0);
          const cap = CAD.tubeHollow(0.28, 0.145, 0.16, 'stock', { axis: 'x', segs: 24, partId: 'bearing' });
          cap.position.set(bx, shaftY, 0);
          const bush = CAD.tubeHollow(0.142, 0.089, 0.16, 'dark', { axis: 'x', segs: 24, partId: 'bearing' });
          bush.position.set(bx, shaftY, 0);
          root.add(blk, cap, bush);
        });
        // Compact drive motor + coupling stub on left bearing
        const wMotor = CAD.cyl(0.30, 0.30, 0.56, 'dark', { axis: 'x', radialSegs: 22, partId: 'bearing' });
        wMotor.position.set(-L / 2 - 0.56, shaftY, 0);
        const wFootH = (shaftY - 0.298) - topY;
        const wFoot = CAD.box(0.48, wFootH, 0.54, 'dark', { bevel: 0.015, partId: 'bearing' });
        wFoot.position.set(-L / 2 - 0.56, topY + wFootH / 2, 0);
        const wCpl = CAD.cyl(0.14, 0.14, 0.22, 'brass', { axis: 'x', radialSegs: 16, partId: 'bearing' });
        wCpl.position.set(-L / 2 - 0.18, shaftY, 0);
        root.add(wMotor, wFoot, wCpl);

        // Segmented flexible shaft for crisp 1st & 2nd bending mode whirling
        const segN = 20;
        const segs = [];
        for (let i = 0; i < segN; i++) {
          const rd = makeUnitRod(0.085, 'steelLight');
          CAD.tag(rd, 'main');
          root.add(rd);
          segs.push(rd);
        }
        // Bored eccentric brass discs (1 central + 2 quarter-span subtle weights for 2nd mode)
        const dMain = CAD.tubeHollow(0.88, 0.105, 0.24, 'brass', { axis: 'x', segs: 36, partId: 'absorber' });
        const dQ1 = CAD.tubeHollow(0.62, 0.105, 0.18, 'hot', { axis: 'x', segs: 28, partId: 'absorber' });
        const dQ2 = CAD.tubeHollow(0.62, 0.105, 0.18, 'hot', { axis: 'x', segs: 28, partId: 'absorber' });
        const cl = makeLine([[-L / 2, shaftY, 0], [L / 2, shaftY, 0]], 0x38bdf8, 0.7, true);
        root.add(dMain, dQ1, dQ2, cl);
        Object.assign(anim, { L, shaftY, segN, segs, dMain, dQ1, dQ2 });
      }

      return {
        root,
        update(state) {
          const p = safe(state.p, 0);
          const rr = CAD.clamp(safe(state.params.rr, 1.0), 0.5, 1.5);
          const mu = anim.mu;
          const omT = p * CAD.TAU * 2.0;

          if (!anim.isWhirl) {
            const {main,absorber}=absorberResponse(rr,mu);
            // Common scale preserves amplitudes and phases. Limit relative travel to avoid contact.
            const relative=Math.hypot(main.re-absorber.re,main.im-absorber.im);
            const gain=Math.min(.25,.68/main.amp,.82/absorber.amp,.68/Math.max(1e-12,relative));
            const position=x=>gain*(x.re*Math.sin(omT)+x.im*Math.cos(omT));
            const x1=position(main), x2=position(absorber);

            const m1Bot = anim.topY + 1.48 + x1;
            const m1Top = m1Bot + 0.72;
            anim.massMain.position.y = m1Bot + 0.36;
            anim.mainGuides.position.y = anim.massMain.position.y;
            const sp1H = Math.max(0.4, m1Bot - anim.topY);
            anim.spMain.position.y = anim.topY + sp1H / 2;
            anim.spMain.scale.set(1, sp1H / 1.5, 1);
            anim.dMainOuter.position.y = anim.topY + sp1H * 0.29;
            anim.dMainOuter.scale.y = sp1H * 0.58 / 0.72;
            anim.dMainRod.position.y = m1Bot - sp1H * 0.28;
            anim.dMainRod.scale.y = sp1H * 0.56 / 0.85;

            const m2Bot = anim.topY + 1.48 + .72 + 1.08 + x2;
            anim.massAbs.position.y = m2Bot + 0.24;
            const sp2H = Math.max(0.32, m2Bot - m1Top);
            anim.spAbs.position.y = m1Top + sp2H / 2;
            anim.spAbs.scale.set(1, sp2H / 1.1, 1);
            anim.dAbsOuter.position.y = m1Top + sp2H * 0.29;
            anim.dAbsOuter.scale.y = sp2H * 0.58 / 0.48;
            anim.dAbsRod.position.y = m2Bot - sp2H * 0.28;
            anim.dAbsRod.scale.y = sp2H * 0.56 / 0.56;

            CAD.updateArrow3D(anim.fArr, [1.1, m1Bot + 0.36, 0.85], [1.1, m1Bot + 0.36 + Math.sin(omT) * 0.65, 0.85]);
          } else {
            const L = anim.L, y0 = anim.shaftY, N = anim.segN;
            // Smoothly blend 1st mode (half sine) to 2nd mode (full sine) above rr = 1.25
            const m2W = whirlResponse(rr).mix;
            const m1W = 1 - m2W;
            const amp1 = Math.min(0.85, 0.22 + 0.62 * Math.exp(-Math.pow((rr - 1.0) / 0.18, 2)));
            const amp2 = Math.min(0.72, 0.25 + 0.45 * Math.exp(-Math.pow((rr - 1.42) / 0.18, 2)));
            const spin = p * CAD.TAU * 3.0;
            const defl = u => (m1W * amp1 * Math.sin(Math.PI * u) + m2W * amp2 * Math.sin(2 * Math.PI * u));

            for (let i = 0; i < N; i++) {
              const u0 = i / N, u1 = (i + 1) / N;
              const x0 = -L / 2 + u0 * L, x1 = -L / 2 + u1 * L;
              const d0 = defl(u0), d1 = defl(u1);
              updateRod(anim.segs[i],
                [x0, y0 + d0 * Math.cos(spin), d0 * Math.sin(spin)],
                [x1, y0 + d1 * Math.cos(spin), d1 * Math.sin(spin)]);
            }
            const placeDisc = (d, u) => {
              const dd = defl(u);
              d.position.set(-L / 2 + u * L, y0 + dd * Math.cos(spin), dd * Math.sin(spin));
              d.rotation.x = spin;
            };
            placeDisc(anim.dMain, 0.5);
            placeDisc(anim.dQ1, 0.25);
            placeDisc(anim.dQ2, 0.75);
            anim.dMain.visible = m1W > 0.25;
            anim.dQ1.visible = m2W > 0.12;
            anim.dQ2.visible = m2W > 0.12;
          }
        },
        anchors() {
          if (!anim.isWhirl) {
            return {
              bearing: [-1.65, FLOOR_Y + 1.0, 0],
              spring: [-0.45, FLOOR_Y + 0.9, 0.25],
              main: [0.8, anim.massMain.position.y, 0.5],
              absorber: [0.3, anim.massAbs.position.y, 0.4]
            };
          }
          return {
            bearing: [-2.8, FLOOR_Y + 1.0, 0.4],
            main: anim.segs[4].position.toArray(),
            absorber: (anim.dMain.visible?anim.dMain:anim.dQ1).position.toArray()
          };
        }
      };
    },
    readout(state) {
      const rr = CAD.clamp(safe(state.params.rr, 1.0), 0.5, 1.5);
      const mu = CAD.clamp(safe(state.params.mu, 0.15), 0.05, 0.30);
      const w1 = Math.sqrt((2 + mu - Math.sqrt(mu * mu + 4 * mu)) / 2);
      const w2 = Math.sqrt((2 + mu + Math.sqrt(mu * mu + 4 * mu)) / 2);
      if (state.variantId === 'whirl') {
        const {mode,proximity}=whirlResponse(rr);
        return [
          ['회전속도비 ω/ω₁', rr.toFixed(2)],
          ['예시 형상', mode],
          ['위험속도 예시', proximity]
        ];
      }
      const x=absorberResponse(rr,mu);
      return [
        ['주 질량 |X₁/X_st|', x.main.amp.toFixed(3)],
        ['보조 질량 진폭비', x.absorber.amp.toFixed(3)],
        ['비감쇠 고유진동수비', w1.toFixed(3)+' · '+w2.toFixed(3)]
      ];
    },
    render2D(state) {
      const rr = CAD.clamp(safe(state.params.rr, 1.0), 0.5, 1.5);
      const mu = CAD.clamp(safe(state.params.mu, 0.15), 0.05, 0.30);
      const x0 = 52, y0 = 46, w = 342, h = 176;
      let s = '';
      if (state.variantId !== 'whirl') {
        const yMag=x=>y0+h-h*(Math.log10(x)+2)/4;
        s += S2.axes({
          x: x0, y: y0, w, h,
          xLabel: '',
          yLabel: '주 질량 진폭비 · 로그 눈금',
          xTicks: [[0,'0.5'],[.5,'1.0'],[1,'1.5']],
          yTicks: [[0,'0.01'],[.25,'0.1'],[.5,'1'],[.75,'10'],[1,'100']]
        });
        const pts = [];
        for (let i = 0; i <= 400; i++) {
          const r=.5+i/400;
          pts.push([x0+i/400*w,yMag(absorberResponse(r,mu).main.amp)]);
        }
        s += S2.polyline(pts, '#2dd4bf', 2.4);
        const cx = x0 + ((rr - 0.5) / 1.0) * w;
        const mNow = absorberResponse(rr,mu).main.amp;
        s += `<circle cx="${cx.toFixed(1)}" cy="${yMag(mNow)}" r="5" fill="#f97316" stroke="#fff" stroke-width="1.3"/>`;
        s += S2.badge(x0+w,y0-6,'현재 '+mNow.toFixed(3)+' 배','#fde68a','end');
        s += S2.badge(222,258,'진동수비 r · 미소 감쇠로 동조점에서도 진폭이 남습니다.','#cbd5e1');
        return S2.wrap(s, '동흡진기 · 주 질량의 주파수 응답', `μ=${mu.toFixed(2)} · r=${rr.toFixed(2)}`);
      } else {
        // 1st and 2nd bending mode shapes
        const mx0 = 42, mw = 336;
        s += `<rect x="20" y="42" width="380" height="100" rx="8" fill="#102030" stroke="#233c54"/>`;
        s += `<line x1="${mx0}" y1="92" x2="${mx0 + mw}" y2="92" stroke="#475569" stroke-dasharray="3 3"/>`;
        const m1 = [], m2 = [];
        for (let i = 0; i <= 40; i++) {
          const u = i / 40;
          m1.push([mx0 + u * mw, 92 - 32 * Math.sin(Math.PI * u)]);
          m2.push([mx0 + u * mw, 92 - 28 * Math.sin(2 * Math.PI * u)]);
        }
        const {mix}=whirlResponse(rr);
        s += S2.polyline(m1,'#2dd4bf',2.8-1.4*mix);
        s += S2.polyline(m2,'#f97316',1.4+1.4*mix,'6 3');
        s += S2.badge(96,55,'1차 반파','#2dd4bf');
        s += S2.badge(312,55,'2차 중앙 절점','#f97316');

        // Bottom Jeffcott whirl response amplitude
        const jy = 166, jh = 74;
        s += S2.axes({
          x: x0, y: jy, w, h: jh,
          xLabel: '', yLabel: '1차 모드만의 진폭/편심비',
          xTicks: [[0, '0.5'], [0.5, '1.0'], [1, '1.5']],
          yTicks: [[0, '0'], [.2, '1'], [1, '5']]
        });
        const jPts = [];
        for (let i = 0; i <= 60; i++) {
          const r = 0.5 + (i / 60) * 1.0;
          const v=r*r/Math.hypot(1-r*r,.22*r);
          jPts.push([x0+i/60*w,jy+jh-v/5*jh]);
        }
        s += S2.polyline(jPts, '#eab308', 2.4);
        const curX = x0 + ((rr - 0.5) / 1.0) * w;
        const curV=rr*rr/Math.hypot(1-rr*rr,.22*rr);
        s += `<circle cx="${curX}" cy="${jy+jh-curV/5*jh}" r="4.5" fill="#ef4444" stroke="#fff" stroke-width="1.2"/>`;
        s += S2.badge(x0+w,jy-6,'회전속도비 ω/ω₁','#cbd5e1','end');
        return S2.wrap(s,'회전축 휨 모드와 1차 불평형 응답', 'ω/ω₁='+rr.toFixed(2));
      }
    },
    info: {
      mechanism: '동흡진기의 고유진동수를 외력의 진동수에 맞추면 보조 질량이 외력에 맞서는 힘을 냅니다. 비감쇠 이론에서는 주 질량이 멈춥니다. 여기서는 흡진기의 감쇠로 진폭이 조금 남습니다. 회전축에서는 휨 고유진동수 부근에서 큰 진동이 생길 수 있습니다.',
      pitfall: '비감쇠 동흡진기는 정확히 동조된 단일 주파수에서는 완벽하지만, 양옆에 두 개의 새로운 공진봉(ω₁, ω₂)이 생깁니다. 운전 속도가 변동하는 기계에는 반드시 적절한 감쇠와 충분한 질량비 μ를 함께 설계해야 합니다.',
      checkQ: '동흡진기의 질량비 μ = m_a/m을 키우면 설계상 어떤 이점이 있나요?',
      checkA: '두 공진봉 ω₁과 ω₂ 사이 간격이 넓어져 운전 주파수가 약간 변해도 안정적인 저감 대역폭이 커지고, 같은 외력을 상쇄하는 데 필요한 흡진기 자체 진폭 X_a도 줄어듭니다.',
      assumptions: '2자유도 동흡진기의 정상상태 조화응답에 주계 감쇠비 0.015, 흡진기 감쇠비 0.008을 사용합니다. 두 변위는 같은 비율로 축소합니다. 회전축 3D는 휨을 과장한 모드 예시이며 2차 속도비는 1.42로 가정합니다. 하단 선도만 3.7절의 단일 불평형 응답(감쇠비 0.11)입니다.',
      refs: [
        ['Wikipedia · Tuned mass damper', 'https://en.wikipedia.org/wiki/Tuned_mass_damper'],
        ['Wikipedia · Critical speed', 'https://en.wikipedia.org/wiki/Critical_speed']
      ]
    }
  });

  /* =========================================================================
   * 9. robot-dh-kinematics — 다관절 로봇 정기구학(D-H 좌표계)과 특이점
   * ========================================================================= */
  function robotEffAngles(state) {
    const p = safe(state.p, 0);
    const s = Math.sin(p * CAD.TAU);
    const baseT1 = CAD.clamp(safe(state.params.t1, 25), -120, 120);
    const baseT2 = CAD.clamp(safe(state.params.t2, 52), 10, 110);
    const baseT3 = CAD.clamp(safe(state.params.t3, -68), -130, 0);
    if (state.variantId === 'singular') {
      return {
        t1: baseT1 + s * 14,
        t2: CAD.clamp(baseT2 + Math.cos(p * CAD.TAU) * 10, 10, 110),
        t3: CAD.clamp(baseT3 - Math.abs(s) * 6, -130, 0)
      };
    }
    return {
      t1: baseT1 + s * 18,
      t2: CAD.clamp(baseT2 + Math.cos(p * CAD.TAU) * 8, 10, 110),
      t3: CAD.clamp(baseT3 + s * 12, -130, 0)
    };
  }

  function armCondition(r2,r3) {
    const reach=1.95*Math.cos(r2)+1.75*Math.cos(r2+r3), radius=Math.abs(reach);
    const elbow=Math.abs(Math.sin(r3)), determinant=1.95*1.75*radius*elbow;
    const status=radius<1e-10?'베이스 축 특이점':elbow<1e-10?'팔꿈치 특이점':
      radius<.037?'베이스 축 근접':elbow<.18?'신장 근접':'일반 자세';
    return {reach,radius,elbow,determinant,status,warn:radius<.037||elbow<.18};
  }
  reg({
    id: 'robot-dh-kinematics',
    title: '다관절 로봇 정기구학(D-H 좌표계)과 특이점',
    enTitle: 'Articulated Robot D-H Forward Kinematics & Singularity',
    pillar: '운동·진동·로봇',
    courses: ['로봇·메카트로닉스'],
    unit: '로봇 기구학',
    question: '각 관절의 RGB 좌표계(D-H 파라미터)가 연쇄적으로 회전해 끝단 위치를 정할 때, 팔을 쭉 펴면 왜 제어 불능(특이점)이 될까요?',
    thumbAt: 0.25,
    camera: { pos: [5.8, 3.8, 7.6], target: [0.3, 0.2, 0], fov: 36, span: 6.4 },
    hasCutaway: false,
    period: 10,
    rebuildOnParam: false,
    variants: [
      { id: 'normal', label: '기본 작업 궤적', presetParams: { t1: 25, t2: 52, t3: -68 } },
      { id: 'singular', label: '팔 신장 예시', presetParams: { t1: 0, t2: 40, t3: 0 } }
    ],
    params: [
      { key: 't1', label: '베이스 회전 θ₁', min: -120, max: 120, step: 2, default: 25, unit: '°' },
      { key: 't2', label: '어깨 각 θ₂', min: 10, max: 110, step: 2, default: 52, unit: '°' },
      { key: 't3', label: '팔꿈치 각 θ₃', min: -130, max: 0, step: 2, default: -68, unit: '°' }
    ],
    stages: [
      { at: 0.00, title: '1단계 · 베이스·어깨 프레임', desc: '관절 {0}에서 θ₁ 회전 후 링크 길이 L₁만큼 어깨 프레임 {1}→{2}로 이동합니다.' },
      { at: 0.36, title: '2단계 · 팔꿈치·끝단 변환', desc: 'θ₃로 접힌 전완 L₂가 작업 공간 내부에서 엔드이펙터 위치 (X,Y,Z)를 결정합니다.' },
      { at: .72, title:'특이점 조건',desc:'팔꿈치가 펴지거나 끝단이 베이스 회전축에 놓이면 3축 위치 야코비안의 행렬식은 0입니다.' }
    ],
    parts: [
      { id: 'base', name: '베이스·회전부 θ₁', role: '수직축 z₀ 중심으로 전체 팔을 선회하는 관절' },
      { id: 'link1', name: '상완 링크 L₁', role: '어깨 관절 θ₂에서 팔꿈치까지 이어지는 1.95 m급 링크' },
      { id: 'link2', name: '전완 링크 L₂', role: '팔꿈치 관절 θ₃로 접혀 작업 반경을 조절하는 링크' },
      { id: 'ee', name: '엔드이펙터·RGB축', role: '최종 위치·자세와 D-H 좌표축(x 빨강, y 초록, z 파랑)' }
    ],
    annotations(state) {
      const p = state.p ?? state.progress ?? 0;
      const { t1, t2, t3 } = robotEffAngles({ ...state, p });
      const r1 = (t1 * Math.PI) / 180, r2 = (t2 * Math.PI) / 180, r3 = (t3 * Math.PI) / 180;
      const baseTopY = FLOOR_Y + 0.36, d1 = 1.25, L1 = 1.95, L2 = 1.75;
      const rE = L1 * Math.cos(r2), yE = baseTopY + d1 + L1 * Math.sin(r2);
      const rW = rE + L2 * Math.cos(r2 + r3), yW = yE + L2 * Math.sin(r2 + r3);
      const { reach, radius, determinant, warn } = armCondition(r2, r3);
      const elbow = [rE * Math.cos(r1), yE, -rE * Math.sin(r1)];
      const ee = [rW * Math.cos(r1), yW, -rW * Math.sin(r1)];
      const gr = [reach * Math.cos(r1), baseTopY + 0.02, -reach * Math.sin(r1)];
      if (p < 0.36) return [
        { kind: 'dim', from: [-0.88, baseTopY, 0.2], to: [-0.88, baseTopY + d1, 0.2], label: '높이 d₁ = 1.25 m', color: '#38bdf8' },
        { kind: 'datum', baseFrom: [0, baseTopY + 0.02, 0], baseTo: gr, label: '수평거리 ρ=' + radius.toFixed(2), color: '#f59e0b' }
      ];
      if (p < 0.72) return [
        { kind: 'dim', from: [0, baseTopY + d1, 0], to: elbow, label: '상완 L₁ = 1.95 m', color: '#2dd4bf' },
        { kind: 'dim', from: elbow, to: ee, label: '전완 L₂ = 1.75 m', color: '#38bdf8' }
      ];
      return [
        { kind: 'pin', at: ee, label: warn ? '특이점 근접!' : '|det J|=' + determinant.toFixed(2), color: warn ? '#ef4444' : '#2dd4bf' },
        { kind: 'datum', baseFrom: [0, baseTopY + 0.02, 0], baseTo: gr, label: 'ρ = ' + radius.toFixed(2) + ' m', color: '#f59e0b' }
      ];
    },
    mount(ctx) {
      const root = new T.Group();
      const baseTopY = FLOOR_Y + 0.36;
      const d1 = 1.25, L1 = 1.95, L2 = 1.75;

      // Grounded heavy circular robot base
      const plinth = CAD.cyl(1.18, 1.32, 0.36, 'dark', { radialSegs: 36, partId: 'base' });
      plinth.position.y = FLOOR_Y + 0.18;
      root.add(plinth);
      // Base frame {0} RGB triad aligned to D-H convention (+Z0 vertical along Joint 1 axis)
      const triad0 = makeTriad(0.75);
      triad0.position.set(0, baseTopY + 0.05, 0);
      triad0.rotation.x = -Math.PI / 2;
      root.add(triad0);

      // Subtle reachable outer workspace arc (quarter circle in front)
      const wsPts = [];
      for (let i = 0; i <= 36; i++) {
        const ang = (i / 36) * (Math.PI / 2);
        wsPts.push([(L1 + L2) * Math.cos(ang), baseTopY + d1 + (L1 + L2) * Math.sin(ang), 0]);
      }
      const wsArc = makeLine(wsPts, 0x38bdf8, 0.32, true);

      // Joint 1 turret (rotates about vertical Y; clevis ears clear shoulder drum)
      const j1Grp = new T.Group();
      j1Grp.position.y = baseTopY;
      const turretH = d1 - 0.425;
      const turret = CAD.cyl(0.62, 0.80, turretH, 'die', { radialSegs: 28, partId: 'base' });
      turret.position.y = turretH / 2;
      j1Grp.add(turret);
      [-0.42, 0.42].forEach(cz => {
        const ear = CAD.box(0.46, 0.50, 0.10, 'die', { bevel: 0.015, partId: 'base' });
        ear.position.set(0, d1 - 0.175, cz);
        // Shoulder axle bearing boss bridging drum face (±0.36) to ear inner face (±0.37) + outer cap
        const shBoss = CAD.cyl(0.14, 0.14, 0.02, 'steelLight', { axis: 'z', radialSegs: 20, partId: 'base' });
        shBoss.position.set(0, d1, Math.sign(cz) * 0.365);
        const shCap = CAD.cyl(0.16, 0.16, 0.05, 'brass', { axis: 'z', radialSegs: 20, partId: 'base' });
        shCap.position.set(0, d1, Math.sign(cz) * 0.495);
        j1Grp.add(ear, shBoss, shCap);
      });
      j1Grp.add(wsArc);

      // Joint 2 shoulder (rotates about local Z in rotated plane)
      const j2Grp = new T.Group();
      j2Grp.position.y = d1;
      const shDrum = CAD.cyl(0.42, 0.42, 0.72, 'brass', { axis: 'z', radialSegs: 24, partId: 'link1' });
      j2Grp.add(shDrum);
      const triad1 = makeTriad(0.78);
      triad1.position.z = 0.45;
      j2Grp.add(triad1);

      const arm1Len = L1 - 0.415 - 0.32;
      const arm1 = CAD.box(arm1Len, 0.32, 0.36, 'machined', { bevel: 0.03, partId: 'link1' });
      arm1.position.x = 0.415 + arm1Len / 2;
      [-0.34, 0.34].forEach(cz => {
        const cheek = CAD.box(0.24, 0.34, 0.06, 'die', { bevel: 0.01, partId: 'link1' });
        cheek.position.set(L1 - 0.44, 0, cz);
        j2Grp.add(cheek);
      });
      j2Grp.add(arm1);

      // Joint 3 elbow
      const j3Grp = new T.Group();
      j3Grp.position.x = L1;
      const elDrum = CAD.cyl(0.32, 0.32, 0.62, 'brass', { axis: 'z', radialSegs: 24, partId: 'link2' });
      [-0.335, 0.335].forEach(cz => {
        const elCap = CAD.cyl(0.11, 0.11, 0.05, 'steelLight', { axis: 'z', radialSegs: 18, partId: 'link2' });
        elCap.position.z = cz;
        j3Grp.add(elCap);
      });
      j3Grp.add(elDrum);
      const triad2 = makeTriad(0.70);
      triad2.position.z = 0.40;
      j3Grp.add(triad2);

      const arm2Len = L2 - 0.325 - 0.005;
      const arm2 = CAD.box(arm2Len, 0.24, 0.28, 'steelLight', { bevel: 0.025, partId: 'link2' });
      arm2.position.x = 0.325 + arm2Len / 2;
      j3Grp.add(arm2);

      // End effector wrist, palm baseplate & gripper jaws
      const eeGrp = new T.Group();
      eeGrp.position.x = L2;
      const wristMat = makeDynMat(0x2dd4bf, { emissive: 0x0f766e, emissiveIntensity: 0.35 });
      const wrist = CAD.cyl(0.22, 0.22, 0.28, wristMat, { axis: 'x', radialSegs: 20, partId: 'ee' });
      wrist.position.x = 0.145;
      const palm = CAD.box(0.08, 0.38, 0.18, 'die', { bevel: 0.01, partId: 'ee' });
      palm.position.x = 0.325;
      const jawL = CAD.box(0.32, 0.08, 0.09, 'dark', { bevel: 0.01, partId: 'ee' });
      jawL.position.set(0.525, 0.14, 0);
      const jawR = jawL.clone(); jawR.position.y = -0.14;
      const triad3 = makeTriad(0.82);
      eeGrp.add(wrist, palm, jawL, jawR, triad3);
      j3Grp.add(eeGrp);

      j2Grp.add(j3Grp);
      j1Grp.add(j2Grp);
      root.add(j1Grp);

      // Floor projection line showing reach r directly on ground
      const projLine = makeLine([[0, baseTopY + 0.02, 0], [1, baseTopY + 0.02, 0]], 0xf59e0b, 0.75, true);
      root.add(projLine);

      return {
        root,
        update(state) {
          const { t1, t2, t3 } = robotEffAngles(state);
          const r1 = (t1 * Math.PI) / 180;
          const r2 = (t2 * Math.PI) / 180;
          const r3 = (t3 * Math.PI) / 180;
          j1Grp.rotation.y = r1;
          j2Grp.rotation.z = r2;
          j3Grp.rotation.z = r3;

          const {reach,warn}=armCondition(r2,r3);
          wristMat.color.setHex(warn?0xef4444:0x2dd4bf);
          wristMat.emissive.setHex(warn?0x991b1b:0x0f766e);
          updateLinePts(projLine, [[0, baseTopY + 0.02, 0], [reach * Math.cos(r1), baseTopY + 0.02, -reach * Math.sin(r1)]]);
        },
        anchors(state) {
          const { t1, t2, t3 } = robotEffAngles(state);
          const r1 = (t1 * Math.PI) / 180, r2 = (t2 * Math.PI) / 180, r3 = (t3 * Math.PI) / 180;
          const rE = L1 * Math.cos(r2), yE = baseTopY + d1 + L1 * Math.sin(r2);
          const rW = rE + L2 * Math.cos(r2 + r3), yW = yE + L2 * Math.sin(r2 + r3);
          return {
            base: [0, FLOOR_Y + 0.9, 0.7],
            link1: [rE * 0.5 * Math.cos(r1), (baseTopY + d1 + yE) * 0.5, -rE * 0.5 * Math.sin(r1)],
            link2: [((rE + rW) / 2) * Math.cos(r1), (yE + yW) * 0.5, -((rE + rW) / 2) * Math.sin(r1)],
            ee: [rW * Math.cos(r1), yW, -rW * Math.sin(r1)]
          };
        }
      };
    },
    readout(state) {
      const { t1, t2, t3 } = robotEffAngles(state);
      const r1 = (t1 * Math.PI) / 180, r2 = (t2 * Math.PI) / 180, r3 = (t3 * Math.PI) / 180;
      const d1 = 1.25, L1 = 1.95, L2 = 1.75;
      const {reach,radius,determinant,status}=armCondition(r2,r3);
      const z = d1 + L1 * Math.sin(r2) + L2 * Math.sin(r2 + r3);
      const sing = Math.abs(Math.sin(r3));
      return [
        ['끝단 (X,Y,Z) m', [reach*Math.cos(r1),reach*Math.sin(r1),z].map(x=>x.toFixed(4)).join(' · ')],
        ['야코비안 |sin θ₃|',sing.toFixed(3)+' (팔꿈치 인자)'],
        ['베이스 축 거리',radius.toFixed(4)+' m'],
        ['위치 |det J|',determinant.toFixed(5)+' m³ · '+status]
      ];
    },
    render2D(state) {
      const { t2, t3 } = robotEffAngles(state);
      const r2 = (t2 * Math.PI) / 180, r3 = (t3 * Math.PI) / 180;
      const L1=1.95,L2=1.75,scale=31;
      const ox=88,oy=182;
      const x1 = ox + L1 * scale * Math.cos(r2), y1 = oy - L1 * scale * Math.sin(r2);
      const x2 = x1 + L2 * scale * Math.cos(r2 + r3), y2 = y1 - L2 * scale * Math.sin(r2 + r3);
      const {warn,status,elbow:sing}=armCondition(r2,r3);

      let s = '';
      // Left panel: Side projection kinematic chain
      s += `<rect x="14" y="38" width="256" height="216" rx="8" fill="#102030" stroke="#233c54"/>`;
      // Outer reachable circle arc
      const Rmax = (L1 + L2) * scale;
      s += `<path d="M ${(ox + Rmax).toFixed(1)} ${oy} A ${Rmax.toFixed(1)} ${Rmax.toFixed(1)} 0 0 0 ${ox} ${(oy - Rmax).toFixed(1)}" fill="none" stroke="#38bdf8" stroke-dasharray="4 3" opacity="0.5"/>`;
      s += `<line x1="${ox - 20}" y1="${oy}" x2="${ox + Rmax + 8}" y2="${oy}" stroke="#475569"/>`;
      s += `<line x1="${ox}" y1="${oy + 18}" x2="${ox}" y2="${oy - Rmax - 4}" stroke="#475569"/>`;
      s += S2.polyline([[ox, oy], [x1, y1]], '#2dd4bf', 5.0);
      s += S2.polyline([[x1, y1], [x2, y2]], '#cbd5e1', 4.2);
      s += `<circle cx="${ox}" cy="${oy}" r="5.5" fill="#eab308"/>`;
      s += `<circle cx="${x1.toFixed(1)}" cy="${y1.toFixed(1)}" r="5" fill="#eab308"/>`;
      s += `<circle cx="${x2}" cy="${y2}" r="6" fill="${warn?'#ef4444':'#4ade80'}" stroke="#0b1520" stroke-width="1.5"/>`;
      s += S2.arcArrow(ox, oy, 26, 0, t2, '#f59e0b', 'θ₂');
      s += S2.badge(142,56,'측면 투영 · 두 링크와 끝단','#e2effa');

      // Right panel: Singularity manipulability gauge |sin θ₃|
      s += `<rect x="282" y="38" width="124" height="216" rx="8" fill="#102030" stroke="#233c54"/>`;
      s += S2.badge(344,58,'팔꿈치 인자','#e2effa');
      s += S2.badge(344, 73, '|sin θ₃|', '#94a3b8');
      const gx = 322, gy = 86, gw = 44, gh = 114;
      s += `<rect x="${gx}" y="${gy}" width="${gw}" height="${gh}" rx="6" fill="#0b1520" stroke="#334155"/>`;
      const fillH=sing*gh;
      const gCol = sing < 0.18 ? '#ef4444' : sing < 0.45 ? '#f59e0b' : '#4ade80';
      s += `<rect x="${gx + 4}" y="${(gy + gh - fillH).toFixed(1)}" width="${gw - 8}" height="${fillH.toFixed(1)}" rx="3" fill="${gCol}"/>`;
      s += `<text x="344" y="218" text-anchor="middle" fill="${gCol}" font-size="13" font-weight="800">${sing.toFixed(3)}</text>`;
      s += S2.badge(344,238,status,warn?'#fca5a5':'#cbd5e1');

      return S2.wrap(s, 'D-H 측면 투영과 야코비안 특이점', `θ₃=${t3.toFixed(0)}°`);
    },
    info: {
      mechanism:'베이스 회전, 어깨와 팔꿈치 회전을 차례로 적용합니다. 베이스 축에서 끝단까지의 수평 거리를 ρ라 하면 3축 위치 야코비안은 |det J| = ρ L₁ L₂ |sin θ₃|입니다.',
      pitfall:'팔꿈치 인자가 0이 아니어도 끝단이 베이스 축에 있으면 베이스 회전으로 끝단을 옮길 수 없습니다. 축에 가까운 자세와 정확한 특이점을 구별합니다.',
      checkQ:'팔을 완전히 뻗으면 순간적으로 어느 방향의 운동이 불가능할까요?',
      checkA:'두 링크가 일직선이 되면 링크 길이 방향의 속도를 만들 수 없습니다. 회전은 각 링크에 수직인 속도를 만듭니다.',
      assumptions:'세 회전 관절과 길이 1.95, 1.75 m의 링크를 가정합니다. 어깨 높이는 1.25 m입니다. 축 거리 0.037 m 미만 또는 팔꿈치 인자 0.18 미만은 시연용 근접 표시입니다. 입력 각도 주변에서 왕복하며 실제 각도는 시간에 따라 변합니다.',
      refs: [
        ['Wikipedia · Denavit–Hartenberg parameters', 'https://en.wikipedia.org/wiki/Denavit%E2%80%93Hartenberg_parameters'],
        ['Wikipedia · Forward kinematics', 'https://en.wikipedia.org/wiki/Forward_kinematics']
      ]
    }
  });

  /* =========================================================================
   * 10. actuator-stepper-leadscrew — 스테퍼/BLDC 전자기 회전과 볼스크루 직선 이송
   * ========================================================================= */
  function stepperState(p,spd) {
    const count=8*spd, s=p*count;
    const idx=Math.min(Math.floor(s+1e-9),Math.ceil(count)-1);
    const settle=CAD.smooth(s-idx,0,.35);
    return {count,idx,phase:idx%4,angle:45*(idx+settle)};
  }
  reg({
    id: 'actuator-stepper-leadscrew',
    title:'스테퍼 상 여자와 볼스크루 직선 이송',
    enTitle: 'Stepper Phase Excitation & Ball-Screw Linear Stage',
    pillar: '운동·진동·로봇',
    courses: ['로봇·메카트로닉스'],
    unit: '액추에이터',
    question: '전류 펄스가 어떻게 회전자 이빨을 한 걸음씩 돌리고, 볼스크루 리드 p는 이송 속도와 반사 관성에 어떤 영향을 줄까요?',
    thumbAt: 0.42,
    camera: { pos: [4.8, 3.0, 8.6], target: [0, -.60, 0], fov: 36, span: 6.4, pad:1.08 },
    hasCutaway: false,
    period: 8,
    rebuildOnParam: true,
    variants: [
      {id:'stepper',label:'고정자 상 여자 스텝 회전',presetParams:{spd:1},hiddenParams:['lead']},
      {id:'ballscrew',label:'모터·커플링·볼스크루 이송',presetParams:{lead:8,spd:1.2},stages:[
        {at:0,title:'축 회전',desc:'커플링이 모터 회전을 스크루 축에 전달합니다.'},
        {at:.36,title:'테이블 이송',desc:'회전이 구속된 너트는 축이 한 바퀴 돌 때 리드만큼 나아갑니다.'},
        {at:.72,title:'반사 관성',desc:'리드를 키우면 같은 회전수에서 더 멀리 이동하고 부하의 반사 관성은 리드의 제곱에 비례해 커집니다.'}
      ]}
    ],
    params: [
      { key: 'lead', label: '스크루 리드 p', min: 2, max: 12, step: 1, default: 5, unit: 'mm/rev' },
      { key: 'spd', label: '구동 속도 배율', min: 0.5, max: 2.0, step: 0.1, default: 1.0, unit: '×' }
    ],
    stages: [
      {at:0,title:'고정자 여자',desc:'빛나는 코일 쌍은 현재 전류가 흐르는 극을 나타냅니다.'},
      {at:.36,title:'순차 전환',desc:'A, B, −A, −B 순서로 여자 위치가 바뀝니다.'},
      {at:.72,title:'스텝 회전',desc:'주황 표시가 8스텝을 진행하면 모형의 회전자가 한 바퀴를 돕니다.'}
    ],
    parts: [
      { id: 'stator', name: '고정자/모터 하우징', role: '상 코일이 감겨 회전 자기장을 만드는 고정 구조체' },
      { id: 'rotor', name: '회전자/커플링', role: '자기력에 따라 스텝 회전하며 토크를 전달하는 축' },
      { id: 'screw', name: '볼스크루 축', role: '리드 p(mm/rev)로 회전운동을 직선운동으로 변환' },
      { id: 'table', name: '볼너트·이송 테이블', role: '가이드 레일을 따라 직선 이송되는 부하 질량 m' }
    ],
    annotations(state) {
      const p = state.p ?? state.progress ?? 0;
      const spd = CAD.clamp(safe(state.params.spd, 1.0), 0.5, 2.0);
      if (state.variantId !== 'ballscrew') {
        const cy = FLOOR_Y + 2.44;
        const { idx, phase, angle } = stepperState(p, spd);
        const fAng = phase * Math.PI / 2;
        const phName = ['A', 'B', '−A', '−B'][phase];
        if (p < 0.36) return [
          { kind: 'vector', from: [0, cy, 0.78], to: [1.18 * Math.cos(fAng), cy + 1.18 * Math.sin(fAng), 0.78], label: '여자상 ' + phName, color: '#38bdf8' },
          { kind: 'datum', baseFrom: [-1.7, cy, 0.8], baseTo: [1.7, cy, 0.8], label: '고정자 기준축 0°', color: '#2dd4bf' }
        ];
        if (p < 0.72) return [
          { kind: 'vector', from: [0, cy, 0.78], to: [1.18 * Math.cos(fAng), cy + 1.18 * Math.sin(fAng), 0.78], label: '자속 방향 회전', color: '#f97316' },
          { kind: 'pin', at: [1.45 * Math.cos(fAng), cy + 1.45 * Math.sin(fAng), 0.48], label: '입력 펄스 ' + (idx + 1) + '회', color: '#f59e0b' }
        ];
        return [
          { kind: 'vector', from: [0, cy, 0.78], to: [1.18 * Math.cos(fAng), cy + 1.18 * Math.sin(fAng), 0.78], label: '누적각 ' + angle.toFixed(0) + '°', color: '#38bdf8' },
          { kind: 'datum', baseFrom: [-1.7, cy, 0.8], baseTo: [1.7, cy, 0.8], label: '45° / 스텝', color: '#2dd4bf' }
        ];
      }
      const lead = CAD.clamp(safe(state.params.lead, 5), 2, 12);
      const topY = FLOOR_Y + 0.34, axisY = topY + 0.92;
      const pitchVis = 0.05 * lead, revs = 2 * spd * p;
      const xStroke = -0.6 + pitchVis * revs;
      const vLin = 2 * spd * lead;
      const jEq = 2 * (lead / CAD.TAU) ** 2;
      if (p < 0.36) return [
        { kind: 'datum', baseFrom: [-1.72, axisY, 0.55], baseTo: [4.15, axisY, 0.55], label: '볼스크루 회전축', color: '#2dd4bf' },
        { kind: 'vector', from: [xStroke, axisY + 0.78, 0.55], to: [xStroke + 0.95, axisY + 0.78, 0.55], label: 'v=' + vLin.toFixed(1) + ' mm/s', color: '#f97316' }
      ];
      if (p < 0.72) return [
        { kind: 'dim', from: [1.2, axisY - 0.35, 0.4], to: [1.2 + Math.max(0.32, pitchVis * 2), axisY - 0.35, 0.4], label: '리드 p=' + lead + ' mm', color: '#38bdf8' },
        { kind: 'vector', from: [xStroke, axisY + 0.78, 0.55], to: [xStroke + 0.95, axisY + 0.78, 0.55], label: '이송 v = Np/60', color: '#f97316' }
      ];
      return [
        { kind: 'dim', from: [-0.6, axisY + 0.92, 0.45], to: [Math.max(-0.25, xStroke), axisY + 0.92, 0.45], label: '이송 ' + (vLin * p).toFixed(1) + ' mm', color: '#38bdf8' },
        { kind: 'vector', from: [xStroke, axisY + 0.78, 0.55], to: [xStroke + 0.95, axisY + 0.78, 0.55], label: 'J∝p² (' + jEq.toFixed(1) + ')', color: '#f59e0b' }
      ];
    },
    mount(ctx) {
      const root = new T.Group();
      const isScrew = ctx.variantId === 'ballscrew';
      const lead = CAD.clamp(safe(ctx.params.lead, 5), 2, 12);
      const anim = { isScrew, lead };

      if (!isScrew) {
        const base = makePedestal(5.6, 0.32, 3.6, 'dark', 'stator');
        root.add(base);
        const cy = FLOOR_Y + 2.44;

        // Twin side cradle feet seated cleanly between baseplate top (FLOOR_Y+0.32) and outer stator arc (r=2.05, no bore intrusion)
        [-0.95, 0.95].forEach(sx => {
          const footTop = cy - Math.sqrt(2.05 * 2.05 - sx * sx) + 0.02;
          const footH = Math.max(0.12, footTop - (FLOOR_Y + 0.32));
          const foot = CAD.box(0.42, footH, 1.15, 'die', { bevel: 0.025, partId: 'stator' });
          foot.position.set(sx, FLOOR_Y + 0.32 + footH / 2, 0);
          root.add(foot);
        });
        const cradleCenter = CAD.box(1.50, 0.10, 1.15, 'die', { bevel: 0.02, partId: 'stator' });
        cradleCenter.position.set(0, FLOOR_Y + 0.37, 0);
        root.add(cradleCenter);

        const statorRing = CAD.tubeHollow(2.05, 1.62, 1.15, 'die', { axis: 'z', segs: 40, partId: 'stator' });
        statorRing.position.set(0, cy, 0);
        root.add(statorRing);

        // 8 radial stator pole teeth with animated emissive copper coil packs
        const coils = [];
        for (let i = 0; i < 8; i++) {
          const ang = (i * CAD.TAU) / 8;
          const toothGrp = new T.Group();
          toothGrp.position.set(0, cy, 0);
          toothGrp.rotation.z = ang;
          const tooth = CAD.box(0.46, 0.34, 0.92, 'stock', { bevel: 0.02, partId: 'stator' });
          tooth.position.set(1.42, 0, 0);
          const cMat = makeDynMat(0xfb923c, { emissive: 0x000000, emissiveIntensity: 0 });
          const coil = CAD.box(0.32, 0.56, 0.80, cMat, { bevel: 0.03, partId: 'stator' });
          coil.position.set(1.45, 0, 0);
          toothGrp.add(tooth, coil);
          root.add(toothGrp);
          coils.push({ cMat, phaseIdx: i % 4 });
        }

        // Toothed 4-pole rotor + center shaft + rear bearing endbell cross-spider
        const rotorGrp = new T.Group();
        rotorGrp.position.set(0, cy, 0);
        const rCore = CAD.cyl(0.76, 0.76, 1.25, 'steelLight', { axis: 'z', radialSegs: 28, partId: 'rotor' });
        const rShaft = CAD.cyl(0.20, 0.20, 1.62, 'stock', { axis: 'z', radialSegs: 20, partId: 'rotor' });
        rShaft.position.z = -0.06;
        rotorGrp.add(rCore, rShaft);
        const rearBearing = CAD.tubeHollow(0.32, 0.206, 0.18, 'brass', { axis: 'z', segs: 22, partId: 'stator' });
        rearBearing.position.set(0, cy, -0.68);
        root.add(rearBearing);
        for (let i = 0; i < 4; i++) {
          const ang = (i * Math.PI) / 2;
          const spoke = CAD.box(1.30, 0.20, 0.14, 'dark', { bevel: 0.015, partId: 'stator' });
          spoke.position.set(0.974 * Math.cos(ang), cy + 0.974 * Math.sin(ang), -0.68);
          spoke.rotation.z = ang;
          root.add(spoke);
        }
        for (let i = 0; i < 4; i++) {
          const ang = (i * CAD.TAU) / 4;
          const pole = CAD.box(0.38, 0.34, 1.0, i === 0 ? 'hot' : 'machined', { bevel: 0.02, partId: 'rotor' });
          pole.position.set(0.952 * Math.cos(ang), 0.952 * Math.sin(ang), 0);
          pole.rotation.z = ang;
          rotorGrp.add(pole);
        }
        const fluxArr = CAD.arrow3D([0, cy, 0.78], [1.05, cy, 0.78], 0x38bdf8, { shaftR: 0.048, headR: 0.12, headLen: 0.25, partId: 'rotor' });
        root.add(rotorGrp, fluxArr);
        Object.assign(anim, { cy, coils, rotorGrp, fluxArr });
      } else {
        // Complete NEMA stepper -> flexible coupling -> bearing -> helical ballscrew -> sliding table
        const bed = makePedestal(9.4, 0.34, 3.0, 'dark', 'stator');
        root.add(bed);
        const topY = FLOOR_Y + 0.34;
        const axisY = topY + 0.92;

        // Twin parallel linear rails (trimmed flush between bearing blocks at x=-1.53 and x=3.96)
        [-0.78, 0.78].forEach(rz => {
          const rail = CAD.box(5.47, 0.16, 0.20, 'steelLight', { bevel: 0.02, partId: 'table' });
          rail.position.set(1.215, topY + 0.08, rz);
          root.add(rail);
        });

        // Stepper motor housing on left
        const motor = CAD.box(1.55, 1.55, 1.55, 'die', { bevel: 0.05, partId: 'stator' });
        motor.position.set(-3.5, axisY, 0);
        const mFoot = CAD.box(1.75, 0.25, 1.85, 'dark', { partId: 'stator' });
        mFoot.position.set(-3.5, topY + 0.125, 0);
        root.add(motor, mFoot);

        // Continuous drive shafts: motor -> flexible coupling -> left bearing bore -> screw (flush, zero overlap)
        const shaftM2C = CAD.cyl(0.11, 0.11, 0.115, 'steelLight', { axis: 'x', radialSegs: 18, partId: 'rotor' });
        shaftM2C.position.set(-2.6675, axisY, 0);
        const shaftC2B = CAD.cyl(0.11, 0.11, 0.358, 'steelLight', { axis: 'x', radialSegs: 18, partId: 'rotor' });
        shaftC2B.position.set(-1.811, axisY, 0);
        root.add(shaftM2C, shaftC2B);

        // Flexible jaw coupling
        const cpl = CAD.cyl(0.36, 0.36, 0.62, 'brass', { axis: 'x', radialSegs: 20, partId: 'rotor' });
        cpl.position.set(-2.3, axisY, 0);
        const spider = CAD.cyl(0.37, 0.37, 0.16, 'hot', { axis: 'x', radialSegs: 20, partId: 'rotor' });
        spider.position.set(-2.3, axisY, 0);
        root.add(cpl, spider);

        // Bored pillow-block bearing housings at ends of screw (clear through-bore + bronze race)
        [-1.72, 4.15].forEach(bx => {
          const pedH = (axisY - 0.42) - topY;
          const ped = CAD.box(0.38, pedH, 1.18, 'die', { bevel: 0.025, partId: 'stator' });
          ped.position.set(bx, topY + pedH / 2, 0);
          const housing = CAD.tubeHollow(0.42, 0.248, 0.38, 'die', { axis: 'x', segs: 28, partId: 'stator' });
          housing.position.set(bx, axisY, 0);
          const raceLen = bx < 0 ? 0.27 : 0.38;
          const race = CAD.tubeHollow(0.246, bx < 0 ? 0.118 : 0.236, raceLen, 'brass', { axis: 'x', segs: 24, partId: 'stator' });
          race.position.set(bx < 0 ? -1.775 : bx, axisY, 0);
          root.add(ped, housing, race);
        });

        // Helical ballscrew shaft (pitch scales visually with lead!)
        const pitchVis=.05*lead; // model units per actual revolution
        const screwLen = 5.7;
        const screw = CAD.helicalThread({
          radius:.23,pitch:pitchVis,length:screwLen,depth:Math.min(.095,pitchVis*.38),
          segX:Math.ceil(screwLen/pitchVis)*9,segA:24,mat:'stock',cutMat:'machined',partId:'screw'
        });
        screw.position.set(1.22, axisY, 0);
        root.add(screw);

        // Sliding ball-nut flange & top work table carriage
        const carriageGrp = new T.Group();
        const nut = CAD.tubeHollow(0.42, 0.255, 0.72, 'brass', { axis: 'x', segs: 28, partId: 'table' });
        nut.position.set(0, axisY, 0);
        const tablePlate = CAD.box(1.55, 0.24, 1.95, 'machined', { bevel: 0.03, partId: 'table' });
        tablePlate.position.set(0, axisY + 0.56, 0);
        // Side skirts resting down onto twin linear rails without penetrating rail or tablePlate
        const skirtH = (axisY + 0.436) - (topY + 0.164);
        [-0.78, 0.78].forEach(rz => {
          const skirt = CAD.box(1.35, skirtH, 0.28, 'mintDark', { bevel: 0.015, partId: 'table' });
          skirt.position.set(0, topY + 0.164 + skirtH / 2, rz);
          carriageGrp.add(skirt);
        });
        carriageGrp.add(nut, tablePlate);
        root.add(carriageGrp);
        Object.assign(anim, { cpl, screw, carriageGrp, axisY, pitchVis });
      }

      return {
        root,
        update(state) {
          const p = safe(state.p, 0);
          const spd = CAD.clamp(safe(state.params.spd, 1.0), 0.5, 2.0);
          if (!anim.isScrew) {
            const {idx,phase:activePhase,angle}=stepperState(p,spd);
            anim.rotorGrp.rotation.z=(angle-45)*Math.PI/180;
            anim.coils.forEach(c => {
              const on = c.phaseIdx === activePhase;
              c.cMat.color.setHex(on ? (activePhase % 2 === 0 ? 0xf97316 : 0x38bdf8) : 0x7c2d12);
              c.cMat.emissive.setHex(on ? (activePhase % 2 === 0 ? 0xf97316 : 0x38bdf8) : 0x000000);
              c.cMat.emissiveIntensity = on ? 0.85 : 0;
            });
            const fAng = activePhase * Math.PI / 2;
            CAD.updateArrow3D(anim.fluxArr, [0, anim.cy, 0.78], [1.18 * Math.cos(fAng), anim.cy + 1.18 * Math.sin(fAng), 0.78]);
          } else {
            const revs=2*spd*p; // one simulated second, 120 rpm at speed factor one
            const ang=-revs*CAD.TAU;
            anim.screw.rotation.x=ang;
            anim.cpl.rotation.x=ang;
            const xStroke=-.6+anim.pitchVis*revs;
            anim.carriageGrp.position.x = xStroke;
          }
        },
        anchors() {
          if (!anim.isScrew) {
            return {
              stator: [-1.55, anim.cy + 0.9, 0.4],
              rotor: [0.4, anim.cy, 0.7]
            };
          }
          return {
            stator: [-3.5, anim.axisY + 0.8, 0.5],
            rotor: [-2.3, anim.axisY + 0.4, 0.2],
            screw: [3.15, anim.axisY, 0.23],
            table: [anim.carriageGrp.position.x, anim.axisY + 0.72, 0.7]
          };
        }
      };
    },
    readout(state) {
      const lead = CAD.clamp(safe(state.params.lead, 5), 2, 12);
      const spd = CAD.clamp(safe(state.params.spd, 1.0), 0.5, 2.0);
      if(state.variantId==='stepper'){
        const {phase,angle,idx}=stepperState(state.p,spd);
        return [
          ['현재 여자',['A','B','−A','−B'][phase]],
          ['입력 펄스',(idx+1)+'회'],
          ['누적 회전각',angle.toFixed(1)+'° · 45°/스텝']
        ];
      }
      const rpm=120*spd;
      const vLin = (rpm / 60) * lead;
      const jEq=2*(lead/CAD.TAU)**2;
      return [
        ['이송 속도 (N·p/60)', `${vLin.toFixed(1)} mm/s (${rpm.toFixed(0)} rpm)`],
        ['부하 반사 관성',jEq.toFixed(2)+' ×10⁻⁶ kg·m²'],
        ['누적 이송량',(vLin*state.p).toFixed(2)+' mm · '+(2*spd*state.p).toFixed(2)+'회전']
      ];
    },
    render2D(state) {
      const lead = CAD.clamp(safe(state.params.lead, 5), 2, 12);
      const p = safe(state.p, 0);
      const x0 = 56, w = 336;
      let s = '';

      const speed=state.params.spd;
      if(state.variantId==='stepper'){
        const {count,angle,phase}=stepperState(p,speed), aPts=[], bPts=[], angular=[];
        const maximum=45*Math.ceil(count), x=t=>x0+t*w, y=d=>211-79*d/maximum;
        s += `<rect x="${x0}" y="45" width="${w}" height="62" rx="5" fill="#102030"/>`;
        s += S2.badge(x0-8,65,'상 A','#f97316','end');
        s += S2.badge(x0-8,94,'상 B','#38bdf8','end');
        for(let i=0;i<count;i++){
          const start=x(i/count),end=x(Math.min((i+1)/count,1)), k=i%4;
          const ya=k===0?55:k===2?73:64, yb=k===1?83:k===3?101:92;
          aPts.push([start,ya],[end,ya]);
          bPts.push([start,yb],[end,yb]);
        }
        for(let i=0;i<=240;i++)angular.push([x(i/240),y(stepperState(i/240,speed).angle)]);
        s+=S2.polyline(aPts,'#f97316',2)+S2.polyline(bPts,'#38bdf8',2);
        s+=S2.axes({x:x0,y:132,w,h:79,yLabel:'누적 각도',xTicks:[[0,'시작'],[1,'끝']],yTicks:[[0,'0°'],[1,maximum+'°']]});
        s+=S2.polyline(angular,'#2dd4bf',2.4);
        s+=`<path d="M${x(p)} 45 V211" stroke="#fff" stroke-dasharray="3 3"/><circle cx="${x(p)}" cy="${y(angle)}" r="4" fill="#fff"/>`;
        s+=S2.badge(220,253,'모형은 한 스텝에 45° · 8스텝에 한 바퀴','#fde68a');
        return S2.wrap(s,'시간에 따른 상 전류와 회전자 각도','여자 '+['A','B','−A','−B'][phase]);
      }
      const travel=lead*2*speed;
      s+=S2.axes({x:x0,y:52,w,h:72,yLabel:'이송량 (mm)',xTicks:[[0,'0'],[.5,'0.5'],[1,'1 s']],yTicks:[[0,'0'],[1,'48']]});
      s+=S2.polyline([[x0,124],[x0+w,124-travel*1.5]],'#2dd4bf',2.4);
      s+=`<circle cx="${x0+p*w}" cy="${124-travel*p*1.5}" r="4.5" fill="#f97316" stroke="#fff"/>`;
      const y3=166,h3=60;
      s+=S2.axes({
        x: x0, y: y3, w, h: h3,
        xLabel:'',yLabel:'반사 관성 (10⁻⁶ kg·m²)',
        xTicks: [[0, '2'], [0.5, '7'], [1, '12 mm']],
        yTicks: [[0, '0'], [1, '7.3']]
      });
      s += `<text x="${(x0 + w / 2).toFixed(1)}" y="256" text-anchor="middle" fill="#94a3b8" font-size="9.5">볼스크루 리드 p (mm/rev)</text>`;
      const jPts = [];
      for (let i = 0; i <= 40; i++) {
        const lv = 2 + (i / 40) * 10;
        const j = 2.0 * Math.pow((lv * 1e-3) / CAD.TAU, 2) * 1e6;
        jPts.push([x0 + (i / 40) * w, y3 + h3 - (j / 7.3) * h3]);
      }
      s += S2.polyline(jPts, '#eab308', 2.4);
      const jNow = 2.0 * Math.pow((lead * 1e-3) / CAD.TAU, 2) * 1e6;
      const cx = x0 + ((lead - 2) / 10) * w, cy = y3 + h3 - (jNow / 7.3) * h3;
      s += `<circle cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="4.5" fill="#ef4444" stroke="#fff" stroke-width="1.2"/>`;
      s += S2.badge(x0+w,y3-6,'현재 '+jNow.toFixed(2),'#fde68a','end');
      return S2.wrap(s,'볼스크루 이송량과 반사 관성','리드 '+lead+' mm');
    },
    info: {
      mechanism:'스테퍼의 고정자 여자 순서를 바꾸면 회전자가 각 단계의 평형 위치를 향해 회전합니다. 볼스크루는 한 바퀴마다 리드만큼 테이블을 이동합니다. 부하 질량 m의 반사 관성은 m(p/2π)²입니다.',
      pitfall:'같은 회전 속도에서 리드를 2배로 키우면 이송 속도는 2배, 부하의 반사 관성은 4배가 됩니다. 모형의 스텝각은 실제 모터마다 다를 수 있습니다.',
      checkQ: '동일한 부하 질량 m = 2 kg을 끄는 볼스크루에서 리드 p를 5 mm에서 10 mm로 바꾸면 모터 축 반사 관성은 몇 배가 되나요?',
      checkA: 'J_eq = m(p/2π)²이므로 리드가 2배가 되면 등가 반사 관성은 2² = 4배(약 1.27 → 5.07 ×10⁻⁶ kg·m²)로 증가합니다.',
      assumptions:'스테퍼는 45° 스텝으로 단순화한 여자 순서 예시입니다. 볼스크루는 실제 1초의 운동을 느리게 보여 줍니다. 기준 회전수는 120 rpm, 부하 질량은 2 kg이며 미끄럼은 무시합니다.',
      refs: [
        ['Wikipedia · Stepper motor', 'https://en.wikipedia.org/wiki/Stepper_motor'],
        ['Wikipedia · Ball screw', 'https://en.wikipedia.org/wiki/Ball_screw']
      ]
    }
  });
})();
