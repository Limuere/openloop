import { footer, icon } from "../ui.js";
import { ROLE_ROUTES } from "../../config/constants.js";

export function renderWelcome({ user }) {
  const targetRoute = user ? (ROLE_ROUTES[user.role] || "tenant") : "auth";
  return `
    <main class="screen welcome-screen">
      <div class="phone-shell welcome-shell">
        <section class="welcome-hero">
          <p>Welcome to</p>
          <h1><span></span> OPEN LOOP <span></span></h1>
          <p class="welcome-tagline">A global property and home-services marketplace connecting tenants, landlords, and service providers directly.</p>
        </section>
        <button type="button" class="glossy-button proceed" data-route="${targetRoute}">
          ${user ? "Go to Dashboard" : "Proceed"} ${icon("next", 22)}
        </button>
        <div class="welcome-quick-links">
          <button type="button" class="outline-button btn-sm" data-route="find">${icon("search", 15)} Browse Properties</button>
          <button type="button" class="outline-button btn-sm" data-route="services">${icon("wrench", 15)} Home Services</button>
          <button type="button" class="outline-button btn-sm" data-route="support">${icon("support", 15)} Support Centre</button>
        </div>
        ${footer()}
      </div>
    </main>`;
}
