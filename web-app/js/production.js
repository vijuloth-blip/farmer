(() => {
  "use strict";

  const el = id => document.getElementById(id);
  const endpoints = Object.freeze({
    farmer: "auth/login",
    employee: "employee/auth/login",
    admin: "admin/auth/login",
  });
  const roles = Object.freeze({
    FARMER: "Farmer",
    FIELD_OFFICER: "Employee",
    AGRONOMIST: "Employee",
    MANDI_OPERATOR: "Employee",
    SOIL_LAB_TECH: "Employee",
    BLOCK_OFFICER: "Employee",
    SUPER_ADMIN: "Admin",
    DISTRICT_ADMIN: "Admin",
    ADMIN: "Admin",
  });
  const publicReadCachePaths = new Set(["/api/v1/market/rates", "/api/v1/farmer/crop-catalogue"]);
  const host = window.location.origin;
  const apiOrigin = "https://farmer-api-90h0.onrender.com";
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  let api;
  let session = null;
  let sessionRequests = null;
  let unmountAdminSecurity = null;
  let loginPending = false;
  function setMenuOpen(open) {
    el("portal-view").classList.toggle("menu-open", open);
    el("menu-toggle").setAttribute("aria-expanded", String(open));
    el("menu-toggle").setAttribute("aria-label", open ? "Close menu" : "Open menu");
    el("sidebar-scrim").tabIndex = open ? 0 : -1;
  }
  function closeMenu() { setMenuOpen(false); }

  function configuredApi() {
    if (location.protocol !== "https:" && !(location.protocol === "http:" && isLocal)) {
      throw new Error("Open Smart Krishi over HTTPS to sign in.");
    }
    // Local previews must use the local H2-backed API and never send credentials to production.
    const configured = isLocal ? "http://localhost:8080/api/v1/" : document.querySelector('meta[name="smart-krishi-api"]').content;
    const url = new URL(configured, location.origin);
    const localApiAllowed = isLocal && url.origin === "http://localhost:8080";
    if (
      url.pathname !== "/api/v1/" || url.search || url.hash || url.username || url.password ||
      (!localApiAllowed && url.origin !== host && url.origin !== apiOrigin)
    ) {
      throw new Error("Smart Krishi server is not configured.");
    }
    return url;
  }

  async function request(path, { method = "GET", data, token, signal } = {}) {
    const headers = { Accept: "application/json" };
    if (data) headers["Content-Type"] = "application/json";
    if (token) headers.Authorization = `Bearer ${token}`;
    const response = await fetch(new URL(path, api), {
      method,
      headers,
      body: data ? JSON.stringify(data) : undefined,
      credentials: "omit",
      cache: "no-store",
      redirect: "error",
      referrerPolicy: "no-referrer",
      signal: signal || AbortSignal.timeout(90000),
    });
    const contentType = response.headers.get("content-type") || "";
    const body = contentType.includes("application/json") ? await response.json() : null;
    return { status: response.status, ok: response.ok && body?.success === true, body };
  }

  function resetPortalFields() {
    el("required-new-password").value="";
    el("required-password-field").hidden=true;
    el("registration").hidden=el("portal").value!=="farmer";
  }

  function signOut(message = "Signed out on this browser.") {
    document.title="Sign in · Smart Krishi";
    pageRenderSequence++;
    portalData = {}; portalDataLoaded = false;
    el("reviews").hidden = true;
    el("review-list").replaceChildren();
    clearRegistration();
    unmountAdminSecurity?.();
    unmountAdminSecurity = null;
    sessionRequests?.abort();
    sessionRequests = null;
    session = null;
    forgetSession();
    el("portal-view").hidden = true;
    el("portal-title").textContent = "";
    el("portal-status").textContent = "";
    el("portal-content").replaceChildren();
    el("login-form").reset();
    resetPortalFields();
    el("sign-in").hidden = false;
    closeMenu();
    el("login-status").textContent = message;
    el("identifier").focus();
    void loadRegistration();
  }

  function failureMessage(response) {
    const { status, body } = response;
    if (status === 423 || status === 429) return "Too many attempts. Wait before trying again.";
    if (status === 422) return "Please check the submitted details and try again.";
    if (status === 401) return "Sign-in details were not accepted. Check them and try again.";
    if (status >= 500) return "The sign-in service encountered an error. Ask support to check the server logs for this time.";
    if (status === 403) {
      if (!body) return "The server blocked sign-in without a reason. Ask support to check the request time and server logs.";
      // Accept responses from the previous backend during a rolling upgrade.
      const reason = body?.errors?.[0] || body?.message;
      switch (reason) {
        case "TEMP_PASSWORD_EXPIRED":
        case "Temporary password expired; request Admin reset":
          return "Temporary password expired. Request a new reset from an authorized administrator. Do not retry this password.";
        case "PASSWORD_CHANGE_REQUIRED":
        case "Contact your administrator to change your password":
          return "A password change is required. Contact your administrator to complete recovery.";
        case "PORTAL_MISMATCH":
        case "Admin privileges required":
        case "Employee role required":
        case "Farmer role required":
          return "This account does not have the selected portal role. Choose your assigned portal or ask the account owner to verify provisioning.";
        default:
          return "Access denied. Ask support to review sign-in permissions. Do not share passwords or codes.";
      }
    }
    return "The Smart Krishi server could not complete sign-in. Try again later.";
  }

  // Static role manifest drives chrome before any profile or dashboard request completes.
  const menuManifest = Object.freeze({
    FARMER: [["overview","⌂","Dashboard"],["crops","◈","Crops & Plots"],["history","▣","Past Records"],["requirements","＋","Requests"],["future","↗","Cold Storage & Plans"],["ledger","₹","Ledger"],["market","⌁","Mandi Prices"],["guidance","✦","Guidance & Schemes"]],
    EMPLOYEE: [["overview","⌂","Dashboard"],["farmers","♙","Farmers"],["inspections","▣","Inspections"],["queue","＋","Requests"],["tickets","◉","Support Tickets"],["mandi-entry","⌁","Mandi Entry"],["soil-labs","◈","Soil & Labs"],["reports","▤","Reports"]],
    ADMIN: [["overview","⌂","Dashboard"],["farmers","♙","Farmers & KYC"],["past-audits","▣","Past Audits"],["requirements","＋","Request Queue"],["future-plan","↗","Future Plans"],["market","⌁","Mandi Market"],["reports","▤","Reports"],["roles-logs","◷","Roles & Logs"],["security","⬡","Admin Security"]],
  });
  const pageInfo = Object.freeze({
    overview:["Overview","Current information from your Smart Krishi account."], crops:["My Crops & Plots","Farm parcels and crop records saved to your account."],
    history:["Past Problems & Historical Audit","Historical crop records and submitted update requests."], requirements:["Present Season Requirements","Track and submit requests to your agriculture office."],
    future:["Future Planner","Saved crop plans and cold storage reservations."], ledger:["Expense & Revenue Ledger","Recorded expenses and crop sales for your account."],
    market:["Market Trends","Verified mandi rates synchronized by authorized staff."], guidance:["Schemes, Crop Guidance & Expert Help","Published advisories and the crop catalogue."],
    profile:["Profile & Settings","Account details currently stored by Smart Krishi."], queue:["Assigned Requests","Requests assigned to your staff account."],
    accounts:["Accounts & KYC","Provisioned accounts from the current server."], requests:["Farmer Request Queue","Requests submitted by farmers."],
    activity:["Platform Activity","Recent actions recorded by the platform."], security:["User Access, 2FA & Security Control","Account security controls available to your administrator role."],
    farmers:["Farmer Directory & Master KYC","Farmer accounts currently recorded by the live server."],
    "past-audits":["Past Problems & Locked Ledger Audits","Review available past record requests and unlock approvals."],
    "future-plan":["Future Planning & Seasonal Advisories","Live crop goals and seasonal planning records."],
    reports:["District Reports & Compliance Exports","Reports from currently available server records."],
    "roles-logs":["Staff Roles, RBAC & Immutable Audit Logs","Provisioned accounts and recorded platform actions."],
    settings:["Admin Profile & System Governance Settings","Your administrator profile and available account details."],
  });
  let activePage="overview", portalData={}, pageRenderSequence=0;
  let portalDataLoaded=false;
  const listOf=value=>Array.isArray(value)?value:[];
  function elNode(tag,text,className){const n=document.createElement(tag);if(text!==undefined&&text!==null)n.textContent=String(text);if(className)n.className=className;return n;}
  function money(v){const n=Number(v||0);return Number.isFinite(n)?new Intl.NumberFormat("en-IN",{style:"currency",currency:"INR",maximumFractionDigits:0}).format(n):"—";}
  function date(v){if(!v)return "—";const d=new Date(v);return Number.isNaN(d.valueOf())?String(v):d.toLocaleDateString("en-IN",{day:"2-digit",month:"short",year:"numeric"});}
  function stat(title,value,detail=""){const c=elNode("article",null,"portal-stat-card");c.append(elNode("p",title,"portal-stat-label"),elNode("strong",value,"portal-stat-value"));if(detail)c.append(elNode("p",detail,"portal-stat-detail"));return c;}
  function empty(title,detail){const e=elNode("div",null,"portal-empty-state");e.append(elNode("span","◌","portal-empty-icon"),elNode("strong",title),elNode("p",detail));return e;}
  function gridTable(headers, items, row, emptyText = "No saved records yet.", action = null) {
    if (!items.length) return elNode("p", emptyText, "portal-empty");
    const wrap = elNode("div", null, "portal-table-wrap"), table = elNode("table", null, "portal-table");
    const head = elNode("thead"), hrow = elNode("tr");
    headers.forEach(value => hrow.append(elNode("th", value)));
    if (action) hrow.append(elNode("th", "Action"));
    head.append(hrow); table.append(head);
    const body = elNode("tbody");
    items.forEach(item => {
      const tr = elNode("tr");
      row(item).forEach(value => tr.append(elNode("td", value ?? "—")));
      if (action) { const cell = elNode("td"); const control = action(item); if (control) cell.append(control); tr.append(cell); }
      body.append(tr);
    });
    table.append(body); wrap.append(table); return wrap;
  }
  function cardSection(title,children){const card=elNode("section",null,"portal-card");card.append(elNode("h2",title,"portal-card-title"),...children);return card;}
  function itemsCards(items,titleFn,detailFn){if(!items.length)return empty("No records saved yet","Saved information will appear here when available.");const wrap=elNode("div",null,"portal-list-cards");items.forEach(x=>{const c=elNode("article",null,"portal-list-card");c.append(elNode("strong",titleFn(x)),elNode("p",detailFn(x)));wrap.append(c);});return wrap;}
  function roleMenuKey(role){return roles[role]==="Farmer"?"FARMER":roles[role]==="Employee"?"EMPLOYEE":"ADMIN";}
  function buildPortalNav(role){const nav=el("portal-nav");nav.replaceChildren();const key=roleMenuKey(role);menuManifest[key].forEach(([page,icon,label])=>{const b=elNode("button",null,"portal-nav-button");b.type="button";b.dataset.page=page;b.setAttribute("aria-current",page==="overview"?"page":"false");b.append(elNode("span",icon,"portal-nav-icon"),elNode("span",label));b.addEventListener("click",()=>{closeMenu();void renderPage(page);});nav.append(b);});el("portal-role-label").textContent=key==="FARMER"?"Farmer workspace":key==="EMPLOYEE"?"Employee workspace":"Admin workspace";el("mobile-role-label").textContent=key==="FARMER"?"Farmer portal":key==="EMPLOYEE"?"Employee portal":"Admin portal";el("portal-eyebrow").textContent=key==="ADMIN"?"DISTRICT COMMAND & GOVERNANCE":"FARM OPERATIONS";el("settings-button").hidden=false;
    const bottom=el("farmer-bottom-nav");bottom.replaceChildren();bottom.hidden=key!=="FARMER";
    el("portal-view").classList.toggle("farmer-workspace",key==="FARMER");
    if(key==="FARMER"){
      for(const [page,icon,label] of [["overview","⌂","Home"],["crops","◈","Crops"],["ledger","₹","Expenses"],["market","⌁","Market"],["profile","◉","Profile"]]){
        const b=elNode("button",null,"farmer-mobile-button");b.type="button";b.dataset.page=page;b.append(elNode("span",icon),elNode("small",label));b.onclick=()=>void renderPage(page);bottom.append(b);
      }
    }}
  async function loadPortalData() {
    const account=session;
    if(!account)return;
    portalDataLoaded=false;
    await renderPage(activePage);
  }
  function renderOverview(){const c=el("portal-content");c.replaceChildren();if(roleMenuKey(session.role)==="FARMER"){const d=portalData,area=listOf(d.farms).reduce((n,x)=>n+Number(x.acres||0),0),active=listOf(d.crops).filter(x=>!x.historical_entry);const stats=elNode("div",null,"portal-stat-grid");stats.append(stat("Total Farm Area",`${area.toFixed(2)} acres`,`${listOf(d.farms).length} saved plots`),stat("Active Crops",active.length),stat("Recorded Revenue",money(d.totalRevenue)),stat("Recorded Expenses",money(d.totalExpenses)),stat("Net Profit",money(d.netProfit)));c.append(stats);const row=elNode("div",null,"portal-content-grid");row.append(cardSection("Active Crops",[gridTable(["Crop","Season","Area","Stage","Status"],active,x=>[x.crop_name,x.season,`${x.acres||0} ac`,x.growth_stage||"—",x.status||"—"])]),cardSection("Published Guidance",[itemsCards(listOf(d.advisories).slice(0,4),x=>x.title,x=>`${x.category||"Advisory"} · ${x.crop||"All crops"} · ${x.message||""}`)]));c.append(row,cardSection("Recent Requirements",[gridTable(["Request","Category","Status","Submitted"],listOf(d.requests).slice(0,6),x=>[x.title,x.category,x.status,date(x.created_at)])]));return;}
    if(roleMenuKey(session.role)==="EMPLOYEE"){const d=portalData,p=d.profile||{},s=elNode("div",null,"portal-stat-grid");s.append(stat("Assigned Requests",listOf(d.tasks).length),stat("Staff Role",p.role||session.role),stat("District",p.district||"Not assigned"));c.append(s,cardSection("Assigned Work",[gridTable(["Farmer","District","Request","Priority","Status"],listOf(d.tasks),x=>[x.farmer_name,x.farmer_district,x.title,x.priority,x.status],"No requests are currently assigned to your account.")]));return;}
    const counts=listOf(portalData.roleCounts),total=counts.reduce((n,x)=>n+Number(x.total||0),0),count=r=>Number(counts.find(x=>x.role===r)?.total||0),s=elNode("div",null,"portal-stat-grid");s.append(stat("Registered Accounts",total,"Current server records"),stat("Farmers",count("FARMER")),stat("Employees",counts.filter(x=>!["FARMER","ADMIN","SUPER_ADMIN","DISTRICT_ADMIN"].includes(x.role)).reduce((n,x)=>n+Number(x.total||0),0)),stat("Open Requests",portalData.pendingRequests||0));c.append(s,cardSection("Recent Platform Activity",[gridTable(["Person","Action","Details","Time"],listOf(portalData.activity).slice(0,12),x=>[x.user_name,x.action_type,x.description,date(x.created_at)],"No activity records are available.")]),cardSection("Farmer Request Queue",[gridTable(["Farmer","District","Request","Priority","Status"],listOf(portalData.requests).slice(0,8),x=>[x.farmer_name,x.farmer_district,x.title,x.priority,x.status])]));}
  const menuReads = Object.freeze({
    overview: ["admin/overview"],
    farmers: ["admin/farmer-directory?district=&search=&page=0&size=15"],
    "past-audits": ["admin/past-audits?size=100&page=0"],
    requirements: ["admin/overview", "admin/accounts"],
    "future-plan": ["admin/future-plan", "admin/overview"],
    market: ["market/rates", "admin/benchmarks"],
    reports: ["admin/reports?district=&year=0"],
    "roles-logs": ["admin/accounts", "admin/audit-logs?size=100"],
    security: ["admin/security/global-policy", "admin/security/users?role=employee&page=0&size=100",
      "admin/security/users?role=all&page=0&size=100", "admin/security/threats"],
    settings: ["admin/overview", "admin/security/global-policy"],
  });

  function readKey(path) {
    const url = new URL(path, api);
    for (const [key,value] of [...url.searchParams]) {
      if (value === "") url.searchParams.delete(key);
    }
    url.searchParams.sort();
    return url.pathname + url.search;
  }

  function readPersistentPublicResult(key) {
    try {
      const value = window.sessionStorage.getItem("smart-krishi-read:" + key);
      if (!value) return null;
      const cached = JSON.parse(value);
      if (!cached?.body || Date.now() - cached.savedAt > 600000) {
        window.sessionStorage.removeItem("smart-krishi-read:" + key);
        return null;
      }
      return { result: { ok: true, status: 200, body: cached.body }, expires: cached.expires || 0 };
    } catch { return null; }
  }
  function writePersistentPublicResult(key, result, expires) {
    if (!result?.ok || !publicReadCachePaths.has(new URL(key, location.origin).pathname)) return;
    try {
      window.sessionStorage.setItem("smart-krishi-read:" + key,
        JSON.stringify({ body: result.body, expires, savedAt: Date.now() }));
    } catch {}
  }

  async function sessionRequest(account, path, options = {}) {
    if (session !== account) throw new DOMException("Signed out", "AbortError");
    if (options.signal?.aborted) throw new DOMException("View closed", "AbortError");
    const method = options.method || "GET";
    const reads = account.reads;
    const key = readKey(path);
    let entry = method === "GET" && !options.force && reads.get(key);
    if (entry?.refreshing) return entry.task;
    if (!entry && method === "GET" && !options.force && publicReadCachePaths.has(new URL(key, location.origin).pathname)) {
      const cached = readPersistentPublicResult(key);
      if (cached) {
        entry = { task: Promise.resolve(cached.result), expires: cached.expires, refreshing: null };
        reads.set(key, entry);
        const refresh = request(path, { ...options, method, token: account.token,
          signal: AbortSignal.any([account.controller.signal, AbortSignal.timeout(30000)]) });
        entry.refreshing = refresh.then(result => {
          if (session !== account || reads.get(key) !== entry) return result;
          entry.refreshing = null;
          if (result.ok) {
            entry.task = Promise.resolve(result);
            entry.expires = Date.now() + 120000;
            writePersistentPublicResult(key, result, entry.expires);
            if (activePage === "market" || activePage === "guidance") void renderPage(activePage);
          } else entry.expires = Date.now() + 15000;
          return result;
        }).catch(() => {
          if (reads.get(key) === entry) { entry.refreshing = null; entry.expires = Date.now() + 15000; }
        });
        return entry.task;
      }
    }
    if (!entry || (entry.expires !== null && entry.expires <= Date.now())) {
      const signal = AbortSignal.any([account.controller.signal, AbortSignal.timeout(30000)]);
      const task = request(path, { ...options, method, token: account.token, signal });
      entry = { task, expires: null };
      if (method === "GET") {
        if (reads.size >= 80) {
          for (const [oldKey,old] of reads) {
            if (old.expires !== null) { reads.delete(oldKey); break; }
          }
        }
        reads.set(key, entry);
      }
      task.then(result => {
        if (method === "GET" && reads.get(key) === entry) {
          if (result.ok) {
            entry.expires = Date.now() + 120000;
            writePersistentPublicResult(key, result, entry.expires);
          }
          else reads.delete(key);
        }
        if (method !== "GET" && result.ok) reads.clear();
        if (result.status === 401 && session === account) signOut("Session expired. Sign in again.");
      }, () => {
        if (reads.get(key) === entry) reads.delete(key);
      });
    }
    const result = await entry.task;
    if (session !== account || options.signal?.aborted) throw new DOMException("View closed","AbortError");
    return result;
  }

  async function preloadMenus(account) {
    const paths = roleMenuKey(account.role)==="FARMER"
      ? window.SmartKrishiFarmerPages.paths.filter(p=>p!=="farmer/dashboard").slice(0,1)
      : roleMenuKey(account.role)==="EMPLOYEE"
        ? window.SmartKrishiEmployeePages.paths(account.role).filter(p=>p!=="employee/field-dashboard").slice(0,1)
        : [...new Set(Object.values(menuReads).flat())].filter(p=>p!=="admin/overview").slice(0,1);
    // Keep background traffic below the Neon pool limit when several roles sign in together.
    await Promise.all(paths.map(path=>sessionRequest(account,path).catch(()=>null)));
  }

  function renderBootstrap(root, data) {
    const summary=data.summary||{}, role=data.role, key=roleMenuKey(role);
    const kpis=key==="ADMIN"
      ? [["Registered accounts",summary.registered_accounts],["Farmers",summary.farmers],["Employees",summary.employees],["Open requests",summary.open_requests],["Open audits",summary.open_audits],["Active advisories",summary.active_advisories]]
      : key==="EMPLOYEE"
        ? [["Assigned farmers",summary.assigned_farmers],["Inspections today",summary.inspections_today],["Open requests",summary.open_requests],["Open tickets",summary.open_tickets]]
        : [["Farm area",Number(summary.acreage||0).toFixed(2)+" acres"],["Active crops",summary.active_crops],["Recorded revenue",money(summary.revenue)],["Recorded expenses",money(summary.expenses)],["Open requests",summary.open_requests]];
    const cards=elNode("div",null,"portal-stat-grid");
    for(const [label,value] of kpis)cards.append(stat(label,value??0));
    const quick=cardSection("Portal workspace",[]);
    const links=elNode("div",null,"portal-list-cards");
    for(const [page,icon,label] of menuManifest[key].filter(row=>row[0]!=="overview").slice(0,6)){
      const button=elNode("button",icon+"  "+label,"btn btn-outline");
      button.type="button";button.addEventListener("click",()=>void renderPage(page));links.append(button);
    }
    quick.append(links);
    root.replaceChildren(cards,quick);
  }

  async function hydrateBootstrap(account) {
    if(session!==account)return;
    const root=el("portal-content");
    root.replaceChildren(cardSection("Loading your portal", [elNode("div",null,"menu-skeleton")]));
    el("portal-data-label").textContent="UPDATING DATA";
    try {
      const result=await sessionRequest(account,"bootstrap");
      if(session!==account)return;
      const data=result.body?.data;
      if(!result.ok||data?.role!==account.role)throw new Error("Portal session unavailable");
      account.bootstrap=data;
      el("portal-user-label").textContent=data.user?.name||data.user?.email||account.role;
      connectionStateForBootstrap(true);
      renderBootstrap(root,data);
      void preloadMenus(account);
    } catch {
      if(session===account) {
        el("portal-data-label").textContent="SERVER DATA UNAVAILABLE";
        root.replaceChildren(empty("Portal data unavailable","The server could not load your account summary. Select Refresh to try again."));
      }
    }
  }
  function connectionStateForBootstrap(connected) {
    const badge=el("portal-data-badge");
    badge.classList.toggle("portal-offline",!connected);
    el("portal-data-label").textContent=connected?"CONNECTED SERVER DATA":"SERVER DATA UNAVAILABLE";
  }

  async function refreshActivePage() {
    if (!session) return;
    session.reads.clear();
    if(activePage==="overview") {
      delete session.bootstrap;
      await hydrateBootstrap(session);
      return;
    }
    await renderPage(activePage);
  }

  async function renderPage(page){if(!session)return;closeMenu();const sequence=++pageRenderSequence;activePage=page;const admin=roleMenuKey(session.role)==="ADMIN";el("portal-title").textContent=page==="overview"&&admin?"District Command Dashboard":pageInfo[page]?.[0]||"Portal";el("portal-page-subtitle").textContent=pageInfo[page]?.[1]||"";el("portal-status").textContent="";el("portal-nav").querySelectorAll("button").forEach(b=>b.setAttribute("aria-current",b.dataset.page===page?"page":"false"));el("settings-button").setAttribute("aria-current",["settings","profile"].includes(page)?"page":"false");el("farmer-bottom-nav").querySelectorAll("button").forEach(b=>b.setAttribute("aria-current",b.dataset.page===page?"page":"false"));const c=el("portal-content");c.replaceChildren();
    if(page!=="security"){unmountAdminSecurity?.();unmountAdminSecurity=null;}
    el("reviews").hidden=true;
    el("review-list").replaceChildren();
    const stillActive=()=>sequence===pageRenderSequence&&!!session;
    const connectionState=(connected)=>{ if(!stillActive())return; const badge=el("portal-data-badge"); badge.classList.toggle("portal-offline",!connected);el("portal-data-label").textContent=connected?"CONNECTED SERVER DATA":"SERVER DATA UNAVAILABLE"; };
    const account=session;
    document.title=el("portal-title").textContent+" · Smart Krishi";
    const portalRequest=async(path,options={})=>{
      try {
        const result=await sessionRequest(account,path,options);
        connectionState(result.ok);
        return result;
      } catch(error) {
        if(error.name!=="AbortError") connectionState(false);
        throw error;
      }
    };
    if(page==="overview"&&account.bootstrap) {
      renderBootstrap(c,account.bootstrap);
      connectionState(true);
      return;
    }
    if(roleMenuKey(account.role)==="FARMER") {
      const actual=page==="settings"?"profile":page;
      el("portal-title").textContent=window.SmartKrishiFarmerPages.titles[actual]||"Farmer workspace";
      el("portal-page-subtitle").textContent="Your farm records and agriculture services";
      el("portal-eyebrow").textContent="SMART KRISHI · FARM OPERATIONS";
      document.title=el("portal-title").textContent+" · Smart Krishi";
      const profile=p=>{
        if(!stillActive())return;
        el("portal-user-label").textContent=p.name||"Farmer";
        el("portal-page-subtitle").textContent=[p.farmer_code,p.village,p.district].filter(Boolean).join(" · ");
        const lang=p.preferred_lang;
        const labels={kn:["ಮುಖಪುಟ","ಬೆಳೆಗಳು","ಹಿಂದಿನ ದಾಖಲೆ","ಅಗತ್ಯಗಳು","ಭವಿಷ್ಯ","ಲೆಕ್ಕಪತ್ರ","ಮಾರುಕಟ್ಟೆ","ಯೋಜನೆಗಳು"],hi:["होम","फसलें","पिछला ऑडिट","आवश्यकताएँ","भविष्य","बहीखाता","मंडी","योजनाएँ"]};
        [...el("portal-nav").querySelectorAll("button")].forEach((b,i)=>{b.lastElementChild.textContent=labels[lang]?.[i]||menuManifest.FARMER[i][2];});
      };
      await window.SmartKrishiFarmerPages.mount(actual,c,portalRequest,renderPage,stillActive,profile,message=>signOut(message));
      return;
    }
    if(roleMenuKey(account.role)==="EMPLOYEE") {
      const titles={overview:"Field Operations Dashboard",farmers:"Assigned Farmers & KYC Verification",inspections:"Field Inspections & GPS Audits",queue:"Requests & Verification Queue",tickets:"Farmer Tickets & Advisory Chat","mandi-entry":"Daily APMC Mandi Entry","soil-labs":"Soil Health & Lab Tests",reports:"Field Reports & Analytics",profile:"Staff Profile, Territory & Settings"};
      const actual=page==="settings"?"profile":page;
      el("portal-title").textContent=titles[actual]||"Employee workspace";
      el("portal-page-subtitle").textContent="Assigned territory · "+account.role.replaceAll("_"," ");
      el("portal-eyebrow").textContent="FIELD OPERATIONS";
      document.title=el("portal-title").textContent+" · Smart Krishi";
      const profile=p=>{if(stillActive()){el("portal-user-label").textContent=p.name||"Employee";el("portal-page-subtitle").textContent=[p.block,p.district,account.role.replaceAll("_"," ")].filter(Boolean).join(" · ");}};
      await window.SmartKrishiEmployeePages.mount(actual,c,portalRequest,renderPage,stillActive,account.role,profile,()=>signOut("All staff sessions revoked."));
      return;
    }
    if(admin) {
      const cached=(menuReads[page]||[]).every(path=>{
        const entry=account.reads.get(readKey(path));
        return entry?.expires>Date.now();
      });
      if(!cached) {
        const badge=el("portal-data-badge");
        badge.classList.remove("portal-offline");
        el("portal-data-label").textContent="UPDATING DATA";
      } else connectionState(true);
    }
    if(admin && ["past-audits","requirements","future-plan","market","roles-logs","settings"].includes(page)){
      if(page==="requirements")el("portal-title").textContent="Requirements Queue & Advisory Broadcast";
      if(page==="market")el("portal-title").textContent="Market Rates & MSP Manager";
      el("portal-page-subtitle").textContent="";
      document.title=el("portal-title").textContent+" · Smart Krishi";
      await window.SmartKrishiAdminPages.operations(page,c,portalRequest,renderPage,stillActive);
      return;
    }
    if(admin&&page==="overview"){
      window.SmartKrishiAdminPages.loading(c,"overview");
      try { const latest=await portalRequest("admin/overview"); if(account!==session)return; if(!latest.ok)throw new Error(); portalData=latest.body.data; portalDataLoaded=true; el("portal-user-label").textContent=portalData.profile?.name||portalData.profile?.email||session.role; if(!stillActive())return; void window.SmartKrishiAdminPages.dashboard(c,portalRequest,renderPage,portalData,stillActive); } catch { if(stillActive())c.replaceChildren(empty("Dashboard unavailable","The server could not load live records. Select Dashboard to retry.")); } return;
    }
    if(admin&&page==="farmers"){
      if(["ADMIN","SUPER_ADMIN"].includes(account.role)&&registration.enabled)void showReviews();
      await window.SmartKrishiAdminPages.directory(c,portalRequest,stillActive);
      return;
    }
    if(admin&&page==="reports"){void window.SmartKrishiAdminPages.reports(c,portalRequest,stillActive);return;}
    if(page==="security"){if(["ADMIN","SUPER_ADMIN","DISTRICT_ADMIN"].includes(session.role)){unmountAdminSecurity?.();unmountAdminSecurity=window.SmartKrishiAdminSecurity.mount(el("admin-security"),{role:session.role,request:portalRequest,onSessionEnded:()=>signOut("Your session ended. Please sign in again.")});}else c.append(empty("Restricted control","Security policy changes are restricted to administrator accounts."));return;}
    if(!admin && !portalDataLoaded) {
      const endpoint=roleMenuKey(account.role)==="FARMER"?"farmer/overview":"employee/overview";
      c.append(cardSection(el("portal-title").textContent,[elNode("div",null,"menu-skeleton")]));
      el("portal-data-label").textContent="UPDATING DATA";
      try {
        const result=await portalRequest(endpoint);
        if(account!==session)return;
        if(!result.ok || !result.body?.data)throw new Error("Account load failed");
        portalData=result.body.data;
        portalDataLoaded=true;
        el("portal-user-label").textContent=portalData.profile?.name||portalData.profile?.email||account.role;
        if(!stillActive())return;
        c.replaceChildren();
        const paths=roleMenuKey(account.role)==="FARMER"?["market/rates","farmer/crop-catalogue"]:["market/rates"];
        for(const path of paths)void sessionRequest(account,path).catch(()=>{});
      } catch {
        if(stillActive())c.replaceChildren(empty("Account data unavailable","Select Refresh to try again."));
        return;
      }
    }
    if(!admin&&portalDataLoaded)connectionState(true);
    if(page==="overview"){renderOverview();return;}
    const d=portalData;
    if(page==="crops"){const farms=listOf(d.farms),box=cardSection("Your Farm Parcels",[]);box.append(itemsCards(farms,x=>x.name,x=>[x.location,x.district,x.state,`${x.acres||0} acres`,x.soil_type,x.irrigation_type,x.survey_number?`Survey ${x.survey_number}`:""].filter(Boolean).join(" · ")));c.append(box,cardSection("Crop Records",[gridTable(["Crop","Variety","Season","Area","Sown","Stage"],listOf(d.crops),x=>[x.crop_name,x.variety,x.season,`${x.acres||0} ac`,date(x.sowing_date),x.growth_stage||x.status])])); try{const soil=await portalRequest("farmer/soil-cards");if(stillActive()&&soil.ok)c.append(cardSection("Published soil health cards",[gridTable(["Sample","Plot","pH","N kg/ha","P kg/ha","K kg/ha","Zn ppm","Recommendation"],listOf(soil.body?.data),r=>[r.sample_code,r.plot_name,r.ph_val,r.n_kg_ha,r.p_kg_ha,r.k_kg_ha,r.zn_ppm,r.recommendation_en])]));}catch{}}
    else if(page==="history"){c.append(cardSection("Historical Crop Records",[gridTable(["Crop","Season","Sowing Date","Stage","Status"],listOf(d.crops).filter(x=>x.historical_entry),x=>[x.crop_name,x.season,date(x.sowing_date),x.growth_stage,x.status],"No historical crop records are saved for this account.")]),cardSection("Past Record Requests",[gridTable(["Request","Status","Response","Submitted"],listOf(d.requests).filter(x=>["PAST_RECORD","RECORD_UPDATE"].includes(x.request_type)),x=>[x.title,x.status,x.response,date(x.created_at)])]));}
    else if(page==="requirements"){const box=cardSection("Add a Requirement",[]),form=elNode("form",null,"portal-form");form.innerHTML="";const add=(labelText,name,kind="text",required=true)=>{const label=elNode("label",labelText,"portal-field"),input=document.createElement(kind==="select"?"select":"input");input.name=name;input.required=required;if(kind==="select"){[["SEED","Seeds"],["FERTILIZER","Fertilizer"],["EQUIPMENT","Equipment"],["IRRIGATION","Irrigation"],["LABOR","Labor"],["OTHER","Other"]].forEach(([v,t])=>{const o=elNode("option",t);o.value=v;input.append(o);});}else input.type=kind;label.append(input);form.append(label);};add("Title","title");add("Category","category","select");add("Details","details");add("Priority","priority","select");const priority=form.elements.priority;priority.replaceChildren(...[["LOW","Low"],["MEDIUM","Medium"],["HIGH","High"]].map(([v,t])=>{const o=elNode("option",t);o.value=v;return o;}));const submit=elNode("button","Submit requirement","btn btn-primary");submit.type="submit";form.append(submit);box.append(form);form.addEventListener("submit",async e=>{e.preventDefault();submit.disabled=true;el("portal-status").textContent="Submitting requirement…";try{const result=await portalRequest("farmer/requirements",{method:"POST",data:Object.fromEntries(new FormData(form))});if(!result.ok)throw new Error();form.reset();await loadPortalData();el("portal-status").textContent="Requirement submitted.";await renderPage("requirements");}catch{el("portal-status").textContent="Could not submit this request. Please try again.";}finally{submit.disabled=false;}});c.append(box,cardSection("Your Requests",[gridTable(["Request","Category","Priority","Status","Submitted","Office Response"],listOf(d.requests),x=>[x.title,x.category,x.priority,x.status,date(x.created_at),x.response])]));}
    else if(page==="future"){c.append(cardSection("Crop Plans",[gridTable(["Crop","Category","Season","Year","Status","Budget","Estimated Profit"],listOf(d.futureGoals),x=>[x.crop_name,x.crop_category,x.target_season,x.target_year,x.status,money(Number(x.seed_budget_inr||0)+Number(x.fertilizer_budget_inr||0)+Number(x.irrigation_budget_inr||0)+Number(x.labor_budget_inr||0)),money(x.estimated_net_profit_inr)])]),cardSection("Cold Storage Reservations",[gridTable(["Facility","Quantity","Start","End","Status"],listOf(d.storage),x=>[x.facility_name,`${x.quantity_qtl} qtl`,date(x.storage_start),date(x.storage_end),x.status])]));}
    else if(page==="ledger"){const row=elNode("div",null,"portal-content-grid");row.append(cardSection("Expenses",[gridTable(["Date","Item","Category","Crop","Amount"],listOf(d.expenses),x=>[date(x.expense_date),x.title,x.category,x.crop_name,money(x.amount)])]),cardSection("Crop Revenue",[gridTable(["Date","Quantity","Buyer / Mandi","Payment","Total"],listOf(d.sales),x=>[date(x.sale_date),`${x.quantity} ${x.unit||""}`,x.buyer_or_mandi,x.payment_status,money(x.total_amount)])]));c.append(row);}
    else if(page==="market"){const result=await portalRequest("market/rates");if(sequence!==pageRenderSequence)return;if(!result.ok){c.append(empty("Market data unavailable","The server did not return rates."));return;}c.append(cardSection("Verified APMC & e-NAM Rates",[gridTable(["Date","District","Market","Commodity","Variety","Modal Price","Source"],listOf(result.body?.data),x=>[date(x.price_date),x.district,x.market,x.commodity,x.variety,`${money(x.modal_price)} / ${x.unit||"qtl"}`,x.source_name],"No verified mandi rate rows are currently published. Rates appear after authorized staff syncs provider data.")]));}
    else if(page==="guidance"){const catalogue=await portalRequest("farmer/crop-catalogue");if(sequence!==pageRenderSequence)return;c.append(cardSection("Published Advisories",[itemsCards(listOf(d.advisories),x=>x.title,x=>`${x.category||"Advisory"} · ${x.crop||"All crops"} · ${x.message||""}`)]),cardSection("Crop Catalogue",[gridTable(["Crop","Category","Season","Suitable Soil","Duration"],listOf(catalogue.body?.data),x=>[x.crop_name,x.crop_type,x.ideal_season,x.recommended_soil,x.duration_days?`${x.duration_days} days`:"—"],"No active crop catalogue entries have been published.")])); await window.SmartKrishiEmployeePages.farmerSupport(c,portalRequest,stillActive,renderPage);}
    else if(page==="profile"){const p=d.profile||{},pairs=[["Name",p.name],["Email",p.email],["Phone",p.phone],["Farmer ID",p.farmer_code],["Employee ID",p.employee_id],["KYC status",p.kyc_status],["Village",p.village],["District",p.district],["State",p.state],["Total acreage",p.total_acreage?`${p.total_acreage} acres`:null]],dl=elNode("dl",null,"portal-profile-grid");pairs.forEach(([k,v])=>{if(v){dl.append(elNode("dt",k),elNode("dd",v));}});c.append(cardSection("Account Profile",[dl]));}
    else if(page==="queue"){c.append(cardSection("Assigned Requests",[gridTable(["Farmer","District","Request","Category","Priority","Status","Received"],listOf(d.tasks),x=>[x.farmer_name,x.farmer_district,x.title,x.category,x.priority,x.status,date(x.created_at)],"No requests are currently assigned to your account.")]));}
    else if(page==="accounts"||page==="farmers"){const result=await request(page==="farmers"?"admin/accounts?role=FARMER":"admin/accounts",{token:session.token});if(sequence!==pageRenderSequence)return;const accounts=listOf(result.body?.data);c.append(cardSection(page==="farmers"?"Farmer Directory":"Provisioned Accounts",[gridTable(["Name","Role","Email","Phone","District","KYC","Status"],accounts,x=>[x.name,x.role,x.email,x.phone,x.district,x.kyc_status,x.status||(x.active?"ACTIVE":"INACTIVE")],"No matching accounts are available from the live server.")]));}
    else if(page==="requests"){c.append(cardSection("Farmer Request Queue",[gridTable(["Farmer","District","Request","Category","Priority","Status","Received"],listOf(d.requests),x=>[x.farmer_name,x.farmer_district,x.title,x.category,x.priority,x.status,date(x.created_at)],"No farmer requirements have been submitted.")]));}
    else if(page==="activity"||page==="roles-logs"){let auditRows=listOf(d.activity);if(session.role!=="ADMIN"){const result=await request("admin/audit-logs",{token:session.token});if(result.ok)auditRows=listOf(result.body?.data);}if(sequence!==pageRenderSequence)return;c.append(cardSection(page==="roles-logs"?"Staff Accounts & Activity":"Recent Activity",[gridTable(["Person","Role","Action","Details","Time"],auditRows,x=>[x.user_name||x.actor_name,x.user_role||x.actor_role,x.action_type||x.action,x.description||x.entity_type,date(x.created_at||x.timestamp)],"No platform activity records are available.")]));}
  }
  function rememberSession(token) {
    try { window.sessionStorage.setItem("smart-krishi-session", token); } catch {}
  }
  function forgetSession() {
    try { window.sessionStorage.removeItem("smart-krishi-session"); } catch {}
  }
  function storedSession() {
    try { return window.sessionStorage.getItem("smart-krishi-session"); } catch { return null; }
  }
  function roleFromToken(token) {
    try {
      const encoded = token.split(".")[1].replaceAll("-", "+").replaceAll("_", "/");
      const payload = JSON.parse(window.atob(encoded.padEnd(Math.ceil(encoded.length / 4) * 4, "=")));
      return payload.exp > Date.now() / 1000 && Object.hasOwn(roles, payload.role) ? payload.role : null;
    } catch { return null; }
  }
  function showPortal(role, token, deferInitialLoad = false) {
    const group=roles[role];sessionRequests=new AbortController();session={role,token,reads:new Map(),controller:sessionRequests};portalData={};portalDataLoaded=false;el("login-form").reset();resetPortalFields();el("login-status").textContent="";el("sign-in").hidden=true;el("portal-view").hidden=false;el("portal-title").textContent=`${group} portal`;el("portal-title").focus();el("portal-user-label").textContent=group;buildPortalNav(role);activePage="overview";clearRegistration();if(group==="Employee"){
      window.addEventListener("online",()=>{const account=session;if(account&&roleMenuKey(account.role)==="EMPLOYEE")void window.SmartKrishiEmployeePages.reconnect((path,options)=>sessionRequest(account,path,options),account.role).catch(()=>{});},{signal:sessionRequests.signal});
    }
    rememberSession(token);
    if(deferInitialLoad) return;
    hydrateBootstrap(session);
  }

  async function restoreSession(token) {
    const role = roleFromToken(token);
    if (!role) { forgetSession(); void loadRegistration(); return; }
    showPortal(role, token, true);
    const account = session;
    try {
      const checked = await request("bootstrap", {token});
      if (account !== session) return;
      if (checked.status === 401 || checked.status === 403 ||
          (checked.ok && checked.body?.data?.role !== role)) {
        signOut("Session expired. Sign in again.");
        void loadRegistration();
        return;
      }
      if (!checked.ok) {
        connectionStateForBootstrap(false);
        el("portal-content").replaceChildren(empty("Server is warming up", "Your portal menu is ready. Select Refresh when the server is available."));
        return;
      }
      account.bootstrap=checked.body.data;
      el("portal-user-label").textContent=account.bootstrap.user?.name||account.bootstrap.user?.email||role;
      connectionStateForBootstrap(true);
      renderBootstrap(el("portal-content"),account.bootstrap);
      void preloadMenus(account);
    } catch {
      if (account === session) {
        connectionStateForBootstrap(false);
        el("portal-content").replaceChildren(empty("Server is warming up", "Your portal menu is ready. Select Refresh when the server is available."));
      }
    }
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (loginPending || session) return;
    const path = endpoints[el("portal").value];
    const identifier = el("identifier").value.trim();
    const password = el("password").value;
    if (!path || !identifier || !password) {
      el("login-status").textContent = "Enter your email or account ID and password.";
      return;
    }
    loginPending = true;
    el("login-fields").disabled = true;
    el("submit-login-label").textContent = "Please wait…";
    el("login-status").textContent = "Signing in…";
    try {
      const payload = { identifier, password };
      payload.newPassword=el("required-new-password").value;
      const login = await request(path, {method: "POST", data: payload});
      const result = login.body?.data;
      if(login.ok && result?.forcePasswordChange && !result.token){
        el("required-password-field").hidden=false;
        el("login-status").textContent="Choose a new password with at least 12 characters, then sign in again.";
        return;
      }
      if (!login.ok || typeof result?.token !== "string" || !result.token ||
          !Object.hasOwn(roles, result.role) || roles[result.role].toLowerCase() !== el("portal").value || result.forcePasswordChange === true) {
        el("login-status").textContent = failureMessage(login);
        return;
      }
      showPortal(result.role, result.token);
    } catch {
      el("login-status").textContent = "Cannot reach the Smart Krishi server. Check your connection and try again.";
    } finally {
      loginPending = false;
      el("login-fields").disabled = false;
      const portalName={farmer:"Farmer",employee:"Employee",admin:"Admin"}[el("portal").value]||"Selected";
      el("submit-login-label").textContent = `Sign in to ${portalName} portal`;
      el("password").value = "";
      el("required-new-password").value="";
    }
  }

  const registration = {enabled: false, inPerson: false};
  let registrationVersion = 0;
  function clearRegistration() {
    registrationVersion++;
    for (const id of ["apply","enroll"]) el(id).reset();
    el("enroll").hidden = false;
    el("registration-status").textContent = "";
    el("activation").open = false;
    el("registration").open = false;
  }

  async function loadRegistration() {
    try {
      const result = await request("auth/registration");
      if (result.ok) Object.assign(registration, result.body.data);
    } catch { /* keep forms closed on older servers */ }
    el("registration-info").textContent = !registration.enabled
      ? "Online applications are closed. Ask your Smart Krishi office when requests will open."
      : registration.inPerson
        ? "Submit a request, then visit your office with ID and your phone. A verified appointment is required for activation."
        : "Applications stay pending until the office enables identity verification.";
    el("apply").hidden = !registration.enabled;
    el("activation").hidden = !registration.inPerson;
    if (location.hash === "#registration") el("registration").open = true;
  }

  async function register(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector("button[type=submit]") || form.querySelector("button");
    const status = el("registration-status");
    const version = registrationVersion;
    const data = Object.fromEntries(new FormData(form));
    const action = form.id;
    if (action === "apply") {
      if (data.password !== data.confirmPassword) {
        status.textContent = "The passwords do not match.";
        return;
      }
    }
    button.disabled = true;
    status.textContent = "Please wait…";
    try {
      const path = action === "apply" ? "auth/registration" : "auth/registration/activate";
      const res = await request(path, {method:"POST",data});
      if (session || version !== registrationVersion) return;
      if (!res.ok) {
        status.textContent = res.status === 409 ? "An account or registration already uses this email or mobile number."
          : action === "apply" ? "Check the registration details and try again."
          : "Check your activation code. If it expired or you reached five attempts, return to your office.";
        return;
      }
      if (action === "apply") {
        form.reset();
        el("portal").value = "farmer";
        resetPortalFields();
        el("identifier").value = data.email;
        el("password").value = "";
        status.textContent = "Request received. New applications await verification. Existing accounts are unchanged.";
        el("identifier").focus();
      } else {
        clearRegistration();
        el("portal").value = "farmer";
        resetPortalFields();
        el("identifier").value = res.body.data.farmerId;
        el("password").value = "";
        el("login-status").textContent = "Activated. Save your farmer ID and sign in with your password.";
        el("identifier").focus();
      }
    } catch { if (version === registrationVersion) status.textContent = "Connection failed. Check your connection."; }
    finally {
      button.disabled = false;
      if (action === "enroll") form.reset();
    }
  }

  async function showReviews() {
    const current = session;
    if (!["ADMIN","SUPER_ADMIN"].includes(current?.role) || activePage !== "farmers") return;
    const sequence=pageRenderSequence;
    const list = el("review-list");
    el("reviews").hidden = false;
    list.textContent = "Loading applications…";
    try {
      const result = await request("admin/registrations", {token: current.token});
      if (session !== current || sequence!==pageRenderSequence) return;
      if (!result.ok) throw new Error();
      list.textContent = result.body.data.length ? "" : "No applications awaiting activation.";
      for (const row of result.body.data) {
        const card = document.createElement("article");
        card.append(elNode("strong",row.full_name||"Farmer applicant"));
        card.append(elNode("p","Registered phone: "+(row.mobile||"Not recorded")));
        const location=[row.village,row.taluk,row.district,row.state_name].filter(Boolean).join(" · ");
        if(location)card.append(elNode("p","Location: "+location));
        card.append(elNode("p",row.status==="VERIFIED"
          ? row.code_issued ? "Status: VERIFIED · a private code is active." : "Status: VERIFIED · the previous private code expired or was locked."
          : "Status: "+(row.status||"PENDING")));
        if(row.status==="VERIFIED"&&row.code_issued)card.append(elNode("p","Reissuing replaces the current code and invalidates it immediately."));
        list.append(card);
        if (!registration.inPerson || !row.reviewable) continue;
        const label = document.createElement("label");
        const check = document.createElement("input");
        check.type = "checkbox";
        label.append(check,row.status==="VERIFIED"
          ? " I verified identity and phone ownership in person; replace the previous code."
          : " I verified identity and phone ownership in person.");
        const button = document.createElement("button");
        button.className = "btn btn-primary";
        button.textContent = row.status==="VERIFIED" ? "Reissue private code" : "Approve and issue private code";
        button.disabled = true;
        check.onchange = () => { button.disabled = !check.checked; };
        const passwordLabel=elNode("label","Confirm administrator password");
        const pass=elNode("input");pass.type="password";pass.autocomplete="current-password";pass.required=true;passwordLabel.append(pass);
        const output = document.createElement("output");
        output.hidden = true;
        button.onclick = async () => {
          if (current !== session || !check.checked || !pass.value) { output.hidden=false; output.textContent="Enter your administrator password to confirm.";return; }
          button.disabled = check.disabled = true;
          output.hidden = false;
          try {
            const res = await request("admin/registrations/" + row.id + "/verify", {
              token:current.token, method:"POST", data:{verifiedInPerson:true,password:pass.value}
            });
            pass.value="";
            if (session !== current || sequence!==pageRenderSequence) return;
            if (!res.ok) throw new Error();
            output.textContent = (row.status==="VERIFIED"?"New code issued; previous code is invalid. ":"")+
              "Hand over privately now. Valid 30 minutes. " + res.body.data.activationCode;
            button.textContent = "Hide code";
            button.disabled = false;
            button.onclick = () => card.remove();
            setTimeout(() => card.remove(), 60000);
          } catch { pass.value="";button.disabled=false;check.disabled=false;output.textContent = "Approval failed. Confirm your password and try again."; }
        };
        card.append(label,passwordLabel,button,output);
      }
    } catch { if (session === current) list.textContent = "Could not load applications. Please sign in again."; }
  }

  el("refresh-reviews").onclick = showReviews;
  el("registration").ontoggle = () => {
    if (!el("registration").open) clearRegistration();
  };
  for (const id of ["apply","enroll"]) el(id).addEventListener("submit", register);
  window.addEventListener("pagehide", clearRegistration);

  el("login-form").addEventListener("submit", onSubmit);
  const portalLabels={
    farmer:{name:"Farmer",title:"Farmer portal sign in",identifier:"Email or Farmer ID",placeholder:"Enter your email or Farmer ID"},
    employee:{name:"Employee",title:"Employee portal sign in",identifier:"Employee ID or Email",placeholder:"Enter your Employee ID or email"},
    admin:{name:"Admin",title:"Admin portal sign in",identifier:"Admin email",placeholder:"Enter your admin email"}
  };
  function selectPortal(portal){
    const labels=portalLabels[portal];
    if(!labels)return;
    el("portal").value=portal;
    el("sign-in-title").textContent=labels.title;
    el("identifier-label").textContent=labels.identifier;
    el("identifier").placeholder=labels.placeholder;
    el("submit-login-label").textContent=`Sign in to ${labels.name} portal`;
    el("portal-switcher").querySelectorAll('[role="tab"]').forEach(button=>{
      const selected=button.dataset.portal===portal;
      button.setAttribute("aria-selected",String(selected));
      button.tabIndex=selected?0:-1;
    });
    resetPortalFields();
    el("password").value = "";
    el("password").type = "password";
    el("toggle-password").setAttribute("aria-label","Show password");
    el("toggle-password").setAttribute("aria-pressed","false");
    el("login-status").textContent = "";
  }
  const portalChoices=[...el("portal-switcher").querySelectorAll('[role="tab"]')];
  portalChoices.forEach((button,index)=>{
    button.addEventListener("click",()=>selectPortal(button.dataset.portal));
    button.addEventListener("keydown",event=>{
      if(!["ArrowLeft","ArrowRight","Home","End"].includes(event.key))return;
      event.preventDefault();
      const next=event.key==="Home"?0:event.key==="End"?portalChoices.length-1:
        (index+(event.key==="ArrowRight"?1:-1)+portalChoices.length)%portalChoices.length;
      portalChoices[next].focus();
      selectPortal(portalChoices[next].dataset.portal);
    });
  });
  el("toggle-password").addEventListener("click", () => {
    const input=el("password"), showing=input.type==="password";
    input.type=showing?"text":"password";
    el("toggle-password").setAttribute("aria-label",showing?"Hide password":"Show password");
    el("toggle-password").setAttribute("aria-pressed",String(showing));
  });
  el("menu-toggle").addEventListener("click", () => setMenuOpen(el("menu-toggle").getAttribute("aria-expanded")!=="true"));
  el("sidebar-scrim").addEventListener("click", closeMenu);
  window.addEventListener("keydown", event => { if(event.key==="Escape") closeMenu(); });
  el("sign-out").addEventListener("click", () => signOut());
  el("settings-button").addEventListener("click", () => void renderPage(roleMenuKey(session?.role)==="ADMIN"?"settings":"profile"));
  el("refresh-page").addEventListener("click",()=>void refreshActivePage());
  try {
    api = configuredApi();
    const savedToken = storedSession();
    if (savedToken) void restoreSession(savedToken);
    else void loadRegistration();
    el("login-status").textContent = "";
    el("login-fields").disabled = false;
  } catch (error) {
    el("login-status").textContent = error.message;
    el("login-fields").disabled = false;
  }
})();
