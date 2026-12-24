import { FACILITY_KEYS, PAID_ACTIONS } from "../../config/constants.js";
import { escapeHtml, sanitizeUrl } from "../../core/security.js";
import { countryNameOptions, currencyOptions } from "../../geography/countries.js";
import { rankProperties } from "../../algorithms/matching.js";
import { recommendNearbyCommunities, suggestBudgetAlternatives } from "../../algorithms/intelligence.js";
import { store } from "../../services/database/store.js";
import { getActionPrice } from "../../services/payments/paymentService.js";
import { wrapShell } from "../layout.js";
import { closeModal, emptyState, formatDate, formatMoney, icon, openModal, propertyTypeOptions, showToast, statusBadge } from "../ui.js";
import { triggerContactLandlordFlow } from "./paymentModal.js";

function renderPropertyCard(property, { user, showMatch = true }) {
  const isSaved = user?.id ? store.savedProperties.isSaved(user.id, property.id) : false;
  const img = sanitizeUrl(property.image, "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=85");
  const pricing = getActionPrice(PAID_ACTIONS.CONTACT_LANDLORD);
  const contactLabel = pricing.amount > 0 ? `Contact (${formatMoney(pricing.amount, pricing.currency)})` : "Contact Landlord";

  return `
    <article class="property-card glass-panel">
      <div class="property-image">
        <img src="${escapeHtml(img)}" alt="${escapeHtml(property.type)} in ${escapeHtml(property.city)}" loading="lazy" />
        ${showMatch && property.matchScore != null ? `<span class="match-badge">${property.matchScore}% match</span>` : ""}
        <button type="button" class="save-property ${isSaved ? "saved" : ""}" data-save-property="${escapeHtml(property.id)}" aria-label="${isSaved ? "Remove from saved" : "Save property"}" title="${isSaved ? "Saved" : "Save property"}">
          ${icon("heart", 18)}
        </button>
      </div>
      <div class="property-body">
        <div class="property-price">
          <strong>${escapeHtml(property.currency || "USD")} ${Number(property.price).toLocaleString()}</strong>
          <small>/ month</small>
        </div>
        <h3>${escapeHtml(property.type)}</h3>
        <p class="property-meta">${icon("pin", 14)} ${escapeHtml(property.community)}, ${escapeHtml(property.city)}${property.country ? `, ${escapeHtml(property.country)}` : ""}</p>
        <p class="property-meta">${icon("home", 14)} ${Number(property.availableRooms ?? property.bedrooms ?? 0)} rooms available · ${Number(property.bathrooms ?? 1)} bath</p>
        <div class="facility-row">
          ${property.water ? `<span>${icon("water", 12)} Water</span>` : ""}
          ${property.electricity ? `<span>${icon("bolt", 12)} Power</span>` : ""}
          ${property.wifi ? `<span>${icon("wifi", 12)} Wi-Fi</span>` : ""}
          ${property.parking ? `<span>${icon("parking", 12)} Parking</span>` : ""}
          ${property.student ? `<span>${icon("graduation", 12)} Student</span>` : ""}
        </div>
        ${property.matchReasons?.length ? `
          <div class="reason-row">
            ${property.matchReasons.slice(0, 3).map(r => `<span class="reason-chip">${escapeHtml(r)}</span>`).join("")}
          </div>` : ""}
        <div class="btn-row" style="margin-top:6px">
          <button type="button" class="outline-button btn-xs" data-view-property="${escapeHtml(property.id)}">Details</button>
        </div>
        <div class="landlord-row">
          <div class="landlord-avatar"><span class="avatar-initials">${escapeHtml((property.landlord || "L").slice(0, 2).toUpperCase())}</span></div>
          <div>
            <strong>${escapeHtml(property.landlord || "Landlord")}</strong>
            <small>${icon("star", 12)} ${property.rating > 0 ? property.rating : "New"}</small>
          </div>
          <button type="button" class="contact-button" data-contact-property="${escapeHtml(property.id)}">${escapeHtml(contactLabel)}</button>
        </div>
      </div>
    </article>`;
}

