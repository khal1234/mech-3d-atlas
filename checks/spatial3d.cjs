// Mathematical 3D Spatial, Assembly, Kinematic & Badge Auditor + Counterexample Self-Tests (runs offline in Node under low_load.py)
const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');

global.window = global;
global.performance = { now: () => 0 };
global.requestAnimationFrame = () => 1;
global.cancelAnimationFrame = () => {};
const path = require('node:path');
global.THREE = require(path.resolve(__dirname, '../vendor/three/build/three.cjs'));
const T = global.THREE;

global.document = {
  createElement(type) {
    if (type === 'canvas') {
      return {
        width: 512,
        height: 104,
        getContext() {
          return new Proxy({}, { get: (o, k) => o[k] || (() => ({ width: 48 })) });
        }
      };
    }
    return { style: {}, setAttribute() {}, append() {}, replaceChildren() {} };
  },
  getElementById() { return null; },
  querySelector() { return null; },
  querySelectorAll() { return []; }
};

const sceneMap = new Map();
const sceneOrder = [];
global.registerScene = spec => {
  if (!sceneMap.has(spec.id)) sceneOrder.push(spec.id);
  sceneMap.set(spec.id, spec);
};
global.ATLAS = { sceneMap };

const input = JSON.parse(fs.readFileSync(0, 'utf8'));
for (const code of input.core) vm.runInThisContext(code);
for (const code of input.modules) vm.runInThisContext(code);
for (const code of input.extend) vm.runInThisContext(code);
assert.equal(sceneMap.size, 97, 'Expected 97 registered scenes');
assert.equal(typeof global.Engine3D, 'function', 'Expected Engine3D class');

// Pure-math headless Engine3D harness using the EXACT compiled Engine3D prototype methods
function makeHeadlessEngine(w = 820, h = 480) {
  const eng = Object.create(global.Engine3D.prototype);
  eng.persp = new T.PerspectiveCamera(36, w / h, 0.1, 120);
  eng.ortho = new T.OrthographicCamera(-4, 4, 3, -3, 0.1, 120);
  eng.useOrtho = false;
  eng.yaw = 0.55;
  eng.pitch = 0.36;
  eng.dist = 8.4;
  eng.baseSpan = 6.2;
  eng.target = new T.Vector3(0, 0, 0);
  eng.dual = false;
  eng.selectedPart = null;
  eng.showLabels = true;
  eng.raycaster = new T.Raycaster();
  eng.width = w;
  eng.height = h;
  eng.partMap = new Map();
  eng.sceneA = new T.Scene();
  return eng;
}

// Abstract state-space / isolated free-body theoretical diagrams without a grounded machine bed
const ABSTRACT_SPACE_SCENES = new Set([
  'pm-sinter-am',
  'stress-cut-mohr3d',
  'yield-surfaces-vonmises',
  'crystal-cells-miller',
  'dislocation-strengthening',
  'fe-c-ttt-martensite',
  'wingtip-vortex-stall',
  'supersonic-cd-nozzle',
  'pipe-bl-separation',
  'venturi-egl-cavitation',
  'fin-conduction-viewfactor',
  'explore-07',
  'explore-08',
  'explore-09',
  'explore-10',
  'explore-11',
  'explore-12',
  'explore-16',
  'explore-17',
  'explore-18',
  'explore-27',
  'explore-28',
  'explore-31',
  'explore-32',
  'explore-34',
  'explore-35',
  'explore-36',
  'explore-37'
]);

const FLUID_OR_MARKER_ID = /^(melt|liquid|fluid|stream|pour|jet|pool|wax|gas|pore|void|inclusion|flame|spark|plasma|arc|flow|vortex|wake|shock|wave|ray|rays|beam|photon|field|stressVec|modeArr|fillet|vector|trace|tracer|path|locus|surface|slicePlane|kern|naPlane|chip|powder|bead|bubble|air|water|oil|vapor|smoke|heat|temp|force|load|arrow|marker|gauge|scale|label|cue|zone|fibers|plane|planes|outgoing|incident|reflected|basis|contact|deflected|undeformed)$/i;

function buildSurfaceAndTris(mesh, lbox, lsize, fullDraw, includeTris = true) {
  const geo = mesh.geometry;
  const pos = geo.attributes.position;
  const index = geo.index;
  const ds = geo.drawRange ? geo.drawRange.start : 0;
  const dc = geo.drawRange ? geo.drawRange.count : Infinity;
  const tot = index ? Math.min(index.count, dc) : Math.min(pos.count, dc);
  const gp = geo.parameters || {};
  const v = new T.Vector3();
  const surfPts = [];
  const interiorProbes = [];

  const pushW = (lx, ly, lz, arr) => {
    v.set(lx, ly, lz).applyMatrix4(mesh.matrixWorld);
    if (Number.isFinite(v.x)) arr.push([v.x, v.y, v.z]);
  };

  if (geo.type === 'BoxGeometry' && fullDraw) {
    const x0 = lbox.min.x, x1 = lbox.max.x;
    const y0 = lbox.min.y, y1 = lbox.max.y;
    const z0 = lbox.min.z, z1 = lbox.max.z;
    const N = 3;
    for (let ix = 0; ix <= N; ix++) {
      for (let iy = 0; iy <= N; iy++) {
        for (let iz = 0; iz <= N; iz++) {
          if (ix === 0 || ix === N || iy === 0 || iy === N || iz === 0 || iz === N) {
            pushW(x0 + (x1 - x0) * (ix / N), y0 + (y1 - y0) * (iy / N), z0 + (z1 - z0) * (iz / N), surfPts);
          }
        }
      }
    }
    for (const ux of [0.22, 0.5, 0.78]) {
      for (const uy of [0.22, 0.5, 0.78]) {
        for (const uz of [0.22, 0.5, 0.78]) {
          if (ux === 0.5 || uy === 0.5 || uz === 0.5) {
            pushW(x0 + (x1 - x0) * ux, y0 + (y1 - y0) * uy, z0 + (z1 - z0) * uz, interiorProbes);
          }
        }
      }
    }
  } else if (geo.type === 'CylinderGeometry' && fullDraw) {
    const h = gp.height !== undefined ? gp.height : lsize.y;
    const rT = gp.radiusTop !== undefined ? gp.radiusTop : lsize.x * 0.5;
    const rB = gp.radiusBottom !== undefined ? gp.radiusBottom : lsize.x * 0.5;
    const thStart = gp.thetaStart || 0;
    const thLen = gp.thetaLength !== undefined ? gp.thetaLength : Math.PI * 2;
    const openEnded = !!gp.openEnded;
    const NH = 6, NA = 8;
    for (let i = 0; i <= NH; i++) {
      const u = i / NH;
      const y = -h * 0.5 + h * u;
      const r = rB + (rT - rB) * u;
      for (let j = 0; j < NA; j++) {
        const a = thStart + thLen * (j / NA);
        pushW(r * Math.cos(a), y, r * Math.sin(a), surfPts);
        if (!openEnded && thLen > Math.PI * 1.9 && (i === 1 || i === 3 || i === 5) && (j % 2 === 0)) {
          pushW(r * 0.5 * Math.cos(a), y, r * 0.5 * Math.sin(a), interiorProbes);
        }
      }
      if (!openEnded && thLen > Math.PI * 1.9 && i > 0 && i < NH) pushW(0, y, 0, interiorProbes);
    }
    if (!openEnded) {
      pushW(0, -h * 0.5, 0, surfPts);
      pushW(0, h * 0.5, 0, surfPts);
    }
  } else if (geo.type === 'SphereGeometry' && fullDraw) {
    const step = Math.max(1, Math.floor(tot / 48));
    for (let i = 0; i < tot; i += step) {
      const vi = index ? index.getX(ds + i) : (ds + i);
      if (vi < pos.count) {
        v.fromBufferAttribute(pos, vi).applyMatrix4(mesh.matrixWorld);
        if (Number.isFinite(v.x)) surfPts.push([v.x, v.y, v.z]);
      }
    }
    pushW(0, 0, 0, interiorProbes);
  } else {
    let step = Math.max(1, Math.floor(tot / 64));
    if (step > 1 && step % 3 === 0) step++;
    for (let i = 0; i < tot; i += step) {
      const vi = index ? index.getX(ds + i) : (ds + i);
      if (vi < pos.count) {
        v.fromBufferAttribute(pos, vi).applyMatrix4(mesh.matrixWorld);
        if (Number.isFinite(v.x)) surfPts.push([v.x, v.y, v.z]);
      }
    }
  }

  // Full un-subsampled triangles for exact surface distance (and Jordan ray-parity when closed manifold)
  let localTris = [];
  const nTriTotal = Math.floor(tot / 3);
  const phiLenLathe = gp.phiLength !== undefined ? gp.phiLength : Math.PI * 2;
  const isClosedTriGeo =
    geo.type === 'ExtrudeGeometry' ||
    geo.type === 'TubeGeometry' ||
    (geo.type === 'LatheGeometry' && phiLenLathe >= Math.PI * 1.95);
  const wantSurfaceTris = includeTris && (isClosedTriGeo || (geo.type === 'LatheGeometry') || (geo.type === 'BufferGeometry' && nTriTotal <= 1500));
  if (wantSurfaceTris && nTriTotal > 0 && nTriTotal <= 4500) {
    const cacheKey = `${pos.version}:${ds}:${tot}`;
    if (geo._spatialTrisKey === cacheKey && geo._spatialTrisData) {
      localTris = geo._spatialTrisData;
    } else {
      const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3();
      const built = [];
      for (let t = 0; t < nTriTotal; t++) {
        const base = ds + t * 3;
        const i0 = index ? index.getX(base) : base;
        const i1 = index ? index.getX(base + 1) : base + 1;
        const i2 = index ? index.getX(base + 2) : base + 2;
        if (i0 >= pos.count || i1 >= pos.count || i2 >= pos.count) continue;
        a.fromBufferAttribute(pos, i0);
        b.fromBufferAttribute(pos, i1);
        c.fromBufferAttribute(pos, i2);
        built.push([
          a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z,
          Math.min(a.x, b.x, c.x), Math.max(a.x, b.x, c.x),
          Math.min(a.y, b.y, c.y), Math.max(a.y, b.y, c.y),
          Math.min(a.z, b.z, c.z), Math.max(a.z, b.z, c.z)
        ]);
      }
      geo._spatialTrisKey = cacheKey;
      geo._spatialTrisData = built;
      localTris = built;
    }
  }
  return { surfPts, interiorProbes, localTris, isClosedTriGeo };
}

