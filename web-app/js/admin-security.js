(() => {
  "use strict";

  const settings = Object.freeze([
    { key: "globalFarmer2fa", group: "Farmer" },
    { key: "globalStaff2fa", group: "Staff" },
  ]);

  function make(tag, text, attrs = {}) {
    const node = document.createElement(tag);
    if (text) node.textContent = text;
    for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
    return node;
  }

  function mount(container, { role, request, onSessionEnded }) {
    if (!container || !["SUPER_ADMIN", "DISTRICT_ADMIN"].includes(role)) return () => {};

    const editable = role === "SUPER_ADMIN";
    const operation = new AbortController();
    let policy = null;
    let selected = null;
    let pending = false;

    const title = make("h2", "Admin security", { id: "admin-security-title" });
    const note = make("p", editable
      ? "Super Admins can enable a global requirement. This panel does not disable 2FA or change an individual account’s override."
      : "District Admin access is read-only. Only a Super Admin can update these global settings.", { class: "page-sub" });
    const policyList = make("ul", "", { class: "security-policy-list" });
    const status = make("p", "", { role: "status", "aria-live": "polite", class: "secure-status" });
    const refresh = make("button", "Refresh 2FA status", { type: "button", class: "btn btn-outline" });
    const form = make("form", "", { class: "security-policy-form" });
    const confirmation = make("p", "", { class: "security-policy-confirmation" });
    const label = make("label", "Audit reason", { class: "label", for: "security-policy-reason" });
    const reason = make("textarea", "", {
      id: "security-policy-reason", class: "textarea", maxlength: "240", rows: "3", required: "",
    });
    const confirm = make("button", "Confirm enable", { type: "submit", class: "btn btn-primary" });
    const cancel = make("button", "Cancel", { type: "button", class: "btn btn-outline" });
    const actions = make("div", "", { class: "auth-actions" });
    actions.append(confirm, cancel);
    form.append(confirmation, label, reason, actions);
    form.hidden = true;

    const rows = settings.map(setting => {
      const row = make("li", "", { class: "security-policy-row" });
      const label = make("strong", `${setting.group} global 2FA`);
      const value = make("span", "Not verified", { class: "security-policy-value" });
      const enable = make("button", `Review enabling ${setting.group} 2FA`, {
        type: "button", class: "btn btn-outline",
      });
      enable.hidden = true;
      enable.addEventListener("click", () => review(setting));
      row.append(label, value, enable);
      policyList.append(row);
      return { setting, value, enable };
    });

    container.setAttribute("aria-labelledby", title.id);
    container.replaceChildren(title, note, policyList, refresh, form, status);
    container.hidden = false;

    function dismissReview() {
      selected = null;
      reason.value = "";
      form.hidden = true;
    }

    function render() {
      for (const { setting, value, enable } of rows) {
        value.textContent = policy ? (policy[setting.key] ? "Required" : "Not globally required") : "Not verified";
        enable.hidden = !editable || policy?.[setting.key] !== false;
        enable.disabled = pending;
      }
      refresh.disabled = pending;
      confirm.disabled = pending;
      cancel.disabled = pending;
      reason.disabled = pending;
    }

    function review(setting) {
      if (!editable || pending || policy?.[setting.key] !== false) return;
      selected = setting;
      confirmation.textContent = `Require 2FA for ${setting.group.toLowerCase()} accounts without an individual override? Confirm that affected users are enrolled before enabling.`;
      reason.value = "";
      form.hidden = false;
      reason.focus();
    }

    function readPolicy(result) {
      const data = result.body?.data;
      if (!result.ok || typeof data?.globalFarmer2fa !== "boolean" || typeof data?.globalStaff2fa !== "boolean") return null;
      return { globalFarmer2fa: data.globalFarmer2fa, globalStaff2fa: data.globalStaff2fa };
    }

    async function load() {
      if (pending || operation.signal.aborted) return;
      dismissReview();
      policy = null;
      pending = true;
      status.textContent = "Checking the current server policy…";
      render();
      try {
        const result = await request("admin/security/global-policy", { signal: operation.signal });
        if (operation.signal.aborted) return;
        if (result.status === 401) {
          onSessionEnded();
          return;
        }
        policy = readPolicy(result);
        status.textContent = policy ? "Current policy confirmed by the server."
          : "Could not verify the current policy. No changes can be made.";
      } catch {
        if (!operation.signal.aborted) status.textContent = "Could not reach the server. No changes can be made.";
      } finally {
        pending = false;
        if (!operation.signal.aborted) render();
      }
    }

    async function save(event) {
      event.preventDefault();
      if (operation.signal.aborted || !editable || pending || !selected || policy?.[selected.key] !== false) return;
      const requested = selected;
      const explanation = reason.value.trim();
      if (!explanation || explanation.length > 240) {
        status.textContent = "Enter an audit reason, up to 240 characters.";
        reason.focus();
        return;
      }
      pending = true;
      status.textContent = "Saving the change on the server…";
      render();
      try {
        const result = await request("admin/security/global-policy", {
          method: "PATCH",
          data: { [requested.key]: true, reason: explanation },
          signal: operation.signal,
        });
        if (operation.signal.aborted) return;
        if (result.status === 401) {
          onSessionEnded();
          return;
        }
        policy = readPolicy(result);
        status.textContent = policy?.[requested.key] === true ? `${requested.group} 2FA is now required by global policy.`
          : "The server did not confirm the change. Refresh the policy before attempting another update.";
        if (policy?.[requested.key] !== true) policy = null;
      } catch {
        if (!operation.signal.aborted) {
          policy = null;
          status.textContent = "The update could not be verified. Refresh the policy before trying again.";
        }
      } finally {
        pending = false;
        if (!operation.signal.aborted) {
          dismissReview();
          render();
          refresh.focus();
        }
      }
    }

    refresh.addEventListener("click", load);
    cancel.addEventListener("click", () => {
      dismissReview();
      rows.find(({ enable }) => !enable.hidden)?.enable.focus();
    });
    form.addEventListener("submit", save);
    void load();

    return () => {
      operation.abort();
      container.hidden = true;
      container.replaceChildren();
    };
  }

  window.SmartKrishiAdminSecurity = Object.freeze({ mount });
})();