export function renderFindHouse(state) {
  const criteria = state.searchCriteria || {};
  const pricing = getActionPrice(PAID_ACTIONS.CONTACT_LANDLORD);
  const locationIntel = recommendNearbyCommunities(store.properties.all(), criteria);

  return wrapShell({
    user: state.currentUser,
    activeRoute: "find",
    subtitle: "Search freely across active property listings powered by Open Loop Intelligence.",
    bodyHtml: `
      <section class="glass-panel panel-pad">
        <div class="section-head">
          <div>
            <p class="eyebrow">Open Loop Property Search</p>
            <h1>${icon("search", 26)} What are you looking for?</h1>
            <p>Viewing listings is free. Contact landlord access fee is currently <strong>${escapeHtml(formatMoney(pricing.amount, pricing.currency))}</strong>.</p>
          </div>
          <button type="button" class="outline-button btn-sm" data-route="results">View All Active</button>
        </div>

        <form id="house-search" class="form-grid form-grid--3">
          <label class="stack-field"><span>Country</span><select name="country">${countryNameOptions(criteria.country || "")}</select></label>
          <label class="stack-field"><span>City or Town</span><input name="city" placeholder="e.g. Harare, Cape Town" value="${escapeHtml(criteria.city || "")}" /></label>
          <label class="stack-field"><span>Community / Suburb</span><input name="community" placeholder="e.g. Mount Pleasant" value="${escapeHtml(criteria.community || "")}" /></label>
          <label class="stack-field"><span>Property Type</span><select name="type">${propertyTypeOptions(criteria.type || "")}</select></label>
          <label class="stack-field"><span>Minimum Rooms</span><input name="minRooms" type="number" min="0" placeholder="Any" value="${escapeHtml(criteria.minRooms || "")}" /></label>
          <label class="stack-field"><span>Currency Filter</span><select name="currency"><option value="">Any currency</option>${currencyOptions(criteria.currency || "")}</select></label>
          <label class="stack-field"><span>Min Price (optional)</span><input name="minPrice" type="number" min="0" step="any" placeholder="No minimum" value="${escapeHtml(criteria.minPrice ?? "")}" /></label>
          <label class="stack-field"><span>Max Price (optional)</span><input name="maxPrice" type="number" min="0" step="any" placeholder="No maximum" value="${escapeHtml(criteria.maxPrice ?? "")}" /></label>
          <label class="stack-field"><span>Keywords / Notes</span><input name="preferences" placeholder="e.g. garden, furnished, quiet" value="${escapeHtml(criteria.preferences || "")}" /></label>

          <div class="col-span-full form-grid form-grid--3">
            ${FACILITY_KEYS.map(f => `
              <div class="toggle-row" data-facility-group="${f.key}">
                <span>${escapeHtml(f.label)}</span>
                <button type="button" data-toggle="${f.key}" data-value="yes" aria-pressed="${criteria[f.key] === "yes"}" class="toggle ${criteria[f.key] === "yes" ? "active" : ""}">Yes</button>
                <button type="button" data-toggle="${f.key}" data-value="no" aria-pressed="${criteria[f.key] === "no"}" class="toggle ${criteria[f.key] === "no" ? "active" : ""}">No</button>
              </div>
            `).join("")}
          </div>

          <div class="col-span-full btn-row">
            <button type="submit" class="glossy-button">${icon("search", 17)} Find Matching Places</button>
            <button type="button" class="outline-button" id="clear-search-btn">Clear Filters</button>
          </div>
        </form>
      </section>

      ${locationIntel.popularCities?.length ? `
        <section class="glass-panel panel-pad oli-panel" style="margin-top:16px">
          <p class="oli-title">${icon("sparkles", 15)} OLI Location Intelligence · Active Markets</p>
          <p class="text-muted mt-0 mb-0">Jump straight into cities with live active listings:</p>
          <div class="chip-list">
            ${locationIntel.popularCities.map(c => `
              <button type="button" class="chip-btn" data-quick-city="${escapeHtml(c.name.split(",")[0].trim())}">
                ${icon("pin", 13)} ${escapeHtml(c.name)} (${c.count})
              </button>
            `).join("")}
          </div>
        </section>` : ""}
    `
  });
}

