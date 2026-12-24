import { DEFAULT_DEPARTMENTS, DEFAULT_PLATFORM_CONFIG } from "../../../config/constants.js";
import { normalizePhone, safeJsonParse } from "../../../core/security.js";

export const DB_KEY_V2 = "openLoop.mvp.v2";
export const LEGACY_DB_KEY_V1 = "openLoop.mvp.v1";
const CORRUPT_BACKUP_KEY = "openLoop.mvp.v2.corruptBackup";

function clone(value) {
  if (typeof structuredClone === "function") {
    return structuredClone(value);
  }
  return JSON.parse(JSON.stringify(value));
}

export function createInitialSeed() {
  return {
    schemaVersion: 2,
    users: [],
    sessions: [],
    properties: [
      {
        id: "OL-1001",
        landlordId: null,
        landlord: "Makanaka N.",
        phone: "",
        city: "Harare",
        community: "Mount Pleasant",
        street: "Enterprise Road",
        country: "Zimbabwe",
        type: "Full house",
        price: 850,
        currency: "USD",
        water: true,
        electricity: true,
        wifi: true,
        student: false,
        parking: true,
        availableRooms: 3,
        bedrooms: 3,
        bathrooms: 2,
        status: "Active",
        description: "A bright modern home with generous living space and secure parking.",
        image: "https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=85",
        images: ["https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=900&q=85"],
        rating: 4.8,
        isDemoSeed: true,
        publishedAt: "2026-12-20",
        updatedAt: "2026-12-20T00:00:00.000Z"
      },
      {
        id: "OL-1002",
        landlordId: null,
        landlord: "Sarah K.",
        phone: "",
        city: "Cape Town",
        community: "Sea Point",
        street: "Main Road",
        country: "South Africa",
        type: "Rooms",
        price: 620,
        currency: "USD",
        water: true,
        electricity: true,
        wifi: true,
        student: true,
        parking: false,
        availableRooms: 1,
        bedrooms: 1,
        bathrooms: 1,
        status: "Active",
        description: "Private furnished room close to transport and local amenities.",
        image: "https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=85",
        images: ["https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=900&q=85"],
        rating: 4.6,
        isDemoSeed: true,
        publishedAt: "2026-12-18",
        updatedAt: "2026-12-18T00:00:00.000Z"
      },
      {
        id: "OL-1003",
        landlordId: null,
        landlord: "Daniel M.",
        phone: "",
        city: "Nairobi",
        community: "Kilimani",
        street: "Dennis Pritt Road",
        country: "Kenya",
        type: "Full house",
        price: 1100,
        currency: "USD",
        water: true,
        electricity: true,
        wifi: true,
        student: false,
        parking: true,
        availableRooms: 4,
        bedrooms: 4,
        bathrooms: 3,
        status: "Active",
        description: "Contemporary family home with landscaped garden and high-speed internet.",
        image: "https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=900&q=85",
        images: ["https://images.unsplash.com/photo-1600047509807-ba8f99d2cdde?auto=format&fit=crop&w=900&q=85"],
        rating: 4.9,
        isDemoSeed: true,
        publishedAt: "2026-12-16",
        updatedAt: "2026-12-16T00:00:00.000Z"
      }
    ],
    services: [],
    enquiries: [],
    notifications: [],
    payments: [],
    refunds: [],
    disputes: [],
    subscriptions: [],
    bankingConfigurations: [],
    tickets: [],
    reports: [],
    savedProperties: [],
    propertyViews: [],
    departments: clone(DEFAULT_DEPARTMENTS).map(dept => ({
      ...dept,
      createdAt: "2026-12-24T00:00:00.000Z"
    })),
    auditLogs: [],
    config: clone(DEFAULT_PLATFORM_CONFIG)
  };
}

function getStorage() {
  return globalThis.localStorage;
}

