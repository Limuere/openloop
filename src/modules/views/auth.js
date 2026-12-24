import { PUBLIC_ROLES, ROLE_ROUTES } from "../../config/constants.js";
import { combinePhone, compressImageFile, escapeHtml, safeSessionSet } from "../../core/security.js";
import { countryCodeOptions, filterCountries } from "../../geography/countries.js";
import {
  bootstrapLocalSuperAdmin,
  loginUser,
  registerUser,
  requestPasswordReset
} from "../../services/auth/authService.js";
import { store } from "../../services/database/store.js";
import { footer, icon, renderAvatar, showToast } from "../ui.js";

function saveDraftFromDom(state) {
  const form = document.querySelector("#signup-form, #login-form, #recover-form, #bootstrap-form");
  if (!form) return;
  const data = new FormData(form);
  state.authDraft = { ...state.authDraft, ...Object.fromEntries(data.entries()) };
}

export function renderAuth(state) {
  const mode = state.authMode || "signup";
  const draft = state.authDraft || {};
  const role = PUBLIC_ROLES.includes(state.role) ? state.role : "Tenant";
  const selectedCode = draft.code || "+263";
  const codeQuery = draft.codeSearch || "";
  const canBootstrap = store.users.countSuperAdmins() === 0;

  return `
    <main class="screen auth-screen">
      <div class="auth-header">
        <p>Connect landlords, tenants, and service providers directly — without expensive agents getting in the way.</p>
      </div>
      <section class="auth-panel glass-panel">
        <div class="notice notice--gold">
          ${icon("shield", 18)}
          <span><strong>Local MVP Auth Mode:</strong> Passwords are stored as salted PBKDF2-SHA256 hashes in your browser only. Production authentication, email verification, and admin RBAC require connecting Google Apps Script.</span>
        </div>

        <div class="auth-tabs ${mode === "recover" || mode === "bootstrap" ? "auth-tabs--3" : ""}">
          <button type="button" class="${mode === "signup" ? "active" : ""}" data-auth-mode="signup">${icon("profile", 16)} Sign Up</button>
          <button type="button" class="${mode === "login" ? "active" : ""}" data-auth-mode="login">${icon("lock", 16)} Log In</button>
          ${mode === "recover" || mode === "bootstrap" ? `<button type="button" class="active" data-auth-mode="${escapeHtml(mode)}">${mode === "recover" ? "Reset Password" : "Admin Setup"}</button>` : ""}
        </div>

        ${mode === "signup" ? `
          <div class="role-picker" role="group" aria-label="Select public account role">
            ${PUBLIC_ROLES.map(r => `
              <button type="button" class="${role === r ? "active" : ""}" data-role="${escapeHtml(r)}">
                ${icon(r === "Landlord" ? "home" : r === "Tenant" ? "user" : "wrench", 16)} ${escapeHtml(r)}
              </button>
            `).join("")}
          </div>
          <p class="form-note">Administrative roles cannot be self-assigned during public registration.</p>
          <form id="signup-form" class="auth-form">
            <div class="form-grid">
              <label class="stack-field"><span>Full Name *</span><input name="name" placeholder="e.g. Tendai Moyo" value="${escapeHtml(draft.name || "")}" required /></label>
              <label class="stack-field"><span>Email Address</span><input name="email" type="email" placeholder="you@example.com" value="${escapeHtml(draft.email || "")}" /></label>
            </div>
            <div class="stack-field">
              <span>International Phone Number * (Search country or code)</span>
              <div class="phone-combo">
                <input name="codeSearch" id="country-search" placeholder="Search country..." value="${escapeHtml(codeQuery)}" aria-label="Filter countries by name or code" />
                <select name="code" id="country-code-select" aria-label="Country calling code">${countryCodeOptions(selectedCode, codeQuery)}</select>
                <input name="phone" type="tel" inputmode="tel" placeholder="Phone number" value="${escapeHtml(draft.phone || "")}" required />
              </div>
            </div>
            <div class="form-grid">
              <label class="stack-field"><span>City or Town *</span><input name="city" placeholder="e.g. Harare" value="${escapeHtml(draft.city || "")}" required /></label>
              <label class="stack-field"><span>Password * (min 8 chars, letter + number)</span><input name="password" type="password" autocomplete="new-password" placeholder="Create strong password" required /></label>
            </div>
            <div class="photo-upload">
              <label for="auth-photo-input">Profile photo (JPG/PNG/WebP, max 2 MB, auto-resized)</label>
              <input id="auth-photo-input" type="file" accept="image/jpeg,image/png,image/webp" data-auth-photo />
              <div class="photo-preview">
                <span class="profile-avatar profile-avatar-sm">${renderAvatar({ name: draft.name || "OL", avatar: state.profileImage }, "avatar-image")}</span>
              </div>
            </div>
            <div class="form-actions">
              <button type="button" class="outline-button" data-route="welcome">${icon("back", 16)} Exit</button>
              <button type="submit" class="glossy-button">Create Account ${icon("next", 18)}</button>
            </div>
          </form>
        ` : mode === "login" ? `
          <form id="login-form" class="auth-form">
            <label class="stack-field">
              <span>Email or Full International Phone Number *</span>
              <input name="identifier" placeholder="e.g. you@example.com or +263771234567" value="${escapeHtml(draft.identifier || "")}" required />
            </label>
            <label class="stack-field">
              <span>Password (ordinary accounts)</span>
              <input name="password" type="password" autocomplete="current-password" placeholder="Enter your password" />
            </label>
            <div class="form-grid">
              <label class="stack-field"><span>Super Admin Master Key 1</span><input name="masterKey1" type="password" autocomplete="off" placeholder="Optional for Super Admin" /></label>
              <label class="stack-field"><span>Super Admin Master Key 2</span><input name="masterKey2" type="password" autocomplete="off" placeholder="Optional for Super Admin" /></label>
            </div>
            <p class="form-note">For Super Administrator login, enter both master keys. Leave them blank for an ordinary account.</p>
            <div class="auth-aux-links">
              <button type="button" class="link-btn" data-auth-mode="recover">Forgot password / Recover account?</button>
              ${canBootstrap ? `<button type="button" class="link-btn" data-auth-mode="bootstrap">Initialize local demo Super Admin</button>` : ""}
            </div>
            <div class="form-actions">
              <button type="button" class="outline-button" data-route="welcome">${icon("back", 16)} Exit</button>
              <button type="submit" class="glossy-button">Log In ${icon("next", 18)}</button>
            </div>
          </form>
        ` : mode === "recover" ? `
          <form id="recover-form" class="auth-form">
            <p class="form-note">Enter your registered email address or phone number. Once Google Apps Script is connected, a secure expiring reset link will be emailed automatically.</p>
            <label class="stack-field"><span>Email or Phone Number *</span><input name="identifier" placeholder="you@example.com or +263..." required /></label>
            <div class="form-actions">
              <button type="button" class="outline-button" data-auth-mode="login">${icon("back", 16)} Back to Log In</button>
              <button type="submit" class="glossy-button">Request Password Reset</button>
            </div>
          </form>
        ` : `
          <form id="bootstrap-form" class="auth-form">
            <div class="notice notice--warn">
              ${icon("alert", 18)}
              <span><strong>One-Time Local Demo Setup:</strong> This screen appears only when zero Super Administrators exist in local storage. In production, Super Administrator provisioning MUST be executed server-side in Google Apps Script.</span>
            </div>
            <div class="form-grid">
              <label class="stack-field"><span>Super Admin Name *</span><input name="name" placeholder="Platform Owner" required /></label>
              <label class="stack-field"><span>Email Address *</span><input name="email" type="email" placeholder="owner@example.com" required /></label>
              <label class="stack-field"><span>International Phone *</span><input name="phone" placeholder="+263771234567" required /></label>
              <label class="stack-field"><span>Master Key 1 *</span><input name="masterKey1" type="password" autocomplete="new-password" placeholder="Enter Master Key 1" required /></label>
              <label class="stack-field"><span>Master Key 2 *</span><input name="masterKey2" type="password" autocomplete="new-password" placeholder="Enter Master Key 2" required /></label>
            </div>
            <div class="form-actions">
              <button type="button" class="outline-button" data-auth-mode="login">${icon("back", 16)} Cancel</button>
              <button type="submit" class="glossy-button">Create Local Super Admin</button>
            </div>
          </form>
        `}
      </section>
      ${footer()}
    </main>`;
}

