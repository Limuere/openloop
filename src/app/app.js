import { ROLE_ROUTES, ROUTE_FILES } from "../config/constants.js";
import { escapeHtml, safeSessionGet, safeSessionRemove, safeSessionSet } from "../core/security.js";
import { getActiveSession, logoutUser } from "../services/auth/authService.js";
import { store } from "../services/database/store.js";
import { closeModal, formatDateTime, openModal, showToast } from "../modules/ui.js";
import { renderWelcome } from "../modules/views/welcome.js";
import { bindAuthEvents, renderAuth } from "../modules/views/auth.js";
import { bindDashboardEvents, renderDashboard } from "../modules/views/dashboards.js";
import { bindPropertyEvents, renderFindHouse, renderResults, renderSaved } from "../modules/views/properties.js";
import { bindServiceEvents, renderServices } from "../modules/views/services.js";
import { bindSupportEvents, renderSupport } from "../modules/views/support.js";
import { bindAdminEvents, renderAdmin } from "../modules/views/admin.js";
import { bindProfileEvents, renderProfile } from "../modules/views/profile.js";

const app = document.querySelector("#app");

function resolveRouteFromPath() {
  const path = location.pathname;
  const matched = Object.keys(ROUTE_FILES).find(route => path.endsWith(`/${ROUTE_FILES[route]}`) || path.endsWith(ROUTE_FILES[route]));
  if (matched) return matched;
  if (location.hash) {
    const hashRoute = location.hash.slice(1);
    if (Object.prototype.hasOwnProperty.call(ROUTE_FILES, hashRoute)) return hashRoute;
  }
  return "welcome";
}

const activeSession = getActiveSession();

const state = {
  route: resolveRouteFromPath(),
  currentUser: activeSession?.user || null,
  role: activeSession?.user?.role || "Tenant",
  authMode: "signup",
  authDraft: {},
  profileImage: "",
  listingDraftImages: [],
  searchCriteria: safeSessionGet("openLoop.searchCriteria", {}),
  serviceFilters: {},
  landlordTab: "listings",
  providerTab: "services",
  providerDraftCat: "Transport",
  adminTab: "overview",
  adminUserSearch: "",
  supportAssistantQuery: "",
  supportAssistantAnswer: null,
  supportDraftCategory: ""
};

function setCurrentUser(user) {
  state.currentUser = user;
  if (user?.role) state.role = user.role;
}

function persistSearch(criteria) {
  state.searchCriteria = criteria || {};
  safeSessionSet("openLoop.searchCriteria", state.searchCriteria);
}

function navigate(route) {
  let target = route;
  if (target === "dashboard") {
    target = state.currentUser ? (ROLE_ROUTES[state.currentUser.role] || "tenant") : "auth";
  }
  const file = ROUTE_FILES[target] || ROUTE_FILES.welcome;
  if (location.pathname.endsWith(`/${file}`)) {
    state.route = target;
    render();
    window.scrollTo({ top: 0, behavior: "smooth" });
  } else {
    location.href = file;
  }
}

function openNotificationsModal() {
  const user = state.currentUser;
  if (!user) return;
  const items = store.notifications.forUser(user.id);
  openModal(`Notifications (${items.length})`, `
    ${items.length ? `
      <div class="btn-row" style="justify-content:flex-end">
        <button type="button" class="outline-button btn-xs" id="mark-all-read-btn">Mark All Read</button>
      </div>
      <div class="list-compact">
        ${items.slice(0, 30).map(n => `
          <div class="notif-item ${n.read ? "" : "unread"}">
            <strong>${escapeHtml(n.title || "Update")}</strong>
            <p style="margin:4px 0">${escapeHtml(n.message)}</p>
            <div class="btn-row" style="justify-content:space-between">
              <small class="text-muted">${escapeHtml(formatDateTime(n.createdAt))}</small>
              ${n.linkRoute ? `<button type="button" class="link-btn" data-notif-go="${escapeHtml(n.linkRoute)}">Open</button>` : ""}
            </div>
          </div>
        `).join("")}
      </div>` : `<p class="text-muted mb-0">You have no notifications yet.</p>`}
  `);

  document.querySelector("#mark-all-read-btn")?.addEventListener("click", () => {
    store.notifications.markAllRead(user.id);
    closeModal();
    render();
    showToast("All notifications marked as read.");
  });

  document.querySelectorAll("[data-notif-go]").forEach(btn => {
    btn.addEventListener("click", () => {
      closeModal();
      navigate(btn.dataset.notifGo);
    });
  });
}

