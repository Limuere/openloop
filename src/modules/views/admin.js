import {
  ACCOUNT_STATUS,
  ALL_PERMISSIONS,
  PERMISSIONS,
  PROPERTY_STATUS,
  REFUND_STATUS,
  ROLES,
  TICKET_STATUS
} from "../../config/constants.js";
import { csvCell, escapeHtml, hasPermission, isAdminRole, isSuperAdmin } from "../../core/security.js";
import { runFraudScan } from "../../algorithms/intelligence.js";
import { createAdminAccount } from "../../services/auth/authService.js";
import { BACKEND_REQUIRED_CAPABILITIES } from "../../services/database/schema.js";
import { store } from "../../services/database/store.js";
import { adminVerifyManualPayment } from "../../services/payments/paymentService.js";
import { wrapShell } from "../layout.js";
import { formatDate, formatDateTime, formatMoney, icon, showToast, statCard, statusBadge } from "../ui.js";

function renderOverview(user) {
  const m = store.analytics.platformOverview();
  const scan = runFraudScan({
    users: store.users.all(),
    properties: store.properties.all(),
    reports: store.reports.all()
  });

  return `
    <div class="notice notice--gold">
      ${icon("shield", 18)}
      <span>All statistics below are computed directly from actual stored application records — zero invented numbers. Production deployment requires enforcing these permissions server-side in Google Apps Script.</span>
    </div>
    <div class="stats-grid">
      ${statCard({ label: "Total Users", value: m.totalUsers, iconName: "users" })}
      ${statCard({ label: "Tenants", value: m.totalTenants, iconName: "user" })}
      ${statCard({ label: "Landlords", value: m.totalLandlords, iconName: "home" })}
      ${statCard({ label: "Service Providers", value: m.totalServiceProviders, iconName: "wrench" })}
      ${statCard({ label: "Active Sessions", value: m.currentlyActiveUsers, iconName: "check", accent: "success" })}
      ${statCard({ label: "Suspended Users", value: m.suspendedUsers, iconName: "alert", accent: m.suspendedUsers ? "danger" : "" })}
      ${statCard({ label: "Total Properties", value: m.totalProperties, iconName: "home" })}
      ${statCard({ label: "Active Properties", value: m.activeProperties, iconName: "check", accent: "success" })}
      ${statCard({ label: "Service Listings", value: m.totalServices, iconName: "wrench" })}
      ${statCard({ label: "Total Enquiries", value: m.totalEnquiries, iconName: "mail" })}
      ${statCard({ label: "Open Support Tickets", value: m.openSupportTickets, iconName: "support", accent: m.openSupportTickets ? "gold" : "" })}
      ${statCard({ label: "Verified Transactions", value: m.totalVerifiedTransactions, iconName: "card" })}
      ${statCard({ label: "Refund Records", value: m.totalRefunds, iconName: "alert" })}
      ${statCard({ label: "Platform Revenue", value: formatMoney(m.netRevenue, m.currency), hint: `Gross ${formatMoney(m.grossRevenue, m.currency)} − Refunded ${formatMoney(m.totalRefunded, m.currency)}`, iconName: "chart", accent: "gold" })}
    </div>

    <div class="two-col">
      <section class="glass-panel panel-pad oli-panel">
        <p class="oli-title">${icon("sparkles", 15)} OLI Fraud &amp; Risk Summary</p>
        <p class="text-muted mt-0">${escapeHtml(scan.disclaimer)}</p>
        <p><strong>${scan.totalFlags}</strong> advisory flag(s) detected (${scan.highSeverityCount} High severity).</p>
        ${hasPermission(user, PERMISSIONS.INTELLIGENCE_VIEW) ? `<button type="button" class="outline-button btn-xs" data-adm-tab="intelligence">Open Intelligence Centre</button>` : ""}
      </section>
      <section class="glass-panel panel-pad">
        <h3 class="mt-0">${icon("lock", 16)} Google Backend Readiness</h3>
        <p class="text-muted mt-0">Backend Mode: <strong>${escapeHtml(store.config.get().backendMode)}</strong> (${store.backendAdapter.isConfigured() ? "URL configured" : "Awaiting Apps Script Web App URL"}).</p>
        <p class="text-muted mb-0">${BACKEND_REQUIRED_CAPABILITIES.length} critical capabilities prepared for server-side enforcement.</p>
      </section>
    </div>`;
}

