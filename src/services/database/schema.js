/**
 * Canonical Google Sheets / Apps Script table definitions for OPEN LOOP.
 * Each sheet maps to one entity collection. Secrets (PayPal client secret,
 * webhook secret, API keys, banking passwords/PINs) MUST live exclusively
 * in Google Apps Script PropertiesService — NEVER in Sheets or frontend JS.
 */
export const SHEETS_SCHEMA = Object.freeze({
  Users: {
    sheetName: "Users",
    primaryKey: "id",
    columns: [
      "id", "name", "email", "emailVerified", "phone", "city", "country",
      "role", "departmentId", "permissionsJson", "status", "avatarUrlOrDriveId",
      "passwordHashJson", "passwordResetRequestedAt", "lastLoginAt",
      "createdAt", "updatedAt", "suspendedReason"
    ],
    sensitiveColumns: ["passwordHashJson"]
  },
  Properties: {
    sheetName: "Properties",
    primaryKey: "id",
    columns: [
      "id", "landlordId", "landlordName", "phone", "country", "city",
      "community", "street", "type", "availableRooms", "bedrooms", "bathrooms",
      "price", "currency", "water", "electricity", "wifi", "student", "parking",
      "status", "description", "imagesJson", "driveFolderId", "rating",
      "flagged", "flagReasonsJson", "publishedAt", "updatedAt"
    ]
  },
  Services: {
    sheetName: "Services",
    primaryKey: "id",
    columns: [
      "id", "userId", "providerName", "phone", "serviceType", "subServicesJson",
      "preferredGender", "country", "city", "community", "price", "currency",
      "description", "status", "rating", "publishedAt", "updatedAt"
    ]
  },
  Enquiries: {
    sheetName: "Enquiries",
    primaryKey: "id",
    columns: [
      "id", "type", "propertyId", "serviceId", "recipientUserId",
      "senderUserId", "senderName", "senderPhone", "message",
      "accessGrantId", "status", "createdAt"
    ]
  },
  Notifications: {
    sheetName: "Notifications",
    primaryKey: "id",
    columns: [
      "id", "userId", "category", "title", "message", "linkRoute",
      "read", "createdAt"
    ]
  },
  Payments: {
    sheetName: "Payments",
    primaryKey: "id",
    columns: [
      "id", "transactionRef", "idempotencyKey", "userId", "actionType",
      "resourceId", "amount", "currency", "provider", "providerOrderId",
      "providerCaptureId", "status", "verifiedServerSide", "accessGranted",
      "notes", "createdAt", "verifiedAt"
    ]
  },
  Refunds: {
    sheetName: "Refunds",
    primaryKey: "id",
    columns: [
      "id", "refundRef", "paymentId", "transactionRef", "userId", "amount",
      "currency", "reason", "status", "providerRefundId", "processedBy",
      "createdAt", "updatedAt"
    ]
  },
  PaymentDisputes: {
    sheetName: "PaymentDisputes",
    primaryKey: "id",
    columns: [
      "id", "paymentId", "transactionRef", "userId", "reason",
      "evidenceNotes", "status", "assignedAdminId", "resolution",
      "createdAt", "updatedAt"
    ]
  },
  SupportTickets: {
    sheetName: "SupportTickets",
    primaryKey: "id",
    columns: [
      "id", "ticketNumber", "userId", "userName", "userEmail", "subject",
      "category", "description", "priority", "status", "assignedAdminId",
      "responsesJson", "createdAt", "updatedAt"
    ]
  },
  Subscriptions: {
    sheetName: "Subscriptions",
    primaryKey: "id",
    columns: [
      "id", "userId", "planName", "role", "price", "currency",
      "billingCycle", "status", "startedAt", "renewsAt", "updatedAt"
    ]
  },
  BankingConfigurations: {
    sheetName: "BankingConfigurations",
    primaryKey: "id",
    columns: [
      "id", "label", "bankName", "accountHolder", "accountNumber",
      "currency", "swiftBic", "branchInfo", "transferInstructions",
      "active", "updatedBy", "updatedAt"
    ],
    prohibitedFields: ["password", "pin", "onlineBankingPassword", "securityAnswer", "otp"]
  },
  Departments: {
    sheetName: "Departments",
    primaryKey: "id",
    columns: [
      "id", "name", "description", "defaultPermissionsJson", "createdAt"
    ]
  },
  AuditLogs: {
    sheetName: "AuditLogs",
    primaryKey: "id",
    columns: [
      "id", "actorUserId", "actorName", "actorRole", "action", "targetType",
      "targetId", "summary", "metadataJson", "createdAt"
    ],
    appendOnly: true
  },
  PlatformConfig: {
    sheetName: "PlatformConfig",
    primaryKey: "key",
    columns: ["key", "valueJson", "updatedBy", "updatedAt"]
  },
  SavedProperties: {
    sheetName: "SavedProperties",
    primaryKey: "id",
    columns: ["id", "userId", "propertyId", "createdAt"]
  },
  PropertyViews: {
    sheetName: "PropertyViews",
    primaryKey: "id",
    columns: ["id", "propertyId", "viewerUserId", "viewedAt"]
  },
  AccountReports: {
    sheetName: "AccountReports",
    primaryKey: "id",
    columns: [
      "id", "reporterUserId", "targetType", "targetId", "reason",
      "details", "status", "reviewedBy", "resolution", "createdAt", "updatedAt"
    ]
  },
  Sessions: {
    sheetName: "Sessions",
    primaryKey: "id",
    columns: [
      "id", "userId", "tokenHash", "createdAt", "expiresAt", "revokedAt", "userAgent"
    ]
  }
});

export const BACKEND_REQUIRED_CAPABILITIES = Object.freeze([
  { feature: "Authentication & Password Verification", reason: "Client-side hashes can be inspected or bypassed; Google Apps Script must validate credentials and issue signed server tokens." },
  { feature: "Email Verification & Password Recovery", reason: "Requires server-side email dispatch (MailApp / GmailApp) and expiring one-time tokens." },
  { feature: "Role-Based Access Control (RBAC)", reason: "Admins and Super Admins must be authorized server-side before reading or mutating Sheets rows." },
  { feature: "PayPal Order Creation, Capture & Webhooks", reason: "Secret credentials and webhook signature validation must never touch client JS." },
  { feature: "Contact-Landlord Contact Unlock", reason: "Landlord private phone numbers should only be returned by the backend after payment/free-access verification." },
  { feature: "Image Uploads", reason: "Binary files should be stored in Google Drive (with MIME/size checks) instead of browser localStorage." },
  { feature: "Global Multi-User Persistence", reason: "localStorage is isolated to one browser; Google Sheets provides shared persistence." },
  { feature: "Rate Limiting & Tamper-Proof Audit Logs", reason: "Only server-side storage prevents client manipulation or replay attacks." }
]);
