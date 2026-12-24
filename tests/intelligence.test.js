import test from "node:test";
import assert from "node:assert/strict";
import {
  answerSupportQuery,
  calculateLandlordAnalytics,
  detectSuspiciousListings,
  rankServices,
  recommendNearbyCommunities,
  runFraudScan,
  suggestBudgetAlternatives
} from "../src/algorithms/intelligence.js";

test("OLI Budget Intelligence suggests affordable options and detects no exact budget hits", () => {
  const props = [
    { id: "A", city: "Harare", type: "Rooms", price: 320, currency: "USD", status: "Active" },
    { id: "B", city: "Harare", type: "Full house", price: 900, currency: "USD", status: "Active" }
  ];
  const res = suggestBudgetAlternatives(props, { city: "Harare", maxPrice: 300, currency: "USD" });
  assert.match(res.message, /No active listings match/);
  assert.equal(res.suggestions[0].id, "A");
});

test("OLI Location Intelligence recommends nearby communities when exact area has no listings", () => {
  const props = [
    { id: "A", city: "Harare", community: "Avondale", status: "Active" },
    { id: "B", city: "Harare", community: "Belgravia", status: "Active" }
  ];
  const rec = recommendNearbyCommunities(props, { city: "Harare", community: "Mount Pleasant" });
  assert.ok(rec.suggestedCommunities.some(c => c.name === "Avondale" && c.hasListings));
  assert.ok(rec.suggestedCommunities.some(c => c.name === "Borrowdale"));
});

test("OLI Landlord Analytics computes real views, saves, enquiries, and trend", () => {
  const now = Date.now();
  const props = [{ id: "P1", landlordId: "L1", type: "Cottage", community: "Avondale", city: "Harare", status: "Active" }];
  const views = [
    { propertyId: "P1", viewedAt: new Date(now - 86400000).toISOString() },
    { propertyId: "P1", viewedAt: new Date(now - 2 * 86400000).toISOString() },
    { propertyId: "P1", viewedAt: new Date(now - 10 * 86400000).toISOString() }
  ];
  const enquiries = [{ propertyId: "P1", recipientUserId: "L1", createdAt: new Date(now - 3600000).toISOString() }];
  const saves = [{ propertyId: "P1" }];
  const stats = calculateLandlordAnalytics({ landlordId: "L1", properties: props, views, enquiries, savedProperties: saves, now });
  assert.equal(stats.totalListings, 1);
  assert.equal(stats.totalViews, 3);
  assert.equal(stats.viewsLast7Days, 2);
  assert.equal(stats.viewsPrev7Days, 1);
  assert.equal(stats.viewTrendPct, 100);
  assert.equal(stats.totalEnquiries, 1);
  assert.equal(stats.totalSaves, 1);
});

test("OLI Fraud Detection flags duplicates, extreme price outliers, and risky phrasing as advisory only", () => {
  const props = [
    { id: "1", city: "Harare", community: "CBD", type: "Rooms", price: 300, currency: "USD", availableRooms: 1 },
    { id: "2", city: "Harare", community: "CBD", type: "Rooms", price: 300, currency: "USD", availableRooms: 1 },
    { id: "3", city: "Harare", community: "Eastlea", type: "Rooms", price: 50, currency: "USD", availableRooms: 1, description: "Send deposit before viewing" }
  ];
  const flags = detectSuspiciousListings(props);
  assert.ok(flags.some(f => f.code === "DUPLICATE_SIGNATURE"));
  assert.ok(flags.some(f => f.code === "UNUSUALLY_LOW_PRICE" && f.targetId === "3"));
  assert.ok(flags.some(f => f.code === "SUSPICIOUS_PAYMENT_LANGUAGE" && f.targetId === "3"));
  assert.ok(flags.every(f => f.status === "review_needed"));

  const scan = runFraudScan({ users: [], properties: props, reports: [] });
  assert.match(scan.disclaimer, /advisory only/i);
});

test("OLI Support Assistant answers approved KB topics and gracefully handles unknowns", () => {
  const paypal = answerSupportQuery("I cannot use PayPal in my country");
  assert.equal(paypal.matched, true);
  assert.equal(paypal.suggestedCategory, "I cannot use PayPal");
  const fee = answerSupportQuery("How much does it cost to contact landlord?");
  assert.match(fee.answer, /USD 0\.00/);
  const unknown = answerSupportQuery("zxqwy gibberish");
  assert.equal(unknown.matched, false);
});

test("OLI Service Matching ranks Transport, Courier, Cleaning, and Gardening", () => {
  const services = [
    { id: "S1", serviceType: "Cleaning", city: "Harare", community: "Avondale", preferredGender: "Female", subServices: ["Cleaning", "Washing"], price: 25, status: "Active" },
    { id: "S2", serviceType: "Transport", city: "Harare", price: 60, status: "Active" },
    { id: "S3", serviceType: "Gardening", city: "Cape Town", subServices: ["Lawn cutting"], price: 40, status: "Active" }
  ];
  const cleaners = rankServices(services, { serviceType: "Cleaning", city: "Harare", preferredGender: "Female", subServices: ["Washing"], maxPrice: 30 });
  assert.equal(cleaners.length, 1);
  assert.equal(cleaners[0].id, "S1");
  assert.equal(cleaners[0].matchScore, 100);
});
