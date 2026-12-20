(function (w) {
  function esc(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function formatINR(val) {
    const n = Number(val || 0);
    const neg = n < 0;
    const rounded = Math.round(Math.abs(n)).toString();
    let out = rounded;
    if (rounded.length > 3) {
      const last3 = rounded.slice(-3);
      const rest = rounded.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",");
      out = rest + "," + last3;
    }
    return (neg ? "-₹" : "₹") + out;
  }

  function formatCompactINR(val) {
    const n = Number(val || 0);
    const abs = Math.abs(n);
    const sign = n < 0 ? "-" : "";
    if (abs >= 1e7) return sign + "₹" + (abs / 1e7).toFixed(2) + " Cr";
    if (abs >= 1e5) return sign + "₹" + (abs / 1e5).toFixed(1) + " L";
    return formatINR(n);
  }

  function maskLast4(val) {
    const s = String(val || "");
    if (s.length < 4) return "••••";
    return "•••• " + s.slice(-4);
  }

  function maskIp(ip) {
    const s = String(ip || "103.24.99.12");
    const p = s.split(".");
    return p.length === 4 ? `${p[0]}.${p[1]}.••.${p[3]}` : s;
  }

  function nowIST() {
    const d = new Date();
    const pad = (x) => String(x).padStart(2, "0");
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  }

  function generateTempPassword(len) {
    const n = Math.max(12, Math.min(20, len || 14));
    const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
    const lower = "abcdefghijkmnopqrstuvwxyz";
    const digits = "23456789";
    const syms = "@#$%&*!?";
    const all = upper + lower + digits + syms;
    const arr = new Uint32Array(n);
    (w.crypto || w.msCrypto).getRandomValues(arr);
    const out = [
      upper[arr[0] % upper.length],
      lower[arr[1] % lower.length],
      digits[arr[2] % digits.length],
      syms[arr[3] % syms.length],
    ];
    for (let i = 4; i < n; i++) out.push(all[arr[i] % all.length]);
    for (let i = out.length - 1; i > 0; i--) {
      const j = arr[i] % (i + 1);
      const t = out[i]; out[i] = out[j]; out[j] = t;
    }
    return out.join("");
  }

  async function sha256Hex(str) {
    if (w.crypto && w.crypto.subtle) {
      const buf = new TextEncoder().encode(str);
      const dig = await w.crypto.subtle.digest("SHA-256", buf);
      return Array.from(new Uint8Array(dig)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    // Lightweight fallback hash for non-HTTPS file:// previews
    let h1 = 0xdeadbeef, h2 = 0x41c6ce57;
    for (let i = 0; i < str.length; i++) {
      const ch = str.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    return (Math.abs(h1).toString(16).padStart(8, "0") + Math.abs(h2).toString(16).padStart(8, "0")).repeat(4).slice(0, 64);
  }

  function downloadFile(filename, content, mime) {
    const blob = new Blob([content], { type: mime || "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function downloadCSV(filename, headers, rows) {
    const q = (v) => '"' + String(v === null || v === undefined ? "" : v).replace(/"/g, '""') + '"';
    const lines = [headers.map(q).join(",")].concat(rows.map((r) => r.map(q).join(",")));
    downloadFile(filename, lines.join("\n"), "text/csv;charset=utf-8");
  }

  function toast(msg, isErr) {
    const root = document.getElementById("toast-root");
    if (!root) return;
    const el = document.createElement("div");
    el.className = "toast" + (isErr ? " err" : "");
    el.textContent = msg;
    root.appendChild(el);
    setTimeout(() => { el.style.opacity = "0"; setTimeout(() => el.remove(), 250); }, 3400);
  }

  function openModal(title, bodyHtml, onClose) {
    const root = document.getElementById("modal-root");
    root.innerHTML = `
      <div class="modal-backdrop" id="sk-modal-bg">
        <div class="modal-box" role="dialog" aria-modal="true">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;margin-bottom:10px;">
            <h3 class="modal-title">${esc(title)}</h3>
            <button class="icon-btn" id="sk-modal-close" aria-label="Close">×</button>
          </div>
          <div id="sk-modal-body">${bodyHtml}</div>
        </div>
      </div>`;
    const close = () => { root.innerHTML = ""; if (onClose) onClose(); };
    document.getElementById("sk-modal-close").onclick = close;
    document.getElementById("sk-modal-bg").onclick = (e) => { if (e.target.id === "sk-modal-bg") close(); };
    return close;
  }

  function closeModal() {
    const root = document.getElementById("modal-root");
    if (root) root.innerHTML = "";
  }

  function compressImageToJpeg(file, maxWidth, targetQuality) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const mw = maxWidth || 960;
          const scale = img.width > mw ? mw / img.width : 1;
          const canvas = document.createElement("canvas");
          canvas.width = Math.round(img.width * scale);
          canvas.height = Math.round(img.height * scale);
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          const dataUrl = canvas.toDataURL("image/jpeg", targetQuality || 0.72);
          const sizeKb = Math.round((dataUrl.length * 3) / 4 / 1024);
          resolve({ dataUrl, sizeKb, width: canvas.width, height: canvas.height });
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function logoSvg(isAdmin) {
    if (isAdmin) {
      return `<svg width="24" height="24" viewBox="0 0 36 36" fill="none" aria-hidden="true">
        <path d="M18 3L5 8v10c0 7.7 5.5 13.7 13 15 7.5-1.3 13-7.3 13-15V8L18 3z" fill="#c9a227" stroke="#fde68a" stroke-width="1.2"/>
        <path d="M18 6.2L8 10.1v7.7c0 6 4.1 10.7 10 11.9 5.9-1.2 10-5.9 10-11.9v-7.7L18 6.2z" fill="#0d2e24"/>
        <circle cx="18" cy="14.5" r="3.4" fill="#f3d26b"/>
        <path d="M13.2 13.4c0-2.5 2.2-4.2 4.8-4.2s4.8 1.7 4.8 4.2c-1.5-.8-3.1-1.2-4.8-1.2s-3.3.4-4.8 1.2z" fill="#fde68a"/>
        <path d="M11.8 24.2c1-3.1 3.4-4.8 6.2-4.8s5.2 1.7 6.2 4.8" stroke="#f3d26b" stroke-width="2" stroke-linecap="round"/>
      </svg>`;
    }
    return `<svg width="24" height="24" viewBox="0 0 36 36" fill="none" aria-hidden="true">
      <circle cx="18" cy="18" r="14.5" stroke="#f3d26b" stroke-width="1.6" stroke-dasharray="3 2"/>
      <circle cx="18" cy="14.5" r="3.8" fill="#f3d26b"/>
      <path d="M12.5 13.5c0-2.9 2.5-4.8 5.5-4.8s5.5 1.9 5.5 4.8c-1.8-.9-3.6-1.3-5.5-1.3s-3.7.4-5.5 1.3z" fill="#fde68a"/>
      <path d="M10.5 26.2c1.2-4 4.1-6.2 7.5-6.2s6.3 2.2 7.5 6.2" stroke="#f3d26b" stroke-width="2.2" stroke-linecap="round"/>
    </svg>`;
  }

  function statusPill(status) {
    const s = String(status || "").toUpperCase();
    let cls = "pill-gray";
    if (["VERIFIED", "RESOLVED", "COMPLETED", "APPROVED", "ACTIVE", "SETTLED", "PAID", "CARD_ISSUED", "READY", "BOOKED", "SYNCED", "MASTER_APPROVED", "PUBLISHED"].includes(s)) cls = "pill-em";
    else if (["PENDING", "PENDING_SCAN", "PENDING_REVIEW", "REQUESTED", "CLAIM_PENDING", "PENDING_SETTLEMENT", "PRE_VERIFIED", "HIGH", "NEAR_MSP", "HOLD_INFO", "PAYMENT_PENDING", "PARTIAL_PAYMENT", "LOW_NUTRIENT_ALERT", "ADMIN_FINAL", "PENDING_AUDIT"].includes(s)) cls = "pill-amber";
    else if (["SCHEDULED", "IN_REVIEW", "IN_PROGRESS", "AT_LAB", "OFFICER_CHECKED", "FIELD_CHECK", "MEDIUM", "ESCALATED"].includes(s)) cls = "pill-blue";
    else if (["UNDER_REVIEW"].includes(s)) cls = "pill-purple";
    else if (["URGENT", "CRITICAL", "SUSPENDED", "REUPLOAD_REQUIRED", "REJECTED", "DUPLICATE_FLAG", "OUTLIER_FLAGGED", "URGENT_PEST", "FLAGGED"].includes(s)) cls = "pill-red";
    return `<span class="pill ${cls}">${esc(s.replace(/_/g, " "))}</span>`;
  }

  function t(key) {
    const lang = (w.SK_STORE && w.SK_STORE.state && w.SK_STORE.state.lang) || "en";
    const dict = (w.SK_I18N && w.SK_I18N[lang]) || {};
    return dict[key] || (w.SK_I18N && w.SK_I18N.en && w.SK_I18N.en[key]) || key;
  }

  w.SK_U = {
    esc, formatINR, formatCompactINR, maskLast4, maskIp, nowIST,
    generateTempPassword, sha256Hex, downloadFile, downloadCSV,
    toast, openModal, closeModal, compressImageToJpeg, logoSvg, statusPill, t
  };
})(window);
