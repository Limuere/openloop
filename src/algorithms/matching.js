function parseOptionalNumber(raw) {
  if (raw === undefined || raw === null) return null;
  const trimmed = String(raw).trim();
  if (trimmed === "") return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function norm(value = "") {
  return String(value ?? "").trim().toLowerCase();
}

/**
 * Ranks properties against tenant search criteria using weighted, normalized
 * scoring (0–100) and human-readable match reasons.
 *
 * Fixes from V1:
 * - Empty string minPrice/maxPrice no longer coerce to 0.
 * - Search inputs are trimmed and matched per field (no cross-field double counting).
 * - Filters out non-Active listings by default (configurable via options.includeInactive).
 * - Optional country and currency filtering.
 * - Normalized percentage score so listings don't artificially tie at 100%.
 */
export function rankProperties(properties = [], criteria = {}, options = {}) {
  const { includeInactive = false } = options;

  const countryTerm = norm(criteria.country);
  const cityTerm = norm(criteria.city);
  const communityTerm = norm(criteria.community);
  const typeTerm = norm(criteria.type);
  const currencyTerm = norm(criteria.currency);
  const minPrice = parseOptionalNumber(criteria.minPrice);
  const maxPrice = parseOptionalNumber(criteria.maxPrice);
  const requestedRooms = parseOptionalNumber(criteria.minRooms);
  const preferenceTerms = norm(criteria.preferences)
    .split(/[\s,]+/)
    .filter(term => term.length > 2);
  const facilityFields = ["water", "electricity", "wifi", "student", "parking"];

  const filtered = includeInactive
    ? properties
    : properties.filter(p => (p.status || "Active") === "Active");

  return filtered
    .map(property => {
      let earned = 0;
      let possible = 0;
      const matchReasons = [];

      const propCountry = norm(property.country);
      const propCity = norm(property.city);
      const propCommunity = norm(property.community);
      const propType = norm(property.type);
      const propCurrency = norm(property.currency || "USD");
      const price = Number(property.price);
      const availableRooms = Number(property.availableRooms ?? property.bedrooms ?? 0);

      if (countryTerm) {
        possible += 15;
        if (propCountry.includes(countryTerm)) {
          earned += 15;
          matchReasons.push("Country matches");
        }
      }

      if (cityTerm) {
        possible += 30;
        if (propCity === cityTerm) {
          earned += 30;
          matchReasons.push("Exact city match");
        } else if (propCity.includes(cityTerm)) {
          earned += 24;
          matchReasons.push("City matches");
        }
      }

      if (communityTerm) {
        possible += 20;
        if (propCommunity === communityTerm) {
          earned += 20;
          matchReasons.push("Exact community match");
        } else if (propCommunity.includes(communityTerm)) {
          earned += 15;
          matchReasons.push("Community matches");
        }
      }

      if (typeTerm) {
        possible += 22;
        if (propType === typeTerm) {
          earned += 22;
          matchReasons.push(`${property.type}`);
        }
      }

      if (currencyTerm) {
        possible += 8;
        if (propCurrency === currencyTerm) {
          earned += 8;
        }
      }

      if (minPrice !== null || maxPrice !== null) {
        possible += 22;
        const meetsCurrency = !currencyTerm || propCurrency === currencyTerm;
        const meetsMin = minPrice === null || price >= minPrice;
        const meetsMax = maxPrice === null || price <= maxPrice;
        if (Number.isFinite(price) && meetsCurrency && meetsMin && meetsMax) {
          earned += 22;
          matchReasons.push("Within budget");
        } else if (Number.isFinite(price) && maxPrice !== null && maxPrice > 0 && price <= maxPrice * 1.15) {
          earned += 9;
          matchReasons.push("Near budget (+15%)");
        }
      }

      if (requestedRooms !== null && requestedRooms > 0) {
        possible += 14;
        if (Number.isFinite(availableRooms) && availableRooms >= requestedRooms) {
          earned += 14;
          matchReasons.push(`${availableRooms} rooms available`);
        }
      }

      facilityFields.forEach(field => {
        const wanted = criteria[field];
        if (wanted === "yes") {
          possible += 6;
          if (property[field]) {
            earned += 6;
            matchReasons.push(field === "student" ? "Student friendly" : field[0].toUpperCase() + field.slice(1));
          }
        } else if (wanted === "no") {
          possible += 3;
          if (!property[field]) earned += 3;
        }
      });

      if (preferenceTerms.length) {
        const haystack = [
          property.type,
          property.country,
          property.city,
          property.community,
          property.street,
          property.description
        ].filter(Boolean).join(" ").toLowerCase();

        possible += preferenceTerms.length * 6;
        let matchedCount = 0;
        preferenceTerms.forEach(term => {
          if (haystack.includes(term)) {
            earned += 6;
            matchedCount += 1;
          }
        });
        if (matchedCount > 0) {
          matchReasons.push(`${matchedCount}/${preferenceTerms.length} keywords matched`);
        }
      }

      // Baseline score when no criteria are supplied rewards active, complete listings.
      let matchScore = 0;
      if (possible === 0) {
        let base = 55;
        if ((property.status || "Active") === "Active") base += 20;
        if (property.description && property.description.length > 20) base += 10;
        if (Number(property.rating) > 0) base += Math.min(15, Math.round(Number(property.rating) * 3));
        matchScore = Math.min(100, base);
        if (!matchReasons.length) matchReasons.push("Active listing");
      } else {
        matchScore = Math.max(0, Math.min(100, Math.round((earned / possible) * 100)));
      }

      return { ...property, matchScore, matchReasons };
    })
    .sort((a, b) => b.matchScore - a.matchScore || Number(a.price) - Number(b.price));
}
