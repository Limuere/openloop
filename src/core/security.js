import { ADMIN_ROLES, ROLES } from "../config/constants.js";

const HTML_ESCAPE_MAP = Object.freeze({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#039;"
});

export function escapeHtml(value = "") {
  return String(value ?? "").replace(/[&<>"']/g, ch => HTML_ESCAPE_MAP[ch]);
}

export function sanitizeUrl(url = "", fallback = "") {
  const trimmed = String(url ?? "").trim();
  if (!trimmed) return fallback;
  if (trimmed.startsWith("data:image/")) {
    // Reject SVG data URLs to prevent embedded script execution.
    if (trimmed.startsWith("data:image/svg")) return fallback;
    return trimmed;
  }
  if (trimmed.startsWith("/") || trimmed.startsWith("./") || trimmed.startsWith("../")) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === "https:" || parsed.protocol === "http:") {
      return parsed.href;
    }
  } catch {
    return fallback;
  }
  return fallback;
}

export function normalizePhone(rawPhone = "") {
  const trimmed = String(rawPhone ?? "").trim();
  if (!trimmed) return "";
  const hasPlus = trimmed.startsWith("+");
  const digits = trimmed.replace(/\D/g, "");
  if (!digits) return "";
  return hasPlus ? `+${digits}` : `+${digits}`;
}

export function validatePhone(rawPhone = "") {
  const value = String(rawPhone ?? "").trim();
  if (!value) {
    return { valid: false, normalized: "", error: "Phone number is required." };
  }
  // Reject malformed multi-code strings like "+1-809 / +1-829".
  if (value.includes("/")) {
    return { valid: false, normalized: "", error: "Select a single calling code." };
  }
  if (!/^[+\d][\d\s()-]+$/.test(value)) {
    return { valid: false, normalized: "", error: "Phone number contains invalid characters." };
  }
  const digits = value.replace(/\D/g, "");
  // E.164 international phone numbers are 7 to 15 digits total.
  if (digits.length < 7 || digits.length > 15) {
    return { valid: false, normalized: "", error: "Enter a valid international phone number (7–15 digits)." };
  }
  return { valid: true, normalized: `+${digits}`, error: "" };
}

export function combinePhone(code = "", localNumber = "") {
  const cleanCode = String(code ?? "").trim().replace(/\s+/g, "");
  let cleanLocal = String(localNumber ?? "").trim();
  // Strip trunk leading zero when combining with international calling code if numeric.
  if (cleanCode && cleanLocal.startsWith("0") && cleanLocal.replace(/\D/g, "").length >= 8) {
    cleanLocal = cleanLocal.replace(/^0+/, "");
  }
  return `${cleanCode} ${cleanLocal}`.trim();
}

export function validateEmail(rawEmail = "") {
  const value = String(rawEmail ?? "").trim().toLowerCase();
  if (!value) {
    return { valid: false, normalized: "", error: "Email address is required." };
  }
  if (value.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value)) {
    return { valid: false, normalized: "", error: "Enter a valid email address." };
  }
  return { valid: true, normalized: value, error: "" };
}

export function validatePasswordStrength(password = "") {
  const value = String(password ?? "");
  if (value.length < 8) {
    return { valid: false, error: "Password must be at least 8 characters long." };
  }
  if (!/[A-Za-z]/.test(value) || !/\d/.test(value)) {
    return { valid: false, error: "Password must include at least one letter and one number." };
  }
  return { valid: true, error: "" };
}

function bytesToBase64(bytes) {
  if (typeof Buffer !== "undefined") {
    return Buffer.from(bytes).toString("base64");
  }
  let binary = "";
  bytes.forEach(b => { binary += String.fromCharCode(b); });
  return btoa(binary);
}

function base64ToBytes(b64) {
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(b64, "base64"));
  }
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

/**
 * Local PBKDF2-SHA256 salted password hashing for MVP development mode.
 * IMPORTANT: Production password verification MUST execute server-side
 * inside Google Apps Script / backend auth, never in client JS alone.
 */
export async function hashPassword(password) {
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) {
    throw new Error("Secure Web Crypto API is unavailable in this browser context.");
  }
  const salt = new Uint8Array(16);
  globalThis.crypto.getRandomValues(salt);
  const encoder = new TextEncoder();
  const keyMaterial = await subtle.importKey(
    "raw",
    encoder.encode(String(password)),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await subtle.deriveBits(
    { name: "PBKDF2", salt, iterations: 100000, hash: "SHA-256" },
    keyMaterial,
    256
  );
  return {
    algo: "PBKDF2-SHA256",
    iterations: 100000,
    salt: bytesToBase64(salt),
    hash: bytesToBase64(new Uint8Array(bits))
  };
}

