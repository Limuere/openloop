/**
 * OPEN LOOP INTELLIGENCE (OLI)
 * Local, deterministic intelligence engine powered by JavaScript algorithms.
 * Zero paid AI APIs required. Every module is pure and independently testable.
 */

function norm(value = "") {
  return String(value ?? "").trim().toLowerCase();
}

function median(values = []) {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0
    ? (sorted[mid - 1] + sorted[mid]) / 2
    : sorted[mid];
}

// Curated regional community adjacency hints used alongside live city grouping.
const COMMUNITY_NEIGHBORS = Object.freeze({
  harare: {
    "mount pleasant": ["Avondale", "Borrowdale", "Arundel", "Belgravia"],
    avondale: ["Mount Pleasant", "Belgravia", "Emerald Hill", "Milton Park"],
    borrowdale: ["Mount Pleasant", "Greystone Park", "Vainona", "Helensvale"],
    belvedere: ["Milton Park", "Ridgeview", "Eastlea", "Kopje"],
    eastlea: ["Belvedere", "Highlands", "Newlands", "Msasa"]
  },
  "cape town": {
    "sea point": ["Green Point", "Bantry Bay", "Three Anchor Bay", "Camps Bay"],
    "green point": ["Sea Point", "De Waterkant", "City Bowl", "Mouille Point"],
    observatory: ["Mowbray", "Woodstock", "Salt River", "Rondebosch"],
    rondebosch: ["Claremont", "Newlands", "Mowbray", "Observatory"]
  },
  nairobi: {
    kilimani: ["Kileleshwa", "Lavington", "Westlands", "Hurlingham"],
    westlands: ["Kilimani", "Parklands", "Lavington", "Spring Valley"],
    kileleshwa: ["Kilimani", "Lavington", "Westlands"],
    lavington: ["Kilimani", "Kileleshwa", "Westlands", "Kawangware"]
  }
});

/**
 * B. BUDGET INTELLIGENCE
 * Suggests more affordable alternatives when the user's budget is tight or
 * listings exceed their target maximum price.
 */
export function suggestBudgetAlternatives(properties = [], criteria = {}, limit = 4) {
  const active = properties.filter(p => (p.status || "Active") === "Active" && Number.isFinite(Number(p.price)));
  const maxPrice = criteria.maxPrice !== "" && criteria.maxPrice != null ? Number(criteria.maxPrice) : null;
  const currency = norm(criteria.currency);
  const city = norm(criteria.city);
  const type = norm(criteria.type);

  const pool = active.filter(p => {
    if (currency && norm(p.currency || "USD") !== currency) return false;
    return true;
  });

  if (!pool.length) return { message: "", averagePrice: 0, suggestions: [] };

  const prices = pool.map(p => Number(p.price));
  const avg = Number((prices.reduce((a, b) => a + b, 0) / prices.length).toFixed(2));
  const targetCeiling = maxPrice && Number.isFinite(maxPrice) && maxPrice > 0 ? maxPrice : avg;

  const suggestions = pool
    .filter(p => {
      const price = Number(p.price);
      if (maxPrice && maxPrice > 0) {
        return price <= maxPrice * 1.1; // within or up to 10% above budget
      }
      return price <= avg;
    })
    .map(p => {
      const savings = Number((targetCeiling - Number(p.price)).toFixed(2));
      const sameCity = city && norm(p.city).includes(city);
      const sameType = type && norm(p.type) === type;
      return {
        ...p,
        savingsVsTarget: savings,
        relevance: (sameCity ? 2 : 0) + (sameType ? 2 : 0) + (savings >= 0 ? 1 : 0)
      };
    })
    .sort((a, b) => b.relevance - a.relevance || Number(a.price) - Number(b.price))
    .slice(0, limit);

  let message = "";
  if (maxPrice && maxPrice > 0) {
    const underCount = pool.filter(p => Number(p.price) <= maxPrice).length;
    if (underCount === 0) {
      message = `No active listings match ${criteria.currency || "USD"} ${maxPrice.toLocaleString()} or less. Showing closest affordable alternatives.`;
    } else if (underCount < 3) {
      message = `Only ${underCount} listing${underCount === 1 ? "" : "s"} fit your exact budget. Consider nearby rooms or cottages to widen options.`;
    } else {
      message = `Average active listing price is ${avg.toLocaleString()}. Highlighting your strongest value matches.`;
    }
  } else {
    message = `Market average across active listings is ${avg.toLocaleString()}. Lower-cost options are highlighted below.`;
  }

  return { message, averagePrice: avg, suggestions };
}