export function bindAuthEvents(state, { render, navigate, setCurrentUser }) {
  document.querySelectorAll("[data-auth-mode]").forEach(btn => {
    btn.addEventListener("click", () => {
      saveDraftFromDom(state);
      state.authMode = btn.dataset.authMode;
      render();
    });
  });

  document.querySelectorAll("[data-role]").forEach(btn => {
    btn.addEventListener("click", () => {
      saveDraftFromDom(state);
      const picked = btn.dataset.role;
      if (PUBLIC_ROLES.includes(picked)) {
        state.role = picked;
        render();
      }
    });
  });

  const countrySearch = document.querySelector("#country-search");
  const countrySelect = document.querySelector("#country-code-select");
  countrySearch?.addEventListener("input", () => {
    const query = countrySearch.value;
    const prev = countrySelect?.value || "+263";
    state.authDraft.codeSearch = query;
    const matches = filterCountries(query);
    if (countrySelect) {
      countrySelect.innerHTML = matches.length
        ? countryCodeOptions(prev, query)
        : `<option value="${escapeHtml(prev)}">No match — keeping ${escapeHtml(prev)}</option>`;
    }
  });

  // Update avatar preview WITHOUT re-rendering the entire form (fixes input wipe bug!).
  document.querySelector("[data-auth-photo]")?.addEventListener("change", async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, { maxDimension: 320, quality: 0.72 });
      state.profileImage = compressed;
      const preview = document.querySelector(".photo-preview");
      if (preview) {
        preview.innerHTML = `<span class="profile-avatar profile-avatar-sm">${renderAvatar({ name: document.querySelector("[name='name']")?.value || "OL", avatar: compressed }, "avatar-image")}</span>`;
      }
      showToast("Profile photo prepared (compressed for storage efficiency).");
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  document.querySelector("#signup-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const fullPhone = combinePhone(data.get("code"), data.get("phone"));
    try {
      const { user } = await registerUser({
        name: data.get("name"),
        email: data.get("email"),
        phone: fullPhone,
        city: data.get("city"),
        role: PUBLIC_ROLES.includes(state.role) ? state.role : "Tenant",
        password: data.get("password"),
        avatar: state.profileImage || ""
      });
      state.authDraft = {};
      state.profileImage = "";
      setCurrentUser(user);
      safeSessionSet("openLoop.registrationSuccess", "Account created successfully!");
      navigate(ROLE_ROUTES[user.role] || "tenant");
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  document.querySelector("#login-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const masterKey1 = String(data.get("masterKey1") || "").trim();
    const masterKey2 = String(data.get("masterKey2") || "").trim();
    if ((masterKey1 && !masterKey2) || (!masterKey1 && masterKey2)) {
      showToast("Enter both Super Admin master keys together.", "error");
      return;
    }
    const password = masterKey1 && masterKey2
      ? `${masterKey1}:${masterKey2}`
      : data.get("password");
    if (!password) {
      showToast("Enter your password or both Super Admin master keys.", "error");
      return;
    }
    try {
      const { user } = await loginUser({
        identifier: data.get("identifier"),
        password
      });
      state.authDraft = {};
      setCurrentUser(user);
      showToast(`Welcome back, ${user.name}.`);
      navigate(ROLE_ROUTES[user.role] || "tenant");
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  document.querySelector("#recover-form")?.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      const result = requestPasswordReset(data.get("identifier"));
      showToast(result.message);
      state.authMode = "login";
      render();
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  document.querySelector("#bootstrap-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const masterKey1 = String(data.get("masterKey1") || "").trim();
    const masterKey2 = String(data.get("masterKey2") || "").trim();
    if (!masterKey1 || !masterKey2) {
      showToast("Both Super Admin master keys are required.", "error");
      return;
    }
    try {
      const { user } = await bootstrapLocalSuperAdmin({
        name: data.get("name"),
        email: data.get("email"),
        phone: data.get("phone"),
        password: `${masterKey1}:${masterKey2}`
      });
      setCurrentUser(user);
      showToast("Local demo Super Administrator initialized.");
      navigate("admin");
    } catch (error) {
      showToast(error.message, "error");
    }
  });
}
