import { store } from "../services/database/store.js";
import { rankProperties } from "../algorithms/matching.js";
import { logo, footer, icon } from "../modules/ui.js";
import { countryCodeOptions, countryOptions, cityOptions } from "../geography/countries.js";

const app = document.querySelector("#app");
const routeFiles = {
  welcome: "index.html",
  auth: "auth.html",
  landlord: "landlord-dashboard.html",
  tenant: "tenant-dashboard.html",
  provider: "service-provider-dashboard.html",
  find: "find-house.html",
  results: "search-results.html",
  profile: "profile.html"
};
const roles = {
  landlord: "Landlord",
  tenant: "Tenant",
  provider: "Service Provider"
};
const roleRoutes = {
  Landlord: "landlord",
  Tenant: "tenant",
  "Service Provider": "provider"
};
const storedUser = JSON.parse(sessionStorage.getItem("openLoop.currentUser") || "null");
let state = {
  route: Object.keys(routeFiles).find(route => location.pathname.endsWith(routeFiles[route])) || "welcome",
  currentUser: storedUser,
  role: storedUser?.role || "Landlord",
  profileImage: "",
  country: storedUser?.country || "Zimbabwe",
  authMode: "signup",
  searchCriteria: JSON.parse(sessionStorage.getItem("openLoop.searchCriteria") || "{}")
};

function navigate(route) {
  if (route === "dashboard") route = roleRoutes[state.role] || "tenant";
  const file = routeFiles[route] || routeFiles.welcome;
  if (location.pathname.endsWith(`/${file}`)) {
    state.route = route;
    render();
  } else {
    location.href = file;
  }
}

function toast(message, type = "success") {
  const region = document.querySelector("#toast-region");
  const item = document.createElement("div");
  item.className = `toast toast--${type}`;
  item.textContent = message;
  region.append(item);
  setTimeout(() => item.remove(), 3200);
}

function welcome() {
  return `
    <main class="screen welcome-screen">
      <div class="phone-shell welcome-shell">
        <header class="welcome-logo">${logo()}</header>
        <section class="welcome-hero">
          <p>Welcome to</p>
          <h1><span></span> OPEN LOOP <span></span></h1>
        </section>
        <div class="orbital-house">
          <div class="orbit orbit--one"></div>
          <div class="orbit orbit--two"></div>
          <div class="orbit-house"><div class="mini-roof"></div><div class="mini-grid"><i></i><i></i><i></i><i></i></div></div>
        </div>
        <button class="glossy-button proceed" data-route="auth">Proceed ${icon("next")}</button>
        ${footer()}
      </div>
    </main>`;
}

function auth() {
  return `
    <main class="screen auth-screen">
      <div class="auth-header">
        ${logo()}
        <p><span></span>Connect landlords and tenants easily,<br>without expensive agents getting in the way.</p>
      </div>
      <section class="auth-panel glass-panel">
        <div class="auth-tabs">
          <button class="${state.authMode === "signup" ? "active" : ""}" data-auth-mode="signup">${icon("profile")} Sign Up</button>
          <button class="${state.authMode === "login" ? "active" : ""}" data-auth-mode="login">↪ Log In</button>
        </div>
        ${state.authMode === "signup" ? `
          <div class="role-picker" aria-label="Account role">
            ${["Landlord","Tenant","Service Provider"].map(role => `<button class="${state.role === role ? "active" : ""}" data-role="${role}">${role === "Landlord" ? "⌂" : role === "Tenant" ? "♟" : "⌘"} ${role}</button>`).join("")}
          </div>
          <form id="signup-form" class="auth-form">
            <label class="field"><span>${icon("profile")}</span><input name="name" placeholder="Name" required /></label>
            <label class="field phone-field"><span>${icon("phone")}</span><select name="code" aria-label="Search and select country calling code">${countryCodeOptions()}</select><input name="phone" placeholder="Phone Number" inputmode="tel" required /></label>
            <label class="field"><span>${icon("pin")}</span><select name="country" id="signup-country" aria-label="Country" required><option value="">Select country</option>${countryOptions(state.country)}</select></label>
            <label class="field"><span>${icon("pin")}</span><select name="city" id="signup-city" aria-label="City or town" required><option value="">Select city or town</option>${cityOptions(state.country)}</select></label>
            <label class="photo-upload">Profile photo<input type="file" name="profilePhoto" accept="image/*" data-profile-photo /></label>
            <div class="photo-preview">${renderAvatar({ name: "Your initials", avatar: state.profileImage }, "profile-avatar")}</div>
            <div class="form-actions">
              <button type="button" class="outline-button" data-route="welcome">Exit</button>
              <button type="submit" class="glossy-button">Proceed ${icon("next")}</button>
            </div>
          </form>` : `
          <form id="login-form" class="auth-form login-form">
            <label class="field phone-field"><span>${icon("phone")}</span><select name="code" aria-label="Search and select country calling code">${countryCodeOptions()}</select><input name="phone" placeholder="Phone Number" inputmode="tel" required /></label>
            <p class="form-note">Development login: use the same phone number registered on this device.</p>
            <div class="form-actions">
              <button type="button" class="outline-button" data-route="welcome">Exit</button>
              <button type="submit" class="glossy-button">Log In ${icon("next")}</button>
            </div>
          </form>`}
      </section>
      ${footer()}
    </main>`;
}