const _pL = new T.Vector3(), _pC = new T.Vector3();

function strictlyInsideMesh(wx, wy, wz, M, tol) {
  if (wx < M.wbox.min.x + tol || wx > M.wbox.max.x - tol ||
      wy < M.wbox.min.y + tol || wy > M.wbox.max.y - tol ||
      wz < M.wbox.min.z + tol || wz > M.wbox.max.z - tol) return false;
  _pL.set(wx, wy, wz).applyMatrix4(M.invMat);
  const tx = tol / M.ws[0], ty = tol / M.ws[1], tz = tol / M.ws[2];
  if (_pL.x < M.lbox.min.x + tx || _pL.x > M.lbox.max.x - tx ||
      _pL.y < M.lbox.min.y + ty || _pL.y > M.lbox.max.y - ty ||
      _pL.z < M.lbox.min.z + tz || _pL.z > M.lbox.max.z - tz) return false;

  const gp = M.geoParams;
  if (M.geoType === 'BoxGeometry' && M.fullDraw) return true;
  if (M.geoType === 'CylinderGeometry' && M.fullDraw) {
    if (gp.openEnded) return false;
    const thLen = gp.thetaLength !== undefined ? gp.thetaLength : Math.PI * 2;
    if (thLen < Math.PI * 1.95) {
      const thStart = gp.thetaStart || 0;
      let ang = Math.atan2(_pL.x, _pL.z) - thStart;
      ang = ((ang % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      if (ang > thLen - 0.05 || ang < 0.05) return false;
    }
    const h = gp.height !== undefined ? gp.height : M.lsize.y;
    if (Math.abs(_pL.y) >= h * 0.5 - ty) return false;
    const rT = gp.radiusTop !== undefined ? gp.radiusTop : M.lsize.x * 0.5;
    const rB = gp.radiusBottom !== undefined ? gp.radiusBottom : M.lsize.x * 0.5;
    const u = (_pL.y + h * 0.5) / Math.max(1e-6, h);
    const rAt = rB + (rT - rB) * u;
    return Math.hypot(_pL.x, _pL.z) < rAt - Math.max(tx, tz);
  }
  if (M.geoType === 'SphereGeometry' && M.fullDraw) {
    const phiLen = gp.phiLength !== undefined ? gp.phiLength : Math.PI * 2;
    const thLen = gp.thetaLength !== undefined ? gp.thetaLength : Math.PI;
    if (phiLen < Math.PI * 1.95 || thLen < Math.PI * 0.95) return false;
    const r = gp.radius !== undefined ? gp.radius : M.lsize.x * 0.5;
    return _pL.length() < r - Math.max(tx, ty, tz);
  }
  if (M.isClosedTriGeo && M.localTris.length > 0) {
    // 3-ray majority Jordan parity vote along near-axis irrational directions with exact ray-segment AABB culling
    const dirs = [
      [1.0, 1.3719e-4, 0.7931e-4],
      [1.1371e-4, 1.0, 1.7389e-4],
      [1.9137e-4, -1.4159e-4, 1.0]
    ];
    const minTolLocal = Math.min(tx, ty, tz);
    const Lmax = Math.hypot(M.lsize.x, M.lsize.y, M.lsize.z) + 1.0;
    let insideVotes = 0;
    for (let d = 0; d < dirs.length; d++) {
      const len = Math.hypot(dirs[d][0], dirs[d][1], dirs[d][2]);
      const dx = dirs[d][0] / len, dy = dirs[d][1] / len, dz = dirs[d][2] / len;
      const ox = _pL.x + 1e-5 * (d + 1) * 0.317;
      const oy = _pL.y + 1e-5 * (d + 1) * 0.713;
      const oz = _pL.z + 1e-5 * (d + 1) * 0.379;
      const rx0 = Math.min(ox - dx * minTolLocal, ox + dx * Lmax), rx1 = Math.max(ox - dx * minTolLocal, ox + dx * Lmax);
      const ry0 = Math.min(oy - dy * minTolLocal, oy + dy * Lmax), ry1 = Math.max(oy - dy * minTolLocal, oy + dy * Lmax);
      const rz0 = Math.min(oz - dz * minTolLocal, oz + dz * Lmax), rz1 = Math.max(oz - dz * minTolLocal, oz + dz * Lmax);
      let hits = 0, nearBoundary = false;
      for (let k = 0; k < M.localTris.length; k++) {
        const tr = M.localTris[k];
        if (tr[10] < rx0 || tr[9] > rx1 || tr[12] < ry0 || tr[11] > ry1 || tr[14] < rz0 || tr[13] > rz1) continue;
        const ax = tr[0], ay = tr[1], az = tr[2];
        const e1x = tr[3] - ax, e1y = tr[4] - ay, e1z = tr[5] - az;
        const e2x = tr[6] - ax, e2y = tr[7] - ay, e2z = tr[8] - az;
        const px = dy * e2z - dz * e2y;
        const py = dz * e2x - dx * e2z;
        const pz = dx * e2y - dy * e2x;
        const det = e1x * px + e1y * py + e1z * pz;
        if (Math.abs(det) < 1e-10) continue;
        const invDet = 1.0 / det;
        const txv = ox - ax, tyv = oy - ay, tzv = oz - az;
        const u = (txv * px + tyv * py + tzv * pz) * invDet;
        if (u < 0 || u > 1) continue;
        const qx = tyv * e1z - tzv * e1y;
        const qy = tzv * e1x - txv * e1z;
        const qz = txv * e1y - tyv * e1x;
        const v = (dx * qx + dy * qy + dz * qz) * invDet;
        if (v < 0 || u + v > 1) continue;
        const tRay = (e2x * qx + e2y * qy + e2z * qz) * invDet;
        if (Math.abs(tRay) < minTolLocal) { nearBoundary = true; break; }
        if (tRay > minTolLocal) hits++;
      }
      if (nearBoundary) return false;
      if ((hits % 2) === 1) insideVotes++;
      if (d === 1 && (insideVotes === 2 || insideVotes === 0)) break;
    }
    return insideVotes >= 2;
  }
  return false;
}

function closestPointOnTriLocal(px, py, pz, tr, out) {
  const ax = tr[0], ay = tr[1], az = tr[2];
  const bx = tr[3], by = tr[4], bz = tr[5];
  const cx = tr[6], cy = tr[7], cz = tr[8];
  const abx = bx - ax, aby = by - ay, abz = bz - az;
  const acx = cx - ax, acy = cy - ay, acz = cz - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz;
  const d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) { out.set(ax, ay, az); return; }

  const bpx = px - bx, bpy = py - by, bpz = pz - bz;
  const d3 = abx * bpx + aby * bpy + abz * bpz;
  const d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) { out.set(bx, by, bz); return; }

  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const v = d1 / (d1 - d3);
    out.set(ax + v * abx, ay + v * aby, az + v * abz);
    return;
  }

  const cpx = px - cx, cpy = py - cy, cpz = pz - cz;
  const d5 = abx * cpx + aby * cpy + abz * cpz;
  const d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) { out.set(cx, cy, cz); return; }

  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const w = d2 / (d2 - d6);
    out.set(ax + w * acx, ay + w * acy, az + w * acz);
    return;
  }

  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) {
    const w = (d4 - d3) / ((d4 - d3) + (d5 - d6));
    out.set(bx + w * (cx - bx), by + w * (cy - by), bz + w * (cz - bz));
    return;
  }

  const denom = 1.0 / (va + vb + vc);
  const v = vb * denom;
  const w = vc * denom;
  out.set(ax + abx * v + acx * w, ay + aby * v + acy * w, az + abz * v + acz * w);
}

