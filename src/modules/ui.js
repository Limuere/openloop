import { escapeHtml, sanitizeUrl } from "../core/security.js";
import { PROPERTY_TYPES } from "../config/constants.js";

const SVG_PATHS = Object.freeze({
  home: `<path d="M3 10.5L12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1v-9.5z"/>`,
  grid: `<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>`,
  user: `<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>`,
  profile: `<circle cx="12" cy="8" r="4"/><path d="M4 20a8 8 0 0 1 16 0"/>`,
  users: `<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><circle cx="17" cy="9" r="2.8"/><path d="M16 14.5a5 5 0 0 1 5.5 5"/>`,
  bell: `<path d="M18 8a6 6 0 0 0-12 0c0 7-3 8-3 8h18s-3-1-3-8"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/>`,
  search: `<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>`,
  pin: `<path d="M12 21s-6-5.3-6-10a6 6 0 0 1 12 0c0 4.7-6 10-6 10z"/><circle cx="12" cy="11" r="2.5"/>`,
  layers: `<polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/>`,
  water: `<path d="M12 2.7s6 6.7 6 11a6 6 0 0 1-12 0c0-4.3 6-11 6-11z"/>`,
  bolt: `<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>`,
  graduation: `<path d="M22 10L12 5 2 10l10 5 10-5z"/><path d="M6 12v5c0 1.7 2.7 3 6 3s6-1.3 6-3v-5"/>`,
  wifi: `<path d="M5 12.5a10 10 0 0 1 14 0"/><path d="M8.5 16a5 5 0 0 1 7 0"/><circle cx="12" cy="19" r="1"/>`,
  parking: `<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9.5 16V8h3.5a2.5 2.5 0 0 1 0 5H9.5"/>`,
  phone: `<path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 3.1 5.2 2 2 0 0 1 5.1 3h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L9.1 10.7a16 16 0 0 0 4.2 4.2l1.2-1.2a2 2 0 0 1 2.1-.5c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>`,
  mail: `<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>`,
  upload: `<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>`,
  wrench: `<path d="M14.7 6.3a4.5 4.5 0 0 0-5.8 5.8L4 17l3 3 4.9-4.9a4.5 4.5 0 0 0 5.8-5.8l-2.5 2.5-2.5-2.5 2-3z"/>`,
  leaf: `<path d="M11 20A7 7 0 0 1 4 13C4 6 12 3 20 3c0 8-3 17-9 17z"/><path d="M4 20c4-4 7-7 11-11"/>`,
  broom: `<path d="m14 4-4 4 6 6 4-4z"/><path d="m10 8-6 12 8-4"/><path d="m16 14-4 4"/>`,
  back: `<polyline points="15 18 9 12 15 6"/>`,
  next: `<polyline points="9 18 15 12 9 6"/>`,
  star: `<polygon points="12 2 15.1 8.3 22 9.3 17 14.1 18.2 21 12 17.8 5.8 21 7 14.1 2 9.3 8.9 8.3 12 2"/>`,
  heart: `<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8l1.1 1L12 21.2l7.7-7.8 1.1-1a5.5 5.5 0 0 0 0-7.8z"/>`,
  shield: `<path d="M12 2 4 5v6c0 5 3.4 9.7 8 11 4.6-1.3 8-6 8-11V5l-8-3z"/>`,
  lock: `<rect x="4" y="11" width="16" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/>`,
  card: `<rect x="2" y="5" width="20" height="14" rx="2"/><line x1="2" y1="10" x2="22" y2="10"/>`,
  support: `<circle cx="12" cy="12" r="9"/><path d="M9.1 9a3 3 0 1 1 5.8 1c0 2-3 2-3 4"/><line x1="12" y1="17" x2="12.01" y2="17"/>`,
  sparkles: `<path d="m12 3 1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9L12 3z"/><path d="m19 3 .7 1.8L21.5 5.5l-1.8.7L19 8l-.7-1.8L16.5 5.5l1.8-.7L19 3z"/>`,
  logout: `<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>`,
  edit: `<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>`,
  trash: `<polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/>`,
  alert: `<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>`,
  check: `<polyline points="20 6 9 17 4 12"/>`,
  x: `<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>`,
  chart: `<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>`,
  download: `<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>`,
  truck: `<rect x="1" y="5" width="14" height="11" rx="1"/><polygon points="15 9 20 9 23 12 23 16 15 16 15 9"/><circle cx="5.5" cy="18" r="2"/><circle cx="18.5" cy="18" r="2"/>`,
  bank: `<polygon points="12 2 2 7 22 7 12 2"/><line x1="4" y1="22" x2="20" y2="22"/><line x1="6" y1="10" x2="6" y2="18"/><line x1="10" y1="10" x2="10" y2="18"/><line x1="14" y1="10" x2="14" y2="18"/><line x1="18" y1="10" x2="18" y2="18"/>`
});

export function icon(name, size = 18) {
  const path = SVG_PATHS[name];
  if (!path) return "";
  return `<span class="ui-icon" aria-hidden="true"><svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${path}</svg></span>`;
}

export function footer() {
  return `
    <footer class="app-footer">
      <span></span>
      <div><strong>OPEN LOOP</strong><em>Property &amp; Home Services Marketplace</em></div>
      <span></span>
    </footer>`;
}