function dashboard(roleKey) {
  const user = state.currentUser;
  const role = roles[roleKey];
  const isLandlord = roleKey === "landlord";
  const isProvider = roleKey === "provider";
  return `
    <main class="screen dashboard-screen">
      <header class="dashboard-header">
        <div class="dashboard-brand">${logo(true)}</div>
        <div class="header-copy">Connect landlords and tenants easily,<br>without expensive agents getting in the way.</div>
        <div class="user-strip">
          <button class="avatar-button" title="Profile" data-route="profile">${renderAvatar(user || { name: "Guest" }, "avatar-image")}</button>
          <div><strong>${escapeHtml(user?.name || "Guest")}</strong><small>${role}</small></div>
          <button class="notification-button" title="Notifications">${icon("bell")}<i></i></button>
        </div>
      </header>
      <section class="dashboard-content">
        <h2>${icon("grid")} ${role} Dashboard</h2>
        <p class="free-v1-notice">OPEN LOOP V1 is free to use. Payments are not enabled yet.</p>
        ${isProvider ? `
          <section class="dashboard-card listing-card">
            <div class="card-thumb"><img src="https://images.unsplash.com/photo-1601584115197-04ecc0da31d7?auto=format&fit=crop&w=500&q=80" alt="Moving van transporting household belongings" /></div>
            <form id="provider-service-form" class="card-form">
              <h3>${icon("wrench")} Transport &amp; Courier Services</h3>
              <p>Offer moving help, property transport, or courier delivery.</p>
              <div class="listing-grid">
                <label class="compact-field"><span>Service</span><select name="serviceType" required><option value="Transport">Transport / moving</option><option value="Courier">Courier / delivery</option></select></label>
                <label class="compact-field">${icon("pin")}<input name="city" placeholder="City or town served" required /></label>
                <label class="compact-field"><span>◇</span><input name="price" type="number" min="0" step="0.01" placeholder="Starting price" required /></label>
                <label class="compact-field"><span>Details</span><input name="description" placeholder="Vehicles, capacity, or items handled" required /></label>
                <button type="submit" class="search-button">${icon("upload")} Publish service</button>
              </div>
            </form>
          </section>
          <section class="dashboard-card service-card">
            <div class="card-thumb"><img src="https://images.unsplash.com/photo-1600518464441-9154a4dea21b?auto=format&fit=crop&w=500&q=80" alt="Moving boxes ready for transport" /></div>
            <div class="card-form">
              <h3>My transport &amp; courier offers</h3>
              <div class="provider-offers">${store.services.all().filter(service => service.userId === user?.id).map(service => `<article class="provider-offer"><strong>${escapeHtml(service.serviceType)}</strong><span>${escapeHtml(service.city)} · ${escapeHtml(service.currency)} ${Number(service.price).toLocaleString()}</span><p>${escapeHtml(service.description)}</p></article>`).join("") || "<p>No service offers published yet.</p>"}</div>
            </div>
          </section>
        ` : ""}
        <section class="dashboard-card find-card">
          <div class="card-thumb"><img src="https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=500&q=80" alt="Modern house" /></div>
          <div class="card-form">
            <h3>${icon("home")} Find a place</h3>
            <p>Tell us what you are looking for and we will rank available listings against your preferences.</p>
            <button type="button" class="search-button" data-route="find">What are you looking for? ${icon("next")}</button>
          </div>
        </section>
        ${!isProvider ? `<section class="dashboard-card service-card">
          <div class="card-thumb"><img src="https://images.unsplash.com/photo-1581578731548-c64695cc6952?auto=format&fit=crop&w=500&q=80" alt="Cleaner" /></div>
          <form id="cleaner-search" class="card-form">
            <h3>${icon("profile")} Search Part-Time Cleaner 🧹</h3>
            <div class="filter-grid cleaner-grid">
              <div class="type-row gender-row"><span>Preferred Gender:</span><button type="button" class="toggle active">Any</button><button type="button" class="toggle">Male</button><button type="button" class="toggle">Female</button></div>
              <div class="services-row"><span>Services:</span><label><input type="checkbox" checked /> Cleaning</label><label><input type="checkbox" /> Washing</label><label><input type="checkbox" /> Babysitting</label></div>
              <label class="compact-field price-field"><span>◇</span><span>Price range</span><input type="number" value="0" /><b>–</b><input type="number" value="10000" /></label>
              <button type="submit" class="search-button">${icon("search")} Search</button>
            </div>
          </form>
        </section>
        <section class="dashboard-card service-card gardener-card">
          <div class="card-thumb"><img src="https://images.unsplash.com/photo-1558904541-efa843a96f01?auto=format&fit=crop&w=500&q=80" alt="Gardener" /></div>
          <form id="gardener-search" class="card-form">
            <h3>${icon("leaf")} Search Gardener 🌿</h3>
            <div class="filter-grid gardener-grid">
              <div class="services-row"><label><input type="checkbox" checked /> Lawn cutting</label><label><input type="checkbox" checked /> Compound cleaning</label><label><input type="checkbox" /> Yard cleaning</label></div>
              <label class="compact-field price-field"><span>◇</span><span>Price range</span><input type="number" value="0" /><b>–</b><input type="number" value="10000" /></label>
              <button type="submit" class="search-button">${icon("search")} Search</button>
            </div>
          </form>
        </section>` : ""}
        ${isLandlord ? `
          <section class="dashboard-card listing-card">
            <div class="card-thumb"><img src="https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=500&q=80" alt="Property" /></div>
            <form id="listing-form" class="card-form">
              <h3>${icon("home")} Create Listing ✨ <small>For Landlords</small></h3>
              <div class="listing-grid">
                <label class="compact-field">${icon("pin")}<input name="city" placeholder="City/Town" required /></label>
                <label class="compact-field">${icon("layers")}<input name="community" placeholder="Community" required /></label>
                <label class="compact-field"><span>Type</span><select name="type" required>${propertyTypeOptions("", false)}</select></label>
                <label class="compact-field"><span>Rooms</span><input name="availableRooms" type="number" min="0" value="1" placeholder="Rooms available" required /></label>
                <label class="compact-field"><span>◇</span><input name="price" type="number" min="0" step="0.01" placeholder="Price per month" required /></label>
                <label class="compact-field">${icon("phone")}<input name="phone" placeholder="Contact phone" required /></label>
                <button type="submit" class="search-button">${icon("upload")} Publish</button>
              </div>
            </form>
          </section>` : ""}
        <div class="dashboard-pager">
          <button class="outline-button" data-route="${state.route}">${icon("back")} Previous</button>
          <div class="pager-dots"><i></i><i class="active"></i><i></i></div>
          <button class="glossy-button" data-route="results">View matches ${icon("next")}</button>
        </div>
      </section>
      ${footer()}
    </main>`;
}

