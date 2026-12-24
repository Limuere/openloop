import {
  PAID_ACTIONS,
  PAYMENT_STATUS,
  REFUND_STATUS
} from "../../config/constants.js";
import { generateIdempotencyKey } from "../../core/id.js";
import { store } from "../database/store.js";

/**
 * Retrieves the live price for a configurable paid action from platform config.
 * Never hardcode contact-landlord or service fees in view components.
 */
export function getActionPrice(actionType = PAID_ACTIONS.CONTACT_LANDLORD) {
  const cfg = store.config.get();
  const currency = cfg.contactLandlordCurrency || "USD";
  if (actionType === PAID_ACTIONS.CONTACT_LANDLORD) {
    return { amount: Number(cfg.contactLandlordPrice ?? 0), currency };
  }
  if (actionType === PAID_ACTIONS.FEATURED_LISTING) {
    return { amount: Number(cfg.featuredListingPrice ?? 0), currency };
  }
  if (actionType === PAID_ACTIONS.SERVICE_BOOST) {
    return { amount: Number(cfg.serviceBoostPrice ?? 0), currency };
  }
  return { amount: 0, currency };
}

/**
 * Core reusable access-gate evaluation for Contact Landlord and future paid actions.
 *
 * Flow:
 * 1. Check current configurable price in platform config.
 * 2. If price === 0 -> grant access immediately (logged as FREE_GRANTED).
 * 3. If user already has a verified grant -> unlock immediately.
 * 4. Otherwise -> return PAYMENT_REQUIRED with payment options (PayPal prep +
 *    configured banking instructions + alternative method support link).
 */
export function evaluateActionAccess({ actionType = PAID_ACTIONS.CONTACT_LANDLORD, resourceId, user }) {
  const pricing = getActionPrice(actionType);
  const cfg = store.config.get();

  // If price is zero, grant access immediately (no login required to view/contact in free V1,
  // though logged-in users get persistent grant history).
  if (pricing.amount <= 0) {
    let grant = null;
    if (user?.id) {
      grant = store.payments.hasAccessGrant(user.id, actionType, resourceId);
      if (!grant) {
        grant = store.payments.create({
          idempotencyKey: `FREE:${actionType}:${resourceId}:${user.id}`,
          userId: user.id,
          actionType,
          resourceId,
          amount: 0,
          currency: pricing.currency,
          provider: "free_tier",
          status: PAYMENT_STATUS.FREE_GRANTED,
          verifiedServerSide: true,
          accessGranted: true,
          notes: "Granted automatically under USD 0.00 free configuration.",
          verifiedAt: new Date().toISOString()
        });
      }
    }
    return {
      allowed: true,
      mode: "FREE",
      amount: 0,
      currency: pricing.currency,
      grant
    };
  }

  // Paid access requires an authenticated user.
  if (!user?.id) {
    return {
      allowed: false,
      mode: "AUTH_REQUIRED",
      amount: pricing.amount,
      currency: pricing.currency,
      message: "Sign in to continue to payment and unlock contact details."
    };
  }

  const existingGrant = store.payments.hasAccessGrant(user.id, actionType, resourceId);
  if (existingGrant) {
    return {
      allowed: true,
      mode: "ALREADY_UNLOCKED",
      amount: pricing.amount,
      currency: pricing.currency,
      grant: existingGrant
    };
  }

  return {
    allowed: false,
    mode: "PAYMENT_REQUIRED",
    amount: pricing.amount,
    currency: pricing.currency,
    idempotencyKey: generateIdempotencyKey(actionType, resourceId, user.id),
    paypalConfigured: Boolean(cfg.paymentsEnabled && cfg.paypal?.clientIdConfigured && store.backendAdapter.isConfigured()),
    paypalMode: cfg.paypal?.mode || "sandbox",
    bankInstructions: store.banking.active(),
    gateways: cfg.internationalGateways || []
  };
}

/**
 * Initiates a payment record for an action (PayPal or manual bank transfer).
 * IMPORTANT: NEVER grants access based on frontend success alone.
 * Server-side verification via Google Apps Script + PayPal API/Webhook is required.
 */
