/* Synced 2D engineering schematic / plot SVG builder (viewBox 420x270) */
(function () {
  'use strict';

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
  }

  function stripOuterParens(t) {
    if (!t || t[0] !== '(' || t[t.length - 1] !== ')') return t;
    let d = 0;
    for (let i = 0; i < t.length; i++) {
      if (t[i] === '(') d++;
      else if (t[i] === ')') {
        d--;
        if (d === 0 && i < t.length - 1) return t;
      }
    }
    return d === 0 ? t.slice(1, -1) : t;
  }

  function applyMathTokens(escapedStr, openSub, closeSub, openSup, closeSup) {
    if (!escapedStr || escapedStr.length < 2) {
      return escapedStr;
    }
    let out = escapedStr;
    // 1. Explicit underscore subscripts where base token is <= 3 math letters/symbols (allow optional leading numeric coeff like 2r_m, 3σ_x)
    out = out.replace(/(^|[^A-Za-z_])([A-Za-zα-ωΑ-ΩΔστρμθηφψωλκϵε]{1,3}|\|[A-Za-zα-ωΑ-Ω0-9₁₂]+)_(\([^)<>&]+\)|[A-Za-zα-ωΑ-Ω0-9∞+-]+)(?![A-Za-z0-9_])/g,
      (_, pre, base, sub) => pre + base + openSub + stripOuterParens(sub) + closeSub);
    // 2. Un-underscored standard engineering subscript tokens (strict word boundaries; excludes English prose, units, chemistry like Zn/Sn, and dimensionless upright numbers like Re/Nu/Pr/Ma or KL)
    out = out.replace(/(^|[^A-Za-z0-9_])(σmax|σmin|σvM|σTr|σyy|σY|σy|σx|σz|σr|σn|σa|σc|σt|τmax|τmin|τxy|τxz|τyz|τnt|τY|τm|φf|ωn|ωd|ωr|ω1|ω2|αt|αi|F12|F21|F1s|F0|F1|F2|Fb|Fa|Fc|Ft|Fn|Fr|Fm|Fi|Fs|Wt|Wr|Wa|Wn|vA|vB|vC|v0|vf|v1|v2|Vc|Vs|Vmax|VB|Xst|Pcr|P0|P1|P2|Sut|Ssy|Sy|Su|Se|Sp|Sf|Nf|Kw|Kt|Kf|Kts|Ks|KT|KIc|Kth|Mf|My|Ty|Hs|Ms|A0|Af|Ap|D0|Df|Dd|Dm|h0|hf|h1|h2|t0|tf|td|tw|tc|d0|df|r1|r2|ri|ro|rm|rp|L10|L1|L2|T1|T2|T3|T4|Tb|Tc|Th|Tm|s1|s2|s3|e1|e2|G1|G2|E1|E2|n1|n2|z1|z2|Z1|Z2|m1|m2|k1|k2|c1|c2|Ra|Rt|ap|Cd)(?![A-Za-z0-9_])/g,
      (_, pre, tok) => pre + tok.slice(0, 1) + openSub + tok.slice(1) + closeSub);
    // 3. Explicit caret superscripts (e.g. VT^0.25, (C/V)^(1/n), r_p^(-(k−1)/k), 9^(−0.4))
    const supRe = new RegExp('([A-Za-zα-ωΑ-Ω0-9)]|' + closeSub.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + ')\\^(\\([^)<>&]+\\)|\\([−+-]?[^)<>&]+\\)|[−+-]?[0-9.]+(?:/[0-9]+)?|[A-Za-z0-9−+-]+)', 'g');
    out = out.replace(supRe, (_, base, sup) => base + openSup + stripOuterParens(sup).replace(/^-/, '−') + closeSup);
    return out;
  }

  function fmtMathHtml(s) {
    return applyMathTokens(esc(s), '<sub>', '</sub>', '<sup>', '</sup>');
  }

  const SUB_UNI = { '0':'₀','1':'₁','2':'₂','3':'₃','4':'₄','5':'₅','6':'₆','7':'₇','8':'₈','9':'₉','+':'₊','-':'₋','−':'₋','a':'ₐ','e':'ₑ','h':'ₕ','i':'ᵢ','j':'ⱼ','k':'ₖ','l':'ₗ','m':'ₘ','n':'ₙ','o':'ₒ','p':'ₚ','r':'ᵣ','s':'ₛ','t':'ₜ','u':'ᵤ','v':'ᵥ','x':'ₓ' };
  const SUP_UNI = { '0':'⁰','1':'¹','2':'²','3':'³','4':'⁴','5':'⁵','6':'⁶','7':'⁷','8':'⁸','9':'⁹','+':'⁺','-':'⁻','−':'⁻','(':'⁽',')':'⁾','n':'ⁿ','i':'ⁱ' };

  function fmtPlainMath(s) {
    const raw = String(s == null ? '' : s);
    return applyMathTokens(
      raw,
      '\u0001', '\u0002', '\u0003', '\u0004'
    ).replace(/\u0001([^\u0002]+)\u0002/g, (_, sub) => [...sub].every(c => SUB_UNI[c]) ? [...sub].map(c => SUB_UNI[c]).join('') : '‹' + sub + '›')
     .replace(/\u0003([^\u0004]+)\u0004/g, (_, sup) => [...sup].every(c => SUP_UNI[c]) ? [...sup].map(c => SUP_UNI[c]).join('') : '^(' + sup + ')');
  }

  function fmtSvgTextInner(escapedText) {
    return applyMathTokens(
      escapedText,
      '<tspan font-size="76%" baseline-shift="-24%">',
      '</tspan>',
      '<tspan font-size="76%" baseline-shift="34%">',
      '</tspan>'
    );
  }

  function fmtSvgMath(svgMarkup) {
    if (!svgMarkup) return '';
    return String(svgMarkup).replace(/<text([^>]*)>([\s\S]*?)<\/text>/g, (full, attrs, inner) => {
      if (!inner.includes('<tspan')) {
        const next = fmtSvgTextInner(inner);
        return next === inner ? full : `<text${attrs}>${next}</text>`;
      }
      const parts = inner.split(/(<tspan\b[^>]*>[\s\S]*?<\/tspan>)/g);
      let changed = false;
      const rebuilt = parts.map(part => {
        if (part.startsWith('<tspan')) return part;
        const next = fmtSvgTextInner(part);
        if (next !== part) changed = true;
        return next;
      }).join('');
      return changed ? `<text${attrs}>${rebuilt}</text>` : full;
    });
  }

  function measureLabelPx(str) {
    const clean = String(str || '')
      .replace(/_(\([^)]+\)|[A-Za-zα-ωΑ-Ω0-9∞+-]+)/g, (_, x) => x.replace(/^\(|\)$/g, ''))
      .replace(/\^(\([^)]+\)|[A-Za-z0-9.−+-]+)/g, (_, x) => x.replace(/^\(|\)$/g, ''));
    let w = 0;
    for (const ch of clean) {
      w += /[\u1100-\u11ff\u3000-\u9fff\uac00-\ud7af]/.test(ch) ? 9.8 : 6.1;
    }
    return w;
  }

  function hatchDefs() {
    return `<defs>
      <pattern id="diagHatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="8" stroke="#475569" stroke-width="1.6"/>
      </pattern>
      <pattern id="diagHatchHot" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(-45)">
        <line x1="0" y1="0" x2="0" y2="8" stroke="#f97316" stroke-width="1.4" opacity="0.55"/>
      </pattern>
      <pattern id="diagHatchMint" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
        <line x1="0" y1="0" x2="0" y2="8" stroke="#2dd4bf" stroke-width="1.4" opacity="0.5"/>
      </pattern>
      <pattern id="grid2d" width="28" height="28" patternUnits="userSpaceOnUse">
        <path d="M 28 0 L 0 0 0 28" fill="none" stroke="#162638" stroke-width="0.8"/>
      </pattern>
    </defs>`;
  }

  function wrap(inner, title, subtitle) {
    const head = title
      ? `<text x="14" y="20" fill="#e2effa" font-size="12.5" font-weight="700">${esc(title)}</text>`
      : '';
    const sub = subtitle
      ? `<text x="406" y="20" text-anchor="end" fill="#94a3b8" font-size="11">${esc(subtitle)}</text>`
      : '';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 270" width="420" height="270" font-family="Pretendard, Malgun Gothic, system-ui, sans-serif">
      ${hatchDefs()}
      <rect width="420" height="270" fill="#0b1520"/>
      <rect x="0" y="28" width="420" height="242" fill="url(#grid2d)"/>
      <line x1="0" y1="28" x2="420" y2="28" stroke="#1f3448" stroke-width="1"/>
      ${head}${sub}
      ${inner || ''}
    </svg>`;
  }

  function axes(o) {
    const x = o.x, y = o.y, w = o.w, h = o.h;
    let s = `<line x1="${x}" y1="${y + h}" x2="${x + w}" y2="${y + h}" stroke="#64748b" stroke-width="1.4"/>`
          + `<line x1="${x}" y1="${y}" x2="${x}" y2="${y + h}" stroke="#64748b" stroke-width="1.4"/>`;
    if (o.xLabel) {
      if (Array.isArray(o.xTicks) && o.xTicks.length > 0) {
        s += `<text x="${(x + w / 2).toFixed(1)}" y="${(y + h + 27).toFixed(1)}" text-anchor="middle" fill="#cbd5e1" font-size="10.5">${esc(o.xLabel)}</text>`;
      } else {
        s += `<text x="${x + w}" y="${y + h + 16}" text-anchor="end" fill="#cbd5e1" font-size="11">${esc(o.xLabel)}</text>`;
      }
    }
    if (o.yLabel) s += `<text x="${x + 4}" y="${y - 6}" text-anchor="start" fill="#cbd5e1" font-size="11">${esc(o.yLabel)}</text>`;
    if (Array.isArray(o.xTicks)) {
      o.xTicks.forEach(([u, lbl]) => {
        const tx = x + u * w;
        s += `<line x1="${tx.toFixed(1)}" y1="${y + h}" x2="${tx.toFixed(1)}" y2="${y + h + 4}" stroke="#64748b"/>`
           + `<text x="${tx.toFixed(1)}" y="${y + h + 15}" text-anchor="middle" fill="#94a3b8" font-size="10">${esc(lbl)}</text>`;
      });
    }
    if (Array.isArray(o.yTicks)) {
      o.yTicks.forEach(([v, lbl]) => {
        const ty = y + h - v * h;
        s += `<line x1="${x - 4}" y1="${ty.toFixed(1)}" x2="${x}" y2="${ty.toFixed(1)}" stroke="#64748b"/>`
           + `<text x="${x - 6}" y="${(ty + 3.5).toFixed(1)}" text-anchor="end" fill="#94a3b8" font-size="10">${esc(lbl)}</text>`;
      });
    }
    return s;
  }

  function arrow(x1, y1, x2, y2, color, width, label, labelOffset) {
    const col = color || '#f59e0b';
    const w = width || 2.1;
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 2) return '';
    const ang = Math.atan2(dy, dx);
    const hl = Math.min(9, len * 0.48);
    const hw = hl * 0.56;
    const bx = x2 - hl * Math.cos(ang), by = y2 - hl * Math.sin(ang);
    const lx = bx - hw * Math.sin(ang), ly = by + hw * Math.cos(ang);
    const rx = bx + hw * Math.sin(ang), ry = by - hw * Math.cos(ang);
    let s = `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${bx.toFixed(1)}" y2="${by.toFixed(1)}" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`
          + `<polygon points="${x2.toFixed(1)},${y2.toFixed(1)} ${lx.toFixed(1)},${ly.toFixed(1)} ${rx.toFixed(1)},${ry.toFixed(1)}" fill="${col}"/>`;
    if (label) {
      const ox = labelOffset ? labelOffset[0] : 0;
      const oy = labelOffset ? labelOffset[1] : -7;
      s += `<text x="${((x1 + x2) / 2 + ox).toFixed(1)}" y="${((y1 + y2) / 2 + oy).toFixed(1)}" text-anchor="middle" fill="${col}" font-size="11" font-weight="700">${esc(label)}</text>`;
    }
    return s;
  }

  function arcArrow(cx, cy, r, a1Deg, a2Deg, color, label) {
    const col = color || '#2dd4bf';
    const spanDeg = Math.abs(a2Deg - a1Deg);
    if (spanDeg < 0.2 || r <= 0) return '';
    const r1 = (a1Deg * Math.PI) / 180;
    const r2 = (a2Deg * Math.PI) / 180;
    const x1 = cx + r * Math.cos(r1), y1 = cy - r * Math.sin(r1);
    const x2 = cx + r * Math.cos(r2), y2 = cy - r * Math.sin(r2);
    const sweep = a2Deg > a1Deg ? 0 : 1;
    let arcPath;
    if (spanDeg >= 359.5) {
      const rm = r1 + Math.PI;
      const xm = cx + r * Math.cos(rm), ym = cy - r * Math.sin(rm);
      arcPath = `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 1 ${sweep} ${xm.toFixed(1)} ${ym.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 1 ${sweep} ${x1.toFixed(1)} ${y1.toFixed(1)}" fill="none" stroke="${col}" stroke-width="2"/>`;
    } else {
      const large = spanDeg > 180 ? 1 : 0;
      arcPath = `<path d="M ${x1.toFixed(1)} ${y1.toFixed(1)} A ${r.toFixed(1)} ${r.toFixed(1)} 0 ${large} ${sweep} ${x2.toFixed(1)} ${y2.toFixed(1)}" fill="none" stroke="${col}" stroke-width="2"/>`;
    }
    const arcLen = r * (spanDeg * Math.PI) / 180;
    const tipStep = Math.min(7, Math.max(2.2, arcLen * 0.55));
    const dTan = a2Deg > a1Deg ? r2 + Math.PI / 2 : r2 - Math.PI / 2;
    const hx = x2 - tipStep * Math.cos(dTan), hy = y2 + tipStep * Math.sin(dTan);
    let s = arcPath + arrow(hx, hy, x2, y2, col, 2);
    if (label) {
      const mid = (r1 + r2) / 2;
      s += `<text x="${(cx + (r + 14) * Math.cos(mid)).toFixed(1)}" y="${(cy - (r + 14) * Math.sin(mid) + 4).toFixed(1)}" text-anchor="middle" fill="${col}" font-size="11" font-weight="700">${esc(label)}</text>`;
    }
    return s;
  }

  function dim(x1, y1, x2, y2, offset, text, color) {
    const col = color || '#94a3b8';
    const dx = x2 - x1, dy = y2 - y1;
    const len = Math.hypot(dx, dy);
    if (len < 2) return '';
    const nx = -dy / len, ny = dx / len;
    const ax1 = x1 + nx * offset, ay1 = y1 + ny * offset;
    const ax2 = x2 + nx * offset, ay2 = y2 + ny * offset;
    const mx = (ax1 + ax2) / 2, my = (ay1 + ay2) / 2;
    let s = `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${(ax1 + nx * 4).toFixed(1)}" y2="${(ay1 + ny * 4).toFixed(1)}" stroke="${col}" stroke-width="0.9" stroke-dasharray="2 2"/>`
          + `<line x1="${x2.toFixed(1)}" y1="${y2.toFixed(1)}" x2="${(ax2 + nx * 4).toFixed(1)}" y2="${(ay2 + ny * 4).toFixed(1)}" stroke="${col}" stroke-width="0.9" stroke-dasharray="2 2"/>`
          + `<line x1="${ax1.toFixed(1)}" y1="${ay1.toFixed(1)}" x2="${ax2.toFixed(1)}" y2="${ay2.toFixed(1)}" stroke="${col}" stroke-width="1.2"/>`
          + `<circle cx="${ax1.toFixed(1)}" cy="${ay1.toFixed(1)}" r="2" fill="${col}"/>`
          + `<circle cx="${ax2.toFixed(1)}" cy="${ay2.toFixed(1)}" r="2" fill="${col}"/>`;
    if (text) {
      const bw = Math.max(24, measureLabelPx(text) + 10);
      s += `<rect x="${(mx - bw / 2).toFixed(1)}" y="${(my - 8).toFixed(1)}" width="${bw.toFixed(1)}" height="15" rx="3" fill="#0b1520"/>`
         + `<text x="${mx.toFixed(1)}" y="${(my + 3.5).toFixed(1)}" text-anchor="middle" fill="${col}" font-size="10.5" font-weight="700">${esc(text)}</text>`;
    }
    return s;
  }

  function polyline(pts, color, width, dash) {
    if (!pts || pts.length < 2) return '';
    const d = pts.map((p, i) => `${i === 0 ? 'M' : 'L'}${Number(p[0]).toFixed(1)},${Number(p[1]).toFixed(1)}`).join(' ');
    return `<path d="${d}" fill="none" stroke="${color || '#2dd4bf'}" stroke-width="${width || 2.2}" ${dash ? `stroke-dasharray="${dash}"` : ''} stroke-linejoin="round" stroke-linecap="round"/>`;
  }

  function polygon(pts, fill, stroke, width) {
    if (!pts || pts.length < 3) return '';
    const p = pts.map(pt => `${Number(pt[0]).toFixed(1)},${Number(pt[1]).toFixed(1)}`).join(' ');
    return `<polygon points="${p}" fill="${fill || 'none'}" stroke="${stroke || '#64748b'}" stroke-width="${width || 1.4}" stroke-linejoin="round"/>`;
  }

  function badge(x, y, text, color, align) {
    const col = color || '#2dd4bf';
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" text-anchor="${align || 'middle'}" fill="${col}" font-size="11" font-weight="700">${esc(text)}</text>`;
  }

  window.SVG2D = { esc, fmtMathHtml, fmtPlainMath, fmtSvgTextInner, fmtSvgMath, hatchDefs, wrap, axes, arrow, arcArrow, dim, polyline, polygon, badge };
})();