function pointToMeshDist(wx, wy, wz, M, cutoff = Infinity, earlyStop = false) {
  if (M.isAnalyticFast) {
    _pL.set(wx, wy, wz).applyMatrix4(M.invMat);
    if (M.geoType === 'BoxGeometry') {
      _pC.set(
        Math.max(M.lbox.min.x, Math.min(M.lbox.max.x, _pL.x)),
        Math.max(M.lbox.min.y, Math.min(M.lbox.max.y, _pL.y)),
        Math.max(M.lbox.min.z, Math.min(M.lbox.max.z, _pL.z))
      ).applyMatrix4(M.mesh.matrixWorld);
      return Math.hypot(wx - _pC.x, wy - _pC.y, wz - _pC.z);
    }
      if (M.geoType === 'CylinderGeometry') {
        const gp = M.geoParams;
        const h = gp.height !== undefined ? gp.height : M.lsize.y;
        const cy = Math.max(-h * 0.5, Math.min(h * 0.5, _pL.y));
        const rT = gp.radiusTop !== undefined ? gp.radiusTop : M.lsize.x * 0.5;
        const rB = gp.radiusBottom !== undefined ? gp.radiusBottom : M.lsize.x * 0.5;
        const rAt = rB + (rT - rB) * ((cy + h * 0.5) / Math.max(1e-6, h));
        const rad = Math.hypot(_pL.x, _pL.z);
        const sc = rad > rAt && rad > 1e-6 ? (rAt / rad) : 1.0;
        _pC.set(_pL.x * sc, cy, _pL.z * sc).applyMatrix4(M.mesh.matrixWorld);
        return Math.hypot(wx - _pC.x, wy - _pC.y, wz - _pC.z);
      }
      if (M.geoType === 'SphereGeometry') {
        const gp = M.geoParams;
        const r = gp.radius !== undefined ? gp.radius : M.lsize.x * 0.5;
        const len = _pL.length();
        if (len <= r) return 0;
        _pC.copy(_pL).multiplyScalar(r / len).applyMatrix4(M.mesh.matrixWorld);
        return Math.hypot(wx - _pC.x, wy - _pC.y, wz - _pC.z);
      }
  }
  if (M.localTris && M.localTris.length > 0) {
    _pL.set(wx, wy, wz).applyMatrix4(M.invMat);
    const minScale = Math.max(1e-4, Math.min(M.ws[0], M.ws[1], M.ws[2]));
    const lbScaleSq = 0.72 * minScale * minScale;
    const cutSq = Number.isFinite(cutoff) ? cutoff * cutoff : Infinity;
    let bestWorldSq = Number.isFinite(cutoff) ? (cutoff + 1e-4) * (cutoff + 1e-4) : Infinity;
    for (let k = 0; k < M.localTris.length; k++) {
      const tr = M.localTris[k];
      const lx0 = tr[9], lx1 = tr[10];
      const dxL = _pL.x < lx0 ? lx0 - _pL.x : (_pL.x > lx1 ? _pL.x - lx1 : 0);
      const ly0 = tr[11], ly1 = tr[12];
      const dyL = _pL.y < ly0 ? ly0 - _pL.y : (_pL.y > ly1 ? _pL.y - ly1 : 0);
      const lz0 = tr[13], lz1 = tr[14];
      const dzL = _pL.z < lz0 ? lz0 - _pL.z : (_pL.z > lz1 ? _pL.z - lz1 : 0);
      if ((dxL * dxL + dyL * dyL + dzL * dzL) * lbScaleSq >= bestWorldSq) continue;
      closestPointOnTriLocal(_pL.x, _pL.y, _pL.z, tr, _pC);
      _pC.applyMatrix4(M.mesh.matrixWorld);
      const dx = wx - _pC.x, dy = wy - _pC.y, dz = wz - _pC.z;
      const dsq = dx * dx + dy * dy + dz * dz;
      if (dsq < bestWorldSq) {
        bestWorldSq = dsq;
        if (earlyStop && bestWorldSq <= cutSq) return Math.sqrt(bestWorldSq);
        if (bestWorldSq <= 1e-7) return 0;
      }
    }
    return Math.sqrt(bestWorldSq);
  }
  let bestSq = Infinity;
  const cutSq = Number.isFinite(cutoff) ? cutoff * cutoff : Infinity;
  for (let i = 0; i < M.surfPts.length; i++) {
    const p = M.surfPts[i];
    const dx = wx - p[0], dy = wy - p[1], dz = wz - p[2];
    const dsq = dx * dx + dy * dy + dz * dz;
    if (dsq < bestSq) {
      bestSq = dsq;
      if (earlyStop && bestSq <= cutSq) return Math.sqrt(bestSq);
    }
  }
  return Math.sqrt(bestSq);
}

function meshesTouch(A, B, gap) {
  if (A.wbox.max.x + gap < B.wbox.min.x || B.wbox.max.x + gap < A.wbox.min.x ||
      A.wbox.max.y + gap < B.wbox.min.y || B.wbox.max.y + gap < A.wbox.min.y ||
      A.wbox.max.z + gap < B.wbox.min.z || B.wbox.max.z + gap < A.wbox.min.z) return false;
  const aExact = A.isAnalyticFast || (A.localTris && A.localTris.length > 0);
  const bExact = B.isAnalyticFast || (B.localTris && B.localTris.length > 0);
  const costA = A.isAnalyticFast ? 1 : (A.localTris ? A.localTris.length : 1e9);
  const costB = B.isAnalyticFast ? 1 : (B.localTris ? B.localTris.length : 1e9);
  if (bExact && (!aExact || costB <= costA)) {
    for (let i = 0; i < A.surfPts.length; i++) {
      const p = A.surfPts[i];
      if (pointToMeshDist(p[0], p[1], p[2], B, gap, true) <= gap) return true;
    }
    if (aExact) {
      for (let i = 0; i < B.surfPts.length; i++) {
        const p = B.surfPts[i];
        if (pointToMeshDist(p[0], p[1], p[2], A, gap, true) <= gap) return true;
      }
    }
  } else if (aExact) {
    for (let i = 0; i < B.surfPts.length; i++) {
      const p = B.surfPts[i];
      if (pointToMeshDist(p[0], p[1], p[2], A, gap, true) <= gap) return true;
    }
    if (bExact) {
      for (let i = 0; i < A.surfPts.length; i++) {
        const p = A.surfPts[i];
        if (pointToMeshDist(p[0], p[1], p[2], B, gap, true) <= gap) return true;
      }
    }
  }
  if (!aExact && !bExact) {
    const g2 = gap * gap;
    for (let i = 0; i < A.surfPts.length; i++) {
      const pa = A.surfPts[i];
      for (let j = 0; j < B.surfPts.length; j++) {
        const pb = B.surfPts[j];
        const dx = pa[0] - pb[0], dy = pa[1] - pb[1], dz = pa[2] - pb[2];
        if (dx * dx + dy * dy + dz * dz <= g2) return true;
      }
    }
  }
  return false;
}

function buildTimestamps(spec) {
  const pts = new Set();
  for (let k = 0; k <= 20; k++) pts.add(+(k / 20).toFixed(4));
  for (const extra of [0.88, 0.91, 0.93, 0.96, 0.985]) pts.add(extra);
  for (const st of (spec.stages || [])) {
    if (typeof st.at === 'number') {
      pts.add(+Math.max(0, st.at - 0.006).toFixed(4));
      pts.add(+Math.min(1, st.at + 0.006).toFixed(4));
    }
  }
  return [...pts].sort((a, b) => a - b);
}

