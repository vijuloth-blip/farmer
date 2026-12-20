(function (w) {
  const U = w.SK_U, S = w.SK_STORE;

  const FARMER_TABS = [
    ["/farmer/dashboard", "nav_dashboard"],
    ["/farmer/crops", "nav_crops"],
    ["/farmer/past-audit", "nav_past_audit"],
    ["/farmer/present", "nav_present"],
    ["/farmer/future", "nav_future"],
    ["/farmer/ledger", "nav_ledger"],
    ["/farmer/mandi", "nav_mandi"],
    ["/farmer/schemes", "nav_schemes"]
  ];

  const EMPLOYEE_TABS = [
    ["/employee/dashboard", "nav_dashboard"],
    ["/employee/farmers", "nav_farmers"],
    ["/employee/inspections", "nav_inspections"],
    ["/employee/requests", "nav_requests"],
    ["/employee/tickets", "nav_tickets"],
    ["/employee/mandi-entry", "nav_mandi_entry"],
    ["/employee/soil-labs", "nav_soil_labs"],
    ["/employee/reports", "nav_reports"]
  ];

  const ADMIN_TABS = [
    ["/admin/dashboard", "nav_dashboard"],
    ["/admin/farmers", "nav_farmers"],
    ["/admin/past-audits", "nav_past_audits"],
    ["/admin/requirements", "nav_req_queue"],
    ["/admin/future-plan", "nav_future_plan"],
    ["/admin/market", "nav_market"],
    ["/admin/reports", "nav_reports"],
    ["/admin/roles-logs", "nav_roles_logs"],
    ["/admin/security", "nav_security"]
  ];

  function renderLangToggle() {
    const l = S.state.lang;
    return `<div class="lang-toggle" role="group" aria-label="Language">
      <button type="button" class="lang-btn ${l==='en'?'active':''}" onclick="SK_APP.setLang('en')">EN</button>
      <button type="button" class="lang-btn ${l==='kn'?'active':''}" onclick="SK_APP.setLang('kn')">ಕನ್ನಡ</button>
      <button type="button" class="lang-btn ${l==='hi'?'active':''}" onclick="SK_APP.setLang('hi')">हिन्दी</button>
    </div>`;
  }

  function renderTopBar(route) {
    const isAdmin = route.startsWith("/admin/");
    const isEmp = route.startsWith("/employee/");
    const tabs = isAdmin ? ADMIN_TABS : (isEmp ? EMPLOYEE_TABS : FARMER_TABS);
    const subKey = isAdmin ? "portal_admin" : (isEmp ? "portal_employee" : "portal_farmer");
    const profRoute = isAdmin ? "/admin/settings" : (isEmp ? "/employee/profile" : "/farmer/profile");
    const initials = S.state.session.name.split(" ").map(x => x[0]).join("").slice(0, 2).toUpperCase();
    const roleShort = isAdmin ? (S.state.session.role === "SUPER_ADMIN" ? "Super Admin" : "District Admin") : (isEmp ? "Field Officer" : S.state.session.code);

    return `
      <div class="topbar-wrap no-print">
        <header class="topbar">
          <div class="brand-group" onclick="SK_APP.go('${tabs[0][0]}')">
            <div class="brand-badge">${U.logoSvg(isAdmin)}</div>
            <div>
              <div class="brand-title">SMART KRISHI</div>
              <div class="brand-sub">${U.esc(U.t("brand_kn"))} • ${U.esc(U.t(subKey))}</div>
            </div>
          </div>
          <nav class="nav-pill-track" aria-label="Primary Navigation">
            ${tabs.map(([r, k]) => `<button type="button" class="nav-pill ${route===r?'active':''} ${r==='/admin/security'?'sec-tab':''}" onclick="SK_APP.go('${r}')">${U.esc(U.t(k))}</button>`).join("")}
          </nav>
          <div class="topbar-right">
            ${renderLangToggle()}
            ${!isAdmin && !isEmp ? `<span class="weather-pill">☀ Davangere 29°C</span>` : ""}
            <button type="button" class="icon-btn" title="Notifications" onclick="SK_APP.openNotifs()">🔔<span class="notif-dot"></span></button>
            <button type="button" class="avatar-chip ${route===profRoute?'active':''}" onclick="SK_APP.go('${profRoute}')">
              <span class="avatar-circle">${U.esc(initials)}</span>
              <span>
                <div class="avatar-name">${U.esc(S.state.session.name)}</div>
                <div class="avatar-role">${U.esc(roleShort)}</div>
              </span>
            </button>
          </div>
        </header>
      </div>`;
  }

  function renderMobileNav(route) {
    if (!route.startsWith("/farmer/")) return "";
    const items = [
      ["/farmer/dashboard", "⌂", "mob_home"],
      ["/farmer/crops", "🌱", "mob_crops"],
      ["/farmer/ledger", "₹", "mob_expenses"],
      ["/farmer/mandi", "📈", "mob_market"],
      ["/farmer/profile", "👤", "mob_profile"]
    ];
    return `<nav class="mobile-nav farmer-only no-print" aria-label="Mobile Navigation">
      ${items.map(([r, ic, k]) => `<button class="mob-btn ${route===r?'active':''}" onclick="SK_APP.go('${r}')"><span style="font-size:15px;">${ic}</span><span>${U.esc(U.t(k))}</span></button>`).join("")}
    </nav>`;
  }

  function render() {
    const app = document.getElementById("app");
    const route = S.state.route || "/login";
    const isAuth = ["/login", "/register", "/employee/login", "/admin/login"].includes(route);
    document.body.classList.toggle("has-mob-nav", route.startsWith("/farmer/"));

    const viewFn = w.SK_VIEWS_FARMER[route] || w.SK_VIEWS_EMPLOYEE[route] || w.SK_VIEWS_ADMIN[route];
    const body = viewFn ? viewFn(S.state) : w.SK_VIEWS_FARMER["/login"](S.state);

    if (isAuth) {
      app.innerHTML = body;
    } else {
      app.innerHTML = `${renderTopBar(route)}<main class="container">${body}</main>
        <div class="footer-disclaimer no-print">SMART KRISHI (ಸ್ಮಾರ್ಟ್ ಕೃಷಿ) • Units: INR (₹), Quintals (qtl), Acres (Ac) • <button class="btn-link" onclick="SK_APP.resetDemoData()">Reset Demo State</button></div>
        ${renderMobileNav(route)}`;
    }
    bindOtpAutoAdvance();
  }

  function bindOtpAutoAdvance() {
    document.querySelectorAll(".otp-row").forEach(row => {
      const inputs = Array.from(row.querySelectorAll(".otp-box"));
      inputs.forEach((inp, i) => {
        inp.oninput = () => { if (inp.value && inputs[i + 1]) inputs[i + 1].focus(); };
        inp.onkeydown = (e) => { if (e.key === "Backspace" && !inp.value && inputs[i - 1]) inputs[i - 1].focus(); };
      });
    });
  }

  function go(route) {
    S.state.route = route;
    S.save();
    render();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function setLang(lang) {
    S.state.lang = lang;
    S.save();
    render();
    U.toast(`Language switched to ${lang === "kn" ? "ಕನ್ನಡ" : (lang === "hi" ? "हिन्दी" : "English")}`);
  }

  function logout() {
    const dest = S.state.route.startsWith("/admin") ? "/admin/login" : (S.state.route.startsWith("/employee") ? "/employee/login" : "/login");
    U.toast("Signed out securely.");
    go(dest);
  }

  function registerFarmer(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const code = "SK-KA-2026-" + (Math.floor(Math.random() * 800) + 100);
    S.state.users.push({
      id: Date.now(), code, name: fd.get("name"), role: "FARMER", roleLabel: "Farmer",
      block: fd.get("district"), village: fd.get("village"), acres: Number(fd.get("acres")),
      crops: "Pending Survey", kyc: "PENDING_SCAN", status: "Pending", is2faOverride: null,
      bankLast4: "0000", aadhaarLast4: "0000", ledgerNet: 0, forcePwdChange: false, tokenVersion: 1
    });
    S.addAudit("FARMER_REGISTER", code, fd.get("name"), "Self-registered; KYC queued");
    S.save();
    U.toast(`Account ${code} created! Queued for Employee KYC verification.`);
    go("/login");
  }

  function openNotifs() {
    U.openModal("Alerts & Notifications", `
      <div style="display:grid;gap:8px;font-size:12.5px;">
        <div style="padding:9px;background:#fffbeb;border-radius:10px;"><strong>FAW Pest Advisory (ADV-208):</strong> Early feeding in Davangere maize plots.</div>
        <div style="padding:9px;background:#e6f4ee;border-radius:10px;"><strong>AUD-409 Pre-Verified:</strong> Ready for District Admin unlock (₹0 &rarr; ₹22,000).</div>
        <div style="padding:9px;background:#dbeafe;border-radius:10px;"><strong>Soil Card SL-2041:</strong> Low Nitrogen &amp; Zinc alert published.</div>
      </div>`);
  }

  // ---- Farmer Actions ----
  function toggleTask(id) {
    const t = S.state.tasks.find(x => x.id === id);
    if (t) { t.done = !t.done; S.save(); render(); }
  }

  function openAddTxModal(prefillPlot) {
    U.openModal("+ Log Expense / Revenue", `
      <form onsubmit="SK_APP.saveTx(event)">
        <div class="field-row">
          <div class="field"><label class="label">Type</label><select class="select" name="type"><option value="EXPENSE">Expense</option><option value="REVENUE">Revenue</option></select></div>
          <div class="field"><label class="label">Category</label><select class="select" name="category"><option>Fertilizer</option><option>Seeds</option><option>Labor</option><option>Machinery</option><option>Irrigation/Fuel</option><option>Harvest Sale</option><option>Subsidy</option></select></div>
        </div>
        <div class="field-row">
          <div class="field"><label class="label">Plot / Crop</label><input class="input" name="plot" value="${U.esc(prefillPlot || 'Field 1 Paddy')}" required /></div>
          <div class="field"><label class="label">Amount (₹) *</label><input class="input" name="amount" type="number" min="1" required /></div>
        </div>
        <div class="field"><label class="label">Description *</label><input class="input" name="desc" required placeholder="e.g., DAP 4 bags from PACS" /></div>
        <button type="submit" class="btn btn-emerald btn-block">Save to Multi-Year Ledger</button>
      </form>`);
  }

  function saveTx(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    S.state.transactions.unshift({
      id: Date.now(), date: U.nowIST().slice(0, 10), plot: fd.get("plot"),
      type: fd.get("type"), category: fd.get("category"), desc: fd.get("desc"),
      amount: Number(fd.get("amount")), status: fd.get("type") === "REVENUE" ? "SETTLED" : "PAID"
    });
    S.save(); U.closeModal(); render(); U.toast("Transaction saved to ₹ ledger.");
  }

  function openAddPlotModal() {
    U.openModal("+ Add New Plot / Crop", `
      <form onsubmit="SK_APP.savePlot(event)">
        <div class="field-row">
          <div class="field"><label class="label">Plot Name</label><input class="input" name="name" placeholder="Field 4" required /></div>
          <div class="field"><label class="label">Acres</label><input class="input" name="acres" type="number" step="0.1" min="0.1" value="2.0" required /></div>
        </div>
        <div class="field-row">
          <div class="field"><label class="label">Crop</label><input class="input" name="crop" placeholder="Turmeric" required /></div>
          <div class="field"><label class="label">Variety</label><input class="input" name="variety" value="IISR Pragati" /></div>
        </div>
        <button type="submit" class="btn btn-emerald btn-block">Create Plot</button>
      </form>`);
  }

  function savePlot(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    S.state.plots.push({
      id: Date.now(), name: fd.get("name"), crop: fd.get("crop"), variety: fd.get("variety"),
      acres: Number(fd.get("acres")), stage: "SOWN", stageLabel: "Sown", day: 1, totalDays: 120,
      pct: 5, health: "Good", ph: 6.5, moisture: 58, npk: "Pending Lab", nextTask: "Schedule soil test", locked: false
    });
    S.save(); U.closeModal(); render(); U.toast("Plot added!");
  }

  function advancePlotStage(id) {
    const stages = ["PLANNED", "SOWN", "GROWING", "HARVESTED", "SOLD", "ARCHIVED"];
    const p = S.state.plots.find(x => x.id === id);
    if (!p || p.locked) return;
    const next = Math.min(stages.length - 1, stages.indexOf(p.stage) + 1);
    p.stage = stages[next]; p.stageLabel = p.stage; p.pct = Math.min(100, Math.round(((next + 1) / stages.length) * 100));
    if (p.stage === "ARCHIVED") { p.locked = true; U.toast(`${p.name} archived and LOCKED for bank audit.`); }
    else U.toast(`${p.name} advanced to ${p.stage}`);
    S.save(); render();
  }

  function openAddEquipModal() {
    U.openModal("+ Log Equipment / Labor", `
      <form onsubmit="SK_APP.saveEquip(event)">
        <div class="field"><label class="label">Activity</label><input class="input" name="item" required placeholder="Harvester Hire" /></div>
        <div class="field-row">
          <div class="field"><label class="label">Plot</label><input class="input" name="plot" value="Field 1 Paddy" /></div>
          <div class="field"><label class="label">Cost (₹)</label><input class="input" name="cost" type="number" min="1" required /></div>
        </div>
        <button type="submit" class="btn btn-emerald btn-block">Save &amp; Sync to Ledger</button>
      </form>`);
  }

  function saveEquip(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const cost = Number(fd.get("cost"));
    S.state.equipmentLog.unshift({ id: Date.now(), item: fd.get("item"), plot: fd.get("plot"), cost, status: "PAID", date: U.nowIST().slice(0,10) });
    S.state.transactions.unshift({ id: Date.now()+1, date: U.nowIST().slice(0,10), plot: fd.get("plot"), type: "EXPENSE", category: "Machinery", desc: fd.get("item"), amount: cost, status: "PAID" });
    S.save(); U.closeModal(); render(); U.toast("Equipment cost logged & synced to ₹ Ledger.");
  }

  function openBackdatedModal() {
    U.openModal("+ Log Historical Entry (2021–2025)", `
      <form onsubmit="SK_APP.saveBackdated(event)">
        <div class="field-row">
          <div class="field"><label class="label">Season</label><input class="input" name="season" value="Kharif 2023" required /></div>
          <div class="field"><label class="label">Crop</label><input class="input" name="crop" value="Groundnut" required /></div>
        </div>
        <div class="field"><label class="label">Problem / Event</label><input class="input" name="issue" required placeholder="Monsoon deficit" /></div>
        <div class="field-row">
          <div class="field"><label class="label">Financial Impact (₹)</label><input class="input" name="impact" type="number" required value="28000" /></div>
          <div class="field"><label class="label">Recovered (₹)</label><input class="input" name="recovered" type="number" value="0" /></div>
        </div>
        <button type="submit" class="btn btn-primary btn-block">Save Historical Entry (Locked)</button>
      </form>`);
  }

  function saveBackdated(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const yrMatch = String(fd.get("season")).match(/\d{4}/);
    S.state.pastProblems.unshift({
      id: Date.now(), season: fd.get("season"), year: yrMatch ? Number(yrMatch[0]) : 2023,
      crop: fd.get("crop"), farmer: S.state.session.name, type: "Historical Entry",
      issue: fd.get("issue"), impact: Number(fd.get("impact")), recovered: Number(fd.get("recovered")),
      status: "PENDING_SETTLEMENT", locked: true
    });
    S.save(); U.closeModal(); render(); U.toast("Backdated entry added & locked for audit integrity.");
  }

  function submitPastUpdateReq(e, problemId) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const pp = S.state.pastProblems.find(x => x.id === problemId);
    const code = "AUD-" + (Math.floor(Math.random() * 500) + 410);
    S.state.auditRequests.unshift({
      id: Date.now(), code, farmer: S.state.session.name, farmerCode: S.state.session.code,
      problemId, season: `${pp.season} • ${pp.crop}`, field: fd.get("field"),
      oldVal: U.formatINR(pp.recovered), newVal: U.formatINR(fd.get("newVal")), newNum: Number(fd.get("newVal")),
      reason: fd.get("reason"), proof: fd.get("proof"), preVerifiedBy: "Pending Officer", status: "PENDING_REVIEW", note: "", version: 1
    });
    S.addAudit("REQUEST_UNLOCK", code, `${U.formatINR(pp.recovered)} → ${U.formatINR(fd.get("newVal"))}`, fd.get("reason"));
    U.toast(`Update request ${code} submitted to Officer & Admin audit queue.`);
    render();
  }

  function addRequirement(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const code = "REQ-" + (Math.floor(Math.random() * 800) + 200);
    S.state.requirements.unshift({
      id: Date.now(), code, farmer: S.state.session.name, farmerCode: S.state.session.code,
      village: "Malebennur", category: fd.get("category"), title: fd.get("title"),
      qty: fd.get("qty"), cost: Number(fd.get("cost")), priority: fd.get("priority"),
      status: "REQUESTED", depot: "Assigned to Block Officer", notes: fd.get("notes")
    });
    S.save(); e.target.reset(); render(); U.toast(`${code} submitted to Officer Requests Queue.`);
  }

  function openAddGoalModal() {
    U.openModal("+ Add Future Goal (Kharif 2027)", `
      <form onsubmit="SK_APP.saveGoal(event)">
        <div class="field-row">
          <div class="field"><label class="label">Crop</label><input class="input" name="crop" value="Turmeric (Haldi)" required /></div>
          <div class="field"><label class="label">Acres</label><input class="input" name="acres" type="number" step="0.5" value="2.0" required /></div>
        </div>
        <div class="field-row">
          <div class="field"><label class="label">Est. Cost (₹)</label><input class="input" name="cost" type="number" value="65000" required /></div>
          <div class="field"><label class="label">Est. Profit (₹)</label><input class="input" name="profit" type="number" value="180000" required /></div>
        </div>
        <button type="submit" class="btn btn-emerald btn-block">Save Goal (Aggregates to Admin)</button>
      </form>`);
  }

  function saveGoal(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    S.state.futureGoals.push({
      id: Date.now(), farmer: S.state.session.name, crop: fd.get("crop"), acres: Number(fd.get("acres")),
      seedQtl: 6, fertBags: 6, cost: Number(fd.get("cost")), profit: Number(fd.get("profit")), forecastPct: 14, matchPct: 86, season: "Kharif 2027"
    });
    S.save(); U.closeModal(); render(); U.toast("Future goal saved & aggregated to Admin Future Plan!");
  }

  function bookStorage(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const hub = S.state.storageHubs.find(h => h.id === Number(fd.get("hubId")));
    const qtl = Number(fd.get("qtl"));
    if (hub.booked + qtl > hub.total) return U.toast("Insufficient free capacity at selected hub", true);
    const fee = Math.round(qtl * hub.rate * Number(fd.get("months")) * (1 - hub.discount / 100));
    hub.booked += qtl;
    S.state.storageBookings.unshift({ hub: hub.name, qtl, fee });
    S.save(); render(); U.toast(`Booked ${qtl} qtl at ${hub.name} (Est. ${U.formatINR(fee)})`);
  }

  function openPriceAlertModal() {
    U.openModal("Set Mandi Price Alert", `
      <form onsubmit="SK_APP.savePriceAlert(event)">
        <div class="field"><label class="label">Mandi</label><select class="select" name="mandi"><option>Davangere APMC</option><option>Ranebennur APMC</option><option>Hubli APMC</option></select></div>
        <div class="field-row">
          <div class="field"><label class="label">Commodity</label><select class="select" name="commodity"><option>Maize</option><option>Paddy</option><option>Cotton</option><option>Onion</option><option>Turmeric</option></select></div>
          <div class="field"><label class="label">Target (₹/qtl)</label><input class="input" name="target" type="number" value="2600" required /></div>
        </div>
        <button type="submit" class="btn btn-amber btn-block">Activate Alert</button>
      </form>`);
  }

  function savePriceAlert(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    S.state.priceAlerts.unshift({ id: Date.now(), mandi: fd.get("mandi"), commodity: fd.get("commodity"), target: Number(fd.get("target")), direction: "ABOVE", active: true });
    S.save(); U.closeModal(); render(); U.toast("Price alert saved!");
  }

  function sendFarmerChat(e) {
    e.preventDefault();
    const msg = new FormData(e.target).get("msg");
    S.state.tickets[0].messages.push({ from: "farmer", text: msg, time: "Just now" });
    S.save(); render(); U.toast("Message sent to Employee Tickets inbox!");
  }

  // ---- Employee Actions ----
  function empKycDecision(id, status) {
    const f = S.state.users.find(u => u.id === id);
    if (!f) return;
    const old = f.kyc; f.kyc = status;
    S.addAudit("VERIFY_KYC", f.code, `${old} → ${status}`, document.getElementById("kyc-notes")?.value || "Field review");
    render(); U.toast(`${f.name} KYC marked ${status}`);
  }

  async function handlePhotoCompress(input) {
    if (!input.files || !input.files[0]) return;
    const info = document.getElementById("photo-comp-info");
    try {
      const res = await U.compressImageToJpeg(input.files[0], 960, 0.68);
      if (info) info.textContent = `Compressed cleanly to ${res.sizeKb} KB (${res.width}×${res.height} JPEG) — ready for 3G upload.`;
    } catch (_) {
      if (info) info.textContent = "Photo queued for compression.";
    }
  }

  function submitInspection(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const code = "INS-" + (Math.floor(Math.random() * 500) + 2050);
    S.state.inspections.unshift({
      id: Date.now(), code, farmer: fd.get("farmer"), plot: "GPS Field Plot",
      type: fd.get("type"), gps: "14.4644° N, 75.9218° E", ts: "Just now",
      severity: Number(fd.get("severity")), lossPct: 12, lossInr: Number(fd.get("lossInr")), status: "VERIFIED", notes: fd.get("notes")
    });
    S.addAudit("SUBMIT_INSPECTION", code, fd.get("type"), fd.get("notes"));
    render(); U.toast(`${code} submitted & synced to Admin!`);
  }

  function saveInspectionOffline() {
    S.state.session.offlineQueueCount += 1;
    S.save(); render(); U.toast("Draft saved in offline queue. Click Sync Offline Queue when online.");
  }

  function syncOfflineQueue() {
    S.state.session.offlineQueueCount = 0;
    S.state.session.lastSync = "Just now";
    S.state.inspections.forEach(i => { if (i.status === "SYNC_PENDING") { i.status = "VERIFIED"; i.gps = "14.4644° N, 75.9218° E"; } });
    S.save(); render(); U.toast("Offline queue synced cleanly!");
  }

  function empVerifyReq(id, nextStatus) {
    const r = S.state.requirements.find(x => x.id === id);
    if (!r) return;
    const old = r.status; r.status = nextStatus;
    S.addAudit("PRE_VERIFY_REQUEST", r.code, `${old} → ${nextStatus}`, "Officer pre-verification");
    render(); U.toast(`${r.code} updated to ${nextStatus}`);
  }

  function empForwardAudit(id) {
    const a = S.state.auditRequests.find(x => x.id === id);
    if (!a) return;
    a.status = "ADMIN_FINAL"; a.preVerifiedBy = S.state.session.name;
    S.addAudit("PRE_VERIFY_AUDIT", a.code, "Forwarded to Admin Final", "Proof checked by officer");
    render(); U.toast(`${a.code} forwarded to Admin Past Audits.`);
  }

  function empReplyTicket(e, id) {
    e.preventDefault();
    const t = S.state.tickets.find(x => x.id === id);
    t.messages.push({ from: "officer", text: new FormData(e.target).get("reply"), time: "Just now" });
    S.save(); render(); U.toast("Advisory reply sent.");
  }

  function empResolveTicket(id, st) {
    const t = S.state.tickets.find(x => x.id === id);
    if (t) { t.status = st; S.addAudit("TICKET_" + st, t.code, st, "SLA updated"); render(); U.toast(`${t.code} marked ${st}`); }
  }

  function publishMandiRates() {
    for (const m of S.state.mandiRates) {
      const mn = Number(document.getElementById(`m-min-${m.id}`)?.value || m.min);
      const mx = Number(document.getElementById(`m-max-${m.id}`)?.value || m.max);
      const md = Number(document.getElementById(`m-mod-${m.id}`)?.value || m.modal);
      if (!(mn <= md && md <= mx)) {
        return U.toast(`Validation error on ${m.commodity}: Min (${mn}) ≤ Modal (${md}) ≤ Max (${mx}) required!`, true);
      }
      m.min = mn; m.max = mx; m.modal = md; m.status = "VERIFIED";
    }
    S.addAudit("PUBLISH_RATES", "DVG-APMC", `${S.state.mandiRates.length} Commodities`, "Officer published closing rates");
    render(); U.toast("Mandi rates validated & published to Farmer Market Trends!");
  }

  function openRegisterSoilModal() {
    U.openModal("+ Register Soil Sample", `
      <form onsubmit="SK_APP.saveSoilSample(event)">
        <div class="field-row">
          <div class="field"><label class="label">Farmer</label><input class="input" name="farmer" value="Ramesh Gowda" required /></div>
          <div class="field"><label class="label">Plot</label><input class="input" name="plot" value="Paddy Plot (8.5 Ac)" required /></div>
        </div>
        <div class="field"><label class="label">Lab Hub</label><select class="select" name="lab"><option>KVK Davangere</option><option>Harihar Soil Lab</option></select></div>
        <button type="submit" class="btn btn-emerald btn-block">Register &amp; Generate QR Tag</button>
      </form>`);
  }

  function saveSoilSample(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const code = "SL-" + (Math.floor(Math.random() * 500) + 2050);
    S.state.soilSamples.unshift({ id: Date.now(), code, farmer: fd.get("farmer"), plot: fd.get("plot"), lab: fd.get("lab"), date: U.nowIST().slice(0,10), ph: null, oc: null, n: null, p: null, k: null, zn: null, status: "AT_LAB", rec: "At lab queue." });
    S.save(); U.closeModal(); render(); U.toast(`${code} registered at lab.`);
  }

  function publishSoilCard(id) {
    const s = S.state.soilSamples.find(x => x.id === id);
    if (s) { s.status = "CARD_ISSUED"; S.addAudit("PUBLISH_SOIL_CARD", s.code, "CARD_ISSUED", "Pushed to Farmer Crops"); render(); U.toast(`Digital Soil Health Card ${s.code} published!`); }
  }

  // ---- Admin Actions ----
  function admMasterKyc(id, kyc, acc) {
    const f = S.state.users.find(u => u.id === id);
    if (!f) return;
    f.kyc = kyc; f.status = acc;
    S.addAudit("MASTER_KYC_APPROVE", f.code, `${kyc} / ${acc}`, "District Admin approval");
    render(); U.toast(`Master KYC granted for ${f.name}`);
  }

  function admSuspendFarmer(id) {
    const f = S.state.users.find(u => u.id === id);
    if (!f) return;
    f.status = "Suspended"; f.tokenVersion = (f.tokenVersion || 1) + 1;
    S.addAudit("SUSPEND_ACCOUNT", f.code, `tokenVersion → ${f.tokenVersion}`, "Admin security hold");
    render(); U.toast(`${f.name} suspended & active JWT revoked (token_version++).`);
  }

  function admUnlockAudit(id) {
    const a = S.state.auditRequests.find(x => x.id === id);
    const note = (document.getElementById("adm-unlock-note")?.value || "").trim();
    if (!note) return U.toast("Mandatory Admin Verification Note is required!", true);
    if (a.status === "APPROVED") return U.toast("Optimistic lock: record already approved.", true);
    a.status = "APPROVED"; a.note = note; a.version += 1;
    const pp = S.state.pastProblems.find(p => p.id === a.problemId);
    if (pp) { pp.recovered = a.newNum; pp.status = "RESOLVED"; }
    S.addAudit("UNLOCK_RECORD", a.code, `${a.oldVal} → ${a.newVal}`, note);
    render(); U.toast(`${a.code} unlocked atomically & logged to immutable audit trail!`);
  }

  function admAuditAction(id, st) {
    const a = S.state.auditRequests.find(x => x.id === id);
    if (a) { a.status = st; S.addAudit("AUDIT_" + st, a.code, st, "Admin review action"); render(); U.toast(`${a.code} updated to ${st}`); }
  }

  function admApproveReq(id) {
    const r = S.state.requirements.find(x => x.id === id);
    if (r) { r.status = "APPROVED"; S.addAudit("APPROVE_REQ", r.code, "APPROVED", "PACS allocation authorized"); render(); U.toast(`${r.code} approved!`); }
  }

  function broadcastAdvisory(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const code = "ADV-" + (Math.floor(Math.random() * 500) + 210);
    S.state.advisories.unshift({ id: Date.now(), code, block: fd.get("block"), crop: fd.get("crop"), category: "Pest Outbreak", msg: fd.get("msg"), recipients: 1420, date: U.nowIST().slice(0,10) });
    S.addAudit("BROADCAST", code, "1,420 Farmers", fd.get("block"));
    render(); U.toast(`Advisory ${code} queued for 1,420 farmers!`);
  }

  function expandStorageQuota() {
    S.state.storageHubs[0].total += 500;
    S.addAudit("EXPAND_STORAGE", "DVG-APMC-HUB", `+500 qtl (${S.state.storageHubs[0].total} qtl)`, "Admin capacity expansion");
    render(); U.toast("Davangere APMC Hub expanded by +500 qtl.");
  }

  function admApproveMandi(id) {
    const m = S.state.mandiRates.find(x => x.id === id);
    if (m) { m.status = "VERIFIED"; S.addAudit("APPROVE_MANDI_RATE", m.yard, m.commodity + " ₹" + m.modal, "Verified outlier slip"); render(); U.toast(`${m.commodity} rate verified!`); }
  }

  function toggleTrending(id, checked) {
    const tc = S.state.trendingCrops.find(x => x.id === id);
    if (tc) { tc.published = checked; S.save(); U.toast(`${tc.name} ${checked?'published':'hidden'} on Farmer Future Planner.`); }
  }

  function saveMspOverride(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const comm = fd.get("commodity"), msp = Number(fd.get("msp"));
    S.state.mandiRates.forEach(m => { if (m.commodity === comm) m.msp = msp; });
    S.addAudit("MSP_OVERRIDE", comm, `MSP → ₹${msp}/qtl`, "Rabi 2026–27 benchmark");
    render(); U.toast(`MSP for ${comm} updated to ₹${msp}/qtl.`);
  }

  // ---- Menu Tab 9: Security & 2FA Controls ----
  function toggleGlobal2fa(target, nextVal) {
    if (S.state.session.role !== "SUPER_ADMIN") {
      render();
      return U.toast("Privilege Guard (403): Only Super Admin may change Global 2FA policy!", true);
    }
    if (target === "staff" && !nextVal) {
      U.openModal("⚠ Step-Up 2FA Required — Disable Global Staff 2FA", `
        <p style="font-size:12.5px;color:#991b1b;background:#fee2e2;padding:10px;border-radius:10px;margin:0 0 10px 0;">
          <strong>Security Warning:</strong> Relaxing mandatory staff 2FA weakens district governance protection.
        </p>
        <div class="field"><label class="label">Fresh 6-Digit Authenticator OTP *</label><input class="input mono" id="su-otp" maxlength="6" placeholder="e.g., 739204" /></div>
        <div class="field"><label class="label">Mandatory Audit Reason *</label><input class="input" id="su-reason" placeholder="Reason for policy relaxation" /></div>
        <button class="btn btn-amber btn-block" onclick="SK_APP.confirmGlobal2fa('staff', false)">Verify &amp; Apply Change</button>
      `, () => render());
      return;
    }
    S.state.securityPolicy[target === "staff" ? "globalStaff2fa" : "globalFarmer2fa"] = nextVal;
    S.addAudit("UPDATE_GLOBAL_SECURITY", target.toUpperCase() + "_2FA", `${!nextVal} → ${nextVal}`, "Global 2FA toggle (per-user overrides preserved)");
    render();
    U.toast(`Global ${target === 'staff' ? 'Staff' : 'Farmer'} 2FA ${nextVal ? 'ENABLED' : 'SUSPENDED'} (per-user overrides preserved).`);
  }

  function confirmGlobal2fa(target, nextVal) {
    const otp = (document.getElementById("su-otp")?.value || "").trim();
    const reason = (document.getElementById("su-reason")?.value || "").trim();
    if (!/^\d{6}$/.test(otp) || !reason) return U.toast("Valid 6-digit OTP and mandatory reason are required.", true);
    S.state.securityPolicy.globalStaff2fa = nextVal;
    S.addAudit("UPDATE_GLOBAL_SECURITY", "GLOBAL_STAFF_2FA", "true → false (step-up 2FA)", reason);
    U.closeModal(); render(); U.toast("Global Staff 2FA disabled with step-up audit entry.");
  }

  function toggleUser2fa(userId, nextVal) {
    const u = S.state.users.find(x => x.id === userId);
    if (!u) return;
    if (S.rankOf(S.state.session.role) <= S.rankOf(u.role)) {
      render();
      return U.toast(`Privilege Guard (403): ${S.state.session.role} cannot modify 2FA of ${u.role}.`, true);
    }
    const oldVal = S.effective2fa(u);
    u.is2faOverride = nextVal;
    S.addAudit("TOGGLE_2FA", u.code, `effective2fa: ${oldVal} → ${nextVal}`, "Per-user 2FA override");
    render(); U.toast(`2FA ${nextVal ? 'enabled' : 'disabled'} for ${u.name} (${u.code}).`);
  }

  function openResetPwdModal(userId) {
    const u = S.state.users.find(x => x.id === userId);
    if (!u) return;
    if (S.rankOf(S.state.session.role) <= S.rankOf(u.role)) {
      return U.toast(`Privilege Guard (403): ${S.state.session.role} cannot reset password of ${u.role}.`, true);
    }
    U.openModal(`Reset Password — ${u.name}`, `
      <p class="page-sub" style="margin-bottom:10px;">Account <span class="mono">${U.esc(u.code)}</span> • Active sessions &amp; old JWTs will be revoked immediately (<code>token_version++</code>).</p>
      <form onsubmit="SK_APP.confirmResetPwd(event, ${u.id})">
        <div class="field"><label class="label">Reset Mode</label>
          <select class="select" name="mode">
            <option value="OTP_LINK">One-Time Reset Link / OTP (Recommended)</option>
            <option value="TEMP_PWD">Single-Use Temporary Password (24h, Force Change)</option>
          </select>
        </div>
        <div class="field"><label class="label">Mandatory Admin Reason Note *</label><textarea class="textarea" name="reason" rows="2" required placeholder="e.g., Lost SIM / forgotten password verified in person"></textarea></div>
        <button type="submit" class="btn btn-amber btn-block">Revoke Sessions &amp; Reset Password</button>
      </form>`);
  }

  function confirmResetPwd(e, userId) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const u = S.state.users.find(x => x.id === userId);
    u.tokenVersion = (u.tokenVersion || 1) + 1;
    u.forcePwdChange = true;
    S.state.sessions.forEach(s => { if (s.userCode === u.code) s.active = false; });
    if (u.role === "FARMER") S.state.securityStatsExtra.resetsLast30dFarmer += 1;
    else S.state.securityStatsExtra.resetsLast30dStaff += 1;
    const mode = fd.get("mode");
    const oneTime = mode === "TEMP_PWD" ? U.generateTempPassword(14) : null;
    S.addAudit("RESET_PWD", u.code, `token_version → ${u.tokenVersion} (${mode})`, fd.get("reason"));
    U.closeModal(); render();
    if (oneTime) {
      U.openModal("One-Time Temporary Password (Shown Once)", `
        <p class="page-sub" style="margin-bottom:10px;">Never stored in plaintext. Valid 24h • Forced change on login.</p>
        <div style="background:#0d2e24;color:#fde68a;font-size:18px;font-weight:900;padding:14px;border-radius:12px;text-align:center;letter-spacing:1px;margin-bottom:10px;" class="mono">${U.esc(oneTime)}</div>
        <button class="btn btn-emerald btn-block" onclick="navigator.clipboard?.writeText('${U.esc(oneTime)}');SK_U.toast('Copied to clipboard!');SK_U.closeModal();">Copy &amp; Close</button>`);
    } else {
      U.toast(`One-time OTP reset link queued for ${u.name}. Active JWTs killed.`);
    }
  }

  function regenEmpId() {
    S.state.securityPolicy.nextEmpSeq += 1;
    S.save(); render();
  }
  function regenTempPwd() { S.state._secTempPwd = U.generateTempPassword(14); render(); }
  function toggleShowTempPwd() { S.state._secShowPwd = !S.state._secShowPwd; render(); }
  function copyTempPwd() { navigator.clipboard?.writeText(S.state._secTempPwd || ""); U.toast("Temporary password copied!"); }

  function createEmployeeCredentials(e) {
    e.preventDefault();
    const fd = new FormData(e.target);
    const [role, block] = String(fd.get("roleBlock")).split("|");
    const empCode = `EMP-DVG-${String(S.state.securityPolicy.nextEmpSeq).padStart(3, "0")}`;
    const tempPwd = S.state._secTempPwd || U.generateTempPassword(14);
    const req2fa = fd.get("req2fa") === "on";
    const forcePwd = fd.get("forcePwd") === "on";
    S.state.securityPolicy.nextEmpSeq += 1;
    S.state._secTempPwd = U.generateTempPassword(14);
    S.state.users.push({
      id: Date.now(), code: empCode, name: fd.get("fullName"), role,
      roleLabel: role.replace(/_/g, " "), block, status: "Active",
      is2faOverride: req2fa ? true : null, forcePwdChange: forcePwd, tokenVersion: 1
    });
    S.addAudit("CREATE_STAFF", empCode, `${role} • ${block}`, "Admin onboarding (CSPRNG 14-char temp PWD)");
    render();
    U.openModal("Employee ID Created — Copy Temp Password Now", `
      <p class="page-sub" style="margin-bottom:10px;">Plaintext credential is displayed <strong>once</strong> and hashed with BCrypt/Argon2 in the database.</p>
      <div style="background:#f5f9f6;border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:10px;font-size:13px;">
        <div><strong>Employee ID:</strong> <span class="mono">${U.esc(empCode)}</span></div>
        <div><strong>Temporary Password:</strong> <span class="mono" style="font-weight:900;color:#0d2e24;">${U.esc(tempPwd)}</span></div>
        <div style="margin-top:4px;font-size:11px;color:var(--muted);">2FA on First Login: ${req2fa?'YES':'NO'} • Force Password Change: ${forcePwd?'YES':'NO'} • Expires in 24h</div>
      </div>
      <button class="btn btn-emerald btn-block" onclick="navigator.clipboard?.writeText('ID: ${U.esc(empCode)} | Temp PWD: ${U.esc(tempPwd)}');SK_U.toast('Onboarding invite copied!');SK_U.closeModal();">Copy Credentials &amp; Dismiss</button>`);
  }

  function revokeAllSessions() {
    if (S.state.session.role !== "SUPER_ADMIN") {
      return U.toast("Privilege Guard (403): Only Super Admin can trigger Revoke All Sessions!", true);
    }
    const n = S.state.sessions.filter(s => s.active).length;
    S.state.sessions.forEach(s => { s.active = false; });
    S.state.users.forEach(u => { u.tokenVersion = (u.tokenVersion || 1) + 1; });
    S.addAudit("REVOKE_ALL_SESSIONS", "GLOBAL", `${n} sessions revoked`, "Super Admin emergency action");
    render(); U.toast(`All ${n} active sessions revoked & token_version bumped across all users!`);
  }

  function toggleHardening(key, val) {
    S.state.securityPolicy[key] = val;
    S.addAudit("UPDATE_HARDENING", key, String(val), "Security hardening tile toggle");
    render(); U.toast(`${key} set to ${val ? "ON" : "OFF"}.`);
  }

  function toggleConnector(key, val) { S.state.connectors[key] = val; S.save(); U.toast(`Connector ${key} ${val?'enabled':'paused'}.`); }
  function runManualBackup() {
    S.state.backups.unshift({ date: U.nowIST() + " IST", sizeMb: (94.2 + Math.random()*2).toFixed(1), status: "Encrypted • AES-256" });
    S.addAudit("MANUAL_BACKUP", "DB_SNAPSHOT", "AES-256 encrypted", "Admin-triggered DR backup");
    render(); U.toast("Encrypted manual DB backup completed!");
  }
  function exportSanitizedConfig() {
    U.downloadFile("smart_krishi_config_sanitized.json", JSON.stringify({
      defaultLanguage: S.state.lang, units: { currency: "INR", weight: "qtl", area: "Ac" },
      securityPolicy: S.state.securityPolicy, connectors: S.state.connectors,
      note: "All DB passwords, JWT secrets & API keys are strictly excluded."
    }, null, 2), "application/json");
    U.toast("Sanitized Config JSON downloaded (zero secrets included).");
  }

  // ---- Exports ----
  function exportLedgerCSV() { U.downloadCSV("smart_krishi_ledger.csv", ["Date","Plot","Type","Category","Description","Amount_INR","Status"], S.state.transactions.map(t=>[t.date,t.plot,t.type,t.category,t.desc,t.amount,t.status])); }
  function exportPastCSV() { U.downloadCSV("smart_krishi_past_audit.csv", ["Season","Crop","Issue","Impact_INR","Recovered_INR","Status"], S.state.pastProblems.map(p=>[p.season,p.crop,p.issue,p.impact,p.recovered,p.status])); }
  function exportReqCSV() { U.downloadCSV("smart_krishi_requirements.csv", ["Code","Category","Title","Cost_INR","Priority","Status"], S.state.requirements.map(r=>[r.code,r.category,r.title,r.cost,r.priority,r.status])); }
  function exportMandiCSV() { U.downloadCSV("smart_krishi_mandi_rates.csv", ["Yard","Commodity","Variety","Arrivals_qtl","Min","Max","Modal","MSP","Source"], S.state.mandiRates.map(m=>[m.yard,m.commodity,m.variety,m.arrivals,m.min,m.max,m.modal,m.msp||"",m.source])); }
  function exportAdminFarmersCSV() { U.downloadCSV("smart_krishi_farmers_masked.csv", ["Code","Name","Block","Village","Acres","KYC","Aadhaar_Masked","Bank_Masked"], S.state.users.filter(u=>u.role==='FARMER').map(f=>[f.code,f.name,f.block,f.village,f.acres,f.kyc,U.maskLast4(f.aadhaarLast4),U.maskLast4(f.bankLast4)])); }
  function exportAuditCSV() { U.downloadCSV("smart_krishi_audit_logs.csv", ["Timestamp","Actor","Action","Entity","Diff","IP","SHA256"], S.state.auditLogs.map(l=>[l.ts,l.actor,l.action,l.entity,l.diff,l.ip,l.hash])); }
  function exportFullBackupJSON() {
    U.downloadFile("smart_krishi_farmer_backup.json", JSON.stringify({ farmer: S.state.session.code, plots: S.state.plots, transactions: S.state.transactions, pastProblems: S.state.pastProblems, requirements: S.state.requirements, futureGoals: S.state.futureGoals }, null, 2), "application/json");
    U.toast("Farmer backup exported cleanly!");
  }
  function resetDemoData() { S.resetDemo(); go("/login"); U.toast("Demo state reset to defaults."); }

  // Expose public handlers
  w.SK_APP = {
    render, renderLangToggle, go, setLang, logout,
    registerFarmer, openNotifs, toggleTask, openAddTxModal, saveTx,
    openAddPlotModal, savePlot, advancePlotStage, openAddEquipModal, saveEquip,
    openBackdatedModal, saveBackdated, submitPastUpdateReq, addRequirement,
    openAddGoalModal, saveGoal, bookStorage, openPriceAlertModal, savePriceAlert, sendFarmerChat,
    setFarmerAuthTab: (t) => { S.state._farmerAuthTab = t; render(); },
    setCropsSub: (t) => { S.state._cropsSubTab = t; render(); },
    setPastYear: (y) => { S.state._pastYear = y; render(); },
    selectPast: (id) => { S.state._selectedPastId = id; render(); },
    setLedgerFilter: (f) => { S.state._ledgerFilter = f; render(); },
    setMandiCrop: (c) => { S.state._mandiCrop = c; render(); },
    setGuideSeason: (s) => { S.state._guideSeason = s; render(); },
    selectEmpFarmer: (id) => { S.state._empFarmerSelId = id; render(); },
    empKycDecision, handlePhotoCompress, submitInspection, saveInspectionOffline, syncOfflineQueue,
    setEmpReqTab: (t) => { S.state._empReqTab = t; render(); },
    empVerifyReq, empForwardAudit,
    selectEmpTicket: (id) => { S.state._empTicketId = id; render(); },
    empReplyTicket, empResolveTicket, publishMandiRates,
    selectSoil: (id) => { S.state._soilSelId = id; render(); },
    openRegisterSoilModal, saveSoilSample, publishSoilCard,
    setAdmActFilter: (f) => { S.state._admActFilter = f; render(); },
    setAdmFarmerQ: (q) => { S.state._admFarmerQ = q; render(); },
    selectAdmFarmer: (id) => { S.state._admFarmerSelId = id; render(); },
    admMasterKyc, admSuspendFarmer,
    selectAdmAudit: (id) => { S.state._admAuditSelId = id; render(); },
    admUnlockAudit, admAuditAction,
    setAdmReqTab: (t) => { S.state._admReqTab = t; render(); },
    admApproveReq, broadcastAdvisory, expandStorageQuota, admApproveMandi, toggleTrending, saveMspOverride,
    setSecRoleTab: (r) => { S.state._secRoleFilter = r; render(); },
    toggleGlobal2fa, confirmGlobal2fa, toggleUser2fa, openResetPwdModal, confirmResetPwd,
    regenEmpId, regenTempPwd, toggleShowTempPwd, copyTempPwd, createEmployeeCredentials,
    revokeAllSessions, toggleHardening, toggleConnector, runManualBackup, exportSanitizedConfig,
    exportLedgerCSV, exportPastCSV, exportReqCSV, exportMandiCSV, exportAdminFarmersCSV, exportAuditCSV,
    exportFullBackupJSON, resetDemoData
  };

  document.addEventListener("DOMContentLoaded", render);
})(window);
