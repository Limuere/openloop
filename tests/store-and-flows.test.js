import test from "node:test";
import assert from "node:assert/strict";

// Lightweight in-memory Web Storage polyfill for Node unit/integration tests.
function makeStorage() {
  const map = new Map();
  return {
    getItem: key => (map.has(key) ? map.get(key) : null),
    setItem: (key, val) => map.set(key, String(val)),
    removeItem: key => map.delete(key),
    clear: () => map.clear()
  };
}

globalThis.localStorage = makeStorage();
globalThis.sessionStorage = makeStorage();

const { store } = await import("../src/services/database/store.js");
const { LEGACY_DB_KEY_V1, DB_KEY_V2 } = await import("../src/services/database/adapters/localAdapter.js");
const { bootstrapLocalSuperAdmin, getActiveSession, loginUser, logoutUser, registerUser } = await import("../src/services/auth/authService.js");
const { evaluateActionAccess, initiatePayment, adminVerifyManualPayment } = await import("../src/services/payments/paymentService.js");
const { PAID_ACTIONS, PAYMENT_STATUS, ROLES } = await import("../src/config/constants.js");
const { combinePhone } = await import("../src/core/security.js");

test("migrates legacy v1 localStorage data without deleting v1 key", () => {
  globalThis.localStorage.clear();
  globalThis.localStorage.setItem(LEGACY_DB_KEY_V1, JSON.stringify({
    users: [{ id: "u1", name: "Legacy User", phone: "+263 77 111 2222", city: "Harare", role: "Landlord" }],
    properties: [{ id: "OL-OLD", city: "Harare", community: "Eastlea", type: "Cottage", price: 300, status: "Active" }],
    enquiries: []
  }));
  const db = store.read();
  assert.equal(db.schemaVersion, 2);
  assert.equal(db.users[0].phone, "+263771112222");
  assert.equal(db.users[0].legacyPhoneOnly, true);
  assert.ok(globalThis.localStorage.getItem(LEGACY_DB_KEY_V1)); // untouched
  assert.ok(globalThis.localStorage.getItem(DB_KEY_V2));
});

test("recovers gracefully from corrupted localStorage JSON", () => {
  globalThis.localStorage.clear();
  globalThis.localStorage.setItem(DB_KEY_V2, "{corrupted!!!");
  const db = store.read();
  assert.equal(db.schemaVersion, 2);
  assert.ok(store.getRecoveryNotice().includes("corrupted"));
  assert.equal(globalThis.localStorage.getItem("openLoop.mvp.v2.corruptBackup"), "{corrupted!!!");
});

test("blocks self-assigned admin signup, supports bootstrap/login/logout/suspension", async () => {
  globalThis.localStorage.clear();
  globalThis.sessionStorage.clear();

  await assert.rejects(
    () => registerUser({ name: "Attacker", email: "x@y.com", phone: "+263770000001", city: "Harare", role: ROLES.SUPER_ADMIN, password: "Password123" }),
    /not available for public registration/
  );

  const { user: tenant } = await registerUser({
    name: "Grace T",
    email: "grace@example.com",
    phone: combinePhone("+263", "0771234567"),
    city: "Harare",
    role: ROLES.TENANT,
    password: "Password123"
  });
  assert.equal(tenant.phone, "+263771234567");
  assert.equal(tenant.passwordHash, undefined);
  assert.ok(getActiveSession());

  logoutUser();
  assert.equal(getActiveSession(), null);

  await loginUser({ identifier: "grace@example.com", password: "Password123" });
  assert.ok(getActiveSession());

  const { user: superAdmin } = await bootstrapLocalSuperAdmin({
    name: "Platform Owner",
    email: "owner@example.com",
    phone: "+263779999999",
    password: "OwnerPassword1"
  });
  assert.equal(superAdmin.role, ROLES.SUPER_ADMIN);
  await assert.rejects(
    () => bootstrapLocalSuperAdmin({ name: "Second", email: "s@example.com", phone: "+263778888888", password: "OwnerPassword1" }),
    /already exists/
  );

  // Suspend tenant -> active session invalidated
  store.users.update(tenant.id, { status: "Suspended", suspendedReason: "Review" });
  store.sessions.revokeAllForUser(tenant.id);
  await assert.rejects(
    () => loginUser({ identifier: "grace@example.com", password: "Password123" }),
    /suspended/
  );
});