function renderUsers(state) {
  const actor = state.currentUser;
  const search = String(state.adminUserSearch || "").trim().toLowerCase();
  const canManage = hasPermission(actor, PERMISSIONS.USERS_MANAGE);
  const canReset = hasPermission(actor, PERMISSIONS.USERS_RESET_PASSWORD);
  const users = store.users.allSafe().filter(u => {
    if (!search) return true;
    return `${u.name} ${u.email} ${u.phone} ${u.role} ${u.city} ${u.status}`.toLowerCase().includes(search);
  });
  const reports = store.reports.all();

  return `
    <section class="glass-panel panel-pad">
      <div class="section-head">
        <h2 class="mt-0">${icon("users", 20)} User Management (${users.length})</h2>
        <input class="field" id="admin-user-search" placeholder="Search name, email, phone, role..." value="${escapeHtml(state.adminUserSearch || "")}" style="min-width:260px;min-height:40px" />
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Name</th><th>Contact</th><th>Role</th><th>Registered</th><th>Status</th><th>Actions</th></tr></thead>
          <tbody>
            ${users.map(u => `
              <tr>
                <td><strong>${escapeHtml(u.name)}</strong><br /><small class="text-muted">${escapeHtml(u.city || "")}</small></td>
                <td>${escapeHtml(u.email || "—")}<br /><small class="text-muted">${escapeHtml(u.phone || "")}</small></td>
                <td>${escapeHtml(u.role)}</td>
                <td>${escapeHtml(formatDate(u.createdAt))}</td>
                <td>${statusBadge(u.status || "Active")}</td>
                <td>
                  <div class="btn-row">
                    ${canManage && u.role !== ROLES.SUPER_ADMIN ? (
                      u.status === ACCOUNT_STATUS.SUSPENDED
                        ? `<button type="button" class="success-button btn-xs" data-adm-reactivate="${escapeHtml(u.id)}">Reactivate</button>`
                        : `<button type="button" class="danger-button btn-xs" data-adm-suspend="${escapeHtml(u.id)}">Suspend</button>`
                    ) : ""}
                    ${canReset ? `<button type="button" class="outline-button btn-xs" data-adm-reset-pwd="${escapeHtml(u.id)}">Reset Pwd</button>` : ""}
                  </div>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
      ${reports.length ? `
        <hr class="divider" />
        <h3>Open Reports for Investigation (${reports.filter(r => r.status === "Open").length} open)</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Date</th><th>Target</th><th>Reason</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              ${reports.map(r => `
                <tr>
                  <td>${escapeHtml(formatDate(r.createdAt))}</td>
                  <td>${escapeHtml(r.targetType)} · ${escapeHtml(r.targetId)}</td>
                  <td>${escapeHtml(r.reason)}</td>
                  <td>${statusBadge(r.status)}</td>
                  <td>${r.status === "Open" ? `<button type="button" class="outline-button btn-xs" data-resolve-report="${escapeHtml(r.id)}">Mark Reviewed</button>` : "—"}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>` : ""}
    </section>`;
}

function renderListingsMod(user) {
  const properties = store.properties.all();
  const canMod = hasPermission(user, PERMISSIONS.LISTINGS_MODERATE);
  return `
    <section class="glass-panel panel-pad">
      <h2 class="mt-0">${icon("home", 20)} Listing Moderation (${properties.length})</h2>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>ID</th><th>Type</th><th>Location</th><th>Price</th><th>Landlord</th><th>Status</th><th>Moderate</th></tr></thead>
          <tbody>
            ${properties.map(p => `
              <tr>
                <td>${escapeHtml(p.id)}</td>
                <td>${escapeHtml(p.type)}</td>
                <td>${escapeHtml(p.community)}, ${escapeHtml(p.city)}</td>
                <td>${escapeHtml(formatMoney(p.price, p.currency))}</td>
                <td>${escapeHtml(p.landlord || "—")}</td>
                <td>${statusBadge(p.status)}</td>
                <td>
                  ${canMod ? `
                    <select data-adm-prop-status="${escapeHtml(p.id)}" style="background:rgba(18,56,122,.75);border:1px solid rgba(255,255,255,.35);border-radius:8px;padding:4px">
                      ${Object.values(PROPERTY_STATUS).map(s => `<option value="${escapeHtml(s)}" ${p.status === s ? "selected" : ""}>${escapeHtml(s)}</option>`).join("")}
                    </select>` : "View only"}
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </section>`;
}

function renderFinance(user) {
  const cfg = store.config.get();
  const payments = store.payments.all();
  const refunds = store.refunds.all();
  const disputes = store.disputes.all();
  const canConfig = hasPermission(user, PERMISSIONS.FINANCE_CONFIG);
  const canManage = hasPermission(user, PERMISSIONS.FINANCE_MANAGE);
  const canRefund = hasPermission(user, PERMISSIONS.FINANCE_REFUNDS);

  return `
    <div class="dashboard-stack">
      <section class="glass-panel panel-pad">
        <div class="section-head">
          <div>
            <h2 class="mt-0">${icon("card", 20)} Payment &amp; Pricing Configuration</h2>
            <p>Current contact-landlord fee: <strong>${escapeHtml(formatMoney(cfg.contactLandlordPrice, cfg.contactLandlordCurrency))}</strong></p>
          </div>
          <button type="button" class="outline-button btn-sm" id="export-finance-csv">${icon("download", 14)} Export CSV</button>
        </div>
        <div class="notice notice--warn">
          ${icon("alert", 18)}
          <span><strong>PayPal Secret Safety:</strong> Never enter PayPal Client Secret, Webhook Secret, or bank passwords here. Only non-secret configuration is stored locally; secrets belong exclusively in Google Apps Script <code>PropertiesService</code>.</span>
        </div>
        ${canConfig ? `
          <form id="finance-config-form" class="form-grid form-grid--3">
            <label class="stack-field"><span>Contact Landlord Price *</span><input name="contactLandlordPrice" type="number" min="0" step="0.01" value="${escapeHtml(cfg.contactLandlordPrice)}" required /></label>
            <label class="stack-field"><span>Platform Fee Currency</span><input name="contactLandlordCurrency" value="${escapeHtml(cfg.contactLandlordCurrency || "USD")}" maxlength="3" required /></label>
            <label class="stack-field"><span>Featured Listing Price</span><input name="featuredListingPrice" type="number" min="0" step="0.01" value="${escapeHtml(cfg.featuredListingPrice || 0)}" /></label>
            <label class="stack-field"><span>Service Boost Price</span><input name="serviceBoostPrice" type="number" min="0" step="0.01" value="${escapeHtml(cfg.serviceBoostPrice || 0)}" /></label>
            <label class="stack-field"><span>PayPal Mode</span><select name="paypalMode"><option value="sandbox" ${cfg.paypal?.mode === "sandbox" ? "selected" : ""}>Sandbox</option><option value="live" ${cfg.paypal?.mode === "live" ? "selected" : ""}>Live (requires verified server creds)</option></select></label>
            <label class="stack-field"><span>Merchant PayPal Email</span><input name="merchantEmail" type="email" placeholder="merchant@company.com" value="${escapeHtml(cfg.paypal?.merchantEmail || "")}" /></label>
            <label class="stack-field col-span-full"><span>Google Apps Script Web App URL (optional future backend)</span><input name="googleAppsScriptUrl" placeholder="https://script.google.com/macros/s/.../exec" value="${escapeHtml(cfg.googleAppsScriptUrl || "")}" /></label>
            <div class="col-span-full btn-row">
              <button type="submit" class="glossy-button btn-sm">Save Configuration</button>
              <button type="button" class="outline-button btn-sm" id="preset-free-btn">Set Contact Fee: USD 0.00</button>
              <button type="button" class="outline-button btn-sm" id="preset-2usd-btn">Set Contact Fee: USD 2.00</button>
            </div>
          </form>` : `<p class="text-muted">Only Super Administrators can modify platform pricing &amp; gateway configuration.</p>`}
      </section>

      <section class="glass-panel panel-pad">
        <h3 class="mt-0">Transaction History (${payments.length})</h3>
        ${payments.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Ref</th><th>Date</th><th>Action</th><th>Provider</th><th>Amount</th><th>Status</th><th>Action</th></tr></thead>
              <tbody>
                ${payments.map(p => `
                  <tr>
                    <td>${escapeHtml(p.transactionRef)}</td>
                    <td>${escapeHtml(formatDateTime(p.createdAt))}</td>
                    <td>${escapeHtml(p.actionType)} (${escapeHtml(p.resourceId || "")})</td>
                    <td>${escapeHtml(p.provider)}</td>
                    <td>${escapeHtml(formatMoney(p.amount, p.currency))}</td>
                    <td>${statusBadge(p.status)}</td>
                    <td>
                      ${canManage && (p.status === "Pending Backend Verification" || p.status === "Pending") && p.provider === "bank_transfer"
                        ? `<button type="button" class="success-button btn-xs" data-verify-payment="${escapeHtml(p.id)}">Verify Transfer</button>`
                        : "—"}
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>` : `<p class="text-muted mb-0">No transactions recorded yet.</p>`}
      </section>

      <div class="two-col">
        <section class="glass-panel panel-pad">
          <h3 class="mt-0">Refunds (${refunds.length})</h3>
          ${refunds.length ? refunds.map(r => `
            <div class="notif-item" style="margin-bottom:8px">
              <strong>${escapeHtml(r.refundRef)}</strong> · ${escapeHtml(formatMoney(r.amount, r.currency))} · ${statusBadge(r.status)}<br />
              <small class="text-muted">${escapeHtml(r.transactionRef)} — ${escapeHtml(r.reason)}</small>
              ${canRefund && r.status === REFUND_STATUS.REQUESTED ? `<div class="btn-row" style="margin-top:6px"><button type="button" class="success-button btn-xs" data-refund-action="${escapeHtml(r.id)}:Approved">Approve</button><button type="button" class="danger-button btn-xs" data-refund-action="${escapeHtml(r.id)}:Rejected">Reject</button></div>` : ""}
            </div>`).join("") : `<p class="text-muted mb-0">No refund requests.</p>`}
        </section>
        <section class="glass-panel panel-pad">
          <h3 class="mt-0">Payment Disputes (${disputes.length})</h3>
          ${disputes.length ? disputes.map(d => `<div class="notif-item"><strong>${escapeHtml(d.transactionRef)}</strong> ${statusBadge(d.status)}<p class="mb-0">${escapeHtml(d.reason)}</p></div>`).join("") : `<p class="text-muted mb-0">No open disputes.</p>`}
        </section>
      </div>
    </div>`;
}

function renderBanking(user) {
  const configs = store.banking.all();
  const canManage = hasPermission(user, PERMISSIONS.BANKING_MANAGE);
  return `
    <div class="dashboard-stack">
      <section class="glass-panel panel-pad">
        <h2 class="mt-0">${icon("bank", 20)} Company Receiving Bank Instructions</h2>
        <div class="notice notice--gold">
          ${icon("lock", 16)}
          <span>Approved receiving instructions only. Never store online banking passwords, PINs, OTPs, or private credentials.</span>
        </div>
        ${canManage ? `
          <form id="banking-form" class="form-grid form-grid--3">
            <label class="stack-field"><span>Label *</span><input name="label" placeholder="e.g. Primary USD Account" required /></label>
            <label class="stack-field"><span>Bank Name *</span><input name="bankName" required /></label>
            <label class="stack-field"><span>Account Holder *</span><input name="accountHolder" required /></label>
            <label class="stack-field"><span>Account Number *</span><input name="accountNumber" required /></label>
            <label class="stack-field"><span>Currency *</span><input name="currency" value="USD" maxlength="3" required /></label>
            <label class="stack-field"><span>SWIFT / BIC</span><input name="swiftBic" /></label>
            <label class="stack-field"><span>Branch Information</span><input name="branchInfo" /></label>
            <label class="stack-field col-span-2"><span>International Transfer Instructions</span><input name="transferInstructions" placeholder="Include transaction ref (TXN-...) in payment narration." /></label>
            <div class="col-span-full"><button type="submit" class="glossy-button btn-sm">Add Approved Bank Account</button></div>
          </form>` : `<p class="text-muted">View only. Super Admin or Finance Manage permission required to edit bank instructions.</p>`}
      </section>

      <section class="glass-panel panel-pad">
        <h3 class="mt-0">Configured Accounts (${configs.length})</h3>
        ${configs.length ? configs.map(b => `
          <div class="bank-card" style="margin-bottom:10px">
            <div class="btn-row" style="justify-content:space-between">
              <strong>${escapeHtml(b.label)} — ${escapeHtml(b.bankName)} (${escapeHtml(b.currency)})</strong>
              ${canManage ? `<button type="button" class="danger-button btn-xs" data-delete-bank="${escapeHtml(b.id)}">Remove</button>` : ""}
            </div>
            <div>Holder: ${escapeHtml(b.accountHolder)} · Acc: ${escapeHtml(b.accountNumber)} · SWIFT: ${escapeHtml(b.swiftBic || "—")}</div>
            <div>Branch: ${escapeHtml(b.branchInfo || "—")}</div>
            ${b.transferInstructions ? `<small class="text-muted">${escapeHtml(b.transferInstructions)}</small>` : ""}
          </div>`).join("") : `<p class="text-muted mb-0">No approved bank instructions configured yet.</p>`}
      </section>
    </div>`;
}

function renderTickets(user) {
  const tickets = store.tickets.all();
  const canManage = hasPermission(user, PERMISSIONS.SUPPORT_MANAGE);
  const admins = store.users.allSafe().filter(u => isAdminRole(u.role));

  return `
    <section class="glass-panel panel-pad">
      <h2 class="mt-0">${icon("support", 20)} Incoming Support Queue (${tickets.length})</h2>
      ${tickets.length ? `
        <div class="ticket-list">
          ${tickets.map(t => `
            <article class="ticket-card" style="background:rgba(10,36,92,.58);border:1px solid var(--line-soft)">
              <div class="ticket-card__head">
                <div>
                  <strong>${escapeHtml(t.ticketNumber)} — ${escapeHtml(t.subject)}</strong><br />
                  <small class="text-muted">${escapeHtml(t.userName)} (${escapeHtml(t.userEmail || "no email")}) · ${escapeHtml(t.category)} · ${escapeHtml(formatDateTime(t.createdAt))}</small>
                </div>
                <div class="btn-row">${statusBadge(t.priority)} ${statusBadge(t.status)}</div>
              </div>
              <p style="font-size:13px">${escapeHtml(t.description)}</p>
              ${t.responses?.length ? `
                <div class="ticket-thread">
                  ${t.responses.map(r => `<div class="ticket-msg ticket-msg--admin"><small>${escapeHtml(r.authorName)} (${escapeHtml(r.authorRole)}) · ${escapeHtml(formatDateTime(r.createdAt))}</small>${escapeHtml(r.message)}</div>`).join("")}
                </div>` : ""}
              ${canManage ? `
                <form class="form-grid" data-adm-ticket-reply="${escapeHtml(t.id)}" style="margin-top:10px">
                  <label class="stack-field"><span>Assign Admin</span>
                    <select name="assignedAdminId">
                      <option value="">Unassigned</option>
                      ${admins.map(a => `<option value="${escapeHtml(a.id)}" ${t.assignedAdminId === a.id ? "selected" : ""}>${escapeHtml(a.name)}</option>`).join("")}
                    </select>
                  </label>
                  <label class="stack-field"><span>Status</span>
                    <select name="status">
                      ${Object.values(TICKET_STATUS).map(s => `<option value="${escapeHtml(s)}" ${t.status === s ? "selected" : ""}>${escapeHtml(s)}</option>`).join("")}
                    </select>
                  </label>
                  <label class="stack-field col-span-2"><span>Response to Customer *</span><input name="message" placeholder="Type reply (customer receives notification)..." required /></label>
                  <div class="col-span-2"><button type="submit" class="glossy-button btn-xs">Send Reply &amp; Update Status</button></div>
                </form>` : ""}
            </article>
          `).join("")}
        </div>` : `<p class="text-muted mb-0">No customer support tickets yet.</p>`}
    </section>`;
}

function renderIntelligence() {
  const scan = runFraudScan({
    users: store.users.all(),
    properties: store.properties.all(),
    reports: store.reports.all()
  });
  const flags = [...scan.listingFlags, ...scan.accountFlags];

  return `
    <section class="glass-panel panel-pad oli-panel">
      <p class="oli-title">${icon("sparkles", 15)} OLI Fraud Detection &amp; Anomaly Review</p>
      <div class="notice notice--warn">${icon("alert", 16)}<span>${escapeHtml(scan.disclaimer)}</span></div>
      ${flags.length ? `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Severity</th><th>Target</th><th>Code</th><th>Reason</th><th>Status</th></tr></thead>
            <tbody>
              ${flags.map(f => `
                <tr>
                  <td>${statusBadge(f.severity)}</td>
                  <td>${escapeHtml(f.targetType)} · ${escapeHtml(f.targetId)}</td>
                  <td>${escapeHtml(f.code)}</td>
                  <td>${escapeHtml(f.reason)}</td>
                  <td>${statusBadge(f.status)}</td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>` : `<p class="text-muted mb-0">No suspicious duplicate listings, extreme price outliers, or high-risk activity detected.</p>`}
    </section>`;
}

function renderAdmins() {
  const admins = store.users.allSafe().filter(u => isAdminRole(u.role));
  const depts = store.departments.all();

  return `
    <div class="dashboard-stack">
      <section class="glass-panel panel-pad">
        <h2 class="mt-0">${icon("shield", 20)} Create Administrator (Super Admin Only)</h2>
        <form id="create-admin-form" class="form-grid form-grid--3">
          <label class="stack-field"><span>Full Name *</span><input name="name" required /></label>
          <label class="stack-field"><span>Email *</span><input name="email" type="email" required /></label>
          <label class="stack-field"><span>Phone *</span><input name="phone" placeholder="+263..." required /></label>
          <label class="stack-field"><span>Department</span>
            <select name="departmentId">
              ${depts.map(d => `<option value="${escapeHtml(d.id)}">${escapeHtml(d.name)}</option>`).join("")}
            </select>
          </label>
          <label class="stack-field"><span>Temporary Password *</span><input name="password" type="password" placeholder="Min 8 chars, letter + num" required /></label>
          <div class="col-span-full checkbox-row">
            <strong class="text-muted">Assigned Permissions:</strong>
            ${ALL_PERMISSIONS.filter(p => p !== PERMISSIONS.ADMINS_MANAGE && p !== PERMISSIONS.FINANCE_CONFIG).map(p => `<label><input type="checkbox" name="permissions" value="${escapeHtml(p)}" /> ${escapeHtml(p)}</label>`).join("")}
          </div>
          <div class="col-span-full"><button type="submit" class="glossy-button btn-sm">Create Administrator Account</button></div>
        </form>
      </section>

      <section class="glass-panel panel-pad">
        <h3 class="mt-0">Active Administrators (${admins.length})</h3>
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Name</th><th>Role</th><th>Department</th><th>Permissions</th><th>Status</th><th>Action</th></tr></thead>
            <tbody>
              ${admins.map(a => `
                <tr>
                  <td>${escapeHtml(a.name)}<br /><small class="text-muted">${escapeHtml(a.email)}</small></td>
                  <td>${escapeHtml(a.role)}</td>
                  <td>${escapeHtml(depts.find(d => d.id === a.departmentId)?.name || "—")}</td>
                  <td><small>${a.role === ROLES.SUPER_ADMIN ? "ALL (*)" : escapeHtml((a.permissions || []).join(", ") || "None")}</small></td>
                  <td>${statusBadge(a.status)}</td>
                  <td>
                    ${a.role !== ROLES.SUPER_ADMIN ? `
                      <button type="button" class="danger-button btn-xs" data-revoke-admin="${escapeHtml(a.id)}">Revoke Admin</button>` : "Protected"}
                  </td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      </section>
    </div>`;
}

function renderAuditLogs() {
  const logs = store.auditLogs.all();
  return `
    <section class="glass-panel panel-pad">
      <h2 class="mt-0">${icon("lock", 20)} Administrative Audit Log (${logs.length})</h2>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Timestamp</th><th>Actor</th><th>Action</th><th>Target</th><th>Summary</th></tr></thead>
          <tbody>
            ${logs.slice(0, 100).map(l => `
              <tr>
                <td>${escapeHtml(formatDateTime(l.createdAt))}</td>
                <td>${escapeHtml(l.actorName)}<br /><small class="text-muted">${escapeHtml(l.actorRole)}</small></td>
                <td><span class="badge badge--neutral">${escapeHtml(l.action)}</span></td>
                <td>${escapeHtml(l.targetType)} ${escapeHtml(l.targetId)}</td>
                <td>${escapeHtml(l.summary)}</td>
              </tr>
            `).join("")}
          </tbody>
        </table>
      </div>
    </section>`;
}

export function renderAdmin(state) {
  const user = state.currentUser;
  if (!user || !isAdminRole(user.role)) {
    return wrapShell({
      user,
      activeRoute: "admin",
      bodyHtml: `
        <section class="glass-panel panel-pad auth-gate-card">
          <div class="empty-state__icon">${icon("shield", 32)}</div>
          <h2>Administrator Access Required</h2>
          <p>Sign in with an authorised Administrator or Super Administrator account to access platform controls.</p>
          <button type="button" class="glossy-button" data-route="auth">Go to Sign In</button>
        </section>`
    });
  }

  const tab = state.adminTab || "overview";
  const tabs = [
    { id: "overview", label: "Overview", icon: "chart", show: hasPermission(user, PERMISSIONS.OVERVIEW_VIEW) },
    { id: "users", label: "Users", icon: "users", show: hasPermission(user, PERMISSIONS.USERS_VIEW) },
    { id: "listings", label: "Listings", icon: "home", show: hasPermission(user, PERMISSIONS.LISTINGS_VIEW) },
    { id: "finance", label: "Finance & PayPal", icon: "card", show: hasPermission(user, PERMISSIONS.FINANCE_VIEW) || hasPermission(user, PERMISSIONS.FINANCE_CONFIG) },
    { id: "banking", label: "Banking", icon: "bank", show: hasPermission(user, PERMISSIONS.BANKING_VIEW) || hasPermission(user, PERMISSIONS.BANKING_MANAGE) },
    { id: "tickets", label: "Support Queue", icon: "support", show: hasPermission(user, PERMISSIONS.SUPPORT_VIEW) },
    { id: "intelligence", label: "OLI Fraud Scan", icon: "sparkles", show: hasPermission(user, PERMISSIONS.INTELLIGENCE_VIEW) },
    { id: "admins", label: "Admins & Depts", icon: "shield", show: isSuperAdmin(user) },
    { id: "audit", label: "Audit Logs", icon: "lock", show: hasPermission(user, PERMISSIONS.AUDIT_VIEW) }
  ].filter(t => t.show);

  const activeTab = tabs.some(t => t.id === tab) ? tab : (tabs[0]?.id || "overview");
  const panel = activeTab === "users" ? renderUsers(state)
    : activeTab === "listings" ? renderListingsMod(user)
    : activeTab === "finance" ? renderFinance(user)
    : activeTab === "banking" ? renderBanking(user)
    : activeTab === "tickets" ? renderTickets(user)
    : activeTab === "intelligence" ? renderIntelligence()
    : activeTab === "admins" && isSuperAdmin(user) ? renderAdmins()
    : activeTab === "audit" ? renderAuditLogs()
    : renderOverview(user);

  return wrapShell({
    user,
    activeRoute: "admin",
    subtitle: `${user.role} Workspace · Granular permission-gated controls`,
    bodyHtml: `
      <div class="section-head">
        <div>
          <p class="eyebrow">OPEN LOOP Administration</p>
          <h1>${icon("shield", 26)} Platform Control Centre</h1>
        </div>
        <span class="badge badge--warning">${escapeHtml(user.role)}</span>
      </div>
      <div class="subtabs">
        ${tabs.map(t => `<button type="button" class="${activeTab === t.id ? "active" : ""}" data-adm-tab="${t.id}">${icon(t.icon, 14)} ${escapeHtml(t.label)}</button>`).join("")}
      </div>
      ${panel}
    `
  });
}

export function bindAdminEvents(state, { render }) {
  const actor = state.currentUser;
  if (!actor || !isAdminRole(actor.role)) return;

  document.querySelectorAll("[data-adm-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.adminTab = btn.dataset.admTab;
      render();
    });
  });

  document.querySelector("#admin-user-search")?.addEventListener("input", event => {
    const pos = event.target.selectionStart;
    state.adminUserSearch = event.target.value;
    render();
    const restored = document.querySelector("#admin-user-search");
    if (restored) {
      restored.focus();
      if (typeof pos === "number") restored.setSelectionRange(pos, pos);
    }
  });

  document.querySelectorAll("[data-adm-suspend]").forEach(btn => {
    btn.addEventListener("click", () => {
      const reason = prompt("Reason for suspending this account:") || "Suspended by administrator";
      store.users.update(btn.dataset.admSuspend, { status: ACCOUNT_STATUS.SUSPENDED, suspendedReason: reason });
      store.sessions.revokeAllForUser(btn.dataset.admSuspend);
      store.auditLogs.log({ actor, action: "USER_SUSPENDED", targetType: "User", targetId: btn.dataset.admSuspend, summary: `Suspended account: ${reason}` });
      showToast("User suspended and active sessions revoked.");
      render();
    });
  });

  document.querySelectorAll("[data-adm-reactivate]").forEach(btn => {
    btn.addEventListener("click", () => {
      store.users.update(btn.dataset.admReactivate, { status: ACCOUNT_STATUS.ACTIVE, suspendedReason: "" });
      store.auditLogs.log({ actor, action: "USER_REACTIVATED", targetType: "User", targetId: btn.dataset.admReactivate, summary: "Reactivated suspended account." });
      showToast("User account reactivated.");
      render();
    });
  });

  document.querySelectorAll("[data-adm-reset-pwd]").forEach(btn => {
    btn.addEventListener("click", () => {
      store.users.update(btn.dataset.admResetPwd, { passwordResetRequestedAt: new Date().toISOString() });
      store.notifications.push({ userId: btn.dataset.admResetPwd, category: "security", title: "Admin-initiated password reset", message: "An administrator logged a password reset request for your account.", linkRoute: "profile" });
      store.auditLogs.log({ actor, action: "ADMIN_PASSWORD_RESET_INITIATED", targetType: "User", targetId: btn.dataset.admResetPwd, summary: "Administrator initiated password reset request." });
      showToast("Password reset request logged (email delivery requires Apps Script).");
    });
  });

  document.querySelectorAll("[data-resolve-report]").forEach(btn => {
    btn.addEventListener("click", () => {
      store.reports.update(btn.dataset.resolveReport, { status: "Reviewed", reviewedBy: actor.id });
      store.auditLogs.log({ actor, action: "REPORT_REVIEWED", targetType: "Report", targetId: btn.dataset.resolveReport, summary: "Marked report as reviewed." });
      showToast("Report marked reviewed.");
      render();
    });
  });

  document.querySelectorAll("[data-adm-prop-status]").forEach(select => {
    select.addEventListener("change", () => {
      store.properties.updateStatus(select.dataset.admPropStatus, select.value);
      store.auditLogs.log({ actor, action: "LISTING_MODERATED", targetType: "Property", targetId: select.dataset.admPropStatus, summary: `Set status to ${select.value}.` });
      showToast(`Listing updated to ${select.value}.`);
      render();
    });
  });

  document.querySelector("#finance-config-form")?.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const price = Number(data.get("contactLandlordPrice"));
    if (!Number.isFinite(price) || price < 0) return showToast("Price must be 0 or greater.", "error");
    store.config.update({
      contactLandlordPrice: price,
      contactLandlordCurrency: String(data.get("contactLandlordCurrency") || "USD").toUpperCase(),
      featuredListingPrice: Number(data.get("featuredListingPrice") || 0),
      serviceBoostPrice: Number(data.get("serviceBoostPrice") || 0),
      googleAppsScriptUrl: String(data.get("googleAppsScriptUrl") || "").trim(),
      paypal: {
        mode: data.get("paypalMode"),
        merchantEmail: String(data.get("merchantEmail") || "").trim()
      }
    });
    store.auditLogs.log({ actor, action: "FINANCE_CONFIG_UPDATED", targetType: "PlatformConfig", targetId: "contactLandlordPrice", summary: `Set contact fee to ${data.get("contactLandlordCurrency")} ${price.toFixed(2)}.` });
    showToast("Payment configuration saved.");
    render();
  });

  document.querySelector("#preset-free-btn")?.addEventListener("click", () => {
    store.config.update({ contactLandlordPrice: 0.0, contactLandlordCurrency: "USD" });
    store.auditLogs.log({ actor, action: "CONTACT_PRICE_CHANGED", targetType: "PlatformConfig", summary: "Preset contact-landlord fee to USD 0.00." });
    showToast("Contact landlord fee set to USD 0.00 (free).");
    render();
  });

  document.querySelector("#preset-2usd-btn")?.addEventListener("click", () => {
    store.config.update({ contactLandlordPrice: 2.0, contactLandlordCurrency: "USD" });
    store.auditLogs.log({ actor, action: "CONTACT_PRICE_CHANGED", targetType: "PlatformConfig", summary: "Preset contact-landlord fee to USD 2.00." });
    showToast("Contact landlord fee set to USD 2.00 (payment screen active).");
    render();
  });

  document.querySelector("#export-finance-csv")?.addEventListener("click", () => {
    const rows = [
      ["TransactionRef", "CreatedAt", "UserId", "Action", "ResourceId", "Provider", "Amount", "Currency", "Status", "VerifiedServerSide"],
      ...store.payments.all().map(p => [p.transactionRef, p.createdAt, p.userId, p.actionType, p.resourceId, p.provider, p.amount, p.currency, p.status, p.verifiedServerSide])
    ];
    const csv = rows.map(row => row.map(csvCell).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `open-loop-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast("Transaction CSV exported.");
  });

  document.querySelectorAll("[data-verify-payment]").forEach(btn => {
    btn.addEventListener("click", () => {
      adminVerifyManualPayment({ actor, paymentId: btn.dataset.verifyPayment, notes: "Manually verified by Finance Administrator." });
      showToast("Bank transfer verified and contact access unlocked.");
      render();
    });
  });

  document.querySelectorAll("[data-refund-action]").forEach(btn => {
    btn.addEventListener("click", () => {
      const [id, nextStatus] = btn.dataset.refundAction.split(":");
      store.refunds.update(id, { status: nextStatus, processedBy: actor.id });
      store.auditLogs.log({ actor, action: "REFUND_UPDATED", targetType: "Refund", targetId: id, summary: `Refund marked ${nextStatus}.` });
      showToast(`Refund ${nextStatus}.`);
      render();
    });
  });

  document.querySelector("#banking-form")?.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    store.banking.create({
      label: String(data.get("label")).trim(),
      bankName: String(data.get("bankName")).trim(),
      accountHolder: String(data.get("accountHolder")).trim(),
      accountNumber: String(data.get("accountNumber")).trim(),
      currency: String(data.get("currency") || "USD").toUpperCase(),
      swiftBic: String(data.get("swiftBic") || "").trim(),
      branchInfo: String(data.get("branchInfo") || "").trim(),
      transferInstructions: String(data.get("transferInstructions") || "").trim(),
      updatedBy: actor.id
    });
    store.auditLogs.log({ actor, action: "BANK_CONFIG_ADDED", targetType: "BankingConfiguration", summary: `Added approved bank account (${data.get("bankName")}).` });
    showToast("Approved banking instructions added.");
    render();
  });

  document.querySelectorAll("[data-delete-bank]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (!confirm("Remove this bank transfer instruction?")) return;
      store.banking.delete(btn.dataset.deleteBank);
      store.auditLogs.log({ actor, action: "BANK_CONFIG_DELETED", targetType: "BankingConfiguration", targetId: btn.dataset.deleteBank, summary: "Removed bank account configuration." });
      showToast("Bank configuration removed.");
      render();
    });
  });

  document.querySelectorAll("[data-adm-ticket-reply]").forEach(form => {
    form.addEventListener("submit", event => {
      event.preventDefault();
      const data = new FormData(form);
      const id = form.dataset.admTicketReply;
      store.tickets.update(id, {
        assignedAdminId: data.get("assignedAdminId") || null,
        status: data.get("status")
      });
      store.tickets.addResponse(id, {
        authorId: actor.id,
        authorName: actor.name,
        authorRole: actor.role,
        message: data.get("message"),
        status: data.get("status")
      });
      store.auditLogs.log({ actor, action: "TICKET_REPLIED", targetType: "SupportTicket", targetId: id, summary: `Responded and set status to ${data.get("status")}.` });
      showToast("Response sent and customer notified.");
      render();
    });
  });

  document.querySelector("#create-admin-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      await createAdminAccount({
        actor,
        name: data.get("name"),
        email: data.get("email"),
        phone: data.get("phone"),
        departmentId: data.get("departmentId"),
        permissions: data.getAll("permissions"),
        password: data.get("password")
      });
      showToast("Administrator account created.");
      render();
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  document.querySelectorAll("[data-revoke-admin]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (!confirm("Revoke administrator privileges and suspend this admin account?")) return;
      store.users.update(btn.dataset.revokeAdmin, { role: ROLES.TENANT, permissions: [], status: ACCOUNT_STATUS.SUSPENDED, suspendedReason: "Administrative access revoked by Super Admin" });
      store.sessions.revokeAllForUser(btn.dataset.revokeAdmin);
      store.auditLogs.log({ actor, action: "ADMIN_REVOKED", targetType: "User", targetId: btn.dataset.revokeAdmin, summary: "Revoked admin role and suspended account." });
      showToast("Administrator access revoked.");
      render();
    });
  });
}