/**
 * C. LOCATION INTELLIGENCE
 * Recommends alternative nearby communities based on live listings in the same
 * city and curated neighborhood adjacency knowledge.
 */
export function recommendNearbyCommunities(properties = [], criteria = {}) {
  const cityTerm = norm(criteria.city);
  const communityTerm = norm(criteria.community);
  const active = properties.filter(p => (p.status || "Active") === "Active");

  if (!cityTerm && !communityTerm) {
    const topCities = Object.entries(
      active.reduce((acc, p) => {
        const key = `${p.city}${p.country ? `, ${p.country}` : ""}`;
        acc[key] = (acc[key] || 0) + 1;
        return acc;
      }, {})
    )
      .sort((a, b) => b[1] - a[1])
      .slice(0, 5)
      .map(([name, count]) => ({ name, count, source: "active_listings" }));
    return { suggestedCommunities: [], popularCities: topCities, note: "" };
  }

  const neighborHints = [];
  const cityMap = COMMUNITY_NEIGHBORS[cityTerm] || {};
  if (communityTerm && cityMap[communityTerm]) {
    cityMap[communityTerm].forEach(name => neighborHints.push({ name, source: "nearby_community" }));
  }

  const liveSameCity = new Map();
  active.forEach(p => {
    if (cityTerm && norm(p.city).includes(cityTerm)) {
      const cName = String(p.community || "").trim();
      if (cName && norm(cName) !== communityTerm) {
        liveSameCity.set(cName, (liveSameCity.get(cName) || 0) + 1);
      }
    }
  });

  const combined = [];
  const seen = new Set();

  liveSameCity.forEach((count, name) => {
    seen.add(norm(name));
    combined.push({ name, count, hasListings: true, source: "same_city_active" });
  });

  neighborHints.forEach(hint => {
    if (!seen.has(norm(hint.name))) {
      seen.add(norm(hint.name));
      combined.push({ name: hint.name, count: 0, hasListings: false, source: hint.source });
    }
  });

  const exactMatches = active.filter(p =>
    (!cityTerm || norm(p.city).includes(cityTerm)) &&
    (!communityTerm || norm(p.community).includes(communityTerm))
  ).length;

  const note = exactMatches === 0 && combined.length
    ? `No exact listings found in ${criteria.community || criteria.city}. Try one of these nearby or same-city communities.`
    : combined.length
      ? `Related communities near ${criteria.community || criteria.city} to expand your search.`
      : "";

  return { suggestedCommunities: combined.slice(0, 6), popularCities: [], note };
}

/**
 * D. LANDLORD ANALYTICS
 * Calculates strictly factual engagement metrics from recorded listings,
 * views, enquiries, and saved-property records.
 */
export function calculateLandlordAnalytics({
  landlordId,
  properties = [],
  views = [],
  enquiries = [],
  savedProperties = [],
  now = Date.now()
}) {
  const mine = properties.filter(p => p.landlordId === landlordId);
  const myIds = new Set(mine.map(p => p.id));

  const myViews = views.filter(v => myIds.has(v.propertyId));
  const myEnquiries = enquiries.filter(e => myIds.has(e.propertyId) || e.recipientUserId === landlordId);
  const mySaves = savedProperties.filter(s => myIds.has(s.propertyId));

  const dayMs = 86400000;
  const last7 = myViews.filter(v => now - new Date(v.viewedAt).getTime() <= 7 * dayMs).length;
  const prev7 = myViews.filter(v => {
    const age = now - new Date(v.viewedAt).getTime();
    return age > 7 * dayMs && age <= 14 * dayMs;
  }).length;

  const enquiries7 = myEnquiries.filter(e => now - new Date(e.createdAt).getTime() <= 7 * dayMs).length;
  const viewTrendPct = prev7 === 0 ? (last7 > 0 ? 100 : 0) : Math.round(((last7 - prev7) / prev7) * 100);
  const engagementActions = myEnquiries.length + mySaves.length;
  const engagementRate = myViews.length > 0 ? Number(((engagementActions / myViews.length) * 100).toFixed(1)) : 0;

  const perListing = mine.map(p => {
    const lViews = myViews.filter(v => v.propertyId === p.id).length;
    const lEnq = myEnquiries.filter(e => e.propertyId === p.id).length;
    const lSaves = mySaves.filter(s => s.propertyId === p.id).length;
    return {
      propertyId: p.id,
      title: `${p.type} — ${p.community}, ${p.city}`,
      status: p.status,
      views: lViews,
      enquiries: lEnq,
      saves: lSaves,
      engagementScore: lViews + lSaves * 3 + lEnq * 5
    };
  }).sort((a, b) => b.engagementScore - a.engagementScore);

  return {
    totalListings: mine.length,
    activeListings: mine.filter(p => p.status === "Active").length,
    totalViews: myViews.length,
    totalEnquiries: myEnquiries.length,
    totalSaves: mySaves.length,
    viewsLast7Days: last7,
    viewsPrev7Days: prev7,
    enquiriesLast7Days: enquiries7,
    viewTrendPct,
    engagementRate,
    topListing: perListing[0] || null,
    perListing
  };
}

