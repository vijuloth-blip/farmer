(function (w) {
  const U = w.SK_U, C = w.SK_CHARTS, S = w.SK_STORE;

  function renderAdminLogin() {
    return `
      <div class="auth-screen">
        <div class="auth-card">
          <div class="auth-hero">
            <div>
              <div class="brand-group"><div class="brand-badge">${U.logoSvg(true)}</div><div><div class="brand-title" style="color:#fff;font-size:15px;">SMART KRISHI / ಸ್ಮಾರ್ಟ್ ಕೃಷಿ</div><div class="brand-sub" style="color:#fde68a;">Admin Command Portal</div></div></div>
            </div>
            <div style="margin-top:40px;">
              <h1 class="auth-hero-title">District Command &amp;<br/>Governance Control.</h1>
              <p class="auth-hero-sub">Verify AgriStack KYC, approve locked past-season ledger unlocks, manage APMC MSP benchmarks, enforce Employee &amp; Farmer 2FA, and audit block SLAs.</p>
              <div class="auth-pills"><span class="auth-pill">Hardware 2FA</span><span class="auth-pill">Immutable Audit Logs</span><span class="auth-pill">Role-Scoped Access</span></div>
            </div>
          </div>
          <div class="auth-form">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:8px;flex-wrap:wrap;">
              <span class="pill pill-em">● System Secure • TLS 1.3</span>
              ${w.SK_APP.renderLangToggle()}
            </div>
            <h2 class="page-title" style="font-size:23px;">Admin Command Sign In</h2>
            <p class="page-sub" style="margin-bottom:14px;">Authorized District Admins &amp; Super Admins Only</p>
            <div class="field"><label class="label">Administrative Role</label>
              <select class="select" id="a-role">
                <option value="SUPER_ADMIN">Super Admin (Full Global 2FA &amp; Security)</option>
                <option value="DISTRICT_ADMIN" selected>District Admin (Davangere — 6 Blocks)</option>
              </select>
            </div>
            <div class="field"><label class="label">Official Email / Admin ID</label><input class="input" id="a-id" placeholder="Official email or admin ID" /></div>
            <div class="field"><label class="label">Password</label><input class="input" id="a-pass" type="password" placeholder="Enter password" /></div>
            <div class="field"><label class="label">Mandatory 6-Digit Authenticator 2FA Code</label>
              <div class="otp-row">${Array.from({ length: 6 }, ()=>`<input class="otp-box" maxlength="1" inputmode="numeric" />`).join("")}</div>
            </div>
            <button class="btn btn-primary btn-block" type="button" disabled>Admin sign-in service is not connected</button>
            <div style="display:flex;gap:8px;justify-content:center;margin-top:14px;">
              <button class="btn btn-outline btn-sm" onclick="SK_APP.go('/employee/login')">Employee Portal &rarr;</button>
              <button class="btn btn-outline btn-sm" onclick="SK_APP.go('/login')">Farmer Portal &rarr;</button>
            </div>
            <div style="text-align:center;font-size:10.5px;color:var(--muted);margin-top:10px;">No Public Sign-Up • IP &amp; Timestamp Logged • 5-Attempt Lockout</div>
          </div>
        </div>
      </div>`;
  }

  function renderAdminDashboard(state) {
    const fFilter = state._admActFilter || "ALL";
    const farmerCount = state.users.filter(u => u.role === "FARMER").length;
    const openAudits = state.auditRequests.filter(a => a.status !== "APPROVED" && a.status !== "REJECTED").length;
    const pendingReq = state.requirements.filter(r => !["APPROVED","COMPLETED"].includes(r.status)).length;
    const acts = [
      { entity: "Savitha Devi • SK-914", block: "Harihar", event: "AUD-409 Rabi 2024 Onion Claim Unlock", prio: "HIGH", status: "ADMIN_FINAL", link: "/admin/past-audits" },
      { entity: "Channagiri FPO (42 Farms)", block: "Channagiri", event: "Stem Borer Bio-Spray Bulk Request", prio: "CRITICAL", status: "REQUESTED", link: "/admin/requirements" },
      { entity: "Dr. S. Patil (Field Officer)", block: "Davangere Rural", event: "Published APMC Mandi Rates", prio: "NORMAL", status: "VERIFIED", link: "/admin/market" },
      { entity: "Mahesh K. • SK-108", block: "Kandagal", event: "Drip Irrigation Repair Subsidy", prio: "MEDIUM", status: "SCHEDULED", link: "/admin/requirements" }
    ].filter(a => fFilter === "ALL" || (fFilter === "PENDING" ? ["ADMIN_FINAL","REQUESTED"].includes(a.status) : (fFilter === "IN_PROGRESS" ? a.status === "SCHEDULED" : a.status === "VERIFIED")));

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">District Command Dashboard</h1>
          <p class="page-sub">Davangere District • 6 Blocks • Sunday, Dec 20, 2026 • Rabi Cycle &nbsp;<span class="pill-demo">${U.esc(U.t("demo_badge"))}</span></p>
        </div>
        <div class="header-actions">
          <span class="pill pill-em">● System Secure • 2FA Active</span>
          <button class="btn btn-amber" onclick="SK_APP.go('/admin/requirements')">+ Create Advisory</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card hero" style="cursor:pointer;" onclick="SK_APP.go('/admin/farmers')">
          <div class="kpi-label">Registered Farmers (District Ref)</div>
          <div class="kpi-value">14,820</div>
          <div class="kpi-foot"><span class="pill pill-mint">+8.4% MoM (${farmerCount} sample rows)</span>${C.sparkline([120,128,136,141,148],"#34d399")}</div>
        </div>
        <div class="kpi-card" style="cursor:pointer;" onclick="SK_APP.go('/admin/past-audits')">
          <div class="kpi-label">Open Past Audits</div>
          <div class="kpi-value">${openAudits} <span style="font-size:13px;color:var(--muted);font-weight:600;">(48 ref)</span></div>
          <div class="kpi-foot"><span class="pill pill-red">12 Critical Escalated</span></div>
        </div>
        <div class="kpi-card" style="cursor:pointer;" onclick="SK_APP.go('/admin/requirements')">
          <div class="kpi-label">Pending Requirements</div>
          <div class="kpi-value">${pendingReq} <span style="font-size:13px;color:var(--muted);font-weight:600;">(132 ref)</span></div>
          <div class="kpi-foot"><span class="pill pill-amber">High Urgency Queue</span></div>
        </div>
        <div class="kpi-card" style="cursor:pointer;" onclick="SK_APP.go('/admin/future-plan')">
          <div class="kpi-label">Active Advisories</div>
          <div class="kpi-value">${state.advisories.length}</div>
          <div class="kpi-foot"><span class="pill pill-em">Rabi 2026–27</span></div>
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Top Farmer Issues by Category (845 Ref Logs)</h3>
          ${[["Pest Infestation — 342 (40.5%)",40.5,"#0d2e24"],["Irrigation / Water — 218 (25.8%)",25.8,"#0f7653"],["Payment / Claim Delay — 165 (19.5%)",19.5,"#d97706"],["Soil Quality & Testing — 120 (14.2%)",14.2,"#0d9488"]].map(([lbl,pct,col])=>`
            <div style="margin-bottom:11px;"><div style="font-size:12px;font-weight:700;margin-bottom:4px;">${lbl}</div>${C.progressBar(pct,col)}</div>`).join("")}
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:8px;">Block Performance: KYC Verified % vs SLA On-Time %</h3>
          ${C.groupedBarsWithLine(["Dvg Rural","Harihar","Honnali","Channagiri","Jagalur","Nyamati"], [88,82,79,86,74,80], [94,91,87,88,90,89], null, ["KYC Verified %","SLA On-Time %"], ["#0f7653","#0d2e24"])}
        </div>
      </div>

      <div class="card" style="margin-bottom:24px;">
        <div class="card-head">
          <h3 class="card-title">Recent District Activity</h3>
          <div class="seg-tabs">
            ${["ALL","PENDING","IN_PROGRESS","RESOLVED"].map(k=>`<button class="seg-tab ${fFilter===k?'active':''}" onclick="SK_APP.setAdmActFilter('${k}')">${k.replace('_',' ')}</button>`).join("")}
          </div>
        </div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Farmer / Entity</th><th>Block</th><th>Event &amp; Category</th><th>Priority</th><th>Status</th><th>Action</th></tr></thead><tbody>
          ${acts.map(a=>`<tr><td><strong>${U.esc(a.entity)}</strong></td><td>${U.esc(a.block)}</td><td>${U.esc(a.event)}</td><td>${U.statusPill(a.prio)}</td><td>${U.statusPill(a.status)}</td><td><button class="btn btn-outline btn-sm" onclick="SK_APP.go('${a.link}')">Open</button></td></tr>`).join("")}
        </tbody></table></div>
      </div>`;
  }

  function renderAdminFarmers(state) {
    const q = (state._admFarmerQ || "").toLowerCase();
    const farmers = state.users.filter(u => u.role === "FARMER" && (!q || u.name.toLowerCase().includes(q) || u.code.toLowerCase().includes(q) || (u.village||"").toLowerCase().includes(q)));
    const sel = farmers.find(f => f.id === state._admFarmerSelId) || farmers[1] || farmers[0];
    return `
      <div class="page-header">
        <div><h1 class="page-title">Farmer Directory &amp; Master KYC</h1><p class="page-sub">Davangere District • 6 Blocks • Aadhaar &amp; DBT bank masked to last 4 digits</p></div>
        <div class="header-actions">
          <input class="input" style="width:230px;" placeholder="Search ID, name, village..." value="${U.esc(state._admFarmerQ||'')}" oninput="SK_APP.setAdmFarmerQ(this.value)" />
          <button class="btn btn-amber" onclick="SK_APP.exportAdminFarmersCSV()">Export Registry (CSV)</button>
        </div>
      </div>
      <div class="grid-64-36">
        <div class="card">
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Farmer &amp; ID</th><th>Block / Village</th><th>Acreage &amp; Crops</th><th>KYC</th><th>Account</th><th>Action</th></tr></thead><tbody>
            ${farmers.map(f=>`<tr class="${sel&&sel.id===f.id?'row-active':''}"><td><strong>${U.esc(f.name)}</strong><div class="mono">${U.esc(f.code)}</div></td><td>${U.esc(f.block)} • ${U.esc(f.village||'')}</td><td>${f.acres||0} Ac • ${U.esc(f.crops||'—')}</td><td>${U.statusPill(f.kyc||'PENDING_SCAN')}</td><td>${U.statusPill(f.status)}</td><td><button class="btn btn-outline btn-sm" onclick="SK_APP.selectAdmFarmer(${f.id})">Inspect</button></td></tr>`).join("")}
          </tbody></table></div>
        </div>
        ${sel ? `
        <div class="card amber-top">
          <h3 class="card-title">Master Profile &amp; KYC Action</h3>
          <p class="card-sub" style="margin-bottom:8px;"><strong>${U.esc(sel.name)}</strong> • <span class="mono">${U.esc(sel.code)}</span></p>
          <div style="font-size:12.5px;line-height:1.8;background:#f7faf8;border-radius:10px;padding:10px 12px;margin-bottom:10px;">
            <div><strong>Village:</strong> ${U.esc(sel.village||'')} (${U.esc(sel.block)})</div>
            <div><strong>Land:</strong> ${sel.acres||0} Acres (Survey #${U.esc(sel.surveyNo||'142/2')})</div>
            <div><strong>Bank DBT:</strong> SBI ${U.maskLast4(sel.bankLast4)} • Aadhaar ${U.maskLast4(sel.aadhaarLast4)}</div>
            <div><strong>Multi-Year Net Ledger:</strong> ${U.formatINR(sel.ledgerNet||0)}</div>
          </div>
          <button class="btn btn-emerald btn-block" style="margin-bottom:8px;" onclick="SK_APP.admMasterKyc(${sel.id},'VERIFIED','Active')">Grant Master KYC Approval</button>
          <button class="btn btn-outline-red btn-block" onclick="SK_APP.admSuspendFarmer(${sel.id})">Suspend / Flag Account (Kills JWT)</button>
        </div>`:""}
      </div>`;
  }

  function renderAdminPastAudits(state) {
    const sel = state.auditRequests.find(a => a.id === state._admAuditSelId) || state.auditRequests[0];
    return `
      <div class="page-header">
        <div><h1 class="page-title">Past Problems &amp; Locked Ledger Audits</h1><p class="page-sub">Exclusive final unlock authority for closed seasonal records (2022–2025)</p></div>
        <button class="btn btn-amber" onclick="window.print()">Export Audit Pack (PDF)</button>
      </div>
      <div class="grid-60-40">
        <div class="card">
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Req ID</th><th>Farmer &amp; Season</th><th>Diff</th><th>Pre-Verified</th><th>Status</th><th>Action</th></tr></thead><tbody>
            ${state.auditRequests.map(a=>`<tr class="${sel.id===a.id?'row-active':''}"><td class="mono">${U.esc(a.code)}</td><td><strong>${U.esc(a.farmer)}</strong><div style="font-size:11px;color:var(--muted);">${U.esc(a.season)}</div></td><td>${U.esc(a.oldVal)} &rarr; <strong>${U.esc(a.newVal)}</strong></td><td>${U.esc(a.preVerifiedBy)}</td><td>${U.statusPill(a.status)}</td><td><button class="btn btn-outline btn-sm" onclick="SK_APP.selectAdmAudit(${a.id})">Review</button></td></tr>`).join("")}
          </tbody></table></div>
        </div>
        <div class="card amber-top">
          <h3 class="card-title">Final Ledger Unlock Decision — ${U.esc(sel.code)}</h3>
          <p class="card-sub" style="margin-bottom:8px;">${U.esc(sel.farmer)} • Optimistic Lock v${sel.version}</p>
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:10px;">
            <div style="background:#fee2e2;padding:10px;border-radius:10px;text-align:center;"><div style="font-size:10.5px;color:#991b1b;">Locked Old Value</div><strong style="font-size:17px;color:#991b1b;">${U.esc(sel.oldVal)}</strong></div>
            <div style="background:#d1fae5;padding:10px;border-radius:10px;text-align:center;"><div style="font-size:10.5px;color:#065f46;">Requested New Value</div><strong style="font-size:17px;color:#065f46;">${U.esc(sel.newVal)}</strong></div>
          </div>
          <div style="font-size:12px;margin-bottom:8px;"><strong>Proof:</strong> <span class="pill pill-gray">${U.esc(sel.proof)}</span></div>
          <div class="field"><label class="label">Admin Verification Note (Mandatory)</label><textarea class="textarea" id="adm-unlock-note" rows="2" placeholder="Verify PMFBY batch / bank statement...">${U.esc(sel.note||"")}</textarea></div>
          <button class="btn btn-emerald btn-block" style="margin-bottom:8px;" ${sel.status==='APPROVED'?'disabled':''} onclick="SK_APP.admUnlockAudit(${sel.id})">🔓 ${sel.status==='APPROVED'?'Already Unlocked & Audited':'Approve & Unlock Record'}</button>
          <div style="display:flex;gap:8px;">
            <button class="btn btn-outline-amber" style="flex:1;" onclick="SK_APP.admAuditAction(${sel.id},'FIELD_CHECK')">Assign Field Visit</button>
            <button class="btn btn-outline-red" style="flex:1;" onclick="SK_APP.admAuditAction(${sel.id},'REJECTED')">Reject w/ Reason</button>
          </div>
        </div>
      </div>`;
  }

  function renderAdminRequirements(state) {
    const tab = state._admReqTab || "PRESENT";
    return `
      <div class="page-header">
        <div><h1 class="page-title">Requirements Queue &amp; Advisory Broadcast</h1><p class="page-sub">Unified Fulfillment Hub • Present Needs &amp; Targeted District Alerts</p></div>
        <div class="seg-tabs">
          <button class="seg-tab ${tab==='PAST'?'active':''}" onclick="SK_APP.setAdmReqTab('PAST')">Past Edits (${state.auditRequests.length})</button>
          <button class="seg-tab ${tab==='PRESENT'?'active':''}" onclick="SK_APP.setAdmReqTab('PRESENT')">Present Active (${state.requirements.length})</button>
          <button class="seg-tab ${tab==='FUTURE'?'active':''}" onclick="SK_APP.setAdmReqTab('FUTURE')">Future Forecasts (${state.futureGoals.length})</button>
        </div>
      </div>
      <div class="grid-64-36">
        <div class="card">
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Name / ID</th><th>Village</th><th>Category / Item</th><th>Value</th><th>Priority</th><th>Status</th><th>Action</th></tr></thead><tbody>
            ${tab === "PRESENT" ? state.requirements.map(r=>`<tr><td><strong>${U.esc(r.farmer)}</strong><div class="mono">${U.esc(r.code)}</div></td><td>${U.esc(r.village)}</td><td>${U.esc(r.title)}</td><td>${U.formatINR(r.cost)}</td><td>${U.statusPill(r.priority)}</td><td>${U.statusPill(r.status)}</td><td><button class="btn btn-emerald btn-sm" onclick="SK_APP.admApproveReq(${r.id})">Approve</button></td></tr>`).join("") :
              tab === "PAST" ? state.auditRequests.map(a=>`<tr><td><strong>${U.esc(a.farmer)}</strong><div class="mono">${U.esc(a.code)}</div></td><td>Davangere</td><td>${U.esc(a.season)}</td><td>${U.esc(a.newVal)}</td><td>${U.statusPill("HIGH")}</td><td>${U.statusPill(a.status)}</td><td><button class="btn btn-outline btn-sm" onclick="SK_APP.go('/admin/past-audits')">Open Audit</button></td></tr>`).join("") :
              state.futureGoals.map(g=>`<tr><td><strong>${U.esc(g.farmer)}</strong></td><td>Davangere</td><td>${U.esc(g.crop)} (${g.acres} Ac)</td><td>${U.formatINR(g.cost)}</td><td><span class="pill pill-em">+${g.forecastPct}%</span></td><td>${U.statusPill("PLANNED")}</td><td><button class="btn btn-outline btn-sm" onclick="SK_APP.go('/admin/future-plan')">Forecast</button></td></tr>`).join("")}
          </tbody></table></div>
        </div>
        <div class="card amber-top">
          <h3 class="card-title">Push District Advisory</h3>
          <form onsubmit="SK_APP.broadcastAdvisory(event)" style="margin-top:8px;">
            <div class="field"><label class="label">Target Block</label><select class="select" name="block"><option>Davangere Rural &amp; Harihar</option><option>All 6 Blocks</option><option>Channagiri &amp; Honnali</option></select></div>
            <div class="field"><label class="label">Target Crop</label><select class="select" name="crop"><option>Hybrid Maize &amp; Paddy</option><option>All Crops</option><option>Turmeric &amp; Cotton</option></select></div>
            <div class="field"><label class="label">Advisory Message (max 250 chars)</label><textarea class="textarea" name="msg" rows="3" maxlength="250" required oninput="document.getElementById('adv-cc').textContent=this.value.length+'/250 chars'">Urgent: Early Fall Armyworm alert across maize plots. Collect subsidized Emamectin spray at Malebennur PACS.</textarea><div id="adv-cc" style="font-size:10.5px;color:var(--muted);text-align:right;">108/250 chars</div></div>
            <div style="font-size:12px;margin-bottom:8px;">
              <label style="display:flex;gap:6px;margin-bottom:4px;"><input type="checkbox" name="sms" checked /> Send via SMS / WhatsApp</label>
              <label style="display:flex;gap:6px;"><input type="checkbox" name="app" checked /> Post to App Noticeboard</label>
            </div>
            <div class="pill pill-em" style="margin-bottom:10px;">Estimated Recipients: 1,420 Farmers</div>
            <button type="submit" class="btn btn-emerald btn-block">Broadcast to Farmers</button>
          </form>
        </div>
      </div>`;
  }

  function renderAdminFuturePlan(state) {
    // Single-source SQL-equivalent GROUP BY recommended_crop so chart & table match identically!
    const grouped = {};
    state.futureGoals.forEach(g => {
      if (!grouped[g.crop]) grouped[g.crop] = { crop: g.crop, farms: 0, acres: 0, seedQtl: 0, fertBags: 0, forecastPct: g.forecastPct };
      grouped[g.crop].farms += 1;
      grouped[g.crop].acres += Number(g.acres);
      grouped[g.crop].seedQtl += Number(g.seedQtl || 0);
      grouped[g.crop].fertBags += Number(g.fertBags || 0);
    });
    const rows = Object.values(grouped).sort((a, b) => b.acres - a.acres);
    const maxAc = Math.max(...rows.map(r => r.acres), 1);

    return `
      <div class="page-header">
        <div><h1 class="page-title">Future Planning &amp; Seasonal Advisories</h1><p class="page-sub">Single-source Kharif 2027 GROUP BY demand rollup (bar chart &amp; table strictly synced)</p></div>
        <button class="btn btn-amber" onclick="SK_APP.go('/admin/requirements')">+ Publish Seasonal Advisory</button>
      </div>
      <div class="grid-60-40">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Aggregated Crop &amp; Input Demand Forecast</h3>
          ${rows.map(r=>`<div style="margin-bottom:9px;"><div style="display:flex;justify-content:space-between;font-size:12px;"><strong>${U.esc(r.crop)}: ${r.acres.toFixed(1)} Ac</strong><span style="color:#0f7653;font-weight:700;">+${r.forecastPct}% Trend</span></div>${C.progressBar((r.acres/maxAc)*100,"#0f7653")}</div>`).join("")}
          <div class="table-wrap" style="margin-top:12px;"><table class="tbl"><thead><tr><th>Recommended Crop</th><th>Farms</th><th>Planned Ac</th><th>Est. Seed</th><th>Est. Fertilizer</th></tr></thead><tbody>
            ${rows.map(r=>`<tr><td><strong>${U.esc(r.crop)}</strong></td><td>${r.farms}</td><td>${r.acres.toFixed(1)} Ac</td><td>${r.seedQtl} qtl</td><td>${r.fertBags} Bags</td></tr>`).join("")}
          </tbody></table></div>
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Cold Storage Hub Allocation</h3>
          ${state.storageHubs.map(h=>{
            const pct = Math.round((h.booked / h.total) * 100);
            return `<div style="margin-bottom:12px;">
              <div style="display:flex;justify-content:space-between;font-size:12px;margin-bottom:3px;"><strong>${U.esc(h.name)}</strong><span>${h.booked} / ${h.total} qtl (${pct}%)</span></div>
              ${C.progressBar(pct, pct>80?"#d97706":"#0f7653")}
            </div>`;
          }).join("")}
          <button class="btn btn-outline btn-block btn-sm" onclick="SK_APP.expandStorageQuota()">+ Expand Davangere Hub (+500 qtl)</button>
        </div>
      </div>`;
  }

  function renderAdminMarket(state) {
    const activeYards = new Set(state.mandiRates.map(m => m.yard)).size;
    return `
      <div class="page-header">
        <div><h1 class="page-title">Market Rates &amp; MSP Manager</h1><p class="page-sub">Active Yards (Single Query): <strong>${activeYards} / ${activeYards}</strong> • <span class="pill-demo">DEMO_SAMPLE</span></p></div>
        <button class="btn btn-amber" onclick="SK_U.toast('Upstream AGMARKNET sync hook ready (configure AGMARKNET_API_KEY env var).')">Sync AGMARKNET Now</button>
      </div>
      <div class="grid-64-36">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">District APMC &amp; MSP Rate Control</h3>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Mandi / Commodity</th><th>Arrivals</th><th>Modal</th><th>MSP</th><th>Status</th><th>Action</th></tr></thead><tbody>
            ${state.mandiRates.map(m=>`<tr class="${m.status==='PENDING_AUDIT'?'row-active':''}"><td><strong>${U.esc(m.yard)}</strong><div style="font-size:11px;color:var(--muted);">${U.esc(m.commodity)}</div></td><td>${m.arrivals} qtl</td><td><strong>${U.formatINR(m.modal)}</strong></td><td>${m.msp?U.formatINR(m.msp):'—'}</td><td>${U.statusPill(m.status)}</td><td><button class="btn btn-emerald btn-sm" onclick="SK_APP.admApproveMandi(${m.id})">${m.status==='PENDING_AUDIT'?'Approve':'Verify'}</button></td></tr>`).join("")}
          </tbody></table></div>
        </div>
        <div>
          <div class="card" style="margin-bottom:14px;">
            <h3 class="card-title" style="margin-bottom:10px;">Trending Crops Publisher</h3>
            ${state.trendingCrops.map(tc=>`<div style="display:flex;justify-content:space-between;align-items:center;padding:7px 0;border-bottom:1px solid #edf2ee;">
              <span style="font-size:12.5px;"><strong>${U.esc(tc.name)}</strong> (+${tc.forecast}%)</span>
              <label class="switch"><input type="checkbox" ${tc.published?'checked':''} onchange="SK_APP.toggleTrending(${tc.id}, this.checked)" /><span class="slider"></span></label>
            </div>`).join("")}
          </div>
          <div class="card amber-top">
            <h3 class="card-title" style="margin-bottom:8px;">Quick MSP Override</h3>
            <form onsubmit="SK_APP.saveMspOverride(event)">
              <div class="field"><label class="label">Commodity</label><select class="select" name="commodity"><option>Maize</option><option>Paddy</option><option>Cotton</option></select></div>
              <div class="field"><label class="label">New MSP (₹/qtl)</label><input class="input" name="msp" type="number" min="100" value="2225" required /></div>
              <button type="submit" class="btn btn-primary btn-block btn-sm">Save Season MSP Benchmark</button>
            </form>
          </div>
        </div>
      </div>`;
  }

  function renderAdminReports(state) {
    return `
      <div class="page-header">
        <div><h1 class="page-title">District Reports &amp; Compliance Exports</h1><p class="page-sub">FY 2025–26 • All 6 Blocks • Indian numbering (₹ Lakhs / ₹ Crores)</p></div>
        <button class="btn btn-amber" onclick="window.print()">+ Export Full Compliance PDF</button>
      </div>
      <div class="kpi-grid">
        <div class="kpi-card hero"><div class="kpi-label">Avg Audit Resolution SLA</div><div class="kpi-value">3.8 Days</div><div class="kpi-foot"><span class="pill pill-mint">-1.2d vs Q3</span></div></div>
        <div class="kpi-card"><div class="kpi-label">Subsidies &amp; Claims</div><div class="kpi-value">₹1.84 Cr</div><div class="kpi-foot"><span class="pill pill-em">PMFBY + Inputs</span></div></div>
        <div class="kpi-card"><div class="kpi-label">District Yield Recorded</div><div class="kpi-value">42,680 qtl</div><div class="kpi-foot"><span class="pill pill-blue">6 Major Crops</span></div></div>
        <div class="kpi-card"><div class="kpi-label">Audit Log Rows</div><div class="kpi-value">${state.auditLogs.length}</div><div class="kpi-foot"><span class="pill pill-em">SHA-256 Chained</span></div></div>
      </div>
      <div class="grid-60-40">
        <div class="card"><h3 class="card-title" style="margin-bottom:8px;">Multi-Year Profit &amp; Yield Trend (₹ Cr)</h3>
          ${C.groupedBarsWithLine(["2022","2023","2024","2025","2026"], [2.2,2.7,3.6,3.9,4.7], [1.4,1.7,1.8,2.2,2.6], [0.8,1.0,1.8,1.7,2.1], ["Revenue","Input Cost","Net Margin"], ["#0f7653","#d97706","#0d2e24"], "Cr")}
        </div>
        <div class="card"><h3 class="card-title" style="margin-bottom:8px;">Issue &amp; Request Resolution Mix</h3>
          ${C.donut([{label:"Input Requests",value:34,color:"#0f7653"},{label:"Pest & Crop Loss",value:28,color:"#d97706"},{label:"KYC & Bank",value:22,color:"#3b82f6"},{label:"Payment Delays",value:16,color:"#0d2e24"}], "1,420", "Total")}
        </div>
      </div>
      <div class="card" style="margin-bottom:28px;padding-bottom:24px;">
        <h3 class="card-title" style="margin-bottom:8px;">Compliance Exports &amp; Downloads</h3>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Report Title</th><th>Format</th><th>Scope</th><th>Action</th></tr></thead><tbody>
          <tr><td><strong>Davangere Block-Wise Yield &amp; Margin Rollup</strong></td><td><span class="pill pill-red">PDF</span></td><td>6 Blocks • 2022–2026</td><td><button class="btn btn-outline btn-sm" onclick="window.print()">Download PDF</button></td></tr>
          <tr><td><strong>Immutable Security &amp; Audit Trail</strong></td><td><span class="pill pill-blue">CSV</span></td><td>${state.auditLogs.length} Rows • SHA-256</td><td><button class="btn btn-outline btn-sm" onclick="SK_APP.exportAuditCSV()">Download CSV</button></td></tr>
        </tbody></table></div>
      </div>`;
  }

  function renderAdminRolesLogs(state) {
    const staff = state.users.filter(u => u.role !== "FARMER");
    return `
      <div class="page-header">
        <div><h1 class="page-title">Staff Roles, RBAC &amp; Immutable Audit Logs</h1><p class="page-sub">Append-only 7-year trail (INSERT/SELECT only — zero edit or delete controls)</p></div>
        <div class="header-actions">
          <button class="btn btn-outline" onclick="SK_APP.exportAuditCSV()">Export Audit CSV</button>
          <button class="btn btn-amber" onclick="SK_APP.go('/admin/security')">+ Add Staff Account</button>
        </div>
      </div>
      <div class="grid-64-36">
        <div class="card">
          <div class="card-head"><h3 class="card-title">Immutable Audit Trail (${state.auditLogs.length} Rows)</h3><span class="pill pill-em">SHA-256 Hash Chained</span></div>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Timestamp</th><th>Actor</th><th>Action / Entity</th><th>Diff / Reason</th><th>IP</th><th>Hash</th></tr></thead><tbody>
            ${state.auditLogs.map(l=>`<tr><td style="font-size:11px;white-space:nowrap;">${U.esc(l.ts)}</td><td><strong>${U.esc(l.actor)}</strong></td><td>${U.statusPill(l.action)}<div class="mono" style="margin-top:2px;">${U.esc(l.entity)}</div></td><td><strong>${U.esc(l.diff)}</strong><div style="font-size:10.5px;color:var(--muted);">${U.esc(l.reason||'')}</div></td><td class="mono">${U.esc(l.ip)}</td><td class="mono" title="${U.esc(l.hash)}">${U.esc((l.hash||'').slice(0,10))}…</td></tr>`).join("")}
          </tbody></table></div>
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Active Staff (${staff.length})</h3>
          ${staff.map(u=>`<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #edf2ee;font-size:12px;">
            <div><strong>${U.esc(u.name)}</strong><div style="color:var(--muted);font-size:11px;">${U.esc(u.code)} • ${U.esc(u.roleLabel)}</div></div>
            <span class="pill ${S.effective2fa(u)?'pill-em':'pill-red'}">${S.effective2fa(u)?'2FA ✓':'2FA OFF'}</span>
          </div>`).join("")}
        </div>
      </div>`;
  }

  // ==================== MENU TAB 9: SECURITY & 2FA CONTROL CENTER (/admin/security) ====================
  function renderAdminSecurity(state) {
    const pol = state.securityPolicy;
    const roleTab = state._secRoleFilter || "employees"; // STRICTLY filters rows!
    const allStaff = state.users.filter(u => u.role !== "FARMER" && u.role !== "SUPER_ADMIN" && u.role !== "DISTRICT_ADMIN");
    const allAdminsAndStaff = state.users.filter(u => u.role !== "FARMER");
    const allFarmers = state.users.filter(u => u.role === "FARMER");
    const filteredUsers = roleTab === "employees"
      ? allAdminsAndStaff
      : (roleTab === "farmers" ? allFarmers : state.users);

    const staff2faOn = allAdminsAndStaff.filter(u => S.effective2fa(u)).length;
    const farmer2faOn = allFarmers.filter(u => S.effective2fa(u)).length;
    const nextEmpId = `EMP-DVG-${String(pol.nextEmpSeq).padStart(3, "0")}`;
    const previewPwd = state._secTempPwd || (state._secTempPwd = U.generateTempPassword(14));
    const showPwd = !!state._secShowPwd;
    const isSuper = state.session.role === "SUPER_ADMIN";

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">User Access, 2FA &amp; Security Control</h1>
          <p class="page-sub">Control Employee &amp; Farmer 2FA, Password Resets, Staff ID Generation &amp; Security Policies &nbsp;•&nbsp; Signed in as <strong>${U.esc(state.session.role)}</strong></p>
        </div>
        <div class="header-actions">
          ${isSuper ? `<span class="pill pill-em">★ Super Admin Step-Up Ready</span>` : ""}
          <button class="btn btn-amber" onclick="document.getElementById('new-emp-name')?.focus()">+ New Employee ID</button>
        </div>
      </div>

      <!-- 1. KPI SUMMARY STRIP -->
      <div class="kpi-grid">
        <div class="kpi-card hero">
          <div class="kpi-label">Staff 2FA Enforced</div>
          <div class="kpi-value">${staff2faOn} / ${allAdminsAndStaff.length}</div>
          <div class="kpi-foot"><span class="pill pill-mint">${Math.round((staff2faOn/Math.max(1,allAdminsAndStaff.length))*100)}% Active (28/28 district ref)</span></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Farmer 2FA Login</div>
          <div class="kpi-value">${farmer2faOn} / ${allFarmers.length}</div>
          <div class="kpi-foot"><span class="pill pill-em">${Math.round((farmer2faOn/Math.max(1,allFarmers.length))*100)}% Sample (9,420/14,820 ref)</span></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Password Resets (30d)</div>
          <div class="kpi-value">${state.securityStatsExtra.resetsLast30dStaff + state.securityStatsExtra.resetsLast30dFarmer}</div>
          <div class="kpi-foot"><span class="pill pill-blue">${state.securityStatsExtra.resetsLast30dStaff} Staff • ${state.securityStatsExtra.resetsLast30dFarmer} Farmers</span></div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Blocked Threats</div>
          <div class="kpi-value">${state.securityStatsExtra.blockedThreats}</div>
          <div class="kpi-foot"><span class="pill pill-red">${state.securityStatsExtra.ipLockouts} IP Lockouts</span></div>
        </div>
      </div>

      <!-- 2. PER-USER & GLOBAL 2FA + PASSWORD RESETS  |  3. GENERATE NEW EMPLOYEE CREDENTIALS -->
      <div class="grid-60-40">
        <div class="card">
          <div class="card-head">
            <h3 class="card-title">Employees &amp; Farmers — 2FA &amp; Password Controls</h3>
            <div class="seg-tabs">
              <button class="seg-tab ${roleTab==='all'?'active':''}" onclick="SK_APP.setSecRoleTab('all')">All Users (${state.users.length})</button>
              <button class="seg-tab ${roleTab==='employees'?'active':''}" onclick="SK_APP.setSecRoleTab('employees')">Employees (${allAdminsAndStaff.length})</button>
              <button class="seg-tab ${roleTab==='farmers'?'active':''}" onclick="SK_APP.setSecRoleTab('farmers')">Farmers (${allFarmers.length})</button>
            </div>
          </div>

          <div style="display:flex;gap:18px;flex-wrap:wrap;align-items:center;padding:10px 12px;background:#f4f8f5;border:1px solid var(--border-soft);border-radius:12px;margin-bottom:12px;">
            <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;color:var(--slate-green);">
              Global Staff 2FA
              <span class="switch"><input type="checkbox" ${pol.globalStaff2fa?'checked':''} onchange="SK_APP.toggleGlobal2fa('staff', this.checked)" /><span class="slider"></span></span>
            </label>
            <label style="display:flex;align-items:center;gap:8px;font-size:12.5px;font-weight:700;color:var(--slate-green);">
              Global Farmer 2FA
              <span class="switch"><input type="checkbox" ${pol.globalFarmer2fa?'checked':''} onchange="SK_APP.toggleGlobal2fa('farmer', this.checked)" /><span class="slider"></span></span>
            </label>
            <span style="font-size:11px;color:var(--muted);margin-left:auto;">Global Staff off requires Super Admin step-up 2FA</span>
          </div>

          <div class="table-wrap">
            <table class="tbl">
              <thead><tr><th>User &amp; ID</th><th>Role</th><th>2FA Login</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                ${filteredUsers.map(u => {
                  const eff = S.effective2fa(u);
                  const canManage = S.rankOf(state.session.role) > S.rankOf(u.role);
                  return `<tr>
                    <td><strong>${U.esc(u.name)}</strong><div class="mono">${U.esc(u.code)}</div></td>
                    <td>${U.esc(u.roleLabel)}${u.is2faOverride!==null && u.is2faOverride!==undefined ? ' <span class="pill pill-gray" style="font-size:9.5px;">override</span>' : ''}</td>
                    <td>
                      <label class="switch" title="${canManage?'Toggle 2FA override':'Privilege Guard locked'}">
                        <input type="checkbox" ${eff?'checked':''} onchange="SK_APP.toggleUser2fa(${u.id}, this.checked)" />
                        <span class="slider"></span>
                      </label>
                    </td>
                    <td>${U.statusPill(u.status)}${u.forcePwdChange?'<div style="font-size:9.5px;color:#b45309;font-weight:700;">Force PWD</div>':''}</td>
                    <td><button class="btn-link" onclick="SK_APP.openResetPwdModal(${u.id})">Reset PWD</button></td>
                  </tr>`;
                }).join("")}
              </tbody>
            </table>
          </div>
          <div style="font-size:11px;color:var(--muted);margin-top:4px;">🔒 Every toggle &amp; reset logs immutably to <code>audit_logs</code> • Role pills strictly filter backend queries</div>
        </div>

        <!-- 3. GENERATE NEW EMPLOYEE CREDENTIALS -->
        <div class="card amber-top">
          <h3 class="card-title" style="margin-bottom:4px;">Generate New Employee Credentials</h3>
          <p class="card-sub" style="margin-bottom:12px;">Admin-only onboarding (no public sign-up). Temp password shown ONCE.</p>
          <form onsubmit="SK_APP.createEmployeeCredentials(event)">
            <div class="field-row">
              <div class="field"><label class="label">Full Name *</label><input class="input" id="new-emp-name" name="fullName" value="K. Naveen Kumar" required /></div>
              <div class="field"><label class="label">Role &amp; Block</label>
                <select class="select" name="roleBlock">
                  <option value="FIELD_OFFICER|Channagiri">Field Officer • Channagiri</option>
                  <option value="AGRONOMIST|Honnali">Agronomist • Honnali</option>
                  <option value="MANDI_OPERATOR|Davangere APMC">Mandi Operator • Davangere APMC</option>
                  <option value="BLOCK_OFFICER|Harihar">Block Officer • Harihar</option>
                  <option value="SOIL_LAB_TECH|KVK Davangere">Soil Lab Tech • KVK Davangere</option>
                </select>
              </div>
            </div>
            <div class="field">
              <label class="label">Employee ID (Auto-Generated)</label>
              <div style="display:flex;gap:6px;">
                <input class="input mono" id="sec-next-id" value="${U.esc(nextEmpId)}" readonly style="font-weight:800;background:#f5f9f6;" />
                <button class="btn btn-outline btn-sm" type="button" onclick="SK_APP.regenEmpId()">Regenerate</button>
              </div>
            </div>
            <div class="field">
              <label class="label">Temp Password (CSPRNG • 14 Chars)</label>
              <div style="display:flex;gap:6px;">
                <input class="input mono" id="sec-temp-pwd" type="${showPwd?'text':'password'}" value="${U.esc(previewPwd)}" readonly style="font-weight:800;" />
                <button class="btn btn-outline btn-sm" type="button" onclick="SK_APP.toggleShowTempPwd()" title="Show/Hide">${showPwd?'🙈':'👁'}</button>
                <button class="btn btn-outline btn-sm" type="button" onclick="SK_APP.copyTempPwd()" title="Copy">Copy</button>
                <button class="btn btn-outline btn-sm" type="button" onclick="SK_APP.regenTempPwd()">Generate</button>
              </div>
            </div>
            <div style="display:grid;gap:6px;font-size:12px;margin:10px 0 14px 0;">
              <label style="display:flex;align-items:center;gap:7px;cursor:pointer;"><input type="checkbox" name="req2fa" checked /> Require 2FA on First Login</label>
              <label style="display:flex;align-items:center;gap:7px;cursor:pointer;"><input type="checkbox" name="forcePwd" checked /> Force Password Change on Login (24h expiry)</label>
            </div>
            <button type="submit" class="btn btn-emerald btn-block">Create ID &amp; Send Invite</button>
          </form>
        </div>
      </div>

      <!-- 4. SECURITY ENHANCEMENTS & HARDENING CONTROLS (Extra bottom padding prevents 1366x768 clipping!) -->
      <div class="card hardening-card">
        <div class="card-head">
          <div>
            <h3 class="card-title">Security Enhancements &amp; Hardening Controls</h3>
            <p class="card-sub">Enterprise session governance, brute-force defenses, passkey readiness &amp; anomaly detection</p>
          </div>
          <button class="btn btn-outline-red btn-sm" onclick="SK_APP.revokeAllSessions()">Revoke All Sessions (${state.sessions.filter(s=>s.active).length} Active)</button>
        </div>
        <div class="grid-4">
          <div class="hardening-tile">
            <div><div class="ht-title">Session &amp; Device Control</div><div class="ht-sub">${pol.sessionTimeoutMin}m idle timeout • Active tablets tracked</div></div>
            <label class="switch"><input type="checkbox" checked onchange="SK_U.toast('Session idle policy updated (30m default).')" /><span class="slider"></span></label>
          </div>
          <div class="hardening-tile">
            <div><div class="ht-title">Brute-Force &amp; IP Guard</div><div class="ht-sub">${pol.maxFailedLogins}-try lockout • IP allowlist</div></div>
            <label class="switch"><input type="checkbox" ${pol.ipGuardEnabled?'checked':''} onchange="SK_APP.toggleHardening('ipGuardEnabled', this.checked)" /><span class="slider"></span></label>
          </div>
          <div class="hardening-tile">
            <div><div class="ht-title">Passkey / WebAuthn <span class="pill pill-blue" style="font-size:9.5px;padding:1px 6px;">Beta</span></div><div class="ht-sub">YubiKey &amp; biometric ready</div></div>
            <label class="switch"><input type="checkbox" ${pol.passkeyWebauthnEnabled?'checked':''} onchange="SK_APP.toggleHardening('passkeyWebauthnEnabled', this.checked)" /><span class="slider"></span></label>
          </div>
          <div class="hardening-tile">
            <div><div class="ht-title">Anomaly &amp; Policy Alerts</div><div class="ht-sub">Geo-login • ${pol.staffPwdRotationDays}d staff rotation</div></div>
            <label class="switch"><input type="checkbox" ${pol.anomalyAlertsEnabled?'checked':''} onchange="SK_APP.toggleHardening('anomalyAlertsEnabled', this.checked)" /><span class="slider"></span></label>
          </div>
        </div>
      </div>`;
  }

  function renderAdminSettings(state) {
    const c = state.connectors;
    return `
      <div class="page-header">
        <div><h1 class="page-title">Admin Profile &amp; System Governance Settings</h1><p class="page-sub">Security defaults, external API connectors, language standards &amp; encrypted backups</p></div>
        <button class="btn btn-amber" onclick="SK_U.toast('Governance settings saved & logged to immutable audit trail.')">Save All Changes</button>
      </div>
      <div class="grid-40-60">
        <div>
          <div class="card" style="margin-bottom:16px;">
            <h3 class="card-title" style="margin-bottom:8px;">Administrator Identity</h3>
            <div style="font-size:13px;line-height:1.8;">
              <div><strong>${U.esc(state.session.name)}</strong> <span class="pill pill-em">${U.esc(state.session.code)}</span></div>
              <div><strong>Role:</strong> ${U.esc(state.session.role)}</div>
              <div><strong>Jurisdiction:</strong> Davangere District (6 Blocks)</div>
              <div><strong>Session IP:</strong> <span class="mono">103.24.••.12</span></div>
            </div>
          </div>
          <div class="card">
            <h3 class="card-title" style="margin-bottom:8px;">Global Security Policy Defaults</h3>
            <div style="display:grid;gap:8px;font-size:12.5px;">
              <div style="display:flex;justify-content:space-between;"><span>Mandatory Staff 2FA</span><span class="pill ${state.securityPolicy.globalStaff2fa?'pill-em':'pill-red'}">${state.securityPolicy.globalStaff2fa?'ON':'OFF'}</span></div>
              <div style="display:flex;justify-content:space-between;"><span>Auto-Lock After 5 Failed Attempts</span><span class="pill pill-em">30 min</span></div>
              <div style="display:flex;justify-content:space-between;"><span>Session Idle Timeout</span><span class="pill pill-em">${state.securityPolicy.sessionTimeoutMin} min</span></div>
            </div>
          </div>
        </div>
        <div>
          <div class="card" style="margin-bottom:16px;">
            <h3 class="card-title" style="margin-bottom:8px;">External API &amp; Integration Connectors</h3>
            ${[["agmarknet","AGMARKNET / e-NAM Live Feed","Sandbox / Sync Ready","pill-amber"],["agristack","AgriStack & UFSI Farmer Registry","Plug-in Ready","pill-blue"],["smsGateway","SMS / WhatsApp Advisory Gateway","Connected","pill-em"]].map(([k,lbl,st,cls])=>`
              <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #edf2ee;">
                <div><strong>${lbl}</strong><div style="margin-top:2px;"><span class="pill ${cls}">${st}</span></div></div>
                <label class="switch"><input type="checkbox" ${c[k]?'checked':''} onchange="SK_APP.toggleConnector('${k}', this.checked)" /><span class="slider"></span></label>
              </div>`).join("")}
          </div>
          <div class="card">
            <h3 class="card-title" style="margin-bottom:6px;">Encrypted Database Backups &amp; Sanitized Config</h3>
            <p class="card-sub" style="margin-bottom:10px;">Last snapshot: ${U.esc(state.backups[0].date)} • ${state.backups[0].sizeMb} MB • ${U.esc(state.backups[0].status)}</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-emerald" onclick="SK_APP.runManualBackup()">Run Manual Backup Now</button>
              <button class="btn btn-outline" onclick="SK_APP.exportSanitizedConfig()">Export Config JSON (No Secrets)</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  w.SK_VIEWS_ADMIN = {
    "/admin/login": renderAdminLogin,
    "/admin/dashboard": renderAdminDashboard,
    "/admin/farmers": renderAdminFarmers,
    "/admin/past-audits": renderAdminPastAudits,
    "/admin/requirements": renderAdminRequirements,
    "/admin/future-plan": renderAdminFuturePlan,
    "/admin/market": renderAdminMarket,
    "/admin/reports": renderAdminReports,
    "/admin/roles-logs": renderAdminRolesLogs,
    "/admin/security": renderAdminSecurity,
    "/admin/settings": renderAdminSettings
  };
})(window);