function extractVisibleLinePoints(root) {
  const byPart = new Map();
  const vt = new T.Vector3(), ws = new T.Vector3();
  root.traverse(o => {
    if (!o.isLine && !o.isPoints) return;
    if (o.userData && o.userData.isEdge) return;
    for (let c = o; c; c = c.parent) if (!c.visible) return;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!mat || mat.visible === false) return;
    if (mat.transparent && (mat.opacity !== undefined ? mat.opacity : 1) < 0.06) return;
    let partId = null;
    for (let c = o; c; c = c.parent) {
      if (!partId && c.userData && c.userData.partId) { partId = c.userData.partId; break; }
    }
    if (!partId) return;
    const geo = o.geometry;
    const pos = geo && geo.attributes && geo.attributes.position;
    if (!pos || pos.count < 2) return;
    o.getWorldScale(ws);
    if (Math.abs(ws.x) < 1e-4 && Math.abs(ws.y) < 1e-4 && Math.abs(ws.z) < 1e-4) return;
    const dc = geo.drawRange ? geo.drawRange.count : Infinity;
    const ds = geo.drawRange ? geo.drawRange.start : 0;
    const cnt = Math.min(pos.count - ds, dc);
    if (cnt < 2) return;
    if (!byPart.has(partId)) byPart.set(partId, []);
    const pts = byPart.get(partId);
    const step = Math.max(1, Math.floor(cnt / 48));
    for (let i = 0; i < cnt; i += step) {
      vt.fromBufferAttribute(pos, ds + i).applyMatrix4(o.matrixWorld);
      if (Number.isFinite(vt.x)) pts.push([vt.x, vt.y, vt.z]);
    }
  });
  return byPart;
}

function extractFrameMeshes(root, includeTris = true) {
  root.updateMatrixWorld(true);
  const raw = [];
  const ws = new T.Vector3(), vt = new T.Vector3(), wc = new T.Vector3(), wq = new T.Quaternion();
  root.traverse(o => {
    if (!o.isMesh) return;
    for (let c = o; c; c = c.parent) if (!c.visible) return;
    const mat = Array.isArray(o.material) ? o.material[0] : o.material;
    if (!mat || mat.visible === false || mat.map?.isCanvasTexture) return;
    const opacity = mat.opacity !== undefined ? mat.opacity : 1;
    if (mat.transparent && opacity < 0.06) return;
    const geo = o.geometry;
    if (!geo || !geo.attributes || !geo.attributes.position) return;
    const pos = geo.attributes.position;
    const index = geo.index;
    const dc = geo.drawRange ? geo.drawRange.count : Infinity;
    const tot = index ? Math.min(index.count, dc) : Math.min(pos.count, dc);
    if (tot < 3) return;
    o.getWorldScale(ws);
    if (Math.abs(ws.x) < 1e-4 || Math.abs(ws.y) < 1e-4 || Math.abs(ws.z) < 1e-4) return;
    if (!geo.boundingBox) geo.computeBoundingBox();
    const lbox = geo.boundingBox.clone();
    const lsize = new T.Vector3(); lbox.getSize(lsize);
    const fullDraw = dc >= (index ? index.count : pos.count);
    const { surfPts, interiorProbes, localTris, isClosedTriGeo } = buildSurfaceAndTris(o, lbox, lsize, fullDraw, includeTris);
    if (!surfPts.length) return;
    const wbox = new T.Box3();
    for (let i = 0; i < surfPts.length; i++) {
      vt.set(surfPts[i][0], surfPts[i][1], surfPts[i][2]);
      wbox.expandByPoint(vt);
    }
    const wsize = new T.Vector3(); wbox.getSize(wsize);
    const dims = [wsize.x, wsize.y, wsize.z].sort((a, b) => a - b);
    if (dims[2] < 0.012) return;

    let partId = null, ancHelper = false;
    for (let c = o; c; c = c.parent) {
      if (!partId && c.userData && c.userData.partId) partId = c.userData.partId;
      if (c.userData && (c.userData.isHelper || c.userData.isArrow || c.userData.isEdge || c.userData.noCollision || c.userData.headLen)) ancHelper = true;
      if (/^(arrowhead|arrowshaft)$/i.test(c.name || '')) ancHelper = true;
    }

    const gp = geo.parameters || {};
    const isAnalyticFast = fullDraw && (
      geo.type === 'BoxGeometry' ||
      (geo.type === 'CylinderGeometry' && !gp.openEnded && (gp.thetaLength === undefined || gp.thetaLength > Math.PI * 1.95)) ||
      (geo.type === 'SphereGeometry' && (gp.phiLength === undefined || gp.phiLength > Math.PI * 1.95) && (gp.thetaLength === undefined || gp.thetaLength > Math.PI * 0.95))
    );
    const isPlanar = geo.type === 'PlaneGeometry' || geo.type === 'RingGeometry' || geo.type === 'CircleGeometry' || geo.type === 'ShapeGeometry' || dims[0] < 0.008;
    const isOverlay = mat.depthTest === false;
    const em = mat.emissive;
    const emissiveLum = em ? (em.r + em.g + em.b) : 0;
    const emissiveHot = emissiveLum > 0.25 && (mat.emissiveIntensity !== undefined ? mat.emissiveIntensity : 1) >= 0.36;
    const isFluidOrField = FLUID_OR_MARKER_ID.test(partId || '') || emissiveHot;
    // IMPORTANT (GOAL-제작기준.md 5절): Do NOT exclude translucent physical solids just because transparent=true!
    const isPhysicalSolid = !ancHelper && !isPlanar && !isOverlay && !isFluidOrField && dims[1] >= 0.025 && opacity >= 0.30;

    wbox.getCenter(wc);
    o.getWorldQuaternion(wq);
    raw.push({
      uuid: o.uuid,
      name: o.name || '',
      mesh: o,
      partId,
      geoType: geo.type,
      geoParams: gp,
      isAnalyticFast,
      opacity,
      ancHelper,
      isFluidOrField,
      isPhysicalSolid,
      fullDraw,
      lbox,
      lsize,
      ws: [Math.abs(ws.x), Math.abs(ws.y), Math.abs(ws.z)],
      wbox,
      wsize,
      wc: [wc.x, wc.y, wc.z],
      wq: [wq.x, wq.y, wq.z, wq.w],
      maxDim: dims[2],
      minDim: dims[0],
      invMat: o.matrixWorld.clone().invert(),
      surfPts,
      interiorProbes,
      localTris,
      isClosedTriGeo,
    });
  });
  return raw;
}

