import { ROLE_ROUTES } from "../config/constants.js";
import { escapeHtml, isAdminRole } from "../core/security.js";
import { store } from "../services/database/store.js";
import { footer, icon, renderAvatar } from "./ui.js";

export function renderAppHeader({ user, activeRoute, subtitle = "" }) {
  const unread = user?.id ? store.notifications.unreadCount(user.id) : 0;
  const dashboardRoute = user ? (ROLE_ROUTES[user.role] || "tenant") : "auth";
  const adminVisible = Boolean(user && isAdminRole(user.role));

  const navItems = [
    user ? { route: dashboardRoute, label: "Dashboard", icon: "grid" } : null,
    { route: "find", label: "Find Home", icon: "search" },
    { route: "services", label: "Services", icon: "wrench" },
    user ? { route: "saved", label: "Saved", icon: "heart" } : null,
    { route: "support", label: "Support", icon: "support" },
    adminVisible ? { route: "admin", label: "Admin", icon: "shield" } : null
  ].filter(Boolean);

  return `
    <header class="app-topbar">
      <div class="app-topbar__inner">
        <nav class="top-nav" aria-label="Main navigation">
          ${navItems.map(item => `
            <button type="button" class="top-nav__link ${activeRoute === item.route ? "active" : ""}" data-route="${escapeHtml(item.route)}">
              ${icon(item.icon, 16)}<span>${escapeHtml(item.label)}</span>
            </button>
          `).join("")}
        </nav>
        <div class="topbar-actions">
          ${user ? `
            <button type="button" class="icon-btn notif-btn" data-open-notifications aria-label="Notifications${unread ? ` (${unread} unread)` : ""}" title="Notifications">
              ${icon("bell", 18)}
              ${unread > 0 ? `<span class="notif-count">${unread > 9 ? "9+" : unread}</span>` : ""}
            </button>
            <button type="button" class="avatar-chip" data-route="profile" title="My profile" aria-label="Open profile for ${escapeHtml(user.name)}">
              <span class="avatar-chip__img">${renderAvatar(user, "avatar-image")}</span>
              <span class="avatar-chip__meta">
                <strong>${escapeHtml(user.name)}</strong>
                <small>${escapeHtml(user.role)}</small>
              </span>
            </button>
            <button type="button" class="icon-btn logout-btn" data-logout aria-label="Log out" title="Log out">
              ${icon("logout", 17)}
            </button>
          ` : `
            <button type="button" class="outline-button btn-sm" data-route="auth">Sign In</button>
          `}
        </div>
      </div>
      ${subtitle ? `<p class="topbar-subtitle">${escapeHtml(subtitle)}</p>` : ""}
    </header>`;
}

export function wrapShell({ user, activeRoute, subtitle = "", bodyHtml, screenClass = "dashboard-screen" }) {
  return `
    <main class="screen ${escapeHtml(screenClass)}">
      ${renderAppHeader({ user, activeRoute, subtitle })}
      <div class="page-container">
        ${bodyHtml}
      </div>
      ${footer()}
    </main>`;
}

export function renderAuthRequiredCard(roleLabel = "this page") {
  return `
    <section class="glass-panel panel-pad auth-gate-card">
      <div class="empty-state__icon">${icon("lock", 32)}</div>
      <h2>Sign in required</h2>
      <p>You must sign in with an authorised account to access ${escapeHtml(roleLabel)}.</p>
      <div class="btn-row">
        <button type="button" class="glossy-button" data-route="auth">Sign In / Register ${icon("next", 18)}</button>
        <button type="button" class="outline-button" data-route="find">Browse Properties Free</button>
      </div>
    </section>`;
}
