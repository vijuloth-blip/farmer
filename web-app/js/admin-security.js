(() => {
  "use strict";

  const ranks = { SUPER_ADMIN:100, ADMIN:90, DISTRICT_ADMIN:80, BLOCK_OFFICER:60,
    FIELD_OFFICER:40, AGRONOMIST:40, MANDI_OPERATOR:35, SOIL_LAB_TECH:35, FARMER:10 };
  const staffRoles = ["FIELD_OFFICER", "AGRONOMIST", "MANDI_OPERATOR", "SOIL_LAB_TECH", "BLOCK_OFFICER"];
  const make = (tag, text, className) => {
    const node = document.createElement(tag);
    if (text !== undefined && text !== null) node.textContent = String(text);
    if (className) node.className = className;
    return node;
  };
  const list = value => Array.isArray(value) ? value : [];

  function mount(container, { role, request, onSessionEnded }) {
    if (!container || !["ADMIN", "SUPER_ADMIN", "DISTRICT_ADMIN"].includes(role)) return () => {};
    const controller = new AbortController();
    const canManage = target => (ranks[role] || 0) > (ranks[target] || 0);
    let policy = null, users = [], allUsers = [], threats = {}, filter = "employee", busy = false;
    const status = make("p", "Loading current security settings…", "secure-status");
    const title = make("h2", "User Access, 2FA & Security Control");
    const intro = make("p", "Live account security and staff onboarding. Changes are sent to the secured admin API and recorded by the server.", "page-sub");
    const stats = make("div", null, "portal-stat-grid");
    const global = make("section", null, "portal-card");
    const accounts = make("section", null, "portal-card");
    const onboarding = make("section", null, "portal-card");
    const hardening = make("section", null, "portal-card");
    container.setAttribute("aria-labelledby", "admin-security-title");
    title.id = "admin-security-title";
    container.hidden = false;
    const panels = make("div", null, "admin-split");
    panels.append(accounts, onboarding);
    container.replaceChildren(title, status, stats, panels, global, hardening);
    title.hidden = true;
    stats.append(...["Staff 2FA","Farmer 2FA","Password resets","Security threats"].map(label=>stat(label,"—")));
    accounts.append(make("h2","Staff and farmer access"),make("p","Retrieving account records…","admin-empty"));
    global.append(make("h2","Global security policy"));
    hardening.append(make("h2","Threat monitoring"));
    onboarding.append(make("h2","Generate employee credentials"));
    buildOnboarding();

    function stat(label, value) {
      const box = make("article", null, "portal-stat-card");
      box.append(make("p", label, "portal-stat-label"), make("strong", value, "portal-stat-value"));
      return box;
    }
    function apiData(result) {
      if (result.status === 401) { onSessionEnded(); throw new Error("Session ended"); }
      if (!result.ok) throw new Error("The server did not accept the request.");
      return result.body?.data;
    }
    function field(labelText, name, type = "text", required = false) {
      const label = make("label", labelText, "portal-field");
      const input = document.createElement(type === "select" ? "select" : "input");
      input.name = name;
      input.required = required;
      if (type !== "select") input.type = type;
      label.append(input);
      return { label, input };
    }
    function savePolicy(patch, reason) {
      return request("admin/security/global-policy", {
        method: "PATCH", data: { ...patch, reason }, signal: controller.signal,
      });
    }
    async function refresh(force = false) {
      if (busy || controller.signal.aborted) return;
      busy = true;
      status.textContent = "Loading live security records…";
      try {
        const [p, u, a, t] = await Promise.all([
          request("admin/security/global-policy", { signal: controller.signal, force }),
          request(`admin/security/users?role=${encodeURIComponent(filter)}&page=0&size=100`, { signal: controller.signal, force }),
          request("admin/security/users?role=all&page=0&size=100", { signal: controller.signal, force }),
          request("admin/security/threats", { signal: controller.signal, force }).catch(()=>({ok:false})),
        ]);
        if (controller.signal.aborted) return;
        policy = apiData(p);
        const page = apiData(u), allPage = apiData(a);
        users = list(page?.content);
        allUsers = list(allPage?.content);
        threats = t.ok ? apiData(t) || {} : {};
        status.textContent = t.ok ? "" : "Threat monitoring unavailable.";
        render();
      } catch (error) {
        if (!controller.signal.aborted && error.message !== "Session ended") {
          status.textContent = "Could not load security records. No changes were made.";
        }
      } finally { busy = false; }
    }
    function updateStats(allUsers) {
      const staff = allUsers.filter(u => u.role !== "FARMER");
      const farmers = allUsers.filter(u => u.role === "FARMER");
      const effective = user => user.is2faRequiredOverride ?? (user.role === "FARMER" ? policy?.globalFarmer2fa : policy?.globalStaff2fa);
      const staffOn = staff.filter(effective).length;
      const farmerOn = farmers.filter(effective).length;
      stats.replaceChildren(
        stat("Staff with 2FA required", `${staffOn} / ${staff.length}`),
        stat("Farmers with 2FA required", `${farmerOn} / ${farmers.length}`),
        stat("Password resets (30 days)", threats.resetsLast30Days ?? "—"),
        stat("Unresolved security threats", threats.openThreatCount ?? "—"),
      );
    }
    async function changeUser(user, nextValue, reason) {
      if (!canManage(user.role) || busy) return;
      busy = true;
      try {
        apiData(await request(`admin/security/users/${user.id}/2fa`, {
          method: "PATCH", data: { is2faRequiredOverride: nextValue, reason }, signal: controller.signal,
        }));
        status.textContent = "Per-user 2FA setting saved.";
        busy = false;
        await refresh();
      } catch (error) {
        if (!controller.signal.aborted && error.message !== "Session ended") status.textContent = "Could not change this user’s 2FA setting. Check your role and audit reason.";
      } finally { busy = false; }
    }
    function showResetForm(user, host) {
      host.replaceChildren();
      const form = document.createElement("form"); form.className = "portal-security-action";
      const reason = field("Required audit reason", "reason", "text", true);
      const submit = make("button", "Issue one-time temporary password", "btn btn-primary"); submit.type = "submit";
      const cancel = make("button", "Cancel", "btn btn-outline"); cancel.type = "button";
      cancel.addEventListener("click", () => void refresh());
      const output = make("output"); output.hidden = true;
      form.append(reason.label, submit, cancel, output);
      form.addEventListener("submit", async event => {
        event.preventDefault(); submit.disabled = true;
        try {
          const result = apiData(await request(`admin/security/users/${user.id}/reset-password`, {
            method: "POST", data: { mode: "TEMP_PWD", reason: reason.input.value.trim() }, signal: controller.signal,
          }));
          output.hidden = false;
          output.textContent = `One-time password (expires ${result.expiresAt}): ${result.oneTimeTempPassword}. Copy and hand it to the verified user securely; it cannot be retrieved again.`;
          submit.remove(); cancel.textContent = "Close";
          status.textContent = "Password reset recorded; the user’s active sessions were revoked.";
        } catch (error) {
          if (!controller.signal.aborted && error.message !== "Session ended") status.textContent = "Password reset was not completed. Check your role and audit reason.";
          submit.disabled = false;
        }
      });
      host.append(form);
    }
    function render() {
      updateStats(allUsers);
      global.replaceChildren(make("h2", "Global security policy"));
      const policyRows = [
        ["globalStaff2fa", "Require staff 2FA"], ["globalFarmer2fa", "Require farmer 2FA"],
        ["ipGuardEnabled", "Brute-force and IP guard"], ["passkeyWebauthnEnabled", "Passkey / WebAuthn readiness"],
        ["anomalyAlertsEnabled", "Anomaly alerts"],
      ];
      policyRows.forEach(([key, labelText]) => {
        const row = make("div", null, "security-policy-row");
        const val = !!policy?.[key];
        row.append(make("strong", labelText), make("span", val ? "Enabled" : "Disabled", "security-policy-value"));
        const stepUpRequired = key === "globalStaff2fa" && val;
        const button = make("button", val ? "Disable" : "Enable", "btn btn-outline");
        button.type = "button";
        button.disabled = role !== "SUPER_ADMIN";
        button.title = "Only a Super Admin can change global policy.";
        button.addEventListener("click", async () => {
          const reason = window.prompt(`Audit reason for ${val ? "disabling" : "enabling"} this security policy:`);
          if (!reason?.trim()) return;
          button.disabled = true;
          try {
            let token;
            if (stepUpRequired) {
              const otp = window.prompt("Enter the current six-digit Super Admin authenticator code:");
              if (!otp) return;
              token = apiData(await request("admin/security/step-up", { method: "POST", data: { otp }, signal: controller.signal })).token;
            }
            policy = apiData(await request("admin/security/global-policy", {
              method: "PATCH", data: { [key]: !val, reason: reason.trim() }, token, signal: controller.signal,
            }));
            status.textContent = "Global policy updated and audited."; render();
          }
          catch (error) { if (!controller.signal.aborted && error.message !== "Session ended") status.textContent = "Policy update failed. No change was confirmed by the server."; }
          finally { if (!controller.signal.aborted) button.disabled = false; }
        });
        row.append(button); global.append(row);
      });
      const config = make("p", `Session timeout: ${policy?.sessionTimeoutMin ?? "—"} minutes · Failed-login threshold: ${policy?.maxFailedLogins ?? "—"} · Staff password rotation: ${policy?.staffPwdRotationDays ?? "—"} days`);
      global.append(config);
      accounts.replaceChildren(make("h2", "Employees & farmers — account controls"));
      const tabs = make("div", null, "portal-security-tabs");
      [["employee", "Employees"], ["farmer", "Farmers"], ["all", "All users"]].forEach(([value, labelText]) => {
        const button = make("button", labelText, "btn btn-outline"); button.type = "button";
        button.setAttribute("aria-pressed", String(filter === value));
        button.addEventListener("click", () => { filter = value; void refresh(); }); tabs.append(button);
      });
      accounts.append(tabs, make("div", null, "portal-table-wrap"));
      accounts.lastElementChild.append(accountsTable());

      hardening.replaceChildren(make("h2", "Threat monitoring"));
      const threatRows = list(threats.recentThreats).map(item => ({
        id: item.id, event: item.eventType, account: item.userId || item.usernameCode,
        ip: item.ipMasked, time: item.createdAt, resolved: item.resolved ? "Resolved" : "Open",
      }));
      hardening.append(makeTable(["Event", "Account", "Masked IP", "Time", "Status"], threatRows,
        row => [row.event, row.account, row.ip, row.time, row.resolved], "No recent threat records are available."));
    }
    function accountsTable() {
      const native = document.createElement("table"); native.className = "portal-table";
      const header = document.createElement("tr"); ["User & ID", "Role", "2FA", "Status", "Actions"].forEach(x => header.append(make("th", x)));
      const thead = document.createElement("thead"); thead.append(header); native.append(thead);
      const body = document.createElement("tbody");
      users.forEach(user => {
        const row = document.createElement("tr"), who = make("td", user.fullName || "Name not provided");
        who.append(make("small", user.usernameCode || user.email || `Account ${user.id}`));
        row.append(who, make("td", user.role), make("td", user.is2faRequiredOverride == null ? "Inherits policy" : user.is2faRequiredOverride ? "Required" : "Optional"), make("td", user.status || (user.active ? "ACTIVE" : "INACTIVE")));
        const actions = make("td"), toggle = make("button", "Change 2FA", "btn btn-outline"), reset = make("button", "Reset password", "btn btn-outline");
        toggle.type = reset.type = "button"; toggle.disabled = reset.disabled = !canManage(user.role);
        toggle.addEventListener("click", () => { const current = user.is2faRequiredOverride ?? (user.role === "FARMER" ? policy.globalFarmer2fa : policy.globalStaff2fa); const reason = window.prompt("Audit reason for this 2FA change:"); if (reason?.trim()) void changeUser(user, !current, reason.trim()); });
        reset.addEventListener("click", () => showResetForm(user, actions));
        actions.append(toggle, reset); row.append(actions); body.append(row);
      });
      if (!users.length) { const row = document.createElement("tr"), cell = make("td", "No accounts are available for this server-side role filter."); cell.colSpan = 5; row.append(cell); body.append(row); }
      native.append(body); return native;
    }
    function makeTable(headers, rows, values, emptyText) {
      const wrap = make("div", null, "portal-table-wrap"), table = document.createElement("table"); table.className = "portal-table";
      const thead = document.createElement("thead"), tr = document.createElement("tr"); headers.forEach(x => tr.append(make("th", x))); thead.append(tr); table.append(thead);
      const tbody = document.createElement("tbody");
      if (!rows.length) { const row = document.createElement("tr"), cell = make("td", emptyText); cell.colSpan = headers.length; row.append(cell); tbody.append(row); }
      rows.forEach(data => { const row = document.createElement("tr"); values(data).forEach(x => row.append(make("td", x ?? "—"))); tbody.append(row); });
      table.append(tbody); wrap.append(table); return wrap;
    }
    function buildOnboarding() {
      const form = document.createElement("form"); form.className = "portal-form";
      const fullName = field("Full name", "fullName", "text", true);
      const roleField = field("Role", "role", "select", true);
      staffRoles.forEach(value => { const option = make("option", value.replaceAll("_", " ")); option.value = value; roleField.input.append(option); });
      const district = field("District code", "districtCode", "text", true);
      const block = field("Assigned block", "assignedBlock", "text", true);
      const email = field("Email (optional)", "email", "email");
      const mobile = field("Mobile (optional)", "mobile", "tel");
      const create = make("button", "Create staff ID and temporary password", "btn btn-primary"); create.type = "submit";
      const output = make("output"); output.hidden = true;
      form.append(fullName.label, roleField.label, district.label, block.label, email.label, mobile.label, create, output);
      form.addEventListener("submit", async event => {
        event.preventDefault(); create.disabled = true;
        try {
          const result = apiData(await request("admin/security/employees/create-credentials", {
            method: "POST", data: { fullName: fullName.input.value.trim(), role: roleField.input.value,
              districtCode: district.input.value.trim(), assignedBlock: block.input.value.trim(),
              email: email.input.value.trim() || null, mobile: mobile.input.value.trim() || null,
              require2faOnFirstLogin: true, forcePasswordChange: true }, signal: controller.signal,
          }));
          output.hidden = false;
          output.textContent = `Created ${result.employeeId}. One-time temporary password (expires ${result.tempPasswordExpiresAt}): ${result.oneTimeTempPassword}. Copy and deliver it securely now; it will not be shown again.`;
          create.remove(); fullName.input.value = ""; email.input.value = ""; mobile.input.value = "";
          status.textContent = "Staff account created and recorded on the server.";
        } catch (error) {
          if (!controller.signal.aborted && error.message !== "Session ended") status.textContent = "Staff account was not created. Check the form and your admin permissions.";
          create.disabled = false;
        }
      });
      onboarding.append(form);
    }
    const refreshButton = make("button", "Refresh server security data", "btn btn-outline");
    refreshButton.type = "button"; refreshButton.addEventListener("click", () => void refresh(true));
    title.after(refreshButton);
    void refresh();
    return () => { controller.abort(); container.hidden = true; container.replaceChildren(); };
  }
  window.SmartKrishiAdminSecurity = Object.freeze({ mount });
})();
