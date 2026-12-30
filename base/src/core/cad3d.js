/* Core 3D CAD geometry builders & role-based engineering material pool */
(function () {
  'use strict';
  const T = window.THREE;
  const TAU = Math.PI * 2;

  const ROLE_COLORS = {
    stock: 0xa8b5c4,
    machined: 0x14b8a6,
    tool: 0xd99b26,
    die: 0x334155,
    dark: 0x1e293b,
    hot: 0xff5a1f,
    danger: 0xdc2626,
    fluid: 0x0ea5e9,
    cutCap: 0xc26d1f,
    copper: 0xd97745,
    polymer: 0x7c3aed,
    wire: 0xcbd5e1,
    ghost: 0x64748b,
    brass: 0xd4a024,
    steelLight: 0xdbe4ee,
    mintDark: 0x0f766e,
    green: 0x16a34a,
    sand: 0xc8a978,
    sandDark: 0x8f6f46,
    sandCut: 0xdfc69a
  };

  function makeMat(color, opts) {
    const MatCtor = T.MeshPhysicalMaterial || T.MeshStandardMaterial;
    return new MatCtor(Object.assign({
      color,
      metalness: 0.45,
      roughness: 0.36,
      envMapIntensity: 0.95,
      clearcoat: 0.08,
      clearcoatRoughness: 0.45,
      side: T.DoubleSide
    }, opts || {}));
  }

  const mat = {
    stock: makeMat(ROLE_COLORS.stock, { metalness: 0.78, roughness: 0.28, clearcoat: 0.15, clearcoatRoughness: 0.32 }),
    steelLight: makeMat(ROLE_COLORS.steelLight, { metalness: 0.85, roughness: 0.18, clearcoat: 0.25, clearcoatRoughness: 0.20 }),
    machined: makeMat(ROLE_COLORS.machined, { metalness: 0.55, roughness: 0.24, clearcoat: 0.30, clearcoatRoughness: 0.22, emissive: 0x062e2a, emissiveIntensity: 0.12 }),
    mintDark: makeMat(ROLE_COLORS.mintDark, { metalness: 0.45, roughness: 0.38, clearcoat: 0.15 }),
    tool: makeMat(ROLE_COLORS.tool, { metalness: 0.82, roughness: 0.22, clearcoat: 0.25, clearcoatRoughness: 0.22 }),
    brass: makeMat(ROLE_COLORS.brass, { metalness: 0.82, roughness: 0.24, clearcoat: 0.22, clearcoatRoughness: 0.24 }),
    die: makeMat(ROLE_COLORS.die, { metalness: 0.45, roughness: 0.52, clearcoat: 0.06 }),
    dark: makeMat(ROLE_COLORS.dark, { metalness: 0.35, roughness: 0.56, clearcoat: 0.06 }),
    hot: makeMat(ROLE_COLORS.hot, { metalness: 0.12, roughness: 0.28, clearcoat: 0.35, emissive: 0xd9380b, emissiveIntensity: 0.45 }),
    danger: makeMat(ROLE_COLORS.danger, { metalness: 0.18, roughness: 0.34, clearcoat: 0.20, emissive: 0x7f1d1d, emissiveIntensity: 0.22 }),
    fluid: makeMat(ROLE_COLORS.fluid, { metalness: 0.08, roughness: 0.14, clearcoat: 0.85, clearcoatRoughness: 0.10, transparent: true, opacity: 0.42, depthWrite: false }),
    cutCap: makeMat(ROLE_COLORS.cutCap, { metalness: 0.22, roughness: 0.50, clearcoat: 0.08 }),
    copper: makeMat(ROLE_COLORS.copper, { metalness: 0.80, roughness: 0.26, clearcoat: 0.20 }),
    polymer: makeMat(ROLE_COLORS.polymer, { metalness: 0.05, roughness: 0.18, clearcoat: 0.75, clearcoatRoughness: 0.12 }),
    wire: makeMat(ROLE_COLORS.wire, { metalness: 0.65, roughness: 0.30, clearcoat: 0.15 }),
    green: makeMat(ROLE_COLORS.green, { metalness: 0.20, roughness: 0.38, clearcoat: 0.18 }),
    ghost: makeMat(ROLE_COLORS.ghost, { metalness: 0.08, roughness: 0.55, clearcoat: 0.0, transparent: true, opacity: 0.18, depthWrite: false }),
    sand: makeMat(ROLE_COLORS.sand, { metalness: 0.02, roughness: 0.92, clearcoat: 0.0, envMapIntensity: 0.35 }),
    sandDark: makeMat(ROLE_COLORS.sandDark, { metalness: 0.02, roughness: 0.95, clearcoat: 0.0, envMapIntensity: 0.30 }),
    sandCut: makeMat(ROLE_COLORS.sandCut, { metalness: 0.02, roughness: 0.88, clearcoat: 0.0, envMapIntensity: 0.35 })
  };

  // Mark shared materials so dispose() never destroys the global pool
  Object.keys(mat).forEach(k => { mat[k].userData.shared = true; });

  const edgeLineMat = new T.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.16 });
  edgeLineMat.userData.shared = true;

  function resolveMat(m) {
    if (!m) return mat.stock;
    if (typeof m === 'string') return mat[m] || mat.stock;
    if (typeof m === 'number') return makeMat(m);
    return m;
  }

  function heatColor(t01) {
    const t = Math.max(0, Math.min(1, t01));
    const c = new T.Color();
    if (t < 0.33) {
      c.setRGB(
        lerp(0.23, 0.18, t / 0.33),
        lerp(0.51, 0.83, t / 0.33),
        lerp(0.96, 0.75, t / 0.33)
      );
    } else if (t < 0.66) {
      const u = (t - 0.33) / 0.33;
      c.setRGB(
        lerp(0.18, 0.98, u),
        lerp(0.83, 0.80, u),
        lerp(0.75, 0.08, u)
      );
    } else {
      const u = (t - 0.66) / 0.34;
      c.setRGB(
        lerp(0.98, 0.94, u),
        lerp(0.80, 0.27, u),
        lerp(0.08, 0.24, u)
      );
    }
    return c;
  }

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp(v, lo, hi) { return Math.max(lo === undefined ? 0 : lo, Math.min(hi === undefined ? 1 : hi, v)); }
  function smooth(x, a, b) {
    const u = clamp((x - (a || 0)) / ((b === undefined ? 1 : b) - (a || 0)));
    return u * u * (3 - 2 * u);
  }

  function tag(obj, partId) {
    if (!partId) return obj;
    obj.userData.partId = partId;
    obj.traverse(ch => { ch.userData.partId = partId; });
    return obj;
  }

  function addEdges(mesh, thresholdDeg, colorHex) {
    try {
      const eg = new T.EdgesGeometry(mesh.geometry, thresholdDeg === undefined ? 28 : thresholdDeg);
      const lm = colorHex !== undefined
        ? new T.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.55 })
        : edgeLineMat;
      const ls = new T.LineSegments(eg, lm);
      ls.userData.isEdge = true;
      ls.raycast = () => {};
      mesh.add(ls);
    } catch (e) { /* skip degenerate edge meshes */ }
    return mesh;
  }

  function box(w, h, d, m, opts) {
    opts = opts || {};
    const bevel = opts.bevel || 0;
    let geo;
    if (bevel > 0 && w > bevel * 2 && h > bevel * 2 && d > bevel * 2) {
      const s = new T.Shape();
      const hw = w / 2 - bevel, hh = h / 2 - bevel;
      s.moveTo(-hw, -hh - bevel);
      s.lineTo(hw, -hh - bevel);
      s.quadraticCurveTo(hw + bevel, -hh - bevel, hw + bevel, -hh);
      s.lineTo(hw + bevel, hh);
      s.quadraticCurveTo(hw + bevel, hh + bevel, hw, hh + bevel);
      s.lineTo(-hw, hh + bevel);
      s.quadraticCurveTo(-hw - bevel, hh + bevel, -hw - bevel, hh);
      s.lineTo(-hw - bevel, -hh);
      s.quadraticCurveTo(-hw - bevel, -hh - bevel, -hw, -hh - bevel);
      geo = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: false, curveSegments: 4 });
      geo.center();
    } else {
      geo = new T.BoxGeometry(Math.max(1e-4, w), Math.max(1e-4, h), Math.max(1e-4, d));
    }
    const mesh = new T.Mesh(geo, resolveMat(m));
    mesh.userData.isBox = true;
    if (opts.edges === true) addEdges(mesh, 26);
    if (opts.partId) tag(mesh, opts.partId);
    return mesh;
  }

  function cyl(rTop, rBot, h, m, opts) {
    opts = opts || {};
    const segs = opts.radialSegs || 40;
    const tStart = opts.thetaStart || 0;
    const tLen = opts.thetaLength === undefined ? TAU : opts.thetaLength;
    const open = !!opts.openEnded;
    const isCut = tLen < TAU - 0.01;
    const grp = new T.Group();
    const body = new T.Mesh(new T.CylinderGeometry(rTop, rBot, h, segs, 1, open, tStart, tLen), resolveMat(m));
    if (opts.edges === true) addEdges(body, 28);
    grp.add(body);

    if (isCut && opts.capCut !== false) {
      const capMat = resolveMat(opts.cutMat || 'cutCap');
      for (const ang of [tStart, tStart + tLen]) {
        const shape = new T.Shape();
        shape.moveTo(0, -h / 2);
        shape.lineTo(Math.max(1e-4, rBot), -h / 2);
        shape.lineTo(Math.max(1e-4, rTop), h / 2);
        shape.lineTo(0, h / 2);
        shape.closePath();
        const cg = new T.ShapeGeometry(shape);
        const cm = new T.Mesh(cg, capMat);
        // Three.js CylinderGeometry places theta=0 along +Z, rotating CCW around +Y to +X at PI/2
        cm.rotation.y = ang - Math.PI / 2;
        grp.add(cm);
      }
    }
    if (opts.axis === 'x') grp.rotation.z = -Math.PI / 2;
    else if (opts.axis === 'z') grp.rotation.x = Math.PI / 2;
    if (opts.partId) tag(grp, opts.partId);
    return grp;
  }

  function tubeHollow(rOuter, rInner, len, m, opts) {
    opts = opts || {};
    const segs = opts.segs || 48;
    const half = !!opts.halfSection;
    const phiStart = opts.phiStart !== undefined ? opts.phiStart : (half ? Math.PI * 0.5 : 0);
    const phiLen = opts.phiLength !== undefined ? opts.phiLength : (half ? Math.PI : TAU);
    const h2 = len / 2;
    const pts = [
      new T.Vector2(Math.max(1e-4, rInner), -h2),
      new T.Vector2(Math.max(1e-4, rOuter), -h2),
      new T.Vector2(Math.max(1e-4, rOuter), h2),
      new T.Vector2(Math.max(1e-4, rInner), h2),
      new T.Vector2(Math.max(1e-4, rInner), -h2)
    ];
    return lathe(pts, m, {
      segs,
      phiStart,
      phiLength: phiLen,
      axis: opts.axis || 'y',
      cutMat: opts.cutMat || 'cutCap',
      edges: opts.edges,
      partId: opts.partId
    });
  }

  function lathe(rzPoints, m, opts) {
    opts = opts || {};
    const segs = opts.segs || 48;
    const phiStart = opts.phiStart || 0;
    const phiLen = opts.phiLength === undefined ? TAU : opts.phiLength;
    const vecs = rzPoints.map(p => (p instanceof T.Vector2 ? p : new T.Vector2(Math.max(0, p[0]), p[1])));
    const geo = new T.LatheGeometry(vecs, segs, phiStart, phiLen);
    const grp = new T.Group();
    const mesh = new T.Mesh(geo, resolveMat(m));
    if (opts.edges === true) addEdges(mesh, 32);
    grp.add(mesh);

    if (phiLen < TAU - 0.01 && vecs.length >= 3 && opts.capCut !== false) {
      try {
        const capShape = new T.Shape();
        capShape.moveTo(vecs[0].x, vecs[0].y);
        for (let i = 1; i < vecs.length; i++) capShape.lineTo(vecs[i].x, vecs[i].y);
        capShape.closePath();
        const capGeo = new T.ShapeGeometry(capShape);
        const capMat = resolveMat(opts.cutMat || 'cutCap');
        for (const ang of [phiStart, phiStart + phiLen]) {
          const cm = new T.Mesh(capGeo.clone(), capMat);
          cm.rotation.y = ang - Math.PI / 2;
          grp.add(cm);
        }
      } catch (e) { /* skip invalid cap polygon */ }
    }
    if (opts.axis === 'x') grp.rotation.z = -Math.PI / 2;
    else if (opts.axis === 'z') grp.rotation.x = Math.PI / 2;
    if (opts.partId) tag(grp, opts.partId);
    return grp;
  }

  function extrude(pts2D, depth, m, opts) {
    opts = opts || {};
    const shape = new T.Shape();
    pts2D.forEach((p, i) => {
      if (i === 0) shape.moveTo(p[0], p[1]);
      else shape.lineTo(p[0], p[1]);
    });
    shape.closePath();
    if (opts.holes) {
      for (const hpts of opts.holes) {
        const hole = new T.Path();
        hpts.forEach((p, i) => (i === 0 ? hole.moveTo(p[0], p[1]) : hole.lineTo(p[0], p[1])));
        hole.closePath();
        shape.holes.push(hole);
      }
    }
    const geo = new T.ExtrudeGeometry(shape, {
      depth: Math.max(1e-4, depth),
      bevelEnabled: (opts.bevel || 0) > 0,
      bevelThickness: opts.bevel || 0,
      bevelSize: opts.bevel || 0,
      bevelSegments: 2,
      curveSegments: opts.curveSegments || 12
    });
    if (opts.centerZ !== false) geo.translate(0, 0, -depth / 2);
    const mesh = new T.Mesh(geo, resolveMat(m));
    if (opts.edges === true) addEdges(mesh, 28);
    if (opts.partId) tag(mesh, opts.partId);
    return mesh;
  }

  // NACA 4-digit airfoil contour (closed CCW)
  function airfoilPoints(mDigit, pDigit, tDigit, chord, n) {
    const m = mDigit || 0;
    const p = pDigit || 0.4;
    const t = tDigit || 0.12;
    const c = chord || 2.4;
    const N = n || 28;
    const upper = [], lower = [];
    for (let i = 0; i <= N; i++) {
      const beta = (i / N) * Math.PI;
      const x = 0.5 * (1 - Math.cos(beta));
      const yt = 5 * t * (0.2969 * Math.sqrt(x) - 0.1260 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1015 * x * x * x * x);
      let yc = 0, dyc = 0;
      if (m > 0 && p > 0) {
        if (x < p) {
          yc = (m / (p * p)) * (2 * p * x - x * x);
          dyc = (2 * m / (p * p)) * (p - x);
        } else {
          yc = (m / ((1 - p) * (1 - p))) * ((1 - 2 * p) + 2 * p * x - x * x);
          dyc = (2 * m / ((1 - p) * (1 - p))) * (p - x);
        }
      }
      const th = Math.atan(dyc);
      upper.push([(x - yt * Math.sin(th) - 0.3) * c, (yc + yt * Math.cos(th)) * c]);
      lower.push([(x + yt * Math.sin(th) - 0.3) * c, (yc - yt * Math.cos(th)) * c]);
    }
    return upper.concat(lower.reverse().slice(1, -1));
  }

  // Mathematical involute spur / helical gear generator
  function involuteProfile2D(opts) {
    const Z = Math.max(6, Math.round(opts.teeth || 16));
    const mod = opts.module || 0.14;
    const phi = ((opts.pressureAngleDeg || 20) * Math.PI) / 180;
    const internal = !!opts.internal;
    const rP = (mod * Z) / 2;
    const rB = rP * Math.cos(phi);
    const addendum = internal ? 0.65 * mod : 1.0 * mod;
    const dedendum = internal ? 1.25 * mod : 1.25 * mod;
    const rO = internal ? rP + dedendum : rP + addendum;
    const rR = internal ? rP - addendum : Math.max(rP - dedendum, mod * 0.6);

    const inv = a => Math.tan(a) - a;
    const invPhi = inv(phi);
    const halfPitch = Math.PI / (2 * Z);
    const steps = 6;
    const pts = [];

    function flankPts(baseAng, dir) {
      const rStart = Math.max(rB, internal ? rR : rR);
      const rEnd = internal ? rO : rO;
      const out = [];
      for (let s = 0; s <= steps; s++) {
        const r = lerp(rStart, rEnd, s / steps);
        const alpha = r > rB ? Math.acos(clamp(rB / r, -1, 1)) : 0;
        const th = baseAng + dir * (invPhi - inv(alpha) + (internal ? -halfPitch : halfPitch));
        out.push([r * Math.cos(th), r * Math.sin(th)]);
      }
      return out;
    }

    for (let k = 0; k < Z; k++) {
      const a0 = (k * TAU) / Z;
      if (!internal) {
        const rRoot = rR;
        const rootHalf = Math.min(2 * halfPitch - 0.004, halfPitch + invPhi + 0.04);
        pts.push([rRoot * Math.cos(a0 - rootHalf), rRoot * Math.sin(a0 - rootHalf)]);
        const fL = flankPts(a0, -1);
        const fR = flankPts(a0, 1).reverse();
        if (rR < rB) {
          pts.push([rR * Math.cos(a0 - halfPitch - invPhi), rR * Math.sin(a0 - halfPitch - invPhi)]);
        }
        pts.push(...fL);
        pts.push(...fR);
        if (rR < rB) {
          pts.push([rR * Math.cos(a0 + halfPitch + invPhi), rR * Math.sin(a0 + halfPitch + invPhi)]);
        }
      } else {
        // Internal ring teeth point inward (prevent root self-intersection on high-Z ring gears)
        const toothHalf = halfPitch - invPhi;
        const alphaO = rO > rB ? Math.acos(clamp(rB / rO, -1, 1)) : 0;
        const rootSpan = Math.min(2 * halfPitch - 0.004, toothHalf + inv(alphaO) + 0.006);
        pts.push([rO * Math.cos(a0 - rootSpan), rO * Math.sin(a0 - rootSpan)]);
        for (let s = 0; s <= 4; s++) {
          const r = lerp(rO, rR, s / 4);
          const alpha = r > rB ? Math.acos(clamp(rB / r, -1, 1)) : 0;
          const th = a0 - (toothHalf + inv(alpha));
          pts.push([r * Math.cos(th), r * Math.sin(th)]);
        }
        for (let s = 4; s >= 0; s--) {
          const r = lerp(rO, rR, s / 4);
          const alpha = r > rB ? Math.acos(clamp(rB / r, -1, 1)) : 0;
          const th = a0 + (toothHalf + inv(alpha));
          pts.push([r * Math.cos(th), r * Math.sin(th)]);
        }
      }
    }
    return { pts, rP, rB, rO, rR };
  }

  function spurOrHelicalGear(opts) {
    opts = opts || {};
    const Z = Math.max(6, Math.round(opts.teeth || 16));
    const modN = opts.module || 0.12;
    const fw = opts.faceWidth || 0.52;
    const helixDeg = opts.helixAngleDeg || 0;
    const betaRad = (helixDeg * Math.PI) / 180;
    const cosB = Math.max(0.35, Math.cos(betaRad));
    const mod = Math.abs(helixDeg) > 0.4 ? modN / cosB : modN;
    const alphaN = (opts.pressureAngleDeg || 20) * Math.PI / 180;
    const alphaT = Math.abs(helixDeg) > 0.4 ? (Math.atan(Math.tan(alphaN) / cosB) * 180) / Math.PI : (opts.pressureAngleDeg || 20);
    const rP = (mod * Z) / 2;
    const boreR = opts.boreRadius !== undefined ? opts.boreRadius : rP * 0.28;
    const prof = involuteProfile2D(Object.assign({}, opts, { module: mod, pressureAngleDeg: alphaT }));
    const shape = new T.Shape();

    if (opts.internal) {
      const outerR = prof.rO + (opts.rimThickness || mod * 2.4);
      const nRim = 72;
      for (let i = 0; i < nRim; i++) {
        const a = (i * TAU) / nRim;
        if (i === 0) shape.moveTo(outerR * Math.cos(a), outerR * Math.sin(a));
        else shape.lineTo(outerR * Math.cos(a), outerR * Math.sin(a));
      }
      shape.closePath();
      const holePts = prof.pts.slice();
      if (!T.ShapeUtils.isClockWise(holePts.map(p => new T.Vector2(p[0], p[1])))) holePts.reverse();
      const hole = new T.Path();
      holePts.forEach((p, i) => (i === 0 ? hole.moveTo(p[0], p[1]) : hole.lineTo(p[0], p[1])));
      hole.closePath();
      shape.holes.push(hole);
    } else {
      const outerPts = prof.pts.slice();
      if (T.ShapeUtils.isClockWise(outerPts.map(p => new T.Vector2(p[0], p[1])))) outerPts.reverse();
      outerPts.forEach((p, i) => (i === 0 ? shape.moveTo(p[0], p[1]) : shape.lineTo(p[0], p[1])));
      shape.closePath();
      if (boreR > 0.01 && boreR < prof.rR * 0.90) {
        const hole = new T.Path();
        const nBore = 36;
        for (let i = 0; i < nBore; i++) {
          const a = -(i * TAU) / nBore;
          if (i === 0) hole.moveTo(boreR * Math.cos(a), boreR * Math.sin(a));
          else hole.lineTo(boreR * Math.cos(a), boreR * Math.sin(a));
        }
        hole.closePath();
        shape.holes.push(hole);
      }
    }

    const slices = Math.abs(helixDeg) > 0.4 ? 10 : 1;
    const totalTwist = (Math.tan((helixDeg * Math.PI) / 180) * fw) / Math.max(0.05, rP);
    const grp = new T.Group();
    const m = resolveMat(opts.mat || 'tool');

    if (slices === 1) {
      const geo = new T.ExtrudeGeometry(shape, { depth: fw, bevelEnabled: false, curveSegments: 1 });
      geo.translate(0, 0, -fw / 2);
      const mesh = new T.Mesh(geo, m);
      if (opts.edges === true) addEdges(mesh, 30);
      grp.add(mesh);
    } else {
      // Multi-slice twisted helical extrusion (crisp tooth lead visual without external libraries)
      const sliceD = fw / slices;
      for (let i = 0; i < slices; i++) {
        const g = new T.ExtrudeGeometry(shape, { depth: sliceD * 1.04, bevelEnabled: false, curveSegments: 1 });
        g.translate(0, 0, -fw / 2 + i * sliceD);
        const mesh = new T.Mesh(g, m);
        mesh.rotation.z = totalTwist * ((i + 0.5) / slices - 0.5);
        grp.add(mesh);
      }
      // Center hub ring for clean shading
      if (!opts.internal && boreR > 0.01) {
        const hub = tubeHollow(prof.rR * 0.88, boreR, fw * 1.06, opts.hubMat || 'die', { segs: 32, axis: 'z', edges: false });
        grp.add(hub);
      }
    }
    grp.userData.gear = { teeth: Z, module: mod, rP: prof.rP, rB: prof.rB, rO: prof.rO, rR: prof.rR };
    if (opts.partId) tag(grp, opts.partId);
    return grp;
  }

  // Conical bevel gear mesh
  function bevelGear(opts) {
    opts = opts || {};
    const Z = Math.max(8, Math.round(opts.teeth || 16));
    const mod = opts.module || 0.11;
    const fw = opts.faceWidth || 0.45;
    const coneDeg = clamp(opts.coneAngleDeg || 45, 10, 80);
    const coneRad = (coneDeg * Math.PI) / 180;
    const rP = (mod * Z) / 2;
    const grp = new T.Group();
    const rTop = Math.max(rP * 0.30, rP - 0.45 * fw * Math.sin(coneRad));
    const rBot = rP + 0.15 * fw * Math.sin(coneRad);
    const body = cyl(rTop, rBot, fw, opts.mat || 'die', { radialSegs: Z * 2, edges: false });
    grp.add(body);
    const toothMat = resolveMat(opts.toothMat || opts.mat || 'tool');
    const rMid = 0.5 * (rTop + rBot);
    for (let i = 0; i < Z; i++) {
      const a = (i * TAU) / Z;
      const tooth = box(mod * 0.88, fw * 1.02, mod * 1.35, toothMat, { edges: false });
      tooth.position.set(rMid * Math.cos(a), 0, rMid * Math.sin(a));
      // YXZ order: azimuth around Y first, then radial cone tilt around local X toward cone apex
      tooth.rotation.order = 'YXZ';
      tooth.rotation.y = -a + Math.PI / 2;
      tooth.rotation.x = coneRad - Math.PI / 2;
      grp.add(tooth);
    }
    grp.add(cyl(rP * 0.25, rP * 0.25, fw * 1.3, 'dark', { radialSegs: 20, edges: false }));
    if (opts.partId) tag(grp, opts.partId);
    return grp;
  }

  // Continuous helical thread mesh with real V/trapezoidal groove depth & progressive multi-pass cut
  function helicalThread(opts) {
    opts = opts || {};
    const R = opts.radius || 0.65;
    const pitch = opts.pitch || 0.34;
    const len = opts.length || 3.0;
    const depth = opts.depth || pitch * 0.56;
    const progress = opts.progressCut === undefined ? 1 : clamp(opts.progressCut);
    const passFrac = opts.passDepthFrac === undefined ? 1 : clamp(opts.passDepthFrac);
    const square = !!opts.square;
    const internal = !!opts.internal;
    const phaseShift = opts.phase || 0;
    const nX = opts.segX || 120;
    const nA = opts.segA || 36;
    const cutXStart = -len / 2;
    const cutXEnd = cutXStart + len * progress;
    const xPosArr = new Float32Array((nX + 1) * (nA + 1) * 3);
    const colArr = new Float32Array((nX + 1) * (nA + 1) * 3);
    const baseC = new T.Color(resolveMat(opts.mat || 'stock').color.getHex());
    const cutC = new T.Color(resolveMat(opts.cutMat || 'machined').color.getHex());
    const rootC = new T.Color(0x0f2a33);
    const indices = [];

    for (let i = 0; i <= nX; i++) {
      const u = i / nX;
      const x = -len / 2 + len * u;
      // Smooth chamfer fade at ends so thread starts cleanly
      const endFade = smooth(x, -len / 2, -len / 2 + pitch * 0.55) * (1 - smooth(x, len / 2 - pitch * 0.55, len / 2));
      const inCut = x <= cutXEnd ? 1 : 0;
      const cutFade = inCut ? 1 : clamp(1 - (x - cutXEnd) / (pitch * 0.35));
      for (let j = 0; j <= nA; j++) {
        const a = (j / nA) * TAU;
        let ph = ((x + len / 2) / pitch - a / TAU + phaseShift) % 1;
        if (ph < 0) ph += 1;
        // Groove shape g in [0..1] (1 = root)
        let g;
        if (square) {
          g = (ph > 0.25 && ph < 0.75) ? 1 : 0;
        } else {
          // Sharp 60° V-thread profile with narrow crest flat
          const d = Math.abs(ph - 0.5) * 2; // 0 at root, 1 at crest
          g = clamp(1 - d * 1.15);
        }
        const localDepth = depth * passFrac * endFade * cutFade * g;
        const r = internal ? R + localDepth : R - localDepth;
        const idx = i * (nA + 1) + j;
        xPosArr[idx * 3] = x;
        xPosArr[idx * 3 + 1] = r * Math.cos(a);
        xPosArr[idx * 3 + 2] = r * Math.sin(a);
        const col = baseC.clone();
        if (cutFade > 0.05 && g > 0.06) {
          col.lerp(cutC, clamp(g * 1.2 * passFrac));
          col.lerp(rootC, clamp((g - 0.55) * 1.1));
        }
        colArr[idx * 3] = col.r;
        colArr[idx * 3 + 1] = col.g;
        colArr[idx * 3 + 2] = col.b;
      }
    }
    for (let i = 0; i < nX; i++) {
      for (let j = 0; j < nA; j++) {
        const a = i * (nA + 1) + j;
        const b = a + 1;
        const c = a + (nA + 1);
        const d = c + 1;
        if (internal) { indices.push(a, c, b, b, c, d); }
        else { indices.push(a, b, c, b, d, c); }
      }
    }
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(xPosArr, 3));
    geo.setAttribute('color', new T.BufferAttribute(colArr, 3));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    const matInst = new T.MeshStandardMaterial({
      vertexColors: true,
      metalness: 0.52,
      roughness: 0.34,
      side: T.DoubleSide
    });
    const grp = new T.Group();
    grp.add(new T.Mesh(geo, matInst));
    // End caps for external rod
    if (!internal) {
      const capL = new T.Mesh(new T.CircleGeometry(R, nA), resolveMat(opts.mat || 'stock'));
      capL.position.x = -len / 2;
      capL.rotation.y = -Math.PI / 2;
      const capR = new T.Mesh(new T.CircleGeometry(R, nA), resolveMat(opts.mat || 'stock'));
      capR.position.x = len / 2;
      capR.rotation.y = Math.PI / 2;
      grp.add(capL, capR);
    }
    if (opts.axis === 'y') grp.rotation.z = Math.PI / 2;
    if (opts.partId) tag(grp, opts.partId);
    return grp;
  }

  function coilSpring(opts) {
    opts = opts || {};
    const Rm = opts.meanRadius || 0.72;
    const rw = opts.wireRadius || 0.085;
    const coils = opts.coils || 5.5;
    const len = opts.length || 2.4;
    const a0 = opts.startAngle || 0;
    const cutArc = opts.cutaway ? Math.PI * 1.1 : 0;
    const totalA = TAU * coils - cutArc;
    const segs = opts.segs || 150;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = a0 + u * totalA;
      pts.push(new T.Vector3(Rm * Math.cos(a), -len / 2 + len * u, Rm * Math.sin(a)));
    }
    const curve = new T.CatmullRomCurve3(pts);
    const geo = new T.TubeGeometry(curve, segs, rw, 12, false);
    const grp = new T.Group();
    grp.add(new T.Mesh(geo, resolveMat(opts.mat || 'tool')));
    if (opts.cutaway) {
      const pEnd = pts[pts.length - 1];
      const cap = new T.Mesh(new T.CircleGeometry(rw, 16), resolveMat('danger'));
      cap.position.copy(pEnd);
      const tan = curve.getTangent(1);
      cap.lookAt(pEnd.clone().add(tan));
      grp.add(cap);
    }
    if (opts.partId) tag(grp, opts.partId);
    return grp;
  }

  function helixRibbon(opts) {
    opts = opts || {};
    const R = opts.radius || 0.4;
    const pitch = opts.pitch || 0.25;
    const turns = opts.turns || 2.5;
    const tubeR = opts.thickness || 0.045;
    const segs = Math.max(24, Math.round(turns * 28));
    const slope = opts.coneSlope || 0;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const a = u * turns * TAU;
      const rr = Math.max(0.02, R + slope * u);
      const ax = u * turns * pitch;
      if (opts.axis === 'y') pts.push(new T.Vector3(rr * Math.cos(a), ax, rr * Math.sin(a)));
      else pts.push(new T.Vector3(ax, rr * Math.cos(a), rr * Math.sin(a)));
    }
    const curve = new T.CatmullRomCurve3(pts);
    const mesh = new T.Mesh(new T.TubeGeometry(curve, segs, tubeR, 8, false), resolveMat(opts.mat || 'hot'));
    if (opts.partId) tag(mesh, opts.partId);
    return mesh;
  }

  function arrow3D(from, to, colorHex, opts) {
    opts = opts || {};
    const g = new T.Group();
    const m = new T.MeshStandardMaterial({
      color: colorHex !== undefined ? colorHex : 0xf59e0b,
      emissive: colorHex !== undefined ? colorHex : 0xf59e0b,
      emissiveIntensity: 0.28,
      roughness: 0.35,
      metalness: 0.2
    });
    const shaft = new T.Mesh(new T.CylinderGeometry(opts.shaftR || 0.036, opts.shaftR || 0.036, 1, 12), m);
    shaft.name = 'shaft';
    const head = new T.Mesh(new T.ConeGeometry(opts.headR || 0.095, opts.headLen || 0.22, 16), m);
    head.name = 'head';
    g.userData.headLen = opts.headLen || 0.22;
    g.add(shaft, head);
    g.userData.isArrow = true;
    g.traverse(ch => { ch.userData.isArrow = true; });
    updateArrow3D(g, from, to);
    if (opts.partId) tag(g, opts.partId);
    return g;
  }

  function updateArrow3D(arrowGrp, from, to) {
    const f = from instanceof T.Vector3 ? from : new T.Vector3(from[0], from[1], from[2]);
    const t = to instanceof T.Vector3 ? to : new T.Vector3(to[0], to[1], to[2]);
    const dir = new T.Vector3().subVectors(t, f);
    const len = dir.length();
    if (len < 0.03) { arrowGrp.visible = false; return arrowGrp; }
    arrowGrp.visible = true;
    const hl = Math.min(arrowGrp.userData.headLen || 0.22, len * 0.52);
    const sl = Math.max(0.01, len - hl);
    const shaft = arrowGrp.getObjectByName('shaft');
    const head = arrowGrp.getObjectByName('head');
    arrowGrp.position.copy(f);
    arrowGrp.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir.normalize());
    shaft.scale.set(1, sl, 1);
    shaft.position.set(0, sl / 2, 0);
    head.position.set(0, sl + hl / 2, 0);
    head.scale.set(1, hl / (arrowGrp.userData.headLen || 0.22), 1);
    return arrowGrp;
  }

  function arcArrow3D(center, normalAxis, radius, startAngle, endAngle, colorHex, opts) {
    opts = opts || {};
    const c = center instanceof T.Vector3 ? center : new T.Vector3(center[0], center[1], center[2]);
    const g = new T.Group();
    g.position.copy(c);
    const segs = 28;
    const pts = [];
    for (let i = 0; i <= segs; i++) {
      const a = lerp(startAngle, endAngle, i / segs);
      if (normalAxis === 'x') pts.push(new T.Vector3(0, radius * Math.cos(a), radius * Math.sin(a)));
      else if (normalAxis === 'y') pts.push(new T.Vector3(radius * Math.cos(a), 0, radius * Math.sin(a)));
      else pts.push(new T.Vector3(radius * Math.cos(a), radius * Math.sin(a), 0));
    }
    const m = new T.MeshStandardMaterial({ color: colorHex || 0x2dd4bf, emissive: colorHex || 0x2dd4bf, emissiveIntensity: 0.28, roughness: 0.35 });
    const curve = new T.CatmullRomCurve3(pts);
    g.add(new T.Mesh(new T.TubeGeometry(curve, segs, opts.tubeR || 0.028, 10, false), m));
    const head = new T.Mesh(new T.ConeGeometry((opts.tubeR || 0.028) * 2.9, (opts.tubeR || 0.028) * 6.8, 14), m);
    const pEnd = pts[pts.length - 1];
    const pPrev = pts[pts.length - 2];
    const dir = new T.Vector3().subVectors(pEnd, pPrev).normalize();
    head.position.copy(pEnd);
    head.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
    g.add(head);
    g.userData.isArrow = true;
    g.traverse(ch => { ch.userData.isArrow = true; });
    return g;
  }

  function chuck3Jaw(radius, jawOpenR, partId) {
    const R = radius || 1.25;
    const open = jawOpenR || 0.48;
    const g = new T.Group();
    const body = cyl(R, R * 1.02, 0.72, 'die', { radialSegs: 42, axis: 'x' });
    g.add(body);
    const flange = cyl(R * 0.86, R * 0.86, 0.78, 'stock', { radialSegs: 42, axis: 'x' });
    g.add(flange);
    for (let i = 0; i < 3; i++) {
      const a = (i * TAU) / 3;
      const jaw = new T.Group();
      const s1 = box(0.42, 0.48, 0.26, 'steelLight', { bevel: 0.02 });
      s1.position.set(0.46, open + 0.24, 0);
      const s2 = box(0.28, 0.34, 0.26, 'stock', { bevel: 0.02 });
      s2.position.set(0.42, open + 0.56, 0);
      jaw.add(s1, s2);
      jaw.rotation.x = a;
      g.add(jaw);
    }
    if (partId) tag(g, partId);
    return g;
  }

  function spinMesh(obj, axis, rad) {
    // Safe quaternion axial spin relative to base orientation to avoid Euler axis twist
    if (!obj) return obj;
    if (!obj.userData._baseQuat) obj.userData._baseQuat = obj.quaternion.clone();
    const ax = axis === 'x' ? new T.Vector3(1, 0, 0) : (axis === 'z' ? new T.Vector3(0, 0, 1) : new T.Vector3(0, 1, 0));
    const dq = new T.Quaternion().setFromAxisAngle(ax, rad || 0);
    obj.quaternion.copy(dq).multiply(obj.userData._baseQuat);
    return obj;
  }

  function dispose(root) {
    if (!root) return;
    root.traverse(obj => {
      if (obj.geometry) { obj.geometry.dispose(); }
      if (obj.material) {
        const list = Array.isArray(obj.material) ? obj.material : [obj.material];
        list.forEach(m => { if (m && !m.userData.shared) m.dispose(); });
      }
    });
  }

  window.CAD = {
    TAU, ROLE_COLORS, mat, makeMat, heatColor, lerp, clamp, smooth,
    tag, addEdges, box, cyl, tubeHollow, lathe, extrude, airfoilPoints,
    involuteProfile2D, spurOrHelicalGear, bevelGear, helicalThread,
    coilSpring, helixRibbon, arrow3D, updateArrow3D, arcArrow3D, chuck3Jaw,
    spinMesh, dispose
  };
})();
