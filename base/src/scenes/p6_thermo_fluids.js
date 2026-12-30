/* Pillar 6: 유동·열·항공 — 6 interactive 3D engineering principle scenes */
(function () {
  'use strict';

  const T = window.THREE;
  const CAD = window.CAD;
  const S2 = window.SVG2D;
  const TAU = CAD.TAU;
  const clamp = CAD.clamp;
  const lerp = CAD.lerp;
  const smooth = CAD.smooth;

  const FLOOR_Y = -2.2;

  /* ------------------------------------------------------------
   * Shared helpers
   * ------------------------------------------------------------ */
  function dynMat(hex, opts) {
    return new T.MeshStandardMaterial(Object.assign({
      color: hex,
      metalness: 0.22,
      roughness: 0.36,
      side: T.DoubleSide
    }, opts || {}));
  }

  function makeStand(x, yCenter, rPipe, widthZ, partId) {
    const g = new T.Group();
    const topY = yCenter - rPipe;
    const h = Math.max(0.2, topY - FLOOR_Y - 0.14);
    const col = CAD.box(0.26, h, 0.34, 'die', { bevel: 0.02 });
    col.position.set(x, FLOOR_Y + 0.14 + h / 2, 0);
    const saddle = CAD.box(0.46, 0.16, Math.max(0.42, widthZ), 'stock', { bevel: 0.02 });
    saddle.position.set(x, topY - 0.04, 0);
    const base = CAD.box(0.84, 0.14, 1.35, 'dark', { bevel: 0.02 });
    base.position.set(x, FLOOR_Y + 0.07, 0);
    g.add(base, col, saddle);
    if (partId) CAD.tag(g, partId);
    return g;
  }

  function makeFlange(x, yCenter, rOuter, rInner, thick, bolts, halfCut, partId) {
    const g = new T.Group();
    const phiS = halfCut ? Math.PI * 0.5 : 0;
    const phiL = halfCut ? Math.PI : TAU;
    const ring = CAD.tubeHollow(rOuter, rInner, thick, 'stock', {
      segs: 36, phiStart: phiS, phiLength: phiL, axis: 'x', cutMat: 'cutCap'
    });
    ring.position.set(x, yCenter, 0);
    g.add(ring);
    const bR = (rOuter + rInner) * 0.54;
    const count = bolts || 8;
    for (let i = 0; i < count; i++) {
      const a = (i / count) * TAU + Math.PI / count;
      const bz = bR * Math.cos(a);
      if (halfCut && bz > 0.03) continue;
      const by = yCenter + bR * Math.sin(a);
      const bolt = CAD.cyl(0.045, 0.045, thick + 0.11, 'steelLight', { radialSegs: 6, axis: 'x' });
      bolt.position.set(x, by, bz);
      g.add(bolt);
    }
    if (partId) CAD.tag(g, partId);
    return g;
  }

  /* ------------------------------------------------------------
   * Compressible flow exact solvers (air gamma = 1.4)
   * ------------------------------------------------------------ */
  const GAMMA = 1.4;
  function areaMachRatio(M) {
    const m = Math.max(1e-4, M);
    const gp = GAMMA + 1;
    const gm = GAMMA - 1;
    return (1 / m) * Math.pow((2 / gp) * (1 + 0.5 * gm * m * m), gp / (2 * gm));
  }

  function solveMachFromArea(ar, supersonic) {
    const target = Math.max(1.0, ar);
    if (target <= 1.00001) return 1.0;
    let lo = supersonic ? 1.0 : 1e-4;
    let hi = supersonic ? 5.5 : 1.0;
    for (let i = 0; i < 42; i++) {
      const mid = 0.5 * (lo + hi);
      const f = areaMachRatio(mid) - target;
      if (supersonic) {
        if (f < 0) lo = mid; else hi = mid;
      } else {
        if (f > 0) lo = mid; else hi = mid;
      }
    }
    return 0.5 * (lo + hi);
  }

  function pOverP0(M) {
    return Math.pow(1 + 0.5 * (GAMMA - 1) * M * M, -GAMMA / (GAMMA - 1));
  }

  function shockM2(M1) {
    const m2 = M1 * M1;
    return Math.sqrt((1 + 0.5 * (GAMMA - 1) * m2) / (GAMMA * m2 - 0.5 * (GAMMA - 1)));
  }

  function shockP2OverP1(M1) {
    return 1 + (2 * GAMMA / (GAMMA + 1)) * (M1 * M1 - 1);
  }

  function shockP02OverP01(M1) {
    const m2 = M1 * M1;
    const gp = GAMMA + 1;
    const gm = GAMMA - 1;
    const t1 = Math.pow((gp * m2) / (gm * m2 + 2), GAMMA / gm);
    const t2 = Math.pow(gp / (2 * GAMMA * m2 - gm), 1 / gm);
    return t1 * t2;
  }

  /* ------------------------------------------------------------
   * Radiation view factor: two identical parallel coaxial rectangles
   * ------------------------------------------------------------ */
  function viewFactorParallelPlates(hw) {
    const r = Math.max(0.08, hw);
    const X = 1 / r;
    const Y = 1 / r;
    const X2 = X * X, Y2 = Y * Y;
    const sX = Math.sqrt(1 + X2);
    const sY = Math.sqrt(1 + Y2);
    const term1 = Math.log(Math.sqrt(((1 + X2) * (1 + Y2)) / (1 + X2 + Y2)));
    const term2 = X * sY * Math.atan(X / sY);
    const term3 = Y * sX * Math.atan(Y / sX);
    const term4 = -X * Math.atan(X) - Y * Math.atan(Y);
    return clamp((2 / (Math.PI * X * Y)) * (term1 + term2 + term3 + term4), 0, 1);
  }

  /* ============================================================
   * SCENE 1: venturi-egl-cavitation
   * ============================================================ */
  function venturiRadiusM(u) {
    // Physical inner radius [m], D1 = D3 = 0.10 m, D2 = 0.055 m
    const r1 = 0.05, r2 = 0.0275;
    if (u <= 0.18) return r1;
    if (u <= 0.44) {
      const s = smooth(u, 0.18, 0.44);
      return lerp(r1, r2, s);
    }
    if (u <= 0.50) return r2;
    if (u <= 0.86) {
      const s = smooth(u, 0.50, 0.86);
      return lerp(r2, r1, s);
    }
    return r1;
  }

  function venturiPhysics(params) {
    const flow = clamp(params.flow !== undefined ? params.flow : 0.85, 0.4, 1.4);
    const lossK = clamp(params.loss !== undefined ? params.loss : 0.14, 0, 0.35);
    const rho = 998;
    const g = 9.81;
    const H0 = 9.0;        // Absolute inlet EGL head [m of water] (~88.1 kPa abs)
    const hv = 0.24;       // Vapor pressure head at 20°C [m] (~2.34 kPa abs)
    const Q0 = 0.025;      // Reference flow [m^3/s]
    const Q = Q0 * flow;

    const A1 = Math.PI * 0.05 * 0.05;
    const A2 = Math.PI * 0.0275 * 0.0275;
    const V1 = Q / A1;
    const V2 = Q / A2;
    const v2Head = (V2 * V2) / (2 * g);

    function evalAt(u) {
      const r = venturiRadiusM(u);
      const A = Math.PI * r * r;
      const V = Q / A;
      const velH = (V * V) / (2 * g);
      // Cumulative friction + diffuser expansion loss scaled by lossK
      const convF = clamp(u / 0.47, 0, 1) * 0.20;
      const diffF = u > 0.47 ? smooth(u, 0.47, 0.96) * 0.80 : 0;
      const hL = lossK * v2Head * (convF + diffF);
      const egl = H0 - hL;
      const hglRaw = egl - velH;
      const cav = hglRaw <= hv;
      const hgl = Math.max(hv, hglRaw);
      return { u, r, V, velH, hL, egl, hgl, hglRaw, cav };
    }

    const p1 = evalAt(0.10);
    const p2 = evalAt(0.50);
    const p3 = evalAt(0.92);
    const cavNum = (p2.hglRaw - hv) / Math.max(1e-4, v2Head);
    return {
      flow, lossK, rho, g, H0, hv, Q,
      p1, p2, p3, isCav: p2.hglRaw <= hv, cavNum, evalAt
    };
  }
  // Invert elapsed travel time, not axial position. A point crosses an equal
  // distance in less time where local speed rises. Normalise one transit to 1.
  function transitMap(speed, n = 192) {
    const t = new Float64Array(n + 1);
    for (let i=0; i<n; i++) t[i+1]=t[i]+1/(n*Math.max(.001,speed((i+.5)/n)));
    const at = p => {
      const elapsed = clamp(p, 0, 1)*t[n];
      let a=0, b=n;
      while(b-a>1) { const m=(a+b)>>1; if(t[m]<=elapsed)a=m;else b=m; }
      return (a + (elapsed-t[a])/(t[b]-t[a])) / n;
    };
    at.duration = t[n];
    return at;
  }
  const venturiPath = transitMap(u => (.05/venturiRadiusM(u))**2, 768);

  window.registerScene({
    id: 'venturi-egl-cavitation',
    title: '벤투리관 EGL/HGL 수두선과 캐비테이션',
    enTitle: 'Venturi EGL / HGL & Cavitation',
    pillar: '유동·열·항공',
    courses: ['유체역학'],
    unit: '5·8장 · 에너지선·캐비테이션',
    question: '유량이 커질 때 벤투리 목에서 압력 수두가 증기압 아래로 떨어지면 어떤 일이 일어날까요?',
    thumbAt: 0.42,
    camera: { pos: [3.2, 2.2, 7.6], target: [0, 0.2, 0], fov: 36, span: 6.4 },
    hasCutaway:true, defaultCutaway:true, thumbCutaway:true,
    period: 8,
    variants: [
      { id: 'normal', initialExample:true, label: '정상 유동(압력 회복·손실)', presetParams: { flow: 0.85, loss: 0.14 } },
      { id: 'cavitation', initialExample:true, label: '고유량 캐비테이션(P < Pᵥ 기포)', presetParams: { flow: 1.28, loss: 0.22 } }
    ],
    params: [
      { key: 'flow', label: '유량 계수 Q/Q₀', min: 0.4, max: 1.4, step: 0.02, default: 0.85, unit: '×' },
      { key: 'loss', label: '마찰·확대 손실', min: 0.0, max: 0.35, step: 0.01, default: 0.14, unit: 'K_L' }
    ],
    stages: [
      { at:0, title:'입구', desc:'금빛 입자를 따라가세요. 파란 선은 각 지점의 정압 수두입니다.' },
      { at:.248, title:'수축부', desc:'같은 유량이 좁은 통로를 지나면서 입자가 빨라지고 정압이 낮아집니다.' },
      { at:.434, title:'목', desc:s=>venturiPhysics(s.params).isCav?'목의 압력이 증기압에 닿아 증기 기포가 생깁니다.':'목에서 압력이 낮아져도 증기압보다 높으면 기포가 생기지 않습니다.' },
      { at:.58, title:'확대부', desc:s=>venturiPhysics(s.params).isCav?'압력이 오르면서 기포가 무너집니다. 손실 때문에 입구 압력까지는 회복되지 않습니다.':s.params.loss>0?'속도는 입구 값으로 돌아갑니다. 손실 때문에 출구 정압은 입구보다 낮습니다.':'에너지 손실이 없으므로 출구 정압은 입구 값으로 돌아갑니다.' }
    ],
    parts: [
      { id: 'body', name: '벤투리관 본체', role: '수축-목-확산 축대칭 관로' },
      { id: 'piezo', name: '피에조미터 수주관', role: '각 단면 정압 수두(HGL) 시각화' },
      { id: 'stream', name: '유선 입자', role: '국소 유속 색(청→황→적) 표시' },
      { id: 'bubbles', name: '캐비테이션 기포', role: 'P < Pᵥ 구간 증기 기포 생성·붕괴' },
      { id: 'stands', name: '지지 프레임', role: '관로 하중 바닥 고정' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const yAxis = -0.78;
      const len = 6.2;
      const rScale = 14.5; // visual scale from meters -> scene units

      const halfCut = true;
      const phiStart = Math.PI * 0.5;
      const phiLen = Math.PI;

      // Wall outer/inner lathe profile
      const N = 40;
      const rzPts = [];
      const wallT = 0.085;
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        rzPts.push([venturiRadiusM(u) * rScale, -len / 2 + u * len]);
      }
      for (let i = N; i >= 0; i--) {
        const u = i / N;
        rzPts.push([venturiRadiusM(u) * rScale + wallT, -len / 2 + u * len]);
      }
      rzPts.push(rzPts[0].slice());

      const body = CAD.lathe(rzPts, 'stock', {
        segs: 40, phiStart, phiLength: phiLen, axis: 'x', cutMat: 'cutCap', partId: 'body'
      });
      body.position.y = yAxis;
      root.add(body);

      // Translucent front shell when cutaway toggle is OFF
      if (!ctx.cutaway) {
        const frontMat = dynMat(0x94a3b8, { transparent: true, opacity: 0.16, depthWrite: false, roughness: 0.2, metalness: 0.1 });
        const frontPts = rzPts.map(p => [p[0], p[1]]);
        const frontShell = CAD.lathe(frontPts, frontMat, {
          segs: 32, phiStart: -Math.PI * 0.5, phiLength: Math.PI, axis: 'x', capCut: false, edges: false
        });
        frontShell.position.y = yAxis;
        root.add(frontShell);
      }

      // Flanges & stands
      const rEnd = venturiRadiusM(0) * rScale + wallT;
      root.add(makeFlange(-len / 2 + 0.06, yAxis, rEnd + 0.24, venturiRadiusM(0) * rScale, 0.13, 8, !!ctx.cutaway, 'body'));
      root.add(makeFlange(len / 2 - 0.06, yAxis, rEnd + 0.24, venturiRadiusM(1) * rScale, 0.13, 8, !!ctx.cutaway, 'body'));
      root.add(makeStand(-2.25, yAxis, rEnd, 0.9, 'stands'));
      root.add(makeStand(2.25, yAxis, rEnd, 0.9, 'stands'));

      // 3 Piezometer standpipes
      const tapUs = [0.10, 0.47, 0.92];
      const tubeH = 2.65;
      const glassMat = dynMat(0xcbd5e1, { transparent: true, opacity: 0.22, depthWrite: false, roughness: 0.12 });
      const colMats = [];
      const colMeshes = [];
      const ringMarks = [];
      const pvLineY = yAxis + 0.85; // maps H = 0..10 m -> height above pipe
      const headToY = h => yAxis + 0.85 + (clamp(h, 0, 10.5) / 10.0) * (tubeH - 0.18);

      tapUs.forEach((u, idx) => {
        const tx = -len / 2 + u * len;
        const rWall = venturiRadiusM(u) * rScale + wallT;
        const baseY = yAxis + rWall;
        const collar = CAD.cyl(0.14, 0.16, 0.16, 'brass', { radialSegs: 20, partId: 'piezo' });
        collar.position.set(tx, baseY + 0.06, 0);
        root.add(collar);

        // Connect tap riser from pipe wall to datum base
        const riserH = Math.max(0.08, (yAxis + 0.85) - baseY);
        const riser = CAD.cyl(0.06, 0.06, riserH + 0.08, 'fluid', { radialSegs: 16, edges: false, partId: 'piezo' });
        riser.position.set(tx, baseY + riserH / 2, 0);
        root.add(riser);

        const glass = CAD.cyl(0.115, 0.115, tubeH, glassMat, { radialSegs: 20, openEnded: true, edges: false, partId: 'piezo' });
        glass.position.set(tx, yAxis + 0.85 + tubeH / 2, 0);
        root.add(glass);

        const capTop = CAD.tubeHollow(0.13, 0.095, 0.06, 'die', { segs: 20, edges: false, partId: 'piezo' });
        capTop.position.set(tx, yAxis + 0.85 + tubeH, 0);
        root.add(capTop);

        const wm = dynMat(idx === 1 ? 0x38bdf8 : 0x0ea5e9, { transparent: true, opacity: 0.82, emissive: 0x0284c7, emissiveIntensity: 0.18 });
        const wMesh = new T.Mesh(new T.CylinderGeometry(0.092, 0.092, 1, 18), wm);
        wMesh.position.set(tx, yAxis + 0.85 + 0.5, 0);
        CAD.tag(wMesh, 'piezo');
        colMats.push(wm);
        colMeshes.push(wMesh);
        root.add(wMesh);

        const capDisc = new T.Mesh(new T.CylinderGeometry(0.098, 0.098, 0.04, 18), dynMat(0xe0f2fe, { emissive: 0x38bdf8, emissiveIntensity: 0.35 }));
        ringMarks.push(capDisc);
        root.add(capDisc);
      });

      const focus=new T.Mesh(new T.SphereGeometry(.116,28,18),dynMat(0xffda68,{emissive:0xffb800,emissiveIntensity:.8}));
      CAD.tag(focus,'stream');
      root.add(focus);

      // Dynamic EGL & HGL 3D guide lines behind tubes
      const lineSegs = 36;
      const eglGeo = new T.BufferGeometry();
      eglGeo.setAttribute('position', new T.BufferAttribute(new Float32Array((lineSegs + 1) * 3), 3));
      const eglLine = new T.Line(eglGeo, new T.LineBasicMaterial({ color: 0xf59e0b }));
      const hglGeo = new T.BufferGeometry();
      hglGeo.setAttribute('position', new T.BufferAttribute(new Float32Array((lineSegs + 1) * 3), 3));
      const hglLine = new T.Line(hglGeo, new T.LineBasicMaterial({ color: 0x38bdf8 }));
      root.add(eglLine, hglLine);

      // Streamline tracer particles inside Venturi
      const nParticles = 32;
      const pGeo = new T.SphereGeometry(0.048, 10, 8);
      const pGroup = new T.Group();
      const particles = [];
      for (let i = 0; i < nParticles; i++) {
        const lane = (i % 5) / 4; // radial fraction 0..0.78
        const rFrac = lerp(-0.72, 0.72, lane);
        const zFrac = ((i % 3) - 1) * 0.28;
        const m = dynMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.28 });
        const mesh = new T.Mesh(pGeo, m);
        CAD.tag(mesh, 'stream');
        particles.push({ mesh, mat: m, phase: (i / nParticles), rFrac, zFrac });
        pGroup.add(mesh);
      }
      root.add(pGroup);

      // Cavitation vapor bubbles (throat -> diffuser)
      const nBub = 42;
      const bGeo = new T.SphereGeometry(0.042, 10, 8);
      const bubMat = dynMat(0xe0f2fe, { transparent: true, opacity: 0.78, emissive: 0xbae6fd, emissiveIntensity: 0.45 });
      const bubGroup = new T.Group();
      const bubbles = [];
      for (let i = 0; i < nBub; i++) {
        const m = new T.Mesh(bGeo, bubMat);
        CAD.tag(m, 'bubbles');
        const ang = (i * 2.39996) % TAU;
        bubbles.push({ mesh: m, seed: (i / nBub), ang, radFrac: 0.25 + ((i * 7) % 10) * 0.06 });
        bubGroup.add(m);
      }
      root.add(bubGroup);

      // Velocity arrows at inlet & throat
      const vInArr = CAD.arrow3D([-2.5, yAxis, 0.1], [-1.95, yAxis, 0.1], 0x38bdf8, { shaftR: 0.026, headR: 0.065, headLen: 0.15 });
      const vThArr = CAD.arrow3D([-0.38, yAxis, 0.1], [0.22, yAxis, 0.1], 0xf97316, { shaftR: 0.028, headR: 0.07, headLen: 0.16 });
      root.add(vInArr, vThArr);

      function update(state) {
        const phys = venturiPhysics(state.params);
        const p = clamp(state.p, 0, 1);

        // Update piezometer water columns
        [phys.p1, phys.p2, phys.p3].forEach((pt, idx) => {
          const tx = -len / 2 + tapUs[idx] * len;
          const topY = headToY(pt.hgl);
          const botY = yAxis + 0.85;
          const h = Math.max(0.04, topY - botY);
          colMeshes[idx].scale.set(1, h, 1);
          colMeshes[idx].position.set(tx, botY + h / 2, 0);
          ringMarks[idx].position.set(tx, topY, 0);
          if (idx === 1 && phys.isCav) {
            colMats[idx].color.setHex(0xef4444);
            colMats[idx].emissive.setHex(0x991b1b);
          } else {
            colMats[idx].color.setHex(idx === 1 ? 0x2dd4bf : 0x38bdf8);
            colMats[idx].emissive.setHex(0x0284c7);
          }
        });

        // Update EGL / HGL 3D curves
        const eArr = eglGeo.attributes.position.array;
        const hArr = hglGeo.attributes.position.array;
        for (let i = 0; i <= lineSegs; i++) {
          const u = lerp(0.08, 0.92, i / lineSegs);
          const pt = phys.evalAt(u);
          const lx = -len / 2 + u * len;
          eArr[i * 3] = lx; eArr[i * 3 + 1] = headToY(pt.egl); eArr[i * 3 + 2] = -0.14;
          hArr[i * 3] = lx; hArr[i * 3 + 1] = headToY(pt.hgl); hArr[i * 3 + 2] = -0.14;
        }
        eglGeo.attributes.position.needsUpdate = true;
        hglGeo.attributes.position.needsUpdate = true;

        // Animate particles with physically faster speed at the throat
        const focusU=venturiPath(p);
        focus.position.set(len*(focusU-.5),yAxis,.21);
        root.userData.tracer = phys.evalAt(focusU);
        particles.forEach(pt => {
          const u = venturiPath((pt.phase + p) % 1);
          const loc = phys.evalAt(u);
          const rr = loc.r * rScale;
          const x = -len / 2 + u * len;
          const y = yAxis + pt.rFrac * rr * 0.85;
          const z = Math.min(-0.04, pt.zFrac * rr * 0.6);
          pt.mesh.position.set(x, y, z);
          const vn = clamp((loc.V - 1.5) / 11.5, 0, 1);
          const c = CAD.heatColor(vn);
          pt.mat.color.copy(c);
          pt.mat.emissive.copy(c).multiplyScalar(0.35);
          const sx = 1.0 + vn * 1.45;
          pt.mesh.scale.set(sx, 0.88, 0.88);
        });

        // Velocity arrows scale
        const v1Len = phys.p1.V * .09, v2Len = phys.p2.V * .09;
        CAD.updateArrow3D(vInArr, [-2.7, yAxis, 0.08], [-2.7 + v1Len, yAxis, 0.08]);
        CAD.updateArrow3D(vThArr, [-0.55, yAxis, 0.08], [-0.55 + v2Len, yAxis, 0.08]);

        // Cavitation bubbles
        bubGroup.visible = phys.isCav;
        if (phys.isCav) {
          const edge = u => {
            let inner=.47;
            for(let j=0;j<15;j++){ const mid=(inner+u)*.5; if(phys.evalAt(mid).cav) inner=mid; else u=mid; }
            return inner;
          };
          const start=edge(0), end=edge(1);
          const intensity = clamp((phys.hv - phys.p2.hglRaw) / 2.2, 0.25, 1.0);
          bubbles.forEach(b => {
            const life = (b.seed + p * 2.8) % 1;
            const u = lerp(start, end+.046, life);
            const rr = venturiRadiusM(u) * rScale * 0.82 * b.radFrac;
            const bx = -len / 2 + u * len;
            const by = yAxis + rr * Math.sin(b.ang + life * 4);
            const bz = -Math.abs(rr * Math.cos(b.ang)) * 0.85 - 0.02;
            // Grow quickly at throat, implode in diffuser
            const sz = smooth(life,0,.18)*(1-smooth(u,end,end+.046))*(.7+intensity*.9);
            b.mesh.position.set(bx, by, bz);
            b.mesh.scale.setScalar(Math.max(0.01, sz));
          });
        }
      }

      function anchors() {
        return {
          body: [-1.4, yAxis + 0.75, -0.2],
          piezo: [-0.2, yAxis + 2.75, 0],
          stream: focus.position.toArray(),
          bubbles: bubGroup.visible ? [0.2, yAxis + 0.12, -0.1] : null,
          stands: [-2.25, -1.75, 0]
        };
      }

      return { root, update, anchors };
    },
    readout(state) {
      const ph = venturiPhysics(state.params);
      const x=ph.evalAt(venturiPath(state.p));
      return [
        ['입자 위치',x.V.toFixed(1)+' m/s · '+x.hgl.toFixed(2)+' m'],
        ['유속 V₁ → V₂', `${ph.p1.V.toFixed(1)} → ${ph.p2.V.toFixed(1)} m/s`],
        ['목 정압 P₂/ρg', `${ph.p2.hgl.toFixed(2)} m (abs)`],
        ['총 손실 h_L', `${ph.p3.hL.toFixed(2)} m`],
        ['상태', ph.isCav ? '캐비테이션 발생' : '정상 유동']
      ];
    },
    render2D(state) {
      const ph = venturiPhysics(state.params);
      const ox = 46, oy = 48, pw = 352, phH = 152;
      const toX = u => ox + u * pw;
      const toY = h => oy + phH - (clamp(h, 0, 10.5) / 10.5) * phH;

      const eglPts = [], hglPts = [];
      let cavPoly = [];
      for (let i = 0; i <= 48; i++) {
        const u = i / 48;
        const pt = ph.evalAt(u);
        eglPts.push([toX(u), toY(pt.egl)]);
        hglPts.push([toX(u), toY(pt.hgl)]);
        if (pt.cav) cavPoly.push([toX(u), toY(ph.hv)]);
      }

      let inner = S2.axes({
        x: ox, y: oy, w: pw, h: phH,
        xLabel: '축 위치 x/L', yLabel: '수두 H (m abs)',
        xTicks: [[0.10, '①입구'], [0.47, '②목'], [0.92, '③출구']],
        yTicks: [[0, '0'], [0.476, '5'], [0.952, '10']]
      });

      // Vapor pressure line
      const yv = toY(ph.hv);
      inner += `<line x1="${ox}" y1="${yv.toFixed(1)}" x2="${ox + pw}" y2="${yv.toFixed(1)}" stroke="#ef4444" stroke-width="1.3" stroke-dasharray="4 3"/>`;
      inner += `<text x="${ox + pw - 2}" y="${(yv - 4).toFixed(1)}" text-anchor="end" fill="#fca5a5" font-size="9.5">증기압 Pᵥ/ρg = 0.24 m</text>`;

      // Highlight cavitation zone
      if (cavPoly.length >= 2) {
        const xA = cavPoly[0][0], xB = cavPoly[cavPoly.length - 1][0];
        inner += `<rect x="${xA.toFixed(1)}" y="${(yv - 24).toFixed(1)}" width="${Math.max(8, xB - xA).toFixed(1)}" height="24" fill="#ef4444" opacity="0.22"/>`;
        inner += S2.badge((xA + xB) / 2, yv - 28, '기포 발생', '#fca5a5');
      }

      // Vertical station lines
      [0.10, 0.47, 0.92].forEach((u, idx) => {
        const sx = toX(u);
        const pt = [ph.p1, ph.p2, ph.p3][idx];
        inner += `<line x1="${sx.toFixed(1)}" y1="${oy}" x2="${sx.toFixed(1)}" y2="${toY(pt.hgl).toFixed(1)}" stroke="#334155" stroke-width="0.8" stroke-dasharray="2 3"/>`;
        inner += `<circle cx="${sx.toFixed(1)}" cy="${toY(pt.hgl).toFixed(1)}" r="3.6" fill="${idx === 1 && ph.isCav ? '#ef4444' : '#38bdf8'}"/>`;
        inner += `<circle cx="${sx.toFixed(1)}" cy="${toY(pt.egl).toFixed(1)}" r="3.2" fill="#f59e0b"/>`;
      });

      inner += S2.polyline(eglPts, '#f59e0b', 2.2, '6 3');
      inner += S2.polyline(hglPts, '#38bdf8', 2.5);
      const tip=ph.evalAt(venturiPath(state.p));
      inner += '<circle cx="'+toX(tip.u)+'" cy="'+toY(tip.hgl)+'" r="5.1" fill="#ffda68" stroke="#192b39" stroke-width="1.6"/>';
      // Venturi silhouette strip underneath
      const cy = 236, rSc = 200;
      const topLine = [], botLine = [];
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        const r = venturiRadiusM(u) * rSc;
        topLine.push([toX(u), cy - r]);
        botLine.push([toX(u), cy + r]);
      }
      inner += S2.polygon(topLine.concat(botLine.reverse()), 'rgba(56,189,248,0.14)', '#64748b', 1.2);
      inner += `<text x="16" y="260" fill="#f59e0b" font-size="10" font-weight="700">--- EGL (H = P/ρg + V²/2g)</text>`;
      inner += `<text x="205" y="260" fill="#38bdf8" font-size="10" font-weight="700">── HGL (P/ρg)</text>`;
      inner += `<text x="404" y="260" text-anchor="end" fill="#94a3b8" font-size="10">h_L = ${ph.p3.hL.toFixed(2)} m</text>`;

      return S2.wrap(inner, '에너지선(EGL) · 수력구배선(HGL)', ph.isCav ? '캐비테이션 영역' : '정상 압력 회복');
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const ph = venturiPhysics(state.params || {});
      const idx = stageInfo?.index ?? (p < 0.248 ? 0 : p < 0.434 ? 1 : p < 0.58 ? 2 : 3);
      const yAxis = -0.78;
      const len = 6.2;
      const rScale = 14.5;
      const headToY = h => yAxis + 0.85 + (clamp(h, 0, 10.5) / 10.0) * (2.65 - 0.18);
      const xAt = u => -len / 2 + u * len;
      if (idx === 0) {
        const r1 = venturiRadiusM(0.10) * rScale;
        return [
          { kind: 'dim', from: [xAt(0.10), yAxis - r1, 0.12], to: [xAt(0.10), yAxis + r1, 0.12], label: 'D₁ 100 mm', offset: 28, color: '#38bdf8' },
          { kind: 'vector', from: [xAt(0.06), yAxis, 0.18], to: [xAt(0.06) + Math.max(0.45, ph.p1.V * 0.12), yAxis, 0.18], label: `V₁ ${ph.p1.V.toFixed(1)} m/s`, color: '#38bdf8' }
        ];
      }
      if (idx === 1) {
        const r2 = venturiRadiusM(0.47) * rScale;
        const yE = headToY(ph.p1.egl);
        const yH = headToY(ph.p1.hgl);
        return [
          { kind: 'dim', from: [xAt(0.47), yAxis - r2, 0.12], to: [xAt(0.47), yAxis + r2, 0.12], label: 'D₂ 55 mm', offset: 26, color: '#2dd4bf' },
          { kind: 'datum', baseFrom: [xAt(0.10), yE, 0], baseTo: [xAt(0.47), yE, 0], basePt: [xAt(0.28), yE, 0], currPt: [xAt(0.28), yH, 0], label: 'EGL→HGL 낙차', color: '#f59e0b' }
        ];
      }
      if (idx === 2) {
        const yV = headToY(ph.hv);
        return [
          { kind: 'datum', baseFrom: [xAt(0.20), yV, 0.05], baseTo: [xAt(0.82), yV, 0.05], label: 'Pᵥ/ρg 0.24 m', color: ph.isCav ? '#ef4444' : '#f59e0b' },
          { kind: 'vector', from: [xAt(0.41), yAxis, 0.18], to: [xAt(0.41) + Math.max(0.55, ph.p2.V * 0.09), yAxis, 0.18], label: `V₂ ${ph.p2.V.toFixed(1)} m/s`, color: ph.isCav ? '#ef4444' : '#f97316' }
        ];
      }
      return [
        { kind: 'datum', baseFrom: [xAt(0.10), headToY(ph.p1.egl), 0], baseTo: [xAt(0.92), headToY(ph.p3.egl), 0], basePt: [xAt(0.68), headToY(ph.p1.egl), 0], currPt: [xAt(0.68), headToY(ph.p3.egl), 0], label: `손실 ${ph.p3.hL.toFixed(2)} m`, color: '#f59e0b' },
        { kind: 'pin', at: [xAt(0.92), headToY(ph.p3.hgl) - 0.12, 0.1], label: `회복 ${ph.p3.hgl.toFixed(2)} m`, color: ph.isCav ? '#ef4444' : '#38bdf8' }
      ];
    },
    info: {
      mechanism: '비압축성 정상 유동에서 벤투리 목의 단면적이 줄면 연속방정식(Q = A·V)으로 속도가 급증합니다. 베르누이 방정식에 따라 총 에너지 수두(EGL)는 마찰·확대 손실만큼 서서히 낮아지지만, 수력구배선(HGL = P/ρg)은 속도수두 V²/2g가 커지는 목에서 크게 움푹 패입니다. 이때 절대 정압이 유체의 포화증기압 Pᵥ 이하로 떨어지면 기포가 생기는 캐비테이션이 발생합니다.',
      pitfall: '압력 강하만 보고 게이지압 기준(0 kPa)에서 캐비테이션이 시작된다고 오해하기 쉽습니다. 실제 기준은 절대압 기준 증기압(20°C 물 약 2.34 kPa, 수두 0.24 m)입니다.',
      checkQ: '같은 유량에서 목 직경을 절반으로 줄이면 속도수두 V²/2g는 몇 배로 커지나요?',
      checkA: '면적은 1/4로 줄어 유속 V가 4배가 되므로, 속도수두 V²/2g는 4² = 16배로 급증합니다.',
      assumptions: '20°C 물(ρ=998 kg/m³), 수평 관로, 지름 100 → 55 → 100 mm입니다. 수주는 절대압을 물 높이로 환산한 표시계입니다. 입자 한 번의 통과 시간을 일정하게 맞췄습니다. 증기압에 닿으면 수두 표시는 0.24 m로 제한하고 기포는 정성적으로 그립니다.',
      refs: [
        ['Wikipedia — Venturi effect', 'https://en.wikipedia.org/wiki/Venturi_effect'],
        ['Wikipedia — Cavitation', 'https://en.wikipedia.org/wiki/Cavitation'],
        ['Wikipedia — Hydraulic grade line', 'https://en.wikipedia.org/wiki/Hydraulic_head']
      ]
    }
  });

  /* ============================================================
   * SCENE 2: pipe-bl-separation
   * ============================================================ */
  function pipeBLPhysics(params) {
    const rm = clamp(params.reMode !== undefined ? params.reMode : 0.35, 0.2, 1.0);
    const Re = Math.round(Math.pow(10, 2.5 + 2.1 * rm));
    const turbBlend = smooth(Re, 2300, 4000);
    const isTurb = Re >= 4000;
    const isTrans = Re >= 2300 && Re < 4000;
    const fLam = 64 / Math.max(100, Re);
    const fTurb = 0.3164 * Math.pow(Re, -0.25);
    const f = lerp(fLam, fTurb, turbBlend);
    const LeLam = 0.06 * Re;
    const LeTurb = 4.4 * Math.pow(Re, 1 / 6);
    const LeOverD = lerp(LeLam, LeTurb, turbBlend);
    const ratioMax = lerp(2.0, (60/49), turbBlend);

    function uProfile(rNorm) {
      const a = clamp(Math.abs(rNorm), 0, 1);
      const uL = 2.0 * (1 - a * a);
      const uT = (60/49) * Math.pow(Math.max(0, 1 - a), 1 / 7);
      return lerp(uL, uT, turbBlend);
    }

    // Cylinder external flow parameters
    const ReCyl = Math.pow(10, 3.8 + 2.1 * rm);
    const cylTurb = smooth(ReCyl, 2.0e5, 3.5e5);
    const thetaSepDeg = lerp(82, 121, cylTurb);
    const cpBase = lerp(-1.12, -0.46, cylTurb);
    const cdCyl = lerp(1.18, 0.36, cylTurb);

    function cpAt(deg) {
      const rad = (deg * Math.PI) / 180;
      const ideal = 1 - 4 * Math.sin(rad) * Math.sin(rad);
      if (deg <= thetaSepDeg) {
        const s = smooth(deg, thetaSepDeg - 18, thetaSepDeg);
        return lerp(ideal,cpBase,s);
      }
      return cpBase;
    }

    return { rm, Re, turbBlend, isTurb, isTrans, f, LeOverD, ratioMax, uProfile, ReCyl, cylTurb, thetaSepDeg, cpBase, cdCyl, cpAt };
  }

  window.registerScene({
    id: 'pipe-bl-separation',
    title: '원관 경계층 발달(포물면)과 원주 후류 박리',
    enTitle: 'Pipe Boundary Layer & Cylinder Separation',
    pillar: '유동·열·항공',
    courses: ['유체역학'],
    unit: '8·9장 · 내부·외부 유동',
    question: '원관 안과 원기둥 바깥에서 벽 가까이의 유동은 어떻게 달라질까요?',
    thumbAt: 0.38,
    camera: { pos: [3.2, 2.1, 7.6], target: [0, -0.1, 0], fov: 36, span: 6.4 },
    hasCutaway:true, defaultCutaway:true, thumbCutaway:true,
    period: 8,
    variants: [
      { id: 'pipe', label: '원관 입구 경계층 발달', presetParams: { reMode: 0.35 } },
      { id: 'cylinder', hasCutaway: false, label: '원주 외부 유동 박리', presetParams: { reMode: 0.85 } }
    ],
    params: [
      { key: 'reMode', label: '레이놀즈수 영역', min: 0.2, max: 1.0, step: 0.02, default: 0.35, unit: '배율' }
    ],
    stages: [
      { at:0, title:'유입', desc:s=>s.variantId==='pipe'?'입구에서는 벽에 붙은 유체만 느려지고 가운데 유속은 거의 일정합니다.':'원기둥 앞쪽의 정체점에서 속도는 0, 압력계수는 1입니다.' },
      { at:.27, title:'경계층', desc:s=>s.variantId==='pipe'?'벽 가까이에서 속도가 줄어듭니다. 같은 유량을 유지하려고 중심부가 빨라집니다.':'고체 표면을 따라 흐르는 유체는 압력이 다시 오르는 곳에서 느려집니다.' },
      { at:.55, title:'벽의 영향', desc:s=>s.variantId==='pipe'?'출구에서 중심 속도는 평균의 약 '+pipeBLPhysics(s.params).ratioMax.toFixed(2)+'배입니다.':'앞쪽 정체점에서 약 '+pipeBLPhysics(s.params).thetaSepDeg.toFixed(0)+'° 떨어진 위치에서 흐름이 표면을 떠납니다.' },
      { at:.8, title:'하류', desc:s=>s.variantId==='pipe'?'완전히 발달한 구간에서는 관을 따라가도 속도분포의 모양이 같습니다.':'박리가 뒤로 밀리면 후류 폭이 줄고 앞뒤 압력 차가 작아져 압력 항력이 감소합니다.' }
    ],
    parts: [
      { id: 'body', name: '관로 / 원주 본체', role: '점착 조건이 성립하는 고체 경계' },
      { id: 'bl', name: '경계층 / 박리 영역', role: '점성 영향이 집중되는 층' },
      { id: 'profile', name: '속도분포 / 유선', role: '위치별 속도 크기와 박리 궤적' },
      { id: 'wake', name: '후류 와류', role: '역압력 구배로 떨어져 나간 저압 영역' },
      { id: 'stands', name: '지지 프레임', role: '실험 장치 바닥 고정' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isCyl = ctx.variantId === 'cylinder';

      if (!isCyl) {
        const yAxis = 0.05;
        const len = 6.2;
        const R = 1.12;
        const phiS = Math.PI * 0.5;
        const phiL = Math.PI;
        const pipe = CAD.tubeHollow(R + 0.11, R, len, 'stock', {
          segs: 44, phiStart: phiS, phiLength: phiL, axis: 'x', cutMat: 'cutCap', partId: 'body'
        });
        pipe.position.y = yAxis;
        root.add(pipe);
        if (!ctx.cutaway) {
          const fm = dynMat(0x94a3b8, { transparent: true, opacity: 0.14, depthWrite: false });
          const fPipe = CAD.tubeHollow(R + 0.11, R, len, fm, {
            segs: 32, phiStart: -Math.PI * 0.5, phiLength: Math.PI, axis: 'x', capCut: false, edges: false
          });
          fPipe.position.y = yAxis;
          root.add(fPipe);
        }
        root.add(makeFlange(-len / 2 + 0.06, yAxis, R + 0.30, R, 0.12, 8, !!ctx.cutaway, 'body'));
        root.add(makeStand(-2.25, yAxis, R + 0.11, 1.0, 'stands'));
        root.add(makeStand(2.25, yAxis, R + 0.11, 1.0, 'stands'));

        // Upper and lower growing boundary layer ribbons
        const blMat = dynMat(0xf59e0b, { transparent: true, opacity: 0.34, depthWrite: false });
        const blSegs = 28;
        const blTopPts = new Float32Array((blSegs + 1) * 2 * 3);
        const blBotPts = new Float32Array((blSegs + 1) * 2 * 3);
        const blIdx = [];
        for (let i = 0; i < blSegs; i++) {
          const a = i * 2, b = a + 1, c = a + 2, d = a + 3;
          blIdx.push(a, b, c, b, d, c);
        }
        const blTopGeo = new T.BufferGeometry();
        blTopGeo.setAttribute('position', new T.BufferAttribute(blTopPts, 3));
        blTopGeo.setIndex(blIdx);
        const blBotGeo = new T.BufferGeometry();
        blBotGeo.setAttribute('position', new T.BufferAttribute(blBotPts, 3));
        blBotGeo.setIndex(blIdx);
        const blTop = new T.Mesh(blTopGeo, blMat);
        const blBot = new T.Mesh(blBotGeo, blMat);
        CAD.tag(blTop, 'bl'); CAD.tag(blBot, 'bl');
        root.add(blTop, blBot);

        // 5 axial velocity profile arrow racks
        const stations = [0.06, 0.26, 0.48, 0.70, 0.90];
        const nVec = 9;
        const racks = stations.map(u => {
          const sx = -len / 2 + u * len;
          const bar = CAD.cyl(0.02, 0.02, R * 1.98, 'wire', { radialSegs: 8, edges: false });
          bar.position.set(sx, yAxis, -0.02);
          root.add(bar);
          const arrows = [];
          for (let j = 0; j < nVec; j++) {
            const rn = lerp(-0.88, 0.88, j / (nVec - 1));
            const a = CAD.arrow3D([sx, yAxis + rn * R, 0.02], [sx + 0.5, yAxis + rn * R, 0.02], 0x2dd4bf, {
              shaftR: 0.019, headR: 0.048, headLen: 0.11, partId: 'profile'
            });
            root.add(a);
            arrows.push({ a, rn });
          }
          return { u, sx, arrows };
        });

        // Tracer spheres moving at local speed
        const tracers = [];
        const sGeo = new T.SphereGeometry(0.044, 10, 8);
        for (let i = 0; i < 45; i++) {
          const rn = lerp(-0.82, 0.82, (i % 9) / 8);
          const m = dynMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.25 });
          const mesh = new T.Mesh(sGeo, m);
          CAD.tag(mesh, 'profile');
          root.add(mesh);
          tracers.push({ mesh, mat: m, rn, phase: Math.floor(i / 9) / 5 + (i % 9) * 0.04 });
        }

        function update(state) {
          const ph = pipeBLPhysics(state.params);
          const p = clamp(state.p, 0, 1);
          const devNorm=lerp(.78,.42,ph.turbBlend);

          // Update boundary layer sheet geometry
          for (let i = 0; i <= blSegs; i++) {
            const u = i / blSegs;
            const x = -len / 2 + u * len;
            const grow = Math.sqrt(clamp(u / devNorm, 0, 1));
            const delta = R * grow * 0.99;
            const z0 = -0.05, z1 = -0.35;
            const k = i * 6;
            blTopPts[k] = x; blTopPts[k + 1] = yAxis + R; blTopPts[k + 2] = z0;
            blTopPts[k + 3] = x; blTopPts[k + 4] = yAxis + R - delta; blTopPts[k + 5] = z1;
            blBotPts[k] = x; blBotPts[k + 1] = yAxis - R; blBotPts[k + 2] = z0;
            blBotPts[k + 3] = x; blBotPts[k + 4] = yAxis - R + delta; blBotPts[k + 5] = z1;
          }
          blTopGeo.attributes.position.needsUpdate = true;
          blBotGeo.attributes.position.needsUpdate = true;
          blTopGeo.computeVertexNormals();
          blBotGeo.computeVertexNormals();

          // Update velocity profile arrows at each station
          racks.forEach(rk => {
            const dev = smooth(rk.u, 0, devNorm);
            rk.arrows.forEach(({ a, rn }) => {
              const uDev = ph.uProfile(rn);
              const uLoc = lerp(1.0, uDev, dev);
              const lenA = Math.max(0.05, uLoc * 0.46);
              CAD.updateArrow3D(a, [rk.sx, yAxis + rn * R, 0.02], [rk.sx + lenA, yAxis + rn * R, 0.02]);
            });
          });

          // Move tracers proportional to local velocity
          tracers.forEach(tr => {
            const endV=ph.uProfile(tr.rn);
            if (tr.re !== ph.Re) {
              tr.re=ph.Re;
              tr.route=transitMap(u=>lerp(1,endV,smooth(u,0,devNorm)));
            }
            const u=(tr.route)((tr.phase + p*.85/tr.route.duration)%1);
            const vRatio=lerp(1,endV,smooth(u,0,devNorm));
            const x = -len / 2 + u * len;
            tr.mesh.position.set(x, yAxis + tr.rn * R, -0.06);
            const c = CAD.heatColor(clamp((vRatio - 0.3) / 1.7, 0, 1));
            tr.mat.color.copy(c);
            tr.mat.emissive.copy(c).multiplyScalar(0.3);
          });
        }

        return {
          root, update,
          anchors: () => ({
            body: [-1.6, yAxis + R + 0.05, 0],
            bl: [-0.8, yAxis + R * 0.62, -0.18],
            profile: [1.5, yAxis, 0.25],
            wake: [2.5, yAxis - 0.4, 0],
            stands: [-2.25, -1.75, 0]
          })
        };
      } else {
        // External cylinder flow with laminar/turbulent separation
        const R = 0.86;
        const hCyl = 2.65;
        const yBot = FLOOR_Y + 0.18;
        const yCenter = yBot + hCyl / 2;

        const plate = CAD.box(6.2, 0.18, 3.6, 'dark', { bevel: 0.02, partId: 'stands' });
        plate.position.set(0.3, FLOOR_Y + 0.09, 0);
        root.add(plate);

        // Smooth cylinder with Cp vertex colors
        const cGeo = new T.CylinderGeometry(R, R, hCyl, 48, 1);
        const pos = cGeo.attributes.position;
        const cols = new Float32Array(pos.count * 3);
        cGeo.setAttribute('color', new T.BufferAttribute(cols, 3));
        const cMat = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.28, roughness: 0.38 });
        const cylMesh = new T.Mesh(cGeo, cMat);
        cylMesh.position.set(-1.1, yCenter, 0);
        CAD.tag(cylMesh, 'body');
        root.add(cylMesh);

        // End cap flange at top
        const cap = CAD.cyl(R + 0.06, R + 0.06, 0.10, 'stock', { radialSegs: 40, partId: 'body' });
        cap.position.set(-1.1, yBot + hCyl + 0.05, 0);
        root.add(cap);

        // Separation angle marker rings (two vertical rods)
        const sepRodMat = dynMat(0xef4444, { emissive: 0x991b1b, emissiveIntensity: 0.45 });
        const sepRodP = new T.Mesh(new T.CylinderGeometry(0.036, 0.036, hCyl + 0.16, 12), sepRodMat);
        const sepRodN = new T.Mesh(new T.CylinderGeometry(0.036, 0.036, hCyl + 0.16, 12), sepRodMat);
        CAD.tag(sepRodP, 'bl'); CAD.tag(sepRodN, 'bl');
        root.add(sepRodP, sepRodN);

        // Streamlines wrapping top and bottom (in X-Z plane!)
        const nLines = 10;
        const lineMeshes = [];
        for (let i = 0; i < nLines; i++) {
          const geo = new T.BufferGeometry();
          geo.setAttribute('position', new T.BufferAttribute(new Float32Array(32 * 3), 3));
          const mat = new T.LineBasicMaterial({ color: i < 2 || i >= nLines - 2 ? 0x38bdf8 : 0x2dd4bf });
          const lm = new T.Line(geo, mat);
          CAD.tag(lm, 'profile');
          root.add(lm);
          lineMeshes.push({ geo, side: i < nLines / 2 ? 1 : -1, layer: (i % (nLines / 2)) / (nLines / 2 - 1) });
        }

        // Wake swirling vortex columns behind cylinder
        const wakeCols = [];
        const vMat = dynMat(0xf97316, { transparent: true, opacity: 0.42, depthWrite: false });
        for (let k = 0; k < 6; k++) {
          const vc = CAD.cyl(0.24, 0.24, hCyl * 0.88, vMat, { radialSegs: 16, openEnded: true, edges: false, partId: 'wake' });
          root.add(vc);
          wakeCols.push({ mesh: vc, idx: k, side: k % 2 === 0 ? 1 : -1 });
        }

        function update(state) {
          const ph = pipeBLPhysics(state.params);
          const p = clamp(state.p, 0, 1);
          const sepRad = (ph.thetaSepDeg * Math.PI) / 180;

          // Update Cp coloring on cylinder surface (theta=0 faces -X incoming flow)
          for (let i = 0; i < pos.count; i++) {
            const vx = pos.getX(i), vz = pos.getZ(i);
            const deg = (Math.atan2(Math.abs(vz), -vx) * 180) / Math.PI;
            const cp = ph.cpAt(deg);
            const t = clamp((cp + 1.8) / 2.8, 0, 1);
            const c = CAD.heatColor(t);
            cols[i * 3] = c.r; cols[i * 3 + 1] = c.g; cols[i * 3 + 2] = c.b;
          }
          cGeo.attributes.color.needsUpdate = true;

          // Separation rod positions
          const cx = -1.1;
          sepRodP.position.set(cx - R * Math.cos(sepRad), yCenter, R * Math.sin(sepRad));
          sepRodN.position.set(cx - R * Math.cos(sepRad), yCenter, -R * Math.sin(sepRad));

          // Update streamlines
          const wakeHalfW = R * Math.sin(sepRad) * lerp(1.22, 0.68, ph.cylTurb);
          lineMeshes.forEach((lm, idx) => {
            const arr = lm.geo.attributes.position.array;
            const yL = yBot + 0.35 + ((idx % 5) / 4) * (hCyl - 0.7);
            const offsetZ = lerp(0.14, 0.72, lm.layer);
            for (let j = 0; j < 32; j++) {
              const u = j / 31;
              let x = lerp(-3.1, 3.2, u);
              const dx=x-cx, d=dx+R*Math.cos(sepRad);
              const zSep=R*Math.sin(sepRad)+offsetZ*.65;
              const wave=Math.sin(d*1.9-p*TAU*2)*(.14+.08*(1-ph.cylTurb));
              const radius=d<=0 ? lerp(offsetZ*.75,zSep,smooth(d,-1.7,0))
                : lerp(zSep,wakeHalfW+offsetZ*.65,smooth(d,0,1.3))+d*lerp(.12,.02,ph.cylTurb)+wave*lm.side*smooth(d,0,.9);
              const z=lm.side*Math.max(radius,Math.sqrt(Math.max(0,R*R-dx*dx))+.044+offsetZ*.41);
              arr[j * 3] = x; arr[j * 3 + 1] = yL; arr[j * 3 + 2] = z;
            }
            lm.geo.attributes.position.needsUpdate = true;
          });

          // Kármán vortex shedding wake columns
          wakeCols.forEach(wc => {
            const u = ((wc.idx / wakeCols.length) + p) % 1;
            const wx = cx + R * 1.2 + u * 3.25;
            const wz = wc.side * wakeHalfW * (0.68 + 0.2 * u) + Math.sin(u * TAU + p * TAU) * 0.14;
            wc.mesh.position.set(wx, yCenter, wz);
            const sc = (0.55 + u * 0.85) * lerp(1.15, 0.62, ph.cylTurb);
            wc.mesh.scale.set(sc, 1, sc);
          });
        }

        return {
          root, update,
          anchors: () => ({
            body: [-1.1, yCenter + 0.6, 0.6],
            bl: [-1.1 - R * 0.1, yCenter + 0.9, R],
            profile: [-2.4, yCenter, 0.5],
            wake: [1.6, yCenter, 0],
            stands: [0.3, FLOOR_Y + 0.15, 1.4]
          })
        };
      }
    },
    readout(state) {
      const ph = pipeBLPhysics(state.params);
      if (state.variantId === 'cylinder') {
        return [
          ['Re_D', `${(ph.ReCyl / 1e4).toFixed(1)}×10⁴`],
          ['박리각 θ_s', `${ph.thetaSepDeg.toFixed(0)}°`],
          ['압력항력 C_D', `${ph.cdCyl.toFixed(2)}`],
          ['경계층', ph.cylTurb > 0.5 ? '난류(박리 지연)' : '층류(넓은 후류)']
        ];
      }
      return [
        ['Re_D', ph.Re.toLocaleString()],
        ['u_max / u_avg', `${ph.ratioMax.toFixed(2)}`],
        ['입구길이 L_e/D', `${ph.LeOverD.toFixed(1)}`],
        ['유동 영역', ph.isTurb ? '난류(1/7승)' : ph.isTrans ? '천이 영역' : '층류(포물면)']
      ];
    },
    render2D(state) {
      const ph = pipeBLPhysics(state.params);
      if (state.variantId === 'cylinder') {
        const ox = 48, oy = 46, pw = 350, phH = 166;
        const toX = deg => ox + (deg / 180) * pw;
        const toY = cp => oy + ((1.4 - cp) / 4.8) * phH;

        const ideal = [], cur = [];
        for (let d = 0; d <= 180; d += 3) {
          const rad = (d * Math.PI) / 180;
          ideal.push([toX(d), toY(1 - 4 * Math.sin(rad) ** 2)]);
          cur.push([toX(d), toY(ph.cpAt(d))]);
        }

        let inner = S2.axes({
          x: ox, y: oy, w: pw, h: phH,
          xLabel: '원주 각도 θ (°)', yLabel: '압력계수 C_p',
          xTicks: [[0, '0°'], [0.5, '90°'], [1, '180°']],
          yTicks: [[(1.4 - 1) / 4.8, '+1'], [(1.4 - 0) / 4.8, '0'], [(1.4 + 1) / 4.8, '-1'], [(1.4 + 3) / 4.8, '-3']]
        });
        const sx = toX(ph.thetaSepDeg);
        inner += `<rect x="${sx.toFixed(1)}" y="${oy}" width="${(ox + pw - sx).toFixed(1)}" height="${phH}" fill="#ef4444" opacity="0.14"/>`;
        inner += `<line x1="${sx.toFixed(1)}" y1="${oy}" x2="${sx.toFixed(1)}" y2="${oy + phH}" stroke="#ef4444" stroke-width="1.3" stroke-dasharray="4 3"/>`;
        inner += S2.badge(sx, oy + 14, `박리 ${ph.thetaSepDeg.toFixed(0)}°`, '#fca5a5');
        inner += S2.polyline(ideal, '#64748b', 1.6, '4 3');
        inner += S2.polyline(cur, ph.cylTurb > 0.5 ? '#2dd4bf' : '#f59e0b', 2.6);
        inner += `<text x="16" y="256" fill="#64748b" font-size="10">--- 이상유동 (1−4sin²θ)</text>`;
        inner += `<text x="200" y="256" fill="${ph.cylTurb > 0.5 ? '#2dd4bf' : '#f59e0b'}" font-size="10" font-weight="700">── 예시 C_p (C_D = ${ph.cdCyl.toFixed(2)})</text>`;
        return S2.wrap(inner, '원주 압력계수 C_p(θ) 및 박리점', `Re = ${(ph.ReCyl / 1e4).toFixed(1)}×10⁴`);
      }

      // Pipe velocity profile plot
      const ox = 52, oy = 46, pw = 342, phH = 166;
      const toX = u => ox + (u / 2.2) * pw;
      const toY = r => oy + ((1 - r) / 2) * phH;

      const lam = [], turb = [], cur = [];
      for (let i = 0; i <= 40; i++) {
        const rn = lerp(-1, 1, i / 40);
        lam.push([toX(2.0 * (1 - rn * rn)), toY(rn)]);
        turb.push([toX((60/49) * Math.pow(Math.max(0, 1 - Math.abs(rn)), 1 / 7)), toY(rn)]);
        cur.push([toX(ph.uProfile(rn)), toY(rn)]);
      }

      let inner = S2.axes({
        x: ox, y: oy, w: pw, h: phH,
        xLabel: '무차원 유속 u / u_avg', yLabel: '반경 r / R',
        xTicks: [[0, '0'], [1 / 2.2, '1.0'], [2 / 2.2, '2.0']],
        yTicks: [[0, '-1'], [0.5, '0'], [1, '+1']]
      });
      inner += `<line x1="${toX(1).toFixed(1)}" y1="${oy}" x2="${toX(1).toFixed(1)}" y2="${oy + phH}" stroke="#475569" stroke-width="1" stroke-dasharray="3 3"/>`;
      inner += S2.polyline(lam, '#64748b', 1.5, '4 3');
      inner += S2.polyline(turb, '#94a3b8', 1.5, '2 3');
      inner += S2.polyline(cur, '#2dd4bf', 2.8);
      inner += S2.badge(toX(ph.ratioMax) - 24, toY(0) - 10, `u_max=${ph.ratioMax.toFixed(2)}`, '#5eead4');
      inner += `<text x="16" y="256" fill="#2dd4bf" font-size="10" font-weight="700">── 현재 (Re=${ph.Re.toLocaleString()})</text>`;
      inner += `<text x="186" y="256" fill="#94a3b8" font-size="10">--- 층류(2.0)  ··· 난류(1.22)</text>`;
      inner += `<text x="404" y="256" text-anchor="end" fill="#f59e0b" font-size="10">f = ${ph.f.toFixed(3)}</text>`;
      return S2.wrap(inner, '원관 완전 발달 속도분포 u(r)/u_avg', `L_e/D = ${ph.LeOverD.toFixed(1)}`);
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const ph = pipeBLPhysics(state.params || {});
      const isCyl = state.variantId === 'cylinder';
      const idx = stageInfo?.index ?? (p < 0.27 ? 0 : p < 0.55 ? 1 : p < 0.8 ? 2 : 3);
      if (isCyl) {
        const R = 0.86, cx = -1.1, yCenter = FLOOR_Y + 0.18 + 2.65 / 2;
        const sepRad = (ph.thetaSepDeg * Math.PI) / 180;
        const wakeHalfW = R * Math.sin(sepRad) * lerp(1.22, 0.68, ph.cylTurb);
        if (idx === 0) {
          return [
            { kind: 'vector', from: [-3.0, yCenter, 0.2], to: [-2.1, yCenter, 0.2], label: '자유유동 U∞', color: '#38bdf8' },
            { kind: 'pin', at: [cx - R, yCenter, 0.08], label: '정체점 C_p=1', color: '#f59e0b' }
          ];
        }
        if (idx === 1) {
          return [
            { kind: 'datum', baseFrom: [cx - R - 0.6, yCenter, 0.1], baseTo: [cx + R + 0.6, yCenter, 0.1], label: '대칭 중심선', color: '#2dd4bf' },
            { kind: 'vector', from: [cx - 0.45, yCenter + 0.5, R + 0.15], to: [cx + 0.35, yCenter + 0.5, R + 0.15], label: '역압력 구배', color: '#f97316' }
          ];
        }
        if (idx === 2) {
          const sx = cx - R * Math.cos(sepRad), sz = R * Math.sin(sepRad);
          return [
            { kind: 'datum', baseFrom: [cx, yCenter - 0.35, 0], baseTo: [sx, yCenter - 0.35, sz], label: `θ_s ${ph.thetaSepDeg.toFixed(0)}°`, color: '#ef4444' },
            { kind: 'pin', at: [sx, yCenter + 0.48, sz], label: ph.cylTurb > 0.5 ? '난류 박리 지연' : '층류 조기 박리', color: '#ef4444' }
          ];
        }
        return [
          { kind: 'dim', from: [1.5, yCenter, -wakeHalfW], to: [1.5, yCenter, wakeHalfW], label: `후류 폭 C_D ${ph.cdCyl.toFixed(2)}`, offset: 26, color: '#f97316' },
          { kind: 'vector', from: [cx + 0.9, yCenter - 0.5, 0], to: [cx + 1.9, yCenter - 0.5, 0], label: '압력 항력 방향', color: '#ef4444' }
        ];
      }
      const yAxis = 0.05, len = 6.2, R = 1.12;
      const devNorm = lerp(0.78, 0.42, ph.turbBlend);
      if (idx === 0) {
        return [
          { kind: 'dim', from: [-len / 2 + 0.25, yAxis - R, 0.12], to: [-len / 2 + 0.25, yAxis + R, 0.12], label: '관 지름 D', offset: 24, color: '#38bdf8' },
          { kind: 'vector', from: [-len / 2 + 0.35, yAxis, 0.18], to: [-len / 2 + 1.05, yAxis, 0.18], label: '균일 입구 u_0', color: '#2dd4bf' }
        ];
      }
      if (idx === 1) {
        const x1 = -len / 2 + 0.35 * len;
        const delta = R * Math.sqrt(clamp(0.35 / devNorm, 0, 1)) * 0.99;
        return [
          { kind: 'dim', from: [x1, yAxis + R, 0.05], to: [x1, yAxis + R - delta, 0.05], label: '경계층 δ(x)', offset: 24, color: '#f59e0b' },
          { kind: 'datum', baseFrom: [-len / 2, yAxis, 0], baseTo: [len / 2, yAxis, 0], label: '관 중심축', color: '#2dd4bf' }
        ];
      }
      if (idx === 2) {
        return [
          { kind: 'vector', from: [0.85, yAxis, 0.18], to: [0.85 + ph.ratioMax * 0.48, yAxis, 0.18], label: `u_max ${ph.ratioMax.toFixed(2)}u`, color: '#2dd4bf' },
          { kind: 'datum', baseFrom: [-0.2, yAxis + R, 0.05], baseTo: [1.8, yAxis + R, 0.05], label: '벽면 점착 u=0', color: '#f59e0b' }
        ];
      }
      return [
        { kind: 'dim', from: [-len / 2, yAxis - R - 0.18, 0.1], to: [-len / 2 + devNorm * len, yAxis - R - 0.18, 0.1], label: `L_e/D ${ph.LeOverD.toFixed(1)}`, offset: 24, color: '#38bdf8' },
        { kind: 'vector', from: [2.25, yAxis, 0.18], to: [2.25 + ph.ratioMax * 0.42, yAxis, 0.18], label: ph.isTurb ? '난류 1/7승 분포' : '층류 포물면', color: '#2dd4bf' }
      ];
    },
    info: {
      mechanism: '고체 벽면의 점착 조건으로 생긴 경계층은 내부 유동(원관)에서는 중심축까지 합쳐져 완전 발달 분포를 이룹니다. 층류는 포물면(u_max=2u_avg)이지만 난류는 격렬한 혼합으로 1/7승 형태의 평평한 분포(u_max=1.22u_avg)와 큰 벽면 전단을 만듭니다. 반면 외부 유동(원주)에서는 난류 경계층이 벽면 근처 운동량이 커서 역압력 구배를 더 오래 버티므로 박리가 지연되어 압력 항력이 크게 줄어듭니다.',
      pitfall: '층류는 항상 저항이 작다고 외우면 원주(골프공 딤플)의 항력 위기 현상을 반대로 해석합니다. 마찰 항력은 층류가 작지만, 둔체(bluff body)의 전체 항력은 박리로 생기는 압력 항력이 지배적입니다.',
      checkQ: '원관 층류 유동에서 평균 속도가 1.0 m/s일 때 관 중심축 최대 속도는 얼마인가요?',
      checkA: '포물면 분포 u(r) = 2 u_avg (1 − r²/R²)이므로 중심축(r=0) 최대 속도는 2.0 m/s입니다.',
      assumptions: '비압축성 정상 유동 기준이며 원관은 Re_D < 2300(층류), ≥ 4000(난류 1/7승 법칙), 원주는 층류/난류 박리(θ_s ≈ 82° / 121°)를 매끈하게 보간했습니다.',
      refs: [
        ['Wikipedia — Hagen–Poiseuille equation', 'https://en.wikipedia.org/wiki/Hagen%E2%80%93Poiseuille_equation'],
        ['Wikipedia — Drag crisis', 'https://en.wikipedia.org/wiki/Drag_crisis']
      ]
    }
  });

  /* ============================================================
   * SCENE 3: wingtip-vortex-stall
   * ============================================================ */
  function wingPhysics(params) {
    const aoa = clamp(params.aoa !== undefined ? params.aoa : 7, -2, 20);
    const ar = clamp(params.ar !== undefined ? params.ar : 8, 4, 12);
    const e = 0.85;
    const a0 = 2 * Math.PI;
    const a = a0 / (1 + a0 / (Math.PI * e * ar)); // finite wing slope [1/rad]
    const alphaL0 = -2.1; // NACA 2412 zero-lift AoA [deg]
    const stallStart = 13.0;
    const stallPeak = 14.5;

    function clAt(deg) {
      const lin = a * ((deg - alphaL0) * Math.PI) / 180;
      if (deg <= stallStart) return lin;
      const peakVal = a * ((stallPeak - alphaL0) * Math.PI) / 180;
      const s = smooth(deg, stallStart, 18.8);
      const bump = Math.sin(clamp((deg - stallStart) / (stallPeak - stallStart), 0, 1) * Math.PI * 0.5) * (peakVal - a * ((stallStart - alphaL0) * Math.PI) / 180) * 0.6;
      const post = 0.72 + 0.08 * Math.sin(((deg - 15) * Math.PI) / 18);
      return lerp(a * ((stallStart - alphaL0) * Math.PI) / 180 + bump, post, s);
    }

    const cl = clAt(aoa);
    const cdi = (cl * cl) / (Math.PI * e * ar);
    const stallFrac = smooth(aoa, stallStart, 17.5);
    const cd0 = 0.015;
    const cdSep = 0.58 * stallFrac * stallFrac;
    const cd = cd0 + cdi + cdSep;
    const alphaInd = (cl / (Math.PI * e * ar)) * (180 / Math.PI);
    const ld = cl / Math.max(1e-4, cd);
    return { aoa, ar, e, a, cl, cdi, cd0, cdSep, cd, stallFrac, alphaInd, ld, clAt };
  }

  window.registerScene({
    id: 'wingtip-vortex-stall',
    title: '3차원 유한날개 익단 와류와 받음각 실속',
    enTitle: 'Finite Wing Tip Vortex & Stall',
    pillar: '유동·열·항공',
    courses: ['항공역학'],
    unit: '4·5장 · 익형·유한날개',
    question: '날개 끝 와류는 왜 유도항력을 만들고, 받음각이 커지면 상면 유동은 어떻게 달라질까요?',
    thumbAt: 0.35,
    camera: { pos: [4.2, 2.5, 6.8], target: [0.4, 0.05, 0], fov: 36, span: 6.4 },
    hasCutaway: false,
    period: 7,
    variants: [
      { id: 'cruise', initialExample:true, label: '적정 받음각(양력 + 와류)', presetParams: { aoa: 7, ar: 8 } },
      { id: 'stall', initialExample:true, label: '고받음각 실속(상면 박리)', presetParams: { aoa: 17, ar: 6 } }
    ],
    params: [
      { key: 'aoa', label: '받음각 α', min: -2, max: 20, step: 0.5, default: 7, unit: '°' },
      { key: 'ar', label: '종횡비 AR', min: 4, max: 12, step: 0.5, default: 8, unit: 'b/c' }
    ],
    stages: [
      { at: 0.0, title: '1. 자유 유동과 압력차', desc: 'NACA 2412 날개에 받음각 α가 주어지면 하면은 고압(+), 상면은 저압(−)이 되어 양력 L이 발생합니다.' },
      { at: 0.28, title: '2. 익단 와류 말림', desc: '날개 끝에서는 하부 고압 공기가 상부 저압으로 돌아 올라가며 뒤쪽으로 강한 3차원 나선 와류가 꼬리처럼 흘러갑니다.' },
      { at: 0.56, title: '3. 하강류와 유도항력', desc: '와류가 만든 하강류(α_i) 때문에 유효 받음각이 줄고 양력 벡터가 뒤로 기울어 유도항력 C_Di = C_L²/(πeAR)이 생깁니다.' },
      { at: .80, title: s=>wingPhysics(s.params).stallFrac>.35?'4. 실속 · 상면 박리':'4. 부착 유동',
        desc:s=>wingPhysics(s.params).stallFrac>.35?'상면에서 유선이 크게 떨어집니다. 양력이 줄고 박리 항력이 커지는 구간입니다.':'현재 받음각에서는 양력이 유지됩니다. 받음각을 더 키우면서 상면 유선과 양력 곡선을 비교해 보세요.' }
    ],
    parts: [
      { id: 'wing', name: 'NACA 2412 날개', role: '캠버 3차원 유한날개 본체' },
      { id: 'vortex', name: '익단 와류 유선', role: '하부→상부 압력 누설 나선' },
      { id: 'stream', name: '상면 유선', role: '부착 유동 및 실속 박리 표현' },
      { id: 'forces', name: '공력 벡터', role: '양력 L · 유도항력 D_i' },
      { id: 'mount', name: '풍동 지지대', role: '피치 조절 스팅 고정' }
    ],
    mount() {
      const root = new T.Group();
      const wingY = 0.28;
      const chord = 1.65;
      const baseSpan = 3.8;

      // Grounded wind-tunnel sting mount (clears airfoil ventral surface across all AoA)
      const base = CAD.cyl(0.95, 1.05, 0.16, 'dark', { radialSegs: 32, partId: 'mount' });
      base.position.set(-0.2, FLOOR_Y + 0.08, 0);
      const poleTopY = wingY - 0.165;
      const poleH = poleTopY - (FLOOR_Y + 0.16);
      const pole = CAD.cyl(0.085, 0.14, poleH, 'die', { radialSegs: 20, partId: 'mount' });
      pole.position.set(-0.2, FLOOR_Y + 0.16 + poleH / 2, 0);
      const hub = CAD.cyl(0.078, 0.078, 0.28, 'stock', { radialSegs: 20, axis: 'z', partId: 'mount' });
      hub.position.set(-0.2, wingY - 0.165, 0);
      // Pitch clevis stem seating hub cleanly up to airfoil ventral skin with zero overlap across AoA
      const clevis = CAD.cyl(0.058, 0.072, 0.088, 'stock', { radialSegs: 20, partId: 'mount' });
      clevis.position.set(-0.2, wingY - 0.128, 0);
      root.add(base, pole, hub, clevis);

      // Wing pivot group (rotates around quarter-chord)
      const wingPivot = new T.Group();
      wingPivot.position.set(-0.2, wingY, 0);
      root.add(wingPivot);

      const afPts = CAD.airfoilPoints(0.02, 0.4, 0.12, chord, 28);
      // Note airfoilPoints centers x around 0.3*c, shift slightly so quarter-chord sits near x=0
      const wingMesh = CAD.extrude(afPts, baseSpan, 'steelLight', { bevel: 0.015, partId: 'wing' });
      wingMesh.position.x = 0.08;
      wingPivot.add(wingMesh);

      // Colored tip caps
      const tipMatP = dynMat(0x2dd4bf, { roughness: 0.3 });
      const tipCapL = CAD.extrude(afPts, 0.08, tipMatP, { bevel: 0.005, partId: 'wing' });
      tipCapL.position.set(0.08, 0, baseSpan / 2 + 0.04);
      const tipCapR = CAD.extrude(afPts, 0.08, tipMatP, { bevel: 0.005, partId: 'wing' });
      tipCapR.position.set(0.08, 0, -baseSpan / 2 - 0.04);
      wingPivot.add(tipCapL, tipCapR);

      // Upper low-pressure & lower high-pressure subtle highlight plates
      const lowStrip = CAD.box(chord * 0.72, 0.02, baseSpan * 0.88, dynMat(0x38bdf8, { transparent: true, opacity: 0.45, depthWrite: false }), { edges: false });
      lowStrip.position.set(0.24, 0.135, 0);
      const hiStrip = CAD.box(chord * 0.72, 0.02, baseSpan * 0.88, dynMat(0xf97316, { transparent: true, opacity: 0.40, depthWrite: false }), { edges: false });
      hiStrip.position.set(0.24, -0.075, 0);
      wingPivot.add(lowStrip, hiStrip);

      // Left/Right helical wingtip vortices
      const vGroupL = new T.Group();
      const vGroupR = new T.Group();
      const vMat = dynMat(0x38bdf8, { transparent: true, opacity: 0.82, emissive: 0x0284c7, emissiveIntensity: 0.35 });
      const helL = CAD.helixRibbon({ radius: 0.24, pitch: 1.05, turns: 2.8, thickness: 0.036, coneSlope: 0.16, mat: vMat, partId: 'vortex' });
      const helR = CAD.helixRibbon({ radius: 0.24, pitch: 1.05, turns: 2.8, thickness: 0.036, coneSlope: 0.16, mat: vMat, partId: 'vortex' });
      helR.scale.y = -1; // mirror counter-rotating swirl
      vGroupL.add(helL);
      vGroupR.add(helR);
      root.add(vGroupL, vGroupR);

      // Swirling tracer beads along helices
      const bGeo = new T.SphereGeometry(0.052, 10, 8);
      const beads = [];
      for (let i = 0; i < 18; i++) {
        const bm = dynMat(0xe0f2fe, { emissive: 0x38bdf8, emissiveIntensity: 0.5 });
        const m = new T.Mesh(bGeo, bm);
        m.userData.noCollision = true;
        CAD.tag(m, 'vortex');
        root.add(m);
        beads.push({ m, side: i % 2 === 0 ? 1 : -1, phase: (i / 18) });
      }

      // Upper-surface streamlines (detach into wake during stall)
      const streamLines = [];
      const zFracs = [-0.6, -0.25, 0.25, 0.6];
      zFracs.forEach(zf => {
        const geo = new T.BufferGeometry();
        geo.setAttribute('position', new T.BufferAttribute(new Float32Array(24 * 3), 3));
        const mat = new T.LineBasicMaterial({ color: 0x2dd4bf });
        const lm = new T.Line(geo, mat);
        CAD.tag(lm, 'stream');
        root.add(lm);
        streamLines.push({ geo, mat, zf });
      });

      // Aerodynamic force vectors at quarter-chord
      const liftArr = CAD.arrow3D([-0.2, wingY, 0], [-0.2, wingY + 1.8, 0], 0x2dd4bf, { shaftR: 0.042, headR: 0.11, headLen: 0.24, partId: 'forces' });
      const dragArr = CAD.arrow3D([-0.2, wingY, 0], [1.1, wingY, 0], 0xf59e0b, { shaftR: 0.036, headR: 0.095, headLen: 0.22, partId: 'forces' });
      root.add(liftArr, dragArr);

      function update(state) {
        const ph = wingPhysics(state.params);
        const p = clamp(state.p, 0, 1);
        const spanScale = clamp(ph.ar / 8, 0.55, 1.38);
        const effSpan = baseSpan * spanScale;

        wingMesh.scale.set(1, 1, spanScale);
        lowStrip.scale.set(1, 1, spanScale);
        hiStrip.scale.set(1, 1, spanScale);
        tipCapL.position.z = effSpan / 2 + 0.04;
        tipCapR.position.z = -effSpan / 2 - 0.04;

        // Positive AoA pitches leading edge (-X) UP => rotation.z = -aoaRad!
        const aoaRad = (ph.aoa * Math.PI) / 180;
        wingPivot.rotation.z = -aoaRad;

        // Wingtip vortices trail behind TE and strengthen with |CL|
        const teX = -0.2 + Math.cos(aoaRad) * (chord * 0.72);
        const teY = wingY - Math.sin(aoaRad) * (chord * 0.72);
        vGroupL.position.set(teX - 0.1, teY, effSpan / 2);
        vGroupR.position.set(teX - 0.1, teY, -effSpan / 2);

        const vStrength = clamp(Math.abs(ph.cl) / 1.35, 0.15, 1.15);
        vGroupL.scale.set(1.0, 0.55 + vStrength * 0.65, 0.55 + vStrength * 0.65);
        vGroupR.scale.set(1.0, 0.55 + vStrength * 0.65, 0.55 + vStrength * 0.65);
        helL.rotation.x = -p * TAU * 3;
        helR.rotation.x = p * TAU * 3;
        vMat.opacity = clamp(0.28 + vStrength * 0.6, 0.25, 0.9);

        beads.forEach(b => {
          const u = (b.phase + p * 1.6) % 1;
          const turns = 2.8;
          // +Z 익단: 하부 고압→외측→상부 저압→내측 하강류(downwash) 방향과 일치하는 순환 부호
          const a = -(u * turns * TAU - p * TAU * 2) * (b.side > 0 ? 1 : -1);
          const rr = (0.24 + 0.16 * u) * (0.55 + vStrength * 0.65);
          const bx = teX - 0.1 + u * turns * 1.05;
          const by = teY + rr * Math.cos(a);
          const bz = b.side * (effSpan / 2) + rr * Math.sin(a);
          b.m.position.set(bx, by, bz);
        });

        // Upper-surface streamlines detach upward into turbulence during stall
        streamLines.forEach(sl => {
          const arr = sl.geo.attributes.position.array;
          const z = sl.zf * effSpan * 0.5;
          for (let i = 0; i < 24; i++) {
            const u = i / 23;
            const x = lerp(-2.0, 3.2, u);
            const overWing = Math.exp(-Math.pow((x - 0.1) / 1.05, 2));
            const baseCurve = wingY + 0.34 + overWing * (0.22 + aoaRad * 0.85);
            const sepLift = ph.stallFrac * smooth(x, -0.35, 1.4) * (0.58 + 0.22 * Math.sin(u * 14 - p * TAU * 3 + sl.zf * 4));
            arr[i * 3] = x;
            arr[i * 3 + 1] = baseCurve + sepLift;
            arr[i * 3 + 2] = z;
          }
          sl.geo.attributes.position.needsUpdate = true;
          sl.mat.color.setHex(ph.stallFrac > 0.35 ? 0xef4444 : 0x2dd4bf);
        });

        // Force vectors
        const lLen = clamp(ph.cl * 1.55, -0.6, 2.35);
        const dLen = clamp(0.28 + ph.cd * 3.1, 0.22, 2.25);
        CAD.updateArrow3D(liftArr, [-0.2, wingY + 0.08, 0], [-0.2, wingY + 0.08 + lLen, 0]);
        CAD.updateArrow3D(dragArr, [-0.2, wingY + 0.08, 0], [-0.2 + dLen, wingY + 0.08, 0]);
      }

      return {
        root, update,
        anchors: () => ({
          wing: [-0.2, wingY + 0.15, 0],
          vortex: [2.2, wingY + 0.15, 1.85],
          stream: [0.8, wingY + 0.72, -0.5],
          forces: [-0.2, wingY + 1.45, 0],
          mount: [-0.2, -1.65, 0]
        })
      };
    },
    readout(state) {
      const ph = wingPhysics(state.params);
      return [
        ['양력계수 C_L', `${ph.cl.toFixed(2)}`],
        ['유도항력 C_Di', `${ph.cdi.toFixed(3)}`],
        ['양항비 L/D', `${ph.ld.toFixed(1)}`],
        ['상태', ph.stallFrac > 0.35 ? '실속(상면 박리)' : '부착 양력 생성']
      ];
    },
    render2D(state) {
      const ph = wingPhysics(state.params);
      const ox = 44, oy = 46, pw = 224, phH = 170;
      const toX = deg => ox + ((deg + 4) / 26) * pw;
      const toY = cl => oy + ((1.65 - cl) / 2.1) * phH;

      const finite = [], twoD = [];
      for (let d = -4; d <= 22; d += 0.5) {
        finite.push([toX(d), toY(ph.clAt(d))]);
        twoD.push([toX(d), toY(clamp(2 * Math.PI * ((d + 2.1) * Math.PI) / 180, -0.45, 1.6))]);
      }

      let inner = S2.axes({
        x: ox, y: oy, w: pw, h: phH,
        xLabel: '받음각 α (°)', yLabel: '양력계수 C_L',
        xTicks: [[4 / 26, '0°'], [14 / 26, '10°'], [19 / 26, '15°'], [24 / 26, '20°']],
        yTicks: [[0.45 / 2.1, '0'], [0.95 / 2.1, '0.5'], [1.45 / 2.1, '1.0'], [1.95 / 2.1, '1.5']]
      });
      inner += `<rect x="${toX(14).toFixed(1)}" y="${oy}" width="${(toX(22) - toX(14)).toFixed(1)}" height="${phH}" fill="#ef4444" opacity="0.14"/>`;
      inner += S2.badge(toX(18), oy + 14, '실속 영역', '#fca5a5');
      inner += S2.polyline(twoD, '#64748b', 1.5, '4 3');
      inner += S2.polyline(finite, ph.stallFrac > 0.35 ? '#ef4444' : '#2dd4bf', 2.5);
      inner += `<circle cx="${toX(ph.aoa).toFixed(1)}" cy="${toY(ph.cl).toFixed(1)}" r="4.8" fill="#f59e0b" stroke="#0b1520" stroke-width="1.5"/>`;

      // Right-hand drag breakdown bars
      const bx = 290, bw = 110;
      inner += `<text x="${bx}" y="58" fill="#e2effa" font-size="11" font-weight="700">항력 분해 (C_D)</text>`;
      const maxD = Math.max(0.18, ph.cd * 1.15);
      const bars = [
        ['형상 C_D0', ph.cd0, '#38bdf8'],
        ['유도 C_Di', ph.cdi, '#f59e0b'],
        ['박리 C_Ds', ph.cdSep, '#ef4444']
      ];
      bars.forEach(([lbl, val, col], i) => {
        const y = 78 + i * 38;
        const w = clamp((val / maxD) * bw, 2, bw);
        inner += `<text x="${bx}" y="${y}" fill="#cbd5e1" font-size="10">${lbl}</text>`;
        inner += `<text x="${bx + bw}" y="${y}" text-anchor="end" fill="${col}" font-size="10" font-weight="700">${val.toFixed(3)}</text>`;
        inner += `<rect x="${bx}" y="${y + 5}" width="${bw}" height="12" rx="3" fill="#162638"/>`;
        inner += `<rect x="${bx}" y="${y + 5}" width="${w.toFixed(1)}" height="12" rx="3" fill="${col}"/>`;
      });
      inner += `<rect x="${bx}" y="196" width="${bw}" height="32" rx="5" fill="#102030" stroke="#1f3448"/>`;
      inner += `<text x="${bx + bw / 2}" y="210" text-anchor="middle" fill="#94a3b8" font-size="9.5">유도 하강각 α_i</text>`;
      inner += `<text x="${bx + bw / 2}" y="223" text-anchor="middle" fill="#5eead4" font-size="11" font-weight="700">${ph.alphaInd.toFixed(2)}°</text>`;

      inner += `<text x="16" y="256" fill="#64748b" font-size="10">--- 2D 이론(a₀=2π)</text>`;
      inner += `<text x="150" y="256" fill="#2dd4bf" font-size="10" font-weight="700">── 유한날개 AR=${ph.ar.toFixed(1)}</text>`;
      inner += `<text x="404" y="256" text-anchor="end" fill="#f59e0b" font-size="10">L/D = ${ph.ld.toFixed(1)}</text>`;

      return S2.wrap(inner, '양력곡선 C_L(α) 및 유도항력', `C_Di = C_L²/(πeAR)`);
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const ph = wingPhysics(state.params || {});
      const idx = stageInfo?.index ?? (p < 0.28 ? 0 : p < 0.56 ? 1 : p < 0.8 ? 2 : 3);
      const wingY = 0.28, chord = 1.65, baseSpan = 3.8;
      const effSpan = baseSpan * clamp(ph.ar / 8, 0.55, 1.38);
      const aoaRad = (ph.aoa * Math.PI) / 180;
      const teX = -0.2 + Math.cos(aoaRad) * (chord * 0.72);
      const teY = wingY - Math.sin(aoaRad) * (chord * 0.72);
      if (idx === 0) {
        return [
          { kind: 'datum', baseFrom: [-1.15, wingY, 0], baseTo: [1.05, wingY, 0], label: `받음각 α ${ph.aoa.toFixed(1)}°`, color: '#f59e0b' },
          { kind: 'vector', from: [-0.2, wingY + 0.08, 0], to: [-0.2, wingY + 0.08 + clamp(ph.cl * 1.4, 0.35, 2.0), 0], label: `양력 C_L ${ph.cl.toFixed(2)}`, color: '#2dd4bf' }
        ];
      }
      if (idx === 1) {
        return [
          { kind: 'pin', at: [teX + 0.9, teY + 0.1, effSpan / 2], label: '익단 와류 핵', color: '#38bdf8' },
          { kind: 'vector', from: [teX - 0.1, teY - 0.25, effSpan / 2 + 0.2], to: [teX - 0.1, teY + 0.35, effSpan / 2 - 0.05], label: '고압→저압 말림', color: '#f97316' }
        ];
      }
      if (idx === 2) {
        return [
          { kind: 'vector', from: [-0.2, wingY + 0.10, 0], to: [-0.2 + clamp(0.30 + ph.cdi * 9.0, 0.30, 1.9), wingY + 0.10, 0], label: `유도항력 C_Di ${ph.cdi.toFixed(3)}`, color: '#f59e0b' },
          { kind: 'datum', baseFrom: [0.05, wingY - 0.14, 0], baseTo: [1.05, wingY - 0.14, 0], basePt: [1.05, wingY - 0.14, 0], currPt: [1.05, wingY - 0.14 - Math.sin((ph.alphaInd * Math.PI) / 180) * 1.15, 0], label: `하강각 α_i ${ph.alphaInd.toFixed(1)}°`, color: '#38bdf8' }
        ];
      }
      return [
        { kind: 'dim', from: [-0.2, wingY + 0.45, -effSpan / 2], to: [-0.2, wingY + 0.45, effSpan / 2], label: `스팬 AR ${ph.ar.toFixed(1)}`, offset: 24, color: '#2dd4bf' },
        { kind: 'pin', at: [0.35, wingY + 0.65, 0], label: ph.stallFrac > 0.35 ? '상면 박리(실속)' : `부착 L/D ${ph.ld.toFixed(1)}`, color: ph.stallFrac > 0.35 ? '#ef4444' : '#2dd4bf' }
      ];
    },
    info: {
      mechanism: '유한날개는 끝단이 열려 있어 고압 하부 공기가 상부 저압 영역으로 돌아 흐르며 익단 와류를 형성합니다. 와류가 유도하는 하강류 때문에 유효 받음각이 α_i = C_L/(πeAR)만큼 줄고, 양력 기울기가 2차원(2π)보다 완만해지며 유도항력 C_Di = C_L²/(πeAR)이 필연적으로 발생합니다. 종횡비(AR)가 큰 글라이더 날개가 유리한 이유입니다.',
      pitfall: '실속(stall)은 비행 속도가 0이 되어서가 아니라 임계 받음각(α ≈ 14°~16°)을 초과해 상면 경계층이 박리되기 때문에 발생합니다. 고속 급기동 중에도 실속이 일어날 수 있습니다.',
      checkQ: '양력계수 C_L이 같을 때 종횡비 AR을 4에서 8로 2배 늘리면 유도항력 C_Di는 어떻게 변하나요?',
      checkA: 'C_Di = C_L²/(πeAR)이므로 AR이 2배가 되면 유도항력 계수는 정확히 절반(50%)으로 줄어듭니다.',
      assumptions: 'NACA 2412 익형, 오스왈드 효율 e=0.85, 프란틀 양력선 근사와 부드러운 실속 모델을 적용한 저속 비압축성 유한날개 모형입니다.',
      refs: [
        ['NASA — Wingtip Vortices', 'https://www.grc.nasa.gov/www/k-12/airplane/vortex.html'],
        ['Wikipedia — Lift-induced drag', 'https://en.wikipedia.org/wiki/Lift-induced_drag']
      ]
    }
  });

  /* ============================================================
   * SCENE 4: supersonic-cd-nozzle
   * ============================================================ */
  const NOZ_AE = 1.6875; // Exact Mach 2.00 design exit for gamma = 1.4
  function nozzleAreaRatio(u) {
    // u in [0,1]: inlet u=0 (2.1), throat u=0.38 (1.0), exit u=1.0 (1.6875)
    if (u <= 0.38) {
      return lerp(2.1, 1.0, smooth(u, 0, 0.38));
    }
    return lerp(1.0, NOZ_AE, smooth(u, 0.38, 1.0));
  }

  function nozzlePhysics(params) {
    const pbp0 = clamp(params.pbp0 !== undefined ? params.pbp0 : 0.16, 0.12, 0.92);
    const M_sup_exit = solveMachFromArea(NOZ_AE, true);  // 2.00
    const M_sub_exit = solveMachFromArea(NOZ_AE, false); // ~0.371
    const P_design = pOverP0(M_sup_exit);                // ~0.1278
    const P_sub_choke = pOverP0(M_sub_exit);             // ~0.909
    const P_ns_exit = P_design * shockP2OverP1(M_sup_exit); // ~0.575

    let regime = 'design';
    let shockU = -1; // inside [0.38, 1.0] if shock inside nozzle
    let shockM1 = 1.0;
    let p02p01 = 1.0;

    if (pbp0 >= P_sub_choke) {
      regime = 'subsonic';
    } else if (pbp0 >= P_ns_exit) {
      regime = 'internal-shock';
      // Bisection for shock Mach M1 in [1.001, M_sup_exit]
      let lo = 1.001, hi = M_sup_exit;
      for (let i = 0; i < 36; i++) {
        const mid = 0.5 * (lo + hi);
        const r02 = shockP02OverP01(mid);
        const aeStar2 = NOZ_AE * r02;
        const mE = solveMachFromArea(aeStar2, false);
        const peP01 = pOverP0(mE) * r02;
        if (peP01 > pbp0) lo = mid; else hi = mid;
      }
      shockM1 = 0.5 * (lo + hi);
      p02p01 = shockP02OverP01(shockM1);
      const aShock = areaMachRatio(shockM1);
      // Locate u in diverging section [0.38, 1.0] matching aShock
      let uLo = 0.38, uHi = 1.0;
      for (let i = 0; i < 32; i++) {
        const um = 0.5 * (uLo + uHi);
        if (nozzleAreaRatio(um) < aShock) uLo = um; else uHi = um;
      }
      shockU = 0.5 * (uLo + uHi);
    } else if (pbp0 < P_design - .005) {
      regime = 'underexpanded';
    } else if (pbp0 > P_design + .005) {
      regime = 'overexpanded';
    } else {
      regime = 'design';
    }

    function evalAt(u) {
      const ar = nozzleAreaRatio(u);
      if (regime === 'subsonic') {
        const me = Math.sqrt(Math.max(1e-4, (Math.pow(pbp0, -(GAMMA - 1) / GAMMA) - 1) * 2 / (GAMMA - 1)));
        const aeOverAStarSub = areaMachRatio(me);
        const M = solveMachFromArea((ar / NOZ_AE) * aeOverAStarSub, false);
        return { u, ar, M, pp0: pOverP0(M), postShock: false };
      }
      if (u <= 0.38) {
        const M = solveMachFromArea(ar, false);
        return { u, ar, M, pp0: pOverP0(M), postShock: false };
      }
      if (regime === 'internal-shock' && u > shockU) {
        const arEff = ar * p02p01;
        const M = solveMachFromArea(arEff, false);
        return { u, ar, M, pp0: pOverP0(M) * p02p01, postShock: true };
      }
      const M = solveMachFromArea(ar, true);
      return { u, ar, M, pp0: pOverP0(M), postShock: false };
    }

    const exitState = evalAt(1.0);
    return { pbp0, regime, shockU, shockM1, p02p01, P_design, P_ns_exit, P_sub_choke, exitState, evalAt };
  }

  function nozzleLabel(ph){
    return {'internal-shock':'내부 수직충격파',subsonic:'아음속(비초킹)',overexpanded:'과팽창 초음속',underexpanded:'부족팽창 초음속',design:'설계 초음속'}[ph.regime];
  }
  window.registerScene({
    id: 'supersonic-cd-nozzle',
    title: '수축-확산(De Laval) 초음속 노즐과 수직충격파',
    enTitle: 'De Laval Supersonic Nozzle & Normal Shock',
    pillar: '유동·열·항공',
    courses: ['항공역학', '유체역학'],
    unit: '11장 · 압축성 유동',
    question: '배압이 설계값보다 높을 때 수축-확산 노즐 내부에 왜 불연속 수직충격파가 생겨 서 있을까요?',
    thumbAt: 0.45,
    camera: { pos: [3.2, 2.0, 7.6], target: [0, -0.25, 0], fov: 36, span: 6.4 },
    hasCutaway: true,
    period: 7,
    variants: [
      { id: 'design', initialExample:true, label: '설계 초음속 팽창(출구 Ma=2.0)', presetParams: { pbp0: 0.13 } },
      { id: 'shock', initialExample:true, label: '과대 배압(내부 수직충격파)', presetParams: { pbp0: 0.72 } }
    ],
    params: [
      { key: 'pbp0', label: '배압비 P_b/P₀', min: 0.12, max: 0.92, step: 0.01, default: 0.13, unit: '—' }
    ],
    stages: [
      { at: 0.0, title: '1. 아음속 수축 가속', desc: '입구(Ma < 1)에서는 단면적이 줄어들수록 유체가 가속되며 정압 P/P₀가 서서히 감소합니다.' },
      { at:.28, title:s=>nozzlePhysics(s.params).regime==='subsonic'?'2. 목 · 비초킹':'2. 목 · 음속 초킹',
        desc:s=>nozzlePhysics(s.params).regime==='subsonic'?'목에서 속도가 가장 높지만 마하수는 1보다 작습니다.':'목이 음속에 도달했습니다. 입구 전압과 전온을 고정하면 배압을 더 낮춰도 질량유량은 일정합니다.' },
      { at:.56, title:s=>nozzlePhysics(s.params).regime==='subsonic'?'3. 확산부 감속':'3. 초음속 팽창',
        desc:s=>nozzlePhysics(s.params).regime==='subsonic'?'통로가 넓어지면 아음속 흐름은 감속하고 정압이 회복됩니다.':'목을 지난 초음속 유동은 통로가 넓어지면서 팽창하고 가속합니다.' },
      { at:.80, title:s=>nozzleLabel(nozzlePhysics(s.params)), desc:s=>({
        'internal-shock':'확산부에서 수직충격파를 지나면 아음속으로 감속합니다. 정압은 급증하고 전압은 감소합니다.',
        subsonic:'노즐 전체가 아음속입니다. 출구 정압은 배압과 같으며 내부에서 압력의 불연속이 없습니다.',
        overexpanded:'출구 정압이 배압보다 낮습니다. 출구까지 초음속을 유지하고 외부에서 압축됩니다.',
        underexpanded:'출구 정압이 배압보다 높아서 외부에서 더 팽창합니다.',
        design:'설계 압력비에 가까워 출구 마하수는 2이고 출구 정압은 배압과 거의 같습니다.'
      })[nozzlePhysics(s.params).regime] }
    ],
    parts: [
      { id: 'nozzle', name: 'De Laval 노즐 본체', role: '수축-목-확산 축대칭 덕트' },
      { id: 'flow', name: '마하수 유동 코어', role: '아음속(청)→음속(녹)→초음속(적)' },
      { id: 'shock', name: '수직충격파 원판', role: '불연속 압력 상승·엔트로피 증가 면' },
      { id: 'plume', name: '출구 팽창·충격파', role: '과팽창 시 노즐 밖 충격파 콘' },
      { id: 'stands', name: '지지 프레임', role: '노즐 하중 바닥 고정' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const yAxis = -0.25;
      const len = 5.6;
      const rScale = 0.62;
      const wallT = 0.14;
      const N = 40;
      const rzPts = [];
      for (let i = 0; i <= N; i++) {
        const u = i / N;
        rzPts.push([Math.sqrt(nozzleAreaRatio(u)) * rScale, -len / 2 + u * len]);
      }
      for (let i = N; i >= 0; i--) {
        const u = i / N;
        rzPts.push([Math.sqrt(nozzleAreaRatio(u)) * rScale + wallT, -len / 2 + u * len]);
      }
      rzPts.push(rzPts[0].slice());

      const nozzle = CAD.lathe(rzPts, 'stock', {
        segs: 42, phiStart: Math.PI * 0.5, phiLength: Math.PI, axis: 'x', cutMat: 'cutCap', partId: 'nozzle'
      });
      nozzle.position.y = yAxis;
      root.add(nozzle);

      if (!ctx.cutaway) {
        const fm = dynMat(0x94a3b8, { transparent: true, opacity: 0.15, depthWrite: false });
        const fShell = CAD.lathe(rzPts.map(p => p.slice()), fm, {
          segs: 32, phiStart: -Math.PI * 0.5, phiLength: Math.PI, axis: 'x', capCut: false, edges: false
        });
        fShell.position.y = yAxis;
        root.add(fShell);
      }

      const rIn = Math.sqrt(nozzleAreaRatio(0)) * rScale + wallT;
      const rStandL = Math.sqrt(nozzleAreaRatio((-2.1 + len / 2) / len)) * rScale + wallT;
      const rStandR = Math.sqrt(nozzleAreaRatio((2.1 + len / 2) / len)) * rScale + wallT;
      root.add(makeFlange(-len / 2 + 0.06, yAxis, rIn + 0.22, rIn - wallT, 0.12, 8, !!ctx.cutaway, 'nozzle'));
      root.add(makeStand(-2.1, yAxis, rStandL, 0.9, 'stands'));
      root.add(makeStand(2.1, yAxis, rStandR, 0.9, 'stands'));

      // Throat ring marker
      const rTh = rScale + wallT + 0.04;
      const thRing = CAD.tubeHollow(rTh + 0.05, rTh - 0.02, 0.08, 'brass', {
        segs: 36, phiStart: ctx.cutaway ? Math.PI * 0.5 : 0, phiLength: ctx.cutaway ? Math.PI : TAU, axis: 'x', edges: false
      });
      thRing.position.set(-len / 2 + 0.38 * len, yAxis, 0);
      root.add(thRing);

      // Colored vertex-color internal Mach flow core
      const segU = 48, segR = 20;
      const corePos = new Float32Array((segU + 1) * (segR + 1) * 3);
      const coreCol = new Float32Array((segU + 1) * (segR + 1) * 3);
      const coreIdx = [];
      for (let i = 0; i <= segU; i++) {
        const u = i / segU;
        const x = -len / 2 + u * len;
        const r = Math.sqrt(nozzleAreaRatio(u)) * rScale * 0.94;
        for (let j = 0; j <= segR; j++) {
          const phi = lerp(Math.PI * 0.52, Math.PI * 1.48, j / segR);
          const idx = i * (segR + 1) + j;
          corePos[idx * 3] = x;
          corePos[idx * 3 + 1] = yAxis + r * Math.sin(phi);
          corePos[idx * 3 + 2] = r * Math.cos(phi);
        }
      }
      for (let i = 0; i < segU; i++) {
        for (let j = 0; j < segR; j++) {
          const a = i * (segR + 1) + j;
          const b = a + 1, c = a + (segR + 1), d = c + 1;
          coreIdx.push(a, c, b, b, c, d);
        }
      }
      const coreGeo = new T.BufferGeometry();
      coreGeo.setAttribute('position', new T.BufferAttribute(corePos, 3));
      coreGeo.setAttribute('color', new T.BufferAttribute(coreCol, 3));
      coreGeo.setIndex(coreIdx);
      coreGeo.computeVertexNormals();
      const coreMat = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.62, side: T.DoubleSide, depthWrite: false });
      const coreMesh = new T.Mesh(coreGeo, coreMat);
      CAD.tag(coreMesh, 'flow');
      root.add(coreMesh);

      // Normal shock disc
      const shockGrp = new T.Group();
      const shockDisc = new T.Mesh(
        new T.CircleGeometry(1, 36),
        dynMat(0xef4444, { transparent: true, opacity: 0.72, emissive: 0xdc2626, emissiveIntensity: 0.65, depthWrite: false })
      );
      shockDisc.rotation.y = Math.PI / 2;
      const shockRing = CAD.tubeHollow(1.04, 0.94, 0.06, dynMat(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 0.8 }), { segs: 36, axis: 'x', edges: false });
      shockGrp.add(shockDisc, shockRing);
      CAD.tag(shockGrp, 'shock');
      root.add(shockGrp);

      // Exit plume shock diamond cone (visible when supersonic & overexpanded)
      const plumeGrp = new T.Group();
      const diamondMat = dynMat(0xf59e0b, { transparent: true, opacity: 0.34, emissive: 0xf97316, emissiveIntensity: 0.45, depthWrite: false });
      const cone1 = new T.Mesh(new T.ConeGeometry(Math.sqrt(NOZ_AE) * rScale * 0.92, 1.45, 24, 1, true), diamondMat);
      cone1.rotation.z = -Math.PI / 2;
      cone1.position.x = len / 2 + 0.72;
      const cone2 = new T.Mesh(new T.ConeGeometry(Math.sqrt(NOZ_AE) * rScale * 0.78, 1.15, 24, 1, true), diamondMat);
      cone2.rotation.z = Math.PI / 2;
      cone2.position.x = len / 2 + 1.98;
      plumeGrp.add(cone1, cone2);
      plumeGrp.position.y = yAxis;
      CAD.tag(plumeGrp, 'plume');
      root.add(plumeGrp);

      // Animated particles racing inside nozzle with speed-weighted transit map
      const pGeo = new T.SphereGeometry(0.044, 8, 8);
      const parts = [];
      for (let i = 0; i < 42; i++) {
        const pm = dynMat(0xe0f2fe, { emissive: 0x38bdf8, emissiveIntensity: 0.4 });
        const m = new T.Mesh(pGeo, pm);
        CAD.tag(m, 'flow');
        root.add(m);
        parts.push({ m, pm, phase: i / 42, rf: ((i % 5) - 2) * 0.28, zf: -0.25 - (i % 3) * 0.22 });
      }
      let cachedPbp0 = -1;
      let nozzleRoute = null;

      function update(state) {
        const ph = nozzlePhysics(state.params);
        const p = clamp(state.p, 0, 1);

        // Update vertex colors along Mach number
        for (let i = 0; i <= segU; i++) {
          const u = i / segU;
          const st = ph.evalAt(u);
          const mn = clamp(st.M / 2.05, 0, 1);
          const c = CAD.heatColor(mn);
          for (let j = 0; j <= segR; j++) {
            const idx = i * (segR + 1) + j;
            coreCol[idx * 3] = c.r; coreCol[idx * 3 + 1] = c.g; coreCol[idx * 3 + 2] = c.b;
          }
        }
        coreGeo.attributes.color.needsUpdate = true;

        // Shock disc placement
        if (ph.regime === 'internal-shock') {
          shockGrp.visible = true;
          const sx = -len / 2 + ph.shockU * len;
          const sr = Math.sqrt(nozzleAreaRatio(ph.shockU)) * rScale * 0.96;
          shockGrp.position.set(sx, yAxis, 0);
          shockGrp.scale.set(1, sr * (1 + 0.025 * Math.sin(p * TAU * 4)), sr * (1 + 0.025 * Math.sin(p * TAU * 4)));
        } else {
          shockGrp.visible = false;
        }

        // The ideally expanded jet has no external shock cells; underexpanded expands outward, overexpanded contracts inward.
        plumeGrp.visible = ph.regime === 'overexpanded' || ph.regime === 'underexpanded';
        cone1.rotation.z = ph.regime === 'underexpanded' ? Math.PI / 2 : -Math.PI / 2;
        cone2.rotation.z = ph.regime === 'underexpanded' ? -Math.PI / 2 : Math.PI / 2;
        diamondMat.opacity = ph.regime === 'overexpanded' ? 0.36 : 0.24;

        // Speed-weighted particles (V/a0 = M / sqrt(1 + 0.2*M^2))
        if (Math.abs(cachedPbp0 - ph.pbp0) > 1e-4 || !nozzleRoute) {
          cachedPbp0 = ph.pbp0;
          nozzleRoute = transitMap(u => {
            const m = Math.max(0.08, ph.evalAt(u).M);
            return m / Math.sqrt(1 + 0.5 * (GAMMA - 1) * m * m);
          }, 192);
        }
        parts.forEach(pt => {
          const u = nozzleRoute((pt.phase + p * 0.95) % 1);
          const st = ph.evalAt(u);
          const rr = Math.sqrt(nozzleAreaRatio(u)) * rScale;
          pt.m.position.set(-len / 2 + u * len, yAxis + pt.rf * rr * 0.72, pt.zf * rr * 0.55);
          const c = CAD.heatColor(clamp(st.M / 2.05, 0, 1));
          pt.pm.color.copy(c);
          pt.m.scale.set(1 + clamp(st.M, 0, 2) * 0.8, 0.85, 0.85);
        });
      }

      return {
        root, update,
        anchors: state => {
          const ph = nozzlePhysics(state.params);
          return {
            nozzle: [-1.4, yAxis + 0.95, -0.2],
            flow: [-0.7, yAxis, -0.1],
            shock: shockGrp.visible ? [-len / 2 + ph.shockU * len, yAxis + 0.65, 0] : null,
            plume: plumeGrp.visible ? [len / 2 + 0.9, yAxis, 0] : null,
            stands: [-2.1, -1.75, 0]
          };
        }
      };
    },
    readout(state) {
      const ph = nozzlePhysics(state.params);
      const rLbl = nozzleLabel(ph);
      return [
        ['출구 마하수 Ma_e', `${ph.exitState.M.toFixed(2)}`],
        ['출구 압력비 P_e/P₀', `${ph.exitState.pp0.toFixed(3)}`],
        ['충격파 전 Ma₁', ph.regime === 'internal-shock' ? ph.shockM1.toFixed(2) : '—'],
        ['유동 모드', rLbl]
      ];
    },
    render2D(state) {
      const ph = nozzlePhysics(state.params);
      const ox = 46, oy = 46, pw = 328, phH = 152;
      const toX = u => ox + u * pw;
      const toYP = pp => oy + (1 - clamp(pp, 0, 1)) * phH;
      const toYM = m => oy + (1 - clamp(m, 0, 2.2) / 2.2) * phH;

      const pPts = [], mPts = [];
      for (let i = 0; i <= 80; i++) {
        const u = i / 80;
        const st = ph.evalAt(u);
        pPts.push([toX(u), toYP(st.pp0)]);
        mPts.push([toX(u), toYM(st.M)]);
      }

      let inner = S2.axes({
        x: ox, y: oy, w: pw, h: phH,
        xLabel: '', yLabel: 'P/P₀',
        xTicks: [[0, '입구'], [0.38, '목 A*'], [1, '출구']],
        yTicks: [[0, '0'], [0.5, '0.5'], [1, '1.0']]
      });
      // Right Y-axis ticks for Mach
      [0, 1, 2].forEach(mv => {
        const yy = toYM(mv);
        inner += `<line x1="${ox + pw}" y1="${yy.toFixed(1)}" x2="${ox + pw + 4}" y2="${yy.toFixed(1)}" stroke="#f59e0b"/>`;
        inner += `<text x="${ox + pw + 6}" y="${(yy + 3.5).toFixed(1)}" fill="#f59e0b" font-size="9.5">${mv}</text>`;
      });
      inner += `<text x="${ox + pw + 4}" y="${oy - 6}" fill="#f59e0b" font-size="10">Ma</text>`;

      // Ma=1 line & target back pressure line
      inner += `<line x1="${ox}" y1="${toYM(1).toFixed(1)}" x2="${ox + pw}" y2="${toYM(1).toFixed(1)}" stroke="#475569" stroke-width="0.9" stroke-dasharray="3 3"/>`;
      inner += `<line x1="${ox}" y1="${toYP(ph.pbp0).toFixed(1)}" x2="${ox + pw}" y2="${toYP(ph.pbp0).toFixed(1)}" stroke="#38bdf8" stroke-width="1" stroke-dasharray="4 3" opacity="0.65"/>`;

      if (ph.regime === 'internal-shock') {
        const sx = toX(ph.shockU);
        inner += `<line x1="${sx.toFixed(1)}" y1="${oy}" x2="${sx.toFixed(1)}" y2="${oy + phH}" stroke="#ef4444" stroke-width="1.4" stroke-dasharray="3 2"/>`;
        inner += S2.badge(sx, oy + 12, '수직충격파', '#fca5a5');
      }

      inner += S2.polyline(pPts, '#38bdf8', 2.4);
      inner += S2.polyline(mPts, '#f59e0b', 2.3);

      // Nozzle silhouette strip below
      const cy = 232;
      const topL = [], botL = [];
      for (let i = 0; i <= 36; i++) {
        const u = i / 36;
        const r = Math.sqrt(nozzleAreaRatio(u)) * 10;
        topL.push([toX(u), cy - r]);
        botL.push([toX(u), cy + r]);
      }
      inner += S2.polygon(topL.concat(botL.reverse()), 'rgba(148,163,184,0.16)', '#64748b', 1.1);
      inner += `<text x="16" y="258" fill="#38bdf8" font-size="10" font-weight="700">── 압력비 P/P₀</text>`;
      inner += `<text x="132" y="258" fill="#f59e0b" font-size="10" font-weight="700">── 마하수 Ma</text>`;
      inner += `<text x="404" y="258" text-anchor="end" fill="#94a3b8" font-size="10">설계값 P_e/P₀ = ${ph.P_design.toFixed(3)}</text>`;

      return S2.wrap(inner, '축방향 압력비 P/P₀ · 마하수 Ma 선도', `P_b/P₀ = ${ph.pbp0.toFixed(2)}`);
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const ph = nozzlePhysics(state.params || {});
      const idx = stageInfo?.index ?? (p < 0.28 ? 0 : p < 0.56 ? 1 : p < 0.8 ? 2 : 3);
      const yAxis = -0.25, len = 5.6, rScale = 0.62;
      const xAt = u => -len / 2 + u * len;
      const rAt = u => Math.sqrt(nozzleAreaRatio(u)) * rScale;
      if (idx === 0) {
        return [
          { kind: 'dim', from: [xAt(0.06), yAxis - rAt(0.06), 0.12], to: [xAt(0.06), yAxis + rAt(0.06), 0.12], label: '입구 면적 A_in', offset: 26, color: '#38bdf8' },
          { kind: 'vector', from: [xAt(0.06), yAxis, 0.2], to: [xAt(0.24), yAxis, 0.2], label: '아음속 가속 Ma<1', color: '#38bdf8' }
        ];
      }
      if (idx === 1) {
        return [
          { kind: 'dim', from: [xAt(0.38), yAxis - rAt(0.38), 0.1], to: [xAt(0.38), yAxis + rAt(0.38), 0.1], label: '목 단면 A*', offset: 26, color: '#f59e0b' },
          { kind: 'datum', baseFrom: [xAt(0.38), yAxis - rAt(0.38) - 0.35, 0], baseTo: [xAt(0.38), yAxis + rAt(0.38) + 0.35, 0], label: ph.regime === 'subsonic' ? '목 비초킹 Ma<1' : '음속 초킹 Ma=1', color: '#2dd4bf' }
        ];
      }
      if (idx === 2) {
        const isIntShock = ph.regime === 'internal-shock';
        const vecEndU = isIntShock ? Math.max(0.49, ph.shockU - 0.03) : 0.82;
        const vecLabel = ph.regime === 'subsonic' ? '아음속 감속' : (isIntShock ? '충격파 전 초음속' : '초음속 팽창 가속');
        return [
          { kind: 'vector', from: [xAt(0.44), yAxis, 0.2], to: [xAt(vecEndU), yAxis, 0.2], label: vecLabel, color: ph.regime === 'subsonic' ? '#38bdf8' : '#f97316' },
          { kind: 'dim', from: [xAt(0.95), yAxis - rAt(0.95), 0.1], to: [xAt(0.95), yAxis + rAt(0.95), 0.1], label: 'A_e/A* 1.69', offset: 18, color: '#f59e0b' }
        ];
      }
      if (ph.regime === 'internal-shock') {
        const sx = xAt(ph.shockU);
        const sr = rAt(ph.shockU);
        return [
          { kind: 'datum', baseFrom: [sx, yAxis - sr - 0.28, 0.05], baseTo: [sx, yAxis + sr + 0.28, 0.05], label: `충격파 Ma₁ ${ph.shockM1.toFixed(2)}`, color: '#ef4444' },
          { kind: 'pin', at: [sx, yAxis + 0.25, 0.15], label: '압력 급증·전압 감소', color: '#f59e0b' }
        ];
      }
      return [
        { kind: 'vector', from: [xAt(0.95), yAxis, 0.18], to: [xAt(1) + 0.9, yAxis, 0.18], label: `출구 Ma ${ph.exitState.M.toFixed(2)}`, color: '#f97316' },
        { kind: 'pin', at: [xAt(1) + 0.15, yAxis + rAt(1) * 0.5, 0.1], label: nozzleLabel(ph), color: '#2dd4bf' }
      ];
    },
    info: {
      mechanism: '압축성 유동은 면적-마하 관계 dA/A = (Ma²−1) dV/V를 따릅니다. 아음속(Ma<1)에서는 단면이 좁아져야 빨라지지만 초음속(Ma>1)에서는 단면이 넓어져야 가속됩니다. 배압을 높이면 출구 밖의 압축파가 출구에 도달한 뒤 확산부 안에 수직충격파가 생깁니다. 배압이 더 높아져 비초킹 상태가 되면 전 구간이 아음속으로 바뀝니다.',
      pitfall: '노즐이 초킹(목 Ma=1)된 뒤에도 배압을 더 낮추면 유량이 계속 늘어난다고 오해하기 쉽습니다. 상류 조건(P₀, T₀)이 같으면 목의 음속 초킹 이후 질량유량은 더 이상 증가하지 않습니다.',
      checkQ: '수직충격파를 통과한 직후 유동의 마하수와 정압은 각각 어떻게 변하나요?',
      checkA: '마하수는 초음속(Ma₁>1)에서 아음속(Ma₂<1)으로 급감하고, 정압(P₂>P₁)과 온도(T₂>T₁)는 불연속으로 급상승하며 총압 P₀는 감소합니다.',
      assumptions: '공기(γ=1.4) 1차원 등엔트로피 유동 및 이상 수직충격파 해석해입니다. 출구 면적비 A_e/A*=1.6875(설계 출구 Ma=2.00, P_e/P₀=0.128, 출구충격 P_b/P₀=0.575) 기준입니다.',
      refs: [
        ['NASA — Converging-Diverging Nozzle', 'https://www.grc.nasa.gov/www/k-12/airplane/nozzled.html'],
        ['Wikipedia — De Laval nozzle', 'https://en.wikipedia.org/wiki/De_Laval_nozzle']
      ]
    }
  });

  /* ============================================================
   * SCENE 5: fin-conduction-viewfactor
   * ============================================================ */
  function finRadPhysics(params) {
    const hVal = clamp(params.hVal !== undefined ? params.hVal : 55, 10, 150);
    const lw = clamp(params.lw !== undefined ? params.lw : 0.9, 0.4, 2.5);

    const L = 0.08, t = 0.004, w = 0.04;
    const Tb = 100, Tinf = 25, thetaB = Tb - Tinf;
    const P = 2 * (w + t), Ac = w * t;
    const calcFin = k => {
      const m = Math.sqrt((hVal * P) / (k * Ac));
      const mL = m * L;
      const eta = Math.tanh(mL) / Math.max(1e-6, mL);
      const q = Math.sqrt(hVal * P * k * Ac) * thetaB * Math.tanh(mL);
      const tipFrac = 1 / Math.cosh(mL);
      return { k, m, mL, eta, q, tipFrac, tipT: Tinf + thetaB * tipFrac, thetaFrac: u => Math.cosh(m * L * (1 - u)) / Math.cosh(mL) };
    };
    const cu = calcFin(400);
    const ss = calcFin(15);
    const F12 = viewFactorParallelPlates(lw);
    return { hVal, lw, L, Tb, Tinf, cu, ss, F12 };
  }

  window.registerScene({
    id: 'fin-conduction-viewfactor',
    title: '방열 핀 3D 온도 구배와 복사 형태계수 F₁₂',
    enTitle: 'Heat Sink Fin Conduction & View Factor',
    pillar: '유동·열·항공',
    courses: ['열전달'],
    unit: '3·13장 · 핀·복사',
    question: '열전도도가 다른 핀의 온도 분포와 두 표면 거리비에 따른 복사 에너지 도달률 F₁₂는 어떻게 변할까요?',
    thumbAt: 0.45,
    camera: { pos: [3.8, 2.4, 7.0], target: [0, -0.25, 0], fov: 36, span: 6.4 },
    hasCutaway: false,
    period: 8,
    variants: [
      { id: 'fin', hiddenParams:['lw'], label: '방열 핀 온도장(Cu vs SS)', presetParams: { hVal: 55, lw: 0.9 } },
      { id: 'rad', hiddenParams:['hVal'],
        stages:[
          {at:0,title:'복사 방출',desc:'판 1에서 나온 복사선 가운데 일부가 마주 보는 판 2에 닿습니다.'},
          {at:.28,title:'도달과 이탈',desc:'주황색 선은 판 2에 도달하고 회색 선은 주변으로 나갑니다. 선은 중앙에서 출발한 경로의 예입니다.'},
          {at:.56,title:'형태계수',desc:'형태계수는 판 1 전체에서 방출한 복사 에너지 중 판 2에 직접 도달하는 비율입니다.'},
          {at:.8,title:'거리비 H/W',desc:'두 판을 멀리 떼면 판 2가 차지하는 입체각이 작아져 형태계수가 감소합니다.'}
        ], label: '복사 형태계수 F₁₂(평행 판)', presetParams: { hVal: 55, lw: 0.9 } }
    ],
    params: [
      { key: 'hVal', label: '대류 계수 h', min: 10, max: 150, step: 5, default: 55, unit: 'W/m²K' },
      { key: 'lw', label: '판 거리비 H/W', min: 0.4, max: 2.5, step: 0.05, default: 0.9, unit: '—' }
    ],
    stages: [
      { at: 0.0, title: '1. 열원 기저 · 방출 시작', desc: '핀 밑면에서 열이 전도되고 표면에서는 주변 공기로 열이 빠져나갑니다.' },
      { at: 0.28, title: '2. 열전도도 차이와 온도 구배', desc: '구리(Cu, k=400)는 끝단까지 뜨겁게 열을 퍼뜨리지만 스테인리스강(SS, k=15)은 뿌리 근처에서 온도가 급락합니다.' },
      { at: 0.56, title: '3. 대류 계수 · 핀 효율 η_f', desc: 'h가 커지면 표면 방열이 강해지지만 mL이 커져 끝단 온도가 떨어지므로 핀 효율 η_f = tanh(mL)/(mL)는 감소합니다.' },
      { at:.80,title:'4. 끝단 온도 비교',desc:'대류 계수가 같을 때 열전도도가 큰 구리 핀의 끝단 온도가 더 높습니다.' }
    ],
    parts: [
      { id: 'base', name: '가열 기저 / 레일', role: '일정 온도 열원 및 지지대' },
      { id: 'cu', name: '구리 핀 / 판 1', role: '고열전도(k=400) / 복사 방출면' },
      { id: 'ss', name: 'SS 핀 / 판 2', role: '저열전도(k=15) / 복사 수신면' },
      { id: 'rays', name: '열흐름 / 복사선', role: '대류 손실 및 판 간 도달/이탈 선' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isRad = ctx.variantId === 'rad';

      if (!isRad) {
        const yFloor = FLOOR_Y;
        const baseW = 5.4, baseH = 0.55, baseD = 2.6;
        const baseTop = yFloor + 0.35 + baseH;
        const pedestal = CAD.box(5.8, 0.35, 3.0, 'dark', { bevel: 0.02, partId: 'base' });
        pedestal.position.set(0, yFloor + 0.175, 0);
        const hotBase = CAD.box(baseW, baseH, baseD, dynMat(0xf97316, { emissive: 0x9a3412, emissiveIntensity: 0.38 }), { bevel: 0.02, partId: 'base' });
        hotBase.position.set(0, yFloor + 0.35 + baseH / 2, 0);
        root.add(pedestal, hotBase);

        // Two arrays of 4 fins: left = Copper, right = Stainless Steel
        const finH = 2.55, finT = 0.16, finD = 1.65;
        function buildFinMesh(partId) {
          const g = new T.BoxGeometry(finT, finH, finD, 1, 20, 1);
          const pos = g.attributes.position;
          const cols = new Float32Array(pos.count * 3);
          g.setAttribute('color', new T.BufferAttribute(cols, 3));
          const m = new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.32, roughness: 0.36 });
          const mesh = new T.Mesh(g, m);
          CAD.tag(mesh, partId);
          return { mesh, g, pos, cols };
        }

        const cuFins = [], ssFins = [];
        for (let i = 0; i < 4; i++) {
          const fxL = -2.0 + i * 0.52;
          const fCu = buildFinMesh('cu');
          fCu.mesh.position.set(fxL, baseTop + finH / 2, 0);
          root.add(fCu.mesh);
          cuFins.push(fCu);

          const fxR = 0.44 + i * 0.52;
          const fSS = buildFinMesh('ss');
          fSS.mesh.position.set(fxR, baseTop + finH / 2, 0);
          root.add(fSS.mesh);
          ssFins.push(fSS);
        }

        // Convection rising ribbons
        const puffs = [];
        const pGeo = new T.SphereGeometry(0.055, 8, 8);
        for (let i = 0; i < 20; i++) {
          const isCu = i < 10;
          const pm = dynMat(isCu ? 0xfb923c : 0x38bdf8, { transparent: true, opacity: 0.55 });
          const m = new T.Mesh(pGeo, pm);
          CAD.tag(m, 'rays');
          root.add(m);
          puffs.push({ m, isCu, phase: (i % 10) / 10, x0: isCu ? (-2.0 + (i % 4) * 0.52) : (0.44 + (i % 4) * 0.52), z0: ((i % 3) - 1) * 0.48 });
        }

        function paintFin(fin, calc) {
          for (let i = 0; i < fin.pos.count; i++) {
            const u = clamp((fin.pos.getY(i) + finH / 2) / finH, 0, 1);
            const tf = calc.thetaFrac(u);
            const c = CAD.heatColor(tf);
            fin.cols[i * 3] = c.r; fin.cols[i * 3 + 1] = c.g; fin.cols[i * 3 + 2] = c.b;
          }
          fin.g.attributes.color.needsUpdate = true;
        }

        function update(state) {
          const ph = finRadPhysics(state.params);
          const p = clamp(state.p, 0, 1);
          cuFins.forEach(f => paintFin(f, ph.cu));
          ssFins.forEach(f => paintFin(f, ph.ss));

          puffs.forEach(pf => {
            const u = (pf.phase + p * 1.4) % 1;
            const sway = Math.sin(u * TAU * 1.5 + pf.x0) * 0.10;
            pf.m.position.set(pf.x0 + sway, baseTop + 0.35 + u * (finH + 0.45), pf.z0);
            pf.m.scale.setScalar((1 - u * 0.6) * (pf.isCu ? 1.15 : 0.72));
          });
        }

        return {
          root, update,
          anchors: () => ({
            base: [0, FLOOR_Y + 0.65, 1.2],
            cu: [-1.2, baseTop + finH * 0.72, 0.75],
            ss: [1.2, baseTop + finH * 0.72, 0.75],
            rays: [-1.2, baseTop + finH + 0.25, 0]
          })
        };
      } else {
        // Radiation view factor between two parallel plates
        const plateSize = 2.0;
        const yMid = 0.05;
        const rail = CAD.box(6.0, 0.16, 1.1, 'dark', { bevel: 0.02, partId: 'base' });
        rail.position.set(0, FLOOR_Y + 0.08, 0);
        root.add(rail);

        const makePlate = (mat, partId) => {
          const grp = new T.Group();
          const slab = CAD.box(0.14, plateSize, plateSize, mat, { bevel: 0.02 });
          slab.position.set(0, yMid, 0);
          const legH = Math.max(0.2, (yMid - plateSize / 2) - (FLOOR_Y + 0.16));
          const leg = CAD.box(0.16, legH, 0.38, 'die', { bevel: 0.01 });
          leg.position.set(0, FLOOR_Y + 0.16 + legH / 2, 0);
          grp.add(slab, leg);
          CAD.tag(grp, partId);
          return grp;
        };

        const mat1 = dynMat(0xf97316, { emissive: 0xc2410c, emissiveIntensity: 0.55 });
        const mat2 = dynMat(0x38bdf8, { emissive: 0x0369a1, emissiveIntensity: 0.22 });
        const plate1 = makePlate(mat1, 'cu');
        const plate2 = makePlate(mat2, 'ss');
        root.add(plate1, plate2);

        // Fan of 36 rays emitted from center of plate 1
        const rays = [];
        for (let i = 0; i < 36; i++) {
          const iy = Math.floor(i / 6) / 5 - 0.5;
          const iz = (i % 6) / 5 - 0.5;
          const dir = new T.Vector3(1.0, iy * 2.2, iz * 2.2).normalize();
          const geo = new T.BufferGeometry();
          geo.setAttribute('position', new T.BufferAttribute(new Float32Array(6), 3));
          const mat = new T.LineBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.8 });
          const ln = new T.Line(geo, mat);
          CAD.tag(ln, 'rays');
          root.add(ln);
          rays.push({ geo, mat, dir });
        }

        function update(state) {
          const ph = finRadPhysics(state.params);
          const p = clamp(state.p, 0, 1);
          const dist = ph.lw * plateSize;
          const x1 = -dist / 2;
          const x2 = dist / 2;
          plate1.position.x = x1;
          plate2.position.x = x2;

          // Warm plate 2 based on view factor F12
          const c2 = CAD.heatColor(clamp(ph.F12 * 1.45, 0.08, 0.92));
          mat2.color.copy(c2);
          mat2.emissive.copy(c2).multiplyScalar(0.32);

          // Trace rays and color HIT (amber) vs MISS (cool blue-gray)
          rays.forEach((r, idx) => {
            const arr = r.geo.attributes.position.array;
            const tHit = (x2 - x1) / Math.max(0.05, r.dir.x);
            const hitY = r.dir.y * tHit;
            const hitZ = r.dir.z * tHit;
            const isHit = Math.abs(hitY) <= plateSize / 2 && Math.abs(hitZ) <= plateSize / 2;
            const pulse = 0.82 + 0.18 * Math.sin(p * TAU * 2 + idx * 0.5);
            const endT = isHit ? tHit : Math.min(tHit * 1.25, 3.6);
            arr[0] = x1 + 0.07; arr[1] = yMid; arr[2] = 0;
            arr[3] = x1 + r.dir.x * endT;
            arr[4] = yMid + r.dir.y * endT;
            arr[5] = r.dir.z * endT;
            r.geo.attributes.position.needsUpdate = true;
            r.mat.color.setHex(isHit ? 0xf59e0b : 0x475569);
            r.mat.opacity = isHit ? 0.9 * pulse : 0.36;
          });
        }

        return {
          root, update,
          anchors: state => {
            const d = finRadPhysics(state.params).lw * plateSize;
            return {
              base: [0, FLOOR_Y + 0.15, 0.5],
              cu: [-d / 2, yMid + 0.95, 0.5],
              ss: [d / 2, yMid + 0.95, 0.5],
              rays: [0, yMid + 0.25, 0]
            };
          }
        };
      }
    },
    readout(state) {
      const ph = finRadPhysics(state.params);
      if (state.variantId === 'rad') {
        return [
          ['거리비 H/W', `${ph.lw.toFixed(2)}`],
          ['형태계수 F₁₂', `${ph.F12.toFixed(3)}`],
          ['주변 이탈 F₁s', `${(1 - ph.F12).toFixed(3)}`],
          ['합계 검증', `${(ph.F12 + (1 - ph.F12)).toFixed(2)}`]
        ];
      }
      return [
        ['Cu 효율 η_f', `${(ph.cu.eta * 100).toFixed(1)}%`],
        ['SS 효율 η_f', `${(ph.ss.eta * 100).toFixed(1)}%`],
        ['Cu 끝단 온도', `${ph.cu.tipT.toFixed(1)} °C`],
        ['SS 끝단 온도', `${ph.ss.tipT.toFixed(1)} °C`]
      ];
    },
    render2D(state) {
      const ph = finRadPhysics(state.params);
      if (state.variantId === 'rad') {
        const ox = 46, oy = 46, pw = 348, phH = 166;
        const toX = hw => ox + ((hw - 0.2) / 2.4) * pw;
        const toY = f => oy + (1 - clamp(f, 0, 1)) * phH;

        const pts = [];
        for (let i = 0; i <= 60; i++) {
          const hw = lerp(0.2, 2.6, i / 60);
          pts.push([toX(hw), toY(viewFactorParallelPlates(hw))]);
        }

        let inner = S2.axes({
          x: ox, y: oy, w: pw, h: phH,
          xLabel: '거리비 H / W', yLabel: '형태계수 F₁₂',
          xTicks: [[0.3 / 2.4, '0.5'], [0.8 / 2.4, '1.0'], [1.3 / 2.4, '1.5'], [1.8 / 2.4, '2.0'], [2.3 / 2.4, '2.5']],
          yTicks: [[0, '0'], [0.2, '0.2'], [0.5, '0.5'], [1, '1.0']]
        });
        // Classic textbook reference H/W=1 -> F12=0.200
        inner += `<circle cx="${toX(1).toFixed(1)}" cy="${toY(0.200).toFixed(1)}" r="3.4" fill="#64748b"/>`;
        inner += `<text x="${(toX(1) + 8).toFixed(1)}" y="${(toY(0.200) - 5).toFixed(1)}" fill="#94a3b8" font-size="9.5">기준 (1.0, 0.200)</text>`;
        inner += S2.polyline(pts, '#f59e0b', 2.5);
        inner += `<circle cx="${toX(ph.lw).toFixed(1)}" cy="${toY(ph.F12).toFixed(1)}" r="5" fill="#2dd4bf" stroke="#0b1520" stroke-width="1.5"/>`;
        inner += `<text x="16" y="256" fill="#f59e0b" font-size="10" font-weight="700">── 평행 동일 정사각판 F₁₂</text>`;
        inner += `<text x="404" y="256" text-anchor="end" fill="#5eead4" font-size="10" font-weight="700">F₁₂ = ${ph.F12.toFixed(3)} · 이탈 = ${(1 - ph.F12).toFixed(3)}</text>`;
        return S2.wrap(inner, '복사 형태계수 F₁₂(H/W)', '합산 규칙 F₁₂ + F₁s = 1');
      }

      const ox = 48, oy = 46, pw = 346, phH = 166;
      const toX = u => ox + u * pw;
      const toY = tf => oy + (1 - clamp(tf, 0, 1)) * phH;
      const cuPts = [], ssPts = [];
      for (let i = 0; i <= 40; i++) {
        const u = i / 40;
        cuPts.push([toX(u), toY(ph.cu.thetaFrac(u))]);
        ssPts.push([toX(u), toY(ph.ss.thetaFrac(u))]);
      }

      let inner = S2.axes({
        x: ox, y: oy, w: pw, h: phH,
        xLabel: '핀 위치 x / L', yLabel: 'θ / θ_b',
        xTicks: [[0, '뿌리 0'], [0.5, '0.5'], [1, '끝단 1.0']],
        yTicks: [[0, '0'], [0.5, '0.5'], [1, '1.0']]
      });
      inner += S2.polyline(cuPts, '#f59e0b', 2.6);
      inner += S2.polyline(ssPts, '#38bdf8', 2.6);
      inner += S2.badge(toX(0.76), toY(ph.cu.thetaFrac(0.76)) - 10, `Cu (η=${(ph.cu.eta * 100).toFixed(0)}%)`, '#fbbf24');
      inner += S2.badge(toX(0.50), toY(ph.ss.thetaFrac(0.50)) - 10, `SS (η=${(ph.ss.eta * 100).toFixed(0)}%)`, '#7dd3fc');
      inner += `<text x="16" y="256" fill="#f59e0b" font-size="10" font-weight="700">── 구리 q=${ph.cu.q.toFixed(1)} W</text>`;
      inner += `<text x="172" y="256" fill="#38bdf8" font-size="10" font-weight="700">── SS q=${ph.ss.q.toFixed(1)} W</text>`;
      inner += `<text x="404" y="256" text-anchor="end" fill="#94a3b8" font-size="10">h = ${ph.hVal} W/m²K</text>`;
      return S2.wrap(inner, '무차원 핀 온도 θ/θ_b = cosh m(L−x)/cosh mL', '단열 끝단 해석해');
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const ph = finRadPhysics(state.params || {});
      const isRad = state.variantId === 'rad';
      const idx = stageInfo?.index ?? (p < 0.28 ? 0 : p < 0.56 ? 1 : p < 0.8 ? 2 : 3);
      if (isRad) {
        const plateSize = 2.0, yMid = 0.05;
        const dist = ph.lw * plateSize;
        const x1 = -dist / 2, x2 = dist / 2;
        if (idx === 0) {
          return [
            { kind: 'dim', from: [x1, yMid + plateSize / 2, 0.2], to: [x2, yMid + plateSize / 2, 0.2], label: `H/W ${ph.lw.toFixed(2)}`, offset: 24, color: '#38bdf8' },
            { kind: 'vector', from: [x1 + 0.02, yMid, 0.1], to: [x2 - 0.02, yMid, 0.1], label: '방출 복사선', color: '#f59e0b' }
          ];
        }
        if (idx === 1) {
          return [
            { kind: 'pin', at: [x2, yMid + plateSize / 2, 0.15], label: '판 2 상단 경계', color: '#f97316' },
            { kind: 'datum', baseFrom: [x1, yMid, 0], baseTo: [x2, yMid, 0], label: '대향판 중심축', color: '#2dd4bf' }
          ];
        }
        if (idx === 2) {
          return [
            { kind: 'vector', from: [x1 + 0.02, yMid + 0.8, 0.1], to: [x2 - 0.02, yMid + 1.05, 0.1], label: '가장자리 이탈선', color: '#f97316' },
            { kind: 'dim', from: [x2 + 0.1, yMid - plateSize / 2, 0], to: [x2 + 0.1, yMid + plateSize / 2, 0], label: '판 폭 W', offset: 24, color: '#38bdf8' }
          ];
        }
        return [
          { kind: 'dim', from: [x1, yMid - plateSize / 2, 0.1], to: [x2, yMid - plateSize / 2, 0.1], label: `간격 H (${ph.lw.toFixed(2)}W)`, offset: -24, color: '#38bdf8' },
          { kind: 'pin', at: [0, yMid + 0.35, 0.1], label: `F₁₂ ${ph.F12.toFixed(3)}`, color: '#f59e0b' }
        ];
      }
      const baseTop = FLOOR_Y + 0.35 + 0.55;
      const finH = 2.55;
      if (idx === 0) {
        return [
          { kind: 'datum', baseFrom: [-2.6, baseTop, 0.9], baseTo: [2.6, baseTop, 0.9], label: '가열 기저 100°C', color: '#f97316' },
          { kind: 'vector', from: [-1.22, baseTop + 0.1, 0.85], to: [-1.22, baseTop + 1.25, 0.85], label: '축방향 전도 q', color: '#f59e0b' }
        ];
      }
      if (idx === 1) {
        return [
          { kind: 'dim', from: [-2.25, baseTop, 0.2], to: [-2.25, baseTop + finH, 0.2], label: '핀 길이 L 80mm', offset: 28, color: '#38bdf8' },
          { kind: 'pin', at: [1.22, baseTop + finH * 0.72, 0.82], label: `SS 급냉 ${ph.ss.tipT.toFixed(0)}°C`, color: '#38bdf8' }
        ];
      }
      if (idx === 2) {
        return [
          { kind: 'vector', from: [-0.44, baseTop + finH * 0.45, 0.90], to: [0.05, baseTop + finH * 0.72, 0.90], label: `대류 h ${ph.hVal}`, color: '#2dd4bf' },
          { kind: 'datum', baseFrom: [-2.12, baseTop + finH, 0.2], baseTo: [-0.36, baseTop + finH, 0.2], label: `Cu η ${(ph.cu.eta * 100).toFixed(0)}%`, color: '#f59e0b' }
        ];
      }
      return [
        { kind: 'dim', from: [0.44, baseTop + finH + 0.12, 0], to: [1.48, baseTop + finH + 0.12, 0], label: '피치·두께 t 4mm', offset: 22, color: '#38bdf8' },
        { kind: 'pin', at: [-1.22, baseTop + finH, 0.2], label: `Cu 끝 ${ph.cu.tipT.toFixed(1)}°C`, color: '#f59e0b' }
      ];
    },
    info: {
      mechanism: '핀은 표면적을 넓혀 대류 열전달을 키우는 장치지만, 전도 저항으로 인해 끝단으로 갈수록 온도가 떨어집니다. 열전도도가 큰 구리(Cu)는 mL이 작아 전체가 고르게 뜨거워 핀 효율이 높습니다. 복사 형태계수 F₁₂는 표면 1을 떠난 복사 에너지 중 표면 2에 직접 도달하는 기하학적 비율로, 평행 정사각판은 H/W=1에서 약 0.200이 됩니다.',
      pitfall: '대류 계수 h가 커질 때 방열량 q_f는 늘지만 핀 효율 η_f는 반대로 떨어집니다. 열이 표면으로 빨리 빠져나가 끝단 온도가 내려가기 때문입니다.',
      checkQ: '동일 크기의 두 평행 정사각판 사이 거리가 판 한 변 길이와 같을 때(H/W=1) F₁₂는 대략 얼마인가요?',
      checkA: '정확한 해석해에 따라 약 0.200(20%)이며 나머지 80%는 판 사이 측면 공간으로 빠져나갑니다.',
      assumptions: '핀: L=80 mm, 두께 4 mm, 폭 40 mm, T_b=100°C, T_∞=25°C, 단열 끝단 가정. 복사: 동일 크기 정사각 평행 대향판 해석해입니다.',
      refs: [
        ['Wikipedia — Fin (extended surface)', 'https://en.wikipedia.org/wiki/Fin_(extended_surface)'],
        ['Wikipedia — View factor', 'https://en.wikipedia.org/wiki/View_factor']
      ]
    }
  });

  /* ============================================================
   * SCENE 6: thermo-cycles-3d
   * ============================================================ */
  function thermoPhysics(params, variantId) {
    const k = 1.4;
    const R = 0.287;  // kJ/(kg·K)
    const cv = R / (k - 1);
    const cp = k * cv;
    const ratio = clamp(params.ratio !== undefined ? params.ratio : 9.0, 4, 14);
    const P1 = 100, T1 = 300;
    const v1 = (R * T1) / P1;

    if (variantId === 'brayton') {
      const rp = ratio;
      const P2 = P1 * rp;
      const T2 = T1 * Math.pow(rp, (k - 1) / k);
      const T3 = 1400, P3 = P2;
      const P4 = P1;
      const T4 = T3 * Math.pow(rp, -(k - 1) / k);
      const v2 = (R * T2) / P2;
      const v3 = (R * T3) / P3;
      const v4 = (R * T4) / P4;
      const wc = cp * (T2 - T1);
      const wt = cp * (T3 - T4);
      const qin = cp * (T3 - T2);
      const wnet = wt - wc;
      const eta = 1 - Math.pow(rp, -(k - 1) / k);
      const bwr = wc / Math.max(1e-4, wt);
      return {
        mode: 'brayton', ratio: rp, k, R, cp, cv,
        s: [
          { P: P1, T: T1, v: v1, s: 0 },
          { P: P2, T: T2, v: v2, s: 0 },
          { P: P3, T: T3, v: v3, s: cp * Math.log(T3 / T2) },
          { P: P4, T: T4, v: v4, s: cp * Math.log(T3 / T2) }
        ],
        wc, wt, qin, wnet, eta, bwr
      };
    }

    // Otto cycle
    const r = ratio;
    const v2 = v1 / r;
    const T2 = T1 * Math.pow(r, k - 1);
    const P2 = P1 * Math.pow(r, k);
    const T3 = Math.max(2000, T2 + 600);
    const v3 = v2;
    const P3 = P2 * (T3 / T2);
    const v4 = v1;
    const T4 = T3 * Math.pow(r, 1 - k);
    const P4 = P3 * Math.pow(r, -k);
    const qin = cv * (T3 - T2);
    const qout = cv * (T4 - T1);
    const wnet = qin - qout;
    const eta = 1 - Math.pow(r, 1 - k);
    return {
      mode: 'otto', ratio: r, k, R, cp, cv,
      s: [
        { P: P1, T: T1, v: v1, s: 0 },
        { P: P2, T: T2, v: v2, s: 0 },
        { P: P3, T: T3, v: v3, s: cv * Math.log(T3 / T2) },
        { P: P4, T: T4, v: v4, s: cv * Math.log(T3 / T2) }
      ],
      qin, qout, wnet, eta, bwr: 0
    };
  }
  // The teaching clock pauses the mechanism during both isochoric paths.
  // The same finite connecting rod defines the clearance, position and P–v point.
  const ottoLink = { radius: 0.625, rod: 1.95, crown: 0.28 };
  function ottoMotion(ph, p) {
    const {radius: r, rod: L, crown} = ottoLink;
    const u = clamp(p, 0, 1);
    const turns = clamp(4*u) + clamp(4*u-2);
    const theta = Math.PI * (1 + turns);
    const pinX = r * Math.sin(theta), pinY = r * Math.cos(theta);
    const wrist = pinY + Math.sqrt(L*L - pinX*pinX);
    const clearance = 2*r / (ph.ratio - 1);
    const top = L + r + crown + clearance;
    const height = top - wrist - crown;
    const v = ph.s[0].v * height / (2*r + clearance);
    return {theta, pinX, pinY, wrist, height, top, v};
  }

  function thermoStateAtP(ph, p) {
    const u = clamp(p, 0, 1);
    const [s1, s2, s3, s4] = ph.s;
    const k = ph.k;
    if (u < 0.25) {
      const f = u / 0.25;
      if (ph.mode === 'otto') {
        const v = ottoMotion(ph, u).v;
        const T = s1.T * Math.pow(s1.v / v, k - 1);
        const P = s1.P * Math.pow(s1.v / v, k);
        return { P, T, v, s: 0, phase: 0, f };
      }
      const P = lerp(s1.P, s2.P, f);
      const T = s1.T * Math.pow(P / s1.P, (k - 1) / k);
      return { P, T, v: (ph.R * T) / P, s: 0, phase: 0, f };
    }
    if (u < 0.50) {
      const f = (u - 0.25) / 0.25;
      const T = lerp(s2.T, s3.T, f);
      if (ph.mode === 'otto') {
        const P = s2.P * (T / s2.T);
        return { P, T, v: s2.v, s: ph.cv * Math.log(T / s2.T), phase: 1, f };
      }
      return { P: s2.P, T, v: (ph.R * T) / s2.P, s: ph.cp * Math.log(T / s2.T), phase: 1, f };
    }
    if (u < 0.75) {
      const f = (u - 0.50) / 0.25;
      if (ph.mode === 'otto') {
        const v = ottoMotion(ph, u).v;
        const T = s3.T * Math.pow(s3.v / v, k - 1);
        const P = s3.P * Math.pow(s3.v / v, k);
        return { P, T, v, s: s3.s, phase: 2, f };
      }
      const P = lerp(s3.P, s4.P, f);
      const T = s3.T * Math.pow(P / s3.P, (k - 1) / k);
      return { P, T, v: (ph.R * T) / P, s: s3.s, phase: 2, f };
    }
    const f = (u - 0.75) / 0.25;
    const T = lerp(s4.T, s1.T, f);
    if (ph.mode === 'otto') {
      return { P: s1.P * (T / s1.T), T, v: s1.v, s: ph.cv * Math.log(T / s1.T), phase: 3, f };
    }
    return { P: s1.P, T, v: (ph.R * T) / s1.P, s: ph.cp * Math.log(T / s1.T), phase: 3, f };
  }

  window.registerScene({
    id: 'thermo-cycles-3d',
    title: '이상 오토 사이클과 브레이튼 사이클',
    enTitle: 'Otto & Brayton Thermodynamic Cycles',
    pillar: '유동·열·항공',
    courses: ['열역학'],
    unit: '8·9장 · 동력 사이클',
    question: '피스톤이 멈춰 있을 때도 압력은 변할까요? 가스터빈에서 열을 받을 때는 무엇이 일정할까요?',
    thumbAt: 0.34,
    camera: { pos: [3.6, 2.2, 7.6], target: [0, -0.1, 0], fov: 36, span: 6.4 },
    hasCutaway: true, defaultCutaway: true, thumbCutaway: true,
    period: 12,
    variants: [
      { id: 'otto', label: '오토 · 밀폐 실린더', presetParams: { ratio: 9.0 } },
      { id: 'brayton', label: '브레이튼 압축기-연소기-터빈', presetParams: { ratio: 8.0 } }
    ],
    params: [
      { key: 'ratio', label: '압축비 r / 압력비 r_p', min: 4, max: 14, step: 0.5, default: 9.0, unit: '—' }
    ],
    stages: [
      { at: 0, title: '1→2 압축', desc: s => s.variantId==='otto' ? '피스톤이 올라가며 부피가 줄고 온도와 압력이 오릅니다.' : '입구 공기를 압축합니다. 터빈이 공급하는 일의 일부가 여기에 쓰입니다.' },
      { at: 0.25, title: '2→3 열 공급', desc: s => s.variantId==='otto' ? '상사점에서 부피를 고정한 채 열을 더하면 압력이 오릅니다.' : '연소기에서 일정한 압력으로 열을 공급하면 비체적이 커집니다.' },
      { at: 0.50, title: '3→4 팽창', desc: s => s.variantId==='otto' ? '팽창하는 기체가 피스톤을 밀며 크랭크를 같은 방향으로 돌립니다.' : '팽창하는 기체가 터빈을 돌립니다. 축은 압축기와 연결돼 있습니다.' },
      { at: 0.75, title: '4→1 방열', desc: s => s.variantId==='otto' ? '하사점에서 부피를 고정하고 열을 빼면 처음 압력으로 돌아옵니다.' : '배기와 새 공기 유입을 이상 사이클의 정압 방열 과정으로 나타냅니다.' }
    ],
    parts: [
      { id: 'housing', name: '실린더 / 케이싱', role: '반단면 압력 용기 외함' },
      { id: 'moving', name: '피스톤·크랭크 / 회전축', role: '일(W)을 전달하는 가동 요소' },
      { id: 'comb', name: '연소실 / 점화부', role: '열 공급(q_in) 구역' },
      { id: 'gas', name: '작동 유체', role: '온도(청→황→적) 색상 표현' }
    ],
    mount(ctx) {
      const root = new T.Group();
      const isBray = ctx.variantId === 'brayton';

      const section = !!ctx.cutaway, arcStart = section ? Math.PI / 2 : 0;
      const arcLength = section ? Math.PI : TAU;
      if (!isBray) {
        // Vertical half-cutaway Otto engine cylinder seated on crankcase base
        const baseY = FLOOR_Y;
        const crankY = baseY + 0.95;
        const cylBot = crankY + 0.95;
        const cylH = 2.15;
        const cylR = 0.88;

        const sumpBotH = (crankY - 0.17) - baseY;
        const sump = CAD.box(2.5, sumpBotH, 0.70, 'dark', { bevel: 0.02, partId: 'housing' });
        sump.position.set(0, baseY + sumpBotH / 2, -0.68);
        const sumpSideH = cylBot - (crankY - 0.17);
        [-0.73, 0.73].forEach(sx => {
          const sp = CAD.box(1.04, sumpSideH, 0.70, 'dark', { bevel: 0.02, partId: 'housing' });
          sp.position.set(sx, crankY - 0.17 + sumpSideH / 2, -0.68);
          root.add(sp);
        });
        const brgBoss = CAD.tubeHollow(0.24, 0.156, 0.72, 'dark', { axis: 'z', segs: 28, partId: 'housing' });
        brgBoss.position.set(0, crankY, -0.68);
        const sumpBase = CAD.box(2.8, 0.14, 2.10, 'dark', { bevel: 0.02, partId: 'housing' });
        sumpBase.position.set(0, baseY + 0.07, -0.23);
        // Position head studs at rear sump corners clear of cooling fins (hypot(1.19,0.68)=1.371 > 1.30+0.048)
        const headStuds = [-1.19, 1.19].map(sx => {
          const st = CAD.cyl(0.048, 0.048, 1, 'dark', { radialSegs: 14, partId: 'housing' });
          st.position.set(sx, cylBot + 1, -0.68);
          root.add(st);
          return st;
        });
        const headLugs = [-1.06, 1.06].map(sx => {
          const lug = CAD.box(0.42, 0.28, 0.24, 'die', { bevel: 0.015, partId: 'housing' });
          lug.position.set(sx, cylBot + cylH + 0.14, -0.68);
          root.add(lug);
          return lug;
        });
        root.add(sump, brgBoss, sumpBase);

        const block = CAD.tubeHollow(cylR + 0.24, cylR, cylH, 'stock', {
          segs: 64, phiStart: arcStart, phiLength: arcLength, cutMat: 'cutCap', partId: 'housing'
        });
        block.position.set(0, cylBot + cylH / 2, 0);
        root.add(block);

        const fins = [];
        for (let i = 0; i < 4; i++) {
          const fin = CAD.tubeHollow(cylR + 0.42, cylR + 0.22, 0.06, 'die', {
            segs: 56, phiStart: arcStart, phiLength: arcLength, edges: false, partId: 'housing'
          });
          fin.position.set(0, cylBot + 0.55 + i * 0.42, 0);
          fins.push(fin); root.add(fin);
        }

        // Cylinder head
        const headY = cylBot + cylH + 0.14;
        const head = CAD.cyl(cylR + 0.30, cylR + 0.30, 0.28, 'die', {
          radialSegs: 56, thetaStart: arcStart, thetaLength: arcLength, cutMat: 'cutCap', partId: 'housing'
        });
        head.position.set(0, headY, 0);
        root.add(head);

        // Spark plug + flash sphere (mounted atop cylinder head without penetrating head slab)
        const plug = CAD.cyl(0.08, 0.09, 0.36, 'steelLight', { radialSegs: 16, partId: 'comb' });
        plug.position.set(0, headY + 0.44, 0);
        const sparkMat = dynMat(0xfef08a, { emissive: 0xf59e0b, emissiveIntensity: 1.4, transparent: true, opacity: 0 });
        const spark = new T.Mesh(new T.SphereGeometry(0.18, 12, 10), sparkMat);
        spark.userData.noCollision = true;
        spark.position.set(0, headY - 0.15, 0);
        CAD.tag(spark, 'comb');
        root.add(plug, spark);

        // No intake/exhaust strokes in the closed, air-standard cycle.
        const plugCollar = CAD.cyl(.148,.148,.12,'brass',{radialSegs:6,partId:'comb'});
        root.add(plugCollar);

        // Hollow-skirt piston (top crown + skirt clearing small-end con-rod swing)
        const piston = new T.Group();
        const pCrown = CAD.cyl(cylR - 0.03, cylR - 0.03, 0.13, 'steelLight', { radialSegs: 36, partId: 'moving' });
        pCrown.position.y = 0.205;
        const pSkirt = CAD.tubeHollow(cylR - 0.03, cylR - 0.15, 0.41, 'steelLight', { segs: 36, partId: 'moving' });
        pSkirt.position.y = -0.065;
        piston.add(pCrown, pSkirt);
        root.add(piston);
        const seals = [0.07,0.146].map(d => {
          const ring=CAD.tubeHollow(cylR-.014,cylR-.048,.032,'dark',{segs:56,edges:false,partId:'moving'});
          ring.position.y=.27-d; piston.add(ring); return ring;
        });
        const wristPin = CAD.cyl(.092,.092,1.42,'brass',{axis:'z',radialSegs:28,partId:'moving'});
        wristPin.position.y = -0.01;
        piston.add(wristPin);
        // Rear cantilever crankshaft: flywheel -> mainShaft -> rear crankArm (z = -0.19) -> crankPin -> conRod (z = 0)
        const shaftGrp = new T.Group();
        shaftGrp.position.set(0, crankY, 0);
        const mainShaft = CAD.cyl(0.14, 0.14, 1.10, 'steelLight', { radialSegs: 20, axis: 'z', partId: 'moving' });
        mainShaft.position.set(0, 0, -0.72);
        const fly = CAD.tubeHollow(0.78, 0.148, 0.18, 'die', { axis: 'z', segs: 36, partId: 'moving' });
        fly.position.set(0, 0, -1.16);
        shaftGrp.add(mainShaft, fly);
        root.add(shaftGrp);

        const crankPin = new T.Mesh(new T.CylinderGeometry(0.088, 0.088, 0.24, 18), CAD.mat.brass);
        crankPin.rotation.x = Math.PI / 2;
        CAD.tag(crankPin, 'moving');
        root.add(crankPin);

        const crankArm = new T.Group(); crankArm.position.set(0,crankY,-.19);
        const webLen = ottoLink.radius - 0.316;
        const web=CAD.box(.233,webLen,.105,'steelLight',{bevel:.015,partId:'moving'});
        web.position.y=ottoLink.radius/2;
        const cheek=CAD.cyl(.154,.154,.111,'steelLight',{axis:'z',partId:'moving'});
        cheek.position.y=ottoLink.radius;
        const hub=CAD.cyl(.156,.156,.116,'die',{axis:'z',partId:'moving'});
        const weight=CAD.box(.468,.24,.105,'die',{bevel:.02,partId:'moving'});
        weight.position.y=-.285;
        crankArm.add(web,cheek,hub,weight); root.add(crankArm);
        const conRodLen = ottoLink.rod;
        const conRod = new T.Group();
        const rodShank = CAD.box(0.13, conRodLen - 0.296, 0.13, 'tool', { bevel: 0.015, partId: 'moving' });
        const smallEye = CAD.tubeHollow(0.145, 0.104, 0.13, 'tool', { axis: 'z', segs: 24, partId: 'moving' });
        smallEye.position.y = conRodLen / 2;
        const bigEye = CAD.tubeHollow(0.145, 0.098, 0.13, 'tool', { axis: 'z', segs: 24, partId: 'moving' });
        bigEye.position.y = -conRodLen / 2;
        conRod.add(rodShank, smallEye, bigEye);
        CAD.tag(conRod, 'moving');
        root.add(conRod);

        // Translucent gas chamber volume
        const gasMat = dynMat(0x38bdf8, { transparent: true, opacity: 0.52, emissive: 0x0284c7, emissiveIntensity: 0.22, depthWrite: false });
        const gasMesh = new T.Mesh(new T.CylinderGeometry(cylR - 0.04, cylR - 0.04, 1, 32), gasMat);
        CAD.tag(gasMesh, 'gas');
        root.add(gasMesh);

        function update(state) {
          const ph = thermoPhysics(state.params, 'otto');
          const st = thermoStateAtP(ph, state.p);
          const pose = ottoMotion(ph, state.p);
          const {theta,pinX}=pose, pinY=crankY+pose.pinY;
          const wristY=crankY+pose.wrist,crownY=wristY+ottoLink.crown;
          const chamberTop=crankY+pose.top, gasH=pose.height;
          const headHeight=chamberTop+.14;
          piston.position.set(0,crownY-.27,0);
          block.position.y=(chamberTop+cylBot)/2;
          block.scale.y=(chamberTop-cylBot)/cylH;
          fins.forEach((f,i)=>{f.position.y=cylBot+(chamberTop-cylBot)*(.205+.203*i)});
          head.position.y=headHeight;
          headLugs.forEach(lug => { lug.position.y = headHeight; });
          const studH = (headHeight + 0.14) - (cylBot - 0.08);
          headStuds.forEach(st => { st.scale.y = studH; st.position.y = (cylBot - 0.08) + studH / 2; });
          plugCollar.position.y=headHeight+.20;
          plug.position.y=headHeight+.44;
          spark.position.y=chamberTop-gasH*.37;
          crankArm.rotation.z=-theta;shaftGrp.rotation.z=-theta;root.userData.otto={angle:theta,gasH,wristY};
          // For every r, maximum/minimum chamber heights have exactly that ratio.
          gasMesh.scale.set(1, gasH, 1);
          gasMesh.position.set(0, crownY + gasH / 2, 0);
          root.userData.thermo={...st,...pose};
          const tn = clamp((st.T - 300) / 1700, 0, 1);
          const c = CAD.heatColor(tn);
          gasMat.color.copy(c);
          gasMat.emissive.copy(c).multiplyScalar(0.38);

          // Crank pin & rigid connecting rod (seated deep inside crankArm cheek z=[-0.2455,-0.1345] and bigEye z=[-0.065,0.065])
          crankPin.position.set(pinX, pinY, -0.05);
          const dx = -pinX, dy = wristY - pinY;
          conRod.position.set(pinX / 2, (pinY + wristY) / 2, 0);
          conRod.rotation.z = -Math.atan2(dx, dy);

          // Spark flash near TDC ignition
          const flash = st.phase === 1 ? Math.sin(st.f * Math.PI) : 0;
          sparkMat.opacity = flash;
          spark.scale.setScalar(Math.min(gasH*2.18,.94)*flash);
        }

        return {
          root, update,
          anchors: () => ({
              housing: [-1.1,block.position.y,0],
              moving: [crankPin.position.x,crankPin.position.y,.22],
              comb: [0,plug.position.y+.13,0],
              gas: [.23,gasMesh.position.y,.2]
          })
        };
      } else {
        // Horizontal cutaway Brayton gas turbine on two contoured saddle pedestals (exact tapered casing radii)
        const yAxis = 0.05;
        const rBrayL = 1.07 + (0.80 - 1.07) * ((-2.15 + 2.75) / (-0.95 + 2.75)); // 0.980
        const rBrayR = 0.78 + (1.14 - 0.78) * ((2.15 - 1.05) / (2.75 - 1.05));  // 1.013
        const makeCradleStand = (x, rOut) => {
          const g = new T.Group();
          const halfZ = 0.44;
          const yBot = yAxis - rOut - 0.12;
          const pts = [[-halfZ, yBot], [halfZ, yBot]];
          for (let i = 0; i <= 12; i++) {
            const z = lerp(halfZ, -halfZ, i / 12);
            pts.push([z, yAxis - Math.sqrt(Math.max(0.01, rOut * rOut - z * z))]);
          }
          const cradle = CAD.extrude(pts, 0.34, 'stock', { bevel: 0.01, partId: 'housing' });
          cradle.rotation.y = Math.PI / 2;
          cradle.position.x = x;
          const colH = Math.max(0.2, (yBot + 0.02) - (FLOOR_Y + 0.14));
          const col = CAD.box(0.26, colH, 0.34, 'die', { bevel: 0.02, partId: 'housing' });
          col.position.set(x, FLOOR_Y + 0.14 + colH / 2, 0);
          const base = CAD.box(0.84, 0.14, 1.35, 'dark', { bevel: 0.02, partId: 'housing' });
          base.position.set(x, FLOOR_Y + 0.07, 0);
          g.add(base, col, cradle);
          CAD.tag(g, 'housing');
          return g;
        };
        root.add(makeCradleStand(-2.15, rBrayL));
        root.add(makeCradleStand(2.15, rBrayR));

        // Cutaway outer casing
        const casePts = [
          [0.95, -2.75], [0.68, -0.95], [0.84, -0.45], [0.84, 0.55], [0.66, 1.05], [1.02, 2.75],
          [1.14, 2.75], [0.78, 1.05], [0.96, 0.55], [0.96, -0.45], [0.80, -0.95], [1.07, -2.75], [0.95, -2.75]
        ];
        const casing = CAD.lathe(casePts, 'stock', {
          segs: 64, phiStart: arcStart, phiLength: arcLength, axis: 'x', cutMat: 'cutCap', partId: 'housing'
        });
        casing.position.y = yAxis;
        root.add(casing);

        // Central shared shaft
        const shaft = CAD.cyl(0.18, 0.18, 6.2, 'steelLight', { radialSegs: 24, axis: 'x', partId: 'moving' });
        shaft.position.y = yAxis;
        root.add(shaft);

        // Compressor rotor stages (left) & Turbine rotor stages (right)
        const rotors = [];
        const addStage = (x, rOuter, matName) => {
          const g = new T.Group();
          g.position.set(x, yAxis, 0);
          const hub = CAD.cyl(rOuter * 0.42, rOuter * 0.42, 0.22, 'die', { radialSegs: 20, axis: 'x' });
          g.add(hub);
          for (let b = 0; b < 10; b++) {
            const a = (b / 10) * TAU;
            const blade = CAD.box(0.08, rOuter * 0.62, 0.16, matName, { bevel: 0.01 });
            blade.position.set(0, rOuter * 0.64 * Math.cos(a), rOuter * 0.64 * Math.sin(a));
            blade.rotation.x = a;
            // 압축기(x < 0)는 +X 방향으로 공기를 밀어 압축하고, 터빈(x > 0)은 +X 유동에서 회전력을 추출하도록 스태거 부호 정렬
            blade.rotation.y = x < 0 ? -0.45 : 0.45;
            g.add(blade);
          }
          CAD.tag(g, 'moving');
          root.add(g);
          rotors.push(g);
        };
        addStage(-2.35, 0.86, 'fluid');
        addStage(-1.85, 0.78, 'fluid');
        addStage(-1.35, 0.70, 'machined');
        addStage(1.35, 0.70, 'copper');
        addStage(1.90, 0.82, 'hot');
        addStage(2.42, 0.94, 'hot');

        // Annular combustor flame ring
        const flameMat = dynMat(0xf97316, { transparent: true, opacity: 0.72, emissive: 0xea580c, emissiveIntensity: 0.85, depthWrite: false });
        const flame = new T.Mesh(new T.TorusGeometry(0.56, 0.20, 14, 28), flameMat);
        flame.rotation.y = Math.PI / 2;
        flame.position.set(0.05, yAxis, 0);
        CAD.tag(flame, 'comb');
        root.add(flame);

        // Continuous gas particles racing left -> right
        const pGeo = new T.SphereGeometry(0.052, 8, 8);
        const parts = [];
        for (let i = 0; i < 36; i++) {
          const pm = dynMat(0x38bdf8, { emissive: 0x0284c7, emissiveIntensity: 0.35 });
          const m = new T.Mesh(pGeo, pm);
          CAD.tag(m, 'gas');
          root.add(m);
          parts.push({ m, pm, phase: i / 36, ang: (i * 2.1) % TAU });
        }
        // Follow one parcel through an otherwise continuously running machine.
        const tracer = new T.Mesh(new T.SphereGeometry(.095,18,16),new T.MeshBasicMaterial({color:0xffec9b}));
        const halo = new T.Mesh(new T.TorusGeometry(.145,.019,8,28),new T.MeshBasicMaterial({color:0xffed98}));
        CAD.tag(tracer,'gas');tracer.add(halo);root.add(tracer);
        const leadX=[-2.83,-.9,.9,2.83];
        const flowR=x=>Math.abs(x)<.95?.535:lerp(.475,.709,clamp((Math.abs(x)-.95)/1.83));
        function update(state) {
          const p = clamp(state.p, 0, 1);
          const ph=thermoPhysics(state.params,'brayton'),st=thermoStateAtP(ph,p);
          const theta=TAU*p*4;
          shaft.rotation.x=theta;
          rotors.forEach(r=>{r.rotation.x=theta});
          const x=st.phase<3?lerp(leadX[st.phase],leadX[st.phase+1],st.f):2.83+.32*st.f;
          tracer.visible=section;
          tracer.position.set(x,yAxis+flowR(x)*.65,flowR(x)*.79);
          tracer.scale.setScalar(st.phase===3?1-smooth(st.f,.02,.52):smooth(p,0,.019));
          tracer.material.color.copy(CAD.heatColor(clamp((st.T-300)/1100)));
          flame.scale.setScalar(0.95 + 0.08 * Math.sin(p * TAU * 6));
          parts.forEach(pt => {
            const u = (pt.phase + p) % 1;
            const x = lerp(-2.83,2.83,u), r=flowR(x),a=pt.ang+u*5;
            pt.m.position.set(x,yAxis+r*Math.cos(a),r*Math.sin(a));
            const segment=x<-.9?0:x<.9?1:2;
            const local=clamp((x-leadX[segment])/(leadX[segment+1]-leadX[segment]));
            const temp=thermoStateAtP(ph,(segment+local)/4).T;
            const c=CAD.heatColor(clamp((temp-300)/1100));
            pt.pm.color.copy(c);
            pt.pm.emissive.copy(c).multiplyScalar(0.4);
          });
        }

        return {
          root, update,
          anchors: () => ({
            housing: [-2.0, yAxis + 1.0, 0],
            moving: [2.1, yAxis, 0.7],
            comb: [0.05, yAxis + 0.82, 0],
              gas: tracer.position.toArray()
          })
        };
      }
    },
    readout(state) {
      const ph = thermoPhysics(state.params, state.variantId);
      const st = thermoStateAtP(ph, state.p);
      if (ph.mode === 'brayton') {
        return [
          ['이론 효율 η_th', `${(ph.eta * 100).toFixed(1)}%`],
          ['현재 P', `${st.P.toFixed(0)} kPa`],
          ['역일비 BWR', `${(ph.bwr * 100).toFixed(1)}%`],
          ['현재 T', `${st.T.toFixed(0)} K`],
          ['정미일 w_net', `${ph.wnet.toFixed(0)} kJ/kg`]
        ];
      }
      return [
        ['이론 효율 η_th', `${(ph.eta * 100).toFixed(1)}%`],
        ['현재 P', `${st.P.toFixed(0)} kPa`],
        ['현재 v', `${st.v.toFixed(3)} m³/kg`],
        ['현재 T', `${st.T.toFixed(0)} K`],
        ['정미일 w_net', `${ph.wnet.toFixed(0)} kJ/kg`]
      ];
    },
    render2D(state) {
      const ph = thermoPhysics(state.params, state.variantId);
      const cur = thermoStateAtP(ph, state.p);
      const loop = [];
      for (let i = 0; i <= 192; i++) loop.push(thermoStateAtP(ph, i / 192));
      // A shared scale within each cycle keeps changes in peak pressure legible.
      const isB=ph.mode==='brayton';
      const maxV=isB?2.96:.96,maxP=isB?1600:10000,maxT=isB?1550:2200,maxS=isB?1.32:1.17;

      // Left P-v chart
      const lx = 36, ly = 54, lw = 156, lh = 148;
      const pvX = v => lx + clamp(v / maxV, 0, 1) * lw;
      const pvY = p => ly + (1 - clamp(p / maxP, 0, 1)) * lh;
      const pvPts = loop.map(pt => [pvX(pt.v), pvY(pt.P)]);

      let inner = S2.axes({
        x: lx, y: ly, w: lw, h: lh, xLabel: 'v (m³/kg)', yLabel: 'P (MPa)',
        xTicks: [[0, '0'], [1, maxV.toFixed(1)]],
        yTicks: [[0, '0'], [1, (maxP / 1000).toFixed(1)]]
      });
      inner += S2.polygon(pvPts, 'rgba(45,212,191,0.16)', '#2dd4bf', 2.0);
      ph.s.forEach((pt, idx) => {
        inner += `<circle cx="${pvX(pt.v).toFixed(1)}" cy="${pvY(pt.P).toFixed(1)}" r="2.6" fill="#94a3b8"/>`;
        const dx = [5,-6,6,isB?4:-9][idx];
        const dy = [-6,-5,-5,isB?-6:-7][idx];
        inner += `<text x="${(pvX(pt.v) + dx).toFixed(1)}" y="${(pvY(pt.P) + dy).toFixed(1)}" text-anchor="${dx >= 0 ? 'start' : 'end'}" fill="#cbd5e1" font-size="9">${idx + 1}</text>`;
      });
      inner += `<circle cx="${pvX(cur.v).toFixed(1)}" cy="${pvY(cur.P).toFixed(1)}" r="4.6" fill="#f59e0b" stroke="#0b1520" stroke-width="1.4"/>`;

      // Right T-s chart
      const rx = 240, ry = 54, rw = 156, rh = 148;
      const tsX = s => rx + .09*rw + clamp(s / maxS,0,1)*rw*.89;
      const tsY = t => ry + (1 - clamp((t - 200) / (maxT - 200), 0, 1)) * rh;
      const tsPts = loop.map(pt => [tsX(pt.s), tsY(pt.T)]);

      inner += S2.axes({
        x: rx, y: ry, w: rw, h: rh, xLabel: 's (kJ/kg·K)', yLabel: 'T (K)',
        xTicks: [[.09,'0'], [.98,maxS.toFixed(2)]],
        yTicks: [[0, '200'], [1, `${Math.round(maxT)}`]]
      });
      inner += S2.polygon(tsPts, 'rgba(249,115,22,0.16)', '#f97316', 2.0);
      ph.s.forEach((pt, idx) => {
        inner += `<circle cx="${tsX(pt.s).toFixed(1)}" cy="${tsY(pt.T).toFixed(1)}" r="2.6" fill="#94a3b8"/>`;
        const dx = idx < 2 ? 6 : -7;
        const dy = idx===3 ? 10 : -5;
        inner += `<text x="${(tsX(pt.s) + dx).toFixed(1)}" y="${(tsY(pt.T) + dy).toFixed(1)}" text-anchor="${dx >= 0 ? 'start' : 'end'}" fill="#cbd5e1" font-size="9">${idx + 1}</text>`;
      });
      inner += `<circle cx="${tsX(cur.s).toFixed(1)}" cy="${tsY(cur.T).toFixed(1)}" r="4.6" fill="#38bdf8" stroke="#0b1520" stroke-width="1.4"/>`;

      const eqText = ph.mode === 'brayton'
        ? `브레이튼 η_th = 1 − r_p^(-(k−1)/k) = ${(ph.eta * 100).toFixed(1)}%`
        : `오토 η_th = 1 − r^(1−k) = ${(ph.eta * 100).toFixed(1)}%`;
      inner += `<text x="210" y="246" text-anchor="middle" fill="#5eead4" font-size="11" font-weight="700">${eqText}</text>`;
      inner += `<text x="210" y="261" text-anchor="middle" fill="#94a3b8" font-size="9.5">닫힌 선도 면적 = 정미 일 w_net = ${ph.wnet.toFixed(0)} kJ/kg (k = 1.4)</text>`;

      return S2.wrap(inner, ph.mode === 'brayton' ? '브레이튼 P–v / T–s 선도' : '오토 P–v / T–s 선도', `${ph.mode === 'brayton' ? 'r_p' : 'r'} = ${ph.ratio.toFixed(1)}`);
    },
    annotations(state, stageInfo) {
      const p = state.p ?? state.progress ?? 0;
      const isBray = state.variantId === 'brayton';
      const ph = thermoPhysics(state.params || {}, isBray ? 'brayton' : 'otto');
      const idx = stageInfo?.index ?? (p < 0.25 ? 0 : p < 0.5 ? 1 : p < 0.75 ? 2 : 3);
      if (isBray) {
        const yAxis = 0.05;
        if (idx === 0) {
          return [
            { kind: 'vector', from: [-2.65, yAxis + 0.25, 0.55], to: [-1.2, yAxis + 0.25, 0.55], label: `압축 w_c ${ph.wc.toFixed(0)}`, color: '#38bdf8' },
            { kind: 'dim', from: [-2.75, yAxis + 1.05, 0], to: [-0.95, yAxis + 1.05, 0], label: `압력비 r_p ${ph.ratio.toFixed(1)}`, offset: 24, color: '#2dd4bf' }
          ];
        }
        if (idx === 1) {
          return [
            { kind: 'pin', at: [0.05, yAxis + 0.75, 0.2], label: '정압 연소 P=일정', color: '#f97316' },
            { kind: 'datum', baseFrom: [-0.7, yAxis, 0], baseTo: [0.8, yAxis, 0], label: `q_in ${ph.qin.toFixed(0)} kJ/kg`, color: '#f59e0b' }
          ];
        }
        if (idx === 2) {
          return [
            { kind: 'vector', from: [1.25, yAxis + 0.15, 0.48], to: [2.55, yAxis + 0.15, 0.48], label: `터빈 w_t ${ph.wt.toFixed(0)}`, color: '#ef4444' },
            { kind: 'datum', baseFrom: [-1.05, yAxis, 0.02], baseTo: [1.05, yAxis, 0.02], label: `공유축 BWR ${(ph.bwr * 100).toFixed(0)}%`, color: '#f59e0b' }
          ];
        }
        return [
          { kind: 'vector', from: [2.25, yAxis, 0.4], to: [3.2, yAxis, 0.4], label: `η ${(ph.eta * 100).toFixed(1)}% 배기`, color: '#f59e0b' },
          { kind: 'dim', from: [0.95, yAxis - 1.05, 0], to: [2.75, yAxis - 1.05, 0], label: '터빈 팽창부', offset: -22, color: '#38bdf8' }
        ];
      }
      const crankY = FLOOR_Y + 0.95;
      const pose = ottoMotion(ph, p);
      const crownY = crankY + pose.wrist + ottoLink.crown;
      const chamberTop = crankY + pose.top;
      if (idx === 0) {
        return [
          { kind: 'vector', from: [0.35, crownY - 0.15, 0.2], to: [0.35, crownY + 0.72, 0.2], label: '단열 압축 1→2', color: '#38bdf8' },
          { kind: 'dim', from: [-0.88, chamberTop + 0.28, 0.1], to: [0.88, chamberTop + 0.28, 0.1], label: `압축비 r ${ph.ratio.toFixed(1)}`, offset: 22, color: '#2dd4bf' }
        ];
      }
      if (idx === 1) {
        return [
          { kind: 'datum', baseFrom: [-0.95, chamberTop, 0.05], baseTo: [0.95, chamberTop, 0.05], label: '상사점 V=일정', color: '#f59e0b' },
          { kind: 'pin', at: [0, chamberTop + 0.58, 0.1], label: '정적 점화 q_in', color: '#f97316' }
        ];
      }
      if (idx === 2) {
        return [
          { kind: 'vector', from: [0.35, crownY + 0.35, 0.2], to: [0.35, crownY - 0.55, 0.2], label: '팽창 일 3→4', color: '#ef4444' },
          { kind: 'dim', from: [1.22, crownY, 0.1], to: [1.22, chamberTop, 0.1], label: '실린더 체적 v', offset: 24, color: '#f59e0b' }
        ];
      }
      return [
        { kind: 'datum', baseFrom: [-0.95, crownY, 0.05], baseTo: [0.95, crownY, 0.05], label: '하사점 정적 방열', color: '#38bdf8' },
        { kind: 'pin', at: [0.15, (crownY + chamberTop) / 2, 0.22], label: `η ${(ph.eta * 100).toFixed(1)}%`, color: '#2dd4bf' }
      ];
    },
    info: {
      mechanism: '이상 오토 사이클은 압축·팽창 때만 피스톤이 움직입니다. 정적 가열·방열은 두 사점에서 정지시켜 보여 줍니다. 브레이튼의 터빈과 압축기는 한 축으로 연결돼 계속 돌며, 밝은 고리가 흐름을 따라갑니다. 배기와 새 공기 공급은 4→1 정압 방열로 이상화했습니다.',
      pitfall: '브레이튼 사이클에서 터빈이 만든 일 전체가 외부 출력이 되는 것이 아닙니다. 압축기를 돌리는 데 상당 부분(역일비 BWR ≈ 40~60%)이 쓰이고 남은 차액(w_t − w_c)만 정미 일로 나옵니다.',
      checkQ: '공기 기준(k=1.4)에서 오토 압축비 r=9와 브레이튼 압력비 r_p=9의 이론 열효율은 어느 쪽이 더 높은가요?',
      checkA: '오토는 1 − 9^(−0.4) ≈ 58.5%, 브레이튼은 1 − 9^(−0.286) ≈ 46.6%로 오토 쪽이 더 높습니다.',
      assumptions: '비열이 일정한 공기 표준 사이클입니다. k=1.4, R=0.287 kJ/(kg·K), P₁=100 kPa, T₁=300 K, T₃는 오토 2000 K, 브레이튼 1400 K입니다. 네 열역학 과정의 설명 시간이 같으며 실제 4행정의 흡기·배기 시간은 포함하지 않습니다.',
      refs: [
        ['Wikipedia — Otto cycle', 'https://en.wikipedia.org/wiki/Otto_cycle'],
        ['Wikipedia — Brayton cycle', 'https://en.wikipedia.org/wiki/Brayton_cycle']
      ]
    }
  });
})();
