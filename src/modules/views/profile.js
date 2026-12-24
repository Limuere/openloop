import { compressImageFile, escapeHtml, sanitizeUserForSession, validateEmail, validatePhone } from "../../core/security.js";
import { changePassword, logoutUser, requestEmailVerification } from "../../services/auth/authService.js";
import { store } from "../../services/database/store.js";
import { renderAuthRequiredCard, wrapShell } from "../layout.js";
import { formatDate, icon, renderAvatar, showToast, statusBadge } from "../ui.js";

export function renderProfile(state) {
  const user = state.currentUser;
  if (!user) {
    return wrapShell({
      user: null,
      activeRoute: "profile",
      bodyHtml: renderAuthRequiredCard("your profile")
    });
  }

  return wrapShell({
    user,
    activeRoute: "profile",
    bodyHtml: `
      <div class="section-head">
        <div>
          <p class="eyebrow">Account Settings</p>
          <h1>${icon("profile", 26)} My Profile</h1>
        </div>
        <button type="button" class="outline-button btn-sm" data-logout>${icon("logout", 15)} Log Out</button>
      </div>

      <div class="profile-layout">
        <aside class="profile-card glass-panel">
          <div class="profile-avatar">${renderAvatar({ name: user.name, avatar: state.profileImage || user.avatar }, "avatar-image")}</div>
          <h2 style="margin:6px 0 2px">${escapeHtml(user.name)}</h2>
          <p class="text-muted mt-0">${escapeHtml(user.city)}</p>
          <span class="profile-role">${escapeHtml(user.role)}</span>
          <div style="margin-top:12px">${statusBadge(user.status || "Active")}</div>
          <p class="text-muted" style="margin-top:12px;font-size:12px">Registered: ${escapeHtml(formatDate(user.createdAt))}</p>
          <p class="text-muted" style="font-size:12px">Email: ${user.emailVerified ? "Verified" : "Not verified"}</p>
          ${user.email && !user.emailVerified ? `<button type="button" class="outline-button btn-xs" id="request-email-verify">Request Verification</button>` : ""}
        </aside>

        <div class="dashboard-stack">
          <form id="profile-form" class="glass-panel panel-pad auth-form">
            <h2 class="mt-0">Personal Details</h2>
            <div class="form-grid">
              <label class="stack-field"><span>Full Name *</span><input name="name" value="${escapeHtml(user.name)}" required /></label>
              <label class="stack-field"><span>Email Address</span><input name="email" type="email" value="${escapeHtml(user.email || "")}" /></label>
              <label class="stack-field"><span>International Phone *</span><input name="phone" value="${escapeHtml(user.phone || "")}" required /></label>
              <label class="stack-field"><span>City or Town *</span><input name="city" value="${escapeHtml(user.city || "")}" required /></label>
            </div>
            <div class="photo-upload">
              <label for="profile-photo-input">Update profile photo (JPG/PNG/WebP, auto-compressed)</label>
              <input id="profile-photo-input" type="file" accept="image/jpeg,image/png,image/webp" data-profile-photo />
            </div>
            <div class="btn-row">
              <button type="submit" class="glossy-button btn-sm">Save Profile Changes</button>
            </div>
          </form>

          <form id="password-change-form" class="glass-panel panel-pad auth-form">
            <h2 class="mt-0">${icon("lock", 18)} Change Password</h2>
            <div class="form-grid">
              <label class="stack-field"><span>Current Password</span><input name="currentPassword" type="password" autocomplete="current-password" placeholder="Leave blank if legacy V1 account" /></label>
              <label class="stack-field"><span>New Password *</span><input name="newPassword" type="password" autocomplete="new-password" placeholder="Min 8 chars, letter + number" required /></label>
            </div>
            <button type="submit" class="outline-button btn-sm" style="justify-self:start">Update Password</button>
          </form>

          <section class="glass-panel panel-pad">
            <h3 class="mt-0" style="color:#ffb3bc">Danger Zone</h3>
            <p class="text-muted mt-0">Deleting your account permanently removes your local profile, listings, services, saved favourites, and active sessions.</p>
            <button type="button" class="danger-button btn-sm" id="delete-account-btn">${icon("trash", 15)} Delete My Account</button>
          </section>
        </div>
      </div>
    `
  });
}

export function bindProfileEvents(state, { render, navigate, setCurrentUser }) {
  document.querySelector("[data-profile-photo]")?.addEventListener("change", async event => {
    const file = event.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressImageFile(file, { maxDimension: 320, quality: 0.72 });
      state.profileImage = compressed;
      const avatarBox = document.querySelector(".profile-avatar");
      if (avatarBox) {
        avatarBox.innerHTML = renderAvatar({ name: state.currentUser?.name, avatar: compressed }, "avatar-image");
      }
      showToast("Photo prepared. Click 'Save Profile Changes' to keep it.");
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  document.querySelector("#request-email-verify")?.addEventListener("click", () => {
    try {
      const res = requestEmailVerification(state.currentUser.id);
      showToast(res.message, "warning");
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  document.querySelector("#profile-form")?.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const name = String(data.get("name") || "").trim();
    const city = String(data.get("city") || "").trim();
    if (name.length < 2) return showToast("Name must be at least 2 characters.", "error");
    if (city.length < 2) return showToast("City or town is required.", "error");

    const phoneCheck = validatePhone(data.get("phone"));
    if (!phoneCheck.valid) return showToast(phoneCheck.error, "error");

    const rawEmail = String(data.get("email") || "").trim();
    let email = "";
    if (rawEmail) {
      const emailCheck = validateEmail(rawEmail);
      if (!emailCheck.valid) return showToast(emailCheck.error, "error");
      email = emailCheck.normalized;
    }

    try {
      const updated = store.users.update(state.currentUser.id, {
        name,
        city,
        phone: phoneCheck.normalized,
        email,
        emailVerified: email === state.currentUser.email ? state.currentUser.emailVerified : false,
        avatar: state.profileImage || state.currentUser.avatar || ""
      });
      state.profileImage = "";
      setCurrentUser(sanitizeUserForSession(updated));
      showToast("Profile updated successfully.");
      render();
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  document.querySelector("#password-change-form")?.addEventListener("submit", async event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    try {
      await changePassword(state.currentUser.id, data.get("currentPassword"), data.get("newPassword"));
      event.currentTarget.reset();
      showToast("Password updated securely.");
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  document.querySelector("#delete-account-btn")?.addEventListener("click", () => {
    const confirmation = prompt('Type DELETE to permanently remove your local account and owned listings.');
    if (confirmation !== "DELETE") return showToast("Account deletion cancelled.", "warning");
    const targetId = state.currentUser.id;
    store.auditLogs.log({
      actor: state.currentUser,
      action: "ACCOUNT_DELETED",
      targetType: "User",
      targetId,
      summary: "User permanently deleted their local account."
    });
    logoutUser();
    store.users.delete(targetId);
    state.profileImage = "";
    setCurrentUser(null);
    showToast("Account and owned records deleted.");
    navigate("welcome");
  });
}