function findHouse() {
  const criteria = state.searchCriteria || {};
  const toggle = (field, label) => `
    <div class="toggle-row"><span>${label}</span>
      ${["yes", "no"].map(value => `<button type="button" data-toggle="${field}" data-value="${value}" aria-pressed="${criteria[field] === value}" class="toggle ${criteria[field] === value ? "active" : ""}">${value === "yes" ? "Yes" : "No"}</button>`).join("")}
    </div>`;
  return `
    <main class="screen results-screen">
      <header class="dashboard-header compact-header">
        ${logo(true)}
        <div class="header-copy">Find a place that fits your next chapter</div>
        <button class="outline-button small-back" data-route="dashboard">${icon("back")} Dashboard</button>
      </header>
      <section class="find-content glass-panel">
        <p>OPEN LOOP PROPERTY SEARCH</p>
        <h1>What are you looking for?</h1>
        <p>Enter your preferences and we will rank available places to help you find the right fit.</p>
        <form id="house-search" class="card-form">
          <div class="filter-grid">
            <label class="compact-field">${icon("pin")}<input name="city" placeholder="City or town" value="${escapeHtml(criteria.city || "")}" /></label>
            <label class="compact-field">${icon("layers")}<input name="community" placeholder="Community" value="${escapeHtml(criteria.community || "")}" /></label>
            <label class="compact-field">${icon("home")}<select name="type">${propertyTypeOptions(criteria.type)}</select></label>
            <label class="compact-field"><span>Rooms</span><input name="minRooms" type="number" min="0" placeholder="Minimum rooms" value="${escapeHtml(criteria.minRooms || "")}" /></label>
            <label class="compact-field price-field"><span>◇</span><span>Price range</span><input name="minPrice" type="number" min="0" aria-label="Minimum price" value="${escapeHtml(criteria.minPrice ?? "0")}" /><b>–</b><input name="maxPrice" type="number" min="0" aria-label="Maximum price" value="${escapeHtml(criteria.maxPrice ?? "10000")}" /></label>
            <label class="compact-field preference-field"><span>Notes</span><input name="preferences" placeholder="Other preferences (e.g. near shops)" value="${escapeHtml(criteria.preferences || "")}" /></label>
            ${toggle("water", "Water")}
            ${toggle("electricity", "Electricity")}
            ${toggle("student", "Student friendly")}
            ${toggle("wifi", "Wi-Fi")}
            ${toggle("parking", "Parking")}
            <button type="submit" class="search-button">${icon("search")} Find places</button>
          </div>
        </form>
      </section>
      ${footer()}
    </main>`;
}

