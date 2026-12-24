import {
  ACCOUNT_STATUS,
  PUBLIC_ROLES,
  ROLES
} from "../../config/constants.js";
import {
  checkClientRateLimit,
  hashPassword,
  normalizePhone,
  resetClientRateLimit,
  safeSessionGet,
  safeSessionRemove,
  safeSessionSet,
  sanitizeUserForSession,
  validateEmail,
  validatePasswordStrength,
  validatePhone,
  verifyPassword
} from "../../core/security.js";
import { generateUuid } from "../../core/id.js";
import { store } from "../database/store.js";

const SESSION_KEY = "openLoop.session";
const LEGACY_USER_KEY = "openLoop.currentUser";

export function getActiveSession() {
  const sessionInfo = safeSessionGet(SESSION_KEY, null);
  if (!sessionInfo?.sessionId || !sessionInfo?.userId) {
    return null;
  }
  const sessionRecord = store.sessions.findById(sessionInfo.sessionId);
  if (!sessionRecord || sessionRecord.revokedAt) {
    clearClientSession();
    return null;
  }
  if (new Date(sessionRecord.expiresAt).getTime() <= Date.now()) {
    store.sessions.revoke(sessionRecord.id);
    clearClientSession();
    return null;
  }
  const user = store.users.findById(sessionInfo.userId);
  if (!user || user.status === ACCOUNT_STATUS.DELETED || user.status === ACCOUNT_STATUS.SUSPENDED) {
    store.sessions.revoke(sessionRecord.id);
    clearClientSession();
    return null;
  }
  return {
    session: sessionRecord,
    user: sanitizeUserForSession(user)
  };
}

export function clearClientSession() {
  safeSessionRemove(SESSION_KEY);
  safeSessionRemove(LEGACY_USER_KEY);
}

function persistClientSession(session, user) {
  const safeUser = sanitizeUserForSession(user);
  safeSessionSet(SESSION_KEY, { sessionId: session.id, userId: user.id });
  // Keep legacy key mirrored for smooth backwards compatibility during transition.
  safeSessionSet(LEGACY_USER_KEY, safeUser);
  return safeUser;
}

export async function registerUser({ name, email, phone, city, country = "", role, password, avatar = "" }) {
  const rate = checkClientRateLimit("signup", 6, 60000);
  if (!rate.allowed) {
    throw new Error(`Too many sign-up attempts. Please wait ${rate.retryAfterSeconds}s.`);
  }

  // Strictly block self-granting of Administrator or Super Administrator roles.
  if (!PUBLIC_ROLES.includes(role)) {
    throw new Error("Selected account role is not available for public registration.");
  }

  const cleanName = String(name ?? "").trim();
  if (cleanName.length < 2) throw new Error("Enter your full name (at least 2 characters).");

  const cleanCity = String(city ?? "").trim();
  if (cleanCity.length < 2) throw new Error("Enter your city or town.");

  const phoneCheck = validatePhone(phone);
  if (!phoneCheck.valid) throw new Error(phoneCheck.error);

  let normalizedEmail = "";
  if (email) {
    const emailCheck = validateEmail(email);
    if (!emailCheck.valid) throw new Error(emailCheck.error);
    normalizedEmail = emailCheck.normalized;
  }

  const pwdCheck = validatePasswordStrength(password);
  if (!pwdCheck.valid) throw new Error(pwdCheck.error);

  const passwordHash = await hashPassword(password);
  const user = store.users.create({
    name: cleanName,
    email: normalizedEmail,
    emailVerified: false,
    phone: phoneCheck.normalized,
    city: cleanCity,
    country: String(country ?? "").trim(),
    role,
    avatar: avatar || "",
    passwordHash,
    verificationRequestedAt: normalizedEmail ? new Date().toISOString() : null,
    status: ACCOUNT_STATUS.ACTIVE,
    permissions: [],
    lastLoginAt: new Date().toISOString()
  });

  const session = store.sessions.create({
    userId: user.id,
    userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "node"
  });

  store.notifications.push({
    userId: user.id,
    category: "security",
    title: "Welcome to OPEN LOOP",
    message: normalizedEmail
      ? "Local account created. Email verification requires connecting the Google Apps Script backend."
      : "Local account created. Add an email in Profile to prepare for email verification & recovery.",
    linkRoute: "profile"
  });

  store.auditLogs.log({
    actor: sanitizeUserForSession(user),
    action: "USER_REGISTERED",
    targetType: "User",
    targetId: user.id,
    summary: `Registered new ${role} account (${cleanName}).`
  });

  resetClientRateLimit("signup");
  return { user: persistClientSession(session, user), session };
}

