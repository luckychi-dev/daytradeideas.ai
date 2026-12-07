(function () {
  "use strict";
  const admin = window.DTIAIAdmin;
  let currentItems = [];

  function status(item) {
    const label = item.active ? "active" : item.status === "revoked" ? "revoked" : "expired";
    return `<span class="dtiai-status ${item.active ? "is-active" : "is-suspended"}">${admin.esc(label)}</span>`;
  }

  function rows(items) {
    if (!items.length) {
      return '<tr><td colspan="5">No manual email access yet.</td></tr>';
    }
    return items.map((item) => `
      <tr data-access-row="${admin.esc(item.id)}">
        <td><strong>${admin.esc(item.email)}</strong>
          <small>${admin.esc(item.note || "No note")}</small></td>
        <td>${status(item)}</td>
        <td>${admin.esc(item.expiresOn || "No expiry")}</td>
        <td>${admin.esc(admin.date(item.updatedAt))}</td>
        <td class="dtiai-row-actions">
          <button class="button button-small" data-access-edit>Edit</button>
          <button class="button button-small button-link-delete" data-access-delete>Delete</button>
        </td>
      </tr>`).join("");
  }

  async function load(panel) {
    const search = panel.querySelector('[name="access-search"]').value.trim();
    try {
      const response = await admin.direct(
        `/dtiai/v1/admin/access?search=${encodeURIComponent(search)}`
      );
      currentItems = response.data || [];
      panel.querySelector("[data-access-table]").innerHTML = rows(currentItems);
    } catch (error) {
      admin.showError(panel, error);
    }
  }

  function reset(form) {
    form.reset();
    form.elements.id.value = "";
    form.elements.notify.checked = true;
    form.querySelector("[data-submit]").textContent = "Add access";
    form.querySelector("[data-cancel]").hidden = true;
  }

  function edit(form, item) {
    const fields = form.elements;
    fields.id.value = item.id;
    fields.email.value = item.email;
    fields.status.value = item.status;
    fields.expires_on.value = item.expiresOn || "";
    fields.note.value = item.note || "";
    fields.notify.checked = false;
    form.querySelector("[data-submit]").textContent = "Update access";
    form.querySelector("[data-cancel]").hidden = false;
    form.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  function payload(form) {
    const fields = form.elements;
    return {
      email: fields.email.value.trim(),
      status: fields.status.value,
      expires_on: fields.expires_on.value || null,
      note: fields.note.value.trim(),
      notify: fields.notify.checked,
    };
  }

  async function save(panel, form) {
    const data = payload(form);
    const id = form.elements.id.value;
    const path = id ? `/dtiai/v1/admin/access/${id}` : "/dtiai/v1/admin/access";
    const button = form.querySelector("[data-submit]");
    button.disabled = true;
    try {
      const response = await admin.direct(path, {
        method: id ? "PATCH" : "POST",
        data,
      });
      if (data.notify && !response.emailSent) {
        admin.notify("Access saved, but the instruction email could not be sent.", "error");
      } else {
        admin.notify(
          data.notify ? "Access saved and instructions emailed." : "Access saved.",
          "success"
        );
      }
      reset(form);
      await load(panel);
    } catch (error) {
      admin.notify(error.message || "Could not save access.", "error");
    } finally {
      button.disabled = false;
    }
  }

  async function remove(panel, item) {
    if (!window.confirm(`Delete AI access for ${item.email}?`)) return;
    try {
      await admin.direct(`/dtiai/v1/admin/access/${item.id}`, { method: "DELETE" });
      admin.notify("Access deleted.", "success");
      await load(panel);
    } catch (error) {
      admin.notify(error.message || "Could not delete access.", "error");
    }
  }

  admin.onTab("access", async (panel) => {
    panel.innerHTML = `
      <section class="dtiai-card">
        <div class="dtiai-card-head"><div><h2>Manual email access</h2>
          <p>Grant AI Mentor access without a subscription. Changes apply on the next verification.</p></div></div>
        <form class="dtiai-filters" data-access-form>
          <input type="hidden" name="id">
          <input type="email" name="email" required placeholder="member@example.com" aria-label="Email address">
          <select name="status" aria-label="Access status">
            <option value="active">Active</option>
            <option value="revoked">Revoked</option>
          </select>
          <label class="dtiai-check">Expires <input type="date" name="expires_on"></label>
          <input type="text" name="note" maxlength="255" placeholder="Internal note (optional)">
          <label class="dtiai-check"><input type="checkbox" name="notify" checked> Email instructions</label>
          <button class="button button-primary" type="submit" data-submit>Add access</button>
          <button class="button" type="button" data-cancel hidden>Cancel</button>
        </form>
        <form class="dtiai-filters" data-access-search>
          <input type="search" name="access-search" placeholder="Search email or note">
          <button class="button" type="submit">Search</button>
        </form>
        <div class="dtiai-table-wrap">
          <table class="widefat striped"><thead><tr>
            <th>Email</th><th>Status</th><th>Expires</th><th>Updated</th><th>Actions</th>
          </tr></thead><tbody data-access-table></tbody></table>
        </div>
      </section>`;
    const form = panel.querySelector("[data-access-form]");
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      save(panel, form);
    });
    form.querySelector("[data-cancel]").addEventListener("click", () => reset(form));
    panel.querySelector("[data-access-search]").addEventListener("submit", (event) => {
      event.preventDefault();
      load(panel);
    });
    panel.addEventListener("click", (event) => {
      const row = event.target.closest("[data-access-row]");
      if (!row) return;
      const item = currentItems.find(
        (entry) => String(entry.id) === row.dataset.accessRow
      );
      if (event.target.closest("[data-access-edit]") && item) edit(form, item);
      if (event.target.closest("[data-access-delete]") && item) remove(panel, item);
    });
    await load(panel);
  });
})();