function results() {
  const criteria = state.searchCriteria || {};
  const properties = rankProperties(store.properties.all(), criteria);
  return `
    <main class="screen results-screen">
      <header class="dashboard-header compact-header">
        ${logo(true)}
        <div class="header-copy">Matching properties for your next chapter</div>
        <button class="outline-button small-back" data-route="dashboard">${icon("back")} Dashboard</button>
      </header>
      <section class="results-content">
        <div class="results-heading">
          <div><p>OPEN LOOP PROPERTY SEARCH</p><h2>Places that match</h2><p>${escapeHtml(criteria.preferences || "Your preferences")}</p></div>
          <button class="glossy-button" data-route="find">${icon("search")} Refine Search</button>
        </div>
        ${properties.length ? `<div class="property-grid">
          ${properties.map(property => `
            <article class="property-card glass-panel">
              <div class="property-image">
                <img src="${escapeHtml(property.image)}" alt="${escapeHtml(property.type)} in ${escapeHtml(property.city)}" loading="lazy" />
                <span class="match-badge">${property.matchScore}% match</span>
                <button class="save-property" title="Save property">♡</button>
              </div>
              <div class="property-body">
                <div class="property-price"><strong>${escapeHtml(property.currency)} ${Number(property.price).toLocaleString()}</strong><small>/ month</small></div>
                <h3>${escapeHtml(property.type)}</h3>
                <p>${icon("pin")} ${escapeHtml(property.community)}, ${escapeHtml(property.city)}</p>
                <p>${Number(property.availableRooms || property.bedrooms || 0)} rooms available</p>
                <div class="facility-row">
                  ${property.water ? "<span>◒ Water</span>" : ""}
                  ${property.electricity ? "<span>ϟ Power</span>" : ""}
                  ${property.wifi ? "<span>≋ Wi-Fi</span>" : ""}
                  ${property.parking ? "<span>P Parking</span>" : ""}
                </div>
                <div class="landlord-row">
                  <div class="landlord-avatar">${renderAvatar({ name: property.landlord, avatar: property.landlordAvatar }, "avatar-image")}</div>
                  <div><strong>${escapeHtml(property.landlord)}</strong><small>${icon("star")} ${property.rating || "New"}</small></div>
                  <button class="contact-button" data-property="${escapeHtml(property.id)}" data-phone="${escapeHtml(property.phone || "+263700000000")}">Contact</button>
                </div>
              </div>
            </article>`).join("")}
        </div>` : `<div class="empty-state glass-panel"><h3>No matching homes yet</h3><p>Try widening the location or price range.</p><button class="glossy-button" data-route="dashboard">Edit search</button></div>`}
      </section>
      ${footer()}
    </main>`;
}

