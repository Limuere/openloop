import test from "node:test";
import assert from "node:assert/strict";
import {
  combinePhone,
  csvCell,
  escapeHtml,
  hasPermission,
  hashPassword,
  normalizePhone,
  safeJsonParse,
  sanitizeUrl,
  validateEmail,
  validatePasswordStrength,
  validatePhone,
  verifyPassword
} from "../src/core/security.js";
import { PERMISSIONS, ROLES } from "../src/config/constants.js";
import { countries, countryCodeOptions, filterCountries } from "../src/geography/countries.js";

test("countries dataset has no multi-code slash entries (DR, Jamaica, Puerto Rico fixed)", () => {
  const broken = countries.filter(([, code]) => code.includes("/"));
  assert.equal(broken.length, 0);
  const dr = filterCountries("Dominican Republic");
  assert.equal(dr.length, 3);
  const jm = filterCountries("Jamaica");
  assert.equal(jm.length, 2);
  const pr = filterCountries("Puerto Rico");
  assert.equal(pr.length, 2);
  assert.ok(countryCodeOptions("+1-809").includes('value="+1-809" selected'));
});

test("validatePhone handles DR, Jamaica, Puerto Rico, Zimbabwe and rejects invalid inputs", () => {
  assert.equal(validatePhone(combinePhone("+1-809", "5551234")).valid, true);
  assert.equal(validatePhone(combinePhone("+1-876", "5559876")).valid, true);
  assert.equal(validatePhone(combinePhone("+1-787", "5554321")).valid, true);
  assert.equal(validatePhone(combinePhone("+263", "0771234567")).normalized, "+263771234567");
  assert.equal(validatePhone("+1-809 / +1-829 5551234").valid, false);
  assert.equal(validatePhone("+1-------").valid, false);
  assert.equal(validatePhone("+123").valid, false);
  assert.equal(normalizePhone("+263 77-123-4567"), "+263771234567");
});

test("email and password validators enforce rules", () => {
  assert.equal(validateEmail("User@Example.COM").normalized, "user@example.com");
  assert.equal(validateEmail("not-an-email").valid, false);
  assert.equal(validatePasswordStrength("short1").valid, false);
  assert.equal(validatePasswordStrength("alllettersonly").valid, false);
  assert.equal(validatePasswordStrength("OpenLoop2026").valid, true);
});

test("PBKDF2 password hashing and constant-time verify", async () => {
  const hash = await hashPassword("SecurePass123");
  assert.equal(hash.algo, "PBKDF2-SHA256");
  assert.equal(await verifyPassword("SecurePass123", hash), true);
  assert.equal(await verifyPassword("WrongPass123", hash), false);
});

test("escapeHtml, sanitizeUrl, safeJsonParse, and csvCell prevent injection", () => {
  assert.equal(escapeHtml(`<script>"'&`), "&lt;script&gt;&quot;&#039;&amp;");
  assert.equal(sanitizeUrl("javascript:alert(1)"), "");
  assert.equal(sanitizeUrl("data:image/svg+xml,<svg/>"), "");
  assert.equal(sanitizeUrl("https://example.com/a.jpg"), "https://example.com/a.jpg");
  assert.deepEqual(safeJsonParse("{bad-json", { ok: false }), { ok: false });
  assert.equal(csvCell("=SUM(A1:A2)"), `"'=SUM(A1:A2)"`);
});

test("RBAC permission checks block suspended users and respect granular permissions", () => {
  const superAdmin = { role: ROLES.SUPER_ADMIN, status: "Active" };
  const admin = { role: ROLES.ADMIN, status: "Active", permissions: [PERMISSIONS.SUPPORT_VIEW] };
  const suspended = { role: ROLES.SUPER_ADMIN, status: "Suspended" };
  const tenant = { role: ROLES.TENANT, status: "Active", permissions: [PERMISSIONS.FINANCE_CONFIG] };

  assert.equal(hasPermission(superAdmin, PERMISSIONS.FINANCE_CONFIG), true);
  assert.equal(hasPermission(admin, PERMISSIONS.SUPPORT_VIEW), true);
  assert.equal(hasPermission(admin, PERMISSIONS.FINANCE_CONFIG), false);
  assert.equal(hasPermission(suspended, PERMISSIONS.OVERVIEW_VIEW), false);
  assert.equal(hasPermission(tenant, PERMISSIONS.FINANCE_CONFIG), false);
});
