import {
  CLEANER_SUB_SERVICES,
  FACILITY_KEYS,
  GARDENER_SUB_SERVICES,
  PAID_ACTIONS,
  PROPERTY_STATUS,
  ROLES,
  SERVICE_CATEGORIES
} from "../../config/constants.js";
import { compressImageFile, escapeHtml, sanitizeUrl, validatePhone } from "../../core/security.js";
import { countryNameOptions, currencyOptions } from "../../geography/countries.js";
import { calculateLandlordAnalytics } from "../../algorithms/intelligence.js";
import { store } from "../../services/database/store.js";
import { getActionPrice } from "../../services/payments/paymentService.js";
import { renderAuthRequiredCard, wrapShell } from "../layout.js";
import {
  closeModal,
  emptyState,
  formatDate,
  formatMoney,
  icon,
  openModal,
  propertyTypeOptions,
  showToast,
  statCard,
  statusBadge
} from "../ui.js";

function renderTenantDashboard(state) {
  const user = state.currentUser;
  const savedCount = store.savedProperties.forUser(user.id).length;
  const enquiries = store.enquiries.forSender(user.id);
  const tickets = store.tickets.forUser(user.id);
  const pricing = getActionPrice(PAID_ACTIONS.CONTACT_LANDLORD);
  const activeProperties = store.properties.all().filter(p => p.status === PROPERTY_STATUS.ACTIVE).length;

  return `
    <div class="section-head">
      <div>
        <p class="eyebrow">Tenant Dashboard</p>
        <h1>${icon("home", 26)} Welcome, ${escapeHtml(user.name)}</h1>
        <p>Browse active homes, hire local services, and manage your enquiries.</p>
      </div>
      <button type="button" class="glossy-button btn-sm" data-route="find">${icon("search", 15)} Find a Place</button>
    </div>

    <div class="notice notice--gold">
      ${icon("card", 18)}
      <span>Searching &amp; viewing listings is <strong>free</strong>. Contact landlord fee is currently <strong>${escapeHtml(formatMoney(pricing.amount, pricing.currency))}</strong>${pricing.amount === 0 ? " (free instant access in V1)." : "."}</span>
    </div>

    <div class="stats-grid">
      ${statCard({ label: "Active Properties", value: activeProperties, iconName: "home", accent: "gold" })}
      ${statCard({ label: "Saved Favourites", value: savedCount, iconName: "heart" })}
      ${statCard({ label: "My Enquiries", value: enquiries.length, iconName: "mail" })}
      ${statCard({ label: "Support Tickets", value: tickets.length, iconName: "support" })}
    </div>

    <div class="quick-cards">
      <article class="action-card glass-panel" data-route="find">
        <span class="action-card__icon">${icon("search", 26)}</span>
        <h3>Smart Property Search</h3>
        <p>Filter by country, city, community, budget, rooms, and facilities with OLI ranking &amp; budget suggestions.</p>
      </article>
      <article class="action-card glass-panel" data-route="services">
        <span class="action-card__icon">${icon("wrench", 26)}</span>
        <h3>Home Services</h3>
        <p>Find Transport, Courier, Cleaning, and Gardening providers matched by location and budget.</p>
      </article>
      <article class="action-card glass-panel" data-route="saved">
        <span class="action-card__icon">${icon("heart", 26)}</span>
        <h3>Saved &amp; Enquiry History</h3>
        <p>Review favourited homes and track every enquiry you have sent.</p>
      </article>
      <article class="action-card glass-panel" data-route="support">
        <span class="action-card__icon">${icon("support", 26)}</span>
        <h3>Customer Support &amp; OLI</h3>
        <p>Ask the OLI assistant or open a support ticket for payments, refunds, or fraud reports.</p>
      </article>
    </div>

    <section class="glass-panel panel-pad" style="margin-top:16px">
      <h2 class="mt-0">${icon("mail", 18)} Recent Enquiries</h2>
      ${enquiries.length ? `
        <div class="table-wrap">
          <table class="data-table">
            <thead><tr><th>Date</th><th>Type</th><th>Reference</th><th>Message</th><th>Status</th></tr></thead>
            <tbody>
              ${enquiries.slice(0, 6).map(e => `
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
        </div>` : `<p class="text-muted mb-0">No enquiries sent yet. Start by searching properties or home services.</p>`}
    </section>`;
}

function renderLandlordDashboard(state) {
  const user = state.currentUser;
  const tab = state.landlordTab || "listings";
  const myListings = store.properties.byLandlord(user.id);
  const myEnquiries = store.enquiries.forRecipient(user.id);
  const analytics = calculateLandlordAnalytics({
    landlordId: user.id,
    properties: store.properties.all(),
    views: store.propertyViews.all(),
    enquiries: store.enquiries.all(),
    savedProperties: store.savedProperties.all()
  });
  const pendingImages = state.listingDraftImages || [];

  return `
    <div class="section-head">
      <div>
        <p class="eyebrow">Landlord Dashboard</p>
        <h1>${icon("home", 26)} Manage Properties</h1>
        <p>Create, edit, publish, track performance, and respond to tenant enquiries.</p>
      </div>
      <div class="btn-row">
        <button type="button" class="glossy-button btn-sm" data-ll-tab="create">${icon("upload", 15)} New Listing</button>
        <button type="button" class="outline-button btn-sm" data-route="services">${icon("wrench", 15)} Hire Services</button>
      </div>
    </div>

    <div class="stats-grid">
      ${statCard({ label: "Total Listings", value: analytics.totalListings, iconName: "home" })}
      ${statCard({ label: "Active Listings", value: analytics.activeListings, iconName: "check", accent: "success" })}
      ${statCard({ label: "Property Views", value: analytics.totalViews, hint: `${analytics.viewsLast7Days} last 7 days (${analytics.viewTrendPct >= 0 ? "+" : ""}${analytics.viewTrendPct}%)`, iconName: "chart" })}
      ${statCard({ label: "Enquiries", value: analytics.totalEnquiries, hint: `${analytics.enquiriesLast7Days} last 7 days`, iconName: "mail", accent: "gold" })}
      ${statCard({ label: "Saves", value: analytics.totalSaves, hint: `${analytics.engagementRate}% engagement`, iconName: "heart" })}
    </div>

    <div class="subtabs">
      <button type="button" class="${tab === "listings" ? "active" : ""}" data-ll-tab="listings">${icon("home", 15)} My Listings (${myListings.length})</button>
      <button type="button" class="${tab === "create" ? "active" : ""}" data-ll-tab="create">${icon("upload", 15)} Create Listing</button>
      <button type="button" class="${tab === "enquiries" ? "active" : ""}" data-ll-tab="enquiries">${icon("mail", 15)} Enquiries (${myEnquiries.length})</button>
      <button type="button" class="${tab === "analytics" ? "active" : ""}" data-ll-tab="analytics">${icon("sparkles", 15)} OLI Analytics</button>
    </div>

    ${tab === "create" ? `
      <section class="glass-panel panel-pad">
        <h2 class="mt-0">${icon("upload", 20)} Publish New Property</h2>
        <form id="create-listing-form" class="form-grid form-grid--3">
          <label class="stack-field"><span>Country *</span><select name="country" required>${countryNameOptions(user.country || "Zimbabwe", false)}</select></label>
          <label class="stack-field"><span>City / Town *</span><input name="city" placeholder="e.g. Harare" value="${escapeHtml(user.city || "")}" required /></label>
          <label class="stack-field"><span>Community / Suburb *</span><input name="community" placeholder="e.g. Avondale" required /></label>
          <label class="stack-field"><span>Street Address</span><input name="street" placeholder="Optional street" /></label>
          <label class="stack-field"><span>Property Type *</span><select name="type" required>${propertyTypeOptions("Cottage", false)}</select></label>
          <label class="stack-field"><span>Contact Phone *</span><input name="phone" placeholder="+263..." value="${escapeHtml(user.phone || "")}" required /></label>
          <label class="stack-field"><span>Price per Month *</span><input name="price" type="number" min="0" step="0.01" required /></label>
          <label class="stack-field"><span>Currency *</span><select name="currency" required>${currencyOptions("USD")}</select></label>
          <label class="stack-field"><span>Available Rooms *</span><input name="availableRooms" type="number" min="0" value="1" required /></label>
          <label class="stack-field"><span>Bathrooms</span><input name="bathrooms" type="number" min="0" value="1" /></label>
          <label class="stack-field col-span-2"><span>Description *</span><textarea name="description" rows="2" placeholder="Describe features, transport access, security, lease terms..." required></textarea></label>
          <div class="col-span-full checkbox-row">
            <strong class="text-muted">Facilities:</strong>
            ${FACILITY_KEYS.map(f => `<label><input type="checkbox" name="${f.key}" ${["water", "electricity"].includes(f.key) ? "checked" : ""} /> ${escapeHtml(f.label)}</label>`).join("")}
          </div>
          <div class="col-span-full photo-upload">
            <label for="listing-photos-input">Property photos (up to 4, JPG/PNG/WebP, auto-compressed)</label>
            <input id="listing-photos-input" type="file" accept="image/jpeg,image/png,image/webp" multiple />
            <div class="gallery-strip" id="listing-photo-preview">
              ${pendingImages.map(src => `<img class="gallery-thumb" src="${escapeHtml(sanitizeUrl(src))}" alt="Upload preview" />`).join("")}
            </div>
          </div>
          <div class="col-span-full btn-row">
            <button type="submit" class="glossy-button">${icon("upload", 16)} Publish Listing</button>
            <button type="button" class="outline-button" data-ll-tab="listings">Cancel</button>
          </div>
        </form>
      </section>
    ` : tab === "enquiries" ? `
      <section class="glass-panel panel-pad">
        <h2 class="mt-0">${icon("mail", 20)} Incoming Tenant Enquiries</h2>
        ${myEnquiries.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Date</th><th>Property</th><th>From</th><th>Phone</th><th>Message</th></tr></thead>
              <tbody>
                ${myEnquiries.map(e => `
                  <tr>
                    <td>${escapeHtml(formatDate(e.createdAt))}</td>
                    <td>${escapeHtml(e.propertyId || "—")}</td>
                    <td>${escapeHtml(e.senderName || "Guest")}</td>
                    <td>${escapeHtml(e.senderPhone || "—")}</td>
                    <td>${escapeHtml(e.message || "")}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>` : `<p class="text-muted mb-0">No tenant enquiries received yet.</p>`}
      </section>
    ` : tab === "analytics" ? `
      <section class="glass-panel panel-pad oli-panel">
        <p class="oli-title">${icon("sparkles", 15)} Open Loop Intelligence · Landlord Performance</p>
        <p class="text-muted mt-0">All metrics below are calculated strictly from recorded views, saves, and enquiries on your properties.</p>
        ${analytics.perListing.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Property</th><th>Status</th><th>Views</th><th>Saves</th><th>Enquiries</th><th>Engagement Score</th></tr></thead>
              <tbody>
                ${analytics.perListing.map(row => `
                  <tr>
                    <td>${escapeHtml(row.title)}</td>
                    <td>${statusBadge(row.status)}</td>
                    <td>${row.views}</td>
                    <td>${row.saves}</td>
                    <td>${row.enquiries}</td>
                    <td><strong>${row.engagementScore}</strong></td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>` : `<p class="text-muted mb-0">Publish a listing to start measuring views, saves, and engagement trends.</p>`}
      </section>
    ` : `
      <section class="glass-panel panel-pad">
        <h2 class="mt-0">${icon("home", 20)} My Property Listings</h2>
        ${myListings.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>ID</th><th>Property</th><th>Location</th><th>Price</th><th>Rooms</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                ${myListings.map(p => `
                  <tr>
                    <td>${escapeHtml(p.id)}</td>
                    <td>${escapeHtml(p.type)}</td>
                    <td>${escapeHtml(p.community)}, ${escapeHtml(p.city)}</td>
                    <td>${escapeHtml(p.currency)} ${Number(p.price).toLocaleString()}</td>
                    <td>${Number(p.availableRooms ?? 0)}</td>
                    <td>${statusBadge(p.status)}</td>
                    <td>
                      <div class="btn-row">
                        <button type="button" class="outline-button btn-xs" data-edit-listing="${escapeHtml(p.id)}">${icon("edit", 13)} Edit</button>
                        <select class="btn-xs" style="background:rgba(18,56,122,.7);border:1px solid rgba(255,255,255,.35);border-radius:8px;padding:4px" data-listing-status="${escapeHtml(p.id)}" aria-label="Change status for ${escapeHtml(p.id)}">
                          ${Object.values(PROPERTY_STATUS).filter(s => s !== PROPERTY_STATUS.REMOVED).map(s => `<option value="${escapeHtml(s)}" ${p.status === s ? "selected" : ""}>${escapeHtml(s)}</option>`).join("")}
                        </select>
                        <button type="button" class="danger-button btn-xs" data-delete-listing="${escapeHtml(p.id)}" aria-label="Delete ${escapeHtml(p.id)}">${icon("trash", 13)}</button>
                      </div>
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>` : emptyState({ title: "No listings published yet", message: "Click 'Create Listing' to list your first house, cottage, room, office, shop, or land.", iconName: "home" })}
      </section>
    `}`;
}

function renderProviderDashboard(state) {
  const user = state.currentUser;
  const tab = state.providerTab || "services";
  const myServices = store.services.byUser(user.id);
  const myEnquiries = store.enquiries.forRecipient(user.id);
  const draftCat = state.providerDraftCat || "Transport";
  const subList = draftCat === "Cleaning"
    ? CLEANER_SUB_SERVICES
    : draftCat === "Gardening"
      ? GARDENER_SUB_SERVICES
      : [];

  return `
    <div class="section-head">
      <div>
        <p class="eyebrow">Service Provider Dashboard</p>
        <h1>${icon("wrench", 26)} Manage Your Services</h1>
        <p>Publish Transport, Courier, Cleaning, and Gardening offers directly to tenants and landlords.</p>
      </div>
      <div class="btn-row">
        <button type="button" class="glossy-button btn-sm" data-sp-tab="create">${icon("upload", 15)} Publish Service</button>
        <button type="button" class="outline-button btn-sm" data-route="services">View Marketplace</button>
      </div>
    </div>

    <div class="stats-grid">
      ${statCard({ label: "Published Services", value: myServices.length, iconName: "wrench", accent: "gold" })}
      ${statCard({ label: "Active Offers", value: myServices.filter(s => s.status === "Active").length, iconName: "check", accent: "success" })}
      ${statCard({ label: "Enquiries Received", value: myEnquiries.length, iconName: "mail" })}
    </div>

    <div class="subtabs">
      <button type="button" class="${tab === "services" ? "active" : ""}" data-sp-tab="services">My Services (${myServices.length})</button>
      <button type="button" class="${tab === "create" ? "active" : ""}" data-sp-tab="create">Publish Service</button>
      <button type="button" class="${tab === "enquiries" ? "active" : ""}" data-sp-tab="enquiries">Enquiries (${myEnquiries.length})</button>
    </div>

    ${tab === "create" ? `
      <section class="glass-panel panel-pad">
        <h2 class="mt-0">Publish Service Offer</h2>
        <form id="create-service-form" class="form-grid form-grid--3">
          <label class="stack-field">
            <span>Service Category *</span>
            <select name="serviceType" id="sp-category-select">
              ${SERVICE_CATEGORIES.map(c => `<option value="${escapeHtml(c.id)}" ${draftCat === c.id ? "selected" : ""}>${escapeHtml(c.label)}</option>`).join("")}
            </select>
          </label>
          <label class="stack-field"><span>City / Town Served *</span><input name="city" value="${escapeHtml(user.city || "")}" required /></label>
          <label class="stack-field"><span>Community / Area</span><input name="community" placeholder="Optional suburb" /></label>
          <label class="stack-field"><span>Starting Price *</span><input name="price" type="number" min="0" step="0.01" required /></label>
          <label class="stack-field"><span>Currency *</span><select name="currency">${currencyOptions("USD")}</select></label>
          <label class="stack-field"><span>Contact Phone *</span><input name="phone" value="${escapeHtml(user.phone || "")}" required /></label>
          ${draftCat === "Cleaning" ? `
            <label class="stack-field">
              <span>Staff Gender</span>
              <select name="preferredGender"><option value="Any">Any</option><option value="Female">Female</option><option value="Male">Male</option></select>
            </label>` : ""}
          <label class="stack-field col-span-full"><span>Description *</span><textarea name="description" rows="2" placeholder="Vehicle size, equipment, availability, items covered..." required></textarea></label>
          ${subList.length ? `
            <div class="col-span-full checkbox-row">
              <strong class="text-muted">Tasks included:</strong>
              ${subList.map(task => `<label><input type="checkbox" name="subServices" value="${escapeHtml(task)}" /> ${escapeHtml(task)}</label>`).join("")}
            </div>` : ""}
          <div class="col-span-full btn-row">
            <button type="submit" class="glossy-button">${icon("upload", 16)} Publish Offer</button>
          </div>
        </form>
      </section>
    ` : tab === "enquiries" ? `
      <section class="glass-panel panel-pad">
        <h2 class="mt-0">Incoming Service Enquiries</h2>
        ${myEnquiries.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>Date</th><th>Service</th><th>From</th><th>Phone</th><th>Message</th></tr></thead>
              <tbody>
                ${myEnquiries.map(e => `
                  <tr>
                    <td>${escapeHtml(formatDate(e.createdAt))}</td>
                    <td>${escapeHtml(e.serviceId || "—")}</td>
                    <td>${escapeHtml(e.senderName || "Guest")}</td>
                    <td>${escapeHtml(e.senderPhone || "—")}</td>
                    <td>${escapeHtml(e.message || "")}</td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>` : `<p class="text-muted mb-0">No service enquiries yet.</p>`}
      </section>
    ` : `
      <section class="glass-panel panel-pad">
        <h2 class="mt-0">My Service Offers</h2>
        ${myServices.length ? `
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>ID</th><th>Category</th><th>Area</th><th>Starting Price</th><th>Status</th><th>Actions</th></tr></thead>
              <tbody>
                ${myServices.map(s => `
                  <tr>
                    <td>${escapeHtml(s.id)}</td>
                    <td>${escapeHtml(s.serviceType)}</td>
                    <td>${escapeHtml(s.community ? `${s.community}, ` : "")}${escapeHtml(s.city)}</td>
                    <td>${escapeHtml(formatMoney(s.price, s.currency))}</td>
                    <td>${statusBadge(s.status)}</td>
                    <td>
                      <div class="btn-row">
                        <button type="button" class="outline-button btn-xs" data-toggle-service="${escapeHtml(s.id)}">${s.status === "Active" ? "Pause" : "Activate"}</button>
                        <button type="button" class="danger-button btn-xs" data-delete-service="${escapeHtml(s.id)}" aria-label="Delete service">${icon("trash", 13)}</button>
                      </div>
                    </td>
                  </tr>
                `).join("")}
              </tbody>
            </table>
          </div>` : emptyState({ title: "No service offers published yet", message: "Publish a Transport, Courier, Cleaning, or Gardening offer so tenants and landlords can find you.", iconName: "wrench" })}
      </section>
    `}`;
}

export function renderDashboard(state, roleKey) {
  const user = state.currentUser;
  const requiredLabel = roleKey === "landlord" ? "the Landlord Dashboard" : roleKey === "provider" ? "the Service Provider Dashboard" : "the Tenant Dashboard";

  if (!user) {
    return wrapShell({
      user: null,
      activeRoute: roleKey,
      bodyHtml: renderAuthRequiredCard(requiredLabel)
    });
  }

  let content = "";
  if (roleKey === "landlord") content = renderLandlordDashboard(state);
  else if (roleKey === "provider") content = renderProviderDashboard(state);
  else content = renderTenantDashboard(state);

  return wrapShell({
    user,
    activeRoute: roleKey,
    bodyHtml: content
  });
}

export function bindDashboardEvents(state, { render }) {
  document.querySelectorAll("[data-ll-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.landlordTab = btn.dataset.llTab;
      render();
    });
  });

  document.querySelectorAll("[data-sp-tab]").forEach(btn => {
    btn.addEventListener("click", () => {
      state.providerTab = btn.dataset.spTab;
      render();
    });
  });

  document.querySelector("#sp-category-select")?.addEventListener("change", event => {
    state.providerDraftCat = event.target.value;
    render();
  });

  document.querySelector("#listing-photos-input")?.addEventListener("change", async event => {
    const files = Array.from(event.target.files || []).slice(0, 4);
    if (!files.length) return;
    try {
      const compressed = [];
      for (const file of files) {
        compressed.push(await compressImageFile(file, { maxDimension: 640, quality: 0.72 }));
      }
      state.listingDraftImages = compressed;
      const preview = document.querySelector("#listing-photo-preview");
      if (preview) {
        preview.innerHTML = compressed.map(src => `<img class="gallery-thumb" src="${escapeHtml(src)}" alt="Upload preview" />`).join("");
      }
      showToast(`${compressed.length} photo(s) compressed and ready to publish.`);
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  document.querySelector("#create-listing-form")?.addEventListener("submit", event => {
    event.preventDefault();
    const user = state.currentUser;
    if (!user) return showToast("Sign in to publish listings.", "error");
    const data = new FormData(event.currentTarget);
    const phoneCheck = validatePhone(data.get("phone"));
    if (!phoneCheck.valid) return showToast(phoneCheck.error, "error");
    const price = Number(data.get("price"));
    const rooms = Number(data.get("availableRooms"));
    if (!Number.isFinite(price) || price < 0 || !Number.isInteger(rooms) || rooms < 0) {
      return showToast("Enter a valid non-negative price and room count.", "error");
    }
    try {
      const images = state.listingDraftImages?.length ? state.listingDraftImages : [];
      store.properties.create({
        landlordId: user.id,
        landlord: user.name,
        phone: phoneCheck.normalized,
        country: String(data.get("country") || "").trim(),
        city: String(data.get("city") || "").trim(),
        community: String(data.get("community") || "").trim(),
        street: String(data.get("street") || "").trim(),
        type: data.get("type"),
        availableRooms: rooms,
        bedrooms: rooms,
        bathrooms: Number(data.get("bathrooms") || 1),
        price,
        currency: data.get("currency") || "USD",
        water: data.get("water") === "on",
        electricity: data.get("electricity") === "on",
        wifi: data.get("wifi") === "on",
        student: data.get("student") === "on",
        parking: data.get("parking") === "on",
        description: String(data.get("description") || "").trim(),
        images
      });
      state.listingDraftImages = [];
      state.landlordTab = "listings";
      store.auditLogs.log({ actor: user, action: "LISTING_CREATED", targetType: "Property", summary: `Created ${data.get("type")} listing in ${data.get("city")}.` });
      showToast("Listing published and immediately searchable.");
      render();
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  document.querySelectorAll("[data-listing-status]").forEach(select => {
    select.addEventListener("change", () => {
      const prop = store.properties.findById(select.dataset.listingStatus);
      if (!prop || (prop.landlordId !== state.currentUser?.id && state.currentUser?.role !== ROLES.SUPER_ADMIN)) {
        return showToast("Not authorised to modify this listing.", "error");
      }
      store.properties.updateStatus(prop.id, select.value);
      showToast(`Listing ${prop.id} status updated to ${select.value}.`);
      render();
    });
  });

  document.querySelectorAll("[data-edit-listing]").forEach(btn => {
    btn.addEventListener("click", () => {
      const prop = store.properties.findById(btn.dataset.editListing);
      if (!prop || (prop.landlordId !== state.currentUser?.id && state.currentUser?.role !== ROLES.SUPER_ADMIN)) {
        return showToast("Not authorised to edit this listing.", "error");
      }
      openModal(`Edit Listing ${prop.id}`, `
        <form id="edit-listing-form" class="form-grid">
          <label class="stack-field"><span>City *</span><input name="city" value="${escapeHtml(prop.city)}" required /></label>
          <label class="stack-field"><span>Community *</span><input name="community" value="${escapeHtml(prop.community)}" required /></label>
          <label class="stack-field"><span>Price *</span><input name="price" type="number" min="0" step="0.01" value="${escapeHtml(prop.price)}" required /></label>
          <label class="stack-field"><span>Currency</span><select name="currency">${currencyOptions(prop.currency || "USD")}</select></label>
          <label class="stack-field"><span>Available Rooms *</span><input name="availableRooms" type="number" min="0" value="${escapeHtml(prop.availableRooms ?? prop.bedrooms ?? 0)}" required /></label>
          <label class="stack-field"><span>Bathrooms</span><input name="bathrooms" type="number" min="0" value="${escapeHtml(prop.bathrooms ?? 1)}" /></label>
          <label class="stack-field col-span-2"><span>Phone *</span><input name="phone" value="${escapeHtml(prop.phone)}" required /></label>
          <label class="stack-field col-span-2"><span>Description *</span><textarea name="description" rows="2" required>${escapeHtml(prop.description)}</textarea></label>
          <div class="col-span-2 checkbox-row">
            ${FACILITY_KEYS.map(f => `<label><input type="checkbox" name="${f.key}" ${prop[f.key] ? "checked" : ""} /> ${escapeHtml(f.label)}</label>`).join("")}
          </div>
          <div class="col-span-2 btn-row">
            <button type="submit" class="glossy-button btn-sm">Save Changes</button>
            <button type="button" class="outline-button btn-sm" data-modal-close>Cancel</button>
          </div>
        </form>
      `);
      document.querySelector("#edit-listing-form")?.addEventListener("submit", ev => {
        ev.preventDefault();
        const fd = new FormData(ev.currentTarget);
        const pc = validatePhone(fd.get("phone"));
        if (!pc.valid) return showToast(pc.error, "error");
        store.properties.update(prop.id, {
          city: String(fd.get("city")).trim(),
          community: String(fd.get("community")).trim(),
          price: Number(fd.get("price")),
          currency: fd.get("currency"),
          availableRooms: Number(fd.get("availableRooms")),
          bathrooms: Number(fd.get("bathrooms")),
          phone: pc.normalized,
          description: String(fd.get("description")).trim(),
          water: fd.get("water") === "on",
          electricity: fd.get("electricity") === "on",
          wifi: fd.get("wifi") === "on",
          student: fd.get("student") === "on",
          parking: fd.get("parking") === "on"
        });
        closeModal();
        showToast("Listing updated.");
        render();
      });
    });
  });

  document.querySelectorAll("[data-delete-listing]").forEach(btn => {
    btn.addEventListener("click", () => {
      const prop = store.properties.findById(btn.dataset.deleteListing);
      if (!prop || (prop.landlordId !== state.currentUser?.id && state.currentUser?.role !== ROLES.SUPER_ADMIN)) {
        return showToast("Not authorised to delete this listing.", "error");
      }
      if (!confirm(`Delete listing ${prop.id} (${prop.type} in ${prop.city})?`)) return;
      store.properties.delete(prop.id);
      store.auditLogs.log({ actor: state.currentUser, action: "LISTING_DELETED", targetType: "Property", targetId: prop.id, summary: `Deleted listing ${prop.id}.` });
      showToast("Listing deleted.");
      render();
    });
  });

  document.querySelector("#create-service-form")?.addEventListener("submit", event => {
    event.preventDefault();
    const user = state.currentUser;
    if (!user) return showToast("Sign in to publish services.", "error");
    const data = new FormData(event.currentTarget);
    const pc = validatePhone(data.get("phone"));
    if (!pc.valid) return showToast(pc.error, "error");
    store.services.create({
      userId: user.id,
      providerName: user.name,
      phone: pc.normalized,
      serviceType: data.get("serviceType"),
      city: String(data.get("city") || "").trim(),
      community: String(data.get("community") || "").trim(),
      price: Number(data.get("price")),
      currency: data.get("currency") || "USD",
      preferredGender: data.get("preferredGender") || "Any",
      subServices: data.getAll("subServices"),
      description: String(data.get("description") || "").trim()
    });
    state.providerTab = "services";
    showToast("Service offer published to marketplace.");
    render();
  });

  document.querySelectorAll("[data-toggle-service]").forEach(btn => {
    btn.addEventListener("click", () => {
      const svc = store.services.findById(btn.dataset.toggleService);
      if (!svc || svc.userId !== state.currentUser?.id) return;
      const next = svc.status === "Active" ? "Paused" : "Active";
      store.services.update(svc.id, { status: next });
      showToast(`Service ${next.toLowerCase()}.`);
      render();
    });
  });

  document.querySelectorAll("[data-delete-service]").forEach(btn => {
    btn.addEventListener("click", () => {
      const svc = store.services.findById(btn.dataset.deleteService);
      if (!svc || svc.userId !== state.currentUser?.id) return;
      if (!confirm(`Delete service offer ${svc.id}?`)) return;
      store.services.delete(svc.id);
      showToast("Service offer deleted.");
      render();
    });
  });
}