test("contact-landlord payment gate: USD 0.00 free unlock vs USD 2.00 locked until verified", async () => {
  globalThis.localStorage.clear();
  globalThis.sessionStorage.clear();
  const { user: tenant } = await registerUser({
    name: "Buyer",
    email: "buyer@example.com",
    phone: "+263771111111",
    city: "Harare",
    role: ROLES.TENANT,
    password: "Password123"
  });
  const prop = store.properties.create({
    landlordId: "landlord-1",
    landlord: "Owner",
    phone: "+263772222222",
    city: "Harare",
    community: "Avondale",
    type: "Cottage",
    price: 400
  });

  // Initial config is USD 0.00
  const freeAccess = evaluateActionAccess({ actionType: PAID_ACTIONS.CONTACT_LANDLORD, resourceId: prop.id, user: tenant });
  assert.equal(freeAccess.allowed, true);
  assert.equal(freeAccess.mode, "FREE");

  // Super admin switches contact fee to USD 2.00 on a NEW listing
  store.config.update({ contactLandlordPrice: 2.0 });
  const prop2 = store.properties.create({
    landlordId: "landlord-1",
    landlord: "Owner",
    phone: "+263772222222",
    city: "Harare",
    community: "Borrowdale",
    type: "Full house",
    price: 900
  });
  const paidCheck = evaluateActionAccess({ actionType: PAID_ACTIONS.CONTACT_LANDLORD, resourceId: prop2.id, user: tenant });
  assert.equal(paidCheck.allowed, false);
  assert.equal(paidCheck.mode, "PAYMENT_REQUIRED");
  assert.equal(paidCheck.amount, 2.0);

  // Initiating payment without backend verification MUST stay locked + prevent duplicates
  const first = await initiatePayment({ user: tenant, resourceId: prop2.id, provider: "bank_transfer", idempotencyKey: "KEY-1" });
  const dup = await initiatePayment({ user: tenant, resourceId: prop2.id, provider: "bank_transfer", idempotencyKey: "KEY-1" });
  assert.equal(first.payment.id, dup.payment.id);
  assert.equal(first.payment.status, PAYMENT_STATUS.PENDING_BACKEND_VERIFICATION);
  assert.equal(evaluateActionAccess({ actionType: PAID_ACTIONS.CONTACT_LANDLORD, resourceId: prop2.id, user: tenant }).allowed, false);

  // Admin verifies manual transfer -> access unlocked
  adminVerifyManualPayment({ actor: { id: "admin-1", name: "Finance", role: ROLES.SUPER_ADMIN }, paymentId: first.payment.id });
  const afterVerify = evaluateActionAccess({ actionType: PAID_ACTIONS.CONTACT_LANDLORD, resourceId: prop2.id, user: tenant });
  assert.equal(afterVerify.allowed, true);
  assert.equal(afterVerify.mode, "ALREADY_UNLOCKED");
});

test("banking config strips prohibited credentials and overview computes zero fake stats", () => {
  globalThis.localStorage.clear();
  const bank = store.banking.create({
    label: "Main USD",
    bankName: "Test Bank",
    accountHolder: "OPEN LOOP LTD",
    accountNumber: "1234567890",
    password: "must-be-stripped",
    pin: "1234"
  });
  assert.equal(bank.password, undefined);
  assert.equal(bank.pin, undefined);

  const overview = store.analytics.platformOverview();
  assert.equal(overview.totalUsers, 0);
  assert.equal(overview.totalVerifiedTransactions, 0);
  assert.equal(overview.netRevenue, 0);
  assert.equal(overview.openSupportTickets, 0);
  assert.equal(overview.totalProperties, 3); // 3 seeded demo properties only
});