/**
 * One-time local demo Super Admin bootstrap.
 * Only permitted when ZERO Super Administrator accounts exist locally.
 * In production, initial Super Admin provisioning MUST happen server-side.
 */
export async function bootstrapLocalSuperAdmin({ name, email, phone, city = "HQ", password }) {
  if (store.users.countSuperAdmins() > 0) {
    throw new Error("A Super Administrator already exists. Additional admins must be created by the Super Administrator.");
  }

  const cleanName = String(name ?? "").trim();
  if (cleanName.length < 2) throw new Error("Enter the Super Administrator name.");

  const emailCheck = validateEmail(email);
  if (!emailCheck.valid) throw new Error(emailCheck.error);

  const phoneCheck = validatePhone(phone);
  if (!phoneCheck.valid) throw new Error(phoneCheck.error);

  const pwdCheck = validatePasswordStrength(password);
  if (!pwdCheck.valid) throw new Error(pwdCheck.error);

  const passwordHash = await hashPassword(password);
  const admin = store.users.create({
    name: cleanName,
    email: emailCheck.normalized,
    emailVerified: false,
    phone: phoneCheck.normalized,
    city: String(city || "HQ").trim(),
    country: "",
    role: ROLES.SUPER_ADMIN,
    departmentId: "DEPT-TECH",
    permissions: ["*"],
    avatar: "",
    passwordHash,
    status: ACCOUNT_STATUS.ACTIVE,
    isLocalBootstrap: true,
    lastLoginAt: new Date().toISOString()
  });

  const session = store.sessions.create({
    userId: admin.id,
    userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "node"
  });

  store.auditLogs.log({
    actor: sanitizeUserForSession(admin),
    action: "SUPER_ADMIN_BOOTSTRAPPED",
    targetType: "User",
    targetId: admin.id,
    summary: "Initialized local demo Super Administrator (server-side provisioning required for production)."
  });

  return { user: persistClientSession(session, admin), session };
}

export async function loginUser({ identifier, password, isAdminPortal = false }) {
  const rate = checkClientRateLimit(`login:${String(identifier).toLowerCase()}`, 5, 60000);
  if (!rate.allowed) {
    throw new Error(`Too many login attempts. Try again in ${rate.retryAfterSeconds}s.`);
  }

  const cleanId = String(identifier ?? "").trim();
  if (!cleanId) throw new Error("Enter your email address or phone number.");
  if (!password) throw new Error("Enter your password.");

  let user = null;
  if (cleanId.includes("@")) {
    user = store.users.findByEmail(cleanId);
  } else {
    user = store.users.findByPhone(normalizePhone(cleanId));
  }

  if (!user) {
    throw new Error("Invalid credentials. No matching account found.");
  }

  if (user.status === ACCOUNT_STATUS.SUSPENDED) {
    throw new Error(`This account is suspended${user.suspendedReason ? `: ${user.suspendedReason}` : ""}. Contact Open Loop Support.`);
  }

  if (isAdminPortal && user.role !== ROLES.ADMIN && user.role !== ROLES.SUPER_ADMIN) {
    throw new Error("Administrator access required for this portal.");
  }

  if (!user.passwordHash) {
    const err = new Error("This legacy V1 account has no password yet. Use 'Set Password / Recover' to upgrade.");
    err.code = "LEGACY_PASSWORD_REQUIRED";
    throw err;
  }

  const ok = await verifyPassword(password, user.passwordHash);
  if (!ok) {
    store.auditLogs.log({
      actor: { id: user.id, name: user.name, role: user.role },
      action: "LOGIN_FAILED",
      targetType: "User",
      targetId: user.id,
      summary: "Failed login attempt (invalid password)."
    });
    throw new Error("Invalid credentials. Please check your password and try again.");
  }

  const updated = store.users.update(user.id, { lastLoginAt: new Date().toISOString() });
  const session = store.sessions.create({
    userId: updated.id,
    userAgent: typeof navigator !== "undefined" ? navigator.userAgent : "node"
  });

  store.auditLogs.log({
    actor: sanitizeUserForSession(updated),
    action: "LOGIN_SUCCESS",
    targetType: "Session",
    targetId: session.id,
    summary: `Signed in (${updated.role}).`
  });

  resetClientRateLimit(`login:${String(identifier).toLowerCase()}`);
  return { user: persistClientSession(session, updated), session };
}

