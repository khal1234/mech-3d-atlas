/* Pillar 1: Manufacturing & Cutting Mechanics — 8 Interactive 3D Engineering Scenes */
(function () {
  'use strict';

  const T = window.THREE;
  const CAD = window.CAD;
  const S = window.SVG2D;
  const TAU = CAD.TAU;
  const DEG = Math.PI / 180;
  const FLOOR_Y = -2.2;

  function num(v, fallback) {
    return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
  }

  function dynMat(colorHex, opts) {
    return new T.MeshStandardMaterial(Object.assign({
      color: colorHex,
      metalness: 0.35,
      roughness: 0.38,
      side: T.DoubleSide
    }, opts || {}));
  }

  function addGroundedBase(root, w, d, h, topY, partId) {
    const g = new T.Group();
    const plateH = h || 0.24;
    const baseTop = topY !== undefined ? topY : FLOOR_Y + plateH;
    const plate = CAD.box(w, plateH, d, 'dark', { bevel: 0.03 });
    plate.position.y = baseTop - plateH / 2;
    g.add(plate);
    const legH = baseTop - plateH - FLOOR_Y;
    if (legH > 0.04) {
      const lx = w * 0.38, lz = d * 0.34;
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const leg = CAD.box(Math.min(0.45, w * 0.14), legH, Math.min(0.45, d * 0.22), 'die', { bevel: 0.02 });
          leg.position.set(sx * lx, FLOOR_Y + legH / 2, sz * lz);
          g.add(leg);
        }
      }
    }
    if (partId) CAD.tag(g, partId);
    root.add(g);
    return { group: g, topY: baseTop };
  }

  function makeColumnToFloor(x, z, bottomY, topY, w, d, matKey, partId) {
    const h = Math.max(0.05, topY - bottomY);
    const m = CAD.box(w, h, d, matKey || 'die', { bevel: 0.02 });
    m.position.set(x, bottomY + h / 2, z);
    if (partId) CAD.tag(m, partId);
    return m;
  }

  function setWorldArrow(arr, from, to) {
    CAD.updateArrow3D(arr, from, to);
  }

  function makeLine(points, colorHex, opacity) {
    const geo = new T.BufferGeometry().setFromPoints(points);
    const mat = new T.LineBasicMaterial({
      color: colorHex,
      transparent: opacity !== undefined && opacity < 1,
      opacity: opacity !== undefined ? opacity : 1
    });
    return new T.Line(geo, mat);
  }

  function updateHelicalThreadInPlace(mesh, opts) {
    const geo = mesh.geometry;
    const pos = geo.attributes.position;
    const col = geo.attributes.color;
    const R = opts.radius;
    const pitch = opts.pitch;
    const len = opts.length;
    const depth = opts.depth;
    const nX = opts.segX;
    const nA = opts.segA;
    const cutXEnd = -len / 2 + len * CAD.clamp(opts.cutFrac, 0, 1);
    const curFrac = CAD.clamp(opts.curPassFrac, 0, 1);
    const prevFrac = CAD.clamp(opts.prevPassFrac, 0, 1);
    const phaseShift = opts.phase || 0;
    const baseC = new T.Color(CAD.ROLE_COLORS.stock);
    const cutC = new T.Color(CAD.ROLE_COLORS.machined);
    const rootC = new T.Color(0x0b2530);
    const hotC = new T.Color(CAD.ROLE_COLORS.hot);
    const tmp = new T.Color();

    for (let i = 0; i <= nX; i++) {
      const u = i / nX;
      const x = -len / 2 + len * u;
      const endFade = CAD.smooth(x, -len / 2, -len / 2 + pitch * 0.5) * (1 - CAD.smooth(x, len / 2 - pitch * 0.5, len / 2));
      let passMix = prevFrac;
      if (x <= cutXEnd) {
        passMix = curFrac;
      } else {
        const blend = CAD.clamp(1 - (x - cutXEnd) / (pitch * 0.35));
        passMix = CAD.lerp(prevFrac, curFrac, blend);
      }
      const nearTip = Math.exp(-Math.pow((x - cutXEnd) / (pitch * 0.45), 2)) * (opts.activeCut ? 1 : 0);

      for (let j = 0; j <= nA; j++) {
        const a = (j / nA) * TAU;
        let ph = ((x + len / 2) / pitch - a / TAU + phaseShift) % 1;
        if (ph < 0) ph += 1;
        const d = Math.abs(ph - 0.5) * 2;
        const g = CAD.clamp(1 - d * 1.15);
        const localDepth = depth * passMix * endFade * g;
        const r = R - localDepth;
        const idx = i * (nA + 1) + j;
        pos.setXYZ(idx, x, r * Math.cos(a), r * Math.sin(a));
        tmp.copy(baseC);
        if (passMix > 0.02 && g > 0.05) {
          tmp.lerp(cutC, CAD.clamp(g * 1.15 * passMix));
          tmp.lerp(rootC, CAD.clamp((g - 0.52) * 1.05 * passMix));
        }
        if (nearTip > 0.08 && g > 0.25) {
          tmp.lerp(hotC, nearTip * 0.72);
        }
        col.setXYZ(idx, tmp.r, tmp.g, tmp.b);
      }
    }
    pos.needsUpdate = true;
    col.needsUpdate = true;
    geo.computeVertexNormals();
  }

  /* =========================================================================
   * 1. orthogonal-oblique-cutting
   * ========================================================================= */
  function merchantShearAngle(alphaDeg, betaDeg) {
    return CAD.clamp(45 + 0.5 * alphaDeg - 0.5 * betaDeg, 12, 58);
  }

  window.registerScene({
    id: 'orthogonal-oblique-cutting',
    title: '직교절삭 전단각 vs 3차원 경사절삭',
    enTitle: 'Orthogonal Shear Plane & Oblique Chip Flow',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '21장 · 절삭 원리',
    question: '경사각과 마찰각이 변할 때 전단면과 칩이 흘러나가는 방향은 어떻게 달라질까요?',
    thumbAt: 0.45,
    camera: { pos: [3.2, 2.8, 7.2], target: [0.0, -0.35, 0.0], fov: 35, span: 5.4 },
    hasCutaway: false,
    period: 10,
    rebuildOnParam: false,
    variants: [
      { id: 'orthogonal', label: '2D 직교절삭(전단면·칩 두께비)', presetParams: { alpha: 12, beta: 26 }, hiddenParams: ['incl'] },
      { id: 'oblique', label: '3D 경사절삭(옆으로 흐르는 칩)', presetParams: { alpha: 14, beta: 26, incl: 30 } }
    ],
    params: [
      { key: 'alpha', label: '경사각 α', min: -10, max: 25, step: 1, default: 12, unit: '°' },
      { key: 'beta', label: '마찰각 β', min: 15, max: 40, step: 1, default: 26, unit: '°' },
      { key: 'incl', label: '날 경사각 i', min: 0, max: 40, step: 2, default: 30, unit: '°' }
    ],
    stages: [
      { at: 0.0, title: '1. 소재 진입', desc: '미변형 칩 두께 t₀ 층이 공구 인선(절삭날)으로 직진 진입합니다.' },
      { at: 0.25, title: '2. 전단 변형', desc: 'Merchant 전단각 φ로 기울어진 전단면에서 집중 소성 전단이 일어납니다.' },
      { at: 0.55, title: '3. 칩 배출', desc: '직교절삭은 면내 칩으로, 경사절삭은 날 경사각 i 방향 나선 칩으로 배출됩니다.' },
      {at:.80,title:'4. 힘과 속도',desc:s=>s.variantId==='oblique'?'수치와 화살표는 직교 단면 근사입니다. 칩의 측면 유동은 3D에서 확인합니다.':'힘의 분해와 속도 삼각형을 비교합니다. 화살표 길이는 정규화했습니다.'}
    ],
    parts: [
      { id: 'base', name: '다이나모미터 베드', role: '공작물 지지 및 절삭력(F_c·F_t) 계측 받침' },
      { id: 'work', name: '공작물 소재', role: '미변형 칩 두께 t₀가 절삭되는 연성 금속 블록' },
      { id: 'tool', name: '절삭공구 인서트', role: '경사각 α·여유각 γ를 형성하는 초경 절삭날' },
      { id: 'shear', name: '전단면(φ)', role: '소성 전단 변형이 집중되어 칩이 생성되는 얇은 면' },
      { id: 'chip', name: '배출 칩', role: '경사면을 따라 흐르며 두께 t_c로 두꺼워진 절삭 칩' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isOblique = ctx.variantId === 'oblique';
      const base = addGroundedBase(root, 6.2, 3.0, 0.28, -1.65, 'base');
      const table = CAD.box(5.6, 0.42, 2.3, 'die', { bevel: 0.03, partId: 'base' });
      table.position.y = base.topY + 0.21;
      root.add(table);
      const railL = CAD.box(5.6, 0.14, 0.24, 'steelLight', { partId: 'base' });
      railL.position.set(0, base.topY + 0.49, 0.86);
      const railR = railL.clone();
      railR.position.z = -0.86;
      root.add(railL, railR);

      const workTopY = base.topY + 0.56 + 1.1; // -0.0 - wait: -1.65+0.56 = -1.09 -> +1.1 = +0.01
      const workY0 = base.topY + 0.56;
      const workGrp = new T.Group();
      CAD.tag(workGrp, 'work');
      const uncutMat = dynMat(CAD.ROLE_COLORS.stock, { metalness: 0.55, roughness: 0.32 });
      const cutMat = dynMat(CAD.ROLE_COLORS.machined, { metalness: 0.30, roughness: 0.30, emissive: 0x0b3b36, emissiveIntensity: 0.2 });

      const workLower = new T.Mesh(new T.BoxGeometry(3.8, 0.82, 1.38), uncutMat);
      workLower.position.set(-0.2, workY0 + 0.41, 0);
      CAD.addEdges(workLower, 28);
      workGrp.add(workLower);

      const workMachinedTop = new T.Mesh(new T.BoxGeometry(2.1, 0.04, 1.40), cutMat);
      workMachinedTop.position.set(0.65, workY0 + 0.83, 0);
      workGrp.add(workMachinedTop);

      const layerMesh = new T.Mesh(new T.BoxGeometry(1.0, 0.38, 1.38), uncutMat);
      let lastLayerKey = '';
      workGrp.add(layerMesh);
      // Vise clamping jaws gripping workLower cleanly on top of the bed rails (zero rail overlap)
      const viseGrp = new T.Group();
      for (const sz of [-1, 1]) {
        const jaw = CAD.box(2.15, 0.34, 0.175, 'die', { bevel: 0.015, partId: 'base' });
        jaw.position.set(0, workY0 + 0.17, sz * 0.78);
        const railLip = CAD.box(0.56, 0.138, 0.055, 'steelLight', { partId: 'base' });
        railLip.position.set(0, base.topY + 0.49, sz * 1.01);
        viseGrp.add(jaw, railLip);
      }
      workGrp.add(viseGrp);
      root.add(workGrp);

      // Toolholder grounded via rigid vertical column mounted flush on rear bed plate
      const postSupport = makeColumnToFloor(1.95, -1.32, base.topY + 0.002, 1.24, 0.58, 0.32, 'die', 'tool');
      const crossArm = CAD.box(1.9, 0.32, 1.48, 'die', { bevel: 0.02, partId: 'tool' });
      crossArm.position.set(1.25, 1.06, -0.70);
      // Swiveling turret clamping collar so oblique inclination keeps flush mechanical support
      const swivelCollar = CAD.cyl(0.60, 0.64, 0.30, 'steelLight', { radialSegs: 32, partId: 'tool' });
      swivelCollar.position.set(0.62, 0.90, -0.02);
      const swivelBoss = CAD.cyl(0.32, 0.36, 0.42, 'dark', { radialSegs: 24, partId: 'tool' });
      swivelBoss.position.set(0.62, 1.06, -0.02);
      const toolPivot = new T.Group();
      CAD.tag(toolPivot, 'tool');
      root.add(postSupport, crossArm, swivelCollar, swivelBoss, toolPivot);

      const toolShapePts = [
        [0, 0],
        [0.14, 1.25],
        [1.15, 1.25],
        [1.15, 0.26]
      ];
      const toolWedge = CAD.extrude(toolShapePts, 1.68, 'tool', { partId: 'tool' });
      toolPivot.add(toolWedge);

      // Shear plane ribbon
      const shearMat = dynMat(CAD.ROLE_COLORS.hot, { transparent: true, opacity: 0.82, emissive: 0xc2410c, emissiveIntensity: 0.55 });
      const shearPlane = new T.Mesh(new T.BoxGeometry(1.0, 0.06, 1.44), shearMat);
      shearPlane.userData.noCollision = true;
      CAD.tag(shearPlane, 'shear');
      root.add(shearPlane);

      // Chip assembly
      const chipMat = dynMat(0xfb923c, { metalness: 0.45, roughness: 0.32, emissive: 0x7c2d12, emissiveIntensity: 0.22 });
      const orthoChipGrp = new T.Group();
      CAD.tag(orthoChipGrp, 'chip');
      const chipStraight = new T.Mesh(new T.BoxGeometry(0.55, 1.0, 1.36), chipMat);
      CAD.addEdges(chipStraight, 30);
      orthoChipGrp.add(chipStraight);
      root.add(orthoChipGrp);

      const obliqueChipGrp = new T.Group();
      CAD.tag(obliqueChipGrp, 'chip');
      let lastObliqueKey = '';
      let obliqueMesh = null;
      root.add(obliqueChipGrp);

      // 3D Force & velocity vectors
      const arrV = CAD.arrow3D([0, 0, 0], [1, 0, 0], 0x38bdf8, { shaftR: 0.04, headR: 0.11, headLen: 0.24 });
      const arrFc = CAD.arrow3D([0, 0, 0], [-1, 0, 0], 0xf59e0b, { shaftR: 0.036, headR: 0.10, headLen: 0.22 });
      const arrFt = CAD.arrow3D([0, 0, 0], [0, 1, 0], 0xef4444, { shaftR: 0.036, headR: 0.10, headLen: 0.22 });
      const arrVs = CAD.arrow3D([0, 0, 0], [-1, 1, 0], 0x2dd4bf, { shaftR: 0.032, headR: 0.09, headLen: 0.20 });
      const arrReact = CAD.arrow3D([0, 0, 0], [-1, 0, 0], 0xd97706, { shaftR: 0.026, headR: 0.075, headLen: 0.18 });
      root.add(arrV, arrFc, arrFt, arrVs, arrReact);

      const tipX = 0.0;
      const tipY = workY0 + 0.84;

      function update(state) {
        const p = CAD.clamp(state.p, 0, 1);
        const alpha = num(state.params.alpha, 12);
        const beta = num(state.params.beta, 26);
        const phi = merchantShearAngle(alpha, beta);
        const alphaR = alpha * DEG;
        const phiR = phi * DEG;
        const t0 = 0.36;
        const rc = Math.sin(phiR) / Math.max(0.18, Math.cos(phiR - alphaR));
        const tc = CAD.clamp(t0 / Math.max(0.22, rc), 0.26, 0.92);

        // Workpiece advances toward tool (+X) smoothly from left; front face matches oblique cutting inclination!
        const inclDeg = isOblique ? num(state.params.incl, 30) : 0;
        const inclR = inclDeg * DEG;
        const shift = CAD.lerp(-1.15, 0.35, p);
        workLower.position.x = -0.25 + shift * 0.5;
        viseGrp.position.x = workLower.position.x;
        const uncutLen = Math.max(0.55, 2.35 - p * 1.15);
        const layerKey = `${uncutLen.toFixed(3)}_${inclDeg.toFixed(1)}`;
        if (layerKey !== lastLayerKey) {
          lastLayerKey = layerKey;
          const dz = 0.69, skewX = dz * Math.tan(inclR);
          const lShape = new T.Shape([
            new T.Vector2(-uncutLen, -dz),
            new T.Vector2(tipX - skewX - 0.014, -dz),
            new T.Vector2(tipX + skewX - 0.014, dz),
            new T.Vector2(-uncutLen, dz)
          ]);
          const newGeo = new T.ExtrudeGeometry(lShape, { depth: 0.38, bevelEnabled: false });
          newGeo.rotateX(Math.PI / 2);
          layerMesh.geometry.dispose();
          layerMesh.geometry = newGeo;
        }
        layerMesh.position.set(0, tipY + 0.37, 0);
        workMachinedTop.scale.set(Math.max(0.1, 0.4 + p * 1.1), 1, 1);
        workMachinedTop.position.set(tipX + (0.4 + p * 1.1) / 2, tipY - 0.01, 0);

        // Tool rake angle & oblique inclination
        toolPivot.position.set(tipX, tipY, 0);
        toolPivot.rotation.set(0, inclR, -alphaR);

        // Shear plane orientation
        const ls = t0 / Math.max(0.22, Math.sin(phiR));
        shearPlane.scale.set(ls, 1, isOblique ? 1 / Math.max(0.7, Math.cos(inclR)) : 1);
        shearPlane.position.set(
          tipX - (ls / 2) * Math.cos(phiR),
          tipY + (ls / 2) * Math.sin(phiR),
          0
        );
        shearPlane.rotation.set(0, inclR, -phiR);

        // Update chip geometry
        if (!isOblique) {
          orthoChipGrp.visible = true;
          obliqueChipGrp.visible = false;
          const chipLen = CAD.lerp(0.65, 1.95, p);
          orthoChipGrp.position.set(tipX, tipY, 0);
          orthoChipGrp.rotation.set(0, 0, -alphaR);
          chipStraight.scale.set(tc / 0.55, chipLen, 1);
          chipStraight.position.set(-tc / 2 + 0.02, chipLen / 2, 0);
        } else {
          orthoChipGrp.visible = false;
          obliqueChipGrp.visible = true;
          const key=alpha+'_'+inclDeg+'_'+Math.round(p*20);
          if (key !== lastObliqueKey) {
            lastObliqueKey = key;
            if (obliqueMesh) {
              obliqueChipGrp.remove(obliqueMesh);
              CAD.dispose(obliqueMesh);
            }
            const turns = CAD.lerp(0.75, 2.35, p);
            obliqueMesh = CAD.helixRibbon({
              radius: 0.24 + (40 - inclDeg) * 0.004,
              pitch: 0.14 + inclDeg * 0.011,
              turns,
              thickness: CAD.clamp(tc * 0.18, 0.06, 0.12),
              mat: 'hot',
              partId: 'chip'
            });
            obliqueChipGrp.add(obliqueMesh);
          }
          obliqueChipGrp.position.set(tipX - 0.18, tipY + 0.55, 0.05);
          obliqueChipGrp.rotation.set(0.35, -Math.PI * 0.42 + inclR * 0.5, 0.55 - alphaR * 0.5);
        }

        // Vectors at tool edge (in front plane z=0.80 for readability) + reaction force on vise base
        const fz = 0.80;
        setWorldArrow(arrV, [tipX - 1.55, tipY + t0 / 2, fz], [tipX - 0.55, tipY + t0 / 2, fz]);
        setWorldArrow(arrFc, [tipX + 0.15, tipY + 0.02, fz], [tipX + 1.45, tipY + 0.02, fz]);
        setWorldArrow(arrReact, [workLower.position.x + 0.55, workY0 + 0.18, 0.96], [workLower.position.x - 0.55, workY0 + 0.18, 0.96]);
        const thrust=1.3*Math.tan((beta-alpha)*DEG);
        arrFt.visible=Math.abs(thrust)>.01;
        if(arrFt.visible)setWorldArrow(arrFt,[tipX+.15,tipY+.02,fz],[tipX+.15,tipY+.02+thrust,fz]);
        setWorldArrow(arrVs, [tipX, tipY + 0.05, fz], [
          tipX - Math.cos(phiR) * 0.95,
          tipY + 0.05 + Math.sin(phiR) * 0.95,
          fz
        ]);
      }

      function anchors() {
        return {
          base: [-1.8, base.topY + 0.22, 0.95],
          work: [-1.3, workY0 + 0.45, 0.72],
          tool: [0.65, tipY + 0.65, 0.65],
          shear: [-0.35, tipY + 0.25, 0.72],
          chip: isOblique ? [0.15, tipY + 1.15, 0.65] : [-0.25, tipY + 1.35, 0.55]
        };
      }

      return { root, update, anchors };
    },
    readout(state) {
      const alpha = num(state.params.alpha, 12);
      const beta = num(state.params.beta, 26);
      const phi = merchantShearAngle(alpha, beta);
      const rc = Math.sin(phi * DEG) / Math.max(0.18, Math.cos((phi - alpha) * DEG));
      const mu = Math.tan(beta * DEG);
      return [
        [state.variantId==='oblique'?'직교 단면 근사 φ':'전단각 φ',phi.toFixed(1)+'°'],
        [state.variantId==='oblique'?'단면 칩 두께비 r':'칩 두께비 r',rc.toFixed(2)],
        ['마찰계수 μ', `${mu.toFixed(2)}`],
        [state.variantId === 'oblique' ? '날 경사각 i' : '직교 조건', state.variantId === 'oblique' ? `${num(state.params.incl, 30).toFixed(0)}° (나선 칩)` : 'i = 0° (평면)']
      ];
    },
    render2D(state) {
      const alpha = num(state.params.alpha, 12);
      const beta = num(state.params.beta, 26);
      const phi = merchantShearAngle(alpha, beta);
      const alphaR = alpha * DEG, betaR = beta * DEG, phiR = phi * DEG;
      const mu = Math.tan(betaR);

      // Left half: Merchant's force circle (centered at cx=112, cy=128)
      const cx = 112, cy = 128, R = 68;
      const P0x = cx - R, P0y = cy; // origin of resultant Rvec
      const P1x = cx + R, P1y = cy; // end of Rvec (diameter)
      const angR=betaR-alphaR;
      const rx = P0x + 2 * R * Math.cos(angR) * Math.cos(angR);
      const ry = P0y + 2 * R * Math.cos(angR) * Math.sin(angR);
      const phiEndX=P0x+2*R*Math.cos(phiR+angR)**2;
      const phiEndY=P0y+2*R*Math.cos(phiR+angR)*Math.sin(phiR+angR);

      let svg = '';
      svg += S.badge(116, 48, "Merchant 절삭력 원", '#e2effa', 'middle');
      svg += `<circle cx="${cx}" cy="${cy}" r="${R}" fill="rgba(30,41,59,.35)" stroke="#64748b" stroke-width="1.3" stroke-dasharray="4 3"/>`;
      svg += S.arrow(P0x, P0y, P1x, P1y, '#f59e0b', 2.0, 'R', [0, -8]);
      svg+=S.arrow(P0x,P0y,rx,ry,'#2dd4bf',1.9);
      svg+=S.arrow(rx,ry,P1x,P1y,'#ef4444',1.8);
      svg += `<line x1="${P0x.toFixed(1)}" y1="${P0y.toFixed(1)}" x2="${phiEndX.toFixed(1)}" y2="${phiEndY.toFixed(1)}" stroke="#fb923c" stroke-width="1.9"/>`;
      svg += `<line x1="${phiEndX.toFixed(1)}" y1="${phiEndY.toFixed(1)}" x2="${P1x.toFixed(1)}" y2="${P1y.toFixed(1)}" stroke="#94a3b8" stroke-width="1.2" stroke-dasharray="3 2"/>`;
      svg+=S.badge(58,211,'F_c','#2dd4bf');
      svg+=S.badge(112,211,'F_t','#ef4444');
      svg+=S.badge(166,211,'F_s','#fb923c');
      svg += S.badge(cx, 224, `φ = 45°+α/2−β/2 = ${phi.toFixed(1)}°`, '#fb923c', 'middle');
      svg += S.badge(cx, 244, `α=${alpha}°  β=${beta}°  μ=${mu.toFixed(2)}`, '#94a3b8', 'middle');

      // Right half: Velocity triangle — V_c = V + V_s (Galilean relative velocity: V right, V_s up-left, V_c up-right along rake)
      const vx0 = 262, vy0 = 198;
      const vLen = 110;
      const vx1 = vx0 + vLen, vy1 = vy0;
      const cosP = Math.cos(phiR), sinP = Math.sin(phiR);
      const vcLen = (vLen * sinP) / Math.max(0.25, Math.cos(phiR - alphaR));
      const vcx = vx0 + vcLen * Math.sin(alphaR);
      const vcy = vy0 - vcLen * Math.cos(alphaR);
      const clx = CAD.clamp(vcx, 250, 396);
      const cly = CAD.clamp(vcy, 72, 184);

      svg += `<line x1="234" y1="42" x2="234" y2="254" stroke="#1f3448" stroke-width="1"/>`;
      svg += S.badge(324, 48, '절삭 속도 삼각형 (V_c = V + V_s)', '#e2effa', 'middle');
      svg += S.arrow(vx0, vy0, vx1, vy1, '#38bdf8', 2.2, 'V', [0, 16]);
      svg += S.arrow(vx1, vy1, clx, cly, '#2dd4bf', 2.1, 'V_s', [16, -4]);
      svg += S.arrow(vx0, vy0, clx, cly, '#fb923c', 2.1, 'V_c', [-16, -4]);
      svg += S.arcArrow(vx1, vy1, 30, 180 - Math.min(60, phi), 180, '#2dd4bf', 'φ');
      svg+=S.badge(324,232,'두께비 r = '+(sinP/Math.cos(phiR-alphaR)).toFixed(2),'#38bdf8');
      svg += S.badge(324, 250, state.variantId === 'oblique' ? `경사절삭: 칩 유동각 η_c ≈ i (${num(state.params.incl, 30)}°)` : '직교절삭: V_c ⊥ 절삭날 (η_c = 0°)', '#94a3b8', 'middle');

      return S.wrap(svg,state.variantId==='oblique'?'경사절삭 · 직교 단면 근사':'직교절삭 · 힘과 속도','φ = '+phi.toFixed(1)+'°');
    },
    info: {
      mechanism: '직교절삭에서는 공구 절삭날이 절삭속도 V에 수직으로 놓여 전단면(각도 φ)을 따라 2차원 소성 전단이 발생합니다. Merchant 최소 에너지 원리 φ = 45° + α/2 − β/2에 따라 경사각 α를 키우거나 마찰각 β를 줄이면 전단면이 짧아지고 절삭력이 감소합니다. 경사절삭에서는 날이 i만큼 기울어 칩이 측면 유동각(η_c ≈ i)을 가지고 나선형으로 말려 배출됩니다.',
      pitfall: '전단각 φ를 고정된 물성치로 오해하기 쉽지만, 공구 경사각 α와 칩-공구 계면 마찰각 β에 따라 실시간으로 변합니다. 마찰(β)이 커지면 φ가 작아져 칩이 두꺼워지고 발열이 급증합니다.',
      checkQ:'경사각 α가 일정할 때 마찰각 β가 줄어들면 칩 두께는 어떻게 바뀝니까?',
      checkA:'Merchant 모형에서 전단각 φ가 커지면 칩 두께비 r = sinφ / cos(φ−α)가 증가해 칩이 얇아집니다.',
      assumptions:'연속 칩과 정상상태를 가정합니다. 경사절삭의 전단각·힘·속도는 직교 단면 근사이고 옆으로 흐르는 칩은 칩 유동각 근사(α_c ≈ i)로 표현했으며 날 경사각 i와 마찰각 β는 독립 조절합니다.',
      refs: [
        ['Wikipedia · Machining & Orthogonal Cutting', 'https://en.wikipedia.org/wiki/Machining'],
        ['MIT OpenCourseWare · Manufacturing Processes', 'https://ocw.mit.edu']
      ]
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const alpha = num(state.params?.alpha, 12);
      const beta = num(state.params?.beta, 26);
      const isObl = state.variantId === 'oblique' || state.variantIndex === 1;
      const phi = merchantShearAngle(alpha, beta);
      const phiR = phi * DEG, aR = alpha * DEG, t0 = 0.36;
      const tipY = -1.65 + 0.56 + 0.84;
      const rc = Math.sin(phiR) / Math.max(0.18, Math.cos(phiR - aR));
      const tc = CAD.clamp(t0 / Math.max(0.22, rc), 0.26, 0.92);
      const idx = stageInfo?.index ?? (p < 0.25 ? 0 : p < 0.55 ? 1 : p < 0.80 ? 2 : 3);
      if (idx === 0) return [
        { kind: 'dim', from: [-1.1, tipY, 0.72], to: [-1.1, tipY + t0, 0.72], offset: -26, label: '미변형 두께 t₀', color: '#38bdf8' },
        { kind: 'vector', from: [-1.55, tipY + 0.18, 0.92], to: [-0.55, tipY + 0.18, 0.92], label: '절삭속도 V', color: '#38bdf8' }
      ];
      if (idx === 1) {
        const ls = t0 / Math.max(0.22, Math.sin(phiR));
        return [
          { kind: 'datum', baseFrom: [-1.35, tipY, 0.74], baseTo: [0.35, tipY, 0.74], basePt: [-ls * Math.cos(phiR), tipY, 0.74], currPt: [-ls * Math.cos(phiR), tipY + ls * Math.sin(phiR), 0.74], label: `전단각 φ=${phi.toFixed(1)}°`, color: '#fb923c' },
          { kind: 'dim', from: [0, tipY, 0.72], to: [-ls * Math.cos(phiR), tipY + ls * Math.sin(phiR), 0.72], offset: -22, label: '전단면 길이', color: '#2dd4bf' }
        ];
      }
      if (idx === 2) return isObl ? [
        { kind: 'vector', from: [-0.38, tipY + 0.96, 0.25], to: [0.05, tipY + 1.56, 0.78], label: `날 경사 i=${num(state.params?.incl, 30)}°`, color: '#fb923c' },
        { kind: 'datum', baseFrom: [-0.92, tipY + 0.36, -0.30], baseTo: [0.92, tipY + 0.36, -0.30], label: '나선 칩 유동', color: '#2dd4bf' }
      ] : [
        { kind: 'vector', from: [-0.08, tipY + 0.3, 0.65], to: [-0.08 + Math.sin(aR) * 0.95, tipY + 0.3 + Math.cos(aR) * 0.95, 0.65], label: '칩 속도 V_c', color: '#fb923c' },
        { kind: 'dim', from: [0, tipY + 0.55, 0.72], to: [-tc * Math.cos(aR), tipY + 0.55 - tc * Math.sin(aR), 0.72], offset: 24, label: `두께비 r=${rc.toFixed(2)}`, color: '#2dd4bf' }
      ];
      const thrust = 1.3 * Math.tan((beta - alpha) * DEG);
      return [
        { kind: 'vector', from: [0.15, tipY + 0.02, 0.80], to: [1.45, tipY + 0.02, 0.80], label: '주분력 F_c', color: '#f59e0b' },
        { kind: 'vector', from: [0.15, tipY + 0.02, 0.80], to: [0.15, tipY + 0.02 + thrust, 0.80], label: '배분력 F_t', color: '#ef4444' }
      ];
    }
  });

  /* =========================================================================
   * 2. chip-bue-feedmarks
   * ========================================================================= */
  window.registerScene({
    id: 'chip-bue-feedmarks',
    title: '칩의 3유형·구성인선과 노즈 반경 이송 자국',
    enTitle: 'Chip Types, Built-Up Edge & Nose-Radius Feed Marks',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '21장 · 절삭 원리',
    question: '이송량 f와 노즈 반경 R, 그리고 구성인선은 가공면 거칠기에 어떤 흔적을 남길까요?',
    thumbAt: 0.55,
    camera: { pos: [3.2, 3.0, 7.6], target: [0.0, -0.35, 0.0], fov: 35, span: 5.8 },
    hasCutaway: false,
    period: 11,
    rebuildOnParam: false,
    variants: [
      {id:'types',label:'연속·톱니·불연속 칩 비교',hiddenParams:['feed','noseR'],
        stages:[
          {at:0,title:'세 시편 비교',desc:'왼쪽부터 연속 칩, 톱니 칩, 불연속 칩을 비교합니다.'},
          {at:.3,title:'연속 칩',desc:'왼쪽 시편의 칩이 끊어지지 않고 이어집니다.'},
          {at:.62,title:'톱니 칩',desc:'가운데 시편에서 국부 전단으로 주기적인 마디가 나타납니다.'},
          {at:.84,title:'불연속 칩',desc:'오른쪽에서는 짧은 조각이 분리되어 떨어집니다.'}
        ]},
      { id: 'feedmarks', label: '노즈 반경 R 이송 자국과 구성인선', presetParams: { feed: 0.45, noseR: 0.8 } }
    ],
    params: [
      { key: 'feed', label: '이송량 f', min: 0.1, max: 0.6, step: 0.05, default: 0.30, unit: 'mm/rev' },
      { key: 'noseR', label: '노즈 반경 R', min: 0.4, max: 1.6, step: 0.1, default: 0.8, unit: 'mm' }
    ],
    stages: [
      {at:0,title:'1. 선삭 시작',desc:'노즈 반경 R인 공구를 매 회전마다 이송량 f만큼 전진시킵니다.'},
      { at: 0.30, title: '2. 칩 형성·BUE', desc: '저속 연성 절삭에서는 날 끝에 구성인선(BUE)이 응착되어 유효 경사각이 바뀝니다.' },
      { at: 0.62, title: '3. 파단·탈락', desc: '불안정한 BUE가 떨어져 나가 가공면에 스크래치와 요철을 남깁니다.' },
      { at: 0.84, title: '4. 거칠기 포락선', desc: '노즈 반경 R과 이송 f가 이론 최대 거칠기 R_t ≈ f²/(8R)를 결정합니다.' }
    ],
    parts: [
      { id: 'bench', name: '비교 정반 베드', role: '3종 절삭 시편과 선삭 시험대를 고정하는 기준면' },
      { id: 'work', name: '공작물 시편', role: '연성강·티타늄·주철 특성의 가공 대상 소재' },
      { id: 'tool', name: '노즈 반경 공구', role: '인선 반경 R로 이송 자국을 형성하는 절삭 인서트' },
      { id: 'chip', name: '절삭 칩', role: '연속·톱니·불연속 형태로 배출되는 변형 층' },
      { id: 'bue', name: '구성인선(BUE)', role: '날 끝에 고압 응착·탈락하며 표면 거칠기를 악화시키는 덩어리' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isFeed = ctx.variantId === 'feedmarks';
      const bench = addGroundedBase(root, 6.8, 3.0, 0.28, -1.65, 'bench');
      const deckY = bench.topY;

      // Variant 0: 3 genuine orthogonal-cutting cutaway stations (Continuous / BUE-Serrated / Discontinuous)
      const typesGrp = new T.Group();
      const labelsX = [-2.22, 0.0, 2.22];
      const segChips = [];
      const discChips = [];
      let contRibbon = null;
      let bueWedge = null;
      let shedMarks = [];
      const cutLocalX = 0.08;

      labelsX.forEach((sx, idx) => {
        const matWork = idx === 2 ? 'die' : (idx === 1 ? 'steelLight' : 'stock');
        // Stepped workpiece: lower base + LEFT uncut layer t0 feeding RIGHT (+X) into tool tip + RIGHT machined finish strip
        const wBase = CAD.box(1.72, 0.56, 1.08, matWork, { partId: 'work' });
        wBase.position.set(sx, deckY + 0.28, 0);
        // Vise clamping jaws holding each specimen onto the bench deck
        for (const sz of [-1, 1]) {
          const vJaw = CAD.box(1.52, 0.22, 0.14, 'dark', { partId: 'bench' });
          vJaw.position.set(sx, deckY + 0.11, sz * 0.62);
          typesGrp.add(vJaw);
        }
        const uncutW = idx === 1 ? 0.84 : 0.94;
        const uncutT0 = CAD.box(uncutW, 0.28, 1.06, matWork, { partId: 'work' });
        uncutT0.position.set(sx - 0.86 + uncutW * 0.5, deckY + 0.70, 0);
        const cutFinish = CAD.box(0.78, 0.05, 1.10, 'machined', { partId: 'work' });
        cutFinish.position.set(sx + 0.47, deckY + 0.585, 0);
        const feedArr = CAD.arrow3D([sx - 0.65, deckY + 0.24, 0.66], [sx + 0.48, deckY + 0.24, 0.66], 0x0ea5e9, { shaftR: 0.028, headR: 0.075, headLen: 0.16 });
        typesGrp.add(wBase, uncutT0, cutFinish, feedArr);

        // True sharp wedge cutting tool (positive rake α=+14° facing left, bottom clearance γ=7°)
        const wedgePts = [
          [0.0, 0.0],
          [0.62, 0.08],
          [0.62, 0.96],
          [0.24, 0.96]
        ];
        const toolWedge = CAD.extrude(wedgePts, 0.98, 'tool', { partId: 'tool' });
        toolWedge.position.set(sx + cutLocalX, deckY + 0.58, 0);
        const shank = CAD.box(0.42, 0.62, 0.98, 'dark', { partId: 'tool' });
        shank.position.set(sx + cutLocalX + 0.44, deckY + 1.56, 0);
        const sup = makeColumnToFloor(sx + cutLocalX + 0.44, -0.82, deckY, deckY + 1.78, 0.28, 0.30, 'dark', 'tool');
        const arm = CAD.box(0.28, 0.18, 0.86, 'dark', { partId: 'tool' });
        arm.position.set(sx + cutLocalX + 0.44, deckY + 1.74, -0.38);
        typesGrp.add(toolWedge, shank, sup, arm);
      });

      // Station 0 (Left): Continuous smooth chip ribbon emerging DIRECTLY from tool tip shear plane
      const sx0 = labelsX[0];
      const ribPts = [];
      for (let i = 0; i <= 28; i++) {
        const u = i / 28;
        if (u < 0.38) {
          const v = u / 0.38;
          ribPts.push(new T.Vector3(sx0 + cutLocalX + 0.02 + v * 0.16, deckY + 0.64 + v * 0.54, 0));
        } else {
          const v = (u - 0.38) / 0.62;
          const a = -Math.PI * 0.05 + v * Math.PI * 2.1;
          const rc = CAD.lerp(0.32, 0.18, v);
          ribPts.push(new T.Vector3(sx0 + cutLocalX - 0.14 + rc * Math.cos(a), deckY + 1.24 + rc * Math.sin(a), 0));
        }
      }
      const ribShape = new T.Shape();
      ribShape.moveTo(-0.045, -0.44); ribShape.lineTo(0.045, -0.44);
      ribShape.lineTo(0.045, 0.44); ribShape.lineTo(-0.045, 0.44); ribShape.closePath();
      const ribCurve = new T.CatmullRomCurve3(ribPts);
      const ribGeo = new T.TubeGeometry(ribCurve, 44, 0.085, 8, false);
      ribGeo.scale(1, 1, 2.8);
      contRibbon = new T.Mesh(ribGeo, CAD.mat.machined);
      CAD.tag(contRibbon, 'chip');
      typesGrp.add(contRibbon);

      // Station 1 (Center): Adhered BUE wedge right on tool nose + connected serrated sawtooth chain
      const sx1 = labelsX[1];
      bueWedge = CAD.extrude([[-0.068, 0.012], [0.002, 0.012], [0.032, 0.145], [-0.048, 0.105]], 0.94, 'danger', { partId: 'bue' });
      bueWedge.position.set(sx1 + cutLocalX - 0.005, deckY + 0.585, 0);
      typesGrp.add(bueWedge);
      for (let i = 0; i < 7; i++) {
        const w = CAD.extrude([[0, 0], [0.18, 0.0], [0.16, 0.18], [0.02, 0.11]], 0.82, i % 2 === 0 ? 'hot' : 'copper', { partId: 'chip' });
        typesGrp.add(w);
        segChips.push(w);
      }
      for (let i = 0; i < 3; i++) {
        const sm = CAD.box(0.11, 0.035, 0.72, 'danger', { partId: 'bue' });
        sm.userData.noCollision = true;
        sm.position.set(sx1 + cutLocalX + 0.22 + i * 0.22, deckY + 0.625, 0);
        typesGrp.add(sm);
        shedMarks.push(sm);
      }

      // Station 2 (Right): Sheared brittle discontinuous fragments starting directly at shear zone
      const sx2 = labelsX[2];
      for (let i = 0; i < 7; i++) {
        const frag = CAD.extrude([[0, 0], [0.16, 0], [0.12, 0.13], [-0.02, 0.09]], 0.66, 'brass', { partId: 'chip' });
        typesGrp.add(frag);
        discChips.push(frag);
      }
      // Chip catch tray on station 2 machined front
      const chipTray = CAD.box(1.18, 0.08, 0.52, 'die', { bevel: 0.01, partId: 'bench' });
      chipTray.position.set(sx2 - 0.12, deckY + 0.04, 0.96);
      const chipTrayLip = CAD.box(1.18, 0.14, 0.05, 'steelLight', { partId: 'bench' });
      chipTrayLip.position.set(sx2 - 0.12, deckY + 0.09, 1.20);
      typesGrp.add(chipTray, chipTrayLip);
      root.add(typesGrp);

      // Variant 1: Scalloped feed-mark cylinder + nose radius insert + oscillating BUE
      const feedGrp = new T.Group();
      const headBlk = makeColumnToFloor(-2.80, 0, deckY, deckY + 2.36, 0.88, 1.8, 'die', 'bench');
      const tailBlk = makeColumnToFloor(2.65, 0, deckY, deckY + 2.06, 0.75, 1.35, 'die', 'bench');
      // Bed ways/rails linking headstock, carriage, and tailstock
      for (const rz of [-0.54, 0.54]) {
        const bedWay = CAD.box(5.48, 0.12, 0.22, 'steelLight', { partId: 'bench' });
        bedWay.position.set(-0.08, deckY + 0.06, rz);
        feedGrp.add(bedWay);
      }
      const tailQuill = CAD.cyl(0.24, 0.24, 0.42, 'steelLight', { axis: 'x', radialSegs: 24, partId: 'bench' });
      tailQuill.position.set(2.26, deckY + 1.36, 0);
      const tailWheel = CAD.cyl(0.32, 0.32, 0.07, 'dark', { axis: 'x', radialSegs: 24, partId: 'bench' });
      tailWheel.position.set(3.08, deckY + 1.36, 0);
      const tailShaft = CAD.cyl(0.08, 0.08, 0.18, 'steelLight', { axis: 'x', radialSegs: 16, partId: 'bench' });
      tailShaft.position.set(3.00, deckY + 1.36, 0);
      const chuck = CAD.chuck3Jaw(0.95, 0.56, 'bench');
      chuck.position.set(-2.0, deckY + 1.36, 0);
      const spJournal = CAD.cyl(0.26, 0.26, 0.11, 'steelLight', { axis: 'x', partId: 'bench' });
      spJournal.position.x = -0.34;
      chuck.add(spJournal);
      const centerCone = CAD.cyl(0.28, 0.03, 0.65, 'steelLight', { axis: 'x', partId: 'bench' });
      centerCone.position.set(2.07, deckY + 1.36, 0);
      feedGrp.add(headBlk, tailBlk, tailQuill, tailWheel, tailShaft, chuck, centerCone);

      const nX = 96, nA = 32, lenW = 3.45, radW = 0.68;
      const geoW = new T.BufferGeometry();
      const posArr = new Float32Array((nX + 1) * (nA + 1) * 3);
      const colArr = new Float32Array((nX + 1) * (nA + 1) * 3);
      const idxArr = [];
      for (let i = 0; i < nX; i++) {
        for (let j = 0; j < nA; j++) {
          const a = i * (nA + 1) + j, b = a + 1, c = a + nA + 1, d = c + 1;
          idxArr.push(a, b, c, b, d, c);
        }
      }
      geoW.setAttribute('position', new T.BufferAttribute(posArr, 3));
      geoW.setAttribute('color', new T.BufferAttribute(colArr, 3));
      geoW.setIndex(idxArr);
      const workCylMat = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.52, roughness: 0.30, side: T.DoubleSide });
      const workCyl = new T.Mesh(geoW, workCylMat);
      workCyl.position.set(0.02, deckY + 1.36, 0);
      CAD.tag(workCyl, 'work');
      const workCore = CAD.cyl(radW - 0.095, radW - 0.095, 2.80, 'stock', { axis: 'x', radialSegs: 24, partId: 'work' });
      workCyl.add(workCore);
      feedGrp.add(workCyl);

      // Tool post & insert carriage moving along Z-front
      const carriageBase = makeColumnToFloor(0, 1.18, deckY, deckY + 1.23, 0.72, 0.85, 'die', 'tool');
      const insertBody = CAD.box(0.42, 0.24, 0.92, 'dark', { bevel: 0.02, partId: 'tool' });
      insertBody.position.set(0, 0.12, 0.35);
      const noseDisc = CAD.cyl(0.16, 0.16, 0.14, 'tool', { radialSegs: 24, partId: 'tool' });
      noseDisc.position.set(0, 0.12, -0.18);
      const bueMesh = new T.Mesh(new T.DodecahedronGeometry(0.11, 1), dynMat(CAD.ROLE_COLORS.danger, { roughness: 0.55, emissive: 0x7f1d1d, emissiveIntensity: 0.35 }));
      CAD.tag(bueMesh, 'bue');
      bueMesh.position.set(0, 0.18, -0.37);
      const toolSlide = new T.Group();
      toolSlide.add(insertBody, noseDisc, bueMesh);
      toolSlide.position.set(1.2, deckY + 1.26, 0.96);
      feedGrp.add(carriageBase, toolSlide);
      root.add(feedGrp);

      const stockC = new T.Color(CAD.ROLE_COLORS.stock);
      const cutC = new T.Color(CAD.ROLE_COLORS.machined);
      const grooveC = new T.Color(0x0d3d3c);
      const smearC = new T.Color(CAD.ROLE_COLORS.danger);
      const tmpC = new T.Color();

      function update(state) {
        const p = CAD.clamp(state.p, 0, 1);
        const feed = num(state.params.feed, 0.30);
        const noseR = num(state.params.noseR, 0.8);

        if (!isFeed) {
          typesGrp.visible = true;
          feedGrp.visible = false;
          contRibbon.position.y = Math.sin(p * TAU) * 0.02;

          // Center station: cyclic BUE build-up & shedding + connected serrated chip climbing rake face
          const buePhase = (p * 2.5) % 1;
          const bueSc = buePhase < 0.75 ? CAD.lerp(0.45, 1.25, buePhase / 0.75) : CAD.lerp(1.25, 0.25, (buePhase - 0.75) / 0.25);
          bueWedge.scale.set(bueSc, bueSc, 1);
          shedMarks.forEach((sm, i) => { sm.visible = buePhase > 0.72 || i === 0; });

          segChips.forEach((w, i) => {
            const u = (i / segChips.length) + (p * 0.35) % (1 / segChips.length);
            const yLocal = deckY + 0.68 + u * 0.88;
            const xLocal = labelsX[1] + cutLocalX - 0.02 + u * 0.20 - (u > 0.62 ? (u - 0.62) * 0.85 : 0);
            w.position.set(xLocal, yLocal, 0);
            w.rotation.z = -0.18 + Math.max(0, u - 0.55) * 2.1;
          });

          // Right station: fragments fracture directly at tool tip and arc onto top/front of uncut chip zone
          discChips.forEach((f, i) => {
            const u = ((p * 1.15 + i / discChips.length) % 1);
            const xF = labelsX[2] + cutLocalX + 0.04 - u * 0.78;
            const yF = deckY + 0.66 + Math.sin(u * Math.PI) * 0.58 + (u < 0.5 ? u * 0.16 : 0.08 + (1 - u) * 0.16);
            f.position.set(xF, Math.max(deckY + 0.86, yF), ((i % 3) - 1) * 0.12);
            f.rotation.set(0, 0, u * 3.8 + i * 0.5);
          });
        } else {
          typesGrp.visible = false;
          feedGrp.visible = true;
          const xToolLocal = lenW / 2 - p * (lenW * 0.80);
          const xWorldTool = 0.02 + xToolLocal;
          toolSlide.position.x = xWorldTool;
          carriageBase.position.x = xWorldTool;
          const noseVis = CAD.clamp(0.6 + noseR * 0.55, 0.75, 1.45);
          noseDisc.scale.set(noseVis, 1, noseVis);

          // Spindle rotates while tool feeds
          const rot=p*lenW*.88/(.14+feed*.42)*TAU;
          chuck.rotation.x = rot;
          workCyl.rotation.x = rot;

          // BUE grows and sheds periodically (3 cycles)
          const buePhase = (p * 3) % 1;
          const bueScale = buePhase < 0.78 ? CAD.lerp(0.25, 1.05, buePhase / 0.78) : CAD.lerp(1.05, 0.12, (buePhase - 0.78) / 0.22);
          bueMesh.scale.setScalar(bueScale);
          bueMesh.visible = true;

          // Scalloped cusp height visual Rt = f^2/(8R) scaled for clear 3D readability
          const visPitch = CAD.clamp(0.14 + feed * 0.42, 0.16, 0.42);
          const rtNorm = (feed * feed) / (8 * Math.max(0.2, noseR));
          const cuspAmp=CAD.clamp(rtNorm*2.4,.002,.075);

          for (let i = 0; i <= nX; i++) {
            const u = i / nX;
            const x = -lenW / 2 + u * lenW;
            const isCut = x >= xToolLocal;
            const wave = Math.abs(((x / visPitch) % 1 + 1) % 1 - 0.5) * 2; // 0..1 triangle
            const scallop = wave * wave * cuspAmp; // parabolic approximation of circular arc
            const shedBand = Math.abs(Math.sin((x + 0.6) * 2.6)) > 0.94 ? 1 : 0;
            const rLocal = isCut ? radW - 0.08 + scallop : radW;
            for (let j = 0; j <= nA; j++) {
              const a = (j / nA) * TAU;
              const idx = i * (nA + 1) + j;
              posArr[idx * 3] = x;
              posArr[idx * 3 + 1] = rLocal * Math.cos(a);
              posArr[idx * 3 + 2] = rLocal * Math.sin(a);
              tmpC.copy(isCut ? cutC : stockC);
              if (isCut) {
                tmpC.lerp(grooveC, 1 - wave * 0.85);
                if (shedBand && feed > 0.2) tmpC.lerp(smearC, 0.42);
              }
              colArr[idx * 3] = tmpC.r;
              colArr[idx * 3 + 1] = tmpC.g;
              colArr[idx * 3 + 2] = tmpC.b;
            }
          }
          geoW.attributes.position.needsUpdate = true;
          geoW.attributes.color.needsUpdate = true;
          geoW.computeVertexNormals();
        }
      }

      function anchors() {
        if (!isFeed) {
          return {
            bench: [0, deckY + 0.05, 1.3],
            work: [-2.15, deckY + 0.45, 0.72],
            tool: [0.28, deckY + 1.4, 0.62],
            chip: [-2.15, deckY + 1.65, 0.2],
            bue: [0.1, deckY + 1.1, 0.55]
          };
        }
        return {
          bench: [-2.0, deckY + 1.31, 0.95],
          work: [0.55, deckY + 1.98, 0.16],
          tool: [toolSlide.position.x, deckY + 1.56, 1.05],
          bue: [toolSlide.position.x, deckY + 1.46, 0.62]
        };
      }

      return { root, update, anchors };
    },
    readout(state) {
      if(state.variantId==='types')return [['왼쪽','연속 칩'],['가운데','톱니 칩'],['오른쪽','불연속 칩']];
      const f=num(state.params.feed,.30);
      const R = num(state.params.noseR, 0.8);
      const RtUm = ((f * f) / (8 * Math.max(0.2, R))) * 1000;
      const RaUm = RtUm / 4;
      return [
        ['이론 최대 거칠기 R_t', `${RtUm.toFixed(1)} μm`],
        ['근사 산술평균 R_a', `${RaUm.toFixed(1)} μm`],
        ['이송 / 반경 비 f/R', `${(f / R).toFixed(2)}`],
        ['적용 범위','구성인선 영향 제외']
      ];
    },
    render2D(state) {
      if(state.variantId==='types'){
        let s='';
        const labels=['연속 칩','톱니 칩','불연속 칩'];
        labels.forEach((label,i)=>{
          const x=76+134*i;
          s+=S.badge(x,60,label,'#e2effa');
          if(i===0)s+='<path d="M'+(x-15)+' 187 Q'+(x-46)+' 83 '+(x+5)+' 90 C'+(x+55)+' 96 '+(x+22)+' 150 '+x+' 120" fill="none" stroke="#2dd4bf" stroke-width="13"/>';
          if(i===1)s+=S.polygon([[x-13,188],[x-13,94],...Array.from({length:6},(_,j)=>[[x+12,94+j*15],[x+4,108+j*15]]).flat(),[x+12,188]],'none','#f59e0b',2);
          if(i===2)for(let j=0;j<5;j++)s+=S.polyline([[x-18+(j%2)*14,102+j*20],[x+4+(j%2)*14,94+j*20]],'#38bdf8',9);
          s+=S.badge(x,219,['길게 이어짐','마디가 이어짐','조각으로 분리'][i],'#cbd5e1');
        });
        return S.wrap(s,'절삭 칩의 형태 비교','시편의 배열 순서');
      }
      const f=num(state.params.feed,.30);
      const R = num(state.params.noseR, 0.8);
      const RtUm = ((f * f) / (8 * Math.max(0.2, R))) * 1000;
      // Draw the local circular envelope using one fixed horizontal scale per pitch.
      // The vertical scale is explicitly enlarged to make the cusp measurable.
      const rt=R-Math.sqrt(R*R-f*f/4), pitch=84;
      const xy=Array.from({length:337},(_,i)=>{
        const dx=((i/pitch)%1-.5)*f;
        return [42+i,183-66*(R-Math.sqrt(R*R-dx*dx))/rt];
      });
      let svg=S.polygon([[42,203],...xy,[378,203]],'rgba(45,212,191,.18)','#2dd4bf',2);
      svg+=S.dim(168,112,252,112,-36,'f = '+f.toFixed(2)+' mm','#38bdf8');
      svg+=S.badge(210,52,'노즈 반경 R = '+R.toFixed(1)+' mm · 세로 확대','#e2effa');
      svg+=S.badge(210,226,'원호 높이 '+(rt*1000).toFixed(1)+' μm · 작은 이송 근사 '+RtUm.toFixed(1)+' μm','#2dd4bf');
      svg+=S.badge(210,249,'f가 R보다 작을 때 R_t ≈ f² / (8R)','#cbd5e1');
      return S.wrap(svg,'노즈 반경과 이송 자국','구성인선 제외');
    },
    info: {
      mechanism: '연성 재료는 연속 칩, 열연화·단열전단 밴드가 주기적으로 생기는 난삭재는 톱니 칩, 취성 주철은 불연속 칩을 만듭니다. 선삭 마무리면에는 노즈 반경 R을 가진 공구가 이송 f마다 이동하며 원호 포락 흔적(이론 최대 거칠기 R_t ≈ f²/8R)을 남기며, 저속 연성 절삭에서는 날 끝에 응착·탈락하는 구성인선(BUE)이 실측 거칠기를 크게 악화시킵니다.',
      pitfall: '거칠기를 줄이기 위해 노즈 반경 R을 과도하게 키우면 접촉 면적이 넓어져 반경 방향 배분력(F_t)과 채터 진동이 증가하므로, 강성을 고려해 이송량 f를 먼저 낮추는 것이 유리합니다.',
      checkQ: '노즈 반경 R을 2배로 키울 때와 이송량 f를 절반(1/2)으로 줄일 때 R_t 감소 효과는 어떻게 다릅니까?',
      checkA: 'R_t ≈ f²/(8R)이므로 R을 2배로 키우면 R_t는 1/2로 줄어들지만, f를 절반으로 줄이면 제곱항 때문에 1/4로 줄어듭니다.',
      assumptions: '공구 노즈가 이상적인 원호이고 진동·탄성회복·측면 버(burr)가 없는 기하학적 이론 거칠기 모델입니다.',
      refs: [
        ['Wikipedia · Built-up Edge & Chip Formation', 'https://en.wikipedia.org/wiki/Chip_formation'],
        ['Sandvik Coromant · Turning Surface Finish', 'https://www.sandvik.coromant.com']
      ]
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const isFeed = state.variantId === 'feedmarks' || state.variantIndex === 1;
      const f = num(state.params?.feed, 0.30);
      const R = num(state.params?.noseR, 0.8);
      const deckY = -1.65;
      const idx = stageInfo?.index ?? (p < 0.30 ? 0 : p < 0.62 ? 1 : p < 0.84 ? 2 : 3);
      if (!isFeed) {
        if (idx === 0) return [
          { kind: 'datum', baseFrom: [-2.9, deckY + 0.58, 0.68], baseTo: [2.9, deckY + 0.58, 0.68], label: '3종 절삭 시편 기준', color: '#2dd4bf' },
          { kind: 'dim', from: [-2.22, deckY + 0.58, 0.65], to: [-2.22, deckY + 0.86, 0.65], offset: -22, label: '절삭층 t₀', color: '#38bdf8' }
        ];
        if (idx === 1) return [
          { kind: 'vector', from: [-2.14, deckY + 0.72, 0.45], to: [-2.02, deckY + 1.38, 0.45], label: '연속 칩 배출', color: '#2dd4bf' },
          { kind: 'datum', baseFrom: [-2.9, deckY + 0.58, 0.55], baseTo: [-1.45, deckY + 0.58, 0.55], label: '안정 전단면', color: '#38bdf8' }
        ];
        if (idx === 2) return [
          { kind: 'vector', from: [0.06, deckY + 0.72, 0.45], to: [0.22, deckY + 1.48, 0.45], label: '톱니 칩 전단', color: '#f59e0b' },
          { kind: 'pin', at: [0.05, deckY + 0.65, 0.55], label: '구성인선 BUE', color: '#ef4444' }
        ];
        return [
          { kind: 'vector', from: [2.30, deckY + 0.70, 0.42], to: [1.72, deckY + 1.24, 0.42], label: '취성 파단 분리', color: '#eab308' },
          { kind: 'datum', baseFrom: [1.45, deckY + 0.58, 0.55], baseTo: [2.95, deckY + 0.58, 0.55], label: '불연속 가공면', color: '#2dd4bf' }
        ];
      }
      const xTool = 0.02 + 1.725 - p * 2.76;
      const rtUm = ((f * f) / (8 * Math.max(0.2, R))) * 1000;
      if (idx === 0) return [
        { kind: 'vector', from: [xTool + 0.45, deckY + 1.38, 1.05], to: [xTool - 0.55, deckY + 1.38, 1.05], label: `이송 f=${f.toFixed(2)}`, color: '#38bdf8' },
        { kind: 'datum', baseFrom: [-1.75, deckY + 1.36, 0.72], baseTo: [1.75, deckY + 1.36, 0.72], label: '주축 회전 중심선', color: '#2dd4bf' }
      ];
      if (idx === 1) return [
        { kind: 'pin', at: [xTool, deckY + 1.44, 0.64], label: '구성인선 응착', color: '#ef4444' },
        { kind: 'vector', from: [xTool + 0.1, deckY + 2.04, 0], to: [xTool + 0.1, deckY + 1.54, 0.62], label: '절삭 회전 방향', color: '#f59e0b' }
      ];
      if (idx === 2) return [
        { kind: 'vector', from: [xTool + 0.15, deckY + 1.44, 0.68], to: [xTool + 0.75, deckY + 1.62, 0.78], label: 'BUE 탈락 흔적', color: '#ef4444' },
        { kind: 'datum', baseFrom: [xTool, deckY + 2.00, 0], baseTo: [1.75, deckY + 2.00, 0], label: '거칠기 악화 구간', color: '#f59e0b' }
      ];
      return [
        { kind: 'dim', from: [0.3, deckY + 1.96, 0.25], to: [0.3 + Math.min(0.6, 0.14 + f * 0.42), deckY + 1.96, 0.25], offset: 28, label: `R_t≈${rtUm.toFixed(1)} μm`, color: '#2dd4bf' },
        { kind: 'datum', baseFrom: [-1.6, deckY + 2.04, 0], baseTo: [1.6, deckY + 2.04, 0], label: `노즈 R=${R.toFixed(1)} mm`, color: '#38bdf8' }
      ];
    }
  });

  /* =========================================================================
   * 3. tool-wear-coating
   * ========================================================================= */
  window.registerScene({
    id: 'tool-wear-coating',
    title: '공구 마멸(VB·KT)·절삭 온도장과 다층 피복 인서트',
    enTitle: 'Flank/Crater Wear, Thermal Field & Multilayer Coating',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '22장 · 절삭공구',
    question: '절삭속도가 높아질수록 여유면(VB)·경사면(KT) 마멸과 다층 피복의 역할은 어떻게 달라질까요?',
    thumbAt: 0.62,
    camera: { pos: [3.4, 2.7, 6.4], target: [0.0, -0.2, 0.0], fov: 35, span: 4.8 },
    hasCutaway: false,
    period: 12,
    rebuildOnParam: false,
    variants: [
      { id: 'wear', label: '여유면(VB)·경사면(KT) 마멸 진행', presetParams: { vc: 160, gamma: 7 } },
      {id:'coating',label:'TiC·Al₂O₃·TiN 다층 피복과 절삭유',hiddenParams:['vc','gamma'],
        stages:[
          {at:0,title:'모재',desc:'아래의 초경 모재가 절삭하중을 지탱합니다.'},
          {at:.3,title:'내마멸층',desc:'모재 위 TiC 층이 마멸을 줄입니다.'},
          {at:.6,title:'단열층',desc:'중간 Al₂O₃ 층이 모재로의 열전달을 줄입니다.'},
          {at:.84,title:'표면과 절삭유',desc:'바깥 TiN 층과 절삭유의 마찰·냉각 역할을 구별합니다.'}
        ],
        info:{assumptions:'피복층 두께와 간격은 확대했습니다. 마멸 탭의 Taylor 수명과 온도 경향은 이 피복의 실측치가 아닙니다.'}}
    ],
    params: [
      { key: 'vc', label: '절삭속도 V', min: 60, max: 240, step: 10, default: 160, unit: 'm/min' },
      { key: 'gamma', label: '여유각 γ', min: 4, max: 12, step: 1, default: 7, unit: '°' }
    ],
    stages: [
      { at: 0.0, title: '1. 초기 길들이기', desc: '신품 인선 미세 모서리가 깎이며 온도장이 빠르게 안정화됩니다.' },
      { at: 0.30, title: '2. 정상 마멸', desc: '연삭 마멸로 여유면 마멸폭 VB가 선형으로 자라며 확산 마멸 KT가 열립니다.' },
      {at:.68,title:'3. 마멸 관찰',desc:'여유면의 붉은 띠와 경사면의 패인 자리를 관찰합니다.'},
      {at:.88,title:'4. 수명 예시',desc:'같은 공구와 수명 기준에서 절삭속도를 바꾸고 Taylor 수명을 비교합니다.'}
    ],
    parts: [
      { id: 'holder', name: '공구 홀더', role: '인서트를 고정하고 기계 베드에 강성 전달하는 생크' },
      { id: 'insert', name: '초경 인서트', role: 'WC-Co 모재에 절삭날을 형성하는 교환식 팁' },
      { id: 'wear', name: 'VB·KT 마멸부', role: '여유면(VB)과 경사면 크레이터(KT) 손상 영역' },
      { id: 'coating', name: '다층 피복층', role: 'TiC·Al₂O₃·TiN 3중 보호 코팅 박막' },
      { id: 'coolant', name: '절삭유 분사 노즐', role: '절삭점을 냉각하고 마찰계수를 낮추는 고압 유체 제트' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isCoat = ctx.variantId === 'coating';
      const base = addGroundedBase(root, 5.8, 3.0, 0.26, -1.7, 'holder');
      const deckY = base.topY;

      // Rotating workpiece shaft on left
      const workHead = makeColumnToFloor(-2.15, 0, deckY, deckY + 2.0, 0.65, 1.5, 'die', 'holder');
      const shaft = CAD.cyl(0.88, 0.88, 2.2, 'stock', { axis: 'x', radialSegs: 40 });
      shaft.position.set(-0.95, deckY + 1.12, 0);
      const shaftCut = CAD.cyl(0.84, 0.84, 0.85, 'machined', { axis: 'x', radialSegs: 40 });
      shaftCut.position.set(-0.25, deckY + 1.12, 0);
      workHead.visible=shaft.visible=shaftCut.visible=!isCoat;
      root.add(workHead,shaft,shaftCut);

      // Variant 0: Wear insert + VB/KT + heat patch
      const wearGrp = new T.Group();
      const post = makeColumnToFloor(1.55, 0, deckY, deckY + 1.18, 0.95, 1.15, 'die', 'holder');
      const shank = CAD.box(1.75, 0.54, 0.92, 'dark', { bevel: 0.03, partId: 'holder' });
      shank.position.set(0.95, deckY + 1.02, 0);
      const insMat = dynMat(CAD.ROLE_COLORS.tool, { metalness: 0.55, roughness: 0.30 });
      const insBody = new T.Mesh(new T.BoxGeometry(1.12, 0.36, 0.96), insMat);
      CAD.addEdges(insBody, 28);
      insBody.position.set(0.32, deckY + 1.18, 0);
      insBody.rotation.z = 0.06;
      CAD.tag(insBody, 'insert');

      const vbMat = dynMat(CAD.ROLE_COLORS.danger, { emissive: 0x991b1b, emissiveIntensity: 0.45 });
      const vbPatch = new T.Mesh(new T.BoxGeometry(0.06, 0.16, 0.84), vbMat);
      vbPatch.position.set(-0.24, deckY + 1.24, 0);
      CAD.tag(vbPatch, 'wear');

      const ktMat = dynMat(CAD.ROLE_COLORS.hot, { emissive: 0xc2410c, emissiveIntensity: 0.55 });
      const ktCrater = new T.Mesh(new T.CylinderGeometry(0.24, 0.18, 0.09, 24), ktMat);
      ktCrater.scale.set(0.85, 1, 1.45);
      ktCrater.position.set(0.08, deckY + 1.38, 0);
      CAD.tag(ktCrater, 'wear');

      const heatHalo = new T.Mesh(new T.SphereGeometry(0.28, 18, 14), dynMat(0xf97316, { transparent: true, opacity: 0.36, depthWrite: false }));
      heatHalo.position.set(-0.22, deckY + 1.34, 0);
      wearGrp.add(post, shank, insBody, vbPatch, ktCrater, heatHalo);
      root.add(wearGrp);

      // Variant 1: Magnified cutaway multilayer coated insert + coolant nozzle
      const coatGrp = new T.Group();
      const coatBase = makeColumnToFloor(0.75, 0, deckY, deckY + 0.52, 2.8, 1.8, 'die', 'holder');
      const layers = [
        { name: 'WC-Co 모재', h: 0.68, col: 0x334155 },
        { name: 'TiC 내마멸', h: 0.18, col: 0x8b5cf6 },
        { name: 'Al₂O₃ 단열', h: 0.18, col: 0xe2e8f0 },
        { name: 'TiN 저마찰', h: 0.14, col: 0xeab308 }
      ];
      let cy = deckY + 0.52;
      const layerMeshes = [];
      layers.forEach((L, idx) => {
        const lm = CAD.box(2.45 - idx * 0.10, L.h, 1.55 - idx * 0.06, dynMat(L.col, { metalness: idx === 3 ? 0.7 : 0.35, roughness: idx === 2 ? 0.5 : 0.3 }), { bevel: 0.015, partId: idx === 0 ? 'insert' : 'coating' });
        lm.position.set(0.75, cy + L.h / 2, 0);
        coatGrp.add(lm);
        layerMeshes.push(lm);
        cy += L.h;
      });
      // Coolant nozzle grounded to right pillar
      const nozPost = makeColumnToFloor(2.45, 0.72, deckY, deckY + 2.55, 0.24, 0.24, 'die', 'coolant');
      const nozArm = CAD.box(0.32, 0.16, 0.18, 'die', { partId: 'coolant' });
      nozArm.position.set(2.26, deckY + 2.46, 0.66);
      const nozPipe = CAD.cyl(0.09, 0.11, 0.92, 'steelLight', { partId: 'coolant' });
      nozPipe.position.set(1.94, deckY + 2.38, 0.56);
      nozPipe.rotation.set(0.35, 0, 1.15);
      const jetMat = dynMat(CAD.ROLE_COLORS.fluid, { transparent: true, opacity: 0.52, emissive: 0x0284c7, emissiveIntensity: 0.35, depthWrite: false });
      const jet = new T.Mesh(new T.ConeGeometry(0.34, 1.75, 22, 1, true), jetMat);
      jet.userData.noCollision = true;
      jet.position.set(0.92, deckY + 2.18, 0.18);
      jet.rotation.set(0.24, 0, 1.24);
      CAD.tag(jet, 'coolant');
      coatGrp.add(coatBase, nozPost, nozArm, nozPipe, jet);
      root.add(coatGrp);

      function update(state) {
        const p = CAD.clamp(state.p, 0, 1);
        const vc = num(state.params.vc, 160);
        const gamma = num(state.params.gamma, 7);
        const tNorm = CAD.clamp((vc - 60) / 180, 0, 1);

        shaft.rotation.x = p * 12 * TAU;
        shaftCut.rotation.x = p * 12 * TAU;

        if (!isCoat) {
          wearGrp.visible = true;
          coatGrp.visible = false;
          const growth = CAD.lerp(0.18, 1.0, p) * (0.65 + 0.65 * tNorm);
          const vbScale = CAD.clamp(growth * (10 / Math.max(4, gamma)), 0.2, 2.2);
          vbPatch.scale.set(1, vbScale, 1);
          vbPatch.position.y = deckY + 1.32 - (0.16 * vbScale) / 2;
          ktCrater.scale.set(0.5 + growth * 0.65, 1, 1.25 + growth * 0.2);
          const hc = CAD.heatColor(CAD.clamp(0.25 + tNorm * 0.65 + p * 0.2, 0, 1));
          heatHalo.material.color.copy(hc);
          heatHalo.scale.setScalar(0.85 + tNorm * 0.55 + Math.sin(p * 12) * 0.08);
          shaftCut.position.x = -0.35 + p * 0.15;
        } else {
          wearGrp.visible = false;
          coatGrp.visible = true;
          // Subtle thermal glow / stepped separation pulse for coating layers (tightly stacked, no floating gap)
          const sep = 0.002 + Math.sin(p * Math.PI) * 0.012;
          let y = deckY + 0.52;
          layerMeshes.forEach((m, idx) => {
            const h = layers[idx].h;
            m.position.y = y + h / 2 + idx * sep;
            y += h;
          });
          jet.material.opacity = 0.36 + Math.sin(p * 16) * 0.14;
          jet.scale.set(1, 0.92 + Math.sin(p * 18) * 0.08, 1);
        }
      }

      function anchors() {
        if (!isCoat) {
          return {
            holder: [1.35, deckY + 0.95, 0.55],
            insert: [0.35, deckY + 1.22, 0.55],
            wear: [-0.22, deckY + 1.32, 0.45],
          };
        }
        return {
          holder: [0.75, deckY + 0.35, 0.95],
          insert: [0.75, deckY + 0.85, 0.82],
          coating: [0.75, deckY + 1.55, 0.72],
          coolant: [1.85, deckY + 2.15, 0.55],
        };
      }

      return { root, update, anchors };
    },
    readout(state) {
      if(state.variantId==='coating')return [['피복층','TiC → Al₂O₃ → TiN'],['모재','WC-Co'],['절삭유','냉각과 윤활']];
      const vc=num(state.params.vc,160);
      const gamma = num(state.params.gamma, 7);
      const n = 0.25, C = 320;
      const Tlife = Math.pow(C / Math.max(20, vc), 1 / n);
      const deltaR = 0.04; // illustrative radial retreat mm
      const vb = deltaR / Math.tan(gamma * DEG);
      return [
        ['Taylor 수명 T', `${Math.min(999, Tlife).toFixed(1)} min`],
        ['VB(Δr=0.04)', `${vb.toFixed(2)} mm`],
        ['여유각 γ', `${gamma}°`],
        ['온도 표현','상대 경향 · 실측값 제외']
      ];
    },
    render2D(state) {
      if(state.variantId==='coating'){
        let s='';
        [['TiN','마찰 감소','#eab308'],['Al₂O₃','열전달 억제','#e2e8f0'],['TiC','마멸 억제','#8b5cf6'],['WC-Co','초경 모재','#475569']].forEach(([id,role,c],i)=>{
          const y=66+36*i;
          s+='<rect x="68" y="'+y+'" width="132" height="28" fill="'+c+'" rx="3"/>';
          s+=S.badge(134,y+18,id,i>=2?'#ffffff':'#0b1520');
          s+=S.badge(239,y+18,role,'#e2effa','start');
        });
        s+=S.badge(210,246,'위에서부터 절삭면 · 층 두께는 확대해 표시했습니다.','#94a3b8');
        return S.wrap(s,'다층 피복 단면','바깥층 → 모재');
      }
      const vc=num(state.params.vc,160);
      const gamma = num(state.params.gamma, 7);
      const gR = gamma * DEG;
      const n = 0.25, C = 320;
      const Tlife = Math.pow(C / Math.max(20, vc), 1 / n);

      // Left: VB = Δr / tan γ triangle
      const tx = 112, ty = 92;
      const drPx = 38;
      const vbPx = CAD.clamp(drPx / Math.tan(gR) * 0.28, 34, 98);
      let svg = '';
      svg += S.badge(110, 48, '여유면 마멸 기하 (VB)', '#e2effa', 'middle');
      svg += S.polygon([[tx - 40, ty], [tx + 68, ty], [tx + 68, ty + vbPx + 24], [tx - 40, ty + vbPx + 24]], 'rgba(245,158,11,0.16)', '#f59e0b', 1.5);
      // Worn corner triangle
      svg += S.polygon([[tx - 40, ty], [tx - 40 + drPx, ty], [tx - 40, ty + vbPx]], 'rgba(239,68,68,0.45)', '#ef4444', 1.6);
      svg += S.dim(tx - 40, ty, tx - 40 + drPx, ty, -16, 'Δr', '#38bdf8');
      svg += S.dim(tx - 40, ty, tx - 40, ty + vbPx, 20, 'VB', '#ef4444');
      svg += S.badge(tx - 10, ty + vbPx + 42, `VB = Δr / tan γ`, '#cbd5e1', 'middle');
      svg += S.badge(tx + 12, ty + vbPx + 59, `γ = ${gamma}° → tan γ = ${Math.tan(gR).toFixed(3)}`, '#94a3b8', 'middle');

      // Right: Taylor VT^n = C log-log plot
      svg += `<line x1="210" y1="40" x2="210" y2="254" stroke="#1f3448" stroke-width="1"/>`;
      svg += S.badge(312, 48, 'Taylor 수명 곡선 (VTⁿ=C)', '#e2effa', 'middle');
      svg += S.axes({
        x: 244, y: 74, w: 146, h: 114,
        xLabel: 'log T (min)', yLabel: 'log V',
        xTicks: [[0, '1'], [0.5, '30'], [1, '1000']],
        yTicks: [[0, '50'], [0.5, '130'], [1, '350']]
      });
      const logV = v => CAD.clamp((Math.log10(v) - Math.log10(50)) / (Math.log10(350) - Math.log10(50)), 0, 1);
      const logT = t => CAD.clamp((Math.log10(t) - Math.log10(1)) / (Math.log10(1000) - Math.log10(1)), 0, 1);
      const pts = [];
      for (let v = 60; v <= 300; v += 10) {
        const t = Math.pow(C / v, 1 / n);
        pts.push([244 + logT(t) * 146, 74 + 114 - logV(v) * 114]);
      }
      svg += S.polyline(pts, '#2dd4bf', 2.4);
      const mx = 244 + logT(Tlife) * 146;
      const my = 74 + 114 - logV(vc) * 114;
      svg += `<circle cx="${mx.toFixed(1)}" cy="${my.toFixed(1)}" r="5" fill="#f97316" stroke="#0b1520" stroke-width="1.5"/>`;
      svg += S.badge(316, 248, `V=${vc} m/min → T≈${Math.min(999, Tlife).toFixed(1)} min`, '#f97316', 'middle');

      return S.wrap(svg, 'VB 마멸 기하 · Taylor 공구수명', `n = 0.25, C = 320`);
    },
    info: {
      mechanism: '공구 여유면이 공작물과 스치며 생기는 연삭 마멸폭(VB)과 경사면에서 고온 확산·화학적 반응으로 패이는 크레이터 마멸 깊이(KT)가 대표 수명 지표입니다. 기하 관계 VB = Δr / tan γ 때문에 여유각 γ가 작으면 같은 반경 후퇴량에서도 마멸폭 VB가 빠르게 커집니다. 다층 피복 인서트는 TiC(내마멸)·Al₂O₃(단열 장벽)·TiN(저마찰)을 적층해 고온 수명을 극대화합니다.',
      pitfall: '절삭속도 V를 2배로 올리면 공구 수명 T는 절반이 아니라 n=0.25 기준 1/2⁴ = 1/16로 급감합니다. 생산성 최적화에는 무조건 고속화가 아닌 경제적 절삭속도 계산이 필요합니다.',
      checkQ: 'Taylor 식 VT⁰·²⁵ = 320에서 절삭속도를 100 → 200 m/min으로 두 배 올리면 수명은 몇 배가 됩니까?',
      checkA: 'T = (C/V)^(1/n)이므로 V가 2배가 되면 T는 (1/2)⁴ = 1/16배(약 6.25%)로 급격히 줄어듭니다.',
      assumptions: '강 절삭용 초경 인서트 기준 대표 지수(n = 0.25, C = 320)를 사용했으며, 층 두께와 절삭유 제트 크기는 가시성을 위해 확대했습니다.',
      refs: [
        ['Wikipedia · Tool Wear & Taylor Equation', 'https://en.wikipedia.org/wiki/Tool_wear'],
        ['Sandvik Coromant · Tool Wear Analysis', 'https://www.sandvik.coromant.com']
      ]
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const isCoat = state.variantId === 'coating' || state.variantIndex === 1;
      const vc = num(state.params?.vc, 160);
      const gamma = num(state.params?.gamma, 7);
      const deckY = -1.7;
      if (isCoat) {
        const idx = stageInfo?.index ?? (p < 0.30 ? 0 : p < 0.60 ? 1 : p < 0.84 ? 2 : 3);
        if (idx === 0) return [
          { kind: 'dim', from: [-0.48, deckY + 0.52, 0.78], to: [-0.48, deckY + 1.20, 0.78], offset: -22, label: 'WC-Co 모재 지지', color: '#38bdf8' },
          { kind: 'datum', baseFrom: [-0.55, deckY + 0.52, 0.78], baseTo: [2.05, deckY + 0.52, 0.78], label: '피복 적층 기준면', color: '#2dd4bf' }
        ];
        if (idx === 1) return [
          { kind: 'pin', at: [0.75, deckY + 1.29, 0.78], label: 'TiC 내마멸층', color: '#a78bfa' },
          { kind: 'dim', from: [-0.42, deckY + 1.20, 0.74], to: [-0.42, deckY + 1.38, 0.74], offset: -24, label: '확대 피복층', color: '#a78bfa' }
        ];
        if (idx === 2) return [
          { kind: 'pin', at: [0.75, deckY + 1.49, 0.74], label: 'Al₂O₃ 열차단층', color: '#e2e8f0' },
          { kind: 'vector', from: [0.75, deckY + 1.72, 0.65], to: [0.75, deckY + 1.32, 0.65], label: '열유속 차단', color: '#f97316' }
        ];
        return [
          { kind: 'vector', from: [1.75, deckY + 2.34, 0.50], to: [0.65, deckY + 1.72, 0.15], label: '절삭유 냉각 제트', color: '#38bdf8' },
          { kind: 'pin', at: [0.75, deckY + 1.65, 0.70], label: 'TiN 저마찰층', color: '#eab308' }
        ];
      }
      const w = CAD.smooth(p, 0.155, 0.49);
      const lift = 0.32 * CAD.smooth(p, 0.509, 0.59);
      const factor = vc / 240;
      const h3d = 0.094 * factor;
      const yShift = -w * h3d + lift;
      const tanG = Math.tan(gamma * DEG);
      const land3d = w * h3d / Math.max(0.05, tanG);
      const kt3d = w * 0.188 * factor;
      const dr = 0.04 * w * factor;
      const vb = dr / Math.max(0.05, tanG);
      const kt = 0.08 * w * factor;
      if (p < 0.17) return [
        { kind: 'vector', from: [-1.15, 0.08, 0.45], to: [-0.15, 0.08, 0.45], label: `절삭속도 V=${vc}`, color: '#38bdf8' },
        { kind: 'datum', baseFrom: [0, 0, 0.62], baseTo: [0, 1.35, 0.62], label: '새 경사면 기준', color: '#2dd4bf' }
      ];
      if (p < 0.51) return [
        { kind: 'vector', from: [-0.08, 0.18, 0.48], to: [-0.14, 1.02, 0.48], label: '칩 마찰·발열', color: '#f97316' },
        { kind: 'dim', from: [0, yShift, 0.62], to: [Math.max(0.18, land3d), yShift, 0.62], offset: 30, preferUp: true, label: `VB=${vb.toFixed(3)} mm`, color: '#2dd4bf' }
      ];
      if (p < 0.81) return [
        { kind: 'dim', from: [0, lift, 0.05], to: [Math.max(0.22, land3d), lift, 0.05], offset: 42, preferUp: true, label: `여유면 VB=${vb.toFixed(3)}`, color: '#2dd4bf' },
        { kind: 'datum', baseFrom: [0, yShift, 0.05], baseTo: [1.45, 1.45 * tanG + yShift, 0.05], label: `여유각 γ=${gamma}°`, color: '#38bdf8' }
      ];
      const yKT = 0.79 + yShift;
      return [
        { kind: 'dim', from: [0, yKT, 0.05], to: [Math.max(0.14, kt3d), yKT, 0.05], offset: 32, preferUp: true, label: `크레이터 KT=${kt.toFixed(3)}`, color: '#f97316' },
        { kind: 'datum', baseFrom: [0, yShift, 0.05], baseTo: [0, 1.47 + yShift, 0.05], label: '원래 경사면선', color: '#2dd4bf' }
      ];
    }
  });

  /* =========================================================================
   * 4. turning-threading-boring (3-Jaw Chuck + Live Tailstock Center + Multi-pass CAD.helicalThread)
   * ========================================================================= */
  function borePass(p) {
    const cut = CAD.clamp((p-.12)/.60);
    const back = CAD.smooth(p,.78,.97);
    return {cut, back, tip: .495 - 2.15*cut + 2.55*back + .40*(1-CAD.smooth(p,0,.12)),
      phase: p<.12?'진입':p<.72?'내경 절삭':p<.78?'반경 방향 이탈':p<.97?'축방향 후퇴':'취출 완료'};
  }
  window.registerScene({
    id: 'turning-threading-boring',
    title: '선반 외경·보링과 다중 패스 동기 나사 절삭',
    enTitle: 'Lathe Turning, Boring & Multi-Pass Synchronized Threading',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '23장 · 선삭과 구멍가공',
    question: '선반 주축 1회전당 정확히 피치 p만큼 전진하는 다중 패스 나사 가공은 어떻게 동기화될까요?',
    thumbAt: 0.58,
    camera: { pos: [2.8, 2.7, 7.8], target: [0.0, -0.35, 0.0], fov: 35, span: 6.2 },
    hasCutaway: false,
    period: 13,
    rebuildOnParam: true,
    variants: [
      { id: 'threading', label: '다중 패스 60° V나사 선삭', presetParams: { pitch: 2.5, passes: 3 } },
      { id: 'boring', label: '내경 보링바 확대(D₁→D₂)', hiddenParams: ['pitch','passes'],
        stages: [
          {at:0,title:'보링바 진입',desc:'척이 공작물을 돌립니다. 보링바는 기존 구멍의 오른쪽 입구로 접근합니다.'},
          {at:.12,title:'내경 확대',desc:'바이트를 왼쪽으로 보내 안쪽 벽을 깎습니다. 지나간 부분의 내경이 D₁에서 D₂로 커집니다.'},
          {at:.72,title:'날 이탈',desc:'공구를 중심축 쪽으로 옮겨 가공면에서 떨어뜨립니다.'},
          {at:.78,title:'축방향 후퇴',desc:'내경 D₂를 유지한 채 보링바를 오른쪽으로 빼냅니다.'}
        ],
        parts:[
          {id:'chuck',name:'3조 척·주축대',role:'공작물을 돌립니다.'},
          {id:'work',name:'중공 공작물',role:'고정된 절개면으로 확대되는 내경을 보여 줍니다.'},
          {id:'tool',name:'보링바와 날',role:'내벽을 절삭하고 중심 쪽으로 물러난 뒤 빠집니다.'},
          {id:'bed',name:'선반 베드·왕복대',role:'공구의 이송 경로를 지지합니다.'}
        ],
        info:{
          mechanism:'기존 구멍을 따라 보링바를 이송하면 내경이 D₁에서 D₂로 커집니다. 한쪽의 반경 방향 절입량은 (D₂ − D₁)/2입니다.',
          pitfall:'지름 증가량은 반경 방향 절입량의 두 배입니다. 후퇴할 때는 날이 완성면을 긁지 않게 먼저 이탈시킵니다.',
          assumptions:'수치는 지정하지 않은 개념도입니다. 회전은 척에 표시하고 공작물의 절개면 방향은 고정했습니다.',
          checkQ:'바이트가 반경 방향으로 a만큼 더 깎으면 내경은 얼마나 커지나요?',
          checkA:'축을 기준으로 양쪽 반경이 a씩 증가하므로 내경은 2a만큼 커집니다.'
        } }
    ],
    params: [
      { key: 'pitch', label: '나사 피치 p', min: 1.5, max: 4.0, step: 0.5, default: 2.5, unit: 'mm' },
      { key: 'passes', label: '분할 패스 수', min: 1, max: 4, step: 1, default: 3, unit: '회' }
    ],
    stages: [
      {at:0,title:'동기 이송',desc:'한 줄 나사는 주축이 한 바퀴 돌 때마다 바이트가 피치만큼 전진합니다.'},
      {at:.78,title:'후퇴와 복귀',desc:'바이트를 반경 방향으로 물리고 역회전으로 원래 위상을 찾습니다.'}
    ],
    stageAt(state) {
      if (state.variantId === 'boring') return;
      const n = state.params.passes;
      const k = Math.min(n-1, Math.floor(n*state.p)), cutting = n*state.p-k < .78;
      return {index:cutting ? 0 : 1, title:(k+1)+' / '+n+' 패스 · '+(cutting?'동기 절삭':'후퇴와 복귀')};
    },
    parts: [
      { id: 'chuck', name: '3조 척·주축대', role: '공작물을 중심 정렬해 회전 토크를 전달하는 장치' },
      { id: 'tailstock', name: '심압대 회전 센터', role: '공작물 우측 끝단을 지지해 처짐과 떨림을 방지' },
      { id:'work',name:'나사 소재',role:'회전하면서 같은 나선 홈을 따라 절삭됩니다.' },
      { id:'tool',name:'60° 나사 바이트',role:'주축 회전과 동기 이송합니다.' },
      { id: 'bed', name: '선반 베드·왕복대', role: '안내면과 이송나사로 공구 위치를 정밀 제어' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isBoring = ctx.variantId === 'boring';
      const pitchMm = num(ctx.params.pitch, 2.5);
      const passes = Math.max(1, Math.min(4, Math.round(num(ctx.params.passes, 3))));

      // Grounded lathe bed resting on FLOOR_Y = -2.2
      const bed = addGroundedBase(root, 8.2, 2.6, 0.34, -1.38, 'bed');
      const bedY = bed.topY;
      const wayFront = CAD.box(6.24, 0.16, 0.28, 'steelLight', { partId: 'bed' });
      wayFront.position.set(0.64, bedY + 0.08, 0.72);
      const wayRear = wayFront.clone();
      wayRear.position.z = -0.72;
      root.add(wayFront, wayRear);

      const spindleY = bedY + 1.38;
      // Headstock
      const head = makeColumnToFloor(-3.22, 0, bedY + 0.002, spindleY + 0.85, 1.08, 1.75, 'die', 'chuck');
      const chuck = CAD.chuck3Jaw(1.02, isBoring ? 0.68 : 0.56, 'chuck');
      chuck.position.set(-2.22, spindleY, 0);
      const boreSpindleNeck = CAD.cyl(0.32, 0.32, 0.10, 'steelLight', { axis: 'x', partId: 'chuck' });
      boreSpindleNeck.position.x = -0.40;
      chuck.add(boreSpindleNeck);
      root.add(head, chuck);

      // Leadscrew mounted flush between end bearing brackets (right bracket cleared past carriage max X=3.685)
      const leadscrew = CAD.cyl(0.085, 0.085, 6.60, 'brass', { axis: 'x', radialSegs: 20, partId: 'bed' });
      leadscrew.position.set(0.45, bedY - 0.16, 1.42);
      for (const [lx, sx] of [[-2.92, -3.01], [3.82, 3.91]]) {
        const lBrk = CAD.box(0.14, 0.28, 0.34, 'die', { partId: 'bed' });
        lBrk.position.set(lx, bedY - 0.16, 1.30);
        const lCap = CAD.cyl(0.12, 0.12, 0.04, 'steelLight', { axis: 'x', radialSegs: 20, partId: 'bed' });
        lCap.position.set(sx, bedY - 0.16, 1.42);
        root.add(lBrk, lCap);
      }
      root.add(leadscrew);

      // Tailstock with live center (engaged for threading, retracted for boring)
      const tailGrp = new T.Group();
      CAD.tag(tailGrp, 'tailstock');
      const tailBody = CAD.box(1.18, spindleY - bedY + 0.45, 1.32, 'die', { bevel: 0.03 });
      tailBody.position.set(0, (spindleY - bedY + 0.45) / 2 + bedY, 0);
      const quill = CAD.cyl(0.26, 0.26, 0.82, 'steelLight', { axis: 'x' });
      quill.position.set(-0.78, spindleY, 0);
      const liveCone = CAD.cyl(0.25, 0.03, 0.52, 'hot', { axis: 'x', radialSegs: 24 });
      liveCone.position.set(-1.38, spindleY, 0);
      tailGrp.add(tailBody, quill, liveCone);
      tailGrp.visible = !isBoring;
      tailGrp.position.x = 3.30;
      root.add(tailGrp);

      // Threading workpiece & carriage
      const lenW = 3.25;
      const radW = 0.62;
      const visPitch = CAD.clamp(0.16 + pitchMm * 0.075, 0.24, 0.48);
      const maxDepth = visPitch * 0.56;
      const segX = 112, segA = 32;

      const rodGrp = new T.Group();
      rodGrp.position.set(-0.18, spindleY, 0);
      let threadMesh = null;
      let boreGroup = null;
      let boreInner = null;
      let boreCut = null;

      if (!isBoring) {
        const thGrp = CAD.helicalThread({
          radius: radW,
          pitch: visPitch,
          length: lenW,
          depth: maxDepth,
          progressCut: 0,
          passDepthFrac: 0,
          segX,
          segA,
          phase: 0.25, // Root aligned to front +Z (a_world = PI/2) after rotation.y = PI
          mat: 'stock',
          cutMat: 'machined',
          partId: 'work'
        });
        // Rotate by PI around Y (det=+1) so right-hand thread cuts from tailstock (+X) toward chuck (-X)
        thGrp.rotation.y = Math.PI;
        threadMesh = thGrp.children[0];
        rodGrp.add(thGrp);
        // Right center seat recess collar
        const rightStub = CAD.cyl(radW * 0.96, radW * 0.96, 0.22, 'stock', { axis: 'x', radialSegs: 32, partId: 'work' });
        rightStub.position.x = lenW / 2 + 0.11;
        rodGrp.add(rightStub);
        root.add(rodGrp);
      } else {
        boreGroup = new T.Group();
        boreGroup.position.set(-0.68, spindleY, 0);
        // Cutaway hollow sleeve (half-section so inner boring tool is clearly visible)
        const outerWall = CAD.tubeHollow(0.86, 0.52, 2.35, 'stock', {
          axis: 'x',
          phiStart: Math.PI * 0.45,
          phiLength: Math.PI * 1.15,
          cutMat: 'cutCap',
          partId: 'work'
        });
        boreInner = CAD.tubeHollow(0.52, 0.36, 2.35, 'stock', {
          axis: 'x',
          phiStart: Math.PI * 0.45,
          phiLength: Math.PI * 1.15,
          cutMat: 'cutCap',
          partId: 'work'
        });
        boreCut = CAD.tubeHollow(0.52, 0.495, 1.0, 'machined', {
          axis: 'x',
          phiStart: Math.PI * 0.45,
          phiLength: Math.PI * 1.15,
          cutMat: 'machined',
          partId: 'work'
        });
        boreGroup.add(outerWall, boreInner, boreCut);
        root.add(boreGroup);
      }

      // Carriage & Toolholder
      const carriage = new T.Group();
      const saddle = CAD.box(0.86, 0.24, 1.85, 'die', { bevel: 0.02, partId: 'bed' });
      saddle.position.set(0, bedY + 0.28, 0.15);
      for (const wz of [-0.72, 0.72]) {
        const wShoe = CAD.box(0.84, 0.036, 0.26, 'dark', { partId: 'bed' });
        wShoe.position.set(0, bedY + 0.18, wz);
        carriage.add(wShoe);
      }
      const apron = CAD.box(0.76, 0.285, 0.18, 'dark', { partId: 'bed' });
      apron.position.set(0, bedY + 0.1075, 1.40);
      // Connecting apron skirt bridging flush between saddle front (z=1.075) and apron back (z=1.310)
      const apronSkirt = CAD.box(0.74, 0.14, 0.235, 'die', { partId: 'bed' });
      apronSkirt.position.set(0, bedY + 0.20, 1.1925);
      // Hollow half-nut collar surrounding leadscrew (r=0.085) with zero solid penetration
      const halfNutBoss = CAD.tubeHollow(0.125, 0.088, 0.30, 'steelLight', { axis: 'x', segs: 24, partId: 'bed' });
      halfNutBoss.position.set(0, bedY - 0.16, 1.42);
      carriage.add(apronSkirt, halfNutBoss);
      const crossSlide = new T.Group();
      const toolPost = CAD.box(0.46, spindleY - bedY - 0.25, 0.62, 'die', { bevel: 0.02, partId: 'tool' });
      toolPost.position.set(0, bedY + 0.4 + (spindleY - bedY - 0.25) / 2, 1.02);
      crossSlide.add(toolPost);

      if (!isBoring) {
        const vShape = CAD.extrude([[-0.16, 0.18], [0, -0.02], [0.16, 0.18], [0.16, 0.36], [-0.16, 0.36]], 0.16, 'tool', { partId: 'tool' });
        vShape.rotation.x = Math.PI / 2;
        vShape.position.set(0, spindleY, 0.64);
        const shank = CAD.box(0.32, 0.26, 0.56, 'dark', { partId: 'tool' });
        shank.position.set(0, spindleY, 0.94);
        crossSlide.add(vShape, shank);
      } else {
        const bar = CAD.cyl(0.11, 0.11, 2.72, 'steelLight', { axis: 'x', partId: 'tool' });
        bar.position.set(-1.36, spindleY, 0);
        const tip = CAD.box(0.16, 0.16, 0.45, 'tool', { partId: 'tool' });
        tip.position.set(-2.64, spindleY, 0.27);
        const barMount = CAD.box(0.46, 0.38, 1.12, 'dark', { partId: 'tool' });
        barMount.position.set(0.0, spindleY, 0.48);
        crossSlide.add(bar, tip, barMount);
      }
      carriage.add(saddle, apron, crossSlide);
      root.add(carriage);

      function update(state) {
        const p = CAD.clamp(state.p, 0, 1);
        if (!isBoring) {
          // Divide timeline into `passes` cycles: 76% cutting + 24% retract & rapid return
          const cycF = p * passes;
          const k = Math.min(passes - 1, Math.floor(cycF));
          const u = cycF - k;
          const isCutting = u < 0.78;
          const cutU = isCutting ? u / 0.78 : 1 - (u - 0.78) / 0.22;
          const xLocal = lenW / 2 - cutU * lenW;
          const xWorld = -0.18 + xLocal;

          // Exact synchronized right-hand thread rotation!
          const rot = ((lenW / 2 - xLocal) / visPitch) * TAU;
          rodGrp.rotation.x = rot;
          chuck.rotation.x = rot;
          liveCone.rotation.x = rot;
          leadscrew.rotation.x = rot * 1.6;

          const radialIn = isCutting
            ? -maxDepth * ((k + 1) / passes)
            : 0.28;
          carriage.position.x = xWorld;
          crossSlide.position.z = radialIn;

          updateHelicalThreadInPlace(threadMesh, {
            radius: radW,
            pitch: visPitch,
            length: lenW,
            depth: maxDepth,
            cutFrac: isCutting ? cutU : 1,
            curPassFrac: (k + 1) / passes,
            prevPassFrac: k / passes,
            activeCut: isCutting,
            segX,
            segA,
            phase: 0.25
          });
        } else {
          // Boring bar feeds steadily from right face into bore (-X)
          const rot = p * 12 * TAU;
          chuck.rotation.x = rot;
          // Keep the section plane fixed. CAD.tubeHollow rotates local Y to world X.
          const {tip,cut} = borePass(p);
          leadscrew.rotation.x = rot * 0.5;
          carriage.position.x = tip + 2.64;
          crossSlide.position.z = -.15 * CAD.smooth(p,.72,.78);
          const feedLen = 2.15 * cut;
          const rem = 2.35 - feedLen;
          boreInner.scale.y = rem / 2.35;
          boreInner.position.x = (rem-2.35)/2;
          boreCut.visible = cut > 0;
          boreCut.scale.y = Math.max(1e-5,feedLen);
          boreCut.position.x = rem/2;
        }
      }

      function anchors() {
        return {
          chuck: [-2.22, spindleY + 0.65, 0.85],
          tailstock: [isBoring ? 3.55 : 2.55, spindleY + 0.35, 0.45],
          work: [-0.25, spindleY + 0.55, 0.65],
          tool: isBoring ? [carriage.position.x-2.64, spindleY, .49+crossSlide.position.z] : [carriage.position.x, spindleY + 0.25, 0.72],
          bed: [0.25, bedY - 0.1, 1.25]
        };
      }

      return { root, update, anchors };
    },
    readout(state) {
      if (state.variantId==='boring') {
        const b=borePass(state.p);
        return [['보링바',b.phase],['가공 구간',Math.round(100*b.cut)+'%'],['내경 변화','D₁ → D₂'],['반경 절입량','(D₂ − D₁) / 2']];
      }
      const p = num(state.params.pitch, 2.5);
      const passes = Math.max(1, Math.min(4, Math.round(num(state.params.passes, 3))));
      const dThread = 0.6134 * p;
      const leadAng = (Math.atan(p / (Math.PI * 24)) * 180) / Math.PI;
      return [
        ['외나사 깊이', `${dThread.toFixed(2)} mm`],
        ['패스당 절입', `${(dThread / passes).toFixed(2)} mm`],
        ['리드각 λ (지름 24 mm 예시)', leadAng.toFixed(2)+'°'],
        ['동기 이송',p.toFixed(1)+' mm/rev']
      ];
    },
    render2D(state) {
      if (state.variantId==='boring') {
        const b=borePass(state.p), x=308-215*b.cut, tip=308+100*(b.tip-.495);
        let s='';
        for(const sign of [-1,1]){
          const y=d=>134+sign*d;
          s+=S.polygon([[73,y(68)],[308,y(68)],[308,y(45)],[x,y(45)],[x,y(30)],[73,y(30)]],
            'url(#diagHatch)','#94a3b8',1.6);
          if (b.cut>0) s+=S.polyline([[x,y(45)],[308,y(45)]],'#2dd4bf',3);
        }
        s+=S.dim(73,104,73,164,35,'D₁','#cbd5e1');
        s+=S.polyline([[308,89],[308,179]],'#2dd4bf',1,'3 4');
        s+=S.dim(308,89,308,179,-70,'D₂','#2dd4bf');
        const yy=134-14*CAD.smooth(state.p,.72,.78);
        s+='<rect x="'+tip+'" y="'+(yy-7)+'" width="'+(359-tip)+'" height="14" fill="#94a3b8"/>';
        s+='<rect x="'+tip+'" y="'+yy+'" width="10" height="45" fill="#f59e0b"/>';
        s+=S.badge(210,48,'초기 내경 D₁    ·    목표 내경 D₂ > D₁','#e2effa');
        s+=S.badge(210,228,'한쪽 절입량 = (D₂ − D₁) / 2','#2dd4bf');
        s+=S.badge(210,250,'오른쪽 입구부터 확대합니다. 치수는 개념도입니다.','#cbd5e1');
        return S.wrap(s,'내경 보링 · 축 단면', b.phase);
      }
      const p = num(state.params.pitch, 2.5);
      const passes = Math.max(1, Math.min(4, Math.round(num(state.params.passes, 3))));
      const dThread = 0.6134 * p;

      // Left: Helical unwrap triangle
      let svg = '';
      svg += S.badge(110, 48, '나선 1회전 전개도', '#e2effa', 'middle');
      const ox = 36, oy = 188, w = 136;
      const h = CAD.clamp(p * 24, 34, 96);
      svg += S.polygon([[ox, oy], [ox + w, oy], [ox + w, oy - h]], 'rgba(45,212,191,0.16)', '#2dd4bf', 1.8);
      svg += S.dim(ox, oy, ox + w, oy, 26, 'π d (1회전 둘레)', '#94a3b8');
      svg += S.dim(ox + w, oy, ox + w, oy - h, -16, `p=${p.toFixed(1)}`, '#38bdf8');
      svg += S.arcArrow(ox, oy, 36, 0, Math.atan2(h, w) * 180 / Math.PI, '#f59e0b', '');
      svg += `<text x="${ox + 48}" y="${oy - 10}" fill="#f59e0b" font-size="10.5" font-weight="700">λ</text>`;
      svg += S.badge(110, 240, '주축 1회전 ↔ 공구 이송 p 동기화', '#94a3b8', 'middle');

      // Right: Multi-pass cumulative 60° V-thread cross-section
      svg += `<line x1="210" y1="40" x2="210" y2="254" stroke="#1f3448" stroke-width="1"/>`;
      svg += S.badge(314, 48, `60° V나사 ${passes}패스 누적 절입`, '#e2effa', 'middle');
      const tx = 314, topY = 92, fullH = 92, halfW = fullH * Math.tan(30 * DEG);
      svg += `<line x1="236" y1="${topY}" x2="392" y2="${topY}" stroke="#64748b" stroke-width="1.5"/>`;
      svg += S.polygon([[tx - halfW, topY], [tx, topY + fullH], [tx + halfW, topY]], 'rgba(15,23,42,0.7)', '#475569', 1.3);
      for (let k = 1; k <= passes; k++) {
        const frac = k / passes;
        const hh = fullH * frac;
        const hw = halfW * frac;
        const col = k === passes ? '#2dd4bf' : (k === 1 ? '#f59e0b' : '#38bdf8');
        svg += S.polygon([[tx - hw, topY], [tx, topY + hh], [tx + hw, topY]], 'none', col, k === passes ? 2.1 : 1.4);
      }
      svg += S.badge(314, 210, `외나사 깊이 = ${dThread.toFixed(2)} mm`, '#2dd4bf', 'middle');
      svg += S.badge(314, 230, '회당 ≈ '+(dThread / passes).toFixed(2)+' mm (균등 분할 예시)', '#f59e0b', 'middle');
      svg += S.badge(314, 248, '복합대 30° 측면 절입 시 양날 부하 감소', '#94a3b8', 'middle');

      return S.wrap(svg, '나사 리드각 전개도 · 다중 패스 단면', `p = ${p.toFixed(1)} mm`);
    },
    info: {
      mechanism: '선반 나사 가공은 주축 회전각 θ와 공구대 이송 x = p·θ/(2π)를 리드스크루·하프너트로 엄격히 동기화합니다. 한 번에 전체 깊이(0.6134p)를 깎으면 과도한 절삭력과 채터로 나사산이 찢어지므로, 급속 후퇴·복귀를 반복해 2~6회 이상 나누어 절입합니다. 가늘고 긴 축은 심압대 회전 센터로 우측 끝단을 지지해야 휨을 막을 수 있습니다.',
      pitfall: '복귀 후 재절입 시 주축 위상이 어긋나면 기존 나사산을 깎아 버립니다. 또한 내경 보링 작업 시에는 심압대를 뒤로 물려 보링바의 진입 공간을 확보해야 합니다.',
      checkQ: '나사 피치 p = 2.5 mm인 미터 60° 나사를 가공할 때 선반 주축이 10회전하면 공구대는 몇 mm 전진해야 합니까?',
      checkA: '한 줄 나사의 리드는 피치와 같으므로 L = p = 2.5 mm입니다. 따라서 10회전 동안 10 × 2.5 = 25 mm 정확히 이동해야 합니다.',
      assumptions: '오른쪽 단부(심압대 측)에서 왼쪽 척 방향으로 진행하는 단일 줄 오른나사 기준이며, 피치와 깊이는 3D 시인성을 위해 확대 표시했습니다.',
      refs: [
        ['Wikipedia · Threading (Manufacturing)', 'https://en.wikipedia.org/wiki/Threading_(manufacturing)'],
        ['Sandvik Coromant · Thread Turning', 'https://www.sandvik.coromant.com']
      ]
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const isBoring = state.variantId === 'boring' || state.variantIndex === 1;
      const pitch = num(state.params?.pitch, 2.5);
      const passes = Math.max(1, Math.min(4, Math.round(num(state.params?.passes, 3))));
      if (isBoring) {
        const b = borePass(p);
        const spY = -1.38 + 1.38;
        if (p < 0.12) return [
          { kind: 'vector', from: [b.tip + 0.5, spY, 0.48], to: [b.tip - 0.35, spY, 0.48], label: '보링바 진입', color: '#38bdf8' },
          { kind: 'datum', baseFrom: [-2.0, spY, 0], baseTo: [1.6, spY, 0], label: '회전 중심축', color: '#2dd4bf' }
        ];
        if (p < 0.72) return [
          { kind: 'dim', from: [b.tip, spY - 0.495, 0.35], to: [b.tip, spY + 0.495, 0.35], offset: 26, label: '내경 확대 D₁→D₂', color: '#2dd4bf' },
          { kind: 'vector', from: [b.tip + 0.4, spY, 0.49], to: [b.tip - 0.45, spY, 0.49], label: '절삭 이송 -X', color: '#f59e0b' }
        ];
        if (p < 0.78) return [
          { kind: 'vector', from: [b.tip, spY, 0.50], to: [b.tip, spY, 0.18], label: '반경 방향 이탈', color: '#ef4444' },
          { kind: 'datum', baseFrom: [-1.8, spY, 0.50], baseTo: [0.5, spY, 0.50], label: '완성 내벽 보호', color: '#2dd4bf' }
        ];
        return [
          { kind: 'vector', from: [b.tip - 0.2, spY, 0.34], to: [b.tip + 0.65, spY, 0.34], label: '축방향 후퇴', color: '#2dd4bf' },
          { kind: 'dim', from: [-1.2, spY - 0.50, 0.25], to: [-1.2, spY + 0.50, 0.25], offset: -22, label: '완성 내경 D₂', color: '#38bdf8' }
        ];
      }
      const cyc = p * passes, k = Math.min(passes - 1, Math.floor(cyc)), u = cyc - k;
      const cutting = u < 0.78;
      const f = CAD.clamp((u - 0.04) / 0.74);
      const xTool = cutting ? 1.60 - 2.70 * f : CAD.lerp(-1.10, 1.60, CAD.smooth(u, 0.84, 0.985));
      if (cutting) return [
        { kind: 'vector', from: [xTool + 0.55, 0, 0.92], to: [xTool - 0.45, 0, 0.92], label: `동기 이송 p=${pitch.toFixed(1)}`, color: '#38bdf8' },
        { kind: 'dim', from: [xTool, 0.56, 0.25], to: [xTool - pitch * 0.045 * 4, 0.56, 0.25], offset: 22, label: `${k + 1}/${passes}패스 절입`, color: '#2dd4bf' }
      ];
      return [
        { kind: 'vector', from: [xTool, 0, 0.58], to: [xTool, 0, 0.96], label: '반경 후퇴·복귀', color: '#f59e0b' },
        { kind: 'dim', from: [-1.322, 0.42, 0.35], to: [-0.95, 0.42, 0.35], offset: 26, preferUp: true, label: '도피홈 안전 간격', color: '#2dd4bf' }
      ];
    }
  });

  /* =========================================================================
   * 5. drilling-reaming-tapping
   * ========================================================================= */
  window.registerScene({
    id: 'drilling-reaming-tapping',
    title: '트위스트 드릴·치즐 에지와 리밍·동기 태핑',
    enTitle: 'Twist Drill Chisel Edge, Reaming & Synchronous Tapping',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '23장 · 선삭과 구멍가공',
    question: '드릴 중심 치즐 에지에서는 절삭속도가 0인데 어떻게 구멍이 뚫리며, 리밍과 태핑은 왜 다를까요?',
    thumbAt: 0.56,
    camera: { pos:[4.4,4.6,10.5],target:[0,1.02,0],fov:35,span:7.9 },
    hasCutaway: false,
    period: 12,
    rebuildOnParam: true,
    variants: [
      { id: 'drill', label: '트위스트 드릴(치즐 압흔 vs 외주 절삭)', presetParams: { pointDeg: 118, f: 0.25 } },
      { id:'reamtap',label:'다날 리밍과 정·역회전 동기 태핑',hiddenParams:['pointDeg','f'],
        stages:[
          {at:0,title:'리밍',desc:'리머로 밑구멍을 다듬고 위로 빼냅니다. 공구 교환은 생략했습니다.'},
          {at:.38,title:'탭 정회전 · 하강',desc:'한 줄 탭을 한 바퀴 돌릴 때마다 한 피치씩 내려 내나사를 냅니다.'},
          {at:.69,title:'탭 역회전 · 상승',desc:'회전과 이송을 함께 반대로 바꿔 이미 낸 나사산을 따라 올라옵니다.'}
        ],
        parts:[
          {id:'base',name:'테이블·바이스',role:'블록을 고정합니다.'},
          {id:'block',name:'밑구멍 단면',role:'탭이 지나간 뒤에도 나사산이 남습니다.'},
          {id:'tool',name:'리머와 탭',role:'직선 날 리머가 빠진 뒤 나선 날 탭으로 교환합니다.'},
          {id:'spindle',name:'스핀들 척·칼럼',role:'탭의 회전과 축방향 이송을 동기화합니다.'}
        ],
        info:{
          mechanism:'리밍은 이미 뚫린 구멍의 소량 여유를 다듬습니다. 이 예시에서는 공구를 바꾼 뒤 한 줄 탭으로 내나사를 냅니다.',
          pitfall:'탭은 상승할 때도 나사 리드에 맞춰 역회전해야 합니다.',
          assumptions:'공구 교환 시간은 생략했습니다. 탭은 피치 P를 단위로 왕복하고 단면의 금색 선은 가공된 나사산을 나타냅니다.',
          checkQ:'한 줄 탭이 여섯 바퀴 전진했다면 같은 경로로 빠져나올 때 몇 바퀴 돌아야 하나요?',
          checkA:'반대로 여섯 바퀴 회전하며 여섯 피치만큼 상승합니다.'
        }}
    ],
    params: [
      { key: 'pointDeg', label: '선단각 2κ', min: 90, max: 140, step: 2, default: 118, unit: '°' },
      { key: 'f', label: '회전당 이송 f', min: 0.1, max: 0.4, step: 0.05, default: 0.25, unit: 'mm/rev' }
    ],
    stages: [
      { at: 0.0, title: '1. 위치 정렬', desc: '공구가 가공 구멍 중심축에 맞춰 상부 스핀들에서 접근합니다.' },
      { at: 0.28, title: '2. 치즐 압입·절삭', desc: '중심 치즐 에지는 소재를 옆으로 밀어내는 압출 작용을 하고, 외주가 전단 절삭합니다.' },
      { at:.58,title:'3. 구멍 가공',desc:'드릴이 회전하며 하강합니다. 같은 각속도에서 외주로 갈수록 절삭속도가 커집니다.' },
      { at:.92,title:'4. 가공 깊이 도달',desc:'축방향 이송이 멎습니다. 치즐과 바깥 날의 절삭속도 차이를 확인합니다.' }
    ],
    parts: [
      { id: 'base', name: '드릴 테이블·바이스', role: '절삭 반력과 추력을 지탱하며 블록을 고정' },
      { id: 'block', name: '절개 공작물 블록', role: '구멍 내부 치즐 접촉과 나사산을 드러내는 단면 시편' },
      {id:'tool',name:'트위스트 드릴',role:'나선형 홈으로 칩을 배출합니다.'},
      { id: 'chisel', name: '치즐 에지 압흔부', role: '절삭속도 v≈0으로 추력의 절반 이상이 집중되는 중심부' },
      { id: 'spindle', name: '스핀들 척·칼럼', role: '회전과 축방향 이송력을 전달하는 수직 주축' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isReamTap = ctx.variantId === 'reamtap';
      const pointDeg = num(ctx.params.pointDeg, 118);

      const base = addGroundedBase(root, 5.4, 3.44, 0.26, -1.65, 'base');
      const deckY = base.topY;
      const rearCol = makeColumnToFloor(0, -1.52, deckY + 0.002, 4.78, 0.65, 0.32, 'die', 'spindle');
      const headArm = CAD.box(0.85, 0.32, 1.98, 'die', { bevel: 0.03, partId: 'spindle' });
      headArm.position.set(0, 4.62, -0.69);
      const drillFeedRod = CAD.cyl(0.15, 0.15, 1, 'steelLight', { radialSegs: 18, partId: 'spindle' });
      root.add(rearCol, headArm, drillFeedRod);

      // Cutaway metal block (left and right halves forming front-open cross section)
      const blkH = 1.65;
      const holeR = 0.48;
      const blkShape = new T.Shape();
      blkShape.moveTo(-1.45, 0);
      blkShape.lineTo(1.45, 0);
      blkShape.lineTo(1.45, 1.35);
      blkShape.lineTo(-1.45, 1.35);
      blkShape.closePath();
      const blkBack = CAD.box(2.9,1.35-holeR,blkH,'stock',{partId:'block'});
      blkBack.rotation.x = -Math.PI / 2;
      blkBack.position.set(0,deckY+blkH/2,-(1.35+holeR)/2);
      // Side cheeks visible on front half with inner hole cutout
      const cheekL = CAD.box(0.97, blkH, 0.92, 'stock', { bevel: 0.02, partId: 'block' });
      cheekL.position.set(-0.965, deckY + blkH / 2, 0.44);
      const cheekR = cheekL.clone();
      cheekR.position.x = 0.965;
      const holeBackWall = CAD.tubeHollow(holeR + 0.08, holeR, blkH, 'machined', {
        phiStart: Math.PI * 0.5,
        phiLength: Math.PI,
        cutMat: 'cutCap',
        partId: 'block'
      });
      holeBackWall.position.set(0, deckY + blkH / 2, 0);
      // Vise clamping jaws holding the cutaway workpiece securely on the drill table
      const viseJawL = CAD.box(0.24, 0.54, 1.62, 'die', { bevel: 0.02, partId: 'base' });
      viseJawL.position.set(-1.57, deckY + 0.27, 0.08);
      const viseJawR = viseJawL.clone();
      viseJawR.position.x = 1.57;
      const viseRailF = CAD.box(3.52, 0.12, 0.18, 'dark', { partId: 'base' });
      viseRailF.position.set(0, deckY + 0.06, 0.98);
      const viseHandle = CAD.cyl(0.065, 0.065, 0.36, 'steelLight', { axis: 'x', radialSegs: 16, partId: 'base' });
      viseHandle.position.set(1.86, deckY + 0.26, 0.08);
      root.add(blkBack, cheekL, cheekR, holeBackWall, viseJawL, viseJawR, viseRailF, viseHandle);

      // Moving spindle quill + tool holder
      const spindleGrp = new T.Group();
      const quill = CAD.cyl(0.32, 0.32, 0.72, 'steelLight', { partId: 'spindle' });
      quill.position.y = 1.268;
      const chuck = CAD.cyl(0.42, 0.36, 0.44, 'dark', { partId: 'spindle' });
      chuck.position.y = 0.685;
      spindleGrp.add(quill, chuck);

      // Tool assembly
      const toolGrp = new T.Group();
      CAD.tag(toolGrp,'tool');
      const reamer = new T.Group(), tap = new T.Group();
      const shank = CAD.cyl(.21,.21,.84,'steelLight',{partId:'tool'});
      shank.position.y = .04;
      toolGrp.add(shank);
      const tipH = holeR / Math.max(0.4, Math.tan((pointDeg / 2) * DEG));
      const bodyLen = 1.85;
      if (!isReamTap) {
        const core = CAD.cyl(0.24, 0.24, bodyLen, 'die', { partId: 'tool' });
        core.position.y = -0.35 - bodyLen / 2;
        const f1 = CAD.helixRibbon({ radius: 0.36, pitch: 0.85, turns: 2.1, thickness: 0.085, axis: 'y', mat: 'steelLight', partId: 'tool' });
        f1.position.y = -0.35 - bodyLen;
        const f2 = f1.clone();
        f2.rotation.y = Math.PI;
        const tipCone = CAD.cyl(holeR * 0.94, 0.06, tipH, 'tool', { radialSegs: 28, partId: 'tool' });
        tipCone.position.y = -0.35 - bodyLen - tipH / 2;
        const chiselGlow = CAD.box(0.18, 0.09, 0.07, dynMat(CAD.ROLE_COLORS.danger, { emissive: 0x991b1b, emissiveIntensity: 0.65 }), { partId: 'chisel' });
        chiselGlow.position.y = -0.35 - bodyLen - tipH;
        toolGrp.add(core, f1, f2, tipCone, chiselGlow);
      } else {
        const body = CAD.cyl(0.38, 0.34, bodyLen, 'steelLight', { radialSegs: 24, partId: 'tool' });
        body.position.y = -0.35 - bodyLen / 2;
        // 4 straight/helical cutting flutes
        for (let i = 0; i < 4; i++) {
          const rib = CAD.box(0.11, bodyLen * 0.88, 0.16, 'tool', { partId: 'tool' });
          const a = (i * TAU) / 4;
          rib.position.set(0.37 * Math.cos(a), -0.35 - bodyLen * 0.54, 0.37 * Math.sin(a));
          rib.rotation.y = -a;
          reamer.add(rib);
        }
        // Lower chamfer lead-in
        const lead = CAD.cyl(0.38, 0.24, 0.28, 'brass', { partId: 'tool' });
        lead.position.y = -0.35 - bodyLen - 0.14;
        reamer.add(body,lead);
        const core=CAD.cyl(.32,.30,bodyLen+.28,'steelLight',{partId:'tool'});
        core.position.y=-.35-(bodyLen+.28)/2;
        const teeth=CAD.helixRibbon({axis:'y',radius:.39,pitch:1.33/6,turns:8,thickness:.07,mat:'brass',partId:'tool'});
        teeth.scale.z=-1;
        teeth.position.y=-2.41;
        tap.add(core,teeth);
        toolGrp.add(reamer,tap);
      }
      spindleGrp.add(toolGrp);
      root.add(spindleGrp);

      // Internal thread indicator rings visible during tapping
      const threadRings = [];
      for (let i = 0; i < 6; i++) {
        const ring = new T.Mesh(new T.TorusGeometry(holeR - 0.01, 0.025, 10, 24, Math.PI), dynMat(CAD.ROLE_COLORS.brass, { emissive: 0x713f12, emissiveIntensity: 0.25 }));
        ring.userData.noCollision = true;
        ring.rotation.x = Math.PI / 2;
        ring.rotation.z = Math.PI; // rear half
        ring.position.set(0,deckY+blkH-.08-i*1.33/6,0);
        ring.visible = false;
        root.add(ring);
        threadRings.push(ring);
      }

      const dirArrow = CAD.arcArrow3D([0, 1.55, 0], 'y', 0.62, 0, Math.PI * 1.4, 0x2dd4bf, { tubeR: 0.032 });
      dirArrow.userData.noCollision = true;
      root.add(dirArrow);

      const chipHot = new T.Mesh(new T.TorusGeometry(holeR * 0.5, 0.055, 10, 24), dynMat(CAD.ROLE_COLORS.hot, { transparent: true, opacity: 0.72 }));
      chipHot.userData.noCollision = true;
      chipHot.rotation.x = Math.PI / 2;
      root.add(chipHot);

      function update(state) {
        const p = CAD.clamp(state.p, 0, 1);
        const f = num(state.params.f, 0.25);

        if (!isReamTap) {
          const stroke = CAD.lerp(0.0, 1.45, CAD.smooth(p, 0.05, 0.92));
          spindleGrp.position.y = 2.68 - stroke;
          toolGrp.rotation.y = -stroke * TAU * 1.8 / f;
          dirArrow.rotation.y = toolGrp.rotation.y;
          dirArrow.position.y = spindleGrp.position.y + 0.52;
          chipHot.visible = p > 0.14;
          chipHot.position.y = Math.max(deckY + 0.25, deckY + blkH - stroke * 0.85);
          chipHot.scale.setScalar(0.55 + Math.sin(p * 16) * 0.12);
          threadRings.forEach(r => { r.visible = false; });
        } else {
          // 0..0.38 ream pass; 0.38..0.69 tap CW down; 0.69..1.0 tap CCW reverse retract
          let stroke, rot;
          let isRev = false;
          reamer.visible=p<.38;
          tap.visible=!reamer.visible;
          if (p < 0.38) {
            const u = p / 0.38;
            stroke = 1.25 * (CAD.smooth(u,0,.70)-CAD.smooth(u,.70,1));
            rot = u * 4.5 * TAU;
          } else if (p < 0.69) {
            const u = (p - 0.38) / 0.31;
            stroke = CAD.lerp(0.05, 1.38, u);
            rot = 4.5 * TAU + u * 6.0 * TAU;
          } else {
            isRev = true;
            const u = (p - 0.69) / 0.31;
            stroke = CAD.lerp(1.38, 0.05, u);
            rot = 10.5 * TAU - u * 6.0 * TAU;
          }
          spindleGrp.position.y = 2.68 - stroke;
          toolGrp.rotation.y = -rot;
          dirArrow.position.y = spindleGrp.position.y + 0.52;
          dirArrow.scale.set(isRev ? -1 : 1, 1, 1);
          chipHot.visible = false;
          const tapDepth = p < 0.38 ? 0 : (p < 0.69 ? (p - 0.38) / 0.31 : 1);
          threadRings.forEach((r, idx) => {
            r.visible = (tapDepth*1.33) >= (idx*1.33/6+.08);
          });
        }
        const fBot = spindleGrp.position.y + 1.63, fH = Math.max(0.08, 4.458 - fBot);
        drillFeedRod.scale.y = fH;
        drillFeedRod.position.set(0, fBot + fH * 0.5, 0);
      }

      function anchors() {
        return {
          base: [-1.45, deckY + 0.15, 0.95],
          block: [1.05, deckY + 0.85, 0.72],
          tool: [0.32, spindleGrp.position.y - 1.2, 0.45],
          chisel: [0, spindleGrp.position.y - 2.3, 0.25],
          spindle: [0.32, spindleGrp.position.y + 0.95, 0.45]
        };
      }

      return { root, update, anchors };
    },
    readout(state) {
      if(state.variantId==='reamtap'){
        const p=state.p,u=p<.38?0:CAD.clamp((.31-Math.abs(p-.69))/.31);
        return p<.38 ? [['공구','다날 리머'],['이송',p<.266?'하강':'상승'],['목적','밑구멍 다듬질']] :
          [['공구','한 줄 탭'],['회전과 이송', p<.69?'정회전 · 하강':'역회전 · 상승'],
           ['시작점 기준 회전수',(6*u).toFixed(2)+'회'],['축방향 위치',(6*u).toFixed(2)+' P']];
      }
      const pointDeg = num(state.params.pointDeg, 118);
      const f = num(state.params.f, 0.25);
      const vMax = 35; // m/min illustrative outer rim
      return [
        ['선단각 2κ', `${pointDeg}°`],
        ['외주 속도 v(R)', `${vMax.toFixed(0)} m/min`],
        ['치즐 속도 v(0)', '0 m/min (압출)'],
        ['이송 f', `${f.toFixed(2)} mm/rev`]
      ];
    },
    render2D(state) {
      if(state.variantId==='reamtap'){
        const p=state.p, u=CAD.clamp((.31-Math.abs(p-.69))/.31);
        let s=S.axes({x:56,y:72,w:316,h:113,yLabel:'탭 하강 거리 (피치 P 기준)',
          xTicks:[[0,'시작'],[.38,'38%'],[.69,'69%'],[1,'끝']],yTicks:[[0,'0'],[.5,'3 P'],[1,'6 P']]});
        s+=S.polyline([[56,185],[56+.38*316,185]],'#94a3b8',2.3,'4 3');
        s+=S.polyline([[56+.38*316,185],[56+.69*316,72]],'#2dd4bf',2.6);
        s+=S.polyline([[56+.69*316,72],[372,185]],'#f59e0b',2.6);
        s+='<circle cx="'+(56+p*316)+'" cy="'+(185-113*u)+'" r="5" fill="#e2effa"/>';
        s+=S.badge(116,223,'리밍 · 탭 대기','#cbd5e1');
        s+=S.badge(225,223,'정회전 하강','#2dd4bf');
        s+=S.badge(323,223,'역회전 상승','#f59e0b');
        s+=S.badge(210,248,'한 줄 탭 · 1회전당 1피치 이송','#e2effa');
        return S.wrap(s,'리밍과 동기 태핑',p<.38?'리머':p<.69?'탭 정회전':'탭 역회전');
      }
      const pointDeg = num(state.params.pointDeg, 118);
      const f = num(state.params.f, 0.25);
      let svg = '';

      // Left: Linear cutting speed distribution v(r) = ωr
      svg += S.badge(110, 48, '반경별 절삭속도 v(r) = ωr', '#e2effa', 'middle');
      svg += S.axes({
        x: 42, y: 66, w: 142, h: 122,
        xLabel: '반경 r', yLabel: '속도 v',
        xTicks: [[0, '0(치즐)'], [0.5, 'R/2'], [1, 'R(외주)']],
        yTicks: [[0,'0'],[1,'최대']]
      });
      svg += S.polygon([[42, 188], [184, 66], [184, 188]], 'rgba(56,189,248,0.18)', '#38bdf8', 2.2);
      svg += `<rect x="42" y="164" width="24" height="24" fill="rgba(239,68,68,0.38)" stroke="#ef4444" stroke-width="1"/>`;
      svg += S.badge(72, 152, '압출 영역', '#ef4444', 'start');
      svg += S.badge(114, 248, '치즐 추력 비중 ≈ 50~60%', '#f97316', 'middle');

      // Right: Effective rake / point angle schematic
      svg += `<line x1="210" y1="40" x2="210" y2="254" stroke="#1f3448" stroke-width="1"/>`;
      svg += S.badge(316, 48, `선단각 2κ = ${pointDeg}° · 유효 경사각`, '#e2effa', 'middle');
      const cx = 316, tipY = 186, rPx = 68;
      const halfA = (pointDeg / 2) * DEG;
      const dy = rPx / Math.tan(halfA);
      svg += S.polygon([[cx - rPx, tipY - dy], [cx, tipY], [cx + rPx, tipY - dy], [cx + rPx, 80], [cx - rPx, 80]], 'rgba(203,213,225,0.18)', '#cbd5e1', 1.7);
      svg += `<line x1="${cx - 14}" y1="${tipY}" x2="${cx + 14}" y2="${tipY}" stroke="#ef4444" stroke-width="3.2"/>`;
      svg += S.arcArrow(cx, tipY, 26, 90 - pointDeg / 2, 90 + pointDeg / 2, '#f59e0b', `${pointDeg}°`);
      svg += S.badge(316, 220, '중심(음의 경사각) → 외주(양의 경사각)', '#2dd4bf', 'middle');
      svg += S.badge(316, 242, `f = ${f.toFixed(2)} mm/rev (이송 과다 시 치즐 파손)`, '#94a3b8', 'middle');

      return S.wrap(svg, '드릴 반경별 속도 · 선단각 기하', `2κ = ${pointDeg}°`);
    },
    info: {
      mechanism: '트위스트 드릴의 절삭속도는 v(r) = ωr로 외주에서 최대이지만 중심 치즐 에지에서는 0에 수렴합니다. 따라서 중심부는 깎지 못하고 소재를 압축·밀어내는 압출 작용이 지배적이어서 전체 추력의 절반 이상을 차지합니다. 리밍은 소량의 다듬질 여유로 정밀 내경을 마감하며, 동기 태핑은 정회전 하강과 역회전 후퇴를 나사 피치에 정확히 맞춥니다.',
      pitfall: '선단각 2κ를 118° 표준으로 고정하지 않고 경질재(135~140°), 연질재(90~100°)에 맞춰 바꿔야 하며, 큰 구멍을 한 번에 뚫기보다 센터드릴·파일럿 홀로 치즐 간섭을 줄여야 합니다.',
      checkQ: '드릴링에서 치즐 에지 부근의 절삭속도가 0에 가까운 데도 구멍이 뚫리는 이유는 무엇입니까?',
      checkA: '치즐 에지가 큰 축방향 추력으로 중심부 소재를 소성 압출해 바깥쪽 주절삭날 영역으로 밀어내기 때문입니다.',
      assumptions: '직선 헬릭스 플루트와 대칭 주절삭날을 단순화했으며, 리밍·태핑의 내나사 깊이와 선단각 변화는 직관적 관찰을 위해 강조했습니다.',
      refs: [
        ['Wikipedia · Twist Drill & Chisel Edge', 'https://en.wikipedia.org/wiki/Drill_bit'],
        ['Sandvik Coromant · Drilling Principles', 'https://www.sandvik.coromant.com']
      ]
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const isReamTap = state.variantId === 'reamtap' || state.variantIndex === 1;
      const pointDeg = num(state.params?.pointDeg, 118);
      const deckY = -1.65;
      if (isReamTap) {
        if (p < 0.38) {
          const u = p / 0.38;
          const spY = 2.68 - 1.25 * (CAD.smooth(u, 0, 0.70) - CAD.smooth(u, 0.70, 1));
          return [
            { kind: 'vector', from: [0.65, spY - 0.5, 0.35], to: [0.65, spY - 1.4, 0.35], label: '다날 리밍 다듬질', color: '#38bdf8' },
            { kind: 'datum', baseFrom: [0, deckY, 0.48], baseTo: [0, deckY + 2.8, 0.48], label: '구멍 동심 축선', color: '#2dd4bf' }
          ];
        }
        const isRev = p >= 0.69;
        const u = isRev ? (p - 0.69) / 0.31 : (p - 0.38) / 0.31;
        const stroke = isRev ? CAD.lerp(1.38, 0.05, u) : CAD.lerp(0.05, 1.38, u);
        const spY = 2.68 - stroke;
        return [
          { kind: 'vector', from: [0.68, spY - 0.6, 0.35], to: [0.68, spY - (isRev ? -0.15 : 1.45), 0.35], label: isRev ? '역회전 상승' : '정회전 하강', color: isRev ? '#f59e0b' : '#2dd4bf' },
          { kind: 'dim', from: [-0.72, deckY + 0.25, 0.45], to: [-0.72, deckY + 1.58, 0.45], offset: -24, label: '6P 동기 태핑', color: '#eab308' }
        ];
      }
      const stroke = CAD.lerp(0.0, 1.45, CAD.smooth(p, 0.05, 0.92));
      const spY = 2.68 - stroke;
      if (p < 0.28) return [
        { kind: 'datum', baseFrom: [0, deckY, 0.52], baseTo: [0, 3.6, 0.52], label: '스핀들 중심축', color: '#2dd4bf' },
        { kind: 'dim', from: [-0.48, spY - 2.2, 0.45], to: [0.48, spY - 2.2, 0.45], offset: -22, label: `선단각 2κ=${pointDeg}°`, color: '#f59e0b' }
      ];
      if (p < 0.58) return [
        { kind: 'vector', from: [0, spY - 1.3, 0.35], to: [0, spY - 2.35, 0.35], label: '치즐 추력(~50%)', color: '#ef4444' },
        { kind: 'pin', at: [0, spY - 2.3, 0.28], label: 'v(0)=0 압출부', color: '#ef4444' }
      ];
      return [
        { kind: 'vector', from: [0.48, spY - 1.75, 0.38], to: [1.18, spY - 1.75, 0.38], label: '외주 최대속도 v(R)', color: '#38bdf8' },
        { kind: 'dim', from: [-0.48, deckY + 0.85, 0.55], to: [0.48, deckY + 0.85, 0.55], offset: 22, label: '가공 구멍 직경 D', color: '#2dd4bf' }
      ];
    }
  });

  /* =========================================================================
   * 6. milling-up-down-axes (3D Leadscrew-Nut Backlash Slip!)
   * ========================================================================= */
  window.registerScene({
    id: 'milling-up-down-axes',
    title: '상향·하향 밀링(백래시 끌림)과 평·정면 밀링',
    enTitle: 'Up vs Down Milling, Leadscrew Backlash & Chip Thickness',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '24장 · 밀링과 형삭',
    question: '하향 밀링에서는 왜 테이블 아래 이송나사-너트 백래시 유격만큼 공작물이 순간적으로 끌려갈까요?',
    thumbAt: 0.48,
    camera: { pos: [2.6, 2.2, 7.6], target: [0.0, -0.5, 0.0], fov: 35, span: 6.2 },
    hasCutaway: false,
    period: 12,
    rebuildOnParam: false,
    variants: [
      { id: 'up', label: '상향 밀링(0→최대 · 나사 밀착)', presetParams: { ap: 0.55, lash: 0.16 } },
      { id:'down',label:'하향 밀링(최대→0)',presetParams:{ap:.55,lash:.16} }
    ],
    params: [
      { key: 'ap', label: '절입 깊이 aₚ', min: 0.2, max: 0.8, step: 0.05, default: 0.55, unit: 'mm' },
      {key:'lash',label:'백래시 유격',min:0,max:.25,step:.01,default:.16,unit:'mm'}
    ],
    stages: [
      { at: 0.0, title: '1. 절입 준비', desc: '공작물이 놓인 테이블이 좌측(-X)으로 이송되며 하단 이송나사가 구동합니다.' },
      { at: 0.28, title: '2. 칩 두께 변화', desc: '상향은 0→최대, 하향은 최대→0 두께로 초승달 칩을 절삭합니다.' },
      {at:.60,title:'3. 백래시 거동',desc:s=>!s.params.lash?'유격이 없어 테이블의 순간 이동이 없습니다.':s.variantId==='down'?'하향 절삭력은 이송 방향으로 테이블을 당깁니다.':'상향 절삭력은 이송 반대 방향으로 작용해 나사 치면을 밀착시킵니다.'},
      {at:.84,title:'4. 나사 치면 접촉',desc:'예압으로 백래시를 줄이면 유격만큼 테이블이 갑자기 이동하는 현상을 줄일 수 있습니다.'}
    ],
    parts: [
      { id: 'cutter', name: '슬랩 밀링 커터', role: '주축 회전으로 초승달 칩을 절삭하는 다날 커터' },
      { id: 'work', name: '공작물 블록', role: '이송 테이블 위에서 aₚ 깊이로 깎이는 피삭재' },
      { id: 'table', name: '이송 테이블', role: '공작물을 이송하며 수평 절삭력 반력을 받는 슬라이드' },
      { id: 'screw', name: '이송나사(리드스크루)', role: '테이블 아래에서 회전 운동을 직선 이송으로 변환' },
      { id: 'nut', name: '이송너트·유격부', role: '나사산 사이 백래시 틈새로 하향 끌림이 발생하는 지점' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isDown = ctx.variantId === 'down';

      // Grounded heavy milling knee & saddle at FLOOR_Y = -2.2
      const knee = addGroundedBase(root, 6.2, 2.5, 0.32, -1.78, 'table');
      const saddleY = knee.topY;
      // Rear column supporting horizontal arbor
      const col = makeColumnToFloor(0, -1.35, FLOOR_Y, 1.85, 1.45, 0.72, 'die', 'cutter');
      const overarm = CAD.box(1.15, 0.36, 2.75, 'die', { bevel: 0.03, partId: 'cutter' });
      overarm.position.set(0, 1.65, -0.15);
      const arborSup = CAD.box(0.42, 1.38, 0.34, 'steelLight', { partId: 'cutter' });
      arborSup.position.set(0, 0.96, 0.85);
      root.add(col, overarm, arborSup);

      // Leadscrew mounted cleanly on left/right bearing blocks on the knee
      const screwY = saddleY + 0.28;
      const bearL = makeColumnToFloor(-2.65, 0, saddleY, screwY + 0.22, 0.34, 0.72, 'die', 'screw');
      const bearR = makeColumnToFloor(2.65, 0, saddleY, screwY + 0.22, 0.34, 0.72, 'die', 'screw');
      const screw = CAD.cyl(0.11, 0.11, 5.1, 'brass', { axis: 'x', radialSegs: 24, partId: 'screw' });
      screw.position.set(0, screwY, 0);
      // Visual screw thread collar ring positioned at x=0 (center driving flange)
      const screwCollar = CAD.cyl(0.24, 0.24, 0.16, 'tool', { axis: 'x', radialSegs: 28, partId: 'screw' });
      screwCollar.position.set(0, screwY, 0);
      root.add(bearL, bearR, screw, screwCollar);

      // Moving table + cutaway nut bracket (shows axial gap clearly on front side!)
      const tableGrp = new T.Group();
      const tableY = screwY + 0.56;
      const tableDeck = CAD.box(3.85, 0.28, 1.38, 'steelLight', { bevel: 0.02, partId: 'table' });
      tableDeck.position.y = tableY;
      // Cutaway nut jaws straddling screwCollar to show backlash clearance!
      const nutSideL = CAD.box(0.18, 0.52, 0.52, 'die', { partId: 'nut' });
      const nutSideR = CAD.box(0.18, 0.52, 0.52, 'die', { partId: 'nut' });
      nutSideL.position.set(-0.34, screwY + 0.08, 0);
      nutSideR.position.set(0.34, screwY + 0.08, 0);
      const nutTopBridge = CAD.box(0.86, 0.14, 0.58, 'die', { partId: 'nut' });
      nutTopBridge.position.set(0, screwY + 0.36, 0);
      tableGrp.add(tableDeck, nutSideL, nutSideR, nutTopBridge);

      // Workpiece clamped on table
      const workH = 0.92;
      const workY0 = tableY + 0.14;
      const workBase = CAD.box(2.75, 0.52, 1.04, 'stock', { bevel: 0.015, partId: 'work' });
      workBase.position.set(0, workY0 + 0.26, 0);
      const workTopUncut = CAD.box(1.4, 0.40, 1.04, 'stock', { bevel: 0.01, partId: 'work' });
      const workTopCut = CAD.box(1.4, 0.04, 1.06, 'machined', { partId: 'work' });
      tableGrp.add(workBase, workTopUncut, workTopCut);
      root.add(tableGrp);

      // Cutter positioned above workpiece
      const cutterR = 0.72;
      const cutterY = workY0 + 0.92 + cutterR - 0.32;
      const cutterGrp = new T.Group();
      cutterGrp.position.set(0, cutterY, 0);
      const arbor = CAD.cyl(0.16, 0.16, 2.0, 'steelLight', { axis: 'z', partId: 'cutter' });
      const cutterWheel = CAD.spurOrHelicalGear({
        teeth: 10,
        module: 0.132,
        faceWidth: 1.08,
        helixAngleDeg: 18,
        boreRadius: 0.18,
        mat: 'tool',
        hubMat: 'dark',
        partId: 'cutter'
      });
      cutterGrp.add(arbor, cutterWheel);
      root.add(cutterGrp);

      // Dynamic arrows: Feed direction (blue), Horizontal Cutting Force (orange/red), Cutter rotation arc
      const arrFeed = CAD.arrow3D([1.15, tableY + 0.28, 0.95], [0.15, tableY + 0.28, 0.95], 0x38bdf8, { shaftR: 0.036, headR: 0.10 });
      const arrForce = CAD.arrow3D([0, workY0 + 0.95, 0.85], [1, workY0 + 0.95, 0.85], isDown ? 0xef4444 : 0x2dd4bf, { shaftR: 0.04, headR: 0.11 });
      const rotArc = CAD.arcArrow3D([0, cutterY, 0.74], 'z', cutterR + 0.26,
        isDown ? Math.PI * 1.85 : Math.PI * 1.15,
        isDown ? Math.PI * 1.15 : Math.PI * 1.85,
        0xf59e0b, { tubeR: 0.03 }
      );
      const slipHalo = new T.Mesh(new T.BoxGeometry(0.16, 0.44, 0.62), dynMat(CAD.ROLE_COLORS.danger, { transparent: true, opacity: 0.65, emissive: 0xdc2626, emissiveIntensity: 0.55 }));
      slipHalo.visible = false;
      root.add(arrFeed, arrForce, rotArc, slipHalo);

      function update(state) {
        const p = CAD.clamp(state.p, 0, 1);
        const ap = num(state.params.ap, 0.55);
        const lash = num(state.params.lash, 0.16);
        const visLash=lash*1.4;

        // Workpiece top & cutter immersion from ap
        const cutH = CAD.clamp(ap * 0.45, 0.10, 0.36);
        workTopUncut.scale.set(1, cutH / 0.40, 1);
        cutterGrp.position.y = workY0 + 0.52 + cutH + cutterR - cutH * 0.95;
        rotArc.position.y = cutterGrp.position.y;

        // Table feeds LEFT (-X); screw drives center collar along with nominal table travel
        const nomX = CAD.lerp(1.05, -1.05, p);
        // Backlash slip pulse when down-milling teeth engage (periodic jumps!)
        const toothEng = (p * 10) % 1;
        const jump = isDown
          ? visLash * (0.45 + 0.55 * CAD.smooth(toothEng, 0.0, 0.25) * (1 - CAD.smooth(toothEng, 0.65, 1.0)))
          : 0;

        screwCollar.position.x = nomX;
        tableGrp.position.x = nomX - jump;
        nutSideL.position.x = -0.08 - 0.09 - visLash * 0.0;
        nutSideR.position.x = 0.08 + 0.09 + visLash;
        nutTopBridge.position.x = visLash / 2;

        // Position slip gap glow marker right between screw collar and right nut face
        slipHalo.visible=isDown&&lash>0;
        slipHalo.scale.set(Math.max(0.2, visLash / 0.16), 1, 1);
        slipHalo.position.set(nomX + 0.08 + visLash / 2, screwY + 0.06, 0.12);

        // Table feeds LEFT (-X), so cutter sweeps LEFT->RIGHT in workpiece-local coordinates.
        // Therefore LEFT of cutter is ALREADY MACHINED (low teal), RIGHT of cutter is STILL UNCUT (tall gray stock)!
        const cutterLocalX = -tableGrp.position.x;
        const cutW = CAD.clamp(cutterLocalX + 1.375, 0.04, 2.75);
        const uncutW = CAD.clamp(1.375 - cutterLocalX, 0.04, 2.75);
        workTopCut.scale.x = cutW / 1.4;
        workTopCut.position.x = -1.375 + cutW / 2;
        workTopCut.position.y = workY0 + 0.52;
        workTopUncut.scale.x = uncutW / 1.4;
        workTopUncut.position.x = 1.375 - uncutW / 2;
        workTopUncut.position.y = workY0 + 0.52 + cutH / 2;

        // Cutter rotation:
        // Bottom teeth move RIGHT (+X) = CCW (+rotZ) for UP milling (opposes -X feed)
        // Bottom teeth move LEFT (-X) = CW (-rotZ) for DOWN milling (pulls along -X feed!)
        cutterGrp.rotation.z = (isDown ? -1 : 1) * p * 6.0 * TAU;
        screw.rotation.x = p * 9.0 * TAU;

        // Arrows
        setWorldArrow(arrFeed, [tableGrp.position.x + 1.15, tableY + 0.25, 0.92], [tableGrp.position.x + 0.15, tableY + 0.25, 0.92]);
        const fxDir = isDown ? -1.15 : 1.15;
        setWorldArrow(arrForce, [0, workY0 + 0.85, 0.88], [fxDir, workY0 + 0.85, 0.88]);
      }

      function anchors() {
        return {
          cutter: [0.35, cutterGrp.position.y + 0.65, 0.55],
          work: [tableGrp.position.x + 0.65, workY0 + 0.55, 0.58],
          table: [tableGrp.position.x + 1.25, tableY + 0.05, 0.72],
          screw: [screwCollar.position.x - 0.75, screwY, 0.35],
          nut: [tableGrp.position.x + 0.35, screwY + 0.22, 0.42]
        };
      }

      return { root, update, anchors };
    },
    readout(state) {
      const isDown = state.variantId === 'down';
      const ap = num(state.params.ap, 0.55);
      const lash = num(state.params.lash, 0.16);
      return [
        ['칩 두께 변화',isDown?'최대 → 0':'0 → 최대'],
        ['백래시 유격', `${lash.toFixed(2)} mm`],
        ['수평 절삭력 방향',isDown?'이송 방향':'이송 반대'],
        ['유격에 의한 이동',isDown&&lash>0?'끌림 가능':'없음']
      ];
    },
    render2D(state) {
      const isDown = state.variantId === 'down';
      const ap = num(state.params.ap, 0.55);
      const lash = num(state.params.lash, 0.16);

      // Left: Crescent undeformed chip thickness wedge
      let svg = '';
      svg += S.badge(110, 48, isDown ? '하향 밀링: 최대 → 0' : '상향 밀링: 0 → 최대', isDown ? '#ef4444' : '#2dd4bf', 'middle');
      const cx = 110, cy = 110, rOut = 58;
      svg += `<circle cx="${cx}" cy="${cy}" r="${rOut}" fill="rgba(245,158,11,0.12)" stroke="#f59e0b" stroke-width="1.6"/>`;
      // 좌향(←) 이송이므로 미절삭 소재는 커터 우측(x >= cx)에서 진입 — 초승달 칩은 커터 우측 원호에 배치
      svg += `<rect x="38" y="${cy + 34 + 14}" width="${cx - 38}" height="28" fill="rgba(148,163,184,0.18)" stroke="#94a3b8" stroke-width="1.2"/>`;
      svg += `<rect x="${cx}" y="${cy + 34}" width="${182 - cx}" height="42" fill="rgba(148,163,184,0.28)" stroke="#94a3b8" stroke-width="1.3"/>`;
      const apH = CAD.clamp(ap * 28, 8, 22);
      const chipPath = isDown
        ? `M ${cx + 44} ${cy + 34} Q ${cx + 26} ${cy + 34 + apH * 1.15} ${cx} ${cy + 34 + apH} Q ${cx + 18} ${cy + 34 + apH * 0.48} ${cx + 34} ${cy + 34} Z`
        : `M ${cx} ${cy + 34 + apH} Q ${cx + 24} ${cy + 34 + apH * 0.92} ${cx + 46} ${cy + 34} L ${cx + 35} ${cy + 34} Q ${cx + 18} ${cy + 34 + apH * 0.55} ${cx} ${cy + 34 + apH} Z`;
      svg += `<path d="${chipPath}" fill="${isDown ? 'rgba(239,68,68,0.65)' : 'rgba(45,212,191,0.65)'}" stroke="${isDown ? '#ef4444' : '#2dd4bf'}" stroke-width="1.6"/>`;
      svg+=S.arrow(168,cy+54,122,cy+54,'#38bdf8',2,'이송',[0,14]);
      svg+=S.arcArrow(cx,cy,rOut+10,isDown?325:215,isDown?215:325,'#f59e0b','');
      svg += S.badge(110, 212, isDown ? '누름력(고정 유리)' : '들어올림력(바킹 주의)', '#cbd5e1', 'middle');
      svg += S.badge(110, 236, `절입 깊이 aₚ = ${ap.toFixed(2)} mm`, '#94a3b8', 'middle');

      // Right: Leadscrew-nut flank contact & backlash schematic
      svg += `<line x1="210" y1="40" x2="210" y2="254" stroke="#1f3448" stroke-width="1"/>`;
      svg += S.badge(314, 48, '이송나사-너트 접촉 상태', '#e2effa', 'middle');
      const gapPx=lash*85;
      const sx = 310, sy = 132;
      // Nut walls
      svg += `<rect x="${sx - 44}" y="${sy - 26}" width="16" height="52" fill="#475569" stroke="#cbd5e1" stroke-width="1.2"/>`;
      svg += `<rect x="${sx + 28}" y="${sy - 26}" width="16" height="52" fill="#475569" stroke="#cbd5e1" stroke-width="1.2"/>`;
      svg += `<rect x="${sx - 44}" y="${sy - 36}" width="88" height="10" fill="#334155" stroke="#94a3b8" stroke-width="1.1"/>`;
      // Screw collar inside nut shifted according to mode!
      const width=56-gapPx,colX=isDown?sx+28-width:sx-28;
      svg+='<rect x="'+colX+'" y="'+(sy-20)+'" width="'+width+'" height="40" fill="#eab308" stroke="#fef08a"/>';
      if(lash>0){
        const gx=isDown?sx-28:colX+width;
        svg+='<rect x="'+gx+'" y="'+(sy-18)+'" width="'+gapPx+'" height="36" fill="rgba(239,68,68,.45)" stroke="#ef4444" stroke-dasharray="3 2"/>';
      }
      const dir=isDown?-1:1;
      svg+=S.arrow(sx-38*dir,77,sx+38*dir,77,isDown?'#ef4444':'#2dd4bf',2);
      svg+=S.badge(314,191,isDown?'수평력 ← 이송 방향':'수평력 → 이송 반대','#e2effa');
      svg+=S.badge(314,213,'유격 '+lash.toFixed(2)+' mm','#cbd5e1');
      svg+=S.badge(314,236,!lash?'빈틈 없음':isDown?'유격만큼 끌림 가능':'구동 치면 밀착','#2dd4bf');
      return S.wrap(svg,'칩 두께 · 백래시 접촉도',isDown?'하향 밀링':'상향 밀링');
    },
    info: {
      mechanism: '상향 밀링은 날의 회전과 테이블 이송이 반대라 칩이 0에서 최대 두께로 두꺼워지며, 수평 반력이 나사 구동 치면을 항상 밀어 백래시 유격을 흡수합니다. 반면 하향 밀링은 칩이 최대에서 0으로 얇아져 표면과 공구 수명이 우수하지만, 수평 절삭력이 이송 방향과 같아 구식 사다리꼴 나사에서는 테이블이 유격(backlash)만큼 앞으로 급발진합니다.',
      pitfall: '표면 조도가 좋다는 이유만으로 백래시 제거 장치가 없는 구형 범용 밀링에서 하향 밀링을 시도하면 공구가 소재에 파고들며 인선이 파손될 수 있습니다.',
      checkQ: '현대 CNC 머시닝센터에서 하향 밀링을 기본으로 채택할 수 있는 기계요소적 이유는 무엇입니까?',
      checkA: '예압(pre-load)을 준 볼스크루를 사용해 축방향 백래시 유격을 사실상 0으로 제거했기 때문입니다.',
      assumptions: '테이블 이송 속도 및 백래시 유격(lash)은 원리 이해를 위해 3D 스케일에서 시각적으로 과장했습니다.',
      refs: [
        ['Wikipedia · Milling (Machining)', 'https://en.wikipedia.org/wiki/Milling_(machining)'],
        ['Sandvik Coromant · Climb vs Conventional Milling', 'https://www.sandvik.coromant.com']
      ]
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const isDown = state.variantId === 'down' || state.variantIndex === 1;
      const ap = num(state.params?.ap, 0.55);
      const lash = num(state.params?.lash, 0.16);
      const cy = 1.72 - 0.49 * ap;
      const idx = stageInfo?.index ?? (p < 0.28 ? 0 : p < 0.60 ? 1 : p < 0.84 ? 2 : 3);
      if (idx === 0) return [
        { kind: 'vector', from: [1.35, -0.82, 0.90], to: [0.25, -0.82, 0.90], label: '테이블 이송 -X', color: '#38bdf8' },
        { kind: 'dim', from: [-1.15, -0.49 * ap, 0.65], to: [-1.15, 0, 0.65], offset: -22, label: `절입 aₚ=${ap.toFixed(2)}`, color: '#2dd4bf' }
      ];
      if (idx === 1) return [
        { kind: 'vector', from: [0, cy - 1.72, 0.82], to: [isDown ? -0.95 : 0.95, cy - 1.72, 0.82], label: isDown ? '하향(최대→0)' : '상향(0→최대)', color: isDown ? '#ef4444' : '#2dd4bf' },
        { kind: 'datum', baseFrom: [-2.4, 0, 0.65], baseTo: [2.4, 0, 0.65], label: '미절삭 소재 상면', color: '#f59e0b' }
      ];
      return [
        { kind: 'dim', from: [-0.36, -1.767, 1.15], to: [0.36 + lash * 1.92, -1.767, 1.15], offset: -24, label: `백래시 ${lash.toFixed(2)} mm`, color: isDown && lash > 0 ? '#ef4444' : '#2dd4bf' },
        { kind: 'vector', from: [0, -1.767, 1.15], to: [isDown ? -0.85 : 0.85, -1.767, 1.15], label: isDown ? '이송 방향 끌림' : '구동 치면 밀착', color: isDown ? '#ef4444' : '#2dd4bf' }
      ];
    }
  });

  /* =========================================================================
   * 7. gear-hobbing-forming (FIXED KINEMATICS: tilted hob + multi-rev continuous generation!)
   * ========================================================================= */
  function sampleInvoluteRadius(theta, Z, rP, rB, rO, rR) {
    // Periodic tooth angle u in [-0.5, 0.5] where u=0 is tooth center, ±0.5 is space root center
    const sector = TAU / Z;
    let loc = ((theta % sector) + sector) % sector;
    if (loc > sector * 0.5) loc -= sector;
    const u = Math.abs(loc) / (sector * 0.5); // 0=tooth tip center, 1=space root center
    // Realistic trapezoidal/involute-like profile curve
    // Tip flat: 0..0.24, Involute flank: 0.24..0.68, Root fillet: 0.68..1.0
    if (u <= 0.24) return rO;
    if (u >= 0.72) return rR;
    const t = (u - 0.24) / (0.72 - 0.24);
    const s = t * t * (3 - 2 * t);
    return CAD.lerp(rO, rR, s);
  }

  const FORM_SLOTS = 6;
  // Indexing is relative to the first aligned gap. Rewinding p reconstructs prior cuts.
  function formCycle(p) {
    const k = Math.min(FORM_SLOTS - 1, Math.floor(p * FORM_SLOTS));
    const u = p * FORM_SLOTS - k;
    const shift = CAD.smooth(u, 0.76, 1);
    const count = k + (u >= 0.56 ? 1 : 0);
    return { k, u, turn: k + shift, count,
      mode: u < 0.56 ? '홈 절삭' : u < 0.76 ? '후퇴·복귀' : p < 1 ? '분할 회전' : '시연 완료' };
  }
  window.registerScene({
    id: 'gear-hobbing-forming',
    title: '기어 창성 호빙(다회전 연속) vs 총형커터 분할 절삭',
    enTitle: 'Continuous Gear Hobbing vs Form-Cutter Indexing',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '24장 · 기어 절삭',
    question: '리드각 경사 호브가 다회전하는 동안 기어 전 둘레 치폭은 왜 동시에 점진 창성될까요?',
    thumbAt: 0.58,
    camera: { pos: [3.1, 4.6, -6.6], target: [0.0, -0.25, 0.0], fov: 35, span: 5.8 },
    hasCutaway: false,
    period: 14,
    rebuildOnParam: true,
    variants: [
      { id: 'hob', label: '호빙 창성(다회전 연속 동기)', presetParams: { teeth: 14, feedRate: 1.0 } },
      { id: 'form', label: '총형커터(1홈 절삭 → 분할 회전)', presetParams: { teeth: 14 }, hiddenParams: ['feedRate'],
        stages: [
          {at: 0, title: '한 홈 절삭', desc: '소재를 잠그고 커터를 아래로 이송합니다.'},
          {at: 0.56 / FORM_SLOTS, title: '후퇴·복귀', desc: '커터가 물러나고 위로 복귀합니다.'},
          {at: 0.76 / FORM_SLOTS, title: '한 피치 분할', desc: '소재만 한 피치 돌려 다음 홈을 맞춥니다.'},
          {at: 1, title: '여섯 홈 완성', desc: '전체 잇수 중 여섯 홈의 가공만 시연했습니다.'}
        ],
        parts: [
          {id: 'table', name:'분할 테이블·심봉',role:'한 홈을 깎는 동안 소재를 고정합니다.'},
          {id: 'blank', name:'기어 소재',role:'분할할 때마다 한 홈씩 가공합니다.'},
          {id: 'hob', name:'총형커터',role:'홈 모양에 맞춘 원판 공구입니다.'},
          {id: 'column', name:'이송 칼럼',role:'커터의 상하 이송을 지지합니다.'},
          {id: 'indexPin', name:'분할 핀',role:'한 피치씩 회전을 멈추고 소재를 잠급니다.'}
        ] }
    ],
    params: [
      { key: 'teeth', label: '기어 잇수 Z', min: 10, max: 18, step: 2, default: 14, unit: '잇수' },
      { key: 'feedRate', label: '호브 축 이송률(회전당)', min: 0.5, max: 1.5, step: 0.1, default: 1.0, unit: '×' }
    ],
    stages: [
      { at: 0.0, title: '1. 리드각 정렬·진입', desc: '호브를 리드각 λ만큼 경사시켜 기어 소재 상단에 접근시킵니다.' },
      { at: 0.26, title: '2. 다회전 동기 창성', desc: '기어가 연속 회전하는 동안 전 둘레 치폭이 위에서부터 점진적으로 깊어집니다.' },
      { at: 0.62, title: '3. 치폭 관통 이송', desc: '호브는 축방향(-Y)으로 천천히 내려오며 치형을 전 둘레 균일하게 포락 창성합니다.' },
      { at: 0.86, title: '4. 이송 종료', desc: '호브가 소재 아래로 빠지며 치폭 전체의 창성이 끝납니다.' }
    ],
    stageAt(state) {
      if (state.variantId !== 'form') return;
      const {k,u,mode} = formCycle(state.p);
      const index = state.p === 1 ? 3 : u < .56 ? 0 : u < .76 ? 1 : 2;
      return { index, title: index === 3 ? '여섯 홈 완성' : (k+1)+'번째 · '+mode,
        desc: ['소재를 고정하고 커터를 아래로 이송합니다.', '깎인 홈을 남기고 커터를 위로 복귀시킵니다.',
          '커터를 물린 뒤 소재를 360°/Z만큼 돌립니다.', '전체 '+state.params.teeth+'개 중 여섯 홈의 가공만 시연했습니다.'][index] };
    },
    parts: [
      { id: 'table', name: '회전 테이블·심봉', role: '기어 소재를 지지하며 N:1 동기 회전 또는 분할 정지' },
      { id: 'blank', name: '기어 소재(블랭크)', role: '전 둘레 치폭이 위→아래로 점진 창성되는 원통 소재' },
      { id: 'hob', name: '호브', role: '기어 소재와 연속 동기 회전하는 웜형 창성 커터입니다.' },
      { id: 'column', name: '호빙 헤드 칼럼', role: '호브의 리드각 경사와 축방향 이송을 지지하는 본체' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isForm = ctx.variantId === 'form';
      const Z = Math.max(10, Math.min(18, Math.round(num(ctx.params.teeth, 14))));
      const mod = 0.165 * (14 / Z);
      const rP = (mod * Z) / 2;
      const rO = rP + 1.0 * mod;
      const rR = rP - 1.25 * mod;
      const rB = rP * Math.cos(20 * DEG);
      const fw = 1.45; // generous face width so progressive axial sweep reads clearly!

      const bed = addGroundedBase(root, 6.4, 3.2, 0.3, -1.78, 'table');
      const deckY = bed.topY;

      // Rotary table + mandrel arbor centered at x = -0.35, z = 0
      const gx = -0.35;
      const rotTable = CAD.cyl(rO + 0.32, rO + 0.40, 0.28, 'die', { radialSegs: 40, partId: 'table' });
      rotTable.position.set(gx, deckY + 0.14, 0);
      const arbor = CAD.cyl(0.24, 0.24, fw + 1.15, 'steelLight', { radialSegs: 24, partId: 'table' });
      arbor.position.set(gx, deckY + 0.28 + (fw + 1.15) / 2, 0);
      root.add(rotTable, arbor);

      const blankBotY = deckY + 0.56;
      const blankTopY = blankBotY + fw;

      // Dynamic cylindrical-to-involute morphing gear blank (full 360°!)
      const segA = Z * 12;
      const segY = 22;
      const geoG = new T.BufferGeometry();
      const posArr = new Float32Array((segY + 1) * (segA + 1) * 3);
      const colArr = new Float32Array((segY + 1) * (segA + 1) * 3);
      const idxArr = [];
      for (let iy = 0; iy < segY; iy++) {
        for (let ia = 0; ia < segA; ia++) {
          const a = iy * (segA + 1) + ia;
          const b = a + 1;
          const c = a + (segA + 1);
          const d = c + 1;
          idxArr.push(a, c, b, b, c, d);
        }
      }
      geoG.setAttribute('position', new T.BufferAttribute(posArr, 3));
      geoG.setAttribute('color', new T.BufferAttribute(colArr, 3));
      geoG.setIndex(idxArr);
      const gearMat = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.48, roughness: 0.32, side: T.DoubleSide });
      const gearMesh = new T.Mesh(geoG, gearMat);
      gearMesh.position.set(gx, blankBotY, 0);
      CAD.tag(gearMesh, 'blank');
      root.add(gearMesh);

      // Dynamic watertight top/bottom triangle-fan caps tracking exact outer involute perimeter (zero hollow gap!)
      const topCapGeo = new T.BufferGeometry();
      const topCapPos = new Float32Array((segA + 2) * 3);
      const topCapIdx = [];
      const botCapGeo = new T.BufferGeometry();
      const botCapPos = new Float32Array((segA + 2) * 3);
      const botCapIdx = [];
      for (let ia = 0; ia < segA; ia++) {
        topCapIdx.push(0, ia + 2, ia + 1);
        botCapIdx.push(0, ia + 1, ia + 2);
      }
      topCapGeo.setAttribute('position', new T.BufferAttribute(topCapPos, 3));
      topCapGeo.setIndex(topCapIdx);
      botCapGeo.setAttribute('position', new T.BufferAttribute(botCapPos, 3));
      botCapGeo.setIndex(botCapIdx);
      const topCap = new T.Mesh(topCapGeo, dynMat(CAD.ROLE_COLORS.machined, { metalness: 0.58, roughness: 0.28 }));
      const botCap = new T.Mesh(botCapGeo, dynMat(CAD.ROLE_COLORS.stock, { metalness: 0.65, roughness: 0.30 }));
      gearMesh.add(botCap, topCap);

      function syncGearCaps() {
        topCapPos[0] = 0; topCapPos[1] = fw; topCapPos[2] = 0;
        botCapPos[0] = 0; botCapPos[1] = 0; botCapPos[2] = 0;
        const topRow = segY * (segA + 1);
        for (let ia = 0; ia <= segA; ia++) {
          const ti = (topRow + ia) * 3;
          const bi = ia * 3;
          const ci = (ia + 1) * 3;
          topCapPos[ci] = posArr[ti]; topCapPos[ci + 1] = fw; topCapPos[ci + 2] = posArr[ti + 2];
          botCapPos[ci] = posArr[bi]; botCapPos[ci + 1] = 0; botCapPos[ci + 2] = posArr[bi + 2];
        }
        topCapGeo.attributes.position.needsUpdate = true;
        botCapGeo.attributes.position.needsUpdate = true;
        topCapGeo.computeVertexNormals();
        botCapGeo.computeVertexNormals();
      }

      // Column on right supporting cutter vertical slide
      const col = makeColumnToFloor(2.18, 0, deckY, 2.35, 0.72, 1.35, 'die', 'column');
      const slide = new T.Group();
      const slideArm = CAD.box(1.35, 0.36, 0.56, 'die', { bevel: 0.02, partId: 'column' });
      slideArm.position.set(0.75, 0, 0);
      slide.add(slideArm);

      // Hob cutter (tilted by lead angle λ!) vs Form disc cutter
      const cutterX = gx + rR + 0.44;
      const leadDeg = 12;
      const hobTilt = new T.Group();
      const hobSpin = new T.Group();
      CAD.tag(hobSpin, 'hob');
      if (!isForm) {
        const hobLen = 1.55;
        const hobPitch = Math.PI * mod * 0.96;
        const hobR = 0.48;
        const hThread = CAD.helicalThread({
          radius: hobR,
          pitch: hobPitch,
          length: hobLen,
          depth: mod * 1.45,
          progressCut: 1,
          passDepthFrac: 1,
          segX: 80,
          segA: 24,
          mat: 'tool',
          cutMat: 'brass',
          partId: 'hob'
        });
        // Add vertical axial gashes (cutting flutes) to visually look like a real hob!
        for (let g = 0; g < 6; g++) {
          const a = (g * TAU) / 6;
          const flute = CAD.box(hobLen * 1.02, 0.09, 0.14, 'dark', { edges: false });
          flute.position.set(0, (hobR - 0.05) * Math.cos(a), (hobR - 0.05) * Math.sin(a));
          flute.rotation.x = a;
          hobSpin.add(flute);
        }
        const hShaft = CAD.cyl(0.18, 0.18, hobLen + 0.65, 'steelLight', { axis: 'x', partId: 'hob' });
        hobSpin.add(hThread, hShaft);
        hobTilt.add(hobSpin);
        hobTilt.rotation.y = Math.PI / 2; // axis along Z tangent to gear blank!
        hobTilt.rotation.x = leadDeg * DEG; // tilted by hob lead angle λ!
      } else {
        // CAD.spurOrHelicalGear has its axis along Z, as does the shaft.
        const discWheel = CAD.spurOrHelicalGear({
          teeth: 12,
          module: 0.095,
          faceWidth: mod * 1.25,
          boreRadius: 0.18,
          mat: 'tool',
          hubMat: 'brass',
          partId: 'hob'
        });
        const fShaft = CAD.cyl(0.17, 0.17, 1.35, 'steelLight', { axis: 'z', partId: 'hob' });
        hobSpin.add(discWheel, fShaft);
        hobTilt.add(hobSpin);
      }
      slide.add(hobTilt);
      slide.position.set(cutterX, blankTopY + 0.2, 0);
      root.add(col, slide);

      // Indexing lock pin (active visually in Form cutter mode)
      const pinGrp = new T.Group();
      const pinSup = makeColumnToFloor(gx - rO - 0.52, 0, deckY, deckY + 0.72, 0.28, 0.28, 'die', 'indexPin');
      const pinRod = CAD.cyl(0.06, 0.06, 0.48, 'danger', { axis: 'x', partId: 'indexPin' });
      pinRod.position.set(gx - rO - 0.28, deckY + 0.58, 0);
      pinGrp.add(pinSup, pinRod);
      pinGrp.visible = isForm;
      root.add(pinGrp);

      // Rotation sync indicator arc above blank
      const syncArc = CAD.arcArrow3D([gx, blankTopY + 0.48, 0], 'y', rO * 0.72, 0, Math.PI * 1.4, 0x2dd4bf, { tubeR: 0.03 });
      root.add(syncArc);

      const baseC = new T.Color(CAD.ROLE_COLORS.stock);
      const cutC = new T.Color(CAD.ROLE_COLORS.machined);
      const rootC = new T.Color(CAD.ROLE_COLORS.mintDark);
      const hotC = new T.Color(CAD.ROLE_COLORS.hot);
      const tmpC = new T.Color();

      function update(state) {
        const p = CAD.clamp(state.p, 0, 1);
        const feedRate = num(state.params.feedRate, 1.0);

        if (!isForm) {
          // === CONTINUOUS MULTI-REVOLUTION GEAR HOBBING ===
          // Fixed travel, so larger feed per revolution needs fewer blank revolutions.
          const totalRevs = 3.3 / feedRate;
          const gearAngle = p * totalRevs * TAU;
          const hobAngle = gearAngle * Z; // EXACT N:1 kinematic ratio!
          gearMesh.rotation.y = gearAngle;
          rotTable.rotation.y = gearAngle;
          syncArc.rotation.y = gearAngle;
          hobSpin.rotation.x = hobAngle;

          // Hob axial feed descending across full face width (starts just above blank top, finishes past bottom)
          const hobY = CAD.lerp(blankTopY + 0.32, blankBotY - 0.28, p);
          slide.position.set(cutterX, hobY, 0);
          slideArm.position.x = (2.18 - cutterX) * 0.52;

          // Every tooth around ALL 360° progressively deepens where hob has swept!
          const hobLocalY = hobY - blankBotY;
          for (let iy = 0; iy <= segY; iy++) {
            const y = (iy / segY) * fw;
            // Full-circumference axial depth fraction: 1 above hob, smooth ramp at hob zone, 0 below hob
            const sweepFrac = CAD.smooth(y, hobLocalY - 0.26, hobLocalY + 0.22);
            const activeGlow = Math.exp(-Math.pow((y - hobLocalY) / 0.16, 2)) * (hobLocalY > -0.15 && hobLocalY < fw + 0.18 ? 1 : 0);

            for (let ia = 0; ia <= segA; ia++) {
              const th = (ia / segA) * TAU;
              const rInv = sampleInvoluteRadius(th, Z, rP, rB, rO, rR);
              const r = CAD.lerp(rO, rInv, sweepFrac);
              const idx = iy * (segA + 1) + ia;
              posArr[idx * 3] = r * Math.cos(th);
              posArr[idx * 3 + 1] = y;
              posArr[idx * 3 + 2] = r * Math.sin(th);

              const depthRatio = CAD.clamp((rO - r) / Math.max(0.01, rO - rR));
              tmpC.copy(baseC);
              if (sweepFrac > 0.04) {
                tmpC.lerp(cutC, CAD.clamp(sweepFrac * 0.78 + depthRatio * 0.22));
                tmpC.lerp(rootC, depthRatio * 0.52 * sweepFrac);
              }
              if (activeGlow > 0.12 && depthRatio > 0.08) {
                tmpC.lerp(hotC, activeGlow * 0.65);
              }
              colArr[idx * 3] = tmpC.r;
              colArr[idx * 3 + 1] = tmpC.g;
              colArr[idx * 3 + 2] = tmpC.b;
            }
          }
          geoG.attributes.position.needsUpdate = true;
          geoG.attributes.color.needsUpdate = true;
          geoG.computeVertexNormals();
          syncGearCaps();
        } else {
          // === DISCRETE FORM-CUTTER INDEXING (1 tooth slot → retract → exact 360°/Z rotation) ===
          const {k: slotIdx, u, turn} = formCycle(p);
          const sector = TAU / Z;

          let gearAngle, retractX = 0, cutterY, locked = true;
          if (u < 0.56) {
            // Cutting pass vertically DOWN across one slot (gear LOCKED!)
            const v = u / 0.56;
            gearAngle = (slotIdx + 0.5) * sector;
            cutterY = CAD.lerp(blankTopY + 0.35, blankBotY - 0.35, v);
            retractX = 0;
          } else if (u < 0.76) {
            // Rapid radial retract & return up
            locked = false;
            const v = (u - 0.56) / 0.20;
            gearAngle = (slotIdx + 0.5) * sector;
            retractX = CAD.smooth(v, 0, .2) * .52;
            cutterY = CAD.lerp(blankBotY - 0.35, blankTopY + 0.35, v);
          } else {
            // Discrete exact indexing rotation by 360°/Z!
            locked = false;
            gearAngle = (turn + 0.5) * sector;
            retractX = .52 * (1 - CAD.smooth(u, .94, 1));
            cutterY = blankTopY + 0.35;
          }

          gearMesh.rotation.y = gearAngle;
          rotTable.rotation.y = gearAngle;
          syncArc.rotation.y = gearAngle;
          pinRod.position.x = gx - rO - (locked ? 0.18 : 0.44);
          const formCutterX = gx + rR + 0.60;
          slide.position.set(formCutterX + retractX, cutterY, 0);
          slideArm.position.x = (2.18 - (formCutterX + retractX)) * 0.52;
          hobSpin.rotation.z = -p * 18 * TAU;

          // Only the already-indexed slots are cut! Active slot grows top→bottom
          const hobLocalY = cutterY - blankBotY;
          for (let iy = 0; iy <= segY; iy++) {
            const y = (iy / segY) * fw;
            for (let ia = 0; ia <= segA; ia++) {
              const th = (ia / segA) * TAU;
              // With gearMesh.rotation.y = +gearAngle, local angle th maps to world angle th - gearAngle.
              // Setting gearAngle = (slotIdx + 0.5) * sector brings space kNorm === slotIdx right to +X!
              let slotFrac = 0;
              const kNorm = ((Math.round((th - sector * 0.5) / sector) % Z) + Z) % Z;
              if (kNorm < slotIdx) {
                slotFrac = 1;
              } else if (kNorm === slotIdx) {
                slotFrac = u < 0.56 ? CAD.smooth(y, hobLocalY - 0.18, hobLocalY + 0.15) : 1;
              }
              const rInv = sampleInvoluteRadius(th, Z, rP, rB, rO, rR);
              const r = CAD.lerp(rO, rInv, slotFrac);
              const idx = iy * (segA + 1) + ia;
              posArr[idx * 3] = r * Math.cos(th);
              posArr[idx * 3 + 1] = y;
              posArr[idx * 3 + 2] = r * Math.sin(th);

              const depthRatio = CAD.clamp((rO - r) / Math.max(0.01, rO - rR));
              tmpC.copy(baseC);
              if (slotFrac > 0.05) {
                tmpC.lerp(cutC, CAD.clamp(slotFrac * 0.75 + depthRatio * 0.25));
                tmpC.lerp(rootC, depthRatio * 0.5 * slotFrac);
              }
              colArr[idx * 3] = tmpC.r;
              colArr[idx * 3 + 1] = tmpC.g;
              colArr[idx * 3 + 2] = tmpC.b;
            }
          }
          geoG.attributes.position.needsUpdate = true;
          geoG.attributes.color.needsUpdate = true;
          geoG.computeVertexNormals();
          syncGearCaps();
        }
      }

      function anchors() {
        return {
          table: [gx - 0.85, deckY + 0.18, -0.82],
          blank: [gx - 0.25, blankBotY + fw * 0.58, -rP],
          hob: [slide.position.x + 0.05, slide.position.y + 0.35, 0.55],
          column: [2.15, deckY + 1.45, 0.45],
          indexPin: [gx - rO - 0.35, deckY + 0.65, 0.2]
        };
      }

      return { root, update, anchors };
    },
    readout(state) {
      const Z = Math.max(10, Math.min(18, Math.round(num(state.params.teeth, 14))));
      const isForm = state.variantId === 'form';
      const cycle = formCycle(state.p);
      return isForm ? [
        ['기어 잇수 Z', Z+'개'], ['완료한 홈', cycle.count+' / '+FORM_SLOTS+'개 시연'],
        ['분할각 360°/Z', (360/Z).toFixed(1)+'°'], ['현재 동작', cycle.mode]
      ] : [
        ['기어 잇수 Z', Z+'개'], ['회전비 (호브:기어)', Z+' : 1 (연속 동기)'],
        ['소재 총회전수', (3.3 / num(state.params.feedRate,1)).toFixed(2)+'회'],
        ['가공 원리', '인볼류트 포락 창성']
      ];
    },
    render2D(state) {
      const Z = Math.max(10, Math.min(18, Math.round(num(state.params.teeth, 14))));
      const isForm = state.variantId === 'form';
      let svg = '';
      if (isForm) {
        const cycle = formCycle(state.p);
        const angle = 360 / Z;
        const pts = Array.from({length:181}, (_,i)=>[56+310*i/180,196-126*formCycle(i/180).turn/FORM_SLOTS]);
        svg += S.axes({x:56,y:70,w:310,h:126,xLabel:'진행률',yLabel:'초기 정렬에서 회전한 각도',
          xTicks:[[0,'0%'],[.5,'50%'],[1,'100%']],
          yTicks:[0,2,4,6].map(i=>[i/6,(i*angle).toFixed(1)+'°'])});
        svg += S.polyline(pts, '#f59e0b', 2.5);
        svg += '<circle cx="'+(56+310*state.p)+'" cy="'+(196-126*cycle.turn/FORM_SLOTS)+'" r="5" fill="#2dd4bf"/>';
        svg += S.badge(210,250,'한 칸 = 360° / '+Z+' = '+angle.toFixed(1)+'°   ·   시연 범위 6홈', '#e2effa');
        return S.wrap(svg,'총형커터 · 분할 회전', cycle.mode+'  ·  '+ cycle.count +'홈 완료');
      }
      // Left: Rack straight-flank envelope generating involute tooth
      svg += S.badge(110, 48, '인볼류트 랙 직선 날 포락 창성', '#e2effa', 'middle');
      const gx = 110, gy = 166, gr = 48;
      svg += `<circle cx="${gx}" cy="${gy}" r="${gr}" fill="rgba(45,212,191,0.12)" stroke="#2dd4bf" stroke-width="1.4" stroke-dasharray="4 3"/>`;
      // Pitch line & rolling rack
      const py = gy - gr;
      svg += `<line x1="28" y1="${py}" x2="192" y2="${py}" stroke="#38bdf8" stroke-width="1.3" stroke-dasharray="5 3"/>`;
      const rack = [[44, py - 24], [64, py - 24], [74, py + 12], [90, py + 12], [100, py - 24], [120, py - 24], [130, py + 12], [146, py + 12], [156, py - 24], [176, py - 24]];
      svg += S.polyline(rack, '#f59e0b', 2.2);
      svg += S.arrow(52, py - 36, 118, py - 36, '#f59e0b', 1.8, '랙 병진 v', [0, -6]);
      svg += S.arcArrow(gx, gy, gr - 12, 30, 140, '#2dd4bf', 'ω');
      svg += S.badge(110, 232, '압력각 20° 직선 날 하나로', '#cbd5e1', 'middle');
      svg += S.badge(110, 249, '모든 잇수 Z 인볼류트 창성 가능', '#2dd4bf', 'middle');

      // Right: Continuous linear phase (Hob) vs Step indexing (Form)
      svg += `<line x1="210" y1="40" x2="210" y2="254" stroke="#1f3448" stroke-width="1"/>`;
      const revs = 3.3 / num(state.params.feedRate,1);
      svg += S.axes({
        x: 252, y: 76, w: 138, h: 112,
        xLabel: '진행률', yLabel: '기어 회전수',
        xTicks: [[0, '0%'], [1, '100%']],
        yTicks: [[0, '0'], [1, revs.toFixed(2)]]
      });
      svg += S.polyline([[252,188],[390,76]],'#2dd4bf',2.6);
      svg += '<circle cx="'+(252+138*state.p)+'" cy="'+(188-112*state.p)+'" r="5" fill="#f59e0b"/>';
      svg += S.badge(316,232,'호브 '+Z+'회전 ↔ 소재 1회전','#e2effa');
      svg += S.badge(316,249,'한 줄 호브의 연속 동기 회전','#2dd4bf');

      return S.wrap(svg, '인볼류트 포락 창성 · 회전비 비교', `Z = ${Z}, ${Z}:1`);
    },
    info: {
      mechanism: '호빙(hobbing)은 리드각 λ만큼 기울인 1줄 웜형 호브와 기어 소재를 정확히 Z:1로 연속 동기 회전시키면서, 호브를 축방향으로 천천히 내려 전 둘레 치폭을 동시에 포락 창성합니다. 직선 날(랙 치형) 하나만 있으면 같은 모듈의 모든 잇수를 깎을 수 있습니다. 반면 총형커터(form cutter)는 한 홈을 깎고 후퇴한 뒤 360°/Z만큼 분할 정지해 다음 홈을 가공합니다.',
      pitfall: '기어가 딱 한 바퀴만 돌면서 반원 치형만 완성되는 것이 아닙니다. 실제로는 호브가 위에서 아래로 치폭을 천천히 내려오는 동안 기어가 여러 바퀴 연속 회전하며 전 둘레 모든 치가 점진적으로 깊어집니다.',
      checkQ: '모듈 m = 3 mm 기어에서 잇수가 18잇수에서 36잇수로 바뀌면 총형커터와 호브 중 공구 교체가 필요한 쪽은 어느 것입니까?',
      checkA: '인볼류트 치형의 곡률은 잇수에 따라 달라지므로 총형커터는 잇수 범위에 맞는 다른 번호의 커터로 교체해야 하지만, 호브는 같은 모듈이라면 동일 공구로 창성할 수 있습니다.',
      assumptions: '한 줄 호브와 직선 스퍼기어 기준입니다. 치형과 경사각은 개념도이며, 총형커터는 여섯 홈만 시연합니다. 호브는 가공 거리와 재생 시간을 고정하고 회전당 이송량에 맞춰 총회전수를 조절합니다.',
      refs: [
        ['Wikipedia · Hobbing', 'https://en.wikipedia.org/wiki/Hobbing'],
        ['Gleason · Gear Hobbing Fundamentals', 'https://www.gleason.com']
      ]
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const isForm = state.variantId === 'form' || state.variantIndex === 1;
      const Z = Math.max(10, Math.min(18, Math.round(num(state.params?.teeth, 14))));
      if (isForm) {
        const fc = formCycle(p);
        const pitchDeg = (360 / Z).toFixed(1);
        const mod = 1.70 / Z, rR = 0.85 - 1.25 * mod, gx = -0.55, deck = -1.97, blankBotY = -0.28, fw = 1.05;
        const cX = gx + rR + 0.64;
        const cY = blankBotY + fw + 0.70 - (fw + 1.4) * (CAD.smooth(fc.u, 0, 0.56) - CAD.smooth(fc.u, 0.60, 0.715));
        const rotF = (x, y, z) => {
          const cs = Math.cos(-2.20), sn = Math.sin(-2.20);
          return [x * cs + z * sn, y, -x * sn + z * cs];
        };
        if (fc.u < 0.56) return [
          { kind: 'vector', from: rotF(cX, Math.max(0.25, cY + 0.45), -0.15), to: rotF(cX, Math.max(-0.55, cY - 0.35), -0.15), label: '1홈 수직 절삭', color: '#38bdf8' },
          { kind: 'pin', at: rotF(gx - 1.34, deck + 0.15, 0), label: '분할 핀 잠금', color: '#ef4444' }
        ];
        if (fc.u < 0.76) return [
          { kind: 'vector', from: rotF(cX, cY, 0), to: rotF(cX + 0.56, Math.min(1.4, cY + 0.65), 0), label: '후퇴 및 복귀', color: '#f59e0b' },
          { kind: 'datum', baseFrom: rotF(gx, blankBotY, 0), baseTo: rotF(gx, blankBotY + fw + 0.35, 0), label: '분할 테이블 축', color: '#2dd4bf' }
        ];
        return [
          { kind: 'dim', from: rotF(gx, blankBotY + fw + 0.18, -0.55), to: rotF(gx + 0.65, blankBotY + fw + 0.18, 0.35), offset: 24, label: `분할각 ${pitchDeg}°`, color: '#2dd4bf' },
          { kind: 'pin', at: rotF(gx - 1.52, deck + 0.15, 0), label: '핀 해제·회전', color: '#f59e0b' }
        ];
      }
      const u = CAD.clamp(p / 0.91, 0, 1);
      const hobY = CAD.lerp(1.0, -0.4, u);
      if (p < 0.26) return [
        { kind: 'datum', baseFrom: [0, -0.65, 0], baseTo: [0, 1.15, 0], label: `동기비 ${Z}:1`, color: '#2dd4bf' },
        { kind: 'vector', from: [1.76, hobY + 0.45, 0.45], to: [1.76, hobY - 0.35, 0.45], label: '호브 접근 이송', color: '#38bdf8' }
      ];
      if (p < 0.91) return [
        { kind: 'vector', from: [1.76, hobY + 0.35, 0.48], to: [1.76, hobY - 0.45, 0.48], label: '치폭 관통 이송', color: '#f59e0b' },
        { kind: 'dim', from: [0, -0.40, 0.85], to: [0, 0.40, 0.85], offset: -26, label: `연속 창성 Z=${Z}`, color: '#2dd4bf' }
      ];
      return [
        { kind: 'vector', from: [1.76, -0.4, 0.45], to: [2.47, -0.4, 0.45], label: '반경 방향 후퇴', color: '#2dd4bf' },
        { kind: 'datum', baseFrom: [-1.2, 0.40, 0], baseTo: [1.2, 0.40, 0], label: '전 둘레 창성 완료', color: '#38bdf8' }
      ];
    }
  });

  /* =========================================================================
   * 8. grinding-centerless-honing (HIGH oblique view so regulating wheel never hides work!)
   * ========================================================================= */
  window.registerScene({
    id: 'grinding-centerless-honing',
    title: '센터리스 연삭 이송각과 실린더 호닝 교차 무늬',
    enTitle: 'Centerless Through-Feed Grinding & Cylinder Honing Cross-Hatch',
    pillar: '제조·가공',
    courses: ['기계공작법'],
    unit: '26장 · 연삭과 다듬질',
    question: '센터 없이 원통이 회전하며 직진 이송되는 힘과 실린더 벽의 교차각 무늬는 어떻게 만들어질까요?',
    thumbAt: 0.52,
    camera: { pos: [4.2, 4.4, 6.2], target: [0.0, -0.35, 0.0], fov: 35, span: 5.8 },
    hasCutaway:true,defaultCutaway:true,
    period: 12,
    rebuildOnParam: true,
    variants: [
      { id: 'centerless', hasCutaway:false,hiddenParams:['strokeRatio'],label: '센터리스 관통이송 연삭(α 경사 조정숫돌)', presetParams: { alpha: 4, strokeRatio: 1.0 } },
      { id: 'honing', hiddenParams:['alpha'],label: '실린더 호닝(회전+왕복 교차각)', presetParams: { alpha: 4, strokeRatio: 1.0 } }
    ],
    params: [
      { key: 'alpha', label: '조정숫돌 경사각 α', min: 1, max: 7, step: 0.5, default: 4, unit: '°' },
      {key:'strokeRatio',label:'호닝 속도비 (왕복/원주)',min:.4,max:1.6,step:.1,default:1,unit:'×'}
    ],
    stages: [
      {at:0,title:'접촉',desc:s=>s.variantIndex?'호닝 헤드의 숫돌이 실린더 안쪽 벽에 닿습니다.':'받침날 위 원봉이 연삭숫돌과 조정숫돌 사이에 놓입니다.'},
      {at:.29,title:'회전',desc:s=>s.variantIndex?'벽을 누르며 돌고 동시에 위로 올라갑니다.':'두 숫돌이 같은 방향으로 돌면 그 사이의 원봉은 반대로 돕니다.'},
      {at:.51,title:'이송',desc:s=>s.variantIndex?'회전 방향을 유지한 채 아래로 움직입니다.':'조정숫돌의 기울기가 원봉을 축 방향으로 보냅니다.'},
      {at:.84,title:'결과',desc:s=>s.variantIndex?'올라갈 때와 내려갈 때 남긴 선이 서로 교차합니다.':'기울기가 클수록 같은 시간에 축 방향으로 더 멀리 갑니다.'}
    ],
    parts: [
      { id: 'gWheel', name: '연삭숫돌', role: '고속 회전으로 원통 외경을 정밀 제거하는 주 숫돌' },
      { id: 'rWheel', name: '조정숫돌(α 경사)', role: '저속 마찰 구동 및 sin α 축방향 관통이송력 부여' },
      { id: 'blade', name: '경사 받침날', role: '공작물을 중심선 위로 편심 지지해 진원도를 보정' },
      { id: 'work', name: '공작물 / 실린더 라이너', role: '연삭 통과 원통 또는 교차 무늬가 남는 실린더 내벽' },
      { id: 'hone', name: '호닝 헤드·스톤', role: '회전+왕복으로 내경에 윤활 교차 무늬를 가공하는 공구' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isHoning = ctx.variantId === 'honing';
      const alpha = num(ctx.params.alpha, 4);
      const strokeRatio = num(ctx.params.strokeRatio, 1.0);

      const bed=addGroundedBase(root,6.4,3.6,.3,-1.78,isHoning?null:'blade');
      const deckY = bed.topY;

      // === Variant 0: Centerless grinding (high oblique clear sightline!) ===
      const clGrp = new T.Group();
      // Left: Large Grinding wheel
      const gwR = 1.48, gwY = deckY + 1.56;
      const gwX = .08-Math.sqrt((gwR+.44)**2-.28**2);
      const gwSup = makeColumnToFloor(gwX, -1.18, deckY + 0.002, gwY + 0.28, 0.58, 0.44, 'die', 'gWheel');
      const gw = CAD.cyl(gwR, gwR, 1.85, 'steelLight', { axis: 'z', radialSegs: 44, partId: 'gWheel' });
      gw.position.set(gwX,gwY,0);
      // Rear flanged bearing stub closing the 0.035 gap to gwSup (-0.96..-0.925) + front locknut cap (+0.925..+1.025)
      const gwHousing = CAD.cyl(0.42, 0.42, 0.035, 'die', { axis: 'z', radialSegs: 32, partId: 'gWheel' });
      gwHousing.position.set(gwX, gwY, -0.9425);
      const gwFrontCap = CAD.cyl(0.34, 0.34, 0.10, 'die', { axis: 'z', radialSegs: 28, partId: 'gWheel' });
      gwFrontCap.position.set(gwX, gwY, 0.975);
      clGrp.add(gwSup, gw, gwHousing, gwFrontCap);

      // Right: Smaller Regulating wheel, tilted by α around X axis! (placed slightly lower/right so work stays unobstructed!)
      const rwR = 0.92, rwY = deckY + 1.38;
      const rwX = .08+Math.sqrt((rwR+.44)**2-.46**2);
      const rwTilt = new T.Group();
      rwTilt.position.set(rwX,rwY,0);
      const rwSup = makeColumnToFloor(rwX, -1.26, deckY + 0.002, rwY + 0.24, 0.52, 0.44, 'die', 'rWheel');
      // Side swivel trunnion yoke ears bridging rwSup (z=-1.04) flush beside rwJournal (clear of tilt sweep)
      const rwTrunnion = new T.Group();
      for (const sx of [-1, 1]) {
        const ear = CAD.box(0.10, 0.28, 0.14, 'steelLight', { partId: 'rWheel' });
        ear.position.set(rwX + sx * 0.24, rwY, -0.97);
        rwTrunnion.add(ear);
      }
      const rwBody = CAD.cyl(rwR, rwR, 1.78, 'polymer', { axis: 'z', radialSegs: 40, partId: 'rWheel' });
      // Add clean circumferential traction ribs around the cylinder (local Y axis before axis:'z' rotation)
      const rwCore = new T.Group();
      rwCore.add(rwBody);
      const tick=CAD.box(.38,.045,.022,'steelLight',{edges:false,partId:'rWheel'});tick.position.set(.61,0,.902);rwCore.add(tick);
      const rwCap = CAD.cyl(rwR * 0.42, rwR * 0.42, 1.84, 'die', { axis: 'z', radialSegs: 28, partId: 'rWheel' });
      const rwJournal = CAD.cyl(0.18, 0.18, 0.12, 'steelLight', { axis: 'z', radialSegs: 20, partId: 'rWheel' });
      rwJournal.position.z = -0.98;
      rwCore.add(rwCap, rwJournal);
      rwTilt.add(rwCore);
      clGrp.add(rwSup, rwTrunnion, rwTilt);

      // Center inclined work-rest blade grounded cleanly
      const bladeH=gwY-deckY+.28-.44*Math.sqrt(1+.24**2);
      const blade=CAD.extrude([[-.18,0],[.18,0],[.18,bladeH+.0432],[-.18,bladeH-.0432]],1.92,'brass',{partId:'blade'});
      blade.position.set(0.08, deckY + 0.002, 0);
      clGrp.add(blade);

      // Workpiece raised slightly above wheel center line (center height offset h!)
      const workR = 0.44;
      const workY = gwY + 0.28;
      const workCyl=new T.Group();
      workCyl.add(CAD.cyl(workR,workR,2.12,'machined',{axis:'z',radialSegs:56,partId:'work'}));
      const ringA=CAD.cyl(workR+.005,workR+.005,.116,'hot',{axis:'z',radialSegs:56,edges:false,partId:'work'});
      ringA.userData.noCollision = true;
      ringA.position.z=.35;workCyl.add(ringA);
      const etch=CAD.box(.29,.028,.018,'steelLight',{edges:false,partId:'work'});etch.userData.noCollision=true;etch.position.set(.17,0,1.063);workCyl.add(etch);
      workCyl.position.set(.08,workY,0);clGrp.add(workCyl);

      // Through-feed & velocity arrows
      const arrFeed = CAD.arrow3D([0.08, workY + 0.68, -1.1], [0.08, workY + 0.68, 1.45], 0x2dd4bf, { shaftR: 0.04, headR: 0.11 });
      const arrVr = CAD.arrow3D([1.38, rwY + rwR + 0.12, -0.5], [1.38, rwY + rwR + 0.12, 0.65], 0xf59e0b, { shaftR: 0.036, headR: 0.10 });
      clGrp.add(arrFeed, arrVr);

      // === Variant 1: Cylinder honing with live cross-hatch helical lines ===
      const honGrp = new T.Group();
      const cylR = 1.08, cylH = 2.55;
      const linerBase = CAD.tubeHollow(cylR + 0.34, cylR - 0.02, 0.098, 'dark', {
        phiStart: Math.PI * 0.5, phiLength: ctx.cutaway ? Math.PI : TAU,
        cutMat: 'cutCap', partId: 'work'
      });
      linerBase.position.set(0, deckY + 0.05, 0);
      const linerOuter = CAD.tubeHollow(cylR + 0.24, cylR, cylH, 'die', {
          phiStart:Math.PI*.5,phiLength:ctx.cutaway?Math.PI:TAU,
        cutMat: 'cutCap',
        partId: 'work'
      });
      linerOuter.position.set(0, deckY + cylH / 2 + 0.1, 0);
      const honCol = makeColumnToFloor(0, -1.56, deckY + 0.002, deckY + 5.34, 0.56, 0.36, 'dark');
      const honHeadFrame = CAD.box(0.76, 0.24, 1.98, 'dark');
      honHeadFrame.position.set(0, deckY + 5.22, -0.75);
      const honQuill = CAD.cyl(0.16, 0.16, 1, 'steelLight', { radialSegs: 16 });
      honGrp.add(linerBase, linerOuter, honCol, honHeadFrame, honQuill);

      // Dynamic cross-hatch trail lines inside liner wall
      const hatchGroup = new T.Group();
      hatchGroup.position.copy(linerOuter.position);
      const nLines = 4;
      const pitchVis=TAU*cylR*strokeRatio;
      for (let k = 0; k < nLines; k++) {
        const a0 = (k * TAU) / nLines;
        for (const dir of [1, -1]) {
          const pts = [];
          const segs = 48;
          for (let i = 0; i <= segs; i++) {
            const u = i / segs;
            const y=-.83+1.66*u;
            const a=a0-(dir>0?y+.83:3.32-(y+.83))*TAU/pitchVis;
            pts.push(new T.Vector3((cylR - 0.015) * Math.cos(a), y, (cylR - 0.015) * Math.sin(a)));
          }
          const segments=[];
          for(let j=0;j<segs;j++){
            const a=pts[j],b=pts[j+1];
            if(!ctx.cutaway || (a.z<=0&&b.z<=0))segments.push(a,b);
            else if(a.z*b.z<0){
              const cross=a.clone().lerp(b,-a.z/(b.z-a.z));
              segments.push(a.z<0?a:cross,b.z<0?b:cross);
            }else segments.push(a,a);
          }
          const line=new T.LineSegments(new T.BufferGeometry().setFromPoints(segments),
            new T.LineBasicMaterial({color:dir>0?0x2dd4bf:0xf59e0b}));
          hatchGroup.add(line);
        }
      }
      honGrp.add(hatchGroup);

      // Rotating + reciprocating honing head
      const honeHead = new T.Group();
      CAD.tag(honeHead, 'hone');
      const hMandrel = CAD.cyl(0.20, 0.20, 3.2, 'steelLight', { partId: 'hone' });
      hMandrel.position.y = 1.1;
      const hBody = CAD.cyl(0.68, 0.68, 0.86, 'dark', { radialSegs: 24, partId: 'hone' });
      honeHead.add(hMandrel, hBody);
      for (let s = 0; s < 4; s++) {
        const a = (s * TAU) / 4;
        const arm = CAD.box(0.32, 0.14, 0.12, 'steelLight', { partId: 'hone' });
        arm.position.set(0.84 * Math.cos(a), 0, 0.84 * Math.sin(a));
        arm.rotation.y = -a;
        const stone = CAD.box(0.11, 0.78, 0.18, 'tool', { partId: 'hone' });
        stone.position.set((cylR - 0.06) * Math.cos(a), 0, (cylR - 0.06) * Math.sin(a));
        stone.rotation.y = -a;
        // Nonabrading bronze guide shoe between stones (bronze guide shoe)
        const ga = a + Math.PI / 4;
        const shoe = CAD.box(0.08, 0.62, 0.16, 'brass', { partId: 'hone' });
        shoe.position.set((cylR - 0.08) * Math.cos(ga), 0, (cylR - 0.08) * Math.sin(ga));
        shoe.rotation.y = -ga;
        const shoeArm = CAD.box(0.28, 0.10, 0.10, 'dark', { partId: 'hone' });
        shoeArm.position.set(0.82 * Math.cos(ga), 0, 0.82 * Math.sin(ga));
        shoeArm.rotation.y = -ga;
        honeHead.add(arm, stone, shoeArm, shoe);
      }
      honeHead.position.set(0, deckY + 1.35, 0);
      honGrp.add(honeHead);

      clGrp.visible = !isHoning;
      honGrp.visible = isHoning;
      root.add(clGrp, honGrp);

      function update(state) {
        const p = CAD.clamp(state.p, 0, 1);
        const aDeg = num(state.params.alpha, 4);
        const visTilt=aDeg*DEG;

        if (!isHoning) {
          rwTilt.rotation.x = visTilt;
          gw.quaternion.setFromAxisAngle(new T.Vector3(0,0,1),-p*18*TAU).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2));
          rwCore.rotation.z=-p*3.5*TAU;
          workCyl.rotation.z=p*3.5*TAU*rwR/workR*Math.cos(visTilt);
          const zTravel=-.96+p*1.92*Math.sin(visTilt)/Math.sin(7*DEG);
          workCyl.position.z = zTravel;
          setWorldArrow(arrFeed, [0.08, workY + 0.68, zTravel - 0.65], [0.08, workY + 0.68, zTravel + 1.05]);
          const sinA = Math.sin(visTilt);
          setWorldArrow(arrVr, [1.38, rwY + rwR + 0.14, 0], [1.38 + 0.65 * Math.cos(visTilt), rwY + rwR + 0.14, 0.95 * sinA + 0.45]);
        } else {
          // Reciprocating up/down + continuous rotation
          const travel=p<.5?p*2:2-p*2;
          honeHead.position.y=deckY+cylH/2+.1+CAD.lerp(-.83,.83,travel);
          honeHead.rotation.y=p*3.32/(cylR*strokeRatio);
          const hqBot=honeHead.position.y+2.702,hqH=Math.max(.08,(deckY+5.098)-hqBot);
          honQuill.scale.y=hqH;honQuill.position.set(0,hqBot+hqH*.5,0);
          hatchGroup.children.forEach((line,i)=>{
            const start=2*Math.floor(48*travel);
            line.geometry.setDrawRange(i%2?start:0,i%2?(p>=.5?96-start:0):2*Math.floor(48*Math.min(1,2*p)));
          });
        }
      }

      function anchors() {
        if (!isHoning) {
          return {
            gWheel: [-1.84, gwY + 1.05, 0.55],
            rWheel: [1.38, rwY + 0.75, 0.55],
            blade: [0.08, deckY + 0.92, 0.92],
            work: [0.08, workY + 0.25, workCyl.position.z + 0.35],

          };
        }
        return {
          work: [-0.95, deckY + 1.55, 0.55],
          hone: [0.65, honeHead.position.y + 0.2, 0.65],

        };
      }

      return { root, update, anchors };
    },
    readout(state) {
      const a = num(state.params.alpha, 4);
      const sr = num(state.params.strokeRatio, 1.0);
      const thetaCross = (2 * Math.atan(sr) * 180) / Math.PI;
      const vfRatio = Math.sin(a * DEG);
      return [
        ['조정숫돌 경사각 α', `${a.toFixed(1)}°`],
        ['관통이송 속도',(vfRatio*100).toFixed(1)+'% · 조정숫돌 원주속도'],
        ['호닝 속도비 (왕복/원주)',sr.toFixed(1)],
        ['호닝 교차각 θ', `${thetaCross.toFixed(1)}°`]
      ].slice(state.variantIndex?2:0,state.variantIndex?4:2);
    },
    render2D(state) {
      const a = num(state.params.alpha, 4);
      const sr = num(state.params.strokeRatio, 1.0);
      const theta = (2 * Math.atan(sr) * 180) / Math.PI;

      let svg = '';
      if(!state.variantIndex){
      svg += S.badge(110, 48, '센터리스 중심 편심 단면', '#e2effa', 'middle');
      const gy = 148;
      svg += `<circle cx="62" cy="${gy}" r="42" fill="rgba(203,213,225,0.16)" stroke="#cbd5e1" stroke-width="1.6"/>`;
      svg += `<circle cx="158" cy="${gy}" r="28" fill="rgba(167,139,250,0.20)" stroke="#a78bfa" stroke-width="1.6"/>`;
      svg += `<line x1="20" y1="${gy}" x2="194" y2="${gy}" stroke="#64748b" stroke-width="1" stroke-dasharray="4 3"/>`;
      // Workpiece lifted above centerline by h!
      const wx = 114, wy = gy - 18;
      svg += `<circle cx="${wx}" cy="${wy}" r="14" fill="rgba(45,212,191,0.28)" stroke="#2dd4bf" stroke-width="1.8"/>`;
      svg += S.polygon([[wx - 7, wy + 14], [wx + 7, wy + 10], [wx + 7, gy + 44], [wx - 7, gy + 44]], 'rgba(234,179,8,0.45)', '#eab308', 1.3);
      svg += S.dim(wx + 24, gy, wx + 24, wy, -6, 'h', '#f59e0b');
      svg+=S.badge(110,224,'이송 속도비 = '+(Math.sin(a*DEG)*100).toFixed(1)+'%','#38bdf8');
      svg += S.badge(110, 244, '편심 높이 h → 진원도 자동 보정', '#94a3b8', 'middle');

        svg+=S.arrow(256,163,351,163,'#2dd4bf',2);
        svg+=S.arrow(256,163,351,163-95*Math.tan(a*DEG),'#f59e0b',2);
        svg+=S.badge(305,105,'조정숫돌 경사각 '+a.toFixed(1)+'°','#e2effa');
        svg+=S.badge(305,224,'축 이송 속도비 = sin α','#cbd5e1');
        return S.wrap(svg,'센터리스 연삭 · 편심과 이송','α = '+a.toFixed(1)+'°');
      }
      const ox=128,oy=135,vcL=Math.min(144,74/sr),vaL=vcL*sr;
      svg+=S.arrow(ox,oy,ox+vcL,oy,'#38bdf8',2);
      svg+=S.arrow(ox+vcL,oy,ox+vcL,oy-vaL,'#f59e0b',2);
      svg+=S.arrow(ox,oy,ox+vcL,oy-vaL,'#2dd4bf',2.3);
      svg+=S.arrow(ox,oy,ox+vcL,oy+vaL,'#fb923c',2.3);
      svg+=S.arcArrow(ox,oy,36,-theta/2,theta/2,'#e2effa','');
      svg+=S.badge(ox-12,62,'상승 경로','#2dd4bf','end');
      svg+=S.badge(ox-12,213,'하강 경로','#fb923c','end');
      svg+=S.badge(305,109,'왕복 속도','#f59e0b','start');
      svg+=S.badge(305,139,'원주 속도','#38bdf8','start');
      svg+=S.badge(210,248,'교차각 θ = 2 arctan(왕복 속도 / 원주 속도)','#cbd5e1');
      return S.wrap(svg,'호닝 교차 무늬 · 속도 합성','θ = '+theta.toFixed(1)+'°');
    },
    info: {
      mechanism: '센터리스 연삭은 척이나 센터 없이 받침날 위에서 연삭숫돌(고속)과 조정숫돌(저속 마찰) 사이에 공작물을 끼워 연삭합니다. 조정숫돌을 경사각 α만큼 기울이면 속도 Vᵣ이 접선 회전 성분(cos α)과 축방향 관통이송 성분(v_f = Vᵣ sin α)으로 분해되어 공작물이 스스로 전진합니다. 실린더 호닝은 회전(v_c)과 왕복(v_a)을 합성해 벽면에 윤활 오일을 머금는 교차각 θ = 2 arctan(v_a/v_c) 무늬를 새깁니다.',
      pitfall: '센터리스에서 공작물 중심을 두 숫돌 중심선 높이(h = 0)에 정확히 두면 삼각·오각형 형태의 등폭 변형(lobing)이 생깁니다. 반드시 중심선보다 h만큼 높게 지지해야 진원도가 좋아집니다.',
      checkQ: '호닝 가공에서 왕복 속도 v_a와 원주 속도 v_c가 같다면(v_a/v_c = 1.0) 교차각 θ는 몇 도입니까?',
      checkA: 'θ = 2 arctan(1) = 2 × 45° = 90°입니다. 실제 엔진 실린더는 윤활유 보유와 마모 저감을 위해 약 40~60°(v_a/v_c ≈ 0.36~0.58)를 주로 사용합니다.',
      assumptions: '조정숫돌 경사각은 1~7°이고 조정숫돌과 소재 사이 미끄럼은 무시합니다. 호닝 교차각은 원주 방향을 기준으로 두 궤적이 이루는 각도입니다.',
      refs: [['Open University · Centreless grinding','https://www.open.edu/openlearn/science-maths-technology/engineering-technology/manupedia/centreless-grinding'],
        ['Wikipedia · Centerless Grinding', 'https://en.wikipedia.org/wiki/Centerless_grinding'],
        ['Wikipedia · Honing (Metalworking)', 'https://en.wikipedia.org/wiki/Honing_(metalworking)']
      ]
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const isHoning = state.variantId === 'honing' || state.variantIndex === 1;
      const aDeg = num(state.params?.alpha, 4);
      const sr = num(state.params?.strokeRatio, 1.0);
      const deckY = -1.78;
      if (!isHoning) {
        const gwY = deckY + 1.56, workY = gwY + 0.28;
        const zT = -0.96 + p * 1.92 * Math.sin(aDeg * DEG) / Math.sin(7 * DEG);
        if (p < 0.29) return [
          { kind: 'datum', baseFrom: [-1.8, gwY, 0.65], baseTo: [1.4, gwY, 0.65], basePt: [0.08, gwY, 0.65], currPt: [0.08, workY, 0.65], label: '편심 높이 h 지지', color: '#2dd4bf' },
          { kind: 'dim', from: [0.08, workY - 0.44, 0.95], to: [0.08, workY + 0.44, 0.95], offset: -22, label: '원봉 공작물', color: '#38bdf8' }
        ];
        if (p < 0.51) return [
          { kind: 'vector', from: [-1.2, gwY + 0.5, 0.95], to: [-0.85, gwY - 0.45, 0.95], label: '연삭숫돌 고속', color: '#f59e0b' },
          { kind: 'vector', from: [1.38, deckY + 1.38 + 0.92, 0.05], to: [1.85, deckY + 1.38 + 0.92, 0.85], label: `경사각 α=${aDeg.toFixed(1)}°`, color: '#a78bfa' }
        ];
        return [
          { kind: 'vector', from: [0.08, workY + 0.62, zT - 0.55], to: [0.08, workY + 0.62, zT + 0.95], label: '관통이송 sin α', color: '#2dd4bf' },
          { kind: 'datum', baseFrom: [0.08, deckY + 0.8, 0], baseTo: [0.08, workY, 0], label: '경사 받침날', color: '#eab308' }
        ];
      }
      const travel = p < 0.5 ? p * 2 : 2 - p * 2;
      const headY = deckY + 1.375 + CAD.lerp(-0.83, 0.83, travel);
      const theta = (2 * Math.atan(sr) * 180) / Math.PI;
      if (p < 0.29) return [
        { kind: 'datum', baseFrom: [0, deckY + 0.1, 0], baseTo: [0, deckY + 2.8, 0], label: '실린더 중심축', color: '#2dd4bf' },
        { kind: 'dim', from: [-1.08, headY, 0], to: [1.08, headY, 0], offset: 22, label: '호닝 스톤 확장', color: '#38bdf8' }
      ];
      return [
        { kind: 'vector', from: [0.85, headY - 0.35, 0.45], to: [0.85, headY + (p < 0.5 ? 0.65 : -0.65), 0.45], label: p < 0.5 ? '회전·상승 왕복' : '회전·하강 왕복', color: p < 0.5 ? '#2dd4bf' : '#f59e0b' },
        { kind: 'dim', from: [-0.95, deckY + 1.1, -0.4], to: [0.95, deckY + 1.8, -0.4], offset: 18, label: `교차각 θ=${theta.toFixed(1)}°`, color: '#fb923c' }
      ];
    }
  });
})();