export function renderResults(state) {
  const criteria = state.searchCriteria || {};
  const allProperties = store.properties.all();
  const ranked = rankProperties(allProperties, criteria);
  const budgetIntel = suggestBudgetAlternatives(allProperties, criteria, 3);
  const locationIntel = recommendNearbyCommunities(allProperties, criteria);

  const filterSummary = [
    criteria.country,
    criteria.city,
    criteria.community,
    criteria.type,
    criteria.minRooms ? `${criteria.minRooms}+ rooms` : "",
    (criteria.minPrice || criteria.maxPrice) ? `${criteria.currency || "USD"} ${criteria.minPrice || "0"} – ${criteria.maxPrice || "any"}` : ""
  ].filter(Boolean).join(" · ");

  return wrapShell({
    user: state.currentUser,
    activeRoute: "results",
    bodyHtml: `
      <div class="section-head">
        <div>
          <p class="eyebrow">Open Loop Property Search</p>
          <h1>${icon("home", 26)} Matching Properties (${ranked.length})</h1>
          <p>${escapeHtml(filterSummary || "Showing all active properties ranked by completeness & rating")}</p>
        </div>
        <button type="button" class="glossy-button btn-sm" data-route="find">${icon("search", 15)} Refine Search</button>
      </div>

      ${(budgetIntel.message || locationIntel.note) ? `
        <section class="glass-panel panel-pad oli-panel" style="margin-bottom:16px">
          <p class="oli-title">${icon("sparkles", 15)} Open Loop Intelligence Insights</p>
          ${budgetIntel.message ? `<p class="text-muted mt-0">${escapeHtml(budgetIntel.message)}</p>` : ""}
          ${locationIntel.note ? `<p class="text-muted mt-0">${escapeHtml(locationIntel.note)}</p>` : ""}
          ${locationIntel.suggestedCommunities?.length ? `
            <div class="chip-list">
              ${locationIntel.suggestedCommunities.map(c => `
                <button type="button" class="chip-btn" data-try-community="${escapeHtml(c.name)}">
                  ${icon("pin", 12)} ${escapeHtml(c.name)}${c.count > 0 ? ` (${c.count})` : ""}
                </button>
              `).join("")}
            </div>` : ""}
        </section>` : ""}

      ${ranked.length
        ? `<div class="property-grid">${ranked.map(p => renderPropertyCard(p, { user: state.currentUser })).join("")}</div>`
        : emptyState({
          title: "No active properties found",
          message: "Try widening your location, budget, or property type filters.",
          actionLabel: "Edit Search",
          actionRoute: "find"
        })}
    `
  });
}

export function renderSaved(state) {
  const user = state.currentUser;
  if (!user) {
    return wrapShell({
      user: null,
      activeRoute: "saved",
      bodyHtml: emptyState({
        title: "Sign in to view saved properties",
        message: "Save your favourite listings and track enquiry history in one place.",
        actionLabel: "Sign In",
        actionRoute: "auth",
        iconName: "heart"
      })
    });
  }

  const saved = store.savedProperties.forUser(user.id);
  const enquiries = store.enquiries.forSender(user.id);

  return wrapShell({
    user,
    activeRoute: "saved",
    bodyHtml: `
      <div class="section-head">
        <div>
          <p class="eyebrow">Tenant Workspace</p>
          <h1>${icon("heart", 26)} Saved Properties &amp; Enquiries</h1>
        </div>
        <button type="button" class="outline-button btn-sm" data-route="find">${icon("search", 15)} Find More</button>
      </div>

      <h2 class="mt-0">Saved Favourites (${saved.length})</h2>
      ${saved.length
        ? `<div class="property-grid">${saved.map(p => renderPropertyCard(p, { user, showMatch: false })).join("")}</div>`
        : emptyState({ title: "No saved properties yet", message: "Tap the heart icon on any listing to save it for later.", actionLabel: "Browse Properties", actionRoute: "find", iconName: "heart" })}

      <section class="glass-panel panel-pad" style="margin-top:20px">
        <h2 class="mt-0">${icon("mail", 20)} My Enquiry History (${enquiries.length})</h2>
        ${enquiries.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Date</th><th>Type</th><th>Reference</th><th>Details</th><th>Status</th></tr></thead>
              <tbody>
                ${enquiries.map(e => `
                  <tr>
                    <td>${escapeHtml(formatDate(e.createdAt))}</td>
                    <td>${escapeHtml(e.type)}</td>
                    <td>${escapeHtml(e.propertyId || e.serviceId || "—")}</td>
                    <td>${escapeHtml(e.message || "")}</td>
                    <td>${statusBadge(e.status)}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>` : `<p class="text-muted mb-0">You have not sent any enquiries yet.</p>`}
      </section>
    `
  });
}

