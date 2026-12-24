import {
  CLEANER_SUB_SERVICES,
  GARDENER_SUB_SERVICES,
  SERVICE_CATEGORIES
} from "../../config/constants.js";
import { escapeHtml } from "../../core/security.js";
import { rankServices } from "../../algorithms/intelligence.js";
import { store } from "../../services/database/store.js";
import { wrapShell } from "../layout.js";
import { emptyState, formatMoney, icon, showToast, statusBadge } from "../ui.js";

export function renderServices(state) {
  const filters = state.serviceFilters || {};
  const matches = rankServices(store.services.all(), filters);
  const activeType = filters.serviceType || "";
  const subList = activeType === "Cleaning"
    ? CLEANER_SUB_SERVICES
    : activeType === "Gardening"
      ? GARDENER_SUB_SERVICES
      : [];

  return wrapShell({
    user: state.currentUser,
    activeRoute: "services",
    subtitle: "Discover Transport, Courier, Cleaning, and Gardening service providers matched by OLI.",
    bodyHtml: `
      <div class="section-head">
        <div>
          <p class="eyebrow">Home Services Marketplace</p>
          <h1>${icon("wrench", 26)} Services (${matches.length})</h1>
        </div>
        ${state.currentUser?.role === "Service Provider"
          ? `<button type="button" class="glossy-button btn-sm" data-route="provider">Manage My Services</button>`
          : `<button type="button" class="outline-button btn-sm" data-route="support">${icon("support", 15)} Need Help?</button>`}
      </div>

      <section class="glass-panel panel-pad" style="margin-bottom:16px">
        <div class="subtabs">
          <button type="button" class="${!activeType ? "active" : ""}" data-svc-cat="">All Categories</button>
          ${SERVICE_CATEGORIES.map(c => `
            <button type="button" class="${activeType === c.id ? "active" : ""}" data-svc-cat="${escapeHtml(c.id)}">
              ${icon(c.id === "Transport" || c.id === "Courier" ? "truck" : c.id === "Cleaning" ? "broom" : "leaf", 15)} ${escapeHtml(c.id)}
            </button>
          `).join("")}
        </div>

        <form id="service-filter-form" class="form-grid form-grid--4">
          <label class="stack-field"><span>City / Town</span><input name="city" placeholder="Any city" value="${escapeHtml(filters.city || "")}" /></label>
          <label class="stack-field"><span>Community</span><input name="community" placeholder="Any area" value="${escapeHtml(filters.community || "")}" /></label>
          <label class="stack-field"><span>Min Price</span><input name="minPrice" type="number" min="0" placeholder="0" value="${escapeHtml(filters.minPrice ?? "")}" /></label>
          <label class="stack-field"><span>Max Price</span><input name="maxPrice" type="number" min="0" placeholder="No max" value="${escapeHtml(filters.maxPrice ?? "")}" /></label>
          ${activeType === "Cleaning" ? `
            <label class="stack-field">
              <span>Preferred Gender</span>
              <select name="preferredGender">
                <option value="Any" ${(filters.preferredGender || "Any") === "Any" ? "selected" : ""}>Any</option>
                <option value="Female" ${filters.preferredGender === "Female" ? "selected" : ""}>Female</option>
                <option value="Male" ${filters.preferredGender === "Male" ? "selected" : ""}>Male</option>
              </select>
            </label>` : ""}
          <label class="stack-field ${activeType === "Cleaning" ? "col-span-2" : "col-span-2"}">
            <span>Search keywords</span>
            <input name="query" placeholder="e.g. truck, sofa moving, lawn, ironing" value="${escapeHtml(filters.query || "")}" />
          </label>
          ${subList.length ? `
            <div class="col-span-full checkbox-row">
              <strong class="text-muted">Tasks:</strong>
              ${subList.map(task => `
                <label><input type="checkbox" name="subServices" value="${escapeHtml(task)}" ${(filters.subServices || []).includes(task) ? "checked" : ""} /> ${escapeHtml(task)}</label>
              `).join("")}
            </div>` : ""}
          <div class="col-span-full btn-row">
            <button type="submit" class="glossy-button btn-sm">${icon("search", 15)} Match Providers</button>
            <button type="button" class="outline-button btn-sm" id="clear-svc-filters">Clear</button>
          </div>
        </form>
      </section>

      ${matches.length ? `
        <div class="service-grid">
          ${matches.map(s => `
            <article class="service-card-item glass-panel">
              <div class="service-card-item__head">
                <div>
                  <span class="badge badge--neutral">${escapeHtml(s.serviceType)}</span>
                  <h3 style="margin-top:6px">${escapeHtml(s.providerName || "Service Provider")}</h3>
                </div>
                <strong style="color:#ffe38b">${escapeHtml(formatMoney(s.price, s.currency || "USD"))}</strong>
              </div>
              <p class="property-meta">${icon("pin", 13)} ${escapeHtml(s.community ? `${s.community}, ` : "")}${escapeHtml(s.city)} · ${statusBadge(s.status || "Active")} · <span style="color:#b7f1ff">${s.matchScore}% match</span></p>
              <p>${escapeHtml(s.description)}</p>
              ${s.subServices?.length ? `<div class="facility-row">${s.subServices.map(sub => `<span>${escapeHtml(sub)}</span>`).join("")}</div>` : ""}
              ${s.preferredGender && s.serviceType === "Cleaning" ? `<small class="text-muted">Staff preference: ${escapeHtml(s.preferredGender)}</small>` : ""}
              <div class="btn-row" style="margin-top:auto;padding-top:10px;border-top:1px solid var(--line-soft)">
                <button type="button" class="contact-button" data-contact-service="${escapeHtml(s.id)}">${icon("phone", 14)} Contact Provider</button>
              </div>
            </article>
          `).join("")}
        </div>`
        : emptyState({
          title: "No published services match yet",
          message: "Service Providers can publish Transport, Courier, Cleaning, and Gardening offers from their dashboard. Try broadening your filters or registering as a Service Provider.",
          actionLabel: state.currentUser ? "Open Dashboard" : "Register as Service Provider",
          actionRoute: state.currentUser ? (state.currentUser.role === "Service Provider" ? "provider" : "find") : "auth",
          iconName: "wrench"
        })}
    `
  });
}

