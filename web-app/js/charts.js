(function (w) {
  function sparkline(vals, color) {
    if (!vals || !vals.length) return "";
    const W = 100, H = 28, pad = 3;
    const min = Math.min(...vals), max = Math.max(...vals);
    const span = max - min || 1;
    const pts = vals.map((v, i) => {
      const x = pad + (i / Math.max(1, vals.length - 1)) * (W - pad * 2);
      const y = H - pad - ((v - min) / span) * (H - pad * 2);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    }).join(" ");
    const last = pts.split(" ").pop().split(",");
    return `<svg width="96" height="28" viewBox="0 0 ${W} ${H}" aria-hidden="true">
      <polyline fill="none" stroke="${color || '#34d399'}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" points="${pts}"/>
      <circle cx="${last[0]}" cy="${last[1]}" r="2.8" fill="${color || '#34d399'}"/>
    </svg>`;
  }

  function groupedBarsWithLine(labels, s1, s2, lineVals, names, colors, ySuffix) {
    const W = 620, H = 225, pl = 48, pr = 16, pt = 18, pb = 30;
    const cw = W - pl - pr, ch = H - pt - pb;
    const maxV = Math.max(...s1, ...s2, ...(lineVals || [0]), 1) * 1.15;
    const y = (v) => pt + ch - (v / maxV) * ch;
    let out = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;">`;
    for (let i = 0; i <= 4; i++) {
      const val = (maxV / 4) * i;
      const gy = y(val);
      const lbl = ySuffix === "Cr" ? "₹" + (val).toFixed(1) + "Cr" : (val >= 100000 ? "₹" + (val/100000).toFixed(0) + "L" : Math.round(val));
      out += `<line x1="${pl}" y1="${gy}" x2="${W-pr}" y2="${gy}" stroke="#e4ece6" stroke-width="1"/>`;
      out += `<text x="${pl-6}" y="${gy+4}" font-size="10" fill="#64786e" text-anchor="end">${lbl}</text>`;
    }
    const gw = cw / labels.length;
    const bw = Math.min(26, gw * 0.28);
    const lpts = [];
    labels.forEach((lbl, i) => {
      const cx = pl + gw * i + gw / 2;
      const h1 = (s1[i] / maxV) * ch, h2 = (s2[i] / maxV) * ch;
      out += `<rect x="${cx - bw - 2}" y="${y(s1[i])}" width="${bw}" height="${h1}" rx="4" fill="${colors[0]}"><title>${lbl} ${names[0]}: ${s1[i]}</title></rect>`;
      out += `<rect x="${cx + 2}" y="${y(s2[i])}" width="${bw}" height="${h2}" rx="4" fill="${colors[1]}"><title>${lbl} ${names[1]}: ${s2[i]}</title></rect>`;
      out += `<text x="${cx}" y="${H-10}" font-size="10.5" fill="#41544b" text-anchor="middle" font-weight="700">${lbl}</text>`;
      if (lineVals) lpts.push([cx, y(lineVals[i]), lineVals[i]]);
    });
    if (lpts.length) {
      const path = lpts.map((p, i) => `${i===0?"M":"L"}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(" ");
      out += `<path d="${path}" fill="none" stroke="${colors[2] || '#0f7653'}" stroke-width="2.4" stroke-linecap="round"/>`;
      lpts.forEach((p) => {
        out += `<circle cx="${p[0]}" cy="${p[1]}" r="3.6" fill="#fff" stroke="${colors[2] || '#0f7653'}" stroke-width="2"/>`;
      });
    }
    out += `</svg>`;
    out += `<div style="display:flex;gap:14px;justify-content:flex-end;font-size:11px;color:#4a5e54;margin-top:4px;">
      <span><b style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${colors[0]};margin-right:4px;"></b>${names[0]}</span>
      <span><b style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${colors[1]};margin-right:4px;"></b>${names[1]}</span>
      ${lineVals ? `<span><b style="display:inline-block;width:10px;height:3px;border-radius:2px;background:${colors[2]||'#0f7653'};vertical-align:middle;margin-right:4px;"></b>${names[2]}</span>` : ""}
    </div>`;
    return out;
  }

  function dualArea(labels, s1, s2, names, colors) {
    const W = 600, H = 205, pl = 38, pr = 14, pt = 14, pb = 28;
    const cw = W - pl - pr, ch = H - pt - pb;
    const maxV = Math.max(...s1, ...s2, 1) * 1.18;
    const xp = (i) => pl + (i / Math.max(1, labels.length - 1)) * cw;
    const yp = (v) => pt + ch - (v / maxV) * ch;
    const makePts = (arr) => arr.map((v, i) => `${xp(i).toFixed(1)},${yp(v).toFixed(1)}`);
    const p1 = makePts(s1), p2 = makePts(s2);
    const a1 = `M${xp(0)},${pt+ch} L${p1.join(" L")} L${xp(labels.length-1)},${pt+ch} Z`;
    const a2 = `M${xp(0)},${pt+ch} L${p2.join(" L")} L${xp(labels.length-1)},${pt+ch} Z`;
    let out = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;">`;
    for (let i = 0; i <= 4; i++) {
      const val = Math.round((maxV / 4) * i);
      const gy = yp(val);
      out += `<line x1="${pl}" y1="${gy}" x2="${W-pr}" y2="${gy}" stroke="#e5ece7"/>`;
      out += `<text x="${pl-6}" y="${gy+3.5}" font-size="10" fill="#64786e" text-anchor="end">${val}</text>`;
    }
    out += `<path d="${a1}" fill="${colors[0]}" fill-opacity="0.14"/>`;
    out += `<path d="${a2}" fill="${colors[1]}" fill-opacity="0.14"/>`;
    out += `<polyline fill="none" stroke="${colors[0]}" stroke-width="2.4" points="${p1.join(" ")}"/>`;
    out += `<polyline fill="none" stroke="${colors[1]}" stroke-width="2.4" points="${p2.join(" ")}"/>`;
    labels.forEach((l, i) => {
      out += `<circle cx="${xp(i)}" cy="${yp(s1[i])}" r="3.2" fill="#fff" stroke="${colors[0]}" stroke-width="2"/>`;
      out += `<circle cx="${xp(i)}" cy="${yp(s2[i])}" r="3.2" fill="#fff" stroke="${colors[1]}" stroke-width="2"/>`;
      out += `<text x="${xp(i)}" y="${H-9}" font-size="10.5" fill="#41544b" text-anchor="middle">${l}</text>`;
    });
    out += `</svg>`;
    out += `<div style="display:flex;gap:14px;justify-content:flex-end;font-size:11px;color:#4a5e54;margin-top:4px;">
      <span><b style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${colors[0]};margin-right:4px;"></b>${names[0]}</span>
      <span><b style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${colors[1]};margin-right:4px;"></b>${names[1]}</span>
    </div>`;
    return out;
  }

  function lineWithMsp(labels, vals, msp, unit) {
    const W = 500, H = 190, pl = 48, pr = 16, pt = 18, pb = 26;
    const cw = W - pl - pr, ch = H - pt - pb;
    const minV = Math.min(...vals, msp || vals[0]) * 0.94;
    const maxV = Math.max(...vals, msp || vals[0]) * 1.04;
    const span = maxV - minV || 1;
    const xp = (i) => pl + (i / Math.max(1, vals.length - 1)) * cw;
    const yp = (v) => pt + ch - ((v - minV) / span) * ch;
    const pts = vals.map((v, i) => `${xp(i).toFixed(1)},${yp(v).toFixed(1)}`).join(" ");
    let out = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;display:block;">`;
    for (let i = 0; i <= 3; i++) {
      const val = minV + (span / 3) * i;
      const gy = yp(val);
      out += `<line x1="${pl}" y1="${gy}" x2="${W-pr}" y2="${gy}" stroke="#e7eee9"/>`;
      out += `<text x="${pl-6}" y="${gy+3.5}" font-size="9.5" fill="#64786e" text-anchor="end">₹${Math.round(val)}</text>`;
    }
    if (msp) {
      const my = yp(msp);
      out += `<line x1="${pl}" y1="${my}" x2="${W-pr}" y2="${my}" stroke="#d97706" stroke-width="1.8" stroke-dasharray="5 4"/>`;
      out += `<text x="${pl+6}" y="${my-5}" font-size="9.5" fill="#b45309" font-weight="700">MSP ₹${msp}/${unit||'qtl'}</text>`;
    }
    out += `<polyline fill="none" stroke="#0f7653" stroke-width="2.5" stroke-linejoin="round" points="${pts}"/>`;
    const lx = xp(vals.length - 1), ly = yp(vals[vals.length - 1]);
    out += `<circle cx="${lx}" cy="${ly}" r="4.2" fill="#0f7653" stroke="#fff" stroke-width="2"/>`;
    out += `<text x="${lx-4}" y="${ly-9}" font-size="10" fill="#0d2e24" font-weight="800" text-anchor="end">₹${vals[vals.length-1]}</text>`;
    labels.forEach((l, i) => {
      if (l) out += `<text x="${xp(i)}" y="${H-8}" font-size="9.5" fill="#4f635a" text-anchor="middle">${l}</text>`;
    });
    out += `</svg>`;
    return out;
  }

  function donut(segments, centerTop, centerBottom) {
    const total = segments.reduce((a, b) => a + b.value, 0) || 1;
    const R = 58, r = 38, cx = 74, cy = 74;
    let angle = -Math.PI / 2;
    let paths = "";
    segments.forEach((seg) => {
      const frac = seg.value / total;
      const a1 = angle, a2 = angle + frac * Math.PI * 2;
      angle = a2;
      const large = frac > 0.5 ? 1 : 0;
      const x1 = cx + R * Math.cos(a1), y1 = cy + R * Math.sin(a1);
      const x2 = cx + R * Math.cos(a2), y2 = cy + R * Math.sin(a2);
      const ix1 = cx + r * Math.cos(a2), iy1 = cy + r * Math.sin(a2);
      const ix2 = cx + r * Math.cos(a1), iy2 = cy + r * Math.sin(a1);
      paths += `<path d="M${x1},${y1} A${R},${R} 0 ${large} 1 ${x2},${y2} L${ix1},${iy1} A${r},${r} 0 ${large} 0 ${ix2},${iy2} Z" fill="${seg.color}"><title>${seg.label}: ${Math.round(frac*100)}%</title></path>`;
    });
    const legend = segments.map((seg) => {
      const pct = Math.round((seg.value / total) * 100);
      return `<div style="display:flex;justify-content:space-between;align-items:center;font-size:11.5px;margin-bottom:5px;gap:10px;">
        <span><b style="display:inline-block;width:9px;height:9px;border-radius:50%;background:${seg.color};margin-right:6px;"></b>${seg.label}</span>
        <span style="font-weight:800;color:#0d2e24;">${pct}%${seg.extra ? " • " + seg.extra : ""}</span>
      </div>`;
    }).join("");
    return `<div style="display:flex;align-items:center;gap:16px;flex-wrap:wrap;">
      <svg width="148" height="148" viewBox="0 0 148 148" style="flex-shrink:0;">
        ${paths}
        <text x="${cx}" y="${cy-2}" font-size="13.5" font-weight="900" fill="#0d2e24" text-anchor="middle">${centerTop}</text>
        <text x="${cx}" y="${cy+14}" font-size="9.5" fill="#5b6f65" text-anchor="middle">${centerBottom}</text>
      </svg>
      <div style="flex:1;min-width:150px;">${legend}</div>
    </div>`;
  }

  function progressBar(pct, color) {
    const p = Math.max(0, Math.min(100, pct || 0));
    return `<div class="prog-track"><div class="prog-fill" style="width:${p}%;background:${color||'#0f7653'};"></div></div>`;
  }

  function stackedBar(parts) {
    const total = parts.reduce((a, b) => a + b.value, 0) || 1;
    const segs = parts.map((p) => {
      const pct = ((p.value / total) * 100).toFixed(1);
      return `<div style="width:${pct}%;background:${p.color};color:#fff;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;height:28px;" title="${p.label}: ₹${p.value}">${pct}%</div>`;
    }).join("");
    const leg = parts.map((p) => `<div style="background:#f5f9f6;border:1px solid #dce6df;border-radius:10px;padding:6px 9px;font-size:11px;">
      <span style="display:inline-block;width:8px;height:8px;border-radius:50%;background:${p.color};margin-right:5px;"></span>
      <strong>${p.label}</strong><div style="color:#0d2e24;font-weight:800;margin-top:2px;">${w.SK_U.formatINR(p.value)}</div>
    </div>`).join("");
    return `<div style="display:flex;border-radius:10px;overflow:hidden;gap:2px;margin-bottom:10px;">${segs}</div>
            <div class="grid-4">${leg}</div>`;
  }

  w.SK_CHARTS = { sparkline, groupedBarsWithLine, dualArea, lineWithMsp, donut, progressBar, stackedBar };
})(window);
