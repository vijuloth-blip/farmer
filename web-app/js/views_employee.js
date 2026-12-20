(function (w) {
  const U = w.SK_U, C = w.SK_CHARTS;

  function renderEmpLogin() {
    return `
      <div class="auth-screen">
        <div class="auth-card">
          <div class="auth-hero">
            <div>
              <div class="brand-group"><div class="brand-badge">${U.logoSvg(false)}</div><div><div class="brand-title" style="color:#fff;font-size:15px;">SMART KRISHI / ಸ್ಮಾರ್ಟ್ ಕೃಷಿ</div><div class="brand-sub" style="color:#c8e3d6;">Employee Field Operations Portal</div></div></div>
            </div>
            <div style="margin-top:40px;">
              <h1 class="auth-hero-title">Serving Farmers<br/>Across Every Block.</h1>
              <p class="auth-hero-sub">Verify AgriStack KYC, capture GPS-tagged inspections, reply in Kannada/Hindi/English, publish APMC rates, and issue Soil Health Cards.</p>
              <div class="auth-pills"><span class="auth-pill">GPS Plot Audits</span><span class="auth-pill">Offline Field Sync</span><span class="auth-pill">2FA Staff Access</span></div>
            </div>
          </div>
          <div class="auth-form">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;">
              <span class="pill pill-em">● Block Server Online</span>
              ${w.SK_APP.renderLangToggle()}
            </div>
            <h2 class="page-title" style="font-size:23px;">Employee Sign In</h2>
            <p class="page-sub" style="margin-bottom:14px;">No public sign-up • Provisioned by District Admin only.</p>
            <div class="field"><label class="label">Staff Role</label>
              <select class="select" id="e-role"><option value="FIELD_OFFICER">Field Officer (Block Level)</option><option value="AGRONOMIST">Agronomist</option><option value="MANDI_OPERATOR">Mandi Operator</option><option value="SOIL_LAB_TECH">Soil Lab Tech</option></select>
            </div>
            <div class="field"><label class="label">Employee ID / Official Email</label><input class="input" id="e-id" placeholder="Employee ID or official email" /></div>
            <div class="field"><label class="label">Password</label><input class="input" type="password" placeholder="Enter password" /></div>
            <div class="field"><label class="label">6-Digit 2FA Security Code</label>
              <div class="otp-row">${Array.from({ length: 6 }, ()=>`<input class="otp-box" maxlength="1" inputmode="numeric" />`).join("")}</div>
            </div>
            <button class="btn btn-emerald btn-block" type="button" disabled>Employee sign-in service is not connected</button>
            <div style="display:flex;gap:8px;justify-content:center;margin-top:14px;">
              <button class="btn btn-outline btn-sm" onclick="SK_APP.go('/login')">Farmer Portal</button>
              <button class="btn btn-outline btn-sm" onclick="SK_APP.go('/admin/login')">Admin Portal</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderEmpDashboard(state) {
    const farmers = state.users.filter(u => u.role === "FARMER");
    const pendingKyc = farmers.filter(f => f.kyc !== "VERIFIED").length;
    const pendingReq = state.requirements.filter(r => !["APPROVED","COMPLETED"].includes(r.status)).length;
    const openTickets = state.tickets.filter(t => t.status !== "RESOLVED").length;

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Good Evening, Dr. Patil</h1>
          <p class="page-sub">Davangere Rural &amp; Harihar Block • Sat, Dec 20, 2026</p>
        </div>
        <div class="header-actions">
          <span class="pill pill-em">● Offline Ready • Queue: ${state.session.offlineQueueCount}</span>
          <button class="btn btn-amber" onclick="SK_APP.go('/employee/inspections')">+ Log Field Visit</button>
        </div>
      </div>
      <div class="kpi-grid">
        <div class="kpi-card hero"><div class="kpi-label">Assigned Farmers (Sample)</div><div class="kpi-value">${farmers.length}</div><div class="kpi-foot"><span class="pill pill-mint">${farmers.length - pendingKyc} KYC Verified</span></div></div>
        <div class="kpi-card"><div class="kpi-label">Field Visits</div><div class="kpi-value">${state.inspections.length}</div><div class="kpi-foot"><span class="pill pill-blue">${state.inspections.filter(i=>i.status==='VERIFIED').length} Verified</span></div></div>
        <div class="kpi-card"><div class="kpi-label">Pending Approvals</div><div class="kpi-value">${pendingReq + pendingKyc}</div><div class="kpi-foot"><span class="pill pill-amber">${pendingReq} Input • ${pendingKyc} KYC</span></div></div>
        <div class="kpi-card"><div class="kpi-label">Open Farmer Tickets</div><div class="kpi-value">${openTickets}</div><div class="kpi-foot"><span class="pill pill-red">Urgent Pest Queue</span></div></div>
      </div>
      <div class="grid-60-40">
        <div class="card"><h3 class="card-title" style="margin-bottom:8px;">Weekly Block Workload &amp; Completions</h3>
          ${C.groupedBarsWithLine(["Mon","Tue","Wed","Thu","Fri","Sat"], [10,15,13,18,12,20], [5,10,6,10,8,10], null, ["Field Audits","Requests Resolved"], ["#0f7653","#d97706"])}
        </div>
        <div class="card"><h3 class="card-title" style="margin-bottom:8px;">Today Route &amp; Visits</h3>
          ${state.inspections.map(i=>`<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #edf2ee;font-size:12px;"><div><strong>${U.esc(i.ts)} • ${U.esc(i.farmer)}</strong><div style="color:var(--muted);">${U.esc(i.type)}</div></div>${U.statusPill(i.status)}</div>`).join("")}
        </div>
      </div>`;
  }

  function renderEmpFarmers(state) {
    const farmers = state.users.filter(u => u.role === "FARMER");
    const sel = farmers.find(f => f.id === state._empFarmerSelId) || farmers[1] || farmers[0];
    return `
      <div class="page-header">
        <div><h1 class="page-title">Assigned Farmers &amp; KYC Verification</h1><p class="page-sub">Block directory • Aadhaar masked to last 4 digits</p></div>
        <button class="btn btn-amber" onclick="SK_APP.go('/register')">+ Enroll Assisted Farmer</button>
      </div>
      <div class="grid-64-36">
        <div class="card">
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Farmer &amp; ID</th><th>Village</th><th>Land &amp; Crops</th><th>KYC</th><th>Action</th></tr></thead><tbody>
            ${farmers.map(f=>`<tr class="${sel.id===f.id?'row-active':''}"><td><strong>${U.esc(f.name)}</strong><div class="mono">${U.esc(f.code)}</div></td><td>${U.esc(f.village||f.block)}</td><td>${f.acres||0} Ac • ${U.esc(f.crops||'—')}</td><td>${U.statusPill(f.kyc||'PENDING_SCAN')}</td><td><button class="btn btn-outline btn-sm" onclick="SK_APP.selectEmpFarmer(${f.id})">Review</button></td></tr>`).join("")}
          </tbody></table></div>
        </div>
        <div class="card amber-top">
          <h3 class="card-title">KYC Drawer • ${U.esc(sel.name)}</h3>
          <p class="card-sub" style="margin-bottom:10px;">${U.esc(sel.code)} • Survey #${U.esc(sel.surveyNo||'142/2')}</p>
          <div style="display:grid;gap:6px;font-size:12px;margin-bottom:10px;">
            <div style="display:flex;justify-content:space-between;padding:7px 9px;background:#f5f9f6;border-radius:8px;"><span>Aadhaar e-KYC (${U.maskLast4(sel.aadhaarLast4)})</span>${U.statusPill("VERIFIED")}</div>
            <div style="display:flex;justify-content:space-between;padding:7px 9px;background:#f5f9f6;border-radius:8px;"><span>RTC / Pahani Record</span>${U.statusPill("OFFICER_CHECKED")}</div>
            <div style="display:flex;justify-content:space-between;padding:7px 9px;background:#f5f9f6;border-radius:8px;"><span>DBT Bank (${U.maskLast4(sel.bankLast4)})</span>${U.statusPill("PENDING_REVIEW")}</div>
          </div>
          <textarea class="textarea" id="kyc-notes" rows="2" placeholder="Officer verification remarks..."></textarea>
          <div style="display:flex;gap:8px;margin-top:10px;">
            <button class="btn btn-emerald" style="flex:1;" onclick="SK_APP.empKycDecision(${sel.id},'VERIFIED')">✓ Approve KYC</button>
            <button class="btn btn-outline-amber" onclick="SK_APP.empKycDecision(${sel.id},'REUPLOAD_REQUIRED')">Re-Upload</button>
          </div>
        </div>
      </div>`;
  }

  function renderEmpInspections(state) {
    return `
      <div class="page-header">
        <div><h1 class="page-title">Field Inspections &amp; GPS Audits</h1><p class="page-sub">Low-bandwidth compressed photo uploads (≤350 KB) + offline draft queue</p></div>
        <button class="btn btn-outline" onclick="SK_APP.syncOfflineQueue()">🔄 Sync Offline Queue (${state.session.offlineQueueCount})</button>
      </div>
      <div class="grid-60-40">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Visit Registry (${state.inspections.length})</h3>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Visit ID</th><th>Farmer &amp; Plot</th><th>Audit Type</th><th>GPS / Sync</th><th>Loss</th><th>Status</th></tr></thead><tbody>
            ${state.inspections.map(i=>`<tr><td class="mono">${U.esc(i.code)}</td><td><strong>${U.esc(i.farmer)}</strong><div style="font-size:11px;color:var(--muted);">${U.esc(i.plot)}</div></td><td>${U.esc(i.type)}</td><td style="font-size:11px;">${U.esc(i.gps)}</td><td>${i.lossPct}% (${U.formatINR(i.lossInr)})</td><td>${U.statusPill(i.status)}</td></tr>`).join("")}
          </tbody></table></div>
        </div>
        <div class="card amber-top">
          <h3 class="card-title">Inspection Capture Panel</h3>
          <form onsubmit="SK_APP.submitInspection(event)" style="margin-top:10px;">
            <div class="field-row">
              <div class="field"><label class="label">Farmer</label><input class="input" name="farmer" value="Venkatesh Naik" required /></div>
              <div class="field"><label class="label">Audit Type</label><select class="select" name="type"><option>Pest Check (FAW)</option><option>PMFBY Loss Audit</option><option>Drip Repair Check</option><option>Soil Sample Pickup</option></select></div>
            </div>
            <div class="field-row">
              <div class="field"><label class="label">Severity (0–10)</label><input class="input" name="severity" type="number" min="0" max="10" value="5" /></div>
              <div class="field"><label class="label">Est. Loss (₹)</label><input class="input" name="lossInr" type="number" min="0" value="18500" /></div>
            </div>
            <div class="field"><label class="label">Compress Geo-Tag Photo (≤350 KB JPEG)</label><input class="input" type="file" accept="image/*" onchange="SK_APP.handlePhotoCompress(this)" /><div id="photo-comp-info" style="font-size:11px;color:#0f7653;margin-top:3px;"></div></div>
            <div class="field"><label class="label">Notes</label><textarea class="textarea" name="notes" rows="2" required>Border row feeding verified; recommended pheromone traps.</textarea></div>
            <div style="display:flex;gap:8px;">
              <button type="submit" class="btn btn-emerald" style="flex:1;">Submit Audit Report</button>
              <button type="button" class="btn btn-outline-amber" onclick="SK_APP.saveInspectionOffline()">Save Offline</button>
            </div>
          </form>
        </div>
      </div>`;
  }

  function renderEmpRequests(state) {
    const tab = state._empReqTab || "ALL";
    return `
      <div class="page-header">
        <div><h1 class="page-title">Requests &amp; Verification Queue</h1><p class="page-sub">Pre-verify Present Needs &amp; Past-Season Edit Claims (final unlock reserved for Admin)</p></div>
        <div class="seg-tabs">
          <button class="seg-tab ${tab==='ALL'?'active':''}" onclick="SK_APP.setEmpReqTab('ALL')">All</button>
          <button class="seg-tab ${tab==='PRESENT'?'active':''}" onclick="SK_APP.setEmpReqTab('PRESENT')">Present Needs (${state.requirements.length})</button>
          <button class="seg-tab ${tab==='PAST'?'active':''}" onclick="SK_APP.setEmpReqTab('PAST')">Past Edits (${state.auditRequests.length})</button>
        </div>
      </div>
      <div class="card">
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Code</th><th>Farmer</th><th>Item / Edit Diff</th><th>Priority / Depot</th><th>Status</th><th>Action</th></tr></thead><tbody>
          ${tab !== "PAST" ? state.requirements.map(r=>`<tr><td class="mono">${U.esc(r.code)}</td><td>${U.esc(r.farmer)}</td><td>${U.esc(r.title)} (${U.formatINR(r.cost)})</td><td style="font-size:11px;">${U.statusPill(r.priority)}<br/>${U.esc(r.depot)}</td><td>${U.statusPill(r.status)}</td><td><button class="btn btn-emerald btn-sm" onclick="SK_APP.empVerifyReq(${r.id},'PRE_VERIFIED')">Forward</button> <button class="btn btn-outline-amber btn-sm" onclick="SK_APP.empVerifyReq(${r.id},'HOLD_INFO')">Hold</button></td></tr>`).join("") : ""}
          ${tab !== "PRESENT" ? state.auditRequests.map(a=>`<tr><td class="mono">${U.esc(a.code)}</td><td>${U.esc(a.farmer)}</td><td>🔒 ${U.esc(a.season)}: ${U.esc(a.oldVal)} &rarr; <strong>${U.esc(a.newVal)}</strong></td><td>${U.esc(a.proof)}</td><td>${U.statusPill(a.status)}</td><td><button class="btn btn-emerald btn-sm" onclick="SK_APP.empForwardAudit(${a.id})">Forward Admin</button></td></tr>`).join("") : ""}
        </tbody></table></div>
      </div>`;
  }

  function renderEmpTickets(state) {
    const sel = state.tickets.find(t => t.id === state._empTicketId) || state.tickets[0];
    return `
      <div class="page-header">
        <div><h1 class="page-title">Farmer Tickets &amp; Advisory Chat</h1><p class="page-sub">Multilingual EN / ಕನ್ನಡ / हिन्दी inbox with original text preserved alongside translation</p></div>
        <button class="btn btn-amber" onclick="SK_APP.go('/admin/requirements')">+ Draft Block Advisory</button>
      </div>
      <div class="grid-tickets">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:8px;">Active Tickets (${state.tickets.length})</h3>
          ${state.tickets.map(t=>`<div style="padding:10px;border:1px solid ${sel.id===t.id?'var(--emerald)':'var(--border-soft)'};background:${sel.id===t.id?'#effaf4':'#fff'};border-radius:10px;margin-bottom:8px;cursor:pointer;" onclick="SK_APP.selectEmpTicket(${t.id})">
            <div style="display:flex;justify-content:space-between;"><strong>${U.esc(t.farmer)}</strong>${U.statusPill(t.priority)}</div>
            <div style="font-size:11.5px;color:var(--muted);margin-top:3px;">${U.esc(t.code)} • ${U.esc(t.lang)} • ${U.esc(t.status)}</div>
          </div>`).join("")}
        </div>
        <div class="card">
          <div class="card-head"><h3 class="card-title">${U.esc(sel.code)} • ${U.esc(sel.farmer)}</h3>${U.statusPill(sel.status)}</div>
          <div style="max-height:260px;overflow-y:auto;margin-bottom:10px;">
            ${sel.messages.map(m=>`<div class="chat-bubble ${m.from==='officer'?'chat-out':'chat-in'}">
              ${m.translated?`<span class="pill pill-em" style="margin-bottom:4px;font-size:10px;">Translated from Kannada</span>`:""}
              <div>${U.esc(m.text)}</div>
              ${m.orig?`<div style="font-size:11px;color:var(--muted);margin-top:4px;border-top:1px dashed #cbd5cf;padding-top:3px;">Original: ${U.esc(m.orig)}</div>`:""}
              ${m.audio?`<div style="font-size:11px;font-weight:700;color:#0f7653;margin-top:3px;">▶ Audio Note (${m.audio})</div>`:""}
            </div>`).join("")}
          </div>
          <form onsubmit="SK_APP.empReplyTicket(event, ${sel.id})" style="display:flex;gap:8px;">
            <input class="input" name="reply" required placeholder="Reply in EN / ಕನ್ನಡ / हिन्दी..." />
            <button type="submit" class="btn btn-emerald">Send</button>
          </form>
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:8px;">Plot Context</h3>
          <div style="font-size:12.5px;margin-bottom:10px;">
            <div><strong>${U.esc(sel.farmer)}</strong></div>
            <div class="mono" style="color:var(--muted);margin-bottom:6px;">${U.esc(sel.farmerCode)}</div>
            <div>${U.esc(sel.plot)}</div>
            <div style="margin-top:6px;"><span class="pill pill-gray">pH 6.4</span> <span class="pill pill-gray">Moisture 48%</span></div>
          </div>
          <button class="btn btn-outline btn-block btn-sm" style="margin-bottom:6px;" onclick="SK_APP.empResolveTicket(${sel.id},'ESCALATED')">Escalate to Senior Agronomist</button>
          <button class="btn btn-emerald btn-block btn-sm" onclick="SK_APP.empResolveTicket(${sel.id},'RESOLVED')">✓ Mark Ticket Resolved</button>
        </div>
      </div>`;
  }

  function renderEmpMandiEntry(state) {
    const totalArr = state.mandiRates.reduce((s,m)=>s+Number(m.arrivals),0);
    return `
      <div class="page-header">
        <div><h1 class="page-title">Daily APMC Mandi Entry</h1><p class="page-sub">Enforces Min ≤ Modal ≤ Max &amp; ±15% DoD slip guard • Publishes directly to Farmer Portal</p></div>
        <span class="pill-demo">Source: OFFICER_ENTRY / DEMO_SAMPLE</span>
      </div>
      <div class="grid-64-36">
        <div class="card">
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Commodity</th><th>Yard</th><th>Arrivals (qtl)</th><th>Min (₹)</th><th>Max (₹)</th><th>Modal (₹)</th><th>MSP (₹)</th><th>Flag</th></tr></thead><tbody>
            ${state.mandiRates.map(m=>`<tr class="${m.status==='PENDING_AUDIT'?'row-active':''}">
              <td><strong>${U.esc(m.commodity)}</strong></td><td>${U.esc(m.yard)}</td><td>${m.arrivals}</td>
              <td><input class="input" style="width:74px;padding:4px 6px;" id="m-min-${m.id}" value="${m.min}"/></td>
              <td><input class="input" style="width:74px;padding:4px 6px;" id="m-max-${m.id}" value="${m.max}"/></td>
              <td><input class="input" style="width:74px;padding:4px 6px;" id="m-mod-${m.id}" value="${m.modal}"/></td>
              <td>${m.msp||'—'}</td><td>${U.statusPill(m.status)}</td>
            </tr>`).join("")}
          </tbody></table></div>
          <div style="font-weight:800;font-size:12.5px;">Total Arrivals: ${totalArr.toLocaleString("en-IN")} qtl</div>
        </div>
        <div class="card amber-top">
          <h3 class="card-title">Publish &amp; Audit Summary</h3>
          <div style="background:#0d2e24;color:#fff;border-radius:12px;padding:12px 14px;margin:10px 0;">
            <div style="font-size:18px;font-weight:900;">${state.mandiRates.length} Commodities • ${totalArr.toLocaleString("en-IN")} qtl</div>
            <div style="font-size:11px;color:#c8e3d6;">Validates Min ≤ Modal ≤ Max before publishing</div>
          </div>
          <div style="background:#fffbeb;border:1px solid #fcd34d;border-radius:10px;padding:9px;font-size:11.5px;color:#92400e;margin-bottom:10px;">
            Red Onion jumped +18% vs yesterday — double-check slip #DVG-884.
          </div>
          <button class="btn btn-emerald btn-block" onclick="SK_APP.publishMandiRates()">✓ Validate &amp; Publish Rates</button>
        </div>
      </div>`;
  }

  function renderEmpSoil(state) {
    const cAll = state.soilSamples.length;
    const cLab = state.soilSamples.filter(s => s.status === "AT_LAB").length;
    const cCard = state.soilSamples.filter(s => s.status === "CARD_ISSUED").length;
    const cAlert = state.soilSamples.filter(s => s.status === "LOW_NUTRIENT_ALERT").length;
    const sel = state.soilSamples.find(s => s.id === state._soilSelId) || state.soilSamples[0];
    return `
      <div class="page-header">
        <div><h1 class="page-title">Soil Health &amp; Lab Tests</h1><p class="page-sub">Single-source enum counts: ${cCard} Issued + ${cLab} At Lab + ${cAlert} Alerts = ${cAll} Total</p></div>
        <button class="btn btn-amber" onclick="SK_APP.openRegisterSoilModal()">+ Register Soil Sample</button>
      </div>
      <div class="kpi-grid">
        <div class="kpi-card hero"><div class="kpi-label">Samples Collected</div><div class="kpi-value">${cAll}</div><div class="kpi-foot"><span class="pill pill-mint">Rabi 2026</span></div></div>
        <div class="kpi-card"><div class="kpi-label">At KVK Lab</div><div class="kpi-value">${cLab}</div><div class="kpi-foot"><span class="pill pill-blue">In Analysis</span></div></div>
        <div class="kpi-card"><div class="kpi-label">Cards Issued</div><div class="kpi-value">${cCard}</div><div class="kpi-foot"><span class="pill pill-em">Published</span></div></div>
        <div class="kpi-card"><div class="kpi-label">Low N / Zn Alerts</div><div class="kpi-value">${cAlert}</div><div class="kpi-foot"><span class="pill pill-amber">Action Needed</span></div></div>
      </div>
      <div class="grid-60-40">
        <div class="card">
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Sample</th><th>Farmer &amp; Plot</th><th>Lab Hub</th><th>Status</th><th>Action</th></tr></thead><tbody>
            ${state.soilSamples.map(s=>`<tr class="${sel.id===s.id?'row-active':''}"><td class="mono">${U.esc(s.code)}</td><td><strong>${U.esc(s.farmer)}</strong><div style="font-size:11px;color:var(--muted);">${U.esc(s.plot)}</div></td><td>${U.esc(s.lab)}</td><td>${U.statusPill(s.status)}</td><td><button class="btn btn-outline btn-sm" onclick="SK_APP.selectSoil(${s.id})">Inspect</button></td></tr>`).join("")}
          </tbody></table></div>
        </div>
        <div class="card">
          <h3 class="card-title">NPK Result • ${U.esc(sel.code)}</h3>
          <p class="card-sub" style="margin-bottom:10px;">${U.esc(sel.farmer)} • ${U.esc(sel.plot)}</p>
          ${sel.ph !== null ? `
            ${[["pH",sel.ph,65,"#0f7653","Normal"],["Organic Carbon",sel.oc+"%",55,"#d97706","Medium"],["Nitrogen (N)",sel.n+" kg/ha",35,"#dc2626","Low"],["Phosphorus (P)",sel.p+" kg/ha",52,"#d97706","Medium"],["Potassium (K)",sel.k+" kg/ha",82,"#0f7653","Optimal"],["Zinc (Zn)",sel.zn+" ppm",30,"#dc2626","Low"]].map(([k,v,p,col,lbl])=>`
              <div style="margin-bottom:8px;"><div style="display:flex;justify-content:space-between;font-size:12px;"><span><strong>${k}:</strong> ${v}</span><span style="color:${col};font-weight:700;">${lbl}</span></div>${C.progressBar(p,col)}</div>`).join("")}
            <div style="background:#e6f4ee;border-radius:10px;padding:8px 10px;font-size:12px;margin:10px 0;">${U.esc(sel.rec)}</div>
            <button class="btn btn-emerald btn-block" onclick="SK_APP.publishSoilCard(${sel.id})">Publish Soil Health Card</button>
          ` : `<p class="page-sub">Sample still at lab spectrometer queue.</p>`}
        </div>
      </div>`;
  }

  function renderEmpReports(state) {
    return `
      <div class="page-header">
        <div><h1 class="page-title">Field Reports &amp; Analytics</h1><p class="page-sub">Davangere Rural &amp; Harihar Block • SLA Performance</p></div>
        <button class="btn btn-amber" onclick="window.print()">Export Full Pack (PDF)</button>
      </div>
      <div class="kpi-grid">
        <div class="kpi-card hero"><div class="kpi-label">Inspections Completed</div><div class="kpi-value">42 / 48</div><div class="kpi-foot"><span class="pill pill-mint">87.5%</span></div></div>
        <div class="kpi-card"><div class="kpi-label">Avg Ticket SLA</div><div class="kpi-value">4.2 hrs</div><div class="kpi-foot"><span class="pill pill-em">Target &lt; 6h</span></div></div>
        <div class="kpi-card"><div class="kpi-label">KYC Turnaround</div><div class="kpi-value">1.4 Days</div><div class="kpi-foot"><span class="pill pill-em">-0.3d vs Nov</span></div></div>
        <div class="kpi-card"><div class="kpi-label">On-Time Mandi Logs</div><div class="kpi-value">18 / 19</div><div class="kpi-foot"><span class="pill pill-em">94.7%</span></div></div>
      </div>
      <div class="grid-60-40">
        <div class="card"><h3 class="card-title" style="margin-bottom:8px;">Monthly Task Breakdown (Jul–Dec 2026)</h3>
          ${C.dualArea(["Jul","Aug","Sep","Oct","Nov","Dec"], [18,28,22,42,30,45], [10,16,14,29,22,36], ["Field Audits","Tickets Resolved"], ["#0f7653","#d97706"])}
        </div>
        <div class="card"><h3 class="card-title" style="margin-bottom:8px;">Issues by Category</h3>
          ${C.donut([{label:"Pest Audits",value:34,color:"#0f7653"},{label:"Input Requests",value:28,color:"#d97706"},{label:"Irrigation",value:19,color:"#0d9488"},{label:"KYC / Claims",value:19,color:"#0d2e24"}], "112", "Total Logs")}
        </div>
      </div>`;
  }

  function renderEmpProfile(state) {
    return `
      <div class="page-header">
        <div><h1 class="page-title">Staff Profile &amp; Settings</h1><p class="page-sub">Dr. S. Patil • EMP-DVG-042 • Block Level Field Officer</p></div>
        <button class="btn btn-outline-red" onclick="SK_APP.logout()">Sign Out of Device</button>
      </div>
      <div class="grid-2">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Officer Identity &amp; Territory</h3>
          <div style="font-size:13px;line-height:1.7;">
            <div><strong>Name:</strong> Dr. S. Patil <span class="pill pill-em">EMP-DVG-042</span></div>
            <div><strong>Supervisor:</strong> District Agri Officer (Davangere)</div>
            <div><strong>Block:</strong> Davangere Rural &amp; Harihar</div>
            <div style="margin-top:8px;display:flex;gap:5px;flex-wrap:wrap;">${["Anagodu","Davangere Rural","Harihar Rural","Kandagal","Honnali","Malebennur"].map(v=>`<span class="pill pill-gray">${v}</span>`).join("")}</div>
          </div>
          <div style="margin-top:14px;background:#e6f4ee;padding:10px 12px;border-radius:10px;font-size:12px;color:#065f46;"><strong>Checked In • 08:42 AM via GPS</strong> • Visits: 2/4 • Distance: 28.4 km</div>
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Security &amp; Offline Sync Cache</h3>
          <div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid #edf2ee;"><span>Authenticator 2FA</span><span class="pill pill-em">ACTIVE</span></div>
          <div style="display:flex;justify-content:space-between;padding:7px 0;border-bottom:1px solid #edf2ee;"><span>Offline Draft Queue</span><strong>${state.session.offlineQueueCount} Pending</strong></div>
          <div style="display:flex;gap:8px;margin-top:12px;">
            <button class="btn btn-emerald" style="flex:1;" onclick="SK_APP.syncOfflineQueue()">Sync Now</button>
            <button class="btn btn-outline-amber" onclick="SK_U.toast('Lost-device alert sent to District Admin. Trusted token revoked.')">Report Lost Device</button>
          </div>
        </div>
      </div>`;
  }

  w.SK_VIEWS_EMPLOYEE = {
    "/employee/login": renderEmpLogin,
    "/employee/dashboard": renderEmpDashboard,
    "/employee/farmers": renderEmpFarmers,
    "/employee/inspections": renderEmpInspections,
    "/employee/requests": renderEmpRequests,
    "/employee/tickets": renderEmpTickets,
    "/employee/mandi-entry": renderEmpMandiEntry,
    "/employee/soil-labs": renderEmpSoil,
    "/employee/reports": renderEmpReports,
    "/employee/profile": renderEmpProfile
  };
})(window);
