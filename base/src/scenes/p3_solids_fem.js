/* 고체역학 · 피로파괴 및 소성역학 · 유한요소해석 핵심 8장면 모듈 (공개 배포용) */
(function () {
  'use strict';
  const T = window.THREE;
  const CAD = window.CAD;
  const SVG = window.SVG2D;
  const TAU = CAD.TAU;
  const FLOOR_Y = -2.2;

  /* ── 공용 소형 도우미 ── */
  function seatOnFloor(mesh, bottomY) {
    mesh.position.y += (FLOOR_Y - bottomY);
    return mesh;
  }

  function makePedestal(w, h, d, x, z, partId) {
    const g = new T.Group();
    const base = CAD.box(w, h, d, 'dark', { bevel: 0.03 });
    base.position.set(x || 0, FLOOR_Y + h / 2, z || 0);
    g.add(base);
    if (partId) CAD.tag(g, partId);
    return g;
  }

  function makeLine(pts, colorHex, opacity) {
    const vecs = pts.map(p => (p instanceof T.Vector3 ? p : new T.Vector3(p[0], p[1], p[2])));
    const geo = new T.BufferGeometry().setFromPoints(vecs);
    const mat = new T.LineBasicMaterial({
      color: colorHex !== undefined ? colorHex : 0x94a3b8,
      transparent: opacity !== undefined && opacity < 1,
      opacity: opacity !== undefined ? opacity : 1
    });
    return new T.Line(geo, mat);
  }

  function makeWireEdges(geo, colorHex, opacity) {
    const eg = new T.EdgesGeometry(geo, 12);
    const lm = new T.LineBasicMaterial({
      color: colorHex !== undefined ? colorHex : 0x0b1622,
      transparent: opacity !== undefined && opacity < 1,
      opacity: opacity !== undefined ? opacity : 0.72
    });
    const ls = new T.LineSegments(eg, lm);
    ls.userData.isEdge = true;
    ls.raycast = () => {};
    return ls;
  }

  function safeNum(v, fallback) {
    return (typeof v === 'number' && Number.isFinite(v)) ? v : (fallback || 0);
  }

  function fmt(v, d) {
    return safeNum(v, 0).toFixed(d === undefined ? 1 : d);
  }

  /* ── 사각형 반평면 절단 (Sutherland-Hodgman, ±90° 포함 NaN 없음) ── */
  function clipRectHalfPlane(hw, hh, nx, ny, keepPos) {
    let poly = [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh]
    ];
    const sign = keepPos ? 1 : -1;
    const out = [];
    const n = poly.length;
    for (let i = 0; i < n; i++) {
      const A = poly[i];
      const B = poly[(i + 1) % n];
      const dA = sign * (A[0] * nx + A[1] * ny);
      const dB = sign * (B[0] * nx + B[1] * ny);
      const inA = dA >= -1e-9;
      const inB = dB >= -1e-9;
      if (inA && inB) {
        out.push(B);
      } else if (inA && !inB) {
        const denom = dA - dB;
        if (Math.abs(denom) > 1e-12) {
          const t = dA / denom;
          out.push([A[0] + t * (B[0] - A[0]), A[1] + t * (B[1] - A[1])]);
        }
      } else if (!inA && inB) {
        const denom = dA - dB;
        if (Math.abs(denom) > 1e-12) {
          const t = dA / denom;
          out.push([A[0] + t * (B[0] - A[0]), A[1] + t * (B[1] - A[1])]);
        }
        out.push(B);
      }
    }
    // 중복 꼭짓점 제거
    const clean = [];
    for (let i = 0; i < out.length; i++) {
      const p = out[i];
      const prev = clean[clean.length - 1];
      if (!prev || Math.hypot(p[0] - prev[0], p[1] - prev[1]) > 1e-5) clean.push(p);
    }
    if (clean.length > 1 && Math.hypot(clean[0][0] - clean[clean.length - 1][0], clean[0][1] - clean[clean.length - 1][1]) < 1e-5) {
      clean.pop();
    }
    return clean;
  }

  function buildClippedBarHalf(poly, depth, bodyMat, cutMat, nx, ny) {
    const grp = new T.Group();
    if (poly.length < 3) return grp;
    const shape = new T.Shape();
    shape.moveTo(poly[0][0], poly[0][1]);
    for (let i = 1; i < poly.length; i++) shape.lineTo(poly[i][0], poly[i][1]);
    shape.closePath();
    const geo = new T.ExtrudeGeometry(shape, { depth, bevelEnabled: false });
    geo.translate(0, 0, -depth / 2);
    const mesh = new T.Mesh(geo, bodyMat);
    CAD.addEdges(mesh, 26);
    grp.add(mesh);

    // 절단면(n·p ≈ 0인 두 꼭짓점)을 별도 주황 캡으로 강조
    const onPlane = poly.filter(p => Math.abs(p[0] * nx + p[1] * ny) < 1e-3);
    if (onPlane.length >= 2) {
      const p0 = onPlane[0];
      const p1 = onPlane[onPlane.length - 1];
      const segLen = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
      if (segLen > 0.05) {
        const capGeo = new T.PlaneGeometry(segLen, depth);
        const cap = new T.Mesh(capGeo, cutMat);
        const mx = (p0[0] + p1[0]) / 2;
        const my = (p0[1] + p1[1]) / 2;
        cap.position.set(mx + nx * 0.008, my + ny * 0.008, 0);
        cap.lookAt(mx + nx, my + ny, 0);
        grp.add(cap);
      }
    }
    return grp;
  }

  /* ════════════════════════════════════════════════════════════
   * 장면 1: 경사 절단면 응력 변환과 모어원 동기
   * ════════════════════════════════════════════════════════════ */
  function mohrState(state) {
    const isPure = state.variantId === 'pure_shear';
    const sx = isPure ? 0 : 60;
    const sy = isPure ? 0 : -20;
    const txy = safeNum(state.params.tau, 30);
    const thetaDeg=safeNum(state.params.theta,25)*CAD.smooth(state.p,.19,.78);
    const th = (thetaDeg * Math.PI) / 180;
    const c2 = Math.cos(2 * th);
    const s2 = Math.sin(2 * th);
    const avg = (sx + sy) / 2;
    const diff = (sx - sy) / 2;
    const R = Math.hypot(diff, txy);
    const s1 = avg + R;
    const s2p = avg - R;
    const sn = avg + diff * c2 + txy * s2;
    const tnt = -diff * s2 + txy * c2;
    const thetaPDeg = 0.5 * (Math.atan2(txy, diff) * 180) / Math.PI;
    return { isPure, sx, sy, txy, thetaDeg, th, avg, diff, R, s1, s2p, sn, tnt, thetaPDeg };
  }

  window.registerScene({
    id: 'stress-cut-mohr3d',
    title: '경사 절단면 응력 변환과 모어원 동기',
    enTitle: 'Inclined-Plane Stress Transformation & Mohr Circle Sync',
    pillar: '고체·파괴·FEM',
    courses: ['고체역학'],
    unit: '11장 · 응력 변환',
    question: '외부 하중이 같은데 절단면을 θ만큼 기울이면 법선·전단응력이 왜 모어원에서 정확히 2θ만큼 돌까요?',
    thumbAt: 0.52,
    camera: { pos: [3.8, 3.2, 6.2], target: [0, -0.35, 0], fov: 36, span: 5.4 },
    hasCutaway:true,liveDiagram:true,
    period: 10,
    variants: [
      { id: 'general', label: '일반 평면응력 조합', presetParams: { theta: 25, tau: 30 } },
      { id: 'pure_shear', label: '순수 전단(비틀림 상태)', presetParams: { theta: 45, tau: 40 } }
    ],
    params: [
      { key: 'theta', label: '목표 절단각 θ', min: -90, max: 90, step: 1, default: 25, unit: '°' },
      { key: 'tau', label: '전단응력 τxy', min: 0, max: 60, step: 1, default: 30, unit: 'MPa' }
    ],
    stages: [
      { at: 0.0, title: '1. 외부 하중 평형', desc: '수직응력 σx, σy와 전단응력 τxy가 평형을 이루는 사각 막대를 준비합니다.' },
      { at: 0.25, title: '2. 경사면 가상 절단', desc: '법선이 x축에서 θ만큼 회전한 가상 평면으로 막대를 갈라 내부력을 드러냅니다.' },
      { at: 0.55, title: '3. 모어원 2θ 동기', desc: '절단각이 θ 돌 때 삼각함수 배각(2θ) 항 때문에 모어원 응력점은 정확히 2θ 회전합니다.' },
      { at: 0.80, title: '4. 주응력면 확인', desc: '전단응력 τnt = 0이 되는 각도 θₚ에서 법선응력이 최대·최소 주응력 σ₁, σ₂에 도달합니다.' }
    ],
    parts: [
      { id: 'barL', name: '기준 절단 블록', role: '절단면 왼쪽 자유물체' },
      { id: 'barR', name: '분리 절단 블록', role: '내부 응력 노출을 위해 분리된 우측 블록' },
      { id: 'vecN', name: '법선응력 σn 벡터', role: '경사 절단면에 수직으로 작용하는 응력' },
      { id: 'vecT', name: '전단응력 τnt 벡터', role: '경사 절단면에 평행으로 작용하는 응력' },
      { id: 'elem', name: '내부 응력 요소', role: '절단면 중심의 미소 평면응력 블록' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const hw = 2.0, hh = 0.72, depth = 1.15;
      const barY = -0.35;

      // 받침대와 지지 기둥 (바닥 y = -2.2 연결)
      root.add(makePedestal(4.9, 0.24, 2.0, 0, 0));
      const supBaseH = Math.abs(FLOOR_Y + 0.24 - (barY - hh));
      const supL = CAD.box(0.45, supBaseH, 0.9, 'die', { bevel: 0 });
      supL.position.set(-1.55, FLOOR_Y + 0.24 + supBaseH / 2, 0);
      const supR = CAD.box(0.45, supBaseH, 0.9, 'die', { bevel: 0 });
      supR.position.set(1.55, supL.position.y, 0);
      root.add(supL, supR);

      const leftWrap = new T.Group();
      leftWrap.position.y = barY;
      const rightWrap = new T.Group();
      rightWrap.position.y = barY;
      CAD.tag(leftWrap, 'barL');
      CAD.tag(rightWrap, 'barR');
      root.add(leftWrap, rightWrap);

      // 미소 응력 요소 (cutaway에서 강조)
      const elemGrp = new T.Group();
      elemGrp.position.y = barY;
      const elemBox = CAD.box(0.46, 0.46, 0.46, 'fluid', { partId: 'elem' });
      elemGrp.add(elemBox);
      elemGrp.visible = !!ctx.cutaway;
      root.add(elemGrp);

      // 응력 벡터
      const arrowN = CAD.arrow3D([0, 0, 0], [1, 0, 0], 0x38bdf8, { partId: 'vecN', shaftR: 0.042, headR: 0.11, headLen: 0.24 });
      const arrowT = CAD.arrow3D([0, 0, 0], [0, 1, 0], 0xf59e0b, { partId: 'vecT', shaftR: 0.038, headR: 0.10, headLen: 0.22 });
      const arrowSxL = CAD.arrow3D([0, 0, 0], [-1, 0, 0], 0xef4444, { shaftR: 0.034, headR: 0.09, headLen: 0.2 });
      const arrowSxR = CAD.arrow3D([0, 0, 0], [1, 0, 0], 0xef4444, { shaftR: 0.034, headR: 0.09, headLen: 0.2 });
      const arrowSyT = CAD.arrow3D([0, 0, 0], [0, 1, 0], 0x2dd4bf, { shaftR: 0.03, headR: 0.08, headLen: 0.18 });
      const arrowSyB = CAD.arrow3D([0, 0, 0], [0, -1, 0], 0x2dd4bf, { shaftR: 0.03, headR: 0.08, headLen: 0.18 });
      const arrowSyTR = CAD.arrow3D([0, 0, 0], [0, 1, 0], 0x2dd4bf, { shaftR: 0.03, headR: 0.08, headLen: 0.18 });
      const arrowSyBR = CAD.arrow3D([0, 0, 0], [0, -1, 0], 0x2dd4bf, { shaftR: 0.03, headR: 0.08, headLen: 0.18 });
      const arrowTauTop = CAD.arrow3D([0, 0, 0], [1, 0, 0], 0xf97316, { shaftR: 0.028, headR: 0.075, headLen: 0.17 });
      const arrowTauBot = CAD.arrow3D([0, 0, 0], [-1, 0, 0], 0xf97316, { shaftR: 0.028, headR: 0.075, headLen: 0.17 });
      const arrowTauTopR = CAD.arrow3D([0, 0, 0], [1, 0, 0], 0xf97316, { shaftR: 0.028, headR: 0.075, headLen: 0.17 });
      const arrowTauBotR = CAD.arrow3D([0, 0, 0], [-1, 0, 0], 0xf97316, { shaftR: 0.028, headR: 0.075, headLen: 0.17 });
      root.add(arrowN, arrowT, arrowSxL, arrowSxR, arrowSyT, arrowSyB, arrowSyTR, arrowSyBR, arrowTauTop, arrowTauBot, arrowTauTopR, arrowTauBotR);

      // 기준 x축선
      root.add(makeLine([[-2.7, barY, depth / 2 + 0.05], [2.7, barY, depth / 2 + 0.05]], 0x64748b, 0.7));

      let lastAngle = NaN;
      let lastCut = null;

      function rebuildBar(thetaDeg, isCut) {
        CAD.dispose(leftWrap);
        CAD.dispose(rightWrap);
        leftWrap.clear();
        rightWrap.clear();

        const th = (thetaDeg * Math.PI) / 180;
        const nx = Math.cos(th);
        const ny = Math.sin(th);
        const polyL = clipRectHalfPlane(hw, hh, nx, ny, false);
        const polyR = clipRectHalfPlane(hw, hh, nx, ny, true);
        const bodyMat = isCut ? 'ghost' : 'stock';
        const gL = buildClippedBarHalf(polyL, depth, CAD.mat[bodyMat], CAD.mat.cutCap, nx, ny);
        const gR = buildClippedBarHalf(polyR, depth, CAD.mat[isCut ? 'ghost' : 'steelLight'], CAD.mat.cutCap, -nx, -ny);
        leftWrap.add(gL);
        rightWrap.add(gR);
        CAD.tag(leftWrap, 'barL');
        CAD.tag(rightWrap, 'barR');
      }

      return {
        root,
        update(state) {
          const m = mohrState(state);
          const nx = Math.cos(m.th);
          const ny = Math.sin(m.th);
          const tx = -ny;
          const ty = nx;

          if (Math.abs(m.thetaDeg - lastAngle) > 0.04 || state.cutaway !== lastCut) {
            rebuildBar(m.thetaDeg, !!state.cutaway);
            lastAngle = m.thetaDeg;
            lastCut = !!state.cutaway;
          }

          // 분리 갭 애니메이션 (p=0.2..0.95)
          const sepOpen = state.cutaway
            ? .34+.64*CAD.smooth(state.p,.07,.49)
            : CAD.smooth(state.p, 0.14, 0.34) * 0.72 * (1 - 0.15 * CAD.smooth(state.p, 0.85, 1.0));
          leftWrap.position.set(-nx * sepOpen * 0.42, barY - ny * sepOpen * 0.42, 0);
          rightWrap.position.set(nx * sepOpen * 0.82, barY + ny * sepOpen * 0.82, 0);

          // 법선/전단응력 벡터
          const ox = -nx * sepOpen * 0.42;
          const oy = barY - ny * sepOpen * 0.42;
          const nLen = Math.max(0.18, Math.min(1.5, Math.abs(m.sn) / 48 + 0.16));
          const nDir = m.sn >= 0 ? 1 : -1;
          if (nDir > 0) {
            CAD.updateArrow3D(arrowN, [ox, oy, 0], [ox + nx * nLen, oy + ny * nLen, 0]);
          } else {
            CAD.updateArrow3D(arrowN, [ox + nx * nLen, oy + ny * nLen, 0], [ox, oy, 0]);
          }
          arrowN.visible = Math.abs(m.sn) > 0.8;

          const tLen = Math.max(0.16, Math.min(1.35, Math.abs(m.tnt) / 48 + 0.14));
          const tDir = m.tnt >= 0 ? 1 : -1;
          CAD.updateArrow3D(arrowT, [ox + nx * 0.06, oy + ny * 0.06, 0], [ox + nx * 0.06 + tx * tDir * tLen, oy + ny * 0.06 + ty * tDir * tLen, 0]);
          arrowT.visible = Math.abs(m.tnt) > 0.8;

          // 미소 응력 요소 회전 동기
          elemGrp.visible = !!state.cutaway;
          elemGrp.rotation.z = m.th;

          // 외부 하중 화살표
          const showExt = !m.isPure;
          arrowSxL.visible = showExt;
          arrowSxR.visible = showExt;
          arrowSyT.visible = showExt;
          arrowSyB.visible = showExt;
          arrowSyTR.visible = showExt;
          arrowSyBR.visible = showExt;
          if (showExt) {
            const xL = leftWrap.position.x - hw;
            const xR = rightWrap.position.x + hw;
            const yL = leftWrap.position.y;
            const yR = rightWrap.position.y;
            CAD.updateArrow3D(arrowSxL, [xL - 0.1, yL, 0], [xL - 0.95, yL, 0]);
            CAD.updateArrow3D(arrowSxR, [xR + 0.1, yR, 0], [xR + 0.95, yR, 0]);
            // σy = -20 MPa (압축 → 좌·우 블록 모두 안쪽으로 누름, 자유물체 평형 쌍)
            CAD.updateArrow3D(arrowSyT, [xL + 0.55, yL + hh + 0.72, 0], [xL + 0.55, yL + hh + 0.05, 0]);
            CAD.updateArrow3D(arrowSyB, [xL + 0.55, yL - hh - 0.72, 0], [xL + 0.55, yL - hh - 0.05, 0]);
            CAD.updateArrow3D(arrowSyTR, [xR - 0.55, yR + hh + 0.72, 0], [xR - 0.55, yR + hh + 0.05, 0]);
            CAD.updateArrow3D(arrowSyBR, [xR - 0.55, yR - hh - 0.72, 0], [xR - 0.55, yR - hh - 0.05, 0]);
          }
          const tauOn = m.txy > 0.5;
          arrowTauTop.visible = tauOn;
          arrowTauBot.visible = tauOn;
          arrowTauTopR.visible = tauOn;
          arrowTauBotR.visible = tauOn;
          if (tauOn) {
            const ts = Math.max(0.25, m.txy / 65) * 1.1;
            const lx = leftWrap.position.x - 0.85;
            const ly = leftWrap.position.y;
            const rx = rightWrap.position.x + 0.85;
            const ry = rightWrap.position.y;
            CAD.updateArrow3D(arrowTauTop, [lx - ts / 2, ly + hh + 0.12, 0], [lx + ts / 2, ly + hh + 0.12, 0]);
            CAD.updateArrow3D(arrowTauBot, [lx + ts / 2, ly - hh - 0.12, 0], [lx - ts / 2, ly - hh - 0.12, 0]);
            CAD.updateArrow3D(arrowTauTopR, [rx - ts / 2, ry + hh + 0.12, 0], [rx + ts / 2, ry + hh + 0.12, 0]);
            CAD.updateArrow3D(arrowTauBotR, [rx + ts / 2, ry - hh - 0.12, 0], [rx - ts / 2, ry - hh - 0.12, 0]);
          }

          // 지지대 위치 동기 (절단 각도 ±90° 포함 실제 하면에 밀착)
          const pL = clipRectHalfPlane(hw, hh, nx, ny, false);
          const pR = clipRectHalfPlane(hw, hh, nx, ny, true);
          const minYL = pL.length ? Math.min(...pL.map(pt => pt[1])) : -hh;
          const minYR = pR.length ? Math.min(...pR.map(pt => pt[1])) : -hh;
          const minXL = pL.length ? Math.min(...pL.map(pt => pt[0])) : -hw;
          const maxXL = pL.length ? Math.max(...pL.map(pt => pt[0])) : 0;
          const minXR = pR.length ? Math.min(...pR.map(pt => pt[0])) : 0;
          const maxXR = pR.length ? Math.max(...pR.map(pt => pt[0])) : hw;
          const supXL = leftWrap.position.x + CAD.clamp(-1.45, minXL + 0.25, maxXL - 0.25);
          const supXR = rightWrap.position.x + CAD.clamp(1.45, minXR + 0.25, maxXR - 0.25);
          const hL = Math.max(0.15, (leftWrap.position.y + minYL - 0.005) - (FLOOR_Y + 0.24));
          const hR = Math.max(0.15, (rightWrap.position.y + minYR - 0.005) - (FLOOR_Y + 0.24));
          supL.scale.y = hL / supBaseH;
          supR.scale.y = hR / supBaseH;
          supL.position.set(supXL, FLOOR_Y + 0.24 + hL / 2, 0);
          supR.position.set(supXR, FLOOR_Y + 0.24 + hR / 2, 0);
        },
        anchors(state) {
          const m = mohrState(state);
          const nx = Math.cos(m.th), ny = Math.sin(m.th);
          const sepOpen = state.cutaway
            ? .34 + .64 * CAD.smooth(state.p, .07, .49)
            : CAD.smooth(state.p, 0.14, 0.34) * 0.72 * (1 - 0.15 * CAD.smooth(state.p, 0.85, 1.0));
          const ox = -nx * sepOpen * 0.42;
          const oy = barY - ny * sepOpen * 0.42;
          const rx = nx * sepOpen * 0.82;
          const ry = barY + ny * sepOpen * 0.82;
          return {
            barL: [ox - 1.35, oy + 0.38, 0.35],
            barR: [rx + 1.45, ry + 0.38, 0.35],
            vecN: [ox + nx * 0.78, oy + ny * 0.78, 0.25],
            vecT: [ox - ny * 0.65, oy + nx * 0.65, 0.25],
            elem: [0, barY - 0.32, 0.35]
          };
        }
      };
    },
    readout(state) {
      const m = mohrState(state);
      return [
        ['절단각 θ / 2θ', `${fmt(m.thetaDeg, 0)}° / ${fmt(m.thetaDeg * 2, 0)}°`],
        ['σn (법선응력)', `${fmt(m.sn, 1)} MPa`],
        ['τnt (전단응력)', `${fmt(m.tnt, 1)} MPa`],
        ['중심 C / 반지름 R', `${fmt(m.avg, 1)} / ${fmt(m.R, 1)} MPa`],
        ['주응력 σ₁, σ₂', `${fmt(m.s1, 1)}, ${fmt(m.s2p, 1)} MPa`]
      ];
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const m = mohrState({ ...state, p });
      const idx = stageInfo?.index ?? 0;
      const barY = -0.35;
      const nx = Math.cos(m.th), ny = Math.sin(m.th);
      const tx = -ny, ty = nx;
      const sepOpen = state.cutaway
        ? 0.34 + 0.64 * CAD.smooth(p, 0.07, 0.49)
        : CAD.smooth(p, 0.14, 0.34) * 0.72 * (1 - 0.15 * CAD.smooth(p, 0.85, 1.0));
      const ox = -nx * sepOpen * 0.42;
      const oy = barY - ny * sepOpen * 0.42;
      if (idx === 0) {
        return [
          { kind: 'datum', baseFrom: [-2.4, barY, 0.62], baseTo: [2.4, barY, 0.62], label: '기준 x축 (θ=0°)', color: '#94a3b8' },
          m.isPure
            ? { kind: 'vector', from: [-1.2, barY + 0.84, 0.1], to: [-0.2, barY + 0.84, 0.1], label: `τxy=${fmt(m.txy, 0)} MPa`, color: '#f97316' }
            : { kind: 'vector', from: [2.1, barY, 0], to: [3.0, barY, 0], label: `σx=${fmt(m.sx, 0)} MPa`, color: '#ef4444' }
        ];
      }
      if (idx === 1) {
        return [
          { kind: 'datum', baseFrom: [-2.4, barY, 0.62], baseTo: [2.4, barY, 0.62], label: `절단각 θ=${fmt(m.thetaDeg, 0)}°`, color: '#2dd4bf' },
          { kind: 'dim', from: [ox, oy, 0.6], to: [nx * sepOpen * 0.82, barY + ny * sepOpen * 0.82, 0.6], offset: 26, label: '절단면 분리 간극', color: '#f59e0b' }
        ];
      }
      if (idx === 2) {
        const nLen = Math.max(0.35, Math.min(1.4, Math.abs(m.sn) / 48 + 0.2));
        const tLen = Math.max(0.32, Math.min(1.2, Math.abs(m.tnt) / 48 + 0.18));
        const nS = m.sn >= 0 ? 1 : -1;
        const tS = m.tnt >= 0 ? 1 : -1;
        return [
          { kind: 'vector', from: [ox, oy, 0.15], to: [ox + nx * nS * nLen, oy + ny * nS * nLen, 0.15], drawArrow: false, label: `σn=${fmt(m.sn, 1)} MPa`, color: '#38bdf8' },
          { kind: 'vector', from: [ox, oy, 0.15], to: [ox + tx * tS * tLen, oy + ty * tS * tLen, 0.15], drawArrow: false, label: `τnt=${fmt(m.tnt, 1)} MPa`, color: '#f59e0b' }
        ];
      }
      return [
        { kind: 'datum', baseFrom: [-2.4, barY, 0.62], baseTo: [2.4, barY, 0.62], label: `주응력각 θₚ=${fmt(m.thetaPDeg, 1)}°`, color: '#2dd4bf' },
        { kind: 'pin', at: [ox + nx * 0.7, oy + ny * 0.7, 0.15], label: `σ₁=${fmt(m.s1, 0)} · σ₂=${fmt(m.s2p, 0)}`, color: '#ef4444' }
      ];
    },
    render2D(state) {
      const m = mohrState(state);
      let s = '';

      // 좌측: 회전된 2D 평면응력 요소
      const ex = 90, ey = 148, es = 34;
      const c = Math.cos(m.th), sn = Math.sin(m.th);
      // θ CCW 회전 (화면 y 아래 방향 → 표준 좌표 (cosθ, sinθ) → 화면 (cosθ, -sinθ))
      const pt = (u, v) => [ex + u * c - v * sn, ey - (u * sn + v * c)];
      const sq = [pt(-es, -es), pt(es, -es), pt(es, es), pt(-es, es)];
      s += SVG.polygon(sq, '#162b3d', '#38bdf8', 1.8);
      // 기준 x축
      s += SVG.polyline([[ex - 62, ey], [ex + 62, ey]], '#475569', 1.0, '3 3');
      // 법선 n 방향 화살표
      const nx = c, ny = -sn;
      const tx = -sn, ty = -c;
      const f0 = pt(es, 0);
      const nLen = 14 + Math.min(28, Math.abs(m.sn) * 0.38);
      if (m.sn >= 0) s += SVG.arrow(f0[0], f0[1], f0[0] + nx * nLen, f0[1] + ny * nLen, '#38bdf8', 2.2);
      else s += SVG.arrow(f0[0] + nx * nLen, f0[1] + ny * nLen, f0[0], f0[1], '#ef4444', 2.2);
      // 전단 t 방향 화살표 (양의 τnt는 면 위쪽 +t 방향 기준 표시)
      const tLen = 10 + Math.min(24, Math.abs(m.tnt) * 0.34);
      const tSign = m.tnt >= 0 ? 1 : -1;
      const f1 = pt(es + 6, 0);
      s += SVG.arrow(f1[0] - tx * tSign * (tLen * 0.45), f1[1] - ty * tSign * (tLen * 0.45), f1[0] + tx * tSign * (tLen * 0.55), f1[1] + ty * tSign * (tLen * 0.55), '#f59e0b', 2.0);
      s += SVG.badge(90, 56, `물리 절단면 (θ = ${fmt(m.thetaDeg, 0)}°)`, '#cbd5e1', 'middle');
      s += SVG.badge(90, 232, `σn = ${fmt(m.sn, 1)}  τnt = ${fmt(m.tnt, 1)}`, '#38bdf8', 'middle');
      s += SVG.badge(90, 250, `주응력각 θₚ = ${fmt(m.thetaPDeg, 1)}°`, '#94a3b8', 'middle');
      if (Math.abs(m.thetaDeg) > 3) {
        s += SVG.arcArrow(ex, ey, 22, 0, m.thetaDeg, '#2dd4bf', '');
      }

      // 구분선
      s += `<line x1="184" y1="40" x2="184" y2="256" stroke="#1e3449" stroke-width="1" stroke-dasharray="3 3"/>`;

      // 우측: 모어원 (+τ 아래 방향 → 물리 +θ CCW = 모어원 +2θ CCW 일치)
      const cx0 = 296, cy0 = 148;
      const maxAbs = Math.max(45, Math.abs(m.avg) + m.R + 12);
      const sc = 78 / maxAbs;
      const px = sig => cx0 + (sig - m.avg) * sc * 0.92;
      const py = tau => cy0 + tau * sc;
      const cX = cx0;
      const rad = Math.max(12, m.R * sc);

      // 축
      s += `<line x1="196" y1="${cy0}" x2="398" y2="${cy0}" stroke="#64748b" stroke-width="1.3"/>`;
      const zeroX = cx0 - m.avg * sc * 0.92;
      if (zeroX >= 198 && zeroX <= 394) {
        s += `<line x1="${zeroX.toFixed(1)}" y1="54" x2="${zeroX.toFixed(1)}" y2="238" stroke="#475569" stroke-width="1.1"/>`;
      }
      s += `<text x="401" y="${cy0 + 4}" text-anchor="end" fill="#94a3b8" font-size="10">σ</text>`;
      s += `<text x="${Math.min(390, Math.max(202, zeroX + 5)).toFixed(1)}" y="242" fill="#94a3b8" font-size="9.5">+τ(하향)</text>`;

      // 모어원 원주
      s += `<circle cx="${cX}" cy="${cy0}" r="${rad.toFixed(1)}" fill="rgba(45,212,191,0.08)" stroke="#2dd4bf" stroke-width="2.0"/>`;

      // X점(θ=0), N점(현재 θ)
      const xPt = [px(m.sx), py(m.txy)];
      const nPt = [px(m.sn), py(m.tnt)];
      s += `<line x1="${cX}" y1="${cy0}" x2="${xPt[0].toFixed(1)}" y2="${xPt[1].toFixed(1)}" stroke="#64748b" stroke-width="1.3" stroke-dasharray="3 2"/>`;
      s += `<line x1="${cX}" y1="${cy0}" x2="${nPt[0].toFixed(1)}" y2="${nPt[1].toFixed(1)}" stroke="#f59e0b" stroke-width="2.2"/>`;
      s += `<circle cx="${cX}" cy="${cy0}" r="3.2" fill="#e2e8f0"/>`;
      s += `<circle cx="${xPt[0].toFixed(1)}" cy="${xPt[1].toFixed(1)}" r="4.0" fill="#94a3b8"/>`;
      s += `<circle cx="${nPt[0].toFixed(1)}" cy="${nPt[1].toFixed(1)}" r="5.0" fill="#f59e0b" stroke="#0b1520" stroke-width="1.5"/>`;

      // 2θ 호 표시
      const angX = (Math.atan2(-(xPt[1] - cy0), xPt[0] - cX) * 180) / Math.PI;
      const dAng = 2 * m.thetaDeg;
      if (Math.abs(dAng) > 4 && rad > 22) {
        s += SVG.arcArrow(cX, cy0, Math.min(28, rad * 0.45), angX, angX + dAng, '#2dd4bf', `2θ`);
      }

      // 주응력 점
      const s1x = px(m.s1), s2x = px(m.s2p);
      s += `<circle cx="${s1x.toFixed(1)}" cy="${cy0}" r="3.5" fill="#ef4444"/>`;
      s += `<circle cx="${s2x.toFixed(1)}" cy="${cy0}" r="3.5" fill="#38bdf8"/>`;

      s += SVG.badge(296, 56, `모어원 (회전각 2θ = ${fmt(m.thetaDeg * 2, 0)}°)`, '#2dd4bf', 'middle');
      s += SVG.badge(296, 254, `C=${fmt(m.avg, 0)} · R=τmax=${fmt(m.R, 1)} · σ₁=${fmt(m.s1, 0)} · σ₂=${fmt(m.s2p, 0)}`, '#cbd5e1', 'middle');
      return SVG.wrap(s, '응력 변환과 모어원 2θ 동기', m.isPure ? '순수 전단 상태' : '일반 평면응력');
    },
    info: {
      mechanism: '응력 텐서는 2차 텐서이므로 좌표축을 θ만큼 회전하면 변환 식에 cos2θ와 sin2θ가 등장합니다. 그래서 모어원에서는 반지름 R을 유지한 채 기준점 X에서 정확히 2θ만큼 회전한 위치가 경사 절단면의 (σn, τnt)를 가리킵니다.',
      pitfall: '모어원의 회전 각도를 물리 각도 θ와 혼동해 절반만 돌리거나, 전단응력 부호 규약(+τ 아래 방향 시 CCW가 양)을 반대로 읽으면 주응력 방향이 90° 어긋납니다.',
      checkQ: '순수 전단(σx = σy = 0, τxy = 40 MPa) 상태에서 주응력이 나타나는 절단각 θₚ와 σ₁, σ₂ 값은 얼마인가요?',
      checkA: '중심 C = 0, 반지름 R = 40 MPa이므로 모어원 기준점(0, 40)에서 90°(2θₚ) 회전하면 θₚ = ±45°에서 전단응력이 0이 되고, σ₁ = +40 MPa, σ₂ = −40 MPa가 나타납니다.',
      assumptions: '평면응력(σz = τxz = τyz = 0)과 선형 탄성 등방성 재료를 가정하며, 그림의 절단 갭은 내부력 벡터를 보기 쉽게 벌린 연출입니다.',
      refs: [
        ['Mohr circle (Wikipedia)', 'https://en.wikipedia.org/wiki/Mohr%27s_circle'],
        ['Plane stress transformation', 'https://en.wikipedia.org/wiki/Cauchy_stress_tensor']
      ]
    }
  });

  /* ════════════════════════════════════════════════════════════
   * 장면 2: 원형축 vs 사각축 뒤틀림(Warping)과 박벽관 전단흐름
   * ════════════════════════════════════════════════════════════ */
  function torsionCalc(state) {
    const Tval = safeNum(state.params.torque, 60); // N·m
    const G = 77e9; // 강재 전단탄성계수 Pa
    const L = 1.0; // m
    const isThin = state.variantId === 'thinwall_compare';

    // 원형축 r=14 mm vs 동일 단면적 사각축 a=r*sqrt(pi)=24.81 mm
    const r = 0.014;
    const Jcirc = (Math.PI * Math.pow(r * 2, 4)) / 32;
    const tauCirc = (Tval * r) / Jcirc / 1e6;
    const phiCirc = ((Tval * L) / (G * Jcirc)) * (180 / Math.PI);

    const a = r * Math.sqrt(Math.PI);
    const tauSq = Tval / (0.208 * Math.pow(a, 3)) / 1e6;
    const phiSq = ((Tval * L) / (0.1406 * G * Math.pow(a, 4))) * (180 / Math.PI);

    // 박벽관 rm=20 mm, t=2 mm (폐단면 vs 슬릿 개방관)
    const rm = 0.020;
    const t = 0.002;
    const Am = Math.PI * rm * rm;
    const q = Tval / (2 * Am); // N/m
    const Jcl = 2 * Math.PI * Math.pow(rm, 3) * t;
    const Jop = (1 / 3) * (2 * Math.PI * rm) * Math.pow(t, 3);
    const tauCl = q / t / 1e6;
    const tauOp = (Tval / ((1 / 3) * 2 * Math.PI * rm * t * t)) / 1e6;
    const phiCl = ((Tval * L) / (G * Jcl)) * (180 / Math.PI);
    const phiOp = ((Tval * L) / (G * Jop)) * (180 / Math.PI);
    const stiffRatio = Jcl / Jop; // 3*(rm/t)^2 = 300
    return { isThin, Tval, tauCirc, phiCirc, tauSq, phiSq, q, tauCl, tauOp, phiCl, phiOp, stiffRatio };
  }

  window.registerScene({
    id: 'torsion-warping-thinwall',
    title: '원형축 vs 사각축 뒤틀림(Warping)과 박벽관 전단흐름',
    enTitle: 'Circular vs Rectangular Torsion Warping & Thin-Wall Shear Flow',
    pillar: '고체·파괴·FEM',
    courses: ['고체역학'],
    unit: '9장 · 비틀림',
    question: '왜 사각축은 모서리에서 전단응력이 0이고, 박벽관은 얇은 슬릿 하나만 내어도 강성이 300분의 1로 무너질까요?',
    thumbAt: 0.62,
    camera: { pos: [4.8, 3.2, 5.8], target: [0.3, -0.35, 0], fov: 36, span: 5.8 },
    hasCutaway: false,
    period: 9,
    variants: [
      { id: 'solid_compare',
        stages:[
          {at:0,title:'같은 토크',desc:'단면적과 길이가 같은 원형축과 사각축에 동일한 토크를 가합니다.'},
          {at:.3,title:'비틀림각',desc:'두 축의 비틀림각은 실제 각도의 40배로 표시합니다. 수치는 최종 하중 기준입니다.'},
          {at:.58,title:'면외 뒤틀림',desc:'원형축은 단면이 평면을 유지합니다. 사각축에서는 축 방향 변위가 위치에 따라 달라집니다.'},
          {at:.82,title:'전단응력',desc:'사각축의 전단응력은 바깥 모서리에서 0이며 각 변 중앙에서 최대입니다.'}
        ], label: '원형축(평면 유지) vs 사각축(면외 뒤틀림)', presetParams: { torque: 60 } },
      { id: 'thinwall_compare', label: '폐단면 박벽관 vs 슬릿 개방관(강성 급락)', presetParams: { torque: 40 } }
    ],
    params: [
      { key: 'torque', label: '토크 T', min: 10, max: 100, step: 5, default: 60, unit: 'N·m' }
    ],
    stages: [
      { at: 0.0, title: '1. 기준 단면 정렬', desc: '고정 벽면에 두 축을 나란히 물려 무부하 격자선을 정렬합니다.' },
      { at: 0.25, title: '2. 토크 인가와 비틀림각', desc: '자유단에 토크 T를 가하면 원형 단면은 평면을 유지하지만 비원형 단면은 변형합니다.' },
      { at: 0.58, title: '3. 뒤틀림 · 슬릿 어긋남', desc: '사각축은 말안장 형태로 면외 뒤틀림이 생기며, 개방관은 슬릿 양변이 축 방향으로 크게 어긋납니다.' },
      { at: 0.82, title: '4. 응력·강성 극적 차이', desc: '폐단면은 닫힌 전단흐름 q가 토크를 효율적으로 받아 개방관보다 수백 배 단단합니다.' }
    ],
    parts: [
      { id: 'wall', name: '고정 벽체', role: '두 축의 반력 토크를 지지하는 고정단' },
      { id: 'backShaft', name: '원형/폐단면 축', role: '평면 유지 또는 닫힌 전단흐름으로 강성 확보' },
      { id: 'frontShaft', name: '사각/개방관 축', role: '면외 뒤틀림 또는 전단흐름 단절로 변형 급증' },
      { id: 'warpFace', name: '자유단 단면', role: '전단응력 분포와 면외 뒤틀림을 시각화한 면' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isThin = ctx.variantId === 'thinwall_compare';
      const baseY = -0.35;
      const L = 3.4;

      // 고정 벽체 + 바닥 받침 (y = -2.2 연결)
      root.add(makePedestal(5.4, 0.24, 3.0, 0.25, 0));
      const wall = CAD.box(0.42, 2.75, 2.8, 'die', { bevel: 0.03, partId: 'wall' });
      wall.position.set(-1.9, FLOOR_Y + 0.24 + 2.75 / 2, 0);
      const freeBrgRing = CAD.tubeHollow(0.60, 0.478, 0.16, 'die', { axis: 'x', segs: 28, partId: 'wall' });
      freeBrgRing.position.set(-1.69 + L - 0.08, baseY + 0.15, -0.78);
      const freeStanchionH = (baseY + 0.15 - 0.58) - (FLOOR_Y + 0.24);
      const freeStanchion = CAD.box(0.20, freeStanchionH, 0.54, 'die', { partId: 'wall' });
      freeStanchion.position.set(-1.69 + L - 0.08, FLOOR_Y + 0.24 + freeStanchionH / 2, -0.78);
      // 전방 사각축·개방관용 하부 개방형 U-요크 지지대 (자유단 슬릿·뒤틀림 시야 유지 + 지지 대칭)
      const freeBrgRingF = CAD.tubeHollow(0.60, 0.478, 0.16, 'die', { axis: 'x', segs: 28, partId: 'wall' });
      freeBrgRingF.position.set(-1.69 + L - 0.10, baseY + 0.15, 0.78);
      const freeStanchionF = CAD.box(0.20, freeStanchionH, 0.54, 'die', { partId: 'wall' });
      freeStanchionF.position.set(-1.69 + L - 0.10, FLOOR_Y + 0.24 + freeStanchionH / 2, 0.78);
      root.add(wall, freeBrgRing, freeStanchion, freeBrgRingF, freeStanchionF);

      const backGrp = new T.Group();
      backGrp.position.set(-1.69, baseY + 0.15, -0.78);
      const frontGrp = new T.Group();
      frontGrp.position.set(-1.69, baseY + 0.15, 0.78);
      CAD.tag(backGrp, 'backShaft');
      CAD.tag(frontGrp, 'frontShaft');
      root.add(backGrp, frontGrp);

      // 비틀림 변형 가능한 정밀 격자 메쉬 생성기
      function buildDeformableBar(mode) {
        const segX = 24, segP = 20;
        const pos = [];
        const col = [];
        const idx = [];
        const basePts = [];
        const R = 0.44;
        const a = 0.39;
        const openGap = mode === 'open';
        const phiMax = openGap ? TAU * 0.90 : TAU;
        const phiStart = openGap ? TAU * 0.05 : 0;

        for (let i = 0; i <= segX; i++) {
          const u = i / segX;
          for (let j = 0; j <= segP; j++) {
            const v = j / segP;
            let py = 0, pz = 0, stress01 = 0;
            if (mode === 'circle') {
              const ang = v * TAU;
              py = R * Math.cos(ang);
              pz = R * Math.sin(ang);
              stress01 = 0.55;
            } else if (mode === 'square') {
              const perim = v * 4;
              if (perim < 1) { py = a; pz = -a + 2 * a * perim; }
              else if (perim < 2) { py = a - 2 * a * (perim - 1); pz = a; }
              else if (perim < 3) { py = -a; pz = a - 2 * a * (perim - 2); }
              else { py = -a + 2 * a * (perim - 3); pz = -a; }
              // 모서리 τ=0, 변 중앙 τ=max
              const edgeD = Math.min(Math.abs(py - a), Math.abs(py + a), Math.abs(pz - a), Math.abs(pz + a));
              stress01 = Math.max(0, 1 - Math.hypot(Math.abs(py) - a, Math.abs(pz) - a) / (a * 0.85));
              if (edgeD < 0.01) stress01 = 1 - Math.abs(Math.abs(py - a) < 0.01 || Math.abs(py + a) < 0.01 ? pz : py) / a;
            } else {
              const ang = phiStart + v * phiMax;
              py = R * Math.cos(ang);
              pz = R * Math.sin(ang);
              stress01 = mode === 'open' ? 0.88 : 0.42;
            }
            basePts.push([u * L, py, pz, u, v, stress01]);
            pos.push(u * L, py, pz);
            const c = CAD.heatColor(stress01);
            col.push(c.r, c.g, c.b);
          }
        }
        for (let i = 0; i < segX; i++) {
          for (let j = 0; j < segP; j++) {
            const p0 = i * (segP + 1) + j;
            const p1 = p0 + 1;
            const p2 = p0 + (segP + 1);
            const p3 = p2 + 1;
            idx.push(p0, p2, p1, p1, p2, p3);
          }
        }
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
        geo.setIndex(idx);
        geo.computeVertexNormals();
        const mat = new T.MeshStandardMaterial({
          vertexColors: true,
          metalness: 0.25,
          roughness: 0.42,
          side: T.DoubleSide
        });
        const mesh = new T.Mesh(geo, mat);
        // 동적 격자선(변형과 함께 갱신되는 모선·원주 기준선)
        const wireSegs = [];
        for (let i = 0; i <= segX; i += 4) {
          for (let j = 0; j < segP; j++) wireSegs.push(i * (segP + 1) + j, i * (segP + 1) + j + 1);
        }
        for (let j = 0; j <= segP; j += 5) {
          for (let i = 0; i < segX; i++) wireSegs.push(i * (segP + 1) + j, (i + 1) * (segP + 1) + j);
        }
        const wireGeo = new T.BufferGeometry();
        wireGeo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(wireSegs.length * 3), 3));
        const wire = new T.LineSegments(wireGeo, new T.LineBasicMaterial({ color: 0x0b1622, transparent: true, opacity: 0.42 }));
        wire.raycast = () => {};
        return { mesh, wire, wireSegs, geo, basePts, segX, segP, mode };
      }

      const backModel = buildDeformableBar(isThin ? 'closed' : 'circle');
      const frontModel = buildDeformableBar(isThin ? 'open' : 'square');
      backGrp.add(backModel.mesh, backModel.wire);
      frontGrp.add(frontModel.mesh, frontModel.wire);

      // 원형/사각 단면 끝마개 및 말안장 뒤틀림 캡
      const capB = isThin
        ? CAD.tubeHollow(0.45, 0.37, 0.04, 'cutCap', { axis: 'x', partId: 'warpFace' })
        : CAD.cyl(0.44, 0.44, 0.04, 'machined', { axis: 'x', partId: 'warpFace' });
      backGrp.add(capB);

      // 축 끝 토크 화살표
      const tqArcB = CAD.arcArrow3D([L + 0.14, 0, 0], 'x', 0.56, 0.2, 2.1, 0x2dd4bf, { tubeR: 0.032 });
      const tqArcF = CAD.arcArrow3D([L + 0.14, 0, 0], 'x', 0.56, 0.2, 2.1, 0xf59e0b, { tubeR: 0.032 });
      backGrp.add(tqArcB);
      frontGrp.add(tqArcF);

      // 박벽 폐단면 내부 전단흐름 고리
      let qRing = null;
      if (isThin) {
        qRing = CAD.arcArrow3D([L + 0.05, 0, 0], 'x', 0.39, 0, TAU * 0.85, 0x38bdf8, { tubeR: 0.024 });
        backGrp.add(qRing);
      }

      // 사각축 뒤틀림 강조 그리드 캡
      let warpCapPts = null, warpCapGeo = null, warpCapMesh = null;
      if (!isThin) {
        const gN = 8;
        const pArr = [], cArr = [], iArr = [];
        warpCapPts = [];
        const a = 0.39;
        for (let i = 0; i <= gN; i++) {
          for (let j = 0; j <= gN; j++) {
            const py = -a + (2 * a * i) / gN;
            const pz = -a + (2 * a * j) / gN;
            const sEdge = Math.max(Math.abs(py), Math.abs(pz)) / a;
            // 정사각축 비틀림: 네 모서리(|py|=|pz|=a)에서 τ = 0, 네 변의 중앙에서 τ = τ_max
            const midFactor = 1 - Math.min(Math.abs(py), Math.abs(pz)) / a;
            const cVal = CAD.clamp(sEdge * midFactor);
            warpCapPts.push([py, pz]);
            pArr.push(L, py, pz);
            const c = CAD.heatColor(cVal);
            cArr.push(c.r, c.g, c.b);
          }
        }
        for (let i = 0; i < gN; i++) {
          for (let j = 0; j < gN; j++) {
            const a0 = i * (gN + 1) + j;
            const b0 = a0 + 1;
            const c0 = a0 + (gN + 1);
            const d0 = c0 + 1;
            iArr.push(a0, c0, b0, b0, c0, d0);
          }
        }
        warpCapGeo = new T.BufferGeometry();
        warpCapGeo.setAttribute('position', new T.Float32BufferAttribute(pArr, 3));
        warpCapGeo.setAttribute('color', new T.Float32BufferAttribute(cArr, 3));
        warpCapGeo.setIndex(iArr);
        warpCapGeo.computeVertexNormals();
        warpCapMesh = new T.Mesh(warpCapGeo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.25, side: T.DoubleSide }));
        warpCapMesh.userData.noCollision = true;
        CAD.tag(warpCapMesh, 'warpFace');
        frontGrp.add(warpCapMesh);
      }

      // 시각적 비틀림 업데이터
      function deformModel(model, twistRad, warpAmp, slitSlide) {
        const attr = model.geo.getAttribute('position');
        const pts = model.basePts;
        for (let k = 0; k < pts.length; k++) {
          const [bx, by, bz, u, v] = pts[k];
          const ang = twistRad * u;
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const ry = by * ca - bz * sa;
          const rz = by * sa + bz * ca;
          // 사각축 Saint-Venant 말안장 뒤틀림: w = k * y * z (면외 변위)
          const wx = warpAmp * (by * bz) * u * (u * 0.6 + 0.4);
          // 개방관 슬릿 축방향 어긋남 (비틀림 각도와 일관된 전단 미끄럼 방향)
          const sx = -slitSlide * (v - 0.5) * u;
          attr.setXYZ(k, bx + wx + sx, ry, rz);
        }
        attr.needsUpdate = true;
        model.geo.computeVertexNormals();
        if (model.wire && model.wireSegs) {
          const wa = model.wire.geometry.getAttribute('position');
          const segs = model.wireSegs;
          for (let s = 0; s < segs.length; s++) {
            const idx = segs[s];
            wa.setXYZ(s, attr.getX(idx), attr.getY(idx), attr.getZ(idx));
          }
          wa.needsUpdate = true;
        }
      }

      return {
        root,
        update(state) {
          const tc = torsionCalc(state);
          const anim = 0.25 + 0.75 * CAD.smooth(state.p, 0.08, 0.75);
          const loadScale = (tc.Tval / 60) * anim;

          if (!isThin) {
            const twistC = tc.phiCirc * Math.PI/180 * 40 * anim;
            const twistS = tc.phiSq * Math.PI/180 * 40 * anim;
            const warpA = 1.65 * loadScale;
            deformModel(backModel, twistC, 0, 0);
            deformModel(frontModel, twistS, warpA, 0);
            capB.position.x = L;
            capB.rotation.x = twistC;
            if (warpCapGeo && warpCapPts) {
              const pa = warpCapGeo.getAttribute('position');
              const ca = Math.cos(twistS), sa = Math.sin(twistS);
              for (let i = 0; i < warpCapPts.length; i++) {
                const [py, pz] = warpCapPts[i];
                const ry = py * ca - pz * sa;
                const rz = py * sa + pz * ca;
                const wx = warpA * (py * pz);
                pa.setXYZ(i, L + wx, ry, rz);
              }
              pa.needsUpdate = true;
              warpCapGeo.computeVertexNormals();
            }
            tqArcB.rotation.x = state.p * 0.9;
            tqArcF.rotation.x = state.p * 1.1;
          } else {
            const twistCl = tc.phiCl * Math.PI/180 * 18 * anim;
            const twistOp = tc.phiOp * Math.PI/180 * .6 * anim;
            deformModel(backModel, twistCl, 0, 0);
            deformModel(frontModel, twistOp, 0, 0.68 * loadScale);
            capB.position.x = L;
            capB.rotation.x = twistCl;
            if (qRing) qRing.rotation.x = state.p * TAU;
            tqArcB.rotation.x = state.p * 0.4;
            tqArcF.rotation.x = state.p * 2.2;
          }
        },
        anchors() {
          return {
            wall: [-1.9, baseY + 0.8, 0.9],
            backShaft: [0.0, baseY + 0.55, -0.78],
            frontShaft: [0.0, baseY + 0.55, 0.78],
            warpFace: [L - 1.65, baseY + 0.15, 0.78]
          };
        }
      };
    },
    readout(state) {
      const c = torsionCalc(state);
      if (!c.isThin) {
        return [
          ['토크 T', `${fmt(c.Tval, 0)} N·m`],
          ['3D 비틀림각', '양쪽 40배 · 최종값 기준'],
          ['원형축 τmax / φ', `${fmt(c.tauCirc, 1)} MPa / ${fmt(c.phiCirc, 2)}°`],
          ['사각축 τmax / φ', `${fmt(c.tauSq, 1)} MPa / ${fmt(c.phiSq, 2)}°`],
          ['모서리 전단응력', '0 MPa (변 중앙 최대)']
        ];
      }
      return [
        ['토크 T', `${fmt(c.Tval, 0)} N·m`],
        ['3D 비틀림각', '폐단면 18배 · 개방관 0.6배'],
        ['전단흐름 q = T/(2Aₘ)', `${fmt(c.q / 1000, 2)} kN/m`],
        ['폐단면 τ / φ', `${fmt(c.tauCl, 1)} MPa / ${fmt(c.phiCl, 2)}°`],
        ['개방관 τ / φ', `${fmt(c.tauOp, 1)} MPa / ${fmt(c.phiOp, 1)}°`],
        ['강성 비 (폐/개방)', `${fmt(c.stiffRatio, 0)}배`]
      ];
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const c = torsionCalc({ ...state, p });
      const idx = stageInfo?.index ?? 0;
      const baseY = -0.20, x0 = -1.69, L = 3.4;
      if (idx === 0) {
        return [
          { kind: 'dim', from: [x0, baseY + 0.56, 0.78], to: [x0 + L, baseY + 0.56, 0.78], offset: 24, label: '축 길이 L=1.0 m', color: '#38bdf8' },
          { kind: 'datum', baseFrom: [x0, baseY, 0.78], baseTo: [x0 + L, baseY, 0.78], label: '무부하 기준 축선', color: '#94a3b8' }
        ];
      }
      if (idx === 1) {
        return [
          { kind: 'vector', from: [x0 + L + 0.14, baseY + 0.56, -0.78], to: [x0 + L + 0.14, baseY + 0.56, -0.15], label: `토크 T=${fmt(c.Tval, 0)} N·m`, color: '#2dd4bf' },
          { kind: 'dim', from: [x0 + L, baseY - 0.44, -0.78], to: [x0 + L, baseY + 0.44, -0.78], offset: 22, label: c.isThin ? 'rₘ/t=10 박벽관' : '동일 단면적 비교', color: '#38bdf8' }
        ];
      }
      if (idx === 2) {
        return c.isThin
          ? [
              { kind: 'vector', from: [x0 + L + 0.05, baseY + 0.39, -0.78], to: [x0 + L + 0.05, baseY + 0.10, -1.16], label: `q=${fmt(c.q / 1000, 1)} kN/m`, color: '#38bdf8' },
              { kind: 'dim', from: [x0 + L - 0.25, baseY + 0.46, 0.78], to: [x0 + L + 0.22, baseY + 0.46, 0.78], offset: 16, label: '슬릿 축방향 어긋남', color: '#f97316' }
            ]
          : [
              { kind: 'datum', baseFrom: [x0 + L, baseY - 0.44, -0.78], baseTo: [x0 + L, baseY + 0.44, -0.78], label: '원형: 평면 유지', color: '#2dd4bf' },
              { kind: 'vector', from: [x0 + L, baseY + 0.38, 0.96], to: [x0 + L + 0.45, baseY + 0.38, 0.96], label: '사각: 면외 뒤틀림', color: '#f59e0b' }
            ];
      }
      return c.isThin
        ? [
            { kind: 'pin', at: [x0 + L * 0.55, baseY + 0.45, -0.78], label: `폐단면 φ=${fmt(c.phiCl, 2)}°`, color: '#2dd4bf' },
            { kind: 'dim', from: [x0 + L, baseY - 0.44, 0.78], to: [x0 + L, baseY + 0.44, 0.78], offset: 28, label: `강성비 ${fmt(c.stiffRatio, 0)}배 저하`, color: '#ef4444' }
          ]
        : [
            { kind: 'pin', at: [x0 + L, baseY + 0.39, 1.17], label: '모서리 τ=0', color: '#94a3b8' },
            { kind: 'vector', from: [x0 + L, baseY + 0.39, 0.78], to: [x0 + L, baseY + 0.39, 0.25], label: `τmax=${fmt(c.tauSq, 1)} MPa`, color: '#f97316' }
          ];
    },
    render2D(state) {
      const c = torsionCalc(state);
      let s = '';
      if (!c.isThin) {
        // 좌측: 원형축 선형 τ
        const cx1 = 104, cy = 148, r = 56;
        s += `<circle cx="${cx1}" cy="${cy}" r="${r}" fill="rgba(56,189,248,0.12)" stroke="#38bdf8" stroke-width="2.2"/>`;
        for (let k = 0; k < 8; k++) {
          const a = (k * TAU) / 8;
          const x = cx1 + (r - 12) * Math.cos(a), y = cy + (r - 12) * Math.sin(a);
          const dx = -Math.sin(a) * 16, dy = Math.cos(a) * 16;
          s += SVG.arrow(x - dx * 0.4, y - dy * 0.4, x + dx * 0.6, y + dy * 0.6, '#38bdf8', 1.8);
        }
        s += SVG.badge(cx1, 60, '원형축 (평면 유지)', '#38bdf8', 'middle');
        s += SVG.badge(cx1, 228, `τmax = ${fmt(c.tauCirc, 1)} MPa`, '#e2effa', 'middle');
        s += SVG.badge(cx1, 246, `φ = ${fmt(c.phiCirc, 2)}°`, '#94a3b8', 'middle');

        // 구분선
        s += `<line x1="210" y1="42" x2="210" y2="256" stroke="#1e3449" stroke-dasharray="3 3"/>`;

        // 우측: 사각축 (모서리 τ=0, 변 중앙 최대, 뒤틀림 +/- 부호)
        const cx2 = 316, hs = 50;
        s += `<rect x="${cx2 - hs}" y="${cy - hs}" width="${hs * 2}" height="${hs * 2}" fill="rgba(249,115,22,0.10)" stroke="#f97316" stroke-width="2.2"/>`;
        // 변 중앙 최대 전단 화살표
        s += SVG.arrow(cx2 - 14, cy - hs + 10, cx2 + 16, cy - hs + 10, '#f59e0b', 2.4);
        s += SVG.arrow(cx2 + 14, cy + hs - 10, cx2 - 16, cy + hs - 10, '#f59e0b', 2.4);
        s += SVG.arrow(cx2 + hs - 10, cy - 14, cx2 + hs - 10, cy + 16, '#f59e0b', 2.4);
        s += SVG.arrow(cx2 - hs + 10, cy + 14, cx2 - hs + 10, cy - 16, '#f59e0b', 2.4);
        // 모서리 τ=0 표시
        [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy]) => {
          s += `<circle cx="${cx2 + sx * hs}" cy="${cy + sy * hs}" r="4.5" fill="#0b1520" stroke="#94a3b8" stroke-width="1.6"/>`;
        });
        // 뒤틀림 +/- 표시
        s += SVG.badge(cx2 - 26, cy - 22, '+w', '#2dd4bf', 'middle');
        s += SVG.badge(cx2 + 26, cy - 22, '−w', '#ef4444', 'middle');
        s += SVG.badge(cx2 - 26, cy + 30, '−w', '#ef4444', 'middle');
        s += SVG.badge(cx2 + 26, cy + 30, '+w', '#2dd4bf', 'middle');
        s += SVG.badge(cx2, 60, '사각축 (면외 뒤틀림)', '#f97316', 'middle');
        s += SVG.badge(cx2, 82, '모서리 τ = 0 · 변 중앙 최대', '#fbbf24', 'middle');
        s += SVG.badge(cx2, 228, `τmax = ${fmt(c.tauSq, 1)} MPa`, '#e2effa', 'middle');
        s += SVG.badge(cx2, 246, `φ = ${fmt(c.phiSq, 2)}° (더 유연)`, '#94a3b8', 'middle');
      } else {
        // 좌측: 폐단면 Bredt 전단흐름
        const cx1 = 104, cy = 148, rm = 52;
        s += `<circle cx="${cx1}" cy="${cy}" r="${rm + 5}" fill="none" stroke="#2dd4bf" stroke-width="10" opacity="0.28"/>`;
        s += `<circle cx="${cx1}" cy="${cy}" r="${rm + 5}" fill="none" stroke="#2dd4bf" stroke-width="1.8"/>`;
        s += `<circle cx="${cx1}" cy="${cy}" r="${rm - 5}" fill="none" stroke="#2dd4bf" stroke-width="1.8"/>`;
        s += SVG.arcArrow(cx1, cy, rm, 20, 120, '#38bdf8', 'q');
        s += SVG.arcArrow(cx1, cy, rm, 150, 250, '#38bdf8', '');
        s += SVG.arcArrow(cx1, cy, rm, 280, 360, '#38bdf8', '');
        s += SVG.badge(cx1, 60, '폐단면 (Bredt)', '#2dd4bf', 'middle');
        s += SVG.badge(cx1, 152, `q = T/2Aₘ`, '#e2effa', 'middle');
        s += SVG.badge(cx1, 228, `τ = ${fmt(c.tauCl, 1)} MPa · φ = ${fmt(c.phiCl, 2)}°`, '#38bdf8', 'middle');
        s += SVG.badge(cx1, 246, `강성 기준 1× (300배 높음)`, '#2dd4bf', 'middle');

        s += `<line x1="210" y1="42" x2="210" y2="256" stroke="#1e3449" stroke-dasharray="3 3"/>`;

        // 우측: 슬릿 개방관
        const cx2 = 316;
        s += `<path d="M ${(cx2 + 52 * Math.cos(0.2)).toFixed(1)} ${(cy - 52 * Math.sin(0.2)).toFixed(1)} A 52 52 0 1 0 ${(cx2 + 52 * Math.cos(-0.2)).toFixed(1)} ${(cy - 52 * Math.sin(-0.2)).toFixed(1)}" fill="none" stroke="#ef4444" stroke-width="9" opacity="0.34" stroke-linecap="butt"/>`;
        s += `<path d="M ${(cx2 + 56 * Math.cos(0.2)).toFixed(1)} ${(cy - 56 * Math.sin(0.2)).toFixed(1)} A 56 56 0 1 0 ${(cx2 + 56 * Math.cos(-0.2)).toFixed(1)} ${(cy - 56 * Math.sin(-0.2)).toFixed(1)}" fill="none" stroke="#f59e0b" stroke-width="1.6"/>`;
        s += `<path d="M ${(cx2 + 48 * Math.cos(0.2)).toFixed(1)} ${(cy - 48 * Math.sin(0.2)).toFixed(1)} A 48 48 0 1 0 ${(cx2 + 48 * Math.cos(-0.2)).toFixed(1)} ${(cy - 48 * Math.sin(-0.2)).toFixed(1)}" fill="none" stroke="#f59e0b" stroke-width="1.6"/>`;
        s += SVG.badge(cx2 + 64, cy + 4, '슬릿', '#ef4444', 'start');
        s += SVG.badge(cx2, 60, '슬릿 개방관', '#ef4444', 'middle');
        s += SVG.badge(cx2, 152, '닫힌 순환 단절', '#fca5a5', 'middle');
        s += SVG.badge(cx2, 228, `τ = ${fmt(c.tauOp, 1)} MPa · φ = ${fmt(c.phiOp, 1)}°`, '#f59e0b', 'middle');
        s += SVG.badge(cx2, 246, `강성 ${fmt(1 / c.stiffRatio * 100, 2)}% (300배 급락)`, '#ef4444', 'middle');
      }
      return SVG.wrap(s, c.isThin ? 'Bredt 전단흐름 vs 슬릿 개방관' : '원형·사각 비틀림 단면 비교', `T = ${fmt(c.Tval, 0)} N·m`);
    },
    info: {
      mechanism: '원형 단면은 축대칭이므로 비틀려도 평면을 유지하지만, 사각 단면은 자유 모서리 경계에서 직교하는 두 전단응력이 동시에 0이어야 하므로 모서리 τ=0, 변 중앙 τ=최대가 되고 말안장 형태의 면외 뒤틀림이 발생합니다. 박벽관은 폐단면일 때 일정한 전단흐름 q = T/(2Aₘ)이 전체 벽면을 순환하며 토크를 버티지만, 슬릿이 생기면 벽 두께 방향으로 되돌아오는 좁은 전단 분포만 남아 강성이 3(rₘ/t)²배 급락합니다.',
      pitfall: '비원형 축이나 슬릿 개방관에 원형축 공식 τ = Tr/J를 그대로 쓰면 뒤틀림과 전단흐름 단절을 완전히 놓쳐 설계 강도가 수십 배 과대평가됩니다.',
      checkQ: '평균 반지름 rₘ = 20 mm, 두께 t = 2 mm인 원통 박벽관에 축 방향 슬릿을 내면 비틀림 강성 J와 최대 전단응력은 몇 배로 달라지나요?',
      checkA: 'rₘ/t = 10이므로 폐단면/개방관 강성비는 3(rₘ/t)² = 300배 감소하고, 최대 전단응력은 3(rₘ/t) = 30배 증가합니다.',
      assumptions: '강재 G = 77 GPa, 길이 L = 1.0 m 기준이며 비틀림각의 표시 배율은 판독란에 표시합니다. 뒤틀림과 슬릿 어긋남은 정성적으로 나타내며 수치는 최종 토크 기준입니다.',
      refs: [
        ['Torsion (mechanics)', 'https://en.wikipedia.org/wiki/Torsion_(mechanics)'],
        ['Bredt formula / thin-walled torsion', 'https://en.wikipedia.org/wiki/Shear_flow']
      ]
    }
  });

  /* ════════════════════════════════════════════════════════════
   * 장면 3: I형보 굽힘응력과 복부·플랜지 전단흐름
   * ════════════════════════════════════════════════════════════ */
  function ibeamCalc(state) {
    const isUnbonded = state.variantId === 'unbonded';
    const P = safeNum(state.params.load, 30) * 1000; // N
    const h = safeNum(state.params.hBeam, 200) / 1000; // m
    const L = 2.0; // m
    const Mmax = (P * L) / 4;
    const V = P / 2;
    const bf = 0.120, tf = 0.014, tw = 0.010;
    const hw = Math.max(0.04, h - 2 * tf);

    // I형보
    const I_i = (bf * Math.pow(h, 3) - (bf - tw) * Math.pow(hw, 3)) / 12;
    const sigma_i = (Mmax * (h / 2)) / I_i / 1e6;
    const Qf = bf * tf * ((h - tf) / 2);
    const Qmax = Qf + tw * (hw * hw) / 8;
    const tauMax_i = (V * Qmax) / (I_i * tw) / 1e6;
    const qFlange = (V * (Qf * 0.5)) / I_i / 1000; // kN/m (한쪽 플랜지 날개 bf/2 의 최대 수평 전단흐름)
    const E = 200e9;
    const defl_i = ((P * Math.pow(L, 3)) / (48 * E * I_i)) * 1000; // mm

    // 미결합 적층 두 판 (동일 폭 bf, 전체 높이 h → 각 판 h/2)
    const I_bonded = (bf * Math.pow(h, 3)) / 12;
    const I_unbonded = 2 * ((bf * Math.pow(h / 2, 3)) / 12); // I_bonded / 4
    const sigma_unb = ((Mmax / 2) * (h / 4)) / (I_unbonded / 2) / 1e6; // 2 * sigma_bonded
    const sigma_bon = (Mmax * (h / 2)) / I_bonded / 1e6;
    const tau_unb = (1.5 * (V / 2)) / (bf * (h / 2)) / 1e6;
    const defl_unb = ((P * Math.pow(L, 3)) / (48 * E * I_unbonded)) * 1000;
    return {
      isUnbonded, P: P / 1000, hMm: h * 1000, h, bf, tf, tw, hw,
      I_i: I_i * 1e6, sigma_i, tauMax_i, qFlange, defl_i,
      sigma_unb, sigma_bon, tau_unb, defl_unb,
      ratioStiff: I_i / I_unbonded
    };
  }

  window.registerScene({
    id: 'ibeam-bending-shearflow',
    title: 'I형보 굽힘응력과 복부·플랜지 전단흐름',
    enTitle: 'I-Beam Bending Stress & Flange-Web Shear Flow',
    pillar: '고체·파괴·FEM',
    courses: ['고체역학'],
    unit: '10장 · 보의 응력',
    question: '왜 I형보는 재료를 위·아래 플랜지로 몰아 배치하며, 두 판을 결합하지 않고 포개기만 하면 강성이 4분의 1로 줄어들까요?',
    thumbAt: 0.56,
    camera: { pos: [4.2, 2.8, 6.2], target: [0, -0.45, 0], fov: 36, span: 5.8 },
    hasCutaway: false,
    period: 9,
    rebuildOnParam: false,
    variants: [
      { id: 'ibeam', label: '세운 I형보(높은 I)', presetParams: { load: 30, hBeam: 200 } },
      { id: 'unbonded',
        stages:[
          {at:0,title:'판 두 장',desc:'두 판은 같은 폭과 두께를 가지며 각 판이 하중의 절반을 받습니다.'},
          {at:.25,title:'각 판의 중립축',desc:'각 판의 중앙에 중립축이 하나씩 생깁니다. 각 판의 위쪽은 압축, 아래쪽은 인장입니다.'},
          {at:.55,title:'층간 미끄럼',desc:'마찰이 없는 경계에서는 두 판 사이에 종방향 전단력이 전달되지 않습니다.'},
          {at:.82,title:'같은 외형의 결합판과 비교',desc:'같은 직사각형을 한 몸으로 결합했을 때보다 굽힘 강성은 1/4, 중앙 처짐은 4배입니다.'}
        ], label: '미결합 적층 두 판(층간 미끄럼)', presetParams: { load: 30, hBeam: 200 } }
    ],
    params: [
      { key: 'load', label: '횡하중 P', min: 10, max: 50, step: 2, default: 30, unit: 'kN' },
      { key: 'hBeam', label: '보 높이 h', min: 120, max: 260, step: 10, default: 200, unit: 'mm' }
    ],
    stages: [
      { at: 0.0, title: '1. 단순지지 보 설치', desc: '양단 핀·롤러 위에 단면을 얹고 중앙 집중하중 P를 준비합니다.' },
      { at: 0.25, title: '2. 굽힘 처짐과 선형 σ', desc: '중립축 위쪽은 압축(청색), 아래쪽은 인장(적색)을 받으며 바깥 플랜지가 모멘트를 주로 감당합니다.' },
      { at: 0.58, title: '3. 전단흐름과 층간 미끄럼', desc: 'I형보 복부는 전단흐름을 아래로 전달하지만, 미결합 두 판은 경계면이 수평으로 미끄러집니다.' },
      { at: 0.82, title: '4. 단면효율 비교', desc: '높이 h가 커질수록 단면2차모멘트 I는 h³에 비례해 커지며 굽힘응력이 크게 줄어듭니다.' }
    ],
    parts: [
      { id: 'supports', name: '핀·롤러 지점', role: '양단 수직 반력 P/2 지지' },
      { id: 'beam', name: '보 본체', role: '굽힘응력 σ와 전단응력 τ를 전달' },
      { id: 'loadArr', name: '집중하중 P', role: '중앙 단면 상부에 작용하는 횡하중' },
      { id: 'flowArr', name: '전단흐름 q', role: '플랜지에서 복부로 흘러들어가는 수평·수직 전단' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isUnb = ctx.variantId === 'unbonded';
      const span = 4.6;
      const baseTop = FLOOR_Y + 0.22;
      const beamMidY = -0.35;

      // 받침대 및 핀/롤러 지점
      root.add(makePedestal(5.6, 0.22, 1.8, 0, 0));
      const supGrp = new T.Group();
      const supH = beamMidY - 0.5 - baseTop;
      const supL = CAD.box(0.32, Math.max(0.25, supH), 0.95, 'die', { bevel: 0.02 });
      supL.position.set(-span / 2, baseTop + Math.max(0.25, supH) / 2, 0);
      const supR = CAD.box(0.32, Math.max(0.25, supH), 0.95, 'die', { bevel: 0.02 });
      supR.position.set(span / 2, baseTop + Math.max(0.25, supH) / 2, 0);
      const roller = CAD.cyl(0.11, 0.11, 0.92, 'brass', { axis: 'z' });
      roller.position.set(span / 2, baseTop + Math.max(0.25, supH) + 0.11, 0);
      const pin = CAD.cyl(0.10, 0.10, 1.0, 'brass', { axis: 'z' });
      pin.position.set(-span / 2, baseTop + Math.max(0.25, supH) + 0.10, 0);
      supGrp.add(supL, supR, roller, pin);
      CAD.tag(supGrp, 'supports');
      root.add(supGrp);

      // 하중 화살표
      const loadArr = CAD.arrow3D([0, 1.4, 0], [0, 0.4, 0], 0xf59e0b, { partId: 'loadArr', shaftR: 0.05, headR: 0.13, headLen: 0.28 });
      root.add(loadArr);

      // I형보 / 미결합 두 판 (동적 처짐·높이 업데이트 가능한 박스 세그먼트 20개)
      const beamGrp = new T.Group();
      CAD.tag(beamGrp, 'beam');
      root.add(beamGrp);
      const N = 22;
      const segLen = span / N;

      const topFlanges = [], botFlanges = [], webs = [];
      const plateTops = [], plateBots = [];

      if (!isUnb) {
        for (let i = 0; i < N; i++) {
          const tf = CAD.box(segLen * 1.01, 0.12, 0.72, 'stock', { edges: false });
          const bf = CAD.box(segLen * 1.01, 0.12, 0.72, 'hot', { edges: false });
          const wb = CAD.box(segLen * 1.01, 0.8, 0.12, 'machined', { edges: false });
          beamGrp.add(tf, bf, wb);
          topFlanges.push(tf);
          botFlanges.push(bf);
          webs.push(wb);
        }
      } else {
        for (let i = 0; i < N; i++) {
          const pt = CAD.box(segLen * 1.01, 0.48, 0.72, 'stock', { edges: false });
          const pb = CAD.box(segLen * 1.01, 0.48, 0.72, 'hot', { edges: false });
          beamGrp.add(pt, pb);
          plateTops.push(pt);
          plateBots.push(pb);
        }
      }
      // 미결합 두 판의 벽돌형 세로 분할선 대신 매끄러운 종방향 외곽선
      const unbEdgeLines = isUnb ? [0, 1, 2, 3].map(() => {
        const g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(new Float32Array((N + 1) * 3), 3));
        const ln = new T.Line(g, new T.LineBasicMaterial({ color: 0x0b1622, transparent: true, opacity: 0.72 }));
        ln.raycast = () => {};
        beamGrp.add(ln);
        return ln;
      }) : [];

      // 전단흐름 화살표 (우측 단면에 표시)
      const flowGrp = new T.Group();
      CAD.tag(flowGrp, 'flowArr');
      if (!isUnb) {
        const fx = span / 2 + 0.04;
        flowGrp.add(
          CAD.arrow3D([fx, 0.4, -0.34], [fx, 0.4, -0.04], 0x38bdf8, { shaftR: 0.025, headR: 0.065, headLen: 0.14 }),
          CAD.arrow3D([fx, 0.4, 0.34], [fx, 0.4, 0.04], 0x38bdf8, { shaftR: 0.025, headR: 0.065, headLen: 0.14 }),
          CAD.arrow3D([fx, 0.32, 0], [fx, -0.32, 0], 0xf59e0b, { shaftR: 0.032, headR: 0.08, headLen: 0.16 }),
          CAD.arrow3D([fx, -0.4, -0.04], [fx, -0.4, -0.34], 0x38bdf8, { shaftR: 0.025, headR: 0.065, headLen: 0.14 }),
          CAD.arrow3D([fx, -0.4, 0.04], [fx, -0.4, 0.34], 0x38bdf8, { shaftR: 0.025, headR: 0.065, headLen: 0.14 })
        );
      } else {
        // 층간 미끄럼 화살표
        flowGrp.add(
          CAD.arrow3D([span / 2 - 0.15, 0.14, 0.42], [span / 2 + 0.38, 0.14, 0.42], 0xef4444, { shaftR: 0.03, headR: 0.075, headLen: 0.15 }),
          CAD.arrow3D([span / 2 + 0.25, -0.14, 0.42], [span / 2 - 0.28, -0.14, 0.42], 0x38bdf8, { shaftR: 0.03, headR: 0.075, headLen: 0.15 })
        );
      }
      root.add(flowGrp);

      // 단순보 중앙하중 처짐 형상 v(u) (u in [0..1], normalized max=1)
      function deflShape(u) {
        const s = u <= 0.5 ? u : 1 - u;
        return s * (3 - 4 * s * s);
      }
      function slopeShape(u) {
        const eps = 0.002;
        const u0 = Math.max(0, u - eps), u1 = Math.min(1, u + eps);
        return (deflShape(u1) - deflShape(u0)) / (u1 - u0);
      }

      return {
        root,
        update(state) {
          const c = ibeamCalc(state);
          const anim = 0.2 + 0.8 * CAD.smooth(state.p, 0.08, 0.7);
          const H = CAD.lerp(0.66, 1.38, (c.hMm - 120) / 140);
          // Same display scale for both cases, with a floor clearance at large loads.
          const maxD = (isUnb ? c.defl_unb : c.defl_i) * .46 * anim;
          const dClamped = Math.min(beamMidY-H/2-baseTop-.12,maxD);
          const flT = .12;
          // 지지대 높이 맞춤 (보 하단이 핀/롤러 위에 안착)
          // Locate the tangent to the first and last bottom segments. A sloped
          // segment moves the contact point horizontally as well as vertically.
          const endU=.5/N;
          const angle=Math.atan(-dClamped*slopeShape(endU)/span);
          const depth=isUnb?.49*H:H/2;
          const yEnd=beamMidY-dClamped*deflShape(endU)-depth*Math.cos(angle);
          const xEnd=-span/2+segLen/2+depth*Math.sin(angle)
            + (isUnb ? (.5-endU)*.275*dClamped*Math.cos(angle) : 0);
          for(const [base,support,r,sign] of [[supL,pin,.1,1],[supR,roller,.11,-1]]){
            const sy=yEnd-r*Math.cos(angle);
            const sx=sign*(xEnd+r*Math.sin(angle));
            const sh=sy-r-baseTop;
            base.scale.y=sh/Math.max(.25,supH);
            base.position.set(sx,baseTop+sh/2,0);
            support.position.set(sx,sy,0);
          }

          for (let i = 0; i < N; i++) {
            const u = (i + 0.5) / N;
            const x = -span / 2 + u * span;
            const dy = -dClamped * deflShape(u);
            const ang = Math.atan((-dClamped * slopeShape(u)) / span);
            if (!isUnb) {
              const wh = Math.max(0.2, H - 2 * flT);
              const yMid = beamMidY + dy;
              topFlanges[i].position.set(x - Math.sin(ang) * (H / 2 - flT / 2), yMid + Math.cos(ang) * (H / 2 - flT / 2), 0);
              topFlanges[i].rotation.z = ang;
              botFlanges[i].position.set(x + Math.sin(ang) * (H / 2 - flT / 2), yMid - Math.cos(ang) * (H / 2 - flT / 2), 0);
              botFlanges[i].rotation.z = ang;
              webs[i].scale.y = wh / 0.8;
              webs[i].position.set(x, yMid, 0);
              webs[i].rotation.z = ang;
            } else {
              const ph = H / 2;
              const slip = (u - 0.5) * 0.55 * dClamped;
              const yMid = beamMidY + dy;
              plateTops[i].scale.y = (ph * 0.96) / 0.48;
              plateBots[i].scale.y = (ph * 0.96) / 0.48;
              plateTops[i].position.set(x - Math.sin(ang) * (ph / 2) + Math.cos(ang) * slip * 0.5, yMid + Math.cos(ang) * (ph / 2), 0);
              plateTops[i].rotation.z = ang;
              plateBots[i].position.set(x + Math.sin(ang) * (ph / 2) - Math.cos(ang) * slip * 0.5, yMid - Math.cos(ang) * (ph / 2), 0);
              plateBots[i].rotation.z = ang;
            }
          }

          const topCenter = beamMidY - dClamped + H / 2;
          CAD.updateArrow3D(loadArr, [0, topCenter + 1.05, 0], [0, topCenter + 0.04, 0]);
          if (isUnb && unbEdgeLines.length === 4) {
            const ph = H / 2;
            const offs = [ph, 0.008, -0.008, -ph];
            for (let k = 0; k < 4; k++) {
              const pa = unbEdgeLines[k].geometry.attributes.position;
              const isTop = k < 2;
              for (let j = 0; j <= N; j++) {
                const u = j / N;
                const x = -span / 2 + u * span;
                const dy = -dClamped * deflShape(u);
                const slip = (u - 0.5) * 0.55 * dClamped * (isTop ? 0.5 : -0.5);
                pa.setXYZ(j, x + slip, beamMidY + dy + offs[k], 0.362);
              }
              pa.needsUpdate = true;
            }
          }
          // 우측 끝단 처짐·회전 각도를 전단흐름/미끄럼 화살표 그룹에 동기화
          const rightAng = Math.atan((-dClamped * slopeShape(1 - 0.5 / N)) / span);
          const rightY = beamMidY - dClamped * deflShape(1 - 0.5 / N);
          flowGrp.position.set(span / 2 * (1 - Math.cos(rightAng)), rightY, 0);
          flowGrp.rotation.z = rightAng;
          if (!isUnb) flowGrp.scale.y = (H - flT) / 0.8;
        },
        anchors() {
          return {
            supports: pin.position.toArray(),
            beam: [-0.8, beamMidY, 0.36],
            loadArr: [0, beamMidY + 1.05, 0],
            flowArr: [span / 2, beamMidY + 0.25, 0.25]
          };
        }
      };
    },
    readout(state) {
      const c = ibeamCalc(state);
      if (!c.isUnbonded) {
        return [
          ['하중 P / 높이 h', `${fmt(c.P, 0)} kN / ${fmt(c.hMm, 0)} mm`],
          ['I형보 σmax', `${fmt(c.sigma_i, 1)} MPa`],
          ['복부 τmax', `${fmt(c.tauMax_i, 1)} MPa`],
          ['플랜지 전단흐름 q', `${fmt(c.qFlange, 1)} kN/m`],
          ['중앙 처짐 δ', `${fmt(c.defl_i, 2)} mm`]
        ];
      }
      return [
        ['결합 단일판 σ / δ', `${fmt(c.sigma_bon, 1)} MPa / ${fmt(c.defl_unb / 4, 2)} mm`],
        ['미결합 두 판 σ / δ', `${fmt(c.sigma_unb, 1)} MPa / ${fmt(c.defl_unb, 2)} mm`],
        ['굽힘 강성 저하', '4배 저하 (응력 2배)'],
        ['판별 최대 전단 τ', `${fmt(c.tau_unb, 1)} MPa`]
      ];
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const c = ibeamCalc({ ...state, p });
      const idx = stageInfo?.index ?? 0;
      const span = 4.6, beamMidY = -0.35;
      const H = CAD.lerp(0.66, 1.38, (c.hMm - 120) / 140);
      const anim = 0.2 + 0.8 * CAD.smooth(p, 0.08, 0.7);
      const defl = Math.min(beamMidY - H / 2 - (FLOOR_Y + 0.22) - 0.12, (c.isUnbonded ? c.defl_unb : c.defl_i) * 0.46 * anim);
      if (idx === 0) {
        return [
          { kind: 'dim', from: [-span / 2, beamMidY + H / 2, 0], to: [span / 2, beamMidY + H / 2, 0], offset: 28, label: '스팬 L=2.0 m', color: '#38bdf8' },
          { kind: 'vector', from: [0, beamMidY + H / 2 + 1.05, 0], to: [0, beamMidY + H / 2 + 0.08, 0], drawArrow: false, label: `하중 P=${fmt(c.P, 0)} kN`, color: '#f59e0b' }
        ];
      }
      if (idx === 1) {
        return [
          { kind: 'datum', baseFrom: [-span / 2, beamMidY, 0.42], baseTo: [span / 2, beamMidY, 0.42], basePt: [0, beamMidY, 0.42], currPt: [0, beamMidY - defl, 0.42], label: `처짐 δ=${fmt(c.isUnbonded ? c.defl_unb : c.defl_i, 2)} mm`, color: '#2dd4bf' },
          { kind: 'vector', from: [0, beamMidY - defl - H / 2, 0.4], to: [0.65, beamMidY - defl - H / 2, 0.4], label: `σ=${fmt(c.isUnbonded ? c.sigma_unb : c.sigma_i, 0)} MPa`, color: '#ef4444' }
        ];
      }
      if (idx === 2) {
        return c.isUnbonded
          ? [
              { kind: 'datum', baseFrom: [-span / 2, beamMidY, 0.42], baseTo: [span / 2, beamMidY, 0.42], label: '경계면 τ=0 단절', color: '#ef4444' },
              { kind: 'vector', from: [span / 2 - 0.15, beamMidY + 0.14, 0.44], to: [span / 2 + 0.38, beamMidY + 0.14, 0.44], drawArrow: false, label: '층간 수평 미끄럼', color: '#f97316' }
            ]
          : [
              { kind: 'vector', from: [span / 2 + 0.04, beamMidY + 0.32, 0], to: [span / 2 + 0.04, beamMidY - 0.32, 0], drawArrow: false, label: `q=${fmt(c.qFlange, 1)} kN/m`, color: '#f59e0b' },
              { kind: 'datum', baseFrom: [-span * 0.42, beamMidY, 0.42], baseTo: [span * 0.42, beamMidY, 0.42], label: '중립축 (NA)', color: '#2dd4bf' }
            ];
      }
      return [
        { kind: 'dim', from: [-span / 2 - 0.12, beamMidY - H / 2, 0.36], to: [-span / 2 - 0.12, beamMidY + H / 2, 0.36], offset: 26, label: `높이 h=${fmt(c.hMm, 0)} mm`, color: '#38bdf8' },
        { kind: 'pin', at: [span / 2 + 0.04, beamMidY, 0.12], label: c.isUnbonded ? '강성 1/4 저하' : `τmax=${fmt(c.tauMax_i, 1)} MPa`, color: c.isUnbonded ? '#ef4444' : '#f59e0b' }
      ];
    },
    render2D(state) {
      const c = ibeamCalc(state);
      let s = '';
      // 좌측: 단면 + 전단흐름
      const cx = 74, cy = 148;
      const H = 128, W = 74, tf = 13, tw = 10;
      if (!c.isUnbonded) {
        const pts = [
          [cx - W / 2, cy - H / 2], [cx + W / 2, cy - H / 2],
          [cx + W / 2, cy - H / 2 + tf], [cx + tw / 2, cy - H / 2 + tf],
          [cx + tw / 2, cy + H / 2 - tf], [cx + W / 2, cy + H / 2 - tf],
          [cx + W / 2, cy + H / 2], [cx - W / 2, cy + H / 2],
          [cx - W / 2, cy + H / 2 - tf], [cx - tw / 2, cy + H / 2 - tf],
          [cx - tw / 2, cy - H / 2 + tf], [cx - W / 2, cy - H / 2 + tf]
        ];
        s += SVG.polygon(pts, 'rgba(45,212,191,0.18)', '#2dd4bf', 1.8);
        s += SVG.arrow(cx - W / 2 + 5, cy - H / 2 + 6, cx - 7, cy - H / 2 + 6, '#38bdf8', 2.0);
        s += SVG.arrow(cx + W / 2 - 5, cy - H / 2 + 6, cx + 7, cy - H / 2 + 6, '#38bdf8', 2.0);
        s += SVG.arrow(cx, cy - H / 2 + 22, cx, cy + H / 2 - 22, '#f59e0b', 2.4);
        s += SVG.arrow(cx - 7, cy + H / 2 - 6, cx - W / 2 + 5, cy + H / 2 - 6, '#38bdf8', 2.0);
        s += SVG.arrow(cx + 7, cy + H / 2 - 6, cx + W / 2 - 5, cy + H / 2 - 6, '#38bdf8', 2.0);
        s += SVG.badge(cx, 56, 'I형 단면·전단흐름 q', '#2dd4bf', 'middle');
      } else {
        s += `<rect x="${cx - W / 2}" y="${cy - H / 2}" width="${W}" height="${H / 2 - 2}" fill="rgba(56,189,248,0.16)" stroke="#38bdf8" stroke-width="1.8"/>`;
        s += `<rect x="${cx - W / 2}" y="${cy + 2}" width="${W}" height="${H / 2 - 2}" fill="rgba(249,115,22,0.16)" stroke="#f97316" stroke-width="1.8"/>`;
        s += `<line x1="${cx - W / 2 - 6}" y1="${cy}" x2="${cx + W / 2 + 6}" y2="${cy}" stroke="#ef4444" stroke-width="1.4" stroke-dasharray="3 2"/>`;
        s += SVG.badge(cx, 56, '미결합 두 판 (미끄럼)', '#ef4444', 'middle');
        s += SVG.badge(cx, 232, '경계면 τ = 0 단절', '#fca5a5', 'middle');
      }

      // 중앙: 굽힘응력 분포 σ = -My/I
      const sx0 = 216;
      s += `<line x1="${sx0}" y1="${cy - H / 2}" x2="${sx0}" y2="${cy + H / 2}" stroke="#94a3b8" stroke-width="1.5"/>`;
      if (!c.isUnbonded) {
        s += SVG.polygon([[sx0, cy - H / 2], [sx0 - 44, cy - H / 2], [sx0, cy]], 'rgba(56,189,248,0.28)', '#38bdf8', 1.8);
        s += SVG.polygon([[sx0, cy], [sx0 + 44, cy + H / 2], [sx0, cy + H / 2]], 'rgba(239,68,68,0.28)', '#ef4444', 1.8);
        s += SVG.badge(sx0 - 26, cy - H / 2 - 6, '압축', '#38bdf8', 'middle');
        s += SVG.badge(sx0 + 26, cy + H / 2 + 15, '인장', '#ef4444', 'middle');
      } else {
        // 두 판 각각 독립 굽힘응력 분포
        s += SVG.polygon([[sx0, cy - H / 2], [sx0 - 48, cy - H / 2], [sx0, cy - H / 4]], 'rgba(56,189,248,0.25)', '#38bdf8', 1.5);
        s += SVG.polygon([[sx0, cy - H / 4], [sx0 + 48, cy], [sx0, cy]], 'rgba(239,68,68,0.25)', '#ef4444', 1.5);
        s += SVG.polygon([[sx0, cy], [sx0 - 48, cy], [sx0, cy + H / 4]], 'rgba(56,189,248,0.25)', '#38bdf8', 1.5);
        s += SVG.polygon([[sx0, cy + H / 4], [sx0 + 48, cy + H / 2], [sx0, cy + H / 2]], 'rgba(239,68,68,0.25)', '#ef4444', 1.5);
      }
      s += SVG.badge(sx0, 56, '굽힘응력 σ = −My/I', '#cbd5e1', 'middle');
      s += SVG.badge(sx0, 248, `σmax = ${fmt(c.isUnbonded ? c.sigma_unb : c.sigma_i, 1)} MPa`, '#e2effa', 'middle');

      // 우측: 전단응력 분포 τ = VQ/(It)
      const tx0 = 330;
      s += `<line x1="${tx0}" y1="${cy - H / 2}" x2="${tx0}" y2="${cy + H / 2}" stroke="#94a3b8" stroke-width="1.5"/>`;
      if (!c.isUnbonded) {
        const pathPts = [
          [tx0, cy - H / 2],
          [tx0 + 10, cy - H / 2 + tf],
          [tx0 + 46, cy - H / 2 + tf],
          [tx0 + 58, cy - H / 4],
          [tx0 + 62, cy],
          [tx0 + 58, cy + H / 4],
          [tx0 + 46, cy + H / 2 - tf],
          [tx0 + 10, cy + H / 2 - tf],
          [tx0, cy + H / 2]
        ];
        s += SVG.polygon(pathPts, 'rgba(245,158,11,0.26)', '#f59e0b', 1.8);
        s += SVG.badge(tx0 + 30, 56, '전단 τ = VQ/(It)', '#f59e0b', 'middle');
        s += SVG.badge(tx0 + 26, 248, `τmax = ${fmt(c.tauMax_i, 1)} MPa`, '#fbbf24', 'middle');
      } else {
        const pTop = [];
        const pBot = [];
        for (let k = 0; k <= 12; k++) {
          const u = k / 12;
          const v = 52 * 4 * u * (1 - u);
          pTop.push([tx0 + v, cy - H / 2 + (H / 2) * u]);
          pBot.push([tx0 + v, cy + (H / 2) * u]);
        }
        s += SVG.polygon(pTop, 'rgba(245,158,11,0.24)', '#f59e0b', 1.6);
        s += SVG.polygon(pBot, 'rgba(245,158,11,0.24)', '#f59e0b', 1.6);
        s += SVG.badge(tx0 + 26, 56, '독립 포물선 전단 τ', '#f59e0b', 'middle');
        s += SVG.badge(tx0 + 26, 248, `각 판 τmax = ${fmt(c.tau_unb, 1)} MPa`, '#fbbf24', 'middle');
      }
      return SVG.wrap(s, c.isUnbonded ? '미결합 적층 두 판 응력' : 'I형보 굽힘·전단흐름 분포', `P=${fmt(c.P, 0)} kN · h=${fmt(c.hMm, 0)} mm`);
    },
    info: {
      mechanism: '굽힘응력 σ = −My/I는 중립축에서 멀수록 커지므로 단면적을 위·아래 플랜지에 몰면 최소 무게로 최대 강성을 얻습니다. 한편 전단응력 τ = VQ/(It)는 두께 t가 얇은 복부에서 크게 뛰며 전단력의 약 90% 이상을 수직으로 흘려보냅니다. 두 판을 결합하지 않으면 층간 수평 전단력이 끊어져 강성이 1/4로 줄어듭니다.',
      pitfall: '보의 강성을 높이기 위해 단면적을 두 배로 늘리더라도 높이를 그대로 두면 I는 2배에 그치지만, 같은 단면적을 상하 플랜지로 벌리면 I가 훨씬 크게 상승합니다.',
      checkQ: '폭 b, 높이 h/2인 판 두 장을 접착 없이 포개어 굽힐 때, 완전히 결합한 높이 h인 단일 보와 비교하면 처짐량과 최대 굽힘응력은 몇 배인가요?',
      checkA: 'I_미결합 = 2 × [b(h/2)³/12] = I_결합 / 4이므로 처짐량은 4배 커지고, 각 판이 모멘트의 절반과 높이의 절반을 받으므로 최대 굽힘응력은 2배 커집니다.',
      assumptions: '오일러-베르누이 보 이론과 탄성 재료(E = 200 GPa, 스팬 L = 2.0 m, bf = 120 mm, tf = 14 mm, tw = 10 mm) 기준입니다.',
      refs: [
        ['Shear flow in beams', 'https://en.wikipedia.org/wiki/Shear_flow'],
        ['Euler-Bernoulli beam theory', 'https://en.wikipedia.org/wiki/Euler%E2%80%93Bernoulli_beam_theory']
      ]
    }
  });

  /* ════════════════════════════════════════════════════════════
   * 장면 4: 박벽 압력용기 두 절단 방향(σθ = 2σz)과 편심 압축 핵
   * ════════════════════════════════════════════════════════════ */
  function vesselEccCalc(state) {
    const isEcc = state.variantId === 'eccentric';
    const lvl = CAD.clamp(safeNum(state.params.level, 0.6), 0.1, 1.0);

    // 압력용기 (r=400mm, t=10mm, p=lvl*2.0 MPa)
    const r = 0.4, t = 0.01;
    const pMPa = lvl * 2.0;
    const sigHoop = (pMPa * r) / t;
    const sigAxial = sigHoop / 2;
    const tauAbs = sigHoop / 2;

    // 편심 압축 기둥 (b=120mm, h=180mm, P=100kN)
    const b = 0.12, h = 0.18, P = 100e3;
    const A = b * h;
    const eKern = h / 6; // 30 mm
    const e=lvl*(1.8*eKern)*CAD.smooth(state.p,.11,.83);
    const sig0 = -P / A / 1e6; // MPa (압축 음수)
    const sigMin = sig0 * (1 + (6 * e) / h); // 편심측 최대 압축
    const sigMax = sig0 * (1 - (6 * e) / h); // 반대측 (양수면 인장!)
    const inKern = e <= eKern + 1e-6;
    const yNA = e > 1e-4 ? -(h * h) / (12 * e) : -99;
    return { isEcc, lvl, r, t, pMPa, sigHoop, sigAxial, tauAbs, b, h, eMm: e * 1000, eKernMm: eKern * 1000, sig0, sigMin, sigMax, inKern, yNAMm: yNA * 1000 };
  }

  window.registerScene({
    id: 'vessel-eccentric-combined',
    title: '박벽 압력용기 두 절단 방향(σθ = 2σz)과 편심 압축 핵',
    enTitle: 'Thin-Wall Pressure Vessel (σθ = 2σz) & Eccentric Column Kern',
    pillar: '고체·파괴·FEM',
    courses: ['고체역학'],
    unit: '12장 · 평면응력 응용',
    question:'압력용기를 어떤 방향으로 자르느냐에 따라 버티는 힘은 어떻게 달라질까요? 편심 압축에서는 어느 쪽이 먼저 인장으로 바뀔까요?',
    thumbAt: 0.54,
    camera: { pos: [4.6, 3.0, 6.2], target: [0.15, -0.05, 0], fov: 36, span: 6.3 },
    hasCutaway: true,
    period: 10,
    variants: [
      { id: 'vessel', label: '원통 압력용기(종단면 vs 횡단면)', presetParams: { level: 0.65 } },
      { id: 'eccentric', hasCutaway: false, label: '편심 압축 기둥(중립축 이동·핵 경계)', presetParams: { level: 0.72 } }
    ],
    params: [
      { key: 'level', label: '내압 / 편심비 수준', min: 0.1, max: 1.0, step: 0.05, default: 0.65, unit: '' }
    ],
    stages: [
      {at:0,title:'하중',desc:s=>s.variantIndex?'100 kN을 단면 중심에 가합니다. 민트색 띠는 단면의 핵입니다.':'내압이 원통 벽을 바깥으로 밉니다.'},
      {at:.2,title:'작용 위치',desc:s=>s.variantIndex?'하중을 오른쪽으로 옮기면 왼쪽 압축은 약해집니다.':'길이 방향으로 잘라 양쪽 벽이 내압을 버티는 모습을 봅니다.'},
      {at:.51,title:'응력 분포',desc:s=>s.variantIndex?'하중이 핵을 벗어나면 반대편에 인장이 생깁니다.':'끝판을 떼면 축 방향으로 힘을 받는 고리 모양 단면이 보입니다.'},
      {at:.84,title:'결과',desc:s=>!s.variantIndex?'닫힌 박벽 원통에서 원주응력은 축응력의 두 배입니다.':vesselEccCalc(s).inKern?'반대쪽에 인장이 생기지 않습니다.':'왼쪽은 인장, 오른쪽은 압축입니다.'}
    ],
    parts: [
      { id: 'mainBody', name: '압력용기 / 기둥', role: '내압 또는 편심 압축 하중을 받는 주 부재' },
      { id: 'cutPart', name: '분리 캡 / 상부 재하판', role: '두 절단 방향 저항 면적 또는 편심 하중 위치' },
      { id: 'stressVec', name: '응력 벡터 / 중립축', role: 'σθ=2σz 응력차 또는 중립축 이동면 표시' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isEcc = ctx.variantId === 'eccentric';

      if (!isEcc) {
        const y0 = -0.35;
        const R = 1.05, rIn = 0.90, L = 2.6;
        // 새들 지지대 및 가이드·레일 받침대 (y = -2.2 연결, gPost·hLeg 완전 수납)
        root.add(makePedestal(6.0, 0.22, 2.2, 0.40, 0));
        const saddleH = Math.max(0.3, (y0 - R * 0.82) - (FLOOR_Y + 0.22));
        const sadL = CAD.box(0.36, saddleH, 1.5, 'die', { bevel: 0.02 });
        sadL.position.set(-1.18, FLOOR_Y + 0.22 + saddleH / 2, 0);
        const sadR = CAD.box(0.36, saddleH, 1.5, 'die', { bevel: 0.02 });
        sadR.position.set(1.18, FLOOR_Y + 0.22 + saddleH / 2, 0);
        root.add(sadL, sadR);
        [-1.18, 1.18].forEach(sx => [-0.78, 0.78].forEach(sz => {
          const chk = CAD.box(0.34, 0.23, 0.24, 'die');
          chk.position.set(sx, FLOOR_Y + 0.22 + saddleH + 0.11, sz);
          root.add(chk);
        }));
        const capLSupH = (y0 - R + 0.005) - (FLOOR_Y + 0.22);
        const capLSup = CAD.box(0.22, capLSupH, 0.64, 'die');
        capLSup.position.set(-L / 2 - 0.14, FLOOR_Y + 0.22 + capLSupH / 2, 0);
        const capLCradle = CAD.tubeHollow(R + 0.08, R + 0.008, 0.22, 'die', { axis: 'x', phiStart: 0, phiLength: Math.PI });
        capLCradle.position.set(-L / 2 - 0.14, y0, 0);
        root.add(capLSup, capLCradle);
        const topCollarGrp = new T.Group(), capSlideGrp = new T.Group();
        [-0.95, 0.95].forEach(gx => {
          // 페데스탈 Z=[-1.1, +1.1] 안쪽(z=-0.96)으로 당겨 접지 및 상부 프레임 잘림 방지
          const gPostH = 4.28;
          const gPost = CAD.cyl(0.045, 0.045, gPostH, 'dark');
          gPost.position.set(gx, FLOOR_Y + 0.22 + gPostH / 2, -0.96);
          const gFoot = CAD.cyl(0.11, 0.11, 0.05, 'die');
          gFoot.position.set(gx, FLOOR_Y + 0.22 + 0.025, -0.96);
          root.add(gPost, gFoot);
          const col = CAD.tubeHollow(0.082, 0.052, 0.16, 'die');
          col.position.set(gx, y0 + R + 0.048, -0.96);
          const lug = CAD.box(0.08, 0.08, 0.90, 'die');
          lug.position.set(gx, y0 + R + 0.048, -0.43);
          topCollarGrp.add(col, lug);
        });
        [-0.48, 0.48].forEach(rz => {
          // capR 최대 개방(x=2.44, 슬라이더 우단=2.76) 간섭을 피해 레일 끝과 hLeg를 x=2.94로 연장하고 페데스탈 위에 접지
          const hRail = CAD.cyl(0.042, 0.042, 1.78, 'dark', { axis: 'x' });
          hRail.position.set(2.15, y0 - 1.15, rz);
          const hLegH = (y0 - 1.195) - (FLOOR_Y + 0.22);
          const hLeg = CAD.box(0.14, hLegH, 0.14, 'die');
          hLeg.position.set(2.94, FLOOR_Y + 0.22 + hLegH / 2, rz);
          const hFoot = CAD.box(0.26, 0.04, 0.26, 'dark');
          hFoot.position.set(2.94, FLOOR_Y + 0.22 + 0.02, rz);
          root.add(hRail, hLeg, hFoot);
          const sl = CAD.tubeHollow(0.078, 0.048, 0.16, 'die', { axis: 'x' });
          sl.position.set(0.24, y0 - 1.15, rz);
          const upChk = CAD.box(0.12, 0.14, 0.14, 'die');
          upChk.position.set(0.24, y0 - 1.00, rz * 0.88);
          capSlideGrp.add(sl, upChk);
        });
        const capCradle = CAD.box(0.14, 0.06, 0.78, 'die');
        capCradle.position.set(0.24, y0 - 1.15, 0);
        capSlideGrp.add(capCradle);
        root.add(topCollarGrp, capSlideGrp);

        // 하부 반원통 (고정)
        const botShell = CAD.tubeHollow(R, rIn, L, 'stock', { axis: 'x', phiStart: 0, phiLength: Math.PI, cutMat: 'cutCap', partId: 'mainBody' });
        botShell.position.set(0, y0, 0);
        botShell.rotation.x = Math.PI * 0.5;
        root.add(botShell);

        // 상부 반원통 (종단면 절개 분리)
        const topShell = CAD.tubeHollow(R, rIn, L, 'steelLight', { axis: 'x', phiStart: Math.PI, phiLength: Math.PI, cutMat: 'cutCap', partId: 'cutPart' });
        topShell.position.set(0, y0, 0);
        topShell.rotation.x = Math.PI * 0.5;
        root.add(topShell);

        // 좌측 돔 캡
        const capL = new T.Mesh(new T.SphereGeometry(R, 32, 16, 0, TAU, 0, Math.PI / 2), CAD.mat.stock);
        capL.rotation.z = Math.PI / 2;
        capL.position.set(-L / 2, y0, 0);
        root.add(capL);

        // 우측 돔 캡 (횡단면 절개 분리)
        const capR = new T.Group();
        const capMesh = new T.Mesh(new T.SphereGeometry(R, 32, 16, 0, TAU, 0, Math.PI / 2), CAD.mat.brass);
        capMesh.rotation.z = -Math.PI / 2;
        const capRing = CAD.tubeHollow(R, rIn, 0.05, 'cutCap', { axis: 'x' });
        capR.add(capMesh, capRing);
        capR.position.set(L / 2, y0, 0);
        CAD.tag(capR, 'cutPart');
        root.add(capR);

        // 내부 압력 유체 코어
        const fluidCore = CAD.cyl(rIn * 0.96, rIn * 0.96, L * 0.96, 'fluid', { axis: 'x', edges: false });
        fluidCore.userData.noCollision = true;
        fluidCore.position.set(0, y0, 0);
        root.add(fluidCore);

        // 원주응력(2배) · 축응력(1배) 화살표
        const hoopF = CAD.arrow3D([0, y0 + 0.02, R - 0.07], [0, y0 + 1.0, R - 0.07], 0xef4444, { partId: 'stressVec', shaftR: 0.045, headR: 0.11, headLen: 0.22 });
        const hoopB = CAD.arrow3D([0, y0 + 0.02, -(R - 0.07)], [0, y0 + 1.0, -(R - 0.07)], 0xef4444, { shaftR: 0.045, headR: 0.11, headLen: 0.22 });
        const axR = CAD.arrow3D([L / 2 + 0.02, y0, R - 0.07], [L / 2 + 0.55, y0, R - 0.07], 0x38bdf8, { shaftR: 0.036, headR: 0.09, headLen: 0.18 });
        root.add(hoopF, hoopB, axR);

        return {
          root,
          update(state) {
            const c = vesselEccCalc(state);
            const openY = state.cutaway ? 0.42 + 0.36 * CAD.smooth(state.p, 0.18, 0.65) : CAD.smooth(state.p, 0.18, 0.45) * 0.58;
            const openX = state.cutaway ? 0.52 + 0.44 * CAD.smooth(state.p, 0.42, 0.86) : CAD.smooth(state.p, 0.45, 0.72) * 0.72;
            topShell.position.y = y0 + openY;
            capR.position.x = L / 2 + openX;
            const sHoop = 0.35 + c.lvl * 0.95;
            const sAx = sHoop * 0.5;
            CAD.updateArrow3D(hoopF, [0, y0 + 0.03, R - 0.07], [0, y0 + 0.03 + sHoop, R - 0.07]);
            CAD.updateArrow3D(hoopB, [0, y0 + 0.03, -(R - 0.07)], [0, y0 + 0.03 + sHoop, -(R - 0.07)]);
            CAD.updateArrow3D(axR, [L / 2 + 0.04, y0, R - 0.07], [L / 2 + 0.04 + sAx, y0, R - 0.07]);
            topCollarGrp.position.y = topShell.position.y - y0;
            capSlideGrp.position.x = capR.position.x;
            fluidCore.scale.set(1, 1, 1);
          },
          anchors() {
            return {
              mainBody: [-0.8, y0 - 0.4, R],
              cutPart: [0.5, y0 + 1.1, 0],
              stressVec: [0, y0 + 0.65, R]
            };
          }
        };
      }

      // 편심 압축 기둥
      const colH = 3.0, colW = 1.4, colD = 0.95;
      const baseH = 0.28;
      root.add(makePedestal(3.4, baseH, 2.2, 0, 0));
      const colY0 = FLOOR_Y + baseH;

      // 버텍스 컬러 기둥 (응력 분포 실시간 채색)
      const colGeo = new T.BoxGeometry(colW, colH, colD, 16, 4, 1);
      const colCols = new Float32Array(colGeo.attributes.position.count * 3);
      colGeo.setAttribute('color', new T.BufferAttribute(colCols, 3));
      const colMesh = new T.Mesh(colGeo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.2 }));
      colMesh.position.set(0, colY0 + colH / 2, 0);
      CAD.addEdges(colMesh, 28);
      CAD.tag(colMesh, 'mainBody');
      root.add(colMesh);

      // 상부 재하판
      const capPlate = CAD.box(colW + 0.16, 0.14, colD + 0.14, 'die', { bevel: 0.02, partId: 'cutPart' });
      capPlate.position.set(0, colY0 + colH + 0.07, 0);
      root.add(capPlate);

      // 핵 경계 표시 밴드 (중앙 1/3)
      const kernBand = CAD.box(colW / 3, 0.04, colD + 0.16, 'machined', { edges: false });
      kernBand.position.set(0, colY0 + colH + 0.15, 0);
      root.add(kernBand);

      // 중립축 평면 (단면 내 진입 시 표시)
      const naPlane = new T.Mesh(
        new T.PlaneGeometry(colD + 0.25, colH + 0.08),
        new T.MeshStandardMaterial({ color: 0x2dd4bf, transparent: true, opacity: 0.45, side: T.DoubleSide, depthWrite: false })
      );
      naPlane.rotation.y = Math.PI / 2;
      naPlane.position.set(0, colY0 + colH / 2, 0);
      CAD.tag(naPlane, 'stressVec');
      root.add(naPlane);

      const loadArrow = CAD.arrow3D([0, colY0 + colH + 1.15, 0], [0, colY0 + colH + 0.16, 0], 0xf59e0b, { shaftR: 0.055, headR: 0.14, headLen: 0.28 });
      root.add(loadArrow);

      return {
        root,
        update(state) {
          const c = vesselEccCalc(state);
          const eX = (c.eMm / 90) * (colW / 2); // 반폭 = 90 mm
          CAD.updateArrow3D(loadArrow, [eX, colY0 + colH + 1.15, 0], [eX, colY0 + colH + 0.16, 0]);

          const pos = colGeo.attributes.position;
          const colA = colGeo.attributes.color;
          for (let i = 0; i < pos.count; i++) {
            const xNorm = pos.getX(i) / (colW / 2); // -1..+1
            const sig = c.sig0 * (1 + (6 * (c.eMm / 1000) / c.h) * xNorm);
            // 압축(음수) = 청색~민트, 0 = 황색, 인장(양수) = 적색
            const t = sig < 0
              ? CAD.clamp(0.45 - Math.abs(sig) / 14 * 0.45)
              : CAD.clamp(0.55 + (sig / 5) * 0.45);
            const cl = CAD.heatColor(t);
            colA.setXYZ(i, cl.r, cl.g, cl.b);
          }
          colA.needsUpdate = true;

          const naX = (c.yNAMm / 90) * (colW / 2);
          naPlane.visible = Math.abs(c.yNAMm) <= 90;
          naPlane.position.x = CAD.clamp(naX, -colW / 2, colW / 2);
        },
        anchors(state) {
          const c = vesselEccCalc(state);
          const eX = (c.eMm / 90) * (colW / 2);
          return {
            mainBody: [-colW / 2, colY0 + colH * 0.5, colD / 2],
            cutPart: [eX, colY0 + colH + 0.18, 0],
            stressVec: [0, colY0 + colH * 0.35, colD / 2 + 0.1]
          };
        }
      };
    },
    readout(state) {
      const c = vesselEccCalc(state);
      if (!c.isEcc) {
        return [
          ['내압 p (r/t = 40)', `${fmt(c.pMPa, 2)} MPa`],
          ['원주응력 σθ = pr/t', `${fmt(c.sigHoop, 1)} MPa`],
          ['축응력 σz = pr/2t', `${fmt(c.sigAxial, 1)} MPa`],
          ['응력비 σθ / σz', '2.00'],
          ['절대 τmax (3D)', `${fmt(c.tauAbs, 1)} MPa`]
        ];
      }
      return [
        ['편심량 e (핵 h/6)', `${fmt(c.eMm, 1)} mm (${fmt(c.eKernMm, 0)} mm)`],
        ['편심측 σmin', `${fmt(c.sigMin, 2)} MPa (압축)`],
        ['반대측 σmax', `${fmt(c.sigMax, 2)} MPa ${Math.abs(c.sigMax)<1e-6?'(0)':c.sigMax > 0 ? '(인장!)' : '(압축)'}`],
        ['중립축 판정', Math.abs(c.sigMax)<1e-6?'핵 경계 · 반대측 응력 0':c.inKern ? '전단면 압축 (핵 내부)' : `단면 진입 y₀=${fmt(c.yNAMm, 1)}mm`]
      ];
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const c = vesselEccCalc({ ...state, p });
      const idx = stageInfo?.index ?? 0;
      if (!c.isEcc) {
        const y0 = -0.35, R = 1.05, L = 2.6;
        if (idx === 0) {
          return [
            { kind: 'dim', from: [-L / 2, y0 + R, 0], to: [L / 2, y0 + R, 0], offset: 26, label: '박벽 가정 r/t=40', color: '#38bdf8' },
            { kind: 'datum', baseFrom: [-L / 2 - 0.5, y0, R], baseTo: [L / 2 + 0.5, y0, R], label: `내압 p=${fmt(c.pMPa, 2)} MPa`, color: '#2dd4bf' }
          ];
        }
        if (idx === 1) {
          return [
            { kind: 'vector', from: [0, y0 + 0.03, R - 0.07], to: [0, y0 + 0.03 + 1.1 * c.lvl, R - 0.07], drawArrow: false, label: `σθ=${fmt(c.sigHoop, 1)} MPa`, color: '#ef4444' },
            { kind: 'dim', from: [-L / 2, y0, R], to: [L / 2, y0, R], offset: 26, label: '저항면적 2tL', color: '#f59e0b' }
          ];
        }
        if (idx === 2) {
          return [
            { kind: 'vector', from: [L / 2 + 0.04, y0, R - 0.07], to: [L / 2 + 0.04 + 0.55 * c.lvl, y0, R - 0.07], drawArrow: false, label: `σz=${fmt(c.sigAxial, 1)} MPa`, color: '#38bdf8' },
            { kind: 'dim', from: [L / 2, y0 - R * 0.72, 0.25], to: [L / 2, y0 + R * 0.72, 0.25], offset: 18, label: '저항면적 2πrt', color: '#2dd4bf' }
          ];
        }
        return [
          { kind: 'vector', from: [0, y0 + 0.03, R - 0.07], to: [0, y0 + 0.03 + 1.1 * c.lvl, R - 0.07], drawArrow: false, label: 'σθ = 2σz', color: '#ef4444' },
          { kind: 'pin', at: [L / 2 + 0.28, y0, R], label: `τmax=${fmt(c.tauAbs, 1)} MPa`, color: '#f59e0b' }
        ];
      }
      const colH = 3.0, colW = 1.8, colD = 1.2, colY0 = FLOOR_Y + 0.28;
      const eX = (c.eMm / 90) * (colW / 2);
      if (idx === 0) {
        return [
          { kind: 'dim', from: [-colW / 6, colY0 + colH + 0.16, colD / 2], to: [colW / 6, colY0 + colH + 0.16, colD / 2], offset: 28, label: '핵 폭 h/3=60 mm', color: '#2dd4bf' },
          { kind: 'vector', from: [eX, colY0 + colH + 1.1, 0], to: [eX, colY0 + colH + 0.32, 0], drawArrow: false, label: '축하중 P=100 kN', color: '#f59e0b' }
        ];
      }
      if (idx === 1) {
        return [
          { kind: 'dim', from: [0, colY0 + colH + 0.2, colD / 2], to: [eX, colY0 + colH + 0.2, colD / 2], offset: 26, label: `편심 e=${fmt(c.eMm, 1)} mm`, color: '#f59e0b' },
          { kind: 'datum', baseFrom: [0, colY0, colD / 2 + 0.04], baseTo: [0, colY0 + colH, colD / 2 + 0.04], label: '도심축 (e=0)', color: '#94a3b8' }
        ];
      }
      const naX = CAD.clamp((c.yNAMm / 90) * (colW / 2), -colW / 2, colW / 2);
      return [
        { kind: 'datum', baseFrom: [naX, colY0, colD / 2 + 0.05], baseTo: [naX, colY0 + colH, colD / 2 + 0.05], label: c.inKern ? '전단면 압축(핵 내)' : `중립축 y₀=${fmt(c.yNAMm, 0)} mm`, color: c.inKern ? '#2dd4bf' : '#ef4444' },
        { kind: 'vector', from: [-colW / 2, colY0 + colH * 0.58, colD / 2 + 0.05], to: [-colW / 2 - 0.45, colY0 + colH * 0.58, colD / 2 + 0.05], label: `σmax=${fmt(c.sigMax, 1)} MPa`, color: c.sigMax > 0 ? '#ef4444' : '#38bdf8' }
      ];
    },
    render2D(state) {
      const c = vesselEccCalc(state);
      let s = '';
      if (!c.isEcc) {
        // 상단: 종단면 FBD (2tL 저항)
        s += `<rect x="44" y="64" width="128" height="58" rx="4" fill="rgba(56,189,248,0.14)" stroke="#38bdf8" stroke-width="1.8"/>`;
        s += `<rect x="44" y="56" width="128" height="8" fill="#d97706"/>`;
        s += `<rect x="44" y="122" width="128" height="8" fill="#d97706"/>`;
        s += SVG.arrow(78, 92, 78, 66, '#f59e0b', 1.8);
        s += SVG.arrow(108, 92, 108, 66, '#f59e0b', 1.8);
        s += SVG.arrow(138, 92, 138, 66, '#f59e0b', 1.8);
        s += SVG.arrow(108, 128, 108, 148, '#ef4444', 2.4);
        s += SVG.badge(292, 74, '종단면 (세로 절개)', '#e2effa', 'middle');
        s += SVG.badge(292, 94, '저항면적 = 2·t·L', '#d97706', 'middle');
        s += SVG.badge(292, 114, `σθ = pr/t = ${fmt(c.sigHoop, 1)} MPa`, '#ef4444', 'middle');

        s += `<line x1="20" y1="154" x2="400" y2="154" stroke="#1e3449" stroke-dasharray="3 3"/>`;

        // 하단: 횡단면 FBD (2πrt 저항)
        s += `<circle cx="108" cy="204" r="36" fill="rgba(56,189,248,0.14)" stroke="#2dd4bf" stroke-width="6"/>`;
        s += SVG.arrow(108, 204, 140, 204, '#38bdf8', 2.0);
        s += SVG.badge(292, 182, '횡단면 (가로 절개)', '#e2effa', 'middle');
        s += SVG.badge(292, 202, '저항면적 = 2π·r·t', '#2dd4bf', 'middle');
        s += SVG.badge(292, 222, `σz = pr/(2t) = ${fmt(c.sigAxial, 1)} MPa`, '#38bdf8', 'middle');
        s += SVG.badge(292, 246, '응력비  σθ / σz = 2.00', '#fbbf24', 'middle');
      } else {
        // 좌측: 기둥 단면과 마름모 핵 (middle-third kern)
        const cx = 104, cy = 148, bw = 84, hh = 126;
        s += `<rect x="${cx - bw / 2}" y="${cy - hh / 2}" width="${bw}" height="${hh}" fill="rgba(30,41,59,0.7)" stroke="#94a3b8" stroke-width="1.8"/>`;
        const kern = [[cx, cy - hh / 6], [cx + bw / 6, cy], [cx, cy + hh / 6], [cx - bw / 6, cy]];
        s += SVG.polygon(kern, 'rgba(45,212,191,0.28)', '#2dd4bf', 1.8);
        const px = cx + (c.eMm / 90) * (bw / 2);
        s += `<circle cx="${px.toFixed(1)}" cy="${cy}" r="5.5" fill="${c.inKern ? '#2dd4bf' : '#ef4444'}" stroke="#0b1520" stroke-width="1.5"/>`;
        s += SVG.badge(cx, 64, '단면 핵 (e ≤ h/6)', '#2dd4bf', 'middle');
        s += SVG.badge(cx, 232, Math.abs(c.sigMax)<1e-6?'핵 경계 (응력 0)':c.inKern ? '핵 내부 (전단면 압축)' : '핵 이탈 (인장 발생!)', c.inKern ? '#2dd4bf' : '#ef4444', 'middle');
        s += SVG.badge(cx, 250, `e = ${fmt(c.eMm, 1)} mm (한계 30 mm)`, '#94a3b8', 'middle');

        // 우측: 조합응력 선형 분포
        const x0 = 300, top = 84, bot = 212;
        const sc = 7.2;
        const xTop = x0 - c.sigMin * sc; // 압축을 왼쪽으로 표시
        const xBot = x0 - c.sigMax * sc;
        s += `<line x1="${x0}" y1="${top}" x2="${x0}" y2="${bot}" stroke="#94a3b8" stroke-width="1.5"/>`;
        s += SVG.polygon([[x0, top], [xTop, top], [xBot, bot], [x0, bot]], c.sigMax > 0.01 ? 'rgba(239,68,68,0.2)' : 'rgba(56,189,248,0.25)', c.sigMax > 0.01 ? '#f97316' : '#38bdf8', 2.0);
        s += SVG.badge(300, 64, '조합응력 σ = −P/A ± My/I', '#e2effa', 'middle');
        s += SVG.badge(x0 + 36, top - 6, '← 압축', '#38bdf8', 'middle');
        if (c.sigMax > 0.01) s += SVG.badge(x0 - 34, bot + 14, '인장 →', '#ef4444', 'middle');
        s += SVG.badge(300, 248, `σmin=${fmt(c.sigMin, 1)} · σmax=${fmt(c.sigMax, 1)} MPa`, '#cbd5e1', 'middle');
      }
      return SVG.wrap(s, c.isEcc ? '편심 압축 중립축과 핵 경계' : '압력용기 두 절단 방향 비교', c.isEcc ? `e=${fmt(c.eMm, 1)}mm` : `p=${fmt(c.pMPa, 2)}MPa`);
    },
    info: {
      mechanism: '원통 압력용기의 종단면은 벽 두께 2tL이 지름 투영면적 2rL의 내압을 받아 σθ = pr/t이고, 횡단면은 원주 2πrt가 원판 면적 πr²의 내압을 받아 σz = pr/(2t)이므로 정확히 2:1이 됩니다. 편심 압축에서는 축응력 −P/A에 굽힘응력 ±My/I가 더해져 e = h/6(핵 경계)을 넘는 순간 반대편 가장자리에 인장응력이 열립니다.',
      pitfall: '박벽 용기에서 면내 최대 전단응력(pr/4t)만 계산하고 반경방향 응력 σr ≈ 0과의 3차원 모어원 최대 전단응력(pr/2t)을 놓치기 쉽습니다.',
      checkQ: '내압을 받는 박벽 원통 압력용기에 종방향(길이 방향) 균열이 먼저 나는 이유는 무엇인가요?',
      checkA: '원주응력 σθ = pr/t가 축응력 σz = pr/(2t)보다 정확히 2배 크기 때문에 원통을 양쪽으로 벌리려는 종방향 파손이 먼저 일어납니다.',
      assumptions: '박벽 가정 r/t = 40(≥ 10), 기둥 단면 120×180 mm, 축하중 P = 100 kN 기준입니다.',
      refs: [
        ['Cylinder stress / Thin-walled pressure vessel', 'https://en.wikipedia.org/wiki/Cylinder_stress'],
        ['Middle-third rule (kern)', 'https://en.wikipedia.org/wiki/Core_(geometry)']
      ]
    }
  });

  /* ════════════════════════════════════════════════════════════
   * 장면 5: 오일러 기둥 좌굴 4대 지지 경계조건과 유효길이 KL
   * ════════════════════════════════════════════════════════════ */
  const BUCKLE_MODES = [
    { id: 'ff', name: '고정-자유', K: 2.0, ratio: 1.00, color: 0xef4444, hex: '#ef4444', infl: [] },
    { id: 'pp', name: '핀-핀', K: 1.0, ratio: 4.00, color: 0xf59e0b, hex: '#f59e0b', infl: [0, 1] },
    { id: 'fp', name: '고정-핀', K: 0.7, ratio: 8.16, color: 0x2dd4bf, hex: '#2dd4bf', infl: [0.3, 1] },
    { id: 'fx', name: '고정-고정', K: 0.5, ratio: 16.00, color: 0x38bdf8, hex: '#38bdf8', infl: [0.25, 0.75] }
  ];

  function buckleShape(modeId, u) {
    // u: 0(바닥) .. 1(상단), 최대 진폭 ≈ 1
    if (modeId === 'ff') return 1 - Math.cos((Math.PI * u) / 2);
    if (modeId === 'pp') return Math.sin(Math.PI * u);
    if (modeId === 'fp') {
      const k = 4.493409; // tan(k) = k
      return (Math.sin(k * u) - k * Math.cos(k * u) + k * (1 - u)) / 6.286;
    }
    return 0.5 * (1 - Math.cos(2 * Math.PI * u));
  }
  // One load state for the frame, diagram, caption and tabular reading.
  function buckleFrame(state) {
    const target=CAD.clamp(safeNum(state.params.loadMult,9),.2,16.5);
    const modes=state.variantId==='contrast_two'?[BUCKLE_MODES[0],BUCKLE_MODES[3]]:BUCKLE_MODES;
    const P=target*CAD.smooth(state.p,0,.94);
    const condition=m=>Math.abs(P-m.ratio)<=1e-9?'임계':P>m.ratio?'좌굴':'안정';
    const amplitude=m=>condition(m)==='좌굴' ? .59*Math.sqrt(1-Math.exp(-3.7*(P-m.ratio)/Math.sqrt(m.ratio))) : 0;
    const critical=modes.find(m=>condition(m)==='임계');
    const exceeded=modes.filter(m=>condition(m)==='좌굴');
    const next=modes.find(m=>condition(m)==='안정');
    return {P,target,modes,condition,amplitude,critical,exceeded,next};
  }
  function buckleLabel(P) {
    const s=P.toFixed(2), near=BUCKLE_MODES.find(m=>Math.abs(m.ratio-Number(s))<1e-9);
    return near && Math.abs(P-near.ratio)>1e-9 ? s+(P<near.ratio?' 미만':' 초과') : s;
  }
  function buckleCue(state) {
    const {P,target,critical,exceeded,next}=buckleFrame(state);
    const index=state.p<.26?0:state.p<.59?1:state.p<.94?2:3;
    const title=['하중 증가','지지 조건','유효길이','최종 판정'][index];
    const last=exceeded.at(-1);
    let desc;
    if(critical)desc=critical.name+' 기둥이 임계하중 '+critical.ratio+'배에 닿았습니다.';
    else if(!last)desc=state.p>=.94?'목표 하중이 첫 임계하중보다 작아 모두 곧습니다.':'고정–자유 기둥이 가장 먼저 임계하중에 도달합니다.';
    else if(!next)desc='표시된 기둥 모두 임계하중을 넘었습니다.';
    else if(state.p>=.94)desc=exceeded.length+'개 기둥이 좌굴했습니다. '+next.name+' 기둥은 안정합니다.';
    else desc=last.name+' 기둥이 휘었습니다. 다음 임계하중은 '+next.name+'의 '+next.ratio+'배입니다.';
    return {index,title,desc};
  }
  // Construct an inextensible centreline by accumulating the vertical projection
  // of equal-length segments. A deflected column cannot retain its full height.
  function buckledPoints(m,amp,n,H){
    let y=0,x0=0;
    return Array.from({length:n+1},(_,j)=>{
      const x=j===n&&m.id!=='ff'?0:amp*buckleShape(m.id,j/n);
      if(j)y+=Math.sqrt(Math.max(0,(H/n)**2-(x-x0)**2));
      x0=x;
      return new T.Vector3(x,y,0);
    })
  }

  window.registerScene({
    id: 'column-buckling-modes',
    title: '오일러 기둥 좌굴 4대 지지 경계조건과 유효길이 KL',
    enTitle: 'Euler Column Buckling Boundary Conditions & Effective Length KL',
    pillar: '고체·파괴·FEM',
    courses: ['고체역학'],
    unit: '14장 · 기둥 좌굴',
    question: '길이·단면·재질이 완전히 같은 기둥인데 지지 조건만 바꾸면 좌굴 하중이 왜 1 : 4 : 8.16 : 16배로 벌어질까요?',
    thumbAt: 0.65,
    camera: { pos: [0.8, 2.2, 7.6], target: [0, -0.35, 0], fov: 36, span: 6.2 },
    hasCutaway: false, liveDiagram:true,stageAt: buckleCue, sharedParams: ['loadMult'],
    period: 12,
    variants: [
      { id: 'four_modes', label: '4경계조건 동시 하중 증가', presetParams: { loadMult: 9.0 } },
      { id: 'contrast_two', label: '고정-자유 vs 고정-고정 정밀 대비', presetParams: { loadMult: 16.5 } }
    ],
    params: [
      { key: 'loadMult', label: '목표 하중 P / Pcr(K=2)', min: 0.2, max: 16.5, step: 0.01, default: 9.0, unit: '×' }
    ],
    stages: [
      { at: 0, title: '하중 증가', desc: s=>buckleCue(s).desc },
      { at: .26, title: '지지 조건', desc: s=>buckleCue(s).desc },
      { at: .59, title: '유효길이', desc: s=>buckleCue(s).desc },
      { at: .94, title: '최종 판정', desc: s=>buckleCue(s).desc }
    ],
    parts: [
      { id: 'bed', name: '시험 베드', role: '네 기둥의 하단 지점을 고정하는 베이스' },
      { id: 'col_ff', name: '고정-자유 (K=2)', role: '임계하중 1× · 가장 먼저 좌굴' },
      { id: 'col_pp', name: '핀-핀 (K=1)', role: '임계하중 4× · 기준 오일러 모드' },
      { id: 'col_fp', name: '고정-핀 (K=0.7)', role: '임계하중 8.16× · 비대칭 반파장' },
      { id: 'col_fx', name: '고정-고정 (K=0.5)', role: '임계하중 16× · 최고 좌굴 저항' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const contrast = ctx.variantId === 'contrast_two';
      const activeList = contrast ? [BUCKLE_MODES[0], BUCKLE_MODES[3]] : BUCKLE_MODES;
      const bedH = 0.26;
      const H = 3.25;
      const colY0 = FLOOR_Y + bedH;

      root.add(makePedestal(6.4, bedH, 1.8, 0, 0, 'bed'));

      const items = activeList.map((m, idx) => {
        const x0 = contrast ? (idx === 0 ? -1.45 : 1.45) : -2.25 + idx * 1.5;
        const g = new T.Group();
        g.position.set(x0, colY0, 0);

        // 하단 하드웨어 (핀-핀 지점에는 클레비스 요크 브래킷으로 황동 핀 구속)
        const botFixed = m.id !== 'pp';
        if (botFixed) {
          const botHw = CAD.box(0.56, 0.22, 0.56, 'die', { bevel: 0.02 });
          botHw.position.set(0, 0.11, 0);
          g.add(botHw);
        } else {
          const pinCyl = CAD.cyl(0.11, 0.11, 0.52, 'brass', { axis: 'z' });
          pinCyl.position.set(0, 0.11, 0);
          const basePl = CAD.box(0.52, 0.05, 0.54, 'die', { bevel: 0.01 });
          basePl.position.set(0, 0.025, 0);
          const cheekF = CAD.box(0.26, 0.24, 0.07, 'die', { bevel: 0.01 });
          cheekF.position.set(0, 0.12, 0.20);
          const cheekB = CAD.box(0.26, 0.24, 0.07, 'die', { bevel: 0.01 });
          cheekB.position.set(0, 0.12, -0.20);
          g.add(basePl, cheekF, cheekB, pinCyl);
        }

        // 기둥 튜브(동적 업데이트)
        const nSeg = 40;
        const colSpanH = H - 0.224;
        const curvePts = Array.from({ length: nSeg + 1 }, (_, i) => new T.Vector3(0, 0.224 + (i / nSeg) * colSpanH, 0));
        const colMat = CAD.makeMat(m.color, { metalness: 0.35, roughness: 0.32 });
        const segMeshes = [];
        for (let i = 0; i < nSeg; i++) {
          const seg = new T.Mesh(new T.CylinderGeometry(.068,.068,colSpanH/nSeg*1.016,18),colMat);
          g.add(seg);
          segMeshes.push(seg);
        }

        // 상단 지점 및 하중 화살표
        const topHw = new T.Group();
        if (m.id === 'fx') {
          topHw.add(CAD.box(0.54, 0.18, 0.54, 'die', { bevel: 0.02 }));
        } else if (m.id === 'pp' || m.id === 'fp') {
          topHw.add(CAD.cyl(0.10, 0.10, 0.44, 'brass', { axis: 'z' }));
        } else {
          topHw.add(CAD.cyl(0.18, 0.18, 0.08, 'steelLight'));
        }
        g.add(topHw);

        const loadArr = CAD.arrow3D([0, H + 0.85, 0], [0, H + 0.12, 0], m.color, { shaftR: 0.036, headR: 0.095, headLen: 0.2 });
        g.add(loadArr);

        // 변곡점 구슬 (M=0)
        const inflDots = m.infl.map(() => {
          const d = new T.Mesh(new T.SphereGeometry(0.11, 14, 14), CAD.mat.wire);
          d.userData.noCollision = true;
          d.visible = false;
          g.add(d);
          return d;
        });

        CAD.tag(g, 'col_' + m.id);
        root.add(g);
        return { m, x0, g, segMeshes, topHw, loadArr, inflDots, nSeg };
      });

      return {
        root,
        update(state) {
          const {P,condition,amplitude}=buckleFrame(state);
          items.forEach(it=>{
            const buckled=condition(it.m)==='좌굴',amp=amplitude(it.m);
            const pts=buckledPoints(it.m,amp,it.nSeg,H-0.224).map(v=>new T.Vector3(v.x,v.y+0.224,v.z));
            it.g.userData.load=P;it.g.userData.status=condition(it.m);
            it.middle=pts[Math.floor(it.nSeg/2)];
            for (let i = 0; i < it.nSeg; i++) {
              const a = pts[i], b = pts[i + 1];
              const mid = new T.Vector3().addVectors(a, b).multiplyScalar(0.5);
              const dir = new T.Vector3().subVectors(b, a);
              it.segMeshes[i].position.copy(mid);
              it.segMeshes[i].quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
            }
            const topP = pts[it.nSeg];
            const topOff = it.m.id === 'fx' ? 0.095 : (it.m.id === 'pp' || it.m.id === 'fp') ? 0.104 : 0.044;
            it.topHw.position.set(topP.x, topP.y + topOff, 0);
            CAD.updateArrow3D(it.loadArr,[topP.x,topP.y+.14+.97*Math.sqrt(P/16.5),0],[topP.x,topP.y+.14,0]);
            it.inflDots.forEach((dot, idx) => {
              const u = it.m.infl[idx];
              dot.visible = buckled && u !== undefined;
              if(u!==undefined){dot.position.copy(pts[Math.round(it.nSeg*u)]);dot.position.z=.02}
            });
          });
        },
        anchors() {
          const out = { bed: [0, FLOOR_Y + 0.14, 0.8] };
          items.forEach(it=>{out['col_'+it.m.id]=[it.x0+(it.middle?.x||0),colY0+(it.middle?.y||H/2),.09]});
          return out;
        }
      };
    },
    readout(state) {
      const {P,target,modes,condition}=buckleFrame(state);
      return [
        ['현재 / 목표 배율',buckleLabel(P)+' / '+target.toFixed(2)+'배'],
        ...modes.map(m=>[m.name+' (K='+m.K+')',m.ratio.toFixed(2)+'배 · '+condition(m)])
      ];
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const f = buckleFrame({ ...state, p });
      const idx = stageInfo?.index ?? 0;
      const colY0 = FLOOR_Y + 0.26, H = 3.25;
      const contrast = f.modes.length === 2;
      const xOf = i => contrast ? (i === 0 ? -1.45 : 1.45) : -2.25 + i * 1.5;
      if (idx === 0) {
        return [
          { kind: 'vector', from: [xOf(0), colY0 + H + 1.0, 0], to: [xOf(0), colY0 + H + 0.14, 0], drawArrow: false, label: `P/Pcr₀=${buckleLabel(f.P)}×`, color: '#ef4444' },
          { kind: 'datum', baseFrom: [xOf(0), colY0 + 0.22, 0.2], baseTo: [xOf(0), colY0 + H, 0.2], label: '초기 직선 중심선', color: '#94a3b8' }
        ];
      }
      if (idx === 1) {
        const mL = f.modes[0], mR = f.modes[f.modes.length - 1];
        return [
          { kind: 'dim', from: [xOf(0) - 0.25, colY0 + 0.22, 0.2], to: [xOf(0) - 0.25, colY0 + H, 0.2], offset: 28, label: `K=${mL.K} (${mL.ratio}×)`, color: mL.hex },
          { kind: 'dim', from: [xOf(f.modes.length - 1) + 0.25, colY0 + 0.22, 0.2], to: [xOf(f.modes.length - 1) + 0.25, colY0 + H, 0.2], offset: -28, label: `K=${mR.K} (${mR.ratio}×)`, color: mR.hex }
        ];
      }
      const mLast = f.modes[f.modes.length - 1];
      const klLow = colY0 + 0.22 + (H - 0.22) * 0.25, klHigh = colY0 + 0.22 + (H - 0.22) * 0.75;
      return [
        { kind: 'dim', from: [xOf(f.modes.length - 1) + 0.22, klLow, 0.2], to: [xOf(f.modes.length - 1) + 0.22, klHigh, 0.2], offset: -18, label: `유효길이 KL=${mLast.K}L`, color: '#38bdf8' },
        { kind: 'pin', at: [xOf(0) - 0.35, colY0 + H * 0.68, 0.22], label: `${f.exceeded.length}/${f.modes.length}개 좌굴`, color: f.exceeded.length ? '#ef4444' : '#2dd4bf' }
      ];
    },
    render2D(state) {
      const {P,modes,condition,amplitude}=buckleFrame(state);
      let s='';
      const yTop=64,yBot=204,H=yBot-yTop;
      modes.forEach((m,i)=>{
        const cx=modes.length===2?118+184*i:60+100*i;
        const status=condition(m),buckled=status==='좌굴',critical=status==='임계';
        const shape=buckledPoints(m,amplitude(m),40,3.25);
        const point=v=>[cx+v.x*H/3.25,yBot-v.y*H/3.25];
        s += `<line x1="${cx}" y1="${yTop}" x2="${cx}" y2="${yBot}" stroke="#334155" stroke-width="1.2" stroke-dasharray="3 2"/>`;
        const pts=shape.map(point);
        s += SVG.polyline(pts, m.hex, buckled ? 2.6 : 1.7);
        if(buckled)m.infl.forEach(u=>{
          const [ix,iy]=pts[Math.round(40*u)];
          s += `<circle cx="${ix.toFixed(1)}" cy="${iy.toFixed(1)}" r="3.8" fill="#e2effa" stroke="#0b1520" stroke-width="1.2"/>`;
        });
        s += SVG.badge(cx, 48, `${m.name}`, m.hex, 'middle');
        s += SVG.badge(cx, 224, `K=${m.K} · ${m.ratio}×`, buckled ? '#fca5a5' : '#cbd5e1', 'middle');
        const accent=critical?'#fbbf24':buckled?'#fca5a5':'#2dd4bf';
        s+='<rect x="'+(cx-28)+'" y="233" width="56" height="16" rx="4" fill="'+accent+'" fill-opacity=".13" stroke="'+accent+'"/>';
        s+=SVG.badge(cx,245,status,accent,'middle');
      });
      return SVG.wrap(s,'좌굴 형상 · 모멘트 0 지점(○)','P / Pcr₀ = '+buckleLabel(P)+'배');
    },
    info: {
      mechanism: '오일러 임계좌굴하중 Pcr = π²EI / (KL)²은 유효길이 KL의 제곱에 반비례합니다. 지지 조건이 구속될수록 모멘트가 0이 되는 변곡점 사이 거리(유효 반파장)가 짧아져 좌굴 저항력이 1 : 4 : 8.16 : 16으로 급증합니다.',
      pitfall: '세장비가 작은 짧은 기둥에는 오일러 탄성 좌굴 식을 그대로 적용하면 항복응력을 초과해 비현실적인 높은 값을 냅니다.',
      checkQ: '핀-핀 기둥의 좌굴하중이 40 kN일 때, 같은 기둥의 양단을 완전 고정(K = 0.5)하면 좌굴하중은 몇 kN인가요?',
      checkA: 'KL이 절반으로 줄어들면 1/(KL)²이 4배가 되므로 40 × 4 = 160 kN이 됩니다.',
      assumptions: '직선·균질·탄성 기둥의 임계하중을 비교합니다. 고정–핀은 K≈0.7의 표기값 8.16배를 경계로 사용합니다. 임계점은 별도로 표시하며, 초과 후 옆 변위의 크기는 모드 구별을 위한 예시입니다.',
      refs: [
        ['Euler critical load (Buckling)', 'https://en.wikipedia.org/wiki/Buckling']
      ]
    }
  });

  /* ════════════════════════════════════════════════════════════
   * 장면 6: 3차원 주응력 공간의 Tresca 육각기둥 vs von Mises 원기둥
   * ════════════════════════════════════════════════════════════ */
  function yieldCalc(state) {
    const s1 = safeNum(state.params.s1, 0.7);
    const s2 = safeNum(state.params.s2, 0.35);
    const s3 = 0;
    const vm = Math.sqrt(Math.max(0, s1 * s1 - s1 * s2 + s2 * s2));
    const tr = Math.max(Math.abs(s1 - s2), Math.abs(s2 - s3), Math.abs(s3 - s1));
    const nVM = vm > 1e-4 ? 1 / vm : 99.9;
    const nTr = tr > 1e-4 ? 1 / tr : 99.9;
    const diffPct = (2 / Math.sqrt(3) - 1) * 100; // 15.47%
    let status = '탄성 (둘 다 안전)';
    if (vm >= 1.0) status = '항복 (둘 다 초과)';
    else if (tr >= 1.0) status = 'Tresca 항복 · vM 안전';
    return { s1, s2, vm, tr, nVM, nTr, diffPct, status };
  }

  window.registerScene({
    id: 'yield-surfaces-vonmises',
    title: '3차원 주응력 공간의 Tresca 육각기둥 vs von Mises 원기둥',
    enTitle: '3D Principal-Stress Tresca Prism vs von Mises Cylinder',
    pillar: '고체·파괴·FEM',
    courses: ['피로파괴 및 소성역학', '기계요소설계'],
    unit: '2장 · 항복 조건',
    question: '정수압 축을 둘러싼 원기둥(von Mises)과 내접 육각기둥(Tresca)이 왜 순수 전단 상태에서 15.5% 차이를 보일까요?',
    thumbAt: 0.45,
    camera: { pos: [-4.1, 4.8, 5.3], target: [0, 0.0, 0], fov: 36, span: 5.2 },
    hasCutaway: true, defaultCutaway:false, thumbCutaway:false,
    period: 12,
    variants: [
      { id: 'full_3d', label: '3D 주응력 전체 곡면', presetParams: { s1: 0.52, s2: -0.52 } },
      { id: 'plane_slice', hasCutaway: false, label: 'σ₃ = 0 평면응력 단면 절개', presetParams: { s1: 0.52, s2: -0.52 } }
    ],
    params: [
      { key: 's1', label: '주응력 σ₁ / σY', min: -1.2, max: 1.2, step: 0.04, default: 0.52, unit: '' },
      { key: 's2', label: '주응력 σ₂ / σY', min: -1.2, max: 1.2, step: 0.04, default: -0.52, unit: '' }
    ],
    stages: [
      { at: 0.0, title: '1. 정수압 축 정의', desc: 'σ₁ = σ₂ = σ₃ 대각선 방향의 정수압 축은 연성 금속의 항복에 영향을 주지 않습니다.' },
      { at: 0.28, title: '2. 내접 육각기둥 vs 원기둥', desc: '단축 인장·압축 꼭짓점 6곳에서 두 곡면이 만나며, 그 사이에서 Tresca가 안쪽으로 들어갑니다.' },
      { at: 0.60, title: '3. σ₃ = 0 평면응력 절개', desc: '평면응력 단면으로 자르면 원기둥은 기울어진 타원, 육각기둥은 육각형이 됩니다.' },
      { at: 0.85, title: '4. 순수 전단 15.5% 차이', desc: 'σ₂ = −σ₁ 방향에서 von Mises의 전단 항복강도(0.577σY)는 Tresca의 값(0.500σY)보다 15.5% 큽니다.' }
    ],
    parts: [
      { id: 'hydro', name: '정수압 축', role: 'σ₁=σ₂=σ₃ (항복에 무관한 중심축)' },
      { id: 'vmSurf', name: 'von Mises 원기둥', role: '왜곡에너지 기반 매끄러운 항복 곡면' },
      { id: 'trSurf', name: 'Tresca 육각기둥', role: '최대 전단응력 기반 보수적 내접 곡면' },
      { id: 'slicePlane', name: 'σ₃=0 단면 타원', role: '평면응력(σ₁–σ₂) 절단 경계' },
      { id: 'stateDot', name: '현재 응력점', role: '실시간 (σ₁, σ₂, 0) 위치와 안전 판정' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isSlice = ctx.variantId === 'plane_slice' || ctx.cutaway;
      const sc = 1.45;
      const cylLen = isSlice ? 0.85 : 3.2;
      const rVM = Math.sqrt(2 / 3) * sc;
      const originY = 0.05;

      // 받침대 및 축 받이 (y = -2.2 연결)
      root.add(makePedestal(3.6, 0.22, 3.6, 0, 0));
      const post = CAD.cyl(0.06, 0.12, Math.abs(FLOOR_Y + 0.22 - (originY - 0.1)), 'dark');
      post.position.set(0, FLOOR_Y + 0.22 + (originY - 0.1 - (FLOOR_Y + 0.22)) / 2, 0);
      root.add(post);

      const space = new T.Group();
      space.position.set(0, originY, 0);
      root.add(space);

      // 주응력 축 σ1(X), σ2(Z), σ3(Y) — 시인성을 위해 σ3를 수직축(Y)으로 매핑
      const ax1 = CAD.arrow3D([0, 0, 0], [2.1, 0, 0], 0xef4444, { shaftR: 0.025, headR: 0.065, headLen: 0.14 });
      const ax2 = CAD.arrow3D([0, 0, 0], [0, 0, 2.1], 0x22c55e, { shaftR: 0.025, headR: 0.065, headLen: 0.14 });
      const ax3 = CAD.arrow3D([0, 0, 0], [0, 2.1, 0], 0x38bdf8, { shaftR: 0.025, headR: 0.065, headLen: 0.14 });
      space.add(ax1, ax2, ax3);

      // 정수압 축 (1,1,1) 매핑: (s1, s2, s3) -> Three (s1, s3, s2)
      const hDir3 = new T.Vector3(1, 1, 1).normalize();
      const hydroLine = makeLine([hDir3.clone().multiplyScalar(-2.0), hDir3.clone().multiplyScalar(2.0)], 0xe2e8f0, 0.78);
      CAD.tag(hydroLine, 'hydro');
      space.add(hydroLine);

      // 직교 기저 e1, e2 (정확히 (1,0,0) 투영 방향을 0도로 고정)
      const e1 = new T.Vector3(2, -1, -1).normalize();
      const e2 = new T.Vector3(0, -1, 1).normalize();
      const matBasis = new T.Matrix4().makeBasis(e1, hDir3, e2);

      // von Mises 원기둥 (Tresca 육각기둥 대비 시인성 보강: 투명도 상향 + 종방향 자오선 가이드)
      const vmGeo = new T.CylinderGeometry(rVM, rVM, cylLen, 48, 1, true);
      const vmMat = new T.MeshStandardMaterial({
        color: 0x38bdf8,
        transparent: true,
        opacity: isSlice ? 0.34 : 0.36,
        side: T.DoubleSide,
        depthWrite: false,
        roughness: 0.25
      });
      const vmMesh = new T.Mesh(vmGeo, vmMat);
      vmMesh.setRotationFromMatrix(matBasis);
      for (let k = 0; k < 6; k++) {
        const a = (k * TAU) / 6 + TAU / 12;
        const gx = rVM * Math.cos(a), gz = rVM * Math.sin(a);
        const mer = makeLine([[gx, -cylLen / 2, gz], [gx, cylLen / 2, gz]], 0x7dd3fc, 0.55);
        mer.raycast = () => {};
        vmMesh.add(mer);
      }
      if (isSlice) vmMesh.position.copy(hDir3.clone().multiplyScalar(-cylLen * 0.45));
      CAD.tag(vmMesh, 'vmSurf');
      space.add(vmMesh);

      // Tresca 정육각기둥 (꼭짓점이 정확히 von Mises 원주와 일치!)
      const trShape = new T.Shape();
      for (let i = 0; i < 6; i++) {
        const a = (i * TAU) / 6;
        const px = rVM * Math.cos(a);
        const py = rVM * Math.sin(a);
        if (i === 0) trShape.moveTo(px, py);
        else trShape.lineTo(px, py);
      }
      trShape.closePath();
      const trGeo = new T.ExtrudeGeometry(trShape, { depth: cylLen, bevelEnabled: false });
      trGeo.translate(0, 0, -cylLen / 2);
      // Shape XY -> Prism along +Z -> 회전해서 축을 hDir3(+Y 로컬)에 맞춤
      trGeo.rotateX(-Math.PI / 2);
      const trMat = new T.MeshStandardMaterial({
        color: 0xf59e0b,
        transparent: true,
        opacity: isSlice ? 0.38 : 0.26,
        side: T.DoubleSide,
        depthWrite: false,
        roughness: 0.3
      });
      const trMesh = new T.Mesh(trGeo, trMat);
      trMesh.setRotationFromMatrix(matBasis);
      if (isSlice) trMesh.position.copy(hDir3.clone().multiplyScalar(-cylLen * 0.45));
      trMesh.add(makeWireEdges(trGeo, 0xfbbf24, 0.85));
      CAD.tag(trMesh, 'trSurf');
      space.add(trMesh);
      // A plane-stress section is the intersection with y = σ₃ = 0.
      // A short prism normal to (1,1,1) would instead be a deviatoric section.
      vmMesh.visible=trMesh.visible=!isSlice;

      // σ3 = 0 평면 단면 (타원 & 육각형 실선)
      const sliceGrp = new T.Group();
      const disc = new T.Mesh(
        new T.PlaneGeometry(3.8, 3.8),
        new T.MeshStandardMaterial({ color: 0x0f172a, transparent: true, opacity: 0.34, side: T.DoubleSide, depthWrite: false })
      );
      disc.rotation.x = -Math.PI / 2;
      sliceGrp.add(disc);
      // von Mises 타원 곡선 (σ3 = 0)
      const ellPts = [];
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * TAU;
        const c = Math.cos(a), sn = Math.sin(a);
        const den = Math.sqrt(Math.max(1e-6, c * c - c * sn + sn * sn));
        ellPts.push([(c / den) * sc, 0.015, (sn / den) * sc]);
      }
      sliceGrp.add(makeLine(ellPts, 0x38bdf8, 1.0));
      // Tresca 육각형 곡선 (σ3 = 0)
      const hexPts = [[1, 0], [1, 1], [0, 1], [-1, 0], [-1, -1], [0, -1], [1, 0]].map(([a, b]) => [a * sc, 0.02, b * sc]);
      sliceGrp.add(makeLine(hexPts, 0xf59e0b, 1.0));
      CAD.tag(sliceGrp, 'slicePlane');
      space.add(sliceGrp);

      // 현재 응력 상태점 구체 + 연결선
      const dotMat = CAD.makeMat(0x2dd4bf, { emissive: 0x0f766e, emissiveIntensity: 0.45 });
      const stateDot = new T.Mesh(new T.SphereGeometry(0.125, 20, 20), dotMat);
      CAD.tag(stateDot, 'stateDot');
      space.add(stateDot);
      const dropLine = makeLine([[0, 0, 0], [0, 0, 0]], 0xe2e8f0, 0.85);
      space.add(dropLine);

      return {
        root,
        update(state) {
          const y = yieldCalc(state);
          const px = y.s1 * sc;
          const pz = y.s2 * sc;
          stateDot.position.set(px, 0.025, pz);
          const colHex = y.vm >= 1.0 ? 0xef4444 : y.tr >= 1.0 ? 0xf59e0b : 0x2dd4bf;
          dotMat.color.setHex(colHex);
          dotMat.emissive.setHex(colHex);
          const pa = dropLine.geometry.attributes.position;
          pa.setXYZ(0, 0, 0.02, 0);
          pa.setXYZ(1, px, 0.025, pz);
          pa.needsUpdate = true;

          // 부드러운 호흡 회전
          space.rotation.y = Math.sin(state.p * TAU) * 0.14;
        },
        anchors(state) {
          const y = yieldCalc(state);
          const ry = Math.sin(state.p * TAU) * 0.14;
          const rotY = (x, yy, z) => [x * Math.cos(ry) + z * Math.sin(ry), originY + yy, -x * Math.sin(ry) + z * Math.cos(ry)];
          return {
            hydro: rotY(1.3, 1.3, 1.3),
            vmSurf: isSlice?null:rotY(-0.9, 0.9, 0.8),
            trSurf: isSlice?null:rotY(0.9, -0.5, -0.7),
            slicePlane: rotY(-sc, 0.02, -sc * 0.5),
            stateDot: rotY(y.s1 * sc, 0.1, y.s2 * sc)
          };
        }
      };
    },
    readout(state) {
      const y = yieldCalc(state);
      return [
        ['σ₁, σ₂ (σY 정규화)', `${fmt(y.s1, 2)}, ${fmt(y.s2, 2)}`],
        ['σvM / 안전율 nvM', `${fmt(y.vm, 3)} / ${fmt(y.nVM, 2)}`],
        ['σTr / 안전율 nTr', `${fmt(y.tr, 3)} / ${fmt(y.nTr, 2)}`],
        ['순수 전단 차이', `+${fmt(y.diffPct, 1)}%`],
        ['판정', y.status]
      ];
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const y = yieldCalc({ ...state, p });
      const idx = stageInfo?.index ?? 0;
      const sc = 1.45, originY = 0.05;
      // edition.py sets space.scale.z = -1, so principal (s1, s3, s2) -> world [s1*sc, originY+s3*sc, -s2*sc]
      const wPt = (a, b, c) => [a * sc, originY + c * sc, -b * sc];
      const curPt = wPt(y.s1, y.s2, 0.03);
      if (idx === 0) {
        return [
          { kind: 'datum', baseFrom: wPt(-1.1, -1.1, -1.1), baseTo: wPt(1.1, 1.1, 1.1), label: '정수압축 σ₁=σ₂=σ₃', color: '#e2e8f0' },
          { kind: 'vector', from: wPt(0, 0, 0.03), to: curPt, drawArrow: false, label: `하중비 ${Math.round(CAD.clamp((p - 0.1) / 0.68) * 100)}%`, color: '#2dd4bf' }
        ];
      }
      if (idx === 1) {
        return [
          { kind: 'pin', at: wPt(1, 0, 0.03), label: '단축 교점(일치)', color: '#fbbf24' },
          { kind: 'datum', baseFrom: wPt(-0.62, 0.62, 0.03), baseTo: wPt(0.62, -0.62, 0.03), label: '순수 전단 σ₂=−σ₁', color: '#38bdf8' }
        ];
      }
      if (idx === 2) {
        return [
          { kind: 'datum', baseFrom: wPt(-1.2, 0, 0.02), baseTo: wPt(1.2, 0, 0.02), label: 'σ₃=0 평면응력 단면', color: '#38bdf8' },
          { kind: 'vector', from: wPt(0, 0, 0.03), to: curPt, drawArrow: false, label: `vM=${fmt(y.vm, 2)} · Tr=${fmt(y.tr, 2)}`, color: y.vm >= 1 - 1e-9 ? '#ef4444' : '#f59e0b' }
        ];
      }
      return [
        { kind: 'dim', from: wPt(0.5, -0.5, 0.03), to: wPt(1 / Math.sqrt(3), -1 / Math.sqrt(3), 0.03), offset: 26, label: '전단 차이 +15.5%', color: '#2dd4bf' },
        { kind: 'pin', at: curPt, label: y.status.slice(0, 14), color: y.vm >= 1 - 1e-9 ? '#ef4444' : y.tr >= 1 - 1e-9 ? '#f59e0b' : '#2dd4bf' }
      ];
    },
    render2D(state) {
      const y = yieldCalc(state);
      const cx = 165, cy = 148, sc = 76;
      let s = '';
      // 축
      s += `<line x1="32" y1="${cy}" x2="298" y2="${cy}" stroke="#64748b" stroke-width="1.2"/>`;
      s += `<line x1="${cx}" y1="42" x2="${cx}" y2="254" stroke="#64748b" stroke-width="1.2"/>`;
      s += SVG.badge(294, cy - 6, 'σ₁/σY', '#94a3b8', 'end');
      s += SVG.badge(cx + 8, 52, 'σ₂/σY', '#94a3b8', 'start');

      // 순수 전단 선 σ2 = -σ1
      s += SVG.polyline([[cx - 96, cy - 96], [cx + 96, cy + 96]], '#475569', 1.1, '3 3');

      // von Mises 타원
      const ell = [];
      for (let i = 0; i <= 72; i++) {
        const a = (i / 72) * TAU;
        const c = Math.cos(a), sn = Math.sin(a);
        const den = Math.sqrt(Math.max(1e-6, c * c - c * sn + sn * sn));
        ell.push([cx + (c / den) * sc, cy - (sn / den) * sc]);
      }
      s += SVG.polygon(ell, 'rgba(56,189,248,0.12)', '#38bdf8', 2.1);

      // Tresca 육각형
      const hex = [[1, 0], [1, 1], [0, 1], [-1, 0], [-1, -1], [0, -1]].map(([a, b]) => [cx + a * sc, cy - b * sc]);
      s += SVG.polygon(hex, 'rgba(245,158,11,0.12)', '#f59e0b', 2.0);

      // 순수 전단 두 교점 (0.500 vs 0.577)
      const ptTr = [cx + 0.5 * sc, cy + 0.5 * sc];
      const ptVM = [cx + (1 / Math.sqrt(3)) * sc, cy + (1 / Math.sqrt(3)) * sc];
      s += `<circle cx="${ptTr[0].toFixed(1)}" cy="${ptTr[1].toFixed(1)}" r="3.6" fill="#f59e0b"/>`;
      s += `<circle cx="${ptVM[0].toFixed(1)}" cy="${ptVM[1].toFixed(1)}" r="3.6" fill="#38bdf8"/>`;

      // 현재 상태점
      const dotX = cx + y.s1 * sc, dotY = cy - y.s2 * sc;
      const dotCol = y.vm >= 1 ? '#ef4444' : y.tr >= 1 ? '#f59e0b' : '#2dd4bf';
      s += `<line x1="${cx}" y1="${cy}" x2="${dotX.toFixed(1)}" y2="${dotY.toFixed(1)}" stroke="${dotCol}" stroke-width="1.5" stroke-dasharray="2 2"/>`;
      s += `<circle cx="${dotX.toFixed(1)}" cy="${dotY.toFixed(1)}" r="5.5" fill="${dotCol}" stroke="#0b1520" stroke-width="1.6"/>`;

      // 우측 요약 정보
      s += `<rect x="304" y="54" width="102" height="190" rx="8" fill="#0e1b29" stroke="#1f3448"/>`;
      s += SVG.badge(355, 76, '안전율 비교', '#e2effa', 'middle');
      s += SVG.badge(355, 102, `nᵥₘ = ${fmt(y.nVM, 2)}`, '#38bdf8', 'middle');
      s += SVG.badge(355, 122, `nₜᵣ = ${fmt(y.nTr, 2)}`, '#f59e0b', 'middle');
      s += `<line x1="316" y1="138" x2="394" y2="138" stroke="#1f3448"/>`;
      s += SVG.badge(355, 158, '순수 전단 한계', '#cbd5e1', 'middle');
      s += SVG.badge(355, 178, 'Tr: 0.500 σY', '#f59e0b', 'middle');
      s += SVG.badge(355, 196, 'vM: 0.577 σY', '#38bdf8', 'middle');
      s += SVG.badge(355, 222, '차이 15.5%', '#2dd4bf', 'middle');

      return SVG.wrap(s, 'σ₁–σ₂ 평면 항복곡면 중첩', y.status);
    },
    info: {
      mechanism: '연성 금속은 정수압(체적 변화)에는 거의 항복하지 않고 편차응력(형상 왜곡)에만 반응합니다. 그래서 3차원 주응력 공간에서 두 항복 곡면 모두 σ₁=σ₂=σ₃ 축에 평행한 무한 기둥이 되며, Tresca는 최대 전단응력 기준의 정육각기둥, von Mises는 왜곡에너지 기준의 외접 원기둥으로 나타납니다.',
      pitfall: '단축 인장 시험에서는 두 기준이 완전히 일치하므로 차이가 없다고 착각하기 쉽지만, 순수 전단(비틀림 축 등)에서는 최대 15.5%까지 설계 허용치가 갈립니다.',
      checkQ: '순수 전단 상태(σ₁ = +τ, σ₂ = −τ, σ₃ = 0)에서 Tresca와 von Mises가 예측하는 항복 전단응력 τY는 각각 σY의 몇 배인가요?',
      checkA: 'Tresca는 σ₁ − σ₂ = 2τ = σY이므로 τY = 0.500σY이고, von Mises는 √3 τ = σY이므로 τY = σY/√3 ≈ 0.577σY로 약 15.5% 높습니다.',
      assumptions: '등방성 연성 재료, σ₃ = 0 평면응력 단면, σY 정규화 좌표 기준입니다.',
      refs: [
        ['von Mises yield criterion', 'https://en.wikipedia.org/wiki/Von_Mises_yield_criterion'],
        ['Tresca yield criterion', 'https://en.wikipedia.org/wiki/Yield_(engineering)']
      ]
    }
  });

  /* ════════════════════════════════════════════════════════════
   * 장면 7: 파괴역학 균열 3모드(I·II·III)와 피로 균열 진전
   * ════════════════════════════════════════════════════════════ */
  function fractureCalc(state) {
    const isFatigue = state.variantId === 'fatigue';
    const modeIdx = Math.round(CAD.clamp(safeNum(state.params.modeIdx, 1), 1, 3));
    const dk = safeNum(state.params.dk, 28); // MPa√m
    const sigY = 350; // MPa
    // Irwin 소성역 (평면응력 vs 평면변형)
    const rpStress = (1 / Math.PI) * Math.pow(dk / sigY, 2) * 1000; // mm
    const rpStrain = rpStress / 3;
    // Paris 법칙 (강재 대표치 C=1e-11, m=3.0)
    const C = 1e-11, m = 3.0;
    const dadN = C * Math.pow(dk, m); // m/cycle
    const dadN_nm = dadN * 1e9; // nm/cycle
    const kIc = 50, kTh = 6;
    const region = dk > 42 ? '고범위 · 단순 외삽' : 'Paris 모형 예시';
    return { isFatigue, modeIdx, dk, rpStress, rpStrain, dadN_nm, kIc, kTh, region };
  }

  window.registerScene({
    id: 'fracture-modes-fatigue',
    title: '파괴역학 균열 3모드(I·II·III)와 피로 균열 진전',
    enTitle: 'Fracture Modes I/II/III & Fatigue Crack Growth (Paris Law)',
    pillar: '고체·파괴·FEM',
    courses: ['피로파괴 및 소성역학'],
    unit: '3·4장 · 파괴역학·피로',
    question: '균열 선단 응력은 왜 r⁻¹/²로 발산하지만 실제로는 소성역 rp로 완화되며, 피로 균열은 왜 파단면 비치마크를 남길까요?',
    thumbAt: 0.58,
    camera: { pos: [3.8, 2.8, 5.8], target: [0, -0.35, 0], fov: 36, span: 5.2 },
    hasCutaway: false,
    period: 10,
    variants: [
      { id: 'modes', paramLabels:{dk:'정적 응력확대계수 K'}, stages:[
        {at:0,title:'균열 선단',desc:'선형탄성 모형에서 균열 끝에 가까울수록 응력의 크기가 커집니다.'},
        {at:.28,title:s=>['I · 열림','II · 면내 전단','III · 면외 전단'][s.params.modeIdx-1],
          desc:s=>['균열면의 양쪽이 면에 수직으로 벌어집니다.','균열면 안에서 균열선에 수직인 방향으로 미끄러집니다.','균열선을 따라 양쪽 면이 서로 엇갈립니다.'][s.params.modeIdx-1]},
        {at:.75,title:'변위 방향',desc:'화살표는 변위 모드의 방향을 보여 줍니다. 변위는 알아보기 쉽게 확대했습니다.'}
      ], label: '균열 변위 3모드(I 열림 · II 면내 전단 · III 면외 찢김)', presetParams: { modeIdx: 1, dk: 28 } },
      { id: 'fatigue', hiddenParams:['modeIdx'], paramLabels:{dk:'응력확대계수 범위 ΔK'},
        stages:[
          {at:0,title:'피로 균열',desc:'선택한 ΔK에서의 국소 진전 속도를 도해로 읽습니다. 3D는 파단면 형성 순서를 보여 줍니다.'},
          {at:.3,title:'비치마크',desc:'하중 이력의 변화로 남은 띠입니다. 띠 하나가 한 번의 반복하중을 의미하지는 않습니다.'},
          {at:.662,title:'최종 파단',desc:'남은 단면이 급속히 파단되는 예입니다. 재생 시간은 실제 반복 횟수와 무관합니다.'}
        ], label: '반복하중 피로 진전(비치마크 → 최종 취성 파단)', presetParams: { modeIdx: 1, dk: 28 } }
    ],
    params: [
      { key: 'modeIdx', label: '균열 모드 (1:I · 2:II · 3:III)', min: 1, max: 3, step: 1, default: 1, unit: '' },
      { key: 'dk', label: '응력확대계수 ΔK / K', min: 10, max: 50, step: 2, default: 28, unit: 'MPa√m' }
    ],
    stages: [
      { at: 0.0, title: '1. 초기 미세 균열', desc: '균열 선단(r→0)에 높은 응력 집중이 걸리며 Irwin 소성역이 형성됩니다.' },
      { at: 0.28, title: '2. 변위 모드 구동', desc: 'Mode I(열림)·II(면내 전단)·III(면외 찢김)에 따라 균열면의 상대 변위 방향이 바뀝니다.' },
      { at: 0.60, title: '3. 비치마크 성장', desc: '반복 하중 ΔK가 임계하 한계를 넘으면 매 사이클 da/dN만큼 균열이 앞으로 전진합니다.' },
      { at: 0.85, title: '4. 최종 취성 파단', desc: '잔여 단면이 줄어 K가 파괴인성 KIc에 도달하면 순식간에 거친 최종 파단이 일어납니다.' }
    ],
    parts: [
      { id: 'block', name: '균열 시편', role: '균열 전면을 품은 상·하 분리 블록' },
      { id: 'crackFront', name: '균열 선단·소성역', role: '응력 특이점과 Irwin 소성역 rp 발생 영역' },
      { id: 'modeArr', name: '하중 방향 벡터', role: '선택된 파괴 모드의 외력 방향' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isFat = ctx.variantId === 'fatigue';
      const y0 = -0.35;
      root.add(makePedestal(4.4, 0.22, 2.2, 0, 0));

      if (!isFat) {
        const blockBaseY = FLOOR_Y + 0.22;
        const sup = CAD.box(1.9, Math.max(0.2, (y0 - 0.8) - blockBaseY), 1.4, 'die', { bevel: 0.02 });
        sup.position.set(0.55, blockBaseY + Math.max(0.2, (y0 - 0.8) - blockBaseY) / 2, 0);
        root.add(sup);

        // 우측 연결부(인대)
        const lig = CAD.box(1.5, 1.56, 1.4, 'stock', { bevel: 0.02, partId: 'block' });
        lig.position.set(0.75, y0, 0);
        root.add(lig);

        // 좌측 상·하 균열 립 (독립 변위)
        const topLip = CAD.box(1.7, 0.72, 1.4, 'steelLight', { bevel: 0.02, partId: 'block' });
        const botLip = CAD.box(1.7, 0.72, 1.4, 'stock', { bevel: 0.02, partId: 'block' });
        root.add(topLip, botLip);

        // Irwin 소성역 원통 (균열 선단 x=0)
        const pzGeo = new T.CylinderGeometry(1, 1, 1.48, 24);
        const pzMat = new T.MeshStandardMaterial({ color: 0xf97316, transparent: true, opacity: 0.55, emissive: 0x9a3412, emissiveIntensity: 0.35 });
        const pzMesh = new T.Mesh(pzGeo, pzMat);
        pzMesh.rotation.x = Math.PI / 2;
        pzMesh.position.set(0, y0, 0);
        CAD.tag(pzMesh, 'crackFront');
        root.add(pzMesh);

        // 모드 하중 화살표
        const arrT = CAD.arrow3D([0, 0, 0], [0, 1, 0], 0xef4444, { partId: 'modeArr', shaftR: 0.045, headR: 0.11, headLen: 0.22 });
        const arrB = CAD.arrow3D([0, 0, 0], [0, -1, 0], 0xef4444, { shaftR: 0.045, headR: 0.11, headLen: 0.22 });
        root.add(arrT, arrB);

        return {
          root,
          update(state) {
            const c = fractureCalc(state);
            const osc = 0.25 + 0.75 * (0.5 - 0.5 * Math.cos(state.p * TAU));
            const amp = 0.34 * (0.5 + 0.5 * (c.dk / 50)) * osc;

            topLip.position.set(-0.85, y0 + 0.42, 0);
            botLip.position.set(-0.85, y0 - 0.42, 0);
            if (c.modeIdx === 1) {
              topLip.position.y += amp * 0.85;
              botLip.position.y -= amp * 0.85;
              CAD.updateArrow3D(arrT, [-0.85, topLip.position.y + 0.4, 0], [-0.85, topLip.position.y + 1.15, 0]);
              CAD.updateArrow3D(arrB, [-0.85, botLip.position.y - 0.4, 0], [-0.85, botLip.position.y - 1.15, 0]);
            } else if (c.modeIdx === 2) {
              topLip.position.x -= amp * 0.9;
              botLip.position.x += amp * 0.9;
              CAD.updateArrow3D(arrT, [-0.55, topLip.position.y + 0.46, 0], [-1.35, topLip.position.y + 0.46, 0]);
              CAD.updateArrow3D(arrB, [-1.15, botLip.position.y - 0.46, 0], [-0.35, botLip.position.y - 0.46, 0]);
            } else {
              topLip.position.z += amp * 0.95;
              botLip.position.z -= amp * 0.95;
              CAD.updateArrow3D(arrT, [-0.85, topLip.position.y + 0.46, -0.35], [-0.85, topLip.position.y + 0.46, 0.55]);
              CAD.updateArrow3D(arrB, [-0.85, botLip.position.y - 0.46, 0.35], [-0.85, botLip.position.y - 0.46, -0.55]);
            }

            const pzR = 0.08 + (c.rpStress / 8.0) * 0.24;
            pzMesh.visible=c.modeIdx===1;
            pzMesh.scale.set(pzR, 1, pzR);
          },
          anchors() {
            return {
              block: [0.8, y0 + 0.3, 0.7],
              crackFront: [0, y0, 0.75],
              modeArr: [-0.85, y0 + 1.15, 0]
            };
          }
        };
      }

      // 피로 파단면 원통 시편 (비치마크 동심 호 -> 최종 취성 파단)
      const cylH = 2.0, R = 1.12;
      const mountY = FLOOR_Y + 0.22;
      const ped = CAD.box(1.4, Math.max(0.2, (y0 - R * 0.65) - mountY), 1.6, 'die', { bevel: 0.02 });
      ped.position.set(0, mountY + Math.max(0.2, (y0 - R * 0.65) - mountY) / 2, 0);
      root.add(ped);

      const shaft = CAD.cyl(R, R, cylH, 'stock', { axis: 'z', partId: 'block' });
      shaft.position.set(0, y0, -cylH / 2 - 0.04);
      root.add(shaft);

      // 비치마크 아크 링들
      const marks = [];
      for (let i = 1; i <= 7; i++) {
        const rr = 0.16 + i * 0.21;
        // Intersect the mark centered at the crack origin with the shaft face.
        const offset=R-.06;
        const start=Math.asin(Math.max(0,(rr*rr+offset*offset-(R-.012)**2)/(2*rr*offset)));
        const ring = new T.Mesh(new T.RingGeometry(rr - 0.028, rr, 36, 1, start, Math.PI-2*start), CAD.makeMat(i % 2 === 0 ? 0x38bdf8 : 0x2dd4bf));
        ring.position.set(0, y0 - R + 0.06, -0.02 + i * 0.004);
        CAD.tag(ring,'crackFront');
        marks.push(ring);
        root.add(ring);
      }

      // 최종 취성 파단 거친 영역
      const finalGeo = new T.CircleGeometry(R * 0.98, 36, Math.PI * 0.12, Math.PI * 0.76);
      const finalMesh = new T.Mesh(finalGeo, CAD.makeMat(0xef4444, { roughness: 0.85 }));
      finalMesh.position.set(0, y0 + 0.06, -0.01);
      CAD.tag(finalMesh, 'crackFront');
      root.add(finalMesh);

      const loadArr = CAD.arrow3D([0, y0 + R + 0.8, -0.2], [0, y0 + R + 0.05, -0.2], 0xf59e0b, { partId: 'modeArr', shaftR: 0.05, headR: 0.12, headLen: 0.22 });
      root.add(loadArr);

      return {
        root,
        update(state) {
          const prog = CAD.smooth(state.p, 0.05, 0.92);
          const nShow = Math.max(1, Math.round(prog * marks.length));
          marks.forEach((m, idx) => { m.visible = idx < nShow; });
          finalMesh.visible = state.p >= .662;
          const shake = Math.sin(state.p * TAU * 4) * 0.08;
          CAD.updateArrow3D(loadArr, [0, y0 + R + 0.8 + shake, -0.2], [0, y0 + R + 0.08 + shake, -0.2]);
        },
        anchors() {
          return {
            block: [-R * 0.85, y0, -0.8],
            crackFront: [0, y0 + 0.3, 0.08],
            modeArr: [0, y0 + R + 0.65, -0.2]
          };
        }
      };
    },
    readout(state) {
      const c = fractureCalc(state);
      const mName = ['I (열림)', 'II (면내 전단)', 'III (면외 찢김)'][c.modeIdx - 1];
      return [
        ...(c.isFatigue ? [
          ['반복 범위 ΔK',fmt(c.dk,0)+' MPa√m'],
          ['Paris da/dN',fmt(c.dadN_nm,1)+' nm/cycle'],
          ['계산 조건',c.region]
        ] : [
          ['모드',mName],
          ['정적 K',fmt(c.dk,0)+' MPa√m'],
          ...(c.modeIdx===1?[['보정 소성역 크기 (응력/변형)',fmt(c.rpStress,2)+' / '+fmt(c.rpStrain,2)+' mm']]:[])
        ])
      ];
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const c = fractureCalc({ ...state, p });
      const idx = stageInfo?.index ?? 0;
      const y0 = -0.35;
      if (!c.isFatigue) {
        const mNames = ['I 열림', 'II 면내전단', 'III 면외찢김'];
        const rMm = state.cutaway ? c.rpStrain : c.rpStress;
        const r3d = Math.max(0.12, rMm / 5);
        if (idx === 0) {
          return [
            { kind: 'datum', baseFrom: [-1.7, y0, 0.72], baseTo: [1.3, y0, 0.72], label: '균열면·선단(x=0)', color: '#94a3b8' },
            { kind: 'pin', at: [0, y0, 0.72], label: `K=${fmt(c.dk, 0)} MPa√m`, color: '#f59e0b' }
          ];
        }
        if (idx === 1) {
          const vTo = c.modeIdx === 1 ? [-1.3, y0 + 0.95, 0.72] : c.modeIdx === 2 ? [-1.7, y0 + 0.45, 0.72] : [-1.3, y0 + 0.45, 1.35];
          return [
            { kind: 'vector', from: [-1.3, y0 + 0.45, 0.72], to: vTo, label: `모드 ${mNames[c.modeIdx - 1]}`, color: '#ef4444' },
            { kind: 'datum', baseFrom: [-1.7, y0, 0.72], baseTo: [1.3, y0, 0.72], label: '고정 인대 (x≥0)', color: '#2dd4bf' }
          ];
        }
        return [
          c.modeIdx === 1
            ? { kind: 'pin', at: [r3d * 0.55, y0 + r3d * 0.35, 0.74], label: `소성역 ${fmt(rMm, 2)} mm`, color: '#f97316' }
            : { kind: 'datum', baseFrom: [0, y0 - 0.75, 0.72], baseTo: [0, y0 + 0.75, 0.72], label: '균열 선단 구속선', color: '#2dd4bf' },
          { kind: 'pin', at: [-1.2, y0 + 0.4, 0.72], label: `K=${fmt(c.dk, 0)} MPa√m`, color: '#38bdf8' }
        ];
      }
      const R = 1.25, Z = 0.62, origin = y0 - R;
      const cycles = c.cycles ?? Math.round(4000 * CAD.clamp(p / 0.72));
      const advMM = c.advanceMM ?? cycles * (c.dadN_nm / 1e6);
      const a = 0.25 + advMM / 4;
      if (idx === 0) {
        return [
          { kind: 'dim', from: [0, origin, Z + 0.08], to: [0, origin + 0.25, Z + 0.08], offset: 26, label: '초기 균열 a₀=1.0 mm', color: '#38bdf8' },
          { kind: 'datum', baseFrom: [1.45, origin, Z], baseTo: [1.45, origin + 2 * R, Z], label: '깊이 눈금(1 mm/칸)', color: '#94a3b8' }
        ];
      }
      return [
        { kind: 'dim', from: [0, origin, Z + 0.08], to: [0, origin + a, Z + 0.08], offset: 28, label: `진전 Δa=${fmt(advMM, 2)} mm`, color: '#f59e0b' },
        { kind: 'vector', from: [1.45, origin + a, Z + 0.06], to: [1.45, origin + Math.min(2 * R, a + 0.45), Z + 0.06], label: `da/dN=${fmt(c.dadN_nm, 0)} nm/회`, color: '#2dd4bf' }
      ];
    },
    render2D(state) {
      const c = fractureCalc(state);
      let s = '';
      if (!c.isFatigue) {
        // 좌측: r^(-1/2) 특이 응력장 + 소성역 rp
        s += SVG.axes({ x: 38, y: 54, w: 170, h: 142, xLabel: '거리 r', yLabel: 'σ(r)' });
        const pts = [];
        for (let k = 1; k <= 36; k++) {
          const u = k / 36;
          const r = 0.06 + u * 0.94;
          const val = Math.min(1, 0.24 / Math.sqrt(r) * (0.6 + c.dk / 70));
          pts.push([38 + u * 170, 196 - val * 136]);
        }
        s += SVG.polyline(pts, '#38bdf8', 2.2);
        if(c.modeIdx===1){
          const rpX = 38 + Math.min(0.45, c.rpStress / 16) * 170;
          s += `<rect x="38" y="82" width="${(rpX - 38).toFixed(1)}" height="114" fill="rgba(249,115,22,0.22)"/>`;
          s += SVG.badge(124,60,'보정 소성역 '+fmt(c.rpStress,1)+' mm','#f97316','middle');
        }
        s += SVG.badge(124, 248, '선단 응력 크기 ∝ 1/√r · 개념도', '#cbd5e1', 'middle');

        // 우측: 3모드 요약
        ['I · 열림', 'II · 면내전단', 'III · 면외찢김'].forEach((lbl, i) => {
          const yy = 78 + i * 56;
          const active = c.modeIdx === i + 1;
          s += `<rect x="234" y="${yy - 16}" width="166" height="44" rx="7" fill="${active ? 'rgba(45,212,191,0.18)' : '#0e1b29'}" stroke="${active ? '#2dd4bf' : '#1f3448'}" stroke-width="${active ? 1.8 : 1}"/>`;
          s += SVG.badge(250, yy + 2, lbl, active ? '#2dd4bf' : '#94a3b8', 'start');
          const desc = ['σyy ⊥ 균열면', 'τxy ⊥ 균열선', 'τyz ∥ 균열선'][i];
          s += SVG.badge(250, yy + 18, desc, active ? '#e2effa' : '#64748b', 'start');
        });
      } else {
        // Paris 법칙 log(da/dN)-log(ΔK)
        const x0=60,y0=60,w=306,h=148;
        const logX=dk=>Math.log10(dk/8)/Math.log10(60/8);
        const logY=rate=>(Math.log10(rate)+9)/4;
        const point=dk=>[x0+w*logX(dk),y0+h*(1-logY(1e-11*dk**3))];
        s+=SVG.axes({x:x0,y:y0,w,h,xLabel:'ΔK (MPa√m)',yLabel:'da/dN (m/회)',
          xTicks:[10,15,25,40,50].map(k=>[logX(k),String(k)]),
          yTicks:[[.25,'10⁻⁸'],[.5,'10⁻⁷'],[.75,'10⁻⁶'],[1,'10⁻⁵']]});
        s+=SVG.polyline([point(10),point(42)],'#2dd4bf',2.5);
        s+=SVG.polyline([point(42),point(50)],'#f59e0b',2);
        const [x,y]=point(c.dk);
        s+=`<circle cx="${x}" cy="${y}" r="5" fill="#f59e0b" stroke="#0b1520" stroke-width="1.6"/>`;
        s+=SVG.badge(72,86,'da/dN = C(ΔK)³','#2dd4bf','start');
        s+=SVG.badge(210,255,'주황 구간은 경험식 연장 · 파단 판정에는 최대 K가 필요합니다.','#e2effa','middle');
      }
      return SVG.wrap(s, c.isFatigue ? 'Paris 법칙 피로 균열 성장 곡선' : '균열 선단 특이 응력장 & 3모드', `${c.isFatigue?'ΔK':'K'}=${fmt(c.dk, 0)} MPa√m`);
    },
    info: {
      mechanism: '선형탄성 파괴역학에서 균열 선단 응력은 K/√(2πr)로 발산하지만, 실제 재료는 항복응력 σY에 도달한 반경 rp(Irwin 소성역) 내부가 항복하며 응력을 재분배합니다. 반복 하중에서는 ΔK가 임계하 한계를 넘는 동안 안정 진전 구간에서 평균 진전 속도를 C(ΔK)ᵐ으로 근사합니다. 하중 이력에 따라 비치마크가 생길 수 있습니다.',
      pitfall: '파괴인성 KIc를 단순 항복응력 σY의 함수로 착각해 고강도 취성 강재를 쓰면 오히려 균열 허용 길이가 크게 줄어 급작스러운 취성 파괴 위험이 커집니다.',
      checkQ: '균열 선단에서 평면변형(두꺼운 판) 조건의 Irwin 소성역 크기 rp는 평면응력(얇은 판) 조건의 약 몇 분의 1인가요?',
      checkA: '두께 방향 삼축 응력 구속 때문에 항복이 억제되어 평면변형 소성역 rp ≈ (1/3π)(KI/σY)²은 평면응력 (1/π)(KI/σY)²의 약 1/3 크기입니다.',
      assumptions: '강재 σY = 350 MPa, KIc = 50 MPa√m, ΔK는 MPa√m, da/dN은 m/회로 두고 C = 1×10⁻¹¹, m = 3.0을 적용합니다. 42 초과는 외삽 예이며 실제 불안정 파괴 기준은 아닙니다.',
      refs: [
        ['Fracture mechanics', 'https://en.wikipedia.org/wiki/Fracture_mechanics'],
        ['Paris law', 'https://en.wikipedia.org/wiki/Paris%27_law']
      ]
    }
  });

  /* ════════════════════════════════════════════════════════════
   * 장면 8: 유한요소 CST 전단 잠김(Shear Locking) vs Q4 요소 수렴
   * (순수 JS 실제 2D 평면응력 FEM 솔버 내장!)
   * ════════════════════════════════════════════════════════════ */
  function solveLinearSystem(A, b) {
    const n = b.length;
    const M = A.map(row => row.slice());
    const x = b.slice();
    for (let i = 0; i < n; i++) {
      let piv = i;
      for (let r = i + 1; r < n; r++) {
        if (Math.abs(M[r][i]) > Math.abs(M[piv][i])) piv = r;
      }
      if (piv !== i) {
        [M[i], M[piv]] = [M[piv], M[i]];
        [x[i], x[piv]] = [x[piv], x[i]];
      }
      const diag = M[i][i];
      if (Math.abs(diag) < 1e-18) continue;
      for (let r = i + 1; r < n; r++) {
        const f = M[r][i] / diag;
        if (f === 0) continue;
        for (let c = i; c < n; c++) M[r][c] -= f * M[i][c];
        x[r] -= f * x[i];
      }
    }
    const sol = new Array(n).fill(0);
    for (let i = n - 1; i >= 0; i--) {
      let sum = x[i];
      for (let c = i + 1; c < n; c++) sum -= M[i][c] * sol[c];
      sol[i] = Math.abs(M[i][i]) > 1e-18 ? sum / M[i][i] : 0;
    }
    return sol;
  }

  function planeStressD(E, nu) {
    const c = E / (1 - nu * nu);
    return [
      [c, c * nu, 0],
      [c * nu, c, 0],
      [0, 0, c * (1 - nu) / 2]
    ];
  }

  function mulBtDB(B, D, weight) {
    // B: 3 x m, D: 3 x 3 -> returns m x m
    const m = B[0].length;
    const DB = [new Array(m).fill(0), new Array(m).fill(0), new Array(m).fill(0)];
    for (let i = 0; i < 3; i++) {
      for (let j = 0; j < m; j++) {
        DB[i][j] = D[i][0] * B[0][j] + D[i][1] * B[1][j] + D[i][2] * B[2][j];
      }
    }
    const K = Array.from({ length: m }, () => new Array(m).fill(0));
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < m; j++) {
        K[i][j] = weight * (B[0][i] * DB[0][j] + B[1][i] * DB[1][j] + B[2][i] * DB[2][j]);
      }
    }
    return K;
  }

  function cstElem(coords, D, t) {
    const [[x1, y1], [x2, y2], [x3, y3]] = coords;
    const twoA = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1);
    const A = Math.abs(twoA) / 2;
    const b1 = y2 - y3, b2 = y3 - y1, b3 = y1 - y2;
    const c1 = x3 - x2, c2 = x1 - x3, c3 = x2 - x1;
    const inv = 1 / twoA;
    const B = [
      [b1 * inv, 0, b2 * inv, 0, b3 * inv, 0],
      [0, c1 * inv, 0, c2 * inv, 0, c3 * inv],
      [c1 * inv, b1 * inv, c2 * inv, b2 * inv, c3 * inv, b3 * inv]
    ];
    return { Ke: mulBtDB(B, D, t * A), B };
  }

  function q4Elem(coords, D, t) {
    const gp = [-1 / Math.sqrt(3), 1 / Math.sqrt(3)];
    const Ke = Array.from({ length: 8 }, () => new Array(8).fill(0));
    let Bc = null;
    for (let gi = 0; gi < 2; gi++) {
      for (let gj = 0; gj < 2; gj++) {
        const xi = gp[gi], eta = gp[gj];
        const dNxi = [-(1 - eta) / 4, (1 - eta) / 4, (1 + eta) / 4, -(1 + eta) / 4];
        const dNeta = [-(1 - xi) / 4, -(1 + xi) / 4, (1 + xi) / 4, (1 - xi) / 4];
        let J11 = 0, J12 = 0, J21 = 0, J22 = 0;
        for (let k = 0; k < 4; k++) {
          J11 += dNxi[k] * coords[k][0];
          J12 += dNxi[k] * coords[k][1];
          J21 += dNeta[k] * coords[k][0];
          J22 += dNeta[k] * coords[k][1];
        }
        const detJ = J11 * J22 - J12 * J21;
        const iJ11 = J22 / detJ, iJ12 = -J12 / detJ, iJ21 = -J21 / detJ, iJ22 = J11 / detJ;
        const B = [new Array(8).fill(0), new Array(8).fill(0), new Array(8).fill(0)];
        for (let k = 0; k < 4; k++) {
          const dNx = iJ11 * dNxi[k] + iJ12 * dNeta[k];
          const dNy = iJ21 * dNxi[k] + iJ22 * dNeta[k];
          B[0][k * 2] = dNx;
          B[1][k * 2 + 1] = dNy;
          B[2][k * 2] = dNy;
          B[2][k * 2 + 1] = dNx;
        }
        const Kg = mulBtDB(B, D, t * Math.abs(detJ));
        for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) Ke[r][c] += Kg[r][c];
      }
    }
    // 중앙 응력용 B (ξ=0, η=0)
    const dNxi = [-0.25, 0.25, 0.25, -0.25];
    const dNeta = [-0.25, -0.25, 0.25, 0.25];
    let J11 = 0, J12 = 0, J21 = 0, J22 = 0;
    for (let k = 0; k < 4; k++) {
      J11 += dNxi[k] * coords[k][0]; J12 += dNxi[k] * coords[k][1];
      J21 += dNeta[k] * coords[k][0]; J22 += dNeta[k] * coords[k][1];
    }
    const detJ = J11 * J22 - J12 * J21;
    Bc = [new Array(8).fill(0), new Array(8).fill(0), new Array(8).fill(0)];
    for (let k = 0; k < 4; k++) {
      const dNx = (J22 * dNxi[k] - J12 * dNeta[k]) / detJ;
      const dNy = (-J21 * dNxi[k] + J11 * dNeta[k]) / detJ;
      Bc[0][k * 2] = dNx; Bc[1][k * 2 + 1] = dNy;
      Bc[2][k * 2] = dNy; Bc[2][k * 2 + 1] = dNx;
    }
    // 2×2 가우스점 응력-변위 행렬 Bgp 병행 반환 (도심 단일점의 굽힘응력 50% 과소평가 방지)
    const Bgp = [];
    const gpS = 1 / Math.sqrt(3);
    for (const xi of [-gpS, gpS]) {
      for (const eta of [-gpS, gpS]) {
        const dNxiG = [-(1 - eta) / 4, (1 - eta) / 4, (1 + eta) / 4, -(1 + eta) / 4];
        const dNetaG = [-(1 - xi) / 4, -(1 + xi) / 4, (1 + xi) / 4, (1 - xi) / 4];
        let g11 = 0, g12 = 0, g21 = 0, g22 = 0;
        for (let k = 0; k < 4; k++) {
          g11 += dNxiG[k] * coords[k][0]; g12 += dNxiG[k] * coords[k][1];
          g21 += dNetaG[k] * coords[k][0]; g22 += dNetaG[k] * coords[k][1];
        }
        const detG = g11 * g22 - g12 * g21;
        const Bg = Array.from({ length: 3 }, () => new Array(8).fill(0));
        for (let k = 0; k < 4; k++) {
          const dNx = (g22 * dNxiG[k] - g12 * dNetaG[k]) / detG;
          const dNy = (-g21 * dNxiG[k] + g11 * dNetaG[k]) / detG;
          Bg[0][k * 2] = dNx; Bg[1][k * 2 + 1] = dNy;
          Bg[2][k * 2] = dNy; Bg[2][k * 2 + 1] = dNx;
        }
        Bgp.push(Bg);
      }
    }
    return { Ke, B: Bc, Bgp };
  }

  function solveCantileverFEM(type, nx, nu) {
    const ny = 2;
    const L = 1.0, H = 0.25, t = 0.05, E = 200e9, P = 100e3;
    const D = planeStressD(E, nu);
    const nNode = (nx + 1) * (ny + 1);
    const ndof = nNode * 2;
    const nodes = [];
    for (let j = 0; j <= ny; j++) {
      for (let i = 0; i <= nx; i++) {
        nodes.push([(i / nx) * L, -H / 2 + (j / ny) * H]);
      }
    }
    const nid = (i, j) => j * (nx + 1) + i;
    const K = Array.from({ length: ndof }, () => new Array(ndof).fill(0));
    const F = new Array(ndof).fill(0);
    const elems = [];

    function assemble(conn, Ke, B, Bgp) {
      const dofs = [];
      conn.forEach(nd => { dofs.push(nd * 2, nd * 2 + 1); });
      for (let r = 0; r < dofs.length; r++) {
        for (let c = 0; c < dofs.length; c++) K[dofs[r]][dofs[c]] += Ke[r][c];
      }
      elems.push({ conn, dofs, B, Bgp });
    }

    for (let j = 0; j < ny; j++) {
      for (let i = 0; i < nx; i++) {
        const n0 = nid(i, j), n1 = nid(i + 1, j), n2 = nid(i + 1, j + 1), n3 = nid(i, j + 1);
        if (type === 'cst') {
          const e1 = cstElem([nodes[n0], nodes[n1], nodes[n2]], D, t);
          assemble([n0, n1, n2], e1.Ke, e1.B, null);
          const e2 = cstElem([nodes[n0], nodes[n2], nodes[n3]], D, t);
          assemble([n0, n2, n3], e2.Ke, e2.B, null);
        } else {
          const eq = q4Elem([nodes[n0], nodes[n1], nodes[n2], nodes[n3]], D, t);
          assemble([n0, n1, n2, n3], eq.Ke, eq.B, eq.Bgp);
        }
      }
    }
    // 끝단 하중 P 분배
    const tipNodes = [nid(nx, 0), nid(nx, 1), nid(nx, 2)];
    F[tipNodes[0] * 2 + 1] -= P * 0.25;
    F[tipNodes[1] * 2 + 1] -= P * 0.50;
    F[tipNodes[2] * 2 + 1] -= P * 0.25;

    // 자유도 축약 (좌측 x=0 고정)
    const free = [];
    for (let d = 0; d < ndof; d++) {
      const ni = Math.floor(d / 2);
      if (nodes[ni][0] > 1e-9) free.push(d);
    }
    const Kf = free.map(r => free.map(c => K[r][c]));
    const Ff = free.map(r => F[r]);
    const uf = solveLinearSystem(Kf, Ff);
    const u = new Array(ndof).fill(0);
    free.forEach((d, idx) => { u[d] = uf[idx]; });

    // 끝단 중앙 y 변위
    const tipDefl = -u[nid(nx, 1) * 2 + 1];
    // 요소별 von Mises 응력 (Q4는 2×2 가우스점 최대값 사용)
    let maxVM = 0;
    elems.forEach(el => {
      const mats = el.Bgp || [el.B];
      let bestSig = [0, 0, 0], bestVm = -1;
      for (const Bm of mats) {
        const s = [0, 0, 0];
        for (let i = 0; i < 3; i++) {
          let eps = 0;
          for (let k = 0; k < el.dofs.length; k++) eps += Bm[i][k] * u[el.dofs[k]];
          s[i] = eps;
        }
        const sigM = [
          D[0][0] * s[0] + D[0][1] * s[1],
          D[1][0] * s[0] + D[1][1] * s[1],
          D[2][2] * s[2]
        ];
        const vmM = Math.sqrt(Math.max(0, sigM[0] * sigM[0] - sigM[0] * sigM[1] + sigM[1] * sigM[1] + 3 * sigM[2] * sigM[2]));
        if (vmM > bestVm) { bestVm = vmM; bestSig = sigM; }
      }
      const sig = bestSig;
      const vm = Math.sqrt(Math.max(0, sig[0] * sig[0] - sig[0] * sig[1] + sig[1] * sig[1] + 3 * sig[2] * sig[2]));
      el.vm = vm / 1e6;
      if (el.vm > maxVM) maxVM = el.vm;
    });

    // 이론 해 (Euler-Bernoulli + Timoshenko 전단 보정)
    const I = (t * Math.pow(H, 3)) / 12;
    const G = E / (2 * (1 + nu));
    const exactEB = (P * Math.pow(L, 3)) / (3 * E * I);
    const exact = exactEB + (P * L) / ((5 / 6) * G * (t * H));
    return { nodes, elems, u, tipDefl, exact, exactEB, norm: tipDefl / exact, maxVM, nx, nu, type, L, H };
  }

  const femCache = new Map();
  function getFEM(type, nx, nu) {
    const key = `${type}_${nx}_${nu.toFixed(2)}`;
    if (femCache.has(key)) return femCache.get(key);
    const res = solveCantileverFEM(type, nx, nu);
    femCache.set(key, res);
    return res;
  }

  window.registerScene({
    id: 'fem-cst-q4-locking',
    title: '유한요소 CST 전단 잠김(Shear Locking) vs Q4 요소 수렴',
    enTitle: 'FEM CST Shear Locking vs Q4 Element Convergence',
    pillar: '고체·파괴·FEM',
    courses: ['유한요소해석'],
    unit: '6·7장 · CST와 Q4 요소',
    question: '외팔보를 CST 삼각형 요소로 거칠게 나누면 왜 실제 처짐의 절반도 못 나오고 지나치게 뻣뻣해질까요?',
    thumbAt: 0.65,
    camera: { pos: [3.2, 2.2, 6.4], target: [0.3, -0.4, 0], fov: 36, span: 5.8 },
    hasCutaway: false,
    rebuildOnParam: true,
    period: 9,
    variants: [
      { id: 'cst', label: 'CST 삼각형 거친 격자(과도한 강성·처짐 과소평가)', presetParams: { nx: 4, nu: 0.30 } },
      { id: 'q4', label: 'Q4 사각형 격자(보 기준과 비교)', presetParams: { nx: 4, nu: 0.30 } }
    ],
    params: [
      { key: 'nx', label: '길이 분할수 nx', min: 2, max: 10, step: 1, default: 4, unit: '개' },
      { key: 'nu', label: '포아송비 ν', min: 0.1, max: 0.45, step: 0.05, default: 0.30, unit: '' }
    ],
    stages: [
      { at: 0.0, title: '1. 요소 분할 망 생성', desc: '외팔보를 선택된 요소 종류(CST/Q4)와 분할수 nx로 실제 2D 유한요소 모델링합니다.' },
      { at: 0.25, title: '2. 강성 행렬 조립·풀이', desc: '실시간으로 전체 강성행렬 K를 조립하고 u = K⁻¹F를 풀어 절점 변위와 응력을 계산합니다.' },
      { at: 0.60, title: '3. 전단 잠김 대조', desc: '이론 처짐선(점선 윤곽)과 비교하면 CST의 과도한 강성과 Q4의 빠른 수렴이 뚜렷하게 갈립니다.' },
      { at: 0.85, title: '4. 수렴 곡선 확인', desc: '길이 방향 분할수를 늘리면서 두 요소의 처짐을 Timoshenko 보 기준과 비교합니다. 높이 방향은 두 층으로 고정합니다.' }
    ],
    parts: [
      { id: 'wall', name: '고정 벽체', role: 'u = v = 0 경계조건 지지' },
      { id: 'femMesh', name: '유한요소 격자', role: '실제 계산된 변형·von Mises 응력 컨투어' },
      { id: 'ghostRef', name: '이론 처짐 윤곽', role: 'Timoshenko 보 처짐 비교 기준선' },
      { id: 'tipLoad', name: '끝단 하중 P', role: '자유단에 인가된 100 kN 집중 횡하중' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const type = ctx.variantId === 'q4' ? 'q4' : 'cst';
      const nx = Math.round(CAD.clamp(safeNum(ctx.params.nx, 4), 2, 10));
      const nu = CAD.clamp(safeNum(ctx.params.nu, 0.30), 0.1, 0.45);
      const sol = getFEM(type, nx, nu);

      const xStart = -2.1;
      const beamY = -0.30;
      const scX = 4.4;
      const scY = 4.4;
      const thick = 0.55;
      const dispExag = 0.92 / Math.max(1e-5, sol.exact); // 이론 처짐이 0.92 단위 되도록 스케일

      // 고정 벽체 (y = -2.2 연결)
      root.add(makePedestal(1.6, 0.24, 1.8, xStart - 0.35, 0));
      const wall = CAD.box(0.55, Math.abs(FLOOR_Y + 0.24 - (beamY + 1.05)), 1.5, 'die', { bevel: 0.03, partId: 'wall' });
      wall.position.set(xStart - 0.28, FLOOR_Y + 0.24 + (beamY + 1.05 - (FLOOR_Y + 0.24)) / 2, 0);
      root.add(wall);

      // 이론해 기준선(상/하 굽힘 곡선)
      const ghostGrp = new T.Group();
      const gTop = [], gBot = [];
      for (let i = 0; i <= 20; i++) {
        const u = i / 20;
        const x = xStart + u * scX;
        const dy = -(sol.exactEB*.5*u*u*(3-u)+(sol.exact-sol.exactEB)*u)*dispExag;
        gTop.push([x, beamY + (sol.H / 2) * scY + dy, thick / 2 + 0.04]);
        gBot.push([x, beamY - (sol.H / 2) * scY + dy, thick / 2 + 0.04]);
      }
      ghostGrp.add(makeLine(gTop, 0x38bdf8, 0.72), makeLine(gBot, 0x38bdf8, 0.72));
      CAD.tag(ghostGrp, 'ghostRef');
      root.add(ghostGrp);

      // 실제 FEM 요소 메쉬 (동적 변형)
      const meshGrp = new T.Group();
      CAD.tag(meshGrp, 'femMesh');
      root.add(meshGrp);
      const posArr = [];
      const colArr = [];
      const triMeta = []; // [nodeIdx, ...]
      const edgePairs = [];

      function pushTri(n0, n1, n2, z, vm01) {
        const c = CAD.heatColor(vm01);
        [n0, n1, n2].forEach(ni => {
          const [bx, by] = sol.nodes[ni];
          posArr.push(xStart + bx * scX, beamY + by * scY, z);
          colArr.push(c.r, c.g, c.b);
          triMeta.push([ni, z]);
        });
      }

      const maxVM = Math.max(1, sol.maxVM);
      sol.elems.forEach(el => {
        const vm01 = CAD.clamp(el.vm / maxVM);
        const c = el.conn;
        if (c.length === 3) {
          pushTri(c[0], c[1], c[2], thick / 2, vm01);
          pushTri(c[0], c[2], c[1], -thick / 2, vm01);
          edgePairs.push([c[0], c[1]], [c[1], c[2]], [c[2], c[0]]);
        } else {
          pushTri(c[0], c[1], c[2], thick / 2, vm01);
          pushTri(c[0], c[2], c[3], thick / 2, vm01);
          pushTri(c[0], c[2], c[1], -thick / 2, vm01);
          pushTri(c[0], c[3], c[2], -thick / 2, vm01);
          edgePairs.push([c[0], c[1]], [c[1], c[2]], [c[2], c[3]], [c[3], c[0]]);
        }
        // 측면(상/하/끝) 채움
        const eList = c.length === 3 ? [[c[0], c[1]], [c[1], c[2]], [c[2], c[0]]] : [[c[0], c[1]], [c[1], c[2]], [c[2], c[3]], [c[3], c[0]]];
        eList.forEach(([a, b]) => {
          const cl = CAD.heatColor(vm01);
          [[a, thick / 2], [b, thick / 2], [b, -thick / 2], [a, thick / 2], [b, -thick / 2], [a, -thick / 2]].forEach(([ni, zz]) => {
            const [bx, by] = sol.nodes[ni];
            posArr.push(xStart + bx * scX, beamY + by * scY, zz);
            colArr.push(cl.r * 0.85, cl.g * 0.85, cl.b * 0.85);
            triMeta.push([ni, zz]);
          });
        });
      });

      const femGeo = new T.BufferGeometry();
      femGeo.setAttribute('position', new T.Float32BufferAttribute(posArr, 3));
      femGeo.setAttribute('color', new T.Float32BufferAttribute(colArr, 3));
      femGeo.computeVertexNormals();
      const femMesh = new T.Mesh(femGeo, new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.18, side: T.DoubleSide }));
      meshGrp.add(femMesh);

      // 검은 격자선 (앞면)
      const ePos = new Float32Array(edgePairs.length * 6);
      const eGeo = new T.BufferGeometry();
      eGeo.setAttribute('position', new T.BufferAttribute(ePos, 3));
      const eLines = new T.LineSegments(eGeo, new T.LineBasicMaterial({ color: 0x0b1622, transparent: true, opacity: 0.82 }));
      meshGrp.add(eLines);

      const loadArr = CAD.arrow3D([xStart + scX, beamY + 1.25, 0], [xStart + scX, beamY + 0.58, 0], 0xf59e0b, { partId: 'tipLoad', shaftR: 0.05, headR: 0.13, headLen: 0.24 });
      root.add(loadArr);

      return {
        root,
        update(state) {
          const anim = 0.2 + 0.8 * CAD.smooth(state.p, 0.08, 0.72);
          const pa = femGeo.attributes.position;
          for (let i = 0; i < triMeta.length; i++) {
            const [ni, zz] = triMeta[i];
            const [bx, by] = sol.nodes[ni];
            const ux = sol.u[ni * 2] * dispExag * anim;
            const uy = sol.u[ni * 2 + 1] * dispExag * anim;
            pa.setXYZ(i, xStart + bx * scX + ux, beamY + by * scY + uy, zz);
          }
          pa.needsUpdate = true;
          femGeo.computeVertexNormals();

          const ea = eGeo.attributes.position;
          for (let i = 0; i < edgePairs.length; i++) {
            const [a, b] = edgePairs[i];
            const ax = xStart + sol.nodes[a][0] * scX + sol.u[a * 2] * dispExag * anim;
            const ay = beamY + sol.nodes[a][1] * scY + sol.u[a * 2 + 1] * dispExag * anim;
            const bx = xStart + sol.nodes[b][0] * scX + sol.u[b * 2] * dispExag * anim;
            const by = beamY + sol.nodes[b][1] * scY + sol.u[b * 2 + 1] * dispExag * anim;
            ea.setXYZ(i * 2, ax, ay, thick / 2 + 0.012);
            ea.setXYZ(i * 2 + 1, bx, by, thick / 2 + 0.012);
          }
          ea.needsUpdate = true;

          const tipDrop = -sol.tipDefl * dispExag * anim;
          CAD.updateArrow3D(loadArr, [xStart + scX, beamY + (sol.H / 2) * scY + tipDrop + 0.85, 0], [xStart + scX, beamY + (sol.H / 2) * scY + tipDrop + 0.04, 0]);
        },
        anchors() {
          return {
            wall: [xStart - 0.3, beamY + 0.5, 0.7],
            femMesh: [xStart + scX * 0.45, beamY + 0.1, thick / 2 + 0.05],
            ghostRef: [xStart + scX * 0.72, beamY - 0.4, thick / 2 + 0.05],
            tipLoad: [xStart + scX, beamY + 0.75, 0]
          };
        }
      };
    },
    readout(state) {
      const type = state.variantId === 'q4' ? 'q4' : 'cst';
      const nx = Math.round(CAD.clamp(safeNum(state.params.nx, 4), 2, 10));
      const nu = CAD.clamp(safeNum(state.params.nu, 0.30), 0.1, 0.45);
      const s = getFEM(type, nx, nu);
      return [
        ['요소 / 분할수 nx', `${type.toUpperCase()} / ${nx}×2 (${s.elems.length}개)`],
        ['계산 처짐 δFEM', `${fmt(s.tipDefl * 1000, 2)} mm`],
        ['보 기준 처짐', `${fmt(s.exact * 1000, 2)} mm`],
        ['보 기준 처짐비', `${fmt(s.norm * 100, 1)}%`],
        ['최대 von Mises', `${fmt(s.maxVM, 1)} MPa`]
      ];
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const type = state.variantId === 'q4' ? 'q4' : 'cst';
      const nx = Math.round(CAD.clamp(safeNum(state.params.nx, 4), 2, 10));
      const nu = CAD.clamp(safeNum(state.params.nu, 0.30), 0.1, 0.45);
      const sol = getFEM(type, nx, nu);
      const idx = stageInfo?.index ?? 0;
      const xStart = -2.1, beamY = -0.30, scX = 4.4, scY = 4.4, thick = 0.55;
      const dispExag = 0.92 / Math.max(1e-5, sol.exact);
      const anim = 0.2 + 0.8 * CAD.smooth(p, 0.08, 0.72);
      const tipFemY = beamY - (sol.H / 2) * scY - sol.tipDefl * dispExag * anim;
      const tipRefY = beamY - (sol.H / 2) * scY - 0.92 * anim;
      if (idx === 0) {
        return [
          { kind: 'dim', from: [xStart, beamY + (sol.H / 2) * scY, thick / 2 + 0.05], to: [xStart + scX, beamY + (sol.H / 2) * scY, thick / 2 + 0.05], offset: 28, label: `${type.toUpperCase()} ${nx}×2 격자`, color: '#38bdf8' },
          { kind: 'datum', baseFrom: [xStart, beamY - 0.9, thick / 2 + 0.05], baseTo: [xStart, beamY + 0.9, thick / 2 + 0.05], label: '고정단 u=v=0', color: '#94a3b8' }
        ];
      }
      if (idx === 1) {
        return [
          { kind: 'vector', from: [xStart + scX, tipFemY + (sol.H) * scY + 0.55 * anim, 0], to: [xStart + scX, tipFemY + (sol.H) * scY + 0.08, 0], drawArrow: false, label: `P=${fmt(100 * anim, 0)} kN (Ku=F)`, color: '#f59e0b' },
          { kind: 'datum', baseFrom: [xStart, beamY, thick / 2 + 0.05], baseTo: [xStart + scX * 0.85, beamY, thick / 2 + 0.05], label: '초기 중립축', color: '#94a3b8' }
        ];
      }
      return [
        { kind: 'dim', from: [xStart + scX, tipRefY, thick / 2 + 0.06], to: [xStart + scX, tipFemY, thick / 2 + 0.06], offset: 20, label: `처짐비 ${fmt(sol.norm * 100, 1)}%`, color: type === 'q4' ? '#2dd4bf' : '#f97316' },
        { kind: 'pin', at: [xStart + scX * 0.88, tipRefY + 0.14, thick / 2 + 0.06], label: `보 기준 ${fmt(sol.exact * 1000 * anim, 2)} mm`, color: '#38bdf8' }
      ];
    },
    render2D(state) {
      const type = state.variantId === 'q4' ? 'q4' : 'cst';
      const nxCur = Math.round(CAD.clamp(safeNum(state.params.nx, 4), 2, 10));
      const nu = CAD.clamp(safeNum(state.params.nu, 0.30), 0.1, 0.45);
      const nList = [2, 4, 6, 8, 10];
      const cstPts = [], q4Pts = [];
      const x0 = 46, y0 = 54, w = 212, h = 140;
      let s = '';
      s += SVG.axes({
        x: x0, y: y0, w, h,
        xLabel: 'nx', yLabel: '처짐비',
        xTicks: nList.map((n, i) => [i / (nList.length - 1), String(n)]),
        yTicks: [[0.25, '0.25'], [0.5, '0.50'], [0.75, '0.75'], [1.0, '1.00']]
      });
      // 이론 1.0 기준선
      s += `<line x1="${x0}" y1="${y0}" x2="${x0 + w}" y2="${y0}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="4 3"/>`;

      nList.forEach((n, i) => {
        const sc = getFEM('cst', n, nu).norm;
        const sq = getFEM('q4', n, nu).norm;
        const px = x0 + (i / (nList.length - 1)) * w;
        cstPts.push([px, y0 + h - CAD.clamp(sc, 0, 1.05) * h]);
        q4Pts.push([px, y0 + h - CAD.clamp(sq, 0, 1.05) * h]);
      });
      s += SVG.polyline(cstPts, '#f97316', 2.4);
      s += SVG.polyline(q4Pts, '#2dd4bf', 2.4);

      // 현재 nx 강조점
      const curRes = getFEM(type, nxCur, nu);
      const curX = x0 + ((nxCur - 2) / 8) * w;
      const curY = y0 + h - CAD.clamp(curRes.norm, 0, 1.05) * h;
      s += `<circle cx="${curX.toFixed(1)}" cy="${curY.toFixed(1)}" r="5.5" fill="${type === 'q4' ? '#2dd4bf' : '#f97316'}" stroke="#0b1520" stroke-width="1.6"/>`;

      s += SVG.badge(x0 + 22, y0 + 16, 'Q4', '#2dd4bf', 'start');
      s += SVG.badge(x0 + w - 4, y0 + h - 30, 'CST (전단 잠김)', '#f97316', 'end');
      s += SVG.badge(x0 + w / 2, 248, `현재 ${type.toUpperCase()} 처짐비  ${fmt(curRes.norm * 100, 1)}%`, '#e2effa', 'middle');

      // 우측: 기생 전단 변형 도해
      const bx = 336, by = 148;
      s += `<rect x="272" y="64" width="132" height="164" rx="8" fill="#0e1b29" stroke="#1f3448"/>`;
      s += SVG.badge(bx, 84, '순수 굽힘 vs 잠김', '#cbd5e1', 'middle');
      // 이상적 굽힘 곡선 사각형
      s += `<path d="M 294 106 Q 336 112 378 106 L 372 152 Q 336 146 300 152 Z" fill="rgba(45,212,191,0.16)" stroke="#2dd4bf" stroke-width="1.5"/>`;
      s += SVG.badge(bx, 166, '직교 유지 (γ=0)', '#2dd4bf', 'middle');
      // 직선 변 CST/Q4 사다리꼴 (기생 전단)
      s += SVG.polygon([[296, 180], [376, 180], [364, 210], [308, 210]], 'rgba(249,115,22,0.22)', '#f97316', 1.6);
      s += SVG.badge(bx, 222, '기생 전단 γ≠0', '#f97316', 'middle');

      return SVG.wrap(s, 'CST vs Q4 정규화 처짐 수렴 곡선', `nx=${nxCur} · ν=${fmt(nu, 2)}`);
    },
    info: {
      mechanism: 'CST(상수변형률 삼각형)는 변위가 일차식이라 요소 내부의 변형률이 상수로 고정됩니다. 순수 굽힘처럼 중립축 위·아래가 반대 부호로 휘는 변형을 따라가지 못해 가짜 전단변형률(기생 전단 γxy ≠ 0)에 에너지를 빼앗기므로 처짐이 과소평가되는 전단 잠김(shear locking)이 발생합니다. 이 예제의 Q4 요소는 쌍일차 보간으로 같은 분할수에서 CST보다 보 기준에 가까운 처짐을 보입니다.',
      pitfall: 'CST 삼각형 메쉬의 외관만 매끄럽다고 믿고 성긴 격자(nx ≤ 4) 결과를 그대로 설계에 쓰면 처짐과 굽힘응력이 실제보다 수십 % 낮게 계산됩니다.',
      checkQ: '왜 요소 분할수 nx를 늘리면 전단 잠김이 있던 CST 요소도 처짐이 증가하나요?',
      checkA: '요소 크기가 작아지면 각 요소 내부에서 굽힘 곡률이 거의 상수(일차 변위 근사 범위)에 가까워져 기생 전단 에너지 비율이 점차 줄어들기 때문입니다.',
      assumptions: '평면응력 외팔보(L = 1.0 m, H = 0.25 m, t = 0.05 m, E = 200 GPa, P = 100 kN)를 순수 JS 2D FEM 솔버로 실시간 해석하며, 높이 방향 2층, 끝면 등가 절점력 1:2:1, 자유단 중앙 변위 기준입니다. 비교값은 Timoshenko 보의 굽힘 처짐과 전단 처짐(전단계수 5/6)의 합으로 2차원 연속체의 정확해와는 차이가 날 수 있습니다.',
      refs: [
        ['Finite element method', 'https://en.wikipedia.org/wiki/Finite_element_method'],
        ['Shear locking (FEM)', 'https://en.wikipedia.org/wiki/Shear_locking']
      ]
    }
  });
})();