function auditModel(spec, varIdx, cutawayFlag, opts = {}) {
  const v = spec.variants[varIdx];
  const baseParams = {
    ...Object.fromEntries((spec.params || []).map(q => [q.key, q.default])),
    ...(v.presetParams || {}),
    ...(opts.overrideParams || {})
  };
  const state = {
    p: 0,
    t: 0,
    variantIndex: varIdx,
    variantId: v.id,
    cutaway: cutawayFlag,
    showLabels: true,
    params: baseParams
  };

  const pSamples = opts.pSamples || buildTimestamps(spec);
  const view = spec.mount(state);
  const eng = makeHeadlessEngine(820, 480);
  eng.activeSpec = spec;
  eng.setCameraFromSpec(spec);
  eng._syncCamera(eng.width / eng.height);

  // Pass 1: record complete motion trajectory across all pSamples (0..1) so relative motion & free-fall are known exactly
  const traj = new Map(); // uuid -> [{p, wc, wq, partId, maxDim}]
  const firstSeenAt = new Map();
  for (const pVal of pSamples) {
    state.p = pVal;
    state.t = pVal * (spec.period || 10);
    view.update(state);
    const meshes = extractFrameMeshes(view.root, false);
    for (const m of meshes) {
      if (!firstSeenAt.has(m.uuid)) firstSeenAt.set(m.uuid, pVal);
      if (!traj.has(m.uuid)) traj.set(m.uuid, []);
      traj.get(m.uuid).push({ p: pVal, wc: m.wc, wq: m.wq, ws: m.ws, wbox: m.wbox.clone(), partId: m.partId, maxDim: m.maxDim, isSolid: m.isPhysicalSolid });
    }
  }

  const _qAInv = new T.Quaternion(), _qB = new T.Quaternion(), _qRel = new T.Quaternion(), _vRel = new T.Vector3();
  function pairMovesRelatively(uuidA, uuidB) {
    const hA = traj.get(uuidA), hB = traj.get(uuidB);
    if (!hA || !hB) return true;
    const mapB = new Map(hB.map(r => [r.p, r]));
    let ref = null;
    for (const ra of hA) {
      const rb = mapB.get(ra.p);
      if (!rb) continue;
      _qAInv.set(ra.wq[0], ra.wq[1], ra.wq[2], ra.wq[3]).invert();
      _qB.set(rb.wq[0], rb.wq[1], rb.wq[2], rb.wq[3]);
      _qRel.multiplyQuaternions(_qAInv, _qB);
      _vRel.set(rb.wc[0] - ra.wc[0], rb.wc[1] - ra.wc[1], rb.wc[2] - ra.wc[2]).applyQuaternion(_qAInv);
      const rel = [_vRel.x, _vRel.y, _vRel.z];
      const rq = [_qRel.x, _qRel.y, _qRel.z, _qRel.w];
      if (!ref) {
        ref = { rel, rq, wsA: ra.ws, wsB: rb.ws };
      } else {
        if (Math.hypot(rel[0] - ref.rel[0], rel[1] - ref.rel[1], rel[2] - ref.rel[2]) > 0.010) return true;
        const qDot = Math.abs(rq[0] * ref.rq[0] + rq[1] * ref.rq[1] + rq[2] * ref.rq[2] + rq[3] * ref.rq[3]);
        if (1 - qDot > 0.004) return true;
        const dScaleA = Math.hypot(ra.ws[0] - ref.wsA[0], ra.ws[1] - ref.wsA[1], ra.ws[2] - ref.wsA[2]);
        const dScaleB = Math.hypot(rb.ws[0] - ref.wsB[0], rb.ws[1] - ref.wsB[1], rb.ws[2] - ref.wsB[2]);
        if (dScaleA + dScaleB > 0.015) return true;
      }
    }
    return false;
  }

  function isInGravityDrop(uuid, pVal) {
    const h = traj.get(uuid);
    if (!h || h.length < 3) return false;
    const idx = h.findIndex(r => Math.abs(r.p - pVal) < 1e-6);
    if (idx <= 0) return false;
    const prev = h[idx - 1], cur = h[idx];
    const dt = Math.max(1e-4, cur.p - prev.p);
    const vy = (cur.wc[1] - prev.wc[1]) / dt;
    return vy < -1.2 && pVal >= 0.75;
  }

  // Check for DISCONNECTED_TAG_SPOOF (e.g. permanent static floor plate sharing partId with delayed dynamic product far away)
  const issues = [];
  const byPartTraj = new Map();
  for (const [uuid, h] of traj.entries()) {
    const pid = h[0].partId;
    if (!pid || !h[0].isSolid) continue;
    if (!byPartTraj.has(pid)) byPartTraj.set(pid, []);
    let maxMove = 0;
    for (let i = 1; i < h.length; i++) {
      maxMove = Math.max(maxMove, Math.hypot(h[i].wc[0] - h[0].wc[0], h[i].wc[1] - h[0].wc[1], h[i].wc[2] - h[0].wc[2]));
    }
    byPartTraj.get(pid).push({ uuid, firstP: firstSeenAt.get(uuid), maxMove, wc0: h[0].wc, wb0: h[0].wbox });
  }
  for (const [pid, list] of byPartTraj.entries()) {
    const permanentStatic = list.filter(x => x.firstP === pSamples[0] && x.maxMove < 1e-4);
    const delayedDynamic = list.filter(x => x.firstP > 0.15 && x.maxMove > 0.15);
    if (permanentStatic.length > 0 && delayedDynamic.length > 0) {
      for (const ps of permanentStatic) {
        for (const dd of delayedDynamic) {
          const dx = Math.max(0, ps.wb0.min.x - dd.wb0.max.x, dd.wb0.min.x - ps.wb0.max.x);
          const dy = Math.max(0, ps.wb0.min.y - dd.wb0.max.y, dd.wb0.min.y - ps.wb0.max.y);
          const dz = Math.max(0, ps.wb0.min.z - dd.wb0.max.z, dd.wb0.min.z - ps.wb0.max.z);
          const gap = Math.hypot(dx, dy, dz);
          if (gap > 0.45) {
            issues.push({ kind: 'DISCONNECTED_TAG_SPOOF', p: 0, partId: pid, gap: +gap.toFixed(2) });
          }
        }
      }
    }
  }

  // Pass 2: detailed per-frame spatial, grounding, slot, and badge checks
  let maxMeshes = 0, maxSolids = 0, totalBadgeChecks = 0, totalContactChecks = 0;
  const groundedByUuid = new Map();
  const isAbstract = ABSTRACT_SPACE_SCENES.has(spec.id) || spec.showGrid === false;

  for (const pVal of pSamples) {
    state.p = pVal;
    state.t = pVal * (spec.period || 10);
    view.update(state);
    const rawMeshes = extractFrameMeshes(view.root);
    const linePtsByPart = extractVisibleLinePoints(view.root);
    const solids = rawMeshes.filter(m => m.isPhysicalSolid);
    maxMeshes = Math.max(maxMeshes, rawMeshes.length);
    maxSolids = Math.max(maxSolids, solids.length);

    // 1. Engine3D Badge Simulation (exact _paneParts + _resolvePartAnchor + 2D HUD placement)
    eng.partMap = new Map();
    const { parts, anchors: positions, partMeshes, opaqueList } = eng._paneParts(view, state, 'A');
    const vw = eng.width, vh = eng.height;
    const placed = [];
    for (const p of parts) {
      if (!positions[p.id]) continue;
      totalBadgeChecks++;
      const ownMeshes = rawMeshes.filter(m => m.partId === p.id && m.maxDim >= 0.015);
      const ownLinePts = linePtsByPart.get(p.id) || [];
      if (ownMeshes.length === 0 && ownLinePts.length === 0) {
        issues.push({ kind: 'GHOST_BADGE', p: pVal, partId: p.id });
        continue;
      }
      const resolved = eng._resolvePartAnchor(p.id, positions[p.id], partMeshes.get(p.id), opaqueList, false);
      if (!resolved) continue; // cleanly suppressed when 100% sealed inside closed housing
      // Verify resolved anchor is actually near own part
      let bestDist = Infinity;
      for (const om of ownMeshes) bestDist = Math.min(bestDist, pointToMeshDist(resolved.x, resolved.y, resolved.z, om, 0.365, false));
      for (let li = 0; li < ownLinePts.length; li++) {
        const lp = ownLinePts[li];
        bestDist = Math.min(bestDist, Math.hypot(resolved.x - lp[0], resolved.y - lp[1], resolved.z - lp[2]));
      }
      if (bestDist > 0.36) {
        issues.push({ kind: 'BADGE_FAR_FROM_PART', p: pVal, partId: p.id, dist3D: +bestDist.toFixed(3) });
      }
      const pt = resolved.clone().project(eng.camera);
      if (Math.abs(pt.z) > 1 || Math.abs(pt.x) > 1 || Math.abs(pt.y) > 1) continue;
      const sx = (pt.x + 1) * vw / 2, sy = (1 - pt.y) * vh / 2;
      const cx = Math.min(vw - 17, Math.max(17, sx)), cy = Math.min(vh - 17, Math.max(17, sy));
      let bx = cx, by = cy, fit = false;
      for (const minSep of [27, 24.5]) {
        for (let r = 0; r <= 220; r += 13) {
          for (let i = 0; i < 24; i++) {
            const a = i * Math.PI / 12, tx = cx + r * Math.cos(a), ty = cy + r * Math.sin(a);
            if (tx < 15 || tx > vw - 15 || ty < 15 || ty > vh - 15) continue;
            if (placed.every(([u, v2]) => Math.hypot(u - tx, v2 - ty) >= minSep)) { bx = tx; by = ty; fit = true; break; }
          }
          if (fit) break;
        }
        if (fit) break;
      }
      if (!fit) {
        issues.push({ kind: 'BADGE_2D_OVERLAP', p: pVal, partId: p.id });
      } else {
        if (bx < 12 || bx > vw - 12 || by < 12 || by > vh - 12) {
          issues.push({ kind: 'BADGE_EDGE_CLIP', p: pVal, partId: p.id });
        }
        placed.push([bx, by]);
      }
    }

    // 2. Solid Connectivity & Overlap
    const nS = solids.length;
    if (nS >= 2) {
      let sceneMinY = Infinity;
      for (const s of solids) {
        if (!isInGravityDrop(s.uuid, pVal) && s.wbox.min.y < sceneMinY) sceneMinY = s.wbox.min.y;
      }
      if (!Number.isFinite(sceneMinY)) {
        for (const s of solids) if (s.wbox.min.y < sceneMinY) sceneMinY = s.wbox.min.y;
      }
      let groundY = sceneMinY + 0.12;
      for (const s of solids) {
        if (s.wbox.min.y <= sceneMinY + 0.06 && s.wsize.x > 2.2 && s.wsize.z > 1.0 && s.wsize.y < 0.48) {
          groundY = Math.max(groundY, s.wbox.max.y + 0.065);
        }
      }

      const adj = Array.from({ length: nS }, () => []);
      const CONTACT_GAP = 0.082;
      for (let i = 0; i < nS; i++) {
        for (let j = i + 1; j < nS; j++) {
          totalContactChecks++;
          if (meshesTouch(solids[i], solids[j], CONTACT_GAP)) {
            adj[i].push(j);
            adj[j].push(i);
          }
        }
      }

      if (!isAbstract) {
        const grounded = new Array(nS).fill(false);
        const q = [];
        for (let i = 0; i < nS; i++) {
          if (solids[i].wbox.min.y <= groundY) {
            grounded[i] = true;
            q.push(i);
          }
        }
        while (q.length > 0) {
          const u = q.shift();
          for (const nb of adj[u]) {
            if (!grounded[nb]) {
              grounded[nb] = true;
              q.push(nb);
            }
          }
        }

        const seenU = new Array(nS).fill(false);
        for (let i = 0; i < nS; i++) {
          if (grounded[i]) {
            if (!groundedByUuid.has(solids[i].uuid)) groundedByUuid.set(solids[i].uuid, []);
            groundedByUuid.get(solids[i].uuid).push({ p: pVal, grounded: true });
            continue;
          }
          if (!groundedByUuid.has(solids[i].uuid)) groundedByUuid.set(solids[i].uuid, []);
          groundedByUuid.get(solids[i].uuid).push({ p: pVal, grounded: false });
          if (seenU[i]) continue;
          const comp = [], cq = [i];
          seenU[i] = true;
          while (cq.length > 0) {
            const u = cq.shift();
            comp.push(solids[u]);
            for (const nb of adj[u]) {
              if (!grounded[nb] && !seenU[nb]) { seenU[nb] = true; cq.push(nb); }
            }
          }
          const compMaxDim = Math.max(...comp.map(m => m.maxDim));
          if (compMaxDim < 0.16) continue;
          if (comp.every(m => isInGravityDrop(m.uuid, pVal))) continue;
          const partsInComp = [...new Set(comp.map(m => m.partId || 'untagged'))];
          issues.push({
            kind: 'FLOATING_SOLID_COMPONENT',
            p: pVal,
            parts: partsInComp,
            meshCount: comp.length,
            maxDim: +compMaxDim.toFixed(2)
          });
        }

        if (!cutawayFlag) {
          const byPart = new Map();
          for (let i = 0; i < nS; i++) {
            const pid = solids[i].partId;
            if (!pid) continue;
            if (!byPart.has(pid)) byPart.set(pid, []);
            byPart.get(pid).push(i);
          }
          for (const [pid, idxs] of byPart.entries()) {
            if (idxs.length < 3 || !/(die|platen|housing|frame|block)/i.test(pid)) continue;
            const vis = new Set(), pComps = [];
            for (const stIdx of idxs) {
              if (vis.has(stIdx)) continue;
              const cl = [], qq = [stIdx];
              vis.add(stIdx);
              while (qq.length > 0) {
                const u = qq.shift();
                cl.push(solids[u]);
                for (const nb of adj[u]) {
                  if (solids[nb].partId === pid && !vis.has(nb)) { vis.add(nb); qq.push(nb); }
                }
              }
              pComps.push(cl);
            }
            if (pComps.length >= 2) {
              const boxes = pComps.map(cl => { const b = new T.Box3(); cl.forEach(m => b.union(m.wbox)); return b; });
              for (let a = 0; a < boxes.length; a++) {
                for (let b = a + 1; b < boxes.length; b++) {
                  const ba = boxes[a], bb = boxes[b];
                  const xOv = Math.min(ba.max.x, bb.max.x) - Math.max(ba.min.x, bb.min.x);
                  const zOv = Math.min(ba.max.z, bb.max.z) - Math.max(ba.min.z, bb.min.z);
                  const yGap = Math.max(ba.min.y - bb.max.y, bb.min.y - ba.max.y);
                  if (xOv > 0.45 && zOv > 0.8 && yGap > 0.08 && yGap < 0.28) {
                    issues.push({ kind: 'SLOTTED_FRAGMENTED_PART', p: pVal, partId: pid, slotGapY: +yGap.toFixed(3) });
                    a = boxes.length;
                    break;
                  }
                }
              }
            }
          }
        }
      }

      // 3. Solid-on-Solid 3D Interpenetration via Intersection-Box Focused Joint Interior Probing
      // (Catches even narrow 0.075 x 0.070 x 1.830 edge/corner overlaps on rotated boxes, cylinders, spheres & drilled extrudes!)
      const PEN_TOL = 0.018;
      const MIN_SPAN = PEN_TOL * 2.1; // 0.0378 world units minimum penetration thickness
      for (let i = 0; i < nS; i++) {
        const A = solids[i];
        for (let j = i + 1; j < nS; j++) {
          const B = solids[j];
          const samePart = A.partId && B.partId && A.partId === B.partId;
          if (samePart && !pairMovesRelatively(A.uuid, B.uuid)) continue;
          if (!A.partId && !B.partId && !pairMovesRelatively(A.uuid, B.uuid)) continue;

          const ix0 = Math.max(A.wbox.min.x, B.wbox.min.x), ix1 = Math.min(A.wbox.max.x, B.wbox.max.x);
          if (ix1 - ix0 <= MIN_SPAN) continue;
          const iy0 = Math.max(A.wbox.min.y, B.wbox.min.y), iy1 = Math.min(A.wbox.max.y, B.wbox.max.y);
          if (iy1 - iy0 <= MIN_SPAN) continue;
          const iz0 = Math.max(A.wbox.min.z, B.wbox.min.z), iz1 = Math.min(A.wbox.max.z, B.wbox.max.z);
          if (iz1 - iz0 <= MIN_SPAN) continue;

          let jointHits = 0;
          const G = 5;
          const costFirstA = A.isAnalyticFast ? 0 : (A.localTris ? A.localTris.length : 1e9);
          const costFirstB = B.isAnalyticFast ? 0 : (B.localTris ? B.localTris.length : 1e9);
          const M1 = costFirstA <= costFirstB ? A : B;
          const M2 = M1 === A ? B : A;
          for (let gx = 0; gx < G && jointHits < 2; gx++) {
            const px = ix0 + (ix1 - ix0) * ((gx + 0.5) / G);
            for (let gy = 0; gy < G && jointHits < 2; gy++) {
              const py = iy0 + (iy1 - iy0) * ((gy + 0.5) / G);
              for (let gz = 0; gz < G; gz++) {
                const pz = iz0 + (iz1 - iz0) * ((gz + 0.5) / G);
                if (strictlyInsideMesh(px, py, pz, M1, PEN_TOL) && strictlyInsideMesh(px, py, pz, M2, PEN_TOL)) {
                  jointHits++;
                  if (jointHits >= 2) break;
                }
              }
            }
          }
          if (jointHits === 0) {
            const mx = (ix0 + ix1) * 0.5, my = (iy0 + iy1) * 0.5, mz = (iz0 + iz1) * 0.5;
            if (strictlyInsideMesh(mx, my, mz, M1, PEN_TOL) && strictlyInsideMesh(mx, my, mz, M2, PEN_TOL)) jointHits = 1;
          }

          if (jointHits >= 1) {
            issues.push({
              kind: 'SOLID_3D_OVERLAP',
              p: pVal,
              partA: A.partId || 'untagged',
              geoA: A.geoType,
              partB: B.partId || 'untagged',
              geoB: B.geoType,
              overlapSize: [+(ix1 - ix0).toFixed(3), +(iy1 - iy0).toFixed(3), +(iz1 - iz0).toFixed(3)]
            });
          }
        }
      }

      // 3b. Continuous/Drawn Through-Flow Exit Obstruction Check (+X exiting tube/strand/strip blocked by stationary post/plug)
      const FLOW_OUT_ID = /^(tube|strand|exit|strip)$/i;
      const flowSolids = solids.filter(m => FLOW_OUT_ID.test(m.partId || ''));
      if (flowSolids.length > 0 && !(spec.id === 'explore-04')) {
        const fb = new T.Box3();
        flowSolids.forEach(m => fb.union(m.wbox));
        const fSz = new T.Vector3(); fb.getSize(fSz);
        if (fSz.x > 2.6) {
          const rightEnd = new T.Box3();
          let hasRight = false;
          for (const m of flowSolids) {
            if (m.wbox.max.x >= fb.max.x - 0.55) { rightEnd.union(m.wbox); hasRight = true; }
          }
          if (hasRight) {
            for (const ob of solids) {
              if (FLOW_OUT_ID.test(ob.partId || '')) continue;
              const obHist = traj.get(ob.uuid) || [];
              const obMoveX = obHist.length >= 2 ? Math.abs(obHist[obHist.length - 1].wc[0] - obHist[0].wc[0]) : 0;
              if (obMoveX > 0.25) continue;
              // Stationary part positioned at or immediately ahead of the exiting +X end [fb.max.x - 0.25, fb.max.x + 0.45]
              if (ob.wbox.min.x >= fb.max.x - 0.25 && ob.wbox.min.x <= fb.max.x + 0.45 && ob.wbox.max.x >= fb.max.x - 0.02) {
                const yOv = Math.min(ob.wbox.max.y, rightEnd.max.y) - Math.max(ob.wbox.min.y, rightEnd.min.y);
                const zOv = Math.min(ob.wbox.max.z, rightEnd.max.z) - Math.max(ob.wbox.min.z, rightEnd.min.z);
                if (yOv > 0.04 && zOv > 0.04) {
                  issues.push({
                    kind: 'THROUGH_FLOW_EXIT_BLOCKED',
                    p: pVal,
                    flowPart: flowSolids[0].partId,
                    blockerPart: ob.partId || 'untagged',
                    blockerGeo: ob.geoType,
                    exitX: +fb.max.x.toFixed(2)
                  });
                }
              }
            }
          }
        }
      }
    }
  }

  // 4. Kinematic Causal Check (moving physical solid floating ungrounded mid-motion)
  if (!isAbstract) {
    for (const [uuid, h] of traj.entries()) {
      if (!h[0].isSolid || h[0].maxDim < 0.16 || h.length < 2) continue;
      let maxMove = 0;
      for (let i = 1; i < h.length; i++) {
        maxMove = Math.max(maxMove, Math.hypot(h[i].wc[0] - h[0].wc[0], h[i].wc[1] - h[0].wc[1], h[i].wc[2] - h[0].wc[2]));
      }
      if (maxMove > 0.08) {
        const gList = groundedByUuid.get(uuid) || [];
        const ungroundedMid = gList.filter(g => !g.grounded && !isInGravityDrop(uuid, g.p) && g.p > 0.05 && g.p < 0.90);
        if (ungroundedMid.length > 0) {
          issues.push({
            kind: 'UNDRIVEN_ISOLATED_MOVING_PART',
            partId: h[0].partId || 'untagged',
            maxDisp: +maxMove.toFixed(2),
            p_list: ungroundedMid.map(g => g.p)
          });
        }
      }
    }
  }

  if (view.dispose) { try { view.dispose(); } catch (e) {} }
  window.CAD.dispose(view.root);

  // Deduplicate issues by kind + stable structural signature (tracking maxOverlapSize / maxDist across frames)
  const dedup = new Map();
  for (const it of issues) {
    const copy = { ...it };
    const pv = copy.p;
    delete copy.p;
    let keyObj = copy;
    if (copy.kind === 'SOLID_3D_OVERLAP') {
      keyObj = { kind: copy.kind, partA: copy.partA, geoA: copy.geoA, partB: copy.partB, geoB: copy.geoB };
    } else if (copy.kind === 'THROUGH_FLOW_EXIT_BLOCKED') {
      keyObj = { kind: copy.kind, flowPart: copy.flowPart, blockerPart: copy.blockerPart, blockerGeo: copy.blockerGeo };
    } else if (copy.kind === 'BADGE_FAR_FROM_PART') {
      keyObj = { kind: copy.kind, partId: copy.partId };
    } else if (copy.kind === 'FLOATING_SOLID_COMPONENT') {
      keyObj = { kind: copy.kind, parts: copy.parts };
    } else if (copy.kind === 'UNDRIVEN_ISOLATED_MOVING_PART') {
      keyObj = { kind: copy.kind, partId: copy.partId };
    }
    const key = JSON.stringify(keyObj);
    if (!dedup.has(key)) {
      dedup.set(key, { ...copy, p_list: copy.p_list || (pv !== undefined ? [pv] : []) });
    } else {
      const ex = dedup.get(key);
      if (pv !== undefined && !ex.p_list.includes(pv)) ex.p_list.push(pv);
      if (copy.overlapSize && ex.overlapSize) {
        const vNew = copy.overlapSize[0] * copy.overlapSize[1] * copy.overlapSize[2];
        const vOld = ex.overlapSize[0] * ex.overlapSize[1] * ex.overlapSize[2];
        if (vNew > vOld) ex.overlapSize = copy.overlapSize;
      }
      if (copy.dist3D !== undefined && (ex.dist3D === undefined || copy.dist3D > ex.dist3D)) ex.dist3D = copy.dist3D;
      if (copy.maxDim !== undefined && (ex.maxDim === undefined || copy.maxDim > ex.maxDim)) ex.maxDim = copy.maxDim;
    }
  }

  return {
    sceneId: spec.id,
    variantIdx: varIdx,
    variantId: v.id,
    cutaway: cutawayFlag,
    isAbstract,
    timestampsCount: pSamples.length,
    maxTimestamp: pSamples[pSamples.length - 1],
    maxMeshes,
    maxSolids,
    badgeChecks: totalBadgeChecks,
    contactChecks: totalContactChecks,
    issues: [...dedup.values()]
  };
}

