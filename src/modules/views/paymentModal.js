import { PAID_ACTIONS } from "../../config/constants.js";
import { escapeHtml } from "../../core/security.js";
import { store } from "../../services/database/store.js";
import { evaluateActionAccess, initiatePayment } from "../../services/payments/paymentService.js";
import { closeModal, formatMoney, icon, openModal, showToast } from "../ui.js";

export function triggerContactLandlordFlow({ property, user, navigate }) {
  if (!property) return;

  const access = evaluateActionAccess({
    actionType: PAID_ACTIONS.CONTACT_LANDLORD,
    resourceId: property.id,
    user
  });

  if (access.allowed) {
    // Log enquiry record for landlord inbox & analytics.
    store.enquiries.create({
      type: "property",
      propertyId: property.id,
      recipientUserId: property.landlordId || null,
      senderUserId: user?.id || null,
      senderName: user?.name || "Guest visitor",
      senderPhone: user?.phone || "",
      message: `Requested contact for ${property.type} in ${property.community}, ${property.city}.`,
      accessGrantId: access.grant?.id || null,
      status: "Sent"
    });

    if (!property.phone) {
      openModal("Landlord Contact (Demo Seed Listing)", `
        <div class="notice notice--gold">
          ${icon("shield", 18)}
          <span><strong>Access Granted (${escapeHtml(formatMoney(0, access.currency))}):</strong> Contact access is unlocked under the current free V1 configuration.</span>
        </div>
        <p>This listing (<strong>${escapeHtml(property.id)}</strong>) is a seeded demonstration property with no live landlord phone number attached. Create a real listing from a Landlord account to test live WhatsApp contact handoff.</p>
        <div class="btn-row">
          <button type="button" class="outline-button" data-modal-close>Close</button>
          <button type="button" class="glossy-button" data-go-support="${escapeHtml(property.id)}">${icon("support", 16)} Ask Support</button>
        </div>
      `);
      document.querySelector("[data-go-support]")?.addEventListener("click", () => {
        closeModal();
        navigate("support");
      });
      return;
    }

    const digits = property.phone.replace(/\D/g, "");
    const message = encodeURIComponent(`Hello ${property.landlord || ""}, I am interested in your ${property.type} (${property.id}) in ${property.community}, ${property.city} listed on OPEN LOOP.`);

    openModal("Landlord Contact Unlocked", `
      <div class="notice notice--success">
        ${icon("check", 18)}
        <span>${access.mode === "ALREADY_UNLOCKED" ? "Previously unlocked with your verified access grant." : "Free V1 access granted immediately (USD 0.00)."}</span>
      </div>
      <dl class="kv-grid">
        <div><dt>Property</dt><dd>${escapeHtml(property.type)} (${escapeHtml(property.id)})</dd></div>
        <div><dt>Location</dt><dd>${escapeHtml(property.community)}, ${escapeHtml(property.city)}</dd></div>
        <div><dt>Landlord</dt><dd>${escapeHtml(property.landlord || "Landlord")}</dd></div>
        <div><dt>Authorised Phone</dt><dd>${escapeHtml(property.phone)}</dd></div>
      </dl>
      <div class="btn-row">
        <a class="glossy-button" href="https://wa.me/${escapeHtml(digits)}?text=${message}" target="_blank" rel="noopener noreferrer">${icon("phone", 16)} Open WhatsApp</a>
        <a class="outline-button" href="tel:${escapeHtml(property.phone)}">Call Directly</a>
      </div>
    `);
    return;
  }

  if (access.mode === "AUTH_REQUIRED") {
    openModal("Sign In to Contact Landlord", `
      <p>A contact-access fee of <strong>${escapeHtml(formatMoney(access.amount, access.currency))}</strong> currently applies. Please sign in or create a free account so your verified access grant is tied to your account.</p>
      <div class="btn-row">
        <button type="button" class="outline-button" data-modal-close>Cancel</button>
        <button type="button" class="glossy-button" id="modal-go-auth">${icon("lock", 16)} Sign In / Register</button>
      </div>
    `);
    document.querySelector("#modal-go-auth")?.addEventListener("click", () => {
      closeModal();
      navigate("auth");
    });
    return;
  }

  // PAYMENT_REQUIRED modal — NEVER trusts frontend success; waits for backend/admin verification.
  const bankHtml = access.bankInstructions?.length
    ? access.bankInstructions.map(b => `
      <div class="bank-card">
        <strong>${escapeHtml(b.label || b.bankName)}</strong><br />
        <span>Bank: ${escapeHtml(b.bankName)} (${escapeHtml(b.currency || "USD")})</span><br />
        <span>Account Holder: ${escapeHtml(b.accountHolder)}</span><br />
        <span>Account Number: ${escapeHtml(b.accountNumber)}</span><br />
        ${b.swiftBic ? `<span>SWIFT/BIC: ${escapeHtml(b.swiftBic)}</span><br />` : ""}
        ${b.branchInfo ? `<span>Branch: ${escapeHtml(b.branchInfo)}</span><br />` : ""}
        ${b.transferInstructions ? `<small class="text-muted">${escapeHtml(b.transferInstructions)}</small>` : ""}
      </div>`).join("")
    : `<p class="text-muted">No company bank transfer instructions have been configured by an administrator yet.</p>`;

  openModal("Unlock Landlord Contact", `
    <div class="notice notice--gold">
      ${icon("card", 18)}
      <span>Contact-access fee: <strong>${escapeHtml(formatMoney(access.amount, access.currency))}</strong> for <strong>${escapeHtml(property.type)} (${escapeHtml(property.id)})</strong>. Landlord contact details remain locked until payment is verified server-side.</span>
    </div>
    <p class="text-muted">Idempotency reference active to protect against duplicate transactions.</p>
    <div class="glass-panel panel-pad">
      <h4 class="mt-0">${icon("card", 16)} Option 1: PayPal (${escapeHtml(access.paypalMode)})</h4>
      <p class="text-muted">${access.paypalConfigured
        ? "PayPal server-side order creation is configured. Click below to start checkout."
        : "PayPal is prepared for server-side verification once merchant credentials and the Google Apps Script backend are deployed. No real charge will occur in local mode."}</p>
      <button type="button" class="glossy-button btn-sm" id="pay-paypal-btn">${icon("lock", 15)} ${access.paypalConfigured ? "Continue with PayPal" : "Record Pending PayPal Attempt"}</button>
    </div>
    <div class="glass-panel panel-pad">
      <h4 class="mt-0">${icon("bank", 16)} Option 2: Approved Bank Transfer</h4>
      <div class="list-compact">${bankHtml}</div>
      ${access.bankInstructions?.length ? `<button type="button" class="outline-button btn-sm" id="pay-bank-btn" style="margin-top:10px">Generate Bank Transfer Reference</button>` : ""}
    </div>
    <div class="btn-row">
      <button type="button" class="outline-button btn-sm" id="pay-alt-support">${icon("support", 15)} Cannot use PayPal / Request another method</button>
    </div>
  `, { size: "lg" });

  document.querySelector("#pay-paypal-btn")?.addEventListener("click", async () => {
    try {
      const result = await initiatePayment({
        user,
        actionType: PAID_ACTIONS.CONTACT_LANDLORD,
        resourceId: property.id,
        provider: "paypal",
        idempotencyKey: access.idempotencyKey
      });
      if (result.approvalUrl) {
        window.open(result.approvalUrl, "_blank", "noopener,noreferrer");
      }
      showToast(result.message, result.backendVerified ? "success" : "warning");
      closeModal();
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  document.querySelector("#pay-bank-btn")?.addEventListener("click", async () => {
    try {
      const result = await initiatePayment({
        user,
        actionType: PAID_ACTIONS.CONTACT_LANDLORD,
        resourceId: property.id,
        provider: "bank_transfer",
        idempotencyKey: `${access.idempotencyKey}:bank`
      });
      showToast(result.message, "warning");
      closeModal();
    } catch (error) {
      showToast(error.message, "error");
    }
  });

  document.querySelector("#pay-alt-support")?.addEventListener("click", () => {
    closeModal();
    navigate("support");
  });
}
