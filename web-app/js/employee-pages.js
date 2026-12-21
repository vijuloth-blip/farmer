(() => {
  "use strict";
  const {node,list,amount,sum,money,date,button,card,empty,table,status,stats,select,searchField,toolbar,chart,csvDownload}=window.SmartKrishiAdminPages.ui;
  const fieldRoles=["FIELD_OFFICER","BLOCK_OFFICER"], farmersRoles=[...fieldRoles,"AGRONOMIST","SOIL_LAB_TECH"];
  const capabilities={
    overview:()=>true, farmers:r=>farmersRoles.includes(r), inspections:r=>farmersRoles.includes(r),
    queue:r=>[...fieldRoles,"AGRONOMIST"].includes(r), tickets:r=>farmersRoles.includes(r),
    "mandi-entry":r=>[...fieldRoles,"MANDI_OPERATOR"].includes(r), "soil-labs":r=>farmersRoles.includes(r),
    reports:()=>true, profile:()=>true,
  };
  const endpoints={overview:"employee/field-dashboard",farmers:"employee/farmers",inspections:"employee/inspections",
    queue:"employee/requests",tickets:"employee/tickets","mandi-entry":"employee/mandi-entry","soil-labs":"employee/soil-labs",reports:"employee/reports",profile:"employee/profile"};
  const headings={overview:["Weekly block workload & completions","Today route & visits","Urgent farmer requests","Block quick actions"],
    farmers:["Block farmer directory","KYC verification drawer"],inspections:["Visit registry","Inspection capture panel"],queue:["Farmer requests queue","Pre-verify request"],
    tickets:["Active tickets","Chat thread","Farmer context"],"mandi-entry":["Editable commodity rates","Publish & audit summary"],"soil-labs":["Sample tracking registry","NPK result & recommendation card"],
    reports:["Monthly task breakdown","Issues by category","Generated reports & export center"],profile:["Officer identity & territory","Attendance & shift log","Security & access","Language & field preferences","Offline sync"]};
  const allowed=(page,role)=>capabilities[page]?.(role)===true;
  function paths(role){return Object.keys(endpoints).filter(p=>allowed(p,role)).map(p=>endpoints[p]);}
  async function data(request,path,options){
    const r=await request(path,options);
    if(!r.ok||r.body?.data==null)throw new Error(r.body?.message||"Request failed. Please retry.");
    return r.body.data;
  }
  function grid(...children){const g=node("div",null,"admin-split");g.append(...children);return g;}
  function details(fields){const d=node("dl",null,"portal-profile-grid");for(const [k,v] of fields)d.append(node("dt",k),node("dd",v??"—"));return d;}
  function options(items){return items.map(r=>[String(r.id),r.name||r.plot_name||r.sample_code]);}
  function form(fields,label,save){
    const f=node("form",null,"admin-editor");
    for(const spec of fields){
      const [key,title,type="text",value="",required=true]=spec;
      const wrapper=node("label",title,"portal-field");
      const control=node(Array.isArray(type)?"select":type==="textarea"?"textarea":"input");
      control.name=key;control.required=required;
      if(Array.isArray(type)){
        const option=node("option","Select…");option.value="";control.append(option);
        for(const [k,v] of type){const o=node("option",v);o.value=k;control.append(o);}
        control.value=value;
      }else if(type==="checkbox"){control.type=type;control.checked=value===true;control.required=false;}
      else if(type!=="textarea"){control.type=type;control.value=value;if(type==="number")control.step="any";}
      else {control.value=value;control.rows=3;}
      wrapper.append(control);f.append(wrapper);
    }
    const msg=node("p","","portal-status");msg.setAttribute("role","status");
    const action=node("button",label,"btn btn-primary");action.type="submit";f.append(action,msg);
    f.addEventListener("submit",async e=>{
      e.preventDefault();if(action.disabled)return;
      action.disabled=true;msg.textContent="Saving…";
      const values=Object.fromEntries(new FormData(f));
      for(const c of f.querySelectorAll('[type="checkbox"]'))values[c.name]=String(c.checked);
      try {await save(values,f);msg.textContent="Saved.";}
      catch(error){msg.textContent=error.message||"Could not save. Please retry.";}
      finally{action.disabled=false;}
    });
    return f;
  }
  function filters(rows,villageField,searchFields,render){
    let term="",village="";
    const draw=()=>render(rows.filter(x=>(!village||x[villageField]===village)&&searchFields.map(k=>x[k]||"").join(" ").toLowerCase().includes(term.toLowerCase())));
    const picks=[["","All villages"],...[...new Set(rows.map(r=>r[villageField]).filter(Boolean))].sort().map(v=>[v,v])];
    return {draw,bar:toolbar(searchField("Search records",term,v=>{term=v;draw();}),select("Village",picks,village,v=>{village=v;draw();}))};
  }
  async function locationFields(f){
    const coordinates=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,()=>reject(new Error("GPS unavailable. Allow location permission or enter measured coordinates.")),{enableHighAccuracy:true,timeout:15000}));
    f.elements.lat.value=coordinates.coords.latitude.toFixed(7);f.elements.lng.value=coordinates.coords.longitude.toFixed(7);
  }
  async function compressedPhoto(file){
    if(!file||!file.size)return "";
    const bitmap=await createImageBitmap(file),canvas=document.createElement("canvas");
    const scale=Math.min(1,1280/Math.max(bitmap.width,bitmap.height));
    canvas.width=Math.max(1,Math.round(bitmap.width*scale));canvas.height=Math.max(1,Math.round(bitmap.height*scale));
    canvas.getContext("2d").drawImage(bitmap,0,0,canvas.width,canvas.height);bitmap.close();
    for(let q=.8;q>=.29;q-=.1){
      const encoded=canvas.toDataURL("image/jpeg",q);if(encoded.length*3/4<350*1024)return encoded;
    }
    throw new Error("Choose a smaller photo.");
  }
  function draftDb(){return new Promise((resolve,reject)=>{
    const r=indexedDB.open("smart-krishi-employee-drafts",1);
    r.onupgradeneeded=()=>r.result.createObjectStore("visits",{keyPath:"id"});
    r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(new Error("Offline storage unavailable"));
  });}
  async function draftAction(mode,callback){
    const db=await draftDb();
    try{return await new Promise((resolve,reject)=>{
      const tx=db.transaction("visits",mode),request=callback(tx.objectStore("visits"));
      tx.oncomplete=()=>resolve(request.result);tx.onerror=()=>reject(new Error("Offline storage failed"));tx.onabort=()=>reject(new Error("Offline storage cancelled"));
    });}finally{db.close();}
  }
  async function ownDrafts(owner){return list(await draftAction("readonly",s=>s.getAll())).filter(x=>x.owner===owner);}
  async function syncDrafts(owner,request){
    let sent=0;
    for(const draft of await ownDrafts(owner)){
      await data(request,"employee/inspections",{method:"POST",data:draft.payload});
      await draftAction("readwrite",s=>s.delete(draft.id));sent++;
    }
    return sent;
  }
  function parseCsv(text) {
    const rows=[];let row=[],cell="",quoted=false;
    for(let i=0;i<text.length;i++){
      const c=text[i];
      if(c==='"'){if(quoted&&text[i+1]==='"'){cell+='"';i++;}else quoted=!quoted;}
      else if(!quoted&&c===','){row.push(cell);cell="";}
      else if(!quoted&&(c==='\n'||c==='\r')){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);if(row.some(v=>v.trim()))rows.push(row);row=[];cell="";}
      else cell+=c;
    }
    if(quoted)throw new Error("Check CSV quoting.");
    row.push(cell);if(row.some(v=>v.trim()))rows.push(row);
    if(rows.length<2||rows.length>201)throw new Error("CSV needs a header and 1–200 data rows.");
    const header=rows.shift().map(x=>x.trim().toLowerCase().replace(/^﻿/,""));
    if(new Set(header).size!==header.length)throw new Error("Duplicate CSV headers.");
    return rows.map(r=>{if(r.length!==header.length)throw new Error("CSV row has the wrong number of columns.");return Object.fromEntries(header.map((h,i)=>[h,r[i].trim()]));});
  }
  function csvImport(name,columns,validate,save) {
    const wrapper=card(name,node("p","Required headers: "+columns.join(", ")));
    const input=node("input");input.type="file";input.accept=".csv,text/csv";
    const preview=node("div");const notice=node("p","","portal-status");
    wrapper.append(input,preview,notice);
    input.addEventListener("change",async()=>{
      preview.replaceChildren();
      try{
        const file=input.files[0];if(!file)return;
        if(file.size>512000)throw new Error("CSV must be smaller than 500 KB.");
        const rows=parseCsv(await file.text()).map((row,i)=>{
          for(const col of columns)if(!(col in row))throw new Error("Missing header "+col);
          validate(row,i+2);return row;
        });
        preview.append(table(columns,rows.slice(0,15),row=>columns.map(c=>row[c])),node("p",rows.length+" validated rows"));
        const go=button("Save "+rows.length+" records",async()=>{
          if(!confirm("Save the validated rows?"))return;go.disabled=true;let saved=0;
          try{for(const row of rows){await save(row);saved++;}notice.textContent=saved+" records saved. Refresh to see them.";}
          catch(e){notice.textContent=saved+" saved before the first failure: "+e.message+". Check existing records before importing remaining rows.";}
        },true);preview.append(go);
      }catch(e){notice.textContent=e.message;}
    });
    return wrapper;
  }
  async function mount(page,root,request,navigate,active,role,onProfile,onSignOut){
    if(!allowed(page,role)){
      root.replaceChildren(card("Access for "+role.replaceAll("_"," "),empty("This module is available to the assigned specialist role.")));return;
    }
    const shell=node("div",null,"admin-two-columns");
    for(const title of headings[page]){const sk=node("div",null,"menu-skeleton");sk.append(node("span"),node("span"),node("span"));shell.append(card(title,sk));}
    root.replaceChildren(shell);
    const get=path=>data(request,path),post=(path,body)=>data(request,path,{method:"POST",data:body});
    const refresh=()=>{if(active())navigate(page);};
    const feedback=node("p","","portal-status");
    const present=(...children)=>{if(active())root.replaceChildren(feedback,...children);};
    const download=async(name,headers,rows)=>{await post("employee/reports/export",{format:"CSV",scope:name});csvDownload(name,[headers,...rows]);};
    try {
      if(page==="overview"){
        const d=await get(endpoints[page]);if(!active())return;onProfile(d.profile);
        if(role==="MANDI_OPERATOR"){
          const rates=await get("employee/mandi-entry");if(!active())return;
          present(toolbar(button("+ Add commodity",()=>navigate("mandi-entry"),true)),stats([["Commodity records",rates.length],["Draft rates",rates.filter(x=>x.status==="DRAFT").length],["Published rates",rates.filter(x=>x.status==="VERIFIED").length],["Arrivals",sum(rates,"arrivals_qtl")+" qtl"]]),grid(card("Recent mandi entries",table(["Yard","Commodity","Date","Modal ₹/qtl","Status"],rates.slice(0,15),r=>[r.yard_name,r.commodity,date(r.market_date),r.modal_price,status(r.status)])),card("Market quick actions",button("Enter or publish rates",()=>navigate("mandi-entry")),button("Open field reports",()=>navigate("reports")))));
          return;
        }
        if(role==="SOIL_LAB_TECH"){
          const samples=await get("employee/soil-labs");if(!active())return;
          present(toolbar(button("+ Register soil sample",()=>navigate("soil-labs"),true)),stats([["Assigned farmers",d.counts.assigned],["Samples registered",samples.length],["Soil cards issued",samples.filter(x=>x.status==="CARD_ISSUED").length],["Awaiting results",samples.filter(x=>!x.published_at).length]]),grid(card("Sample workload",table(["Sample","Farmer","Lab","Status"],samples.slice(0,15),r=>[r.sample_code,r.farmer_name,r.lab_hub,status(r.status)])),card("Lab quick actions",button("Enter lab results",()=>navigate("soil-labs")),button("Soil support tickets",()=>navigate("tickets")))));
          return;
        }
        const requests=list(d.requests),tickets=list(d.tickets),visits=list(d.visits);
        const open=requests.filter(r=>!["APPROVED","RESOLVED","FULFILLED","REJECTED"].includes(r.status));
        const quick=node("div",null,"employee-quick");
        for(const [p,title] of [["farmers","Verify pending KYC"],["inspections","Log field visit"],["mandi-entry","Enter APMC rates"],["soil-labs","Register soil sample"],["tickets","Review farmer tickets"]])if(allowed(p,role))quick.append(button(title,()=>navigate(p)));
        present(toolbar(node("span",[d.profile.block,d.profile.district].filter(Boolean).join(" · ")),...(allowed("inspections",role)?[button("+ Log field visit",()=>navigate("inspections"),true)]:[])),
          stats([["Assigned farmers",d.counts.assigned],["Today's field visits",visits.length],["Pending KYC / requests",Number(d.counts.pending)+open.length],["Open farmer tickets",tickets.filter(r=>r.status!=="RESOLVED").length]]),
          ...(Number(d.counts.assigned)===0?[card("Territory assignment",empty("No farmer records are assigned. Review your assigned villages in Profile; your administrator manages territory assignments."),button("Open profile",()=>navigate("profile")))]:[]),
          grid(card("Weekly block workload & completions",chart(list(d.workload),r=>date(r.day),r=>amount(r.visits)),table(["Day","Visits","Completed"],list(d.workload),r=>[date(r.day),r.visits,r.completed])),card("Today's route & visits",table(["Visit","Farmer","Audit type","Status"],visits,r=>[r.visit_code,r.farmer_name,r.audit_type,status(r.status)]))),
          grid(card("Urgent farmer requests",table(["Farmer","Request","Priority","Status"],open.slice(0,10),r=>[r.farmer_name,r.title,status(r.priority),status(r.status)],()=>button("Review",()=>navigate("queue")))),card("Block quick actions",quick)));
      } else if(page==="farmers"){
        const d=await get(endpoints[page]);if(!active())return;
        const panel=card("KYC verification drawer",empty("Choose a farmer in your assigned villages."));
        function review(r){
          panel.replaceChildren(node("h2",r.name),status(r.kyc_status),details([["Farmer ID",r.farmer_code],["Village",r.village],["Acreage",r.total_acreage],["Aadhaar",r.aadhaar_last4?"•••• "+r.aadhaar_last4:"Unavailable"],["Bank account",r.bank_last4?"•••• "+r.bank_last4:"Unavailable"],["RTC",r.rtc_survey_no]]));
          if(fieldRoles.includes(role)){
            const fields=[["aadhaar","Verified Aadhaar in person","checkbox",false],["rtc","Verified RTC / Pahani","checkbox",false],["dbt","Verified DBT bank passbook","checkbox",false],["remarks","Officer remarks","textarea"],["decision","Decision",[["VERIFIED","Approve & verify KYC"],["REUPLOAD_REQUIRED","Request re-upload"]]]];
            panel.append(form(fields,"Save KYC decision",async b=>{await post("employee/farmers/"+r.id+"/kyc-review",b);refresh();}));
          }
        }
        const body=card("Block farmer directory");
        const f=filters(list(d.farmers),"village",["name","farmer_code","village"],visible=>{
          body.replaceChildren(node("h2","Block farmer directory"),table(["Farmer & ID","Village","Acres / crops","KYC"],visible.slice(0,15),r=>[r.name+" · "+r.farmer_code,r.village,(r.total_acreage??"—")+" ac · "+(r.crops||"—"),status(r.kyc_status)],r=>button("Review",()=>review(r))));
          if(visible.length>15){let page=0;const render=()=>{body.replaceChildren(node("h2","Block farmer directory"),table(["Farmer & ID","Village","Acres / crops","KYC"],visible.slice(page*15,(page+1)*15),r=>[r.name+" · "+r.farmer_code,r.village,(r.total_acreage??"—")+" ac · "+(r.crops||"—"),status(r.kyc_status)],r=>button("Review",()=>review(r))),toolbar(button("Previous",()=>{if(page>0){page--;render();}}),node("span","Page "+(page+1)+" of "+Math.ceil(visible.length/15)),button("Next",()=>{if((page+1)*15<visible.length){page++;render();}})));};render();}
        });
        f.draw();present(f.bar,stats([["Total assigned",d.counts.assigned],["KYC verified",d.counts.verified],["Pending KYC review",d.counts.pending],["Cultivated area",d.counts.acres+" ac"]]),grid(body,panel));
      }
      else if(page==="inspections"){
        const [rows,directory,dashboard]=await Promise.all([get(endpoints[page]),get("employee/farmers"),get("employee/field-dashboard")]);
        if(!active())return;
        const owner=dashboard.profile.emp_code;
        const drafts=await ownDrafts(owner).catch(()=>[]);
        const panel=card("Inspection capture panel");
        const farmers=options(directory.farmers);
        const fields=[["farmer","Farmer",farmers],["plot","Plot",[], "",false],["type","Audit type",role==="SOIL_LAB_TECH"?[["SOIL_SAMPLE","Soil sample pickup"]]:[["PEST","Pest check"],["PMFBY","Crop damage audit"],["IRRIGATION","Irrigation inspection"],["SOIL_SAMPLE","Soil sample collection"],["CROP_STAGE","Crop stage check"]]],["lat","Latitude","number"],["lng","Longitude","number"],["severity","Severity (0–10)","number","0"],["loss","Estimated crop loss (%)","number","0"],["cost","Estimated loss (₹)","number","0"],["notes","Officer observations","textarea"],["photo","Field photo","file","",false]];
        const draftId=crypto.randomUUID();
        const payload=async(b,f)=>({...b,photo:await compressedPhoto(f.elements.photo.files[0]),clientId:draftId});
        const capture=form(fields,"Submit audit report",async(b,f)=>{await post("employee/inspections",await payload(b,f));refresh();});
        capture.elements.photo.accept="image/jpeg,image/png,image/webp";
        capture.elements.farmer.addEventListener("change",()=>{capture.elements.plot.replaceChildren(node("option","Select plot (optional)"));capture.elements.plot.firstChild.value="";for(const p of directory.plots.filter(p=>String(p.farmer_id)===capture.elements.farmer.value)){const o=node("option",p.plot_name);o.value=p.id;capture.elements.plot.append(o);}});
        const notice=node("p","","portal-status");
        const gps=button("Capture GPS",()=>locationFields(capture).catch(e=>{notice.textContent=e.message;}));
        const save=button("Save offline draft",async()=>{if(!capture.reportValidity())return;try{const b=Object.fromEntries(new FormData(capture));const prepared=await payload(b,capture);await draftAction("readwrite",s=>s.put({id:owner+":"+draftId,owner,payload:prepared}));notice.textContent="Draft saved locally. Sync when online.";}catch(e){notice.textContent=e.message;}});
        panel.append(gps,capture,save,notice);
        const view=async r=>{panel.replaceChildren(node("h2",r.visit_code),details([["Farmer",r.farmer_name],["Audit",r.audit_type],["GPS",r.gps_lat+", "+r.gps_lng],["Severity",r.severity_score],["Loss",r.est_loss_pct+"%"],["Notes",r.notes],["Status",r.status]]));try{const photos=await get("employee/inspections/"+r.id+"/photos");if(active())for(const p of photos){if(/^data:image\/(jpeg|webp);base64,/.test(p.file_url)){const img=node("img",null,"employee-photo");img.src=p.file_url;img.alt="Inspection evidence";panel.append(img);}}}catch{panel.append(empty("Photos unavailable"));}};
        const sync=button("Sync saved drafts ("+drafts.length+")",async()=>{try{await syncDrafts(owner,request);refresh();}catch(e){feedback.textContent=e.message;}});
        present(toolbar(sync,button("+ Log field visit",()=>panel.scrollIntoView({block:"start"}),true)),
          stats([["Visit records",rows.length],["Completed this month",rows.filter(x=>x.status==="AUDIT_FILED"&&String(x.visit_timestamp).startsWith(new Date().toISOString().slice(0,7))).length],["GPS recorded",rows.filter(x=>x.gps_lat!=null&&x.gps_lng!=null).length],["Offline drafts",drafts.length]]),
          grid(card("Visit registry",table(["Visit","Farmer / Plot","Audit type","Date","Status"],rows,r=>[r.visit_code,r.farmer_name+" · "+(r.plot_name||"—"),r.audit_type,date(r.visit_timestamp),status(r.status)],r=>button("View log",()=>void view(r)))),panel));
      }else if(page==="queue"){
        const d=await get(endpoints[page]);if(!active())return;
        const rows=[...d.present.map(x=>({...x,type:"present"})),...d.past.map(x=>({...x,type:"past"}))];
        let filter="",priority="";const body=card("Farmer requests queue"),panel=card("Pre-verify request",empty("Select a request. Historical ledger values remain locked."));
        const values=r=>[r.req_code||r.audit_code,r.farmer_name+" · "+r.village,r.title||r.field_name,r.type==="past"?r.old_value+" → "+r.requested_value:money(r.est_cost_inr),r.priority||"—",r.status];
        function review(r){
          panel.replaceChildren(node("h2",r.req_code||r.audit_code),status(r.status),details([["Farmer",r.farmer_name],["Plot",r.plot_name],["Request",r.title||r.field_name],["Locked value",r.old_value],["Requested value",r.requested_value],["Proof / notes",r.reason||r.notes],["Depot",r.depot_name]]));
          panel.append(button("Download supporting proof",async()=>{try{const p=await get("employee/requests/"+r.type+"/"+r.id+"/proof");window.SmartKrishiFarmerPages.downloadAttachment(p.attachment,r.req_code||r.audit_code);}catch(e){feedback.textContent=e.message;}}));
          if(["REQUESTED","ASSIGNED","PENDING_REVIEW","HOLD_INFO","FIELD_CHECK","IN_REVIEW"].includes(r.status)){
            panel.append(form([["notes","Verification or clarification note","textarea"],["decision","Decision",[["FORWARD","Forward to Admin"],["HOLD","Request information / hold"]]]],"Save verification",async b=>{await post("employee/requests/"+r.type+"/"+r.id+"/verify",{...b,status:r.status});refresh();}));
          }
        }
        const draw=()=>{const visible=rows.filter(r=>(!filter||r.type===filter)&&(!priority||r.priority===priority));body.replaceChildren(node("h2","Farmer requests queue"),table(["ID","Farmer / Village","Request","Value / change","Priority","Status"],visible,values,r=>button("Review",()=>review(r))),button("Export queue CSV",()=>download("employee-requests.csv",["ID","Farmer","Request","Value","Priority","Status"],visible.map(values)).catch(e=>{feedback.textContent=e.message;})));};
        draw();present(toolbar(select("Request type",[["","All ("+rows.length+")"],["present","Present needs ("+d.present.length+")"],["past","Past edits ("+d.past.length+")"]],filter,v=>{filter=v;draw();}),select("Priority",[["","All priorities"],["URGENT","Urgent"],["HIGH","High"],["MEDIUM","Medium"],["LOW","Low"]],priority,v=>{priority=v;draw();})),grid(body,panel));
      }else if(page==="tickets"){
        const rows=await get(endpoints[page]);if(!active())return;
        const inbox=card("Active ticket list"),conversation=card("Chat thread",empty("Select a ticket to view the full conversation.")),context=card("Farmer context",empty("No ticket selected."));let selected=0;
        async function open(r){
          const seq=++selected;conversation.replaceChildren(node("h2",r.ticket_code),empty("Loading messages…"));context.replaceChildren(node("h2",r.farmer_name),details([["Farmer ID",r.farmer_code],["Village",r.village],["Plot",r.plot_name],["Acreage",r.acreage],["Soil pH",r.soil_ph],["SLA due",r.sla_due_at]]));
          try{const messages=await get("employee/tickets/"+r.id+"/messages");if(!active()||seq!==selected)return;
            conversation.replaceChildren(node("h2",r.subject),status(r.status));
            for(const m of messages){const bubble=node("article",null,"employee-message");bubble.append(node("strong",m.sender_role+" · "+m.source_lang),node("p",m.original_text),node("small",new Date(m.created_at).toLocaleString()));conversation.append(bubble);}
            if(r.status!=="RESOLVED")conversation.append(form([["language","Message language",[["en","English"],["kn","Kannada"],["hi","Hindi"]],"en"],["message","Message / advice","textarea"],["action","Action",[["REPLY","Send reply"],["ESCALATE","Escalate"],["RESOLVE","Resolve ticket"]],"REPLY"]],"Send / update ticket",async b=>{await post("employee/tickets/"+r.id+"/action",b);refresh();}));
          }catch(e){if(active()&&seq===selected)conversation.append(empty(e.message));}
        }
        const draw=term=>{inbox.replaceChildren(node("h2","Active ticket list"),searchField("Search tickets",term,draw));for(const r of rows.filter(r=>[r.subject,r.farmer_name,r.ticket_code].join(" ").toLowerCase().includes(term.toLowerCase()))){const b=button(r.ticket_code+" · "+r.subject,()=>void open(r));b.classList.add("employee-ticket");inbox.append(b,status(r.priority));}if(!rows.length)inbox.append(empty("No assigned or territory tickets."));};
        draw("");const columns=node("div",null,"employee-ticket-grid");columns.append(inbox,conversation,context);
        present(stats([["Open",rows.filter(r=>r.status==="OPEN").length],["Urgent",rows.filter(r=>r.priority==="URGENT"&&r.status!=="RESOLVED").length],["Awaiting farmer",rows.filter(r=>r.status==="AWAITING_FARMER").length],["Resolved",rows.filter(r=>r.status==="RESOLVED").length]]),columns);
      }else if(page==="mandi-entry"){
        const rows=await get(endpoints[page]);if(!active())return;
        const draft=form([["yard","APMC yard"],["date","Market date","date",new Date().toISOString().slice(0,10)],["commodity","Commodity"],["variety","Variety"],["arrivals","Arrivals (qtl)","number"],["min","Min price (₹/qtl)","number"],["max","Max price (₹/qtl)","number"],["modal","Modal price (₹/qtl)","number"],["msp","MSP (₹/qtl)","number","",false],["slip","Auction slip reference (required for outlier)","text","",false]],"Save commodity draft",async b=>{await post("employee/mandi-entry",b);refresh();});
        const panel=card("Publish & audit summary",details([["Draft entries",rows.filter(r=>r.status!=="VERIFIED").length],["Published entries",rows.filter(r=>r.status==="VERIFIED").length],["Total recorded arrivals",sum(rows,"arrivals_qtl")+" qtl"],["Source","Officer entry"]]),draft);
        panel.append(csvImport("Bulk CSV import · draft preview",["yard","date","commodity","variety","arrivals","min","max","modal"],(r,i)=>{
          if(!r.yard||!r.commodity||!r.variety||!/^\d{4}-\d{2}-\d{2}$/.test(r.date))throw new Error("Check text or date in row "+i);
          for(const k of ["arrivals","min","max","modal"])if(r[k]===""||!Number.isFinite(Number(r[k]))||Number(r[k])<0)throw new Error("Invalid "+k+" in row "+i);
          if(Number(r.min)>Number(r.modal)||Number(r.modal)>Number(r.max))throw new Error("Min ≤ modal ≤ max required in row "+i);
        },r=>post("employee/mandi-entry",r)));
        const publish=r=>button("Publish verified rate",async()=>{if(!confirm("Publish this verified auction rate to the Farmer portal?"))return;try{await post("employee/mandi-entry/"+r.id+"/publish",{});refresh();}catch(e){feedback.textContent=e.message;}},true);
        present(toolbar(button("+ Add commodity",()=>panel.scrollIntoView(),true)),grid(card("Commodity rate sheet",table(["Market / date","Commodity","Arrivals qtl","Min ₹","Max ₹","Modal ₹","MSP ₹","Variance %","Status"],rows,r=>[r.yard_name+" · "+date(r.market_date),r.commodity,r.arrivals_qtl,r.min_price,r.max_price,r.modal_price,r.msp_price,r.dod_pct,status(r.status)],r=>role==="MANDI_OPERATOR"&&!["VERIFIED","OUTLIER_FLAGGED"].includes(r.status)?publish(r):node("span","—"))),panel));
      }
      else if(page==="soil-labs"){
        const [rows,directory]=await Promise.all([get(endpoints[page]),get("employee/farmers")]);if(!active())return;
        const panel=card("NPK result & recommendation",empty("Choose a sample to review or enter test results."));
        const imported=new Map();
        if(role==="SOIL_LAB_TECH"){
          const loader=node("input");loader.type="file";loader.accept=".csv,text/csv";
          const importStatus=node("p","","portal-status");
          loader.addEventListener("change",async()=>{try{
            const file=loader.files[0];if(!file)return;
            if(file.size>512000)throw new Error("CSV too large.");
            const records=parseCsv(await file.text());
            for(const r of records){if(!rows.some(s=>s.sample_code===r.sample_code&&!s.published_at))throw new Error("Unknown or published sample ID "+r.sample_code);for(const k of ["ph","oc","n","p","k","zn"])if(!r[k]||!Number.isFinite(Number(r[k]))||Number(r[k])<0)throw new Error("Invalid "+k+" for "+r.sample_code);}
            imported.clear();for(const r of records)imported.set(r.sample_code,r);importStatus.textContent=records.length+" sample results loaded for review. Select the sample to review and publish.";
          }catch(e){importStatus.textContent=e.message;}});
          panel.append(node("p","CSV columns: sample_code,ph,oc,n,p,k,zn,recommendation"),loader,importStatus);
        }
        function review(r){
          panel.replaceChildren(node("h2",r.sample_code),status(r.status),details([["Farmer",r.farmer_name],["Plot",r.plot_name],["Lab",r.lab_hub],["Collection date",date(r.collected_at)],["pH",r.ph_val],["Organic carbon %",r.org_carbon_pct],["N kg/ha",r.n_kg_ha],["P kg/ha",r.p_kg_ha],["K kg/ha",r.k_kg_ha],["Zn ppm",r.zn_ppm],["Recommendation",r.recommendation_en]]));
          if(role==="SOIL_LAB_TECH"&&!r.published_at)panel.append(form([["ph","pH","number",imported.get(r.sample_code)?.ph||""],["oc","Organic carbon (%)","number",imported.get(r.sample_code)?.oc||""],["n","Nitrogen (kg/ha)","number",imported.get(r.sample_code)?.n||""],["p","Phosphorus (kg/ha)","number",imported.get(r.sample_code)?.p||""],["k","Potassium (kg/ha)","number",imported.get(r.sample_code)?.k||""],["zn","Zinc (ppm)","number",imported.get(r.sample_code)?.zn||""],["recommendation","Lab-verified soil recommendation","textarea",imported.get(r.sample_code)?.recommendation||""]],"Publish soil health card",async b=>{await post("employee/soil-labs/"+r.id+"/publish",b);refresh();}));
          if(r.published_at)panel.append(button("Print soil health card",()=>window.print()));
        }
        const intake=card("Register soil sample");
        if(["FIELD_OFFICER","BLOCK_OFFICER","SOIL_LAB_TECH"].includes(role)){
          const f=form([["farmer","Farmer",options(directory.farmers)],["plot","Plot",[]],["lab","Lab hub"],["lat","Latitude","number"],["lng","Longitude","number"],["depth","Sampling depth (cm)","number"]],"Register sample",async b=>{await post("employee/soil-labs",b);refresh();});
          f.elements.farmer.addEventListener("change",()=>{f.elements.plot.replaceChildren();for(const p of directory.plots.filter(p=>String(p.farmer_id)===f.elements.farmer.value)){const o=node("option",p.plot_name);o.value=p.id;f.elements.plot.append(o);}});
          intake.append(button("Capture GPS",()=>locationFields(f).catch(e=>{feedback.textContent=e.message;})),f);
        }else intake.append(empty("Sample registration is available to field staff and lab technicians."));
        const stack=node("div",null,"admin-stack");stack.append(panel,intake);
        present(stats([["Samples",rows.length],["Collected",rows.filter(r=>r.status==="COLLECTED").length],["Cards issued",rows.filter(r=>r.status==="CARD_ISSUED").length],["Awaiting results",rows.filter(r=>!r.published_at).length]]),grid(card("Sample tracking registry",table(["Sample ID","Farmer / Plot","Lab","Collected","Status"],rows,r=>[r.sample_code,r.farmer_name+" · "+r.plot_name,r.lab_hub,date(r.collected_at),status(r.status)],r=>button("Review",()=>review(r)))),stack));
      }else if(page==="reports"){
        const d=await get(endpoints[page]);if(!active())return;
        const visits=list(d.visits),requests=list(d.requests),tickets=list(d.tickets);
        const closed=tickets.filter(t=>t.resolved_at&&t.created_at),sla=closed.length?closed.reduce((n,t)=>n+(new Date(t.resolved_at)-new Date(t.created_at))/3600000,0)/closed.length:null;
        const grouped=new Map();for(const r of visits)grouped.set(r.audit_type,(grouped.get(r.audit_type)||0)+amount(r.total));
        const rows=[...grouped].map(([category,total])=>({category,total}));
        const exportReport=async format=>{try{await post("employee/reports/export",{format,scope:"Own territory · latest 180 days"});if(format==="PDF")window.print();else csvDownload("field-report.csv",[["Date","Audit type","Status","Count"],...visits.map(r=>[r.day,r.audit_type,r.status,r.total])]);refresh();}catch(e){feedback.textContent=e.message;}};
        present(toolbar(button("Export CSV",()=>exportReport("CSV")),button("Print / save PDF",()=>exportReport("PDF"),true)),stats([["Inspections completed",sum(visits.filter(r=>r.status==="AUDIT_FILED"),"total")],["Average resolved ticket SLA",sla===null?"—":sla.toFixed(1)+" h"],["Requests recorded",requests.length],["Report exports",d.exports.length]]),
          grid(card("Inspection workload · latest 180 days",chart(visits,r=>date(r.day)+" · "+r.audit_type,r=>amount(r.total))),card("Issues by category",chart(rows,r=>r.category,r=>r.total,"cost"))),
          card("Export center",table(["Format","Generated"],d.exports,r=>[r.entity_id,date(r.created_at)])));
      }else if(page==="profile"){
        const d=await get(endpoints.profile);if(!active())return;onProfile(d.profile);
        const p=d.profile,owner=p.emp_code,drafts=await ownDrafts(owner).catch(()=>[]);
        const identity=card("Officer identity & territory",details([["Full name",p.name],["Employee ID",p.emp_code],["Role",role.replaceAll("_"," ")],["District",p.district],["Block",p.block],["Assigned villages",d.villages.map(v=>v.village_name).join(", ")||"Awaiting administrator assignment"]]));
        const shift=card("Attendance & shift log",table(["Date","Check in","Check out"],d.attendance,r=>[date(r.shift_date),r.check_in_at,r.check_out_at]));
        shift.append(button("GPS check in",async()=>{try{const pos=await new Promise((resolve,reject)=>navigator.geolocation.getCurrentPosition(resolve,reject,{timeout:12000}));await post("employee/attendance",{action:"IN",lat:String(pos.coords.latitude),lng:String(pos.coords.longitude)});refresh();}catch{feedback.textContent="GPS check-in unsuccessful. Check location permission and shift status.";}}),button("Check out",async()=>{try{await post("employee/attendance",{action:"OUT"});refresh();}catch(e){feedback.textContent=e.message;}}));
        const security=card("Security & access",details([["Authenticator",p.mfa_enrolled?"Active":"Enrollment required"],["Device access","Current signed-in session"]]),button("Report lost device / revoke all sessions",async()=>{if(!confirm("Revoke all access tokens for this staff account and sign out?"))return;try{await post("employee/profile/revoke-sessions",{});onSignOut();}catch(e){feedback.textContent=e.message;}}));
        const prefs=card("Language & field preferences",form([["language","Preferred language",[["en","English"],["kn","ಕನ್ನಡ"],["hi","हिन्दी"]],p.preferred_lang||"en"],["gps","Offline GPS preference","checkbox",p.gps_cache],["compression","Photo compression preference","checkbox",p.photo_compression]],"Save preferences",async b=>{await data(request,"employee/profile/preferences",{method:"PATCH",data:b});refresh();}));
        const sync=card("Offline sync & data cache",details([["Queued inspection drafts",drafts.length],["Network",navigator.onLine?"Online":"Offline"]]),button("Sync now",async()=>{try{await syncDrafts(owner,request);refresh();}catch(e){feedback.textContent=e.message;}},true));
        const left=node("div",null,"admin-stack"),right=node("div",null,"admin-stack");left.append(identity,shift);right.append(security,prefs,sync);present(grid(left,right));
      }
    }catch(error){
      if(active())root.replaceChildren(card("Unable to load "+page,empty(error.message||"Server request failed."),button("Retry",refresh)));
    }
  }
  async function farmerSupport(root,request,active,navigate){
    const get=path=>data(request,path),post=(path,body)=>data(request,path,{method:"POST",data:body});
    try{
      const rows=await get("farmer/support-tickets");if(!active())return;
      const panel=card("Conversation",empty("Select a support ticket."));
      async function open(row){
        try{const messages=await get("farmer/support-tickets/"+row.id+"/messages");if(!active())return;panel.replaceChildren(node("h2",row.subject),status(row.status),...messages.map(m=>card(m.sender_role,node("p",m.original_text))));if(row.status!=="RESOLVED")panel.append(form([["message","Reply","textarea"],["language","Language",[["en","English"],["kn","Kannada"],["hi","Hindi"]],"en"]],"Send reply",async b=>{await post("farmer/support-tickets/"+row.id+"/messages",b);await open(row);}));}catch(e){panel.append(empty(e.message));}
      }
      root.append(grid(card("Your support tickets",table(["Ticket","Subject","Status"],rows,r=>[r.ticket_code,r.subject,status(r.status)],r=>button("Open",()=>void open(r))),form([["category","Category",[["PEST","Pest"],["SOIL","Soil"],["IRRIGATION","Irrigation"],["SCHEME","Scheme"],["OTHER","Other"]]],["subject","Subject"],["language","Language",[["en","English"],["kn","Kannada"],["hi","Hindi"]],"en"],["message","Describe your question","textarea"]],"Create support ticket",async b=>{await post("farmer/support-tickets",b);navigate("guidance");})),panel));
    }catch(e){if(active())root.append(card("Farmer support",empty(e.message)));}
  }
  async function reconnect(request,role){
    if(!allowed("inspections",role))return;
    const profile=await data(request,"employee/profile");
    await syncDrafts(profile.profile.emp_code,request);
  }
  window.SmartKrishiEmployeePages=Object.freeze({mount,paths,allowed,farmerSupport,form,reconnect});
})();