// ============================================================================
// SECTION 5 SELF-TESTS: Fault-Injection Counterexample Verification
// ============================================================================
function runSelfTests() {
  // Counterexample 1 & 2: Synthetic Broken Die-Casting with floor tag spoof, 0.075x0.070x1.830 shoe overlap,
  // horizontal rectangular air slot in moveDie, and ungrounded magic moving ejector plate
  const brokenSpec = {
    id: '__selftest_broken_die__',
    title: 'Selftest Broken Die',
    period: 10,
    showGrid: true,
    hasCutaway: true,
    camera: { pos: [1, 1.5, 10], target: [0, -0.2, 0], fov: 32, span: 5.6 },
    variants: [{ id: 'broken', label: 'Broken' }],
    params: [],
    stages: [{ at: 0, title: 'a', desc: 'a' }, { at: 0.8, title: 'b', desc: 'b' }],
    parts: [
      { id: 'moveDie', name: 'MoveDie', role: 'r' },
      { id: 'ejector', name: 'Ejector', role: 'r' },
      { id: 'casting', name: 'Casting', role: 'r' }
    ],
    mount() {
      const root = new T.Group();
      const base = window.CAD.box(8.8, 0.23, 2.9, 'dark', {});
      base.position.y = -2.2 + 0.115;
      // Static floor plate spoofed as 'casting'
      const tray = window.CAD.box(1.55, 0.10, 2.48, 'stock', { partId: 'casting' });
      tray.position.set(0.87, -1.92, 0);
      // Moving die shoe overlapping tray by 0.075 x 0.070 x 1.830 at p=0
      const shoe = window.CAD.box(0.74, 0.27, 1.83, 'dark', { partId: 'moveDie' });
      // Slotted moveDie slabs separated by 0.12m rectangular air trenches
      const topSlab = window.CAD.box(0.85, 0.98, 2.2, 'die', { partId: 'moveDie' });
      const midSlab = window.CAD.box(0.85, 1.10, 2.2, 'die', { partId: 'moveDie' });
      const botSlab = window.CAD.box(0.85, 0.98, 2.2, 'die', { partId: 'moveDie' });
      // Floating undriven ejector plate
      const ejPlate = window.CAD.box(0.15, 1.8, 0.95, 'mintDark', { partId: 'ejector' });
      // Dynamic product appearing at p >= 0.4 far above tray
      const prod = window.CAD.box(0.3, 0.8, 0.8, 'brass', { partId: 'casting' });
      root.add(base, tray, shoe, topSlab, midSlab, botSlab, ejPlate, prod);
      return {
        root,
        update(s) {
          const op = 1.35 * (1 - Math.min(1, s.p * 5));
          shoe.position.set(0.59 + op, -1.805, -0.08);
          botSlab.position.set(0.56 + op, -1.16, 0);
          midSlab.position.set(0.56 + op, 0.0, 0); // 0.13m air slot above & below!
          topSlab.position.set(0.56 + op, 1.16, 0);
          ejPlate.position.set(2.4 + op - 0.5 * Math.max(0, s.p - 0.7), 0, 0); // floating in air!
          prod.visible = s.p >= 0.4;
          prod.position.set(0.2 + op, 0.1 - (s.p > 0.9 ? 0.5 : 0), 0);
        },
        anchors() {
          return { moveDie: [0.6, 1.1, 1.1], ejector: [2.4, 0, 0.4], casting: [0.5, 0, 0] };
        }
      };
    }
  };

  const resBroken = auditModel(brokenSpec, 0, false);
  const kinds = new Set(resBroken.issues.map(x => x.kind));
  if (!kinds.has('SOLID_3D_OVERLAP')) {
    const dbgView = brokenSpec.mount();
    dbgView.update({ p: 0 });
    const dbgMeshes = extractFrameMeshes(dbgView.root);
    console.error('DEBUG resBroken:', JSON.stringify({ summary: resBroken, extractedCount: dbgMeshes.length, sample: dbgMeshes.slice(0, 3).map(m => ({ partId: m.partId, isPhysicalSolid: m.isPhysicalSolid, min: m.wbox.min, max: m.wbox.max })) }, null, 2));
  }
  assert(kinds.has('SOLID_3D_OVERLAP'), 'SelfTest failed: missed 0.075x0.070x1.830 shoe/tray overlap');
  assert(kinds.has('DISCONNECTED_TAG_SPOOF'), 'SelfTest failed: missed static floor plate casting tag spoof');
  assert(kinds.has('SLOTTED_FRAGMENTED_PART'), 'SelfTest failed: missed rectangular air-slot fragmented moveDie');
  assert(kinds.has('FLOATING_SOLID_COMPONENT'), 'SelfTest failed: missed floating mid-slab & ejector plate');
  assert(kinds.has('UNDRIVEN_ISOLATED_MOVING_PART'), 'SelfTest failed: missed undriven isolated moving ejector');

  // Counterexample 3: Causal Ejection Fault-Injection on REAL compiled die-casting (cold & hot)
  const dcSpec = sceneMap.get('die-casting');
  assert(dcSpec, 'Missing die-casting scene');
  for (let vi = 0; vi < dcSpec.variants.length; vi++) {
    const v = dcSpec.variants[vi];
    const mkState = sever => ({
      p: 0, t: 0, variantIndex: vi, variantId: v.id, cutaway: true, showLabels: true, __severActuator: sever,
      params: { ...Object.fromEntries(dcSpec.params.map(q => [q.key, q.default])), ...v.presetParams }
    });
    // Normal actuation: casting must clear core and fall > 0.6 by p=0.98, and pins retract by p=1.0
    const sNorm = mkState(false), mNorm = dcSpec.mount(sNorm);
    sNorm.p = 0.98; mNorm.update(sNorm);
    assert(mNorm.root.userData.motion.clearedCore === true && mNorm.root.userData.motion.drop > 0.6,
      'SelfTest failed: normal die-casting did not release & drop casting after p=0.91');
    sNorm.p = 1.00; mNorm.update(sNorm);
    assert(mNorm.root.userData.motion.ejectExtend < 0.01, 'SelfTest failed: ejector pins did not retract at p=1.00');
    window.CAD.dispose(mNorm.root);

    // Severed actuation: casting MUST remain stuck on core (clearedCore=false, drop=0) even at p=0.98!
    const sSev = mkState(true), mSev = dcSpec.mount(sSev);
    for (const tp of [0.82, 0.90, 0.96, 0.99]) {
      sSev.p = tp; mSev.update(sSev);
      assert(mSev.root.userData.motion.clearedCore === false && mSev.root.userData.motion.drop === 0,
        'SelfTest failed: casting magically ejected when actuator was severed at p=' + tp);
    }
    window.CAD.dispose(mSev.root);
  }

  // Counterexample 4: Broken Tube-Drawing Exit Wall & End-Plug Blocking +X Flow (2026-12-21 explore-02 regression lock)
  const brokenDrawSpec = {
    id: '__selftest_blocked_tube_draw__',
    title: 'Selftest Blocked Tube Draw',
    period: 14,
    showGrid: true,
    hasCutaway: false,
    camera: { pos: [3.5, 2.5, 8.5], target: [0, 0, 0], fov: 34, span: 6 },
    variants: [{ id: 'plug', label: 'Plug' }],
    params: [],
    stages: [{ at: 0, title: 'a', desc: 'a' }, { at: 0.75, title: 'b', desc: 'b' }],
    parts: [{ id: 'tube', name: '인발관', role: 'r' }, { id: 'die', name: '다이', role: 'r' }],
    mount() {
      const root = new T.Group();
      const bed = window.CAD.box(6.9, 0.18, 1.6, 'dark', { partId: 'die' });
      bed.position.set(-0.2, -1.47, -0.62);
      const dieBox = window.CAD.box(1.32, 1.38, 1.38, 'die', { partId: 'die' });
      dieBox.position.set(-0.19, -0.69, -0.69);
      const tubeMesh = window.CAD.cyl(0.75, 0.75, 5.8, 'stock', { axis: 'x', partId: 'tube' });
      tubeMesh.position.set(0, 0, 0);
      // Bogus end post & end cylinder placed right at x=2.90..3.22 blocking the exiting tube!
      const exitWall = window.CAD.box(0.32, 1.06, 0.76, 'dark', { partId: 'die' });
      exitWall.position.set(3.06, -0.85, -0.32);
      const exitPlug = window.CAD.cyl(0.38, 0.38, 0.28, 'die', { axis: 'x', partId: 'die' });
      exitPlug.position.set(2.94, 0, 0);
      root.add(bed, dieBox, tubeMesh, exitWall, exitPlug);
      return { root, update() {}, anchors() { return { tube: [2.1, -0.5, 0], die: [-0.2, 1.1, 0] }; } };
    }
  };
  const resBlockedDraw = auditModel(brokenDrawSpec, 0, false);
  const drawKinds = new Set(resBlockedDraw.issues.map(x => x.kind));
  assert(drawKinds.has('THROUGH_FLOW_EXIT_BLOCKED'), 'SelfTest failed: missed right-end post/plug blocking +X drawn tube exit');

  return {
    passed: true,
    checkedCounterexamples: [
      '0.075x0.070x1.830_shoe_tray_overlap',
      'disconnected_static_floor_casting_tag_spoof',
      'rectangular_air_slot_fragmented_moveDie',
      'floating_ungrounded_solid_component',
      'undriven_isolated_moving_ejector',
      'die_casting_post_91pct_drop_and_retract',
      'die_casting_severed_actuator_stays_on_core',
      'through_flow_exit_blocked_by_end_post'
    ]
  };
}

