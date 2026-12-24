/**
 * Google Apps Script + Google Sheets + Google Drive adapter blueprint.
 *
 * This adapter is NOT active until a deployed Google Apps Script Web App URL
 * is configured by the platform owner. It defines the exact async contract
 * that the frontend services call so migrating off localStorage does not
 * require rewriting UI or business logic.
 *
 * Security notes:
 * - Never embed API secrets, PayPal client secrets, or admin passwords here.
 * - All token verification, RBAC checks, PayPal captures, and Drive uploads
 *   must run inside Google Apps Script using PropertiesService.
 */
export function createGoogleAppsScriptAdapter(getConfig) {
  function getEndpoint() {
    const cfg = typeof getConfig === "function" ? getConfig() : {};
    return String(cfg?.googleAppsScriptUrl || "").trim();
  }

  function isConfigured() {
    const url = getEndpoint();
    return Boolean(url && /^https:\/\/script\.google\.com\/macros\/s\//.test(url));
  }

  async function request(action, payload = {}, sessionToken = "") {
    if (!isConfigured()) {
      const err = new Error(
        "Google Apps Script backend is not configured yet. Configure the deployed Web App URL in Super Admin settings."
      );
      err.code = "BACKEND_NOT_CONFIGURED";
      throw err;
    }

    const endpoint = getEndpoint();
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify({
        action,
        payload,
        sessionToken,
        requestedAt: new Date().toISOString()
      })
    });

    if (!response.ok) {
      throw new Error(`Backend request failed with HTTP ${response.status}.`);
    }
    const data = await response.json();
    if (!data?.ok) {
      const err = new Error(data?.error || "Backend returned an error.");
      err.code = data?.code || "BACKEND_ERROR";
      throw err;
    }
    return data.result;
  }

  return {
    mode: "google_apps_script",
    isConfigured,
    getEndpoint,
    request,

    // Auth endpoints
    register: payload => request("auth.register", payload),
    login: payload => request("auth.login", payload),
    logout: token => request("auth.logout", {}, token),
    verifyEmail: payload => request("auth.verifyEmail", payload),
    requestPasswordReset: payload => request("auth.requestPasswordReset", payload),

    // Marketplace endpoints
    listProperties: (filters, token) => request("properties.list", filters, token),
    createProperty: (data, token) => request("properties.create", data, token),
    updateProperty: (id, patch, token) => request("properties.update", { id, patch }, token),
    deleteProperty: (id, token) => request("properties.delete", { id }, token),
    uploadDriveImage: (fileMeta, token) => request("drive.uploadImage", fileMeta, token),

    // Contact-landlord payment verification endpoints (PayPal & future gateways)
    checkContactAccess: (propertyId, token) => request("payments.checkContactAccess", { propertyId }, token),
    createPayPalOrder: (orderPayload, token) => request("payments.paypal.createOrder", orderPayload, token),
    capturePayPalOrder: (capturePayload, token) => request("payments.paypal.captureOrder", capturePayload, token),
    initiateRefund: (refundPayload, token) => request("payments.paypal.refund", refundPayload, token),

    // Support & Admin endpoints
    submitTicket: (ticket, token) => request("support.createTicket", ticket, token),
    adminFetchOverview: token => request("admin.overview", {}, token),
    adminFetchAuditLogs: (filters, token) => request("admin.auditLogs", filters, token)
  };
}