function bindGlobalEvents() {
  document.querySelectorAll("[data-route]").forEach(el => {
    el.addEventListener("click", () => navigate(el.dataset.route));
  });

  document.querySelectorAll("[data-open-notifications]").forEach(btn => {
    btn.addEventListener("click", openNotificationsModal);
  });

  document.querySelectorAll("[data-logout]").forEach(btn => {
    btn.addEventListener("click", () => {
      logoutUser();
      state.profileImage = "";
      state.listingDraftImages = [];
      setCurrentUser(null);
      showToast("You have been logged out securely.");
      navigate("welcome");
    });
  });
}

function render() {
  // Re-check live session status (handles expired or admin-suspended sessions).
  if (state.currentUser) {
    const refreshed = getActiveSession();
    if (!refreshed) {
      setCurrentUser(null);
      showToast("Your session ended or was revoked. Please sign in again.", "warning");
    } else {
      state.currentUser = refreshed.user;
    }
  }

  state.route = resolveRouteFromPath();
  if (state.route === "dashboard") {
    state.route = state.currentUser ? (ROLE_ROUTES[state.currentUser.role] || "tenant") : "auth";
  }

  if (state.route === "welcome") {
    app.innerHTML = renderWelcome({ user: state.currentUser });
  } else if (state.route === "auth") {
    app.innerHTML = renderAuth(state);
    bindAuthEvents(state, { render, navigate, setCurrentUser });
  } else if (state.route === "landlord" || state.route === "tenant" || state.route === "provider") {
    app.innerHTML = renderDashboard(state, state.route);
    bindDashboardEvents(state, { render });
  } else if (state.route === "find") {
    app.innerHTML = renderFindHouse(state);
    bindPropertyEvents(state, { render, navigate, persistSearch });
  } else if (state.route === "results") {
    app.innerHTML = renderResults(state);
    bindPropertyEvents(state, { render, navigate, persistSearch });
  } else if (state.route === "saved") {
    app.innerHTML = renderSaved(state);
    bindPropertyEvents(state, { render, navigate, persistSearch });
  } else if (state.route === "services") {
    app.innerHTML = renderServices(state);
    bindServiceEvents(state, { render });
  } else if (state.route === "support") {
    app.innerHTML = renderSupport(state);
    bindSupportEvents(state, { render });
  } else if (state.route === "admin") {
    app.innerHTML = renderAdmin(state);
    bindAdminEvents(state, { render });
  } else if (state.route === "profile") {
    app.innerHTML = renderProfile(state);
    bindProfileEvents(state, { render, navigate, setCurrentUser });
  } else {
    app.innerHTML = renderWelcome({ user: state.currentUser });
  }

  bindGlobalEvents();
}

const recoveryNotice = store.getRecoveryNotice();
if (recoveryNotice) {
  setTimeout(() => {
    showToast(recoveryNotice, "warning");
    store.clearRecoveryNotice();
  }, 150);
}

window.addEventListener("hashchange", render);
render();

const registrationSuccess = safeSessionGet("openLoop.registrationSuccess", "");
if (registrationSuccess) {
  safeSessionRemove("openLoop.registrationSuccess");
  setTimeout(() => showToast(registrationSuccess), 150);
}
