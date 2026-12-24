import { SUPPORT_CATEGORIES, TICKET_PRIORITIES } from "../../config/constants.js";
import { escapeHtml } from "../../core/security.js";
import { answerSupportQuery } from "../../algorithms/intelligence.js";
import { store } from "../../services/database/store.js";
import { wrapShell } from "../layout.js";
import { formatDateTime, icon, showToast, statusBadge } from "../ui.js";

export function renderSupport(state) {
  const user = state.currentUser;
  const tickets = user ? store.tickets.forUser(user.id) : [];
  const assistantResult = state.supportAssistantAnswer || null;
  const suggestedCat = state.supportDraftCategory || SUPPORT_CATEGORIES[0];

  return wrapShell({
    user,
    activeRoute: "support",
    subtitle: "Get instant answers from Open Loop Intelligence or submit a tracked support ticket.",
    bodyHtml: `
      <div class="section-head">
        <div>
          <p class="eyebrow">Open Loop Customer Support Centre</p>
          <h1>${icon("support", 26)} How can we help?</h1>
        </div>
      </div>

      <section class="glass-panel panel-pad oli-panel" style="margin-bottom:18px">
        <p class="oli-title">${icon("sparkles", 15)} OLI Instant Support Assistant (Knowledge Base)</p>
        <form id="oli-assistant-form" class="btn-row" style="align-items:stretch">
          <input class="field" style="flex:1;min-width:220px" name="query" placeholder="Ask about PayPal, bank transfer, refunds, landlord contact fees, fraud reports..." value="${escapeHtml(state.supportAssistantQuery || "")}" />
          <button type="submit" class="glossy-button btn-sm">${icon("sparkles", 15)} Ask OLI</button>
        </form>
        <div class="chip-list">
          ${["Cannot use PayPal", "Contact landlord cost", "Request a refund", "Report a fraudulent property", "Use a different bank"].map(q => `
            <button type="button" class="chip-btn" data-oli-prompt="${escapeHtml(q)}">${escapeHtml(q)}</button>
          `).join("")}
        </div>
        ${assistantResult ? `
          <div class="assistant-answer">
            <p class="mt-0">${escapeHtml(assistantResult.answer)}</p>
            <div class="btn-row">
              ${assistantResult.suggestedCategory ? `<button type="button" class="outline-button btn-xs" data-prefill-cat="${escapeHtml(assistantResult.suggestedCategory)}">Open Ticket: ${escapeHtml(assistantResult.suggestedCategory)}</button>` : ""}
              ${assistantResult.articleId ? `<span class="badge badge--neutral">KB: ${escapeHtml(assistantResult.articleId)}</span>` : ""}
            </div>
          </div>` : ""}
      </section>

      <div class="two-col">
        <section class="glass-panel panel-pad">
          <h2 class="mt-0">${icon("mail", 20)} Submit a Support Ticket</h2>
          ${!user ? `<div class="notice notice--gold">${icon("lock", 16)}<span>Please <button type="button" class="link-btn" data-route="auth">sign in</button> to track replies and receive notifications, or submit your enquiry below with your email address.</span></div>` : ""}
          <form id="support-ticket-form" class="auth-form">
            ${!user ? `
              <div class="form-grid">
                <label class="stack-field"><span>Your Name *</span><input name="userName" required /></label>
                <label class="stack-field"><span>Your Email *</span><input name="userEmail" type="email" required /></label>
              </div>` : ""}
            <label class="stack-field">
              <span>Category *</span>
              <select name="category" id="support-category-select">
                ${SUPPORT_CATEGORIES.map(c => `<option value="${escapeHtml(c)}" ${suggestedCat === c ? "selected" : ""}>${escapeHtml(c)}</option>`).join("")}
              </select>
            </label>
            <div class="form-grid">
              <label class="stack-field"><span>Subject *</span><input name="subject" placeholder="Short summary of your request" required /></label>
              <label class="stack-field">
                <span>Priority</span>
                <select name="priority">
                  ${TICKET_PRIORITIES.map(p => `<option value="${p}" ${p === "Normal" ? "selected" : ""}>${p}</option>`).join("")}
                </select>
              </label>
            </div>
            <label class="stack-field"><span>Description *</span><textarea name="description" rows="4" placeholder="Include relevant Listing ID (OL-...), Transaction Ref (TXN-...), country, or preferred payment method..." required></textarea></label>
            <button type="submit" class="glossy-button">${icon("upload", 16)} Submit Ticket</button>
          </form>
        </section>

        <section class="glass-panel panel-pad">
          <h2 class="mt-0">${icon("grid", 20)} My Support Tickets (${tickets.length})</h2>
          ${!user ? `<p class="text-muted">Sign in to view your submitted tickets and administrator responses.</p>`
            : tickets.length ? `
              <div class="ticket-list">
                ${tickets.map(t => `
                  <article class="ticket-card" style="background:rgba(10,36,92,.55);border:1px solid var(--line-soft)">
                    <div class="ticket-card__head">
                      <strong>${escapeHtml(t.ticketNumber)} — ${escapeHtml(t.subject)}</strong>
                      <div class="btn-row">${statusBadge(t.priority)} ${statusBadge(t.status)}</div>
                    </div>
                    <small class="text-muted">${escapeHtml(t.category)} · ${escapeHtml(formatDateTime(t.createdAt))}</small>
                    <p style="font-size:13px;margin:8px 0">${escapeHtml(t.description)}</p>
                    ${t.responses?.length ? `
                      <div class="ticket-thread">
                        ${t.responses.map(r => `
                          <div class="ticket-msg ${r.authorId !== user.id ? "ticket-msg--admin" : ""}">
                            <small>${escapeHtml(r.authorName)} (${escapeHtml(r.authorRole)}) · ${escapeHtml(formatDateTime(r.createdAt))}</small>
                            ${escapeHtml(r.message)}
                          </div>
                        `).join("")}
                      </div>` : ""}
                    <form class="btn-row" data-ticket-reply="${escapeHtml(t.id)}" style="margin-top:10px">
                      <input class="field" style="flex:1;min-height:38px;padding:6px 12px" name="message" placeholder="Add a reply..." required />
                      <button type="submit" class="outline-button btn-xs">Reply</button>
                    </form>
                  </article>
                `).join("")}
              </div>`
            : `<p class="text-muted mb-0">No tickets submitted yet.</p>`}
        </section>
      </div>
    `
  });
}

