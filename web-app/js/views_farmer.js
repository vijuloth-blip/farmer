(function (w) {
  const U = w.SK_U, C = w.SK_CHARTS;

  function renderFarmerLogin(state) {
    const tab = state._farmerAuthTab || "otp";
    return `
      <div class="auth-screen">
        <div class="auth-card">
          <div class="auth-hero farmer-hero">
            <div>
              <div class="brand-group" style="color:#fff;">
                <div class="brand-badge">${U.logoSvg(false)}</div>
                <div>
                  <div class="brand-title" style="color:#fff;font-size:15px;">SMART KRISHI</div>
                  <div class="brand-sub" style="color:#d6ebe0;">ಸ್ಮಾರ್ಟ್ ಕೃಷಿ • Farmer Portal</div>
                </div>
              </div>
            </div>
            <div style="margin-top:40px;">
              <h1 class="auth-hero-title">Grow Smarter.<br/>Track Every Season.</h1>
              <p class="auth-hero-sub">Unified multi-year farm ledger, live APMC/e-NAM Mandi trends, soil-matched crop guidance, and bank-ready KCC financial proof.</p>
              <div class="auth-pills">
                <span class="auth-pill">Multi-Year ₹ Ledger</span>
                <span class="auth-pill">APMC &amp; e-NAM Rates</span>
                <span class="auth-pill">Crop Advisory &amp; KVK</span>
              </div>
            </div>
          </div>
          <div class="auth-form">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px;gap:8px;flex-wrap:wrap;">
              ${w.SK_APP.renderLangToggle()}
            </div>
            <h2 class="page-title" style="font-size:23px;">Farmer Sign In</h2>
            <p class="page-sub" style="margin-bottom:14px;">Access your plots, expenses, past audits, and Mandi rates.</p>

            <div class="seg-tabs" style="width:100%;margin-bottom:14px;">
              <button class="seg-tab ${tab==='otp'?'active':''}" style="flex:1;" onclick="SK_APP.setFarmerAuthTab('otp')">Mobile OTP</button>
              <button class="seg-tab ${tab==='email'?'active':''}" style="flex:1;" onclick="SK_APP.setFarmerAuthTab('email')">Email Login</button>
            </div>

            ${tab === "otp" ? `
              <div class="field">
                <label class="label">Mobile Number (+91)</label>
                <div class="auth-mobile-row">
                  <input class="input" style="max-width:64px;text-align:center;font-weight:700;" value="+91" readonly />
                  <input class="input" id="f-mobile" placeholder="Enter 10-digit mobile" />
                  <button class="btn btn-amber" type="button" disabled>OTP sign-in unavailable</button>
                </div>
                <div id="f-otp-msg" style="font-size:11px;color:#0f7653;margin-top:4px;font-weight:700;"></div>
              </div>
              <div class="field">
                <label class="label">Enter 6-Digit OTP</label>
                <div class="otp-row" id="f-otp-boxes">
                  ${Array.from({ length: 6 }, (_, i)=>`<input class="otp-box" maxlength="1" data-otp-idx="${i}" inputmode="numeric" />`).join("")}
                </div>
                <div style="font-size:11px;color:var(--muted);">Phone OTP sign-in will be available after an SMS provider is configured.</div>
              </div>
            ` : `
              <div class="field">
                <label class="label">Email or Farmer ID</label>
                <input class="input" id="f-email" placeholder="Farmer ID or email" />
              </div>
              <div class="field">
                <label class="label">Password / PIN</label>
                <input class="input" id="f-pass" type="password" placeholder="Enter password" />
              </div>
            `}

            <div style="display:flex;justify-content:space-between;align-items:center;margin:8px 0 12px 0;font-size:12px;">
              <label style="display:flex;align-items:center;gap:6px;cursor:pointer;"><input type="checkbox" checked /> Remember me</label>
              <span class="btn-link">Password reset requires administrator support.</span>
            </div>

            <button class="btn btn-primary btn-block" type="button" disabled>Sign-in service is not connected</button>
            <div style="text-align:center;color:var(--muted);font-size:11px;margin:10px 0;">OR</div>
            <button class="btn btn-outline btn-block" type="button" disabled>AgriStack sign-in is not connected</button>

            <div style="text-align:center;margin-top:12px;font-size:12px;color:var(--muted);">
              New farmer? <button class="btn-link" onclick="SK_APP.go('/register')">Create an account</button>
            </div>
            <div class="auth-actions" style="margin-top:12px;padding-top:12px;border-top:1px solid var(--border-soft);">
              <button class="btn btn-outline btn-sm" onclick="SK_APP.go('/employee/login')">Employee Portal &rarr;</button>
              <button class="btn btn-outline btn-sm" onclick="SK_APP.go('/admin/login')">Admin Portal &rarr;</button>
            </div>
          </div>
        </div>
      </div>`;
  }

  function renderFarmerRegister() {
    return `
      <div class="auth-screen">
        <div class="card auth-register-card">
          <div class="auth-register-heading">
            <div class="brand-group"><div class="brand-badge">${U.logoSvg(false)}</div><div><div class="brand-title">SMART KRISHI</div><div class="brand-sub">Farmer Self-Registration</div></div></div>
            ${w.SK_APP.renderLangToggle()}
          </div>
          <h2 class="page-title" style="font-size:22px;">Create Farmer Account</h2>
          <p class="page-sub" style="margin-bottom:14px;">New registrations enter the Employee KYC verification queue (PENDING_SCAN).</p>
          <form onsubmit="SK_APP.registerFarmer(event)">
            <div class="field-row">
              <div class="field"><label class="label">Full Name *</label><input class="input" name="name" required placeholder="e.g., Basappa K." /></div>
              <div class="field"><label class="label">Mobile (+91) *</label><input class="input" name="mobile" required pattern="[0-9]{10}" placeholder="10-digit mobile" /></div>
            </div>
            <div class="field-row">
              <div class="field"><label class="label">District</label><input class="input" name="district" value="Davangere" required /></div>
              <div class="field"><label class="label">Village *</label><input class="input" name="village" required placeholder="e.g., Anagodu" /></div>
            </div>
            <div class="field-row">
              <div class="field"><label class="label">Total Cultivated Land (Acres)</label><input class="input" name="acres" type="number" step="0.1" min="0.1" value="3.5" required /></div>
              <div class="field"><label class="label">Optional AgriStack Farmer ID</label><input class="input" name="agristack" placeholder="KA-AGRI-XXXX" /></div>
            </div>
            <div class="field-row">
              <div class="field"><label class="label">Email (Optional)</label><input class="input" name="email" type="email" placeholder="farmer@example.com" /></div>
              <div class="field"><label class="label">PIN / Password *</label><input class="input" name="password" type="password" minlength="6" required placeholder="Min 6 characters" /></div>
            </div>
            <div class="auth-register-actions">
              <button type="submit" class="btn btn-emerald" style="flex-grow:1;">Register &amp; Submit for KYC</button>
              <button type="button" class="btn btn-outline" onclick="SK_APP.go('/login')">Back to Sign In</button>
            </div>
          </form>
        </div>
      </div>`;
  }

  function calcLedgerTotals(state) {
    const rev = state.transactions.filter(t => t.type === "REVENUE").reduce((s, t) => s + Number(t.amount), 0);
    const exp = state.transactions.filter(t => t.type === "EXPENSE").reduce((s, t) => s + Number(t.amount), 0);
    const profit = rev - exp;
    const margin = rev > 0 ? ((profit / rev) * 100).toFixed(1) : "0.0";
    const acres = state.plots.reduce((s, p) => s + Number(p.acres), 0);
    return { rev, exp, profit, margin, acres };
  }

  function renderDashboard(state) {
    const L = calcLedgerTotals(state);
    const doneTasks = state.tasks.filter(t => t.done).length;
    const bars = C.groupedBarsWithLine(
      ["2022", "2023", "2024", "2025", "2026"],
      [460000, 540000, 740000, 720000, L.rev],
      [260000, 275000, 340000, 295000, L.exp],
      [200000, 265000, 400000, 425000, L.profit],
      ["Revenue", "Expenses", "Net Profit"],
      ["#0d2e24", "#d97706", "#0f7653"]
    );
    const cropRows = state.plots.map(p => `
      <div style="padding:9px 0;border-bottom:1px solid var(--border-soft);cursor:pointer;" onclick="SK_APP.go('/farmer/crops')">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:5px;gap:8px;">
          <div><strong>${U.esc(p.name)} — ${U.esc(p.crop)}</strong><div style="font-size:11.5px;color:var(--muted);">${p.acres} Acres • ${p.pct}% • ${U.esc(p.stageLabel)}</div></div>
          <span class="pill ${p.health==='Optimal'||p.health==='Good'?'pill-em':'pill-amber'}">${U.esc(p.health)}</span>
        </div>
        ${C.progressBar(p.pct, p.health==='Optimal'?'#0f7653':(p.health==='Good'?'#0d9488':'#d97706'))}
      </div>`).join("");
    const mandiSnap = state.mandiRates.slice(0, 3).map(m => `
      <tr style="cursor:pointer;" onclick="SK_APP.go('/farmer/mandi')">
        <td><strong>${U.esc(m.commodity)} (${U.esc(m.variety)})</strong><div style="font-size:11px;color:var(--muted);">${U.esc(m.mandiName||m.yard)}</div></td>
        <td style="font-weight:800;">${U.formatINR(m.modal)}/qtl</td>
        <td><span class="pill ${m.trend>=0?'pill-em':'pill-red'}">${m.trend>=0?'↑ +':'↓ '}${m.trend}%</span></td>
      </tr>`).join("");
    const taskList = state.tasks.map(t => `
      <label style="display:flex;align-items:center;gap:10px;padding:7px 4px;border-bottom:1px solid #edf2ee;cursor:pointer;">
        <input type="checkbox" ${t.done?'checked':''} onchange="SK_APP.toggleTask(${t.id})" />
        <span style="${t.done?'text-decoration:line-through;color:var(--muted);':''}">${U.esc(t.title)}</span>
      </label>`).join("");

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Good Evening, ${U.esc(state.session.name.split(" ")[0])}</h1>
          <p class="page-sub">Farmer ID: ${U.esc(state.session.code)} • Davangere, Karnataka • Rabi 2026 &nbsp;<span class="pill-demo">${U.esc(U.t("demo_badge"))}</span></p>
        </div>
        <div class="header-actions">
          <button class="btn btn-amber" onclick="SK_APP.openAddTxModal()">+ Log Expense / Crop</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card hero">
          <div class="kpi-label">Net Profit</div>
          <div class="kpi-value">${U.formatINR(L.profit)}</div>
          <div class="kpi-foot"><span class="pill pill-mint">+21.6% • ${L.margin}% Margin</span>${C.sparkline([20,26,40,42,52], "#34d399")}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Revenue</div>
          <div class="kpi-value">${U.formatINR(L.rev)}</div>
          <div class="kpi-foot"><span class="pill pill-em">+14.2% YoY</span>${C.sparkline([46,54,74,72,84], "#0f7653")}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Total Expenses</div>
          <div class="kpi-value">${U.formatINR(L.exp)}</div>
          <div class="kpi-foot"><span class="pill pill-em">-4.8% vs budget</span>${C.sparkline([36,34,39,33,31], "#0d9488")}</div>
        </div>
        <div class="kpi-card">
          <div class="kpi-label">Active Acreage</div>
          <div class="kpi-value">${L.acres.toFixed(1)} Ac</div>
          <div class="kpi-foot"><span class="pill pill-amber">${state.plots.length} Plots • 100% Cultivated</span></div>
        </div>
      </div>

      <div class="grid-60-40">
        <div class="card">
          <div class="card-head"><div><h3 class="card-title">Financial Performance (2022–2026)</h3><p class="card-sub">Multi-year Revenue vs Expenses with Net Profit curve (₹)</p></div></div>
          ${bars}
        </div>
        <div class="card">
          <div class="card-head"><h3 class="card-title">Active Crop Progress</h3><button class="btn-link" onclick="SK_APP.go('/farmer/crops')">Manage Plots &rarr;</button></div>
          ${cropRows}
        </div>
      </div>

      <div class="grid-2">
        <div class="card">
          <div class="card-head"><h3 class="card-title">Trending Mandi Rates</h3><span class="pill-demo">Demo / Synced Feed</span></div>
          <div class="table-wrap"><table class="tbl"><tbody>${mandiSnap}</tbody></table></div>
        </div>
        <div class="card">
          <div class="card-head"><h3 class="card-title">Today Tasks &amp; Reminders</h3><span class="pill pill-gray">${doneTasks} of ${state.tasks.length} Done</span></div>
          ${taskList}
        </div>
      </div>`;
  }

  function renderCrops(state) {
    const sub = state._cropsSubTab || "active";
    const activePlots = state.plots.filter(p => p.stage !== "ARCHIVED");
    const archivedPlots = state.plots.filter(p => p.stage === "ARCHIVED");
    const display = sub === "harvested" ? archivedPlots : activePlots;
    const eqTotal = state.equipmentLog.reduce((s, e) => s + Number(e.cost), 0);
    const stages = ["PLANNED", "SOWN", "GROWING", "HARVESTED", "SOLD", "ARCHIVED"];
    const focus = state.plots[0] || { stage: "GROWING", name: "Field 1" };
    const fIdx = stages.indexOf(focus.stage);

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">My Crops &amp; Plots</h1>
          <p class="page-sub">Field operations, soil health chips &amp; lifecycle tracking • ${state.plots.reduce((s,p)=>s+Number(p.acres),0).toFixed(1)} Acres</p>
        </div>
        <div class="header-actions">
          <div class="seg-tabs">
            <button class="seg-tab ${sub==='active'?'active':''}" onclick="SK_APP.setCropsSub('active')">Active Plots (${activePlots.length})</button>
            <button class="seg-tab ${sub==='harvested'?'active':''}" onclick="SK_APP.setCropsSub('harvested')">Archived (${archivedPlots.length})</button>
            <button class="seg-tab ${sub==='soil'?'active':''}" onclick="SK_APP.setCropsSub('soil')">Soil Logs</button>
            <button class="seg-tab ${sub==='equip'?'active':''}" onclick="SK_APP.setCropsSub('equip')">Equipment &amp; Labor</button>
          </div>
          <button class="btn btn-outline" onclick="window.print()">Export PDF</button>
          <button class="btn btn-amber" onclick="SK_APP.openAddPlotModal()">+ Add Plot / Crop</button>
        </div>
      </div>

      ${sub === "soil" ? `
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Published Digital Soil Health Cards (KVK Davangere)</h3>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Sample ID</th><th>Plot</th><th>pH</th><th>N / P / K (kg/ha)</th><th>Zinc (ppm)</th><th>Status</th><th>Recommendation</th></tr></thead><tbody>
            ${state.soilSamples.map(s=>`<tr><td class="mono">${U.esc(s.code)}</td><td>${U.esc(s.plot)}</td><td>${s.ph??'—'}</td><td>${s.n??'—'} / ${s.p??'—'} / ${s.k??'—'}</td><td>${s.zn??'—'}</td><td>${U.statusPill(s.status)}</td><td>${U.esc(s.rec)}</td></tr>`).join("")}
          </tbody></table></div>
        </div>
      ` : sub === "equip" ? `
        <div class="card">
          <div class="card-head"><h3 class="card-title">Equipment &amp; Labor Log (Auto-synced to Ledger)</h3><button class="btn btn-emerald btn-sm" onclick="SK_APP.openAddEquipModal()">+ Log Hire / Labor</button></div>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Activity</th><th>Plot</th><th>Date</th><th>Cost (₹)</th><th>Status</th></tr></thead><tbody>
            ${state.equipmentLog.map(e=>`<tr><td><strong>${U.esc(e.item)}</strong></td><td>${U.esc(e.plot)}</td><td>${U.esc(e.date)}</td><td><strong>${U.formatINR(e.cost)}</strong></td><td>${U.statusPill(e.status)}</td></tr>`).join("")}
          </tbody></table></div>
          <div style="text-align:right;font-weight:900;color:var(--slate-green);">Subtotal: ${U.formatINR(eqTotal)}</div>
        </div>
      ` : `
        <div class="grid-3">
          ${display.length ? display.map((p, idx) => `
            <div class="card ${idx===0?'hero-card':''}" style="padding:0;overflow:hidden;">
              <div style="padding:14px 16px;background:${idx===0?'#0d2e24':'#f7faf8'};border-bottom:1px solid ${idx===0?'rgba(255,255,255,0.12)':'var(--border-soft)'};color:${idx===0?'#fff':'var(--slate-green)'};font-weight:800;">
                ${U.esc(p.name)} — ${U.esc(p.crop)} ${p.locked?'🔒':''}
              </div>
              <div style="padding:15px 16px;background:#fff;color:var(--ink);">
                <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">
                  <span class="pill ${p.health==='Optimal'||p.health==='Good'?'pill-em':'pill-amber'}">${p.acres} Acres • ${U.esc(p.health)}</span>
                  <span style="font-size:11.5px;color:var(--muted);">Day ${p.day} of ${p.totalDays}</span>
                </div>
                <div style="display:flex;justify-content:space-between;font-size:12px;font-weight:700;margin-bottom:4px;"><span>${U.esc(p.stageLabel)}</span><span>${p.pct}%</span></div>
                ${C.progressBar(p.pct, p.health==='Irrigate Soon'?'#d97706':'#0f7653')}
                <div style="display:flex;gap:5px;flex-wrap:wrap;margin:10px 0;">
                  <span class="pill pill-gray">pH ${p.ph}</span>
                  <span class="pill pill-gray">Moisture ${p.moisture}%</span>
                  <span class="pill pill-gray">${U.esc(p.npk)}</span>
                </div>
                <div style="background:#f5f9f6;border:1px solid var(--border-soft);border-radius:10px;padding:7px 10px;font-size:12px;margin-bottom:10px;">Next task: <strong>${U.esc(p.nextTask)}</strong></div>
                <div style="display:flex;gap:8px;">
                  <button class="btn btn-outline btn-sm" style="flex:1;" onclick="SK_APP.openAddTxModal('${U.esc(p.name + ' ' + p.crop)}')">Log Activity</button>
                  <button class="btn btn-emerald btn-sm" style="flex:1;" ${p.locked?'disabled':''} onclick="SK_APP.advancePlotStage(${p.id})">${p.locked?'Locked':'Update Stage'}</button>
                </div>
              </div>
            </div>`).join("") : `<div class="card"><p class="page-sub">No plots in this view yet.</p></div>`}
        </div>

        <div class="grid-60-40">
          <div class="card">
            <div class="card-head"><h3 class="card-title">Crop Lifecycle Stepper (${U.esc(focus.name)})</h3><span class="pill-demo">Archived = Locked</span></div>
            <div class="stepper">
              ${stages.map((st,i)=>`<div class="step ${i<fIdx?'done':(i===fIdx?'current':(st==='ARCHIVED'?'locked':''))}">${i+1}. ${st}</div>`).join("")}
            </div>
            <div style="display:flex;gap:8px;margin-top:12px;">
              <button class="btn btn-primary btn-sm" ${focus.locked?'disabled':''} onclick="SK_APP.advancePlotStage(${focus.id})">Advance Stage &rarr;</button>
              <button class="btn btn-outline btn-sm" onclick="SK_APP.openAddTxModal('Harvest Sale')">Record Yield (qtl)</button>
            </div>
          </div>
          <div class="card">
            <div class="card-head"><h3 class="card-title">Equipment &amp; Labor Log</h3><button class="btn-link" onclick="SK_APP.openAddEquipModal()">+ Add</button></div>
            ${state.equipmentLog.slice(0,4).map(e=>`<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #edf2ee;font-size:12.5px;"><span>${U.esc(e.item)}</span><strong>${U.formatINR(e.cost)}</strong></div>`).join("")}
            <div style="text-align:right;font-weight:900;color:var(--slate-green);margin-top:8px;">Subtotal: ${U.formatINR(eqTotal)}</div>
          </div>
        </div>
      `}`;
  }

  function renderPastAudit(state) {
    const yr = state._pastYear || "ALL";
    const list = state.pastProblems.filter(p => yr === "ALL" || String(p.year) === yr);
    const totalImpact = state.pastProblems.reduce((s, p) => s + Number(p.impact), 0);
    const totalRec = state.pastProblems.reduce((s, p) => s + Number(p.recovered), 0);
    const resolved = state.pastProblems.filter(p => p.status === "RESOLVED").length;
    const pending = state.pastProblems.length - resolved;
    const selId = state._selectedPastId || (list[0] && list[0].id) || 2;
    const sel = state.pastProblems.find(p => p.id === selId) || state.pastProblems[0];

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Past Problems &amp; Historical Audit</h1>
          <p class="page-sub">Locked bank-ready seasonal logs (2022–2025) with controlled update requests</p>
        </div>
        <div class="header-actions">
          <select class="select" style="width:auto;" onchange="SK_APP.setPastYear(this.value)">
            <option value="ALL" ${yr==='ALL'?'selected':''}>All Years</option>
            <option value="2024" ${yr==='2024'?'selected':''}>2024</option>
            <option value="2023" ${yr==='2023'?'selected':''}>2023</option>
            <option value="2022" ${yr==='2022'?'selected':''}>2022</option>
          </select>
          <button class="btn btn-outline" onclick="SK_APP.exportPastCSV()">Export CSV</button>
          <button class="btn btn-amber" onclick="SK_APP.openBackdatedModal()">+ Log Historical Entry</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card hero"><div class="kpi-label">Financial Impact</div><div class="kpi-value">${U.formatINR(totalImpact)}</div><div class="kpi-foot"><span class="pill pill-mint">Recovered: ${U.formatINR(totalRec)}</span></div></div>
        <div class="kpi-card"><div class="kpi-label">Total Logged Issues</div><div class="kpi-value">${state.pastProblems.length}</div><div class="kpi-foot"><span class="pill pill-gray">2022–2025 Archive</span></div></div>
        <div class="kpi-card"><div class="kpi-label">Resolved</div><div class="kpi-value">${resolved}</div><div class="kpi-foot"><span class="pill pill-em">${Math.round((resolved/Math.max(1,state.pastProblems.length))*100)}% Settled</span></div></div>
        <div class="kpi-card"><div class="kpi-label">Pending Settlement</div><div class="kpi-value">${pending}</div><div class="kpi-foot"><span class="pill pill-amber">Audit Protected</span></div></div>
      </div>

      <div class="grid-60-40">
        <div class="card">
          <div class="card-head"><h3 class="card-title">Locked Historical Problem Records</h3><span class="pill pill-amber">🔒 Direct edits return HTTP 403</span></div>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Season &amp; Crop</th><th>Issue</th><th>Impact</th><th>Recovered</th><th>Status</th></tr></thead><tbody>
            ${list.map(p => `
              <tr class="${sel && sel.id===p.id?'row-active':''}" style="cursor:pointer;" onclick="SK_APP.selectPast(${p.id})">
                <td><strong>🔒 ${U.esc(p.season)} • ${U.esc(p.crop)}</strong></td>
                <td>${U.esc(p.issue)}</td>
                <td>${U.formatINR(p.impact)}</td>
                <td>${U.formatINR(p.recovered)}</td>
                <td>${U.statusPill(p.status)}</td>
              </tr>`).join("")}
          </tbody></table></div>
        </div>
        <div class="card amber-top">
          <h3 class="card-title">Request Past Record Update</h3>
          <p class="card-sub" style="margin-bottom:10px;">Selected: <strong>${U.esc(sel.season)} • ${U.esc(sel.crop)}</strong> (Locked)</p>
          <form onsubmit="SK_APP.submitPastUpdateReq(event, ${sel.id})">
            <div class="field"><label class="label">Update Field</label>
              <select class="select" name="field"><option value="Recovered Amount (₹)">Recovered Amount (₹)</option><option value="Settlement Status">Settlement Status</option></select>
            </div>
            <div class="field-row">
              <div class="field"><label class="label">Locked Old Value</label><input class="input" value="${U.formatINR(sel.recovered)}" readonly style="background:#f3f6f4;" /></div>
              <div class="field"><label class="label">Requested New Value (₹)</label><input class="input" name="newVal" type="number" min="0" value="22000" required /></div>
            </div>
            <div class="field"><label class="label">Reason for Update</label>
              <select class="select" name="reason"><option>Delayed Insurance / PMFBY Payout</option><option>Delayed Mandi Settlement</option><option>Correction w/ Bank Statement</option></select>
            </div>
            <div class="field"><label class="label">Supporting Proof Filename / Upload</label><input class="input" name="proof" value="claim_slip_2024.pdf" /></div>
            <button type="submit" class="btn btn-primary btn-block">🔒 Submit for Admin Review</button>
          </form>
        </div>
      </div>`;
  }

  function renderPresent(state) {
    const items = state.requirements;
    const cntReq = items.filter(r => r.status === "REQUESTED").length;
    const cntProg = items.filter(r => ["IN_REVIEW","PRE_VERIFIED","SCHEDULED","HOLD_INFO"].includes(r.status)).length;
    const cntDone = items.filter(r => ["APPROVED","COMPLETED"].includes(r.status)).length;

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Present Season Requirements</h1>
          <p class="page-sub">Track active inputs, repairs, soil tests &amp; credit synced with block officers • Rabi 2026</p>
        </div>
        <div class="header-actions">
          <span class="pill pill-dark">Total Active: ${items.length}</span>
          <span class="pill pill-amber">Requested: ${cntReq}</span>
          <span class="pill pill-blue">In Review / Scheduled: ${cntProg}</span>
          <span class="pill pill-em">Approved / Done: ${cntDone}</span>
        </div>
      </div>

      <div class="grid-64-36">
        <div class="card">
          <div class="card-head"><h3 class="card-title">Active Input &amp; Support Requests</h3><button class="btn btn-outline btn-sm" onclick="SK_APP.exportReqCSV()">Export CSV</button></div>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Category</th><th>Item Details</th><th>Est. Cost</th><th>Urgency</th><th>Status</th><th>Depot / Action</th></tr></thead><tbody>
            ${items.map(r=>`
              <tr>
                <td><strong>${U.esc(r.category)}</strong><div style="font-size:10.5px;color:var(--muted);">${U.esc(r.code)}</div></td>
                <td>${U.esc(r.title)}</td>
                <td><strong>${U.formatINR(r.est_cost_inr ?? r.cost)}</strong></td>
                <td>${U.statusPill(r.priority)}</td>
                <td>${U.statusPill(r.status)}</td>
                <td style="font-size:11.5px;color:var(--muted);">${U.esc(r.depot || "Officer queue")}</td>
              </tr>`).join("")}
          </tbody></table></div>
        </div>
        <div class="card amber-top">
          <h3 class="card-title">+ Add New Requirement</h3>
          <p class="card-sub" style="margin-bottom:10px;">Syncs straight into Employee Requests Queue</p>
          <form onsubmit="SK_APP.addRequirement(event)">
            <div class="field-row">
              <div class="field"><label class="label">Category</label>
                <select class="select" name="category"><option>Inputs</option><option>Irrigation</option><option>Credit</option><option>Pest Care</option><option>Soil Test</option><option>Seeds</option></select>
              </div>
              <div class="field"><label class="label">Priority</label>
                <select class="select" name="priority"><option value="LOW">Low</option><option value="MEDIUM">Medium</option><option value="HIGH" selected>High</option><option value="URGENT">Urgent</option></select>
              </div>
            </div>
            <div class="field"><label class="label">Item Title *</label><input class="input" name="title" required placeholder="e.g., Urea Fertilizer (6 Bags)" /></div>
            <div class="field-row">
              <div class="field"><label class="label">Quantity</label><input class="input" name="qty" value="6 Bags" /></div>
              <div class="field"><label class="label">Est. Cost (₹) *</label><input class="input" name="cost" type="number" min="1" required value="1620" /></div>
            </div>
            <div class="field"><label class="label">Notes</label><textarea class="textarea" name="notes" rows="2" placeholder="Plot linkage or urgency detail"></textarea></div>
            <button type="submit" class="btn btn-primary btn-block">Submit Request to Officer &rarr;</button>
          </form>
        </div>
      </div>`;
  }

  function renderFuture(state) {
    const budgetParts = [
      { label: "Seeds & Rhizomes", value: 25000, color: "#d97706" },
      { label: "Fertilizer", value: 18000, color: "#0f7653" },
      { label: "Labor", value: 22000, color: "#0f766e" },
      { label: "Irrigation", value: 20000, color: "#0284c7" }
    ];
    const hubs = state.storageHubs;
    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Future Planner — Kharif 2027</h1>
          <p class="page-sub">Soil-matched indicative crop profit forecasts, budget planning &amp; cold storage booking</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-outline" onclick="window.print()">Export Crop Plan (PDF)</button>
          <button class="btn btn-amber" onclick="SK_APP.openAddGoalModal()">+ Add Future Goal</button>
        </div>
      </div>

      <div class="grid-3">
        ${state.futureGoals.slice(0,3).map((g,i)=>`
          <div class="card ${i===0?'hero-card':''}">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
              <span class="pill ${i===0?'pill-mint':'pill-em'}">${g.matchPct||88}% Soil Match</span>
              <span class="pill pill-amber">+${g.forecastPct||12}% Forecast</span>
            </div>
            <h3 class="card-title" style="font-size:18px;margin-bottom:8px;">${i===0?'Best Pick • ':''}${U.esc(g.crop)}</h3>
            <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;font-size:12px;">
              <div><div style="opacity:0.75;">Est. Cost</div><strong style="font-size:15px;">${U.formatINR(g.cost)}</strong></div>
              <div><div style="opacity:0.75;">Est. Profit*</div><strong style="font-size:15px;color:${i===0?'#6ee7b7':'var(--emerald)'};">${U.formatINR(g.profit)}</strong></div>
            </div>
            <div style="margin-top:8px;font-size:11px;opacity:0.75;">${g.acres} Acres • ${U.esc(g.season)} • *Indicative estimate</div>
          </div>`).join("")}
      </div>

      <div class="grid-60-40">
        <div>
          <div class="card" style="margin-bottom:16px;">
            <div class="card-head"><h3 class="card-title">Turmeric Budget Breakdown (₹85,000)</h3></div>
            ${C.stackedBar(budgetParts)}
          </div>
          <div class="card">
            <h3 class="card-title" style="margin-bottom:8px;">3-Year Crop Rotation Schedule</h3>
            <div class="stepper">
              <div class="step done">2025<br/><strong>Paddy</strong></div>
              <div class="step current">2026<br/><strong>Maize / Legume</strong></div>
              <div class="step locked">2027<br/><strong>Turmeric [Planned]</strong></div>
            </div>
          </div>
        </div>
        <div class="card amber-top">
          <h3 class="card-title">Cold Storage Slot Booking</h3>
          <p class="card-sub" style="margin-bottom:10px;">Reserve post-harvest storage to prevent distress sales</p>
          <form onsubmit="SK_APP.bookStorage(event)">
            <div class="field"><label class="label">Facility</label>
              <select class="select" name="hubId">${hubs.map(h=>`<option value="${h.id}">${U.esc(h.name)} (${h.total-h.booked} qtl free)</option>`).join("")}</select>
            </div>
            <div class="field-row">
              <div class="field"><label class="label">Quantity (qtl)</label><input class="input" name="qtl" type="number" min="5" max="500" value="50" required /></div>
              <div class="field"><label class="label">Duration</label><select class="select" name="months"><option value="1">1 Month</option><option value="4" selected>4 Months</option></select></div>
            </div>
            <div style="background:#e6f4ee;border:1px solid #86efac;border-radius:10px;padding:8px 10px;font-size:12px;margin-bottom:10px;color:#065f46;">
              <strong>Early-Booking 15% Off</strong> • Est. fee calculated automatically at booking
            </div>
            <button type="submit" class="btn btn-primary btn-block">Reserve Cold Storage Slot</button>
          </form>
          ${state.storageBookings.length ? `<div style="margin-top:12px;font-size:12px;"><strong>Your Bookings:</strong>${state.storageBookings.map(b=>`<div style="padding:4px 0;border-bottom:1px solid #edf2ee;">${U.esc(b.hub)} — ${b.qtl} qtl • ${U.formatINR(b.fee)}</div>`).join("")}</div>`:""}
        </div>
      </div>`;
  }

  function renderLedger(state) {
    const f = state._ledgerFilter || "ALL";
    const L = calcLedgerTotals(state);
    const list = state.transactions.filter(t => f === "ALL" || (f === "PENDING" ? t.status === "PAYMENT_PENDING" : t.type === f));
    const cats = {};
    state.transactions.filter(t => t.type === "EXPENSE").forEach(t => { cats[t.category] = (cats[t.category] || 0) + Number(t.amount); });
    const palette = ["#0d2e24", "#d97706", "#0f7653", "#84cc16", "#0284c7", "#6366f1"];
    const donutSegs = Object.entries(cats).map(([k, v], i) => ({ label: k, value: v, color: palette[i % palette.length], extra: U.formatINR(v) }));

    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Multi-Year Financial Ledger</h1>
          <p class="page-sub">Bank-ready accounts for KCC &amp; loan verification (2022–2026) • ${L.acres.toFixed(1)} Acres</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-outline" onclick="SK_APP.exportLedgerCSV()">Export Excel / CSV</button>
          <button class="btn btn-outline" onclick="window.print()">Bank PDF</button>
          <button class="btn btn-amber" onclick="SK_APP.openAddTxModal()">+ Add Transaction</button>
        </div>
      </div>

      <div class="kpi-grid">
        <div class="kpi-card hero"><div class="kpi-label">Net Profit</div><div class="kpi-value">${U.formatINR(L.profit)}</div><div class="kpi-foot"><span class="pill pill-mint">${L.margin}% Margin</span></div></div>
        <div class="kpi-card"><div class="kpi-label">Total Revenue</div><div class="kpi-value">${U.formatINR(L.rev)}</div><div class="kpi-foot"><span class="pill pill-em">+14.2% YoY</span></div></div>
        <div class="kpi-card"><div class="kpi-label">Total Expenses</div><div class="kpi-value">${U.formatINR(L.exp)}</div><div class="kpi-foot"><span class="pill pill-em">-4.8% vs budget</span></div></div>
        <div class="kpi-card"><div class="kpi-label">Avg. Cost / Acre</div><div class="kpi-value">${U.formatINR(L.acres > 0 ? L.exp / L.acres : 0)}</div><div class="kpi-foot"><span class="pill pill-gray">${L.acres.toFixed(1)} Ac</span></div></div>
      </div>

      <div class="grid-60-40">
        <div class="card"><h3 class="card-title" style="margin-bottom:8px;">Monthly Cash Flow (Jul–Dec)</h3>
          ${C.groupedBarsWithLine(["Jul","Aug","Sep","Oct","Nov","Dec"], [115000,132000,158000,138000,164000,185000], [68000,76000,85000,79000,88000,96000], null, ["Income","Expense"], ["#0d2e24","#d97706"])}
        </div>
        <div class="card"><h3 class="card-title" style="margin-bottom:10px;">Expense Breakdown</h3>
          ${C.donut(donutSegs, U.formatINR(L.exp), "Total")}
        </div>
      </div>

      <div class="card">
        <div class="card-head">
          <h3 class="card-title">Itemized Transactions (${list.length})</h3>
          <div class="seg-tabs">
            ${["ALL","EXPENSE","REVENUE","PENDING"].map(k=>`<button class="seg-tab ${f===k?'active':''}" onclick="SK_APP.setLedgerFilter('${k}')">${k}</button>`).join("")}
          </div>
        </div>
        <div class="table-wrap"><table class="tbl"><thead><tr><th>Date</th><th>Plot / Crop</th><th>Category</th><th>Description</th><th>Amount (₹)</th><th>Status</th></tr></thead><tbody>
          ${list.map(t=>`<tr><td>${U.esc(t.date)}</td><td>${U.esc(t.plot)}</td><td>${U.esc(t.category)}</td><td>${U.esc(t.desc)}</td><td style="font-weight:800;color:${t.type==='REVENUE'?'var(--emerald)':'#b91c1c'};">${t.type==='REVENUE'?'+':'-'}${U.formatINR(t.amount)}</td><td>${U.statusPill(t.status)}</td></tr>`).join("")}
        </tbody></table></div>
      </div>`;
  }

  function renderMandi(state) {
    const comm = state._mandiCrop || "ALL";
    const rows = state.mandiRates.filter(m => comm === "ALL" || m.commodity.toLowerCase() === comm.toLowerCase());
    const totalArr = state.mandiRates.reduce((s, m) => s + Number(m.arrivals), 0);
    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">APMC &amp; e-NAM Market Trends</h1>
          <p class="page-sub">Source: <span class="pill-demo">DEMO / ADMIN-SYNCED • Dec 20, 2026</span> • Freight-adjusted net realization</p>
        </div>
        <div class="header-actions">
          <button class="btn btn-outline" onclick="SK_APP.exportMandiCSV()">Download CSV</button>
          <button class="btn btn-amber" onclick="SK_APP.openPriceAlertModal()">🔔 Set Price Alert</button>
        </div>
      </div>

      <div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:14px;">
        ${["ALL","Maize","Paddy","Cotton","Onion","Turmeric"].map(c=>`<button class="seg-tab ${comm===c?'active':''}" onclick="SK_APP.setMandiCrop('${c}')">${c}</button>`).join("")}
      </div>

      <div class="kpi-grid">
        <div class="kpi-card hero"><div class="kpi-label">Top Gainer • Turmeric</div><div class="kpi-value">₹11,200/qtl</div><div class="kpi-foot"><span class="pill pill-mint">+8.6% High Demand</span></div></div>
        <div class="kpi-card"><div class="kpi-label">Total Arrivals Today</div><div class="kpi-value">${totalArr.toLocaleString("en-IN")} qtl</div><div class="kpi-foot"><span class="pill pill-em">${state.mandiRates.length} Active Entries</span></div></div>
        <div class="kpi-card"><div class="kpi-label">Paddy vs MSP</div><div class="kpi-value">₹2,650</div><div class="kpi-foot"><span class="pill pill-em">+₹350 above MSP ₹2,300</span></div></div>
        <div class="kpi-card"><div class="kpi-label">Active Price Alerts</div><div class="kpi-value">${state.priceAlerts.length}</div><div class="kpi-foot"><span class="pill pill-amber">SMS / App Ready</span></div></div>
      </div>

      <div class="grid-60-40">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">APMC Mandi Rates Table (₹/qtl)</h3>
          <div class="table-wrap"><table class="tbl"><thead><tr><th>Mandi / Yard</th><th>Commodity</th><th>Arrivals</th><th>Min–Max</th><th>Modal</th><th>Trend</th><th>Net After Freight</th></tr></thead><tbody>
            ${rows.map(m=>`<tr><td><strong>${U.esc(m.yard)}</strong><div style="font-size:10.5px;color:var(--muted);">${m.distKm} km • ₹${m.freight}/qtl</div></td><td>${U.esc(m.commodity)} (${U.esc(m.variety)})</td><td>${m.arrivals} qtl</td><td>₹${m.min}–₹${m.max}</td><td><strong>${U.formatINR(m.modal)}</strong></td><td><span class="pill ${m.trend>=0?'pill-em':'pill-red'}">${m.trend>=0?'+':''}${m.trend}%</span></td><td><strong>${U.formatINR(m.modal - m.freight)}</strong></td></tr>`).join("")}
          </tbody></table></div>
        </div>
        <div>
          <div class="card" style="margin-bottom:16px;">
            <h3 class="card-title" style="margin-bottom:8px;">30-Day Maize Trend vs Govt. MSP</h3>
            ${C.lineWithMsp(["Day 1","Day 6","Day 12","Day 18","Day 24","Day 30"], [2140,2190,2260,2235,2340,2480], 2225, "qtl")}
          </div>
          <div class="card">
            <h3 class="card-title" style="margin-bottom:6px;">Your Price Alerts</h3>
            ${state.priceAlerts.map(a=>`<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid #edf2ee;font-size:12px;"><span><strong>${U.esc(a.commodity)}</strong> @ ${U.esc(a.mandi)}</span><span class="pill pill-em">${a.direction} ${U.formatINR(a.target)}</span></div>`).join("")}
          </div>
        </div>
      </div>`;
  }

  function renderSchemes(state) {
    const season = state._guideSeason || "Rabi";
    const tkt = state.tickets[0];
    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Schemes, Crop Guidance &amp; Expert Help</h1>
          <p class="page-sub">PM-KISAN, PMFBY, KCC status, sowing calendars, IPM alerts &amp; live agronomist ticket chat</p>
        </div>
        <div class="header-actions">
          <div class="seg-tabs">
            ${["Kharif","Rabi","Zaid"].map(s=>`<button class="seg-tab ${season===s?'active':''}" onclick="SK_APP.setGuideSeason('${s}')">${s}</button>`).join("")}
          </div>
          <button class="btn btn-amber" onclick="SK_U.toast('Pre-filled scheme application draft created using AgriStack KYC.')">+ Apply for Scheme</button>
        </div>
      </div>

      <div class="grid-3">
        <div class="card hero-card">
          <div class="pill pill-mint" style="margin-bottom:8px;">PM-KISAN Samman Nidhi</div>
          <div class="kpi-value" style="font-size:22px;">₹2,000 Credited</div>
          <div style="font-size:12px;color:#cde3d8;">19th Installment (Demo) • Next: Mar 2027</div>
        </div>
        <div class="card">
          <div class="pill pill-amber" style="margin-bottom:8px;">PMFBY Crop Insurance</div>
          <div class="kpi-value" style="font-size:22px;">1 Claim In Review</div>
          <div style="font-size:12px;color:var(--muted);">2 Active Policies • Sum Insured ₹1,40,000</div>
        </div>
        <div class="card">
          <div class="pill pill-em" style="margin-bottom:8px;">KCC Credit &amp; Subsidies</div>
          <div class="kpi-value" style="font-size:22px;">Limit ₹3,00,000</div>
          <div style="font-size:12px;color:var(--muted);">Renewal Feb 2027 • Drip Subsidy 55% Open</div>
        </div>
      </div>

      <div class="grid-60-40">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">${season} Sowing &amp; Crop Care Timeline</h3>
          <div class="stepper">
            <div class="step done">1. Sowing<br/>Done</div>
            <div class="step current">2. Vegetative<br/>Active</div>
            <div class="step">3. Flowering<br/>Upcoming</div>
            <div class="step">4. Grain Fill<br/>Upcoming</div>
            <div class="step">5. Harvest<br/>Upcoming</div>
          </div>
          <div style="margin-top:12px;display:grid;gap:8px;">
            <div style="background:#fee2e2;border:1px solid #fca5a5;border-radius:10px;padding:9px 12px;font-size:12px;color:#991b1b;"><strong>High Risk • Fall Armyworm in Maize:</strong> Install pheromone traps or apply neem/emamectin spray on leaf whorls.</div>
            <div style="background:#fef3c7;border:1px solid #fcd34d;border-radius:10px;padding:9px 12px;font-size:12px;color:#92400e;"><strong>Medium Risk • Wilt in Chickpea:</strong> Maintain drainage and apply Trichoderma viride.</div>
          </div>
          <div style="margin-top:12px;font-size:12px;color:var(--muted);"><strong>KVK Davangere Soil Lab:</strong> APMC Yard • Helpline 1800-425-1122 (Verify official line in production)</div>
        </div>
        <div class="card">
          <div class="card-head"><h3 class="card-title">Ask an Agronomist — Dr. S. Patil</h3><span class="pill pill-em">${U.esc(tkt.code)}</span></div>
          <div style="max-height:200px;overflow-y:auto;margin-bottom:10px;">
            ${tkt.messages.map(m=>`<div class="chat-bubble ${m.from==='farmer'?'chat-out':'chat-in'}">${m.translated?'<div style="font-size:10px;color:#0f7653;font-weight:700;margin-bottom:2px;">Translated from Kannada</div>':''}${U.esc(m.text)}<div style="font-size:10px;color:var(--muted);margin-top:3px;">${U.esc(m.time)}</div></div>`).join("")}
          </div>
          <form onsubmit="SK_APP.sendFarmerChat(event)" style="display:flex;gap:8px;">
            <input class="input" name="msg" required placeholder="Type query in EN / ಕನ್ನಡ / हिन्दी..." />
            <button type="submit" class="btn btn-emerald">Send</button>
          </form>
        </div>
      </div>`;
  }

  function renderProfile(state) {
    const u = state.users.find(x => x.code === state.session.code) || state.users[5];
    const eff2fa = w.SK_STORE.effective2fa(u);
    return `
      <div class="page-header">
        <div>
          <h1 class="page-title">Farmer Profile, KYC &amp; Settings</h1>
          <p class="page-sub">Manage AgriStack verification, language, units, alerts &amp; encrypted offline backup</p>
        </div>
        <button class="btn btn-outline-red" onclick="SK_APP.logout()">Sign Out</button>
      </div>
      <div class="grid-40-60">
        <div>
          <div class="card hero-card" style="margin-bottom:16px;">
            <div style="display:flex;gap:12px;align-items:center;margin-bottom:12px;">
              <div class="avatar-circle" style="width:48px;height:48px;font-size:18px;border:2px solid #c9a227;">VN</div>
              <div><div style="font-size:18px;font-weight:900;">${U.esc(u.name)}</div><div style="font-size:12px;color:#c8e3d6;">${U.esc(u.code)} • ${U.statusPill(u.kyc || "VERIFIED")}</div></div>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;font-size:11.5px;">
              <span class="pill pill-mint">${U.esc(u.block || "Davangere")}</span>
              <span class="pill pill-mint">${u.acres || 12.5} Acres • ${state.plots.length} Plots</span>
              <span class="pill pill-mint">SBI DBT ${U.maskLast4(u.bankLast4 || "4821")}</span>
            </div>
          </div>
          <div class="card">
            <h3 class="card-title" style="margin-bottom:10px;">Account Security</h3>
            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;border-bottom:1px solid #edf2ee;">
              <div><strong>2FA Login (OTP / TOTP)</strong><div style="font-size:11px;color:var(--muted);">Effective: ${eff2fa?'Enabled':'Disabled'} (managed by policy / Admin)</div></div>
              <span class="pill ${eff2fa?'pill-em':'pill-gray'}">${eff2fa?'ON':'OFF'}</span>
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;padding:8px 0;">
              <div><strong>Aadhaar e-KYC</strong><div style="font-size:11px;color:var(--muted);">${U.maskLast4(u.aadhaarLast4 || "8921")}</div></div>
              <span class="pill pill-em">Masked</span>
            </div>
          </div>
        </div>
        <div>
          <div class="card" style="margin-bottom:16px;">
            <h3 class="card-title" style="margin-bottom:10px;">Language &amp; Standardized Units</h3>
            <div style="display:flex;gap:8px;margin-bottom:12px;">
              ${[["en","English"],["kn","ಕನ್ನಡ"],["hi","हिन्दी"]].map(([k,lbl])=>`<button class="btn ${state.lang===k?'btn-primary':'btn-outline'}" onclick="SK_APP.setLang('${k}')">${lbl}</button>`).join("")}
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;"><span class="pill pill-em">₹ Indian Rupee</span><span class="pill pill-em">Quintals (qtl)</span><span class="pill pill-em">Acres (Ac)</span></div>
          </div>
          <div class="card">
            <h3 class="card-title" style="margin-bottom:8px;">Offline Sync &amp; Farm Data Backup</h3>
            <p class="card-sub" style="margin-bottom:10px;">Last synced: ${U.esc(state.session.lastSync)} • All farmer data stored locally &amp; encrypted on server</p>
            <button class="btn btn-primary btn-block" onclick="SK_APP.exportFullBackupJSON()">Download All Farm Data (JSON / Backup)</button>
          </div>
        </div>
      </div>`;
  }

  w.SK_VIEWS_FARMER = {
    "/login": renderFarmerLogin,
    "/register": renderFarmerRegister,
    "/farmer/dashboard": renderDashboard,
    "/farmer/crops": renderCrops,
    "/farmer/past-audit": renderPastAudit,
    "/farmer/present": renderPresent,
    "/farmer/future": renderFuture,
    "/farmer/ledger": renderLedger,
    "/farmer/mandi": renderMandi,
    "/farmer/schemes": renderSchemes,
    "/farmer/profile": renderProfile
  };
})(window);