export function logoutUser() {
  const active = getActiveSession();
  if (active) {
    store.sessions.revoke(active.session.id);
    store.auditLogs.log({
      actor: active.user,
      action: "LOGOUT",
      targetType: "Session",
      targetId: active.session.id,
      summary: "User signed out."
    });
  }
  clearClientSession();
}

export function requestPasswordReset(identifier) {
  const rate = checkClientRateLimit("pwd_reset", 4, 60000);
  if (!rate.allowed) {
    throw new Error(`Please wait ${rate.retryAfterSeconds}s before requesting another reset.`);
  }
  const cleanId = String(identifier ?? "").trim();
  const user = cleanId.includes("@")
    ? store.users.findByEmail(cleanId)
    : store.users.findByPhone(normalizePhone(cleanId));

  // Do not disclose account existence in message text.
  if (user) {
    const resetRef = generateUuid().slice(0, 8).toUpperCase();
    store.users.update(user.id, { passwordResetRequestedAt: new Date().toISOString() });
    store.notifications.push({
      userId: user.id,
      category: "security",
      title: "Password reset requested",
      message: `Reset request ${resetRef} recorded. Email delivery requires the Google Apps Script backend.`,
      linkRoute: "support"
    });
    store.auditLogs.log({
      actor: { id: user.id, name: user.name, role: user.role },
      action: "PASSWORD_RESET_REQUESTED",
      targetType: "User",
      targetId: user.id,
      summary: `Password reset requested (ref ${resetRef}).`
    });
  }
  return {
    message: "If an account matches those details, a reset request has been logged. Automated email links activate once Google Apps Script is connected."
  };
}

export async function changePassword(userId, currentPassword, newPassword) {
  const user = store.users.findById(userId);
  if (!user) throw new Error("Account not found.");

  if (user.passwordHash) {
    const ok = await verifyPassword(currentPassword, user.passwordHash);
    if (!ok) throw new Error("Current password is incorrect.");
  }

  const pwdCheck = validatePasswordStrength(newPassword);
  if (!pwdCheck.valid) throw new Error(pwdCheck.error);

  const passwordHash = await hashPassword(newPassword);
  store.users.update(userId, { passwordHash, legacyPhoneOnly: false, passwordResetRequestedAt: null });
  store.auditLogs.log({
    actor: sanitizeUserForSession(user),
    action: "PASSWORD_CHANGED",
    targetType: "User",
    targetId: userId,
    summary: "User updated their password."
  });
}

export function requestEmailVerification(userId) {
  const user = store.users.findById(userId);
  if (!user) throw new Error("Account not found.");
  if (!user.email) throw new Error("Add an email address first before requesting verification.");
  store.users.update(userId, { verificationRequestedAt: new Date().toISOString() });
  store.auditLogs.log({
    actor: sanitizeUserForSession(user),
    action: "EMAIL_VERIFICATION_REQUESTED",
    targetType: "User",
    targetId: userId,
    summary: `Verification requested for ${user.email} (awaiting server mail dispatch).`
  });
  return {
    sent: false,
    message: "Verification request logged. Actual verification emails require connecting Google Apps Script MailApp."
  };
}

export async function createAdminAccount({ actor, name, email, phone, city = "HQ", departmentId, permissions = [], password }) {
  if (!actor || actor.role !== ROLES.SUPER_ADMIN) {
    throw new Error("Only the Super Administrator can create administrator accounts.");
  }
  const emailCheck = validateEmail(email);
  if (!emailCheck.valid) throw new Error(emailCheck.error);
  const phoneCheck = validatePhone(phone);
  if (!phoneCheck.valid) throw new Error(phoneCheck.error);
  const pwdCheck = validatePasswordStrength(password);
  if (!pwdCheck.valid) throw new Error(pwdCheck.error);

  const passwordHash = await hashPassword(password);
  const admin = store.users.create({
    name: String(name ?? "").trim(),
    email: emailCheck.normalized,
    emailVerified: false,
    phone: phoneCheck.normalized,
    city: String(city || "HQ").trim(),
    role: ROLES.ADMIN,
    departmentId: departmentId || null,
    permissions: Array.isArray(permissions) ? permissions : [],
    status: ACCOUNT_STATUS.ACTIVE,
    passwordHash
  });

  store.auditLogs.log({
    actor,
    action: "ADMIN_CREATED",
    targetType: "User",
    targetId: admin.id,
    summary: `Created Administrator ${admin.name} in department ${departmentId || "Unassigned"}.`,
    metadata: { permissions }
  });

  return sanitizeUserForSession(admin);
}
