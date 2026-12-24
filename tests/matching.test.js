import test from "node:test";
import assert from "node:assert/strict";
import { rankProperties } from "../src/algorithms/matching.js";

const SAMPLE = [
  { id: "1", city: "Harare", community: "Mount Pleasant", country: "Zimbabwe", type: "Full house", price: 850, currency: "USD", availableRooms: 3, water: true, electricity: true, wifi: true, student: false, parking: true, status: "Active", description: "Quiet family home near university" },
  { id: "2", city: "Harare", community: "Avondale", country: "Zimbabwe", type: "Cottage", price: 450, currency: "USD", availableRooms: 1, water: true, electricity: true, wifi: false, student: true, parking: true, status: "Active", description: "Cozy student cottage near shops" },
  { id: "3", city: "Harare", community: "Mount Pleasant", country: "Zimbabwe", type: "Full house", price: 600, currency: "USD", availableRooms: 2, water: true, electricity: true, wifi: true, student: false, parking: false, status: "Occupied", description: "Already rented out" }
];

test("rankProperties ignores empty string minPrice and maxPrice (regression test)", () => {
  const ranked = rankProperties(SAMPLE, { city: "Harare", minPrice: "", maxPrice: "" });
  assert.equal(ranked.length, 2); // Occupied listing excluded
  assert.ok(ranked.every(r => r.matchScore >= 70));
});

test("rankProperties filters inactive listings by default and allows opting in", () => {
  assert.equal(rankProperties(SAMPLE, {}).length, 2);
  assert.equal(rankProperties(SAMPLE, {}, { includeInactive: true }).length, 3);
});

test("rankProperties trims whitespace and returns matchReasons without exceeding 100", () => {
  const ranked = rankProperties(SAMPLE, {
    city: "  Harare  ",
    community: " Avondale ",
    type: "Cottage",
    maxPrice: "500",
    student: "yes",
    preferences: "shops"
  });
  assert.equal(ranked[0].id, "2");
  assert.equal(ranked[0].matchScore, 100);
  assert.ok(ranked[0].matchReasons.includes("Within budget"));
  assert.ok(ranked[1].matchScore < ranked[0].matchScore);
});

test("rankProperties respects currency filter", () => {
  const multi = [...SAMPLE, { id: "4", city: "Harare", community: "Avondale", type: "Cottage", price: 8000, currency: "ZAR", availableRooms: 1, status: "Active" }];
  const ranked = rankProperties(multi, { currency: "ZAR", maxPrice: "10000" });
  assert.equal(ranked[0].id, "4");
});
