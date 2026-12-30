/* Mechanical Elements Design (기계요소설계) — 10 interactive 3D principle scenes */
(function () {
  'use strict';
  const T = window.THREE;
  const CAD = window.CAD;
  const S = window.SVG2D;
  const TAU = CAD.TAU;
  const lerp = CAD.lerp;
  const clamp = CAD.clamp;
  const smooth = CAD.smooth;

  const DEG = Math.PI / 180;

  function fmt(v, d) {
    const n = Number(v);
    if (!Number.isFinite(n)) return '0';
    return n.toFixed(d === undefined ? 1 : d);
  }

  function hexPoints(r) {
    const pts = [];
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6;
      pts.push([r * Math.cos(a), r * Math.sin(a)]);
    }
    return pts;
  }

  function makeHexBoltHead(rAcrossCorners, h, matName, axis) {
    const m = CAD.extrude(hexPoints(rAcrossCorners), h, matName || 'steelLight', { bevel: h * 0.08 });
    if (axis === 'y') m.rotation.x = Math.PI / 2;
    else if (axis === 'x') m.rotation.y = Math.PI / 2;
    return m;
  }

  function makeBasePlate(w, d, h, yBottom, partId) {
    const plate = CAD.box(w, h, d, 'dark', { bevel: 0.04, partId });
    plate.position.y = yBottom + h / 2;
    return plate;
  }

  function makePillowBlock(x, yCenter, shaftR, baseY, partId) {
    const g = new T.Group();
    const blockH = Math.max(0.4, (yCenter - baseY) + shaftR * 1.45);
    const outerR = shaftR * 1.65;
    const pedTop = yCenter - shaftR * 1.09;
    const pedH = Math.max(0.12, pedTop - baseY);
    const ped = CAD.box(0.46, pedH, outerR * 2.1, 'die', { bevel: 0.03 });
    ped.position.set(x, baseY + pedH / 2, 0);
    const foot = CAD.box(0.56, 0.14, outerR * 2.8, 'dark', { bevel: 0.02 });
    foot.position.set(x, baseY + 0.07, 0);
    const ring = CAD.tubeHollow(outerR, shaftR * 1.03, 0.48, 'die', { segs: 32, axis: 'x' });
    ring.position.set(x, yCenter, 0);
    const liner = CAD.tubeHollow(shaftR * 1.08, shaftR * 1.01, 0.50, 'brass', { segs: 28, axis: 'x', edges: false });
    liner.position.set(x, yCenter, 0);
    g.add(ped, foot, ring, liner);
    if (partId) CAD.tag(g, partId);
    g.userData.height = blockH;
    return g;
  }

  function makeLine(pts, colorHex, dashed) {
    const vecs = pts.map(p => (p instanceof T.Vector3 ? p : new T.Vector3(p[0], p[1], p[2])));
    const geo = new T.BufferGeometry().setFromPoints(vecs);
    const mat = dashed
      ? new T.LineDashedMaterial({ color: colorHex, dashSize: 0.14, gapSize: 0.10, transparent: true, opacity: 0.9 })
      : new T.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.92 });
    const line = new T.Line(geo, mat);
    if (dashed) line.computeLineDistances();
    return line;
  }

  function makeCircleRing(radius, tubeR, colorHex, zOffset) {
    const m = new T.Mesh(
      new T.TorusGeometry(Math.max(0.05, radius), tubeR, 10, 64),
      new T.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.65 })
    );
    m.position.z = zOffset || 0;
    return m;
  }

  function makeBallCluster(radius, n, ballR, matName) {
    const g = new T.Group();
    const geom = new T.SphereGeometry(ballR, 14, 12);
    const m = CAD.mat[matName] || CAD.mat.steelLight;
    for (let i = 0; i < n; i++) {
      const a = (i * TAU) / n;
      const b = new T.Mesh(geom, m);
      b.position.set(radius * Math.cos(a), 0, radius * Math.sin(a));
      g.add(b);
    }
    return g;
  }

  function gearPhaseOffset(teeth) {
    return teeth % 2 === 0 ? Math.PI / teeth : 0;
  }

  /* =========================================================================
   * 1. power-screw-selflock — 동력나사 리드각과 자립·볼스크루 효율
   * ========================================================================= */
  (function () {
    function calc(params) {
      const leadDeg = clamp(Number(params.lead !== undefined ? params.lead : 5), 2, 18);
      const mu = clamp(Number(params.mu !== undefined ? params.mu : 0.16), 0.02, 0.25);
      const dm = 0.04; // m (40 mm)
      const F = 10000; // N (10 kN)
      const lam = leadDeg * DEG;
      const phi = Math.atan(mu);
      const tR = (F * dm * 0.5) * Math.tan(lam + phi);
      const tL = (F * dm * 0.5) * Math.tan(phi - lam);
      const eta = Math.tan(lam) / Math.max(1e-5, Math.tan(lam + phi));
      const selfLock = phi > lam;
      return { leadDeg, mu, dm, F, lam, phi, phiDeg: phi / DEG, tR, tL, eta, selfLock };
    }

    window.registerScene({
      id: 'power-screw-selflock',
      title: '동력나사 리드각과 자립·볼스크루 효율',
      enTitle: 'Power Screw Lead Angle, Self-Locking & Efficiency',
      pillar: '기계요소·전동',
      courses: ['기계요소설계'],
      unit: '5장 · 나사와 동력전달',
      question: '왜 잭 나사는 손을 놓아도 내려오지 않는데, 볼스크루는 하중을 받으면 거꾸로 돌아갈까요?',
      thumbAt: 0.35,
      camera: { pos: [5.4, 3.6, 6.2], target: [0, 0.15, 0], fov: 36, span: 5.8 },
      hasCutaway: true,
      period: 9.0,
      rebuildOnParam: true,
      variants: [
        { id: 'selflock', initialExample: true, label: '미끄럼 나사 · 자립', presetParams: { lead: 5, mu: 0.16 } },
        { id: 'backdrive', initialExample: true, label: '볼스크루 · 역구동', presetParams: { lead: 15, mu: 0.04 } }
      ],
      params: [
        { key: 'lead', label: '리드각 λ', min: 2, max: 18, step: 0.5, default: 5, unit: '°' },
        { key: 'mu', label: '마찰계수 μ', min: 0.02, max: 0.25, step: 0.01, default: 0.16, unit: '' }
      ],
      stages: [
        { at: 0.0, title: '1. 상승 구동', desc: '입력 토크가 마찰각(φ_f)과 리드각(λ)을 합친 경사를 밀어 올려 하중을 들어 올립니다.' },
        { at: 0.45, title: '2. 정지·토크 해제', desc: '목표 높이에 도달한 뒤 구동 토크를 제거하여 자립 조건(μ > tan λ)을 시험합니다.' },
        { at: 0.60, title: '3. 자립 vs 역구동', desc: '자립 조건이면 정지 유지되고, 마찰이 작거나 리드각이 크면 하중이 나사를 역구동해 내려옵니다.' },
        { at: 0.90, title: '4. 주기 복귀', desc: '다음 상승 주기를 위해 기준 높이로 복귀합니다.' }
      ],
      parts: [
        { id: 'base', name: '잭 하우징', role: '고정 지지 및 반력 전달' },
        { id: 'nut', name: '청동 너트', role: '회전 토크를 직선 이송으로 변환' },
        { id: 'screw', name: '동력나사 축', role: '리드각에 따라 효율과 자립성 결정' },
        { id: 'load', name: '상승 하중', role: '수직 추력 F = 10 kN 작용' },
        { id: 'lever', name: '구동 핸들', role: '입력 토크 인가 및 역구동 회전 표시' }
      ],
      mount(ctx) {
        const root = new T.Group();
        const c = calc(ctx.params);
        const isBall = ctx.variantId === 'backdrive';

        const baseY = -2.0;
        const basePlate = makeBasePlate(3.6, 3.2, 0.22, baseY, 'base');
        root.add(basePlate);

        // Housing pedestal
        const housing = CAD.tubeHollow(1.05, 0.56, 1.35, 'die', {
          segs: 40,
          halfSection: !!ctx.cutaway,
          phiStart: Math.PI * 0.5,
          phiLength: ctx.cutaway ? Math.PI : TAU,
          partId: 'base'
        });
        housing.position.y = baseY + 0.22 + 0.675;
        root.add(housing);

        const flange = CAD.tubeHollow(1.42, 0.56, 0.18, 'stock', {
          segs: 40,
          halfSection: !!ctx.cutaway,
          phiStart: Math.PI * 0.5,
          phiLength: ctx.cutaway ? Math.PI : TAU,
          partId: 'base'
        });
        flange.position.y = baseY + 0.31;
        root.add(flange);

        // Bronze nut collar seated atop housing
        const nutY = baseY + 0.22 + 1.35 + 0.32;
        const nut = CAD.tubeHollow(0.84, isBall ? 0.562 : 0.49, 0.64, isBall ? 'steelLight' : 'brass', {
          segs: 40,
          halfSection: !!ctx.cutaway,
          phiStart: Math.PI * 0.5,
          phiLength: ctx.cutaway ? Math.PI : TAU,
          partId: 'nut'
        });
        nut.position.y = nutY;
        root.add(nut);

        // Recirculating ball cue when low friction / ballscrew mode (half-cut when cutaway=true)
        let ballRing = null;
        if (isBall) {
          ballRing = new T.Group();
          const bGeom = new T.SphereGeometry(0.038, 14, 12);
          const bMat = CAD.mat.machined;
          for (let row = -1; row <= 1; row++) {
            const br = new T.Group();
            for (let i = 0; i < 10; i++) {
              const a = (i * TAU) / 10;
              // Match tubeHollow(phiStart=PI/2, phiLength=PI): keep back half (-Z, cos <= 0)
              if (ctx.cutaway && Math.sin(a) > 0.05) continue;
              const b = new T.Mesh(bGeom, bMat);
              b.position.set(0.521 * Math.cos(a), 0, 0.521 * Math.sin(a));
              br.add(b);
            }
            br.position.y = nutY + row * 0.18;
            ballRing.add(br);
          }
          CAD.tag(ballRing, 'nut');
          root.add(ballRing);
        }

        // Translating & rotating screw shaft (shortened + shifted slightly up so bottom clears basePlate at h=0)
        const screwGrp = new T.Group();
        const pitchVis = clamp(0.16 + Math.tan(c.lam) * 1.45, 0.18, 0.62);
        const screwMesh = CAD.helicalThread({
          radius: 0.48,
          pitch: pitchVis,
          length: 2.74,
          depth: Math.min(0.10, pitchVis * 0.34),
          square: !isBall,
          axis: 'y',
          mat: isBall ? 'steelLight' : 'stock',
          cutMat: isBall ? 'fluid' : 'machined',
          segX: 90,
          segA: 28,
          partId: 'screw'
        });
        screwMesh.position.y = 0.04;
        screwGrp.add(screwMesh);

        // Handle collar attached near top of screw
        const leverGrp = new T.Group();
        const collar = CAD.cyl(0.58, 0.58, 0.24, 'tool', { radialSegs: 28, partId: 'lever' });
        collar.position.y = 1.18;
        const arm = CAD.cyl(0.06, 0.06, 1.16, 'tool', { radialSegs: 16, axis: 'x', partId: 'lever' });
        arm.position.set(1.16, 1.18, 0);
        const grip = CAD.cyl(0.10, 0.10, 0.36, 'hot', { radialSegs: 16, axis: 'x', partId: 'lever' });
        grip.position.set(1.92, 1.18, 0);
        leverGrp.add(collar, arm, grip);
        screwGrp.add(leverGrp);
        root.add(screwGrp);

        // Thrust bearing cap + load block (does not rotate with screw)
        const loadGrp = new T.Group();
        const cap = CAD.cyl(0.66, 0.62, 0.18, 'die', { radialSegs: 32, partId: 'load' });
        cap.position.y = 1.44;
        const weight = CAD.cyl(0.88, 0.92, 0.72, 'hot', { radialSegs: 36, partId: 'load' });
        weight.position.y = 1.89;
        loadGrp.add(cap, weight);
        root.add(loadGrp);

        // Force arrows
        const fArrow = CAD.arrow3D([0, 3.15, 0], [0, 2.28, 0], 0xef4444, { shaftR: 0.05, headR: 0.13, headLen: 0.26 });
        root.add(fArrow);
        const driveArc = CAD.arcArrow3D([0, 1.2, 0], 'y', 1.48, -0.5, 0.95, 0x2dd4bf, { tubeR: 0.04 });
        const backArc = CAD.arcArrow3D([0, 1.2, 0], 'y', 1.48, 0.95, -0.5, 0xef4444, { tubeR: 0.04 });
        root.add(driveArc, backArc);

        // Status lock ring seated on nut top (half-cut when cutaway=true)
        const statusRing = new T.Mesh(
          new T.TorusGeometry(0.86, 0.045, 10, 48, ctx.cutaway ? Math.PI : TAU),
          new T.MeshStandardMaterial({ color: 0x4ade80, emissive: 0x166534, emissiveIntensity: 0.5 })
        );
        statusRing.rotation.x = Math.PI / 2;
        if (ctx.cutaway) statusRing.rotation.z = Math.PI;
        statusRing.position.y = nutY + 0.34;
        statusRing.userData.noCollision = true;
        root.add(statusRing);

        function evalMotion(p) {
          let h = 0;
          let torqueOn = false;
          let backDriving = false;
          if (p < 0.45) {
            h = smooth(p, 0, 0.45);
            torqueOn = true;
          } else if (p < 0.60) {
            h = 1.0;
          } else if (p < 0.90) {
            if (c.selfLock) {
              h = 1.0;
            } else {
              const dropSpeed = clamp((c.lam - c.phi) / (14 * DEG), 0.25, 1.0);
              const u = clamp((p - 0.60) / 0.30);
              h = 1 - Math.pow(u, 2.4 - 0.75 * dropSpeed);
              backDriving = h > 0.02;
            }
          } else {
            const u = smooth(p, 0.90, 1.0);
            h = c.selfLock ? 1.0 - u : 0;
          }
          return { h, torqueOn, backDriving };
        }

        function update(state) {
          const st = evalMotion(state.p);
          const yLift = st.h * 0.92;
          const baseScrewY = -0.35 + yLift;
          const angle = (yLift / pitchVis) * TAU;
          screwGrp.position.y = baseScrewY;
          screwGrp.rotation.y = angle;
          loadGrp.position.y = baseScrewY;
          if (ballRing) ballRing.rotation.y = angle * 0.5;

          const weightTopY = baseScrewY + 2.25;
          CAD.updateArrow3D(fArrow, [0, weightTopY + 0.92, 0], [0, weightTopY + 0.05, 0]);

          driveArc.position.y = baseScrewY + 1.18;
          backArc.position.y = baseScrewY + 1.18;
          driveArc.visible = st.torqueOn;
          backArc.visible = st.backDriving;

          if (c.selfLock) {
            statusRing.material.color.setHex(0x4ade80);
            statusRing.material.emissive.setHex(0x166534);
          } else {
            statusRing.material.color.setHex(st.backDriving ? 0xef4444 : 0xf59e0b);
            statusRing.material.emissive.setHex(st.backDriving ? 0x7f1d1d : 0x78350f);
          }
        }

        return {
          root,
          update,
          anchors(state) {
            const st = evalMotion(state.p);
            const sy = -0.35 + st.h * 0.92;
            return {
              base: [-1.1, baseY + 0.75, 0.4],
              nut: [0.85, nutY, 0.25],
              screw: [-0.48, sy + 0.45, 0.25],
              load: [0.65, sy + 1.9, 0.4],
              lever: [1.3, sy + 1.18, 0.2]
            };
          }
        };
      },
      readout(state) {
        const c = calc(state.params);
        return [
          ['리드각 λ', `${fmt(c.leadDeg, 1)}°`],
          ['마찰각 φ_f', `${fmt(c.phiDeg, 1)}°`],
          ['상승 효율 η', `${fmt(c.eta * 100, 1)}%`],
          ['상승 토크 T_R', `${fmt(c.tR, 1)} N·m`],
          ['판정', c.selfLock ? '자립(잠금)' : '역구동(하강)']
        ];
      },
      render2D(state) {
        const c = calc(state.params);
        let out = '';

        // Left: Unwrapped wedge FBD
        const wx0 = 24, wy0 = 212, wLen = 148;
        const rise = Math.tan(c.lam) * wLen;
        out += S.polygon([[wx0, wy0], [wx0 + wLen, wy0], [wx0 + wLen, wy0 - rise]], 'url(#diagHatch)', '#64748b', 1.4);
        out += `<text x="${wx0 + 24}" y="${wy0 + 14}" fill="#2dd4bf" font-size="10.5" font-weight="700">λ=${fmt(c.leadDeg, 1)}°</text>`;

        // Block on wedge
        const ang = Math.atan2(rise, wLen);
        const bx = wx0 + wLen * 0.50;
        const by = wy0 - rise * 0.50;
        const nX = -Math.sin(ang), nY = -Math.cos(ang);
        const tX = Math.cos(ang), tY = -Math.sin(ang);
        const bcx = bx + nX * 14, bcy = by + nY * 14;
        const bw = 26, bh = 22;
        const corners = [
          [bx - tX * bw / 2, by - tY * bw / 2],
          [bx + tX * bw / 2, by + tY * bw / 2],
          [bx + tX * bw / 2 + nX * bh, by + tY * bw / 2 + nY * bh],
          [bx - tX * bw / 2 + nX * bh, by - tY * bw / 2 + nY * bh]
        ];
        out += S.polygon(corners, '#1e3a4c', '#f59e0b', 1.6);

        // Forces on wedge block
        out += S.arrow(bcx + 10, bcy - 68, bcx + 10, bcy - 12, '#ef4444', 2, 'F', [12, -4]);
        out += S.arrow(bcx - 42, bcy, bcx - 10, bcy, '#2dd4bf', 2, 'P', [-8, -8]);
        out += S.arrow(bx, by, bx + nX * 42, by + nY * 42, '#38bdf8', 1.8, 'N', [20, 0]);
        out += S.arrow(bx, by, bx - tX * 35, by - tY * 35, '#f97316', 1.8, 'μN', [-34, -4]);

        const lockBadgeCol = c.selfLock ? '#4ade80' : '#ef4444';
        out += S.badge(96, 250, c.selfLock ? '자립: φ_f > λ (정지 유지)' : '역구동: λ ≥ φ_f (하강)', lockBadgeCol, 'middle');

        // Right: Efficiency curve eta(lambda)
        const ax = { x: 222, y: 62, w: 174, h: 133 };
        out += S.axes({
          x: ax.x, y: ax.y, w: ax.w, h: ax.h,
          xLabel: 'λ (°)', yLabel: '효율 η (%)',
          xTicks: [[0, '0'], [0.33, '15'], [0.67, '30'], [1, '45']],
          yTicks: [[0, '0'], [0.5, '50'], [1, '100']]
        });

        const pts = [];
        for (let i = 1; i <= 45; i++) {
          const l = i * DEG;
          const e = Math.tan(l) / Math.max(1e-5, Math.tan(l + c.phi));
          pts.push([ax.x + (i / 45) * ax.w, ax.y + ax.h - clamp(e, 0, 1) * ax.h]);
        }
        out += S.polyline(pts, '#2dd4bf', 2.2);

        // Self-lock vertical threshold line at lambda = phi
        const lx = ax.x + clamp(c.phiDeg / 45, 0, 1) * ax.w;
        out += `<line x1="${lx.toFixed(1)}" y1="${ax.y}" x2="${lx.toFixed(1)}" y2="${ax.y + ax.h}" stroke="#f59e0b" stroke-width="1.3" stroke-dasharray="4 3"/>`;
        out += `<text x="${clamp(lx + 4, ax.x + 2, ax.x + ax.w - 38).toFixed(1)}" y="${ax.y + 14}" fill="#f59e0b" font-size="9.5" font-weight="700">자립선</text>`;

        // Current point
        const curX = ax.x + (c.leadDeg / 45) * ax.w;
        const curY = ax.y + ax.h - clamp(c.eta, 0, 1) * ax.h;
        out += `<circle cx="${curX.toFixed(1)}" cy="${curY.toFixed(1)}" r="4.8" fill="${lockBadgeCol}" stroke="#0b1520" stroke-width="1.5"/>`;
        out += S.badge(309, 250, `η = ${fmt(c.eta * 100, 1)}%  (T_L=${fmt(c.tL, 1)} N·m)`, '#cbd5e1', 'middle');

        return S.wrap(out, '펼친 경사면 쐐기와 나사 효율', `μ=${fmt(c.mu, 2)}`);
      },
      annotations(state, stageInfo) {
        const p = state.p ?? state.progress ?? 0;
        const c = calc(state.params);
        const idx = stageInfo?.index ?? (p < 0.45 ? 0 : p < 0.60 ? 1 : p < 0.90 ? 2 : 3);
        let h = 0;
        if (p < 0.45) h = smooth(p, 0, 0.45);
        else if (p < 0.60) h = 1.0;
        else if (p < 0.90) {
          if (c.selfLock) h = 1.0;
          else {
            const dropSpeed = clamp((c.lam - c.phi) / (14 * DEG), 0.25, 1.0);
            h = 1 - Math.pow(clamp((p - 0.60) / 0.30), 2.4 - 0.75 * dropSpeed);
          }
        } else h = c.selfLock ? 1.0 - smooth(p, 0.90, 1.0) : 0;
        const sy = -0.35 + h * 0.92;
        if (idx === 0) {
          return [
            { kind: 'dim', from: [1.08, -0.35, 0], to: [1.08, sy + 1.44, 0], offset: 22, label: `상승 h = ${fmt(h * 100, 0)}%`, color: '#38bdf8' },
            { kind: 'vector', from: [1.48, sy + 1.18, 0.42], to: [1.48, sy + 1.18, -0.68], label: `T_R ${fmt(c.tR, 1)} N·m`, color: '#2dd4bf' }
          ];
        }
        if (idx === 1) {
          const stopCapY = -0.35 + 0.92 + 1.44;
          return [
            { kind: 'datum', baseFrom: [-1.15, stopCapY, 0], baseTo: [1.15, stopCapY, 0], label: '정지 기준 높이', color: '#2dd4bf' },
            { kind: 'vector', from: [0, sy + 2.95, 0], to: [0, sy + 2.28, 0], label: '하중 F = 10 kN', color: '#ef4444' }
          ];
        }
        if (idx === 2) {
          const stopCapY = -0.35 + 0.92 + 1.44;
          return [
            { kind: 'datum', baseFrom: [-1.15, 0.23, 0], baseTo: [1.15, 0.23, 0], basePt: [0, stopCapY, 0], currPt: [0, sy + 1.44, 0], label: c.selfLock ? '자립 φ_f > λ' : '역구동 λ ≥ φ_f', color: c.selfLock ? '#4ade80' : '#ef4444' },
            { kind: 'pin', at: [0.84, -0.11, 0.42], label: `효율 η ${fmt(c.eta * 100, 1)}%`, color: '#f59e0b' }
          ];
        }
        return [
          { kind: 'dim', from: [-0.48, sy + 0.35, 0], to: [0.48, sy + 0.35, 0], offset: 20, label: `λ ${fmt(c.leadDeg, 1)}° · φ_f ${fmt(c.phiDeg, 1)}°`, color: '#38bdf8' },
          { kind: 'vector', from: [0, sy + 2.85, 0], to: [0, sy + 2.28, 0], label: '하중 F = 10 kN', color: '#ef4444' }
        ];
      },
      info: {
        mechanism: '나사산을 한 바퀴 펼치면 리드각 λ의 경사면 위를 너트가 미끄러지는 쐐기 모델과 같습니다. 상승 시에는 마찰각 φ_f = arctan(μ)만큼 더 가파른 경사를 올라야 하므로 효율이 η = tan λ / tan(λ + φ_f)가 됩니다. 토크를 놓았을 때 φ_f > λ이면 정지 마찰력이 하중 성분을 이겨 자립(self-locking)합니다.',
        pitfall: '자립 조건을 만족하는 동력나사는 상승 효율이 이론적으로 항상 50% 미만입니다. 리드각을 키우고 구름 볼(ball screw)로 μ를 0.01~0.04까지 낮추면 효율이 90%에 육박하지만, 역구동 방지를 위해 별도의 브레이크가 필요합니다.',
        checkQ: '마찰계수 μ = 0.15인 사각나사가 자립을 유지할 수 있는 최대 리드각은 약 몇 도일까요?',
        checkA: '자립 조건은 tan λ < μ이므로 λ_max = arctan(0.15) ≈ 8.53°입니다. 이 각도 이하에서는 손을 놓아도 하중이 역구동되지 않습니다.',
        assumptions: '하중 10 kN, 평균지름 40 mm 기준의 이상화된 사각나사 모델입니다. 애크미(사다리꼴) 나사는 나사산 반각(14.5°)으로 유효 마찰계수가 μ / cos α만큼 커집니다.',
        refs: [
          ['동력나사(Leadscrew) 개요', 'https://en.wikipedia.org/wiki/Leadscrew'],
          ['Ball screw 효율 원리', 'https://en.wikipedia.org/wiki/Ball_screw']
        ]
      }
    });
  })();

  /* =========================================================================
   * 2. bolt-preload-stiffness — 볼트 예압과 접합부 강성 삼각형
   * ========================================================================= */
  (function () {
    function calc(params, loadFrac) {
      const fi = clamp(Number(params.fi !== undefined ? params.fi : 32), 10, 45);
      const pMax = clamp(Number(params.pLoad !== undefined ? params.pLoad : 18), 5, 40);
      const kmkb = clamp(Number(params.kmkb !== undefined ? params.kmkb : 4), 2, 8);
      const C = 1 / (1 + kmkb);
      const p0 = fi / Math.max(1e-5, 1 - C);
      const pCur = pMax * clamp(loadFrac === undefined ? 1 : loadFrac);
      const atLimit = Math.abs(pCur - p0) < 1e-9;
      const separated = pCur > p0 || atLimit;
      const gap = clamp((pCur - p0) * 0.018, 0, 0.34);
      const fb = separated ? pCur : fi + C * pCur;
      const fm = separated ? 0 : fi - (1 - C) * pCur;
      const dFb = fb - fi;
      const n0 = p0 / Math.max(1e-5, pMax);
      return { fi, pMax, pCur, kmkb, C, p0, fb, fm, dFb, n0, separated, gap, atLimit };
    }

    function loadProfile(p) {
      if (p < 0.60) return smooth(p, 0, 0.60);
      if (p < 0.82) return 1.0;
      return 1.0 - smooth(p, 0.82, 1.0);
    }

    window.registerScene({
      id: 'bolt-preload-stiffness',
      title: '볼트 예압과 접합부 강성 삼각형(외력 분담비 C)',
      enTitle: 'Bolt Preload, Joint Stiffness Diagram & Separation',
      pillar: '기계요소·전동',
      courses: ['기계요소설계'],
      unit: '5장 · 볼트 체결',
      question: '외력 P가 증가할 때 볼트력은 왜 처음에는 C·P만 늘고, 접합면이 벌어진 뒤에는 P와 같아질까요?',
      thumbAt: 0.68,
      camera: { pos: [5.0, 2.8, 6.2], target: [0, 0.0, 0], fov: 35, span: 5.5 },
      hasCutaway: true,
      defaultCutaway: true,
      period: 8.5,
      rebuildOnParam: false,
      variants: [
        { id: 'sealed', initialExample: true, label: '충분한 예압(밀착 유지)', presetParams: { fi: 32, pLoad: 18, kmkb: 4 } },
        { id: 'separated', initialExample: true, label: '부족한 예압(접합면 개구)', presetParams: { fi: 14, pLoad: 32, kmkb: 4 } }
      ],
      params: [
        { key: 'fi', label: '초기 예압 F_i', min: 10, max: 45, step: 1, default: 32, unit: 'kN' },
        { key: 'pLoad', label: '최대 외력 P', min: 5, max: 40, step: 1, default: 18, unit: 'kN' },
        { key: 'kmkb', label: '강성비 k_m/k_b', min: 2, max: 8, step: 0.5, default: 4, unit: '' }
      ],
      stages: [
        { at: 0.0, title: '1. 초기 체결(P=0)', desc: '볼트는 예압 Fi로 인장되고 피체결 부재(45° 원추)는 같은 크기의 압축력을 유지합니다.' },
        { at: 0.25, title: '2. 외력 인가 중', desc: '외력 P의 C·P만 볼트 인장을 증가시키고 나머지 (1-C)·P는 부재의 압축을 풀어줍니다.' },
        { at: 0.60, title: '3. 최대 외력 비교', desc: 'P < P0이면 밀착이 유지되지만, P ≥ P0이면 접합면이 벌어지며 볼트가 외력 전체를 떠안습니다.' },
        { at: 0.82, title: '4. 외력 해제', desc: '외력을 제거하면 잔류 예압 상태로 탄성 복귀합니다.' }
      ],
      stageAt(state) {
        const c = calc(state.params, loadProfile(state.p));
        if (c.pCur === 0) return { index: state.p === 1 ? 3 : 0, title: '외력 없음', desc: '볼트 인장력과 부재 압축력이 모두 예압 Fi와 같습니다.' };
        const title = state.p < 0.60 ? '외력 증가' : state.p < 0.82 ? '최대 외력' : '외력 해제';
        const desc = c.atLimit ? '분리 한계입니다. 부재 압축력이 0이고 볼트력이 분리하중 P0와 같습니다.'
          : c.separated ? '접합면이 벌어져 부재 압축력이 0입니다. 볼트가 외력 P 전체를 받으며 예압 대비 증가량은 P−Fi입니다.'
          : '접합면이 밀착되어 볼트 인장력은 C·P만큼 늘고 부재 압축력은 (1−C)·P만큼 줄어듭니다.';
        return { title, desc };
      },
      parts: [
        { id: 'bolt', name: '고장력 볼트·너트', role: '밀착 중 F_b = F_i + C·P, 분리 후 F_b = P' },
        { id: 'flangeTop', name: '상부 플랜지', role: '외력 P가 위로 작용하는 피체결 부재' },
        { id: 'flangeBot', name: '하부 플랜지', role: '고정측 피체결 부재' },
        { id: 'cone', name: '45° 압력 원추', role: '실제 압축 강성 k_m을 형성하는 유효 영역' },
        { id: 'gap', name: '접합면 경계', role: 'F_m → 0 시 분리 개구 발생 지점' }
      ],
      mount(ctx) {
        const root = new T.Group();
        const half = !!ctx.cutaway;
        const pLen = half ? Math.PI : TAU;
        const pStart = Math.PI * 0.5;

        const topFlange = CAD.tubeHollow(1.65, 0.42, 0.92, 'stock', {
          segs: 40, phiStart: pStart, phiLength: pLen, partId: 'flangeTop'
        });
        topFlange.position.y = 0.46;
        const botFlange = CAD.tubeHollow(1.65, 0.42, 0.92, 'die', {
          segs: 40, phiStart: pStart, phiLength: pLen, partId: 'flangeBot'
        });
        botFlange.position.y = -0.46;
        root.add(topFlange, botFlange);

        // Grounded test-rig baseplate & rear stanchions supporting botFlange (keeps front cutaway & bottom arrows clear)
        const rigBaseY = -2.26;
        root.add(makeBasePlate(4.0, 2.2, 0.18, rigBaseY, null));
        for (const sx of [-1, 1]) {
          const stH = (-0.92) - (rigBaseY + 0.18);
          const stanchion = CAD.box(0.36, stH, 0.36, 'dark', { bevel: 0.02 });
          stanchion.position.set(sx * 1.12, rigBaseY + 0.18 + stH * 0.5, -0.76);
          root.add(stanchion);
        }

        // 45° pressure frustum cones (inner clamped zone)
        const coneMat = new T.MeshStandardMaterial({
          color: 0x2dd4bf, emissive: 0x0f766e, emissiveIntensity: 0.35,
          transparent: true, opacity: 0.46, depthWrite: false, side: T.DoubleSide
        });
        const coneTop = CAD.lathe([[0.43, 0], [1.46, 0], [0.58, 0.90], [0.43, 0.90], [0.43, 0]], coneMat, {
          segs: 36, phiStart: pStart, phiLength: pLen, capCut: false, edges: false, partId: 'cone'
        });
        coneTop.position.y = 0.01;
        coneTop.userData.noCollision = true;
        const coneBot = CAD.lathe([[0.43, -0.90], [0.58, -0.90], [1.46, 0], [0.43, 0], [0.43, -0.90]], coneMat, {
          segs: 36, phiStart: pStart, phiLength: pLen, capCut: false, edges: false, partId: 'cone'
        });
        coneBot.position.y = -0.01;
        coneBot.userData.noCollision = true;
        root.add(coneTop, coneBot);

        // Bolt assembly (head, washer, shank, threaded tip, nut)
        const boltGrp = new T.Group();
        const washerTop = CAD.tubeHollow(0.72, 0.37, 0.08, 'steelLight', { segs: 32, partId: 'bolt' });
        washerTop.position.y = 0.96;
        const head = makeHexBoltHead(0.62, 0.40, 'tool', 'y');
        head.position.y = 1.20;
        CAD.tag(head, 'bolt');
        const shank = CAD.cyl(0.36, 0.36, 1.88, 'tool', { radialSegs: 28, partId: 'bolt' });
        shank.position.y = 0.0;
        const threadTip = CAD.helicalThread({
          radius: 0.36, pitch: 0.14, length: 0.92, depth: 0.055,
          axis: 'y', mat: 'tool', cutMat: 'brass', segX: 48, segA: 24, partId: 'bolt'
        });
        threadTip.position.y = -1.25;
        const washerBot = CAD.tubeHollow(0.72, 0.37, 0.08, 'steelLight', { segs: 32, partId: 'bolt' });
        washerBot.position.y = -0.96;
        const nut = makeHexBoltHead(0.62, 0.42, 'brass', 'y');
        nut.position.y = -1.21;
        CAD.tag(nut, 'bolt');
        boltGrp.add(washerTop, head, shank, threadTip, washerBot, nut);
        root.add(boltGrp);

        // Separation air-gap rim indicator (thin hollow cutaway-aware ring, not a solid gasket)
        const gapRingMat = new T.MeshStandardMaterial({
          color: 0xef4444, emissive: 0x991b1b, emissiveIntensity: 0.7,
          transparent: true, opacity: 0.0, wireframe: true
        });
        const gapRing = CAD.tubeHollow(1.66, 1.56, 0.03, gapRingMat, {
          segs: 42, phiStart: pStart, phiLength: pLen, capCut: false, edges: false, partId: 'gap'
        });
        gapRing.traverse(o => {
          o.userData.noCollision = true;
          if (o.isMesh) o.material = gapRingMat;
        });
        gapRing.userData.partId = 'gap';
        root.add(gapRing);

        // External load arrows
        const pUpL = CAD.arrow3D([-1.25, 0.94, 0], [-1.25, 1.85, 0], 0xf97316, { shaftR: 0.045, headR: 0.12 });
        const pUpR = CAD.arrow3D([1.25, 0.94, 0], [1.25, 1.85, 0], 0xf97316, { shaftR: 0.045, headR: 0.12 });
        const pDnL = CAD.arrow3D([-1.25, -0.94, 0], [-1.25, -1.85, 0], 0xf97316, { shaftR: 0.045, headR: 0.12 });
        const pDnR = CAD.arrow3D([1.25, -0.94, 0], [1.25, -1.85, 0], 0xf97316, { shaftR: 0.045, headR: 0.12 });
        root.add(pUpL, pUpR, pDnL, pDnR);

        function update(state) {
          const lf = loadProfile(state.p);
          const c = calc(state.params, lf);
          const gapH = c.gap;
          const stretch = clamp(c.fb / 60, 0, 1) * 0.08 + gapH * 0.6;

          topFlange.position.y = 0.46 + gapH;
          coneTop.position.y = 0.01 + gapH;
          washerTop.position.y = 0.96 + gapH;
          head.position.y = 1.20 + gapH;
          shank.scale.y = 1 + stretch;
          shank.position.y = gapH * 0.5;

          const fmFrac = clamp(c.fm / Math.max(1, c.fi), 0, 1);
          coneMat.opacity = c.separated ? 0.07 : lerp(0.16, 0.58, fmFrac);
          coneMat.color.copy(CAD.heatColor(1 - fmFrac));

          gapRing.position.y = gapH * 0.5;
          gapRing.scale.y = Math.max(0.5, gapH / 0.03);
          gapRingMat.opacity = gapH > 1e-9 ? 0.9 : 0.0;

          const aLen = clamp(c.pCur / 40, 0, 1) * 1.06;
          CAD.updateArrow3D(pUpL, [-1.25, 0.94 + gapH, 0], [-1.25, 0.94 + gapH + aLen, 0]);
          CAD.updateArrow3D(pUpR, [1.25, 0.94 + gapH, 0], [1.25, 0.94 + gapH + aLen, 0]);
          CAD.updateArrow3D(pDnL, [-1.25, -0.94, 0], [-1.25, -0.94 - aLen, 0]);
          CAD.updateArrow3D(pDnR, [1.25, -0.94, 0], [1.25, -0.94 - aLen, 0]);
        }

        return {
          root,
          update,
          anchors(state) {
            const c = calc(state.params, loadProfile(state.p));
            const g = c.gap;
            return {
              bolt: [0, 1.32 + g, 0.3],
              flangeTop: [1.3, 0.55 + g, 0.5],
              flangeBot: [1.3, -0.55, 0.5],
              cone: [-0.85, 0.35 + g, 0.0],
              gap: [-1.4, g * 0.5, 0.3]
            };
          }
        };
      },
      readout(state) {
        const c = calc(state.params, loadProfile(state.p));
        return [
          ['분담비 C', fmt(c.C, 3)],
          ['분리하중 P_0', `${fmt(c.p0, 1)} kN`],
          ['볼트력 F_b', `${fmt(c.fb, 1)} kN`],
          ['부재압축 F_m', `${fmt(c.fm, 1)} kN`],
          ['현재 외력 P', `${fmt(c.pCur, 1)} kN`],
          ['상태', c.atLimit ? '분리 한계' : c.separated ? '개구 분리!' : '밀착 유지']
        ];
      },
      render2D(state) {
        const c = calc(state.params, loadProfile(state.p));
        // A common displacement scale keeps the current bolt point on kb after separation.
        const ax = { x: 42, y: 58, w: 222, h: 150 };
        const y = f => ax.y + ax.h - f * ax.h / 60;
        const x = f => ax.x + ax.w * f / Math.max(1.1 * c.pMax, 1.12 * c.p0);
        const xFi = x(c.fi), xSep = x(c.p0), xCur = x(c.fb);
        let out = S.axes({ ...ax, xLabel: '볼트 연신량 δ', yLabel: '하중 (kN)',
          yTicks: [[0, '0'], [0.5, '30'], [1, '60']] });
        out += S.polygon([[x(0), y(0)], [xFi, y(c.fi)], [xSep, y(0)]], 'rgba(45,212,191,0.10)', 'none', 0);
        const last = Math.min(60, Math.max(c.pMax * 1.04, c.p0 * 1.04));
        out += S.polyline([[x(0), y(0)], [x(last), y(last)]], '#f59e0b', 2.4);
        out += S.polyline([[xFi, y(c.fi)], [xSep, y(0)]], '#38bdf8', 2.4);
        out += S.arrow(xCur, y(c.fm), xCur, y(c.fb), c.separated ? '#f87171' : '#e2effa', 2.2);
        for (const [cx,cy,col] of [[xFi,y(c.fi),'#e2effa'],[xCur,y(c.fb),'#f59e0b'],[xCur,y(c.fm),'#38bdf8']]) {
          out += `<circle cx="${cx}" cy="${cy}" r="3.8" fill="${col}" stroke="#0b1520"/>`;
        }
        const stCol = c.separated ? '#fca5a5' : '#4ade80';
        const status = c.atLimit ? '분리 한계' : c.separated ? '개구 분리' : '밀착 유지';
        out += S.badge(296, 64, status, stCol, 'start');
        out += S.badge(296, 94, `F_i = ${fmt(c.fi, 0)} kN`, '#e2effa', 'start');
        out += S.badge(296, 119, `F_b = ${fmt(c.fb, 1)} kN`, '#f59e0b', 'start');
        out += S.badge(296, 144, `F_m = ${fmt(c.fm, 1)} kN`, '#38bdf8', 'start');
        out += S.badge(296, 169, `P = ${fmt(c.pCur, 1)} kN`, '#e2effa', 'start');
        out += S.badge(296, 199, `k_m/k_b = ${fmt(c.kmkb, 1)}`, '#94a3b8', 'start');
        const increment = c.separated ? 'P−Fi' : 'C·P';
        out += S.badge(210, 248,
          `ΔFb = ${increment} = ${fmt(c.dFb, 1)} kN  |  분리 안전율 n0 = ${fmt(c.n0, 2)}`,
          stCol, 'middle');
        return S.wrap(out, '강성 삼각형 선도 (Joint Diagram)', `C=${fmt(c.C, 2)}`);
      },
      annotations(state, stageInfo) {
        const p = state.p ?? state.progress ?? 0;
        const c = calc(state.params, loadProfile(p));
        const g = c.gap;
        const idx = stageInfo?.index ?? (p < 0.25 ? 0 : p < 0.60 ? 1 : p < 0.82 ? 2 : 3);
        if (idx === 0) {
          return [
            { kind: 'dim', from: [-1.72, -0.92, 0], to: [-1.72, 0.92 + g, 0], offset: 22, label: `예압 F_i = ${fmt(c.fi, 0)} kN`, color: '#38bdf8' },
            { kind: 'pin', at: [0, 1.24 + g, 0.35], label: `분담비 C = ${fmt(c.C, 2)}`, color: '#f59e0b' }
          ];
        }
        if (idx === 1) {
          return [
            { kind: 'vector', from: [1.25, 0.94 + g, 0], to: [1.25, 1.65 + g, 0], label: `외력 P = ${fmt(c.pCur, 1)} kN`, color: '#f97316' },
            { kind: 'dim', from: [1.72, g, 0], to: [1.72, 0.92 + g, 0], offset: 20, label: `P_0 = ${fmt(c.p0, 1)} kN`, color: '#2dd4bf' }
          ];
        }
        if (idx === 2) {
          return [
            { kind: 'datum', baseFrom: [-1.55, 0, 0], baseTo: [1.55, 0, 0], basePt: [0, 0, 0], currPt: [0, g, 0], label: c.separated ? '접합면 개구 분리' : '접합면 밀착 유지', color: c.separated ? '#ef4444' : '#4ade80' },
            { kind: 'vector', from: [0, 1.10 + g, 0.35], to: [0, 1.68 + g, 0.35], label: `F_b = ${fmt(c.fb, 1)} kN`, color: '#f59e0b' }
          ];
        }
        return [
          { kind: 'datum', baseFrom: [-1.55, 0, 0], baseTo: [1.55, 0, 0], label: '탄성 복귀 기준선', color: '#2dd4bf' },
          { kind: 'pin', at: [0.95, 0.42 + g, 0.35], label: `F_m = ${fmt(c.fm, 1)} kN`, color: '#38bdf8' }
        ];
      },
      info: {
        mechanism: '볼트가 인장되고 피체결 부재가 압축된 상태에서 외력 P가 가해지면 변형 적합 조건(Δδ_b = −Δδ_m)에 따라 외력이 두 강성으로 분배됩니다. 피체결 부재가 훨씬 단단(k_m ≫ k_b)하므로 볼트 분담비 C = k_b/(k_b+k_m)이 작아지고, 대부분의 외력은 부재의 압축을 푸는 데 쓰여 피로 수명이 크게 향상됩니다.',
        pitfall: '분리하중 P_0 = F_i/(1−C)에서 부재 압축력 F_m이 0이 됩니다. 더 큰 외력이 작용하면 볼트력이 P와 같아지므로 C·P 식을 그대로 쓸 수 없습니다.',
        checkQ: 'k_m = 4·k_b인 접합부에 초기 예압 F_i = 30 kN을 걸었을 때 접합면 분리 하중 P_0는 얼마일까요?',
        checkA: 'C = 1/(1+4) = 0.2이므로 P_0 = F_i/(1−C) = 30/0.8 = 37.5 kN입니다.',
        assumptions: '유효 압축 강성 영역은 45° 원추로 도식화했으며 탄성 영역 내 선형 강성을 가정했습니다. 분리 안전율은 분리하중을 설정한 최대 외력으로 나눈 값입니다. 개구 변위는 확대했습니다.',
        refs: [
          ['Bolted joint diagram 해설', 'https://en.wikipedia.org/wiki/Bolted_joint']
        ]
      }
    });
  })();

  /* =========================================================================
   * 3. eccentric-fastener-shear — 편심 하중 볼트군의 직접+비틀림 전단 합성
   * ========================================================================= */
  (function () {
    function getBolts(variantId) {
      if (variantId === 'tri3') {
        return [[-45, 65], [-45, -65], [55, 0]];
      }
      return [[-50, 60], [50, 60], [-50, -60], [50, -60]];
    }

    function calc(params, variantId, loadFrac) {
      const ecc = clamp(Number(params.ecc !== undefined ? params.ecc : 220), 120, 320); // mm
      const pMax = clamp(Number(params.pForce !== undefined ? params.pForce : 12), 5, 20); // kN
      const P = pMax * clamp(loadFrac === undefined ? 1 : loadFrac);
      const raw = getBolts(variantId);
      const N = raw.length;
      let gx = 0, gy = 0;
      raw.forEach(b => { gx += b[0]; gy += b[1]; });
      gx /= N; gy /= N;
      const bolts = raw.map(b => ({ x: b[0] - gx, y: b[1] - gy }));
      let sumR2 = 0;
      bolts.forEach(b => { sumR2 += b.x * b.x + b.y * b.y; });
      const M = P * ecc; // kN*mm clockwise
      let maxV = 0, critIdx = 0;
      const res = bolts.map((b, i) => {
        const vx1 = 0, vy1 = -P / N;
        // CW torque around centroid: V'' = (M / sumR2) * (+y, -x)
        const vx2 = (M / sumR2) * b.y;
        const vy2 = -(M / sumR2) * b.x;
        const vx = vx1 + vx2, vy = vy1 + vy2;
        const v1 = Math.hypot(vx1, vy1);
        const v2 = Math.hypot(vx2, vy2);
        const v = Math.hypot(vx, vy);
        if (v > maxV) { maxV = v; critIdx = i; }
        return { i, x: b.x, y: b.y, r: Math.hypot(b.x, b.y), vx1, vy1, vx2, vy2, vx, vy, v1, v2, v };
      });
      const critical = res.filter(b => P > 0 && Math.abs(b.v - maxV) < 1e-8).map(b => b.i);
      const criticalLabel = critical.map(i => '#' + (i + 1)).join('·') || '없음';
      return { ecc, pMax, P, M, N, gx, gy, sumR2, res, maxV, critIdx, critical, criticalLabel };
    }

    window.registerScene({
      id: 'eccentric-fastener-shear',
      title: '편심 하중 볼트군의 직접·비틀림 전단 합성',
      enTitle: 'Eccentric Fastener Group Direct & Torsional Shear',
      pillar: '기계요소·전동',
      courses: ['기계요소설계'],
      unit: '5장 · 편심 이음',
      question: '하중이 볼트군 도심을 벗어나면 어느 볼트가 가장 먼저 전단 파손될까요?',
      thumbAt: 0.72,
      camera: { pos: [5.4, 2.5, 6.8], target: [0.7, 0.0, 0], fov: 36, span: 6.2 },
      hasCutaway: false,
      period: 8.0,
      rebuildOnParam: true,
      variants: [
        { id: 'rect4', label: '4볼트 직사각 배치', presetParams: { ecc: 220, pForce: 12 } },
        { id: 'tri3', label: '3볼트 비대칭 배치', presetParams: { ecc: 220, pForce: 12 } }
      ],
      params: [
        { key: 'ecc', label: '편심 거리 e', min: 120, max: 320, step: 10, default: 220, unit: 'mm' },
        { key: 'pForce', label: '최대 하중 P', min: 5, max: 20, step: 1, default: 12, unit: 'kN' }
      ],
      stages: [
        { at: 0.0, title: '1. 조립 후 하중 증가', desc: '브래킷 끝에 하중을 가합니다. 빨간 테두리는 하중이 커질 때 합성 전단이 가장 큰 볼트를 표시합니다.' },
        { at: 0.25, title: '2. 직접·비틀림 분해', desc: '편심 하중 P를 도심 G의 직접 전단 P와 모멘트 M = P·e로 등가 이동합니다.' },
        { at: 0.65, title: '3. 최대 전단 볼트', desc: '직접전단과 모멘트전단의 벡터 합을 비교합니다. 직사각 배치에서는 오른쪽 두 볼트가 공동 최댓값을 갖습니다.' }
      ],
      parts: [
        { id: 'column', name: '고정 기둥', role: '전단 및 비틀림 반력 지지' },
        { id: 'bracket', name: '외팔 브래킷', role: '편심 하중 P를 볼트군으로 전달' },
        { id: 'bolts', name: '볼트군', role: '직접전단 V′ + 모멘트전단 V″ 분담' },
        { id: 'critBolt', name: '위험 볼트', role: '합성 전단 Vmax가 걸리는 설계 지배 볼트' },
        { id: 'loadPin', name: '하중 작용핀', role: '도심에서 편심 e 위치에 P 인가' }
      ],
      mount(ctx) {
        const root = new T.Group();
        const c = calc(ctx.params, ctx.variantId, 1);
        const sc = 0.0115; // mm -> 3D units

        // Floor plate + vertical column
        root.add(makeBasePlate(3.6, 2.2, 0.18, -2.0, 'column'));
        const colWeb = CAD.box(1.5, 3.8, 0.18, 'die', { partId: 'column' });
        colWeb.position.set(0, -0.05, -0.58);
        const colFlangeF = CAD.box(1.9, 3.8, 0.20, 'die', { partId: 'column' });
        colFlangeF.position.set(0, -0.05, -0.10);
        const colFlangeB = CAD.box(1.9, 3.8, 0.20, 'die', { partId: 'column' });
        colFlangeB.position.set(0, -0.05, -1.06);
        root.add(colWeb, colFlangeF, colFlangeB);

        // Bracket plate seated directly on colFlangeF front face (z = 0)
        const ecc3 = c.ecc * sc;
        const brkPts = [
          [-0.95, 1.15],
          [0.85, 1.15],
          [ecc3 + 0.35, 0.35],
          [ecc3 + 0.35, -0.35],
          [0.85, -1.15],
          [-0.95, -1.15]
        ];
        const brkGrp = new T.Group();
        const bracket = CAD.extrude(brkPts, 0.18, 'stock', { bevel: 0.02, partId: 'bracket' });
        bracket.position.z = 0.09;
        brkGrp.add(bracket);

        // Load pin block
        const loadPin = CAD.cyl(0.18, 0.18, 0.36, 'hot', { axis: 'z', radialSegs: 24, partId: 'loadPin' });
        loadPin.position.set(ecc3, 0, 0.26);
        brkGrp.add(loadPin);

        // Centroid G marker
        const gMark = new T.Mesh(
          new T.SphereGeometry(0.10, 14, 12),
          new T.MeshBasicMaterial({ color: 0x38bdf8 })
        );
        gMark.userData.noCollision = true;
        gMark.position.set(0, 0, 0.24);
        brkGrp.add(gMark);

        // Bolts & vector arrows
        const shearArrows = [];
        c.res.forEach(b => {
          const isCrit = c.critical.includes(b.i);
          const bx = b.x * sc, by = b.y * sc;
          const bolt = makeHexBoltHead(0.16, 0.22, isCrit ? 'danger' : 'tool', 'z');
          bolt.position.set(bx, by, 0.32);
          CAD.tag(bolt, isCrit ? 'critBolt' : 'bolts');
          // Through-shank & rear hex nut clamped against back of colFlangeF
          const rearNut = makeHexBoltHead(0.15, 0.16, 'brass', 'z');
          rearNut.position.set(bx, by, -0.28);
          CAD.tag(rearNut, isCrit ? 'critBolt' : 'bolts');
          brkGrp.add(bolt, rearNut);

          if (isCrit) {
            const ring = new T.Mesh(
              new T.TorusGeometry(0.24, 0.03, 10, 32),
              new T.MeshBasicMaterial({ color: 0xef4444 })
            );
            ring.userData.noCollision = true;
            ring.position.set(bx, by, 0.22);
            brkGrp.add(ring);
          }
          const arr = CAD.arrow3D([bx, by, 0.44], [bx, by - 0.5, 0.44], isCrit ? 0xef4444 : 0x2dd4bf, {
            shaftR: 0.032, headR: 0.085, headLen: 0.18
          });
          brkGrp.add(arr);
          shearArrows.push({ b, arr });
        });

        root.add(brkGrp);

        // External load arrow P & moment arc M (mArc moves with brkGrp around centroid G)
        const pArr = CAD.arrow3D([ecc3, 1.35, 0.36], [ecc3, 0.22, 0.36], 0xf97316, { shaftR: 0.055, headR: 0.14 });
        const mArc = CAD.arcArrow3D([0, 0, 0.46], 'z', 0.48, 1.3, -0.35, 0x38bdf8, { tubeR: 0.03 });
        brkGrp.add(mArc);
        root.add(pArr);

        function update(state) {
          const lf = smooth(state.p, 0, 0.5);
          const cc = calc(state.params, ctx.variantId, lf);
          const tilt = -0.025 * lf * (cc.ecc / 220);
          brkGrp.rotation.z = tilt;

          const pLen = (cc.P / 20) * 1.70;
          CAD.updateArrow3D(pArr, [ecc3, 0.22 + pLen, 0.36], [ecc3, 0.20, 0.36]);
          mArc.visible = lf > 0.28;

          const vScale = Math.min(0.115, 1.25 / c.maxV);
          shearArrows.forEach(({ b, arr }) => {
            const cur = cc.res[b.i];
            const bx = b.x * sc, by = b.y * sc;
            CAD.updateArrow3D(arr, [bx, by, 0.44], [bx + cur.vx * vScale, by + cur.vy * vScale, 0.44]);
          });
        }

        return {
          root,
          update,
          anchors() {
            const cb = c.res[c.critIdx];
            return {
              column: [-0.75, 1.35, -0.15],
              bracket: [0.95, 0.68, 0.2],
              bolts: [-0.58, 0.68, 0.35],
              critBolt: [cb.x * sc, cb.y * sc, 0.42],
              loadPin: [ecc3, 0.0, 0.42]
            };
          }
        };
      },
      readout(state) {
        const c = calc(state.params, state.variantId, smooth(state.p, 0, 0.5));
        const cb = c.res[c.critIdx];
        return [
          ['모멘트 M', `${fmt(c.M / 1000, 2)} kN·m`],
          ['직접전단 V′', `${fmt(cb.v1, 2)} kN`],
          ['모멘트전단 V″_max', `${fmt(Math.max(...c.res.map(b => b.v2)), 2)} kN`],
          ['최대합성 V_max', `${fmt(cb.v, 2)} kN`],
          ['위험 볼트', c.criticalLabel]
        ];
      },
      render2D(state) {
        const c = calc(state.params, state.variantId, smooth(state.p, 0, 0.5));
        const gcx = 135, gcy = 136, sc = 0.85;
        let out = '';

        // Plate outline
        out += `<rect x="64" y="54" width="142" height="164" rx="6" fill="rgba(30,41,59,0.55)" stroke="#475569" stroke-width="1.3"/>`;

        // Eccentric load arm dashed line to right side
        const px = 342;
        out += `<line x1="${gcx}" y1="${gcy}" x2="${px}" y2="${gcy}" stroke="#64748b" stroke-width="1" stroke-dasharray="4 3"/>`;
        out += S.dim(gcx, 58, px, 58, 0, `e=${fmt(c.ecc, 0)}mm`, '#94a3b8');
        out += S.arrow(px, 136 - 3 * c.P, px, 136 + 3 * c.P, '#f97316', 2.6);
        out += S.badge(px, 87, `P=${fmt(c.P, 1)} kN`, '#f97316');

        // Centroid G
        out += `<circle cx="${gcx}" cy="${gcy}" r="4" fill="#38bdf8"/>`;
        out += `<text x="${gcx - 10}" y="${gcy - 8}" fill="#38bdf8" font-size="10.5" font-weight="700">G</text>`;

        // Bolts & vector decompositions
        const vSc = Math.min(32 / Math.max(2, c.maxV), 6.2);
        c.res.forEach(b => {
          const bx = gcx + b.x * sc;
          const by = gcy - b.y * sc;
          const isCrit = c.critical.includes(b.i);
          out += `<line x1="${gcx}" y1="${gcy}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="#334155" stroke-width="1" stroke-dasharray="2 2"/>`;
          out += `<circle cx="${bx.toFixed(1)}" cy="${by.toFixed(1)}" r="${isCrit ? 8.5 : 6.5}" fill="${isCrit ? 'rgba(239,68,68,0.28)' : '#1e293b'}" stroke="${isCrit ? '#ef4444' : '#94a3b8'}" stroke-width="${isCrit ? 2.2 : 1.4}"/>`;
          // Direct shear V' (cyan)
          out += S.arrow(bx, by, bx + b.vx1 * vSc, by - b.vy1 * vSc, '#2dd4bf', 1.6);
          // Torsional shear V'' (amber)
          out += S.arrow(bx, by, bx + b.vx2 * vSc, by - b.vy2 * vSc, '#f59e0b', 1.6);
          // Resultant V (red on critical)
          out += S.arrow(bx, by, bx + b.vx * vSc, by - b.vy * vSc, isCrit ? '#ef4444' : '#e2effa', isCrit ? 2.4 : 1.7);
          out += `<text x="${(bx + (b.x < 0 ? -26 : 16)).toFixed(1)}" y="${(by + (b.x < 0 && b.y < 0 ? 19 : -9)).toFixed(1)}" fill="${isCrit ? '#fca5a5' : '#94a3b8'}" font-size="9.5" font-weight="700">#${b.i + 1}</text>`;
        });

        // Legend at bottom right
        out += `<text x="230" y="210" fill="#2dd4bf" font-size="10">● V′ 직접</text>`;
        out += `<text x="290" y="210" fill="#f59e0b" font-size="10">● V″ 모멘트</text>`;
        out += `<text x="362" y="210" fill="#ef4444" font-size="10">● 합성</text>`;

        out += S.badge(210, 248, `위험 볼트 ${c.criticalLabel} · V_max = ${fmt(c.maxV, 2)} kN  (M = ${fmt(c.M / 1000, 2)} kN·m)`, '#fca5a5', 'middle');
        return S.wrap(out, '도심 G 기준 전단 벡터 합성', `${c.N}볼트`);
      },
      annotations(state, stageInfo) {
        const p = state.p ?? state.progress ?? 0;
        const c = calc(state.params, state.variantId, smooth(p, 0, 0.5));
        const sc = 0.0115;
        const ecc3 = c.ecc * sc;
        const cb = c.res[c.critIdx];
        const idx = stageInfo?.index ?? (p < 0.25 ? 0 : p < 0.65 ? 1 : 2);
        if (idx === 0) {
          return [
            { kind: 'dim', from: [0, 0.96, 0.38], to: [ecc3, 0.96, 0.38], offset: 26, label: `편심 e = ${fmt(c.ecc, 0)} mm`, color: '#38bdf8' },
            { kind: 'vector', from: [ecc3, 1.48, 0.38], to: [ecc3, 0.24, 0.38], label: `하중 P = ${fmt(c.P, 1)} kN`, color: '#f97316' }
          ];
        }
        if (idx === 1) {
          return [
            { kind: 'datum', baseFrom: [-0.85, 0, 0.38], baseTo: [ecc3 + 0.15, 0, 0.38], label: '도심 G 기준축', color: '#2dd4bf' },
            { kind: 'pin', at: [0.34, 0.34, 0.46], label: `M = ${fmt(c.M / 1000, 2)} kN·m (CW)`, color: '#38bdf8' }
          ];
        }
        const vScale = Math.min(0.115, 1.25 / Math.max(0.5, c.maxV));
        return [
          { kind: 'vector', from: [cb.x * sc, cb.y * sc, 0.46], to: [cb.x * sc + cb.vx * vScale, cb.y * sc + cb.vy * vScale, 0.46], label: `V_max ${fmt(c.maxV, 2)} kN`, color: '#ef4444' },
          { kind: 'pin', at: [cb.x * sc, cb.y * sc, 0.46], label: `위험 볼트 ${c.criticalLabel}`, color: '#f59e0b' }
        ];
      },
      info: {
        mechanism: '편심 거리 e에 작용하는 하중 P는 볼트군 도심 G에 작용하는 직접 전단력 P와 회전 모멘트 M = P·e로 치환됩니다. 각 볼트는 균등 직접전단 V′ = P/N과 도심 거리 r_i에 비례하고 반경에 수직인 비틀림 전단 V″ = M·r_i / Σr²를 동시에 받으며, 두 벡터의 합이 가장 큰 볼트가 설계 지배 요소가 됩니다.',
        pitfall: '볼트 배열이 비대칭일 때 도심 G를 중심축으로 잘못 잡으면 Σr²와 위험 볼트 위치가 완전히 틀립니다. 반드시 x_G = Σx/N, y_G = Σy/N으로 실제 도심을 먼저 구해야 합니다.',
        checkQ: '4볼트 직사각 배치에서 하중이 오른쪽에 편심 작용할 때 왼쪽 볼트와 오른쪽 볼트의 합성 전단은 왜 다를까요?',
        checkA: '직접전단 V′는 모든 볼트에서 아래쪽이지만, 시계방향 모멘트 전단 V″는 오른쪽 볼트에서 아래쪽(덧셈), 왼쪽 볼트에서 위쪽(뺄셈)으로 작용하기 때문입니다.',
        assumptions: '강체 브래킷, 모든 볼트의 단면적 동일, 마찰력 무시(베어링형 전단 이음) 조건으로 도출한 탄성 벡터 합성 모델입니다.',
        refs: [
          ['Eccentrically loaded bolted joints', 'https://en.wikipedia.org/wiki/Bolted_joint']
        ]
      }
    });
  })();

  /* =========================================================================
   * 4. shaft-fatigue-keyway — 회전축 교번 굽힘·정적 비틀림 피로와 응력집중
   * ========================================================================= */
  (function () {
    function calc(params) {
      const M = clamp(Number(params.M !== undefined ? params.M : 260), 100, 500); // N*m
      const Tq = clamp(Number(params.T !== undefined ? params.T : 300), 100, 600); // N*m
      const rd = clamp(Number(params.rd !== undefined ? params.rd : 0.06), 0.02, 0.16);
      const d = 0.035; // m (35 mm)
      const sigA0 = (32 * M) / (Math.PI * Math.pow(d, 3)) / 1e6; // MPa
      const tauM0 = (16 * Tq) / (Math.PI * Math.pow(d, 3)) / 1e6; // MPa
      const Kt = clamp(0.96 * Math.pow(rd, -0.24), 1.25, 2.75);
      const Kts = clamp(0.85 * Math.pow(rd, -0.20), 1.15, 2.15);
      const q = 0.82, qs = 0.86;
      const Kf = 1 + q * (Kt - 1);
      const Kfs = 1 + qs * (Kts - 1);
      const sigAp = Kf * sigA0;
      const sigMp = Math.sqrt(3) * Kfs * tauM0;
      const Se = 240, Sut = 650, Sy = 480;
      const nf = 1 / Math.max(1e-5, (sigAp / Se) + (sigMp / Sut));
      const ny = Sy / Math.max(1e-5, sigAp + sigMp);
      return { M, Tq, rd, d, sigA0, tauM0, Kt, Kts, Kf, Kfs, sigAp, sigMp, Se, Sut, Sy, nf, ny };
    }

    // One revolution per cycle. Both the material point and the graph use this phase.
    function phase(p) {
      const angle = p * TAU;
      const cos = Math.cos(angle);
      return { angle, cos: Math.abs(cos) < 1e-10 ? 0 : cos };
    }

    window.registerScene({
      id: 'shaft-fatigue-keyway',
      title: '회전축 교번 굽힘·정적 비틀림 피로와 응력집중',
      enTitle: 'Rotating Shaft Fatigue, Stress Concentration & Goodman',
      pillar: '기계요소·전동',
      courses: ['기계요소설계'],
      unit: '7장 · 축 설계',
      question: '일정한 굽힘 하중을 받는 축이 회전할 때 왜 표면점 A는 피로 파괴에 취약해질까요?',
      thumbAt: 0.25,
      camera: { pos: [4.8, 2.9, 6.2], target: [0.0, 0.0, 0], fov: 36, span: 5.8 },
      hasCutaway: false,
      period: 6.5,
      rebuildOnParam: true,
      variants: [
        { id: 'pointA', label: '표면점 A 교번 굽힘', presetParams: { M: 260, T: 300, rd: 0.06 } },
        { id: 'fillet', label: '필릿 r/d 응력집중 비교', presetParams: { M: 260, T: 300, rd: 0.03 } }
      ],
      params: [
        { key: 'M', label: '굽힘모멘트 M', min: 100, max: 500, step: 10, default: 260, unit: 'N·m' },
        { key: 'T', label: '토크 T', min: 100, max: 600, step: 10, default: 300, unit: 'N·m' },
        { key: 'rd', label: '필릿비 r/d', min: 0.02, max: 0.16, step: 0.01, default: 0.06, unit: '' }
      ],
      stages: [
        { at: 0.0, title: '1. 하단 인장 (+σ_a)', desc: '표면점 A가 아래쪽을 지날 때 최대 인장 굽힘응력과 정적 비틀림이 합쳐집니다.' },
        { at: 0.25, title: '2. 중립면 통과 (σ=0)', desc: '반 회전의 절반 지점에서는 굽힘응력이 0이 되고 일정한 비틀림 전단만 남습니다.' },
        { at: 0.50, title: '3. 상단 압축 (−σ_a)', desc: '반 바퀴 만에 굽힘응력 부호가 역전되어 완전 교번(R = −1) 피로 사이클을 형성합니다.' },
        { at: 0.75, title: '4. 중립면 재통과', desc: '중립면을 다시 지나 아래쪽으로 향하면서 굽힘응력이 인장으로 돌아옵니다.' }
      ],
      stageAt(state) {
        const { cos } = phase(state.p);
        const loc = !cos ? '중립면' : cos > 0 ? '하부 인장' : '상부 압축';
        const stress = calc(state.params).sigAp * cos;
        const title = `표면점 A · ${fmt(360 * state.p, 1)}° · ${loc}`;
        return { title, desc: `A점의 굽힘응력은 ${fmt(stress, 1)} MPa입니다. 축이 한 바퀴 도는 동안 굽힘은 한 주기를 이루고 비틀림 전단은 일정합니다.` };
      },
      parts: [
        { id: 'bearings', name: '베어링 지지대', role: '양단 단순지지 반력 제공' },
        { id: 'shaft', name: '단차 회전축', role: '굽힘모멘트와 비틀림 토크 동시 전달' },
        { id: 'fillet', name: '필릿 노치부', role: '단면 급변으로 응력집중 Kf 발생' },
        { id: 'pulley', name: '풀리·키홈', role: '하중 인가 및 키로 토크 전달' },
        { id: 'ptA', name: '표면 추적점 A', role: '1회전마다 인장↔압축 완전 교번' }
      ],
      mount(ctx) {
        const root = new T.Group();
        const c = calc(ctx.params);
        const baseY = -1.75;
        root.add(makeBasePlate(5.4, 2.2, 0.18, baseY, 'bearings'));
        root.add(makePillowBlock(-2.0, 0, 0.36, baseY + 0.18, 'bearings'));
        root.add(makePillowBlock(2.0, 0, 0.36, baseY + 0.18, 'bearings'));

        const shaftGrp = new T.Group();
        // Stepped shaft lathe profile along Y then rotated to X
        const rSmall = 0.36, rBig = 0.52;
        const fR = c.rd * 2 * rSmall;
        const prof = [
          [0, -2.5], [rSmall, -2.5], [rSmall, -0.78 - fR]
        ];
        for (let i = 1; i <= 8; i++) {
          const a = (i / 8) * (Math.PI / 2);
          prof.push([rSmall + fR - fR * Math.cos(a), -0.78 - fR + fR * Math.sin(a)]);
        }
        prof.push([rBig, -0.78], [rBig, 0.65], [rSmall, 0.65], [rSmall, 2.5], [0, 2.5]);
        const shaftMesh = CAD.lathe(prof, 'steelLight', { segs: 40, axis: 'x', partId: 'shaft' });
        shaftGrp.add(shaftMesh);

        // Fillet stress concentration glow collar
        const kfNorm = clamp((c.Kf - 1.2) / 1.4, 0, 1);
        const filletCol = CAD.heatColor(kfNorm);
        const filletBand = new T.Mesh(
          new T.TorusGeometry(rSmall + 0.025, 0.045, 10, 36),
          new T.MeshStandardMaterial({ color: filletCol, emissive: filletCol, emissiveIntensity: 0.45 })
        );
        filletBand.rotation.y = Math.PI / 2;
        filletBand.position.x = -0.82;
        filletBand.userData.partId = 'fillet';
        shaftGrp.add(filletBand);

        // Pulley hub, key & spoked wheel so rotation reads unmistakably
        const pulley = CAD.tubeHollow(0.68, rBig * 0.99, 0.78, 'die', { segs: 36, axis: 'x', partId: 'pulley' });
        pulley.position.x = 0.0;
        const rim = CAD.tubeHollow(1.26, 1.06, 0.72, 'machined', { segs: 40, axis: 'x', partId: 'pulley' });
        rim.position.x = 0.0;
        const key = CAD.box(0.86, 0.14, 0.16, 'tool', { partId: 'pulley' });
        key.position.set(0.0, rBig + 0.03, 0);
        // 4 radial spokes bridging hub (0.66) to rim (1.08), with spoke 0 highlighted orange
        for (let k = 0; k < 4; k++) {
          const ka = (k * Math.PI) / 2;
          const spoke = CAD.box(0.46, 0.44, 0.18, k === 0 ? 'hot' : 'steelLight', { partId: 'pulley' });
          spoke.position.set(0, 0.87 * Math.cos(ka), 0.87 * Math.sin(ka));
          spoke.rotation.x = -ka;
          shaftGrp.add(spoke);
        }
        // Axial rotation reference key/stripe along the shaft surface
        const shaftStripe = CAD.box(4.6, 0.07, 0.08, 'tool', { partId: 'shaft' });
        shaftStripe.position.set(0.0, rSmall + 0.015, 0);
        shaftGrp.add(pulley, rim, key, shaftStripe);
        // Dedicated visible brass gib-head key seated flush on the shaft step at pulley hub exit (zero overlap)
        const shaftKey = CAD.box(0.24, 0.11, 0.14, 'brass', { partId: 'pulley' });
        shaftKey.position.set(0.52, rBig + 0.055, 0.0);
        const gibHead = CAD.box(0.06, 0.06, 0.14, 'brass', { partId: 'pulley' });
        gibHead.position.set(0.61, rBig + 0.14, 0.0);
        shaftGrp.add(shaftKey, gibHead);

        // Surface tracer point A at fillet bottom (theta=0 => -Y => tension)
        const ptAMat = new T.MeshStandardMaterial({ color: 0xef4444, emissive: 0xef4444, emissiveIntensity: 0.7 });
        const ptA = new T.Mesh(new T.BoxGeometry(0.28, 0.18, 0.28), ptAMat);
        ptA.position.set(-0.88, -rSmall - 0.05, 0);
        ptA.userData.partId = 'ptA';
        shaftGrp.add(ptA);
        // Framed translucent backing card behind edition.py fillet zoom inset so wires never float ambiguously
        if (ctx.variantId === 'fillet') {
          const insetCard = new T.Mesh(
            new T.BoxGeometry(1.94, 1.16, 0.03),
            new T.MeshStandardMaterial({ color: 0x0f1f30, transparent: true, opacity: 0.78, roughness: 0.9 })
          );
          insetCard.position.set(-1.50, 1.48, 0.06);
          insetCard.userData.noCollision = true;
          const border = new T.LineSegments(
            new T.EdgesGeometry(insetCard.geometry),
            new T.LineBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.8 })
          );
          insetCard.add(border);
          root.add(insetCard);
        }

        root.add(shaftGrp);

        // Load arrows (stationary)
        const fBend = CAD.arrow3D([0, 2.25, 0], [0, 1.28, 0], 0xf97316, { shaftR: 0.055, headR: 0.14 });
        const tArc = CAD.arcArrow3D([2.35, 0, 0], 'x', 0.62, -0.6, 1.4, 0x2dd4bf, { tubeR: 0.036 });
        root.add(fBend, tArc);

        function update(state) {
          const { angle, cos: sigNorm } = phase(state.p);
          shaftGrp.rotation.x = angle;
          const col = sigNorm >= 0
            ? new T.Color().setRGB(lerp(0.18, 0.94, sigNorm), lerp(0.83, 0.27, sigNorm), lerp(0.75, 0.24, sigNorm))
            : new T.Color().setRGB(lerp(0.18, 0.23, -sigNorm), lerp(0.83, 0.51, -sigNorm), lerp(0.75, 0.96, -sigNorm));
          ptAMat.color.copy(col);
          ptAMat.emissive.copy(col);
        }

        return {
          root,
          update,
          anchors(state) {
            const { angle, cos } = phase(state.p);
            return {
              bearings: [-2.0, -0.6, 0.5],
              shaft: [1.4, 0.42, 0.0],
              fillet: [-0.82, 0.46, 0.0],
              pulley: [0.0, 1.18, 0.3],
              ptA: [ptA.position.x, ptA.position.y * cos, ptA.position.y * Math.sin(angle)]
            };
          }
        };
      },
      readout(state) {
        const c = calc(state.params);
        return [
          ['K_f / K_fs', `${fmt(c.Kf, 2)} / ${fmt(c.Kfs, 2)}`],
          ['σ′_a (교번)', `${fmt(c.sigAp, 0)} MPa`],
          ['σ′_m (평균)', `${fmt(c.sigMp, 0)} MPa`],
          ['Goodman n_f', fmt(c.nf, 2)],
          ['항복 n_y', fmt(c.ny, 2)]
        ];
      },
      render2D(state) {
        const c = calc(state.params);
        const { cos } = phase(state.p);
        let out = '';

        // Top: stress waveforms
        const wx = 44, wy = 55, ww = 352, wh = 57;
        const wmid = wy + wh / 2;
        out += `<rect x="${wx}" y="${wy}" width="${ww}" height="${wh}" fill="rgba(15,23,42,0.55)" stroke="#334155"/>`;
        out += `<line x1="${wx}" y1="${wmid}" x2="${wx + ww}" y2="${wmid}" stroke="#475569" stroke-dasharray="3 3"/>`;
        const ampMax = Math.max(220, c.sigAp * 1.18, c.sigMp * 1.18);
        const wavePts = [];
        for (let i = 0; i <= 60; i++) {
          const u = i / 60;
          const v = c.sigAp * phase(u).cos;
          wavePts.push([wx + u * ww, wmid - (v / ampMax) * (wh * 0.44)]);
        }
        out += S.polyline(wavePts, '#f97316', 2.1);
        const tauY = wmid - (c.sigMp / ampMax) * (wh * 0.44);
        out += `<line x1="${wx}" y1="${tauY.toFixed(1)}" x2="${wx + ww}" y2="${tauY.toFixed(1)}" stroke="#2dd4bf" stroke-width="1.6" stroke-dasharray="5 3"/>`;
        const dx = wx + state.p * ww;
        const dy = wmid - ((c.sigAp * cos) / ampMax) * (wh * 0.44);
        out += `<circle cx="${dx.toFixed(1)}" cy="${dy.toFixed(1)}" r="4.5" fill="#ef4444" stroke="#0b1520" stroke-width="1.3"/>`;
        out += `<text x="${wx + 6}" y="${wy - 7}" fill="#f97316" font-size="9.5" font-weight="700">굽힘 σ(t)</text>`;
        out += `<text x="${wx + 76}" y="${wy - 7}" fill="#2dd4bf" font-size="9.5" font-weight="700">σ′m 일정</text>`;

        // Bottom: Modified Goodman diagram
        const gx = 54, gy = 132, gw = 330, gh = 90;
        out += S.axes({
          x: gx, y: gy, w: gw, h: gh,
          xLabel: 'σ′m (MPa)', yLabel: 'σ′a',
          xTicks: [[0, '0'], [c.Sy / 700, 'Sy'], [c.Sut / 700, 'Sut']],
          yTicks: [[0, '0'], [c.Se / 500, 'Se'], [c.Sy / 500, 'Sy']]
        });
        const px = v => gx + clamp(v / 700, 0, 1.04) * gw;
        const py = v => gy + gh - clamp(v / 500, 0, 1.04) * gh;

        // Goodman line (0, Se) -> (Sut, 0) & Yield line (0, Sy) -> (Sy, 0)
        out += S.polyline([[px(0), py(c.Se)], [px(c.Sut), py(0)]], '#2dd4bf', 2.2);
        out += S.polyline([[px(0), py(c.Sy)], [px(c.Sy), py(0)]], '#64748b', 1.3, '4 3');
        // Load line & operating point
        out += `<line x1="${gx}" y1="${gy + gh}" x2="${px(c.sigMp).toFixed(1)}" y2="${py(c.sigAp).toFixed(1)}" stroke="#f59e0b" stroke-width="1.2" stroke-dasharray="3 2"/>`;
        const ptCol = c.nf >= 1.5 ? '#4ade80' : c.nf >= 1.0 ? '#f59e0b' : '#ef4444';
        out += `<circle cx="${px(c.sigMp).toFixed(1)}" cy="${py(c.sigAp).toFixed(1)}" r="5" fill="${ptCol}" stroke="#0b1520" stroke-width="1.4"/>`;

        out += S.badge(gx + gw - 4, gy + 12, `Goodman n_f = ${fmt(c.nf, 2)} (${c.nf >= 1.5 ? '안전' : c.nf >= 1.0 ? '경계' : '피로 위험!'})`, ptCol, 'end');
        return S.wrap(out, '교번 응력 파형 & 수정 Goodman 선도', `r/d=${fmt(c.rd, 2)}`);
      },
      annotations(state, stageInfo) {
        const p = state.p ?? state.progress ?? 0;
        const c = calc(state.params);
        const { angle, cos } = phase(p);
        const fR = c.rd * 2 * 0.36;
        const ptPos = [-0.83 - fR, -0.41 * cos, -0.41 * Math.sin(angle)];
        const idx = stageInfo?.index ?? (p < 0.25 ? 0 : p < 0.50 ? 1 : p < 0.75 ? 2 : 3);
        if (idx === 0) {
          return [
            { kind: 'vector', from: [0, 1.28 + c.M / 420, 0], to: [0, 1.28, 0], label: `굽힘 M ${fmt(c.M, 0)} N·m`, color: '#f97316' },
            { kind: 'pin', at: ptPos, label: 'A 하부 인장 +σ_a', color: '#ef4444' }
          ];
        }
        if (idx === 1) {
          return [
            { kind: 'datum', baseFrom: [-2.2, 0, 0], baseTo: [2.2, 0, 0], label: '중립면 (σ = 0)', color: '#2dd4bf' },
            { kind: 'vector', from: [2.35, 0.72, 0], to: [2.35, 0.72, -0.68], label: `토크 T ${fmt(c.Tq, 0)} N·m`, color: '#38bdf8' }
          ];
        }
        if (idx === 2) {
          return [
            { kind: 'dim', from: [-0.78 - fR, 0.36, 0], to: [-0.78, 0.52, 0], offset: 20, label: `r/d = ${fmt(c.rd, 2)}`, color: '#f59e0b' },
            { kind: 'pin', at: ptPos, label: 'A 상부 압축 −σ_a', color: '#38bdf8' }
          ];
        }
        return [
          { kind: 'datum', baseFrom: [-2.2, 0, 0], baseTo: [2.2, 0, 0], label: `K_f = ${fmt(c.Kf, 2)}`, color: '#2dd4bf' },
          { kind: 'pin', at: [0, 1.22, 0.2], label: `Goodman n_f ${fmt(c.nf, 2)}`, color: c.nf >= 1.5 ? '#4ade80' : '#ef4444' }
        ];
      },
      info: {
        mechanism: '정지된 반경방향 하중 아래에서 축이 회전하면 표면점 A는 1회전마다 인장(+σ_a)과 압축(−σ_a)을 번갈아 겪는 완전 교번 굽힘을 받습니다. 반면 일정 토크로 생기는 비틀림 전단 τ_m은 평균 성분으로 남습니다. 필릿 반경 r/d가 작아지면 응력집중 K_f가 커져 피로 안전율이 급감합니다.',
        pitfall: '정적 항복 안전율(n_y)만 만족하고 수정 Goodman 피로 선도를 확인하지 않으면, 항복 응력보다 훨씬 낮은 응력에서도 수백만 회 회전 뒤 균열이 진전해 취성처럼 갑작스럽게 파단됩니다.',
        checkQ: '동일한 하중과 재질에서 단차부 필릿 반경 r/d를 0.02에서 0.12로 키우면 어떤 변화가 생길까요?',
        checkA: '노치 응력집중 계수 K_t, K_f가 크게 줄어들어 교번 등가응력 σ′_a가 낮아지고, Goodman 선도 위 운전점이 원점 쪽으로 이동해 피로 안전율 n_f가 상승합니다.',
        assumptions: '직경 35 mm 탄소강(S_ut=650 MPa, S_y=480 MPa, 수정 내구한도 S_e=240 MPa) 및 노치 민감도 q=0.82를 적용했습니다. K_t·K_ts는 경향을 보여 주는 근사식이며 항복 안전율은 등가응력의 합을 사용한 보수적 추정값입니다.',
        refs: [
          ['Goodman relation 피로 선도', 'https://en.wikipedia.org/wiki/Goodman_relation']
        ]
      }
    });
  })();

  /* =========================================================================
   * 5. helical-spring-wahl — 코일 스프링 단면 전단 중첩과 Wahl 곡률계수
   * ========================================================================= */
  (function () {
    function calc(params, deflFrac) {
      const C = clamp(Number(params.C !== undefined ? params.C : 6), 4, 12);
      const deflMax = clamp(Number(params.defl !== undefined ? params.defl : 0.6), 0, 1);
      const defl = deflMax * clamp(deflFrac === undefined ? 1 : deflFrac);
      const d = 8; // mm
      const D = C * d;
      const G = 79000; // MPa
      const Na = 6;
      const k = (G * d) / (8 * C * C * C * Na); // N/mm
      const strokeMm = 45 * defl;
      const F = k * strokeMm; // N
      const Ks = 1 + 0.5 / C;
      const Kw = (4 * C - 1) / (4 * C - 4) + 0.615 / C;
      const tauT = (8 * F * C) / (Math.PI * d * d);
      const tauD = (4 * F) / (Math.PI * d * d);
      const tauMax = Kw * tauT;
      return { C, deflMax, defl, d, D, k, F, Ks, Kw, tauT, tauD, tauMax, strokeMm };
    }

    window.registerScene({
      id: 'helical-spring-wahl',
      title: '코일 스프링 단면 전단 중첩과 Wahl 곡률계수',
      enTitle: 'Helical Coil Spring Shear Superposition & Wahl Factor',
      pillar: '기계요소·전동',
      courses: ['기계요소설계'],
      unit: '8장 · 스프링',
      question: '압축 코일 스프링 소선 단면에서 왜 안쪽 섬유의 전단응력이 더 클까요?',
      thumbAt: 0.55,
      camera: { pos: [4.8, 2.2, 5.8], target: [0, 0.0, 0], fov: 35, span: 5.4 },
      hasCutaway: true,
      defaultCutaway: true,
      period: 7.5,
      rebuildOnParam: true,
      variants: [
        { id: 'tightC', initialExample: true, label: '작은 지수 C=4(내측 집중 큼)', presetParams: { defl: 0.7, C: 4 } },
        { id: 'stdC', initialExample: true, label: '표준 지수 C=10(완만)', presetParams: { defl: 0.7, C: 10 } }
      ],
      params: [
        { key: 'defl', label: '최대 변위비', min: 0.15, max: 1, step: 0.01, default: 0.6, unit: '' },
        { key: 'C', label: '스프링 지수 C', min: 4, max: 12, step: 0.5, default: 6, unit: '' }
      ],
      stages: [
        { at: 0.0, title: '1. 자유장에서 압축 시작', desc: '하중이 없을 때 소선의 전단응력은 0입니다. 압축하면서 비틀림과 직접전단이 함께 생깁니다.' },
        { at: 0.25, title: '2. 안쪽 전단 중첩', desc: '코일 안쪽에서 두 전단이 같은 방향으로 더해집니다. 지수 C가 작을수록 곡률의 영향이 큽니다.' },
        { at: 0.50, title: '3. 최대 압축 후 제하', desc: '하중을 풀면 내측 최대 전단응력도 0으로 돌아갑니다. 지수 C가 일정하므로 Wahl 계수는 변하지 않습니다.' }
      ],
      parts: [
        { id: 'seats', name: '상·하 가압판', role: '압축 하중 F 전달 및 스프링 안착' },
        { id: 'spring', name: '헬리컬 코일 스프링', role: '소선 비틀림 변형으로 탄성 에너지 저장' },
        { id: 'cutFace', name: '절개 소선 단면', role: '내측 전단 중첩 분포가 나타나는 단면' },
        { id: 'guide', name: '내부 가이드봉', role: '횡좌굴 방지를 위한 중심 지지' }
      ],
      mount(ctx) {
        const root = new T.Group();
        const c = calc(ctx.params, 1);
        const baseY = -1.75;
        const wireR = 0.10;
        const meanR = c.C * wireR;

        // Grounded floor baseplate beneath botSeat (width adapts to spring index C=4..12)
        root.add(makeBasePlate(Math.max(3.2, (meanR + 0.55) * 2.4), Math.max(2.6, (meanR + 0.55) * 2.2), 0.18, baseY - 0.18, 'seats'));

        // Lower seat resting flush on baseY (full ring per ISO 128 so coil start at a0=0.4 always seats solidly)
        const botSeat = CAD.tubeHollow(meanR + 0.34, 0.145, 0.22, 'die', {
          segs: 40, partId: 'seats'
        });
        botSeat.position.y = baseY + 0.11;
        root.add(botSeat);

        // Solid center guide pin (unsectioned per ISO 128 shaft/pin convention; guides bored upper seat)
        const guide = CAD.cyl(0.14, 0.14, 3.05, 'stock', {
          radialSegs: 24,
          partId: 'guide'
        });
        guide.position.y = baseY + 0.22 + 1.525;
        root.add(guide);

        // Top seat (moves vertically, bored with center guide hole; unsectioned so cutaway coil cap rests squarely)
        const topSeat = CAD.tubeHollow(meanR + 0.32, 0.165, 0.22, 'stock', {
          segs: 40, partId: 'seats'
        });
        root.add(topSeat);

        // Spring coil (scaled along Y for compression!)
        const freeH = 2.65;
        const springGrp = new T.Group();
        const spring = CAD.coilSpring({
          meanRadius: meanR, wireRadius: wireR, coils: 6,
          length: freeH, cutaway: !!ctx.cutaway, startAngle: 0.4, mat: 'tool', segs: 160, partId: 'spring'
        });
        springGrp.add(spring);
        root.add(springGrp);

        // Expose highlighted cross section & shear vector arrows near the top end of coil
        const endA = 0.4 + TAU * 6 - (ctx.cutaway ? Math.PI * 1.1 : 0);
        const endX = meanR * Math.cos(endA);
        const endZ = meanR * Math.sin(endA);
        const cutRing = new T.Mesh(
          new T.TorusGeometry(wireR + 0.02, 0.022, 8, 24),
          new T.MeshBasicMaterial({ color: 0xef4444 })
        );
        cutRing.userData.partId = 'cutFace';
        cutRing.userData.noCollision = true;
        const innerArr = CAD.arrow3D([0, 0, 0], [0, -0.5, 0], 0xef4444, { shaftR: 0.028, headR: 0.075 });
        const outerArr = CAD.arrow3D([0, 0, 0], [0, 0.3, 0], 0x38bdf8, { shaftR: 0.024, headR: 0.068 });
        const fArr = CAD.arrow3D([0, 2.2, 0], [0, 1.2, 0], 0xf97316, { shaftR: 0.055, headR: 0.14 });
        root.add(cutRing, innerArr, outerArr, fArr);

        function update(state) {
          const curDefl = c.defl * Math.sin(state.p * Math.PI);
          const curH = freeH * (1 - 0.36 * curDefl);
          const seatTop = baseY + 0.22;
          const sY = curH / freeH;
          const wY = wireR * sY + 0.002;
          springGrp.scale.y = sY;
          springGrp.position.y = seatTop + wY + curH * 0.5;
          topSeat.position.y = seatTop + curH + 2 * wY + 0.11;

          const topY = seatTop + curH + wY;
          CAD.updateArrow3D(fArr, [0, topY + wY + 0.24 + curDefl * 0.95, 0], [0, topY + wY + 0.24, 0]);

          cutRing.position.set(endX, topY, endZ);
          cutRing.rotation.y = -endA;
          const rUnitX = Math.cos(endA), rUnitZ = Math.sin(endA);
          const lenIn = curDefl * 0.55 * c.Kw;
          const lenOut = curDefl * 0.55 * (1 - 0.5 / c.C);
          CAD.updateArrow3D(innerArr,
            [endX - rUnitX * (wireR * 0.95), topY, endZ - rUnitZ * (wireR * 0.95)],
            [endX - rUnitX * (wireR * 0.95), topY - lenIn, endZ - rUnitZ * (wireR * 0.95)]);
          CAD.updateArrow3D(outerArr,
            [endX + rUnitX * (wireR * 0.95), topY, endZ + rUnitZ * (wireR * 0.95)],
            [endX + rUnitX * (wireR * 0.95), topY + lenOut, endZ + rUnitZ * (wireR * 0.95)]);
        }

        return {
          root,
          update,
          anchors(state) {
            const curH = freeH * (1 - 0.36 * c.defl * Math.sin(state.p * Math.PI));
            const topY = baseY + 0.22 + curH;
            return {
              seats: [meanR + 0.1, topY + 0.12, 0.2],
              spring: [-meanR, baseY + 0.22 + curH * 0.45, 0.0],
              cutFace: [endX, topY, endZ],
              guide: [0, baseY + 0.9, 0]
            };
          }
        };
      },
      readout(state) {
        const c = calc(state.params, Math.sin(state.p * Math.PI));
        return [
          ['스프링지수 C', fmt(c.C, 1)],
          ['Wahl K_w', fmt(c.Kw, 3)],
          ['전단만 K_s', fmt(c.Ks, 3)],
          ['최대τ (내측)', `${fmt(c.tauMax, 0)} MPa`],
          ['강성 k', `${fmt(c.k, 1)} N/mm`]
        ];
      },
      render2D(state) {
        const c = calc(state.params, Math.sin(state.p * Math.PI));
        let out = '';

        // Left: wire cross-section shear superposition
        const cx = 102, cy = 128, r = 38;
        out += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="rgba(245,158,11,0.14)" stroke="#f59e0b" stroke-width="1.8"/>`;
        out += `<text x="${cx - r - 20}" y="${cy + 3}" fill="#fca5a5" font-size="9.5" font-weight="700">내측</text>`;
        out += `<text x="${cx + r + 5}" y="${cy + 3}" fill="#38bdf8" font-size="9.5" font-weight="700">외측</text>`;
        out += `<line x1="${cx - r - 2}" y1="${cy}" x2="${cx + r + 2}" y2="${cy}" stroke="#475569" stroke-dasharray="3 2"/>`;

        // Torsional linear shear arrows (down inside, up outside)
        const torMax = 52 * c.defl;
        const dirH = torMax * (0.5 / c.C);
        const curvBoost = torMax * (c.Kw - c.Ks);
        // Combined arrows: inner side (down = +y), outer side (up = -y)
        out += S.arrow(cx - r + 4, cy, cx - r + 4, cy + torMax + dirH + curvBoost, '#ef4444', 2.6, 'τmax', [-20, 4]);
        out += S.arrow(cx - r * 0.5, cy, cx - r * 0.5, cy + torMax * 0.5 + dirH, '#f97316', 1.8);
        out += S.arrow(cx, cy, cx, cy + dirH, '#2dd4bf', 1.8);
        out += S.arrow(cx + r * 0.5, cy, cx + r * 0.5, cy - torMax * 0.5 + dirH, '#38bdf8', 1.8);
        out += S.arrow(cx + r - 4, cy, cx + r - 4, cy - torMax + dirH, '#38bdf8', 2.0, 'τmin', [18, 0]);
        out += `<text x="${cx}" y="68" text-anchor="middle" fill="#cbd5e1" font-size="10">비틀림 + 직접전단 + 곡률</text>`;

        // Right: Kw(C) vs Ks(C) curve
        const ax = { x: 224, y: 58, w: 168, h: 132 };
        out += S.axes({
          x: ax.x, y: ax.y, w: ax.w, h: ax.h,
          xLabel: '지수 C=D/d', yLabel: '응력보정계수',
          xTicks: [[0, '3'], [0.27, '6'], [0.64, '10'], [1, '14']],
          yTicks: [[0, '1.0'], [0.5, '1.35'], [1, '1.7']]
        });
        const kPts = [], sPts = [];
        for (let Cval = 3; Cval <= 14; Cval += 0.35) {
          const kw = (4 * Cval - 1) / (4 * Cval - 4) + 0.615 / Cval;
          const ks = 1 + 0.5 / Cval;
          const x = ax.x + ((Cval - 3) / 11) * ax.w;
          kPts.push([x, ax.y + ax.h - clamp((kw - 1) / 0.7, 0, 1) * ax.h]);
          sPts.push([x, ax.y + ax.h - clamp((ks - 1) / 0.7, 0, 1) * ax.h]);
        }
        out += S.polyline(kPts, '#ef4444', 2.3);
        out += S.polyline(sPts, '#38bdf8', 1.8, '4 3');
        const curX = ax.x + ((c.C - 3) / 11) * ax.w;
        const curY = ax.y + ax.h - clamp((c.Kw - 1) / 0.7, 0, 1) * ax.h;
        out += `<circle cx="${curX.toFixed(1)}" cy="${curY.toFixed(1)}" r="4.8" fill="#f59e0b" stroke="#0b1520" stroke-width="1.4"/>`;
        out += `<text x="${ax.x + 98}" y="${ax.y + 38}" fill="#ef4444" font-size="9.5" font-weight="700">K_w (Wahl)</text>`;
        out += `<text x="${ax.x + 98}" y="${ax.y + 72}" fill="#38bdf8" font-size="9.5" font-weight="700">K_s (직접전단)</text>`;

        out += S.badge(210, 248, `K_w = ${fmt(c.Kw, 3)}  (안쪽 집중이 K_s 대비 +${fmt((c.Kw / c.Ks - 1) * 100, 1)}%)`, '#fca5a5', 'middle');
        return S.wrap(out, '소선 단면 전단 중첩 & Wahl 곡률계수', `C=${fmt(c.C, 1)}`);
      },
      annotations(state, stageInfo) {
        const p = state.p ?? state.progress ?? 0;
        const curDefl = Math.sin(p * Math.PI);
        const c = calc(state.params, curDefl);
        const baseY = -1.75;
        const wireR = 0.10;
        const meanR = c.C * wireR;
        const freeH = 2.65;
        const curH = freeH * (1 - 0.36 * c.defl);
        const topY = baseY + 0.22 + curH;
        const endA = 0.4 + TAU * 6 - (state.cutaway ? Math.PI * 1.1 : 0);
        const endX = meanR * Math.cos(endA), endZ = meanR * Math.sin(endA);
        const rx = Math.cos(endA), rz = Math.sin(endA);
        const idx = stageInfo?.index ?? (p < 0.25 ? 0 : p < 0.50 ? 1 : 2);
        if (idx === 0) {
          return [
            { kind: 'dim', from: [-meanR, baseY + 0.22 + curH * 0.5, 0], to: [meanR, baseY + 0.22 + curH * 0.5, 0], offset: 20, label: `C = D/d = ${fmt(c.C, 1)}`, color: '#38bdf8' },
            { kind: 'vector', from: [0, topY + 0.95, 0], to: [0, topY + 0.32, 0], label: `하중 F = ${fmt(c.F, 0)} N`, color: '#f97316' }
          ];
        }
        if (idx === 1) {
          return [
            { kind: 'vector', from: [endX - rx * wireR, topY, endZ - rz * wireR], to: [endX - rx * wireR, topY - 0.64, endZ - rz * wireR], label: '내측 τ_max 집중', color: '#ef4444' },
            { kind: 'pin', at: [endX, topY, endZ], label: `Wahl K_w = ${fmt(c.Kw, 3)}`, color: '#f59e0b' }
          ];
        }
        return [
          { kind: 'datum', baseFrom: [-meanR - 0.45, baseY + 0.22 + freeH, 0], baseTo: [meanR + 0.45, baseY + 0.22 + freeH, 0], basePt: [0, baseY + 0.22 + freeH, 0], currPt: [0, topY, 0], label: `변위 ${fmt(c.strokeMm, 1)} mm`, color: '#2dd4bf' },
          { kind: 'pin', at: [endX - rx * wireR, topY, endZ - rz * wireR], label: `τ_max ${fmt(c.tauMax, 0)} MPa`, color: '#ef4444' }
        ];
      },
      info: {
        mechanism: '코일 스프링에 압축 하중 F가 걸리면 소선 단면에는 토크로 인한 비틀림 전단과 힘으로 인한 직접 전단이 겹칩니다. 코일 안쪽 섬유에서는 두 전단이 같은 방향으로 더해지고, 휘어진 소선 기하(곡률 효과)까지 작용하므로 Wahl 계수 K_w = (4C−1)/(4C−4) + 0.615/C를 곱해 최대 응력을 계산합니다.',
        pitfall: '스프링 지수 C = D/d가 4보다 작아지면 내측 응력 집중이 폭증하고 성형도 어려워집니다. 일반적으로 C = 4~12 범위(선호 범위 6~10)로 설계합니다.',
        checkQ: '스프링 지수 C를 4에서 10으로 늘리면 Wahl 계수 K_w는 얼마나 작아질까요?',
        checkA: 'C = 4일 때 K_w = 1.404, C = 10일 때 K_w = 1.145로 약 18.4% 감소합니다.',
        assumptions: '소선 직경 d = 8 mm, 유효권수 N_a = 6, 전단탄성계수 G = 79 GPa인 원형 단면 압축 스프링 모델입니다. 변위비 1은 45 mm이고, 화면의 축방향 변형과 화살표는 경향을 보여 줍니다.',
        refs: [
          ['Coil spring Wahl factor 개요', 'https://en.wikipedia.org/wiki/Coil_spring']
        ]
      }
    });
  })();

  /* =========================================================================
   * 6. rolling-bearing-contact — 구름베어링 접촉각과 DB·DF 조립
   * ========================================================================= */
  (function () {
    function calc(params, variantId) {
      const alphaDeg = variantId === 'dgb'
        ? clamp(Number(params.alpha !== undefined ? params.alpha : 0), 0, 15)
        : clamp(Number(params.alpha !== undefined ? params.alpha : 20), 0, 35);
      const faFr = clamp(Number(params.faFr !== undefined ? params.faFr : 0.5), 0, 1.2);
      const alpha = alphaDeg * DEG;
      const Fr = 10; // kN
      const Fa = Fr * faFr;
      const rm = 42; // mm
      const B = 60; // mm spacing between bearing centers
      const a = rm * Math.tan(alpha);
      const lDB = B + 2 * a;
      const lDF = B - 2 * a;
      const eLim = Math.max(0.18, 1.5 * Math.tan(alpha));
      const axialDom = faFr > eLim;
      return { alphaDeg, alpha, faFr, Fr, Fa, rm, B, a, lDB, lDF, eLim, axialDom };
    }

    window.registerScene({
      id: 'rolling-bearing-contact',
      title: '구름베어링 접촉각과 배면(DB)·정면(DF) 조립',
      enTitle: 'Rolling Bearing Contact Angle, DB vs DF Mounting',
      pillar: '기계요소·전동',
      courses: ['기계요소설계'],
      unit: '9장 · 구름베어링',
      question: '같은 테이퍼 롤러 베어링 한 쌍을 배면(DB)으로 조립하면 왜 모멘트 지지력이 훨씬 커질까요?',
      thumbAt: 0.3,
      camera: { pos: [4.8, 2.5, 5.8], target: [0, 0, 0], fov: 35, span: 5.5 },
      hasCutaway: true,
      period: 8.0,
      rebuildOnParam: true,
      variants: [
        { id: 'dgb', label: '깊은홈 볼 · 단열', paramLimits: { alpha: [0, 15] }, presetParams: { alpha: 0, faFr: 0.25 } },
        { id: 'taperDB', label: '테이퍼 롤러 배면(DB) 쌍', presetParams: { alpha: 20, faFr: 0.65 } }
      ],
      params: [
        { key: 'alpha', label: '접촉각 α', min: 0, max: 35, step: 1, default: 20, unit: '°' },
        { key: 'faFr', label: '추력비 F_a/F_r', min: 0, max: 1.2, step: 0.05, default: 0.5, unit: '' }
      ],
      stages: [
        { at: 0.0, title: '1. 접촉선 형성', desc: '전동체와 궤도면 사이 법선력이 접촉각 α 방향으로 기울어 반경·축 방향 하중을 동시에 분담합니다.' },
        { at: 0.4, title: '2. 작용원추 교차점', desc: '3D는 단열 볼 또는 배면 롤러 쌍입니다. 도해는 같은 접촉각으로 한 쌍을 조립할 때의 배면과 정면 스팬을 비교합니다.' },
        { at: 0.75, title: '3. 추력비 비교', desc: '막대는 외력비 F_a/F_r을 예시 경계 e와 비교합니다. 위 벡터는 전동체 한 개의 접촉력 분해입니다.' }
      ],
      parts: [
        { id: 'shaft', name: '회전축', role: '내륜과 함께 회전하며 하중 전달' },
        { id: 'inner', name: '내륜(Inner Race)', role: '전동체를 지지하는 내측 궤도륜' },
        { id: 'outer', name: '외륜(Outer Race)', role: '하우징에 고정되는 외측 궤도륜' },
        { id: 'roller', name: '전동체(볼/롤러)', role: '접촉각 α 방향으로 법선력 전달' },
        { id: 'coneLine', name: '작용선(접촉 원추)', role: 'DB/DF 유효 지지 스팬을 결정하는 선' }
      ],
      mount(ctx) {
        const root = new T.Group();
        const c = calc(ctx.params, ctx.variantId);
        const halfLen = ctx.cutaway ? Math.PI : TAU;
        const pStart = Math.PI * 0.5;
        const isDB = ctx.variantId === 'taperDB';

        const shaft = CAD.cyl(0.55, 0.55, isDB ? 3.8 : 2.6, 'steelLight', { radialSegs: 36, axis: 'x', partId: 'shaft' });
        root.add(shaft);

        const cageGrps = [];
        function addBearingUnit(xPos, sign) {
          // Outer race half cutaway
          const outer = CAD.tubeHollow(1.42, 1.18, 0.72, 'die', {
            segs: 40, phiStart: pStart, phiLength: halfLen, axis: 'x', partId: 'outer'
          });
          outer.position.x = xPos;
          // Inner race half cutaway
          const inner = CAD.tubeHollow(0.84, 0.56, 0.72, 'stock', {
            segs: 40, phiStart: pStart, phiLength: halfLen, axis: 'x', partId: 'inner'
          });
          inner.position.x = xPos;
          root.add(outer, inner);

          const cage = new T.Group();
          cage.position.x = xPos;
          const nEl = isDB ? 12 : 10;
          const rMid = 1.01;
          for (let i = 0; i < nEl; i++) {
            const a = (i * TAU) / nEl;
            const holder = new T.Group();
            holder.rotation.x = a;
            let el;
            if (isDB) {
              el = CAD.cyl(0.115, 0.145, 0.44, 'tool', { radialSegs: 16, axis: 'x', partId: 'roller' });
              el.position.set(0, rMid, 0);
              el.rotation.z += sign * c.alpha;
            } else {
              el = new T.Mesh(new T.SphereGeometry(0.165, 16, 12), CAD.mat.tool);
              el.position.set(0, rMid, 0);
              el.userData.partId = 'roller';
            }
            holder.add(el);
            cage.add(holder);
          }
          root.add(cage);
          cageGrps.push(cage);

          // Action line at top and bottom of section
          const xAxis = xPos + sign * rMid * Math.tan(c.alpha);
          const lineTop = makeLine([[xPos, rMid, 0], [xAxis, 0, 0]], 0x2dd4bf, true);
          const lineBot = makeLine([[xPos, -rMid, 0], [xAxis, 0, 0]], 0x2dd4bf, true);
          lineTop.userData.partId = 'coneLine';
          lineBot.userData.partId = 'coneLine';
          root.add(lineTop, lineBot);
        }

        if (isDB) {
          addBearingUnit(-0.82, -1);
          addBearingUnit(0.82, 1);
          // Spacer collar between inner races
          const sp = CAD.tubeHollow(0.76, 0.56, 0.92, 'brass', { segs: 28, axis: 'x', partId: 'inner' });
          root.add(sp);
        } else {
          addBearingUnit(0, 1);
        }

        // Load arrows
        const frArr = CAD.arrow3D([0, 2.25, 0], [0, 1.46, 0], 0xf97316, { shaftR: 0.05, headR: 0.13 });
        const faArr = CAD.arrow3D([isDB ? 2.1 : 1.5, 0, 0], [isDB ? 1.25 : 0.6, 0, 0], 0xef4444, { shaftR: 0.045, headR: 0.12 });
        root.add(frArr, faArr);

        function update(state) {
          const rot = state.p * TAU;
          cageGrps.forEach(cg => { cg.rotation.x = rot * 0.42; });
          const frL = 0.72;
          CAD.updateArrow3D(frArr, [0, 1.45 + frL, 0], [0, 1.44, 0]);
          const faL = clamp(c.faFr * 0.78, 0, 0.95);
          if (faL > 0.03) {
            faArr.visible = true;
            const x0 = isDB ? 1.94 : 1.34;
            CAD.updateArrow3D(faArr, [x0 + faL, 0, 0], [x0, 0, 0]);
          } else {
            faArr.visible = false;
          }
        }

        return {
          root,
          update,
          anchors() {
            return {
              shaft: [isDB ? -1.65 : -1.05, 0.55, 0],
              inner: [isDB ? -0.82 : 0, 0.72, 0.3],
              outer: [isDB ? 0.82 : 0, 1.32, 0.3],
              roller: [isDB ? 0.82 : 0, -1.01, 0.2],
              coneLine: [(isDB ? 0.82 : 0) + 0.25 * Math.tan(c.alpha), 0.76, 0]
            };
          }
        };
      },
      readout(state) {
        const c = calc(state.params, state.variantId);
        return [
          ['접촉각 α', `${fmt(c.alphaDeg, 0)}°`],
          ['추력비 F_a/F_r', fmt(c.faFr, 2)],
          ['한계비 e', fmt(c.eLim, 2)],
          ['DB 스팬', `${fmt(c.lDB, 0)} mm`],
          ['DF 스팬', `${fmt(c.lDF, 0)} mm`]
        ];
      },
      render2D(state) {
        const c = calc(state.params, state.variantId);
        let out = '';

        // Left top: DB vs DF span visual
        const yDB = 84, yDF = 172, xC = 128;
        const halfB = 28;
        const ext = 2 * halfB * c.a / c.B;

        // DB schematic
        out += `<text x="20" y="54" fill="#4ade80" font-size="10.5" font-weight="700">배면(DB) · 두 열의 지지 간격</text>`;
        out += `<line x1="20" y1="${yDB}" x2="236" y2="${yDB}" stroke="#475569" stroke-dasharray="4 3"/>`;
        out += `<rect x="${xC - halfB - 10}" y="${yDB - 26}" width="20" height="52" fill="rgba(56,189,248,0.16)" stroke="#38bdf8"/>`;
        out += `<rect x="${xC + halfB - 10}" y="${yDB - 26}" width="20" height="52" fill="rgba(56,189,248,0.16)" stroke="#38bdf8"/>`;
        out += `<line x1="${xC - halfB}" y1="${yDB - 18}" x2="${xC - halfB - ext}" y2="${yDB}" stroke="#4ade80" stroke-width="1.6"/>`;
        out += `<line x1="${xC + halfB}" y1="${yDB - 18}" x2="${xC + halfB + ext}" y2="${yDB}" stroke="#4ade80" stroke-width="1.6"/>`;
        out += `<circle cx="${(xC - halfB - ext).toFixed(1)}" cy="${yDB}" r="3" fill="#4ade80"/>`;
        out += `<circle cx="${(xC + halfB + ext).toFixed(1)}" cy="${yDB}" r="3" fill="#4ade80"/>`;
        out += S.badge(xC, yDB + 41, `L_DB = ${fmt(c.lDB, 1)} mm`, '#4ade80');

        // DF schematic
        const inExt = ext;
        out += `<text x="20" y="142" fill="#f59e0b" font-size="10.5" font-weight="700">정면(DF) · 두 열의 지지 간격</text>`;
        out += `<line x1="20" y1="${yDF}" x2="236" y2="${yDF}" stroke="#475569" stroke-dasharray="4 3"/>`;
        out += `<rect x="${xC - halfB - 10}" y="${yDF - 26}" width="20" height="52" fill="rgba(245,158,11,0.14)" stroke="#f59e0b"/>`;
        out += `<rect x="${xC + halfB - 10}" y="${yDF - 26}" width="20" height="52" fill="rgba(245,158,11,0.14)" stroke="#f59e0b"/>`;
        out += `<line x1="${xC - halfB}" y1="${yDF - 18}" x2="${xC - halfB + inExt}" y2="${yDF}" stroke="#f59e0b" stroke-width="1.6"/>`;
        out += `<line x1="${xC + halfB}" y1="${yDF - 18}" x2="${xC + halfB - inExt}" y2="${yDF}" stroke="#f59e0b" stroke-width="1.6"/>`;
        out += `<circle cx="${(xC - halfB + inExt).toFixed(1)}" cy="${yDF}" r="3" fill="#f59e0b"/>`;
        out += `<circle cx="${(xC + halfB - inExt).toFixed(1)}" cy="${yDF}" r="3" fill="#f59e0b"/>`;
        out += S.badge(xC, yDF + 41, `L_DF = ${fmt(c.lDF, 1)} mm`, '#f59e0b');

        // Right: contact normal force decomposition
        const fx = 290, fy = 88;
        out += S.badge(320, 52, '전동체 접촉력', '#e2effa');
        out += `<circle cx="${fx}" cy="${fy}" r="22" fill="rgba(245,158,11,0.18)" stroke="#f59e0b" stroke-width="1.5"/>`;
        const fnLen = 64;
        const frEndY = fy + fnLen * Math.cos(c.alpha);
        const faEndX = fx + fnLen * Math.sin(c.alpha);
        out += S.arrow(fx, fy, fx, frEndY, '#38bdf8', 2.0, 'Nr', [-16, 8]);
        if (Math.sin(c.alpha) > 0.08) {
          out += S.arrow(fx, frEndY, faEndX, frEndY, '#ef4444', 2.0, 'Na', [0, 16]);
        }
        out += S.arrow(fx, fy, faEndX, frEndY, '#2dd4bf', 2.4, 'N', [18, 0]);

        // Ratio bar
        const bx = 256, by = 204, bw = 136;
        out += `<rect x="${bx}" y="${by}" width="${bw}" height="12" rx="4" fill="#1e293b" stroke="#475569"/>`;
        out += `<rect x="${bx}" y="${by}" width="${(clamp(c.faFr / 1.2, 0, 1) * bw).toFixed(1)}" height="12" rx="4" fill="${c.axialDom ? '#ef4444' : '#2dd4bf'}"/>`;
        const ex = bx + clamp(c.eLim / 1.2, 0, 1) * bw;
        out += `<line x1="${ex.toFixed(1)}" y1="${by - 3}" x2="${ex.toFixed(1)}" y2="${by + 15}" stroke="#f59e0b" stroke-width="2"/>`;
        out += `<text x="${bx}" y="${by - 6}" fill="#cbd5e1" font-size="9.5">외력비 ${fmt(c.faFr, 2)} · 예시 e=${fmt(c.eLim, 2)}</text>`;

        out += S.badge(210, 248, c.axialDom ? 'F_a/F_r > e · 축하중을 함께 검토' : 'F_a/F_r ≤ e · 반경하중 기준', c.axialDom ? '#fca5a5' : '#4ade80', 'middle');
        return S.wrap(out, '접촉 법선력 분해 & DB·DF 스팬 비교', `α=${fmt(c.alphaDeg, 0)}°`);
      },
      annotations(state, stageInfo) {
        const p = state.p ?? state.progress ?? 0;
        const c = calc(state.params, state.variantId);
        const isDB = state.variantId === 'taperDB';
        const rm = 1.01;
        const offset = isDB ? rm * c.B / (2 * c.rm) : 0;
        const xa = offset + rm * Math.tan(c.alpha);
        const idx = stageInfo?.index ?? (p < 0.4 ? 0 : p < 0.75 ? 1 : 2);
        if (idx === 0) {
          return [
            { kind: 'vector', from: [0, 2.2, 0], to: [0, 1.46, 0], label: '반경하중 F_r', color: '#f97316' },
            { kind: 'dim', from: [offset, rm, 0], to: [xa, 0, 0], offset: 18, label: `접촉각 α = ${fmt(c.alphaDeg, 0)}°`, color: '#2dd4bf' }
          ];
        }
        if (idx === 1) {
          return [
            { kind: 'dim', from: isDB ? [-xa, 0, 0] : [0, -rm, 0], to: isDB ? [xa, 0, 0] : [0, rm, 0], offset: 22, label: isDB ? `DB 스팬 ${fmt(c.lDB, 0)} mm` : '피치 지름 2r_m', color: '#4ade80' },
            { kind: 'datum', baseFrom: [isDB ? -1.8 : -1.2, 0, 0], baseTo: [isDB ? 1.8 : 1.2, 0, 0], label: isDB ? '작용선 교차축' : '회전축 중심선', color: '#38bdf8' }
          ];
        }
        return [
          { kind: 'vector', from: [isDB ? 2.55 : 1.95, 0, 0], to: [isDB ? 1.94 : 1.34, 0, 0], label: `F_a/F_r = ${fmt(c.faFr, 2)}`, color: '#ef4444' },
          { kind: 'pin', at: [offset, rm, 0.2], label: c.axialDom ? '축하중 병행 검토' : '반경하중 지배', color: c.axialDom ? '#ef4444' : '#4ade80' }
        ];
      },
      info: {
        mechanism: '구름베어링의 접촉각 α가 0°이면 반경방향 하중(F_r)이 주가 되지만, 접촉각이 커질수록 축방향 추력(F_a) 지지 능력이 증가합니다. 한 쌍의 베어링을 배면(DB)으로 조합하면 접촉 법선들이 축 위 바깥쪽에서 만나 유효 지지 스팬 L_DB가 넓어져 굽힘 모멘트 강성이 탁월해집니다.',
        pitfall: '정면(DF) 조합은 열팽창으로 축이 늘어날 때 틈새 관리와 축 정렬 오차 허용엔 유리하지만, 지지 스팬 L_DF가 좁아져 캔틸레버 하중·모멘트가 걸리는 축에서는 수명이 크게 줄어듭니다.',
        checkQ: '접촉각 α = 20°, 베어링 중심 간격 B = 60 mm, 평균 궤도반경 r_m = 42 mm일 때 DB와 DF의 유효 스팬 차이는 얼마일까요?',
        checkA: '오프셋 a = r_m·tan 20° ≈ 15.3 mm이므로 L_DB = 60 + 30.6 = 90.6 mm, L_DF = 60 - 30.6 = 29.4 mm로 약 3배 차이가 납니다.',
        assumptions: '지지 간격은 두 열의 중심 거리 60 mm와 궤도반경 42 mm로 계산합니다. 3D 치수는 개략적이며 e = max(0.18, 1.5 tan α)는 비교용 예시입니다. 실제 정격 하중 및 수명 L_10 계산은 카탈로그의 X, Y 계수를 사용합니다.',
        refs: [
          ['Tapered roller bearing 조립', 'https://en.wikipedia.org/wiki/Tapered_roller_bearing']
        ]
      }
    });
  })();

  /* =========================================================================
   * 7. involute-gear-mesh — 인볼류트 스퍼기어 맞물림·작용선과 언더컷 간섭
   * ========================================================================= */
  (function () {
    function calc(params) {
      const phiDeg = clamp(Number(params.phi !== undefined ? params.phi : 20), 14.5, 25);
      const zp = Math.round(clamp(Number(params.zp !== undefined ? params.zp : 18), 10, 24));
      const zg = 26;
      const modReal = 4; // mm
      const phi = phiDeg * DEG;
      const rp1 = (modReal * zp) / 2;
      const rp2 = (modReal * zg) / 2;
      const rb1 = rp1 * Math.cos(phi);
      const rb2 = rp2 * Math.cos(phi);
      const ro1 = rp1 + modReal;
      const ro2 = rp2 + modReal;
      const cd = rp1 + rp2;
      const pb = Math.PI * modReal * Math.cos(phi);
      const ga = Math.sqrt(Math.max(0, ro2 * ro2 - rb2 * rb2)) - rp2 * Math.sin(phi);
      const gr = Math.sqrt(Math.max(0, ro1 * ro1 - rb1 * rb1)) - rp1 * Math.sin(phi);
      const eps = (ga + gr) / Math.max(1e-5, pb);
      const nMinRack = Math.ceil(2 / (Math.sin(phi) * Math.sin(phi)));
      const t1Dist = rp1 * Math.sin(phi);
      const undercut = ga > t1Dist;
      return { phiDeg, phi, zp, zg, modReal, rp1, rp2, rb1, rb2, ro1, ro2, cd, pb, ga, gr, eps, nMinRack, t1Dist, undercut };
    }

    window.registerScene({
      id: 'involute-gear-mesh',
      title: '인볼류트 스퍼기어 맞물림·작용선과 언더컷 간섭',
      enTitle: 'Involute Spur Gear Mesh, Line of Action & Undercut',
      pillar: '기계요소·전동',
      courses: ['기계요소설계'],
      unit: '10장 · 기어 일반',
      question: '왜 인볼류트 기어는 중심 거리가 조금 변해도 일정한 각속도비를 유지할 수 있을까요?',
      thumbAt: 0.2,
      camera: { pos: [0.4, 1.4, 7.6], target: [0, 0, 0], fov: 36, span: 6.2 },
      hasCutaway: false,
      period: 8.5,
      rebuildOnParam: true,
      variants: [
        { id: 'std20', initialExample: true, label: '20° · 18치', presetParams: { phi: 20, zp: 18 } },
        { id: 'undercut14', initialExample: true, label: '14.5° · 10치', presetParams: { phi: 14.5, zp: 10 } }
      ],
      params: [
        { key: 'phi', label: '압력각 φ', min: 14.5, max: 25, step: 0.5, default: 20, unit: '°' },
        { key: 'zp', label: '피니언 잇수 Z_p', min: 10, max: 24, step: 1, default: 18, unit: '치' }
      ],
      stages: [
        { at: 0.0, title: '1. 접근점 접촉', desc: '피동기어 이끝이 작용선과 만나는 지점에서 맞물림이 시작됩니다.' },
        { at: 0.4, title: '2. 피치점 P 통과', desc: '접촉점이 피치점 P를 지날 때 순수 구름 접촉만 일어나 미끄럼 속도가 0이 됩니다.' },
        { at: 0.75, title: '3. 이탈·언더컷 판별', desc: '접근 길이가 접점 T_1을 넘으면 간섭이 발생합니다. 랙 공구가 이뿌리를 깎아 내는 언더컷은 별도 기준으로 확인합니다.' }
      ],
      stageAt(state) {
        const c = calc(state.params);
        const approach = Math.min(c.ga, c.t1Dist);
        const s = lerp(-approach, c.gr, state.p);
        const title = Math.abs(s) < 0.05 ? '피치점 P 통과' : s < 0 ? '피치점으로 접근' : '피치점에서 이탈';
        return { title, desc: `한 쌍의 접촉점을 추적합니다. 피치점 P까지의 거리는 ${fmt(Math.abs(s), 2)} mm입니다. ${c.undercut ? '간섭 구간은 T_1에서 잘라 표시합니다.' : 'P에서만 미끄럼 속도가 0입니다.'}` };
      },
      parts: [
        { id: 'pinion', name: '피니언(Z_p)', role: '구동측 소기어 · 간섭 취약' },
        { id: 'gear', name: '대기어(Z_g=26)', role: '피동측 기어 · 중심거리 m(Z_p+Z_g)/2' },
        { id: 'loa', name: '작용선(공통 내접선)', role: '접촉점이 일정 압력각 φ로 이동하는 직선' },
        { id: 'contact', name: '접촉점 C', role: '접근↔피치점↔이탈로 이동하는 하중 전달점' }
      ],
      mount(ctx) {
        const root = new T.Group();
        const c = calc(ctx.params);
        const mod3 = 0.14;
        const rp1 = (mod3 * c.zp) / 2;
        const rp2 = (mod3 * c.zg) / 2;
        const rb1 = rp1 * Math.cos(c.phi);
        const rb2 = rp2 * Math.cos(c.phi);
        const cd3 = rp1 + rp2;
        const x1 = -cd3 / 2, x2 = cd3 / 2;

        // Asymmetric backing frame plate sized to enclose both g1 and g2 outer radii + grounded baseplate
        const ro1 = rp1 + mod3, ro2 = rp2 + mod3;
        const leftEdge = x1 - ro1 - 0.32, rightEdge = x2 + ro2 + 0.32;
        const plateW = rightEdge - leftEdge;
        const plateCX = (leftEdge + rightEdge) * 0.5;
        const plateH = Math.max(ro1, ro2) * 2 + 0.68;
        const plate = CAD.box(plateW, plateH, 0.22, 'dark', { bevel: 0.04 });
        plate.position.set(plateCX, 0, -0.58);
        root.add(plate);
        const footPlate = CAD.box(plateW + 0.36, 0.20, 1.65, 'dark', { bevel: 0.03 });
        footPlate.position.set(plateCX, -plateH * 0.5 - 0.10, -0.32);
        root.add(footPlate);

        const g1 = CAD.spurOrHelicalGear({
          teeth: c.zp, module: mod3, pressureAngleDeg: c.phiDeg,
          faceWidth: 0.56, mat: c.undercut ? 'danger' : 'tool', boreRadius: rp1 * 0.28, partId: 'pinion'
        });
        g1.position.set(x1, 0, 0);
        const g2 = CAD.spurOrHelicalGear({
          teeth: c.zg, module: mod3, pressureAngleDeg: c.phiDeg,
          faceWidth: 0.56, mat: 'machined', boreRadius: rp2 * 0.28, partId: 'gear'
        });
        g2.position.set(x2, 0, 0);
        root.add(g1, g2);

        // Shafts seated flush against rear backing plate (z = -0.47) with clear bore tolerances
        const s1 = CAD.cyl(rp1 * 0.238, rp1 * 0.238, 0.84, 'steelLight', { axis: 'z', radialSegs: 24 });
        s1.position.set(x1, 0, -0.05);
        const s2 = CAD.cyl(rp2 * 0.238, rp2 * 0.238, 0.84, 'steelLight', { axis: 'z', radialSegs: 24 });
        s2.position.set(x2, 0, -0.05);
        const b1 = CAD.tubeHollow(rp1 * 0.36, rp1 * 0.24, 0.185, 'die', { axis: 'z', segs: 28 });
        b1.position.set(x1, 0, -0.377);
        const b2 = CAD.tubeHollow(rp2 * 0.36, rp2 * 0.24, 0.185, 'die', { axis: 'z', segs: 28 });
        b2.position.set(x2, 0, -0.377);
        root.add(s1, s2, b1, b2);

        // Base & pitch circle overlays on front face
        const zf = 0.31;
        root.add(
          (() => { const r = makeCircleRing(rp1, 0.014, 0xf59e0b, zf); r.position.x = x1; r.userData.noCollision = true; return r; })(),
          (() => { const r = makeCircleRing(rp2, 0.014, 0x2dd4bf, zf); r.position.x = x2; r.userData.noCollision = true; return r; })(),
          (() => { const r = makeCircleRing(rb1, 0.011, 0x94a3b8, zf); r.position.x = x1; r.userData.noCollision = true; return r; })(),
          (() => { const r = makeCircleRing(rb2, 0.011, 0x94a3b8, zf); r.position.x = x2; r.userData.noCollision = true; return r; })()
        );

        // Common internal tangent line of action through pitch point P
        const pxP = x1 + rp1;
        const ux = Math.sin(c.phi), uy = Math.cos(c.phi);
        const sT1 = -rp1 * Math.sin(c.phi);
        const sT2 = rp2 * Math.sin(c.phi);
        const loa = makeLine([
          [pxP + ux * sT1, uy * sT1, zf + 0.02],
          [pxP + ux * sT2, uy * sT2, zf + 0.02]
        ], 0x38bdf8, false);
        loa.userData.partId = 'loa';
        root.add(loa);

        const cDot = new T.Mesh(
          new T.SphereGeometry(0.085, 16, 14),
          new T.MeshBasicMaterial({ color: c.undercut ? 0xef4444 : 0x4ade80 })
        );
        cDot.userData.partId = 'contact';
        root.add(cDot);

        const phase2 = gearPhaseOffset(c.zg);
        const ga3 = c.ga * (mod3 / c.modReal);
        const gr3 = c.gr * (mod3 / c.modReal);

        function update(state) {
          // Follow one tooth pair across the usable path at the base-circle rolling speed.
          const start = -Math.min(ga3, rp1 * Math.sin(c.phi));
          const sPos = lerp(start, gr3, state.p);
          const th1 = sPos / rb1 - Math.PI / (2 * c.zp);
          g1.rotation.z = th1;
          g2.rotation.z = -th1 * (c.zp / c.zg) + phase2;
          cDot.position.set(pxP + ux * sPos, uy * sPos, zf + 0.03);
        }

        return {
          root,
          update,
          anchors() {
            return {
              pinion: [x1, rp1 * 0.72, 0.3],
              gear: [x2, rp2 * 0.72, 0.3],
              loa: [pxP + ux * sT2 * 0.6, uy * sT2 * 0.6, zf + 0.05],
              contact: [cDot.position.x, cDot.position.y, cDot.position.z]
            };
          }
        };
      },
      readout(state) {
        const c = calc(state.params);
        return [
          ['중심거리 a', `${fmt(c.cd, 1)} mm`],
          ['이론 물림률 ε', fmt(c.eps, 2)],
          ['랙 N_min', `${c.nMinRack}치`],
          ['판정', c.undercut ? '맞물림 간섭 · 랙 언더컷 위험' : '정상 맞물림'],
          ['랙 가공', c.zp < c.nMinRack ? '언더컷 위험' : '최소 잇수 충족']
        ];
      },
      render2D(state) {
        const c = calc(state.params);
        const sc = Math.min(1.65, 178 / (c.cd + c.modReal * 6));
        const x1 = 210 - (c.cd * sc) / 2;
        const x2 = 210 + (c.cd * sc) / 2;
        const cy = 132;
        const rp1 = c.rp1 * sc, rp2 = c.rp2 * sc;
        const rb1 = c.rb1 * sc, rb2 = c.rb2 * sc;
        const pxP = x1 + rp1;
        let out = '';

        // Pitch circles
        out += `<circle cx="${x1.toFixed(1)}" cy="${cy}" r="${rp1.toFixed(1)}" fill="none" stroke="#f59e0b" stroke-width="1.3" stroke-dasharray="4 3"/>`;
        out += `<circle cx="${x2.toFixed(1)}" cy="${cy}" r="${rp2.toFixed(1)}" fill="none" stroke="#2dd4bf" stroke-width="1.3" stroke-dasharray="4 3"/>`;
        // Base circles
        out += `<circle cx="${x1.toFixed(1)}" cy="${cy}" r="${rb1.toFixed(1)}" fill="none" stroke="#94a3b8" stroke-width="1.1"/>`;
        out += `<circle cx="${x2.toFixed(1)}" cy="${cy}" r="${rb2.toFixed(1)}" fill="none" stroke="#94a3b8" stroke-width="1.1"/>`;

        // Line of action tangent segment [T1, T2]
        const ux = Math.sin(c.phi), uy = Math.cos(c.phi); // SVG y down -> tilt downward right
        const t1s = -c.rp1 * Math.sin(c.phi) * sc;
        const t2s = c.rp2 * Math.sin(c.phi) * sc;
        out += `<line x1="${(pxP + ux * t1s).toFixed(1)}" y1="${(cy - uy * t1s).toFixed(1)}" x2="${(pxP + ux * t2s).toFixed(1)}" y2="${(cy - uy * t2s).toFixed(1)}" stroke="#38bdf8" stroke-width="1.5" stroke-dasharray="3 2"/>`;

        // Active path of contact segment [A, B]
        const gaS = Math.min(c.ga, c.t1Dist) * sc;
        const grS = c.gr * sc;
        out += `<line x1="${(pxP - ux * gaS).toFixed(1)}" y1="${(cy + uy * gaS).toFixed(1)}" x2="${(pxP + ux * grS).toFixed(1)}" y2="${(cy - uy * grS).toFixed(1)}" stroke="${c.undercut ? '#ef4444' : '#4ade80'}" stroke-width="3.2"/>`;

        // Pitch point P & moving contact dot
        const pf = state.p;
        const cs = lerp(-gaS, grS, pf);
        out += `<circle cx="${pxP.toFixed(1)}" cy="${cy}" r="3.4" fill="#e2effa"/>`;
        out += `<circle cx="${(pxP + ux * cs).toFixed(1)}" cy="${(cy - uy * cs).toFixed(1)}" r="4.6" fill="${c.undercut ? '#ef4444' : '#4ade80'}" stroke="#0b1520" stroke-width="1.3"/>`;

        if (c.undercut) {
          out += `<circle cx="${(pxP + ux * t1s).toFixed(1)}" cy="${(cy - uy * t1s).toFixed(1)}" r="6" fill="none" stroke="#ef4444" stroke-width="1.8"/>`;
          out += S.badge(26, 205, '빨간 원 · 간섭 한계 T_1', '#fca5a5', 'start');
        }
        out += `<text x="${x1.toFixed(1)}" y="${cy + 4}" text-anchor="middle" fill="#f59e0b" font-size="10" font-weight="700">Z_p=${c.zp}</text>`;
        out += `<text x="${x2.toFixed(1)}" y="${cy + 4}" text-anchor="middle" fill="#2dd4bf" font-size="10" font-weight="700">Z_g=${c.zg}</text>`;

        out += S.badge(210, 248,
          `이론 ε = ${fmt(c.eps, 2)}  |  ${c.undercut ? '간섭 발생 · 이론 물림률 적용 불가' : '간섭 없음(기초원 외측 접촉)'}`,
          c.undercut ? '#fca5a5' : '#4ade80', 'middle');
        return S.wrap(out, '작용선(공통 내접선)과 무간섭 판정', `φ=${fmt(c.phiDeg, 1)}°`);
      },
      annotations(state, stageInfo) {
        const p = state.p ?? state.progress ?? 0;
        const c = calc(state.params);
        const mod3 = 0.14;
        const rp1 = (mod3 * c.zp) / 2, rp2 = (mod3 * c.zg) / 2;
        const cd3 = rp1 + rp2;
        const x1 = -cd3 / 2, x2 = cd3 / 2, pxP = x1 + rp1;
        const ux = Math.sin(c.phi), uy = Math.cos(c.phi);
        const sT1 = -rp1 * Math.sin(c.phi), sT2 = rp2 * Math.sin(c.phi);
        const ga3 = c.ga * (mod3 / c.modReal), gr3 = c.gr * (mod3 / c.modReal);
        const sPos = lerp(-Math.min(ga3, rp1 * Math.sin(c.phi)), gr3, p);
        const idx = stageInfo?.index ?? (p < 0.4 ? 0 : p < 0.75 ? 1 : 2);
        if (idx === 0) {
          return [
            { kind: 'dim', from: [x1, -rp2 - 0.25, 0.32], to: [x2, -rp2 - 0.25, 0.32], offset: 20, label: `중심거리 ${fmt(c.cd, 1)} mm`, color: '#38bdf8' },
            { kind: 'pin', at: [pxP + ux * sPos, uy * sPos, 0.35], label: '접근 접촉점 C', color: '#4ade80' }
          ];
        }
        if (idx === 1) {
          return [
            { kind: 'datum', baseFrom: [pxP + ux * sT1 * 0.85, uy * sT1 * 0.85, 0.34], baseTo: [pxP + ux * sT2 * 0.85, uy * sT2 * 0.85, 0.34], label: `작용선 φ = ${fmt(c.phiDeg, 1)}°`, color: '#38bdf8' },
            { kind: 'pin', at: [pxP, 0, 0.35], label: '피치점 P (미끄럼0)', color: '#f59e0b' }
          ];
        }
        return [
          { kind: 'dim', from: [x1 - rp1, rp1 + 0.22, 0.32], to: [x1 + rp1, rp1 + 0.22, 0.32], offset: 20, label: `물림률 ε = ${fmt(c.eps, 2)}`, color: '#2dd4bf' },
          { kind: 'pin', at: [pxP + ux * sT1, uy * sT1, 0.35], label: c.undercut ? '간섭 한계 T_1' : '무간섭 이탈', color: c.undercut ? '#ef4444' : '#4ade80' }
        ];
      },
      info: {
        mechanism: '인볼류트 치형의 두 기어가 맞물릴 때 접촉점은 항상 두 기초원의 공통 내접선(작용선) 위를 직선으로 이동합니다. 법선이 항상 일정한 피치점 P를 통과하므로(기어의 기본 법칙) 중심거리가 미세하게 변해도 각속도비 ω_1/ω_2 = Z_2/Z_1이 일정하게 유지됩니다.',
        pitfall: '접근 길이가 피니언 기초원 접점 T_1을 넘어버리면 상대 기어 이끝이 피니언 이뿌리와 간섭합니다. 랙 공구로 가공할 때의 언더컷은 별도로 최소 잇수와 대조합니다. 압력각을 키우거나(14.5°→20°), 잇수를 늘리거나, 전위(profile shift)를 적용해야 합니다.',
        checkQ: '표준 전치 높이(k=1) 인볼류트 기어가 랙과 간섭 없이 맞물리기 위한 최소 잇수는 φ = 20°와 14.5°에서 각각 얼마일까요?',
        checkA: 'N_min = 2 / sin²φ 식에 대입하면 20°에서 17.1→18치, 14.5°에서 31.9→32치입니다.',
        assumptions: '표준 전치(어덴덤 = 1·m, 디덴덤 = 1.25·m, 전위계수 0), 대기어 Z_g = 26 고정 기준의 기하 간섭 판별입니다.',
        refs: [
          ['Involute gear 원리', 'https://en.wikipedia.org/wiki/Involute_gear']
        ]
      }
    });
  })();

  /* =========================================================================
   * 8. gear-3d-force-types — 스퍼·헬리컬·베벨·웜기어와 3차원 맞물림 분력
   * ========================================================================= */
  (function () {
    function calc(params, variantId) {
      const worm = variantId === 'worm';
      const psiDeg = clamp(Number(params.psi ?? 22), worm ? 6 : 0, worm ? 32 : 35);
      const tq = clamp(Number(params.tq !== undefined ? params.tq : 150), 50, 300); // N*m
      const phiN = 20 * DEG;
      const psi = psiDeg * DEG;
      let Wt = 0, Wr = 0, Wa = 0, label = '헬리컬 기어';
      if (variantId === 'bevel') {
        const dm = 0.10; // m
        Wt = (2 * tq) / dm;
        Wr = Wt * Math.tan(phiN) * Math.cos(Math.PI / 4);
        Wa = Wt * Math.tan(phiN) * Math.sin(Math.PI / 4);
        label = '베벨 기어(90°)';
      } else if (variantId === 'worm') {
        const lam = psi;
        const mu = 0.05;
        const dw = 0.05; // m
        Wt = (2 * tq) / dw;
        const denom = Math.cos(phiN) * Math.sin(lam) + mu * Math.cos(lam);
        Wa = Wt * (Math.cos(phiN) * Math.cos(lam) - mu * Math.sin(lam)) / Math.max(0.05, denom);
        Wr = Wt * Math.sin(phiN) / Math.max(0.05, denom);
        label = '웜·웜기어';
      } else {
        const d1 = 0.10; // m
        Wt = (2 * tq) / d1;
        Wa = Wt * Math.tan(psi);
        Wr = Wt * Math.tan(phiN) / Math.cos(psi);
        label = psiDeg < 0.5 ? '스퍼 기어(ψ=0°)' : '헬리컬 기어';
      }
      const Wn = Math.hypot(Wt, Wr, Wa);
      return { psiDeg, tq, Wt, Wr, Wa, Wn, label };
    }

    window.registerScene({
      id: 'gear-3d-force-types',
      title: '스퍼·헬리컬·베벨·웜기어와 3차원 맞물림 분력',
      enTitle: '3D Gear Tooth Forces: Helical, Bevel & Worm',
      pillar: '기계요소·전동',
      courses: ['기계요소설계'],
      unit: '11장 · 기어 설계',
      question: '헬리컬·베벨·웜기어로 바꿀 때 베어링이 견뎌야 하는 축방향 추력 W_a는 왜 크게 달라질까요?',
      thumbAt: 0.35,
      camera: { pos: [4.8, 3.3, 6.0], target: [0, 0, 0], fov: 36, span: 5.8 },
      hasCutaway: false,
      period: 8.5,
      rebuildOnParam: true,
      variants: [
        { id: 'helical', label: '헬리컬(ψ → 축추력)', presetParams: { psi: 22, tq: 150 } },
        { id: 'bevel', hiddenParams: ['psi'], label: '베벨(90° 교차 원추)', presetParams: { psi: 0, tq: 150 } },
        { id: 'worm', paramLimits: { psi: [6, 32] }, paramLabels: { psi: '리드각 λ' }, label: '웜·웜기어(고감속)', presetParams: { psi: 18, tq: 150 } }
      ],
      params: [
        { key: 'psi', label: '비틀림각 ψ', min: 0, max: 35, step: 1, default: 22, unit: '°' },
        { key: 'tq', label: '전달 토크 T', min: 50, max: 300, step: 10, default: 150, unit: 'N·m' }
      ],
      stages: [
        { at: 0.0, title: '1. 접선력 Wt', desc: '전달 토크 T = Wt·(d/2)에 직접 비례하는 동력 전달 분력입니다.' },
        { at: 0.35, title: '2. 반경력 Wr', desc: '치형 압력각 φn에 의해 두 축을 서로 밀어내는 분리력입니다.' },
        { at: 0.70, title: '3. 축추력 Wa', desc: '비틀림각·원추각·리드각 때문에 축방향 추력이 발생해 스러스트 지지 베어링이 필요합니다.' }
      ],
      parts: [
        { id: 'driver', name: '구동 기어/웜', role: '입력 토크 인가' },
        { id: 'driven', name: '피동 기어', role: '감속 출력 및 3분력 반력 작용' },
        { id: 'vecWt', name: '접선력 W_t', role: '동력 전달 유효 성분' },
        { id: 'vecWr', name: '반경력 W_r', role: '축 분리 방향 힘' },
        { id: 'vecWa', name: '축추력 W_a', role: '스러스트 베어링 설계 지배 힘' }
      ],
      mount(ctx) {
        const root = new T.Group();
        const c = calc(ctx.params, ctx.variantId);
        let g1, g2;
        let meshPt = [0, 0, 0];

        if (ctx.variantId === 'bevel') {
          g1 = CAD.bevelGear({ teeth: 16, module: 0.12, faceWidth: 0.50, coneAngleDeg: 45, mat: 'die', toothMat: 'tool', partId: 'driver' });
          g1.rotation.z = -Math.PI / 2;
          g1.position.set(-0.88, 0, 0);
          g2 = CAD.bevelGear({ teeth: 16, module: 0.12, faceWidth: 0.50, coneAngleDeg: 45, mat: 'die', toothMat: 'machined', partId: 'driven' });
          g2.position.set(0, -0.88, 0);
          const s1 = CAD.cyl(0.22, 0.22, 1.5, 'steelLight', { axis: 'x' });
          s1.position.set(-1.55, 0, 0);
          const s2 = CAD.cyl(0.22, 0.22, 1.5, 'steelLight', { axis: 'y' });
          s2.position.set(0, -1.55, 0);
          root.add(g1, g2, s1, s2);
          meshPt = [-0.62, -0.62, 0.0];
        } else if (ctx.variantId === 'worm') {
          g1 = CAD.helicalThread({
            radius: 0.42, pitch: TAU * 0.36 * Math.tan(c.psiDeg * DEG), length: 2.5,
            depth: 0.12, square: false, mat: 'steelLight', cutMat: 'tool', segX: 80, segA: 28, partId: 'driver'
          });
          g1.position.set(0, 1.15, 0);
          g2 = CAD.spurOrHelicalGear({
            teeth: 22, module: 0.11, pressureAngleDeg: 20, helixAngleDeg: c.psiDeg,
            faceWidth: 0.58, mat: 'brass', boreRadius: 0.30, partId: 'driven'
          });
          g2.position.set(0, -0.35, 0);
          const sw = CAD.cyl(0.18, 0.18, 3.2, 'steelLight', { axis: 'x' });
          sw.position.set(0, 1.15, 0);
          const sg = CAD.cyl(0.26, 0.26, 1.4, 'stock', { axis: 'z' });
          sg.position.set(0, -0.35, 0);
          root.add(g1, g2, sw, sg);
          meshPt = [0, 0.80, 0.0];
        } else {
          const zp = 14, zg = 20, mod = 0.12;
          const rp1 = (mod * zp) / 2, rp2 = (mod * zg) / 2;
          const cd = rp1 + rp2;
          g1 = CAD.spurOrHelicalGear({
            teeth: zp, module: mod, pressureAngleDeg: 20, helixAngleDeg: c.psiDeg,
            faceWidth: 0.72, mat: 'tool', boreRadius: rp1 * 0.28, partId: 'driver'
          });
          g1.position.set(-cd / 2, 0, 0);
          g2 = CAD.spurOrHelicalGear({
            teeth: zg, module: mod, pressureAngleDeg: 20, helixAngleDeg: -c.psiDeg,
            faceWidth: 0.72, mat: 'machined', boreRadius: rp2 * 0.28, partId: 'driven'
          });
          g2.position.set(cd / 2, 0, 0);
          const s1 = CAD.cyl(0.22, 0.22, 1.7, 'steelLight', { axis: 'z' });
          s1.position.set(-cd / 2, 0, 0);
          const s2 = CAD.cyl(0.22, 0.22, 1.7, 'steelLight', { axis: 'z' });
          s2.position.set(cd / 2, 0, 0);
          root.add(g1, g2, s1, s2);
          meshPt = [-cd / 2 + rp1, 0, 0.0];
        }

        // 3 orthogonal tooth force vectors at meshPt
        const scF = 1.45 / Math.max(1500, c.Wn);
        const transverse = ctx.variantId !== 'helical';
        const signA = ctx.variantId === 'bevel' ? -1 : 1;
        const endWt = transverse ? [meshPt[0], meshPt[1], meshPt[2] + c.Wt * scF] : [meshPt[0], meshPt[1] - c.Wt * scF, meshPt[2]];
        const endWr = transverse ? [meshPt[0], meshPt[1] + c.Wr * scF, meshPt[2]] : [meshPt[0] - c.Wr * scF, meshPt[1], meshPt[2]];
        const endWa = transverse ? [meshPt[0] + signA * c.Wa * scF, meshPt[1], meshPt[2]] : [meshPt[0], meshPt[1], meshPt[2] + c.Wa * scF];
        const vWt = CAD.arrow3D(meshPt, endWt, 0xf59e0b, { shaftR: 0.045, headR: 0.12, partId: 'vecWt' });
        const vWr = CAD.arrow3D(meshPt, endWr, 0x38bdf8, { shaftR: 0.045, headR: 0.12, partId: 'vecWr' });
        const vWa = CAD.arrow3D(meshPt, endWa, 0xef4444, { shaftR: 0.045, headR: 0.12, partId: 'vecWa' });
        root.add(vWt, vWr, vWa);

        function update(state) {
          const th = state.p * TAU;
          if (ctx.variantId === 'bevel') {
            g1.rotation.x = th;
            g2.rotation.y = -th;
          } else if (ctx.variantId === 'worm') {
            g1.rotation.x = th * 4;
            g2.rotation.z = th * (4 / 22);
          } else {
            g1.rotation.z = th;
            g2.rotation.z = -th * (14 / 20) + gearPhaseOffset(20);
          }
          // Subtle pulse for axial visibility
          vWa.visible = Math.abs(c.Wa) > 20;
        }

        return {
          root,
          update,
          anchors() {
            return {
              driver: ctx.variantId === 'worm' ? [0.9, 1.35, 0] : [-0.95, 0.72, 0.2],
              driven: ctx.variantId === 'bevel' ? [0.65, -0.85, 0.2] : [1.05, 0.65, 0.2],
              vecWt: endWt,
              vecWr: endWr,
              vecWa: endWa
            };
          }
        };
      },
      readout(state) {
        const c = calc(state.params, state.variantId);
        return [
          ['기어 형식', c.label],
          ['W_t (접선)', `${fmt(c.Wt / 1000, 2)} kN`],
          ['W_r (반경)', `${fmt(c.Wr / 1000, 2)} kN`],
          ['W_a (축추력)', `${fmt(c.Wa / 1000, 2)} kN`]
        ];
      },
      render2D(state) {
        const c = calc(state.params, state.variantId);
        let out = '';
        // Left: isometric cube showing Wn -> Wt, Wr, Wa
        const ox = 105, oy = 155;
        const mMax = Math.max(c.Wt, c.Wr, c.Wa, 1000);
        const lWt = (c.Wt / mMax) * 90;
        const lWr = (c.Wr / mMax) * 76;
        const lWa = (c.Wa / mMax) * 76;

        // Isometric axes: Wt = up, Wr = right-down, Wa = left-down
        const xWt = ox, yWt = oy - lWt;
        const xWr = ox + lWr * 0.86, yWr = oy + lWr * 0.35;
        const xWa = ox - lWa * 0.58, yWa = oy + lWa * 0.68;
        const xWn = xWr + xWa - ox, yWn = yWr + yWa - oy - lWt;

        // Dashed prism lines
        out += `<path d="M ${xWt.toFixed(1)} ${yWt.toFixed(1)} L ${xWn.toFixed(1)} ${yWn.toFixed(1)} L ${xWn.toFixed(1)} ${(yWn + lWt).toFixed(1)} L ${xWr.toFixed(1)} ${yWr.toFixed(1)}" fill="none" stroke="#475569" stroke-dasharray="3 3"/>`;
        out += S.arrow(ox, oy, xWt, yWt, '#f59e0b', 2.4);
        out += S.arrow(ox, oy, xWr, yWr, '#38bdf8', 2.2);
        if (c.Wa > 20) out += S.arrow(ox, oy, xWa, yWa, '#ef4444', 2.2);
        out += S.arrow(ox, oy, xWn, yWn, '#4ade80', 2.4);
        out += S.badge(ox, yWt - 11, 'W_t', '#f59e0b');
        out += S.badge(xWr + 16, yWr + 8, 'W_r', '#38bdf8');
        if (c.Wa > 20) out += S.badge(xWa - 15, yWa + 7, 'W_a', '#f87171');
        out += S.badge(ox, 228, '녹색 화살표 · 합력 W_n', '#4ade80');

        // Right: Horizontal bar comparison
        const bx = 238, bwMax = 148;
        const bars = [
          ['W_t', c.Wt / 1000, '#f59e0b', 84],
          ['W_r', c.Wr / 1000, '#38bdf8', 132],
          ['W_a', c.Wa / 1000, '#ef4444', 180]
        ];
        const bScale = bwMax / Math.max(c.Wn / 1000, 1);
        bars.forEach(([name, val, col, yy]) => {
          out += `<text x="${bx}" y="${yy - 6}" fill="${col}" font-size="10.5" font-weight="700">${name} = ${fmt(val, 2)} kN</text>`;
          out += `<rect x="${bx}" y="${yy}" width="${bwMax}" height="14" rx="4" fill="#1e293b" stroke="#334155"/>`;
          out += `<rect x="${bx}" y="${yy}" width="${(val * bScale).toFixed(1)}" height="14" rx="4" fill="${col}"/>`;
        });

        out += S.badge(210, 248, `${c.label}  |  합력 W_n = ${fmt(c.Wn / 1000, 2)} kN`, '#cbd5e1', 'middle');
        return S.wrap(out, '구동축에 작용하는 힘의 3차원 분해', `T=${fmt(c.tq, 0)} N·m`);
      },
      annotations(state, stageInfo) {
        const p = state.p ?? state.progress ?? 0;
        const vid = state.variantId;
        const bevel = vid === 'bevel', worm = vid === 'worm';
        const c = calc(state.params, vid);
        const origin = [1.63, bevel || worm ? -0.23 : 0.57, 1.10];
        const scale = 1.78 / calc({ ...state.params, tq: 300 }, vid).Wn;
        const axWt = bevel || worm ? [0, 0, 1] : [0, -1, 0];
        const axWr = bevel || worm ? [0, 1, 0] : [-1, 0, 0];
        const axWa = bevel ? [-1, 0, 0] : worm ? [1, 0, 0] : [0, 0, 1];
        const tip = (v, ax) => origin.map((o, i) => o + ax[i] * scale * v);
        const ptMesh = bevel ? [-2.06, -0.54, 0] : worm ? [-1.14, 0.80, 0] : [-1.479, 0, 0];
        const idx = stageInfo?.index ?? (p < 0.35 ? 0 : p < 0.70 ? 1 : 2);
        if (idx === 0) {
          return [
            { kind: 'vector', from: origin, to: tip(c.Wt, axWt), drawArrow: false, label: `W_t = ${fmt(c.Wt / 1000, 2)} kN`, color: '#f59e0b' },
            { kind: 'pin', at: ptMesh, label: '피치면 작용점', color: '#38bdf8' }
          ];
        }
        if (idx === 1) {
          return [
            { kind: 'vector', from: origin, to: tip(c.Wr, axWr), drawArrow: false, label: `W_r = ${fmt(c.Wr / 1000, 2)} kN`, color: '#38bdf8' },
            { kind: 'datum', baseFrom: ptMesh, baseTo: origin, label: `합력 W_n ${fmt(c.Wn / 1000, 2)} kN`, color: '#2dd4bf' }
          ];
        }
        return [
          c.Wa > 20
            ? { kind: 'vector', from: origin, to: tip(c.Wa, axWa), drawArrow: false, label: `W_a = ${fmt(c.Wa / 1000, 2)} kN`, color: '#ef4444' }
            : { kind: 'pin', at: origin, label: '스퍼: 축추력 W_a = 0', color: '#4ade80' },
          { kind: 'datum', baseFrom: origin, baseTo: tip(c.Wt, axWt), label: c.Wa > 20 ? '스러스트 지지 필요' : '접선·반경만 작용', color: '#2dd4bf' }
        ];
      },
      info: {
        mechanism: '평기어(ψ = 0°)는 접선력 W_t와 반경력 W_r만 생기지만, 헬리컬 기어는 비틀림각 ψ 때문에 축방향 추력 W_a = W_t·tan ψ가 추가됩니다. 베벨 기어는 원추각 γ 때문에 W_r과 W_a가 동시에 발생하고, 웜·웜기어는 큰 미끄럼과 리드각으로 인해 웜 축에 막대한 추력이 작용합니다.',
        pitfall: '헬리컬·베벨 기어 한 쌍을 설계할 때 반대 방향 비틀림각(LH/RH)으로 짝짓지 않으면 정상 맞물림이 되지 않습니다. 또한 W_a를 무시하고 깊은홈 볼베어링만 쓰면 조기 파손됩니다.',
        checkQ: '압력각 20° 헬리컬 기어의 비틀림각이 ψ = 30°일 때 축추력 W_a는 접선력 W_t의 약 몇 %일까요?',
        checkA: 'W_a / W_t = tan 30° ≈ 0.577이므로 전달 접선력의 약 57.7%에 해당하는 큰 추력이 발생합니다.',
        assumptions: '압력각 20°, 구동 피치지름 100 mm(웜 50 mm), 웜 마찰계수 0.05입니다. 웜 리드각은 피치원 기준입니다. 형상은 개념도로, 웜휠의 치형과 치간 간격은 실제 가공 치수가 아닙니다.',
        refs: [
          ['Helical & bevel gears force basics', 'https://en.wikipedia.org/wiki/Gear']
        ]
      }
    });
  })();

  /* =========================================================================
   * 9. planetary-gear-train — 유성기어열 동력 분기와 변속비
   * ========================================================================= */
  (function () {
    function calc(params, variantId) {
      const ns = Math.round(clamp(Number(params.ns !== undefined ? params.ns : 18), 12, 24));
      const np = Math.round(clamp(Number(params.np !== undefined ? params.np : 12), 10, 18));
      const nr = ns + 2 * np;
      let ratio, wS, wC, wR, modeLabel;
      wS = 1.0;
      if (variantId === 'carrierFixed') {
        wC = 0;
        wR = -ns / nr;
        ratio = -nr / ns;
        modeLabel = '캐리어 고정(역회전)';
      } else {
        wR = 0;
        wC = ns / (ns + nr);
        ratio = 1 + nr / ns;
        modeLabel = '링 고정(고토크 감속)';
      }
      const wP = wC - (wS - wC) * (ns / np);
      return { ns, np, nr, ratio, wS, wC, wR, wP, modeLabel };
    }

    window.registerScene({
      id: 'planetary-gear-train',
      title: '유성기어열(선·유성·캐리어·링) 동력 분기와 변속비',
      enTitle: 'Epicyclic Planetary Gear Train & Velocity Lever',
      pillar: '기계요소·전동',
      courses: ['기계요소설계'],
      unit: '10장 · 복합 기어열',
      question: '선·유성·링 기어만으로 어떻게 한 장치에서 정회전 고감속과 역회전을 전환할까요?',
      thumbAt: 0.25,
      camera: { pos: [0.0, 0.8, 7.6], target: [0, 0, 0], fov: 36, span: 6.4 },
      hasCutaway: false,
      period: 9.0,
      rebuildOnParam: true,
      variants: [
        { id: 'ringFixed', label: '링 고정(고토크 감속)', presetParams: { ns: 18, np: 12 } },
        { id: 'carrierFixed', label: '캐리어 고정(역회전 감속)', presetParams: { ns: 18, np: 12 } }
      ],
      params: [
        { key: 'ns', label: '선기어 잇수 N_s', min: 12, max: 24, step: 2, default: 18, unit: '치' },
        { key: 'np', label: '유성기어 잇수 N_p', min: 10, max: 18, step: 1, default: 12, unit: '치' }
      ],
      stages: [
        { at: 0.0, title: '1. 동축 조건 N_R=N_S+2N_P', desc: '선기어와 링기어가 중심축을 공유하고, 유성기어는 그 사이에서 맞물립니다.' },
        { at: 0.40, title: '2. Willis 속도 방정식', desc: '캐리어 기준 상대속도비 (ω_R−ω_C)/(ω_S−ω_C) = −N_S/N_R로 모든 부재의 속도가 정해집니다.' },
        { at: 0.75, title: '3. 고정 요소 전환', desc: '링을 고정하면 큰 정회전 감속(1+N_R/N_S), 캐리어를 고정하면 역회전 감속(−N_R/N_S)이 출력됩니다.' }
      ],
      parts: [
        { id: 'sun', name: '선기어(N_s)', role: '중앙 입력축 동력 인가' },
        { id: 'planet', name: '유성기어(N_p×3)', role: '토크를 3갈래로 분기해 링·선에 동시 맞물림' },
        { id: 'carrier', name: '캐리어 암', role: '3개 유성기어의 공전축 지지 및 출력' },
        { id: 'ring', name: '내접 링기어(N_r)', role: '외부 고정 반력 또는 역회전 출력' }
      ],
      mount(ctx) {
        const root = new T.Group();
        const c = calc(ctx.params, ctx.variantId);
        const mod = clamp(2.15 / (c.nr * 0.5 + 2.4), 0.068, 0.115);
        const rC = (mod * (c.ns + c.np)) / 2;

        // Grounded gearbox test-stand base, rear central bearing stanchion & ring cradle rollers
        const outerRingR = mod * c.nr * 0.5 + mod * 1.25 + mod * 2.6;
        const standTopY = -outerRingR - 0.16;
        const standPlate = CAD.box(4.6, 0.20, 1.75, 'dark', { bevel: 0.03 });
        standPlate.position.set(0, standTopY - 0.10, -0.22);
        const rearStanchion = CAD.box(0.76, -standTopY + 0.02, 0.18, 'die');
        rearStanchion.position.set(0, standTopY * 0.5, -0.68);
        root.add(standPlate, rearStanchion);
        for (const sx of [-1, 1]) {
          const angC = -Math.PI * 0.5 + sx * 0.38;
          const rRoller = 0.11;
          const rx = (outerRingR + rRoller + 0.004) * Math.cos(angC);
          const ry = (outerRingR + rRoller + 0.004) * Math.sin(angC);
          const cradle = CAD.cyl(rRoller, rRoller, 0.54, 'steelLight', { axis: 'z', radialSegs: 20 });
          cradle.position.set(rx, ry, 0);
          const cPedH = Math.max(0.06, (ry - rRoller) - standTopY);
          const cPed = CAD.box(0.24, cPedH, 0.50, 'die');
          cPed.position.set(rx, standTopY + cPedH * 0.5, 0);
          root.add(cradle, cPed);
        }

        // Back carrier housing plate & internal ring gear
        const ringGrp = new T.Group();
        const ringMesh = CAD.spurOrHelicalGear({
          teeth: c.nr, module: mod, pressureAngleDeg: 20, internal: true,
          faceWidth: 0.56, rimThickness: mod * 2.6, mat: 'die', partId: 'ring'
        });
        ringGrp.add(ringMesh);
        if (ctx.variantId === 'ringFixed') {
          const lockR = mod * c.nr * 0.5 + mod * 3.8;
          const lockRing = makeCircleRing(lockR, 0.075, 0xef4444, 0.0);
          lockRing.material.opacity = 0.92;
          lockRing.userData.noCollision = true;
          ringGrp.add(lockRing);
          for (const angL of [0, Math.PI * 0.5, Math.PI]) {
            const tab = CAD.box(0.24, 0.22, 0.34, 'danger', { bevel: 0.015 });
            tab.position.set((lockR + 0.05) * Math.cos(angL), (lockR + 0.05) * Math.sin(angL), 0.0);
            tab.rotation.z = angL;
            tab.userData.noCollision = true;
            ringGrp.add(tab);
          }
        }
        const ringPhase = c.np % 2 === 0 ? 0 : Math.PI / c.nr;
        root.add(ringGrp);

        // Sun gear + grounded input shaft passing through rear stanchion and hollow carrier hub
        const rSunBore = mod * c.ns * 0.25;
        const rSunShaft = Math.max(0.06, rSunBore - 0.022);
        const sun = CAD.spurOrHelicalGear({
          teeth: c.ns, module: mod, pressureAngleDeg: 20,
          faceWidth: 0.58, mat: 'tool', boreRadius: rSunBore, partId: 'sun'
        });
        const sunShaft = CAD.cyl(rSunShaft, rSunShaft, 0.88, 'steelLight', { axis: 'z', radialSegs: 24, partId: 'sun' });
        sunShaft.position.z = -0.15;
        sun.add(sunShaft);
        root.add(sun);

        // Carrier arm group behind gears (arms butt cleanly between hollow hub outer wall and planet pin collars)
        const carrierGrp = new T.Group();
        const K = c.ns + c.nr;
        // Exact valid assembly angles around ring so ALL 3 planets mesh identically with zero overlap
        const psiList = [0, Math.round(K / 3), Math.round((2 * K) / 3)].map(m => (m * TAU) / K);
        const planets = [];
        const rHub = mod * c.ns * 0.39;
        const rPinBore = mod * c.np * 0.255;
        const rPin = Math.max(0.05, rPinBore - 0.022);
        const armLen = Math.max(0.08, (rC - rPin - 0.004) - (rHub + 0.004));
        const armMidR = (rHub + 0.004) + armLen * 0.5;

        psiList.forEach(psi => {
          const ux = Math.cos(psi), uy = Math.sin(psi);
          const px = rC * ux, py = rC * uy;
          const arm = CAD.box(armLen, 0.22, 0.16, 'stock', { partId: 'carrier' });
          arm.position.set(armMidR * ux, armMidR * uy, -0.42);
          arm.rotation.z = psi;
          carrierGrp.add(arm);

          const pin = CAD.cyl(rPin, rPin, 0.78, 'steelLight', { axis: 'z', radialSegs: 20, partId: 'carrier' });
          pin.position.set(px, py, -0.11);
          const pinWasher = CAD.tubeHollow(rPinBore + 0.05, rPin + 0.002, 0.036, 'steelLight', { axis: 'z', segs: 24, partId: 'carrier' });
          pinWasher.position.set(px, py, -0.305);
          carrierGrp.add(pin, pinWasher);

          const pg = CAD.spurOrHelicalGear({
            teeth: c.np, module: mod, pressureAngleDeg: 20,
            faceWidth: 0.54, mat: 'machined', boreRadius: rPinBore, partId: 'planet'
          });
          pg.position.set(px, py, 0);
          carrierGrp.add(pg);
          planets.push({ pg, psi });
        });
        const hub = CAD.tubeHollow(rHub, rSunShaft + 0.022, 0.24, ctx.variantId === 'carrierFixed' ? 'danger' : 'stock', { axis: 'z', segs: 32, partId: 'carrier' });
        hub.position.z = -0.42;
        carrierGrp.add(hub);
        root.add(carrierGrp);

        // Direction indicator arc arrows
        const sunArc = CAD.arcArrow3D([0, 0, 0.42], 'z', mod * c.ns * 0.36, -0.4, 1.8, 0xf59e0b, { tubeR: 0.032 });
        const outArc = ctx.variantId === 'carrierFixed'
          ? CAD.arcArrow3D([0, 0, 0.40], 'z', mod * c.nr * 0.5 + mod * 2.2, 1.3, 0.2, 0x38bdf8, { tubeR: 0.04 })
          : CAD.arcArrow3D([0, 0, -0.52], 'z', rC, -0.3, 0.9, 0x4ade80, { tubeR: 0.04 });
        root.add(sunArc, outArc);

        const pPhase = gearPhaseOffset(c.np);

        function update(state) {
          const thS = state.p * TAU * 2.0;
          const thC = thS * c.wC;
          const thR = thS * c.wR;
          sun.rotation.z = thS;
          carrierGrp.rotation.z = thC;
          ringGrp.rotation.z = thR + ringPhase;
          // Each planet's local rotation inside rotating carrierGrp
          const relS = thS - thC;
          planets.forEach(({ pg, psi }) => {
            pg.rotation.z = psi - (relS - psi) * (c.ns / c.np) + pPhase;
          });
        }

        return {
          root,
          update,
          anchors(state) {
            const thC = state.p * TAU * 2.0 * c.wC;
            const p0 = psiList[0] + thC;
            return {
              sun: [0, 0, 0.38],
              planet: [rC * Math.cos(p0), rC * Math.sin(p0), 0.32],
              carrier: [rC * 0.5 * Math.cos(p0), rC * 0.5 * Math.sin(p0), -0.35],
              ring: [0, mod * c.nr * 0.5 + mod * 1.8, 0.2]
            };
          }
        };
      },
      readout(state) {
        const c = calc(state.params, state.variantId);
        return [
          ['링 잇수 N_R', `${c.nr}치`],
          ['변속비 i', `${fmt(c.ratio, 2)} : 1`],
          ['출력속도', `${fmt(state.variantId === 'carrierFixed' ? c.wR : c.wC, 3)} ω_S`],
          ['방식', c.modeLabel]
        ];
      },
      render2D(state) {
        const c = calc(state.params, state.variantId);
        // Velocity Lever Diagram (S - C - R)
        const yS = 62, yR = 204;
        const fracC = c.nr / (c.ns + c.nr); // C divides S-R in ratio NR : NS from S
        const yC = yS + (yR - yS) * fracC;
        const xZero = 192;
        const vSc = 132;

        let out = `<line x1="${xZero}" y1="44" x2="${xZero}" y2="220" stroke="#64748b" stroke-width="1.3" stroke-dasharray="4 3"/>`;
        out += `<text x="${xZero}" y="40" text-anchor="middle" fill="#94a3b8" font-size="9.5">ω = 0</text>`;

        // Horizontal velocity vectors
        const xS = xZero + c.wS * vSc;
        const xC = xZero + c.wC * vSc;
        const xR = xZero + c.wR * vSc;
        out += S.arrow(xZero, yS, xS, yS, '#f59e0b', 2.4, `ω_S = +1.00`, [0, -10]);
        if (Math.abs(c.wC) > 0.01) out += S.arrow(xZero, yC, xC, yC, '#4ade80', 2.2, `ω_C = +${fmt(c.wC, 3)}`, [90, 3]);
        if (Math.abs(c.wR) > 0.01) out += S.arrow(xZero, yR, xR, yR, '#38bdf8', 2.2, `ω_R = ${fmt(c.wR, 3)}`, [105, 3]);

        // Lever line connecting (xS, yS), (xC, yC), (xR, yR)
        out += `<line x1="${xS.toFixed(1)}" y1="${yS}" x2="${xR.toFixed(1)}" y2="${yR}" stroke="#e2effa" stroke-width="2.6" stroke-linecap="round"/>`;

        // Fixed pivot triangle icon
        const pivY = state.variantId === 'carrierFixed' ? yC : yR;
        out += S.polygon([[xZero, pivY], [xZero - 9, pivY + 12], [xZero + 9, pivY + 12]], '#ef4444', '#fca5a5', 1.2);
        out += `<text x="${xZero - 22}" y="${pivY + 5}" text-anchor="end" fill="#fca5a5" font-size="9.5" font-weight="700">고정</text>`;

        // Node dots + labels
        out += `<circle cx="${xS.toFixed(1)}" cy="${yS}" r="4.5" fill="#f59e0b"/>`;
        out += `<circle cx="${xC.toFixed(1)}" cy="${yC}" r="4.5" fill="#4ade80"/>`;
        out += `<circle cx="${xR.toFixed(1)}" cy="${yR}" r="4.5" fill="#38bdf8"/>`;
        out += `<text x="26" y="${yS + 4}" fill="#f59e0b" font-size="10.5" font-weight="700">선 S (${c.ns})</text>`;
        out += `<text x="26" y="${yC + 4}" fill="#4ade80" font-size="10.5" font-weight="700">캐리어 C</text>`;
        out += `<text x="26" y="${yR + 4}" fill="#38bdf8" font-size="10.5" font-weight="700">링 R (${c.nr})</text>`;

        // Keep ratio explanation
        const eq = state.variantId === 'carrierFixed'
          ? `i = −N_R/N_S = ${fmt(c.ratio, 2)}`
          : `i = 1 + N_R/N_S = ${fmt(c.ratio, 2)}`;
        out += S.badge(210, 248, `N_R = N_S + 2N_P = ${c.nr}  |  ${eq}`, '#cbd5e1', 'middle');
        return S.wrap(out, '유성기어 속도 지렛대 선도', c.modeLabel);
      },
      annotations(state, stageInfo) {
        const p = state.p ?? state.progress ?? 0;
        const c = calc(state.params, state.variantId);
        const mod = clamp(2.15 / (c.nr * 0.5 + 2.4), 0.068, 0.115);
        const rC = (mod * (c.ns + c.np)) / 2;
        const rRing = (mod * c.nr) / 2;
        const idx = stageInfo?.index ?? (p < 0.40 ? 0 : p < 0.75 ? 1 : 2);
        if (idx === 0) {
          return [
            { kind: 'dim', from: [0, 0, 0.35], to: [rRing, 0, 0.35], offset: 20, label: `N_R=N_S+2N_P=${c.nr}`, color: '#38bdf8' },
            { kind: 'pin', at: [0, 0, 0.42], label: `선기어 N_S = ${c.ns}`, color: '#f59e0b' }
          ];
        }
        if (idx === 1) {
          return [
            { kind: 'datum', baseFrom: [-rC, 0, 0.38], baseTo: [rC, 0, 0.38], label: 'Willis 공전 반경', color: '#2dd4bf' },
            { kind: 'vector', from: [0, mod * c.ns * 0.42, 0.44], to: [-0.62, mod * c.ns * 0.42, 0.44], label: `변속비 i = ${fmt(c.ratio, 2)}`, color: '#f59e0b' }
          ];
        }
        const fixedCarrier = state.variantId === 'carrierFixed';
        return [
          { kind: 'vector', from: [0, fixedCarrier ? rRing : rC, 0.42], to: [fixedCarrier ? 0.78 : -0.78, fixedCarrier ? rRing : rC, 0.42], label: fixedCarrier ? '링 역회전 출력' : '캐리어 감속 출력', color: fixedCarrier ? '#38bdf8' : '#4ade80' },
          { kind: 'pin', at: fixedCarrier ? [0, 0, -0.35] : [0, rRing, 0.25], label: fixedCarrier ? '캐리어 고정' : '링기어 고정', color: '#ef4444' }
        ];
      },
      info: {
        mechanism: '유성기어열은 중앙 선기어, 이를 둘러싼 복수 유성기어, 유성축을 묶는 캐리어, 외곽 내접 링기어로 구성됩니다. 동축 구속조건 N_R = N_S + 2N_P를 만족하고, 3개 요소 중 어느 하나를 고정하느냐에 따라 정회전 고감속(링 고정), 역회전 감속(캐리어 고정), 증속(선 고정)을 컴팩트하게 구현합니다.',
        pitfall: '복수 유성기어를 등간격으로 조립하려면 (N_S + N_R)이 유성기어 개수 N_planet의 정수배여야 합니다. 조건이 맞지 않으면 본 시뮬레이션처럼 유성기어 간격을 비균등 정수 피치 각도로 보정해야만 모든 치면이 맞물립니다.',
        checkQ: '선기어 잇수 18, 유성기어 잇수 12인 유성기어열에서 링을 고정하고 선으로 구동할 때 감속비 i는 얼마일까요?',
        checkA: 'N_R = 18 + 2×12 = 42이므로 감속비 i = 1 + N_R/N_S = 1 + 42/18 = 3.33 : 1입니다.',
        assumptions: '무손실 강체 맞물림을 가정한 기구학 모델이며, 동력은 3개의 유성기어에 균등 분담된다고 봅니다.',
        refs: [
          ['Epicyclic gearing 원리', 'https://en.wikipedia.org/wiki/Epicyclic_gearing']
        ]
      }
    });
  })();

  /* =========================================================================
   * 10. clutch-brake-selfenergizing — 드럼 브레이크 자기배력·자기록킹과 원판 클러치
   * ========================================================================= */
  (function () {
    function calc(params, variantId) {
      const mu = clamp(Number(params.mu !== undefined ? params.mu : 0.35), 0.15, 0.65);
      const arm = clamp(Number(params.arm !== undefined ? params.arm : 0.65), 0.4, variantId === 'discClutch' ? 0.85 : 1);
      if (variantId === 'discClutch') {
        const ro = 0.15; // m
        const ri = ro * arm;
        const F = 2000; // N
        const tUW = mu * F * (ro + ri) * 0.5;
        const tUP = (2 / 3) * mu * F * (Math.pow(ro, 3) - Math.pow(ri, 3)) / Math.max(1e-6, ro * ro - ri * ri);
        return { mu, arm, ro, ri, F, tUW, tUP, ratio: tUP / Math.max(1e-6, tUW), locked: false, mode: 'disc' };
      }
      const r = 0.15; // m
      const a = 0.50 * r; // normal moment arm
      const s = arm * r; // friction moment arm
      const cArm = 2 * a;
      const F = 1000; // N actuation
      const isEnergizing = variantId !== 'deenergizing';
      const denom = isEnergizing ? (a - mu * s) : (a + mu * s);
      const locked = isEnergizing && denom <= 1e-12;
      const N = locked ? 15000 : (F * cArm) / denom;
      const T = mu * N * r;
      const lockRatio = (mu * s) / Math.max(1e-6, a);
      return { mu, arm, r, a, s, cArm, F, isEnergizing, locked, N, T, lockRatio, mode: 'drum' };
    }

    window.registerScene({
      id: 'clutch-brake-selfenergizing',
      title: '드럼 브레이크 자기배력·자기록킹과 원판 클러치',
      enTitle: 'Drum Brake Self-Energizing / Self-Locking & Disc Clutch',
      pillar: '기계요소·전동',
      courses: ['기계요소설계'],
      unit: '12장 · 클러치·브레이크',
      question: '드럼 회전 방향을 반대로 바꾸기만 해도 왜 제동 토크와 조작력이 극단적으로 달라질까요?',
      thumbAt: 0.35,
      camera: { pos: [3.2, 2.0, 6.2], target: [0.3, 0, 0], fov: 35, span: 5.2 },
      hasCutaway: false,
      period: 7.5,
      rebuildOnParam: true,
      variants: [
        { id: 'energizing', label: '드럼 정회전(자기배력)', presetParams: { mu: 0.35, arm: 0.65 } },
        { id: 'deenergizing', label: '드럼 역회전(자기감력)', presetParams: { mu: 0.35, arm: 0.65 } },
        { id: 'discClutch', label: '원판 클러치(마모·압력)', presetParams: { mu: 0.32, arm: 0.6 },
          paramLabels: { arm: '내외경비 r_i/r_o' }, paramLimits: { arm: [0.4, 0.85] },
          parts: [
            { id: 'drum', name: '구동 플라이휠', role: '입력축과 함께 회전합니다.' },
            { id: 'shoe', name: '마찰판·압력판', role: '축력으로 밀착해 토크를 전달합니다.' },
            { id: 'actuator', name: '가압 방향', role: '완전 밀착 시 축력은 2 kN입니다.' }
          ],
          stages: [
            { at: 0, title: '1. 분리', desc: '마찰판과 플라이휠이 떨어져 있습니다. 도해는 완전 밀착할 때의 토크 용량입니다.' },
            { at: 0.12, title: '2. 가압판 접근', desc: '마찰판이 축 방향으로 이동합니다. 내외경비에 따라 접촉할 고리의 너비가 바뀝니다.' },
            { at: 0.55, title: '3. 밀착 · 토크 용량', desc: '두 판이 함께 회전합니다. 같은 축력에서 균일 마모는 압력이 안쪽에 집중되어 균일 압력보다 토크 용량이 작습니다.' },
            { at: 0.85, title: '4. 축력 해제', desc: '마찰판이 떨어져 구동 토크 전달이 끊깁니다. 도해는 완전 밀착 시의 용량을 비교합니다.' }
          ],
          info: { assumptions: '마찰면 한 쌍, 외반경 150 mm, 밀착 시 축력 2 kN입니다. 마찰판은 접촉 즉시 동기화하고 분리 후에는 관성으로 회전하는 이상화 모형입니다.' }
        }
      ],
      params: [
        { key: 'mu', label: '마찰계수 μ', min: 0.15, max: 0.65, step: 0.01, default: 0.35, unit: '' },
        { key: 'arm', label: '피벗비 s/r', min: 0.4, max: 1.0, step: 0.01, default: 0.65, unit: '' }
      ],
      stages: [
        { at: 0.0, title: '1. 작동력 인가', desc: '슈 상단에 작동력 F가 가해집니다. 아래 선도에서 피벗 A를 기준으로 힘의 방향을 확인합니다.' },
        { at: 0.40, title: '2. 모멘트 평형', desc: '자기배력 방향은 마찰 모멘트 Mf가 조작을 도와 N이 급증하고, 역방향은 저항해 제동력이 줄어듭니다.' },
        { at: 0.75, title: '3. 자기록킹 한계', desc: '자기배력 방향에서만 μ·s ≥ a이면 드럼이 스스로 잠깁니다. 역회전 시에는 분모가 a + μ·s입니다.' }
      ],
      parts: [
        { id: 'drum', name: '브레이크 드럼 / 플라이휠', role: '회전 운동에너지 흡수 및 전달' },
        { id: 'shoe', name: '브레이크 슈 / 마찰판', role: '마찰 라이닝 압착으로 제동 토크 발생' },
        { id: 'pivot', name: '고정 피벗 핀', role: '모멘트 평형 기준점 A' },
        { id: 'actuator', name: '작동 실린더', role: '외부 조작력 F 인가' }
      ],
      mount(ctx) {
        const root = new T.Group();
        const c = calc(ctx.params, ctx.variantId);

        if (c.mode === 'disc') {
          // Coaxial disc clutch assembly with grounded baseplate & bearing pedestals
          const rOut = 1.48;
          const rIn = rOut * c.arm;
          const discBaseY = -1.96;
          root.add(makeBasePlate(4.4, 2.2, 0.18, discBaseY, null));
          root.add(makePillowBlock(-1.55, 0, 0.28, discBaseY + 0.18, null));
          root.add(makePillowBlock(1.45, 0, 0.28, discBaseY + 0.18, null));
          const driveGrp = new T.Group();
          const sIn = CAD.cyl(0.28, 0.28, 1.8, 'steelLight', { axis: 'x' });
          sIn.position.x = -1.35;
          const flywheel = CAD.cyl(rOut * 1.05, rOut * 1.05, 0.24, 'die', { axis: 'x', radialSegs: 42, partId: 'drum' });
          flywheel.position.x = -0.34;
          driveGrp.add(sIn, flywheel);
          root.add(driveGrp);

          const drivenGrp = new T.Group();
          const lining = CAD.tubeHollow(rOut, rIn, 0.16, 'hot', { segs: 42, axis: 'x', partId: 'shoe' });
          lining.position.x = 0.08;
          const pressPlate = CAD.cyl(rOut * 1.02, rOut * 1.02, 0.22, 'stock', { axis: 'x', radialSegs: 42, partId: 'shoe' });
          pressPlate.position.x = 0.27;
          const sOut = CAD.cyl(0.28, 0.28, 1.8, 'machined', { axis: 'x' });
          sOut.position.x = 1.25;
          drivenGrp.add(lining, pressPlate, sOut);
          root.add(drivenGrp);

          const clampArr = CAD.arrow3D([1.55, 0.85, 0], [0.42, 0.85, 0], 0xf59e0b, { shaftR: 0.05, headR: 0.13, partId: 'actuator' });
          root.add(clampArr);

          function update(state) {
            const engaged = smooth(state.p, 0.12, 0.55) * (1 - smooth(state.p, 0.85, 1.0));
            drivenGrp.position.x = lerp(0.55, -0.22, engaged);
            const wIn = state.p * TAU * 3.0;
            driveGrp.rotation.x = wIn;
            // C1-smooth angular velocity ramp during slip engagement (p=0.12..0.55) into lockup
            const uSlip = clamp((state.p - 0.12) / 0.43, 0, 1);
            const coast = state.p > 0.85 ? (state.p - 0.85) * 0.65 : 0;
            drivenGrp.rotation.x = TAU * 3.0 * (0.215 * uSlip * uSlip + clamp(Math.min(state.p, 0.85) - 0.55, 0, 0.30) + coast);
            clampArr.position.x = drivenGrp.position.x;
          }

          return {
            root, update,
            anchors() {
              return {
                drum: [-0.34, 1.35, 0.3],
                shoe: [drivenGrp.position.x + 0.08, (rOut + rIn) / 2, 0],
                actuator: [1.1 + drivenGrp.position.x, 0.9, 0.1]
              };
            }
          };
        }

        // Drum brake assembly (exact geometry matching 2D FBD!)
        const r = 1.28;
        const a = 0.50 * r;
        const s = c.arm * r;
        const pivX = r - s, pivY = -a;

        const backPlate = CAD.box(4.4, 3.6, 0.16, 'dark', { bevel: 0.04 });
        backPlate.position.set(0.35, 0, -0.52);
        root.add(backPlate);

        const drumGrp = new T.Group();
        const drum = CAD.tubeHollow(r, r - 0.18, 0.72, 'die', { segs: 48, axis: 'z', partId: 'drum' });
        const hub = CAD.cyl(0.32, 0.32, 0.96, 'steelLight', { axis: 'z' });
        drumGrp.add(drum, hub);
        root.add(drumGrp);

        // Brake shoe arc on right side
        const shoeGrp = new T.Group();
        const shoePts = [];
        const rShoeIn = r + 0.03, rShoeOut = r + 0.24;
        for (let i = 0; i <= 14; i++) {
          const ang = -0.68 + (i / 14) * 1.48;
          shoePts.push([rShoeOut * Math.cos(ang), rShoeOut * Math.sin(ang)]);
        }
        for (let i = 14; i >= 0; i--) {
          const ang = -0.68 + (i / 14) * 1.48;
          shoePts.push([rShoeIn * Math.cos(ang), rShoeIn * Math.sin(ang)]);
        }
        const shoe = CAD.extrude(shoePts, 0.62, c.locked ? 'danger' : 'tool', { bevel: 0.015, partId: 'shoe' });
        shoeGrp.add(shoe);

        // Arm connecting shoe down to pivot A
        const armBar = CAD.box(Math.hypot(r - pivX, -pivY) + 0.25, 0.20, 0.56, 'stock', { bevel: 0.02, partId: 'shoe' });
        armBar.position.set((r + pivX) * 0.5 + 0.05, pivY * 0.65, 0);
        armBar.rotation.z = Math.atan2(-pivY, r - pivX);
        shoeGrp.add(armBar);
        root.add(shoeGrp);

        // Pivot pin
        const pivot = CAD.cyl(0.14, 0.14, 0.96, 'machined', { axis: 'z', partId: 'pivot' });
        pivot.position.set(pivX, pivY, -0.04);
        root.add(pivot);

        // Actuation force arrow F at (r, +a) pushing left
        const fArr = CAD.arrow3D([r + 1.05, a, 0.25], [r + 0.20, a, 0.25], 0xf59e0b, { shaftR: 0.05, headR: 0.13, partId: 'actuator' });
        const fN = CAD.arrow3D([r, 0, 0.42], [r + 0.68, 0, 0.42], 0x38bdf8, { shaftR: 0.04, headR: 0.11 });
        const fFric = CAD.arrow3D([r, 0, 0.42], [r, c.isEnergizing ? 0.85 : -0.85, 0.42], 0xef4444, { shaftR: 0.04, headR: 0.11 });
        const rotArc = CAD.arcArrow3D([0, 0, 0.44], 'z', 0.78, c.isEnergizing ? -0.3 : 1.5, c.isEnergizing ? 1.5 : -0.3, 0x4ade80, { tubeR: 0.036 });
        root.add(fArr, fN, fFric, rotArc);

        const lockRing = makeCircleRing(r + 0.04, 0.04, 0xef4444, 0.36);
        lockRing.visible = c.locked;
        root.add(lockRing);

        function update(state) {
          const dir = c.isEnergizing ? 1 : -1;
          drumGrp.rotation.z = c.locked ? 0 : dir * state.p * TAU * 1.5;
          const squeeze = 0.03 * Math.sin(state.p * Math.PI);
          shoeGrp.position.x = -squeeze;
          const nLen = clamp(c.N / 4000, 0.28, 1.05);
          CAD.updateArrow3D(fN, [r, 0, 0.42], [r + nLen, 0, 0.42]);
          const fLen = clamp(c.mu * nLen * 1.3, 0.20, 1.15);
          CAD.updateArrow3D(fFric, [r, 0, 0.42], [r, dir * fLen, 0.42]);
        }

        return {
          root, update,
          anchors() {
            return {
              drum: [-0.95, 0.85, 0.25],
              shoe: [r + 0.16, 0.35, 0.25],
              pivot: [pivX, pivY, 0.32],
              actuator: [r + 0.65, a, 0.25]
            };
          }
        };
      },
      readout(state) {
        const c = calc(state.params, state.variantId);
        if (c.mode === 'disc') {
          return [
            ['내외경비 r_i/r_o', fmt(c.arm, 2)],
            ['균일마모 T', `${fmt(c.tUW, 1)} N·m`],
            ['균일압력 T', `${fmt(c.tUP, 1)} N·m`],
            ['비율 (UP/UW)', fmt(c.ratio, 3)]
          ];
        }
        return [
          ['수직항력 N', c.locked ? '평형식 한계' : `${fmt(c.N / 1000, 2)} kN`],
          ['제동토크 T', c.locked ? '자기록킹!' : `${fmt(c.T, 0)} N·m`],
          ['자기배력비 μs/a', fmt(c.lockRatio, 2)],
          ['상태', c.locked ? '자기록킹' : c.isEnergizing ? '자기배력' : '자기감력']
        ];
      },
      render2D(state) {
        const c = calc(state.params, state.variantId);
        if (c.mode === 'disc') {
          let out = '';
          const cx = 112, cy = 138, ro = 66, ri = ro * c.arm;
          out += `<circle cx="${cx}" cy="${cy}" r="${ro}" fill="rgba(249,115,22,0.22)" stroke="#f97316" stroke-width="1.8"/>`;
          out += `<circle cx="${cx}" cy="${cy}" r="${ri.toFixed(1)}" fill="#0b1520" stroke="#94a3b8" stroke-width="1.4"/>`;
          out += S.dim(cx, cy, cx + ro, cy, 0, `r_o`, '#f97316');
          out += S.dim(cx, cy - 18, cx + ri, cy - 18, 0, `r_i`, '#94a3b8');

          // Right: radial pressure profiles p(r)
          const ax = { x: 222, y: 68, w: 166, h: 128 };
          out += S.axes({
            x: ax.x, y: ax.y, w: ax.w, h: ax.h,
            xLabel: '반경 r', yLabel: '압력 p(r)',
            xTicks: [[0, 'r_i'], [1, 'r_o']]
          });
          // Uniform pressure
          out += `<line x1="${ax.x}" y1="${ax.y + ax.h * 0.55}" x2="${ax.x + ax.w}" y2="${ax.y + ax.h * 0.55}" stroke="#38bdf8" stroke-width="2.2"/>`;
          // Uniform wear: p ~ 1/r
          const uwPts = [];
          for (let i = 0; i <= 24; i++) {
            const u = i / 24;
            const rNorm = lerp(c.arm, 1, u);
            const pNorm = (0.45 * (1 + c.arm) * 0.5) / rNorm;
            uwPts.push([ax.x + u * ax.w, ax.y + ax.h - clamp(pNorm, 0, 0.95) * ax.h]);
          }
          out += S.polyline(uwPts, '#f59e0b', 2.4);
          out += `<text x="${ax.x + 12}" y="${ax.y + 16}" fill="#f59e0b" font-size="9.5" font-weight="700">균일 마모 (p·r=일정)</text>`;
          out += `<text x="${ax.x + 12}" y="${ax.y + 110}" fill="#38bdf8" font-size="9.5" font-weight="700">균일 압력 (신품)</text>`;
          out += S.badge(210, 248, `T(마모)=${fmt(c.tUW, 1)} N·m  vs  T(압력)=${fmt(c.tUP, 1)} N·m`, '#cbd5e1', 'middle');
          return S.wrap(out, '원판 클러치 마찰면 압력 분포', `μ=${fmt(c.mu, 2)}`);
        }

        // Drum brake shoe FBD
        let out = '';
        const ox = 104, oy = 128, rPx = 72;
        const aPx = 0.50 * rPx, sPx = c.arm * rPx;
        const qx = ox + rPx, qy = oy;
        const pivX = qx - sPx, pivY = oy + aPx;

        // Drum circle arc
        out += `<circle cx="${ox}" cy="${oy}" r="${rPx}" fill="rgba(71,85,105,0.22)" stroke="#64748b" stroke-width="1.6"/>`;
        out += S.arcArrow(ox, oy, 38, c.isEnergizing ? -25 : 135, c.isEnergizing ? 135 : -25, '#4ade80', 'ω');
        // Shoe bar
        out += `<path d="M ${qx + 4} ${oy - aPx} L ${qx + 4} ${oy + 4} L ${pivX} ${pivY}" fill="none" stroke="#f59e0b" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>`;
        out += `<circle cx="${pivX.toFixed(1)}" cy="${pivY.toFixed(1)}" r="5" fill="#2dd4bf" stroke="#0b1520" stroke-width="1.4"/>`;
        out += `<text x="${(pivX - 40).toFixed(1)}" y="${(pivY + 12).toFixed(1)}" fill="#2dd4bf" font-size="10" font-weight="700">피벗 A</text>`;

        // Vectors F, N, fN
        out += S.arrow(qx + 56, oy - aPx, qx + 8, oy - aPx, '#f59e0b', 2.2, 'F', [14, -8]);
        out += S.arrow(qx, qy, qx + 48, qy, '#38bdf8', 2.2, 'N', [14, 12]);
        out += S.arrow(qx, qy, qx, qy + (c.isEnergizing ? -46 : 46), '#ef4444', 2.2, 'μN', c.isEnergizing ? [-18, 0] : [20, 9]);
        out += S.dim(pivX, oy + aPx + 22, qx, oy + aPx + 22, 0, 's', '#94a3b8');

        // Right: self-locking meter μs/a
        const bx = 256, by = 112, bw = 136;
        out += `<text x="${bx}" y="${by - 12}" fill="#e2effa" font-size="10.5" font-weight="700">자기록킹 지수 μs / a</text>`;
        out += `<rect x="${bx}" y="${by}" width="${bw}" height="18" rx="5" fill="#1e293b" stroke="#475569"/>`;
        const fillW = clamp(c.lockRatio / 1.3, 0, 1) * bw;
        out += `<rect x="${bx}" y="${by}" width="${fillW.toFixed(1)}" height="18" rx="5" fill="${c.locked ? '#ef4444' : c.isEnergizing ? '#f59e0b' : '#38bdf8'}"/>`;
        const limX = bx + (1.0 / 1.3) * bw;
        out += `<line x1="${limX.toFixed(1)}" y1="${by - 5}" x2="${limX.toFixed(1)}" y2="${by + 23}" stroke="#ef4444" stroke-width="2"/>`;
        out += `<text x="${limX.toFixed(1)}" y="${by + 36}" text-anchor="middle" fill="#fca5a5" font-size="9.5">${c.isEnergizing ? '1.0 (록킹)' : '1.0 (역회전)'}</text>`;
        out += `<text x="${bx}" y="${by + 62}" fill="#cbd5e1" font-size="10">평형: F·c = N(a ${c.isEnergizing ? '−' : '+'} μs)</text>`;

        out += S.badge(210, 248,
          c.locked ? '자기록킹 발생! (a − μs ≤ 0)' : c.isEnergizing ? `자기배력: 토크 T = ${fmt(c.T, 0)} N·m` : `자기감력: 토크 T = ${fmt(c.T, 0)} N·m`,
          c.locked ? '#fca5a5' : c.isEnergizing ? '#fde68a' : '#7dd3fc', 'middle');
        return S.wrap(out, '드럼 브레이크 슈 모멘트 평형', `μ=${fmt(c.mu, 2)}`);
      },
      annotations(state, stageInfo) {
        const p = state.p ?? state.progress ?? 0;
        const c = calc(state.params, state.variantId);
        if (c.mode === 'disc') {
          const rOut = 1.48, rIn = rOut * c.arm;
          const engaged = smooth(p, 0.12, 0.55) * (1 - smooth(p, 0.85, 1.0));
          const xD = lerp(0.55, -0.22, engaged);
          const idx = stageInfo?.index ?? (p < 0.12 ? 0 : p < 0.55 ? 1 : p < 0.85 ? 2 : 3);
          if (idx === 0) {
            return [
              { kind: 'dim', from: [xD + 0.08, rIn, 0], to: [xD + 0.08, rOut, 0], offset: 20, label: `r_i/r_o = ${fmt(c.arm, 2)}`, color: '#38bdf8' },
              { kind: 'pin', at: [-0.34, 1.32, 0.2], label: '구동 플라이휠', color: '#f59e0b' }
            ];
          }
          if (idx === 1) {
            return [
              { kind: 'vector', from: [xD + 1.45, 0.20, 1.13], to: [xD + 0.42, 0.20, 1.13], label: '축력 F = 2.0 kN', color: '#f59e0b' },
              { kind: 'dim', from: [-0.34, -0.9, 0], to: [xD + 0.08, -0.9, 0], offset: 22, label: '접촉 간극', color: '#2dd4bf' }
            ];
          }
          if (idx === 2) {
            return [
              { kind: 'datum', baseFrom: [-0.14, -1.05, 0], baseTo: [-0.14, 1.05, 0], label: '마찰 접촉면', color: '#2dd4bf' },
              { kind: 'pin', at: [xD + 0.08, (rIn + rOut) * 0.48, 0.35], label: `T_마모 ${fmt(c.tUW, 1)} N·m`, color: '#f59e0b' }
            ];
          }
          return [
            { kind: 'dim', from: [-0.34, -rOut, 0], to: [-0.34, rOut, 0], offset: 26, label: '외반경 150 mm', color: '#38bdf8' },
            { kind: 'pin', at: [xD + 0.27, 0.85, 0.25], label: `T압력 ${fmt(c.tUP, 1)} N·m`, color: '#38bdf8' }
          ];
        }
        const r = 1.28, a = 0.5 * r, pivX = r - c.arm * r, pivY = -a;
        const dir = c.isEnergizing ? 1 : -1;
        const idx = stageInfo?.index ?? (p < 0.40 ? 0 : p < 0.75 ? 1 : 2);
        if (idx === 0) {
          return [
            { kind: 'vector', from: [2.49, a, 0.38], to: [r + 0.33, a, 0.38], label: '조작력 F = 1.0 kN', color: '#f97316' },
            { kind: 'pin', at: [pivX, pivY, 0.83], label: '고정 피벗 A', color: '#2dd4bf' }
          ];
        }
        if (idx === 1) {
          return [
            { kind: 'dim', from: [pivX, pivY, 0.84], to: [r, pivY, 0.84], offset: 18, label: `s/r = ${fmt(c.arm, 2)}`, color: '#38bdf8' },
            { kind: 'vector', from: [r, 0, 0.84], to: [r, dir * 0.85, 0.84], label: c.isEnergizing ? '마찰 μN (배력)' : '마찰 μN (감력)', color: '#ef4444' }
          ];
        }
        return [
          { kind: 'datum', baseFrom: [pivX, -1.35, 0.84], baseTo: [pivX, 0.85, 0.84], label: `μs/a = ${fmt(c.lockRatio, 2)}`, color: '#2dd4bf' },
          { kind: 'pin', at: [r, 0, 0.84], label: c.locked ? '자기잠김 발생!' : `T = ${fmt(c.T, 0)} N·m`, color: c.locked ? '#ef4444' : '#f59e0b' }
        ];
      },
      info: {
        mechanism: '드럼 브레이크에서 마찰력 μN이 피벗 A 주위로 만드는 모멘트 Mf가 조작력 F의 방향을 돕는지(자기배력) 방해하는지(자기감력)에 따라 법선력 N = F·c / (a ∓ μs)이 크게 달라집니다. 자기배력 방향에서 μs ≥ a가 되면 외력 F 없이도 스스로 잠기는 자기록킹이 일어납니다. 원판 클러치는 사용이 진행되면 바깥쪽이 더 빨리 닳아 균일 마모(p·r = 일정) 상태에 수렴합니다.',
        pitfall: '브레이크에서 마찰계수 μ가 설계치보다 커져 자기록킹 문턱을 넘으면 바퀴가 잠겨 제어가 불가능해집니다. 반대로 원판 클러치를 낙관적인 균일 압력 공식으로 설계하면 길들이기 후 토크 용량이 부족해 미끄러집니다.',
        checkQ: '드럼 브레이크의 a/s = 0.77일 때 자기록킹이 시작되는 임계 마찰계수 μ는 얼마일까요?',
        checkA: 'a − μs = 0이므로 μlock = a/s = 0.77입니다. 안전한 제어형 브레이크는 최대 마찰계수보다 훨씬 크게 a/s를 둡니다.',
        assumptions: '집중 접촉점 기반 단순 슈 모멘트 평형 모델(반경 r = 150 mm, a = 0.50 r, F = 1.0 kN)입니다. 실제 긴 슈 설계는 sin θ, cos θ 분포 적분을 사용합니다.',
        refs: [
          ['Drum brake self-energizing', 'https://en.wikipedia.org/wiki/Drum_brake'],
          ['Clutch design basics', 'https://en.wikipedia.org/wiki/Clutch']
        ]
      }
    });
  })();
})();