function migrateLegacyRecord(rawDb) {
  const base = createInitialSeed();
  if (!rawDb || typeof rawDb !== "object") return base;

  const mergedUsers = Array.isArray(rawDb.users)
    ? rawDb.users.map(u => ({
      ...u,
      email: u.email || "",
      emailVerified: Boolean(u.emailVerified),
      phone: normalizePhone(u.phone) || u.phone || "",
      country: u.country || "",
      status: u.status || "Active",
      permissions: Array.isArray(u.permissions) ? u.permissions : [],
      departmentId: u.departmentId || null,
      legacyPhoneOnly: !u.passwordHash
    }))
    : [];

  const mergedProperties = Array.isArray(rawDb.properties)
    ? rawDb.properties.map(p => ({
      ...p,
      availableRooms: p.availableRooms ?? p.bedrooms ?? 0,
      bedrooms: p.bedrooms ?? p.availableRooms ?? 0,
      bathrooms: p.bathrooms ?? 1,
      currency: p.currency || "USD",
      status: p.status || "Active",
      images: Array.isArray(p.images) && p.images.length ? p.images : (p.image ? [p.image] : [])
    }))
    : base.properties;

  const mergedServices = Array.isArray(rawDb.services)
    ? rawDb.services.map(s => ({
      ...s,
      serviceType: s.serviceType || "Transport",
      subServices: Array.isArray(s.subServices) ? s.subServices : [],
      status: s.status || "Active",
      currency: s.currency || "USD"
    }))
    : [];

  return {
    ...base,
    ...rawDb,
    schemaVersion: 2,
    users: mergedUsers,
    sessions: Array.isArray(rawDb.sessions) ? rawDb.sessions : [],
    properties: mergedProperties,
    services: mergedServices,
    enquiries: Array.isArray(rawDb.enquiries) ? rawDb.enquiries : [],
    notifications: Array.isArray(rawDb.notifications) ? rawDb.notifications : [],
    payments: Array.isArray(rawDb.payments) ? rawDb.payments : [],
    refunds: Array.isArray(rawDb.refunds) ? rawDb.refunds : [],
    disputes: Array.isArray(rawDb.disputes) ? rawDb.disputes : [],
    subscriptions: Array.isArray(rawDb.subscriptions) ? rawDb.subscriptions : [],
    bankingConfigurations: Array.isArray(rawDb.bankingConfigurations) ? rawDb.bankingConfigurations : [],
    tickets: Array.isArray(rawDb.tickets) ? rawDb.tickets : [],
    reports: Array.isArray(rawDb.reports) ? rawDb.reports : [],
    savedProperties: Array.isArray(rawDb.savedProperties) ? rawDb.savedProperties : [],
    propertyViews: Array.isArray(rawDb.propertyViews) ? rawDb.propertyViews : [],
    departments: Array.isArray(rawDb.departments) && rawDb.departments.length ? rawDb.departments : base.departments,
    auditLogs: Array.isArray(rawDb.auditLogs) ? rawDb.auditLogs : [],
    config: {
      ...base.config,
      ...(rawDb.config || {}),
      paypal: { ...base.config.paypal, ...(rawDb.config?.paypal || {}) },
      internationalGateways: Array.isArray(rawDb.config?.internationalGateways)
        ? rawDb.config.internationalGateways
        : base.config.internationalGateways
    }
  };
}

let lastRecoveryNotice = "";

export function getRecoveryNotice() {
  return lastRecoveryNotice;
}

export function clearRecoveryNotice() {
  lastRecoveryNotice = "";
}

export const localAdapter = {
  mode: "local_demo",

  read() {
    const storage = getStorage();
    if (!storage) return createInitialSeed();

    let raw = null;
    try {
      raw = storage.getItem(DB_KEY_V2);
    } catch {
      lastRecoveryNotice = "Browser storage is unavailable. Running in temporary memory.";
      return createInitialSeed();
    }

    if (!raw) {
      // Attempt non-destructive migration from legacy v1 key.
      const legacyRaw = storage.getItem(LEGACY_DB_KEY_V1);
      if (legacyRaw) {
        const legacyParsed = safeJsonParse(legacyRaw, null);
        if (legacyParsed) {
          const migrated = migrateLegacyRecord(legacyParsed);
          this.write(migrated);
          lastRecoveryNotice = "Migrated existing V1 local data to V2 schema without deleting V1 backup.";
          return migrated;
        }
      }
      const seeded = createInitialSeed();
      this.write(seeded);
      return seeded;
    }

    const parsed = safeJsonParse(raw, null);
    if (!parsed || typeof parsed !== "object") {
      try {
        storage.setItem(CORRUPT_BACKUP_KEY, raw);
      } catch {
        // ignore backup error
      }
      const fresh = createInitialSeed();
      this.write(fresh);
      lastRecoveryNotice = "Recovered from corrupted local storage data. A copy was backed up locally.";
      return fresh;
    }

    return migrateLegacyRecord(parsed);
  },

  write(db) {
    const storage = getStorage();
    if (!storage) return;
    try {
      storage.setItem(DB_KEY_V2, JSON.stringify(db));
    } catch (error) {
      if (error?.name === "QuotaExceededError" || /quota/i.test(String(error?.message || ""))) {
        throw new Error("Local storage is full. Use smaller images or connect the Google Sheets/Drive backend.");
      }
      throw new Error("Could not save data to local storage.");
    }
  },

  resetToSeed() {
    const fresh = createInitialSeed();
    this.write(fresh);
    return fresh;
  },

  estimateUsageBytes() {
    const storage = getStorage();
    if (!storage) return 0;
    const raw = storage.getItem(DB_KEY_V2) || "";
    return raw.length * 2;
  }
};