export function bindServiceEvents(state, { render }) {
  document.querySelectorAll("[data-svc-cat]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.serviceFilters = {
        ...state.serviceFilters,
        serviceType: btn.dataset.svcCat,
        subServices: []
      };
      render();
    });
  });

  document.querySelector("#service-filter-form")?.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    state.serviceFilters = {
      serviceType: state.serviceFilters?.serviceType || "",
      city: data.get("city") || "",
      community: data.get("community") || "",
      minPrice: data.get("minPrice") || "",
      maxPrice: data.get("maxPrice") || "",
      preferredGender: data.get("preferredGender") || "Any",
      query: data.get("query") || "",
      subServices: data.getAll("subServices")
    };
    render();
  });

  document.querySelector("#clear-svc-filters")?.addEventListener("click", () => {
    state.serviceFilters = {};
    render();
  });

  document.querySelectorAll("[data-contact-service]").forEach(btn => {
    btn.addEventListener("click", () => {
      const svc = store.services.findById(btn.dataset.contactService);
      if (!svc) return;
      store.enquiries.create({
        type: "service",
        serviceId: svc.id,
        recipientUserId: svc.userId || null,
        senderUserId: state.currentUser?.id || null,
        senderName: state.currentUser?.name || "Guest visitor",
        senderPhone: state.currentUser?.phone || "",
        message: `Enquired about ${svc.serviceType} service in ${svc.city}.`
      });
      if (svc.phone) {
        const digits = svc.phone.replace(/\D/g, "");
        const msg = encodeURIComponent(`Hello ${svc.providerName || ""}, I found your ${svc.serviceType} offer (${svc.id}) on OPEN LOOP.`);
        window.open(`https://wa.me/${digits}?text=${msg}`, "_blank", "noopener,noreferrer");
        showToast("Enquiry logged and opening WhatsApp.");
      } else {
        showToast("Enquiry logged for this provider.");
      }
    });
  });
}