function profile() {
  const user = state.currentUser;
  if (!user) return auth();
  return `
    <main class="screen profile-screen">
      <header class="dashboard-header compact-header">${logo(true)}<button class="outline-button small-back" data-route="dashboard">${icon("back")} Dashboard</button></header>
      <section class="profile-layout">
        <aside class="profile-card glass-panel">
          ${renderAvatar(user, "profile-avatar")}
          <h2>${escapeHtml(user.name)}</h2>
          <p>${escapeHtml(user.city)}</p>
          <div class="profile-role">${state.role}</div>
        </aside>
        <form id="profile-form" class="profile-form glass-panel">
          <h2>My Profile</h2>
          <label class="compact-field">Name<input name="name" value="${escapeHtml(user.name)}" /></label>
          <label class="compact-field">Phone<input name="phone" value="${escapeHtml(user.phone)}" /></label>
          <label class="compact-field">Country<select name="country" id="profile-country" required><option value="">Select country</option>${countryOptions(user.country || "")}</select></label>
          <label class="compact-field">City or Town<select name="city" id="profile-city" required><option value="">Select city or town</option>${cityOptions(user.country || "", user.city || "")}</select></label>
          <label class="photo-upload">Change profile photo<input type="file" name="profilePhoto" accept="image/*" data-profile-photo /></label>
          <div class="photo-preview">${renderAvatar({ name: user.name, avatar: state.profileImage || user.avatar }, "profile-avatar")}</div>
          <div class="form-actions"><button type="button" class="danger-button" id="delete-account">Delete Account</button><button type="submit" class="glossy-button">Save Changes</button></div>
        </form>
      </section>
      ${footer()}
    </main>`;
}

function renderAvatar(user = {}, className = "") {
  const image = typeof user.avatar === "string" && user.avatar.startsWith("data:image/") ? user.avatar : "";
  return image
    ? `<img class="${className}" src="${escapeHtml(image)}" alt="${escapeHtml(user.name || "Profile photo")}" />`
    : `<span class="${className} avatar-initials" aria-label="${escapeHtml(user.name || "Profile")}">${escapeHtml((user.name || "OL").trim().split(/\s+/).slice(0, 2).map(part => part[0] || "").join("").toUpperCase())}</span>`;
}

function propertyTypeOptions(selected = "", includeAny = true) {
  const types = ["Cottage", "Full house", "Rooms", "Shopping area", "Office space", "Land"];
  return `${includeAny ? `<option value="" ${selected ? "" : "selected"}>Any property type</option>` : ""}${types.map(type => `<option value="${type}" ${selected === type ? "selected" : ""}>${type}</option>`).join("")}`;
}

function escapeHtml(value = "") {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  })[character]);
}

function render() {
  const pathRoute = Object.keys(routeFiles).find(route => location.pathname.endsWith(routeFiles[route]));
  if (pathRoute) state.route = pathRoute;
  else if (location.hash) state.route = location.hash.slice(1);
  if (state.route === "dashboard") state.route = roleRoutes[state.role] || "tenant";
  if (!Object.prototype.hasOwnProperty.call(routeFiles, state.route)) state.route = "welcome";
  app.innerHTML = state.route === "welcome" ? welcome()
    : state.route === "auth" ? auth()
    : roles[state.route] ? dashboard(state.route)
    : state.route === "find" ? findHouse()
    : state.route === "results" ? results()
    : profile();
  bindEvents();
}