export function bindSupportEvents(state, { render }) {
  document.querySelector("#oli-assistant-form")?.addEventListener("submit", event => {
    event.preventDefault();
    const query = new FormData(event.currentTarget).get("query") || "";
    state.supportAssistantQuery = String(query);
    state.supportAssistantAnswer = answerSupportQuery(query);
    render();
  });

  document.querySelectorAll("[data-oli-prompt]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.supportAssistantQuery = btn.dataset.oliPrompt;
      state.supportAssistantAnswer = answerSupportQuery(btn.dataset.oliPrompt);
      render();
    });
  });

  document.querySelectorAll("[data-prefill-cat]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.supportDraftCategory = btn.dataset.prefillCat;
      const sel = document.querySelector("#support-category-select");
      if (sel) sel.value = btn.dataset.prefillCat;
      sel?.focus();
    });
  });

  document.querySelector("#support-ticket-form")?.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const user = state.currentUser;
    try {
      const ticket = store.tickets.create({
        userId: user?.id || null,
        userName: user?.name || String(data.get("userName") || "Guest").trim(),
        userEmail: user?.email || String(data.get("userEmail") || "").trim(),
        category: data.get("category"),
        subject: String(data.get("subject") || "").trim(),
        priority: data.get("priority") || "Normal",
        description: String(data.get("description") || "").trim()
      });
      if (user) {
        store.auditLogs.log({
          actor: user,
          action: "TICKET_CREATED",
          targetType: "SupportTicket",
          targetId: ticket.id,
          summary: `Submitted ${ticket.ticketNumber} (${ticket.category}).`
        });
      }
      showToast(`Support ticket ${ticket.ticketNumber} submitted.`);
      event.currentTarget.reset();
      render();
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  document.querySelectorAll("[data-ticket-reply]").forEach(form => {
    form.addEventListener("submit", event => {
      event.preventDefault();
      if (!state.currentUser) return;
      const msg = new FormData(form).get("message");
      try {
        store.tickets.addResponse(form.dataset.ticketReply, {
          authorId: state.currentUser.id,
          authorName: state.currentUser.name,
          authorRole: state.currentUser.role,
          message: msg,
          status: "Open"
        });
        showToast("Reply added to ticket.");
        render();
      } catch (error) {
        showToast(error.message, "error");
      }
    });
  });
}
