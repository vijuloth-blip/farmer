(() => {
  "use strict";
  const {node,list,amount,sum,money,date,button,card,empty,table,status,stats,select,searchField,toolbar,chart,csvDownload}=window.SmartKrishiAdminPages.ui;
  const paths={overview:"farmer/dashboard",crops:"farmer/crops",history:"farmer/past-audit",requirements:"farmer/present",future:"farmer/planner",ledger:"farmer/ledger?year=0&filter=ALL&page=0&size=10",market:"farmer/market",guidance:"farmer/schemes",profile:"farmer/settings"};
  const titles={overview:"Farm Overview",crops:"My Crops & Plots",history:"Past Problems & Historical Audit",requirements:"Present Season Requirements",future:"Future Planner",ledger:"Multi-Year Financial Ledger",market:"APMC & e-NAM Market Trends",guidance:"Schemes, Crop Guidance & Expert Help",profile:"Farmer Profile, KYC & Settings"};
  const steps=["PLANNED","SOWN","GROWING","HARVESTED","SOLD","ARCHIVED"];
  const sections={overview:["Financial performance","Active crop progress","Mandi rates","Today's tasks"],crops:["Farm plots","Crop lifecycle","Equipment & labor"],history:["Locked historical records","Request a record update"],requirements:["Active input & support requests","Add requirement"],future:["Future goals","Cold storage availability","Crop rotation"],ledger:["Monthly cash flow","Expense breakdown","Itemized transactions"],market:["Verified mandi rates","Price trend","Price alerts"],guidance:["Scheme tracker","Crop guidance","Expert help"],profile:["Identity & KYC","Account security","Preferences","Backup"]};
  const languages=[["en","English"],["kn","ಕನ್ನಡ"],["hi","हिन्दी"]];
  const seasons=[["KHARIF","Kharif"],["RABI","Rabi"],["ZAID","Zaid"]];
  const today=()=>new Date().toISOString().slice(0,10);
  const opt=(rows,label)=>rows.map(r=>[String(r.id),label(r)]);
  const id=()=>crypto.randomUUID();
  function grid(...children){const g=node("div",null,"admin-split");g.append(...children);return g;}
  function details(fields){const d=node("dl",null,"portal-profile-grid");for(const [k,v] of fields)d.append(node("dt",k),node("dd",v??"—"));return d;}
  async function data(request,path,options){const r=await request(path,options);if(!r.ok||r.body?.data==null)throw new Error(r.body?.message||"Server request failed. Please retry.");return r.body.data;}
  async function attachment(file){
    if(!file||!file.size)return "";
    if(file.type==="application/pdf"){
      if(file.size>350*1024)throw new Error("PDF must be under 350 KB.");
      return await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(r.result);r.onerror=()=>reject(Error("Cannot read PDF"));r.readAsDataURL(file);});
    }
    if(!["image/jpeg","image/png","image/webp"].includes(file.type))throw new Error("Choose a JPEG, PNG, WebP or PDF.");
    const bitmap=await createImageBitmap(file),c=document.createElement("canvas");
    const scale=Math.min(1,1280/Math.max(bitmap.width,bitmap.height));
    c.width=Math.max(1,Math.round(bitmap.width*scale));c.height=Math.max(1,Math.round(bitmap.height*scale));
    c.getContext("2d").drawImage(bitmap,0,0,c.width,c.height);bitmap.close();
    for(let q=.82;q>=.25;q-=.1){const uri=c.toDataURL("image/jpeg",q);if(uri.length*3/4<=350*1024)return uri;}
    throw new Error("Choose a smaller image.");
  }
  function downloadAttachment(uri,name){
    if(!uri||!/^data:(application\/pdf|image\/(jpeg|webp));base64,/.test(uri))throw new Error("Attachment unavailable.");
    const [prefix,raw]=uri.split(","),mime=prefix.slice(5).split(";")[0];
    const bytes=Uint8Array.from(atob(raw),x=>x.charCodeAt(0)),ext=mime==="application/pdf"?".pdf":mime==="image/webp"?".webp":".jpg";
    downloadBlob(new Blob([bytes],{type:mime}),name+ext);
  }
  function downloadBlob(blob,name){const u=URL.createObjectURL(blob),a=node("a");a.href=u;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);}
  function editor(fields,label,save){
    const form=node("form",null,"admin-editor farmer-editor");
    const key=id();let busy=false;
    for(const [name,title,type="text",value="",required=true] of fields){
      const wrap=node("label",title,"portal-field"),input=node(Array.isArray(type)?"select":type==="textarea"?"textarea":"input");
      input.name=name;input.required=required;
      if(Array.isArray(type)){
        if(required){const blank=node("option","Choose…");blank.value="";input.append(blank);}
        else {const blank=node("option","None");blank.value="";input.append(blank);}
        for(const [v,text] of type){const o=node("option",text);o.value=v;input.append(o);}input.value=value;
      }else if(type==="checkbox"){input.type=type;input.required=false;input.checked=value===true;}
      else if(type==="textarea"){input.value=value;input.rows=3;input.maxLength=1000;}
      else{input.type=type;input.value=value;if(type==="number")input.step="any";if(type==="file")input.accept="image/jpeg,image/png,image/webp,application/pdf";}
      wrap.append(input);form.append(wrap);
    }
    const msg=node("p","","portal-status");msg.setAttribute("role","status");
    const submit=node("button",label,"btn btn-primary");submit.type="submit";form.append(submit,msg);
    form.addEventListener("submit",async e=>{e.preventDefault();if(busy)return;busy=true;submit.disabled=true;msg.textContent="Saving…";
      try{
        const values=Object.fromEntries(new FormData(form));values.clientId=key;
        for(const c of form.querySelectorAll('[type="checkbox"]'))values[c.name]=String(c.checked);
        for(const c of form.querySelectorAll('[type="file"]'))values[c.name]=await attachment(c.files[0]);
        await save(values);msg.textContent="Saved successfully.";
      }catch(error){msg.textContent=error.message||"Unable to save. Retry this form.";}
      finally{busy=false;submit.disabled=false;}
    });
    return form;
  }
  function pager(rows,headers,values,action,size=10){
    const root=node("div",null,"farmer-pager");let page=0;
    function draw(){const last=Math.max(1,Math.ceil(rows.length/size));
      const prev=button("Previous",()=>{if(page>0){page--;draw();}}),next=button("Next",()=>{if(page+1<last){page++;draw();}});
      prev.disabled=page===0;next.disabled=page+1>=last;
      root.replaceChildren(table(headers,rows.slice(page*size,(page+1)*size),values,action),toolbar(prev,node("span","Page "+(page+1)+" of "+last+" · "+rows.length+" records"),next));
    }draw();return root;
  }
  function financeChart(rows,label){
    if(!rows.length)return empty("No financial records for this period.");
    const c=node("canvas",null,"farmer-chart");c.width=900;c.height=280;c.setAttribute("role","img");c.setAttribute("aria-label","Recorded revenue and expense by period");
    const ctx=c.getContext("2d"),w=c.width,h=c.height,left=100,bottom=h-38,top=15;
    const all=rows.slice(-12),max=Math.max(1,...all.flatMap(x=>[amount(x.revenue),amount(x.expenses)])),step=(w-left-20)/all.length;
    ctx.font="14px sans-serif";ctx.strokeStyle="#dbe6dc";ctx.fillStyle="#52695b";
    for(let i=0;i<=4;i++){const y=bottom-(bottom-top)*i/4;ctx.beginPath();ctx.moveTo(left,y);ctx.lineTo(w-8,y);ctx.stroke();ctx.fillText(money(max*i/4),5,y+4);}
    all.forEach((r,i)=>{const x=left+step*i+step*.18,bw=Math.max(3,step*.26),a=amount(r.revenue),b=amount(r.expenses);
      ctx.fillStyle="#14533f";ctx.fillRect(x,bottom-a/max*(bottom-top),bw,a/max*(bottom-top));
      ctx.fillStyle="#d9962b";ctx.fillRect(x+bw+3,bottom-b/max*(bottom-top),bw,b/max*(bottom-top));
      ctx.fillStyle="#52695b";ctx.textAlign="center";ctx.fillText(String(label(r)),x+bw,bottom+20);ctx.textAlign="left";
    });
    const wrap=node("div");wrap.append(c,node("p","● Revenue    ● Expenses","farmer-chart-key"));return wrap;
  }
  async function mount(page,root,request,navigate,active,onProfile,onSignOut){
    const path=paths[page];if(!path)return;
    const placeholder=node("div",null,"admin-two-columns");
    for(const title of sections[page]){const sk=node("div",null,"menu-skeleton");sk.append(node("span"),node("span"),node("span"));placeholder.append(card(title,sk));}
    root.replaceChildren(placeholder);
    const get=p=>data(request,p),post=(p,b)=>data(request,p,{method:"POST",data:b}),patch=(p,b)=>data(request,p,{method:"PATCH",data:b});
    const refresh=()=>{if(active())navigate(page);};
    const feedback=node("p","","portal-status");
    const present=(...nodes)=>{if(active())root.replaceChildren(feedback,...nodes);};
    const write=(p)=>async b=>{await post(p,b);refresh();};
    const exportPrint=async scope=>{try{await post("farmer/export-log",{scope});if(active())window.print();}catch(e){feedback.textContent=e.message;}};
    const marketRates=()=>get("farmer/market");
    try {
      if(page==="overview"){
        const d=await get(path);if(!active())return;onProfile(d.profile);
        const c=list(d.crops).filter(r=>!r.is_locked&&r.stage!=="ARCHIVED"),plots=list(d.plots),tasks=list(d.tasks),profit=amount(d.totals.revenue)-amount(d.totals.expenses);
        const todo=card("Today's tasks & reminders");
        for(const r of tasks){
          const label=node("label",null,"farmer-task");const cb=node("input");cb.type="checkbox";cb.checked=!!r.is_done;
          cb.addEventListener("change",async()=>{cb.disabled=true;try{await patch("farmer/tasks/"+r.id,{done:String(cb.checked)});refresh();}catch(e){cb.checked=!cb.checked;feedback.textContent=e.message;}finally{cb.disabled=false;}});
          label.append(cb,node("span",r.title),node("small",date(r.due_date)));todo.append(label);
        }
        if(!tasks.length)todo.append(empty("No tasks recorded. Add your first reminder."));
        todo.append(editor([["title","Task / reminder"],["date","Due date","date",today()]],"Add task",write("farmer/tasks")));
        const activeCrops=card("Active crop progress");
        for(const r of c){const p=node("progress");p.max=100;p.value=amount(r.progress_pct);p.setAttribute("aria-label",r.crop_name+" progress");activeCrops.append(node("strong",r.plot_name+" · "+r.crop_name),node("small",r.acreage+" ac · "+r.stage),p,button("View crop",()=>navigate("crops")));}
        if(!c.length)activeCrops.append(empty("Add a plot and crop to begin tracking progress."),button("+ Add crop",()=>navigate("crops"),true));
        const mandi=card("Trending mandi rates",empty("Loading verified market records…"));
        void marketRates().then(m=>{if(active())mandi.replaceChildren(node("h2","Mandi rates · recorded sources"),table(["Commodity","Market","₹/qtl","Source"],list(m.rates).slice(0,5),r=>[r.commodity,r.market,money(r.modal_price),r.source_name]),button("Open Market",()=>navigate("market")));}).catch(()=>{if(active())mandi.replaceChildren(node("h2","Mandi rates"),empty("Market records are temporarily unavailable."),button("Open Market",()=>navigate("market")));});
        const quick=toolbar(button("+ Log expense / revenue",()=>navigate("ledger"),true),button("+ Add plot / crop",()=>navigate("crops")),button("Present needs",()=>navigate("requirements")),button("Future planner",()=>navigate("future")),button("Past audit",()=>navigate("history")),button("Schemes & support",()=>navigate("guidance")));
        present(quick,stats([["Net profit",money(profit)],["Recorded revenue",money(d.totals.revenue)],["Recorded expenses",money(d.totals.expenses)],["Farm area",sum(plots,"acreage").toFixed(2)+" ac",plots.length+" plots"]]),grid(card("Financial performance by year",financeChart(list(d.yearly),r=>r.year)),activeCrops),grid(mandi,todo));
      }
      else if(page==="crops"){
        const [d,soil]=await Promise.all([get(path),get("farmer/soil-cards").catch(()=>null)]);if(!active())return;
        const plots=list(d.plots),crops=list(d.crops),equipment=list(d.equipment);
        const formPanel=card("Add plot / crop");
        const addPlot=()=>formPanel.replaceChildren(node("h2","Add farm plot"),editor([["name","Plot name"],["survey","Survey number","text","",false],["acreage","Acreage (ac)","number"],["soil","Soil type"],["irrigation","Irrigation method"]],"Save plot",write("farmer/plots")));
        const addCrop=()=>formPanel.replaceChildren(node("h2","Add crop cycle"),editor([["plot","Farm plot",opt(plots,r=>r.plot_name)],["cropName","Crop"],["variety","Variety","text","",false],["season","Season",seasons],["year","Season year","number",String(new Date().getFullYear())],["sowing","Planned sowing date","date",today()],["harvest","Expected harvest date","date"],["budget","Estimated budget (₹)","number","0"],["yield","Expected yield (qtl)","number","0"]],"Save crop plan",write("farmer/crop-cycles")));
        addPlot();
        const lifecycle=card("Crop lifecycle",empty("Select a crop to review its stage."));
        function focusCrop(r){
          lifecycle.replaceChildren(node("h2",r.plot_name+" · "+r.crop_name),status(r.stage));
          const stepper=node("div",null,"farmer-stepper");for(const step of steps){const chip=node("span",step.replaceAll("_"," "));if(step===r.stage)chip.classList.add("current");stepper.append(chip);}
          lifecycle.append(stepper,details([["Season",r.season+" "+r.year],["Sowing date",date(r.sowing_date)],["Expected harvest",date(r.est_harvest_date)],["Actual yield",r.actual_yield_qtl==null?"—":r.actual_yield_qtl+" qtl"],["Crop budget",money(r.est_budget_inr)]]));
          const next=steps[steps.indexOf(r.stage)+1];
          if(!r.is_locked&&next){
            const fields=next==="HARVESTED"?[["yield","Actual harvested yield (qtl)","number"]]:[];
            lifecycle.append(editor(fields,"Advance to "+next,async b=>{if(next==="ARCHIVED"&&!confirm("Archive this crop and lock its ledger transactions?"))throw new Error("Archive cancelled");await patch("farmer/crop-cycles/"+r.id,{...b,stage:next});refresh();}));
            lifecycle.append(button("Log equipment / labor",()=>formPanel.replaceChildren(node("h2","Record completed field activity"),editor([["crop","Crop",[[String(r.id),r.crop_name]],String(r.id)],["type","Activity or equipment"],["provider","Provider / worker","text","",false],["date","Activity date","date",today()],["amount","Cost (₹)","number"]],"Save activity and expense",write("farmer/equipment")))));
            if(next==="SOLD")lifecycle.append(button("Record sale in ledger",()=>navigate("ledger")));
          }else lifecycle.append(empty("Archived crop and linked transactions are locked."),button("Open Past Audit",()=>navigate("history")));
        }
        const rows=node("div",null,"farmer-plot-grid");
        let tab="active";
        function draw(){
          rows.replaceChildren();
          if(tab==="soil"){
            rows.append(card("Published soil health cards",soil==null?empty("Soil cards unavailable. Select Refresh to retry."):table(["Sample","Plot","pH","N kg/ha","P kg/ha","K kg/ha","Zn ppm","Recommendation"],list(soil),r=>[r.sample_code,r.plot_name,r.ph_val,r.n_kg_ha,r.p_kg_ha,r.k_kg_ha,r.zn_ppm,r.recommendation_en])));return;
          }
          if(tab==="equipment"){rows.append(card("Equipment & labor expenses",pager(equipment,["Plot","Activity","Date","Cost"],r=>[r.plot_name,r.booking_type,date(r.scheduled_date),money(r.cost_inr)]),node("strong","Subtotal "+money(sum(equipment,"cost_inr")))));return;}
          const filtered=crops.filter(r=>tab==="archived"?r.is_locked||["HARVESTED","SOLD","ARCHIVED"].includes(r.stage):!r.is_locked&&!["HARVESTED","SOLD","ARCHIVED"].includes(r.stage));
          for(const r of filtered){const progress=node("progress");progress.max=100;progress.value=amount(r.progress_pct);progress.setAttribute("aria-label",r.crop_name+" progress");
            rows.append(card(r.plot_name+" · "+r.crop_name,status(r.stage),node("p",r.acreage+" ac · "+r.season+" "+r.year),progress,node("p",(r.progress_pct??0)+"% recorded progress"),details([["pH",r.soil_ph],["Moisture",r.moisture_pct==null?"—":r.moisture_pct+"%"],["Soil NPK",r.npk_status],["Next activity",r.next_activity]]),button("Review lifecycle",()=>focusCrop(r))));
          }
          if(!filtered.length)rows.append(card("Crop records",empty(tab==="archived"?"No harvested or archived crop records.":"No active crops. Add a plot and crop to get started.")));
        }
        draw();
        present(toolbar(select("View",[["active","Active plots"],["archived","Harvested / archived"],["soil","Soil logs"],["equipment","Equipment & labor"]],tab,v=>{tab=v;draw();}),button("Print / save PDF",()=>exportPrint("Crops and plots")),button("+ Add plot",addPlot,true),button("+ Add crop",addCrop,true)),rows,grid(lifecycle,formPanel),card("Your registered plots",pager(plots,["Plot","Survey","Acres","Soil","Irrigation"],r=>[r.plot_name,r.survey_number,r.acreage,r.soil_type,r.irrigation_type])));
      }else if(page==="history"){
        const d=await get(path);if(!active())return;
        const rows=list(d.problems),requests=list(d.requests),panel=card("Request past record update",empty("Select a locked historical record to report a recovery correction."));
        let year="",crop="",state="";
        const tableCard=card("Locked historical problem records");
        function review(r){
          panel.replaceChildren(node("h2","Request record update"),node("strong",r.season+" "+r.year+" · "+r.crop_name),details([["Financial impact",money(r.financial_impact_inr)],["Locked recovered amount",money(r.recovered_inr)],["Status",r.status]]),
            editor([["record","Selected record",[[String(r.id),r.title]],String(r.id)],["recovered","Requested recovered total (₹)","number",String(r.recovered_inr)],["recoveryDate","Actual recovery / correction date","date"],["reason","Reason for update"],["notes","Verification comments","textarea"],["proof","Supporting PDF / photo","file"]],"Submit for officer and admin review",write("farmer/record-update-requests")));
        }
        function historic(){
          panel.replaceChildren(node("h2","Add historical problem"),editor([["title","Problem title"],["year","Historical year","number"],["season","Season",seasons],["crop","Crop"],["category","Problem category"],["cause","Cause / description","textarea"],["impact","Financial loss (₹)","number"],["recovered","Recovery received (₹; linked ledger credit)","number","0"],["recoveryDate","Actual recovery date (required if amount is above zero)","date","",false]],"Save locked historical record",write("farmer/past-problems")));
        }
        function draw(){const visible=rows.filter(r=>(!year||String(r.year)===year)&&(!crop||r.crop_name===crop)&&(!state||r.status===state));tableCard.replaceChildren(node("h2","Locked historical problem records"),pager(visible,["Season / crop","Problem","Impact","Recovered","Status"],r=>[r.season+" "+r.year+" · "+r.crop_name,r.title,money(r.financial_impact_inr),money(r.recovered_inr),status(r.status)],r=>button("Request update",()=>review(r))));}
        const choices=(arr,label)=>[["",label],...[...new Set(arr.filter(Boolean))].sort().map(v=>[String(v),String(v)])];draw();
        const proofs=card("Past record update requests",pager(requests,["Audit ID","Locked value","Requested value","Status","Admin response"],r=>[r.audit_code,money(r.old_value),money(r.requested_value),status(r.status),r.review_comment],r=>r.has_proof?button("Proof",async()=>{try{const result=await get("farmer/record-update-requests/"+r.id+"/proof");downloadAttachment(result.attachment,r.audit_code);}catch(e){feedback.textContent=e.message;}}):node("span","—")));
        present(toolbar(select("Year",choices(rows.map(r=>r.year),"All years"),year,v=>{year=v;draw();}),select("Crop",choices(rows.map(r=>r.crop_name),"All crops"),crop,v=>{crop=v;draw();}),select("Status",choices(rows.map(r=>r.status),"All statuses"),state,v=>{state=v;draw();}),button("Print / save PDF",()=>exportPrint("Past audit")),button("Export CSV",async()=>{try{await post("farmer/export-log",{scope:"Past audit CSV"});csvDownload("past-audit.csv",[["Year","Season","Crop","Problem","Impact INR","Recovered INR","Status"],...rows.map(r=>[r.year,r.season,r.crop_name,r.title,r.financial_impact_inr,r.recovered_inr,r.status])]);}catch(e){feedback.textContent=e.message;}}),button("+ Historical record",historic,true)),
          stats([["Financial impact",money(sum(rows,"financial_impact_inr"))],["Recovery recorded",money(sum(rows,"recovered_inr"))],["Total issues",rows.length],["Pending settlement",rows.filter(r=>r.status!=="RESOLVED").length]]),grid(tableCard,panel),proofs);
      }else if(page==="requirements"){
        const d=await get(path);if(!active())return;const rows=list(d.items),plots=list(d.plots);
        const detail=card("Request detail",empty("Select a requirement to see officer feedback."));
        function review(r){detail.replaceChildren(node("h2",r.req_code),status(r.status),details([["Item",r.title],["Category",r.category],["Plot",r.plot_name],["Quantity",r.quantity],["Estimate",money(r.est_cost_inr)],["Priority",r.priority],["Your notes",r.notes],["Office response",r.office_response]]));if(r.has_attachment)detail.append(button("Download attachment",async()=>{try{downloadAttachment((await get("farmer/present/"+r.id+"/attachment")).attachment,r.req_code);}catch(e){feedback.textContent=e.message;}}));}
        const categories=["FERTILIZER","SEEDS","IRRIGATION","EQUIPMENT","CREDIT","PEST_CARE","SOIL_TEST","LABOR","OTHER"].map(x=>[x,x.replaceAll("_"," ")]);
        const add=editor([["category","Category",categories],["plot","Linked plot",opt(plots,r=>r.plot_name),"",false],["title","Item / requirement"],["quantity","Quantity / unit"],["cost","Estimated cost (₹)","number","0"],["priority","Urgency",[["LOW","Low"],["MEDIUM","Medium"],["HIGH","High"],["URGENT","Urgent"]],"MEDIUM"],["notes","Notes","textarea"],["attachment","Quote / photo / PDF","file","",false]],"Submit request to officer",write("farmer/present"));
        const stack=node("div",null,"admin-stack");stack.append(card("Add new requirement",add),detail);
        let filter="";const content=card("Active input & support requests");
        function draw(){const filtered=rows.filter(r=>!filter||r.status===filter);content.replaceChildren(node("h2","Active input & support requests"),pager(filtered,["Category / Item","Est. cost","Urgency","Status"],r=>[r.category+" · "+r.title+" ("+r.quantity+")",money(r.est_cost_inr),status(r.priority),status(r.status)],r=>button("Details",()=>review(r))));}
        draw();present(toolbar(select("Status",[["","All requests"],...[...new Set(rows.map(r=>r.status))].map(x=>[x,x.replaceAll("_"," ")])],filter,v=>{filter=v;draw();})),stats([["Total",rows.length],["Requested",rows.filter(r=>r.status==="REQUESTED").length],["In review / scheduled",rows.filter(r=>["ASSIGNED","IN_REVIEW","PRE_VERIFIED","HOLD_INFO","SCHEDULED"].includes(r.status)).length],["Approved / completed",rows.filter(r=>["APPROVED","COMPLETED","FULFILLED","RESOLVED"].includes(r.status)).length]]),grid(content,stack));
      }
      else if(page==="future"){
        const d=await get(path);if(!active())return;
        const goals=list(d.goals),hubs=list(d.hubs),bookings=list(d.bookings),guides=list(d.guides);
        const panel=card("Add future goal",editor([["crop","Planned crop"],["season","Target season",seasons],["year","Target year","number",String(new Date().getFullYear()+1)],["acreage","Planned acreage (ac)","number"],["seed","Seed budget (₹)","number","0"],["fertilizer","Fertilizer budget (₹)","number","0"],["labor","Labor budget (₹)","number","0"],["irrigation","Irrigation budget (₹)","number","0"],["yield","Estimated yield (qtl)","number","0"],["revenue","Estimated revenue (₹)","number","0"]],"Save future crop goal",write("farmer/future-goals")),node("small","Your projections are estimates and depend on actual yield and price."));
        const reserve=card("Cold storage slot booking");
        if(hubs.length)reserve.append(editor([["hub","Storage facility",opt(hubs,r=>r.hub_name+" · "+Math.max(0,amount(r.total_capacity_qtl)-amount(r.booked_qtl))+" qtl available")],["goal","Linked future goal",opt(goals,r=>r.recommended_crop+" "+r.target_year),"",false],["quantity","Quantity (qtl)","number"],["start","From","date",today()],["end","Until","date"]],"Reserve storage capacity",write("farmer/cold-storage")),table(["Facility","Capacity qtl","Reserved qtl","₹ / qtl / month"],hubs,r=>[r.hub_name,r.total_capacity_qtl,r.booked_qtl,money(r.rate_per_qtl_month)]));
        else reserve.append(empty("No storage facilities have been registered by the agriculture office."));
        const budget=goals.reduce((n,r)=>n+amount(r.seed_budget)+amount(r.fertilizer_budget)+amount(r.labor_budget)+amount(r.irrigation_budget),0);
        const goalCards=node("div",null,"farmer-plot-grid");
        for(const r of goals.slice(0,6))goalCards.append(card(r.recommended_crop+" · "+r.target_season+" "+r.target_year,status(r.status),details([["Planned area",r.acreage+" ac"],["Projected yield",r.projected_yield_qtl+" qtl"],["Estimated profit",money(r.est_net_profit_inr)]]),chart([["Seeds",r.seed_budget],["Fertilizer",r.fertilizer_budget],["Labor",r.labor_budget],["Irrigation",r.irrigation_budget]],x=>x[0],x=>amount(x[1]))));
        if(!goals.length)goalCards.append(card("Crop goals",empty("No future plans. Use the form to record your estimates.")));
        present(toolbar(button("Print crop plan PDF",()=>exportPrint("Future planner")),button("+ Add future goal",()=>panel.scrollIntoView({block:"start"}),true)),stats([["Crop goals",goals.length],["Planned area",sum(goals,"acreage")+" ac"],["Input budget",money(budget)],["Indicative net profit",money(sum(goals,"est_net_profit_inr"))]]),goalCards,
          grid(card("Seasonal crop guidance",table(["Crop","Season","Soil","Suitability","Estimated cost / acre"],guides,r=>[r.crop_name,r.season,r.soil_type,r.suitability_score+"%",money(r.est_cost_per_acre)]),node("small","Only published guidance is shown; confirm suitability with an agronomist."),node("h2","Crop rotation history"),table(["Year","Season","Plot","Crop"],list(d.crops),r=>[r.year,r.season,r.plot_name,r.crop_name])),panel),
          grid(card("Storage reservations",pager(bookings,["Hub","Quantity","Start","End","Est. fee","Status"],r=>[r.hub_name,r.quantity_qtl+" qtl",date(r.start_date),date(r.end_date),money(r.est_fee_inr),status(r.status)],r=>r.status==="BOOKED"&&String(r.start_date)>today()?button("Cancel reservation",async()=>{if(!confirm("Cancel this future reservation?"))return;try{await post("farmer/cold-storage/"+r.id+"/cancel",{});refresh();}catch(e){feedback.textContent=e.message;}}):node("span","—"))),reserve));
      }else if(page==="ledger"){
        let year="0",filter="ALL",pageNumber=0,gen=0,d;
        const pageSize=10;
        const url=(p,n)=>"farmer/ledger?"+new URLSearchParams({year,filter,page:p,size:n});
        async function load(){
          const serial=++gen;
          try{const result=await get(url(pageNumber,pageSize));if(active()&&serial===gen){d=result;draw();}}catch(e){if(active()&&serial===gen){if(d)feedback.textContent=e.message;else root.replaceChildren(card("Multi-Year Financial Ledger",empty(e.message||"Ledger unavailable"),button("Retry",()=>void load())));}}
        }
        function draw(){
          const t=d.totals,area=sum(list(d.plots),"acreage"),rows=list(d.transactions),total=amount(d.totalRows),last=Math.max(1,Math.ceil(total/pageSize));
          const entry=card("Add transaction",editor([["type","Transaction type",[["EXPENSE","Expense"],["INCOME","Revenue"]],"EXPENSE"],["category","Category",[["FERTILIZER","Fertilizer"],["SEEDS","Seeds"],["LABOR","Labor"],["MACHINERY","Machinery"],["IRRIGATION","Irrigation"],["HARVEST_SALE","Harvest sale"],["SUBSIDY","Subsidy"],["INSURANCE","Insurance"],["OTHER","Other"]]],["crop","Linked active crop",opt(list(d.crops).filter(c=>!c.is_locked&&c.stage!=="ARCHIVED"),r=>r.plot_name+" · "+r.crop_name),"",false],["description","Description / buyer"],["amount","Amount (₹)","number"],["date","Transaction date","date",today()],["status","Settlement status",[["PAID","Paid"],["SETTLED","Settled"],["PARTIAL_PAYMENT","Partial payment"],["PAYMENT_PENDING","Payment pending"]],"PAID"],["receipt","Receipt photo / PDF","file","",false]],"Save transaction",write("farmer/transactions")));
          const headers=["Date","Plot / crop","Type","Category","Description","Amount INR","Settlement","Locked"];
          const values=r=>[date(r.tx_date),[r.plot_name,r.crop_name].filter(Boolean).join(" · "),r.tx_type==="INCOME"?"Revenue":"Expense",r.category,r.description,money(r.amount_inr),r.settlement_status,r.is_locked?"Locked":"—"];
          async function csv(){
            try{
              const all=[];for(let p=0;;p++){const result=await get(url(p,100));all.push(...result.transactions);if(result.transactions.length<100||all.length>=result.totalRows)break;}
              await post("farmer/export-log",{scope:"Ledger CSV · "+(year==="0"?"All years":year)+" · "+filter});
              csvDownload("farmer-ledger.csv",[headers,...all.map(values)]);
            }catch(e){feedback.textContent=e.message;}
          }
          const prev=button("Previous",()=>{if(pageNumber>0){pageNumber--;void load();}}),next=button("Next",()=>{if(pageNumber+1<last){pageNumber++;void load();}});prev.disabled=pageNumber===0;next.disabled=pageNumber+1>=last;
          const body=card("Itemized transactions",table(headers,rows,values,r=>r.has_receipt?button("Receipt",async()=>{try{downloadAttachment((await get("farmer/transactions/"+r.id+"/receipt")).attachment,"receipt-"+r.id);}catch(e){feedback.textContent=e.message;}}):node("span","—")),toolbar(prev,node("span","Page "+(pageNumber+1)+" of "+last+" · "+total+" records"),next),node("small","Archived transactions are locked. Historical adjustments go through Past Audit."));
          present(toolbar(select("Year",[["0","All years"],...list(d.years).map(r=>[String(r.year),String(r.year)])],year,v=>{year=v;pageNumber=0;void load();}),select("Transaction view",[["ALL","All"],["EXPENSE","Expenses"],["INCOME","Revenue"],["PENDING","Pending settlement"]],filter,v=>{filter=v;pageNumber=0;void load();}),button("Export bank CSV",csv),button("Print / save PDF",()=>exportPrint("Ledger")),button("+ Add transaction",()=>entry.scrollIntoView({block:"start"}),true)),stats([["Net profit",money(amount(t.revenue)-amount(t.expenses))],["Total revenue",money(t.revenue)],["Total expenses",money(t.expenses)],["Average cost / acre",area?money(amount(t.expenses)/area):"—"]]),grid(card("Monthly cash flow",financeChart(list(d.monthly),r=>r.month)),card("Expense breakdown",chart(list(d.categories),r=>r.category,r=>amount(r.amount),"cost"),table(["Category","Amount"],list(d.categories),r=>[r.category,money(r.amount)]))),grid(body,entry));
        }
        await load();
      }else if(page==="market"){
        const d=await get(path);if(!active())return;
        const all=list(d.rates),alerts=list(d.alerts),rowsCard=card("Verified APMC mandi rates"),trend=card("30-day commodity trend"),compare=card("Mandi freight comparison");
        let district="",crop="",market="";
        const opts=(arr,label)=>[["",label],...[...new Set(arr.filter(Boolean))].sort().map(x=>[x,x])];
        const alert=card("Set a price alert",editor([["mandi","Mandi name"],["commodity","Commodity"],["direction","Alert when price",[["ABOVE","At or above target"],["BELOW","At or below target"]],"ABOVE"],["price","Target (₹/qtl)","number"]],"Save price alert",write("farmer/price-alerts")),node("p","Triggered alerts appear here after an officer publishes a matching rate."));
        function draw(){
          const visible=all.filter(r=>(!district||r.district===district)&&(!crop||r.commodity===crop)&&(!market||r.market===market));
          const values=r=>[r.market,r.district,r.commodity,r.arrivals_qtl,money(r.min_price)+" – "+money(r.max_price),money(r.modal_price),r.msp_price==null?"—":money(r.msp_price),r.trend_delta_pct==null?"—":r.trend_delta_pct+"%",r.source_name,date(r.price_date)];
          rowsCard.replaceChildren(node("h2","Verified APMC mandi rates"),pager(visible,["Mandi","District","Commodity","Arrivals qtl","Min / max","Modal ₹/qtl","MSP","Trend","Source","Updated"],values),button("Download filtered CSV",()=>csvDownload("mandi-rates.csv",[["Mandi","District","Commodity","Arrivals qtl","Min/max","Modal","MSP","Trend","Source","Updated"],...visible.map(values)])));
          const now=Date.now(),series=visible.filter(r=>Date.parse(r.price_date)>=now-30*86400000);
          trend.replaceChildren(node("h2","30-day commodity trend"),crop?chart(series.slice(0,30).reverse(),r=>date(r.price_date)+" · "+r.market,r=>amount(r.modal_price)):empty("Choose a commodity to inspect recent recorded prices."));
          compare.replaceChildren(node("h2","Mandi freight comparison"),node("p","Enter your transport cost per quintal to compare net returns for the filtered commodity."));
          const input=node("input");input.type="number";input.min="0";input.placeholder="Freight ₹/qtl";input.className="input";
          const result=node("div");compare.append(input,result);
          function net(){const freight=Number(input.value||0),latest=new Map();for(const r of visible){if(!latest.has(r.market))latest.set(r.market,r);}result.replaceChildren(table(["Mandi","Modal ₹/qtl","Net after freight"],[...latest.values()].slice(0,4),r=>[r.market,money(r.modal_price),money(amount(r.modal_price)-freight)]));}
          input.addEventListener("input",net);net();
        }
        draw();const gain=all.filter(r=>r.trend_delta_pct!=null).sort((a,b)=>amount(b.trend_delta_pct)-amount(a.trend_delta_pct))[0];
        const stack=node("div",null,"admin-stack");stack.append(trend,compare,alert);
        present(toolbar(select("District",opts(all.map(r=>r.district),"All districts"),district,v=>{district=v;draw();}),select("Mandi",opts(all.map(r=>r.market),"All mandis"),market,v=>{market=v;draw();}),select("Commodity",opts(all.map(r=>r.commodity),"All crops"),crop,v=>{crop=v;draw();}),button("Print / save PDF",()=>exportPrint("Market rates"))),
          stats([["Top recorded gain",gain?gain.commodity:"—",gain?gain.trend_delta_pct+"%":"No price trend recorded"],["Recorded rate rows",all.length],["Reported mandis",new Set(all.map(r=>r.market)).size],["Active alerts",alerts.filter(r=>r.is_active).length]]),grid(rowsCard,stack),card("My price alerts",table(["Mandi","Commodity","Direction","Target ₹/qtl","Last triggered","Status"],alerts,r=>[r.mandi_name,r.commodity,r.direction,money(r.target_price_inr),r.last_triggered_at?date(r.last_triggered_at):"—",r.is_active?"Active":"Paused"],r=>button(r.is_active?"Pause":"Enable",async()=>{try{await patch("farmer/price-alerts/"+r.id,{active:String(!r.is_active)});refresh();}catch(e){feedback.textContent=e.message;}}))));
      }
      else if(page==="guidance"){
        const d=await get(path);if(!active())return;const applications=list(d.applications),guides=list(d.guides),advisories=list(d.advisories);let season="";
        const recommendations=card("Sowing & crop care guidance");
        function draw(){recommendations.replaceChildren(node("h2","Sowing & crop care guidance"),table(["Crop","Season","Soil","Sowing window","Duration","Water requirement"],guides.filter(g=>!season||g.season===season),r=>[r.crop_name,r.season,r.soil_type,r.sowing_window,r.duration_days+" days",r.water_req]));}
        draw();
        const scheme=card("Track your scheme application",editor([["scheme","Scheme",[["PM-KISAN","PM-KISAN"],["PMFBY","PMFBY crop insurance"],["KCC","Kisan Credit Card"],["SUBSIDY","Subsidy"],["OTHER","Other"]]],["reference","Official application reference","text","",false],["amount","Recorded benefit / claim amount (₹)","number","0"],["milestone","Next milestone","date","",false],["details","Application status or notes","textarea"]],"Save application record",write("farmer/schemes")),node("small","This tracks an application you already submitted. It does not transmit an application to a government portal."));
        present(toolbar(select("Season",[["","All seasons"],...seasons],season,v=>{season=v;draw();}),button("Request soil test",()=>navigate("requirements")),button("+ Track scheme",()=>scheme.scrollIntoView({block:"start"}),true)),
          stats([["PM-KISAN records",applications.filter(a=>a.scheme_name==="PM-KISAN").length],["PMFBY records",applications.filter(a=>a.scheme_name==="PMFBY").length],["KCC / subsidy records",applications.filter(a=>["KCC","SUBSIDY"].includes(a.scheme_name)).length],["Published advisories",advisories.length]]),
          grid(card("Scheme & claim tracker",pager(applications,["Scheme","Reference","Amount","Status","Milestone"],r=>[r.scheme_name,r.reference_no,money(r.amount_inr),status(r.status),date(r.next_milestone_date)])),scheme),
          grid(recommendations,card("Published pest & seasonal advisories",...advisories.map(a=>card(a.category,node("p",a.message_en),node("small",[a.target_crop,date(a.created_at)].join(" · ")))),...(advisories.length?[]:[empty("No agriculture office advisories have been published for your farm.")]))));
        await window.SmartKrishiEmployeePages.farmerSupport(root,request,active,navigate);
      }else if(page==="profile"){
        const d=await get(path);if(!active())return;const p=d.profile,f=d.preferences;onProfile(p);
        const identity=card("Farmer identity & KYC",details([["Name",p.name],["Farmer ID",p.farmer_code],["KYC",p.kyc_status],["State / district",[p.state,p.district].filter(Boolean).join(" / ")],["Village / taluk",[p.village,p.taluk].filter(Boolean).join(" / ")],["Farm area",p.total_acreage+" ac · "+d.plotCount+" plots"],["Aadhaar",p.aadhaar_last4?"•••• "+p.aadhaar_last4:"—"],["DBT bank",p.bank_last4?[p.bank_name,"•••• "+p.bank_last4].filter(Boolean).join(" "):"—"],["DBT status",p.dbt_enabled?"Enabled":"Not verified"]]));
        const edit=editor([["name","Full name","text",p.name||""],["state","State","text",p.state||""],["district","District","text",p.district||""],["village","Village","text",p.village||""],["taluk","Taluk / block","text",p.taluk||"",false],["soil","Soil type","text",p.soil_type||"",false]],"Save profile",async b=>{await patch("farmer/settings/profile",b);refresh();});
        identity.append(edit,node("small","Identity or address changes return KYC to the review queue."));
        const security=card("Account security",details([["Mobile number registered",p.mobile_registered?"Yes":"No"],["Authenticator",p.mfa_enrolled?"Enrolled":"Not enrolled"]]),editor([["password","Current password","password"],["otp","Authenticator code (if enrolled)","text","",p.mfa_enrolled],["newPassword","New password (12+ characters)","password"]],"Change password and sign out",async b=>{await post("farmer/change-password",b);onSignOut("Password changed. Sign in again.");}),button("Revoke all sessions",async()=>{if(!confirm("Sign out this farmer account on every device?"))return;try{await post("farmer/settings/revoke-sessions",{});onSignOut("All sessions revoked.");}catch(e){feedback.textContent=e.message;}}));
        const pref=card("Language, units & notification preferences",node("p","Indian rupees (₹) · Quintals (qtl) · Acres (ac)"),editor([["language","Preferred language",languages,p.preferred_lang||"en"],["mandi","Market price alerts","checkbox",f.mandi_sms_whatsapp],["pest","Pest and weather notices","checkbox",f.pest_weather_alerts],["scheme","Scheme deadlines","checkbox",f.scheme_deadlines],["audit","Past record approval notices","checkbox",f.past_approval_notice]],"Save preferences",async b=>{await patch("farmer/settings/preferences",b);refresh();}),node("small","Market alerts are available in the portal. External SMS/WhatsApp delivery requires a configured gateway."));
        const backup=card("Offline data backup",node("p","Download your own recorded farm data as JSON, or protect it with a local encryption password."));
        backup.append(button("Download all records (JSON)",async()=>{try{const records=await get("farmer/backup");await post("farmer/export-log",{scope:"Farmer JSON backup"});downloadBlob(new Blob([JSON.stringify(records,null,2)],{type:"application/json"}),"smart-krishi-farm-backup.json");}catch(e){feedback.textContent=e.message;}}),
          editor([["passphrase","Backup encryption passphrase (12+ characters)","password"]],"Download encrypted backup",async b=>{
            if(b.passphrase.length<12)throw new Error("Enter at least 12 characters.");
            const records=await get("farmer/backup"),salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),encoder=new TextEncoder();
            const keyMaterial=await crypto.subtle.importKey("raw",encoder.encode(b.passphrase),"PBKDF2",false,["deriveKey"]);
            const key=await crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:310000,hash:"SHA-256"},keyMaterial,{name:"AES-GCM",length:256},false,["encrypt"]);
            const cipher=await crypto.subtle.encrypt({name:"AES-GCM",iv},key,encoder.encode(JSON.stringify(records)));
            const header=JSON.stringify({version:1,algorithm:"AES-GCM-256",kdf:"PBKDF2-SHA256",iterations:310000,salt:[...salt],iv:[...iv]})+"\n";
            await post("farmer/export-log",{scope:"Encrypted farmer backup"});downloadBlob(new Blob([header,cipher],{type:"application/octet-stream"}),"smart-krishi-farm.skbackup");
          }),node("small","Keep the passphrase safe. The encrypted file requires it to decrypt."));
        const left=node("div",null,"admin-stack"),right=node("div",null,"admin-stack");left.append(identity,security);right.append(pref,backup);present(grid(left,right));
      }
    }catch(error){if(active())root.replaceChildren(card(titles[page],empty(error.message||"Could not load server records."),button("Retry",refresh)));}
  }
  window.SmartKrishiFarmerPages=Object.freeze({mount,paths:Object.values(paths),titles,downloadAttachment});
})();
