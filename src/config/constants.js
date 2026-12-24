export const ROLES = Object.freeze({
  TENANT: "Tenant",
  LANDLORD: "Landlord",
  SERVICE_PROVIDER: "Service Provider",
  ADMIN: "Administrator",
  SUPER_ADMIN: "Super Administrator"
});

// Public self-registration is strictly restricted to non-administrative roles.
export const PUBLIC_ROLES = Object.freeze([
  ROLES.TENANT,
  ROLES.LANDLORD,
  ROLES.SERVICE_PROVIDER
]);

export const ADMIN_ROLES = Object.freeze([
  ROLES.ADMIN,
  ROLES.SUPER_ADMIN
]);

export const ACCOUNT_STATUS = Object.freeze({
  ACTIVE: "Active",
  SUSPENDED: "Suspended",
  PENDING_VERIFICATION: "Pending Verification",
  DELETED: "Deleted"
});

export const PERMISSIONS = Object.freeze({
  OVERVIEW_VIEW: "overview:view",
  USERS_VIEW: "users:view",
  USERS_MANAGE: "users:manage",
  USERS_RESET_PASSWORD: "users:reset_password",
  LISTINGS_VIEW: "listings:view",
  LISTINGS_MODERATE: "listings:moderate",
  FINANCE_VIEW: "finance:view",
  FINANCE_MANAGE: "finance:manage",
  FINANCE_REFUNDS: "finance:refunds",
  FINANCE_CONFIG: "finance:config",
  BANKING_VIEW: "banking:view",
  BANKING_MANAGE: "banking:manage",
  SUPPORT_VIEW: "support:view",
  SUPPORT_MANAGE: "support:manage",
  INTELLIGENCE_VIEW: "intelligence:view",
  REPORTS_INVESTIGATE: "reports:investigate",
  ADMINS_MANAGE: "admins:manage",
  DEPARTMENTS_MANAGE: "departments:manage",
  AUDIT_VIEW: "audit:view"
});

export const ALL_PERMISSIONS = Object.freeze(Object.values(PERMISSIONS));

export const DEFAULT_DEPARTMENTS = Object.freeze([
  {
    id: "DEPT-OPS",
    name: "Operations & Trust",
    description: "User verification, listing moderation, and fraud investigations.",
    defaultPermissions: [
      PERMISSIONS.OVERVIEW_VIEW,
      PERMISSIONS.USERS_VIEW,
      PERMISSIONS.USERS_MANAGE,
      PERMISSIONS.LISTINGS_VIEW,
      PERMISSIONS.LISTINGS_MODERATE,
      PERMISSIONS.INTELLIGENCE_VIEW,
      PERMISSIONS.REPORTS_INVESTIGATE,
      PERMISSIONS.AUDIT_VIEW
    ]
  },
  {
    id: "DEPT-FIN",
    name: "Finance & Payments",
    description: "Transactions, refunds, disputes, subscriptions, and banking instructions.",
    defaultPermissions: [
      PERMISSIONS.OVERVIEW_VIEW,
      PERMISSIONS.FINANCE_VIEW,
      PERMISSIONS.FINANCE_MANAGE,
      PERMISSIONS.FINANCE_REFUNDS,
      PERMISSIONS.BANKING_VIEW,
      PERMISSIONS.AUDIT_VIEW
    ]
  },
  {
    id: "DEPT-SUP",
    name: "Customer Support",
    description: "Customer enquiries, payment-method requests, and ticket resolution.",
    defaultPermissions: [
      PERMISSIONS.OVERVIEW_VIEW,
      PERMISSIONS.USERS_VIEW,
      PERMISSIONS.USERS_RESET_PASSWORD,
      PERMISSIONS.SUPPORT_VIEW,
      PERMISSIONS.SUPPORT_MANAGE,
      PERMISSIONS.LISTINGS_VIEW
    ]
  },
  {
    id: "DEPT-TECH",
    name: "Platform Administration",
    description: "Full operational visibility excluding Super Admin-only overrides.",
    defaultPermissions: [
      PERMISSIONS.OVERVIEW_VIEW,
      PERMISSIONS.USERS_VIEW,
      PERMISSIONS.USERS_MANAGE,
      PERMISSIONS.USERS_RESET_PASSWORD,
      PERMISSIONS.LISTINGS_VIEW,
      PERMISSIONS.LISTINGS_MODERATE,
      PERMISSIONS.SUPPORT_VIEW,
      PERMISSIONS.SUPPORT_MANAGE,
      PERMISSIONS.INTELLIGENCE_VIEW,
      PERMISSIONS.REPORTS_INVESTIGATE,
      PERMISSIONS.AUDIT_VIEW
    ]
  }
]);

export const PROPERTY_TYPES = Object.freeze([
  "Cottage",
  "Full house",
  "Rooms",
  "Shopping area",
  "Office space",
  "Land"
]);

export const PROPERTY_STATUS = Object.freeze({
  ACTIVE: "Active",
  PAUSED: "Paused",
  OCCUPIED: "Occupied",
  UNDER_REVIEW: "Under Review",
  REMOVED: "Removed"
});

export const FACILITY_KEYS = Object.freeze([
  { key: "water", label: "Water" },
  { key: "electricity", label: "Electricity" },
  { key: "wifi", label: "Wi-Fi" },
  { key: "student", label: "Student friendly" },
  { key: "parking", label: "Parking" }
]);