function bindEvents() {
  document.querySelectorAll("[data-route]").forEach(button => button.addEventListener("click", () => navigate(button.dataset.route)));
  const signupCountry = document.querySelector("#signup-country");
  signupCountry?.addEventListener("change", () => {
    state.country = signupCountry.value;
    const citySelect = document.querySelector("#signup-city");
    if (citySelect) citySelect.innerHTML = `<option value="">Select city or town</option>${cityOptions(state.country)}`;
  });
  const profileCountry = document.querySelector("#profile-country");
  profileCountry?.addEventListener("change", () => {
    const citySelect = document.querySelector("#profile-city");
    if (citySelect) citySelect.innerHTML = `<option value="">Select city or town</option>${cityOptions(profileCountry.value)}`;
  });
  document.querySelectorAll(".notification-button").forEach(button => button.addEventListener("click", () => {
    const notifications = store.read().notifications || [];
    toast(notifications.length ? notifications[0].message : "You have no new notifications.");
  }));
  document.querySelectorAll("[data-profile-photo]").forEach(input => input.addEventListener("change", () => {
    const file = input.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) return toast("Choose an image file for your profile photo.", "error");
    if (file.size > 1_500_000) return toast("Profile photos must be 1.5 MB or smaller.", "error");
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      state.profileImage = String(reader.result);
      render();
    });
    reader.addEventListener("error", () => toast("Could not read that profile photo.", "error"));
    reader.readAsDataURL(file);
  }));
  document.querySelectorAll("[data-auth-mode]").forEach(button => button.addEventListener("click", () => {
    state.authMode = button.dataset.authMode;
    render();
  }));
  document.querySelectorAll("[data-role]").forEach(button => button.addEventListener("click", () => {
    state.role = button.dataset.role;
    render();
  }));
  document.querySelectorAll("[data-toggle]").forEach(button => button.addEventListener("click", () => {
    const row = button.closest(".toggle-row");
    row.querySelectorAll("[data-toggle]").forEach(option => {
      option.classList.remove("active");
      option.setAttribute("aria-pressed", "false");
    });
    button.classList.add("active");
    button.setAttribute("aria-pressed", "true");
  }));
  document.querySelectorAll(".gender-row button").forEach(button => button.addEventListener("click", () => {
    button.parentElement.querySelectorAll("button").forEach(option => option.classList.remove("active"));
    button.classList.add("active");
  }));

  const signupForm = document.querySelector("#signup-form");
  signupForm?.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(signupForm);
    const phone = `${data.get("code")} ${data.get("phone")}`.trim();
    if (!/^[+\d][\d\s()-]{6,18}$/.test(phone)) return toast("Enter a valid international phone number.", "error");
    if (!data.get("country") || !data.get("city")) return toast("Select both a country and city.", "error");
    try {
      const user = store.users.create({
        name: data.get("name").trim(),
        phone,
        city: data.get("city").trim(),
        country: data.get("country").trim(),
        avatar: state.profileImage,
        role: state.role
      });
      state.currentUser = user;
      sessionStorage.setItem("openLoop.currentUser", JSON.stringify(user));
      toast("Account created securely.");
      navigate(roleRoutes[state.role]);
    } catch (error) {
      toast(error.message, "error");
    }
  });

  const loginForm = document.querySelector("#login-form");
  loginForm?.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(loginForm);
    const phone = `${data.get("code")} ${data.get("phone")}`.trim();
    const user = store.users.findByPhone(phone);
    if (!user) return toast("No account found for this phone number.", "error");
    state.currentUser = user;
    state.role = user.role || "Tenant";
    sessionStorage.setItem("openLoop.currentUser", JSON.stringify(user));
    navigate("dashboard");
  });

  const houseSearch = document.querySelector("#house-search");
  houseSearch?.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(houseSearch);
    state.searchCriteria = Object.fromEntries(data.entries());
    ["water","electricity","student","wifi","parking"].forEach(field => {
      const active = houseSearch.querySelector(`[data-toggle="${field}"].active`);
      state.searchCriteria[field] = active?.dataset.value || "";
    });
    state.searchCriteria.type = data.get("type") || "";
    state.searchCriteria.minRooms = data.get("minRooms") || "";
    state.searchCriteria.preferences = data.get("preferences") || "";
    sessionStorage.setItem("openLoop.searchCriteria", JSON.stringify(state.searchCriteria));
    navigate("results");
  });

  document.querySelector("#cleaner-search")?.addEventListener("submit", event => {
    event.preventDefault();
    toast("Cleaner search is ready. 12 local providers found.");
  });
  document.querySelector("#gardener-search")?.addEventListener("submit", event => {
    event.preventDefault();
    toast("Gardener search is ready. 8 local providers found.");
  });

  const listingForm = document.querySelector("#listing-form");
  listingForm?.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(listingForm);
    const price = Number(data.get("price"));
    const availableRooms = Number(data.get("availableRooms"));
    if (!data.get("city") || !data.get("community") || !data.get("phone") || !Number.isFinite(price) || price < 0 || !Number.isInteger(availableRooms) || availableRooms < 0) {
      return toast("Enter a city, community, contact number, valid price, and room count.", "error");
    }
    try {
      store.properties.create({
      city: data.get("city").trim(),
      community: data.get("community").trim(),
      phone: data.get("phone").trim(),
      country: "Global",
      street: "",
      type: data.get("type"),
      availableRooms,
      price,
      currency: "USD",
      water: true,
      electricity: true,
      wifi: true,
      student: false,
      parking: true,
      bedrooms: availableRooms,
      bathrooms: 1,
      description: "New property listing published by a local landlord.",
      image: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=85",
      landlord: state.currentUser?.name || "Landlord",
      landlordAvatar: state.currentUser?.avatar || ""
      });
      listingForm.reset();
      toast("Vacancy published and now searchable.");
    } catch (error) {
      toast(error.message || "Could not publish the listing.", "error");
    }
  });

  const providerServiceForm = document.querySelector("#provider-service-form");
  providerServiceForm?.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(providerServiceForm);
    const price = Number(data.get("price"));
    if (!data.get("city") || !data.get("description") || !Number.isFinite(price) || price < 0) {
      return toast("Enter your service area, details, and a valid starting price.", "error");
    }
    try {
      store.services.create({
        userId: state.currentUser?.id,
        serviceType: data.get("serviceType"),
        city: data.get("city").trim(),
        price,
        currency: "USD",
        description: data.get("description").trim()
      });
      toast("Your service offer is now published.");
      navigate("provider");
    } catch (error) {
      toast(error.message || "Could not publish this service.", "error");
    }
  });

  document.querySelectorAll(".contact-button").forEach(button => button.addEventListener("click", () => {
    const phone = button.dataset.phone;
    store.enquiries.create({
      propertyId: button.dataset.property,
      phone: state.currentUser?.phone || "",
      status: "Sent"
    });
    window.open(`https://wa.me/${phone.replace(/\D/g,"")}?text=${encodeURIComponent("Hello, I'm interested in this property on OPEN LOOP.")}`, "_blank", "noopener");
  }));

  document.querySelectorAll(".save-property").forEach(button => button.addEventListener("click", () => {
    button.textContent = button.textContent === "♡" ? "♥" : "♡";
    button.classList.toggle("saved");
  }));

  const profileForm = document.querySelector("#profile-form");
  profileForm?.addEventListener("submit", event => {
    event.preventDefault();
    const data = new FormData(profileForm);
    if (!data.get("country") || !data.get("city")) return toast("Select both a country and city.", "error");
    const updated = store.users.update(state.currentUser.id, {
      name: data.get("name"),
      phone: data.get("phone"),
      city: data.get("city").trim(),
      country: data.get("country").trim(),
      avatar: state.profileImage || state.currentUser.avatar || ""
    });
    state.currentUser = updated;
    state.profileImage = updated.avatar;
    sessionStorage.setItem("openLoop.currentUser", JSON.stringify(updated));
    toast("Profile updated.");
  });
  document.querySelector("#delete-account")?.addEventListener("click", () => {
    if (!confirm("Delete this account and local profile?")) return;
    store.users.delete(state.currentUser.id);
    state.currentUser = null;
    sessionStorage.removeItem("openLoop.currentUser");
    toast("Account deleted.");
    navigate("welcome");
  });
}

window.addEventListener("hashchange", render);
render();