/**
 * E. FRAUD DETECTION (ADVISORY REVIEW FLAGS ONLY)
 * Flags suspicious duplicates, unusual prices, and rapid account activity for
 * human administrator review. Never bans or accuses users automatically.
 */
export function detectSuspiciousListings(properties = []) {
  const flags = [];
  const signatureMap = new Map();
  const groupPrices = new Map();

  properties.forEach(p => {
    const groupKey = `${norm(p.city)}|${norm(p.type)}|${norm(p.currency || "USD")}`;
    if (!groupPrices.has(groupKey)) groupPrices.set(groupKey, []);
    const price = Number(p.price);
    if (Number.isFinite(price) && price > 0) groupPrices.get(groupKey).push(price);

    const sig = `${norm(p.city)}|${norm(p.community)}|${norm(p.type)}|${price}|${p.availableRooms ?? p.bedrooms}`;
    if (!signatureMap.has(sig)) signatureMap.set(sig, []);
    signatureMap.get(sig).push(p);
  });

  // 1. Duplicate listing signatures
  signatureMap.forEach(list => {
    if (list.length >= 2) {
      list.forEach(p => {
        flags.push({
          targetType: "Property",
          targetId: p.id,
          severity: "Medium",
          code: "DUPLICATE_SIGNATURE",
          reason: `Shares identical location, type, price, and room count with ${list.length - 1} other listing(s).`,
          status: "review_needed"
        });
      });
    }
  });

  // 2. Price anomalies (only when at least 3 comparable listings exist) + extreme low/zero checks
  properties.forEach(p => {
    const price = Number(p.price);
    if (!Number.isFinite(price) || price <= 0) {
      flags.push({
        targetType: "Property",
        targetId: p.id,
        severity: "Low",
        code: "ZERO_OR_INVALID_PRICE",
        reason: "Price is 0 or invalid; confirm with landlord before featuring.",
        status: "review_needed"
      });
      return;
    }

    const groupKey = `${norm(p.city)}|${norm(p.type)}|${norm(p.currency || "USD")}`;
    const comparable = groupPrices.get(groupKey) || [];
    if (comparable.length >= 3) {
      const med = median(comparable);
      if (med > 0 && price < med * 0.35) {
        flags.push({
          targetType: "Property",
          targetId: p.id,
          severity: "High",
          code: "UNUSUALLY_LOW_PRICE",
          reason: `Price (${p.currency} ${price}) is more than 65% below the local median (${p.currency} ${Math.round(med)}).`,
          status: "review_needed"
        });
      } else if (med > 0 && price > med * 3.5) {
        flags.push({
          targetType: "Property",
          targetId: p.id,
          severity: "Low",
          code: "UNUSUALLY_HIGH_PRICE",
          reason: `Price (${p.currency} ${price}) is over 3.5× the local median (${p.currency} ${Math.round(med)}).`,
          status: "review_needed"
        });
      }
    }

    if (p.description && /(wire transfer only|western union|send deposit before viewing|urgent cash only)/i.test(p.description)) {
      flags.push({
        targetType: "Property",
        targetId: p.id,
        severity: "High",
        code: "SUSPICIOUS_PAYMENT_LANGUAGE",
        reason: "Description contains high-risk advance-payment phrasing. Administrator review recommended.",
        status: "review_needed"
      });
    }
  });

  return flags;
}

export function detectSuspiciousAccounts({ users = [], properties = [], reports = [] }) {
  const flags = [];
  const dayMs = 86400000;
  const now = Date.now();

  users.forEach(u => {
    const owned = properties.filter(p => p.landlordId === u.id);
    const recentOwned = owned.filter(p => now - new Date(p.updatedAt || p.publishedAt).getTime() <= dayMs);
    if (recentOwned.length >= 5) {
      flags.push({
        targetType: "User",
        targetId: u.id,
        severity: "Medium",
        code: "HIGH_VELOCITY_LISTING",
        reason: `Account posted or updated ${recentOwned.length} listings within 24 hours.`,
        status: "review_needed"
      });
    }

    const userReports = reports.filter(r => r.targetType === "User" && r.targetId === u.id && r.status === "Open");
    if (userReports.length > 0) {
      flags.push({
        targetType: "User",
        targetId: u.id,
        severity: userReports.length >= 2 ? "High" : "Medium",
        code: "USER_REPORTED",
        reason: `${userReports.length} open report(s) filed against this account.`,
        status: "review_needed"
      });
    }
  });

  return flags;
}

