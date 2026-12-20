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
  const host = window.location.origin;
  const apiOrigin = "https://farmer-api-90h0.onrender.com";
  const isLocal = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
  let api;
  let session = null;
  let sessionRequests = null;
  let unmountAdminSecurity = null;
  let loginPending = false;
  let question = null;
  let questionSeq = 0;

  function configuredApi() {
    if (location.protocol !== "https:" && !(location.protocol === "http:" && isLocal)) {
      throw new Error("Open Smart Krishi over HTTPS to sign in.");
    }
    const configured = document.querySelector('meta[name="smart-krishi-api"]').content;
    const url = new URL(configured, location.origin);
    if (
      url.pathname !== "/api/v1/" || url.search || url.hash || url.username || url.password ||
      (url.origin !== host && url.origin !== apiOrigin)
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
      signal,
    });
    const contentType = response.headers.get("content-type") || "";
    const body = contentType.includes("application/json") ? await response.json() : null;
    return { status: response.status, ok: response.ok && body?.success === true, body };
  }

  async function refreshQuestion({ keepMessage = false } = {}) {
    const sequence = ++questionSeq;
    question = null;
    el("math-answer").value = "";
    const active = !session;
    el("math-field").hidden = !active;
    el("math-answer").disabled = active;
    if (!active) return;
    el("math-label").textContent = "Loading security question…";
    try {
      const result = await request("auth/login-question");
      const q = result.body?.data;
      if (sequence !== questionSeq || session) return;
      if (!result.ok || typeof q?.id !== "string" || !Number.isInteger(q.left) || !Number.isInteger(q.right))
        throw new Error("Question unavailable");
      question = q;
      el("math-label").textContent = `Security check: ${q.left} + ${q.right} = ?`;
      el("math-answer").disabled = false;
    } catch {
      if (sequence !== questionSeq || session) return;
      el("math-label").textContent = "Security question unavailable. Try New question.";
      if (!keepMessage) el("login-status").textContent = "";
    }
  }

  function clearOtp() {}

  function signOut(message = "Signed out on this browser.") {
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
    el("portal-view").hidden = true;
    el("portal-title").textContent = "";
    el("portal-status").textContent = "";
    el("portal-content").replaceChildren();
    el("login-form").reset();
    clearOtp();
    el("sign-in").hidden = false;
    el("login-status").textContent = message;
    el("identifier").focus();
    void refreshQuestion({ keepMessage: true });
  }

  function failureMessage(response) {
    const { status, body } = response;
    if (status === 423 || status === 429) return "Too many attempts. Wait before trying again.";
    if (status === 422) return "That answer was incorrect or expired. Try the new question.";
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
        case "MFA_SETUP_REQUIRED":
        case "Authenticator setup required":
          return "Authenticator setup is required. Contact your administrator to complete enrollment.";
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

  const portalMenus = Object.freeze({
    FARMER: [["overview","⌂","Dashboard"],["crops","◈","My Crops & Plots"],["history","▣","Past Problems & History"],["requirements","＋","Present Requirements"],["future","↗","Future Planner"],["ledger","₹","Expense & Revenue Ledger"],["market","⌁","Market Trends"],["guidance","✦","Schemes & Crop Guidance"],["profile","◉","Profile & Settings"]],
    EMPLOYEE: [["overview","⌂","Field Dashboard"],["queue","▣","Assigned Requests"],["market","⌁","Mandi Rates"],["profile","◉","Staff Profile"]],
    ADMIN: [["overview","⌂","Dashboard"],["farmers","♙","Farmers"],["past-audits","▣","Past Audits"],["requirements","＋","Req. Queue"],["future-plan","↗","Future Plan"],["market","⌁","Market"],["reports","▤","Reports"],["roles-logs","◷","Roles & Logs"],["security","⬡","Security"]],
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
  function buildPortalNav(role){const nav=el("portal-nav");nav.replaceChildren();const key=roleMenuKey(role);portalMenus[key].forEach(([page,icon,label])=>{const b=elNode("button",null,"portal-nav-button");b.type="button";b.dataset.page=page;b.setAttribute("aria-current",page==="overview"?"page":"false");b.append(elNode("span",icon,"portal-nav-icon"),elNode("span",label));b.addEventListener("click",()=>void renderPage(page));nav.append(b);});el("portal-role-label").textContent=key==="FARMER"?"Farmer workspace":key==="EMPLOYEE"?"Field staff workspace":"Admin Command Portal";el("portal-eyebrow").textContent=key==="ADMIN"?"DISTRICT COMMAND & GOVERNANCE":"FARM OPERATIONS";el("settings-button").hidden=key!=="ADMIN";}
  async function loadPortalData(){const current=session;if(!current)return;const endpoint=roleMenuKey(current.role)==="FARMER"?"farmer/overview":roleMenuKey(current.role)==="EMPLOYEE"?"employee/overview":"admin/overview";el("portal-user-label").textContent=current.role.replaceAll("_"," ");el("portal-status").textContent="Loading account data…";try{const res=await request(endpoint,{token:current.token});if(session!==current)return;if(res.status===401||res.status===403){signOut("Your session ended. Please sign in again.");return;}if(!res.ok||!res.body?.data)throw new Error();portalData=res.body.data;portalDataLoaded=true;el("portal-user-label").textContent=portalData.profile?.name||portalData.profile?.email||current.role.replaceAll("_"," ");el("portal-status").textContent="Live account data loaded.";await renderPage(activePage);}catch{if(session===current){el("portal-user-label").textContent=current.role.replaceAll("_"," ");el("portal-status").textContent="Could not load account data. Refresh the page or try again.";el("portal-content").replaceChildren(empty("Account data unavailable","The server could not load this portal’s saved records."));}}}
  function renderOverview(){const c=el("portal-content");c.replaceChildren();if(roleMenuKey(session.role)==="FARMER"){const d=portalData,area=listOf(d.farms).reduce((n,x)=>n+Number(x.acres||0),0),active=listOf(d.crops).filter(x=>!x.historical_entry);const stats=elNode("div",null,"portal-stat-grid");stats.append(stat("Total Farm Area",`${area.toFixed(2)} acres`,`${listOf(d.farms).length} saved plots`),stat("Active Crops",active.length),stat("Recorded Revenue",money(d.totalRevenue)),stat("Recorded Expenses",money(d.totalExpenses)),stat("Net Profit",money(d.netProfit)));c.append(stats);const row=elNode("div",null,"portal-content-grid");row.append(cardSection("Active Crops",[gridTable(["Crop","Season","Area","Stage","Status"],active,x=>[x.crop_name,x.season,`${x.acres||0} ac`,x.growth_stage||"—",x.status||"—"])]),cardSection("Published Guidance",[itemsCards(listOf(d.advisories).slice(0,4),x=>x.title,x=>`${x.category||"Advisory"} · ${x.crop||"All crops"} · ${x.message||""}`)]));c.append(row,cardSection("Recent Requirements",[gridTable(["Request","Category","Status","Submitted"],listOf(d.requests).slice(0,6),x=>[x.title,x.category,x.status,date(x.created_at)])]));return;}
    if(roleMenuKey(session.role)==="EMPLOYEE"){const d=portalData,p=d.profile||{},s=elNode("div",null,"portal-stat-grid");s.append(stat("Assigned Requests",listOf(d.tasks).length),stat("Staff Role",p.role||session.role),stat("District",p.district||"Not assigned"));c.append(s,cardSection("Assigned Work",[gridTable(["Farmer","District","Request","Priority","Status"],listOf(d.tasks),x=>[x.farmer_name,x.farmer_district,x.title,x.priority,x.status],"No requests are currently assigned to your account.")]));return;}
    const counts=listOf(portalData.roleCounts),total=counts.reduce((n,x)=>n+Number(x.total||0),0),count=r=>Number(counts.find(x=>x.role===r)?.total||0),s=elNode("div",null,"portal-stat-grid");s.append(stat("Registered Accounts",total,"Current server records"),stat("Farmers",count("FARMER")),stat("Employees",counts.filter(x=>!["FARMER","ADMIN","SUPER_ADMIN","DISTRICT_ADMIN"].includes(x.role)).reduce((n,x)=>n+Number(x.total||0),0)),stat("Open Requests",portalData.pendingRequests||0));c.append(s,cardSection("Recent Platform Activity",[gridTable(["Person","Action","Details","Time"],listOf(portalData.activity).slice(0,12),x=>[x.user_name,x.action_type,x.description,date(x.created_at)],"No activity records are available.")]),cardSection("Farmer Request Queue",[gridTable(["Farmer","District","Request","Priority","Status"],listOf(portalData.requests).slice(0,8),x=>[x.farmer_name,x.farmer_district,x.title,x.priority,x.status])]));}
  async function renderPage(page){if(!session)return;const sequence=++pageRenderSequence;activePage=page;const admin=roleMenuKey(session.role)==="ADMIN";el("portal-title").textContent=page==="overview"&&admin?"District Command Dashboard":pageInfo[page]?.[0]||"Portal";el("portal-page-subtitle").textContent=pageInfo[page]?.[1]||"";el("portal-status").textContent="";el("portal-nav").querySelectorAll("button").forEach(b=>b.setAttribute("aria-current",b.dataset.page===page?"page":"false"));const c=el("portal-content");c.replaceChildren();
    if(page!=="security"){unmountAdminSecurity?.();unmountAdminSecurity=null;}
    const stillActive=()=>sequence===pageRenderSequence&&!!session;
    const connectionState=(connected)=>{ if(!stillActive())return; const badge=el("portal-data-badge"); badge.classList.toggle("portal-offline",!connected);el("portal-data-label").textContent=connected?"CONNECTED SERVER DATA":"SERVER DATA UNAVAILABLE"; };
    const portalRequest=async(path,options)=>{
      try { const result=await request(path,{...options,token:session?.token});connectionState(result.ok);return result; }
      catch(error){connectionState(false);throw error;}
    };
    if(admin&&page==="overview"){
      c.append(empty("Loading dashboard","Fetching live account and district records."));
      try { const latest=await portalRequest("admin/overview"); if(!stillActive())return; if(!latest.ok)throw new Error(); portalData=latest.body.data; portalDataLoaded=true; el("portal-user-label").textContent=portalData.profile?.name||portalData.profile?.email||session.role; void window.SmartKrishiAdminPages.dashboard(c,portalRequest,renderPage,portalData,stillActive); } catch { if(stillActive())c.replaceChildren(empty("Dashboard unavailable","The server could not load live records. Select Dashboard to retry.")); } return;
    }
    if(admin&&page==="farmers"){void window.SmartKrishiAdminPages.directory(c,portalRequest,stillActive);return;}
    if(admin&&page==="reports"){void window.SmartKrishiAdminPages.reports(c,portalRequest,stillActive);return;}
    if(page==="overview"){if(portalDataLoaded)renderOverview();else c.append(empty("Loading account","Fetching live records."));return;}if(page==="security"){if(["ADMIN","SUPER_ADMIN","DISTRICT_ADMIN"].includes(session.role)){unmountAdminSecurity?.();unmountAdminSecurity=window.SmartKrishiAdminSecurity.mount(el("admin-security"),{role:session.role,request:(path,options)=>request(path,{...options,token:session.token}),onSessionEnded:()=>signOut("Your session ended. Please sign in again.")});}else c.append(empty("Restricted control","Security policy changes are restricted to administrator accounts."));return;}
    const d=portalData;
    if(page==="crops"){const farms=listOf(d.farms),box=cardSection("Your Farm Parcels",[]);box.append(itemsCards(farms,x=>x.name,[x.location,x.district,x.state,`${x.acres||0} acres`,x.soil_type,x.irrigation_type,x.survey_number?`Survey ${x.survey_number}`:""].filter(Boolean).join(" · ")));c.append(box,cardSection("Crop Records",[gridTable(["Crop","Variety","Season","Area","Sown","Stage"],listOf(d.crops),x=>[x.crop_name,x.variety,x.season,`${x.acres||0} ac`,date(x.sowing_date),x.growth_stage||x.status])]));}
    else if(page==="history"){c.append(cardSection("Historical Crop Records",[gridTable(["Crop","Season","Sowing Date","Stage","Status"],listOf(d.crops).filter(x=>x.historical_entry),x=>[x.crop_name,x.season,date(x.sowing_date),x.growth_stage,x.status],"No historical crop records are saved for this account.")]),cardSection("Past Record Requests",[gridTable(["Request","Status","Response","Submitted"],listOf(d.requests).filter(x=>["PAST_RECORD","RECORD_UPDATE"].includes(x.request_type)),x=>[x.title,x.status,x.response,date(x.created_at)])]));}
    else if(page==="requirements"&&roleMenuKey(session.role)==="ADMIN"){c.append(cardSection("Present Farmer Requirements",[gridTable(["Farmer","District","Request","Category","Priority","Status","Received"],listOf(d.requests),x=>[x.farmer_name,x.farmer_district,x.title,x.category,x.priority,x.status,date(x.created_at)],"No farmer requirements have been submitted.")]));}
    else if(page==="requirements"){const box=cardSection("Add a Requirement",[]),form=elNode("form",null,"portal-form");form.innerHTML="";const add=(labelText,name,kind="text",required=true)=>{const label=elNode("label",labelText,"portal-field"),input=document.createElement(kind==="select"?"select":"input");input.name=name;input.required=required;if(kind==="select"){[["SEED","Seeds"],["FERTILIZER","Fertilizer"],["EQUIPMENT","Equipment"],["IRRIGATION","Irrigation"],["LABOR","Labor"],["OTHER","Other"]].forEach(([v,t])=>{const o=elNode("option",t);o.value=v;input.append(o);});}else input.type=kind;label.append(input);form.append(label);};add("Title","title");add("Category","category","select");add("Details","details");add("Priority","priority","select");const priority=form.elements.priority;priority.replaceChildren(...[["LOW","Low"],["MEDIUM","Medium"],["HIGH","High"]].map(([v,t])=>{const o=elNode("option",t);o.value=v;return o;}));const submit=elNode("button","Submit requirement","btn btn-primary");submit.type="submit";form.append(submit);box.append(form);form.addEventListener("submit",async e=>{e.preventDefault();submit.disabled=true;el("portal-status").textContent="Submitting requirement…";try{const result=await request("farmer/requirements",{method:"POST",data:Object.fromEntries(new FormData(form)),token:session.token});if(!result.ok)throw new Error();form.reset();await loadPortalData();el("portal-status").textContent="Requirement submitted.";await renderPage("requirements");}catch{el("portal-status").textContent="Could not submit this request. Please try again.";}finally{submit.disabled=false;}});c.append(box,cardSection("Your Requests",[gridTable(["Request","Category","Priority","Status","Submitted","Office Response"],listOf(d.requests),x=>[x.title,x.category,x.priority,x.status,date(x.created_at),x.response])]));}
    else if(page==="future"){c.append(cardSection("Crop Plans",[gridTable(["Crop","Category","Season","Year","Status","Budget","Estimated Profit"],listOf(d.futureGoals),x=>[x.crop_name,x.crop_category,x.target_season,x.target_year,x.status,money(Number(x.seed_budget_inr||0)+Number(x.fertilizer_budget_inr||0)+Number(x.irrigation_budget_inr||0)+Number(x.labor_budget_inr||0)),money(x.estimated_net_profit_inr)])]),cardSection("Cold Storage Reservations",[gridTable(["Facility","Quantity","Start","End","Status"],listOf(d.storage),x=>[x.facility_name,`${x.quantity_qtl} qtl`,date(x.storage_start),date(x.storage_end),x.status])]));}
    else if(page==="ledger"){const row=elNode("div",null,"portal-content-grid");row.append(cardSection("Expenses",[gridTable(["Date","Item","Category","Crop","Amount"],listOf(d.expenses),x=>[date(x.expense_date),x.title,x.category,x.crop_name,money(x.amount)])]),cardSection("Crop Revenue",[gridTable(["Date","Quantity","Buyer / Mandi","Payment","Total"],listOf(d.sales),x=>[date(x.sale_date),`${x.quantity} ${x.unit||""}`,x.buyer_or_mandi,x.payment_status,money(x.total_amount)])]));c.append(row);}
    else if(page==="market"){const result=await request("market/rates",{token:session.token});if(sequence!==pageRenderSequence)return;if(!result.ok){c.append(empty("Market data unavailable","The server did not return rates."));return;}c.append(cardSection("Verified APMC & e-NAM Rates",[gridTable(["Date","District","Market","Commodity","Variety","Modal Price","Source"],listOf(result.body?.data),x=>[date(x.price_date),x.district,x.market,x.commodity,x.variety,`${money(x.modal_price)} / ${x.unit||"qtl"}`,x.source_name],"No verified mandi rate rows are currently published. Rates appear after authorized staff syncs provider data.")]));}
    else if(page==="guidance"){const catalogue=await request("farmer/crop-catalogue",{token:session.token});if(sequence!==pageRenderSequence)return;c.append(cardSection("Published Advisories",[itemsCards(listOf(d.advisories),x=>x.title,x=>`${x.category||"Advisory"} · ${x.crop||"All crops"} · ${x.message||""}`)]),cardSection("Crop Catalogue",[gridTable(["Crop","Category","Season","Suitable Soil","Duration"],listOf(catalogue.body?.data),x=>[x.crop_name,x.crop_type,x.ideal_season,x.recommended_soil,x.duration_days?`${x.duration_days} days`:"—"],"No active crop catalogue entries have been published.")]));}
    else if(page==="profile"){const p=d.profile||{},pairs=[["Name",p.name],["Email",p.email],["Phone",p.phone],["Farmer ID",p.farmer_code],["Employee ID",p.employee_id],["KYC status",p.kyc_status],["Village",p.village],["District",p.district],["State",p.state],["Total acreage",p.total_acreage?`${p.total_acreage} acres`:null]],dl=elNode("dl",null,"portal-profile-grid");pairs.forEach(([k,v])=>{if(v){dl.append(elNode("dt",k),elNode("dd",v));}});c.append(cardSection("Account Profile",[dl]));}
    else if(page==="queue"){c.append(cardSection("Assigned Requests",[gridTable(["Farmer","District","Request","Category","Priority","Status","Received"],listOf(d.tasks),x=>[x.farmer_name,x.farmer_district,x.title,x.category,x.priority,x.status,date(x.created_at)],"No requests are currently assigned to your account.")]));}
    else if(page==="accounts"||page==="farmers"){const result=await request(page==="farmers"?"admin/accounts?role=FARMER":"admin/accounts",{token:session.token});if(sequence!==pageRenderSequence)return;const accounts=listOf(result.body?.data);c.append(cardSection(page==="farmers"?"Farmer Directory":"Provisioned Accounts",[gridTable(["Name","Role","Email","Phone","District","KYC","Status"],accounts,x=>[x.name,x.role,x.email,x.phone,x.district,x.kyc_status,x.status||(x.active?"ACTIVE":"INACTIVE")],"No matching accounts are available from the live server.")]));}
    else if(page==="requests"){c.append(cardSection("Farmer Request Queue",[gridTable(["Farmer","District","Request","Category","Priority","Status","Received"],listOf(d.requests),x=>[x.farmer_name,x.farmer_district,x.title,x.category,x.priority,x.status,date(x.created_at)],"No farmer requirements have been submitted.")]));}
    else if(page==="activity"||page==="roles-logs"){let auditRows=listOf(d.activity);if(session.role!=="ADMIN"){const result=await request("admin/audit-logs",{token:session.token});if(result.ok)auditRows=listOf(result.body?.data);}if(sequence!==pageRenderSequence)return;c.append(cardSection(page==="roles-logs"?"Staff Accounts & Activity":"Recent Activity",[gridTable(["Person","Role","Action","Details","Time"],auditRows,x=>[x.user_name||x.actor_name,x.user_role||x.actor_role,x.action_type||x.action,x.description||x.entity_type,date(x.created_at||x.timestamp)],"No platform activity records are available.")]));}
    else if(page==="past-audits"){const result=await request("admin/past-audits",{token:session.token});if(sequence!==pageRenderSequence)return;if(!result.ok){c.append(empty("Audit queue unavailable","The server could not load audit requests."));return;}const audits=listOf(result.body?.data);c.append(cardSection("Locked Record Unlock Queue",[gridTable(["Audit ID","Farmer ID","Seasonal Record","Field","Locked Value","Requested Value","Status","Submitted"],audits,x=>[x.audit_code,x.farmer_id,`${x.target_table} #${x.target_record_id}`,x.field_name,x.old_value,x.requested_value,x.status,date(x.created_at)],"No past-record audit requests are available.",x=>{if(["APPROVED","REJECTED"].includes(String(x.status).toUpperCase()))return elNode("span",x.status);const button=elNode("button","Review & approve","btn btn-outline");button.type="button";button.addEventListener("click",async()=>{if(!window.confirm("Approve this locked historical record update? The server will apply it and write an audit entry."))return;const note=window.prompt("Required admin verification note:");if(!note?.trim())return;button.disabled=true;try{const result=await request(`admin/past-audits/${encodeURIComponent(x.id)}/unlock`,{method:"POST",data:{note:note.trim()},token:session.token});if(!result.ok)throw new Error();await renderPage("past-audits");el("portal-status").textContent="Record approved and audit log updated.";}catch{button.disabled=false;el("portal-status").textContent="Could not approve this request. Refresh and check administrator permissions.";}});return button;})]));}
    else if(page==="future-plan"){const result=await request("admin/future-plan",{token:session.token}),data=result.body?.data||{};if(sequence!==pageRenderSequence)return;if(!result.ok){c.append(empty("Planning data unavailable","The server could not load planning records."));return;}c.append(cardSection("Aggregated Crop & Input Demand Forecast",[gridTable(["Season","Year","Crop","Acres","Planned Farmers","Projected Yield","Input Budget"],listOf(data.goals),x=>[x.target_season,x.target_year,x.crop_name,x.acreage,x.farmer_count,`${x.projected_yield_qtl||0} qtl`,money(x.planned_input_cost_inr)],"No future crop plans are stored in the live database.")]),cardSection("Cold Storage Utilization",[gridTable(["Facility","Capacity","Booked Quantity"],listOf(data.storage),x=>[x.facility_name,`${x.total_capacity_qtl||0} qtl`,`${x.booked_qtl||0} qtl`],"No cold storage bookings are stored in the live database.")]),cardSection("Seasonal Advisories",[gridTable(["Advisory","Category","Crop","District","Status","Published"],listOf(data.advisories),x=>[x.title,x.category,x.crop,x.district,x.status,date(x.created_at)],"No advisories are stored in the live database.")]));}
    else if(page==="settings"){const p=portalData.profile||{},pairs=[["Name",p.name],["Email",p.email],["Phone",p.phone],["Role",p.role||session.role],["District",p.district]],dl=elNode("dl",null,"portal-profile-grid");pairs.forEach(([k,v])=>{dl.append(elNode("dt",k),elNode("dd",v||"Not provided by server"));});c.append(cardSection("Administrator Identity",[dl]),empty("System controls unavailable","Only account details exposed by the live server are shown here."));}
  }
  function showPortal(role, token) {
    const group=roles[role];session={role,token};portalData={};portalDataLoaded=false;el("login-form").reset();clearOtp();el("login-status").textContent="";el("sign-in").hidden=true;el("portal-view").hidden=false;el("portal-title").textContent=`${group} portal`;el("portal-title").focus();el("portal-user-label").textContent="Loading account…";buildPortalNav(role);activePage="overview";clearRegistration();if(role==="SUPER_ADMIN"&&registration.enabled)void showReviews();void loadPortalData();
  }

  async function onSubmit(event) {
    event.preventDefault();
    if (loginPending || session) return;
    const path = endpoints[el("portal").value];
    const identifier = el("identifier").value.trim();
    const password = el("password").value;
    const mathAnswer = el("math-answer").value.trim();
    if (!question || !/^\d{1,2}$/.test(mathAnswer)) {
      el("login-status").textContent = "Answer the security question before signing in.";
      return;
    }
    if (!path || !identifier || !password) {
      el("login-status").textContent = "Enter your email, username, or phone number and password.";
      return;
    }
    loginPending = true;
    el("login-fields").disabled = true;
    el("login-status").textContent = "Signing in…";
    try {
      const payload = { identifier, password, questionId: question.id, mathAnswer };
      const login = await request(path, {method: "POST", data: payload});
      const result = login.body?.data;
      if (!login.ok || typeof result?.token !== "string" || !result.token ||
          !Object.hasOwn(roles, result.role) || roles[result.role].toLowerCase() !== el("portal").value || result.forcePasswordChange === true) {
        el("login-status").textContent = failureMessage(login);
        return;
      }
      const checked = await request("session", {token: result.token});
      if (!checked.ok || checked.body.data?.role !== result.role) {
        el("login-status").textContent = "Your session could not be verified. Please sign in again.";
        return;
      }
      showPortal(result.role, result.token);
    } catch {
      el("login-status").textContent = "Cannot reach the Smart Krishi server. Check your connection and try again.";
    } finally {
      loginPending = false;
      el("login-fields").disabled = false;
      if (!session) void refreshQuestion({ keepMessage: true });
      el("password").value = "";
    }
  }

  const registration = {enabled: false, inPerson: false};
  let applicationQuestion = null;
  let registrationVersion = 0;
  function clearRegistration() {
    registrationVersion++;
    for (const id of ["apply","enroll","activate"]) el(id).reset();
    el("activate").hidden = true;
    el("enroll").hidden = false;
    el("setup-key").textContent = "";
    el("registration-status").textContent = "";
    el("activation").open = false;
    el("registration").open = false;
  }

  async function nextApplicationQuestion() {
    applicationQuestion = null;
    const label = el("request-question");
    el("apply").elements.mathAnswer.value = "";
    label.textContent = "Loading question…";
    try {
      const {body} = await request("auth/login-question");
      const q = body.data;
      applicationQuestion = q.id;
      label.textContent = "Security check: " + q.left + " + " + q.right + " = ?";
    } catch { label.textContent = "Try New question."; }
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
    if (registration.enabled && el("registration").open) void nextApplicationQuestion();
  }

  async function register(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector("button[type=submit]") || form.querySelector("button");
    const status = el("registration-status");
    const version = registrationVersion;
    const data = Object.fromEntries(new FormData(form));
    const action = form.id;
    if (action === "apply") data.questionId = applicationQuestion;
    if (action === "activate") data.activationCode = el("enroll").elements.activationCode.value;
    button.disabled = true;
    status.textContent = "Please wait…";
    try {
      const path = "auth/registration" + (action === "apply" ? "" : "/" + action);
      const res = await request(path, {method:"POST",data});
      if (session || version !== registrationVersion) return;
      if (!res.ok) {
        status.textContent = action === "apply" ? "Check your mobile number and answer the new question."
          : "Check your code and password. If the code expired or you reached five attempts, return to your office.";
        return;
      }
      if (action === "apply") {
        form.reset();
        status.textContent = "Request received. New applications await verification. Existing accounts are unchanged.";
      } else if (action === "enroll") {
        form.hidden = true;
        el("setup-key").textContent = res.body.data.setupKey;
        el("activate").hidden = false;
        status.textContent = "";
      } else {
        clearRegistration();
        el("portal").value = "farmer";
        clearOtp();
        el("identifier").value = res.body.data.farmerId;
        el("password").value = "";
        el("login-status").textContent = "Activated. Save your farmer ID and sign in with your password.";
        void refreshQuestion({keepMessage:true});
        el("identifier").focus();
      }
    } catch { if (version === registrationVersion) status.textContent = "Connection failed. Check your connection."; }
    finally {
      button.disabled = false;
      if (action === "apply" && !session) void nextApplicationQuestion();
      if (action === "activate") form.reset();
    }
  }

  async function showReviews() {
    const current = session;
    if (current?.role !== "SUPER_ADMIN") return;
    const list = el("review-list");
    el("reviews").hidden = false;
    list.textContent = "Loading applications…";
    try {
      const result = await request("admin/registrations", {token: current.token});
      if (session !== current) return;
      if (!result.ok) throw new Error();
      list.textContent = result.body.data.length ? "" : "No applications awaiting activation.";
      for (const row of result.body.data) {
        const card = document.createElement("article");
        card.textContent = [row.full_name,row.mobile,row.district,row.state_name,row.status].join(" · ");
        list.append(card);
        if (!registration.inPerson || !row.reviewable) continue;
        const label = document.createElement("label");
        const check = document.createElement("input");
        check.type = "checkbox";
        label.append(check," I verified identity and phone ownership in person.");
        const button = document.createElement("button");
        button.className = "btn btn-primary";
        button.textContent = "Approve and issue private code";
        button.disabled = true;
        check.onchange = () => { button.disabled = !check.checked; };
        const output = document.createElement("output");
        output.hidden = true;
        button.onclick = async () => {
          if (current !== session || !check.checked) return;
          button.disabled = check.disabled = true;
          output.hidden = false;
          try {
            const res = await request("admin/registrations/" + row.id + "/verify", {
              token:current.token, method:"POST", data:{verifiedInPerson:true}
            });
            if (session !== current) return;
            if (!res.ok) throw new Error();
            output.textContent = "Hand over privately now. Valid 30 minutes. " + res.body.data.activationCode;
            button.textContent = "Hide code";
            button.disabled = false;
            button.onclick = () => card.remove();
            setTimeout(() => card.remove(), 60000);
          } catch { output.textContent = "Refresh the queue. Approval requires a recent authenticator sign-in."; }
        };
        card.append(label,button,output);
      }
    } catch { if (session === current) list.textContent = "Could not load applications. Please sign in again."; }
  }

  el("refresh-reviews").onclick = showReviews;
  el("new-request-question").onclick = nextApplicationQuestion;
  el("registration").ontoggle = () => {
    if (!el("registration").open) clearRegistration();
    else if (registration.enabled) void nextApplicationQuestion();
  };
  el("activation").ontoggle = () => {
    if (!el("activation").open && el("setup-key").textContent) clearRegistration();
  };
  for (const id of ["apply","enroll","activate"]) el(id).addEventListener("submit", register);
  window.addEventListener("pagehide", clearRegistration);

  el("login-form").addEventListener("submit", onSubmit);
  el("portal").addEventListener("change", () => {
    clearOtp();
    el("password").value = "";
    el("login-status").textContent = "";
    void refreshQuestion();
  });
  el("reload-question").addEventListener("click", () => void refreshQuestion());
  el("sign-out").addEventListener("click", () => signOut());
  el("settings-button").addEventListener("click", () => void renderPage("settings"));
  try {
    api = configuredApi();
    void loadRegistration();
    el("login-fields").disabled = false;
    void refreshQuestion();
  } catch (error) {
    el("login-status").textContent = error.message;
  }
})();