const selfTest = runSelfTests();
const onlyFilter = input.only ? new Set(input.only) : null;
const modelRows = [];
const flaggedScenes = [];
const countsByKind = {};
let auditedScenes = 0;

for (const sid of sceneOrder) {
  if (onlyFilter && !onlyFilter.has(sid)) continue;
  auditedScenes++;
  const spec = sceneMap.get(sid);
  const sceneVariantsOut = [];
  for (let vi = 0; vi < spec.variants.length; vi++) {
    const v = spec.variants[vi];
    const hasCut = !!spec.hasCutaway && v.hasCutaway !== false;
    const cutModes = hasCut ? [false, true] : [false];
    for (const cut of cutModes) {
      const res = auditModel(spec, vi, cut);
      modelRows.push({
        sceneId: sid,
        variantIdx: vi,
        variantId: v.id,
        cutaway: cut,
        isAbstract: res.isAbstract,
        timestampsCount: res.timestampsCount,
        maxTimestamp: res.maxTimestamp,
        maxMeshes: res.maxMeshes,
        maxSolids: res.maxSolids,
        badgeChecks: res.badgeChecks,
        contactChecks: res.contactChecks,
        issueCount: res.issues.length
      });
      if (res.issues.length > 0) {
        for (const it of res.issues) {
          countsByKind[it.kind] = (countsByKind[it.kind] || 0) + 1;
        }
        sceneVariantsOut.push({
          variantIdx: vi,
          variantId: v.id,
          label: v.label,
          cutaway: cut,
          issues: res.issues
        });
      }
    }
  }
  if (sceneVariantsOut.length > 0) {
    flaggedScenes.push({ id: sid, title: spec.title, variants: sceneVariantsOut });
  }
  if (auditedScenes % 10 === 0 || sceneVariantsOut.length > 0) {
    console.log(`[spatial3d ${auditedScenes}/${onlyFilter ? onlyFilter.size : 97}] ${sid} -> issues=${sceneVariantsOut.reduce((a, v) => a + v.issues.length, 0)} (flaggedScenes=${flaggedScenes.length})`);
  }
}

const totalModels = sceneOrder
  .filter(sid => !onlyFilter || onlyFilter.has(sid))
  .reduce((acc, sid) => acc + sceneMap.get(sid).variants.length, 0);

const output = {
  html_sha256: input.html_sha256,
  selfTest,
  summary: {
    auditedScenes,
    auditedModels: totalModels,
    executedModelModeRows: modelRows.length,
    flaggedScenes: flaggedScenes.length,
    flaggedModelModeRows: modelRows.filter(r => r.issueCount > 0).length,
    countsByKind
  },
  modelRows,
  scenes: flaggedScenes
};

fs.writeFileSync(input.outPath, JSON.stringify(output, null, 2), 'utf8');
console.log(JSON.stringify(output.summary));