export async function initiatePayment({
  user,
  actionType = PAID_ACTIONS.CONTACT_LANDLORD,
  resourceId,
  provider = "paypal",
  idempotencyKey,
  notes = ""
}) {
  if (!user?.id) throw new Error("You must be signed in to initiate a payment.");

  const pricing = getActionPrice(actionType);
  if (pricing.amount <= 0) {
    return evaluateActionAccess({ actionType, resourceId, user });
  }

  const key = idempotencyKey || generateIdempotencyKey(actionType, resourceId, user.id);
  const existing = store.payments.findByIdempotencyKey(key);
  if (existing) {
    return {
      payment: existing,
      backendVerified: existing.verifiedServerSide,
      message: "An existing transaction was found for this request (duplicate prevented)."
    };
  }

  // If Google Apps Script backend + PayPal are configured, delegate order creation server-side.
  if (provider === "paypal" && store.backendAdapter.isConfigured()) {
    const order = await store.backendAdapter.createPayPalOrder({
      actionType,
      resourceId,
      amount: pricing.amount,
      currency: pricing.currency,
      idempotencyKey: key
    });
    const payment = store.payments.create({
      idempotencyKey: key,
      userId: user.id,
      actionType,
      resourceId,
      amount: pricing.amount,
      currency: pricing.currency,
      provider: "paypal",
      providerOrderId: order?.orderId || "",
      status: PAYMENT_STATUS.PENDING,
      verifiedServerSide: false,
      accessGranted: false,
      notes: notes || "PayPal order created server-side."
    });
    return {
      payment,
      approvalUrl: order?.approvalUrl || "",
      backendVerified: false,
      message: "PayPal order created. Complete approval to trigger server-side capture and verification."
    };
  }

  // Unconfigured backend / manual bank transfer preparation: record pending transaction only.
  const payment = store.payments.create({
    idempotencyKey: key,
    userId: user.id,
    actionType,
    resourceId,
    amount: pricing.amount,
    currency: pricing.currency,
    provider,
    status: PAYMENT_STATUS.PENDING_BACKEND_VERIFICATION,
    verifiedServerSide: false,
    accessGranted: false,
    notes: notes || (provider === "paypal"
      ? "PayPal awaiting merchant credentials & Google Apps Script backend verification."
      : "Bank transfer initiated — awaiting administrator verification.")
  });

  store.notifications.push({
    userId: user.id,
    category: "payment",
    title: `Payment pending (${payment.transactionRef})`,
    message: provider === "paypal"
      ? "Live PayPal verification is not yet connected. Contact access stays locked until verified server-side."
      : `Reference ${payment.transactionRef} created. Submit proof via Support for administrator verification.`,
    linkRoute: "support"
  });

  store.auditLogs.log({
    actor: user,
    action: "PAYMENT_INITIATED",
    targetType: "Payment",
    targetId: payment.id,
    summary: `Initiated ${provider} payment ${payment.transactionRef} for ${pricing.currency} ${pricing.amount.toFixed(2)} (${actionType}).`
  });

  return {
    payment,
    backendVerified: false,
    message: provider === "paypal"
      ? "PayPal server credentials are not configured yet. Transaction recorded as Pending Backend Verification; contact remains locked."
      : `Bank transfer reference ${payment.transactionRef} recorded. Access unlocks once an authorised administrator verifies receipt.`
  };
}

/**
 * Only an authorised Finance/Super Administrator (or server webhook) may mark a
 * manual bank transfer as verified and unlock access.
 */
export function adminVerifyManualPayment({ actor, paymentId, notes = "" }) {
  const payment = store.payments.findById(paymentId);
  if (!payment) throw new Error("Payment not found.");
  if (payment.status === PAYMENT_STATUS.VERIFIED) {
    return payment;
  }
  const updated = store.payments.update(paymentId, {
    status: PAYMENT_STATUS.VERIFIED,
    verifiedServerSide: false,
    verifiedByAdminId: actor?.id || null,
    accessGranted: true,
    verifiedAt: new Date().toISOString(),
    notes: notes || payment.notes
  });
  store.notifications.push({
    userId: payment.userId,
    category: "payment",
    title: `Payment verified (${payment.transactionRef})`,
    message: `Your payment of ${payment.currency} ${Number(payment.amount).toFixed(2)} has been verified. Access unlocked.`,
    linkRoute: "results"
  });
  store.auditLogs.log({
    actor,
    action: "PAYMENT_VERIFIED_MANUAL",
    targetType: "Payment",
    targetId: payment.id,
    summary: `Verified payment ${payment.transactionRef} (${payment.currency} ${Number(payment.amount).toFixed(2)}).`
  });
  return updated;
}

export function requestRefund({ user, paymentId, reason }) {
  const payment = store.payments.findById(paymentId);
  if (!payment) throw new Error("Transaction not found.");
  if (Number(payment.amount) <= 0) throw new Error("Free access grants cannot be refunded.");
  const cleanReason = String(reason ?? "").trim();
  if (cleanReason.length < 5) throw new Error("Provide a brief reason for the refund request.");

  const refund = store.refunds.create({
    paymentId: payment.id,
    transactionRef: payment.transactionRef,
    userId: user.id,
    amount: payment.amount,
    currency: payment.currency,
    reason: cleanReason,
    status: REFUND_STATUS.REQUESTED
  });

  store.payments.update(payment.id, { status: PAYMENT_STATUS.REFUND_REQUESTED });
  store.auditLogs.log({
    actor: user,
    action: "REFUND_REQUESTED",
    targetType: "Refund",
    targetId: refund.id,
    summary: `Refund requested for ${payment.transactionRef} (${payment.currency} ${payment.amount}).`
  });
  return refund;
}