export function bindPropertyEvents(state, { render, navigate, persistSearch }) {
  document.querySelectorAll("[data-toggle]").forEach(btn => {
    btn.addEventListener("click", () => {
      const row = btn.closest("[data-facility-group]");
      const wasActive = btn.classList.contains("active");
      row?.querySelectorAll("[data-toggle]").forEach(opt => {
        opt.classList.remove("active");
        opt.setAttribute("aria-pressed", "false");
      });
      if (!wasActive) {
        btn.classList.add("active");
        btn.setAttribute("aria-pressed", "true");
      }
    });
  });

  document.querySelector("#house-search")?.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const next = Object.fromEntries(data.entries());
    FACILITY_KEYS.forEach(f => {
      const active = event.currentTarget.querySelector(`[data-toggle="${f.key}"].active`);
      next[f.key] = active?.dataset.value || "";
    });
    persistSearch(next);
    navigate("results");
  });

  document.querySelector("#clear-search-btn")?.addEventListener("click", () => {
    persistSearch({});
    render();
  });

  document.querySelectorAll("[data-quick-city]").forEach(btn => {
    btn.addEventListener("click", () => {
      persistSearch({ city: btn.dataset.quickCity });
      navigate("results");
    });
  });

  document.querySelectorAll("[data-try-community]").forEach(btn => {
    btn.addEventListener("click", () => {
      persistSearch({ ...state.searchCriteria, community: btn.dataset.tryCommunity });
      render();
    });
  });

  document.querySelectorAll("[data-save-property]").forEach(btn => {
    btn.addEventListener("click", () => {
      if (!state.currentUser) {
        showToast("Sign in to save favourite properties.", "warning");
        return;
      }
      const saved = store.savedProperties.toggle(state.currentUser.id, btn.dataset.saveProperty);
      showToast(saved ? "Saved to favourites." : "Removed from favourites.");
      render();
    });
  });

  document.querySelectorAll("[data-contact-property]").forEach(btn => {
    btn.addEventListener("click", () => {
      const property = store.properties.findById(btn.dataset.contactProperty);
      triggerContactLandlordFlow({ property, user: state.currentUser, navigate });
    });
  });

  document.querySelectorAll("[data-view-property]").forEach(btn => {
    btn.addEventListener("click", () => {
      const property = store.properties.findById(btn.dataset.viewProperty);
      if (!property) return;
      store.propertyViews.record(property.id, state.currentUser?.id || null);
      const images = Array.isArray(property.images) && property.images.length ? property.images : [property.image];
      openModal(`${property.type} — ${property.community}, ${property.city}`, `
        <div class="gallery-strip">
          ${images.map(url => `<img class="gallery-thumb" src="${escapeHtml(sanitizeUrl(url))}" alt="Property photo" style="width:140px;height:100px" />`).join("")}
        </div>
        <div class="btn-row">${statusBadge(property.status)} <strong style="color:#ffe38b;font-size:20px">${escapeHtml(property.currency)} ${Number(property.price).toLocaleString()} / month</strong></div>
        <p>${escapeHtml(property.description || "No description provided.")}</p>
        <dl class="kv-grid">
          <div><dt>Listing ID</dt><dd>${escapeHtml(property.id)}</dd></div>
          <div><dt>Location</dt><dd>${escapeHtml(property.street ? `${property.street}, ` : "")}${escapeHtml(property.community)}, ${escapeHtml(property.city)}, ${escapeHtml(property.country || "")}</dd></div>
          <div><dt>Rooms / Baths</dt><dd>${Number(property.availableRooms ?? property.bedrooms ?? 0)} rooms · ${Number(property.bathrooms ?? 1)} baths</dd></div>
          <div><dt>Listed</dt><dd>${escapeHtml(formatDate(property.publishedAt))}</dd></div>
          <div><dt>Views</dt><dd>${store.propertyViews.countForProperty(property.id)}</dd></div>
          <div><dt>Saves</dt><dd>${store.savedProperties.countForProperty(property.id)}</dd></div>
        </dl>
        <div class="facility-row">
          ${property.water ? `<span>${icon("water", 12)} Water</span>` : ""}
          ${property.electricity ? `<span>${icon("bolt", 12)} Power</span>` : ""}
          ${property.wifi ? `<span>${icon("wifi", 12)} Wi-Fi</span>` : ""}
          ${property.parking ? `<span>${icon("parking", 12)} Parking</span>` : ""}
          ${property.student ? `<span>${icon("graduation", 12)} Student friendly</span>` : ""}
        </div>
        <div class="btn-row" style="margin-top:8px">
          <button type="button" class="glossy-button btn-sm" id="detail-contact-btn">${icon("phone", 15)} Contact Landlord</button>
          <button type="button" class="danger-button btn-sm" id="detail-report-btn">${icon("alert", 15)} Report Listing</button>
        </div>
      `, { size: "lg" });

      document.querySelector("#detail-contact-btn")?.addEventListener("click", () => {
        closeModal();
        triggerContactLandlordFlow({ property, user: state.currentUser, navigate });
      });

      document.querySelector("#detail-report-btn")?.addEventListener("click", () => {
        if (!state.currentUser) {
          showToast("Sign in to submit a fraud or listing report.", "warning");
          return;
        }
        store.reports.create({
          reporterUserId: state.currentUser.id,
          targetType: "Property",
          targetId: property.id,
          reason: "User-reported suspicious listing",
          details: `Reported from property details modal (${property.type} in ${property.city}).`
        });
        store.auditLogs.log({
          actor: state.currentUser,
          action: "LISTING_REPORTED",
          targetType: "Property",
          targetId: property.id,
          summary: `Reported listing ${property.id} for administrator investigation.`
        });
        showToast("Listing reported for administrator review.");
        closeModal();
      });
    });
  });
}