export async function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.salt || !storedHash.hash) return false;
  const subtle = globalThis.crypto?.subtle;
  if (!subtle) return false;
  const encoder = new TextEncoder();
  const salt = base64ToBytes(storedHash.salt);
  const keyMaterial = await subtle.importKey(
    "raw",
    encoder.encode(String(password)),
    { name: "PBKDF2" },
    false,
    ["deriveBits"]
  );
  const bits = await subtle.deriveBits(
    {
      name: "PBKDF2",
      salt,
      iterations: Number(storedHash.iterations) || 100000,
      hash: "SHA-256"
    },
    keyMaterial,
    256
  );
  const candidate = bytesToBase64(new Uint8Array(bits));
  if (candidate.length !== storedHash.hash.length) return false;
  // Constant-time comparison.
  let diff = 0;
  for (let i = 0; i < candidate.length; i += 1) {
    diff |= candidate.charCodeAt(i) ^ storedHash.hash.charCodeAt(i);
  }
  return diff === 0;
}

export function safeJsonParse(raw, fallback = null) {
  if (typeof raw !== "string" || !raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

export function safeSessionGet(key, fallback = null) {
  try {
    const raw = globalThis.sessionStorage?.getItem(key);
    return raw ? safeJsonParse(raw, fallback) : fallback;
  } catch {
    return fallback;
  }
}

export function safeSessionSet(key, value) {
  try {
    globalThis.sessionStorage?.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function safeSessionRemove(key) {
  try {
    globalThis.sessionStorage?.removeItem(key);
  } catch {
    // ignore storage errors
  }
}

export function isAdminRole(role) {
  return ADMIN_ROLES.includes(role);
}

export function isSuperAdmin(user) {
  return Boolean(user && user.role === ROLES.SUPER_ADMIN && user.status !== "Suspended");
}

export function hasPermission(user, permission) {
  if (!user || user.status === "Suspended") return false;
  if (user.role === ROLES.SUPER_ADMIN) return true;
  if (user.role !== ROLES.ADMIN) return false;
  const list = Array.isArray(user.permissions) ? user.permissions : [];
  return list.includes(permission);
}

export function canManageResource(user, ownerUserId) {
  if (!user || user.status === "Suspended") return false;
  if (user.role === ROLES.SUPER_ADMIN) return true;
  return Boolean(ownerUserId && user.id === ownerUserId);
}

export function sanitizeUserForSession(user) {
  if (!user) return null;
  const { passwordHash, resetToken, verificationToken, ...safe } = user;
  return safe;
}

const rateBuckets = new Map();

/**
 * UX-level client-side sliding-window rate limiter.
 * Server-side rate limiting MUST also be enforced in Apps Script / backend.
 */
export function checkClientRateLimit(bucketKey, maxAttempts = 5, windowMs = 60000) {
  const now = Date.now();
  const history = (rateBuckets.get(bucketKey) || []).filter(ts => now - ts < windowMs);
  if (history.length >= maxAttempts) {
    const waitSeconds = Math.max(1, Math.ceil((windowMs - (now - history[0])) / 1000));
    return { allowed: false, retryAfterSeconds: waitSeconds };
  }
  history.push(now);
  rateBuckets.set(bucketKey, history);
  return { allowed: true, retryAfterSeconds: 0 };
}

export function resetClientRateLimit(bucketKey) {
  rateBuckets.delete(bucketKey);
}

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export function validateImageFile(file, maxBytes = 2_000_000) {
  if (!file) return { valid: false, error: "No image file selected." };
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return { valid: false, error: "Only JPG, PNG, and WebP images are allowed." };
  }
  if (file.size > maxBytes) {
    const mb = (maxBytes / 1_000_000).toFixed(1);
    return { valid: false, error: `Image must be ${mb} MB or smaller.` };
  }
  return { valid: true, error: "" };
}

/**
 * Resize and compress an uploaded image into a compact Data URL to reduce
 * localStorage usage and prepare thumbnails before Google Drive upload.
 */
export function compressImageFile(file, { maxDimension = 480, quality = 0.72, maxBytes = 2_000_000 } = {}) {
  const check = validateImageFile(file, maxBytes);
  if (!check.valid) return Promise.reject(new Error(check.error));

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Could not read the selected image."));
    reader.onload = () => {
      const dataUrl = String(reader.result);
      if (typeof Image === "undefined" || typeof document === "undefined") {
        resolve(dataUrl);
        return;
      }
      const img = new Image();
      img.onerror = () => reject(new Error("Selected file is not a valid image."));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height));
        const width = Math.max(1, Math.round(img.width * scale));
        const height = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        try {
          resolve(canvas.toDataURL("image/jpeg", quality));
        } catch {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    };
    reader.readAsDataURL(file);
  });
}

export function maskAccountNumber(accountNumber = "") {
  const str = String(accountNumber ?? "").trim();
  if (str.length <= 4) return str ? "****" : "";
  return `${"*".repeat(Math.max(4, str.length - 4))}${str.slice(-4)}`;
}

export function csvCell(value = "") {
  const str = String(value ?? "");
  // Guard against spreadsheet formula injection (=, +, -, @).
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}