export const SERVICE_CATEGORIES = Object.freeze([
  { id: "Transport", label: "Transport / Moving", description: "Household moving, furniture, and property transport." },
  { id: "Courier", label: "Courier / Delivery", description: "Parcels, documents, and local courier delivery." },
  { id: "Cleaning", label: "Cleaning", description: "Part-time cleaning, washing, ironing, and babysitting." },
  { id: "Gardening", label: "Gardening", description: "Lawn cutting, compound cleaning, and yard maintenance." }
]);

export const CLEANER_SUB_SERVICES = Object.freeze([
  "Cleaning",
  "Washing",
  "Ironing",
  "Deep cleaning",
  "Babysitting"
]);

export const GARDENER_SUB_SERVICES = Object.freeze([
  "Lawn cutting",
  "Compound cleaning",
  "Yard cleaning",
  "Hedge trimming",
  "Waste removal"
]);

export const CURRENCIES = Object.freeze([
  { code: "USD", symbol: "$", name: "US Dollar" },
  { code: "ZAR", symbol: "R", name: "South African Rand" },
  { code: "GBP", symbol: "£", name: "British Pound" },
  { code: "EUR", symbol: "€", name: "Euro" },
  { code: "KES", symbol: "KSh", name: "Kenyan Shilling" },
  { code: "BWP", symbol: "P", name: "Botswana Pula" },
  { code: "ZMW", symbol: "ZK", name: "Zambian Kwacha" },
  { code: "NAD", symbol: "N$", name: "Namibian Dollar" },
  { code: "NGN", symbol: "₦", name: "Nigerian Naira" },
  { code: "GHS", symbol: "₵", name: "Ghanaian Cedi" },
  { code: "CAD", symbol: "C$", name: "Canadian Dollar" },
  { code: "AUD", symbol: "A$", name: "Australian Dollar" },
  { code: "INR", symbol: "₹", name: "Indian Rupee" },
  { code: "AED", symbol: "AED", name: "UAE Dirham" }
]);

export const SUPPORT_CATEGORIES = Object.freeze([
  "I cannot make a payment",
  "I want to use a different bank",
  "I cannot use PayPal",
  "I need another payment method",
  "I cannot contact a landlord",
  "I want to report a fraudulent property",
  "I want to change my account information",
  "I need technical assistance",
  "I want to request a refund",
  "I have a general enquiry"
]);

export const TICKET_STATUS = Object.freeze({
  OPEN: "Open",
  UNDER_REVIEW: "Under Review",
  AWAITING_CUSTOMER: "Awaiting Customer",
  RESOLVED: "Resolved",
  CLOSED: "Closed"
});

export const TICKET_PRIORITIES = Object.freeze([
  "Low",
  "Normal",
  "High",
  "Urgent"
]);

export const PAYMENT_STATUS = Object.freeze({
  FREE_GRANTED: "Free Granted",
  PENDING: "Pending",
  PENDING_BACKEND_VERIFICATION: "Pending Backend Verification",
  VERIFIED: "Verified",
  FAILED: "Failed",
  REFUND_REQUESTED: "Refund Requested",
  REFUNDED: "Refunded",
  DISPUTED: "Disputed"
});

export const REFUND_STATUS = Object.freeze({
  REQUESTED: "Requested",
  UNDER_REVIEW: "Under Review",
  APPROVED: "Approved",
  PROCESSED: "Processed",
  REJECTED: "Rejected"
});

export const PAID_ACTIONS = Object.freeze({
  CONTACT_LANDLORD: "CONTACT_LANDLORD",
  FEATURED_LISTING: "FEATURED_LISTING",
  SERVICE_BOOST: "SERVICE_BOOST",
  SUBSCRIPTION: "SUBSCRIPTION"
});

export const DEFAULT_PLATFORM_CONFIG = Object.freeze({
  contactLandlordPrice: 0.0,
  contactLandlordCurrency: "USD",
  featuredListingPrice: 0.0,
  serviceBoostPrice: 0.0,
  paymentsEnabled: false,
  activeProvider: "paypal",
  paypal: {
    mode: "sandbox",
    merchantEmail: "",
    clientIdConfigured: false,
    webhookConfigured: false
  },
  internationalGateways: [
    { id: "paypal", name: "PayPal", enabled: false, status: "Prepared (awaiting server credentials)" },
    { id: "bank_transfer", name: "Approved Bank Transfer", enabled: true, status: "Manual verification via Support / Admin" },
    { id: "card_gateway", name: "International Card Gateway (Future)", enabled: false, status: "Not configured" },
    { id: "mobile_money", name: "Regional Mobile Money (Future)", enabled: false, status: "Not configured" }
  ],
  backendMode: "local_demo",
  googleAppsScriptUrl: "",
  updatedAt: "2026-12-24T00:00:00.000Z"
});

export const ROUTE_FILES = Object.freeze({
  welcome: "index.html",
  auth: "auth.html",
  landlord: "landlord-dashboard.html",
  tenant: "tenant-dashboard.html",
  provider: "service-provider-dashboard.html",
  find: "find-house.html",
  results: "search-results.html",
  services: "services.html",
  saved: "saved.html",
  support: "support.html",
  admin: "admin-dashboard.html",
  profile: "profile.html"
});

export const ROLE_ROUTES = Object.freeze({
  [ROLES.LANDLORD]: "landlord",
  [ROLES.TENANT]: "tenant",
  [ROLES.SERVICE_PROVIDER]: "provider",
  [ROLES.ADMIN]: "admin",
  [ROLES.SUPER_ADMIN]: "admin"
});