export function renderAvatar(user = {}, className = "") {
  const image = sanitizeUrl(user?.avatar || "", "");
  if (image && (image.startsWith("data:image/") || image.startsWith("http"))) {
    return `<img class="${escapeHtml(className)}" src="${escapeHtml(image)}" alt="${escapeHtml(user?.name || "Profile photo")}" />`;
  }
  const initials = String(user?.name || "OL")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0] || "")
    .join("")
    .toUpperCase() || "OL";
  return `<span class="${escapeHtml(className)} avatar-initials" aria-label="${escapeHtml(user?.name || "Profile")}">${escapeHtml(initials)}</span>`;
}

export function propertyTypeOptions(selected = "", includeAny = true) {
  return `${includeAny ? `<option value="" ${selected ? "" : "selected"}>Any property type</option>` : ""}${PROPERTY_TYPES.map(type => `<option value="${escapeHtml(type)}" ${selected === type ? "selected" : ""}>${escapeHtml(type)}</option>`).join("")}`;
}

export function statusBadge(status = "") {
  const norm = String(status).toLowerCase().replace(/\s+/g, "-");
  let variant = "neutral";
  if (["active", "verified", "resolved", "free-granted", "processed", "approved", "sent"].includes(norm)) variant = "success";
  else if (["pending", "under-review", "awaiting-customer", "pending-backend-verification", "requested", "refund-requested", "open", "medium", "paused"].includes(norm)) variant = "warning";
  else if (["suspended", "failed", "disputed", "rejected", "removed", "high", "urgent", "deleted"].includes(norm)) variant = "danger";
  return `<span class="badge badge--${variant}">${escapeHtml(status)}</span>`;
}

export function statCard({ label, value, hint = "", iconName = "chart", accent = "" }) {
  return `
    <article class="stat-card glass-panel ${accent ? `stat-card--${escapeHtml(accent)}` : ""}">
      <div class="stat-card__top">
        <span class="stat-card__label">${escapeHtml(label)}</span>
        <span class="stat-card__icon">${icon(iconName, 18)}</span>
      </div>
      <strong class="stat-card__value">${escapeHtml(String(value))}</strong>
      ${hint ? `<small class="stat-card__hint">${escapeHtml(hint)}</small>` : ""}
    </article>`;
}

export function formatMoney(amount, currency = "USD") {
  const num = Number(amount || 0);
  if (!Number.isFinite(num)) return `${currency} 0.00`;
  return `${currency} ${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export function formatDate(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString);
  return date.toLocaleDateString(undefined, { year: "numeric", month: "short", day: "numeric" });
}

export function formatDateTime(isoString) {
  if (!isoString) return "—";
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return String(isoString);
  return date.toLocaleString(undefined, { year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" });
}

export function showToast(message, type = "success") {
  const region = document.querySelector("#toast-region");
  if (!region) return;
  // Cap visible toasts to 4 so rapid actions don't flood the viewport.
  while (region.children.length >= 4) {
    region.firstElementChild?.remove();
  }
  const item = document.createElement("div");
  item.className = `toast toast--${type}`;
  item.setAttribute("role", type === "error" ? "alert" : "status");
  const text = document.createElement("span");
  text.textContent = message;
  const close = document.createElement("button");
  close.type = "button";
  close.className = "toast__close";
  close.setAttribute("aria-label", "Dismiss notification");
  close.innerHTML = icon("x", 14);
  close.addEventListener("click", () => item.remove());
  item.append(text, close);
  region.append(item);
  setTimeout(() => item.remove(), 4200);
}

export function openModal(title, bodyHtml, { size = "md", onClose = null } = {}) {
  closeModal();
  const root = document.querySelector("#modal-root") || (() => {
    const el = document.createElement("div");
    el.id = "modal-root";
    document.body.append(el);
    return el;
  })();

  root.innerHTML = `
    <div class="modal-backdrop" data-modal-close>
      <div class="modal-dialog modal-dialog--${escapeHtml(size)} glass-panel" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}">
        <div class="modal-header">
          <h3>${escapeHtml(title)}</h3>
          <button type="button" class="icon-btn" data-modal-close aria-label="Close modal">${icon("x", 18)}</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
      </div>
    </div>`;

  root.querySelectorAll("[data-modal-close]").forEach(el => {
    el.addEventListener("click", event => {
      if (event.target === el || el.closest("button[data-modal-close]")) {
        closeModal();
        if (typeof onClose === "function") onClose();
      }
    });
  });

  const handleKey = event => {
    if (event.key === "Escape") {
      document.removeEventListener("keydown", handleKey);
      closeModal();
      if (typeof onClose === "function") onClose();
    }
  };
  document.addEventListener("keydown", handleKey);
  return root.querySelector(".modal-dialog");
}

export function closeModal() {
  const root = document.querySelector("#modal-root");
  if (root) root.innerHTML = "";
}

export function emptyState({ title, message, actionLabel = "", actionRoute = "", iconName = "search" }) {
  return `
    <div class="empty-state glass-panel">
      <div class="empty-state__icon">${icon(iconName, 32)}</div>
      <h3>${escapeHtml(title)}</h3>
      <p>${escapeHtml(message)}</p>
      ${actionLabel && actionRoute ? `<button type="button" class="glossy-button" data-route="${escapeHtml(actionRoute)}">${escapeHtml(actionLabel)}</button>` : ""}
    </div>`;
}
