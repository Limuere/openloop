import {
  ACCOUNT_STATUS,
  DEFAULT_PLATFORM_CONFIG,
  PAYMENT_STATUS,
  PROPERTY_STATUS,
  REFUND_STATUS,
  ROLES,
  TICKET_STATUS
} from "../../config/constants.js";
import {
  generateId,
  generateRefundRef,
  generateTicketNumber,
  generateTransactionRef,
  generateUuid
} from "../../core/id.js";
import { normalizePhone, sanitizeUserForSession } from "../../core/security.js";
import { localAdapter, getRecoveryNotice, clearRecoveryNotice } from "./adapters/localAdapter.js";
import { createGoogleAppsScriptAdapter } from "./adapters/googleAppsScriptAdapter.js";

const PROHIBITED_BANK_FIELDS = ["password", "pin", "onlineBankingPassword", "securityAnswer", "otp", "cvv"];

function nowIso() {
  return new Date().toISOString();
}

function todayIso() {
  return nowIso().slice(0, 10);
}

function stripProhibitedBankFields(input = {}) {
  const clean = { ...input };
  for (const field of PROHIBITED_BANK_FIELDS) {
    delete clean[field];
  }
  return clean;
}

function normalizeText(value = "") {
  return String(value ?? "").trim().toLowerCase();
}

const read = () => localAdapter.read();
const write = db => localAdapter.write(db);

export const backendAdapter = createGoogleAppsScriptAdapter(() => read().config);