export function runFraudScan({ users = [], properties = [], reports = [] }) {
  const listingFlags = detectSuspiciousListings(properties);
  const accountFlags = detectSuspiciousAccounts({ users, properties, reports });
  const allFlags = [...listingFlags, ...accountFlags];
  return {
    scannedAt: new Date().toISOString(),
    disclaimer: "Automated OLI flags are advisory only for administrator review and never automatically accuse or ban accounts.",
    listingFlags,
    accountFlags,
    totalFlags: allFlags.length,
    highSeverityCount: allFlags.filter(f => f.severity === "High").length
  };
}

/**
 * F. CUSTOMER SUPPORT ASSISTANT
 * Approved rule-based Open Loop Knowledge Base matcher.
 */
export const KNOWLEDGE_BASE = Object.freeze([
  {
    id: "KB-CONTACT-COST",
    keywords: ["cost", "price", "fee", "free", "usd 2", "$2", "pay to contact", "contact landlord"],
    category: "I cannot contact a landlord",
    answer: "Viewing and searching properties on OPEN LOOP is free. Under the current V1 configuration, contacting a landlord is USD 0.00 (free instant access). In future releases, the Super Administrator may configure a contact-access fee (e.g., USD 2.00) with payment verification before unlocking landlord details."
  },
  {
    id: "KB-PAYPAL",
    keywords: ["paypal", "cannot use paypal", "card", "no paypal"],
    category: "I cannot use PayPal",
    answer: "Live PayPal processing is prepared for server-side verification once merchant credentials and the Google Apps Script backend are activated. If you cannot use PayPal, submit a ticket under 'I need another payment method' or 'I want to use a different bank'."
  },
  {
    id: "KB-BANK",
    keywords: ["bank", "transfer", "swift", "bic", "different bank", "wire"],
    category: "I want to use a different bank",
    answer: "Approved company bank transfer details are managed by authorised Finance Administrators and shown only on the payment screen when a fee applies. For alternative banks or payment methods, open a Support ticket and include your country and preferred method."
  },
  {
    id: "KB-REFUND",
    keywords: ["refund", "chargeback", "money back", "charged twice", "duplicate payment"],
    category: "I want to request a refund",
    answer: "If you experienced a duplicate charge or need a refund for a verified transaction, submit a support ticket under 'I want to request a refund' with your transaction reference (TXN-...). Refund requests are reviewed by Finance Administrators and logged in the audit trail."
  },
  {
    id: "KB-FRAUD",
    keywords: ["scam", "fraud", "fake", "suspicious", "report property", "deposit scam"],
    category: "I want to report a fraudulent property",
    answer: "Never send a deposit before inspecting a property and verifying ownership. To report a suspicious listing or account, submit a ticket under 'I want to report a fraudulent property' with the Listing ID (OL-...). Our Operations team reviews every report."
  },
  {
    id: "KB-ACCOUNT",
    keywords: ["password", "reset", "login", "email", "verify", "suspended", "profile", "delete account"],
    category: "I want to change my account information",
    answer: "You can edit your name, phone, city, photo, and password in My Profile. If your account is suspended or you cannot sign in, submit a support ticket under 'I want to change my account information' or use the password recovery request on the login screen."
  },
  {
    id: "KB-SERVICES",
    keywords: ["cleaner", "cleaning", "gardener", "garden", "transport", "moving", "courier", "delivery"],
    category: "I have a general enquiry",
    answer: "Use the Services marketplace page to browse and filter verified Transport, Courier, Cleaning, and Gardening providers matched by location, category, and budget."
  },
  {
    id: "KB-LISTING",
    keywords: ["post property", "list house", "landlord", "vacancy", "edit listing", "remove listing"],
    category: "I need technical assistance",
    answer: "Sign in as a Landlord to create, edit, pause, mark occupied, or delete property listings from your Landlord Dashboard. You can also view incoming enquiries and OLI listing performance analytics."
  }
]);

