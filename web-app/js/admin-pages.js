(() => {
  "use strict";

  function node(tag, text, className) {
    const item = document.createElement(tag);
    if (text != null) item.textContent = String(text);
    if (className) item.className = className;
    return item;
  }
  const list = value => Array.isArray(value) ? value : [];
  const amount = value => Number(value || 0);
  const sum = (rows, field) => rows.reduce((total, row) => total + amount(row[field]), 0);
  const money = value => new Intl.NumberFormat("en-IN", {style:"currency",currency:"INR",maximumFractionDigits:0}).format(amount(value));
  const date = value => value ? new Date(value).toLocaleDateString("en-IN") : "—";
  function button(label, action, primary = false) {
    const item = node("button", label, "btn " + (primary ? "btn-primary admin-action" : "btn-outline"));
    item.type = "button";
    item.addEventListener("click", action);
    return item;
  }
  function card(title, ...contents) {
    const item = node("section", null, "portal-card admin-card");
    item.append(node("h2", title), ...contents);
    return item;
  }
  function empty(message) {
    return node("p", message, "admin-empty");
  }
  function table(headers, rows, values, action, message = "No records for these filters.") {
    const container = node("div", null, "portal-table-wrap");
    const item = node("table", null, "portal-table admin-table");
    const header = node("tr");
    for (const name of headers) header.append(node("th", name));
    if (action) header.append(node("th", "Action"));
    const head = node("thead");
    head.append(header); item.append(head);
    const body = node("tbody");
    for (const row of rows) {
      const line = node("tr");
      for (const value of values(row)) {
        const cell = node("td");
        if (value instanceof Node) cell.append(value);
        else cell.textContent = value == null || value === "" ? "—" : String(value);
        line.append(cell);
      }
      if (action) { const cell = node("td"); cell.append(action(row)); line.append(cell); }
      body.append(line);
    }
    if (!rows.length) {
      const line = node("tr");
      const cell = node("td", message, "admin-empty-cell");
      cell.colSpan = headers.length + (action ? 1 : 0);
      line.append(cell); body.append(line);
    }
    item.append(body); container.append(item);
    return container;
  }
  function status(value) {
    const text = value || "Unknown";
    const badge = node("span", text.replaceAll("_", " "), "admin-status");
    if (["VERIFIED","APPROVED","ACTIVE","RESOLVED","FULFILLED","PUBLISHED"].includes(text)) badge.classList.add("positive");
    if (["SUSPENDED","REJECTED","FLAGGED","CRITICAL"].includes(text)) badge.classList.add("negative");
    return badge;
  }
  function stats(items) {
    const grid = node("div", null, "portal-stat-grid admin-stats");
    for (const [name, value, detail, action] of items) {
      const item = node(action ? "button" : "article", null, "portal-stat-card");
      if (action) { item.type = "button"; item.addEventListener("click", action); }
      item.append(node("p", name, "portal-stat-label"), node("strong", value, "portal-stat-value"));
      if (detail) item.append(node("p", detail, "portal-stat-detail"));
      grid.append(item);
    }
    return grid;
  }
  function select(label, options, value, onChange) {
    const field = node("label", label, "portal-field admin-filter");
    const input = node("select");
    for (const [key, text] of options) {
      const option = node("option", text);
      option.value = key; input.append(option);
    }
    input.value = value;
    input.addEventListener("change", () => onChange(input.value));
    field.append(input);
    return field;
  }
  function districtOptions(rows) {
    return [["", "All districts"], ...list(rows).map(row => [row.district, row.district])];
  }
  function searchField(placeholder, value, onSearch) {
    const form = node("form", null, "admin-search");
    const field = node("label", "Search", "portal-field admin-filter");
    const input = node("input");
    input.type = "search"; input.placeholder = placeholder; input.value = value;
    field.append(input); form.append(field);
    const submit = node("button", "Search", "btn btn-outline"); submit.type = "submit"; form.append(submit);
    form.addEventListener("submit", event => { event.preventDefault(); onSearch(input.value.trim()); });
    return form;
  }
  function toolbar(...children) {
    const item = node("div", null, "admin-toolbar");
    item.append(...children);
    return item;
  }
  function chart(rows, label, value, color = "", maximum = null) {
    if (!rows.length) return empty("Chart will populate when records are available.");
    const root = node("div", null, "admin-chart");
    const max = maximum || Math.max(1, ...rows.map(value));
    for (const row of rows) {
      const entry = node("div", null, "admin-chart-row");
      const heading = node("div", null, "admin-chart-caption");
      heading.append(node("span", label(row)), node("strong", value(row)));
      const bar = node("progress", null, color);
      bar.max = max; bar.value = value(row); bar.setAttribute("aria-label", label(row));
      entry.append(heading, bar); root.append(entry);
    }
    return root;
  }
  async function data(request, path, options) {
    const result = await request(path, options);
    if (!result.ok || result.body?.data == null) throw new Error("Server request failed");
    return result.body.data;
  }
  function csvCell(value) {
    const text = String(value ?? "");
    const safe = /^[\t\r\n ]*[=+\-@]/.test(text) ? "'" + text : text;
    return '"' + safe.replaceAll('"', '""') + '"';
  }
  function csvDownload(name, rows) {
    const file = new Blob(["\uFEFF", rows.map(row => row.map(csvCell).join(",")).join("\r\n")], {type:"text/csv;charset=utf-8"});
    const url = URL.createObjectURL(file), link = node("a");
    link.href = url; link.download = name; document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  function errorMessage(root, error) {
    if (error.name === "AbortError") return;
    root.replaceChildren(card("Unable to load server records", empty("The request failed. Select this page again to retry.")));
  }
  function advisoryForm(request, districts, onSuccess) {
    const form = node("form", null, "portal-form admin-advisory");
    const district = node("select");
    for (const [key, title] of [["ALL","All districts"], ...districtOptions(districts).slice(1)]) {
      const opt = node("option", title); opt.value = key; district.append(opt);
    }
    const crop = node("input"); crop.value = "ALL"; crop.required = true; crop.maxLength = 140;
    const category = node("input"); category.required = true; category.maxLength = 80;
    const message = node("textarea"); message.required = true; message.maxLength = 250; message.rows = 4;
    for (const [label, field] of [["Target district",district],["Target crop (ALL for every crop)",crop],["Advisory category",category],["Notice to farmers",message]]) {
      const wrapper = node("label", label, "portal-field"); wrapper.append(field); form.append(wrapper);
    }
    const result = node("p", "", "portal-status"); result.setAttribute("role","status");
    const submit = node("button","Publish to farmer portal","btn btn-primary"); submit.type = "submit";
    form.append(submit,result);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      if (!window.confirm("Publish this notice to the selected farmers' app?")) return;
      submit.disabled = true;
      try {
        const saved = await data(request,"admin/advisories",{method:"POST",data:{district:district.value,crop:crop.value,category:category.value,message:message.value}});
        form.reset(); result.textContent = "Published. Matching farmer accounts: " + saved.recipients;
        if (onSuccess) onSuccess();
      } catch { result.textContent = "The advisory was not published. Please retry."; }
      finally { submit.disabled = false; }
    });
    return form;
  }
  async function dashboard(root, request, navigate, initial, active) {
    let district = "", search = "", filter = "", current = initial, generation = 0;
    let advisoryOpen = false;
    function draw() {
      if (!active()) return;
      const d = current, requests = list(d.requests), activity = list(d.activity);
      const matching = requests.filter(row =>
        (!filter || row.status === filter) &&
        (!search || [row.farmer_name,row.farmer_district,row.title,row.category,row.req_code].join(" ").toLowerCase().includes(search.toLowerCase())));
      const filters = toolbar(
        searchField("Farmer, district, request…", search, value => { search = value; draw(); }),
        select("District", districtOptions(d.districts), district, value => { district = value; void load(); }),
        button("+ Create advisory", () => { advisoryOpen = !advisoryOpen; draw(); }, true)
      );
      root.replaceChildren(filters, stats([
        ["Registered farmers", d.farmerStats?.farmers ?? "—", "Farmer registry", () => navigate("farmers")],
        ["Open past audits", d.openAudits ?? "—", "Awaiting decision", () => navigate("past-audits")],
        ["Pending requirements", d.pendingRequests ?? "—", "Farmer requests", () => navigate("requirements")],
        ["Active advisories", d.activeAdvisories ?? "—", "Published notices", () => navigate("future-plan")]
      ]));
      if (advisoryOpen) root.append(card("Publish district advisory", advisoryForm(request,d.districts,()=>{ advisoryOpen=false; void load(); })));
      const charts = node("div", null, "admin-two-columns");
      charts.append(
        card("Farmer issues by category", chart(list(d.issues), r=>r.category || "Uncategorized", r=>amount(r.total))),
        card("District performance & acreage", chart(list(d.districtPerformance), r=>(r.district||"Unspecified")+" · "+(r.farmers?Math.round(100*r.verified/r.farmers):0)+"% verified", r=>r.farmers?Math.round(100*r.verified/r.farmers):0,"",100), table(["District","Farmers","KYC verified","Acres"],list(d.districtPerformance), r=>[r.district,r.farmers,r.verified,r.acreage],null,"No district performance records."))
      );
      const statusOptions = [["","All statuses"], ...[...new Set(requests.map(x=>x.status).filter(Boolean))].sort().map(x=>[x,x.replaceAll("_"," ")])];
      root.append(charts, card("Recent district requests",
        toolbar(select("Status", statusOptions, filter, value=>{ filter=value; draw(); })),
        table(["Farmer / ID","District","Request","Priority","Status","Received"], matching, r=>[r.farmer_name,r.farmer_district,r.title,status(r.priority),status(r.status),date(r.created_at)],()=>button("View queue",()=>navigate("requirements")))),
        card("Recent platform activity",table(["Actor","Action","Details","Date"],activity,r=>[r.user_name,r.action_type,r.description,date(r.created_at)])));
    }
    async function load() {
      const seq = ++generation;
      try { current = await data(request,"admin/overview?" + new URLSearchParams({district})); if(seq===generation) draw(); }
      catch (error) { if(active() && seq===generation) errorMessage(root,error); }
    }
    draw();
  }

  async function directory(root, request, active) {
    let district="", search="", page=0, current, selected=null, generation=0;
    const size=15;
    const headers=["Farmer & ID","District / village","Acreage & crops","KYC","Account"];
    const values=r=>[r.name + " · " + r.farmer_code,[r.district,r.village].filter(Boolean).join(" / "),[r.total_acreage==null?"—":r.total_acreage+" ac",r.crops].filter(Boolean).join(" · "),r.kyc_status,r.status];
    const path=(page,size)=>"admin/farmer-directory?"+new URLSearchParams({district,search,page,size});
    async function exportRegistry() {
      try {
        const rows=[]; let p=0, total;
        do {
          const batch=await data(request,path(p++,200)); rows.push(...batch.items); total=Number(batch.stats.total);
          if (!batch.items.length) break;
        } while(rows.length<total);
        await data(request,"admin/exports",{method:"POST",data:{kind:"REGISTRY",format:"CSV",scope:"District "+(district||"All")+"; search "+(search||"All")}});
        csvDownload("farmer-registry.csv",[headers,...rows.map(values)]);
      } catch { if(active()) window.alert("Registry export failed. Please try again."); }
    }
    function draw() {
      if (!active()) return;
      const rows=list(current.items), stat=current.stats;
      const maxPages=Math.max(1,Math.ceil(amount(stat.total)/size));
      const detail=node("div");
      const choose=farmer=>{selected=farmer; draw();};
      if (!selected) detail.append(empty("Select a farmer from the directory to review their profile and KYC."));
      else {
        const row=selected;
        const info=node("dl",null,"portal-profile-grid");
        const fields=[["Farmer ID",row.farmer_code],["District / village",[row.district,row.village].filter(Boolean).join(" / ")],["Land",row.total_acreage==null?null:row.total_acreage+" acres"],["Survey number",row.rtc_survey_no],["AgriStack linked",row.agristack_linked?"Yes":"No"],["Bank",row.bank_last4?[row.bank_name,"•••• "+row.bank_last4].filter(Boolean).join(" "):null],["DBT",row.dbt_enabled?"Enabled":"Not enabled"],["Net ledger",money(row.net_ledger)]];
        for(const [key,value] of fields) info.append(node("dt",key),node("dd",value||"—"));
        const note=node("textarea"); note.placeholder="Required verification / account action note"; note.maxLength=500; note.rows=3;
        const feedback=node("p","", "portal-status");
        const decision=async choice=>{
          if(!note.value.trim()){feedback.textContent="Enter the verification or account action note.";return;}
          if(!window.confirm("Apply this decision to "+row.name+"?"))return;
          try {await data(request,"admin/farmer-directory/"+row.id+"/decision",{method:"POST",data:{decision:choice,reason:note.value.trim()}}); selected=null; await load();}
          catch {feedback.textContent="The decision was not saved. Please retry.";}
        };
        detail.append(node("h3",row.name),status(row.kyc_status),info,note,
          button("Grant master KYC approval",()=>void decision("APPROVE_KYC"),true),
          button(row.status==="SUSPENDED"?"Reactivate account":"Suspend account",()=>void decision(row.status==="SUSPENDED"?"REACTIVATE":"SUSPEND")),feedback);
      }
      const pager=toolbar(node("span","Page "+(page+1)+" of "+maxPages+" · "+stat.total+" records"),
        button("Previous",()=>{if(page>0){page--;selected=null;void load();}}),
        button("Next",()=>{if(page+1<maxPages){page++;selected=null;void load();}}));
      const columns=node("div",null,"admin-split");
      columns.append(card("District master directory", table(headers,rows,r=>{const v=values(r);v[3]=status(r.kyc_status);v[4]=status(r.status);return v;},r=>button("Review",()=>choose(r)),"No registered farmers match these filters."),pager),
        card("Master profile & KYC action",detail));
      root.replaceChildren(toolbar(searchField("Farmer ID, name, village…",search,value=>{search=value;page=0;selected=null;void load();}),select("District",districtOptions(current.districts),district,value=>{district=value;page=0;selected=null;void load();}),button("Export registry (CSV)",()=>void exportRegistry(),true)),
        stats([["Total registered",stat.total],["KYC verified",stat.verified],["Pending KYC review",stat.pending],["Suspended / flagged",stat.suspended]]),columns);
    }
    async function load(){
      const seq=++generation;
      try{const result=await data(request,path(page,size));if(seq===generation){current=result;draw();}}
      catch(error){if(active()&&seq===generation)errorMessage(root,error);}
    }
    root.replaceChildren(empty("Loading farmer registry…")); await load();
  }

  async function reports(root, request, active) {
    let district="", year="0", current, generation=0;
    const years=[["0","All years"],...Array.from({length:11},(_,i)=>String(new Date().getFullYear()-i)).map(x=>[x,x])];
    function draw(){
      if(!active())return;
      const financials=list(current.financials), requestRows=list(current.requests), history=list(current.history);
      const income=sum(financials,"revenue_inr"), cost=sum(financials,"cost_inr");
      const grouped=new Map();
      for(const row of requestRows) grouped.set(row.category || "Uncategorized",(grouped.get(row.category || "Uncategorized")||0)+amount(row.total));
      const mix=[...grouped].map(([category,total])=>({category,total})).sort((a,b)=>b.total-a.total);
      const exportReport=async format=>{
        try{
          await data(request,"admin/exports",{method:"POST",data:{kind:"REPORT",format,scope:(district||"All districts")+" · "+(year==="0"?"All years":year)}});
          if(format==="PDF"){window.print();}
          else csvDownload("district-report.csv",[
            ["District",district||"All districts"],["Year",year==="0"?"All years":year],
            ["Recorded yield (qtl)",current.metrics.yield_qtl],["Year","Revenue (INR)","Cost (INR)","Net margin (INR)"],
            ...financials.map(r=>[r.year,r.revenue_inr,r.cost_inr,amount(r.revenue_inr)-amount(r.cost_inr)]),
            [],["Request category","Status","Total"],...requestRows.map(r=>[r.category,r.status,r.total])]);
          void load();
        }catch{if(active())window.alert("Report export failed. Please retry.");}
      };
      const filters=toolbar(select("Reporting year",years,year,value=>{year=value;void load();}),select("District",districtOptions(current.districts),district,value=>{district=value;void load();}),button("Generate CSV report",()=>void exportReport("CSV"),true),button("Print / save PDF",()=>void exportReport("PDF")));
      const charts=node("div",null,"admin-split");
      const ledger=node("div",null,"admin-financial-chart");
      if(!financials.length)ledger.append(empty("No ledger transactions recorded for this period."));
      else {
        const max=Math.max(1,...financials.flatMap(r=>[amount(r.revenue_inr),amount(r.cost_inr)]));
        for(const row of financials){
          const block=node("div",null,"admin-financial-row");
          block.append(node("strong",row.year));
          for(const [label,key,cls] of [["Revenue","revenue_inr",""],["Cost","cost_inr","cost"]]){
            const line=node("div",null,"admin-chart-row"),caption=node("div",null,"admin-chart-caption"),bar=node("progress",null,cls);
            caption.append(node("span",label),node("strong",money(row[key])));bar.max=max;bar.value=Math.max(0,amount(row[key]));bar.setAttribute("aria-label",label+" "+row.year);line.append(caption,bar);block.append(line);
          }
          block.append(node("small","Net margin "+money(amount(row.revenue_inr)-amount(row.cost_inr))));ledger.append(block);
        }
      }
      charts.append(card("Multi-year crop profit & cost trend",ledger),card("Issue and request mix",chart(mix,r=>r.category,r=>r.total,"cost")));
      root.replaceChildren(filters,stats([["Average audit resolution",current.metrics.avg_audit_days==null?"—":Number(current.metrics.avg_audit_days).toFixed(1)+" days",current.metrics.approved_audits+" approved audits"],["Recorded claims recovered",money(current.metrics.recovered_claims)],["District yield recorded",amount(current.metrics.yield_qtl)+" qtl"],["Reports exported",current.metrics.export_count,"All recorded exports"]]),charts,
        card("Revenue, costs & margins",stats([["Recorded revenue",money(income)],["Recorded expenses",money(cost)],["Net margin",money(income-cost)]]),table(["Year","Revenue (INR)","Cost (INR)","Net margin (INR)"],financials,r=>[r.year,money(r.revenue_inr),money(r.cost_inr),money(amount(r.revenue_inr)-amount(r.cost_inr))])),
        card("Request resolution breakdown",table(["Category","Status","Requests"],requestRows,r=>[r.category,status(r.status),r.total])),
        card("Compliance export activity",table(["Format","Scope","Generated by","Date"],history,r=>[r.format,r.scope,r.generated_by,date(r.created_at)],null,"No reports have been exported yet.")));
    }
    async function load(){
      const seq=++generation;
      try{const result=await data(request,"admin/reports?"+new URLSearchParams({district,year}));if(seq===generation){current=result;draw();}}
      catch(error){if(active()&&seq===generation)errorMessage(root,error);}
    }
    root.replaceChildren(empty("Loading reports…"));await load();
  }
  window.SmartKrishiAdminPages = Object.freeze({dashboard,directory,reports,advisoryForm});
})();