export const store = {
  read,
  write,
  resetToSeed: () => localAdapter.resetToSeed(),
  getRecoveryNotice,
  clearRecoveryNotice,
  estimateStorageBytes: () => localAdapter.estimateUsageBytes(),
  backendAdapter,

  auditLogs: {
    all: () => read().auditLogs,
    log: ({ actor, action, targetType = "", targetId = "", summary = "", metadata = {} }) => {
      const db = read();
      const record = {
        id: generateId("AUD"),
        actorUserId: actor?.id || "system",
        actorName: actor?.name || "System",
        actorRole: actor?.role || "System",
        action,
        targetType,
        targetId,
        summary,
        metadata,
        createdAt: nowIso()
      };
      db.auditLogs.unshift(record);
      // Retain most recent 500 entries locally to prevent unbounded storage growth.
      if (db.auditLogs.length > 500) db.auditLogs = db.auditLogs.slice(0, 500);
      write(db);
      return record;
    },
    filter: ({ action = "", actorUserId = "", search = "" } = {}) => {
      const term = normalizeText(search);
      return read().auditLogs.filter(entry => {
        if (action && entry.action !== action) return false;
        if (actorUserId && entry.actorUserId !== actorUserId) return false;
        if (term) {
          const hay = `${entry.actorName} ${entry.action} ${entry.summary} ${entry.targetId}`.toLowerCase();
          if (!hay.includes(term)) return false;
        }
        return true;
      });
    }
  },

  users: {
    all: () => read().users,
    allSafe: () => read().users.map(sanitizeUserForSession),
    findById: id => read().users.find(user => user.id === id) || null,
    findByPhone: phone => {
      const target = normalizePhone(phone);
      if (!target) return null;
      return read().users.find(user => normalizePhone(user.phone) === target && user.status !== ACCOUNT_STATUS.DELETED) || null;
    },
    findByEmail: email => {
      const target = normalizeText(email);
      if (!target) return null;
      return read().users.find(user => normalizeText(user.email) === target && user.status !== ACCOUNT_STATUS.DELETED) || null;
    },
    countSuperAdmins: () => read().users.filter(u => u.role === ROLES.SUPER_ADMIN && u.status !== ACCOUNT_STATUS.DELETED).length,
    create: user => {
      const db = read();
      const normPhone = user.phone ? normalizePhone(user.phone) : "";
      const normEmail = user.email ? normalizeText(user.email) : "";
      if (normPhone && db.users.some(existing => existing.status !== ACCOUNT_STATUS.DELETED && normalizePhone(existing.phone) === normPhone)) {
        throw new Error("An account already exists with this phone number.");
      }
      if (normEmail && db.users.some(existing => existing.status !== ACCOUNT_STATUS.DELETED && normalizeText(existing.email) === normEmail)) {
        throw new Error("An account already exists with this email address.");
      }
      const record = {
        ...user,
        id: generateUuid(),
        phone: normPhone,
        email: normEmail,
        emailVerified: Boolean(user.emailVerified),
        status: user.status || ACCOUNT_STATUS.ACTIVE,
        permissions: Array.isArray(user.permissions) ? user.permissions : [],
        departmentId: user.departmentId || null,
        createdAt: nowIso(),
        updatedAt: nowIso(),
        lastLoginAt: user.lastLoginAt || null
      };
      db.users.push(record);
      write(db);
      return record;
    },
    update: (id, patch) => {
      const db = read();
      const index = db.users.findIndex(user => user.id === id);
      if (index < 0) throw new Error("User not found.");

      const nextPhone = patch.phone !== undefined ? normalizePhone(patch.phone) : db.users[index].phone;
      const nextEmail = patch.email !== undefined ? normalizeText(patch.email) : db.users[index].email;

      if (nextPhone && db.users.some((u, i) => i !== index && u.status !== ACCOUNT_STATUS.DELETED && normalizePhone(u.phone) === nextPhone)) {
        throw new Error("Another account already uses this phone number.");
      }
      if (nextEmail && db.users.some((u, i) => i !== index && u.status !== ACCOUNT_STATUS.DELETED && normalizeText(u.email) === nextEmail)) {
        throw new Error("Another account already uses this email address.");
      }

      const updated = {
        ...db.users[index],
        ...patch,
        phone: nextPhone,
        email: nextEmail,
        updatedAt: nowIso()
      };
      db.users[index] = updated;

      // Sync denormalized owner metadata on existing listings and services (without duplicating large avatars unnecessarily).
      if (patch.name !== undefined || patch.phone !== undefined) {
        db.properties.forEach(prop => {
          if (prop.landlordId === id) {
            if (patch.name !== undefined) prop.landlord = patch.name;
            if (patch.phone !== undefined) prop.phone = nextPhone;
          }
        });
        db.services.forEach(svc => {
          if (svc.userId === id) {
            if (patch.name !== undefined) svc.providerName = patch.name;
            if (patch.phone !== undefined) svc.phone = nextPhone;
          }
        });
      }

      write(db);
      return updated;
    },
    delete: id => {
      const db = read();
      db.users = db.users.filter(user => user.id !== id);
      // Cascade clean user-owned mutable records & sessions; keep append-only audit logs and payment ledger.
      db.sessions = db.sessions.filter(s => s.userId !== id);
      db.savedProperties = db.savedProperties.filter(sp => sp.userId !== id);
      db.notifications = db.notifications.filter(n => n.userId !== id);
      db.properties = db.properties.filter(p => p.landlordId !== id);
      db.services = db.services.filter(s => s.userId !== id);
      write(db);
    }
  },

  sessions: {
    all: () => read().sessions,
    findById: id => read().sessions.find(s => s.id === id) || null,
    create: ({ userId, userAgent = "" }) => {
      const db = read();
      const createdAt = nowIso();
      const expiresAt = new Date(Date.now() + 1000 * 60 * 60 * 12).toISOString(); // 12h session
      const session = {
        id: generateUuid(),
        userId,
        createdAt,
        expiresAt,
        revokedAt: null,
        userAgent: String(userAgent).slice(0, 180)
      };
      db.sessions.unshift(session);
      if (db.sessions.length > 200) db.sessions = db.sessions.slice(0, 200);
      write(db);
      return session;
    },
    revoke: sessionId => {
      const db = read();
      const session = db.sessions.find(s => s.id === sessionId);
      if (session && !session.revokedAt) {
        session.revokedAt = nowIso();
        write(db);
      }
      return session || null;
    },
    revokeAllForUser: userId => {
      const db = read();
      const stamp = nowIso();
      db.sessions.forEach(s => {
        if (s.userId === userId && !s.revokedAt) s.revokedAt = stamp;
      });
      write(db);
    }
  },

  properties: {
    all: () => read().properties,
    findById: id => read().properties.find(p => p.id === id) || null,
    byLandlord: landlordId => read().properties.filter(p => p.landlordId === landlordId),
    create: listing => {
      const db = read();
      const images = Array.isArray(listing.images) && listing.images.length
        ? listing.images
        : (listing.image ? [listing.image] : []);
      const record = {
        ...listing,
        id: generateId("OL"),
        phone: listing.phone ? normalizePhone(listing.phone) : "",
        currency: listing.currency || "USD",
        availableRooms: Number(listing.availableRooms ?? listing.bedrooms ?? 0),
        bedrooms: Number(listing.bedrooms ?? listing.availableRooms ?? 0),
        bathrooms: Number(listing.bathrooms ?? 1),
        price: Number(listing.price ?? 0),
        water: Boolean(listing.water),
        electricity: Boolean(listing.electricity),
        wifi: Boolean(listing.wifi),
        student: Boolean(listing.student),
        parking: Boolean(listing.parking),
        image: images[0] || "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=85",
        images,
        status: listing.status || PROPERTY_STATUS.ACTIVE,
        rating: Number(listing.rating || 0),
        flagged: Boolean(listing.flagged),
        flagReasons: Array.isArray(listing.flagReasons) ? listing.flagReasons : [],
        publishedAt: todayIso(),
        updatedAt: nowIso()
      };
      db.properties.unshift(record);
      write(db);
      return record;
    },
    update: (id, patch) => {
      const db = read();
      const index = db.properties.findIndex(p => p.id === id);
      if (index < 0) throw new Error("Listing not found.");
      const images = Array.isArray(patch.images) && patch.images.length
        ? patch.images
        : (patch.image ? [patch.image] : db.properties[index].images);
      const updated = {
        ...db.properties[index],
        ...patch,
        phone: patch.phone !== undefined ? normalizePhone(patch.phone) : db.properties[index].phone,
        price: patch.price !== undefined ? Number(patch.price) : db.properties[index].price,
        availableRooms: patch.availableRooms !== undefined ? Number(patch.availableRooms) : db.properties[index].availableRooms,
        bedrooms: patch.bedrooms !== undefined ? Number(patch.bedrooms) : (patch.availableRooms !== undefined ? Number(patch.availableRooms) : db.properties[index].bedrooms),
        bathrooms: patch.bathrooms !== undefined ? Number(patch.bathrooms) : db.properties[index].bathrooms,
        images,
        image: images?.[0] || db.properties[index].image,
        updatedAt: nowIso()
      };
      db.properties[index] = updated;
      write(db);
      return updated;
    },
    updateStatus: (id, status) => store.properties.update(id, { status }),
    delete: id => {
      const db = read();
      db.properties = db.properties.filter(p => p.id !== id);
      db.savedProperties = db.savedProperties.filter(sp => sp.propertyId !== id);
      db.propertyViews = db.propertyViews.filter(pv => pv.propertyId !== id);
      write(db);
    }
  },

  savedProperties: {
    forUser: userId => {
      if (!userId) return [];
      const db = read();
      const ids = new Set(db.savedProperties.filter(sp => sp.userId === userId).map(sp => sp.propertyId));
      return db.properties.filter(p => ids.has(p.id));
    },
    isSaved: (userId, propertyId) => {
      if (!userId) return false;
      return read().savedProperties.some(sp => sp.userId === userId && sp.propertyId === propertyId);
    },
    toggle: (userId, propertyId) => {
      if (!userId) throw new Error("Sign in to save properties.");
      const db = read();
      const existing = db.savedProperties.findIndex(sp => sp.userId === userId && sp.propertyId === propertyId);
      if (existing >= 0) {
        db.savedProperties.splice(existing, 1);
        write(db);
        return false;
      }
      db.savedProperties.push({ id: generateId("SAV"), userId, propertyId, createdAt: nowIso() });
      write(db);
      return true;
    },
    countForProperty: propertyId => read().savedProperties.filter(sp => sp.propertyId === propertyId).length,
    all: () => read().savedProperties
  },

  propertyViews: {
    record: (propertyId, viewerUserId = null) => {
      const db = read();
      const record = { id: generateId("VW"), propertyId, viewerUserId, viewedAt: nowIso() };
      db.propertyViews.unshift(record);
      if (db.propertyViews.length > 2000) db.propertyViews = db.propertyViews.slice(0, 2000);
      write(db);
      return record;
    },
    countForProperty: propertyId => read().propertyViews.filter(v => v.propertyId === propertyId).length,
    all: () => read().propertyViews
  },

  services: {
    all: () => read().services,
    findById: id => read().services.find(s => s.id === id) || null,
    byUser: userId => read().services.filter(s => s.userId === userId),
    create: service => {
      const db = read();
      const record = {
        ...service,
        id: generateId("SRV"),
        phone: service.phone ? normalizePhone(service.phone) : "",
        price: Number(service.price ?? 0),
        currency: service.currency || "USD",
        subServices: Array.isArray(service.subServices) ? service.subServices : [],
        status: service.status || "Active",
        rating: Number(service.rating || 0),
        publishedAt: todayIso(),
        updatedAt: nowIso()
      };
      db.services.unshift(record);
      write(db);
      return record;
    },
    update: (id, patch) => {
      const db = read();
      const index = db.services.findIndex(s => s.id === id);
      if (index < 0) throw new Error("Service offer not found.");
      db.services[index] = {
        ...db.services[index],
        ...patch,
        phone: patch.phone !== undefined ? normalizePhone(patch.phone) : db.services[index].phone,
        price: patch.price !== undefined ? Number(patch.price) : db.services[index].price,
        updatedAt: nowIso()
      };
      write(db);
      return db.services[index];
    },
    delete: id => {
      const db = read();
      db.services = db.services.filter(s => s.id !== id);
      write(db);
    }
  },

  enquiries: {
    all: () => read().enquiries,
    forSender: userId => read().enquiries.filter(e => e.senderUserId === userId),
    forRecipient: userId => read().enquiries.filter(e => e.recipientUserId === userId),
    forProperty: propertyId => read().enquiries.filter(e => e.propertyId === propertyId),
    create: enquiry => {
      const db = read();
      const record = {
        ...enquiry,
        id: generateId("ENQ"),
        type: enquiry.type || (enquiry.serviceId ? "service" : "property"),
        status: enquiry.status || "Sent",
        createdAt: nowIso()
      };
      db.enquiries.unshift(record);

      if (record.recipientUserId) {
        db.notifications.unshift({
          id: generateId("NTF"),
          userId: record.recipientUserId,
          category: "enquiry",
          title: "New Enquiry",
          message: `New ${record.type} enquiry${record.propertyId ? ` for ${record.propertyId}` : record.serviceId ? ` for ${record.serviceId}` : ""}${record.senderName ? ` from ${record.senderName}` : ""}.`,
          linkRoute: record.type === "service" ? "provider" : "landlord",
          read: false,
          createdAt: record.createdAt
        });
      }
      write(db);
      return record;
    }
  },

  notifications: {
    all: () => read().notifications,
    forUser: userId => {
      if (!userId) return [];
      return read().notifications.filter(n => n.userId === userId);
    },
    unreadCount: userId => {
      if (!userId) return 0;
      return read().notifications.filter(n => n.userId === userId && !n.read).length;
    },
    push: ({ userId, category = "system", title = "Notification", message = "", linkRoute = "" }) => {
      if (!userId) return null;
      const db = read();
      const record = {
        id: generateId("NTF"),
        userId,
        category,
        title,
        message,
        linkRoute,
        read: false,
        createdAt: nowIso()
      };
      db.notifications.unshift(record);
      write(db);
      return record;
    },
    markRead: (notificationId, userId) => {
      const db = read();
      const item = db.notifications.find(n => n.id === notificationId && n.userId === userId);
      if (item) {
        item.read = true;
        write(db);
      }
      return item || null;
    },
    markAllRead: userId => {
      const db = read();
      db.notifications.forEach(n => {
        if (n.userId === userId) n.read = true;
      });
      write(db);
    }
  },

  config: {
    get: () => ({ ...DEFAULT_PLATFORM_CONFIG, ...read().config }),
    update: patch => {
      const db = read();
      const next = {
        ...DEFAULT_PLATFORM_CONFIG,
        ...db.config,
        ...patch,
        paypal: {
          ...DEFAULT_PLATFORM_CONFIG.paypal,
          ...(db.config?.paypal || {}),
          ...(patch.paypal || {})
        },
        updatedAt: nowIso()
      };
      // Enforce non-negative pricing and ensure secrets are never stored here.
      if (Number.isFinite(Number(next.contactLandlordPrice))) {
        next.contactLandlordPrice = Math.max(0, Number(Number(next.contactLandlordPrice).toFixed(2)));
      }
      delete next.paypal.clientSecret;
      delete next.paypal.webhookSecret;
      delete next.paypal.secret;
      db.config = next;
      write(db);
      return next;
    }
  },

  payments: {
    all: () => read().payments,
    forUser: userId => read().payments.filter(p => p.userId === userId),
    findById: id => read().payments.find(p => p.id === id) || null,
    findByIdempotencyKey: key => read().payments.find(p => p.idempotencyKey === key) || null,
    hasAccessGrant: (userId, actionType, resourceId) => {
      if (!userId) return null;
      return read().payments.find(p =>
        p.userId === userId &&
        p.actionType === actionType &&
        p.resourceId === resourceId &&
        p.accessGranted === true &&
        (p.status === PAYMENT_STATUS.FREE_GRANTED || p.status === PAYMENT_STATUS.VERIFIED)
      ) || null;
    },
    create: payment => {
      const db = read();
      if (payment.idempotencyKey) {
        const duplicate = db.payments.find(p => p.idempotencyKey === payment.idempotencyKey);
        if (duplicate) return duplicate;
      }
      const record = {
        ...payment,
        id: generateId("PAY"),
        transactionRef: payment.transactionRef || generateTransactionRef(),
        amount: Number(Number(payment.amount || 0).toFixed(2)),
        currency: payment.currency || "USD",
        verifiedServerSide: Boolean(payment.verifiedServerSide),
        accessGranted: Boolean(payment.accessGranted),
        status: payment.status || PAYMENT_STATUS.PENDING,
        createdAt: nowIso(),
        verifiedAt: payment.verifiedAt || null
      };
      db.payments.unshift(record);
      write(db);
      return record;
    },
    update: (id, patch) => {
      const db = read();
      const idx = db.payments.findIndex(p => p.id === id);
      if (idx < 0) throw new Error("Payment record not found.");
      db.payments[idx] = { ...db.payments[idx], ...patch };
      write(db);
      return db.payments[idx];
    }
  },

  refunds: {
    all: () => read().refunds,
    create: refund => {
      const db = read();
      const record = {
        ...refund,
        id: generateId("RFD"),
        refundRef: generateRefundRef(),
        amount: Number(Number(refund.amount || 0).toFixed(2)),
        currency: refund.currency || "USD",
        status: refund.status || REFUND_STATUS.REQUESTED,
        createdAt: nowIso(),
        updatedAt: nowIso()
      };
      db.refunds.unshift(record);
      write(db);
      return record;
    },
    update: (id, patch) => {
      const db = read();
      const idx = db.refunds.findIndex(r => r.id === id);
      if (idx < 0) throw new Error("Refund record not found.");
      db.refunds[idx] = { ...db.refunds[idx], ...patch, updatedAt: nowIso() };
      write(db);
      return db.refunds[idx];
    }
  },

  disputes: {
    all: () => read().disputes,
    create: dispute => {
      const db = read();
      const record = {
        ...dispute,
        id: generateId("DSP"),
        status: dispute.status || "Open",
        createdAt: nowIso(),
        updatedAt: nowIso()
      };
      db.disputes.unshift(record);
      write(db);
      return record;
    },
    update: (id, patch) => {
      const db = read();
      const idx = db.disputes.findIndex(d => d.id === id);
      if (idx < 0) throw new Error("Dispute not found.");
      db.disputes[idx] = { ...db.disputes[idx], ...patch, updatedAt: nowIso() };
      write(db);
      return db.disputes[idx];
    }
  },

  subscriptions: {
    all: () => read().subscriptions,
    create: sub => {
      const db = read();
      const record = {
        ...sub,
        id: generateId("SUB"),
        price: Number(Number(sub.price || 0).toFixed(2)),
        currency: sub.currency || "USD",
        status: sub.status || "Active",
        startedAt: nowIso(),
        updatedAt: nowIso()
      };
      db.subscriptions.unshift(record);
      write(db);
      return record;
    },
    update: (id, patch) => {
      const db = read();
      const idx = db.subscriptions.findIndex(s => s.id === id);
      if (idx < 0) throw new Error("Subscription not found.");
      db.subscriptions[idx] = { ...db.subscriptions[idx], ...patch, updatedAt: nowIso() };
      write(db);
      return db.subscriptions[idx];
    }
  },

  banking: {
    all: () => read().bankingConfigurations,
    active: () => read().bankingConfigurations.filter(b => b.active !== false),
    create: config => {
      const db = read();
      const clean = stripProhibitedBankFields(config);
      const record = {
        ...clean,
        id: generateId("BNK"),
        active: clean.active !== false,
        updatedAt: nowIso()
      };
      db.bankingConfigurations.unshift(record);
      write(db);
      return record;
    },
    update: (id, patch) => {
      const db = read();
      const idx = db.bankingConfigurations.findIndex(b => b.id === id);
      if (idx < 0) throw new Error("Banking configuration not found.");
      const clean = stripProhibitedBankFields(patch);
      db.bankingConfigurations[idx] = { ...db.bankingConfigurations[idx], ...clean, updatedAt: nowIso() };
      write(db);
      return db.bankingConfigurations[idx];
    },
    delete: id => {
      const db = read();
      db.bankingConfigurations = db.bankingConfigurations.filter(b => b.id !== id);
      write(db);
    }
  },

  tickets: {
    all: () => read().tickets,
    findById: id => read().tickets.find(t => t.id === id) || null,
    forUser: userId => read().tickets.filter(t => t.userId === userId),
    create: ticket => {
      const db = read();
      const record = {
        ...ticket,
        id: generateId("TCK"),
        ticketNumber: generateTicketNumber(),
        priority: ticket.priority || "Normal",
        status: TICKET_STATUS.OPEN,
        assignedAdminId: null,
        responses: [],
        createdAt: nowIso(),
        updatedAt: nowIso()
      };
      db.tickets.unshift(record);
      write(db);
      return record;
    },
    update: (id, patch) => {
      const db = read();
      const idx = db.tickets.findIndex(t => t.id === id);
      if (idx < 0) throw new Error("Ticket not found.");
      db.tickets[idx] = { ...db.tickets[idx], ...patch, updatedAt: nowIso() };
      write(db);
      return db.tickets[idx];
    },
    addResponse: (ticketId, { authorId, authorName, authorRole, message, status }) => {
      const db = read();
      const ticket = db.tickets.find(t => t.id === ticketId);
      if (!ticket) throw new Error("Ticket not found.");
      const reply = {
        id: generateId("RSP"),
        authorId,
        authorName,
        authorRole,
        message: String(message || "").trim(),
        createdAt: nowIso()
      };
      if (!reply.message) throw new Error("Reply message cannot be empty.");
      ticket.responses = Array.isArray(ticket.responses) ? ticket.responses : [];
      ticket.responses.push(reply);
      if (status) ticket.status = status;
      ticket.updatedAt = nowIso();

      // Notify customer when an administrator replies.
      if (ticket.userId && authorId !== ticket.userId) {
        db.notifications.unshift({
          id: generateId("NTF"),
          userId: ticket.userId,
          category: "support",
          title: `Support reply (${ticket.ticketNumber})`,
          message: `${authorName} responded to "${ticket.subject}". Status: ${ticket.status}.`,
          linkRoute: "support",
          read: false,
          createdAt: reply.createdAt
        });
      }
      write(db);
      return ticket;
    }
  },

  departments: {
    all: () => read().departments,
    create: dept => {
      const db = read();
      const record = {
        ...dept,
        id: generateId("DEPT"),
        defaultPermissions: Array.isArray(dept.defaultPermissions) ? dept.defaultPermissions : [],
        createdAt: nowIso()
      };
      db.departments.push(record);
      write(db);
      return record;
    },
    update: (id, patch) => {
      const db = read();
      const idx = db.departments.findIndex(d => d.id === id);
      if (idx < 0) throw new Error("Department not found.");
      db.departments[idx] = { ...db.departments[idx], ...patch };
      write(db);
      return db.departments[idx];
    }
  },

  reports: {
    all: () => read().reports,
    create: report => {
      const db = read();
      const record = {
        ...report,
        id: generateId("RPT"),
        status: "Open",
        reviewedBy: null,
        resolution: "",
        createdAt: nowIso(),
        updatedAt: nowIso()
      };
      db.reports.unshift(record);
      write(db);
      return record;
    },
    update: (id, patch) => {
      const db = read();
      const idx = db.reports.findIndex(r => r.id === id);
      if (idx < 0) throw new Error("Report not found.");
      db.reports[idx] = { ...db.reports[idx], ...patch, updatedAt: nowIso() };
      write(db);
      return db.reports[idx];
    }
  },

  /**
   * Computes strictly factual platform metrics directly from application records.
   * Zero hardcoded or invented figures.
   */
  analytics: {
    platformOverview: () => {
      const db = read();
      const now = Date.now();
      const activeUserIds = new Set(
        db.sessions
          .filter(s => !s.revokedAt && new Date(s.expiresAt).getTime() > now)
          .map(s => s.userId)
      );
      const users = db.users.filter(u => u.status !== ACCOUNT_STATUS.DELETED);
      const verifiedTxns = db.payments.filter(p => p.status === PAYMENT_STATUS.VERIFIED);
      const refundedRecords = db.refunds.filter(r => r.status === REFUND_STATUS.PROCESSED);
      const grossRevenue = verifiedTxns.reduce((sum, p) => sum + Number(p.amount || 0), 0);
      const totalRefunded = refundedRecords.reduce((sum, r) => sum + Number(r.amount || 0), 0);

      return {
        totalUsers: users.length,
        totalTenants: users.filter(u => u.role === ROLES.TENANT).length,
        totalLandlords: users.filter(u => u.role === ROLES.LANDLORD).length,
        totalServiceProviders: users.filter(u => u.role === ROLES.SERVICE_PROVIDER).length,
        totalAdmins: users.filter(u => u.role === ROLES.ADMIN || u.role === ROLES.SUPER_ADMIN).length,
        currentlyActiveUsers: activeUserIds.size,
        suspendedUsers: users.filter(u => u.status === ACCOUNT_STATUS.SUSPENDED).length,
        totalProperties: db.properties.length,
        activeProperties: db.properties.filter(p => p.status === PROPERTY_STATUS.ACTIVE).length,
        totalServices: db.services.length,
        totalEnquiries: db.enquiries.length,
        openSupportTickets: db.tickets.filter(t => t.status === TICKET_STATUS.OPEN || t.status === TICKET_STATUS.UNDER_REVIEW || t.status === TICKET_STATUS.AWAITING_CUSTOMER).length,
        totalVerifiedTransactions: verifiedTxns.length,
        totalRefunds: db.refunds.length,
        grossRevenue: Number(grossRevenue.toFixed(2)),
        totalRefunded: Number(totalRefunded.toFixed(2)),
        netRevenue: Number((grossRevenue - totalRefunded).toFixed(2)),
        currency: db.config?.contactLandlordCurrency || "USD",
        openReports: db.reports.filter(r => r.status === "Open").length
      };
    }
  }
};