export function answerSupportQuery(query = "") {
  const clean = norm(query);
  if (!clean) {
    return {
      matched: false,
      answer: "Type a question about contacting landlords, PayPal, bank transfers, refunds, reporting fraud, accounts, or home services.",
      suggestedCategory: "I have a general enquiry",
      articleId: null
    };
  }

  let best = null;
  let bestScore = 0;

  KNOWLEDGE_BASE.forEach(article => {
    let score = 0;
    article.keywords.forEach(kw => {
      if (clean.includes(kw)) score += kw.includes(" ") ? 3 : 2;
    });
    if (score > bestScore) {
      bestScore = score;
      best = article;
    }
  });

  if (best && bestScore >= 2) {
    return {
      matched: true,
      articleId: best.id,
      answer: best.answer,
      suggestedCategory: best.category,
      confidence: Math.min(95, 50 + bestScore * 10)
    };
  }

  return {
    matched: false,
    articleId: null,
    suggestedCategory: "I have a general enquiry",
    confidence: 0,
    answer: "I couldn't find an exact knowledge-base answer for that question. Please submit a Support Ticket below and an Open Loop administrator will respond directly."
  };
}

/**
 * G. SERVICE MATCHING
 * Ranks Transport, Courier, Cleaning, and Gardening providers by category,
 * location, sub-services, preferred gender (cleaning), and budget range.
 */
export function rankServices(services = [], criteria = {}) {
  const typeTerm = norm(criteria.serviceType);
  const cityTerm = norm(criteria.city);
  const communityTerm = norm(criteria.community);
  const genderTerm = norm(criteria.preferredGender);
  const wantedSubs = Array.isArray(criteria.subServices)
    ? criteria.subServices.map(norm).filter(Boolean)
    : [];
  const minPrice = criteria.minPrice !== "" && criteria.minPrice != null ? Number(criteria.minPrice) : null;
  const maxPrice = criteria.maxPrice !== "" && criteria.maxPrice != null ? Number(criteria.maxPrice) : null;
  const queryTerm = norm(criteria.query);

  return services
    .filter(s => (s.status || "Active") === "Active")
    .filter(s => !typeTerm || norm(s.serviceType) === typeTerm)
    .map(service => {
      let earned = 0;
      let possible = 0;
      const matchReasons = [];

      if (typeTerm) {
        possible += 25;
        earned += 25;
        matchReasons.push(service.serviceType);
      }

      if (cityTerm) {
        possible += 30;
        if (norm(service.city).includes(cityTerm)) {
          earned += 30;
          matchReasons.push("Serves your city");
        }
      }

      if (communityTerm) {
        possible += 15;
        if (norm(service.community).includes(communityTerm)) {
          earned += 15;
          matchReasons.push("Covers your community");
        }
      }

      if (genderTerm && genderTerm !== "any") {
        possible += 10;
        if (norm(service.preferredGender) === genderTerm || norm(service.preferredGender) === "any") {
          earned += 10;
          matchReasons.push("Gender preference matched");
        }
      }

      if (wantedSubs.length) {
        const providerSubs = (service.subServices || []).map(norm);
        const text = `${service.description || ""} ${providerSubs.join(" ")}`.toLowerCase();
        possible += wantedSubs.length * 8;
        let hits = 0;
        wantedSubs.forEach(sub => {
          if (providerSubs.includes(sub) || text.includes(sub)) {
            earned += 8;
            hits += 1;
          }
        });
        if (hits > 0) matchReasons.push(`${hits}/${wantedSubs.length} service tasks`);
      }

      if (minPrice !== null || maxPrice !== null) {
        possible += 20;
        const price = Number(service.price);
        const okMin = minPrice === null || !Number.isFinite(minPrice) || price >= minPrice;
        const okMax = maxPrice === null || !Number.isFinite(maxPrice) || price <= maxPrice;
        if (Number.isFinite(price) && okMin && okMax) {
          earned += 20;
          matchReasons.push("Within budget");
        }
      }

      if (queryTerm) {
        possible += 12;
        const hay = `${service.providerName || ""} ${service.serviceType} ${service.city} ${service.community || ""} ${service.description || ""} ${(service.subServices || []).join(" ")}`.toLowerCase();
        if (hay.includes(queryTerm)) {
          earned += 12;
          matchReasons.push("Keyword match");
        }
      }

      const matchScore = possible === 0
        ? (Number(service.rating) > 0 ? Math.min(100, 70 + Math.round(service.rating * 6)) : 75)
        : Math.max(0, Math.min(100, Math.round((earned / possible) * 100)));

      return { ...service, matchScore, matchReasons };
    })
    .sort((a, b) => b.matchScore - a.matchScore || Number(a.price) - Number(b.price));
}
